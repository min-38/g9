"use client";

import { Suspense } from "react";
import { Canvas } from "@react-three/fiber";
import Terrain from "./terrain/Terrain";
import DevOrbitControls from "./DevOrbitControls";

export default function Scene() {
  return (
    <Canvas camera={{ position: [0, 140, 260], fov: 50, far: 2000 }}>
      <color attach="background" args={["#000"]} />
      <ambientLight intensity={0.15} />
      {/* 낮은 각도의 햇빛이라 기복이 드러남. 실제 태양은 G9-4·MVP 3 */}
      <directionalLight position={[-200, 60, -80]} intensity={2.5} />
      <Suspense fallback={null}>
        <Terrain />
      </Suspense>
      <DevOrbitControls />
    </Canvas>
  );
}
