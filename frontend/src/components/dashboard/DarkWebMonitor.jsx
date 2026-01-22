import React, { useState, useEffect } from 'react';
import { theme } from '../../theme';
import GlassCard from '../ui/GlassCard';
import { Eye, Skull, MessageSquare, ShoppingCart, User, AlertCircle } from 'lucide-react';

// ============================================================================
// DARK WEB MONITOR - Command Center Component
// ============================================================================
// Displays dark web intelligence with threat categories and severity levels

const THREAT_TYPES = {
  credential: { icon: Skull, label: 'CREDENTIAL LEAK', color: '#e74c3c' },
  mention: { icon: User, label: 'BRAND MENTION', color: '#f39c12' },
  forum: { icon: MessageSquare, label: 'FORUM ACTIVITY', color: '#9b59b6' },
  marketplace: { icon: ShoppingCart, label: 'MARKETPLACE', color: '#3498db' },
};

const SEVERITY_COLORS = {
  CRITICAL: '#e74c3c',
  HIGH: '#e67e22',
  MEDIUM: '#f39c12',
  LOW: '#27ae60',
};

import client from '../../api/client';

const DarkWebMonitor = () => {
  const [threats, setThreats] = useState([]);
  const [isScanning, setIsScanning] = useState(true);

  // Poll for threats
  useEffect(() => {
    const fetchThreats = async () => {
      try {
        const res = await client.get('/darkweb');
        if (res.data && Array.isArray(res.data)) {
          setThreats(res.data);
        }
      } catch (err) {
        console.error("Failed to fetch dark web threats:", err);
        // Fallback to empty if fails
      }
    };

    fetchThreats();
    const interval = setInterval(fetchThreats, 30000); // Poll every 30s
    return () => clearInterval(interval);
  }, []);

  // Accent color for dark web theme (deep violet/purple)
  const accentColor = '#8b5cf6';

  return (
    <GlassCard
      title="DARK WEB MONITOR"
      icon={Eye}
      accentColor={accentColor}
      style={{ height: '100%' }}
    >
      {/* Scanning Status Indicator */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: '16px',
        padding: '8px 12px',
        background: 'rgba(139, 92, 246, 0.1)',
        borderRadius: '8px',
        border: '1px solid rgba(139, 92, 246, 0.2)',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <div style={{
            width: 8,
            height: 8,
            borderRadius: '50%',
            background: isScanning ? '#10b981' : '#6b7280',
            boxShadow: isScanning ? '0 0 10px #10b981' : 'none',
            animation: isScanning ? 'pulse 1.5s ease-in-out infinite' : 'none',
          }} />
          <span style={{
            fontSize: '0.65rem',
            fontWeight: 700,
            color: isScanning ? '#10b981' : '#6b7280',
            letterSpacing: '0.1em',
          }}>
            {isScanning ? 'SCANNING DARK WEB' : 'SCAN PAUSED'}
          </span>
        </div>
        <span style={{
          fontSize: '0.6rem',
          color: theme.text.dim,
          fontFamily: "'JetBrains Mono', monospace",
        }}>
          {threats.length} THREATS
        </span>
      </div>

      {/* Threat Feed */}
      <div style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '10px',
        maxHeight: '180px',
        overflowY: 'auto',
        paddingRight: '4px',
      }}>
        {threats.map((threat, index) => {
          const threatType = THREAT_TYPES[threat.type];
          const IconComponent = threatType.icon;

          return (
            <div
              key={threat.id}
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                gap: '12px',
                padding: '10px 12px',
                background: `rgba(${threat.severity === 'CRITICAL' ? '231, 76, 60' : '255, 255, 255'}, ${threat.severity === 'CRITICAL' ? '0.08' : '0.03'})`,
                borderRadius: '8px',
                border: `1px solid ${threat.severity === 'CRITICAL' ? 'rgba(231, 76, 60, 0.3)' : 'rgba(255, 255, 255, 0.05)'}`,
                animation: `fadeSlideIn 0.3s ease-out ${index * 0.05}s both`,
              }}
            >
              {/* Threat Type Icon */}
              <div style={{
                width: 28,
                height: 28,
                borderRadius: '6px',
                background: `${threatType.color}20`,
                border: `1px solid ${threatType.color}40`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}>
                <IconComponent size={14} color={threatType.color} />
              </div>

              {/* Threat Details */}
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  marginBottom: '4px',
                }}>
                  <span style={{
                    fontSize: '0.55rem',
                    fontWeight: 700,
                    color: threatType.color,
                    textTransform: 'uppercase',
                    letterSpacing: '0.05em',
                  }}>
                    {threatType.label}
                  </span>
                  <span style={{
                    fontSize: '0.5rem',
                    fontWeight: 800,
                    padding: '2px 6px',
                    borderRadius: '4px',
                    background: `${SEVERITY_COLORS[threat.severity]}25`,
                    color: SEVERITY_COLORS[threat.severity],
                    border: `1px solid ${SEVERITY_COLORS[threat.severity]}40`,
                  }}>
                    {threat.severity}
                  </span>
                </div>
                <div style={{
                  fontSize: '0.7rem',
                  color: theme.text.dim,
                  lineHeight: 1.4,
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}>
                  {threat.message}
                </div>
                <div style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '12px',
                  marginTop: '4px',
                }}>
                  <span style={{
                    fontSize: '0.55rem',
                    color: theme.text.ghost,
                    fontFamily: "'JetBrains Mono', monospace",
                  }}>
                    {threat.source}
                  </span>
                  <span style={{
                    fontSize: '0.55rem',
                    color: theme.text.ghost,
                  }}>
                    {new Date(threat.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </GlassCard>
  );
};

export default DarkWebMonitor;
