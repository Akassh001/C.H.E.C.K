import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import client from '../api/client';
import {
  Microscope, AlertTriangle, Brain, Fingerprint, Upload,
  Zap, Search, Cpu, History, Loader2,
  Image, Film, Volume2, CheckCircle, Scan, CircleDot,
  Activity, TrendingUp, ScanFace, Dna, Bot
} from 'lucide-react';
import { HoloRadarChart, TopicUniverse, EmotionSpectrum } from '../components/AnalysisVisuals';
import CyberParticles from '../components/CyberParticles';
import ProfilerChat from '../components/ProfilerChat';
import SatelliteRecon from '../components/SatelliteRecon';
import HoloCircle from '../components/HoloCircle';

// --- Assets & Mini Components ---

// --- Assets & Mini Components ---

// Circuit Board Pattern (SVG as Data URI or Component)
const CircuitPattern = ({ opacity = 0.05 }) => (
  <svg width="100%" height="100%" xmlns="http://www.w3.org/2000/svg" style={{ position: 'absolute', top: 0, left: 0, opacity, zIndex: 0, pointerEvents: 'none' }}>
    <defs>
      <pattern id="circuit" x="0" y="0" width="100" height="100" patternUnits="userSpaceOnUse">
        <path d="M10 10 L20 10 L20 30 M40 10 L80 10 L80 40 M10 90 L30 90 L30 70 M60 90 L90 90 L90 60" stroke="#06b6d4" strokeWidth="1" fill="none" />
        <circle cx="20" cy="30" r="2" fill="#06b6d4" />
        <circle cx="80" cy="40" r="2" fill="#06b6d4" />
        <circle cx="30" cy="70" r="2" fill="#06b6d4" />
        <circle cx="90" cy="60" r="2" fill="#06b6d4" />
      </pattern>
    </defs>
    <rect width="100%" height="100%" fill="url(#circuit)" />
  </svg>
);

const TechCorner = ({ position, color = "#06b6d4" }) => {
  const styles = {
    topLeft: { top: -1, left: -1, borderTop: `2px solid ${color}`, borderLeft: `2px solid ${color}`, borderRadius: '6px 0 0 0' },
    topRight: { top: -1, right: -1, borderTop: `2px solid ${color}`, borderRight: `2px solid ${color}`, borderRadius: '0 6px 0 0' },
    bottomLeft: { bottom: -1, left: -1, borderBottom: `2px solid ${color}`, borderLeft: `2px solid ${color}`, borderRadius: '0 0 0 6px' },
    bottomRight: { bottom: -1, right: -1, borderBottom: `2px solid ${color}`, borderRight: `2px solid ${color}`, borderRadius: '0 0 6px 0' },
  };
  return <div style={{ position: 'absolute', width: 20, height: 20, ...styles[position] }} />;
};

const MetricCard = ({ label, value, color, icon: Icon, subLabel }) => (
  <motion.div
    initial={{ opacity: 0, y: 10 }}
    animate={{ opacity: 1, y: 0 }}
    className="relative overflow-hidden rounded-xl border border-white/5 bg-white/5 p-4 backdrop-blur-md"
    style={{ borderColor: `${color}20` }}
  >
    <div className="flex items-start justify-between">
      <div>
        <div className="text-[10px] font-bold uppercase tracking-widest text-slate-400 mb-1">{label}</div>
        <div className="font-[JetBrains Mono] text-2xl font-bold text-white tracking-tight">{value}%</div>
        {subLabel && <div className="text-[10px] text-slate-500 mt-1">{subLabel}</div>}
      </div>
      <div className="flex h-8 w-8 items-center justify-center rounded bg-white/5" style={{ color }}>
        <Icon size={16} />
      </div>
    </div>
    {/* Progress Bar */}
    <div className="mt-3 h-1 w-full overflow-hidden rounded-full bg-slate-800">
      <motion.div
        initial={{ width: 0 }}
        animate={{ width: `${value}%` }}
        transition={{ duration: 1, ease: "easeOut" }}
        className="h-full rounded-full shadow-[0_0_10px_currentColor]"
        style={{ backgroundColor: color, color }}
      />
    </div>
  </motion.div>
);

