import React, { useEffect, useState } from 'react';
import { theme } from '../../theme';
import GlassCard from '../ui/GlassCard';
import { PieChart, List, Globe } from 'lucide-react';
import client from '../../api/client';

const SourceBreakdownChart = () => {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const res = await client.get('/analytics/source-breakdown');
        setData(res.data);
      } catch (err) {
        console.error("Failed to fetch source breakdown:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
    const interval = setInterval(fetchData, 30000);
    return () => clearInterval(interval);
  }, []);

  const getSourceColor = (source) => {
    switch (source) {
      case 'TELEGRAM': return '#2AABEE'; // Telegram Blue
      case 'DISCORD': return '#5865F2';  // Discord Blurple
      case 'REDDIT': return '#FF4500';   // Reddit Orange
      case 'BLUESKY': return '#0560FF';  // Bluesky Blue
      case 'WEB-MANUAL': return theme.accent.mimosa;
      default: return theme.text.muted;
    }
  };

  return (
    <GlassCard title="THREAT SOURCE DISTRIBUTION" icon={Globe} accentColor={theme.accent.cyan} style={{ height: '100%' }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', height: '100%' }}>

        {loading ? (
          <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', color: theme.text.muted, fontSize: '0.8rem' }}>
            LOADING SOURCE DATA...
          </div>
        ) : data.length === 0 ? (
          <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', color: theme.text.muted, fontSize: '0.8rem' }}>
            NO DATA AVAILABLE
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {data.map((item, i) => (
              <div key={i} style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.75rem', fontWeight: 600, color: theme.text.bright }}>
                  <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <div style={{ width: 8, height: 8, borderRadius: '2px', background: getSourceColor(item.source) }} />
                    {item.source}
                  </span>
                  <span>{item.percent}%</span>
                </div>

                {/* Progress Bar */}
                <div style={{ width: '100%', height: '6px', background: 'rgba(255,255,255,0.05)', borderRadius: '3px', overflow: 'hidden' }}>
                  <div style={{
                    width: `${item.percent}%`,
                    height: '100%',
                    background: getSourceColor(item.source),
                    boxShadow: `0 0 10px ${getSourceColor(item.source)}`,
                    transition: 'width 1s ease-out'
                  }} />
                </div>

                <div style={{ textAlign: 'right', fontSize: '0.65rem', color: theme.text.muted }}>
                  {item.count} THREATS DETECTED
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </GlassCard>
  );
};

export default SourceBreakdownChart;
