"use client";

import { Suspense, useRef, type RefObject } from "react";
import { Canvas } from "@react-three/fiber";
import { Vector3 } from "three";
import type { MessageKey } from "@/i18n";
import { PLACEMENTS, PROP_PLACEMENTS, SPAWN } from "@g9/shared";
import Terrain from "./terrain/Terrain";
import { Model } from "./models/Model";
import Player from "./player/Player";
import Sky from "./Sky";
import ThirdPersonCamera from "./camera/ThirdPersonCamera";

interface Props {
  onOutsideChange: (outside: boolean) => void;
  onHintChange: (hint: MessageKey | null) => void;
  debugRef?: RefObject<HTMLPreElement | null>;
}

export default function Scene({
  onOutsideChange,
  onHintChange,
  debugRef,
}: Props) {
  const follow = useRef(new Vector3(SPAWN.x, 0, SPAWN.z));
  return (
    <Canvas
      shadows
      camera={{ position: [SPAWN.x, 5, SPAWN.z + 9], fov: 50, far: 2000 }}
    >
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
        {PROP_PLACEMENTS.map((p, i) => (
          <Model
            key={`prop-${i}`}
            name={p.model}
            position={[p.x, p.y, p.z]}
            rotationY={p.rotationY}
          />
        ))}
        <Player
          followRef={follow}
          onOutsideChange={onOutsideChange}
          onHintChange={onHintChange}
          debugRef={debugRef}
        />
        <ThirdPersonCamera followRef={follow} />
      </Suspense>
    </Canvas>
  );
}
