import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { io } from 'socket.io-client';
import {
  Brain,
  Zap,
  Activity,
  TrendingUp,
  AlertTriangle,
  Cpu,
  Fingerprint,
  Network
} from 'lucide-react';
import '../styles/forensics.css';

const ForensicsPage = () => {
  const [socket, setSocket] = useState(null);
  const [connectionStatus, setConnectionStatus] = useState('disconnected');
  const [analysisText, setAnalysisText] = useState('');
  const [currentStage, setCurrentStage] = useState('');
  const [stageData, setStageData] = useState({});
  const [finalResults, setFinalResults] = useState(null);
  const [neuralActivity, setNeuralActivity] = useState([]);
  const canvasRef = useRef(null);

  // Initialize WebSocket connection
  useEffect(() => {
    const wsUrl = import.meta.env.VITE_API_URL?.replace('/api', '') || 'http://localhost:3001';
    const newSocket = io(`${wsUrl}/nexus`);

    newSocket.on('nexus:connected', (data) => {
      setConnectionStatus('online');
      console.log('Neural Nexus Online:', data);
    });

    newSocket.on('nexus:analysis:start', (data) => {
      setCurrentStage('initializing');
      setFinalResults(null);
    });

    newSocket.on('nexus:analysis:stage', (data) => {
      setCurrentStage(data.stage);
      if (data.status === 'complete') {
        setStageData(prev => ({ ...prev, [data.stage]: data.data }));

        // Update neural activity for visualization
        setNeuralActivity(prev => {
          const newActivity = [...prev, Math.random()];
          return newActivity.slice(-20); // Keep last 20 points
        });
      }
    });

    newSocket.on('nexus:analysis:complete', (data) => {
      setFinalResults(data);
      setCurrentStage('complete');
    });

    newSocket.on('nexus:analysis:error', (data) => {
      console.error('Analysis error:', data);
      setCurrentStage('error');
    });

    setSocket(newSocket);

    return () => {
      newSocket.close();
    };
  }, []);

  // Render 3D Neural Nexus Canvas
  useEffect(() => {
    if (!canvasRef.current) return;

    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationFrame;
    let rotation = 0;

    const render = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      const centerX = canvas.width / 2;
      const centerY = canvas.height / 2;
      const radius = 120;

      // Draw rotating neural network
      rotation += 0.01;

      // Draw nodes
      const nodeCount = 8;
      const nodes = [];

      for (let i = 0; i < nodeCount; i++) {
        const angle = (Math.PI * 2 * i) / nodeCount + rotation;
        const x = centerX + Math.cos(angle) * radius;
        const y = centerY + Math.sin(angle) * radius;
        const activity = neuralActivity[i % neuralActivity.length] || 0;

        nodes.push({ x, y, activity });

        // Draw node
        ctx.beginPath();
        ctx.arc(x, y, 8 + activity * 8, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(0, 240, 255, ${0.3 + activity * 0.7})`;
        ctx.fill();

        ctx.strokeStyle = `rgba(0, 240, 255, ${0.8 + activity * 0.2})`;
        ctx.lineWidth = 2;
        ctx.stroke();

        // Glow effect
        ctx.shadowBlur = 20;
        ctx.shadowColor = '#00f0ff';
        ctx.fill();
        ctx.shadowBlur = 0;
      }

      // Draw connections
      ctx.strokeStyle = 'rgba(0, 240, 255, 0.2)';
      ctx.lineWidth = 1;

      for (let i = 0; i < nodes.length; i++) {
        for (let j = i + 1; j < nodes.length; j++) {
          const avgActivity = (nodes[i].activity + nodes[j].activity) / 2;
          if (avgActivity > 0.3) {
            ctx.beginPath();
            ctx.moveTo(nodes[i].x, nodes[i].y);
            ctx.lineTo(nodes[j].x, nodes[j].y);
            ctx.strokeStyle = `rgba(0, 240, 255, ${avgActivity * 0.5})`;
            ctx.stroke();
          }
        }
      }

      // Draw center pulse
      const pulseRadius = 30 + Math.sin(rotation * 3) * 10;
      ctx.beginPath();
      ctx.arc(centerX, centerY, pulseRadius, 0, Math.PI * 2);
      ctx.strokeStyle = '#00f0ff';
      ctx.lineWidth = 3;
      ctx.stroke();

      ctx.fillStyle = 'rgba(0, 240, 255, 0.1)';
      ctx.fill();

      animationFrame = requestAnimationFrame(render);
    };

    render();

    return () => {
      cancelAnimationFrame(animationFrame);
    };
  }, [neuralActivity]);

  const handleAnalyze = () => {
    if (!socket || !analysisText.trim()) return;

    socket.emit('nexus:analyze', {
      text: analysisText,
      channel: 'forensics'
    });
  };

  const getStageLabel = (stage) => {
    const labels = {
      initializing: 'Initializing Neural Matrix',
      threat_detection: 'Threat Vector Analysis',
      dna_extraction: 'Linguistic DNA Extraction',
      narrative_mapping: 'Narrative Momentum Mapping',
      complete: 'Analysis Complete'
    };
    return labels[stage] || stage;
  };

  const renderStylometricProfile = () => {
    if (!stageData.dna_extraction) return null;
    const profile = stageData.dna_extraction;

    return (
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="stylometric-profile"
      >
        <div className="profile-header">
          <Fingerprint className="icon" />
          <h3>Linguistic DNA Profile</h3>
        </div>

        <div className="dna-hash">
          <code>{profile.linguistic_dna}</code>
        </div>

        <div className="profile-grid">
          <div className="profile-card">
            <div className="label">Source Attribution</div>
            <div className="value highlight">{profile.likely_source}</div>
            <div className="confidence">
              Confidence: {(profile.confidence * 100).toFixed(0)}%
            </div>
          </div>

          {profile.model_fingerprint && (
            <div className="profile-card">
              <div className="label">Model Fingerprint</div>
              <div className="value">{profile.model_fingerprint.architecture}</div>
              <div className="subtitle">{profile.model_fingerprint.generation}</div>
            </div>
          )}

          <div className="profile-card">
            <div className="label">Entropy Score</div>
            <div className="value">{profile.entropic_score.toFixed(3)}</div>
            <div className="subtitle">
              {profile.entropic_score > 0.75 ? 'High Predictability' : 'Natural Variation'}
            </div>
          </div>

          <div className="profile-card">
            <div className="label">Lexical Diversity</div>
            <div className="value">
              {profile.complexity_metrics.lexical_diversity.toFixed(3)}
            </div>
          </div>
        </div>

        <div className="complexity-radar">
          <h4>Complexity Metrics</h4>
          <div className="metrics-list">
            <div className="metric-row">
              <span>Type-Token Ratio:</span>
              <span className="value">{profile.complexity_metrics.type_token_ratio.toFixed(3)}</span>
            </div>
            <div className="metric-row">
              <span>Avg Sentence Length:</span>
              <span className="value">{profile.complexity_metrics.avg_sentence_length.toFixed(1)}</span>
            </div>
            <div className="metric-row">
              <span>Sentence Variance:</span>
              <span className="value">{profile.complexity_metrics.sentence_length_variance.toFixed(1)}</span>
            </div>
            <div className="metric-row">
              <span>Word Length Avg:</span>
              <span className="value">{profile.complexity_metrics.avg_word_length.toFixed(1)}</span>
            </div>
          </div>
        </div>
      </motion.div>
    );
  };

  const renderNarrativeMapping = () => {
    if (!stageData.narrative_mapping) return null;
    const { threads } = stageData.narrative_mapping;

    return (
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="narrative-mapping"
      >
        <div className="mapping-header">
          <Network className="icon" />
          <h3>Narrative Momentum Threads</h3>
        </div>

        <div className="threads-list">
          {threads?.map((thread, idx) => (
            <div key={idx} className="thread-card">
              <div className="thread-header">
                <span className="thread-topic">{thread.topic}</span>
                <span className={`velocity velocity-${thread.velocity > 3 ? 'high' : 'normal'}`}>
                  <TrendingUp size={14} />
                  {thread.velocity.toFixed(1)} msg/hr
                </span>
              </div>
              <div className="thread-stats">
                <div className="stat">
                  <span className="label">Risk:</span>
                  <span className="value">{(thread.riskScore * 100).toFixed(0)}%</span>
                </div>
                <div className="stat">
                  <span className="label">Channels:</span>
                  <span className="value">{thread.channels.length}</span>
                </div>
                <div className="stat">
                  <span className="label">Messages:</span>
                  <span className="value">{thread.messages.length}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </motion.div>
    );
  };

  return (
    <div className="forensics-page">
      {/* Header */}
      <div className="forensics-header">
        <div className="header-content">
          <Brain className="brain-icon" />
          <h1><span style={{ color: '#00f0ff' }}>Neural</span> <span style={{ color: '#e2e8f0' }}>Nexus</span></h1>
          <div className="subtitle">Cognitive Forensics Terminal</div>
        </div>
        <div className={`connection-status ${connectionStatus}`}>
          <div className="status-pulse"></div>
          <span>{connectionStatus.toUpperCase()}</span>
        </div>
      </div>

      <div className="forensics-container">
        {/* Left Panel: Neural Nexus Visualization */}
        <div className="neural-nexus-panel">
          <div className="nexus-canvas-container">
            <canvas
              ref={canvasRef}
              width={300}
              height={300}
              className="nexus-canvas"
            />
            <div className="nexus-label">NEURAL CORE</div>
          </div>

          <div className="stage-indicator">
            <Cpu className="icon" />
            <div className="stage-text">
              {currentStage ? getStageLabel(currentStage) : 'Awaiting Input'}
            </div>
          </div>

          {currentStage && currentStage !== 'complete' && (
            <div className="processing-animation">
              <div className="pulse-rings">
                <div className="ring"></div>
                <div className="ring"></div>
                <div className="ring"></div>
              </div>
            </div>
          )}
        </div>

        {/* Center Panel: Input & Results */}
        <div className="analysis-panel">
          <div className="input-section">
            <textarea
              className="forensic-input"
              placeholder="Enter text for deep forensic analysis..."
              value={analysisText}
              onChange={(e) => setAnalysisText(e.target.value)}
              rows={4}
            />
            <button
              className="analyze-button"
              onClick={handleAnalyze}
              disabled={!analysisText.trim() || connectionStatus !== 'online'}
            >
              <Zap className="icon" />
              Initiate Deep Scan
            </button>
          </div>

          {/* Results Display */}
          <AnimatePresence mode="wait">
            {renderStylometricProfile()}
            {renderNarrativeMapping()}
          </AnimatePresence>

          {finalResults && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="final-verdict"
            >
              <div className="verdict-card">
                <AlertTriangle className="icon" />
                <div className="verdict-content">
                  <div className="verdict-label">Final Assessment</div>
                  <div className="verdict-value">{finalResults.threat?.verdict}</div>
                  <div className="verdict-score">
                    Risk Score: {(finalResults.threat?.risk_score * 100).toFixed(0)}%
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </div>

        {/* Right Panel: Activity Monitor */}
        <div className="activity-panel">
          <div className="panel-header">
            <Activity className="icon" />
            <h3>Neural Activity</h3>
          </div>
          <div className="activity-graph">
            {neuralActivity.map((activity, idx) => (
              <div
                key={idx}
                className="activity-bar"
                style={{
                  height: `${activity * 100}%`,
                  backgroundColor: `rgba(0, 240, 255, ${0.3 + activity * 0.7})`
                }}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export default ForensicsPage;
