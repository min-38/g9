"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import {
  BufferAttribute,
  BufferGeometry,
  DirectionalLight,
  Mesh,
  ShaderMaterial,
  Vector3,
} from "three";
import { skyAt } from "@g9/shared";
import { skyNow } from "./skyClock";

const STAR_COUNT = 4000;
const STAR_DISTANCE = 1500;
const EARTH_DISTANCE = 1200;
const EARTH_RADIUS = 60; // 연출용으로 키움
const SUN_DISTANCE = 1400;
const SUN_RADIUS = 25; // 연출용으로 키움
/** 그림자 상자 중심에서 방향광까지 거리 (m) */
const LIGHT_DISTANCE = 150;
const SUN_INTENSITY = 2.8;
const AMBIENT = 0.12;
/** 지구빛(지구조) 최대 세기. 지구가 꽉 찼을 때. 문서에 값 없음, 밤에 길이 보이는 정도로 맞춤 */
const EARTHSHINE = 0.5;
/** 태양 시반경(°). 해가 지평선을 지나는 동안 빛을 서서히 끔 */
const SUN_HALF_DEG = 0.27;
const RECOMPUTE_S = 0.5;

// 지구 위상: 태양 쪽 반구만 밝힘. 밤 쪽은 아주 어두운 남색(도시 불빛 텍스처는 에셋이 생기면)
const earthShader = {
  uniforms: { sunDir: { value: new Vector3(0, 1, 0) } },
  vertexShader: `
    varying vec3 vN;
    void main() {
      vN = normalize(mat3(modelMatrix) * normal);
      gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0);
    }`,
  fragmentShader: `
    uniform vec3 sunDir;
    varying vec3 vN;
    void main() {
      float lit = smoothstep(-0.05, 0.1, dot(normalize(vN), sunDir));
      gl_FragColor = vec4(mix(vec3(0.01, 0.015, 0.04), vec3(0.25, 0.5, 0.85), lit), 1.0);
    }`,
};

/** 기지에서 본 실제 태양·지구와 낮밤. 별은 아직 고정 */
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
  const earthMat = useMemo(() => new ShaderMaterial(earthShader), []);
  const earth = useRef<Mesh>(null);
  const sunMesh = useRef<Mesh>(null);
  const sun = useRef<DirectionalLight>(null);
  const shine = useRef<DirectionalLight>(null);
  const since = useRef(Infinity);

  useFrame((_, dt) => {
    since.current += dt;
    if (since.current < RECOMPUTE_S) return;
    since.current = 0;
    const s = skyAt(skyNow());
    const sd = new Vector3(s.sun.x, s.sun.y, s.sun.z);
    const ed = new Vector3(s.earth.x, s.earth.y, s.earth.z);
    earth.current?.position.copy(ed).multiplyScalar(EARTH_DISTANCE);
    sunMesh.current?.position.copy(sd).multiplyScalar(SUN_DISTANCE);
    earthMat.uniforms.sunDir.value.copy(sd);
    const altDeg = (Math.asin(s.sun.y) * 180) / Math.PI;
    const up = Math.min(1, Math.max(0, (altDeg + SUN_HALF_DEG) / (2 * SUN_HALF_DEG)));
    if (sun.current) {
      sun.current.position.copy(sd).multiplyScalar(LIGHT_DISTANCE);
      sun.current.intensity = SUN_INTENSITY * up;
      sun.current.visible = up > 0;
    }
    if (shine.current) {
      shine.current.position.copy(ed).multiplyScalar(LIGHT_DISTANCE);
      shine.current.intensity = EARTHSHINE * s.earthLit * (s.earth.y > 0 ? 1 : 0);
    }
  });

  return (
    <>
      <color attach="background" args={["#000"]} />
      <points geometry={stars}>
        <pointsMaterial color="#fff" size={1.5} sizeAttenuation={false} />
      </points>
      <mesh ref={earth} material={earthMat}>
        <sphereGeometry args={[EARTH_RADIUS, 48, 24]} />
      </mesh>
      <mesh ref={sunMesh}>
        <sphereGeometry args={[SUN_RADIUS, 24, 12]} />
        <meshBasicMaterial color="#fff6e0" />
      </mesh>
      <ambientLight intensity={AMBIENT} />
      <directionalLight
        ref={sun}
        intensity={0}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-80}
        shadow-camera-right={80}
        shadow-camera-top={80}
        shadow-camera-bottom={-80}
        shadow-camera-far={400}
      />
      <directionalLight ref={shine} color="#9fc0ff" intensity={0} />
    </>
  );
}
