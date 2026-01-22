import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ShieldAlert, Lock, User, ArrowRight, Scan, Fingerprint, ShieldCheck, AlertCircle } from 'lucide-react';
import { SplineScene } from "@/components/ui/spline";
import { useAuth } from '../contexts/AuthContext';

// ============================================================================
// THEME - Synced with Application
// ============================================================================
const theme = {
  bg: { primary: '#030014', secondary: '#0a0a1a', input: '#050510' },
  border: { subtle: 'rgba(255,255,255,0.06)', accent: 'rgba(192,132,252,0.3)' },
  text: { primary: '#f8fafc', secondary: '#94a3b8', muted: '#64748b', accent: '#c084fc' },
  accent: { purple: '#c084fc', blue: '#38bdf8', green: '#4ade80', red: '#f87171' }
};

// ============================================================================
// ANIMATED BACKGROUND
// ============================================================================
const AnimatedBackground = () => (
  <div style={{
    position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
    background: `
      radial-gradient(ellipse at 20% 20%, ${theme.accent.purple}08 0%, transparent 50%),
      radial-gradient(ellipse at 80% 80%, ${theme.accent.blue}08 0%, transparent 50%),
      radial-gradient(ellipse at 50% 50%, ${theme.accent.red}05 0%, transparent 40%),
      linear-gradient(180deg, ${theme.bg.primary} 0%, #0a0520 100%)
    `,
    pointerEvents: 'none', zIndex: 0
  }} />
);

