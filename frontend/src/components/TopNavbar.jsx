import React, { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { LayoutDashboard, Microscope, Settings, LogOut, ShieldAlert, Globe, Brain } from 'lucide-react';

// ============================================================================
// TOP NAVBAR - C.H.E.C.K. COMMAND CENTER
// ============================================================================
const theme = {
  bg: {
    glass: 'rgba(45, 45, 45, 0.95)',
    active: 'rgba(255, 107, 53, 0.15)',
  },
  border: {
    subtle: 'rgba(255, 255, 255, 0.08)',
    accent: 'rgba(255, 107, 53, 0.5)',
  },
  text: {
    primary: '#FFFFFF',
    secondary: '#B0B0B0',
    accent: '#FF6B35',
    mimosa: '#FF8C5A',
    glow: '0 0 20px rgba(255, 107, 53, 0.5)'
  },
  gradients: {
    logo: 'linear-gradient(90deg, #1F1F1F, #2D2D2D, #1F1F1F)',
    activeBorder: 'linear-gradient(90deg, #1F1F1F, #FF6B35)'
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
          if (!active) e.currentTarget.style.background = 'rgba(255,255,255,0.03)';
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
      boxShadow: '0 4px 30px rgba(0,0,0,0.5)'
    }}>
      {/* Top Gradient Line */}
      <div style={{
        position: 'absolute', top: 0, left: 0, right: 0, height: '1px',
        background: 'linear-gradient(90deg, transparent, rgba(255, 107, 53, 0.6), rgba(255, 140, 90, 0.4), transparent)'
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
            border: '2px solid #FF6B35', opacity: 0.5,
            animation: 'spin 12s linear infinite'
          }} />
          <ShieldAlert size={18} color={theme.text.accent} style={{ position: 'relative', zIndex: 1 }} />
        </div>

        <div>
          <div style={{
            fontSize: '1.4rem', fontWeight: '800', lineHeight: 1,
            fontFamily: "'Nunito', sans-serif", letterSpacing: '0.08em',
            color: '#F5F5DC',
            textShadow: '0 2px 4px rgba(0,0,0,0.3)'
          }}>
            C.H.E.C.K.
          </div>
          <div style={{
            fontSize: '0.6rem', color: '#1F1F1F', letterSpacing: '0.25em',
            textTransform: 'uppercase', marginTop: '3px', fontWeight: '600'
          }}>
            DEFENSE SYSTEM // V4.0
          </div>
        </div>
      </div>

      {/* NAVIGATION */}
      <div style={{
        display: 'flex', gap: '6px',
        background: 'rgba(255,255,255,0.02)', padding: '6px 8px',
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
          background: 'rgba(231, 76, 60, 0.1)', border: '1px solid rgba(231, 76, 60, 0.25)',
          color: '#e74c3c', textDecoration: 'none', fontWeight: '600', fontSize: '0.8rem',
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
