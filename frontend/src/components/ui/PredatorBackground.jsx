import React, { useEffect, useRef } from 'react';

const PredatorBackground = () => {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    // Predator/Alien glyphs
    const glyphs = '▖▗▘▙▚▛▜▝▞▟░▒▓█▀▄▌▐│┃┄┅┆‐‒―¦│┤╡╢╖╕╣║╗╝╜╛┐└┴┬├─┼╞╟╚╔╩╦╠═╬╧╨╤╥╙╘╒╓╫╪┘┌█▄▀■';
    const columns = Math.floor(width / 20);
    const drops = new Array(columns).fill(1);

    const draw = () => {
      // Semi-transparent black refresh for trail effect
      ctx.fillStyle = 'rgba(10, 10, 26, 0.1)';
      ctx.fillRect(0, 0, width, height);

      ctx.fillStyle = '#0f0'; // Base green for logic override
      ctx.font = '15px monospace';

      for (let i = 0; i < drops.length; i++) {
        // Randomize color slightly for "organic" tech feel (Blues/Purples/Cyans for Analysis Lab)
        const hue = Math.random() > 0.9 ? 300 : Math.random() > 0.5 ? 200 : 180;
        ctx.fillStyle = `hsl(${hue}, 100%, 50%)`;

        const text = glyphs[Math.floor(Math.random() * glyphs.length)];
        ctx.fillText(text, i * 20, drops[i] * 20);

        if (drops[i] * 20 > height && Math.random() > 0.975) {
          drops[i] = 0;
        }
        drops[i]++;
      }
    };

    const interval = setInterval(draw, 50);

    const handleResize = () => {
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    }
    window.addEventListener('resize', handleResize);

    return () => {
      clearInterval(interval);
      window.removeEventListener('resize', handleResize);
    }
  }, []);

  return (
    <div style={{
      position: 'fixed',
      top: 0,
      left: 0,
      width: '100%',
      height: '100%',
      zIndex: 0,
      pointerEvents: 'none',
      background: '#050510'
    }}>
      <canvas ref={canvasRef} style={{ display: 'block', opacity: 0.3 }} />

      {/* Scanlines Overlay */}
      <div style={{
        position: 'absolute',
        top: 0, left: 0, width: '100%', height: '100%',
        background: 'linear-gradient(rgba(18, 16, 16, 0) 50%, rgba(0, 0, 0, 0.25) 50%), linear-gradient(90deg, rgba(255, 0, 0, 0.06), rgba(0, 255, 0, 0.02), rgba(0, 0, 255, 0.06))',
        backgroundSize: '100% 2px, 3px 100%',
        pointerEvents: 'none',
        zIndex: 1
      }} />

      {/* Vignette / Heatmap Glow */}
      <div style={{
        position: 'absolute',
        top: 0, left: 0, width: '100%', height: '100%',
        background: 'radial-gradient(circle, transparent 50%, rgba(0,0,0,0.8) 100%)',
        zIndex: 2
      }} />
    </div>
  );
};

export default PredatorBackground;
