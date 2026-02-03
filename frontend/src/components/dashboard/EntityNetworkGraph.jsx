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
      fgRef.current.d3Force('charge').strength(-150);
      fgRef.current.d3Force('link').distance(link => {
        // Stronger links should be shorter
        return 80 - (link.weight || 1) * 10;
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
        theme.accent.cyan,
        theme.accent.purple,
        theme.accent.yellow,
        theme.accent.red,
        theme.accent.green,
        '#ff00ff',
        '#00ffff',
        '#ffff00'
      ];
      return communityColors[node.metrics.community % communityColors.length];
    }

    if (node.type === 'CHANNEL') return theme.accent.cyan;
    if (node.type === 'THREAT') {
      if (node.risk?.includes('CRITICAL')) return theme.accent.red;
      return theme.accent.yellow;
    }
    return theme.accent.purple;
  };

  // Node size based on importance (PageRank or degree)
  const getNodeSize = (node) => {
    if (node.metrics?.pageRank) {
      return 10 + node.metrics.pageRank * 100;
    }
    return node.val || 10;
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
          fontSize: '0.8rem', color: theme.accent.purple, fontWeight: '700', letterSpacing: '0.1em',
          background: 'rgba(0, 0, 0, 0.8)', padding: '8px 16px', borderRadius: '8px',
          border: `1px solid ${theme.accent.purple}30`,
          boxShadow: `0 0 15px ${theme.accent.purple}20`,
          backdropFilter: 'blur(4px)'
        }}>
          <div style={{ width: 8, height: 8, background: theme.accent.purple, borderRadius: '50%', animation: 'pulse 2s infinite' }} />
          ENTITY NEURAL NET
        </div>
        <div style={{ fontSize: '0.6rem', color: theme.text.muted, marginTop: '8px', fontFamily: 'monospace', marginLeft: '4px' }}>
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
              border: `1px solid ${theme.border}`,
              borderRadius: '20px',
              padding: '8px 16px',
              color: theme.text.primary,
              fontSize: '0.8rem',
              width: '250px',
              outline: 'none'
            }}
          />
          <button
            onClick={handleSearch}
            style={{
              background: theme.accent.cyan,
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
          background: 'rgba(0, 0, 0, 0.85)', border: `1px solid ${theme.border}`, borderRadius: '12px',
          padding: '20px', display: 'flex', flexDirection: 'column', gap: '16px',
          zIndex: 20, backdropFilter: 'blur(12px)', overflowY: 'auto',
          animation: 'slideInRight 0.3s cubic-bezier(0.16, 1, 0.3, 1)'
        }}>
          {/* Close Button */}
          <button
            onClick={clearSelection}
            style={{
              position: 'absolute', top: 12, right: 12,
              background: 'transparent', border: 'none', color: theme.text.muted, cursor: 'pointer', fontSize: '1.2rem'
            }}
          >
            ×
          </button>

          {/* Node Header */}
          <div>
            <div style={{ fontSize: '0.7rem', color: theme.text.muted, textTransform: 'uppercase', letterSpacing: '0.1em' }}>
              {selectedNode.type}
            </div>
            <div style={{ fontSize: '1.1rem', fontWeight: '600', color: theme.text.primary, wordBreak: 'break-word', marginTop: '4px' }}>
              {selectedNode.id}
            </div>
          </div>

          <div style={{ height: '1px', background: theme.border }} />

          {/* Advanced Metrics */}
          {selectedNode.metrics && (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
              <div style={{ background: 'rgba(255,255,255,0.03)', padding: '10px', borderRadius: '8px' }}>
                <div style={{ fontSize: '0.6rem', color: theme.text.muted }}>DEGREE</div>
                <div style={{ fontSize: '1rem', color: theme.accent.cyan }}>{selectedNode.metrics.degree}</div>
              </div>
              <div style={{ background: 'rgba(255,255,255,0.03)', padding: '10px', borderRadius: '8px' }}>
                <div style={{ fontSize: '0.6rem', color: theme.text.muted }}>PAGERANK</div>
                <div style={{ fontSize: '1rem', color: theme.accent.purple }}>{(selectedNode.metrics.pageRank * 100).toFixed(2)}%</div>
              </div>
              <div style={{ background: 'rgba(255,255,255,0.03)', padding: '10px', borderRadius: '8px' }}>
                <div style={{ fontSize: '0.6rem', color: theme.text.muted }}>CENTRALITY</div>
                <div style={{ fontSize: '1rem', color: theme.accent.yellow }}>{(selectedNode.metrics.betweenness * 100).toFixed(1)}</div>
              </div>
              <div style={{ background: 'rgba(255,255,255,0.03)', padding: '10px', borderRadius: '8px' }}>
                <div style={{ fontSize: '0.6rem', color: theme.text.muted }}>COMMUNITY</div>
                <div style={{ fontSize: '1rem', color: theme.accent.green }}>{selectedNode.metrics.community}</div>
              </div>
            </div>
          )}

          {/* Temporal Data */}
          {selectedNode.temporal && (
            <>
              <div style={{ fontSize: '0.7rem', color: theme.text.muted, marginTop: '8px' }}>TEMPORAL ANALYSIS</div>
              <div style={{ background: 'rgba(255,255,255,0.03)', padding: '12px', borderRadius: '8px' }}>
                <div style={{ fontSize: '0.65rem', color: theme.text.muted, marginBottom: '4px' }}>
                  First Seen: {new Date(selectedNode.temporal.firstSeen).toLocaleDateString()}
                </div>
                <div style={{ fontSize: '0.65rem', color: theme.text.muted, marginBottom: '4px' }}>
                  Last Seen: {new Date(selectedNode.temporal.lastSeen).toLocaleDateString()}
                </div>
                <div style={{ fontSize: '0.65rem', color: theme.text.muted, marginBottom: '4px' }}>
                  Frequency: {selectedNode.temporal.frequency} mentions
                </div>
                <div style={{ fontSize: '0.65rem', color: selectedNode.temporal.trend === 'increasing' ? theme.accent.red : selectedNode.temporal.trend === 'decreasing' ? theme.accent.green : theme.text.muted }}>
                  Trend: {selectedNode.temporal.trend?.toUpperCase()}
                </div>
              </div>
            </>
          )}

          {/* Neighbors List */}
          <div style={{ flex: 1, overflowY: 'auto', minHeight: 0 }}>
            <div style={{ fontSize: '0.7rem', color: theme.text.muted, marginBottom: '8px', letterSpacing: '0.05em' }}>
              CONNECTIONS ({highlightNodes.size - 1})
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
              {Array.from(highlightNodes).filter(id => id !== selectedNode.id).slice(0, 10).map(id => (
                <div key={id} style={{
                  fontSize: '0.75rem', padding: '6px 10px', borderRadius: '4px',
                  background: 'rgba(255,255,255,0.05)', color: theme.text.secondary,
                  borderLeft: `2px solid ${theme.accent.cyan}`,
                  cursor: 'pointer'
                }}
                  onClick={() => {
                    const node = graphData.nodes.find(n => n.id === id);
                    if (node) handleNodeClick(node);
                  }}
                >
                  {id}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* --- Analytics Panel (Left Side, Collapsible) --- */}
      {showAnalytics && (
        <div style={{
          position: 'absolute', top: 80, left: 16, width: '250px',
          background: 'rgba(0, 0, 0, 0.85)', border: `1px solid ${theme.border}`, borderRadius: '12px',
          padding: '16px', zIndex: 15, backdropFilter: 'blur(12px)',
          animation: 'slideInLeft 0.3s cubic-bezier(0.16, 1, 0.3, 1)'
        }}>
          <div style={{ fontSize: '0.7rem', color: theme.accent.cyan, marginBottom: '12px', fontWeight: '600', letterSpacing: '0.1em' }}>
            NETWORK ANALYTICS
          </div>

          {graphData.networkStats && (
            <>
              <div style={{ fontSize: '0.65rem', color: theme.text.muted, marginBottom: '4px' }}>
                Total Nodes: {graphData.networkStats.totalNodes}
              </div>
              <div style={{ fontSize: '0.65rem', color: theme.text.muted, marginBottom: '4px' }}>
                Total Links: {graphData.networkStats.totalLinks}
              </div>
              <div style={{ fontSize: '0.65rem', color: theme.text.muted, marginBottom: '4px' }}>
                Avg Degree: {graphData.networkStats.averageDegree}
              </div>
              <div style={{ fontSize: '0.65rem', color: theme.text.muted, marginBottom: '12px' }}>
                Strong Links: {graphData.networkStats.strongLinks}
              </div>
            </>
          )}

          {topEntities.length > 0 && (
            <>
              <div style={{ fontSize: '0.65rem', color: theme.accent.purple, marginTop: '12px', marginBottom: '8px', fontWeight: '600' }}>
                TOP ENTITIES (PAGERANK)
              </div>
              {topEntities.map((node, idx) => (
                <div key={node.id} style={{
                  fontSize: '0.65rem', color: theme.text.secondary, marginBottom: '4px',
                  display: 'flex', justifyContent: 'space-between', cursor: 'pointer'
                }}
                  onClick={() => handleNodeClick(node)}
                >
                  <span>{idx + 1}. {node.id.substring(0, 20)}</span>
                  <span style={{ color: theme.accent.cyan }}>{(node.metrics?.pageRank * 100).toFixed(1)}%</span>
                </div>
              ))}
            </>
          )}

          {graphData.communities && graphData.communities.length > 0 && (
            <>
              <div style={{ fontSize: '0.65rem', color: theme.accent.yellow, marginTop: '12px', marginBottom: '8px', fontWeight: '600' }}>
                COMMUNITIES: {graphData.communities.length}
              </div>
              {graphData.communities.slice(0, 5).map((comm, idx) => (
                <div key={comm.id} style={{
                  fontSize: '0.65rem', color: theme.text.secondary, marginBottom: '4px',
                  display: 'flex', justifyContent: 'space-between'
                }}>
                  <span>C{comm.id}: {comm.size} members</span>
                  <span style={{
                    color: comm.riskLevel === 'high' ? theme.accent.red : comm.riskLevel === 'medium' ? theme.accent.yellow : theme.accent.green
                  }}>
                    {comm.riskLevel.toUpperCase()}
                  </span>
                </div>
              ))}
            </>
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
                background: filters[type] ? (type === 'THREAT' ? theme.accent.red : theme.accent.cyan) : 'rgba(0,0,0,0.6)',
                color: filters[type] ? '#000' : theme.text.muted,
                border: `1px solid ${filters[type] ? 'transparent' : theme.border}`,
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
              background: pathMode ? theme.accent.purple : 'rgba(0,0,0,0.6)',
              color: pathMode ? '#000' : theme.text.muted,
              border: `1px solid ${pathMode ? 'transparent' : theme.border}`,
              padding: '6px 12px', borderRadius: '20px', fontSize: '0.7rem', fontWeight: '600',
              cursor: 'pointer', transition: 'all 0.2s'
            }}
          >
            🔍 PATH MODE
          </button>

          <button
            onClick={() => setShowCommunities(!showCommunities)}
            style={{
              background: showCommunities ? theme.accent.yellow : 'rgba(0,0,0,0.6)',
              color: showCommunities ? '#000' : theme.text.muted,
              border: `1px solid ${showCommunities ? 'transparent' : theme.border}`,
              padding: '6px 12px', borderRadius: '20px', fontSize: '0.7rem', fontWeight: '600',
              cursor: 'pointer', transition: 'all 0.2s'
            }}
          >
            🎨 CLUSTERS
          </button>

          <button
            onClick={() => setShowAnalytics(!showAnalytics)}
            style={{
              background: showAnalytics ? theme.accent.cyan : 'rgba(0,0,0,0.6)',
              color: showAnalytics ? '#000' : theme.text.muted,
              border: `1px solid ${showAnalytics ? 'transparent' : theme.border}`,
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
            border: `1px solid ${theme.border}`,
            borderRadius: '8px',
            padding: '12px',
            fontSize: '0.7rem',
            color: theme.text.primary
          }}>
            <div style={{ marginBottom: '8px', color: theme.accent.purple, fontWeight: '600' }}>PATH FINDER</div>
            <div style={{ fontSize: '0.65rem', color: theme.text.muted, marginBottom: '4px' }}>
              From: {pathFrom ? pathFrom.id : 'Click a node'}
            </div>
            <div style={{ fontSize: '0.65rem', color: theme.text.muted, marginBottom: '8px' }}>
              To: {pathTo ? pathTo.id : 'Click another node'}
            </div>

            {pathFrom && pathTo && (
              <button
                onClick={handlePathFinding}
                style={{
                  background: theme.accent.cyan,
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
              <div style={{ marginTop: '8px', fontSize: '0.65rem', color: theme.accent.green }}>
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
          background: 'rgba(0, 0, 0, 0.8)', border: `1px solid ${theme.border}`, borderRadius: '8px',
          padding: '12px', fontSize: '0.65rem', color: theme.text.secondary
        }}>
          <div style={{ marginBottom: '8px', color: theme.text.primary, fontWeight: '600' }}>LEGEND</div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
            <div style={{ width: 12, height: 12, background: theme.accent.cyan, borderRadius: '50%' }} />
            <span>Channel</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
            <div style={{ width: 12, height: 12, background: theme.accent.red, borderRadius: '50%' }} />
            <span>Critical Threat</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
            <div style={{ width: 12, height: 12, background: theme.accent.yellow, borderRadius: '50%' }} />
            <span>Threat</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <div style={{ width: 20, height: 2, background: theme.accent.cyan }} />
            <span>Strong Link</span>
          </div>
        </div>
      )}

      {loading && (
        <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', color: theme.text.muted, fontSize: '0.9rem', zIndex: 5 }}>
          CONSTRUCTING TOPOLOGY...
        </div>
      )}

      {/* Grid Pattern */}
      <div style={{
        position: 'absolute', inset: 0, zIndex: 0, pointerEvents: 'none',
        backgroundImage: `radial-gradient(${theme.accent.purple}10 1px, transparent 1px)`,
        backgroundSize: '30px 30px',
        opacity: 0.2
      }} />

      <ForceGraph3D
        ref={fgRef}
        width={dimensions.width}
        height={dimensions.height}
        graphData={filteredData}
        nodeLabel={node => {
          const metrics = node.metrics ? `\nDegree: ${node.metrics.degree} | PageRank: ${(node.metrics.pageRank * 100).toFixed(1)}%` : '';
          return `${node.id} (${node.type})${metrics}`;
        }}
        nodeColor={getNodeColor}
        nodeVal={getNodeSize}
        nodeResolution={16}

        // Link Logic
        linkColor={link => {
          const isHighlighted = highlightLinks.has(link);
          if (isHighlighted) return theme.accent.cyan;
          if (selectedNode || pathData) return 'rgba(255,255,255,0.02)';
          return link.color || 'rgba(255,255,255,0.15)';
        }}
        linkWidth={link => {
          const isHighlighted = highlightLinks.has(link);
          if (isHighlighted) return 3;
          return (link.weight || 1) * 0.5;
        }}
        linkDirectionalParticles={link => highlightLinks.has(link) ? 3 : 0}
        linkDirectionalParticleSpeed={0.006}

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
