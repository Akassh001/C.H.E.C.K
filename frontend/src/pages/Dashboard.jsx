import React, { useEffect, useState } from 'react';
import client from '../api/client';
import { theme, keyframes } from '../theme';
import {
  ShieldAlert, Activity, Database, AlertTriangle, Radio,
  TrendingUp, Zap, Cpu, Server, Shield, Wifi,
  Clock, CircleDot, ChevronRight, Lock, Terminal, Eye
} from 'lucide-react';

// Components
import GlassCard from '../components/ui/GlassCard';
import LiveLog from '../components/dashboard/LiveLog';

import PredictiveHorizon from '../components/dashboard/PredictiveHorizon';
import DarkWebMonitor from '../components/dashboard/DarkWebMonitor';
import EntityNetworkGraph from '../components/dashboard/EntityNetworkGraph';
import SourceBreakdownChart from '../components/dashboard/SourceBreakdownChart';

import LiveTicker from '../components/dashboard/LiveTicker';


import HyperCubeRiskNexus from '../components/dashboard/HyperCubeRiskNexus';
import OracleInterface from '../components/voice/OracleInterface';
import ClockWidget from '../components/dashboard/ClockWidget';


// ============================================================================
// HELPER: Safe hex color parsing
// ============================================================================
const parseHexColor = (color, fallback = '#14919b') => {
  if (!color || typeof color !== 'string' || !color.startsWith('#') || color.length < 7) {
    return fallback;
  }
  return color;
};

const getColorRGB = (color) => {
  const hex = parseHexColor(color);
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return { r, g, b };
};

