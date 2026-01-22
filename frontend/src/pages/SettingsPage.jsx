import React, { useState, useEffect } from 'react';
import client from '../api/client';
import {
  Settings, Save, Server, Shield, Users, MessageSquare, Trash2, Plus,
  Radio, Play, Square, Terminal, Sliders, Zap, Brain, Eye, Lock,
  AlertTriangle, CheckCircle, Loader2, ChevronRight
} from 'lucide-react';

// ============================================================================
// THEME - Pumpkin & Charcoal
// ============================================================================
const theme = {
  bg: { primary: '#E87A3D', card: '#2D2D2D', cardHover: '#3D3D3D' },
  border: { subtle: 'rgba(255, 255, 255, 0.1)', accent: 'rgba(255, 107, 53, 0.5)' },
  accent: {
    jade: '#FF6B35',        // Pumpkin - Primary accent
    jadeDark: '#E85A2A',    // Darker pumpkin for hover states
    jadeLight: '#FF8C5A',   // Lighter pumpkin for subtle accents
    navy: '#2D2D2D',        // Charcoal - Primary background
    navyLight: '#3D3D3D',   // Lighter charcoal for cards
    // Keep complementary colors for specific UI elements
    green: '#27ae60',
    red: '#f87171',
    yellow: '#FF6B35',
    cyan: '#FF6B35',
    purple: '#FF6B35',      // Map to pumpkin for consistency
    blue: '#FF8C5A'         // Map to light pumpkin
  },
  text: { primary: '#FFFFFF', secondary: '#B0B0B0', muted: '#808080' }
};

// ============================================================================
// GLASS CARD COMPONENT
// ============================================================================
const Card = ({ title, icon: Icon, accentColor = theme.accent.purple, children, fullWidth = false }) => (
  <div style={{
    padding: '28px',
    background: `linear-gradient(135deg, ${theme.bg.card} 0%, rgba(15, 15, 35, 0.8) 100%)`,
    borderRadius: '20px',
    border: `1px solid ${accentColor}25`,
    position: 'relative',
    overflow: 'hidden',
    gridColumn: fullWidth ? '1 / -1' : 'auto',
    transition: 'all 0.4s cubic-bezier(0.175, 0.885, 0.32, 1.275)',
    boxShadow: `0 4px 30px rgba(0,0,0,0.3), inset 0 1px 0 ${accentColor}10`,
    animation: 'slideUp 0.6s ease-out forwards',
    opacity: 0,
    transform: 'translateY(20px)'
  }}
    className="settings-card"
  >
    {/* Glow effect */}
    <div style={{
      position: 'absolute', top: '-50%', right: '-50%',
      width: '100%', height: '100%',
      background: `radial-gradient(circle, ${accentColor}08 0%, transparent 70%)`,
      pointerEvents: 'none'
    }} />

    {title && (
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '24px', position: 'relative' }}>
        <div style={{
          padding: '10px', background: `${accentColor}15`,
          borderRadius: '12px', border: `1px solid ${accentColor}30`,
          display: 'flex', alignItems: 'center', justifyContent: 'center'
        }}>
          <Icon size={20} color={accentColor} />
        </div>
        <span style={{
          fontSize: '1rem', fontWeight: '700', color: theme.text.primary,
          fontFamily: "'Inter', sans-serif", letterSpacing: '-0.01em'
        }}>{title}</span>
      </div>
    )}
    <div style={{ position: 'relative' }}>{children}</div>
  </div>
);

