"use client";

import { useMemo } from "react";
import { BufferAttribute, BufferGeometry } from "three";

const STAR_COUNT = 4000;
const STAR_DISTANCE = 1500;
const EARTH_DISTANCE = 1200;
const EARTH_RADIUS = 60; // 연출용으로 키움
const EARTH_ALTITUDE = (40 * Math.PI) / 180;

/** 임시 하늘: 고정 별, 북쪽 고도 40° 지구, 고정 태양광. 실제 천체 계산은 MVP 3 */
export default function Sky() {
  const stars = useMemo(() => {
    // 매번 같은 하늘이 되게 고정 시드 난수
    let seed = 7;
    const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
    const positions = new Float32Array(STAR_COUNT * 3);
    for (let i = 0; i < STAR_COUNT; i++) {
      const y = rand() * 2 - 1;
      const a = rand() * Math.PI * 2;
      const r = Math.sqrt(1 - y * y);
      positions.set(
        [Math.cos(a) * r, y, Math.sin(a) * r].map((v) => v * STAR_DISTANCE),
        i * 3,
      );
    }
    return new BufferGeometry().setAttribute(
      "position",
      new BufferAttribute(positions, 3),
    );
  }, []);

  return (
    <>
      <color attach="background" args={["#000"]} />
      <points geometry={stars}>
        <pointsMaterial color="#fff" size={1.5} sizeAttenuation={false} />
      </points>
      <mesh
        position={[
          0,
          Math.sin(EARTH_ALTITUDE) * EARTH_DISTANCE,
          -Math.cos(EARTH_ALTITUDE) * EARTH_DISTANCE,
        ]}
      >
        <sphereGeometry args={[EARTH_RADIUS, 48, 24]} />
        <meshBasicMaterial color="#3f7fd8" />
      </mesh>
      <ambientLight intensity={0.12} />
      <directionalLight
        position={[-120, 90, -60]}
        intensity={2.8}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-80}
        shadow-camera-right={80}
        shadow-camera-top={80}
        shadow-camera-bottom={-80}
        shadow-camera-far={400}
      />
    </>
  );
}
