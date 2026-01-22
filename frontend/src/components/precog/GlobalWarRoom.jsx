
import React, { useState, useEffect, Suspense, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

// Lazy load the heavy 3D Globe
const Globe = React.lazy(() => import('react-globe.gl'));

const P_R_E_C_O_G_ENDPOINT = 'http://localhost:8000/hazard/assess';

export default function GlobalWarRoom() {
  const [inputText, setInputText] = useState('');
  const [analysis, setAnalysis] = useState(null);
  const [loading, setLoading] = useState(false);
  const [arcs, setArcs] = useState([]);
  const [rings, setRings] = useState([]);

  // Mock initial rotation
  const globeRef = React.useRef();

  useEffect(() => {
    if (globeRef.current) {
      globeRef.current.controls().autoRotate = true;
      globeRef.current.controls().autoRotateSpeed = 0.5;
    }
  }, []);

  const handleAnalyze = async () => {
    if (!inputText.trim()) return;
    setLoading(true);

    try {
      // 1. Optimistic UI - Immediate "Scanning" visual
      const instantFake = {
        grade: 'SCANNING',
        confidence: 0,
        psych_vector: { fear: 50, urgency: 50, anger: 50, manipulation: 50 }
      };
      setAnalysis(instantFake);

      // 2. Call Backend
      const res = await fetch(P_R_E_C_O_G_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: inputText })
      });
      const data = await res.json();

      setAnalysis(data);

      // 3. Trigger Visuals (Arcs/Missiles)
      if (data.grade === 'CRITICAL' || data.grade === 'SUSPICIOUS') {
        // Launch missiles from random points to "User Location" (approx)
        const newArcs = Array(5).fill(0).map(() => ({
          startLat: (Math.random() - 0.5) * 160,
          startLng: (Math.random() - 0.5) * 360,
          endLat: 40.7128, // NYC approx
          endLng: -74.0060,
          color: data.grade === 'CRITICAL' ? 'red' : 'orange',
          dashLength: 0.1,
          dashGap: 0.05,
          animateTime: 2000
        }));
        setArcs(newArcs);

        // Add Shockwaves
        setRings([{ lat: 40.7128, lng: -74.0060, maxR: 15, propagationSpeed: 5, repeatPeriod: 800 }]);
      } else {
        setArcs([]);
        setRings([]);
      }

    } catch (e) {
      console.error("PRECOG ERROR", e);
    } finally {
      setLoading(false);
    }
  };

  const getDefconColor = (grade) => {
    if (grade === 'CRITICAL') return '#ef4444'; // Red
    if (grade === 'SUSPICIOUS') return '#f59e0b'; // Amber
    return '#10b981'; // Green
  };

  return (
    <div className="relative w-full h-screen bg-black overflow-hidden flex flex-col font-mono text-cyan-500">

      {/* 3D GLOBE LAYER */}
      <div className="absolute inset-0 z-0 opacity-80">
        <Suspense fallback={<div className="flex items-center justify-center h-full text-cyan-300 animate-pulse">INITIALIZING HOLOGRAPHIC CORE...</div>}>
          <Globe
            ref={globeRef}
            globeImageUrl="//unpkg.com/three-globe/example/img/earth-night.jpg"
            backgroundImageUrl="//unpkg.com/three-globe/example/img/night-sky.png"
            arcsData={arcs}
            arcColor="color"
            arcDashLoop={true}
            arcAltitude={0.2}
            ringsData={rings}
            ringColor={() => getDefconColor(analysis?.grade)}
            ringMaxRadius="maxR"
            ringPropagationSpeed="propagationSpeed"
            ringRepeatPeriod="repeatPeriod"
          />
        </Suspense>
      </div>

      {/* OVERLAY HUD */}
      <div className="relative z-10 flex-1 pointer-events-none p-10 flex flex-col justify-between">

        {/* HEADER */}
        <div className="flex justify-between items-start">
          <div className="backdrop-blur-md bg-black/40 border border-cyan-900/50 p-6 rounded-lg shadow-[0_0_30px_rgba(6,182,212,0.15)]">
            <h1 className="text-4xl font-bold tracking-widest text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-blue-600">
              P.R.E.C.O.G.
            </h1>
            <p className="text-xs text-cyan-700 tracking-[0.3em] mt-2">PREDICTIVE RECOGNITION OF COGNITIVE HAZARDS</p>
            <div className="flex items-center gap-2 mt-4">
              <div className={`w-3 h-3 rounded-full ${loading ? 'bg-yellow-400 animate-ping' : 'bg-green-500'}`}></div>
              <span className="text-xs text-cyan-300">{loading ? 'NEURAL ENGINE: BUSY' : 'NEURAL ENGINE: ONLINE'}</span>
            </div>
          </div>

          {/* DEFCON STATUS */}
          {analysis && (
            <motion.div
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="backdrop-blur-md bg-black/60 border-l-4 p-6 rounded-r-lg"
              style={{ borderColor: getDefconColor(analysis.grade) }}
            >
              <h2 className="text-6xl font-black text-white" style={{ textShadow: `0 0 20px ${getDefconColor(analysis.grade)}` }}>
                {analysis.grade}
              </h2>
              <div className="mt-2 text-right">
                <span className="text-sm text-gray-400">CONFIDENCE: </span>
                <span className="text-xl font-bold">
                  {analysis.confidence && !isNaN(analysis.confidence)
                    ? (analysis.confidence * 100).toFixed(1)
                    : '0.0'}%
                </span>
              </div>
            </motion.div>
          )}
        </div>

        {/* PSYCH VECTOR VISUALIZER */}
        {analysis && analysis.psych_vector && (
          <motion.div
            initial={{ opacity: 0, y: 50 }}
            animate={{ opacity: 1, y: 0 }}
            className="absolute top-1/2 left-10 transform -translate-y-1/2 backdrop-blur-sm bg-black/30 border border-white/10 p-4 rounded-xl"
          >
            <h3 className="text-cyan-400 text-xs mb-4 border-b border-white/10 pb-2">PSYCH-VECTOR</h3>
            <div className="space-y-4 w-64">
              {Object.entries(analysis.psych_vector).map(([key, val]) => (
                <div key={key}>
                  <div className="flex justify-between text-xs mb-1 uppercase text-gray-400">
                    <span>{key}</span>
                    <span>{Math.round(val)}</span>
                  </div>
                  <div className="h-2 bg-gray-800 rounded-full overflow-hidden">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${val}%` }}
                      className={`h-full ${val > 70 ? 'bg-red-500 shadow-[0_0_10px_red]' : 'bg-cyan-500'}`}
                    />
                  </div>
                </div>
              ))}
            </div>
          </motion.div>
        )}

        {/* INPUT TERMINAL */}
        <div className="pointer-events-auto self-center w-full max-w-4xl backdrop-blur-xl bg-black/60 border border-cyan-500/30 rounded-2xl p-4 shadow-2xl">
          <div className="flex items-center gap-4">
            <span className="text-cyan-500 animate-pulse">{'>'}</span>
            <input
              type="text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleAnalyze()}
              placeholder="ENTER DATA STREAM FOR HAZARD ANALYSIS..."
              className="flex-1 bg-transparent border-none outline-none text-white font-mono text-lg placeholder-cyan-900"
            />
            <button
              onClick={handleAnalyze}
              className="bg-cyan-900/40 hover:bg-cyan-500 hover:text-black text-cyan-400 border border-cyan-500 px-6 py-2 rounded uppercase text-sm font-bold transition-all duration-300"
            >
              INITIATE SCAN
            </button>
          </div>
          <div className="text-[10px] text-gray-600 mt-2 flex justify-between">
            <span>SYSTEM: P.R.E.C.O.G. v1.0.4</span>
            <span>LATENCY: &lt;50ms</span>
          </div>
        </div>

      </div>
    </div>
  );
}