// ============================================================================
// ANIMATED METRIC CARD (with Mini Charts)
// ============================================================================
const MetricCard = React.memo(({ value, label, icon: Icon, color, type, subtitle }) => {
  const [displayValue, setDisplayValue] = useState(0);

  useEffect(() => {
    const numValue = parseInt(value) || 0;
    const duration = 1000;
    const steps = 30;
    const increment = numValue / steps;
    let current = 0;
    const timer = setInterval(() => {
      current += increment;
      if (current >= numValue) {
        setDisplayValue(numValue);
        clearInterval(timer);
      } else {
        setDisplayValue(Math.floor(current));
      }
    }, duration / steps);
    return () => clearInterval(timer);
  }, [value]);

  // Mini Chart SVGs
  const renderChart = () => {
    if (type === 'traffic') {
      return (
        <svg width="120" height="40" style={{ opacity: 1 }}>
          <path d="M0 35 Q30 35 45 20 T90 10 T120 25" fill="none" stroke={color} strokeWidth="3" filter={`drop-shadow(0 0 4px ${color})`} />
          <path d="M0 35 L120 35" fill="none" stroke={color} strokeWidth="1" strokeDasharray="2 2" opacity="0.5" />
        </svg>
      );
    }
    if (type === 'analysis') {
      return (
        <svg width="120" height="40" style={{ opacity: 1 }}>
          <path d="M0 30 L20 25 L40 32 L60 15 L80 20 L100 5 L120 15" fill="none" stroke={color} strokeWidth="3" filter={`drop-shadow(0 0 4px ${color})`} />
          <area x="0" y="0" width="120" height="40" fill={`${color}20`} />
        </svg>
      );
    }
    if (type === 'threats') {
      return (
        <div style={{ width: '120px', display: 'flex', flexDirection: 'column', gap: '4px' }}>
          <div style={{ height: '6px', width: '100%', background: `${color}30`, borderRadius: '3px' }}>
            <div style={{ height: '100%', width: '70%', background: color, borderRadius: '3px', boxShadow: `0 0 10px ${color}` }} />
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.6rem', color: theme.text.bright, fontWeight: 600 }}>
            <span>SEVERITY</span>
            <span>HIGH</span>
          </div>
        </div>
      );
    }
    return null;
  };

  return (
    <GlassCard accentColor={color} compact style={{ height: '140px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: '16px' }}>
        <div style={{
          width: 40, height: 40,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          background: `rgba(${getColorRGB(color).r}, ${getColorRGB(color).g}, ${getColorRGB(color).b}, 0.1)`,
          borderRadius: '8px',
          border: `1px solid ${parseHexColor(color)}30`
        }}>
          <Icon size={20} color={color} />
        </div>
        <div>
          <div style={{ fontSize: '0.7rem', color: theme.text.ghost, textTransform: 'uppercase', letterSpacing: '0.1em' }}>
            {label}
          </div>
          <div style={{ fontSize: '2.5rem', fontWeight: 800, fontFamily: "'JetBrains Mono', monospace", color: theme.text.bright, lineHeight: 1.1, marginTop: '4px' }}>
            {displayValue}
          </div>
          {subtitle && (
            <div style={{ fontSize: '0.65rem', color: color, marginTop: '4px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
              {subtitle}
            </div>
          )}
        </div>
      </div>
      <div style={{ alignSelf: 'flex-end' }}>
        {renderChart()}
      </div>
    </GlassCard>
  );
});

// ============================================================================
// NETWORK RISK GAUGE
// ============================================================================
const NetworkRiskGauge = React.memo(({ value = 26 }) => {
  const radius = 80;
  const stroke = 12;
  const normalizedRadius = radius - stroke / 2;
  const circumference = normalizedRadius * 2 * Math.PI;
  const strokeDashoffset = circumference - (value / 100) * circumference;
  const color = value < 30 ? theme.accent.success : value < 60 ? theme.accent.warning : theme.accent.ember;

  return (
    <GlassCard title="Network Risk" icon={Shield} accentColor={theme.accent.ember} style={{ height: '100%' }}>
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100%', position: 'relative' }}>
        <svg width={radius * 2} height={radius * 2} style={{ transform: 'rotate(-90deg)' }}>
          <circle
            stroke="rgba(255, 255, 255, 0.05)"
            fill="transparent"
            strokeWidth={stroke}
            r={normalizedRadius}
            cx={radius}
            cy={radius}
          />
          <circle
            stroke={color}
            fill="transparent"
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={circumference + ' ' + circumference}
            style={{ strokeDashoffset, transition: 'stroke-dashoffset 1s ease-out', filter: `drop-shadow(0 0 10px ${color})` }}
            r={normalizedRadius}
            cx={radius}
            cy={radius}
          />
        </svg>
        <div style={{ position: 'absolute', textAlign: 'center' }}>
          <div style={{ fontSize: '2.5rem', fontWeight: 800, fontFamily: "'JetBrains Mono', monospace", color: theme.text.bright }}>
            {value}%
          </div>
          <div style={{ fontSize: '0.6rem', color: theme.text.dim, letterSpacing: '0.2em', textTransform: 'uppercase', marginTop: '-4px' }}>
            RISK LEVEL
          </div>
        </div>
      </div>
    </GlassCard>
  );
});



// ============================================================================
// MAIN DASHBOARD
// ============================================================================
const Dashboard = () => {
  const [stats, setStats] = useState(null);
  const [alerts, setAlerts] = useState([]);
  const [recentScans, setRecentScans] = useState([]);
  const [timeline, setTimeline] = useState([]);
  const [workerStatus, setWorkerStatus] = useState({ running: false });
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState(null);

  // Fetch Real Data
  useEffect(() => {
    const fetchData = async () => {
      try {
        const [statsRes, alertsRes, timelineRes, recentRes, workerRes] = await Promise.all([
          client.get('/stats'),
          client.get('/alerts?limit=5'),
          client.get('/analytics/timeline?hours=24'),
          client.get('/recent'),
          client.get('/worker/status')
        ]);

        if (statsRes.data) setStats(statsRes.data);
        if (alertsRes.data) setAlerts(alertsRes.data);
        if (timelineRes.data) setTimeline(timelineRes.data);
        if (recentRes.data) setRecentScans(recentRes.data);
        if (workerRes && workerRes.data) setWorkerStatus(workerRes.data);
        setFetchError(null);
      } catch (error) {
        console.error("Dashboard data fetch failed:", error);
        setFetchError(error.message || 'Failed to connect to backend');
      } finally {
        setLoading(false);
      }
    };

    fetchData();
    const interval = setInterval(fetchData, 5000);
    return () => clearInterval(interval);
  }, []);

  const handleOracleAction = (action, data) => {
    console.log("Oracle Action Triggered:", action, data);
    if (action === 'defcon_1') {
      // Example: Trigger a visual alert state
      setAlerts(prev => [{ severity: 'CRITICAL', message: 'DEFCON 1 PROTOCOL INITIATED VIA VOICE COMMAND' }, ...prev]);
    }
  };


  return (
    <div style={{
      minHeight: '100vh',
      padding: '24px 40px',
      paddingTop: '104px',
      color: theme.text.bright,
      fontFamily: "'Inter', sans-serif",
      display: 'flex',
      flexDirection: 'column',
      gap: '24px',
      position: 'relative',
      zIndex: 1
    }}>

      <style>{keyframes}</style>

      {/* Connection status banner — non-blocking */}
      {fetchError && (
        <div style={{
          padding: '10px 16px',
          background: 'rgba(239, 68, 68, 0.1)',
          border: '1px solid rgba(239, 68, 68, 0.3)',
          borderRadius: '8px',
          display: 'flex',
          alignItems: 'center',
          gap: '10px',
          fontSize: '0.8rem',
          color: '#ef4444',
        }}>
          <AlertTriangle size={16} />
          <span>Backend unreachable — showing cached data. Auto-retrying every 5s...</span>
        </div>
      )}

      {/* HEADER */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', borderBottom: '1px solid rgba(255,255,255,0.1)', paddingBottom: '20px' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '8px' }}>
            <div style={{ padding: '4px 12px', background: theme.accent.primary, borderRadius: '4px', fontSize: '0.6rem', fontWeight: 800, color: '#030014' }}>
              DEFCON 3 • ACTIVE
            </div>
          </div>
          <h1 style={{ fontSize: '2.5rem', fontWeight: 900, fontFamily: "'Orbitron', sans-serif", margin: 0, textShadow: '0 0 30px rgba(0, 240, 255, 0.4)' }}>
            <span style={{ color: theme.accent.primary }}>COMMAND</span> CENTER
          </h1>
        </div>
        <ClockWidget />
      </div>


      {/* ROW 1: METRICS */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '24px' }}>


        <MetricCard value={stats?.total_messages} label="TRAFFIC FLOW" icon={Database} color={theme.accent.teal} type="traffic" subtitle="MESSAGES INGESTED" />
        <MetricCard value={stats?.total_scans} label="ANALYSIS OUTPUT" icon={Activity} color={theme.accent.mimosa} type="analysis" subtitle="SCANS COMPLETED" />
        <MetricCard value={stats?.critical_threats} label="ACTIVE THREATS" icon={ShieldAlert} color={theme.accent.ember} type="threats" subtitle="CRITICAL SELECTIONS" />
      </div>

      {/* ROW 2: Dark Web & Network Risk */}
      <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '24px', height: '420px', marginBottom: '24px' }}>
        <DarkWebMonitor />
        <HyperCubeRiskNexus riskLevel={stats?.average_risk ? stats.average_risk * 100 : 26} />
      </div>

      {/* LIVE TICKER */}
      <div className="mb-6">
        <LiveTicker />
      </div>

      {/* ROW 3: ADVANCED ANALYTICS (New) */}
      <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '24px', height: '400px' }}>
        <EntityNetworkGraph />
        <SourceBreakdownChart />
      </div>

      {/* ROW 3: LIVE INTELLIGENCE */}
      <div style={{ height: '350px' }}>
        <GlassCard
          title="LIVE INTELLIGENCE"
          icon={Terminal}
          accentColor={theme.accent.info}
          noPadding
          style={{ height: '100%' }}
          headerAction={
            <button
              onClick={async (e) => {
                e.stopPropagation();
                try {
                  const endpoint = workerStatus?.running ? '/worker/stop' : '/worker/start';
                  await client.post(endpoint);
                  // Refresh status and data immediately
                  const [statusRes, recentRes] = await Promise.all([
                    client.get('/worker/status'),
                    client.get('/recent')
                  ]);
                  setWorkerStatus(statusRes.data);
                  if (recentRes.data) setRecentScans(recentRes.data);
                } catch (err) {
                  console.error('Failed to toggle worker:', err);
                }
              }}
              style={{
                background: workerStatus?.running ? 'rgba(239, 68, 68, 0.2)' : 'rgba(16, 185, 129, 0.2)',
                border: `1px solid ${workerStatus?.running ? '#ef4444' : '#10b981'}`,
                color: workerStatus?.running ? '#ef4444' : '#10b981',
                padding: '4px 12px',
                borderRadius: '4px',
                fontSize: '0.6rem',
                fontWeight: 700,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                transition: 'all 0.2s'
              }}
            >
              <div style={{
                width: 6, height: 6, borderRadius: '50%',
                background: workerStatus?.running ? '#ef4444' : '#10b981',
                boxShadow: `0 0 8px ${workerStatus?.running ? '#ef4444' : '#10b981'}`
              }} />
              {workerStatus?.running ? 'STOP FEED' : 'START FEED'}
            </button>
          }
        >
          <LiveLog logs={recentScans} />
        </GlassCard>
      </div>

      {/* ORACLE VOICE INTERFACE */}
      <OracleInterface onAction={handleOracleAction} />
    </div >
  );
};

export default Dashboard;
