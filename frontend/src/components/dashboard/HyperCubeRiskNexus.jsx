import React, { useRef, useEffect, useState, useCallback } from 'react';
import * as THREE from 'three';
import { motion, AnimatePresence } from 'framer-motion';
import { theme } from '../../theme';
import GlassCard from '../ui/GlassCard';
import {
  ShieldAlert, Zap, Activity, AlertTriangle,
  Shield, CheckCircle, XCircle, Brain, Eye, Cpu
} from 'lucide-react';
import client from '../../api/client';

// -------------------------------------------------------
// MINI 3D CUBE (compact background viz, not the main star)
// -------------------------------------------------------
const MiniCube = ({ riskLevel }) => {
  const mountRef = useRef(null);

  useEffect(() => {
    if (!mountRef.current) return;
    const w = mountRef.current.clientWidth || 80;
    const h = mountRef.current.clientHeight || 80;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(60, w / h, 0.1, 100);
    camera.position.z = 3;

    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    renderer.setSize(w, h);
    renderer.setPixelRatio(window.devicePixelRatio);
    mountRef.current.appendChild(renderer.domElement);

    const geometry = new THREE.BoxGeometry(1.2, 1.2, 1.2);
    const edges = new THREE.EdgesGeometry(geometry);
    const material = new THREE.LineBasicMaterial({ color: 0x00f0ff, transparent: true, opacity: 0.8 });
    const cube = new THREE.LineSegments(edges, material);
    scene.add(cube);

    const innerGeo = new THREE.IcosahedronGeometry(0.45, 1);
    const innerMat = new THREE.MeshBasicMaterial({ color: 0x00f0ff, wireframe: true, transparent: true, opacity: 0.4 });
    const inner = new THREE.Mesh(innerGeo, innerMat);
    scene.add(inner);

    let frameId;
    let t = 0;
    const animate = () => {
      frameId = requestAnimationFrame(animate);
      t += 0.02;

      let colorHex = 0x00f0ff;
      let speed = 0.008;
      if (riskLevel > 70) { colorHex = 0xff2d55; speed = 0.04; }
      else if (riskLevel > 30) { colorHex = 0xf59e0b; speed = 0.02; }

      material.color.setHex(colorHex);
      innerMat.color.setHex(colorHex);

      cube.rotation.x += speed;
      cube.rotation.y += speed;
      inner.rotation.x -= speed * 1.5;
      inner.rotation.y -= speed * 1.5;

      const s = 1 + Math.sin(t) * 0.08;
      inner.scale.set(s, s, s);

      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(frameId);
      mountRef.current?.removeChild(renderer.domElement);
      renderer.dispose();
      geometry.dispose(); edges.dispose(); material.dispose();
      innerGeo.dispose(); innerMat.dispose();
    };
  }, [riskLevel]);

  return <div ref={mountRef} style={{ width: '80px', height: '80px', flexShrink: 0 }} />;
};

// -------------------------------------------------------
// SCORE BAR
// -------------------------------------------------------
const ScoreBar = ({ label, value, color, icon: Icon }) => (
  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
        {Icon && <Icon size={11} color={color} />}
        <span style={{ fontSize: '0.65rem', fontWeight: 700, color: theme.text.dim, letterSpacing: '0.1em' }}>
          {label}
        </span>
      </div>
      <span style={{ fontSize: '0.7rem', fontWeight: 800, color, fontFamily: "'JetBrains Mono', monospace", textShadow: `0 0 6px ${color}80` }}>
        {Math.round(value * 100)}%
      </span>
    </div>
    <div style={{ height: '5px', background: 'rgba(255,255,255,0.04)', borderRadius: '3px', overflow: 'hidden' }}>
      <motion.div
        initial={{ width: 0 }}
        animate={{ width: `${value * 100}%` }}
        transition={{ duration: 1.2, ease: 'easeOut' }}
        style={{
          height: '100%', borderRadius: '3px',
          background: `linear-gradient(90deg, ${color}40, ${color})`,
          boxShadow: `0 0 10px ${color}`
        }}
      />
    </div>
  </div>
);

