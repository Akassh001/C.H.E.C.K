import React, { useState, useEffect } from 'react';
import { theme } from '../../theme';

const ClockWidget = () => {
  const [time, setTime] = useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  return (
    <div style={{ textAlign: 'right' }}>
      <div style={{ border: '1px solid rgba(255,255,255,0.2)', padding: '4px 12px', borderRadius: '4px', display: 'inline-block', marginBottom: '8px' }}>
        <span style={{ fontSize: '0.6rem', color: theme.text.dim, letterSpacing: '0.1em' }}>DIAGNOSTIC TIME</span>
      </div>
      <div style={{ fontSize: '2rem', fontFamily: "'JetBrains Mono', monospace", color: theme.text.bright }}>
        {time.toLocaleTimeString('en-US', { hour12: false })}
      </div>
    </div>
  );
};

export default React.memo(ClockWidget);
