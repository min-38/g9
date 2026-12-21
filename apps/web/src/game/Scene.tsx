"use client";

import { Suspense, useRef, type ReactNode, type RefObject } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { Vector3, type Group } from "three";
import type { MessageKey } from "@/i18n";
import {
  CLUB,
  DUST_LOW,
  PLACEMENTS,
  PROP_PLACEMENTS,
  SMOKE_LOW,
  clubDoor,
  sealedInClub,
} from "@g9/shared";
import Terrain from "./terrain/Terrain";
import { Model } from "./models/Model";
import Player from "./player/Player";
import Sky from "./Sky";
import ThirdPersonCamera from "./camera/ThirdPersonCamera";
import GuideLights from "./onboarding/GuideLights";
import { landerDrop } from "./onboarding/landing";
import { START, onboarding } from "./onboarding/runtime";
import RenderCap from "./RenderCap";
import { quality } from "./quality";
import { useLowQuality } from "./ui/store";

/** 클럽 채움광. 문서에 값 없음, 스크린샷으로 맞춤. 허브 채움광(17cd, 바닥 위 2.3m)과 비슷한 바닥 밝기 */
const CLUB_FILL = { height: 4.4, color: "#b9a2ff", intensity: 40, distance: 9 };

/** 클럽 모델인지. 실내 중 클럽만 창이 없어 문이 닫히면 밖이 보이지 않음 */
const isClub = (p: (typeof PLACEMENTS)[number]) => p.model === "club_outdoor";

/** 카메라가 문이 닫힌 클럽 안에 있으면 children을 그리지 않음. 숨긴 것은 그림자 패스에서도 빠짐(G9-60) */
function Outdoors({ children }: { children: ReactNode }) {
  const group = useRef<Group>(null);
  useFrame(({ camera }) => {
    const p = camera.position;
    if (group.current)
      group.current.visible = !sealedInClub(
        p.x - CLUB.x,
        p.y,
        p.z - CLUB.z,
        clubDoor.open,
      );
  });
  return <group ref={group}>{children}</group>;
}

type Placement = (typeof PLACEMENTS)[number];

/** 착륙선. 착륙 연출 동안 위에서 내려오고(G9-33) 그 뒤로는 착륙장 위에 그대로 */
function Lander({ p }: { p: Extract<Placement, { model: "lander" }> }) {
  const group = useRef<Group>(null);
  useFrame(() => {
    const ob = onboarding.state;
    if (group.current)
      group.current.position.y = ob.phase === "landing" ? landerDrop(ob.t) : 0;
  });
  return (
    <group ref={group}>
      <Model
        name={p.model}
        position={[p.x, p.y, p.z]}
        rotationY={p.rotationY}
      />
    </group>
  );
}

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
  const follow = useRef(new Vector3(START.x, 0, START.z));
  // 저사양 모드: 그림자를 끄고 연기·먼지 입자를 줄임. 해상도는 RenderCap, 위성 수는 Sky
  const low = useLowQuality();
  return (
    <Canvas
      // true는 R3F가 PCFSoftShadowMap을 골라 three가 PCFShadowMap으로 바꾸며 경고함(G9-66). 실제로 그리는 방식을 그대로 지정
      shadows={low ? false : "percentage"}
      frameloop="never"
      dpr={[1, quality.maxDpr]}
      camera={{ position: [START.x, 5, START.z + 9], fov: 50, far: 2000 }}
    >
      <RenderCap />
      <Sky />
      <Suspense fallback={null}>
        {/* 클럽 실내 채움광. GLB에는 좁은 무빙라이트뿐이라 벽·바닥·캐릭터가 거의 검게 보임. 밖으로 새지 않게 범위를 외피 근처까지로 */}
        <pointLight
          position={[CLUB.x, CLUB_FILL.height, CLUB.z]}
          color={CLUB_FILL.color}
          intensity={CLUB_FILL.intensity}
          distance={CLUB_FILL.distance}
        />
        {PLACEMENTS.filter(isClub).map((p, i) => (
          <Model
            key={i}
            name={p.model}
            position={[p.x, 0, p.z]}
            rotationY={p.rotationY}
          />
        ))}
        <Outdoors>
          <Terrain />
          <GuideLights />
          {PLACEMENTS.filter((p) => !isClub(p)).map((p, i) =>
            p.model === "lander" ? (
              <Lander key={i} p={p} />
            ) : (
              <Model
                key={i}
                name={p.model}
                position={[p.x, 0, p.z]}
                rotationY={p.rotationY}
              />
            ),
          )}
          {PROP_PLACEMENTS.map((p, i) => (
            <Model
              key={`prop-${i}`}
              name={p.model}
              castShadow={p.room === "outside"}
              position={[p.x, p.y, p.z]}
              rotationY={p.rotationY}
            />
          ))}
        </Outdoors>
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
