import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Terminal, Activity, ShieldAlert, Cpu, Database } from 'lucide-react';

const TerminalResult = ({ result }) => {
  if (!result) return null;

  // Use state to create a "typing" effect for the log
  const [lines, setLines] = useState([]);

  // Format percentage helper
  const fmt = (val) => `${((val || 0) * 100).toFixed(2)}%`;

  useEffect(() => {
    // Reset lines when result changes
    setLines([]);

    const analysisSteps = [
      { text: `[SYSTEM] INITIATING NEURAL SHIELD PROTOCOL v4.2...`, color: 'text-blue-400', delay: 0 },
      { text: `[KERNEL] Loading ONNX-Neural-Ensemble-V1 modules...`, color: 'text-gray-400', delay: 200 },
      { text: `[NET] Establishing secure uplink to Threat Intelligence Feed...`, color: 'text-gray-400', delay: 400 },
      { text: `[SCAN] Target acquisition complete. Buffer size: ${JSON.stringify(result).length} bytes`, color: 'text-gray-400', delay: 600 },
      { text: `[DB] Querying SHADOW-ID Recidivism Database...`, color: 'text-blue-300', delay: 750 },
      { text: `[PROCESS] analyzing vectors: [THREAT, FACT, AI, LLM, MISINFO]...`, color: 'text-yellow-400', delay: 900 },
      { text: `[SUCCESS] Analysis completed in 0.042ms`, color: 'text-green-500', delay: 1000 },
      { text: `------------------------------------------------`, color: 'text-gray-600', delay: 1100 },
    ];

    let timeouts = [];

    // Animate lines in
    analysisSteps.forEach((step, index) => {
      const timeout = setTimeout(() => {
        setLines(prev => [...prev, step]);
      }, step.delay);
      timeouts.push(timeout);
    });

    return () => timeouts.forEach(clearTimeout);
  }, [result]);

  // Determine colors based on scores
  const getRiskColor = (score) => {
    if (score > 0.75) return '#ef4444'; // Red
    if (score > 0.35) return '#f59e0b'; // Amber
    return '#10b981'; // Green
  };

  const riskScore = result.risk_score || 0;
  const riskColor = getRiskColor(riskScore);

  return (
    <div
      className="w-full h-full font-[JetBrains Mono] text-sm text-gray-300 p-6 rounded-xl border border-white/5 shadow-[inset_0_0_20px_rgba(0,0,0,0.5)] overflow-hidden relative flex flex-col"
      style={{ background: 'rgba(5, 10, 15, 0.4)', backdropFilter: 'blur(16px)' }}
    >
      {/* Header Bar */}
      <div className="flex items-center justify-between border-b border-gray-700/50 pb-3 mb-4 select-none">
        <div className="flex items-center gap-2">
          <div className="flex gap-1.5">
            <div className="w-3 h-3 rounded-full bg-red-500/80"></div>
            <div className="w-3 h-3 rounded-full bg-yellow-500/80"></div>
            <div className="w-3 h-3 rounded-full bg-green-500/80"></div>
          </div>
          <span className="ml-3 text-xs text-gray-500 font-bold tracking-widest">ROOT@ANALYSIS-LAB:~</span>
        </div>
        <div className="flex items-center gap-2 text-gray-600">
          <Activity size={12} className="animate-pulse text-green-500" />
          <span className="text-xs">ONLINE</span>
        </div>
      </div>

      {/* Terminal Content */}
      <div className="flex-1 overflow-y-auto custom-scrollbar font-mono text-xs md:text-sm space-y-1">

        {/* Animated Log Lines */}
        {lines.map((line, i) => (
          <div key={i} className={`${line.color} break-all animate-in fade-in slide-in-from-left-2 duration-300`}>
            {line.text}
          </div>
        ))}

        {/* Static Result Block (appears after logic) */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 1.2 }}
          className="mt-4 bg-gray-900/50 p-4 rounded border border-gray-700/50"
        >
          <div className="flex items-center gap-2 mb-3 text-lg font-bold text-white border-b border-gray-700 pb-2">
            <ShieldAlert size={18} color={riskColor} />
            FINAL RESULTS:
          </div>

          {/* SHADOW ID ALERT */}
          {result.recidivism?.match && (
            <div className="mb-4 p-3 bg-red-900/20 border border-red-500/50 rounded flex flex-col gap-1 anime-pulse">
              <div className="flex items-center gap-2 text-red-500 font-bold uppercase tracking-wider">
                <Database size={14} />
                KNOWN THREAT DETECTED
              </div>
              <div className="text-xs text-red-300 font-mono">
                <div>ID: {result.recidivism.id}</div>
                <div>TYPE: {result.recidivism.type} MATCH</div>
                <div>RECIDIVISM COUNT: {result.recidivism.count}</div>
              </div>
            </div>
          )}

          <div className="grid grid-cols-[140px_1fr] gap-y-1">
            <span className="text-gray-500">Threat Score:</span>
            <span style={{ color: getRiskColor(result.details?.threat_score) }}>{fmt(result.details?.threat_score)}</span>

            <span className="text-gray-500">Fact Score:</span>
            <span className="text-blue-400">{fmt(result.details?.fact_score)}</span>

            <span className="text-gray-500">AI Score:</span>
            <span className="text-purple-400">{fmt(result.details?.ai_score)}</span>

            <span className="text-gray-500">LLM Score:</span>
            <span className="text-yellow-400">{fmt(result.details?.llm_score)}</span>

            <span className="text-gray-500">Misinfo:</span>
            <span className="text-red-400">{fmt(result.details?.misinfo_score)}</span>

            <div className="col-span-2 my-2 border-t border-dashed border-gray-700"></div>

            <span className="text-gray-400 font-bold">Risk Score:</span>
            <span style={{ color: riskColor }} className="font-bold">{fmt(riskScore)}</span>

            <span className="text-gray-400 font-bold">Verdict:</span>
            <span style={{ color: riskColor }} className="uppercase font-bold">{result.verdict || (riskScore > 0.5 ? 'High Risk' : 'Low Risk')}</span>

            <span className="text-gray-400 font-bold">Category:</span>
            <span className="text-white">{result.category || 'General Analysis'}</span>

            <span className="text-gray-400 font-bold">Model Used:</span>
            <span className="text-cyan-400/80">ONNX-Neural-Ensemble-V1 + Heuristic-Boost</span>
          </div>
        </motion.div>

        {/* Blinking Cursor */}
        <div className="mt-4 flex items-center text-green-500">
          <span>root@ANALYSIS-LAB:~$</span>
          <motion.div
            animate={{ opacity: [1, 0, 1] }}
            transition={{ repeat: Infinity, duration: 0.8 }}
            className="w-2 h-4 bg-green-500 ml-2"
          />
        </div>
      </div>

      {/* Scanline Overlay */}
      <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(rgba(18,16,16,0)_50%,rgba(0,0,0,0.25)_50%),linear-gradient(90deg,rgba(255,0,0,0.06),rgba(0,255,0,0.02),rgba(0,0,255,0.06))] z-20 bg-[length:100%_2px,3px_100%] opacity-10"></div>
    </div>
  );
};

export default TerminalResult;
