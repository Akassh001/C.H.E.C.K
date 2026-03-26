import React, { useRef, useEffect, useState, useMemo, useCallback } from 'react';
import ForceGraph3D from 'react-force-graph-3d';
import { useResizeObserver } from "../../hooks/useResizeObserver";
import client from '../../api/client';
import { theme } from '../../theme';

const EntityNetworkGraph = () => {
  const fgRef = useRef();
  const containerRef = useRef();
  const [dimensions, setDimensions] = useState({ width: 600, height: 400 });
  const [graphData, setGraphData] = useState({ nodes: [], links: [], stats: null, communities: [], networkStats: null });
  const [loading, setLoading] = useState(true);

  // Interaction State
  const [selectedNode, setSelectedNode] = useState(null);
  const [highlightNodes, setHighlightNodes] = useState(new Set());
  const [highlightLinks, setHighlightLinks] = useState(new Set());
  const [hoverNode, setHoverNode] = useState(null);

  // Advanced Features
  const [searchQuery, setSearchQuery] = useState('');
  const [pathMode, setPathMode] = useState(false);
  const [pathFrom, setPathFrom] = useState(null);
  const [pathTo, setPathTo] = useState(null);
  const [pathData, setPathData] = useState(null);
  const [showCommunities, setShowCommunities] = useState(false);
  const [showLegend, setShowLegend] = useState(true);
  const [showAnalytics, setShowAnalytics] = useState(false);
  const [timeFilter, setTimeFilter] = useState(24); // hours

  // Filters
  const [filters, setFilters] = useState({
    THREAT: true,
    CHANNEL: true,
    minWeight: 0,
  });

  useEffect(() => {
    const fetchTopology = async () => {
      try {
        const res = await client.get('/analytics/entity-network?includeAnalytics=true&limit=150');

        setGraphData(prev => {
          if (JSON.stringify(prev.nodes) === JSON.stringify(res.data.nodes)) return prev;
          return res.data;
        });
        setLoading(false);
      } catch (err) {
        console.error("Failed to fetch entity network", err);
      }
    };
    fetchTopology();
    const interval = setInterval(fetchTopology, 30000); // 30s polling
    return () => clearInterval(interval);
  }, []);

  // Update highlights when selection changes
  useEffect(() => {
    const newHighlightNodes = new Set();
    const newHighlightLinks = new Set();

    if (selectedNode) {
      newHighlightNodes.add(selectedNode.id);
      graphData.links.forEach(link => {
        const sourceId = link.source.id || link.source;
        const targetId = link.target.id || link.target;

        if (sourceId === selectedNode.id) {
          newHighlightNodes.add(targetId);
          newHighlightLinks.add(link);
        }
        if (targetId === selectedNode.id) {
          newHighlightNodes.add(sourceId);
          newHighlightLinks.add(link);
        }
      });
    }

    // Path highlighting
    if (pathData && pathData.found) {
      pathData.path.forEach(id => newHighlightNodes.add(id));
      graphData.links.forEach(link => {
        const sourceId = link.source.id || link.source;
        const targetId = link.target.id || link.target;

        if (pathData.path.includes(sourceId) && pathData.path.includes(targetId)) {
          const sourceIdx = pathData.path.indexOf(sourceId);
          const targetIdx = pathData.path.indexOf(targetId);
          if (Math.abs(sourceIdx - targetIdx) === 1) {
            newHighlightLinks.add(link);
          }
        }
      });
    }

    setHighlightNodes(newHighlightNodes);
    setHighlightLinks(newHighlightLinks);
  }, [selectedNode, graphData, pathData]);

  // Auto-resize
  useEffect(() => {
    const resizeObserver = new ResizeObserver(entries => {
      for (let entry of entries) {
        const { width, height } = entry.contentRect;
        setDimensions({ width, height });
      }
    });
    if (containerRef.current) resizeObserver.observe(containerRef.current);
    return () => resizeObserver.disconnect();
  }, []);

  // Force config
  useEffect(() => {
    if (fgRef.current && graphData.nodes.length > 0) {
      fgRef.current.d3Force('charge').strength(-400); // Increased repulsion for cleaner branching
      fgRef.current.d3Force('link').distance(link => {
        // Stronger links should be shorter
        return 140 - (link.weight || 1) * 15; // Increased base distance to spread out
      });
    }
  }, [graphData]);

  // Search functionality
  const handleSearch = async () => {
    if (!searchQuery.trim()) return;

    try {
      const res = await client.get(`/analytics/entity-search?query=${encodeURIComponent(searchQuery)}`);
      if (res.data.matches > 0) {
        const firstMatch = res.data.nodes.find(n => n.id.toLowerCase().includes(searchQuery.toLowerCase()));
        if (firstMatch) {
          handleNodeClick(firstMatch);
        }
      }
    } catch (err) {
      console.error('Search failed:', err);
    }
  };

  // Path finding
  const handlePathFinding = async () => {
    if (!pathFrom || !pathTo) return;

    try {
      const res = await client.get(`/analytics/entity-path?from=${encodeURIComponent(pathFrom.id)}&to=${encodeURIComponent(pathTo.id)}`);
      setPathData(res.data);

      if (!res.data.found) {
        alert(`No path found between ${pathFrom.id} and ${pathTo.id}`);
      }
    } catch (err) {
      console.error('Pathfinding failed:', err);
    }
  };

  const handleNodeClick = (node) => {
    if (pathMode) {
      if (!pathFrom) {
        setPathFrom(node);
      } else if (!pathTo && node.id !== pathFrom.id) {
        setPathTo(node);
      } else {
        // Reset
        setPathFrom(node);
        setPathTo(null);
        setPathData(null);
      }
    } else {
      setSelectedNode(node);

      // Focus camera
      if (fgRef.current) {
        const distance = 150;
        const distRatio = 1 + distance / Math.hypot(node.x, node.y, node.z);

        fgRef.current.cameraPosition(
          { x: node.x * distRatio, y: node.y * distRatio, z: node.z * distRatio },
          { x: node.x, y: node.y, z: node.z },
          2000
        );
      }
    }
  };

  const clearSelection = () => {
    setSelectedNode(null);
    setHighlightNodes(new Set());
    setHighlightLinks(new Set());
    setPathFrom(null);
    setPathTo(null);
    setPathData(null);
  };

  const togglePathMode = () => {
    setPathMode(!pathMode);
    setPathFrom(null);
    setPathTo(null);
    setPathData(null);
    setSelectedNode(null);
  };

  // Node color based on community or type
  const getNodeColor = (node) => {
    if (selectedNode && !highlightNodes.has(node.id)) {
      return 'rgba(255, 255, 255, 0.1)';
    }

    if (showCommunities && node.metrics?.community !== undefined) {
      const communityColors = [
        theme.accent.teal,
        theme.accent.mimosa,
        theme.accent.warning,
        theme.accent.ember,
        theme.accent.success,
        '#ff00ff',
        '#00ffff',
        '#ffff00'
      ];
      return communityColors[node.metrics.community % communityColors.length];
    }

    if (node.type === 'CHANNEL') return theme.accent.teal;
    if (node.type === 'THREAT') {
      if (node.risk?.includes('CRITICAL')) return theme.accent.ember;
      return theme.accent.warning;
    }
    return theme.accent.mimosa;
  };

  // Node size based on importance (PageRank or degree)
  const getNodeSize = (node) => {
    if (node.metrics?.pageRank) {
      return Math.max(4, 6 + node.metrics.pageRank * 150);
    }
    return node.val ? Math.max(4, node.val) : 8;
  };

  // Filter nodes and links
  const filteredData = useMemo(() => {
    let nodes = graphData.nodes.filter(node => {
      if (!filters[node.type]) return false;
      return true;
    });

    let links = graphData.links.filter(link => {
      const weight = link.weight || 1;
      return weight >= filters.minWeight;
    });

    return { nodes, links };
  }, [graphData, filters]);

  // Top entities by PageRank
  const topEntities = useMemo(() => {
    return [...graphData.nodes]
      .filter(n => n.metrics?.pageRank)
      .sort((a, b) => (b.metrics?.pageRank || 0) - (a.metrics?.pageRank || 0))
      .slice(0, 5);
  }, [graphData]);

  return (
    <div ref={containerRef} style={{ width: '100%', height: '100%', minHeight: '400px', overflow: 'hidden', borderRadius: '16px', position: 'relative', background: 'rgba(5, 5, 10, 0.4)' }}>

      {/* --- HUD: HEADER --- */}
      <div style={{ position: 'absolute', top: 16, left: 16, zIndex: 10, pointerEvents: 'none' }}>
        <div style={{
          display: 'flex', alignItems: 'center', gap: '8px',
          fontSize: '0.8rem', color: theme.accent.mimosa, fontWeight: '700', letterSpacing: '0.1em',
          background: 'rgba(0, 0, 0, 0.8)', padding: '8px 16px', borderRadius: '8px',
          border: `1px solid ${theme.accent.mimosa}30`,
          boxShadow: `0 0 15px ${theme.accent.mimosa}20`,
          backdropFilter: 'blur(4px)'
        }}>
          <div style={{ width: 8, height: 8, background: theme.accent.mimosa, borderRadius: '50%', animation: 'pulse 2s infinite' }} />
          ENTITY NEURAL NET
        </div>
        <div style={{ fontSize: '0.6rem', color: theme.text.dim, marginTop: '8px', fontFamily: 'monospace', marginLeft: '4px' }}>
          {loading ? 'INITIALIZING...' : `${filteredData.nodes.length} NODES // ${filteredData.links.length} LINKS`}
          {graphData.networkStats && ` // DENSITY: ${graphData.networkStats.density}`}
        </div>
      </div>

      {/* --- SEARCH BAR (Top Center) --- */}
      <div style={{ position: 'absolute', top: 16, left: '50%', transform: 'translateX(-50%)', zIndex: 10, pointerEvents: 'auto' }}>
        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
          <input
            type="text"
            placeholder="Search entities..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyPress={(e) => e.key === 'Enter' && handleSearch()}
            style={{
              background: 'rgba(0, 0, 0, 0.8)',
              border: `1px solid ${theme.glass.border}`,
              borderRadius: '20px',
              padding: '8px 16px',
              color: theme.text.bright,
              fontSize: '0.8rem',
              width: '250px',
              outline: 'none'
            }}
          />
          <button
            onClick={handleSearch}
            style={{
              background: theme.accent.teal,
              border: 'none',
              borderRadius: '20px',
              padding: '8px 16px',
              color: '#000',
              fontSize: '0.7rem',
              fontWeight: '600',
              cursor: 'pointer'
            }}
          >
            SEARCH
          </button>
        </div>
      </div>

      {/* --- HUD: INSPECTOR PANEL --- */}
      {selectedNode && (
        <div style={{
          position: 'absolute', top: 16, right: 16, bottom: 16, width: '320px',
          background: 'rgba(0, 0, 0, 0.85)', border: `1px solid ${theme.glass.border}`, borderRadius: '12px',
          padding: '20px', display: 'flex', flexDirection: 'column', gap: '16px',
          zIndex: 20, backdropFilter: 'blur(12px)', overflowY: 'auto',
          animation: 'slideInRight 0.3s cubic-bezier(0.16, 1, 0.3, 1)'
        }}>
          {/* Close Button */}
          <button
            onClick={clearSelection}
            style={{
              position: 'absolute', top: 12, right: 12,
              background: 'transparent', border: 'none', color: theme.text.dim, cursor: 'pointer', fontSize: '1.2rem'
            }}
          >
            ×
          </button>

          {/* Node Header */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            {/* Glowing Icon Placeholder */}
            <div style={{ width: '40px', height: '40px', borderRadius: '8px', background: `rgba(255, 255, 255, 0.05)`, border: `1px solid rgba(255,255,255,0.1)`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <div style={{ width: '20px', height: '20px', borderRadius: '50%', background: selectedNode.type === 'THREAT' ? theme.accent.ember : theme.accent.teal, boxShadow: `0 0 15px ${selectedNode.type === 'THREAT' ? theme.accent.ember : theme.accent.teal}` }}></div>
            </div>
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: '0.65rem', color: theme.text.dim, textTransform: 'uppercase', letterSpacing: '0.15em', marginBottom: '4px' }}>
                {selectedNode.type} NODE
              </div>
              <div style={{ fontSize: '1.05rem', fontWeight: '700', color: theme.text.bright, wordBreak: 'break-word', lineHeight: '1.2' }}>
                {selectedNode.id}
              </div>
            </div>
          </div>

          <div style={{ height: '1px', background: 'linear-gradient(90deg, transparent, rgba(255,255,255,0.1), transparent)' }} />

          {/* Advanced Metrics with Visual Bars */}
          {selectedNode.metrics && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div style={{ background: 'linear-gradient(90deg, rgba(255,255,255,0.05) 0%, transparent 100%)', padding: '12px', borderRadius: '8px', borderLeft: `2px solid ${theme.accent.teal}` }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}>
                  <div style={{ fontSize: '0.65rem', color: theme.text.dim, letterSpacing: '0.1em' }}>NETWORK DEGREE</div>
                  <div style={{ fontSize: '0.65rem', color: theme.accent.teal, fontWeight: '700' }}>{selectedNode.metrics.degree}</div>
                </div>
                {/* Visual Bar */}
                <div style={{ width: '100%', height: '4px', background: 'rgba(255,255,255,0.1)', borderRadius: '2px', overflow: 'hidden' }}>
                  <div style={{ width: `${Math.min(100, (selectedNode.metrics.degree / 20) * 100)}%`, height: '100%', background: theme.accent.teal, boxShadow: `0 0 8px ${theme.accent.teal}` }} />
                </div>
              </div>

              <div style={{ background: 'linear-gradient(90deg, rgba(255,255,255,0.05) 0%, transparent 100%)', padding: '12px', borderRadius: '8px', borderLeft: `2px solid ${theme.accent.mimosa}` }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px' }}>
                  <div style={{ fontSize: '0.65rem', color: theme.text.dim, letterSpacing: '0.1em' }}>PAGERANK INIT</div>
                  <div style={{ fontSize: '0.65rem', color: theme.accent.mimosa, fontWeight: '700' }}>{(selectedNode.metrics.pageRank * 100).toFixed(2)}%</div>
                </div>
                {/* Visual Bar */}
                <div style={{ width: '100%', height: '4px', background: 'rgba(255,255,255,0.1)', borderRadius: '2px', overflow: 'hidden' }}>
                  <div style={{ width: `${Math.min(100, selectedNode.metrics.pageRank * 500)}%`, height: '100%', background: theme.accent.mimosa, boxShadow: `0 0 8px ${theme.accent.mimosa}` }} />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                <div style={{ background: 'rgba(255,255,255,0.03)', padding: '10px', borderRadius: '6px' }}>
                  <div style={{ fontSize: '0.6rem', color: theme.text.dim, textTransform: 'uppercase' }}>Centrality</div>
                  <div style={{ fontSize: '1.2rem', color: theme.accent.warning, fontWeight: '800', fontFamily: 'monospace' }}>{(selectedNode.metrics.betweenness * 100).toFixed(1)}</div>
                </div>
                <div style={{ background: 'rgba(255,255,255,0.03)', padding: '10px', borderRadius: '6px' }}>
                  <div style={{ fontSize: '0.6rem', color: theme.text.dim, textTransform: 'uppercase' }}>Community</div>
                  <div style={{ fontSize: '1.2rem', color: theme.accent.success, fontWeight: '800', fontFamily: 'monospace' }}>C-{selectedNode.metrics.community}</div>
                </div>
              </div>
            </div>
          )}

          {/* Temporal Data */}
          {selectedNode.temporal && (
            <>
              <div style={{ fontSize: '0.7rem', color: theme.text.dim, marginTop: '8px' }}>TEMPORAL ANALYSIS</div>
              <div style={{ background: 'rgba(255,255,255,0.03)', padding: '12px', borderRadius: '8px' }}>
                <div style={{ fontSize: '0.65rem', color: theme.text.dim, marginBottom: '4px' }}>
                  First Seen: {new Date(selectedNode.temporal.firstSeen).toLocaleDateString()}
                </div>
                <div style={{ fontSize: '0.65rem', color: theme.text.dim, marginBottom: '4px' }}>
                  Last Seen: {new Date(selectedNode.temporal.lastSeen).toLocaleDateString()}
                </div>
                <div style={{ fontSize: '0.65rem', color: theme.text.dim, marginBottom: '4px' }}>
                  Frequency: {selectedNode.temporal.frequency} mentions
                </div>
                <div style={{ fontSize: '0.65rem', color: selectedNode.temporal.trend === 'increasing' ? theme.accent.ember : selectedNode.temporal.trend === 'decreasing' ? theme.accent.success : theme.text.dim }}>
                  Trend: {selectedNode.temporal.trend?.toUpperCase()}
                </div>
              </div>
            </>
          )}

          {/* Neighbors List */}
          <div style={{ flex: 1, overflowY: 'auto', minHeight: 0, paddingRight: '4px' }} className="custom-scrollbar">
            <div style={{ fontSize: '0.7rem', color: theme.text.dim, marginBottom: '12px', letterSpacing: '0.1em', borderBottom: `1px solid ${theme.glass.border}`, paddingBottom: '6px', display: 'flex', justifyContent: 'space-between' }}>
              <span>DIRECT LINKS</span>
              <span style={{ color: theme.accent.teal }}>[{highlightNodes.size - 1}]</span>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {Array.from(highlightNodes).filter(id => id !== selectedNode.id).slice(0, 20).map(id => {
                // Find the specific link to show connection details
                const link = graphData.links.find(l =>
                  ((l.source.id || l.source) === selectedNode.id && (l.target.id || l.target) === id) ||
                  ((l.target.id || l.target) === selectedNode.id && (l.source.id || l.source) === id)
                );
                const weight = link?.weight || 1;
                const strengthColor = weight > 2 ? theme.accent.ember : weight > 1 ? theme.accent.warning : theme.accent.teal;
                const nodeRef = graphData.nodes.find(n => n.id === id);

                return (
                  <div key={id} style={{
                    padding: '10px', borderRadius: '8px',
                    background: 'rgba(20, 25, 30, 0.4)', border: `1px solid rgba(255,255,255,0.05)`,
                    position: 'relative', overflow: 'hidden',
                    cursor: 'pointer', transition: 'all 0.2s'
                  }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.background = 'rgba(30, 35, 45, 0.6)';
                      e.currentTarget.style.borderColor = 'rgba(255,255,255,0.1)';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.background = 'rgba(20, 25, 30, 0.4)';
                      e.currentTarget.style.borderColor = 'rgba(255,255,255,0.05)';
                    }}
                    onClick={() => {
                      if (nodeRef) handleNodeClick(nodeRef);
                    }}
                  >
                    {/* Left Colored Edge for Strength */}
                    <div style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: '3px', background: strengthColor, boxShadow: `0 0 10px ${strengthColor}` }} />

                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', paddingLeft: '8px' }}>
                      <div style={{ maxWidth: '170px' }}>
                        <div style={{ fontSize: '0.6rem', color: theme.text.dim, textTransform: 'uppercase', marginBottom: '2px' }}>{nodeRef?.type || 'UNKNOWN'}</div>
                        <div style={{ fontSize: '0.75rem', color: theme.text.bright, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{id}</div>
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end' }}>
                        <span style={{ fontSize: '0.55rem', color: theme.text.dim, letterSpacing: '0.05em' }}>LINK STRENGTH</span>
                        <span style={{ fontSize: '0.8rem', color: strengthColor, fontWeight: '800', fontFamily: 'monospace' }}>{weight.toFixed(1)}</span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* --- Analytics Panel (Left Side, Collapsible) --- */}
      {showAnalytics && (
        <div style={{
          position: 'absolute', top: 80, left: 16, width: '280px',
          background: 'rgba(5, 10, 15, 0.85)', border: `1px solid rgba(255,255,255,0.08)`, borderRadius: '12px',
          padding: '20px', zIndex: 15, backdropFilter: 'blur(16px)',
          animation: 'slideInLeft 0.3s cubic-bezier(0.16, 1, 0.3, 1)',
          display: 'flex', flexDirection: 'column', gap: '16px',
          boxShadow: '0 10px 30px rgba(0,0,0,0.5)'
        }}>
          <div style={{ fontSize: '0.75rem', color: theme.accent.teal, fontWeight: '700', letterSpacing: '0.15em', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <div style={{ width: '6px', height: '6px', background: theme.accent.teal, borderRadius: '50%', boxShadow: `0 0 10px ${theme.accent.teal}` }} />
            NETWORK ANALYTICS
          </div>

          {graphData.networkStats && (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
              <div style={{ background: 'rgba(255,255,255,0.03)', padding: '10px', borderRadius: '6px' }}>
                <div style={{ fontSize: '0.55rem', color: theme.text.dim, textTransform: 'uppercase', marginBottom: '4px' }}>Total Nodes</div>
                <div style={{ fontSize: '1.1rem', color: theme.text.bright, fontWeight: '700' }}>{graphData.networkStats.totalNodes}</div>
              </div>
              <div style={{ background: 'rgba(255,255,255,0.03)', padding: '10px', borderRadius: '6px' }}>
                <div style={{ fontSize: '0.55rem', color: theme.text.dim, textTransform: 'uppercase', marginBottom: '4px' }}>Total Links</div>
                <div style={{ fontSize: '1.1rem', color: theme.text.bright, fontWeight: '700' }}>{graphData.networkStats.totalLinks}</div>
              </div>
              <div style={{ background: 'rgba(255,255,255,0.03)', padding: '10px', borderRadius: '6px' }}>
                <div style={{ fontSize: '0.55rem', color: theme.text.dim, textTransform: 'uppercase', marginBottom: '4px' }}>Avg Degree</div>
                <div style={{ fontSize: '1.1rem', color: theme.accent.mimosa, fontWeight: '700' }}>{graphData.networkStats.averageDegree.toFixed(1)}</div>
              </div>
              <div style={{ background: 'rgba(255,255,255,0.03)', padding: '10px', borderRadius: '6px' }}>
                <div style={{ fontSize: '0.55rem', color: theme.text.dim, textTransform: 'uppercase', marginBottom: '4px' }}>Strong Links</div>
                <div style={{ fontSize: '1.1rem', color: theme.accent.teal, fontWeight: '700' }}>{graphData.networkStats.strongLinks}</div>
              </div>
            </div>
          )}

          {topEntities.length > 0 && (
            <div>
              <div style={{ fontSize: '0.65rem', color: theme.accent.mimosa, marginBottom: '8px', fontWeight: '700', letterSpacing: '0.1em' }}>
                TOP ENTITIES (PAGERANK)
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                {topEntities.map((node, idx) => (
                  <div key={node.id} style={{
                    padding: '8px 10px', background: 'rgba(255,255,255,0.02)', borderRadius: '4px',
                    display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer',
                    transition: 'background 0.2s', borderLeft: `2px solid ${theme.accent.mimosa}50`
                  }}
                    onMouseEnter={(e) => e.currentTarget.style.background = 'rgba(255,255,255,0.06)'}
                    onMouseLeave={(e) => e.currentTarget.style.background = 'rgba(255,255,255,0.02)'}
                    onClick={() => handleNodeClick(node)}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <span style={{ fontSize: '0.6rem', color: theme.text.dim }}>{idx + 1}.</span>
                      <span style={{ fontSize: '0.75rem', color: theme.text.bright, maxWidth: '130px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{node.id}</span>
                    </div>
                    <span style={{ fontSize: '0.7rem', color: theme.accent.mimosa, fontWeight: '600', fontFamily: 'monospace' }}>{(node.metrics?.pageRank * 100).toFixed(1)}%</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {graphData.communities && graphData.communities.length > 0 && (
            <div>
              <div style={{ fontSize: '0.65rem', color: theme.accent.warning, marginBottom: '8px', fontWeight: '700', letterSpacing: '0.1em' }}>
                ACTIVE CLUSTERS [{graphData.communities.length}]
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                {graphData.communities.slice(0, 5).map((comm, idx) => {
                  const riskColor = comm.riskLevel === 'high' ? theme.accent.ember : comm.riskLevel === 'medium' ? theme.accent.warning : theme.accent.success;
                  return (
                    <div key={comm.id} style={{
                      padding: '8px 10px', background: 'rgba(255,255,255,0.02)', borderRadius: '4px',
                      display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderLeft: `2px solid ${riskColor}80`
                    }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <span style={{ fontSize: '0.65rem', color: theme.text.bright, fontWeight: '600' }}>C-{comm.id}</span>
                        <span style={{ fontSize: '0.6rem', color: theme.text.dim }}>{comm.size} Nodes</span>
                      </div>
                      <span style={{
                        fontSize: '0.6rem', fontWeight: '700', padding: '2px 6px', borderRadius: '4px', background: `${riskColor}20`, color: riskColor
                      }}>
                        {comm.riskLevel.toUpperCase()}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* --- HUD: CONTROLS (Bottom Left) --- */}
      <div style={{
        position: 'absolute', bottom: 16, left: 16, zIndex: 10,
        display: 'flex', gap: '8px', flexDirection: 'column'
      }}>
        {/* Filter Buttons */}
        <div style={{ display: 'flex', gap: '8px' }}>
          {['THREAT', 'CHANNEL'].map(type => (
            <button
              key={type}
              onClick={() => setFilters(prev => ({ ...prev, [type]: !prev[type] }))}
              style={{
                background: filters[type] ? (type === 'THREAT' ? theme.accent.ember : theme.accent.teal) : 'rgba(0,0,0,0.6)',
                color: filters[type] ? '#000' : theme.text.dim,
                border: `1px solid ${filters[type] ? 'transparent' : theme.glass.border}`,
                padding: '6px 12px', borderRadius: '20px', fontSize: '0.7rem', fontWeight: '600',
                cursor: 'pointer', transition: 'all 0.2s'
              }}
            >
              {type}S
            </button>
          ))}
        </div>

        {/* Mode Buttons */}
        <div style={{ display: 'flex', gap: '8px' }}>
          <button
            onClick={togglePathMode}
            style={{
              background: pathMode ? theme.accent.mimosa : 'rgba(0,0,0,0.6)',
              color: pathMode ? '#000' : theme.text.dim,
              border: `1px solid ${pathMode ? 'transparent' : theme.glass.border}`,
              padding: '6px 12px', borderRadius: '20px', fontSize: '0.7rem', fontWeight: '600',
              cursor: 'pointer', transition: 'all 0.2s'
            }}
          >
            🔍 PATH MODE
          </button>

          <button
            onClick={() => setShowCommunities(!showCommunities)}
            style={{
              background: showCommunities ? theme.accent.warning : 'rgba(0,0,0,0.6)',
              color: showCommunities ? '#000' : theme.text.dim,
              border: `1px solid ${showCommunities ? 'transparent' : theme.glass.border}`,
              padding: '6px 12px', borderRadius: '20px', fontSize: '0.7rem', fontWeight: '600',
              cursor: 'pointer', transition: 'all 0.2s'
            }}
          >
            🎨 CLUSTERS
          </button>

          <button
            onClick={() => setShowAnalytics(!showAnalytics)}
            style={{
              background: showAnalytics ? theme.accent.teal : 'rgba(0,0,0,0.6)',
              color: showAnalytics ? '#000' : theme.text.dim,
              border: `1px solid ${showAnalytics ? 'transparent' : theme.glass.border}`,
              padding: '6px 12px', borderRadius: '20px', fontSize: '0.7rem', fontWeight: '600',
              cursor: 'pointer', transition: 'all 0.2s'
            }}
          >
            📊 ANALYTICS
          </button>
        </div>

        {/* Path Mode UI */}
        {pathMode && (
          <div style={{
            background: 'rgba(0, 0, 0, 0.8)',
            border: `1px solid ${theme.glass.border}`,
            borderRadius: '8px',
            padding: '12px',
            fontSize: '0.7rem',
            color: theme.text.bright
          }}>
            <div style={{ marginBottom: '8px', color: theme.accent.mimosa, fontWeight: '600' }}>PATH FINDER</div>
            <div style={{ fontSize: '0.65rem', color: theme.text.dim, marginBottom: '4px' }}>
              From: {pathFrom ? pathFrom.id : 'Click a node'}
            </div>
            <div style={{ fontSize: '0.65rem', color: theme.text.dim, marginBottom: '8px' }}>
              To: {pathTo ? pathTo.id : 'Click another node'}
            </div>

            {pathFrom && pathTo && (
              <button
                onClick={handlePathFinding}
                style={{
                  background: theme.accent.teal,
                  border: 'none',
                  borderRadius: '4px',
                  padding: '6px 12px',
                  color: '#000',
                  fontSize: '0.65rem',
                  fontWeight: '600',
                  cursor: 'pointer',
                  width: '100%'
                }}
              >
                FIND PATH
              </button>
            )}

            {pathData && pathData.found && (
              <div style={{ marginTop: '8px', fontSize: '0.65rem', color: theme.accent.success }}>
                ✓ Path found: {pathData.distance} hops
              </div>
            )}
          </div>
        )}
      </div>

      {/* --- Legend (Bottom Right) --- */}
      {showLegend && (
        <div style={{
          position: 'absolute', bottom: 16, right: 16, zIndex: 10,
          background: 'rgba(0, 0, 0, 0.8)', border: `1px solid ${theme.glass.border}`, borderRadius: '8px',
          padding: '12px', fontSize: '0.65rem', color: theme.text.dim
        }}>
          <div style={{ marginBottom: '8px', color: theme.text.bright, fontWeight: '600' }}>LEGEND</div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
            <div style={{ width: 12, height: 12, background: theme.accent.teal, borderRadius: '50%' }} />
            <span>Channel</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
            <div style={{ width: 12, height: 12, background: theme.accent.ember, borderRadius: '50%' }} />
            <span>Critical Threat</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
            <div style={{ width: 12, height: 12, background: theme.accent.warning, borderRadius: '50%' }} />
            <span>Threat</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <div style={{ width: 20, height: 2, background: theme.accent.teal }} />
            <span>Strong Link</span>
          </div>
        </div>
      )}

      {loading && (
        <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', color: theme.text.dim, fontSize: '0.9rem', zIndex: 5 }}>
          CONSTRUCTING TOPOLOGY...
        </div>
      )}

      {/* Grid Pattern */}
      <div style={{
        position: 'absolute', inset: 0, zIndex: 0, pointerEvents: 'none',
        backgroundImage: `radial-gradient(${theme.accent.teal}15 1px, transparent 1px)`,
        backgroundSize: '40px 40px',
        opacity: 0.15,
        maskImage: 'radial-gradient(ellipse at center, black 40%, transparent 80%)',
        WebkitMaskImage: 'radial-gradient(ellipse at center, black 40%, transparent 80%)'
      }} />

      <ForceGraph3D
        ref={fgRef}
        width={dimensions.width}
        height={dimensions.height}
        graphData={filteredData}
        nodeLabel={node => {
          const metrics = node.metrics ? `\nDegree: ${node.metrics.degree}\nPageRank: ${(node.metrics.pageRank * 100).toFixed(1)}%\nCommunity: ${node.metrics.community}` : '';
          return `ID: ${node.id}\nTYPE: ${node.type}${metrics}`;
        }}
        linkLabel={link => {
          const s = typeof link.source === 'object' ? link.source.id : link.source;
          const t = typeof link.target === 'object' ? link.target.id : link.target;
          return `CONNECTION\n${s} ⟷ ${t}\nWeight: ${link.weight || 1}`;
        }}
        nodeColor={getNodeColor}
        nodeVal={getNodeSize}
        nodeResolution={24}
        nodeOpacity={0.9}

        // Link Logic
        linkColor={link => {
          const isHighlighted = highlightLinks.has(link);
          if (isHighlighted) return theme.accent.teal;
          if (selectedNode || pathData) return 'rgba(255,255,255,0.02)';

          // Enhanced general link color based on weight for visibility
          const weight = link.weight || 1;
          if (weight > 2) return `${theme.accent.ember}80`;
          if (weight > 1) return `${theme.accent.warning}60`;
          return link.color || 'rgba(255,255,255,0.2)';
        }}
        linkWidth={link => {
          const isHighlighted = highlightLinks.has(link);
          if (isHighlighted) return 4;
          return (link.weight || 1) * 0.8;
        }}
        linkDirectionalParticles={link => {
          if (highlightLinks.has(link)) return 4;
          return (link.weight || 1) > 1 ? 1 : 0; // Show slow particles on active connections
        }}
        linkDirectionalParticleSpeed={link => highlightLinks.has(link) ? 0.006 : 0.002}
        linkDirectionalParticleWidth={2}

        // Scene Logic
        backgroundColor="rgba(0,0,0,0)"
        showNavInfo={false}
        onNodeClick={handleNodeClick}
        onBackgroundClick={clearSelection}
        onNodeHover={node => setHoverNode(node)}
        cooldownTime={3000}
        warmupTicks={100}
      />
    </div>
  );
};

export default EntityNetworkGraph;
