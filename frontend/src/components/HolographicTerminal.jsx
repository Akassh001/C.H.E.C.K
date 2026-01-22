import React, { useState, useEffect, useRef } from 'react';
import { motion } from 'framer-motion';

const HolographicTerminal = ({ active = true, logs = [] }) => {
  const [lines, setLines] = useState([]);
  const containerRef = useRef(null);

  // Default internal logs if none provided
  const systemLogs = [
    "INITIALIZING NEURAL INTERFACE...",
    "ESTABLISHING SECURE CONNECTION...",
    "HANDSHAKE PROTOCOL: ENCRYPTED",
    "LOADING BIOMETRIC DATABASE...",
    "SCANNING FOR ANOMALIES...",
    "DECRYPTING PACKET HEADER...",
    "TRACING IP ROUTE NODES...",
    "VERIFYING INTEGRITY CHECKSUMS...",
    "ACCESS GRANTED: LEVEL 5",
    "SYSTEM READY."
  ];

  useEffect(() => {
    if (!active) return;

    let index = 0;
    const interval = setInterval(() => {
      const newLine = logs.length > 0
        ? logs[index % logs.length]
        : systemLogs[Math.floor(Math.random() * systemLogs.length)];

      const timestamp = new Date().toISOString().split('T')[1].split('.')[0];

      setLines(prev => [`[${timestamp}] > ${newLine}`, ...prev].slice(0, 20));
      index++;
    }, 150 + Math.random() * 200);

    return () => clearInterval(interval);
  }, [active, logs]);

  return (
    <div
      className="absolute inset-0 overflow-hidden pointer-events-none font-mono text-xs select-none p-4"
      style={{
        background: 'linear-gradient(to bottom, rgba(0,0,0,0) 0%, rgba(6, 182, 212, 0.05) 100%)',
        maskImage: 'linear-gradient(to bottom, black 50%, transparent 100%)'
      }}
    >
      <div className="absolute inset-0 opacity-10 pointer-events-none"
        style={{ backgroundImage: 'repeating-linear-gradient(0deg, transparent, transparent 1px, #06b6d4 1px, transparent 2px)' }} />

      <div className="flex flex-col-reverse h-full justify-end gap-1">
        {lines.map((line, i) => (
          <motion.div
            key={`${i}-${line}`}
            initial={{ opacity: 0, x: -10 }}
            animate={{ opacity: 1 - (i * 0.05), x: 0 }}
            className="flex items-center gap-2"
          >
            <span className="text-cyan-600/70 opacity-50">{line.split('>')[0]}&gt;</span>
            <span className={`${line.includes("ERROR") ? "text-red-500" :
                line.includes("GRANTED") || line.includes("READY") ? "text-emerald-400" :
                  "text-cyan-400"
              }`}>
              {line.split('>')[1]}
            </span>
          </motion.div>
        ))}
      </div>
    </div>
  );
};

export default HolographicTerminal;
