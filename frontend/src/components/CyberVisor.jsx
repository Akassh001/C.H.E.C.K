import React, { useEffect, useState, useRef } from 'react';
import { theme } from '../theme';

const CyberVisor = () => {
  const [mousePos, setMousePos] = useState({ x: 0, y: 0 });
  const requestRef = useRef();

  useEffect(() => {
    const handleMouseMove = (e) => {
      setMousePos({ x: e.clientX, y: e.clientY });
    };
    window.addEventListener('mousemove', handleMouseMove);
    return () => window.removeEventListener('mousemove', handleMouseMove);
  }, []);

  // Helper for rotating rings
  const Ring = ({ size, speed, dash, color, reverse }) => (
    <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full border border-current opacity-30 pointer-events-none"
      style={{
        width: size,
        height: size,
        color: color || theme.accent.primary,
        borderWidth: '1px',
        borderStyle: 'dashed',
        borderDasharray: dash || '10, 20',
        animation: `spin ${speed}s linear infinite ${reverse ? 'reverse' : ''}`,
      }}
    />
  );

  return (
    <div className="fixed inset-0 pointer-events-none z-[40] overflow-hidden">

      {/* CORNER BRACKETS */}
      <div className="absolute top-8 left-8 w-16 h-16 border-t-2 border-l-2 border-cyan-500/50 rounded-tl-lg" />
      <div className="absolute top-8 right-8 w-16 h-16 border-t-2 border-r-2 border-cyan-500/50 rounded-tr-lg" />
      <div className="absolute bottom-8 left-8 w-16 h-16 border-b-2 border-l-2 border-cyan-500/50 rounded-bl-lg" />
      <div className="absolute bottom-8 right-8 w-16 h-16 border-b-2 border-r-2 border-cyan-500/50 rounded-br-lg" />

      {/* CENTRAL HUD RINGS (Subtle) */}
      <div className="absolute inset-0 opacity-20">
        <Ring size="400px" speed={20} dash="2, 5" color="#00f5d4" />
        <Ring size="600px" speed={30} dash="10, 40" color="#00f5d4" reverse />
        <Ring size="800px" speed={60} dash="100, 100" color="#ef4444" />
      </div>

      {/* MOUSE FOLLOWER / RETICLE */}
      <div
        className="absolute w-12 h-12 border border-cyan-400 rounded-full flex items-center justify-center transition-transform duration-75 ease-out"
        style={{
          left: mousePos.x - 24,
          top: mousePos.y - 24,
          boxShadow: '0 0 10px rgba(6,182,212,0.5)'
        }}
      >
        <div className="w-1 h-1 bg-white rounded-full" />
        <div className="absolute top-[-5px] left-1/2 -translate-x-1/2 text-[8px] text-cyan-500 tracking-widest">TRGT</div>
      </div>

      {/* SCROLLING DATA STREAM (Decor) */}
      <div className="absolute bottom-12 right-12 text-right font-mono text-[10px] text-cyan-700 leading-tight opacity-50">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i}>ID_SEQ: {Math.random().toString(16).substr(2, 8).toUpperCase()}</div>
        ))}
        <div className="animate-pulse text-cyan-400 mt-2">SYSTEM: ONLINE</div>
      </div>

      <style>{`
                @keyframes spin {
                    from { transform: translate(-50%, -50%) rotate(0deg); }
                    to { transform: translate(-50%, -50%) rotate(360deg); }
                }
             `}</style>
    </div>
  );
};

export default CyberVisor;