const AnalysisPage = () => {
  const [result, setResult] = useState(null);
  const [activeTab, setActiveTab] = useState('text');
  const [loading, setLoading] = useState(false);
  const [deepScan, setDeepScan] = useState(false);
  const [history, setHistory] = useState([]);
  const [uploadedFile, setUploadedFile] = useState(null);
  const [text, setText] = useState("");
  const fileInputRef = useRef(null);

  // Modal States
  const [profilerOpen, setProfilerOpen] = useState(false);
  const [reconOpen, setReconOpen] = useState(false);
  const [selectedIP, setSelectedIP] = useState(null);

  // Theme Colors - Pumpkin & Charcoal
  const colors = {
    primary: '#FF6B35',    // Pumpkin Orange
    secondary: '#2D2D2D',  // Charcoal
    slate: '#3D3D3D',
    rose: '#FF6B35',
    bg: '#E87A3D',

    // Legacy aliases for compatibility
    cyan: '#FF6B35',       // Pumpkin (replaces cyan)
    purple: '#2D2D2D',     // Charcoal (replaces purple)

    // Risk Levels
    risk: {
      critical: '#ef4444', // Red
      moderate: '#f59e0b', // Amber/Orange
      safe: '#10b981',     // Emerald/Green
    }
  };

  // Fetch History
  useEffect(() => {
    fetchHistory();
  }, []);

  const fetchHistory = async () => {
    try {
      const response = await client.get('/recent');
      if (response.data) {
        const formatted = response.data.map(item => ({
          id: item.id,
          type: item.channel || item.source_type || 'text',
          name: item.message
            ? item.message.substring(0, 40) + '...'
            : item.text
              ? item.text.substring(0, 40) + '...'
              : 'Unknown Content',
          risk: item.risk_score,
          verdict: item.verdict,
          time: new Date(item.created_at || item.timestamp || Date.now()).toLocaleTimeString([], { hour12: false, hour: '2-digit', minute: '2-digit' }),
          emotions: item.emotions, // Pass emotions for potential use
          category: item.category
        })).slice(0, 10);
        setHistory(formatted);
      }
    } catch (error) {
      console.error("Failed to fetch history:", error);
    }
  };

  const handleScan = async () => {
    if (!text && !uploadedFile) return;

    setLoading(true);
    setResult(null);

    try {
      let response;

      if (activeTab === 'text') {
        // Text analysis
        const payload = {
          text: text,
          deep_scan: deepScan,
          channel: activeTab
        };
        response = await client.post('/scan', payload);
      } else if (uploadedFile) {
        // Media analysis - convert file to base64
        const base64Data = await fileToBase64(uploadedFile);
        const payload = {
          data: base64Data,
          filename: uploadedFile.name
        };

        // Call appropriate endpoint based on tab
        const endpoint = activeTab === 'image' ? '/scan/image'
          : activeTab === 'audio' ? '/scan/audio'
            : activeTab === 'video' ? '/scan/video'
              : '/scan';

        response = await client.post(endpoint, payload);
      }

      if (response?.data) {
        // Normalize result structure for media analysis
        if (activeTab !== 'text') {
          const mediaResult = response.data;
          setResult({
            ...mediaResult,
            risk_score: (mediaResult.overallRiskScore || 0) / 100,
            verdict: mediaResult.verdict || 'Unknown',
            category: activeTab.charAt(0).toUpperCase() + activeTab.slice(1) + ' Analysis',
            details: {
              threat_score: (mediaResult.isAIGenerated?.probability || 0) / 100,
              fact_score: 1 - ((mediaResult.safetyFlags?.violence || 0) / 100),
              ai_score: (mediaResult.isAIGenerated?.probability || 0) / 100,
            },
            mediaData: mediaResult // Keep original for detailed display
          });
        } else {
          setResult(response.data);
        }
        fetchHistory();
      }

    } catch (error) {
      console.error("Scan failed:", error);
    } finally {
      setLoading(false);
    }
  };

  // Helper function to convert file to base64
  const fileToBase64 = (file) => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = () => resolve(reader.result);
      reader.onerror = (error) => reject(error);
    });
  };

  const tabs = [
    { id: 'text', label: 'Text', icon: Fingerprint, color: colors.purple },
    { id: 'audio', label: 'Audio', icon: Volume2, color: colors.cyan },
    { id: 'image', label: 'Image', icon: Image, color: '#3b82f6' },
    { id: 'video', label: 'Video', icon: Film, color: '#10b981' }
  ];

  const getRiskColor = (score) => {
    if (score > 0.75) return colors.risk.critical;
    if (score > 0.35) return colors.risk.moderate;
    return colors.risk.safe;
  };

  const getRiskLabel = (score) => {
    if (score > 0.75) return 'CRITICAL';
    if (score > 0.35) return 'MODERATE';
    return 'SAFE';
  };

  return (
    <div className={`relative min-h-screen w-full overflow-hidden text-white font-[Inter] selection:bg-orange-500/30 ${result?.risk_score > 0.8 ? 'animate-glitch-ui' : ''}`} style={{ position: 'relative', zIndex: 1 }}>

      {/* Background Layer */}
      <CyberParticles threatLevel={result?.risk_score > 0.75 ? 'critical' : result?.risk_score > 0.35 ? 'moderate' : 'safe'} processing={loading} />

      {/* Main Layer */}
      <div className="relative z-10 flex h-screen flex-col pt-24 px-12 pb-8">

        {/* HEADER */}
        <div className="mb-8 flex flex-col">
          <motion.div
            initial={{ x: -20, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            className="flex items-center gap-4"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded bg-gradient-to-br from-gray-800/40 to-gray-900/40 border border-white/10 backdrop-blur-md shadow-lg">
              <Microscope size={20} color="#1F1F1F" />
            </div>
            <div>
              <h1 style={{ fontSize: '2.5rem', fontWeight: 900, fontFamily: "'Orbitron', sans-serif", margin: 0 }}>
                <span style={{ color: '#1F1F1F' }}>ANALYSIS</span> <span style={{ color: '#FFFFFF' }}>LAB</span>
              </h1>
              <div className="text-[10px] tracking-[0.3em] text-gray-700 uppercase font-bold mt-1">
                Multi-Modal Forensic Analysis
              </div>
            </div>
          </motion.div>
        </div>

        {/* TABS */}
        <div className="mb-6 flex gap-2">
          <AnimatePresence>
            {tabs.map(tab => (
              <motion.button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`relative flex items-center gap-2 rounded px-5 py-2 text-xs font-bold uppercase tracking-widest transition-all ${activeTab === tab.id ? 'text-white bg-white/10 border border-white/10' : 'text-slate-500 hover:text-slate-300 hover:bg-white/5 border border-transparent'}`}
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
              >
                <tab.icon size={14} className={activeTab === tab.id ? 'text-cyan-400' : ''} />
                {tab.label}
                {activeTab === tab.id && (
                  <motion.div
                    layoutId="activeTabIndicator"
                    className="absolute bottom-0 left-0 right-0 h-[2px] bg-cyan-400 shadow-[0_0_10px_#06b6d4]"
                  />
                )}
              </motion.button>
            ))}
          </AnimatePresence>
        </div>

        {/* MAIN GRID */}
        <div className="grid flex-1 grid-cols-[1.2fr_1.8fr_0.8fr] gap-6 overflow-hidden">

          {/* LEFT: EVIDENCE INPUT */}
          <motion.div
            className="relative flex flex-col overflow-hidden rounded-xl border border-white/10 bg-[#0a0f1e]/60 backdrop-blur-xl shadow-2xl max-h-[400px]"
            initial={{ x: -50, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            transition={{ delay: 0.1 }}
          >
            <div className="flex items-center gap-2 border-b border-white/10 bg-white/5 px-4 py-3">
              <Search size={14} className="text-cyan-400" />
              <span className="font-[JetBrains Mono] text-xs font-bold tracking-wider text-slate-300">EVIDENCE_INPUT</span>
            </div>

            <div className="relative flex-1 p-1 overflow-y-auto custom-scrollbar">
              <div className="relative h-full w-full overflow-hidden bg-black/20">
                <CircuitPattern opacity={0.05} />

                {activeTab === 'text' ? (
                  <textarea
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    placeholder="Paste raw intelligence data here for neural analysis..."
                    className="relative z-10 h-full w-full resize-none bg-transparent p-4 font-[JetBrains Mono] text-sm text-cyan-50 placeholder-slate-700 outline-none selection:bg-cyan-900/40"
                    spellCheck="false"
                  />
                ) : (
                  <div
                    onClick={() => fileInputRef.current?.click()}
                    className="relative z-10 flex h-full cursor-pointer flex-col items-center justify-center text-slate-600 transition-colors hover:text-cyan-400 hover:bg-white/5"
                  >
                    <Upload size={32} className="mb-3 opacity-50" />
                    <span className="font-[JetBrains Mono] text-xs font-bold uppercase tracking-widest">Select {activeTab} File</span>
                    <input ref={fileInputRef} type="file" className="hidden" onChange={e => setUploadedFile(e.target.files[0])} />
                    {uploadedFile && (
                      <div className="mt-4 flex flex-col items-center">
                        <Dna size={40} className="text-cyan-400 animate-pulse mb-2" />
                        <div className="text-cyan-400 font-mono text-xs">{uploadedFile.name}</div>
                        <div className="text-[10px] text-cyan-500/50 mt-1 tracking-widest uppercase">Biometric Match Verified</div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>

            <div className="border-t border-white/10 bg-white/5 p-4">
              <div className="mb-4 flex items-center justify-between rounded border border-white/5 bg-black/20 px-3 py-2">
                <div className="flex items-center gap-3">
                  <div className={`flex h-2 w-2 rounded-full ${deepScan ? 'bg-cyan-400 shadow-[0_0_8px_#06b6d4]' : 'bg-slate-700'}`} />
                  <span className="font-[JetBrains Mono] text-[10px] font-bold text-slate-300 uppercase tracking-wider">NEURAL DEEP SCAN</span>
                </div>
                <div
                  onClick={() => setDeepScan(!deepScan)}
                  className={`group relative h-4 w-8 cursor-pointer rounded-full transition-colors ${deepScan ? 'bg-cyan-500/20 border border-cyan-500/50' : 'bg-slate-800 border border-slate-700'}`}
                >
                  <motion.div
                    className={`absolute top-[1px] h-3 w-3 rounded-full shadow-sm ${deepScan ? 'bg-cyan-400' : 'bg-slate-500'}`}
                    animate={{ left: deepScan ? 18 : 2 }}
                    transition={{ type: "spring", stiffness: 500, damping: 30 }}
                  />
                </div>
              </div>

              <motion.button
                onClick={handleScan}
                whileHover={{ scale: 1.01 }}
                whileTap={{ scale: 0.99 }}
                disabled={loading}
                className="flex w-full items-center justify-center gap-2 rounded bg-cyan-600 py-3 font-[JetBrains Mono] text-sm font-bold tracking-widest text-white shadow-lg shadow-cyan-900/20 transition-all hover:bg-cyan-500 hover:shadow-cyan-500/20 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {loading ? <Loader2 size={16} className="animate-spin" /> : <Scan size={16} />}
                {loading ? 'PROCESSING...' : 'RUN ANALYTICS'}
              </motion.button>
            </div>
          </motion.div>

          {/* CENTER: RESULTS DASHBOARD */}
          <div className="relative flex flex-col gap-6 overflow-hidden">

            <AnimatePresence mode="wait">
              {!result && !loading ? (
                <div className="relative w-full h-full flex flex-col items-center justify-center rounded-xl overflow-hidden border border-white/5 bg-black/40 backdrop-blur-sm">
                  <HoloCircle />
                </div>
              ) : loading ? (
                <div className="relative w-full h-full rounded-xl overflow-hidden border border-cyan-500/30 bg-black/60 backdrop-blur-md flex items-center justify-center">
                  <HoloCircle />
                  <div className="absolute inset-0 flex flex-col items-center justify-center z-20 pointer-events-none">
                    <div className="mt-32 font-[JetBrains Mono] text-lg font-bold text-cyan-400 tracking-[0.2em] animate-pulse">
                      NEURAL DECRYPTION IN PROGRESS...
                    </div>
                  </div>
                </div>
              ) : (
                <motion.div
                  key="result"
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="flex flex-col gap-4 h-full overflow-y-auto pr-2 custom-scrollbar"
                >
                  {/* ANALYTICS GRID - Granular Cards */}
                  <div className="grid grid-cols-3 gap-4">
                    {/* 1. THREAT LEVEL */}
                    <MetricCard
                      label="THREAT LEVEL"
                      value={result.risk_score > 0.75 ? "CRITICAL" : result.risk_score > 0.35 ? "MODERATE" : "SAFE"}
                      color={getRiskColor(result.risk_score)}
                      icon={AlertTriangle}
                      subLabel="SYSTEM VERDICT"
                    />

                    {/* 2. RISK SCORE */}
                    <MetricCard
                      label="RISK SCORE"
                      value={(result.risk_score * 100).toFixed(0)}
                      color={getRiskColor(result.risk_score)}
                      icon={Activity}
                      subLabel="QUANTITATIVE RISK"
                    />

                    {/* 3. LLM CONFIDENCE - NEW */}
                    <MetricCard
                      label="LLM DETECTED"
                      value={((result.details?.llm_score || 0) * 100).toFixed(0)}
                      color={result.details?.llm_score > 0.5 ? "#f59e0b" : "#10b981"}
                      icon={Bot}
                      subLabel={result.details?.llm_score > 0.5 ? "LIKELY AI-GENERATED" : "LIKELY HUMAN"}
                    />

                    {/* 4. MISINFORMATION RISK - NEW */}
                    <MetricCard
                      label="MISINFO RISK"
                      value={((result.details?.misinfo_score || 0) * 100).toFixed(0)}
                      color={result.details?.misinfo_score > 0.5 ? "#ef4444" : "#10b981"}
                      icon={AlertTriangle}
                      subLabel={result.details?.misinfo_score > 0.5 ? "SUSPICIOUS CONTENT" : "CREDIBLE"}
                    />

                    {/* 5. AI CONFIDENCE */}
                    <MetricCard
                      label="AI CONFIDENCE"
                      value={(100 - (result.details?.ai_score * 20)).toFixed(0)}
                      color="#3b82f6"
                      icon={Brain}
                      subLabel="MODEL CERTAINTY"
                    />

                    {/* 6. SENTIMENT */}
                    <MetricCard
                      label="SENTIMENT"
                      value={(() => {
                        const e = result.emotions || {};
                        const pos = e.joy || 0;
                        const neg = (e.anger || 0) + (e.fear || 0) + (e.sadness || 0);
                        const sent = Math.min(100, Math.max(0, 50 + (pos - neg) * 50));
                        return sent.toFixed(0);
                      })()}
                      color="#f472b6"
                      icon={TrendingUp}
                      subLabel="EMOTIONAL POLARITY"
                    />
                  </div>

                  {/* VISUALS GRID */}
                  <div className="grid grid-cols-2 gap-6 h-[250px] mb-6">
                    {/* LEFT: HOLO RADAR */}
                    <div className="relative rounded-xl border border-white/10 bg-black/30 backdrop-blur-sm flex flex-col items-center justify-center overflow-hidden group hover:border-cyan-500/30 transition-colors">
                      <HoloRadarChart
                        data={{
                          threat: result.details?.threat_score || 0,
                          fact: result.details?.fact_score || 0,
                          ai: result.details?.ai_score || 0,
                          llm: result.details?.llm_score || 0,
                          misinfo: result.details?.misinfo_score || 0,
                          sentiment: (() => {
                            // Calculate sentiment 0-1 (1=Positive, 0=Negative)
                            const e = result.emotions || {};
                            const pos = e.joy || 0;
                            const neg = (e.anger || 0) + (e.fear || 0) + (e.sadness || 0);
                            return Math.min(1, Math.max(0, 0.5 + (pos - neg) / 2));
                          })()
                        }}
                        color="#00F5D4"
                      />
                      <div className="absolute top-2 right-2 text-[9px] font-bold text-cyan-500/50 group-hover:text-cyan-400 transition-colors">
                        MULTI-DIMENSIONAL FORENSICS
                      </div>
                    </div>

                    {/* RIGHT: TOPIC UNIVERSE */}
                    <div className="rounded-xl border border-white/10 bg-black/30 backdrop-blur-sm overflow-hidden flex flex-col relative group hover:border-purple-500/30 transition-colors">
                      <TopicUniverse topics={result.topics || []} />
                      <div className="absolute bottom-2 right-2 text-[9px] font-bold text-purple-500/50 group-hover:text-purple-400 transition-colors">
                        SEMANTIC TOPOLOGY
                      </div>
                    </div>
                  </div>

                  {/* DIGITAL FOOTPRINT (IPS / URLS) */}
                  {(result.extracted?.ips?.length > 0 || result.extracted?.urls?.length > 0) && (
                    <div className="mb-6 rounded-xl border border-white/10 bg-white/5 p-4 backdrop-blur-md">
                      <div className="flex items-center gap-2 mb-3 border-b border-white/5 pb-2">
                        <Scan size={14} className="text-cyan-400" />
                        <span className="text-[10px] font-bold text-slate-300 tracking-widest uppercase">DIGITAL FOOTPRINT TRACE</span>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {result.extracted?.ips?.map((ip, i) => (
                          <button
                            key={i}
                            onClick={() => { setSelectedIP(ip); setReconOpen(true); }}
                            className="flex items-center gap-2 rounded bg-cyan-950/40 border border-cyan-500/30 px-3 py-1.5 font-mono text-xs text-cyan-400 hover:bg-cyan-500/20 hover:border-cyan-400 transition-all group"
                          >
                            <Globe size={12} />
                            {ip}
                            <span className="text-[9px] text-cyan-600 group-hover:text-cyan-300 ml-1 opacity-0 group-hover:opacity-100 transition-opacity">LOCATE</span>
                          </button>
                        ))}
                        {result.extracted?.urls?.map((url, i) => (
                          <div key={i} className="flex items-center gap-2 rounded bg-white/5 border border-white/10 px-3 py-1.5 font-mono text-xs text-slate-400">
                            <span className="truncate max-w-[200px]">{url}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* PSYCHOLOGICAL PROFILE ROW */}
                  <div className="grid grid-cols-[1fr_2fr] gap-4">
                    {/* PERSONA IDENTITY CARD */}
                    <div
                      onClick={() => setProfilerOpen(true)}
                      className="rounded-xl border border-white/10 bg-white/5 p-4 flex flex-col justify-center items-center relative overflow-hidden cursor-pointer hover:border-cyan-500/50 transition-colors group"
                    >
                      <div className="absolute inset-0 bg-gradient-to-br from-cyan-500/5 to-purple-500/5" />
                      <div className="relative z-10 text-center">
                        <div className="text-[9px] font-bold text-slate-400 tracking-widest uppercase mb-1 flex items-center gap-1 justify-center">
                          DETECTED PERSONA <Bot size={10} />
                        </div>
                        <div className="text-2xl font-bold text-white tracking-tight group-hover:text-cyan-400 transition-colors" style={{ fontFamily: "'Orbitron', sans-serif" }}>
                          {(() => {
                            const risk = result.risk_score;
                            const ai = result.details?.ai_score;
                            const e = result.emotions || {};

                            if (ai > 0.8) return "SYNTHETIC BOT";
                            if (risk > 0.8 && e.anger > 0.3) return "HOSTILE AGITATOR";
                            if (risk > 0.6 && e.fear > 0.3) return "ALARMIST";
                            if (e.joy > 0.5) return "PROMOTER";
                            if (risk < 0.2) return "NEUTRAL ENTITY";
                            return "UNKNOWN PROFILE";
                          })()}
                        </div>
                        <div className="mt-2 text-[9px] text-cyan-400 font-mono bg-cyan-950/30 px-2 py-1 rounded inline-block animate-pulse">
                          CLICK TO INTERROGATE
                        </div>
                      </div>
                    </div>

                    {/* EMOTION SPECTRUM */}
                    <div className="rounded-xl border border-white/10 bg-white/5 p-4 flex flex-col justify-center">
                      <div className="flex justify-between items-end mb-2">
                        <span className="text-[10px] font-bold text-slate-400 tracking-widest uppercase">EMOTIONAL SPECTRUM</span>
                        <span className="text-[9px] font-mono text-slate-600">AMPLITUDE_ANALYSIS</span>
                      </div>
                      <EmotionSpectrum emotions={result.emotions || { neutral: 1 }} />
                    </div>
                  </div>

                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* RIGHT: HISTORY */}
          <motion.div
            initial={{ x: 50, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            transition={{ delay: 0.2 }}
            className="rounded-xl border border-white/10 bg-[#0a0f1e]/60 backdrop-blur-xl flex flex-col max-h-[400px]"
          >
            <div className="flex items-center gap-2 border-b border-white/10 bg-white/5 px-4 py-3">
              <History size={14} className="text-purple-400" />
              <span className="font-[JetBrains Mono] text-xs font-bold tracking-wider text-slate-300">RECENT_SCANS</span>
            </div>

            <div className="flex-1 overflow-y-auto p-3 custom-scrollbar">
              <div className="flex flex-col gap-2">
                {history.map((scan, i) => {
                  const scanColor = getRiskColor(scan.risk);
                  return (
                    <motion.div
                      key={i}
                      initial={{ opacity: 0, x: 20 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: i * 0.05 }}
                      onClick={() => {
                        // Optional: Load this scan into main view (requires more state management, maybe later)
                        // For now just visual feedback
                      }}
                      className="group relative overflow-hidden rounded border border-white/5 bg-white/5 p-3 hover:bg-white/10 transition-colors cursor-pointer"
                      style={{ borderLeft: `3px solid ${scanColor}` }}
                    >
                      <div className="flex justify-between items-start mb-1">
                        <span className="font-[JetBrains Mono] text-[10px] font-bold uppercase tracking-wider flex items-center gap-1" style={{ color: scanColor }}>
                          <CircleDot size={8} fill={scanColor} />
                          {getRiskLabel(scan.risk)}
                        </span>
                        <span className="font-[JetBrains Mono] text-[10px] text-slate-500">{scan.time}</span>
                      </div>

                      <div className="text-xs text-slate-200 truncate w-full mb-1 group-hover:text-white transition-colors font-medium">
                        "{scan.name}"
                      </div>

                      <div className="flex items-center justify-between mt-2">
                        <div className="flex items-center gap-2">
                          <span className="rounded bg-black/30 px-1.5 py-0.5 text-[9px] uppercase text-slate-400 border border-white/5">
                            {scan.type}
                          </span>
                          {scan.category && (
                            <span className="rounded bg-cyan-950/30 px-1.5 py-0.5 text-[9px] uppercase text-cyan-400 border border-cyan-500/20">
                              {scan.category.replace('_', ' ')}
                            </span>
                          )}
                        </div>
                        {/* Mini Emotion indicators if available */}
                        {scan.emotions && (
                          <div className="flex gap-0.5">
                            {Object.entries(scan.emotions).map(([e, v]) => v > 0.3 && (
                              <div key={e} title={e} className="w-1.5 h-1.5 rounded-full bg-white/20" style={{ backgroundColor: e === 'anger' ? '#f59e0b' : e === 'fear' ? '#7c3aed' : '#06b6d4' }} />
                            ))}
                          </div>
                        )}
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            </div>
          </motion.div>

        </div>
      </div>

      {/* MODALS */}
      <AnimatePresence>
        {profilerOpen && (
          <ProfilerChat
            isOpen={profilerOpen}
            onClose={() => setProfilerOpen(false)}
            persona={(() => {
              const risk = result?.risk_score || 0;
              const ai = result?.details?.ai_score || 0;
              const e = result?.emotions || {};

              if (ai > 0.8) return "SYNTHETIC BOT";
              if (risk > 0.8 && e.anger > 0.3) return "HOSTILE AGITATOR";
              if (risk > 0.6 && e.fear > 0.3) return "ALARMIST";
              if (e.joy > 0.5) return "PROMOTER";
              return "UNKNOWN PROFILE";
            })()}
            riskScore={result?.risk_score || 0}
          />
        )}
        {reconOpen && (
          <SatelliteRecon
            isOpen={reconOpen}
            onClose={() => setReconOpen(false)}
            targetIP={selectedIP || "192.168.1.105"}
          />
        )}
      </AnimatePresence>

      {/* Styled Scrollbar */}
      <style>{`
           .custom-scrollbar::-webkit-scrollbar { width: 4px; }
           .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
           .custom-scrollbar::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.1); border-radius: 4px; }
           .custom-scrollbar::-webkit-scrollbar-thumb:hover { background: rgba(255,255,255,0.2); }
      `}</style>
    </div>
  );
};


export default AnalysisPage;
