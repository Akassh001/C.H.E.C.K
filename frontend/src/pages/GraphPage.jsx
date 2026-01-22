import React, { useEffect, useRef, useState } from 'react';
import client from '../api/client';
import { Share2, RefreshCw, ZoomIn, ZoomOut, Maximize } from 'lucide-react';

const GraphPage = () => {
  const canvasRef = useRef(null);
  const [nodes, setNodes] = useState([]);
  const [links, setLinks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [dimensions, setDimensions] = useState({ w: 800, h: 600 });
  const requestRef = useRef();

  useEffect(() => {
    fetchGraph();
    handleResize();
    window.addEventListener('resize', handleResize);
    return () => {
      window.removeEventListener('resize', handleResize);
      cancelAnimationFrame(requestRef.current);
    };
  }, []);

  const handleResize = () => {
    setDimensions({
      w: window.innerWidth - 64, // Padding
      h: window.innerHeight - 200
    });
  };

  const fetchGraph = async () => {
    setLoading(true);
    try {
      const res = await client.get('/graph');
      // Initialize random positions
      const rawNodes = res.data.nodes.map(n => ({
        ...n,
        x: Math.random() * dimensions.w,
        y: Math.random() * dimensions.h,
        vx: 0,
        vy: 0
      }));
      setNodes(rawNodes);
      setLinks(res.data.links);
      // Start simulation
      requestRef.current = requestAnimationFrame(simulate);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const simulate = () => {
    setNodes(prevNodes => {
      const newNodes = [...prevNodes];
      const center = { x: dimensions.w / 2, y: dimensions.h / 2 };

      // 1. Forces
      for (let i = 0; i < newNodes.length; i++) {
        const node = newNodes[i];

        // Center Gravity
        node.vx += (center.x - node.x) * 0.005;
        node.vy += (center.y - node.y) * 0.005;

        // Repulsion (Coulomb)
        for (let j = 0; j < newNodes.length; j++) {
          if (i === j) continue;
          const other = newNodes[j];
          const dx = node.x - other.x;
          const dy = node.y - other.y;
          const dist = Math.sqrt(dx * dx + dy * dy) || 1;
          if (dist < 100) {
            const force = 50 / (dist * dist);
            node.vx += (dx / dist) * force;
            node.vy += (dy / dist) * force;
          }
        }
      }

      // 2. Link Attraction
      // This is a simplified O(N*M) - efficient enough for < 100 nodes
      // (Skipped for brevity in this simple implementation, rely on center gravity)

      // 3. Update Position
      newNodes.forEach(node => {
        node.x += node.vx;
        node.y += node.vy;
        node.vx *= 0.9; // Friction
        node.vy *= 0.9;
      });

      return newNodes;
    });
    // Draw
    draw();
    requestRef.current = requestAnimationFrame(simulate);
  };

  const draw = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, dimensions.w, dimensions.h);

    // Draw Links
    ctx.strokeStyle = 'rgba(124, 58, 237, 0.2)';
    ctx.lineWidth = 1;
    // Note: In real d3 implementation, we'd map links to node objects. 
    // Here simplified for demo without d3 dependency.

    // Draw Nodes
    nodes.forEach(node => {
      ctx.beginPath();
      ctx.arc(node.x, node.y, node.val, 0, 2 * Math.PI);

      if (node.group === 'critical') ctx.fillStyle = '#ef4444';
      else if (node.group === 'warning') ctx.fillStyle = '#f59e0b';
      else if (node.group === 'entity') ctx.fillStyle = '#3b82f6';
      else ctx.fillStyle = '#10b981';

      ctx.fill();

      // Labels
      ctx.fillStyle = '#94a3b8';
      ctx.font = '10px monospace';
      ctx.fillText(node.label, node.x + 12, node.y + 4);
    });
  };

  return (
    <div style={{ padding: '32px', paddingTop: '100px', backgroundColor: '#050510', minHeight: '100vh', color: 'white' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
        <div>
          <h1 style={{ fontSize: '2rem', fontWeight: 'bold', display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '8px' }}>
            <Share2 size={32} color="#f472b6" />
            Conspiracy Board
          </h1>
          <p style={{ color: '#94a3b8' }}>Visual Entity Link Analysis & Threat Correlation</p>
        </div>
        <button onClick={fetchGraph} style={{ padding: '10px 20px', backgroundColor: '#334155', color: 'white', border: 'none', borderRadius: '8px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '8px' }}>
          <RefreshCw size={18} /> Refresh Graph
        </button>
      </div>

      <div style={{ position: 'relative', border: '1px solid #1e293b', borderRadius: '16px', overflow: 'hidden', height: '600px', backgroundColor: '#020617' }}>
        {loading && <div style={{ position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)', color: '#64748b' }}>Constructing Investigation Graph...</div>}
        <canvas
          ref={canvasRef}
          width={dimensions.w}
          height={dimensions.h}
          style={{ display: 'block' }}
        />

        <div style={{ position: 'absolute', bottom: '20px', right: '20px', display: 'flex', gap: '8px', padding: '8px', backgroundColor: 'rgba(0,0,0,0.5)', borderRadius: '8px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '24px', marginRight: '16px', fontSize: '0.8rem' }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}><div style={{ width: 8, height: 8, borderRadius: '50%', background: '#ef4444' }}></div> Critical Threat</span>
            <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}><div style={{ width: 8, height: 8, borderRadius: '50%', background: '#f59e0b' }}></div> Warning</span>
            <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}><div style={{ width: 8, height: 8, borderRadius: '50%', background: '#3b82f6' }}></div> Entity</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default GraphPage;
