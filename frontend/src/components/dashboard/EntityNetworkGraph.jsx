import React, { useRef, useEffect, useState } from 'react';
import ForceGraph3D from 'react-force-graph-3d';
import { useResizeObserver } from "../../hooks/useResizeObserver";
import client from '../../api/client';
import { theme } from '../../theme';

const EntityNetworkGraph = () => {
  const fgRef = useRef();
  const containerRef = useRef();
  const [dimensions, setDimensions] = useState({ width: 600, height: 400 });
  const [graphData, setGraphData] = useState({ nodes: [], links: [] });
  const [loading, setLoading] = useState(true);

  // Interaction State
  const [selectedNode, setSelectedNode] = useState(null);
  const [highlightNodes, setHighlightNodes] = useState(new Set());
  const [highlightLinks, setHighlightLinks] = useState(new Set());
  const [hoverNode, setHoverNode] = useState(null);

  // Filters
  const [filters, setFilters] = useState({
    SHOW_ALL: true,
    THREAT: true,
    CHANNEL: true,
    SAFE: true
  });

  useEffect(() => {
    const fetchTopology = async () => {
      try {
        const res = await client.get('/analytics/entity-network');

        // Prevent graph jitter if data hasn't changed meaningfully
        setGraphData(prev => {
          if (JSON.stringify(prev) === JSON.stringify(res.data)) return prev;
          return res.data;
        });
        setLoading(false);
      } catch (err) {
        console.error("Failed to fetch entity network", err);
      }
    };
    fetchTopology();
    const interval = setInterval(fetchTopology, 15000); // 15s polling
    return () => clearInterval(interval);
  }, []);

  // Update highlights when selection changes
  useEffect(() => {
    const newHighlightNodes = new Set();
    const newHighlightLinks = new Set();

    if (selectedNode) {
      newHighlightNodes.add(selectedNode.id);
      graphData.links.forEach(link => {
        // react-force-graph parses source/target into objects, handle both cases just in case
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

    setHighlightNodes(newHighlightNodes);
    setHighlightLinks(newHighlightLinks);
  }, [selectedNode, graphData]);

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
    if (fgRef.current) {
      fgRef.current.d3Force('charge').strength(-120);
      fgRef.current.d3Force('link').distance(50);
    }
  }, [graphData]);

  const handleNodeClick = (node) => {
    setSelectedNode(node);

    // Focus camera
    if (fgRef.current) {
      const distance = 150;
      const distRatio = 1 + distance / Math.hypot(node.x, node.y, node.z);

      fgRef.current.cameraPosition(
        { x: node.x * distRatio, y: node.y * distRatio, z: node.z * distRatio }, // new position
        { x: node.x, y: node.y, z: node.z }, // lookAt ({ x, y, z })
        2000 // ms
      );
    }
  };

  const clearSelection = () => {
    setSelectedNode(null);
    setHighlightNodes(new Set());
    setHighlightLinks(new Set());
  };

  // Helper to determine node color based on state
  const getNodeColor = (node) => {
    // If something is selected and this node isn't part of the highlight, dim it
    if (selectedNode && !highlightNodes.has(node.id)) {
      return 'rgba(255, 255, 255, 0.1)';
    }

    if (node.type === 'CHANNEL') return theme.accent.cyan;
    if (node.type === 'THREAT') {
      if (node.risk?.includes('CRITICAL')) return theme.accent.red;
      return theme.accent.yellow;
    }
    return theme.accent.purple;
  };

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
          {loading ? 'INITIALIZING...' : `${graphData.nodes.length} NODES // ${graphData.links.length} CONNECTIONS`}
        </div>
      </div>

      {/* --- HUD: INSPECTOR PANEL --- */}
      {selectedNode && (
        <div style={{
          position: 'absolute', top: 16, right: 16, bottom: 16, width: '280px',
          background: 'rgba(0, 0, 0, 0.85)', border: `1px solid ${theme.border}`, borderRadius: '12px',
          padding: '20px', display: 'flex', flexDirection: 'column', gap: '16px',
          zIndex: 20, backdropFilter: 'blur(12px)',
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

          {/* Metrics */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
            <div style={{ background: 'rgba(255,255,255,0.03)', padding: '10px', borderRadius: '8px' }}>
              <div style={{ fontSize: '0.6rem', color: theme.text.muted }}>CENTRALITY</div>
              <div style={{ fontSize: '1rem', color: theme.accent.cyan }}>{selectedNode.val || 1}</div>
            </div>
            <div style={{ background: 'rgba(255,255,255,0.03)', padding: '10px', borderRadius: '8px' }}>
              <div style={{ fontSize: '0.6rem', color: theme.text.muted }}>THREAT LVL</div>
              <div style={{ fontSize: '1rem', color: selectedNode.type === 'THREAT' ? theme.accent.red : theme.accent.green }}>
                {selectedNode.type === 'THREAT' ? 'HIGH' : 'LOW'}
              </div>
            </div>
          </div>

          {/* Neighbors List */}
          <div style={{ flex: 1, overflowY: 'auto', minHeight: 0 }}>
            <div style={{ fontSize: '0.7rem', color: theme.text.muted, marginBottom: '8px', letterSpacing: '0.05em' }}>
              CONNECTIONS ({highlightNodes.size - 1})
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
              {Array.from(highlightNodes).filter(id => id !== selectedNode.id).map(id => (
                <div key={id} style={{
                  fontSize: '0.8rem', padding: '6px 10px', borderRadius: '4px',
                  background: 'rgba(255,255,255,0.05)', color: theme.text.secondary,
                  borderLeft: `2px solid ${theme.accent.cyan}`
                }}>
                  {id}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* --- HUD: FILTERS (Bottom Left) --- */}
      <div style={{
        position: 'absolute', bottom: 16, left: 16, zIndex: 10,
        display: 'flex', gap: '8px'
      }}>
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
        graphData={graphData}
        nodeLabel={node => `${node.id} (${node.type})`}
        nodeColor={getNodeColor}
        nodeVal={node => node.val || 1}
        nodeResolution={8}

        // Link Logic
        linkColor={link => {
          if (highlightLinks.has(link)) return theme.accent.cyan; // Highlight color
          if (selectedNode) return 'rgba(255,255,255,0.02)'; // Dim if not highlighted
          return 'rgba(255,255,255,0.15)'; // Default
        }}
        linkWidth={link => highlightLinks.has(link) ? 2 : 1}
        linkOpacity={link => highlightLinks.has(link) ? 0.8 : 0.2}
        linkDirectionalParticles={link => highlightLinks.has(link) ? 2 : 0}
        linkDirectionalParticleSpeed={0.005}

        // Scene Logic
        backgroundColor="rgba(0,0,0,0)"
        showNavInfo={false}
        onNodeClick={handleNodeClick}
        onBackgroundClick={clearSelection}
      />
    </div>
  );
};

export default EntityNetworkGraph;