// ============================================================================
// TOGGLE SWITCH COMPONENT
// ============================================================================
const ToggleSwitch = ({ enabled, onToggle, label, description, accentColor = theme.accent.green }) => (
  <div style={{
    display: 'flex', alignItems: 'center', justifyContent: 'space-between',
    padding: '16px 18px', background: theme.bg.primary,
    borderRadius: '12px', border: `1px solid ${theme.border.subtle}`,
    transition: 'all 0.2s'
  }}>
    <div>
      <div style={{ fontWeight: '600', fontSize: '0.9rem', color: theme.text.primary, marginBottom: '2px' }}>{label}</div>
      <div style={{ fontSize: '0.75rem', color: theme.text.muted }}>{description}</div>
    </div>
    <button
      onClick={onToggle}
      style={{
        width: '52px', height: '28px', borderRadius: '14px',
        background: enabled ? accentColor : '#374151',
        position: 'relative', border: 'none', cursor: 'pointer',
        transition: 'all 0.3s ease',
        boxShadow: enabled ? `0 0 15px ${accentColor}50` : 'none'
      }}
    >
      <div style={{
        width: '22px', height: '22px', borderRadius: '50%',
        background: 'white', position: 'absolute', top: '3px',
        left: enabled ? '27px' : '3px', transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
        boxShadow: '0 2px 8px rgba(0,0,0,0.3)'
      }} />
    </button>
  </div>
);

