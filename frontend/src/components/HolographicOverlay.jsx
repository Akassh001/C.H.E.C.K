import React from 'react';

// ===================================
// HOLOGRAPHIC OVERLAY
// ===================================
// Adds scanlines, vignette, and subtle chromatic aberration
// to give the app a physical screen feel.

const HolographicOverlay = () => {
  return (
    <div className="pointer-events-none fixed inset-0 z-50 overflow-hidden h-screen w-screen">


      {/* VIGNETTE */}
      <div className="absolute inset-0 bg-radial-gradient-vignette opacity-60"
        style={{ background: 'radial-gradient(circle at center, transparent 50%, rgba(0,0,0,0.6) 100%)' }} />

      {/* BORDER GLOW */}
      <div className="absolute inset-0 border-[1px] border-white/5 rounded-none pointer-events-none shadow-[inset_0_0_50px_rgba(0,245,212,0.05)]" />

      {/* FLICKER (Optional, might be too annoying, so low opacity) */}
      <div className="absolute inset-0 bg-white/5 animate-flicker opacity-[0.02]" />

      <style>
        {`
            @keyframes flicker {
                0% { opacity: 0.02; }
                5% { opacity: 0.05; }
                10% { opacity: 0.02; }
                100% { opacity: 0.02; }
            }
            .animate-flicker { animation: flicker 4s infinite; }
            `}
      </style>
    </div>
  );
};

export default HolographicOverlay;
