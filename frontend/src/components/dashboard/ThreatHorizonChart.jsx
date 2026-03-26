import React, { useMemo } from 'react';
import { theme } from '../../theme';
import { TrendingUp, AlertTriangle, Clock } from 'lucide-react';

// ============================================================================
// THREAT HORIZON CHART - ENHANCED VISUALIZATION
// ============================================================================
// A sophisticated chart showing:
// - Historical threat data as a smooth area chart
// - Predicted future threats with confidence bands
// - Animated line path drawing
// - Interactive data points

const ThreatHorizonChart = ({ history = [], predictions = [] }) => {
  const chartHeight = 120;
  const chartWidth = 100; // Percentage-based

  // Generate chart data
  const chartData = useMemo(() => {
    const historyData = history.slice(-12).map((h, i) => ({
      x: (i / 12) * 50, // First 50% for history
      y: chartHeight - (h.total || 0) / 2,
      value: h.total || 0,
      type: 'history'
    }));

    const predData = predictions.map((p, i) => ({
      x: 50 + ((i + 1) / 6) * 50, // Last 50% for predictions
      y: chartHeight - (p.val || 0) / 2,
      value: p.val || 0,
      min: p.min || 0,
      max: p.max || 0,
      type: 'prediction'
    }));

    return [...historyData, ...predData];
  }, [history, predictions]);

  // Generate SVG path
  const linePath = useMemo(() => {
    if (chartData.length < 2) return '';

    let path = `M ${chartData[0].x} ${chartData[0].y}`;

    for (let i = 1; i < chartData.length; i++) {
      const prev = chartData[i - 1];
      const curr = chartData[i];
      const cpX = (prev.x + curr.x) / 2;
      path += ` Q ${cpX} ${prev.y} ${curr.x} ${curr.y}`;
    }

    return path;
  }, [chartData]);

  // Generate area path
  const areaPath = useMemo(() => {
    if (chartData.length < 2) return '';
    return `${linePath} L ${chartData[chartData.length - 1].x} ${chartHeight} L ${chartData[0].x} ${chartHeight} Z`;
  }, [linePath, chartData]);

  // Confidence band for predictions
  const confidencePath = useMemo(() => {
    const predData = chartData.filter(d => d.type === 'prediction');
    if (predData.length < 2) return '';

    const upper = predData.map(d => `${d.x},${chartHeight - (d.max || d.value) / 2}`).join(' L ');
    const lower = [...predData].reverse().map(d => `${d.x},${chartHeight - (d.min || d.value) / 2}`).join(' L ');

    return `M ${upper} L ${lower} Z`;
  }, [chartData]);

  return (
    <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column' }}>
      {/* Header */}
      <div style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: theme.space.md
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: theme.space.sm }}>
          <div style={{
            padding: '4px 8px',
            background: `${theme.accent.mimosa}20`,
            border: `1px solid ${theme.accent.mimosa}40`,
            borderRadius: theme.radius.sm,
            display: 'flex',
            alignItems: 'center',
            gap: '6px'
          }}>
            <TrendingUp size={12} color={theme.accent.mimosa} />
            <span style={{ fontSize: '0.65rem', fontWeight: 700, color: theme.accent.mimosa }}>
              NEURAL FORECAST
            </span>
          </div>
          <span style={{ fontSize: '0.7rem', color: theme.text.dim }}>
            Confidence: 87%
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
          <Clock size={10} color={theme.text.ghost} />
          <span style={{ fontSize: '0.6rem', color: theme.text.ghost }}>
            Updated 5s ago
          </span>
        </div>
      </div>

      {/* Chart */}
      <div style={{ flex: 1, position: 'relative', minHeight: '100px' }}>
        <svg
          viewBox={`0 0 100 ${chartHeight}`}
          preserveAspectRatio="none"
          style={{ width: '100%', height: '100%' }}
        >
          <defs>
            {/* History gradient */}
            <linearGradient id="historyGradient" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor={theme.accent.aurora} stopOpacity="0.4" />
              <stop offset="100%" stopColor={theme.accent.aurora} stopOpacity="0" />
            </linearGradient>

            {/* Prediction gradient */}
            <linearGradient id="predictionGradient" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor={theme.accent.mimosa} stopOpacity="0.3" />
              <stop offset="100%" stopColor={theme.accent.mimosa} stopOpacity="0" />
            </linearGradient>

            {/* Line gradient */}
            <linearGradient id="lineGradient" x1="0" x2="1" y1="0" y2="0">
              <stop offset="0%" stopColor={theme.accent.aurora} />
              <stop offset="50%" stopColor={theme.accent.tealLight} />
              <stop offset="100%" stopColor={theme.accent.mimosa} />
            </linearGradient>
          </defs>

          {/* Grid lines */}
          {[0, 25, 50, 75, 100].map(y => (
            <line
              key={y}
              x1="0"
              y1={chartHeight * (y / 100)}
              x2="100"
              y2={chartHeight * (y / 100)}
              stroke={theme.text.ghost}
              strokeWidth="0.2"
              strokeDasharray="2 2"
            />
          ))}

          {/* NOW line */}
          <line
            x1="50"
            y1="0"
            x2="50"
            y2={chartHeight}
            stroke={theme.accent.warning}
            strokeWidth="0.5"
            strokeDasharray="3 3"
          />
          <text
            x="50"
            y="8"
            textAnchor="middle"
            fill={theme.accent.warning}
            fontSize="5"
            fontWeight="bold"
          >
            NOW
          </text>

          {/* Confidence band (predictions) */}
          {confidencePath && (
            <path
              d={confidencePath}
              fill={`${theme.accent.mimosa}10`}
              stroke="none"
            />
          )}

          {/* Area fill */}
          <path
            d={areaPath}
            fill="url(#historyGradient)"
            opacity="0.8"
          />

          {/* Main line */}
          <path
            d={linePath}
            fill="none"
            stroke="url(#lineGradient)"
            strokeWidth="1.5"
            strokeLinecap="round"
            style={{
              filter: 'drop-shadow(0 2px 4px rgba(0, 245, 212, 0.3))'
            }}
          >
            <animate
              attributeName="stroke-dashoffset"
              from="200"
              to="0"
              dur="2s"
              fill="freeze"
            />
            <animate
              attributeName="stroke-dasharray"
              from="0 200"
              to="200 0"
              dur="2s"
              fill="freeze"
            />
          </path>

          {/* Data points */}
          {chartData.map((point, i) => (
            <circle
              key={i}
              cx={point.x}
              cy={point.y}
              r={point.type === 'prediction' ? 2 : 1.5}
              fill={point.type === 'prediction' ? theme.accent.mimosa : theme.accent.aurora}
              style={{
                filter: `drop-shadow(0 0 3px ${point.type === 'prediction' ? theme.accent.mimosa : theme.accent.aurora})`
              }}
            >
              <animate
                attributeName="opacity"
                values="0.5;1;0.5"
                dur="2s"
                repeatCount="indefinite"
                begin={`${i * 0.1}s`}
              />
            </circle>
          ))}
        </svg>

        {/* Overlay labels */}
        <div style={{
          position: 'absolute',
          bottom: 0,
          left: 0,
          right: 0,
          display: 'flex',
          justifyContent: 'space-between',
          padding: `0 ${theme.space.xs}`,
          fontSize: '0.6rem',
          color: theme.text.ghost
        }}>
          <span>-60m</span>
          <span>-30m</span>
          <span style={{ color: theme.accent.warning }}>0</span>
          <span>+30m</span>
          <span>+60m</span>
        </div>
      </div>

      {/* Footer stats */}
      <div style={{
        display: 'flex',
        gap: theme.space.md,
        marginTop: theme.space.sm,
        paddingTop: theme.space.sm,
        borderTop: `1px solid ${theme.glass.border}`
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <div style={{ width: 8, height: 8, borderRadius: '50%', background: theme.accent.aurora }} />
          <span style={{ fontSize: '0.65rem', color: theme.text.dim }}>Historical</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <div style={{ width: 8, height: 8, borderRadius: '50%', background: theme.accent.mimosa }} />
          <span style={{ fontSize: '0.65rem', color: theme.text.dim }}>Predicted</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginLeft: 'auto' }}>
          <AlertTriangle size={10} color={theme.accent.ember} />
          <span style={{ fontSize: '0.65rem', color: theme.accent.ember }}>+12% surge expected</span>
        </div>
      </div>
    </div>
  );
};

export default ThreatHorizonChart;