// ============================================================================
// AGENT TOGGLE COMPONENT
// ============================================================================
const AgentToggle = ({ name, enabled, onToggle }) => {
  const icons = { prosecutor: Zap, judge: Shield, profiler: Eye, sentinel: Lock };
  const colors = { prosecutor: theme.accent.yellow, judge: theme.accent.purple, profiler: theme.accent.cyan, sentinel: theme.accent.red };
  const AgentIcon = icons[name] || Brain;
  const color = colors[name] || theme.accent.green;

  return (
    <div style={{
      display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      padding: '14px 16px', background: enabled ? `${color}10` : 'transparent',
      borderRadius: '10px', border: `1px solid ${enabled ? color + '40' : theme.border.subtle}`,
      transition: 'all 0.3s'
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
        <AgentIcon size={18} color={enabled ? color : theme.text.muted} />
        <span style={{
          textTransform: 'capitalize', fontWeight: '600', fontSize: '0.85rem',
          color: enabled ? theme.text.primary : theme.text.muted
        }}>
          {name.replace('_', ' ')} Agent
        </span>
      </div>
      <button
        onClick={onToggle}
        style={{
          padding: '6px 14px', borderRadius: '6px', border: 'none',
          fontWeight: '700', fontSize: '0.7rem', cursor: 'pointer',
          background: enabled ? color : theme.bg.primary,
          color: enabled ? '#000' : theme.text.muted,
          transition: 'all 0.2s'
        }}
      >
        {enabled ? 'ACTIVE' : 'OFF'}
      </button>
    </div>
  );
};

// ============================================================================
// MAIN SETTINGS PAGE
// ============================================================================
const SettingsPage = () => {
  const [config, setConfig] = useState({
    model: "NEXUS-9 (Quantized)",
    sensitivity: 0.8,
    auto_ban: true,
    deep_scan: false,
    api_rate_limit: 100,
    active_agents: { prosecutor: true, judge: true, profiler: true, sentinel: false },
    blacklist: [
      { ip: '192.168.1.105', reason: 'DDOS_ATTACK', date: '2025-10-12' },
      { ip: '10.0.0.8', reason: 'BRUTE_FORCE', date: '2025-10-15' }
    ]
  });
  const [channels, setChannels] = useState([]);
  const [newChannel, setNewChannel] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  // Worker state
  const [workerStatus, setWorkerStatus] = useState({ running: false, pid: null, logs: [] });
  const [workerLoading, setWorkerLoading] = useState(false);

  useEffect(() => {
    fetchChannels();
    fetchConfig();
    fetchWorkerStatus();
    const interval = setInterval(fetchWorkerStatus, 5000);
    return () => clearInterval(interval);
  }, []);

  const fetchWorkerStatus = async () => {
    try {
      const res = await client.get('/worker/status');
      setWorkerStatus(res.data);
    } catch (err) { console.error("Worker status fetch failed", err); }
  };

  const startWorker = async () => {
    setWorkerLoading(true);
    try {
      await client.post('/worker/start');
      await fetchWorkerStatus();
    } catch (err) { alert("Failed to start worker"); }
    finally { setWorkerLoading(false); }
  };

  const stopWorker = async () => {
    setWorkerLoading(true);
    try {
      await client.post('/worker/stop');
      await fetchWorkerStatus();
    } catch (err) { alert("Failed to stop worker"); }
    finally { setWorkerLoading(false); }
  };

  const fetchConfig = async () => {
    try {
      const res = await client.get('/config');
      setConfig(prev => ({ ...prev, ...res.data }));
    } catch (err) { console.error("Failed to fetch config", err); }
  };

  const fetchChannels = async () => {
    try {
      const res = await client.get('/channels');
      setChannels(res.data);
    } catch (err) { console.error("Failed to fetch channels", err); }
  };

  const addChannel = async () => {
    if (!newChannel.trim()) return;
    try {
      await client.post('/channels', { name: newChannel });
      setNewChannel('');
      fetchChannels();
    } catch (err) { alert("Failed to add channel"); }
  };

  const removeChannel = async (id) => {
    if (!window.confirm("Stop monitoring this channel?")) return;
    try {
      await client.delete(`/channels/${id}`);
      fetchChannels();
    } catch (err) { alert("Failed to remove channel"); }
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      await client.post('/config', config);
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
    } catch (err) { alert("Failed to save configuration"); }
    finally { setIsSaving(false); }
  };

  const toggle = (key) => setConfig({ ...config, [key]: !config[key] });
  const toggleAgent = (agent) => setConfig({
    ...config,
    active_agents: { ...config.active_agents, [agent]: !config.active_agents[agent] }
  });
  const update = (key, val) => setConfig({ ...config, [key]: val });

  return (
    <div style={{
      minHeight: '100vh', padding: '32px', paddingTop: '100px',
      color: theme.text.primary, fontFamily: "'Inter', sans-serif",
      position: 'relative', zIndex: 1
    }}>
      <style>{`
        @keyframes pulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.5; } }
        @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
        @keyframes slideUp { from { opacity: 0; transform: translateY(20px); } to { opacity: 1; transform: translateY(0); } }
        .settings-card:hover { 
          transform: translateY(-5px) scale(1.02) !important; 
          box-shadow: 0 20px 40px rgba(0,0,0,0.5), inset 0 0 0 1px rgba(255,255,255,0.1) !important; 
          z-index: 10;
        }
      `}</style>

      {/* HEADER */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '40px' }}>
        <div>
          <h1 style={{ fontSize: '2.5rem', fontWeight: 900, fontFamily: "'Orbitron', sans-serif", margin: 0, display: 'flex', alignItems: 'center', gap: '14px' }}>
            <Settings size={36} color="#1F1F1F" />
            <span style={{ color: '#1F1F1F' }}>SYSTEM</span> <span style={{ color: '#FFFFFF' }}>CONFIGURATION</span>
          </h1>
          <p style={{ color: '#4A4A4A', fontSize: '0.9rem', marginTop: '8px' }}>
            Manage neural network parameters, agents, and security protocols
          </p>
        </div>

        {/* Save Button */}
        <button
          onClick={handleSave}
          disabled={isSaving}
          style={{
            padding: '14px 28px', borderRadius: '12px', border: 'none',
            background: isSaving ? theme.bg.card : `linear-gradient(135deg, ${theme.accent.purple} 0%, ${theme.accent.blue} 100%)`,
            color: 'white', fontWeight: '700', cursor: isSaving ? 'not-allowed' : 'pointer',
            display: 'flex', alignItems: 'center', gap: '10px', fontSize: '0.9rem',
            boxShadow: isSaving ? 'none' : `0 8px 24px ${theme.accent.purple}40`,
            transition: 'all 0.3s'
          }}
        >
          {isSaving ? <Loader2 size={18} style={{ animation: 'spin 1s linear infinite' }} /> :
            saveSuccess ? <CheckCircle size={18} /> : <Save size={18} />}
          {isSaving ? 'Saving...' : saveSuccess ? 'Saved!' : 'Save Configuration'}
        </button>
      </div>

      {/* MAIN GRID */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(350px, 1fr))', gap: '32px', maxWidth: '1600px', margin: '0 auto' }}>

        {/* TELEGRAM SOURCES */}
        <Card title="Telegram Sources" icon={MessageSquare} accentColor={theme.accent.green}>
          <div style={{ display: 'flex', gap: '10px', marginBottom: '20px' }}>
            <input
              type="text" value={newChannel}
              onChange={(e) => setNewChannel(e.target.value)}
              placeholder="@channel_name"
              style={{
                flex: 1, padding: '12px 16px', background: theme.bg.primary,
                border: `1px solid ${theme.border.subtle}`, borderRadius: '10px',
                color: theme.text.primary, fontSize: '0.9rem', outline: 'none',
                transition: 'border-color 0.2s'
              }}
              onFocus={(e) => e.target.style.borderColor = theme.accent.green}
              onBlur={(e) => e.target.style.borderColor = theme.border.subtle}
              onKeyDown={(e) => e.key === 'Enter' && addChannel()}
            />
            <button
              onClick={addChannel}
              style={{
                padding: '12px 16px', background: theme.accent.green, color: '#000',
                border: 'none', borderRadius: '10px', cursor: 'pointer', fontWeight: '700',
                display: 'flex', alignItems: 'center', gap: '6px'
              }}
            >
              <Plus size={18} /> Add
            </button>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '200px', overflowY: 'auto' }}>
            {channels.map((ch, idx) => (
              <div key={idx} style={{
                display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                padding: '12px 16px', background: theme.bg.primary,
                borderRadius: '10px', border: `1px solid ${theme.border.subtle}`,
                transition: 'all 0.2s', cursor: 'default'
              }}
                onMouseEnter={(e) => { e.currentTarget.style.borderColor = theme.accent.jade; e.currentTarget.style.background = `${theme.accent.jade}10`; }}
                onMouseLeave={(e) => { e.currentTarget.style.borderColor = theme.border.subtle; e.currentTarget.style.background = theme.bg.primary; }}
              >
                <span style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: '0.9rem', color: theme.text.primary, fontWeight: 600 }}>{ch}</span>
                <button onClick={() => removeChannel(encodeURIComponent(ch))} style={{ background: 'none', border: 'none', color: theme.accent.red, cursor: 'pointer', opacity: 0.8 }}
                  onMouseEnter={(e) => e.target.style.opacity = 1}
                  onMouseLeave={(e) => e.target.style.opacity = 0.8}
                >
                  <Trash2 size={16} />
                </button>
              </div>
            ))}
            {channels.length === 0 && (
              <div style={{ textAlign: 'center', color: theme.text.muted, padding: '24px', fontSize: '0.85rem' }}>
                No channels monitored
              </div>
            )}
          </div>
        </Card>



        {/* SECURITY PROTOCOLS */}
        <Card title="Security Protocols" icon={Shield} accentColor={theme.accent.red}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <ToggleSwitch
              enabled={config.auto_ban}
              onToggle={() => toggle('auto_ban')}
              label="Auto-Ban Threats"
              description="Block IPs with risk > 0.9"
              accentColor={theme.accent.green}
            />
            <ToggleSwitch
              enabled={config.deep_scan}
              onToggle={() => toggle('deep_scan')}
              label="Deep Packet Scanning"
              description="High latency, maximum accuracy"
              accentColor={theme.accent.yellow}
            />
          </div>
        </Card>

        {/* LIVE FEED CONTROL */}
        <Card title="Live Feed Control" icon={Radio} accentColor={workerStatus.running ? theme.accent.green : theme.accent.red}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '20px' }}>
            <span style={{ fontSize: '0.85rem', color: theme.text.secondary }}>Telegram Worker</span>
            <span style={{
              padding: '6px 14px', borderRadius: '20px', fontSize: '0.7rem', fontWeight: '700',
              background: workerStatus.running ? `${theme.accent.green}20` : `${theme.accent.red}20`,
              color: workerStatus.running ? theme.accent.green : theme.accent.red,
              display: 'flex', alignItems: 'center', gap: '6px'
            }}>
              <div style={{
                width: '6px', height: '6px', borderRadius: '50%',
                background: workerStatus.running ? theme.accent.green : theme.accent.red,
                animation: workerStatus.running ? 'pulse 1.5s infinite' : 'none'
              }} />
              {workerStatus.running ? `LIVE • PID ${workerStatus.pid}` : 'OFFLINE'}
            </span>
          </div>

          <div style={{ display: 'flex', gap: '12px', marginBottom: '20px' }}>
            <button
              onClick={startWorker}
              disabled={workerStatus.running || workerLoading}
              style={{
                flex: 1, padding: '14px', borderRadius: '10px', border: 'none',
                background: workerStatus.running ? theme.bg.primary : theme.accent.green,
                color: workerStatus.running ? theme.text.muted : '#000',
                fontWeight: '700', cursor: workerStatus.running ? 'not-allowed' : 'pointer',
                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px',
                opacity: workerStatus.running ? 0.5 : 1, transition: 'all 0.2s'
              }}
            >
              <Play size={16} /> Start
            </button>
            <button
              onClick={stopWorker}
              disabled={!workerStatus.running || workerLoading}
              style={{
                flex: 1, padding: '14px', borderRadius: '10px', border: 'none',
                background: !workerStatus.running ? theme.bg.primary : theme.accent.red,
                color: !workerStatus.running ? theme.text.muted : 'white',
                fontWeight: '700', cursor: !workerStatus.running ? 'not-allowed' : 'pointer',
                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px',
                opacity: !workerStatus.running ? 0.5 : 1, transition: 'all 0.2s'
              }}
            >
              <Square size={16} /> Stop
            </button>
          </div>

          {/* Interactive Terminal */}
          <div style={{
            background: '#09090b', borderRadius: '10px', border: `1px solid ${theme.border.subtle}`,
            padding: '12px', height: '200px', display: 'flex', flexDirection: 'column',
            fontFamily: "'JetBrains Mono', monospace", fontSize: '0.75rem'
          }}>
            <div style={{ flex: 1, overflowY: 'auto', marginBottom: '8px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
              {workerStatus.logs?.length > 0 ? (
                workerStatus.logs.map((log, i) => (
                  <div key={i} style={{ color: log.includes('ERROR') ? theme.accent.red : log.includes('INPUT') ? theme.accent.cyan : theme.text.secondary, lineHeight: '1.4' }}>
                    {log}
                  </div>
                ))
              ) : (
                <div style={{ color: theme.text.muted, fontStyle: 'italic' }}>
                  // System ready. Initialize worker to view telemetry...
                </div>
              )}
              {/* Dummy element for auto-scroll */}
              <div ref={(el) => el?.scrollIntoView({ behavior: 'smooth' })} />
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', borderTop: `1px solid ${theme.border.subtle}`, paddingTop: '8px' }}>
              <span style={{ color: theme.accent.green, fontWeight: '700' }}>{'>'}</span>
              <input
                type="text"
                placeholder={workerStatus.running ? "Enter command / auth code..." : "Worker offline"}
                disabled={!workerStatus.running}
                onKeyDown={async (e) => {
                  if (e.key === 'Enter' && e.currentTarget.value.trim()) {
                    const val = e.currentTarget.value;
                    e.currentTarget.value = '';
                    try {
                      await client.post('/worker/input', { input: val });
                      // Optimistically update logs until next poll
                      setWorkerStatus(prev => ({
                        ...prev,
                        logs: [...prev.logs, `> [SENT] ${val}`]
                      }));
                    } catch (err) {
                      console.error("Failed to send input", err);
                    }
                  }
                }}
                style={{
                  flex: 1, background: 'transparent', border: 'none',
                  color: theme.text.primary, fontFamily: 'inherit', fontSize: 'inherit',
                  outline: 'none'
                }}
              />
            </div>
          </div>
        </Card>



      </div>
    </div>
  );
};

export default SettingsPage;
