import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';

// ============================================================================
// QUANTUM TRAFFIC MESH
// ============================================================================
const TrafficMesh = ({ trafficLevel = 0, riskLevel = 0 }) => {
  const mountRef = useRef(null);
  const rendererRef = useRef(null);

  // Ref to store uniforms so we can update them without re-creating material
  const uniformsRef = useRef({
    uTime: { value: 0 },
    uTraffic: { value: 0 },
    uRisk: { value: 0 },
    uColor1: { value: new THREE.Color('#2D2D2D') }, // Charcoal
    uColor2: { value: new THREE.Color('#FF6B35') }, // Pumpkin
  });

  useEffect(() => {
    if (!mountRef.current) return;

    // SCENE SETUP
    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x000000, 0.03); // Deep void fog

    // CAMERA
    const width = mountRef.current.clientWidth || 100;
    const height = mountRef.current.clientHeight || 100;
    const camera = new THREE.PerspectiveCamera(75, width / height, 0.1, 1000);
    camera.position.set(0, 5, 8);
    camera.lookAt(0, 0, 0);

    // RENDERER
    const renderer = new THREE.WebGLRenderer({
      alpha: true,
      antialias: true,
      powerPreference: "high-performance"
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    mountRef.current.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    // ========================================================================
    // SHADER MATERIAL
    // ========================================================================
    const vertexShader = `
      varying vec2 vUv;
      varying float vElevation;
      uniform float uTime;
      uniform float uTraffic;
      
      // Simplex Noise (simplified for brevity)
      vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
      vec2 mod289(vec2 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
      vec3 permute(vec3 x) { return mod289(((x*34.0)+1.0)*x); }
      float snoise(vec2 v) {
        const vec4 C = vec4(0.211324865405187, 0.366025403784439, -0.577350269189626, 0.024390243902439);
        vec2 i  = floor(v + dot(v, C.yy) );
        vec2 x0 = v - i + dot(i, C.xx);
        vec2 i1;
        i1 = (x0.x > x0.y) ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
        vec4 x12 = x0.xyxy + C.xxzz;
        x12.xy -= i1;
        i = mod289(i);
        vec3 p = permute( permute( i.y + vec3(0.0, i1.y, 1.0 )) + i.x + vec3(0.0, i1.x, 1.0 ));
        vec3 m = max(0.5 - vec3(dot(x0,x0), dot(x12.xy,x12.xy), dot(x12.zw,x12.zw)), 0.0);
        m = m*m ;
        m = m*m ;
        vec3 x = 2.0 * fract(p * C.www) - 1.0;
        vec3 h = abs(x) - 0.5;
        vec3 ox = floor(x + 0.5);
        vec3 a0 = x - ox;
        m *= 1.79284291400159 - 0.85373472095314 * ( a0*a0 + h*h );
        vec3 g;
        g.x  = a0.x  * x0.x  + h.x  * x0.y;
        g.yz = a0.yz * x12.xz + h.yz * x12.yw;
        return 130.0 * dot(m, g);
      }

      void main() {
        vUv = uv;
        
        vec3 pos = position;
        
        // Dynamic Waves
        float noiseFreq = 0.5;
        float noiseAmp = 0.8 + (uTraffic * 0.005); // Traffic increases amplitude
        
        float elevation = snoise(vec2(pos.x * noiseFreq + uTime * 0.2, pos.y * noiseFreq + uTime * 0.1)) * noiseAmp;
        
        // Add "Spikes" for traffic activity
        elevation += sin(pos.x * 5.0 + uTime * 2.0) * sin(pos.y * 5.0) * (uTraffic * 0.002);

        pos.z += elevation;
        vElevation = elevation;

        gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
      }
    `;

    const fragmentShader = `
      varying vec2 vUv;
      varying float vElevation;
      uniform float uTime;
      uniform float uRisk;
      uniform vec3 uColor1;
      uniform vec3 uColor2;

      void main() {
        // Grid Pattern
        float gridX = step(0.95, fract(vUv.x * 30.0));
        float gridY = step(0.95, fract(vUv.y * 30.0));
        float grid = max(gridX, gridY);

        // Scanline (Sweeping wave)
        float scanline = step(0.9, sin(vUv.y * 4.0 - uTime * 2.0));
        
        // Color Mixing based on elevation and risk
        vec3 color = mix(uColor1, uColor2, vElevation + 0.5 + (uRisk * 0.5));
        
        // Alpha/Glow
        float alpha = (grid * 0.3) + (scanline * 0.2) + (vElevation * 0.1);
        alpha = clamp(alpha, 0.1, 0.8);

        // Edge fade
        float dist = distance(vUv, vec2(0.5));
        alpha *= (1.0 - smoothstep(0.3, 0.5, dist));

        gl_FragColor = vec4(color, alpha);
      }
    `;

    const material = new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms: uniformsRef.current,
      transparent: true,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    const geometry = new THREE.PlaneGeometry(20, 20, 60, 60);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.rotation.x = -Math.PI / 2.5; // Slight tilt
    scene.add(mesh);

    // ========================================================================
    // DATA PARTICLES (Flowing bits)
    // ========================================================================
    const particleCount = 400;
    const pGeo = new THREE.BufferGeometry();
    const pPos = new Float32Array(particleCount * 3);
    const pSpeed = new Float32Array(particleCount);

    for (let i = 0; i < particleCount; i++) {
      pPos[i * 3] = (Math.random() - 0.5) * 20;     // x
      pPos[i * 3 + 1] = (Math.random() - 0.5) * 5;    // y
      pPos[i * 3 + 2] = (Math.random() - 0.5) * 20;   // z
      pSpeed[i] = 0.05 + Math.random() * 0.1;
    }

    pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));

    const pMat = new THREE.PointsMaterial({
      color: 0x00f5d4, // Cyan/Teal for data
      size: 0.1,
      transparent: true,
      opacity: 0.6,
      blending: THREE.AdditiveBlending
    });

    const particles = new THREE.Points(pGeo, pMat);
    scene.add(particles);

    // ANIMATION LOOP
    let frameId;
    const animate = () => {
      frameId = requestAnimationFrame(animate);

      // Update Uniforms
      uniformsRef.current.uTime.value += 0.01;
      uniformsRef.current.uTraffic.value = THREE.MathUtils.lerp(uniformsRef.current.uTraffic.value, trafficLevel, 0.05);
      uniformsRef.current.uRisk.value = THREE.MathUtils.lerp(uniformsRef.current.uRisk.value, riskLevel, 0.05);

      // Animate Particles (Flow)
      const positions = particles.geometry.attributes.position.array;
      for (let i = 0; i < particleCount; i++) {
        positions[i * 3 + 2] += pSpeed[i] + (trafficLevel * 0.001); // Z-axis flow

        // Reset if too close/far
        if (positions[i * 3 + 2] > 10) {
          positions[i * 3 + 2] = -10;
        }
      }
      particles.geometry.attributes.position.needsUpdate = true;
      particles.rotation.y = uniformsRef.current.uTime.value * 0.05;

      renderer.render(scene, camera);
    };

    animate();

    // RESIZE HANDLING
    const handleResize = () => {
      if (mountRef.current) {
        const w = mountRef.current.clientWidth;
        const h = mountRef.current.clientHeight;
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      }
    };
    window.addEventListener('resize', handleResize);

    return () => {
      cancelAnimationFrame(frameId);
      window.removeEventListener('resize', handleResize);
      if (mountRef.current && renderer.domElement) {
        mountRef.current.removeChild(renderer.domElement);
      }
      geometry.dispose();
      material.dispose();
      pGeo.dispose();
      pMat.dispose();
      renderer.dispose();
    };
  }, []); // Run once on mount, uniforms handle updates

  // Effect to update refs when props change
  useEffect(() => {
    // This effect just ensures the refs are updated for the loop to pick up
    // The loop uses uniformsRef.current directly
  }, [trafficLevel, riskLevel]);

  return (
    <div
      ref={mountRef}
      style={{
        width: '100%',
        height: '100%',
        overflow: 'hidden',
        borderRadius: '16px',
        background: 'radial-gradient(circle at center, #1a1a1a 0%, #000000 100%)' // Void fallback
      }}
    />
  );
};

export default React.memo(TrafficMesh);
