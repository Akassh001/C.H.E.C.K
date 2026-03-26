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
      position: 'relative',
      background: 'rgba(5, 10, 15, 0.4)',
      borderRadius: '8px',
      border: `1px solid rgba(255, 255, 255, 0.05)`
    }}>
      {/* Header Row */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: '55px 70px 60px 1fr 200px',
        gap: '12px',
        padding: '12px 16px',
        borderBottom: `1px solid rgba(255, 255, 255, 0.1)`,
        color: theme.accent.teal,
        fontWeight: 700,
        textTransform: 'uppercase',
        letterSpacing: '0.15em',
        fontSize: '0.55rem',
        background: 'rgba(0, 0, 0, 0.6)',
        backdropFilter: 'blur(8px)',
        zIndex: 2,
        boxShadow: '0 4px 12px rgba(0,0,0,0.2)'
      }}>
        <div style={{ display: 'flex', alignItems: 'center' }}>TIME</div>
        <div style={{ display: 'flex', alignItems: 'center' }}>SOURCE</div>
        <div style={{ display: 'flex', alignItems: 'center' }}>STATUS</div>
        <div style={{ display: 'flex', alignItems: 'center' }}>SIGNAL SUMMARY</div>
        <div style={{ textAlign: 'right', display: 'flex', alignItems: 'center', justifySelf: 'end', gap: '8px' }}>
          <span>LIVE FEED</span>
          <button
            onClick={() => setAutoScroll(!autoScroll)}
            style={{
              background: autoScroll ? 'rgba(16, 185, 129, 0.2)' : 'rgba(255, 255, 255, 0.05)',
              border: `1px solid ${autoScroll ? '#10b981' : 'rgba(255, 255, 255, 0.1)'}`,
              borderRadius: '4px',
              color: autoScroll ? '#10b981' : theme.text.dim,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '4px 8px',
              transition: 'all 0.2s',
              boxShadow: autoScroll ? '0 0 8px rgba(16, 185, 129, 0.3)' : 'none'
            }}
            title={autoScroll ? "Pause Auto-Scroll" : "Resume Auto-Scroll"}
          >
            {autoScroll ? <ArrowDownCircle size={10} /> : <PauseCircle size={10} />}
          </button>
        </div>
      </div>

      {/* Logs Scroll Area */}
      <div style={{ overflowY: 'auto', flex: 1, padding: '8px 12px' }} className="custom-scrollbar">
        {logs.length === 0 ? (
          <div style={{
            padding: '40px',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '12px',
            height: '100%',
            opacity: 0.5
          }}>
            <div style={{ width: 16, height: 16, border: `2px solid ${theme.accent.teal}`, borderRadius: '50%', borderTopColor: 'transparent', animation: 'spin 1s linear infinite' }} />
            <div style={{ color: theme.text.dim, fontStyle: 'italic', fontSize: '0.65rem', letterSpacing: '0.1em' }}>
              AWAITING INCOMING SIGNALS...
            </div>
          </div>
        ) : (
          logs.map((log, i) => {
            const style = getVerdictStyle(log.verdict, log.risk_score);

            return (
              <div key={i} style={{
                display: 'grid',
                gridTemplateColumns: '55px 70px 60px 1fr 200px',
                gap: '12px',
                padding: '12px 16px',
                marginBottom: '4px',
                borderRadius: '6px',
                border: `1px solid ${i === 0 ? style.border : 'rgba(255,255,255,0.02)'}`, // Highlight newest log slightly
                background: i === 0 ? style.bg : (i % 2 === 0 ? 'rgba(255, 255, 255, 0.02)' : 'rgba(0, 0, 0, 0.2)'),
                alignItems: 'center',
                transition: 'all 0.2s cubic-bezier(0.16, 1, 0.3, 1)',
                position: 'relative',
                overflow: 'hidden'
              }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.background = 'rgba(255, 255, 255, 0.05)';
                  e.currentTarget.style.borderColor = 'rgba(255, 255, 255, 0.1)';
                  e.currentTarget.style.transform = 'translateY(-1px)';
                  e.currentTarget.style.boxShadow = '0 4px 12px rgba(0,0,0,0.2)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = i === 0 ? style.bg : (i % 2 === 0 ? 'rgba(255, 255, 255, 0.02)' : 'rgba(0, 0, 0, 0.2)');
                  e.currentTarget.style.borderColor = i === 0 ? style.border : 'rgba(255,255,255,0.02)';
                  e.currentTarget.style.transform = 'translateY(0)';
                  e.currentTarget.style.boxShadow = 'none';
                }}
              >
                {/* Time */}
                <div style={{ color: i === 0 ? theme.text.bright : theme.text.dim, fontSize: '0.6rem', fontWeight: i === 0 ? 600 : 400 }}>
                  {new Date(log.timestamp).toLocaleTimeString([], {
                    hour12: false,
                    hour: '2-digit',
                    minute: '2-digit',
                    second: '2-digit'
                  })}
                </div>

                {/* Source */}
                <div style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  color: i === 0 ? theme.accent.teal : theme.text.dim,
                  fontWeight: 600
                }}>
                  {getSourceIcon(log.channel)}
                  <span style={{ fontSize: '0.55rem', letterSpacing: '0.05em' }}>
                    {formatSourceLabel(log.channel)}
                  </span>
                </div>

                {/* Verdict Badge */}
                <div>
                  <span style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    padding: '4px 0',
                    width: '100%',
                    borderRadius: '4px',
                    fontSize: '0.55rem',
                    fontWeight: 700,
                    backgroundColor: style.bg,
                    color: style.color,
                    border: `1px solid ${style.border}`,
                    letterSpacing: '0.1em',
                    boxShadow: i === 0 ? `0 0 8px ${style.border}` : 'none'
                  }}>
                    {style.label}
                  </span>
                </div>

                {/* Message Snippet with Category */}
                <div style={{
                  display: 'flex',
                  flexDirection: 'column',
                  overflow: 'hidden',
                  paddingLeft: '4px'
                }}>
                  <div style={{
                    color: log.risk_score > 0.7 ? '#fca5a5' : theme.text.bright,
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    fontSize: '0.7rem',
                    fontWeight: log.risk_score > 0.7 ? 600 : 400
                  }} title={log.message || log.text}>
                    {log.message || log.text || "Analyzing signal..."}
                  </div>
                  {log.category && (
                    <div style={{ fontSize: '0.55rem', color: theme.accent.mimosa, letterSpacing: '0.1em', marginTop: '2px', opacity: 0.8 }}>
                      [{log.category.toUpperCase()}]
                    </div>
                  )}
                </div>

                {/* Multi-Agent Scores */}
                <div style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '10px',
                  justifyContent: 'flex-end',
                  background: 'rgba(0,0,0,0.3)',
                  padding: '4px 8px',
                  borderRadius: '6px'
                }}>
                  {/* Scores... */}
                  {[
                    { label: 'THRT', score: log.scores?.threat, color: '#ef4444' },
                    { label: 'FACT', score: log.scores?.fact, color: '#3b82f6' },
                    { label: 'AI', score: log.scores?.ai, color: '#10b981' },
                    { label: 'LLM', score: log.scores?.llm, color: '#d946ef' },
                    { label: 'FAKE', score: log.scores?.misinfo, color: '#f97316' }
                  ].map(sc => (
                    <div key={sc.label} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: '24px' }}>
                      <div style={{ fontSize: '0.45rem', color: theme.text.dim, marginBottom: '3px' }}>{sc.label}</div>
                      <div style={{ width: '100%', height: '4px', background: 'rgba(255,255,255,0.05)', borderRadius: '2px', overflow: 'hidden' }}>
                        <div style={{ width: `${(sc.score || 0) * 100}%`, height: '100%', background: sc.color, boxShadow: `0 0 4px ${sc.color}` }} />
                      </div>
                    </div>
                  ))}

                  {/* Total Risk */}
                  <div style={{
                    width: '38px',
                    textAlign: 'right',
                    fontWeight: 800,
                    color: style.color,
                    fontSize: '0.75rem',
                    fontFamily: 'monospace',
                    marginLeft: '4px',
                    textShadow: `0 0 8px ${style.border}`
                  }}>
                    {(log.risk_score * 100).toFixed(0)}%
                  </div>
                </div>

                {/* Active pulse on newest row */}
                {i === 0 && (
                  <div style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: '2px', background: style.color, boxShadow: `0 0 8px ${style.color}` }} />
                )}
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
