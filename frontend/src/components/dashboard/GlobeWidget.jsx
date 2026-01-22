import React, { useEffect, useState, useRef } from 'react';
import Globe from 'react-globe.gl';

const GlobeWidget = () => {
  const globeEl = useRef();
  const [hexdata, setHexdata] = useState([]);

  useEffect(() => {
    // Generate fake threat data
    const N = 20;
    const data = [...Array(N).keys()].map(() => ({
      lat: (Math.random() - 0.5) * 180,
      lng: (Math.random() - 0.5) * 360,
      val: Math.random()
    }));
    setHexdata(data);

    // Auto-rotate
    if (globeEl.current) {
      globeEl.current.controls().autoRotate = true;
      globeEl.current.controls().autoRotateSpeed = 1.0;
      globeEl.current.pointOfView({ altitude: 2.5 });
    }
  }, []);

  return (
    <div className="w-full h-full relative rounded-xl overflow-hidden bg-black/40 border border-white/5">
      <div className="absolute top-4 left-4 z-10 text-xs font-mono text-blue-400 font-bold tracking-widest">
        GLOBAL_THREAT_MAP
      </div>
      <Globe
        ref={globeEl}
        width={400} // Approximate widget width
        height={300}
        backgroundColor="rgba(0,0,0,0)"
        globeImageUrl="//unpkg.com/three-globe/example/img/earth-dark.jpg"
        hexBinPointsData={hexdata}
        hexBinPointWeight="val"
        hexBinResolution={4}
        hexTopColor={d => (d.sumWeight > 0.5 ? 'red' : 'cyan')}
        hexSideColor={() => 'rgba(0,0,0,0.5)'}
        hexBinMerge={true}
        enablePointerInteraction={false} // Static viz
      />
    </div>
  );
};

export default GlobeWidget;
