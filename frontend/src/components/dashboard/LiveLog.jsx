import React, { useEffect, useRef, useState } from 'react';
import { Radio, Monitor, Globe, Rss, ArrowDownCircle, PauseCircle } from 'lucide-react';
import { theme } from '../../theme';

// ============================================================================
// LIVE LOG - INTELLIGENCE FEED
// ============================================================================
// Styled to match reference design with cleaner table layout

const LiveLog = ({ logs }) => {
  const endRef = useRef(null);
  const [autoScroll, setAutoScroll] = useState(false);

  useEffect(() => {
    if (autoScroll) {
      endRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [logs, autoScroll]);

  const getSourceIcon = (channel) => {
    const c = (channel || '').toLowerCase();
    if (c.includes('telegram')) return <Radio size={11} />;
    if (c.includes('rss')) return <Rss size={11} />;
    if (c.includes('web') || c.includes('manual')) return <Monitor size={11} />;
    return <Globe size={11} />;
  };

  const getVerdictStyle = (verdict, riskScore) => {
    const isHigh = riskScore > 0.7;
    const isMedium = riskScore > 0.4;

    if (isHigh) return {
      color: '#ef4444',
      bg: 'rgba(239, 68, 68, 0.12)',
      border: 'rgba(239, 68, 68, 0.25)',
      label: 'HIGH'
    };
    if (isMedium) return {
      color: '#fbbf24',
      bg: 'rgba(251, 191, 36, 0.12)',
      border: 'rgba(251, 191, 36, 0.25)',
      label: 'MED'
    };
    return {
      color: '#10b981',
      bg: 'rgba(16, 185, 129, 0.12)',
      border: 'rgba(16, 185, 129, 0.25)',
      label: 'INFO'
    };
  };

  const formatSourceLabel = (channel) => {
    const c = (channel || 'UNKNOWN').toUpperCase();
    if (c.includes('RSS')) return 'RSS';
    if (c.includes('TELEGRAM')) return 'TG';
    return c.substring(0, 4);
  };

  return (
    <div style={{
      height: '100%',
      display: 'flex',
      flexDirection: 'column',
      fontFamily: "'JetBrains Mono', monospace",
      fontSize: '0.75rem',
      overflow: 'hidden',
      position: 'relative'
    }}>
      {/* Header Row */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: '55px 55px 60px 1fr 180px',
        gap: '8px',
        padding: '10px 14px',
        borderBottom: '1px solid rgba(255, 255, 255, 0.06)',
        color: theme.text.ghost,
        fontWeight: 600,
        textTransform: 'uppercase',
        letterSpacing: '0.08em',
        fontSize: '0.6rem',
        background: 'rgba(0, 0, 0, 0.2)'
      }}>
        <div>TIME</div>
        <div>SRC</div>
        <div>STATUS</div>
        <div>SIGNAL SUMMARY</div>
        <div style={{ textAlign: 'right', display: 'flex', alignItems: 'center', justifyContent: 'flex-end' }}>
          <button
            onClick={() => setAutoScroll(!autoScroll)}
            style={{
              background: 'transparent',
              border: 'none',
              color: autoScroll ? '#10b981' : theme.text.ghost,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '4px',
              padding: 0,
              fontSize: '0.55rem'
            }}
          >
            {autoScroll ? <ArrowDownCircle size={10} /> : <PauseCircle size={10} />}
          </button>
        </div>
      </div>

      {/* Logs Scroll Area */}
      <div style={{ overflowY: 'auto', flex: 1, padding: '4px 8px' }}>
        {logs.length === 0 ? (
          <div style={{
            padding: '30px',
            textAlign: 'center',
            color: theme.text.ghost,
            fontStyle: 'italic',
            fontSize: '0.7rem'
          }}>
            // AWAITING SIGNALS...
          </div>
        ) : (
          logs.map((log, i) => {
            const style = getVerdictStyle(log.verdict, log.risk_score);

            return (
              <div key={i} style={{
                display: 'grid',
                gridTemplateColumns: '55px 55px 60px 1fr 180px', // Use a fixed wider column for the multi-score display
                gap: '8px',
                padding: '8px 6px',
                borderBottom: '1px solid rgba(255, 255, 255, 0.02)',
                background: i % 2 === 0 ? 'rgba(255, 255, 255, 0.01)' : 'transparent',
                alignItems: 'center',
                transition: 'background 0.15s'
              }}
                onMouseEnter={(e) => e.currentTarget.style.background = 'rgba(255, 255, 255, 0.03)'}
                onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}
              >
                {/* Time */}
                <div style={{ color: theme.text.ghost, fontSize: '0.65rem' }}>
                  {new Date(log.timestamp).toLocaleTimeString([], {
                    hour12: false,
                    hour: '2-digit',
                    minute: '2-digit'
                  })}
                </div>

                {/* Source */}
                <div style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px',
                  color: theme.accent.electric
                }}>
                  {getSourceIcon(log.channel)}
                  <span style={{ fontSize: '0.6rem', fontWeight: 600 }}>
                    {formatSourceLabel(log.channel)}
                  </span>
                </div>

                {/* Verdict Badge */}
                <div>
                  <span style={{
                    display: 'inline-block',
                    padding: '2px 8px',
                    borderRadius: '4px',
                    fontSize: '0.55rem',
                    fontWeight: 700,
                    backgroundColor: style.bg,
                    color: style.color,
                    border: `1px solid ${style.border}`,
                    letterSpacing: '0.05em'
                  }}>
                    {style.label}
                  </span>
                </div>

                {/* Message Snippet with Category */}
                <div style={{
                  display: 'flex',
                  flexDirection: 'column',
                  overflow: 'hidden'
                }}>
                  <div style={{
                    color: log.risk_score > 0.7 ? '#fca5a5' : theme.text.dim,
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    fontSize: '0.7rem'
                  }} title={log.message || log.text}>
                    {log.message || log.text || "Processing..."}
                  </div>
                  {log.category && (
                    <div style={{ fontSize: '0.55rem', color: theme.accent.solar, letterSpacing: '0.05em' }}>
                      {log.category.toUpperCase()}
                    </div>
                  )}
                </div>

                {/* Multi-Agent Scores */}
                <div style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  justifyContent: 'flex-end'
                }}>
                  {/* Threat Score */}
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: '30px' }}>
                    <div style={{ fontSize: '0.5rem', color: theme.text.ghost, marginBottom: '2px' }}>THRT</div>
                    <div style={{ width: '100%', height: '3px', background: '#333', borderRadius: '1px' }}>
                      <div style={{ width: `${(log.scores?.threat || 0) * 100}%`, height: '100%', background: '#ef4444', borderRadius: '1px' }} />
                    </div>
                  </div>

                  {/* Fact Score */}
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: '30px' }}>
                    <div style={{ fontSize: '0.5rem', color: theme.text.ghost, marginBottom: '2px' }}>FACT</div>
                    <div style={{ width: '100%', height: '3px', background: '#333', borderRadius: '1px' }}>
                      <div style={{ width: `${(log.scores?.fact || 0) * 100}%`, height: '100%', background: '#3b82f6', borderRadius: '1px' }} />
                    </div>
                  </div>

                  {/* AI Score (General) */}
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: '30px' }}>
                    <div style={{ fontSize: '0.5rem', color: theme.text.ghost, marginBottom: '2px' }}>AI</div>
                    <div style={{ width: '100%', height: '3px', background: '#333', borderRadius: '1px' }}>
                      <div style={{ width: `${(log.scores?.ai || 0) * 100}%`, height: '100%', background: '#10b981', borderRadius: '1px' }} />
                    </div>
                  </div>

                  {/* LLM Score (Specific) */}
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: '30px' }}>
                    <div style={{ fontSize: '0.5rem', color: theme.text.ghost, marginBottom: '2px' }}>LLM</div>
                    <div style={{ width: '100%', height: '3px', background: '#333', borderRadius: '1px' }}>
                      <div style={{ width: `${(log.scores?.llm || 0) * 100}%`, height: '100%', background: '#d946ef', borderRadius: '1px' }} />
                    </div>
                  </div>

                  {/* Misinfo Score */}
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: '30px' }}>
                    <div style={{ fontSize: '0.5rem', color: theme.text.ghost, marginBottom: '2px' }}>FAKE</div>
                    <div style={{ width: '100%', height: '3px', background: '#333', borderRadius: '1px' }}>
                      <div style={{ width: `${(log.scores?.misinfo || 0) * 100}%`, height: '100%', background: '#f97316', borderRadius: '1px' }} />
                    </div>
                  </div>

                  {/* Total Risk */}
                  <div style={{
                    width: '35px',
                    textAlign: 'right',
                    fontWeight: 700,
                    color: style.color,
                    fontSize: '0.7rem',
                    marginLeft: '4px'
                  }}>
                    {(log.risk_score * 100).toFixed(0)}%
                  </div>
                </div>
              </div>
            );
          })
        )}
        <div ref={endRef} />
      </div>
    </div>
  );
};

export default React.memo(LiveLog);
