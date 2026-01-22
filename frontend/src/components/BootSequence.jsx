import React, { useState, useEffect } from 'react';
import { Shield, Terminal, Lock, Cpu, Wifi } from 'lucide-react';
import { theme } from '../theme';

const BootSequence = ({ onComplete }) => {
  const [logs, setLogs] = useState([]);
  const [progress, setProgress] = useState(0);
  const [stage, setStage] = useState('bios'); // bios, system, auth, complete

  const bootLogs = [
    { text: "INITIALIZING C.H.E.C.K. PROTOCOL v9.0...", delay: 100 },
    { text: "VERIFYING SECURE HANDSHAKE...", delay: 300 },
    { text: "ESTABLISHING QUANTUM LINK...", delay: 600 },
    { text: "LOADING NEURAL NETWORK WEIGHTS [NEXUS-9]...", delay: 900 },
    { text: "ETHICAL GUARDRAILS: ACTIVE", delay: 1200, color: theme.accent.success },
    { text: "CONNECTING TO GLOBAL SURVEILLANCE GRID...", delay: 1500 },
    { text: "DECRYPTING REAL-TIME STREAMS...", delay: 1800 },
    { text: "ACCESS GRANTED: COMMANDER LEVEL", delay: 2200, color: theme.accent.cyber },
  ];

  useEffect(() => {
    let mounted = true;
    let timeouts = [];

    // Stage 1: BIOS / Text Logs
    bootLogs.forEach((log, index) => {
      const t = setTimeout(() => {
        if (!mounted) return;
        setLogs(prev => [...prev, log]);
        // Sound effect placeholder
      }, log.delay);
      timeouts.push(t);
    });

    // Stage 2: Progress Bars
    const t1 = setTimeout(() => {
      if (!mounted) return;
      setStage('system');
    }, 2500);
    timeouts.push(t1);

    // Stage 3: Auth/Unlock
    const t2 = setTimeout(() => {
      if (!mounted) return;
      setStage('auth');
    }, 3500);
    timeouts.push(t2);

    // Complete
    const t3 = setTimeout(() => {
      if (!mounted) return;
      setStage('complete');
      setTimeout(onComplete, 800); // Fade out time
    }, 4500);
    timeouts.push(t3);

    // Fake Progress increment
    const interval = setInterval(() => {
      setProgress(prev => Math.min(prev + (Math.random() * 5), 100));
    }, 100);

    return () => {
      mounted = false;
      timeouts.forEach(clearTimeout);
      clearInterval(interval);
    };
  }, []);

  if (stage === 'complete') return null;

  return (
    <div className="fixed inset-0 z-[9999] bg-black text-cyan-500 font-mono flex flex-col items-center justify-center overflow-hidden">
      {/* BACKGROUND ELEMENTS */}
      <div className="absolute inset-0 bg-[url('https://media.giphy.com/media/U3qYN8S0j3bpK/giphy.gif')] opacity-5 pointer-events-none mix-blend-screen" />
      <div className="absolute inset-0 bg-black/90" /> {/* Dimmer */}

      <div className="relative z-10 w-full max-w-2xl p-8 border border-white/10 bg-black/50 backdrop-blur-md rounded-lg shadow-2xl">

        {/* HEADER */}
        <div className="flex items-center justify-between mb-8 border-b border-white/10 pb-4">
          <div className="flex items-center gap-3">
            <Shield className="animate-pulse text-cyan-400" size={32} />
            <div>
              <h1 className="text-2xl font-black tracking-[0.5em] text-white">C.H.E.C.K.</h1>
              <div className="text-xs text-cyan-600 tracking-widest">SYSTEM INITIALIZATION</div>
            </div>
          </div>
          <div className="text-right">
            <div className="text-xs text-gray-500">MEM CHECK</div>
            <div className="text-lg font-bold text-white">64TB OK</div>
          </div>
        </div>

        {/* LOG OUTPUT */}
        <div className="h-64 overflow-hidden mb-6 font-mono text-sm relative">
          <div className="absolute inset-0 bg-gradient-to-b from-transparent to-black/20 pointer-events-none" />
          {logs.map((log, i) => (
            <div key={i} className="mb-1 flex items-center gap-2 animate-fade-in-up">
              <span className="text-gray-600">[{new Date().toLocaleTimeString()}]</span>
              <span style={{ color: log.color || '#22d3ee' }}>{log.text}</span>
            </div>
          ))}
          <div className="animate-pulse">_</div>
        </div>

        {/* PROGRESS BARS (Stage 2) */}
        {stage !== 'bios' && (
          <div className="space-y-4 animate-fade-in">
            <div className="flex items-center justify-between text-xs uppercase tracking-widest text-gray-400 mb-1">
              <span>Neural Link</span>
              <span>{Math.round(progress)}%</span>
            </div>
            <div className="h-1 w-full bg-gray-900 rounded-full overflow-hidden">
              <div
                className="h-full bg-cyan-500 shadow-[0_0_10px_rgba(6,182,212,0.8)] transition-all duration-100 ease-out"
                style={{ width: `${progress}%` }}
              />
            </div>

            <div className="flex justify-between gap-4 mt-6">
              <div className="flex items-center gap-2 text-xs text-gray-400">
                <Cpu size={14} /> CLUSTER: ONLINE
              </div>
              <div className="flex items-center gap-2 text-xs text-gray-400">
                <Wifi size={14} /> UPLINK: SECURE
              </div>
              <div className="flex items-center gap-2 text-xs text-gray-400">
                <Lock size={14} /> ENCRYPTION: 256-BIT
              </div>
            </div>
          </div>
        )}

        {/* AUTH (Stage 3) */}
        {stage === 'auth' && (
          <div className="absolute inset-0 bg-black/80 flex items-center justify-center backdrop-blur-sm animate-fade-in">
            <div className="text-center">
              <div className="inline-block p-4 rounded-full border-2 border-green-500 mb-4 animate-bounce">
                <Shield size={48} className="text-green-500" />
              </div>
              <h2 className="text-3xl font-bold text-white tracking-widest mb-2">IDENTITY VERIFIED</h2>
              <p className="text-green-400">WELCOME, COMMANDER</p>
            </div>
          </div>
        )}

      </div>

      <div className="absolute bottom-8 text-xs text-gray-700 tracking-[1em]">
        OFFICIAL SECURITY PROTOCOL
      </div>
    </div>
  );
};

export default BootSequence;
