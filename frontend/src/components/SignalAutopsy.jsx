/**
 * SignalAutopsy.jsx
 * ─────────────────────────────────────────────────────────────────────────────
 * Immersive full-width forensics panel rendered below the terminal in Analysis Lab.
 * Sections:
 *   A. Threat DNA Strand   — animated SVG helix whose colour + amplitude track risk
 *   B. Score Cascade       — waterfall bars for every detector score
 *   C. Entity Spider Web   — SVG node-link graph of extracted entities
 *   D. Persona Dossier     — classified profile card with AI meter + IOCs
 * ─────────────────────────────────────────────────────────────────────────────
 */

import React, { useEffect, useRef, useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Dna, Cpu, ShieldAlert, Globe, User, Building,
  MapPin, Mail, Link, Fingerprint, Bot, Zap, Activity
} from 'lucide-react';

// ─── Palette ──────────────────────────────────────────────────────────────────
const C = {
  bg: '#030014',
  surface: '#0a0f1e',
  border: 'rgba(255,255,255,0.08)',
  cyan: '#00f0ff',
  purple: '#a855f7',
  ember: '#ff2d55',
  amber: '#f59e0b',
  green: '#00e676',
  blue: '#38bdf8',
  violet: '#a78bfa',
};

// ─── A: Threat DNA Strand ─────────────────────────────────────────────────────
const ThreatDNA = ({ risk = 0 }) => {
  const canvasRef = useRef(null);
  const rafRef = useRef(null);
  const tRef = useRef(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');

    const W = canvas.width = canvas.offsetWidth;
    const H = canvas.height = canvas.offsetHeight;

    // Colour interpolation based on risk
    const riskColor1 = risk > 0.7 ? '#ff2d55' : risk > 0.4 ? '#f59e0b' : '#00f0ff';
    const riskColor2 = risk > 0.7 ? '#a855f7' : risk > 0.4 ? '#a855f7' : '#a855f7';
    const amplitude = 18 + risk * 28;   // Taller helix = more dangerous
    const speed = 0.4 + risk * 1.2;  // Faster = more dangerous
    const strands = 2;

    const draw = () => {
      tRef.current += 0.025 * speed;
      const t = tRef.current;

      ctx.clearRect(0, 0, W, H);

      const cx = W / 2;
      const step = 6;
      const freq = (2 * Math.PI) / 80;

      for (let strand = 0; strand < strands; strand++) {
        const phaseOff = (strand / strands) * Math.PI;

        ctx.beginPath();
        for (let x = 0; x <= W; x += step) {
          const y = H / 2 + Math.sin(freq * x + t + phaseOff) * amplitude;
          x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
        }
        const grad = ctx.createLinearGradient(0, 0, W, 0);
        grad.addColorStop(0, `${strand === 0 ? riskColor1 : riskColor2}00`);
        grad.addColorStop(0.2, strand === 0 ? riskColor1 : riskColor2);
        grad.addColorStop(0.8, strand === 0 ? riskColor1 : riskColor2);
        grad.addColorStop(1, `${strand === 0 ? riskColor1 : riskColor2}00`);
        ctx.strokeStyle = grad;
        ctx.lineWidth = 2;
        ctx.shadowColor = strand === 0 ? riskColor1 : riskColor2;
        ctx.shadowBlur = 8;
        ctx.stroke();
      }

      // Cross-rungs (like a ladder)
      for (let x = 20; x < W - 20; x += 22) {
        const y1 = H / 2 + Math.sin(freq * x + t) * amplitude;
        const y2 = H / 2 + Math.sin(freq * x + t + Math.PI) * amplitude;
        const alpha = 0.15 + 0.1 * Math.abs(Math.sin(freq * x + t));
        ctx.beginPath();
        ctx.moveTo(x, y1);
        ctx.lineTo(x, y2);
        ctx.strokeStyle = `rgba(255,255,255,${alpha})`;
        ctx.lineWidth = 1;
        ctx.shadowBlur = 0;
        ctx.stroke();

        // Nodes at rung endpoints
        [y1, y2].forEach(y => {
          ctx.beginPath();
          ctx.arc(x, y, 2.5, 0, Math.PI * 2);
          ctx.fillStyle = risk > 0.7 ? riskColor1 : riskColor2;
          ctx.shadowBlur = 6;
          ctx.shadowColor = risk > 0.7 ? riskColor1 : C.cyan;
          ctx.fill();
        });
      }

      rafRef.current = requestAnimationFrame(draw);
    };

    draw();
    return () => cancelAnimationFrame(rafRef.current);
  }, [risk]);

  return (
    <canvas
      ref={canvasRef}
      style={{ width: '100%', height: '100%', display: 'block' }}
    />
  );
};

