import React, { useState, useEffect } from 'react';
import { theme } from '../../theme';
import GlassCard from '../ui/GlassCard';
import DisplayCards from '../ui/display-cards';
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
        padding: '12px 16px',
        background: 'rgba(5, 10, 15, 0.4)',
        borderRadius: '8px',
        border: '1px solid rgba(139, 92, 246, 0.3)',
        boxShadow: 'inset 0 0 10px rgba(139, 92, 246, 0.1)'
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
            letterSpacing: '0.15em',
            textShadow: isScanning ? '0 0 8px rgba(16, 185, 129, 0.4)' : 'none'
          }}>
            {isScanning ? 'SCANNING DARK WEB' : 'SCAN PAUSED'}
          </span>
        </div>
        <span style={{
          fontSize: '0.7rem',
          color: accentColor,
          fontFamily: "'JetBrains Mono', monospace",
          fontWeight: 800,
          background: 'rgba(139, 92, 246, 0.15)',
          padding: '2px 8px',
          borderRadius: '4px'
        }}>
          {threats.length} THREATS
        </span>
      </div>

      {/* Threat Feed (Stacked Cards) */}
      <div className="flex-1 w-full flex items-center justify-center p-4 mt-8 pb-12 overflow-visible min-h-[220px]">
        {threats.length > 0 ? (
          <DisplayCards
            className="scale-[0.85] origin-top md:origin-center sm:scale-100"
            cards={threats.slice(0, 3).map((threat, index) => {
              const threatType = THREAT_TYPES[threat.type] || THREAT_TYPES.mention;
              const IconComponent = threatType.icon;

              return {
                id: threat.id,
                icon: <IconComponent className="size-4" color={threatType.color} />,
                title: threatType.label,
                description: threat.message,
                date: `${threat.source} • ${new Date(threat.timestamp).toLocaleTimeString([], { hour12: false, hour: '2-digit', minute: '2-digit' })}`,
                iconClassName: "bg-black/40 border border-white/10 shadow-inner",
                titleClassName: threat.severity === 'CRITICAL' ? "text-red-500 drop-shadow-[0_0_8px_rgba(239,68,68,0.8)]" : "text-gray-200",
                className: threat.severity === 'CRITICAL' ? 'shadow-[inset_0_0_20px_rgba(239,68,68,0.2)] border-red-500/40' : 'border-white/5',
              };
            })}
          />
        ) : (
          <div className="text-gray-500 text-xs font-mono tracking-widest animate-pulse">AWAITING THREAT DATA...</div>
        )}
      </div>
    </GlassCard>
  );
};

export default DarkWebMonitor;
