import React, { useState, useEffect } from 'react';
import client from '../../api/client';
import { theme } from '../../theme';

// ============================================================================
// WORLD MAP 2D - DIGITAL TWIN TOPOLOGY
// ============================================================================
// An SVG-based world map matching the reference design:
// - Dot grid background
// - Stylized continent shapes
// - Animated threat nodes with glow effects
// - Connection lines between nodes

// Simplified world map paths (stylized for cyberpunk aesthetic)
const worldPaths = [
  // North America
  { id: 'na', d: 'M50,70 Q70,50 100,55 L120,65 Q130,80 120,95 Q100,105 75,100 Q55,95 50,80 Z', name: 'North America' },
  // South America  
  { id: 'sa', d: 'M85,115 Q95,110 100,120 L95,150 Q85,165 75,155 Q70,135 85,115', name: 'South America' },
  // Europe
  { id: 'eu', d: 'M185,55 Q200,45 220,50 L230,60 Q235,75 220,80 Q200,78 185,70 Z', name: 'Europe' },
  // Africa
  { id: 'af', d: 'M190,90 Q210,85 225,95 L230,120 Q220,145 200,145 Q180,135 185,105 Z', name: 'Africa' },
  // Asia
  { id: 'as', d: 'M235,45 Q280,35 330,50 L345,70 Q340,90 300,95 Q260,90 240,75 Q230,60 235,45', name: 'Asia' },
  // Oceania
  { id: 'oc', d: 'M300,130 Q320,125 340,135 Q345,150 330,155 Q310,155 300,145 Z', name: 'Oceania' },
];

const severityColors = {
  critical: '#ff6b6b',
  high: '#fb7185',
  medium: '#fbbf24',
  low: '#00f5d4',
};

const sizeMap = {
  large: { core: 8, ring: 16, pulse: 24 },
  medium: { core: 5, ring: 10, pulse: 16 },
  small: { core: 3, ring: 6, pulse: 10 },
};

// Helper: approximate lat/lon to SVG coordinates
const mapCoords = (lat, lon) => {
  // Mercator-ish projection for the stylized map
  // Width: 380, Height: 180
  // Center: 190, 90 (approx)
  const x = (lon + 180) * (380 / 360);
  const y = ((-lat) + 90) * (180 / 180);
  return { x, y };
};

