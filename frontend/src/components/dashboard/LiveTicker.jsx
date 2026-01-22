import React, { useState, useEffect } from 'react';
import { AlertCircle, Terminal, Globe, ShieldAlert } from 'lucide-react';
import { motion } from 'framer-motion';

// ============================================================================
// LIVE THREAT TICKER
// ============================================================================
// Cinematic, scrolling news-ticker style component for displaying raw log data
// or high-priority alerts continuously.

const LiveTicker = () => {
  const [items, setItems] = useState([
    "INITIALIZING NEURAL LINK...",
    "SCANNING GLOBAL NODES...",
    "ESTABLISHING SECURE UPLINK..."
  ]);

  // Mock data injection to simulate live feed
  useEffect(() => {
    const mockFeed = [
      "DETECTED: Malicious payload in sector 7 (Telegram)",
      "BLOCKED: SQL Injection attempt from 192.168.x.x",
      "ANALYSIS: 'Operation Blackout' flagged as high risk",
      "NETWORK: Node 442 experiencing high latency",
      "AI WARNING: Synthetic pattern confidence > 95%",
      "INTERCEPT: Encrypted message decoding...",
      "SYSTEM: Firewall rules updated automatically",
      "ALERT: Brute force attack detected on Admin Portal"
    ];

    const interval = setInterval(() => {
      const newItem = mockFeed[Math.floor(Math.random() * mockFeed.length)];
      setItems(prev => {
        // Keep last 5 items, add new one
        const updated = [...prev.slice(-4), newItem];
        return updated;
      });
    }, 4000);

    return () => clearInterval(interval);
  }, []);

  return (
    <div className="w-full h-8 bg-black/40 border-t border-b border-white/5 backdrop-blur-md flex items-center overflow-hidden relative">
      {/* LABEL */}
      <div className="h-full bg-red-900/20 px-4 flex items-center border-r border-red-500/20 z-10 shrink-0">
        <ShieldAlert size={14} className="text-red-500 animate-pulse mr-2" />
        <span className="text-[10px] font-bold text-red-500 tracking-widest whitespace-nowrap">LIVE THREAT FEED</span>
      </div>

      {/* SCROLLING CONTENT */}
      <div className="flex-1 overflow-hidden relative h-full flex items-center">
        <div className="whitespace-nowrap animate-marquee flex gap-12 items-center">
          {items.map((item, i) => (
            <div key={i} className="flex items-center gap-2">
              <Terminal size={12} className="text-cyan-500/50" />
              <span className="text-[10px] font-mono text-cyan-200 uppercase tracking-wide">
                {item}
              </span>
            </div>
          ))}
          {/* DUPLICATE FOR SEAMLESS LOOP */}
          {items.map((item, i) => (
            <div key={`dup-${i}`} className="flex items-center gap-2">
              <Terminal size={12} className="text-cyan-500/50" />
              <span className="text-[10px] font-mono text-cyan-200 uppercase tracking-wide">
                {item}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* GRADIENT FADE */}
      <div className="absolute right-0 top-0 bottom-0 w-24 bg-gradient-to-l from-black to-transparent pointer-events-none z-10" />
    </div>
  );
};

export default LiveTicker;