const LoginPage = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [isLogin, setIsLogin] = useState(true); // Toggle state
  const navigate = useNavigate();
  const { login, signUp, user } = useAuth(); // Import signUp

  useEffect(() => {
    if (user) {
      navigate('/dashboard');
    }
  }, [user, navigate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    let result;
    if (isLogin) {
      result = await login(email, password);
    } else {
      result = await signUp(email, password);
    }

    if (result.success) {
      // If sign up, show message before redirect or wait for email confirmation if enabled
      if (!isLogin) {
        setError("Account created! Logging you in...");
      }
      setTimeout(() => navigate('/dashboard'), 800);
    } else {
      setError(result.message || 'Authentication Failed');
      setLoading(false);
    }
  };

  return (
    <div style={{
      position: 'relative', width: '100vw', height: '100vh',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      fontFamily: "'Inter', sans-serif", overflow: 'hidden',
      background: theme.bg.primary
    }}>
      <AnimatedBackground />

      {/* Grid Overlay */}
      <div style={{
        position: 'absolute', inset: 0,
        backgroundImage: `linear-gradient(${theme.border.subtle} 1px, transparent 1px), linear-gradient(90deg, ${theme.border.subtle} 1px, transparent 1px)`,
        backgroundSize: '40px 40px', opacity: 0.1, zIndex: 0
      }} />

      {/* Main Login Card */}
      <div style={{
        display: 'flex', width: '900px', height: '550px',
        background: 'rgba(10, 10, 26, 0.7)', backdropFilter: 'blur(20px)',
        borderRadius: '24px', border: `1px solid ${theme.border.accent}`,
        boxShadow: `0 25px 50px -12px rgba(0, 0, 0, 0.5), 0 0 40px ${theme.accent.purple}10`,
        position: 'relative', zIndex: 1, overflow: 'hidden'
      }}>

        {/* Glow Effect */}
        <div style={{
          position: 'absolute', top: '-100px', left: '-100px', width: '300px', height: '300px',
          background: `radial-gradient(circle, ${theme.accent.purple}20 0%, transparent 70%)`
        }} />

        {/* LEFT: Form */}
        <div style={{
          flex: 1, padding: '48px', display: 'flex', flexDirection: 'column',
          borderRight: `1px solid ${theme.border.subtle}`, position: 'relative'
        }}>

          {/* Logo */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '40px' }}>
            <div style={{
              width: '40px', height: '40px', borderRadius: '12px',
              background: `linear-gradient(135deg, ${theme.accent.purple}20 0%, ${theme.accent.blue}20 100%)`,
              border: `1px solid ${theme.accent.purple}40`,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              boxShadow: `0 0 20px ${theme.accent.purple}30`
            }}>
              <ShieldAlert size={20} color={theme.accent.purple} />
            </div>
            <div>
              <div style={{
                fontSize: '1.25rem', fontWeight: '800', lineHeight: 1,
                fontFamily: "'Orbitron', sans-serif", letterSpacing: '0.05em',
                background: `linear-gradient(90deg, ${theme.accent.purple}, ${theme.accent.blue})`,
                WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent'
              }}>
                C.H.E.C.K.
              </div>
              <div style={{ fontSize: '0.6rem', color: theme.text.muted, letterSpacing: '0.2em', textTransform: 'uppercase' }}>
                Secure Access
              </div>
            </div>
          </div>

          <div style={{ marginBottom: '32px' }}>
            <h1 style={{ fontSize: '1.75rem', fontWeight: '700', color: theme.text.primary, marginBottom: '8px' }}>
              {isLogin ? 'Identity Verification' : 'New Identity Creation'}
            </h1>
            <p style={{ color: theme.text.muted, fontSize: '0.9rem' }}>
              {isLogin ? 'Authenticate to access the neural defense grid.' : 'Register new secure credentials for system access.'}
            </p>
          </div>

          {error && (
            <div style={{
              marginBottom: '20px', padding: '12px', borderRadius: '8px',
              background: error.includes('created') ? 'rgba(74, 222, 128, 0.1)' : 'rgba(248, 113, 113, 0.1)',
              border: `1px solid ${error.includes('created') ? 'rgba(74, 222, 128, 0.2)' : 'rgba(248, 113, 113, 0.2)'}`,
              color: error.includes('created') ? '#4ade80' : '#f87171',
              display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.85rem'
            }}>
              <AlertCircle size={16} />
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            {/* Email */}
            <div>
              <label style={{ display: 'block', color: theme.text.secondary, fontSize: '0.8rem', marginBottom: '8px', fontWeight: '500' }}>AGENT EMAIL</label>
              <div style={{ position: 'relative' }}>
                <User size={18} color={theme.text.muted} style={{ position: 'absolute', left: '16px', top: '50%', transform: 'translateY(-50%)' }} />
                <input
                  type="email" value={email} onChange={(e) => setEmail(e.target.value)}
                  placeholder="agent@check.ai"
                  required
                  style={{
                    width: '100%', padding: '12px 16px 12px 48px',
                    background: theme.bg.input, border: `1px solid ${theme.border.subtle}`,
                    borderRadius: '12px', color: theme.text.primary, outline: 'none',
                    transition: 'border-color 0.2s', fontFamily: "'JetBrains Mono', monospace"
                  }}
                  onFocus={(e) => e.target.style.borderColor = theme.accent.purple}
                  onBlur={(e) => e.target.style.borderColor = theme.border.subtle}
                />
              </div>
            </div>

            {/* Password */}
            <div>
              <label style={{ display: 'block', color: theme.text.secondary, fontSize: '0.8rem', marginBottom: '8px', fontWeight: '500' }}>ACCESS CODE</label>
              <div style={{ position: 'relative' }}>
                <Fingerprint size={18} color={theme.text.muted} style={{ position: 'absolute', left: '16px', top: '50%', transform: 'translateY(-50%)' }} />
                <input
                  type="password" value={password} onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  required
                  style={{
                    width: '100%', padding: '12px 16px 12px 48px',
                    background: theme.bg.input, border: `1px solid ${theme.border.subtle}`,
                    borderRadius: '12px', color: theme.text.primary, outline: 'none',
                    transition: 'border-color 0.2s', fontFamily: "'JetBrains Mono', monospace"
                  }}
                  onFocus={(e) => e.target.style.borderColor = theme.accent.purple}
                  onBlur={(e) => e.target.style.borderColor = theme.border.subtle}
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              style={{
                marginTop: '12px', width: '100%', padding: '14px', borderRadius: '12px',
                background: loading ? theme.bg.secondary : `linear-gradient(135deg, ${theme.accent.purple} 0%, ${theme.accent.blue} 100%)`,
                border: 'none', color: 'white', fontWeight: '600', fontSize: '0.95rem',
                cursor: loading ? 'not-allowed' : 'pointer',
                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '10px',
                boxShadow: loading ? 'none' : `0 4px 20px ${theme.accent.purple}40`,
                transition: 'all 0.3s'
              }}
            >
              {loading ? (
                <>
                  <Scan size={20} className="animate-spin" /> {isLogin ? 'Authenticating...' : 'Registering Identity...'}
                </>
              ) : (
                <>
                  {isLogin ? 'Connect to Grid' : 'Initialize Credentials'} <ArrowRight size={18} />
                </>
              )}
            </button>
          </form>

          <div style={{ marginTop: 'auto', textAlign: 'center' }}>
            <p style={{ fontSize: '0.85rem', color: theme.text.secondary }}>
              {isLogin ? "Don't have credentials?" : "Already verified?"}
              <button
                onClick={() => { setIsLogin(!isLogin); setError(''); }}
                style={{
                  background: 'none', border: 'none', color: theme.accent.purple,
                  fontWeight: '600', cursor: 'pointer', marginLeft: '6px',
                  textDecoration: 'underline'
                }}
              >
                {isLogin ? "Request Access" : "Login"}
              </button>
            </p>
          </div>
        </div>

        {/* RIGHT: Visuals */}
        <div style={{
          flex: 1, background: `linear-gradient(135deg, ${theme.bg.input} 0%, #000 100%)`,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          position: 'relative', overflow: 'hidden'
        }}>
          {/* 3D Robot Scene */}
          <div style={{ width: '100%', height: '100%', transform: 'scale(1.1)' }}>
            <SplineScene
              scene="https://prod.spline.design/kZDDjO5HuC9GJUM2/scene.splinecode"
              className="w-full h-full"
            />
          </div>

          <div style={{ position: 'absolute', bottom: '40px', left: '40px', right: '40px', pointerEvents: 'none' }}>
            <div style={{ fontSize: '0.85rem', color: theme.text.primary, fontStyle: 'italic', marginBottom: '8px', textShadow: '0 2px 4px rgba(0,0,0,0.8)' }}>
              "Constant vigilance is the price of digital freedom."
            </div>
            <div style={{ fontSize: '0.75rem', fontWeight: '700', color: theme.accent.blue, textShadow: '0 2px 4px rgba(0,0,0,0.8)' }}>
              — SENTINEL AI
            </div>
          </div>
        </div>

      </div>

      <style>{`
        @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
        .animate-spin { animation: spin 1s linear infinite; }
      `}</style>
    </div>
  );
};

export default LoginPage;
