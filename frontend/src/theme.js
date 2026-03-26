// ============================================================================
// VOID OPS THEME - C.H.E.C.K. Command Center
// ============================================================================
// Deep void black + electric cyan + spectral purple
// A dark, cyberpunk military command center aesthetic

export const theme = {
  // === BACKGROUNDS ===
  bg: {
    void: '#030014',        // Deep void black (main background)
    obsidian: '#0a0f1e',    // Card backgrounds - dark navy
    slate: '#111827',       // Elevated surfaces
    elevated: '#1a2035',    // Hover states
  },

  // === ACCENT COLORS ===
  accent: {
    primary: '#00f0ff',     // Electric cyan - primary accent
    teal: '#00f0ff',        // Primary cyan
    tealLight: '#67e8f9',   // Light cyan
    mimosa: '#a855f7',      // Spectral purple accent
    mimosaLight: '#c084fc', // Light purple
    ember: '#ff2d55',       // Danger/Critical - crimson pulse
    success: '#00e676',     // Matrix green
    info: '#38bdf8',        // Info blue
    warning: '#f59e0b',     // Warning amber
    aurora: '#00f0ff',      // Cyan aurora
    cyber: '#00f0ff',       // Cyber cyan alias
  },

  // === TEXT ===
  text: {
    bright: '#e2e8f0',      // Primary text
    dim: '#94a3b8',         // Secondary text  
    ghost: '#475569',       // Disabled/Muted
    gold: '#00f0ff',        // Accent text (cyan)
  },

  // === GLASS MORPHISM ===
  glass: {
    panel: 'rgba(10, 15, 30, 0.85)',
    panelHover: 'rgba(15, 23, 42, 0.92)',
    border: 'rgba(0, 240, 255, 0.12)',
    borderHover: 'rgba(0, 240, 255, 0.35)',
    highlight: 'rgba(0, 240, 255, 0.06)',
  },

  // === SHADOWS ===
  shadow: {
    soft: '0 4px 20px rgba(0, 0, 0, 0.6)',
    medium: '0 8px 30px rgba(0, 0, 0, 0.7)',
    glow: (color) => `0 0 30px ${color}25`,
    tealGlow: '0 0 20px rgba(0, 240, 255, 0.25)',
    mimosaGlow: '0 0 20px rgba(168, 85, 247, 0.3)',
  },

  // === GRADIENTS ===
  gradient: {
    primary: 'linear-gradient(135deg, #0a0f1e 0%, #111827 50%, #00f0ff 100%)',
    teal: 'linear-gradient(135deg, #00f0ff 0%, #38bdf8 100%)',
    mimosa: 'linear-gradient(135deg, #a855f7 0%, #c084fc 100%)',
    card: 'linear-gradient(145deg, rgba(10, 15, 30, 0.95) 0%, rgba(17, 24, 39, 0.9) 100%)',
    danger: 'linear-gradient(135deg, #ff2d55 0%, #dc2626 100%)',
    success: 'linear-gradient(135deg, #00e676 0%, #10b981 100%)',
    void: 'linear-gradient(180deg, #030014 0%, #0a0520 50%, #0a0f1e 100%)',
  },

  // === ANIMATIONS ===
  animation: {
    fast: '0.15s ease-out',
    normal: '0.3s cubic-bezier(0.4, 0, 0.2, 1)',
    slow: '0.5s cubic-bezier(0.4, 0, 0.2, 1)',
    spring: '0.4s cubic-bezier(0.34, 1.56, 0.64, 1)',
  },

  // === SPACING ===
  space: {
    xs: '4px',
    sm: '8px',
    md: '16px',
    lg: '24px',
    xl: '32px',
    xxl: '48px',
  },

  // === BORDER RADIUS ===
  radius: {
    sm: '8px',
    md: '12px',
    lg: '20px',
    xl: '28px',
    full: '9999px',
  },
};

// === KEYFRAMES (as string for injection) ===
export const keyframes = `
  @keyframes fadeSlideUp {
    from { opacity: 0; transform: translateY(20px); }
    to { opacity: 1; transform: translateY(0); }
  }
  
  @keyframes fadeSlideIn {
    from { opacity: 0; transform: translateX(-10px); }
    to { opacity: 1; transform: translateX(0); }
  }
  
  @keyframes pulse {
    0%, 100% { opacity: 1; }
    50% { opacity: 0.6; }
  }
  
  @keyframes shimmer {
    0% { background-position: -200% 0; }
    100% { background-position: 200% 0; }
  }
  
  @keyframes float {
    0%, 100% { transform: translateY(0px); }
    50% { transform: translateY(-6px); }
  }
  
  @keyframes borderGlow {
    0%, 100% { border-color: rgba(0, 240, 255, 0.1); }
    50% { border-color: rgba(0, 240, 255, 0.4); }
  }
  
  @keyframes rotate {
    from { transform: rotate(0deg); }
    to { transform: rotate(360deg); }
  }
  
  @keyframes scaleIn {
    from { transform: scale(0.95); opacity: 0; }
    to { transform: scale(1); opacity: 1; }
  }
  
  @keyframes tealPulse {
    0%, 100% { box-shadow: 0 0 10px rgba(0, 240, 255, 0.2); }
    50% { box-shadow: 0 0 25px rgba(0, 240, 255, 0.5); }
  }
  
  @keyframes mimosaGlow {
    0%, 100% { box-shadow: 0 0 10px rgba(168, 85, 247, 0.2); }
    50% { box-shadow: 0 0 20px rgba(168, 85, 247, 0.5); }
  }

  @keyframes scanline {
    0% { transform: translateY(-100%); }
    100% { transform: translateY(100vh); }
  }

  @keyframes dataStream {
    0% { background-position: 0% 0%; }
    100% { background-position: 0% 100%; }
  }
`;

export default theme;