// ─── B: Score Cascade ─────────────────────────────────────────────────────────
const ScoreCascade = ({ scores }) => {
  const bars = [
    { label: 'THREAT', value: scores.threat || 0, color: C.ember, icon: ShieldAlert },
    { label: 'MISINFO', value: scores.misinfo || 0, color: C.amber, icon: Activity },
    { label: 'AI SYNTH', value: scores.ai || 0, color: C.cyan, icon: Bot },
    { label: 'LLM SCORE', value: scores.llm || 0, color: C.purple, icon: Cpu },
    { label: 'FACT CHECK', value: 1 - (scores.threat || 0), color: C.green, icon: Zap },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10, padding: '4px 0' }}>
      {bars.map(({ label, value, color, icon: Icon }, idx) => (
        <motion.div
          key={label}
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: idx * 0.07 }}
          style={{ display: 'flex', alignItems: 'center', gap: 8 }}
        >
          <Icon size={10} color={color} style={{ flexShrink: 0 }} />
          <span style={{
            width: 68, fontSize: '0.52rem', fontFamily: "'JetBrains Mono', monospace",
            color: 'rgba(255,255,255,0.45)', letterSpacing: '0.06em', flexShrink: 0
          }}>
            {label}
          </span>
          {/* Track */}
          <div style={{
            flex: 1, height: 5, borderRadius: 3,
            background: 'rgba(255,255,255,0.06)',
            overflow: 'hidden', position: 'relative'
          }}>
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${Math.round(value * 100)}%` }}
              transition={{ duration: 0.9, ease: 'easeOut', delay: idx * 0.07 }}
              style={{
                height: '100%', borderRadius: 3,
                background: `linear-gradient(90deg, ${color}cc, ${color})`,
                boxShadow: `0 0 6px ${color}80`
              }}
            />
          </div>
          <span style={{
            width: 30, textAlign: 'right', fontSize: '0.52rem',
            fontFamily: "'JetBrains Mono', monospace", color, flexShrink: 0
          }}>
            {Math.round(value * 100)}
          </span>
        </motion.div>
      ))}
    </div>
  );
};

// ─── C: Entity Spider Web (SVG) ───────────────────────────────────────────────
const EntitySpider = ({ entities = {}, ips = [], urls = [] }) => {
  const W = 280, H = 200;
  const cx = W / 2, cy = H / 2;

  const nodes = useMemo(() => {
    const list = [];

    // Centre node
    list.push({ id: '__core', label: 'SIGNAL', x: cx, y: cy, r: 10, color: C.cyan, type: 'core' });

    const catColors = {
      PERSON: C.violet,
      ORG: C.blue,
      GPE: C.green,
      FACILITY: C.amber,
    };

    let idx = 0;
    const total = Object.values(entities).flat().length + ips.length + Math.min(urls.length, 2);
    const angleStep = total > 0 ? (2 * Math.PI) / total : 1;

    Object.entries(entities).forEach(([type, items]) => {
      (Array.isArray(items) ? items : []).slice(0, 5).forEach(label => {
        const angle = idx * angleStep;
        const dist = 62 + Math.random() * 30;
        list.push({
          id: `${type}-${label}`,
          label: label.length > 10 ? label.slice(0, 9) + '…' : label,
          x: cx + Math.cos(angle) * dist,
          y: cy + Math.sin(angle) * dist,
          r: 5,
          color: catColors[type] || C.purple,
          type,
        });
        idx++;
      });
    });

    ips.slice(0, 3).forEach(ip => {
      const angle = idx * angleStep;
      list.push({
        id: `ip-${ip}`, label: ip.slice(0, 12),
        x: cx + Math.cos(angle) * 70, y: cy + Math.sin(angle) * 70,
        r: 5, color: C.ember, type: 'IP',
      });
      idx++;
    });

    urls.slice(0, 2).forEach(url => {
      const angle = idx * angleStep;
      const short = url.replace(/https?:\/\//, '').slice(0, 12);
      list.push({
        id: `url-${url}`, label: short,
        x: cx + Math.cos(angle) * 75, y: cy + Math.sin(angle) * 75,
        r: 4, color: '#f97316', type: 'URL',
      });
      idx++;
    });

    return list;
  }, [entities, ips, urls]);

  const links = nodes.slice(1).map(n => ({ from: '__core', to: n.id }));

  if (nodes.length <= 1) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', color: 'rgba(255,255,255,0.2)', fontSize: '0.6rem', fontFamily: 'monospace' }}>
        // NO ENTITY GRAPH
      </div>
    );
  }

  const getNode = id => nodes.find(n => n.id === id);

  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" height="100%" style={{ overflow: 'visible' }}>
      <defs>
        <radialGradient id="spiderGlow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor={C.cyan} stopOpacity="0.12" />
          <stop offset="100%" stopColor={C.cyan} stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx={cx} cy={cy} r="55" fill="url(#spiderGlow)" />

      {/* Links */}
      {links.map(({ from, to }) => {
        const a = getNode(from), b = getNode(to);
        if (!a || !b) return null;
        return (
          <line key={`${from}-${to}`}
            x1={a.x} y1={a.y} x2={b.x} y2={b.y}
            stroke={b.color} strokeWidth="0.8" strokeOpacity="0.3"
          />
        );
      })}

      {/* Nodes */}
      {nodes.map((n, i) => (
        <motion.g key={n.id}
          initial={{ opacity: 0, scale: 0 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: i * 0.04, type: 'spring', stiffness: 200 }}
          style={{ transformOrigin: `${n.x}px ${n.y}px`, cursor: 'default' }}
        >
          <circle cx={n.x} cy={n.y} r={n.r + 3} fill={n.color} opacity="0.12" />
          <circle cx={n.x} cy={n.y} r={n.r} fill={n.color} opacity="0.9" />
          <text
            x={n.x} y={n.y + n.r + 8}
            textAnchor="middle"
            fontSize="5.5"
            fontFamily="'JetBrains Mono', monospace"
            fill="rgba(255,255,255,0.55)"
          >
            {n.label}
          </text>
        </motion.g>
      ))}
    </svg>
  );
};

// ─── D: Persona Dossier ───────────────────────────────────────────────────────
const PersonaDossier = ({ result, onOpenProfiler, onOpenRecon }) => {
  const risk = result.risk_score || 0;
  const ai = result.details?.ai_score || 0;

  const archetype = (() => {
    const e = result.emotions || {};
    if (ai > 0.8) return { label: 'SYNTHETIC CONSTRUCT', color: C.cyan, icon: '⬡' };
    if (risk > 0.85) return { label: 'APEX THREAT ACTOR', color: C.ember, icon: '◈' };
    if (risk > 0.7 && e.anger > 0.3) return { label: 'HOSTILE AGITATOR', color: C.ember, icon: '◉' };
    if (risk > 0.5 && e.fear > 0.25) return { label: 'ALARMIST OPERATOR', color: C.amber, icon: '◎' };
    if (risk < 0.2) return { label: 'NEUTRAL ENTITY', color: C.green, icon: '○' };
    return { label: 'UNCLASSIFIED ACTOR', color: C.purple, icon: '◇' };
  })();

  const iocCount =
    (result.extracted?.ips?.length || 0) +
    (result.extracted?.urls?.length || 0) +
    (result.extracted?.emails?.length || 0);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10, height: '100%' }}>
      {/* Archetype card */}
      <motion.div
        onClick={onOpenProfiler}
        whileHover={{ scale: 1.02 }}
        whileTap={{ scale: 0.98 }}
        style={{
          cursor: 'pointer',
          padding: '12px 14px',
          borderRadius: 10,
          background: `linear-gradient(135deg, ${archetype.color}12, rgba(255,255,255,0.03))`,
          border: `1px solid ${archetype.color}40`,
          position: 'relative', overflow: 'hidden',
        }}
      >
        {/* Animated corner accent */}
        <div style={{
          position: 'absolute', top: -1, right: -1,
          width: 40, height: 40, overflow: 'hidden',
        }}>
          <div style={{
            position: 'absolute', top: 0, right: 0,
            borderTop: `2px solid ${archetype.color}`,
            borderRight: `2px solid ${archetype.color}`,
            width: 14, height: 14, borderRadius: '0 8px 0 0'
          }} />
        </div>

        <div style={{ fontSize: '0.48rem', color: 'rgba(255,255,255,0.35)', letterSpacing: '0.14em', marginBottom: 4 }}>
          CLASSIFIED // PERSONA ARCHETYPE
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{ fontSize: '1.4rem', color: archetype.color, lineHeight: 1 }}>{archetype.icon}</span>
          <div>
            <div style={{
              fontFamily: "'Orbitron', sans-serif", fontSize: '0.85rem',
              fontWeight: 900, color: archetype.color, letterSpacing: '0.04em', lineHeight: 1
            }}>
              {archetype.label}
            </div>
            <div style={{ fontSize: '0.48rem', color: 'rgba(255,255,255,0.3)', marginTop: 3, fontFamily: 'monospace' }}>
              CLICK TO INTERROGATE ›
            </div>
          </div>
        </div>
      </motion.div>

      {/* AI Suspicion Meter */}
      <div style={{
        padding: '10px 14px', borderRadius: 8,
        background: 'rgba(5, 10, 15, 0.4)',
        border: '1px solid rgba(255,255,255,0.05)',
        boxShadow: 'inset 0 0 10px rgba(0,0,0,0.5)'
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 5 }}>
          <span style={{ fontSize: '0.5rem', color: 'rgba(255,255,255,0.4)', letterSpacing: '0.1em' }}>AI SUSPICION METER</span>
          <span style={{
            fontSize: '0.52rem', fontFamily: 'monospace',
            color: ai > 0.6 ? C.ember : ai > 0.3 ? C.amber : C.green
          }}>
            {Math.round(ai * 100)}%
          </span>
        </div>
        <div style={{ height: 8, borderRadius: 4, background: 'rgba(255,255,255,0.05)', overflow: 'hidden' }}>
          <motion.div
            initial={{ width: 0 }}
            animate={{ width: `${Math.round(ai * 100)}%` }}
            transition={{ duration: 1.2, ease: 'easeOut' }}
            style={{
              height: '100%', borderRadius: 4,
              background: ai > 0.6
                ? `linear-gradient(90deg, ${C.ember}, #ff6b35)`
                : ai > 0.3
                  ? `linear-gradient(90deg, ${C.amber}, #fbbf24)`
                  : `linear-gradient(90deg, ${C.green}, #34d399)`,
              boxShadow: `0 0 8px ${ai > 0.6 ? C.ember : ai > 0.3 ? C.amber : C.green}80`
            }}
          />
        </div>
        {/* Scale labels */}
        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 3 }}>
          {['HUMAN', '±', 'HYBRID', '±', 'SYNTHETIC'].map((l, i) => (
            <span key={i} style={{ fontSize: '0.38rem', color: 'rgba(255,255,255,0.2)', fontFamily: 'monospace' }}>{l}</span>
          ))}
        </div>
      </div>

      {/* IOC Quick Summary */}
      <div style={{
        flex: 1, display: 'flex', flexWrap: 'wrap', gap: 6,
        padding: '10px 14px', borderRadius: 8,
        background: 'rgba(5, 10, 15, 0.4)',
        border: '1px solid rgba(255,255,255,0.05)',
        boxShadow: 'inset 0 0 10px rgba(0,0,0,0.5)',
        alignItems: 'flex-start', alignContent: 'flex-start'
      }}>
        <div style={{ width: '100%', fontSize: '0.48rem', color: 'rgba(255,255,255,0.3)', letterSpacing: '0.1em', marginBottom: 2 }}>
          INDICATORS OF COMPROMISE ({iocCount})
        </div>
        {result.extracted?.ips?.slice(0, 3).map((ip, i) => (
          <motion.button
            key={i}
            onClick={() => onOpenRecon(ip)}
            whileHover={{ scale: 1.05 }}
            style={{
              padding: '2px 6px', borderRadius: 4, cursor: 'pointer',
              background: `${C.ember}18`, border: `1px solid ${C.ember}40`,
              color: C.ember, fontSize: '0.5rem', fontFamily: 'monospace',
              display: 'flex', alignItems: 'center', gap: 3
            }}
          >
            <Globe size={7} />{ip}
          </motion.button>
        ))}
        {result.extracted?.emails?.slice(0, 2).map((e, i) => (
          <span key={i} style={{
            padding: '2px 6px', borderRadius: 4,
            background: `${C.amber}18`, border: `1px solid ${C.amber}40`,
            color: C.amber, fontSize: '0.5rem', fontFamily: 'monospace',
            display: 'flex', alignItems: 'center', gap: 3
          }}>
            <Mail size={7} />{e.slice(0, 18)}
          </span>
        ))}
        {result.extracted?.urls?.slice(0, 2).map((u, i) => (
          <span key={i} style={{
            padding: '2px 6px', borderRadius: 4,
            background: 'rgba(249,115,22,0.12)', border: '1px solid rgba(249,115,22,0.35)',
            color: '#f97316', fontSize: '0.5rem', fontFamily: 'monospace',
            display: 'flex', alignItems: 'center', gap: 3, maxWidth: 130, overflow: 'hidden'
          }}>
            <Link size={7} /><span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{u.replace(/https?:\/\//, '')}</span>
          </span>
        ))}
        {iocCount === 0 && (
          <span style={{ fontSize: '0.5rem', color: 'rgba(255,255,255,0.2)', fontFamily: 'monospace' }}>// NONE DETECTED</span>
        )}
      </div>
    </div>
  );
};

