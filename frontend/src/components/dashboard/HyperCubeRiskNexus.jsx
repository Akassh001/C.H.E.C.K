import React, { useRef, useEffect } from 'react';
import * as THREE from 'three';
import { theme } from '../../theme';
import GlassCard from '../ui/GlassCard';
import { ShieldAlert } from 'lucide-react';

const HyperCubeRiskNexus = ({ riskLevel = 0 }) => {
  const mountRef = useRef(null);

  useEffect(() => {
    if (!mountRef.current) return;

    // SCENE
    const scene = new THREE.Scene();

    // CAMERA
    const camera = new THREE.PerspectiveCamera(75, 1, 0.1, 1000);
    camera.position.z = 3.5;

    // RENDERER
    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    renderer.setSize(300, 300); // Fixed size for the widget area
    mountRef.current.appendChild(renderer.domElement);

    // GLOWING CUBE (Wireframe)
    const geometry = new THREE.BoxGeometry(1.5, 1.5, 1.5);
    const edges = new THREE.EdgesGeometry(geometry);

    // Core Material
    const material = new THREE.LineBasicMaterial({
      color: 0x00ff00,
      transparent: true,
      opacity: 0.8
    });

    const cube = new THREE.LineSegments(edges, material);
    scene.add(cube);

    // INNER CORE (Sphere)
    const coreGeo = new THREE.IcosahedronGeometry(0.6, 1);
    const coreMat = new THREE.MeshBasicMaterial({
      color: 0x00ff00,
      wireframe: true,
      transparent: true,
      opacity: 0.5
    });
    const core = new THREE.Mesh(coreGeo, coreMat);
    scene.add(core);

    // OUTER SHELL (Larger Cube)
    const shellGeo = new THREE.BoxGeometry(2.2, 2.2, 2.2);
    const shellEdges = new THREE.EdgesGeometry(shellGeo);
    const shellMat = new THREE.LineBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.1
    });
    const shell = new THREE.LineSegments(shellEdges, shellMat);
    scene.add(shell);

    // ANIMATION STATE
    let frameId;
    let time = 0;

    const animate = () => {
      frameId = requestAnimationFrame(animate);
      time += 0.05;

      // DYNAMICS BASED ON RISK
      // Risk 0-100
      // Color: Green -> Amber -> Red
      // Speed: Slow -> Fast -> Glitchy

      let colorHex = 0x4ade80; // Green default
      let speed = 0.005;
      let glitch = false;

      if (riskLevel > 70) {
        colorHex = 0xef4444; // Red
        speed = 0.05;
        glitch = riskLevel > 85;
      } else if (riskLevel > 30) {
        colorHex = 0xfbbf24; // Amber
        speed = 0.02;
      }

      material.color.setHex(colorHex);
      coreMat.color.setHex(colorHex);

      // Rotations
      cube.rotation.x += speed;
      cube.rotation.y += speed;

      core.rotation.x -= speed * 2;
      core.rotation.y -= speed * 2;

      shell.rotation.x += speed * 0.5;
      shell.rotation.z += speed * 0.5;

      // Pulse Effect
      const scale = 1 + Math.sin(time) * 0.1;
      core.scale.set(scale, scale, scale);

      // Glitch Effect (Random Jitter)
      if (glitch && Math.random() > 0.9) {
        cube.position.x = (Math.random() - 0.5) * 0.2;
        cube.position.y = (Math.random() - 0.5) * 0.2;
      } else {
        cube.position.set(0, 0, 0);
      }

      renderer.render(scene, camera);
    };

    animate();

    // RESIZE OBSERVER (Basic)
    const resizeObserver = new ResizeObserver(entries => {
      for (let entry of entries) {
        const { width, height } = entry.contentRect;
        renderer.setSize(width, height);
        camera.aspect = width / height;
        camera.updateProjectionMatrix();
      }
    });
    resizeObserver.observe(mountRef.current);

    return () => {
      cancelAnimationFrame(frameId);
      resizeObserver.disconnect();
      mountRef.current?.removeChild(renderer.domElement);
      geometry.dispose();
      material.dispose();
      coreGeo.dispose();
      coreMat.dispose();
      shellGeo.dispose();
      shellMat.dispose();
      renderer.dispose();
    };
  }, [riskLevel]);

  return (
    <GlassCard title="HYPERCUBE RISK NEXUS" icon={ShieldAlert} className="h-full relative overflow-hidden">
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <div ref={mountRef} className="w-full h-full absolute inset-0 z-0" />

        {/* OVERLAY TEXT */}
        <div className="z-10 text-center mt-32 pointer-events-none">
          <div className="text-5xl font-black tracking-tighter" style={{
            color: riskLevel > 70 ? theme.accent.ember : riskLevel > 30 ? theme.accent.warning : theme.accent.success,
            textShadow: `0 0 20px ${riskLevel > 70 ? theme.accent.ember : riskLevel > 30 ? theme.accent.warning : theme.accent.success}`
          }}>
            {Math.round(riskLevel)}%
          </div>
          <div className="text-xs tracking-[0.5em] text-white/50 mt-2">SYSTEM THREAT LEVEL</div>
        </div>
      </div>
    </GlassCard>
  );
};

export default HyperCubeRiskNexus;
