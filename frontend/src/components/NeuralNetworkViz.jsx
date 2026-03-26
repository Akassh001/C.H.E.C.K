import React, { useMemo, useRef, useEffect } from 'react';
import ForceGraph3D from 'react-force-graph-3d';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass';
import { theme } from '../theme';

const NeuralNetworkViz = ({ active = true, riskScore = 0 }) => {
  const fgRef = useRef();

  // Generate dynamic mock data
  const data = useMemo(() => {
    const nodes = [];
    const links = [];
    const layers = 5;
    const nodesPerLayer = 8;

    // Create layered nodes
    for (let l = 0; l < layers; l++) {
      for (let i = 0; i < nodesPerLayer; i++) {
        const id = `l${l}-n${i}`;
        nodes.push({
          id,
          group: l,
          val: l === 0 || l === layers - 1 ? 2 : 1, // Input/Output larger
          color: l === 0 ? theme.accent.teal : l === layers - 1 ? (riskScore > 0.5 ? theme.accent.ember : theme.accent.success) : theme.accent.mimosa
        });
      }
    }

    // Connect layers
    for (let l = 0; l < layers - 1; l++) {
      for (let i = 0; i < nodesPerLayer; i++) {
        // Random connections to next layer
        const source = `l${l}-n${i}`;
        const numLinks = Math.floor(Math.random() * 3) + 1;
        for (let k = 0; k < numLinks; k++) {
          const targetIndex = Math.floor(Math.random() * nodesPerLayer);
          links.push({
            source,
            target: `l${l + 1}-n${targetIndex}`,
            value: Math.random()
          });
        }
      }
    }

    return { nodes, links };
  }, [riskScore]);

  // Add bloom effect
  useEffect(() => {
    if (fgRef.current) {
      const bloomPass = new UnrealBloomPass();
      bloomPass.strength = 1.5;
      bloomPass.radius = 0.4;
      bloomPass.threshold = 0.1;
      fgRef.current.postProcessingComposer().addPass(bloomPass);
    }
  }, []);

  return (
    <div className="w-full h-full absolute inset-0">
      <ForceGraph3D
        ref={fgRef}
        graphData={data}
        nodeLabel="id"
        nodeColor={node => node.color}
        nodeRelSize={4}
        linkWidth={link => active ? 2 : 0.5}
        linkColor={() => `${theme.accent.teal}33`}
        linkDirectionalParticles={active ? 4 : 0}
        linkDirectionalParticleSpeed={d => d.value * 0.01}
        backgroundColor="rgba(0,0,0,0)"
        showNavInfo={false}
        enableZoom={false} // Keep it as a background element mostly
        enableNodeDrag={false}
        // Auto-rotate
        onEngineTick={() => {
          if (fgRef.current) {
            fgRef.current.cameraPosition({
              x: 200 * Math.sin(Date.now() / 5000),
              z: 200 * Math.cos(Date.now() / 5000)
            });
          }
        }}
      />
    </div>
  );
};

export default NeuralNetworkViz;