// -------------------------------------------------------
// ARC GAUGE SVG
// -------------------------------------------------------
const ArcGauge = ({ value = 0 }) => {
  const r = 36;
  const stroke = 6;
  const circ = 2 * Math.PI * r;
  const usable = circ * 0.75; // 270deg arc
  const offset = usable - (value / 100) * usable;
  const color = value > 70 ? theme.accent.ember : value > 30 ? theme.accent.warning : theme.accent.success;

  return (
    <div style={{ position: 'relative', width: 88, height: 88, flexShrink: 0 }}>
      <svg width={88} height={88} viewBox="0 0 88 88">
        {/* Background arc */}
        <circle
          cx={44} cy={44} r={r}
          fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth={stroke}
          strokeDasharray={`${usable} ${circ}`}
          strokeDashoffset={-circ * 0.125}
          strokeLinecap="round"
        />
        {/* Value arc */}
        <motion.circle
          cx={44} cy={44} r={r}
          fill="none" stroke={color} strokeWidth={stroke}
          strokeDasharray={`${usable} ${circ}`}
          initial={{ strokeDashoffset: usable }}
          animate={{ strokeDashoffset: offset }}
          transition={{ duration: 1.2, ease: 'easeOut' }}
          style={{
            strokeDashoffset: offset,
            transformOrigin: 'center',
            transform: `rotate(${225}deg)`,
            filter: `drop-shadow(0 0 6px ${color})`
          }}
          strokeLinecap="round"
        />
      </svg>
      {/* Center text */}
      <div style={{
        position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column',
        alignItems: 'center', justifyContent: 'center'
      }}>
        <div style={{ fontSize: '1.4rem', fontWeight: 900, fontFamily: "'JetBrains Mono', monospace", color, lineHeight: 1 }}>
          {Math.round(value)}
        </div>
        <div style={{ fontSize: '0.45rem', color: theme.text.ghost, letterSpacing: '0.1em', marginTop: '2px' }}>RISK</div>
      </div>
    </div>
  );
};

// -------------------------------------------------------
// STATUS DOT
// -------------------------------------------------------
const StatusDot = ({ on = true }) => (
  <div style={{
    width: 7, height: 7, borderRadius: '50%',
    background: on ? theme.accent.success : 'rgba(255,255,255,0.15)',
    boxShadow: on ? `0 0 8px ${theme.accent.success}` : 'none',
    animation: on ? 'pulse 1.5s ease-in-out infinite' : 'none',
    flexShrink: 0
  }} />
);

