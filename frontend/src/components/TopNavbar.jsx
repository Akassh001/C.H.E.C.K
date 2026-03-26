import React, { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { LayoutDashboard, Microscope, Settings, LogOut, ShieldAlert, Globe, Brain } from 'lucide-react';

// ============================================================================
// TOP NAVBAR - C.H.E.C.K. COMMAND CENTER — VOID OPS THEME
// ============================================================================
const theme = {
  bg: {
    glass: 'rgba(3, 0, 20, 0.92)',
    active: 'rgba(0, 240, 255, 0.08)',
  },
  border: {
    subtle: 'rgba(0, 240, 255, 0.06)',
    accent: 'rgba(0, 240, 255, 0.35)',
  },
  text: {
    primary: '#e2e8f0',
    secondary: '#64748b',
    accent: '#00f0ff',
    mimosa: '#a855f7',
    glow: '0 0 20px rgba(0, 240, 255, 0.4)'
  },
  gradients: {
    logo: 'linear-gradient(90deg, #00f0ff, #a855f7)',
    activeBorder: 'linear-gradient(90deg, #00f0ff, #a855f7)'
  }
};

const TopNavbar = () => {
  const location = useLocation();
  const isActive = (path) => location.pathname === path;
  const [currentTime, setCurrentTime] = useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const NavLink = ({ to, icon: Icon, label }) => {
    const active = isActive(to);
    return (
      <Link
        to={to}
        style={{
          display: 'flex', alignItems: 'center', gap: '10px',
          padding: '10px 18px', borderRadius: '10px',
          textDecoration: 'none', transition: 'all 0.3s ease',
          background: active ? theme.bg.active : 'transparent',
          border: active ? `1px solid ${theme.border.accent}` : '1px solid transparent',
          position: 'relative', overflow: 'hidden'
        }}
        onMouseEnter={(e) => {
          if (!active) e.currentTarget.style.background = 'rgba(0, 240, 255, 0.03)';
        }}
        onMouseLeave={(e) => {
          if (!active) e.currentTarget.style.background = 'transparent';
        }}
      >
        {active && (
          <div style={{
            position: 'absolute', bottom: 0, left: '10%', right: '10%', height: '2px',
            background: theme.gradients.activeBorder,
            boxShadow: theme.text.glow
          }} />
        )}
        <Icon size={18} color={active ? theme.text.accent : theme.text.secondary} />
        <span style={{
          fontSize: '0.85rem', fontWeight: active ? 600 : 500,
          color: active ? theme.text.primary : theme.text.secondary,
          letterSpacing: '0.02em'
        }}>
          {label}
        </span>
      </Link>
    );
  };

  return (
    <nav style={{
      position: 'fixed', top: 0, left: 0, right: 0, height: '80px',
      background: theme.bg.glass,
      backdropFilter: 'blur(20px) saturate(180%)',
      WebkitBackdropFilter: 'blur(20px) saturate(180%)',
      borderBottom: `1px solid ${theme.border.subtle}`,
      zIndex: 1000,
      display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      padding: '0 32px',
      boxShadow: '0 4px 30px rgba(0,0,0,0.7)'
    }}>
      {/* Top Gradient Line */}
      <div style={{
        position: 'absolute', top: 0, left: 0, right: 0, height: '1px',
        background: 'linear-gradient(90deg, transparent, rgba(0, 240, 255, 0.4), rgba(168, 85, 247, 0.3), transparent)'
      }} />

      {/* BRANDING */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
        <div style={{
          position: 'relative', width: '38px', height: '38px',
          display: 'flex', alignItems: 'center', justifyContent: 'center'
        }}>
          {/* Animated Rings */}
          <div style={{
            position: 'absolute', inset: 0, borderRadius: '50%',
            border: `2px solid ${theme.text.accent}`, opacity: 0.3,
            animation: 'ping 3s cubic-bezier(0, 0, 0.2, 1) infinite'
          }} />
          <div style={{
            position: 'absolute', inset: '4px', borderRadius: '50%',
            border: '2px solid #a855f7', opacity: 0.5,
            animation: 'spin 12s linear infinite'
          }} />
          <ShieldAlert size={18} color={theme.text.accent} style={{ position: 'relative', zIndex: 1 }} />
        </div>

        <div>
          <div style={{
            fontSize: '1.4rem', fontWeight: '800', lineHeight: 1,
            fontFamily: "'Orbitron', sans-serif", letterSpacing: '0.08em',
            background: theme.gradients.logo,
            WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent',
            filter: 'drop-shadow(0 0 8px rgba(0, 240, 255, 0.3))'
          }}>
            C.H.E.C.K.
          </div>
          <div style={{
            fontSize: '0.6rem', color: '#64748b', letterSpacing: '0.25em',
            textTransform: 'uppercase', marginTop: '3px', fontWeight: '600'
          }}>
            DEFENSE SYSTEM // V4.0
          </div>
        </div>
      </div>

      {/* NAVIGATION */}
      <div style={{
        display: 'flex', gap: '6px',
        background: 'rgba(0, 240, 255, 0.02)', padding: '6px 8px',
        borderRadius: '14px', border: `1px solid ${theme.border.subtle}`
      }}>
        <NavLink to="/dashboard" icon={LayoutDashboard} label="Command Center" />
        <NavLink to="/analysis" icon={Microscope} label="Analysis Lab" />
        <NavLink to="/forensics" icon={Brain} label="Neural Nexus" />
        <NavLink to="/settings" icon={Settings} label="System Config" />
      </div>

      {/* SYSTEM CONTROLS */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '24px' }}>
        {/* Disconnect */}
        <Link to="/login" style={{
          display: 'flex', alignItems: 'center', gap: '8px',
          padding: '10px 18px', borderRadius: '10px',
          background: 'rgba(255, 45, 85, 0.08)', border: '1px solid rgba(255, 45, 85, 0.25)',
          color: '#ff2d55', textDecoration: 'none', fontWeight: '600', fontSize: '0.8rem',
          transition: 'all 0.2s',
          letterSpacing: '0.05em'
        }}>
          <LogOut size={16} />
          <span>DISCONNECT</span>
        </Link>
      </div>

      <style>{`
        @keyframes ping {
          75%, 100% { transform: scale(1.8); opacity: 0; }
        }
        @keyframes spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
      `}</style>
    </nav>
  );
};

export default TopNavbar;