// ─── Main Export ──────────────────────────────────────────────────────────────
const SignalAutopsy = ({ result, onOpenProfiler, onOpenRecon }) => {
  if (!result) return null;

  const risk = result.risk_score || 0;
  const scores = {
    threat: result.details?.threat_score || 0,
    misinfo: result.details?.misinfo_score || 0,
    ai: result.details?.ai_score || 0,
    llm: result.details?.llm_score || 0,
  };
  const entities = result.entities?.categorized || {};
  const ips = result.extracted?.ips || [];
  const urls = result.extracted?.urls || [];

  // Panel header shared style
  const panelHead = {
    fontSize: '0.55rem', fontFamily: "'JetBrains Mono', monospace",
    fontWeight: 700, letterSpacing: '0.12em',
    color: 'rgba(255,255,255,0.35)', marginBottom: 8,
    display: 'flex', alignItems: 'center', gap: 6,
  };

  const panelStyle = {
    borderRadius: 12,
    background: 'rgba(5, 10, 15, 0.4)',
    border: '1px solid rgba(255,255,255,0.05)',
    boxShadow: 'inset 0 0 20px rgba(0,0,0,0.5)',
    padding: '14px 16px',
    backdropFilter: 'blur(16px)',
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, ease: 'easeOut' }}
      style={{ display: 'flex', flexDirection: 'column', gap: 14, marginBottom: 8 }}
    >
      {/* ── Row 1: DNA + Cascade ── */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>

        {/* A: Threat DNA Strand */}
        <div style={{ ...panelStyle, minHeight: 130 }}>
          <div style={panelHead}>
            <Dna size={10} color={risk > 0.6 ? C.ember : C.cyan} />
            THREAT DNA STRAND
            <span style={{ marginLeft: 'auto', color: risk > 0.7 ? C.ember : risk > 0.4 ? C.amber : C.green }}>
              {risk > 0.7 ? '⚠ CRITICAL' : risk > 0.4 ? '● ELEVATED' : '◎ NOMINAL'}
            </span>
          </div>
          <div style={{ height: 88 }}>
            <ThreatDNA risk={risk} />
          </div>
          <div style={{
            display: 'flex', justifyContent: 'space-between',
            marginTop: 6, fontSize: '0.48rem', fontFamily: 'monospace',
            color: 'rgba(255,255,255,0.25)'
          }}>
            <span>AMPLITUDE: {Math.round(risk * 100)}%</span>
            <span>FREQ: {(0.4 + risk * 1.2).toFixed(2)}Hz</span>
            <span>STRANDS: 2</span>
          </div>
        </div>

        {/* B: Score Cascade */}
        <div style={{ ...panelStyle }}>
          <div style={panelHead}>
            <Activity size={10} color={C.purple} />
            SCORE CASCADE
            <span style={{ marginLeft: 'auto', color: 'rgba(255,255,255,0.25)', fontSize: '0.45rem' }}>
              DETECTOR OUTPUT
            </span>
          </div>
          <ScoreCascade scores={scores} />
        </div>
      </div>

      {/* ── Row 2: Entity Spider + Persona Dossier ── */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>

        {/* C: Entity Spider Web */}
        <div style={{ ...panelStyle, minHeight: 220 }}>
          <div style={panelHead}>
            <Fingerprint size={10} color={C.violet} />
            ENTITY RELATIONSHIP WEB
            <span style={{ marginLeft: 'auto', color: 'rgba(255,255,255,0.25)', fontSize: '0.45rem' }}>
              {Object.values(entities).flat().length + ips.length} NODES
            </span>
          </div>
          <div style={{ height: 185 }}>
            <EntitySpider entities={entities} ips={ips} urls={urls} />
          </div>
        </div>

        {/* D: Persona Dossier */}
        <div style={{ ...panelStyle, minHeight: 220 }}>
          <div style={panelHead}>
            <Bot size={10} color={C.cyan} />
            PERSONA DOSSIER
          </div>
          <PersonaDossier
            result={result}
            onOpenProfiler={onOpenProfiler}
            onOpenRecon={onOpenRecon}
          />
        </div>
      </div>
    </motion.div>
  );
};

export default SignalAutopsy;