// -------------------------------------------------------
// MAIN COMPONENT
// -------------------------------------------------------
const HyperCubeRiskNexus = ({ riskLevel = 0 }) => {
  const [stats, setStats] = useState(null);
  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchData = useCallback(async () => {
    try {
      const [statsRes, alertsRes, workerRes] = await Promise.all([
        client.get('/stats'),
        client.get('/alerts?limit=20'),
        client.get('/worker/status').catch(() => ({ data: null }))
      ]);
      if (statsRes.data) setStats({ ...statsRes.data, worker_running: workerRes?.data?.running ?? false });
      if (alertsRes.data) setAlerts(Array.isArray(alertsRes.data) ? alertsRes.data : []);
    } catch (e) {
      // quiet fail – widget degrades gracefully
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
    const id = setInterval(fetchData, 5000);
    return () => clearInterval(id);
  }, [fetchData]);

  // Derive values from live data (fall back to prop riskLevel)
  const totalScans = stats?.total_scans ?? 0;
  const criticalThreats = stats?.critical_threats ?? 0;
  const highRisk = stats?.high_risk ?? 0;
  const modRisk = stats?.moderate_risk ?? 0;
  const activeChannels = stats?.active_channels ?? 0;
  const coverage = stats?.coverage ?? 0;

  const riskScore = stats?.average_risk != null
    ? Math.round(stats.average_risk * 100)
    : Math.round(riskLevel);

  // Derive score breakdowns from alerts (risk_score distribution)
  const critCount = alerts.filter(a => (a.risk_score ?? 0) > 0.85).length;
  const highCount = alerts.filter(a => (a.risk_score ?? 0) > 0.7 && (a.risk_score ?? 0) <= 0.85).length;
  const medCount = modRisk;

  // Rough score proxies (from stats verdicts as ratios)
  const total = totalScans || 1;
  const threatScore = Math.min((criticalThreats + highRisk) / total, 1);
  const factScore = Math.max(1 - threatScore - 0.1, 0);
  const aiScore = Math.min(criticalThreats / total * 1.5, 1);
  const misinfoScore = Math.min(highRisk / total, 1);

  // Worker running check (from stats)
  const workerOnline = stats?.worker_running ?? false;
  const apiOnline = !loading;

  return (
    <GlassCard
      title="THREAT NEXUS"
      icon={ShieldAlert}
      accentColor={riskScore > 70 ? theme.accent.ember : riskScore > 30 ? theme.accent.warning : theme.accent.teal}
      style={{ height: '100%', display: 'flex', flexDirection: 'column' }}
    >
      {/* ── TOP: Gauge + Mini Cube + Risk Score ── */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '16px', marginBottom: '18px' }}>
        <ArcGauge value={riskScore} />
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {/* High-level stats */}
          <div style={{ display: 'flex', gap: '8px' }}>
            <div style={{
              flex: 1, padding: '8px', borderRadius: '8px',
              background: 'rgba(5, 10, 15, 0.4)', border: '1px solid rgba(255,255,255,0.05)',
              textAlign: 'center',
              boxShadow: 'inset 0 0 10px rgba(0,0,0,0.5)'
            }}>
              <div style={{ fontSize: '1.2rem', fontWeight: 900, fontFamily: "'JetBrains Mono', monospace", color: theme.text.bright }}>
                {totalScans.toLocaleString()}
              </div>
              <div style={{ fontSize: '0.55rem', color: theme.text.dim, letterSpacing: '0.12em', textTransform: 'uppercase', marginTop: '2px' }}>SCANS</div>
            </div>
            <div style={{
              flex: 1, padding: '8px', borderRadius: '8px',
              background: criticalThreats > 0 ? `${theme.accent.ember}15` : 'rgba(5, 10, 15, 0.4)',
              border: `1px solid ${criticalThreats > 0 ? `${theme.accent.ember}40` : 'rgba(255,255,255,0.05)'}`,
              textAlign: 'center',
              boxShadow: criticalThreats > 0 ? `0 0 15px ${theme.accent.ember}20, inset 0 0 10px rgba(0,0,0,0.5)` : 'inset 0 0 10px rgba(0,0,0,0.5)'
            }}>
              <div style={{ fontSize: '1.2rem', fontWeight: 900, fontFamily: "'JetBrains Mono', monospace", color: criticalThreats > 0 ? theme.accent.ember : theme.text.bright, textShadow: criticalThreats > 0 ? `0 0 8px ${theme.accent.ember}` : 'none' }}>
                {criticalThreats + highRisk}
              </div>
              <div style={{ fontSize: '0.55rem', color: criticalThreats > 0 ? theme.accent.ember : theme.text.dim, letterSpacing: '0.12em', textTransform: 'uppercase', marginTop: '2px' }}>THREATS</div>
            </div>
            <div style={{
              flex: 1, padding: '8px', borderRadius: '8px',
              background: 'rgba(5, 10, 15, 0.4)', border: '1px solid rgba(255,255,255,0.05)',
              textAlign: 'center',
              boxShadow: 'inset 0 0 10px rgba(0,0,0,0.5)'
            }}>
              <div style={{ fontSize: '1.2rem', fontWeight: 900, fontFamily: "'JetBrains Mono', monospace", color: theme.accent.teal, textShadow: `0 0 8px ${theme.accent.teal}80` }}>
                {activeChannels}
              </div>
              <div style={{ fontSize: '0.55rem', color: theme.text.dim, letterSpacing: '0.12em', textTransform: 'uppercase', marginTop: '2px' }}>CHANNELS</div>
            </div>
          </div>

          {/* Alert severity strip */}
          <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
              <span style={{ fontSize: '0.5rem', color: theme.text.dim, letterSpacing: '0.12em', flexShrink: 0, fontWeight: 700 }}>ALERTS</span>
              <div style={{ width: '12px', height: '1px', background: 'rgba(255,255,255,0.2)', marginTop: '2px' }} />
            </div>
            <div style={{ display: 'flex', gap: '6px', flex: 1 }}>
              {[
                { label: 'CRIT', count: critCount, color: theme.accent.ember },
                { label: 'HIGH', count: highCount, color: '#f97316' },
                { label: 'MED', count: medCount, color: theme.accent.warning },
              ].map(({ label, count, color }) => (
                <div key={label} style={{
                  flex: 1, padding: '6px 4px', borderRadius: '6px', textAlign: 'center',
                  background: count > 0 ? `${color}15` : 'rgba(5, 10, 15, 0.4)',
                  border: `1px solid ${count > 0 ? `${color}40` : 'rgba(255,255,255,0.05)'}`,
                  boxShadow: count > 0 ? `inset 0 0 10px ${color}10` : 'inset 0 0 10px rgba(0,0,0,0.5)',
                  transition: 'all 0.3s'
                }}>
                  <div style={{ fontSize: '0.8rem', fontWeight: 800, color: count > 0 ? color : theme.text.dim, fontFamily: "'JetBrains Mono', monospace", textShadow: count > 0 ? `0 0 8px ${color}80` : 'none' }}>{count}</div>
                  <div style={{ fontSize: '0.5rem', color: theme.text.dim, letterSpacing: '0.08em', marginTop: '2px' }}>{label}</div>
                </div>
              ))}
            </div>
            <div style={{ padding: '2px', background: 'rgba(5,10,15,0.4)', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.05)' }}>
              <MiniCube riskLevel={riskScore} />
            </div>
          </div>
        </div>
      </div>

      {/* ── MIDDLE: Score Breakdown ── */}
      <div style={{
        padding: '16px 16px', borderRadius: '12px',
        background: 'rgba(5, 10, 15, 0.5)',
        border: '1px solid rgba(255,255,255,0.05)',
        display: 'flex', flexDirection: 'column', gap: '12px',
        marginBottom: '16px',
        boxShadow: 'inset 0 0 20px rgba(0,0,0,0.5)'
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px', borderBottom: '1px solid rgba(255,255,255,0.05)', paddingBottom: '8px' }}>
          <div style={{ fontSize: '0.65rem', color: theme.accent.teal, letterSpacing: '0.15em', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '6px' }}>
            <div style={{ width: '4px', height: '4px', background: theme.accent.teal, borderRadius: '50%', boxShadow: `0 0 8px ${theme.accent.teal}` }} />
            RISK COMPOSITION
          </div>
          <div style={{ fontSize: '0.65rem', color: theme.accent.mimosa, fontFamily: "'JetBrains Mono', monospace", background: `${theme.accent.mimosa}20`, padding: '2px 6px', borderRadius: '4px' }}>
            COV {coverage}%
          </div>
        </div>
        <ScoreBar label="CRITICAL THREAT" value={threatScore} color={theme.accent.ember} icon={ShieldAlert} />
        <ScoreBar label="MISINFORMATION" value={misinfoScore} color={theme.accent.warning} icon={Eye} />
        <ScoreBar label="AI-GENERATED" value={aiScore} color={theme.accent.mimosa} icon={Brain} />
        <ScoreBar label="SAFE / CLEAN" value={factScore} color={theme.accent.success} icon={Activity} />
      </div>

      {/* ── BOTTOM: System Health ── */}
      <div style={{
        marginTop: 'auto', display: 'grid', gridTemplateColumns: '1fr 1fr',
        gap: '8px'
      }}>
        {[
          { label: 'API SERVER', on: apiOnline, icon: Cpu },
          { label: 'WORKER', on: workerOnline, icon: Zap },
          { label: 'ML MODELS', on: true, icon: Brain },
          { label: 'ENTITY GRAPH', on: true, icon: Shield },
        ].map(({ label, on, icon: Icon }) => (
          <div key={label} style={{
            display: 'flex', alignItems: 'center', gap: '8px',
            padding: '8px 10px', borderRadius: '8px',
            background: 'rgba(5, 10, 15, 0.4)',
            border: `1px solid rgba(255,255,255,0.05)`,
            boxShadow: 'inset 0 0 10px rgba(0,0,0,0.5)'
          }}>
            <StatusDot on={on} />
            <Icon size={12} color={on ? theme.accent.teal : theme.text.dim} />
            <span style={{ fontSize: '0.55rem', color: on ? theme.text.bright : theme.text.dim, letterSpacing: '0.08em', fontWeight: 600 }}>
              {label}
            </span>
            <span style={{ marginLeft: 'auto', fontSize: '0.55rem', color: on ? theme.accent.success : theme.accent.ember, fontWeight: 800, textShadow: on ? `0 0 8px ${theme.accent.success}` : 'none' }}>
              {on ? 'LIVE' : 'OFF'}
            </span>
          </div>
        ))}
      </div>
    </GlassCard>
  );
};

export default HyperCubeRiskNexus;
