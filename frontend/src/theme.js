// ============================================================================
// PUMPKIN & CHARCOAL THEME - C.H.E.C.K. Command Center
// ============================================================================
// A bold design system featuring warm pumpkin orange and deep charcoal
// Features: Pumpkin backgrounds, charcoal accents, glass morphism, warm energy

export const theme = {
  // === BACKGROUNDS ===
  bg: {
    void: '#E87A3D',       // Pumpkin orange (main background)
    obsidian: '#2D2D2D',   // Charcoal card backgrounds
    slate: '#3D3D3D',      // Elevated surfaces
    elevated: '#4A4A4A',   // Hover states
  },

  // === ACCENT COLORS ===
  accent: {
    primary: '#1F1F1F',    // Deep charcoal
    teal: '#2D2D2D',       // Primary charcoal
    tealLight: '#4A4A4A',  // Light charcoal
    mimosa: '#FF6B35',     // Bright pumpkin accent
    mimosaLight: '#FF8C5A', // Light pumpkin
    ember: '#e74c3c',      // Danger/Critical
    success: '#27ae60',    // Success green
    info: '#5dade2',       // Info blue
    warning: '#f39c12',    // Warning orange
    aurora: '#2D2D2D',     // Charcoal for aurora references
  },

  // === TEXT ===
  text: {
    bright: '#FFFFFF',     // Primary text (white on charcoal)
    dim: '#B0B0B0',        // Secondary text
    ghost: '#808080',      // Disabled/Muted
    gold: '#FF6B35',       // Accent text (pumpkin)
  },

  // === GLASS MORPHISM ===
  glass: {
    panel: 'rgba(45, 45, 45, 0.9)',
    panelHover: 'rgba(61, 61, 61, 0.95)',
    border: 'rgba(255, 107, 53, 0.2)',
    borderHover: 'rgba(255, 107, 53, 0.5)',
    highlight: 'rgba(255, 107, 53, 0.1)',
  },

  // === SHADOWS ===
  shadow: {
    soft: '0 4px 20px rgba(0, 0, 0, 0.4)',
    medium: '0 8px 30px rgba(0, 0, 0, 0.5)',
    glow: (color) => `0 0 30px ${color}25`,
    tealGlow: '0 0 20px rgba(45, 45, 45, 0.5)',
    mimosaGlow: '0 0 20px rgba(255, 107, 53, 0.4)',
  },

  // === GRADIENTS ===
  gradient: {
    primary: 'linear-gradient(135deg, #2D2D2D 0%, #3D3D3D 50%, #FF6B35 100%)',
    teal: 'linear-gradient(135deg, #2D2D2D 0%, #4A4A4A 100%)',
    mimosa: 'linear-gradient(135deg, #FF6B35 0%, #FF8C5A 100%)',
    card: 'linear-gradient(145deg, rgba(45, 45, 45, 0.95) 0%, rgba(61, 61, 61, 0.9) 100%)',
    danger: 'linear-gradient(135deg, #e74c3c 0%, #c0392b 100%)',
    success: 'linear-gradient(135deg, #27ae60 0%, #1abc9c 100%)',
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
    0%, 100% { border-color: rgba(45, 45, 45, 0.3); }
    50% { border-color: rgba(255, 107, 53, 0.5); }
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
    0%, 100% { box-shadow: 0 0 10px rgba(45, 45, 45, 0.4); }
    50% { box-shadow: 0 0 25px rgba(45, 45, 45, 0.7); }
  }
  
  @keyframes mimosaGlow {
    0%, 100% { box-shadow: 0 0 10px rgba(255, 107, 53, 0.3); }
    50% { box-shadow: 0 0 20px rgba(255, 107, 53, 0.6); }
  }
`;

export default theme;
