import React, { useState, useEffect } from 'react';
import client from '../api/client';
import { CheckCircle, XCircle, Brain, Target } from 'lucide-react';

const TrainingPage = () => {
  const [scans, setScans] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchScans();
  }, []);

  const fetchScans = async () => {
    try {
      const res = await client.get('/recent'); // Uses existing endpoint
      setScans(res.data);
    } catch (err) {
      console.error("Failed to fetch scans", err);
    } finally {
      setLoading(false);
    }
  };

  const handleFeedback = async (id, isCorrect) => {
    try {
      await client.post('/feedback', {
        id,
        correct: isCorrect,
        correction: isCorrect ? 'Verified by Analyst' : 'User flagged as incorrect'
      });
      // Remove from list or mark as reviewed
      setScans(scans.map(s => s.id === id ? { ...s, reviewed: true, correct: isCorrect } : s));
    } catch (e) {
      alert("Failed to submit feedback");
    }
  };

  return (
    <div style={{ padding: '32px', paddingTop: '100px', color: 'white', fontFamily: "'Inter', sans-serif", minHeight: '100vh', backgroundColor: '#050510' }}>
      <header style={{ marginBottom: '40px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <h1 style={{ fontSize: '2rem', fontWeight: 'bold', fontFamily: "'Orbitron', sans-serif", display: 'flex', alignItems: 'center', gap: '12px', color: '#f472b6' }}>
            <Brain size={36} />
            Neural Training
          </h1>
          <p style={{ color: '#9ca3af' }}>Review AI verdicts to reinforce the learning model.</p>
        </div>
        <div style={{ background: 'rgba(255,255,255,0.05)', padding: '10px 20px', borderRadius: '12px' }}>
          <span style={{ color: '#f472b6', fontWeight: 'bold' }}>{scans.filter(s => !s.reviewed).length}</span> PENDING REVIEW
        </div>
      </header>

      {loading ? (
        <div>Loading training set...</div>
      ) : (
        <div style={{ display: 'grid', gap: '16px' }}>
          {scans.map(scan => (
            <div key={scan.id} style={{
              background: 'rgba(15, 23, 42, 0.6)',
              border: '1px solid rgba(255,255,255,0.05)',
              borderRadius: '16px',
              padding: '24px',
              display: 'flex',
              alignItems: 'center',
              gap: '24px',
              opacity: scan.reviewed ? 0.5 : 1,
              transition: 'all 0.3s'
            }}>
              <div style={{ flex: 1 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '8px' }}>
                  <span style={{
                    padding: '4px 12px', borderRadius: '20px', fontSize: '0.75rem', fontWeight: 'bold',
                    background: scan.verdict.includes('SAFE') ? 'rgba(34, 197, 94, 0.2)' : 'rgba(239, 68, 68, 0.2)',
                    color: scan.verdict.includes('SAFE') ? '#4ade80' : '#f87171'
                  }}>
                    {scan.verdict}
                  </span>
                  <span style={{ color: '#6b7280', fontSize: '0.8rem', fontFamily: 'monospace' }}>
                    ID: {scan.id} | SCORE: {(scan.risk_score * 100).toFixed(0)}%
                  </span>
                </div>
                <p style={{ color: '#e2e8f0', fontSize: '0.95rem', lineHeight: '1.5' }}>
                  {scan.message.substring(0, 200)}
                </p>
              </div>

              {!scan.reviewed ? (
                <div style={{ display: 'flex', gap: '12px' }}>
                  <button
                    onClick={() => handleFeedback(scan.id, true)}
                    style={{
                      background: 'rgba(34, 197, 94, 0.1)', color: '#4ade80', border: '1px solid rgba(34, 197, 94, 0.3)',
                      padding: '12px', borderRadius: '8px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '8px'
                    }}
                  >
                    <CheckCircle size={20} /> VERIFY
                  </button>
                  <button
                    onClick={() => handleFeedback(scan.id, false)}
                    style={{
                      background: 'rgba(239, 68, 68, 0.1)', color: '#f87171', border: '1px solid rgba(239, 68, 68, 0.3)',
                      padding: '12px', borderRadius: '8px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '8px'
                    }}
                  >
                    <XCircle size={20} /> REJECT
                  </button>
                </div>
              ) : (
                <div style={{ color: scan.correct ? '#4ade80' : '#f87171', fontWeight: 'bold', fontSize: '0.9rem' }}>
                  {scan.correct ? 'VERIFIED' : 'REJECTED'}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default TrainingPage;
