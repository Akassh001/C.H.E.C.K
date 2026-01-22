import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { X, Target, Crosshair, Globe, MapPin } from 'lucide-react';

const SatelliteRecon = ({ isOpen, onClose, targetIP, geoData }) => {
  const [zoomLevel, setZoomLevel] = useState(0); // 0: Orbit, 1: Region, 2: Street
  const [status, setStatus] = useState("ACQUIRING ORBITAL SYNC");

  useEffect(() => {
    if (isOpen) {
      setZoomLevel(0);
      setStatus("ACQUIRING ORBITAL SYNC");

      setTimeout(() => {
        setStatus("TRIANGULATING SIGNAL");
        setZoomLevel(1);
      }, 2000);

      setTimeout(() => {
        setStatus("TARGET LOCKED");
        setZoomLevel(2);
      }, 4500);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 backdrop-blur-md">
      {/* HUD OVERLAY */}
      <div className="absolute inset-0 pointer-events-none" style={{ background: 'radial-gradient(circle, transparent 40%, rgba(0,255,0,0.1) 90%)' }}>
        <svg className="w-full h-full opacity-30" xmlns="http://www.w3.org/2000/svg">
          <line x1="50%" y1="0" x2="50%" y2="100%" stroke="#0f0" strokeWidth="1" strokeDasharray="5,5" />
          <line x1="0" y1="50%" x2="100%" y2="50%" stroke="#0f0" strokeWidth="1" strokeDasharray="5,5" />
          <circle cx="50%" cy="50%" r="300" stroke="#0f0" strokeWidth="1" fill="none" />
          <circle cx="50%" cy="50%" r="150" stroke="#0f0" strokeWidth="1" fill="none" />
        </svg>
      </div>

      <motion.div
        className="relative w-full h-full max-w-5xl max-h-[80vh] border-2 border-emerald-500/50 bg-black overflow-hidden flex flex-col"
        initial={{ scale: 0.1, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
      >
        {/* Top Data Bar */}
        <div className="h-12 bg-black border-b border-emerald-500/30 flex items-center justify-between px-6 text-emerald-500 font-mono text-xs z-20">
          <div className="flex items-center gap-4">
            <Globe size={16} />
            <span>SAT-LINK: <span className="text-white">CONNECTED</span></span>
            <span>LAT: {geoData?.lat || '34.0522'} N</span>
            <span>LNG: {geoData?.lng || '118.2437'} W</span>
          </div>
          <div className="flex items-center gap-4">
            <span className="animate-pulse">{status}</span>
            <button onClick={onClose} className="hover:text-white"><X size={20} /></button>
          </div>
        </div>

        {/* Main Viewport */}
        <div className="flex-1 relative overflow-hidden">
          {/* Layers - Swapped for Mock Images/Colors since we don't have real map tiles */}

          {/* Layer 0: Global View */}
          <motion.div
            className="absolute inset-0 bg-blue-900/20"
            initial={{ scale: 1 }}
            animate={{ scale: zoomLevel > 0 ? 3 : 1, opacity: zoomLevel > 0 ? 0 : 1 }}
            transition={{ duration: 2 }}
          >
            <div className="absolute inset-0 flex items-center justify-center text-emerald-900 opacity-20 text-9xl font-bold select-none">ORBITAL</div>
            {/* Grid */}
            <div className="w-full h-full" style={{ backgroundImage: 'linear-gradient(#059669 1px, transparent 1px), linear-gradient(to right, #059669 1px, transparent 1px)', backgroundSize: '100px 100px', opacity: 0.2 }} />
          </motion.div>

          {/* Layer 1: Regional View */}
          <motion.div
            className="absolute inset-0 bg-emerald-900/10 flex items-center justify-center"
            initial={{ scale: 0.5, opacity: 0 }}
            animate={{ scale: zoomLevel > 1 ? 3 : 1, opacity: zoomLevel === 1 ? 1 : zoomLevel > 1 ? 0 : 0 }}
            transition={{ duration: 2 }}
          >
            <div className="w-[600px] h-[400px] border border-emerald-500/30 flex items-center justify-center relative">
              <span className="text-emerald-500/50">SECTOR 7G ANALYSIS</span>
              <div className="absolute top-0 left-0 w-4 h-4 border-t-2 border-l-2 border-emerald-500"></div>
              <div className="absolute top-0 right-0 w-4 h-4 border-t-2 border-r-2 border-emerald-500"></div>
              <div className="absolute bottom-0 left-0 w-4 h-4 border-b-2 border-l-2 border-emerald-500"></div>
              <div className="absolute bottom-0 right-0 w-4 h-4 border-b-2 border-r-2 border-emerald-500"></div>
            </div>
          </motion.div>

          {/* Layer 2: Final Target View */}
          <motion.div
            className="absolute inset-0 flex items-center justify-center"
            initial={{ opacity: 0 }}
            animate={{ opacity: zoomLevel === 2 ? 1 : 0 }}
            transition={{ duration: 0.5 }}
          >
            <div className="relative">
              {/* Target Reticle */}
              <motion.div
                animate={{ rotate: 360 }}
                transition={{ duration: 10, repeat: Infinity, ease: "linear" }}
                className="w-64 h-64 rounded-full border border-dashed border-red-500/50 flex items-center justify-center"
              >
                <div className="w-48 h-48 rounded-full border border-red-500/30" />
              </motion.div>
              <MapPin size={32} className="text-red-500 absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 animate-bounce" />
              <div className="absolute -bottom-12 left-1/2 -translate-x-1/2 text-center w-64 bg-black/50 border border-red-500/50 p-2 text-red-500 font-mono text-xs">
                CONFIRMED ORIGIN: {targetIP || "UNKNOWN"}<br />
                PACKET TRACE COMPLETE
              </div>
            </div>
          </motion.div>
        </div>

        {/* Bottom Status Bar */}
        <div className="h-32 bg-black border-t border-emerald-500/30 grid grid-cols-4 gap-px p-1">
          <div className="bg-emerald-900/10 p-2 font-mono text-[10px] text-emerald-400">
            <div className="mb-1 font-bold text-emerald-200">SPECTRAL ANALYSIS</div>
            {Array(5).fill(0).map((_, i) => (
              <div key={i} className="flex justify-between my-1">
                <span>FREQ-{i + 1}00</span>
                <div className="w-16 h-1 bg-emerald-900"><div className="h-full bg-emerald-500" style={{ width: Math.random() * 100 + '%' }}></div></div>
              </div>
            ))}
          </div>
          <div className="bg-emerald-900/10 p-2 font-mono text-[10px] text-emerald-400 col-span-2">
            <div className="mb-1 font-bold text-emerald-200">PACKET INTERCEPT LOG</div>
            <div className="h-full overflow-hidden opacity-70">
              {['> TRACING HOP 1.... 192.168.1.1', '> TRACING HOP 2.... 10.0.5.2', '> BACKBONE ACCESS GRANTED', '> DECRYPTING GEO-TAGS', '> LATCHING COORDINATES...'].map((l, i) => (
                <div key={i} className="mb-1">{l}</div>
              ))}
            </div>
          </div>
          <div className="bg-emerald-900/10 p-2 flex flex-col items-center justify-center text-emerald-500">
            <Target size={32} />
            <span className="font-mono text-xs mt-2 font-bold select-none cursor-pointer hover:text-white hover:scale-105 transition-all">INITIATE COUNTER</span>
          </div>
        </div>
      </motion.div>
    </div>
  );
};

export default SatelliteRecon;
