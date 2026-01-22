import React, { useRef, useEffect } from 'react';
import { motion } from 'framer-motion';

// ============================================================================
// NEXUS CORE (3D Holographic System Monitor)
// ============================================================================
// A CSS-3D animated component representing the central "brain" of the system.
// It rotates and pulses based on system load.

const NexusCore = () => {
  return (
    <div className="relative w-full h-full flex items-center justify-center perspective-[1000px] overflow-hidden">

      {/* CORE LABEL */}
      <div className="absolute top-4 left-4 z-10">
        <div className="text-[10px] text-cyan-400 font-bold tracking-[0.2em]">NEXUS CORE</div>
        <div className="text-[8px] text-cyan-600/70">SYSTEM_INTEGRITY_CHECK</div>
      </div>

      {/* 3D ROTATING RINGS CONTAINER */}
      <div className="relative w-40 h-40 transform-gpu preserve-3d animate-slow-spin">

        {/* INNER CORE (Glow) */}
        <div className="absolute inset-0 m-auto w-16 h-16 rounded-full bg-cyan-500/20 blur-xl animate-pulse" />
        <div className="absolute inset-0 m-auto w-8 h-8 rounded-full bg-white shadow-[0_0_20px_#00f5d4] animate-pulse" />

        {/* RING 1 (Horizontal) */}
        <div className="absolute inset-0 rounded-full border border-cyan-500/30 border-t-cyan-400 border-b-transparent animate-spin-reverse"
          style={{ transform: 'rotateX(70deg)' }} />

        {/* RING 2 (Vertical) */}
        <div className="absolute inset-0 rounded-full border border-purple-500/30 border-l-purple-400 border-r-transparent animate-spin"
          style={{ transform: 'rotateY(70deg)' }} />

        {/* RING 3 (Diagonal) */}
        <div className="absolute inset-0 rounded-full border border-teal-500/20 border-t-white/50 border-b-transparent animate-spin-slow"
          style={{ transform: 'rotateX(45deg) rotateY(45deg)' }} />

        {/* ORBITAL DOTS */}
        {[...Array(4)].map((_, i) => (
          <div key={i} className="absolute w-1 h-1 bg-white rounded-full shadow-[0_0_5px_#fff]"
            style={{
              top: '50%', left: '50%',
              transform: `rotate(${i * 90}deg) translateX(60px) rotate(-${i * 90}deg)`
            }} />
        ))}
      </div>

      {/* DATA STREAMS (Decorations) */}
      <div className="absolute bottom-4 right-4 text-right">
        <div className="text-[9px] font-mono text-cyan-500/80">CPU: <span className="text-white">12%</span></div>
        <div className="text-[9px] font-mono text-cyan-500/80">MEM: <span className="text-white">3.2GB</span></div>
        <div className="text-[9px] font-mono text-cyan-500/80">LAT: <span className="text-white">24ms</span></div>
      </div>

      {/* GRID FLOOR */}
      <div className="absolute bottom-0 w-[200%] h-[50%] bg-gradient-to-t from-cyan-500/10 to-transparent transform -skew-x-12 opacity-30 pointer-events-none" />

    </div>
  );
};

// Add these custom animations to tailwind config or global css if needed, 
// using generic classes here for now assuming tailwind animate support or we mimic.
// But standard approach: use <style> injection for custom keyframes if not present.

const NexusCoreWidget = () => (
  <>
    <style>
      {`
            @keyframes slow-spin { 0% { transform: rotateY(0deg); } 100% { transform: rotateY(360deg); } }
            @keyframes spin-reverse { 0% { transform: rotate(360deg); } 100% { transform: rotate(0deg); } }
            @keyframes spin-slow { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }
            
            .preserve-3d { transform-style: preserve-3d; }
            .animate-slow-spin { animation: slow-spin 20s linear infinite; }
            .animate-spin-reverse { animation: spin-reverse 8s linear infinite; }
            .animate-spin-slow { animation: spin-slow 12s linear infinite; }
            `}
    </style>
    <NexusCore />
  </>
);

export default NexusCoreWidget;
