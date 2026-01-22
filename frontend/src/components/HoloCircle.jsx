import React from 'react';
import { motion } from 'framer-motion';

const HoloCircle = () => {
  return (
    <div className="relative flex items-center justify-center w-96 h-96">
      {/* Outer Rotating Ring */}
      <motion.div
        animate={{ rotate: 360 }}
        transition={{ repeat: Infinity, duration: 20, ease: "linear" }}
        className="absolute inset-0 rounded-full border border-cyan-500/30 border-dashed"
        style={{ borderTopColor: 'transparent', borderBottomColor: 'transparent' }}
      />

      {/* Inner Rotating Ring (Counter) */}
      <motion.div
        animate={{ rotate: -360 }}
        transition={{ repeat: Infinity, duration: 15, ease: "linear" }}
        className="absolute inset-8 rounded-full border border-cyan-400/20"
        style={{ borderLeftColor: 'transparent', borderRightColor: 'transparent' }}
      />

      {/* Core Glowing Circle */}
      <div className="absolute inset-24 rounded-full bg-cyan-500/5 blur-xl animate-pulse" />

      {/* Central Icon/Text Placeholder - Optional */}
      <div className="relative z-10 flex flex-col items-center justify-center">
        <motion.div
          animate={{ scale: [1, 1.1, 1], opacity: [0.5, 1, 0.5] }}
          transition={{ repeat: Infinity, duration: 3 }}
          className="w-4 h-4 rounded-full bg-cyan-400 shadow-[0_0_15px_#22d3ee]"
        />
        <div className="mt-4 text-xs font-[JetBrains Mono] text-cyan-500/50 tracking-[0.3em] uppercase">
          Awaiting Input
        </div>
      </div>
    </div>
  );
};

export default HoloCircle;