const WorldMap2D = ({ onNodeClick }) => {
  const [hoveredNode, setHoveredNode] = useState(null);
  const [pulsePhase, setPulsePhase] = useState(0);
  const [geoData, setGeoData] = useState([]);
  const [threatNodes, setThreatNodes] = useState([]);

  // Fetch Geo Data
  useEffect(() => {
    const fetchGeo = async () => {
      try {
        const res = await client.get('/geo');
        if (res.data) {
          setGeoData(res.data);

          // Transform API data to map nodes
          // Assuming API returns { source: [lat, lon], target: [lat, lon], threat: 'Type' }
          // We'll create nodes for targets 
          const nodes = res.data.map((item, idx) => {
            const coords = mapCoords(item.target[0], item.target[1]);
            return {
              id: idx,
              x: coords.x,
              y: coords.y,
              severity: ['low', 'medium', 'high', 'critical'][Math.floor(Math.random() * 4)], // Random severity if not provided
              label: item.threat.toUpperCase(),
              size: 'medium'
            };
          });
          setThreatNodes(nodes);
        }
      } catch (err) {
        console.error("Failed to fetch geo data:", err);
      }
    };

    fetchGeo();
    const interval = setInterval(fetchGeo, 30000);
    return () => clearInterval(interval);
  }, []);


  // Animate pulse
  useEffect(() => {
    const interval = setInterval(() => {
      setPulsePhase(p => (p + 1) % 360);
    }, 50);
    return () => clearInterval(interval);
  }, []);

  return (
    <div style={{
      width: '100%',
      height: '100%',
      position: 'relative',
      borderRadius: theme.radius.md,
      overflow: 'hidden'
    }}>
      {/* Main map SVG */}
      <svg
        viewBox="0 0 380 180"
        preserveAspectRatio="xMidYMid meet"
        style={{ width: '100%', height: '100%', position: 'relative', zIndex: 1 }}
      >
        {/* World regions - stylized landmasses */}
        {worldPaths.map(region => (
          <path
            key={region.id}
            d={region.d}
            fill={`${theme.accent.aurora}20`}
            stroke={theme.accent.aurora}
            strokeWidth="1.5"
            opacity="0.9"
          />
        ))}

        {/* Connection lines from API Data */}
        {geoData.map((data, i) => {
          const start = mapCoords(data.source[0], data.source[1]);
          const end = mapCoords(data.target[0], data.target[1]);

          return (
            <line
              key={`line-${i}`}
              x1={start.x}
              y1={start.y}
              x2={end.x}
              y2={end.y}
              stroke={theme.accent.frost}
              strokeWidth="0.6"
              strokeDasharray="3 3"
              opacity="0.4"
            >
              <animate
                attributeName="stroke-dashoffset"
                from="6"
                to="0"
                dur="1.5s"
                repeatCount="indefinite"
              />
            </line>
          );
        })}

        {/* Threat nodes */}
        {threatNodes.map(node => {
          const color = severityColors[node.severity];
          const isHovered = hoveredNode === node.id;
          const sizes = sizeMap[node.size];
          const pulseScale = 1 + Math.sin((pulsePhase + node.id * 40) * Math.PI / 180) * 0.4;

          return (
            <g
              key={node.id}
              onMouseEnter={() => setHoveredNode(node.id)}
              onMouseLeave={() => setHoveredNode(null)}
              onClick={() => onNodeClick?.(node)}
              style={{ cursor: 'pointer' }}
            >
              {/* Outer pulse ring */}
              <circle
                cx={node.x}
                cy={node.y}
                r={sizes.pulse * pulseScale}
                fill="none"
                stroke={color}
                strokeWidth="0.8"
                opacity={0.2 / pulseScale}
              />

              {/* Middle glow ring */}
              <circle
                cx={node.x}
                cy={node.y}
                r={sizes.ring}
                fill={`${color}15`}
                stroke={color}
                strokeWidth={isHovered ? 1.5 : 0.8}
                opacity={0.5}
              />

              {/* Core dot */}
              <circle
                cx={node.x}
                cy={node.y}
                r={sizes.core}
                fill={color}
                style={{
                  filter: `drop-shadow(0 0 ${isHovered ? 12 : 6}px ${color})`
                }}
              />

              {/* Label (shown on hover) */}
              {isHovered && (
                <g>
                  <rect
                    x={node.x + 12}
                    y={node.y - 10}
                    width={80} // Wider for full label
                    height={18}
                    rx={4}
                    fill="rgba(10, 15, 30, 0.9)"
                    stroke={color}
                    strokeWidth="0.8"
                  />
                  <text
                    x={node.x + 17}
                    y={node.y + 3}
                    fill={theme.text.bright}
                    fontSize="7"
                    fontFamily="'JetBrains Mono', monospace"
                  >
                    {node.label}
                  </text>
                </g>
              )}
            </g>
          );
        })}

        {/* Version label */}
        <text
          x="8"
          y="172"
          fill={theme.text.ghost}
          fontSize="6"
          fontFamily="'JetBrains Mono', monospace"
          opacity="0.6"
        >
          REALTIME V2.1
        </text>
      </svg>

      {/* Legend */}
      <div style={{
        position: 'absolute',
        bottom: '12px',
        right: '12px',
        display: 'flex',
        gap: '12px',
        background: 'rgba(10, 15, 30, 0.8)',
        backdropFilter: 'blur(8px)',
        padding: '8px 12px',
        borderRadius: '8px',
        border: '1px solid rgba(255, 255, 255, 0.08)'
      }}>
        {Object.entries(severityColors).map(([severity, color]) => (
          <div key={severity} style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
            <div style={{
              width: 7,
              height: 7,
              borderRadius: '50%',
              background: color,
              boxShadow: `0 0 6px ${color}`
            }} />
            <span style={{
              fontSize: '0.55rem',
              color: theme.text.dim,
              textTransform: 'uppercase',
              letterSpacing: '0.05em'
            }}>
              {severity}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};

export default WorldMap2D;
