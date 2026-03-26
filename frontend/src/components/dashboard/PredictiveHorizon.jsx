import React, { useMemo } from 'react';

// ============================================================================
// PREDICTIVE HORIZON CHART
// ============================================================================
// 3D-style area chart matching reference design

const PredictiveHorizon = ({ history = [], predictions = [], theme }) => {
  // Generate chart data from history or use mock data
  const chartData = useMemo(() => {
    if (history.length > 0) {
      return history.slice(-20).map((h, i) => ({
        x: i,
        y: h.risk_score || h.avg_risk || Math.random() * 0.5
      }));
    }
    // Mock data if no history
    return Array.from({ length: 20 }, (_, i) => ({
      x: i,
      y: 0.2 + Math.sin(i * 0.5) * 0.15 + Math.random() * 0.1
    }));
  }, [history]);

  const width = 320;
  const height = 80;
  const padding = { top: 10, right: 10, bottom: 20, left: 30 };
  const chartWidth = width - padding.left - padding.right;
  const chartHeight = height - padding.top - padding.bottom;

  // Scale values
  const maxY = Math.max(...chartData.map(d => d.y), 0.8);
  const minY = 0;

  // Generate path for area
  const points = chartData.map((d, i) => {
    const x = padding.left + (i / (chartData.length - 1)) * chartWidth;
    const y = padding.top + chartHeight - ((d.y - minY) / (maxY - minY)) * chartHeight;
    return { x, y };
  });

  const linePath = points.map((p, i) =>
    `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`
  ).join(' ');

  const areaPath = `${linePath} L ${points[points.length - 1].x} ${height - padding.bottom} L ${points[0].x} ${height - padding.bottom} Z`;

  // Time labels
  const timeLabels = ['-3h', '-2h', '-1h', 'NOW', '+1h'];

  return (
    <div style={{ width: '100%', height: '100%', position: 'relative' }}>
      <svg width="100%" height="100%" viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="xMidYMid meet">
        <defs>
          {/* Gradient for area fill */}
          <linearGradient id="areaGradient" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={theme?.accent?.mimosa || '#a855f7'} stopOpacity="0.4" />
            <stop offset="50%" stopColor={theme?.accent?.mimosa || '#a855f7'} stopOpacity="0.15" />
            <stop offset="100%" stopColor={theme?.accent?.mimosa || '#a855f7'} stopOpacity="0" />
          </linearGradient>

          {/* Glow filter */}
          <filter id="glow">
            <feGaussianBlur stdDeviation="2" result="coloredBlur" />
            <feMerge>
              <feMergeNode in="coloredBlur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* Grid lines */}
        {[0.25, 0.5, 0.75].map((pct, i) => {
          const y = padding.top + chartHeight * (1 - pct);
          return (
            <line
              key={i}
              x1={padding.left}
              y1={y}
              x2={width - padding.right}
              y2={y}
              stroke="rgba(255, 255, 255, 0.05)"
              strokeDasharray="2 4"
            />
          );
        })}

        {/* Y-axis labels */}
        <text x={padding.left - 5} y={padding.top + 3} fill="#6b7280" fontSize="6" textAnchor="end">100%</text>
        <text x={padding.left - 5} y={height - padding.bottom} fill="#6b7280" fontSize="6" textAnchor="end">0%</text>

        {/* X-axis labels */}
        {timeLabels.map((label, i) => {
          const x = padding.left + (i / (timeLabels.length - 1)) * chartWidth;
          return (
            <text
              key={i}
              x={x}
              y={height - 5}
              fill="#6b7280"
              fontSize="6"
              textAnchor="middle"
              fontFamily="'JetBrains Mono', monospace"
            >
              {label}
            </text>
          );
        })}

        {/* Area fill */}
        <path
          d={areaPath}
          fill="url(#areaGradient)"
        />

        {/* Line stroke */}
        <path
          d={linePath}
          fill="none"
          stroke={theme?.accent?.mimosa || '#a855f7'}
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          filter="url(#glow)"
        />

        {/* Prediction zone indicator */}
        <line
          x1={padding.left + chartWidth * 0.75}
          y1={padding.top}
          x2={padding.left + chartWidth * 0.75}
          y2={height - padding.bottom}
          stroke={theme?.accent?.warning || '#f59e0b'}
          strokeWidth="1"
          strokeDasharray="3 3"
          opacity="0.5"
        />

        {/* Current value dot */}
        {points.length > 0 && (
          <circle
            cx={points[points.length - 1].x}
            cy={points[points.length - 1].y}
            r="4"
            fill={theme?.accent?.mimosa || '#a855f7'}
            filter="url(#glow)"
          />
        )}

        {/* Labels */}
        <text
          x={padding.left + chartWidth * 0.82}
          y={padding.top + 8}
          fill={theme?.accent?.warning || '#f59e0b'}
          fontSize="5.5"
          fontFamily="'JetBrains Mono', monospace"
          opacity="0.8"
        >
          PREDICTION →
        </text>
      </svg>
    </div>
  );
};

export default PredictiveHorizon;
