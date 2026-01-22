import React, { useRef, useEffect } from 'react';

// ============================================================================
// SHOOTING STARS BACKGROUND
// A performant canvas-based animated background with:
// - Shooting stars that travel across the screen
// - Subtle floating particles
// - Gradient nebula clouds
// ============================================================================

const ShootingStars = () => {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    let animationFrameId;
    let stars = [];
    let particles = [];

    // Resize handler
    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    // Star class
    class Star {
      constructor() {
        this.reset();
      }

      reset() {
        this.x = Math.random() * canvas.width;
        this.y = Math.random() * canvas.height * 0.5; // Start in top half
        this.length = Math.random() * 80 + 40;
        this.speed = Math.random() * 8 + 4;
        this.opacity = Math.random() * 0.6 + 0.4;
        this.trail = [];
        this.active = false;
        this.delay = Math.random() * 300;
        this.counter = 0;
      }

      update() {
        if (this.counter < this.delay) {
          this.counter++;
          return;
        }
        this.active = true;

        // Store trail
        this.trail.unshift({ x: this.x, y: this.y });
        if (this.trail.length > 20) this.trail.pop();

        // Move diagonally
        this.x += this.speed * 1.5;
        this.y += this.speed;

        // Reset if off screen
        if (this.x > canvas.width + 100 || this.y > canvas.height + 100) {
          this.reset();
        }
      }

      draw() {
        if (!this.active) return;

        // Draw trail with gradient
        ctx.beginPath();
        ctx.moveTo(this.x, this.y);

        for (let i = 0; i < this.trail.length; i++) {
          const point = this.trail[i];
          const alpha = (1 - i / this.trail.length) * this.opacity;
          ctx.lineTo(point.x, point.y);
        }

        const gradient = ctx.createLinearGradient(
          this.x, this.y,
          this.trail[this.trail.length - 1]?.x || this.x,
          this.trail[this.trail.length - 1]?.y || this.y
        );
        gradient.addColorStop(0, `rgba(0, 245, 212, ${this.opacity})`);
        gradient.addColorStop(0.5, `rgba(99, 102, 241, ${this.opacity * 0.5})`);
        gradient.addColorStop(1, 'rgba(0, 245, 212, 0)');

        ctx.strokeStyle = gradient;
        ctx.lineWidth = 2;
        ctx.lineCap = 'round';
        ctx.stroke();

        // Draw head glow
        ctx.beginPath();
        ctx.arc(this.x, this.y, 3, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255, 255, 255, ${this.opacity})`;
        ctx.fill();
      }
    }

    // Particle class (floating dust)
    class Particle {
      constructor() {
        this.x = Math.random() * canvas.width;
        this.y = Math.random() * canvas.height;
        this.size = Math.random() * 1.5 + 0.5;
        this.speedX = (Math.random() - 0.5) * 0.3;
        this.speedY = (Math.random() - 0.5) * 0.3;
        this.opacity = Math.random() * 0.5 + 0.1;
        this.pulse = Math.random() * Math.PI * 2;
      }

      update() {
        this.x += this.speedX;
        this.y += this.speedY;
        this.pulse += 0.02;

        // Wrap around
        if (this.x < 0) this.x = canvas.width;
        if (this.x > canvas.width) this.x = 0;
        if (this.y < 0) this.y = canvas.height;
        if (this.y > canvas.height) this.y = 0;
      }

      draw() {
        const pulsedOpacity = this.opacity * (0.5 + Math.sin(this.pulse) * 0.5);
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(165, 243, 252, ${pulsedOpacity})`;
        ctx.fill();
      }
    }

    // Initialize
    for (let i = 0; i < 5; i++) stars.push(new Star());
    for (let i = 0; i < 50; i++) particles.push(new Particle());

    // Draw nebula gradient
    const drawNebula = () => {
      // Top-left aurora
      const grad1 = ctx.createRadialGradient(
        canvas.width * 0.1, canvas.height * 0.1, 0,
        canvas.width * 0.1, canvas.height * 0.1, canvas.width * 0.4
      );
      grad1.addColorStop(0, 'rgba(0, 245, 212, 0.03)');
      grad1.addColorStop(1, 'transparent');
      ctx.fillStyle = grad1;
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Bottom-right nebula
      const grad2 = ctx.createRadialGradient(
        canvas.width * 0.9, canvas.height * 0.9, 0,
        canvas.width * 0.9, canvas.height * 0.9, canvas.width * 0.5
      );
      grad2.addColorStop(0, 'rgba(99, 102, 241, 0.02)');
      grad2.addColorStop(1, 'transparent');
      ctx.fillStyle = grad2;
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Center subtle glow
      const grad3 = ctx.createRadialGradient(
        canvas.width * 0.5, canvas.height * 0.4, 0,
        canvas.width * 0.5, canvas.height * 0.4, canvas.width * 0.3
      );
      grad3.addColorStop(0, 'rgba(251, 113, 133, 0.015)');
      grad3.addColorStop(1, 'transparent');
      ctx.fillStyle = grad3;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    };

    // Animation loop
    const animate = () => {
      ctx.fillStyle = '#04080f';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      drawNebula();

      particles.forEach(p => {
        p.update();
        p.draw();
      });

      stars.forEach(s => {
        s.update();
        s.draw();
      });

      animationFrameId = requestAnimationFrame(animate);
    };

    animate();

    return () => {
      window.removeEventListener('resize', resize);
      cancelAnimationFrame(animationFrameId);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        width: '100%',
        height: '100%',
        pointerEvents: 'none',
        zIndex: 0,
      }}
    />
  );
};

export default ShootingStars;
