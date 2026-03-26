import React, { useRef, useEffect, useState } from 'react';
import ForceGraph3D from 'react-force-graph-3d';
import { motion } from 'framer-motion';
import { useResizeObserver } from '../hooks/useResizeObserver';
import { theme } from '../theme';

// ===================================
// 1. HOLO-RADAR CHART (SVG)
// ===================================
export const HoloRadarChart = ({ data, color = theme.accent.teal }) => {
  // Expected data: { threat: 0.8, fact: 0.2, ai: 0.5, toxic: 0.1, sentiment: 0.6 }
  const metrics = [
    { key: 'threat', label: 'THREAT', angle: 0 },
    { key: 'fact', label: 'FACT', angle: 60 },
    { key: 'ai', label: 'AI', angle: 120 },
    { key: 'llm', label: 'LLM', angle: 180 },
    { key: 'misinfo', label: 'FAKE', angle: 240 },
    { key: 'sentiment', label: 'SENTIMENT', angle: 300 },
  ];

  const size = 200;
  const center = size / 2;
  const radius = size * 0.4;

  const getPoint = (value, angle) => {
    const rad = (angle - 90) * (Math.PI / 180);
    return {
      x: center + (radius * value) * Math.cos(rad),
      y: center + (radius * value) * Math.sin(rad)
    };
  };

  const pathData = metrics.map((m, i) => {
    // Safety check: Ensure val is a number between 0 and 1
    let val = data?.[m.key] || 0.1;
    if (isNaN(val)) val = 0.1;

    const point = getPoint(val, m.angle);
    return `${i === 0 ? 'M' : 'L'} ${point.x},${point.y}`;
  }).join(' ') + ' Z';

  return (
    <div className="relative flex flex-col items-center justify-center p-4">
      <div className="relative w-[200px] h-[200px]">
        {/* Background Grid */}
        <svg width={size} height={size} className="absolute top-0 left-0 overflow-visible">
          {/* Concentric Circles */}
          {[0.25, 0.5, 0.75, 1].map((r, i) => (
            <circle
              key={i}
              cx={center} cy={center} r={radius * r}
              fill="none"
              stroke="white"
              strokeOpacity="0.1"
              strokeWidth="0.5"
            />
          ))}
          {/* Axes */}
          {metrics.map((m, i) => {
            const p = getPoint(1, m.angle);
            return (
              <line key={i} x1={center} y1={center} x2={p.x} y2={p.y} stroke="white" strokeOpacity="0.1" strokeWidth="0.5" />
            );
          })}
          {/* Data Path */}
          <motion.path
            d={pathData}
            fill={`${color}30`}
            stroke={color}
            strokeWidth="2"
            initial={{ pathLength: 0, opacity: 0 }}
            animate={{ pathLength: 1, opacity: 1, d: pathData }}
            transition={{ duration: 1, ease: 'easeOut' }}
            style={{ filter: `drop-shadow(0 0 10px ${color})` }}
          />
          {/* Points */}
          {metrics.map((m, i) => {
            const val = data?.[m.key] || 0.1;
            const p = getPoint(val, m.angle);
            return (
              <motion.circle
                key={i}
                cx={p.x} cy={p.y} r="3"
                fill="#fff"
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ delay: 0.5 + (i * 0.1) }}
              />
            );
          })}
        </svg>

        {/* Labels */}
        {metrics.map((m, i) => {
          const p = getPoint(1.2, m.angle);
          return (
            <div
              key={i}
              className="absolute text-[8px] font-bold text-slate-400 tracking-wider"
              style={{
                left: p.x, top: p.y,
                transform: 'translate(-50%, -50%)',
                textShadow: '0 0 5px rgba(0,0,0,0.8)'
              }}
            >
              {m.label}
            </div>
          );
        })}
      </div>
    </div>
  );
};

// ===================================
// 2. TOPIC UNIVERSE (3D CLOUD)
// ===================================
export const TopicUniverse = ({ topics = [] }) => {
  const containerRef = useRef();
  const fgRef = useRef();
  const dimensions = useResizeObserver(containerRef) || { width: 300, height: 200 };

  // Transform simple topic list into graph data
  const graphData = {
    nodes: topics.map((t, i) => ({ id: t, group: i % 3 })),
    links: []
  };

  // Create random links to cluster them slightly
  if (topics.length > 1) {
    for (let i = 0; i < topics.length; i++) {
      graphData.links.push({
        source: topics[i],
        target: topics[(i + 1) % topics.length]
      });
    }
  }

  return (
    <div ref={containerRef} className="w-full h-[200px] relative overflow-hidden rounded-xl bg-black/20 border border-white/5">
      <div className="absolute top-2 left-2 text-[10px] font-bold text-slate-500 z-10">SEMANTIC CLOUD</div>
      {topics.length === 0 ? (
        <div className="flex h-full items-center justify-center text-xs text-slate-600 italic">No topics extracted</div>
      ) : (
        <ForceGraph3D
          ref={fgRef}
          width={dimensions.width}
          height={dimensions.height}
          graphData={graphData}
          nodeLabel="id"
          nodeColor={n => n.group === 0 ? theme.accent.teal : n.group === 1 ? theme.accent.mimosa : theme.accent.warning}
          nodeVal={10}
          linkColor={() => '#ffffff10'}
          linkWidth={1}
          showNavInfo={false}
          backgroundColor="rgba(0,0,0,0)"
          d3AlphaDecay={0.05}             // Slower decay = more movement
          d3VelocityDecay={0.2}           // Less friction
        />
      )}
    </div>
  );
};

// ===================================
// 3. EMOTION SPECTRUM (BAR)
// ===================================
export const EmotionSpectrum = ({ emotions }) => {
  // emotions = { joy: 0.1, anger: 0.5, fear: 0.2, sadness: 0.1, neutral: 0.1 }
  // Normalize to 100%
  const total = Object.values(emotions || {}).reduce((a, b) => a + b, 0) || 1;

  // Map to colors
  const map = {
    joy: '#F72585',      // Pink
    anger: theme.accent.ember,    // Ember (updated from pumpkin)
    fear: theme.accent.mimosa,     // Purple
    sadness: theme.accent.teal,  // Blue
    neutral: theme.text.dim   // Gray
  };

  return (
    <div className="w-full flex h-4 rounded-full overflow-hidden mt-4 bg-slate-800">
      {Object.entries(emotions || {}).map(([key, val]) => {
        if (!val) return null;
        const width = (val / total) * 100;
        return (
          <div
            key={key}
            style={{ width: `${width}%`, background: map[key] || '#ccc' }}
            className="h-full transition-all duration-500 hover:brightness-110 relative group"
          >
            {/* Tooltip */}
            <div className="absolute opacity-0 group-hover:opacity-100 bottom-full mb-2 left-1/2 -translate-x-1/2 bg-black/90 text-white text-[10px] px-2 py-1 rounded whitespace-nowrap z-20 pointer-events-none">
              {key.toUpperCase()}: {(val * 100).toFixed(0)}%
            </div>
          </div>
        );
      })}
    </div>
  );
};
