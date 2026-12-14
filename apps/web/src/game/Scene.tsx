"use client";

import { Suspense } from "react";
import { Canvas } from "@react-three/fiber";
import { PLACEMENTS, SPAWN, getSurfaceHeight } from "@g9/shared";
import Terrain from "./terrain/Terrain";
import { useHeightmap } from "./terrain/useHeightmap";
import { Model } from "./models/Model";
import Sky from "./Sky";
import DevOrbitControls from "./DevOrbitControls";

/** 첫 접속 스폰(착륙장) 위에 선 캐릭터. 이동은 G9-5 */
function Astronaut() {
  const hm = useHeightmap();
  return (
    <Model
      name="astronaut"
      position={[SPAWN.x, getSurfaceHeight(hm, SPAWN.x, SPAWN.z), SPAWN.z]}
    />
  );
}

export default function Scene() {
  return (
    <Canvas shadows camera={{ position: [30, 25, 45], fov: 50, far: 2000 }}>
      <Sky />
      <Suspense fallback={null}>
        <Terrain />
        {PLACEMENTS.map((p, i) => (
          <Model
            key={i}
            name={p.model}
            position={[p.x, 0, p.z]}
            rotationY={p.rotationY}
          />
        ))}
        <Astronaut />
      </Suspense>
      <DevOrbitControls />
    </Canvas>
  );
}
