import React, { useEffect, useState, useRef, useCallback } from 'react';
import Globe from 'react-globe.gl';
import client from '../api/client';
import { Shield, Globe as GlobeIcon, Radio, Activity, AlertTriangle, MapPin, Wifi } from 'lucide-react';

// ============================================================================
// THEME - Pumpkin & Charcoal
// ============================================================================
const theme = {
  bg: { primary: '#E87A3D', card: '#2D2D2D' },
  accent: { red: '#ef4444', green: '#27ae60', purple: '#FF6B35', blue: '#FF8C5A', yellow: '#FF6B35' },
  text: { primary: '#FFFFFF', secondary: '#B0B0B0', muted: '#808080' }
};

// ============================================================================
// THREAT DATA WITH LOCATIONS
// ============================================================================
const threatLocations = [
  { name: 'Washington DC', lat: 38.9072, lng: -77.0369, country: 'USA', type: 'HQ' },
  { name: 'Moscow', lat: 55.7558, lng: 37.6173, country: 'Russia', type: 'threat' },
  { name: 'Beijing', lat: 39.9042, lng: 116.4074, country: 'China', type: 'threat' },
  { name: 'Tehran', lat: 35.6892, lng: 51.3890, country: 'Iran', type: 'threat' },
  { name: 'Pyongyang', lat: 39.0392, lng: 125.7625, country: 'North Korea', type: 'threat' },
  { name: 'São Paulo', lat: -23.5505, lng: -46.6333, country: 'Brazil', type: 'threat' },
  { name: 'Lagos', lat: 6.5244, lng: 3.3792, country: 'Nigeria', type: 'threat' },
  { name: 'Mumbai', lat: 19.0760, lng: 72.8777, country: 'India', type: 'threat' },
  { name: 'London', lat: 51.5074, lng: -0.1278, country: 'UK', type: 'ally' },
  { name: 'Tokyo', lat: 35.6762, lng: 139.6503, country: 'Japan', type: 'ally' },
  { name: 'Sydney', lat: -33.8688, lng: 151.2093, country: 'Australia', type: 'ally' },
  { name: 'Berlin', lat: 52.5200, lng: 13.4050, country: 'Germany', type: 'ally' },
];

const threatTypes = ['Malware', 'Phishing', 'DDoS', 'Ransomware', 'Espionage', 'Propaganda', 'Data Breach'];

