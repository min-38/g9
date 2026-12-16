"use client";

import { Suspense, useRef, type RefObject } from "react";
import { Canvas } from "@react-three/fiber";
import { Vector3 } from "three";
import type { MessageKey } from "@/i18n";
import {
  CLUB,
  DUST_LOW,
  PLACEMENTS,
  PROP_PLACEMENTS,
  SMOKE_LOW,
  SPAWN,
} from "@g9/shared";
import Terrain from "./terrain/Terrain";
import { Model } from "./models/Model";
import Player from "./player/Player";
import Sky from "./Sky";
import ThirdPersonCamera from "./camera/ThirdPersonCamera";
import RenderCap from "./RenderCap";
import { quality } from "./quality";
import { useLowQuality } from "./ui/store";

/** 클럽 채움광. 문서에 값 없음, 스크린샷으로 맞춤. 허브 채움광(17cd, 바닥 위 2.3m)과 비슷한 바닥 밝기 */
const CLUB_FILL = { height: 4.4, color: "#b9a2ff", intensity: 40, distance: 9 };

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
  // 저사양 모드: 그림자를 끄고 연기·먼지 입자를 줄임. 해상도는 RenderCap, 위성 수는 Sky
  const low = useLowQuality();
  return (
    <Canvas
      shadows={!low}
      frameloop="never"
      dpr={[1, quality.maxDpr]}
      camera={{ position: [SPAWN.x, 5, SPAWN.z + 9], fov: 50, far: 2000 }}
    >
      <RenderCap />
      <Sky />
      <Suspense fallback={null}>
        <Terrain />
        {/* 클럽 실내 채움광. GLB에는 좁은 무빙라이트뿐이라 벽·바닥·캐릭터가 거의 검게 보임. 밖으로 새지 않게 범위를 외피 근처까지로 */}
        <pointLight
          position={[CLUB.x, CLUB_FILL.height, CLUB.z]}
          color={CLUB_FILL.color}
          intensity={CLUB_FILL.intensity}
          distance={CLUB_FILL.distance}
        />
        {PLACEMENTS.map((p, i) => (
          <Model
            key={i}
            name={p.model}
            position={[p.x, "y" in p ? p.y : 0, p.z]}
            rotationY={p.rotationY}
          />
        ))}
        {PROP_PLACEMENTS.map((p, i) => (
          <Model
            key={`prop-${i}`}
            name={p.model}
            castShadow={p.room === "outside"}
            position={[p.x, p.y, p.z]}
            rotationY={p.rotationY}
          />
        ))}
        <Player
          followRef={follow}
          onOutsideChange={onOutsideChange}
          onHintChange={onHintChange}
          debugRef={debugRef}
          smokeConfig={low ? SMOKE_LOW : undefined}
          dustConfig={low ? DUST_LOW : undefined}
        />
        <ThirdPersonCamera followRef={follow} />
      </Suspense>
    </Canvas>
  );
}
