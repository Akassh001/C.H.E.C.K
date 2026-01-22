import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';

const NeuralBackground = () => {
  const mountRef = useRef(null);

  useEffect(() => {
    if (!mountRef.current) return;

    // SCENE
    const scene = new THREE.Scene();
    // No background color - we want it transparent to overlay on the dark CSS gradient
    // or we can set a very deep void color.
    // scene.background = new THREE.Color(0x050505); 

    // CAMERA
    const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
    camera.position.z = 20;

    // RENDERER
    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    mountRef.current.appendChild(renderer.domElement);

    // PARTICLES
    const particleCount = 200;
    const geometry = new THREE.BufferGeometry();
    const positions = new Float32Array(particleCount * 3);
    const velocities = [];

    for (let i = 0; i < particleCount; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 50;     // x
      positions[i * 3 + 1] = (Math.random() - 0.5) * 50; // y
      positions[i * 3 + 2] = (Math.random() - 0.5) * 50; // z

      velocities.push({
        x: (Math.random() - 0.5) * 0.05,
        y: (Math.random() - 0.5) * 0.05,
        z: (Math.random() - 0.5) * 0.02
      });
    }

    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));

    // MATERIAL
    const material = new THREE.PointsMaterial({
      color: 0x00f5d4, // Cyan/Teal
      size: 0.2,
      transparent: true,
      opacity: 0.8,
      blending: THREE.AdditiveBlending
    });

    const particles = new THREE.Points(geometry, material);
    scene.add(particles);

    // LINES (Connections)
    const lineMaterial = new THREE.LineBasicMaterial({
      color: 0x4dabf7, // Blue-ish
      transparent: true,
      opacity: 0.15
    });

    // We'll update lines dynamically
    const linesGeometry = new THREE.BufferGeometry();
    const lines = new THREE.LineSegments(linesGeometry, lineMaterial);
    scene.add(lines);

    // MOUSE INTERACTION
    const mouse = new THREE.Vector2();
    const target = new THREE.Vector2();
    const windowHalfX = window.innerWidth / 2;
    const windowHalfY = window.innerHeight / 2;

    const onMouseMove = (event) => {
      mouse.x = (event.clientX - windowHalfX) * 0.05;
      mouse.y = (event.clientY - windowHalfY) * 0.05;
    };
    window.addEventListener('mousemove', onMouseMove);

    // RESIZE
    const onResize = () => {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    };
    window.addEventListener('resize', onResize);

    // ANIMATION LOOP
    let frameId;
    const animate = () => {
      frameId = requestAnimationFrame(animate);

      // Gentle camera float
      target.x = mouse.x * 0.1;
      target.y = mouse.y * 0.1;
      camera.position.x += (target.x - camera.position.x) * 0.05;
      camera.position.y += (-target.y - camera.position.y) * 0.05;
      camera.lookAt(scene.position);

      // Update Particles
      const posAttribute = geometry.attributes.position;
      const currentPositions = posAttribute.array;

      // Arrays for line connections
      const linePositions = [];

      for (let i = 0; i < particleCount; i++) {
        // Move
        currentPositions[i * 3] += velocities[i].x;
        currentPositions[i * 3 + 1] += velocities[i].y;
        currentPositions[i * 3 + 2] += velocities[i].z;

        // Bounce off boundaries (soft limit)
        if (Math.abs(currentPositions[i * 3]) > 25) velocities[i].x *= -1;
        if (Math.abs(currentPositions[i * 3 + 1]) > 25) velocities[i].y *= -1;
        if (Math.abs(currentPositions[i * 3 + 2]) > 25) velocities[i].z *= -1;

        // Check connections
        // Optimization: only check nearby particles? 
        // For 200 particles, nested loop is 40,000 checks. Doable in JS per frame? 
        // Maybe limit connection distance strictly.

        for (let j = i + 1; j < particleCount; j++) {
          const distSq =
            Math.pow(currentPositions[i * 3] - currentPositions[j * 3], 2) +
            Math.pow(currentPositions[i * 3 + 1] - currentPositions[j * 3 + 1], 2) +
            Math.pow(currentPositions[i * 3 + 2] - currentPositions[j * 3 + 2], 2);

          if (distSq < 25) { // distance < 5
            linePositions.push(
              currentPositions[i * 3], currentPositions[i * 3 + 1], currentPositions[i * 3 + 2],
              currentPositions[j * 3], currentPositions[j * 3 + 1], currentPositions[j * 3 + 2]
            );
          }
        }
      }

      posAttribute.needsUpdate = true;

      // Update Lines
      linesGeometry.setAttribute('position', new THREE.Float32BufferAttribute(linePositions, 3));

      renderer.render(scene, camera);
    };

    animate();

    return () => {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('resize', onResize);
      cancelAnimationFrame(frameId);
      mountRef.current?.removeChild(renderer.domElement);
      geometry.dispose();
      material.dispose();
      linesGeometry.dispose();
      lineMaterial.dispose();
      renderer.dispose();
    };
  }, []);

  return (
    <div
      ref={mountRef}
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        width: '100%',
        height: '100%',
        zIndex: 0, // Behind everything
        pointerEvents: 'none' // Let clicks pass through
      }}
    />
  );
};

export default NeuralBackground;