// ============================================================================
// HOVER TOOLTIP COMPONENT
// ============================================================================
const ThreatTooltip = ({ data, position }) => {
  if (!data) return null;

  return (
    <div style={{
      position: 'fixed',
      left: position.x + 15,
      top: position.y - 10,
      padding: '16px 20px',
      background: 'linear-gradient(135deg, rgba(15, 23, 42, 0.98) 0%, rgba(30, 41, 59, 0.95) 100%)',
      borderRadius: '12px',
      border: `1px solid ${data.severity === 'CRITICAL' ? theme.accent.red : theme.accent.purple}40`,
      boxShadow: `0 20px 40px rgba(0,0,0,0.5), 0 0 30px ${data.severity === 'CRITICAL' ? theme.accent.red : theme.accent.purple}20`,
      zIndex: 1000,
      minWidth: '280px',
      backdropFilter: 'blur(12px)',
      pointerEvents: 'none',
      animation: 'fadeIn 0.2s ease'
    }}>
      <style>{`@keyframes fadeIn { from { opacity: 0; transform: translateY(5px); } to { opacity: 1; transform: translateY(0); } }`}</style>

      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '12px' }}>
        <div style={{
          width: '10px', height: '10px', borderRadius: '50%',
          background: data.severity === 'CRITICAL' ? theme.accent.red : theme.accent.yellow,
          boxShadow: `0 0 10px ${data.severity === 'CRITICAL' ? theme.accent.red : theme.accent.yellow}`,
          animation: 'pulse 1.5s infinite'
        }} />
        <span style={{ fontSize: '0.7rem', fontWeight: '700', color: data.severity === 'CRITICAL' ? theme.accent.red : theme.accent.yellow, letterSpacing: '0.1em' }}>
          {data.severity} THREAT
        </span>
      </div>

      {/* Location */}
      <div style={{ fontSize: '1.1rem', fontWeight: '700', color: theme.text.primary, marginBottom: '4px', fontFamily: "'Orbitron', sans-serif" }}>
        {data.city}
      </div>
      <div style={{ fontSize: '0.8rem', color: theme.text.muted, marginBottom: '16px' }}>
        {data.country} • {data.ip}
      </div>

      {/* Stats Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '12px' }}>
        <div style={{ padding: '10px', background: 'rgba(0,0,0,0.3)', borderRadius: '8px' }}>
          <div style={{ fontSize: '0.65rem', color: theme.text.muted, marginBottom: '4px' }}>CATEGORY</div>
          <div style={{ fontSize: '0.85rem', color: theme.accent.purple, fontWeight: '600' }}>{data.threat}</div>
        </div>
        <div style={{ padding: '10px', background: 'rgba(0,0,0,0.3)', borderRadius: '8px' }}>
          <div style={{ fontSize: '0.65rem', color: theme.text.muted, marginBottom: '4px' }}>RISK SCORE</div>
          <div style={{ fontSize: '0.85rem', color: theme.accent.red, fontWeight: '700', fontFamily: "'JetBrains Mono', monospace" }}>{data.riskScore}%</div>
        </div>
      </div>

      {/* Timestamp */}
      <div style={{ fontSize: '0.7rem', color: theme.text.muted, display: 'flex', alignItems: 'center', gap: '6px' }}>
        <Activity size={12} />
        Detected: {data.timestamp}
      </div>
    </div>
  );
};

