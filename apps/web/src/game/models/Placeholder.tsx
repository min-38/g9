"use client";

import { useMemo, type ReactNode } from "react";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import {
  AIRLOCK,
  CLUB,
  CLUB_SHELL,
  CLUB_STAGE,
  CORRIDOR_OVERLAP,
  CORRIDOR_SIZE,
  HUB,
  LANDER,
  LANDING_PAD,
  LANDING_PAD_HEIGHT,
  LIBRARY,
  LOUNGE,
} from "@g9/shared";

const WHITE = "#e8e6e1";
const GRAY = "#8f8b84";

/** 반구를 (반지름, 높이)로 늘린 돔. 원점 바닥 중심 */
function Dome({ radius, height }: { radius: number; height: number }) {
  return (
    <mesh scale={[radius, height, radius]} castShadow receiveShadow>
      <sphereGeometry args={[1, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />
      <meshStandardMaterial color={WHITE} />
    </mesh>
  );
}

/** 원점 한쪽 끝 바닥 중심, +X로 뻗는 통로. 양 끝을 CORRIDOR_OVERLAP만큼 늘려 돔과 틈이 없게 함 */
function Corridor({ length }: { length: number }) {
  return (
    <mesh
      position={[length / 2, CORRIDOR_SIZE / 2, 0]}
      castShadow
      receiveShadow
    >
      <boxGeometry
        args={[length + CORRIDOR_OVERLAP * 2, CORRIDOR_SIZE, CORRIDOR_SIZE]}
      />
      <meshStandardMaterial color={WHITE} />
    </mesh>
  );
}

function Airlock() {
  const geometry = useMemo(
    () =>
      new RoundedBoxGeometry(
        AIRLOCK.width,
        AIRLOCK.height,
        AIRLOCK.depth,
        4,
        0.4,
      ),
    [],
  );
  return (
    <mesh
      geometry={geometry}
      position-y={AIRLOCK.height / 2}
      castShadow
      receiveShadow
    >
      <meshStandardMaterial color={WHITE} />
    </mesh>
  );
}

/** 키 1.2m 캡슐 + 앞(+Z) 바이저 자리 */
function Astronaut() {
  return (
    <group>
      <mesh position-y={0.6} castShadow>
        <capsuleGeometry args={[0.3, 0.6, 8, 16]} />
        <meshStandardMaterial color={WHITE} />
      </mesh>
      <mesh position={[0, 0.95, 0.28]}>
        <boxGeometry args={[0.35, 0.15, 0.1]} />
        <meshStandardMaterial color="#2b3440" />
      </mesh>
    </group>
  );
}

function Club() {
  return (
    <group>
      <mesh position-y={CLUB_SHELL.door.sillY / 2} receiveShadow>
        <cylinderGeometry
          args={[CLUB.radius, CLUB.radius, CLUB_SHELL.door.sillY, 48]}
        />
        <meshStandardMaterial color={GRAY} />
      </mesh>
      <mesh
        position={[
          (CLUB_STAGE.minX + CLUB_STAGE.maxX) / 2,
          CLUB_STAGE.height / 2,
          (CLUB_STAGE.minZ + CLUB_STAGE.maxZ) / 2,
        ]}
        castShadow
        receiveShadow
      >
        <boxGeometry
          args={[
            CLUB_STAGE.maxX - CLUB_STAGE.minX,
            CLUB_STAGE.height,
            CLUB_STAGE.maxZ - CLUB_STAGE.minZ,
          ]}
        />
        <meshStandardMaterial color={WHITE} />
      </mesh>
    </group>
  );
}

function LandingPad() {
  return (
    <mesh position-y={LANDING_PAD_HEIGHT / 2} receiveShadow>
      <cylinderGeometry
        args={[LANDING_PAD.radius, LANDING_PAD.radius, LANDING_PAD_HEIGHT, 48]}
      />
      <meshStandardMaterial color={GRAY} />
    </mesh>
  );
}

function Lander() {
  return (
    <mesh position-y={LANDER.height / 2} castShadow receiveShadow>
      <cylinderGeometry
        args={[LANDER.radius, LANDER.radius, LANDER.height, 24]}
      />
      <meshStandardMaterial color={GRAY} />
    </mesh>
  );
}

/** 소품 임시 모델. shortcut: 소품마다 크기가 달라 0.5m 상자 하나로 대신함, 소품 규격이 문서에 생기면 맞춤 */
function Prop() {
  return (
    <mesh position-y={0.25} castShadow receiveShadow>
      <boxGeometry args={[0.5, 0.5, 0.5]} />
      <meshStandardMaterial color={GRAY} />
    </mesh>
  );
}

/** 실제 모델과 같은 크기·원점의 임시 모델. 규격: docs/specs/mvp1-scene.md '임시 모델' */
export function Placeholder({ name }: { name: string }): ReactNode {
  switch (name) {
    case "astronaut":
      return <Astronaut />;
    case "base_hub":
      return <Dome {...HUB} />;
    case "base_library":
      return <Dome {...LIBRARY} />;
    case "base_lounge":
      return <Dome {...LOUNGE} />;
    case "base_airlock":
      return <Airlock />;
    case "base_corridor_4m":
      return <Corridor length={4} />;
    case "base_corridor_3m":
      return <Corridor length={3} />;
    case "club_outdoor":
      return <Club />;
    case "landing_pad":
      return <LandingPad />;
    case "lander":
      return <Lander />;
    default:
      if (name.startsWith("prop_")) return <Prop />;
      throw new Error(`no placeholder for model "${name}"`);
  }
}
