import React, { useRef, useEffect, useState } from 'react';
import ForceGraph3D from 'react-force-graph-3d';
import { useResizeObserver } from "../../hooks/useResizeObserver"; // We'll create this hook or use a simple one
import { ShieldAlert, Database, Server, Globe } from 'lucide-react';
import { theme } from '../../theme';

import client from '../../api/client';

const NetworkGraph = () => {
  const fgRef = useRef();
  const containerRef = useRef();
  const [dimensions, setDimensions] = useState({ width: 600, height: 400 });
  const [graphData, setGraphData] = useState({ nodes: [], links: [] });

  useEffect(() => {
    const fetchTopology = async () => {
      try {
        const res = await client.get('/analytics/topology');
        setGraphData(res.data);
      } catch (err) {
        console.error("Failed to fetch topology", err);
      }
    };
    fetchTopology();
    const interval = setInterval(fetchTopology, 10000); // Refresh topology every 10s
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    // Responsive fit
    if (fgRef.current) {
      fgRef.current.d3Force('charge').strength(-120);
    }

    // Auto-rotate camera slowly
    let angle = 0;
    const interval = setInterval(() => {
      if (fgRef.current) {
        // angle += 0.003;
        // fgRef.current.cameraPosition({
        //   x: 100 * Math.sin(angle),
        //   z: 100 * Math.cos(angle)
        // });
      }
    }, 10);
    return () => clearInterval(interval);
  }, []);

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

  return (
    <div ref={containerRef} style={{ width: '100%', height: '100%', minHeight: '400px', overflow: 'hidden', borderRadius: '16px', position: 'relative' }}>
      <div style={{ position: 'absolute', top: 10, left: 10, zIndex: 10, pointerEvents: 'none' }}>
        <div style={{ fontSize: '0.7rem', color: theme.accent.teal, fontWeight: '700', letterSpacing: '0.1em', background: 'rgba(4, 8, 15, 0.8)', padding: '4px 10px', borderRadius: '6px' }}>
          3D TOPOLOGY
        </div>
        <div style={{ fontSize: '0.55rem', color: theme.text.dim, marginTop: '4px', fontFamily: 'monospace' }}>
          {graphData.nodes.length} NODES • {graphData.links.length} LINKS
        </div>
      </div>

      {/* Technical "Noise" Overlays */}
      <div style={{ position: 'absolute', bottom: 10, right: 10, zIndex: 10, textAlign: 'right', pointerEvents: 'none' }}>
        <div style={{ fontSize: '0.55rem', fontFamily: 'monospace', color: theme.accent.teal, opacity: 0.6 }}>
          {dimensions.width}×{dimensions.height}
        </div>
      </div>

      {/* Grid Background */}
      <div style={{
        position: 'absolute', inset: 0, zIndex: 0, pointerEvents: 'none',
        backgroundImage: `
          linear-gradient(${theme.accent.teal}10 1px, transparent 1px),
          linear-gradient(90deg, ${theme.accent.teal}10 1px, transparent 1px)
        `,
        backgroundSize: '40px 40px',
        opacity: 0.3
      }} />
      <ForceGraph3D
        ref={fgRef}
        width={dimensions.width}
        height={dimensions.height}
        graphData={graphData}
        nodeLabel="name"
        nodeColor={node => {
          if (node.id === 'EXT_THREAT') return theme.accent.ember;      // ember
          if (node.group === 1) return theme.accent.teal;              // aurora
          if (node.group === 2) return theme.accent.mimosa;              // nebula
          return theme.accent.success;                                     // emerald
        }}
        nodeVal="val"
        linkColor={link => link.color || `${theme.accent.teal}4d`}
        linkWidth={link => link.color ? 2 : 0.5}
        linkOpacity={0.5}
        backgroundColor="rgba(0,0,0,0)"
        showNavInfo={false}
      />
    </div>
  );
};

export default NetworkGraph;