// ============================================================================
// MAIN MAP PAGE
// ============================================================================
const MapPage = () => {
  const [arcs, setArcs] = useState([]);
  const [points, setPoints] = useState([]);
  const [width, setWidth] = useState(window.innerWidth);
  const [height, setHeight] = useState(window.innerHeight - 150);
  const [hoverData, setHoverData] = useState(null);
  const [mousePos, setMousePos] = useState({ x: 0, y: 0 });
  const [stats, setStats] = useState({ total: 0, critical: 0, countries: 0 });
  const globeEl = useRef();

  // Generate realistic threat data
  const generateThreats = useCallback(() => {
    const hq = threatLocations[0]; // Washington DC
    const threats = threatLocations.slice(1).filter(l => l.type === 'threat');

    return threats.map((loc, i) => {
      const riskScore = Math.floor(50 + Math.random() * 50);
      const severity = riskScore > 75 ? 'CRITICAL' : 'HIGH';
      const threat = threatTypes[Math.floor(Math.random() * threatTypes.length)];

      return {
        id: i,
        startLat: hq.lat,
        startLng: hq.lng,
        endLat: loc.lat,
        endLng: loc.lng,
        city: loc.name,
        country: loc.country,
        ip: `${Math.floor(Math.random() * 255)}.${Math.floor(Math.random() * 255)}.${Math.floor(Math.random() * 255)}.${Math.floor(Math.random() * 255)}`,
        threat,
        riskScore,
        severity,
        timestamp: new Date().toLocaleTimeString(),
        color: severity === 'CRITICAL' ? [theme.accent.red, '#ff6b6b'] : [theme.accent.yellow, '#ffd93d']
      };
    });
  }, []);

  useEffect(() => {
    // Generate initial data
    const threatData = generateThreats();
    setArcs(threatData);
    setPoints(threatData.map(t => ({ lat: t.endLat, lng: t.endLng, ...t })));

    // Calculate stats
    setStats({
      total: threatData.length,
      critical: threatData.filter(t => t.severity === 'CRITICAL').length,
      countries: new Set(threatData.map(t => t.country)).size
    });

    // Refresh every 10 seconds
    const interval = setInterval(() => {
      const newData = generateThreats();
      setArcs(newData);
      setPoints(newData.map(t => ({ lat: t.endLat, lng: t.endLng, ...t })));
      setStats({
        total: newData.length,
        critical: newData.filter(t => t.severity === 'CRITICAL').length,
        countries: new Set(newData.map(t => t.country)).size
      });
    }, 10000);

    // Handle resize
    const handleResize = () => {
      const container = document.getElementById('globe-container');
      if (container) {
        setWidth(container.clientWidth);
        setHeight(container.clientHeight);
      }
    };
    window.addEventListener('resize', handleResize);
    setTimeout(handleResize, 100);

    // Globe controls
    if (globeEl.current) {
      globeEl.current.controls().autoRotate = true;
      globeEl.current.controls().autoRotateSpeed = 0.3;
      globeEl.current.pointOfView({ lat: 20, lng: -30, altitude: 2.2 });
    }

    return () => {
      clearInterval(interval);
      window.removeEventListener('resize', handleResize);
    };
  }, [generateThreats]);

  // Track mouse for tooltip
  useEffect(() => {
    const handleMouseMove = (e) => setMousePos({ x: e.clientX, y: e.clientY });
    window.addEventListener('mousemove', handleMouseMove);
    return () => window.removeEventListener('mousemove', handleMouseMove);
  }, []);

  return (
    <div style={{
      padding: '32px', paddingTop: '100px',
      color: 'white', fontFamily: "'Inter', sans-serif",
      height: '100vh', display: 'flex', flexDirection: 'column',
      position: 'relative', zIndex: 1
    }}>
      {/* HEADER */}
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: '24px' }}>
        <div>
          <h1 style={{ fontSize: '2.5rem', fontWeight: 900, fontFamily: "'Orbitron', sans-serif", margin: 0, display: 'flex', alignItems: 'center', gap: '12px' }}>
            <GlobeIcon size={32} color="#1F1F1F" />
            <span style={{ color: '#1F1F1F' }}>GLOBAL THREAT</span> <span style={{ color: '#FFFFFF' }}>VECTOR</span>
          </h1>
          <p style={{ color: '#4A4A4A', fontSize: '0.9rem', marginTop: '8px' }}>
            Real-time 3D visualization of intercepted neural threats
          </p>
        </div>

        {/* Stats Pills */}
        <div style={{ display: 'flex', gap: '12px' }}>
          <div style={{
            padding: '12px 20px', borderRadius: '12px',
            background: `${theme.accent.red}15`, border: `1px solid ${theme.accent.red}40`,
            display: 'flex', alignItems: 'center', gap: '10px'
          }}>
            <AlertTriangle size={18} color={theme.accent.red} />
            <div>
              <div style={{ fontSize: '1.25rem', fontWeight: '800', color: theme.accent.red, fontFamily: "'Orbitron', monospace" }}>{stats.critical}</div>
              <div style={{ fontSize: '0.65rem', color: theme.text.muted }}>CRITICAL</div>
            </div>
          </div>
          <div style={{
            padding: '12px 20px', borderRadius: '12px',
            background: `${theme.accent.purple}15`, border: `1px solid ${theme.accent.purple}40`,
            display: 'flex', alignItems: 'center', gap: '10px'
          }}>
            <Wifi size={18} color={theme.accent.purple} />
            <div>
              <div style={{ fontSize: '1.25rem', fontWeight: '800', color: theme.accent.purple, fontFamily: "'Orbitron', monospace" }}>{stats.total}</div>
              <div style={{ fontSize: '0.65rem', color: theme.text.muted }}>ACTIVE</div>
            </div>
          </div>
          <div style={{
            padding: '12px 20px', borderRadius: '12px',
            background: `${theme.accent.blue}15`, border: `1px solid ${theme.accent.blue}40`,
            display: 'flex', alignItems: 'center', gap: '10px'
          }}>
            <MapPin size={18} color={theme.accent.blue} />
            <div>
              <div style={{ fontSize: '1.25rem', fontWeight: '800', color: theme.accent.blue, fontFamily: "'Orbitron', monospace" }}>{stats.countries}</div>
              <div style={{ fontSize: '0.65rem', color: theme.text.muted }}>COUNTRIES</div>
            </div>
          </div>
        </div>
      </div>

      {/* GLOBE CONTAINER */}
      <div id="globe-container" style={{
        flex: 1, position: 'relative',
        background: 'radial-gradient(circle at 50% 50%, #3D3D3D 0%, #2D2D2D 100%)',
        borderRadius: '20px',
        border: `1px solid rgba(255, 107, 53, 0.3)`,
        overflow: 'hidden',
        boxShadow: `0 0 60px rgba(255, 107, 53, 0.15), inset 0 0 60px rgba(0,0,0,0.5)`
      }}>
        <Globe
          ref={globeEl}
          width={width}
          height={height}
          globeImageUrl="//unpkg.com/three-globe/example/img/earth-night.jpg"
          bumpImageUrl="//unpkg.com/three-globe/example/img/earth-topology.png"
          backgroundImageUrl="//unpkg.com/three-globe/example/img/night-sky.png"
          atmosphereColor={theme.accent.purple}
          atmosphereAltitude={0.15}

          // Arcs
          arcsData={arcs}
          arcColor={'color'}
          arcDashLength={0.4}
          arcDashGap={0.2}
          arcDashAnimateTime={2000}
          arcAltitude={d => 0.1 + Math.random() * 0.15}
          arcStroke={1.5}

          // Points at threat origins
          pointsData={points}
          pointLat="lat"
          pointLng="lng"
          pointColor={d => d.severity === 'CRITICAL' ? theme.accent.red : theme.accent.yellow}
          pointAltitude={0.01}
          pointRadius={0.5}
          pointsMerge={false}
          onPointHover={(point) => setHoverData(point)}

          // Rings
          ringsData={points.filter(p => p.severity === 'CRITICAL')}
          ringLat="lat"
          ringLng="lng"
          ringColor={() => theme.accent.red}
          ringMaxRadius={4}
          ringPropagationSpeed={3}
          ringRepeatPeriod={1500}
        />

        {/* Overlay Stats */}
        <div style={{
          position: 'absolute', bottom: '24px', left: '24px',
          padding: '20px', background: 'rgba(10, 10, 26, 0.9)',
          borderRadius: '16px', border: `1px solid ${theme.accent.green}30`,
          backdropFilter: 'blur(12px)'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '12px' }}>
            <div style={{
              width: '8px', height: '8px', borderRadius: '50%',
              background: theme.accent.green,
              boxShadow: `0 0 10px ${theme.accent.green}`,
              animation: 'pulse 2s infinite'
            }} />
            <span style={{ fontSize: '0.75rem', color: theme.accent.green, fontWeight: '600', letterSpacing: '0.1em' }}>
              COMMAND CENTER
            </span>
          </div>
          <div style={{ fontSize: '1.1rem', fontWeight: '700', color: theme.text.primary, fontFamily: "'Orbitron', sans-serif" }}>
            Washington DC
          </div>
          <div style={{ fontSize: '0.75rem', color: theme.text.muted, marginTop: '4px' }}>
            38.9072° N, 77.0369° W
          </div>
        </div>

        {/* Scanning animation */}
        <div style={{
          position: 'absolute', top: '24px', right: '24px',
          padding: '12px 16px', background: 'rgba(10, 10, 26, 0.9)',
          borderRadius: '10px', border: `1px solid ${theme.accent.purple}30`,
          display: 'flex', alignItems: 'center', gap: '10px'
        }}>
          <Radio size={14} color={theme.accent.green} style={{ animation: 'pulse 1s infinite' }} />
          <span style={{ fontSize: '0.7rem', color: theme.accent.green, fontWeight: '600', letterSpacing: '0.15em' }}>
            SCANNING ACTIVE
          </span>
        </div>

        <style>{`
          @keyframes pulse {
            0%, 100% { opacity: 1; }
            50% { opacity: 0.4; }
          }
        `}</style>
      </div>

      {/* Hover Tooltip */}
      <ThreatTooltip data={hoverData} position={mousePos} />
    </div>
  );
};

export default MapPage;
