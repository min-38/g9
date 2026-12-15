"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import {
  BufferAttribute,
  BufferGeometry,
  DirectionalLight,
  Mesh,
  Points,
  ShaderMaterial,
  Vector3,
} from "three";
import { issAt, parseTle, skyAt } from "@g9/shared";
import { skyClock, skyNow } from "./skyClock";
import { createSun } from "./sky/sun";

const STAR_COUNT = 4000;
const STAR_DISTANCE = 1500;
const EARTH_DISTANCE = 1200;
const EARTH_RADIUS = 60; // 연출용으로 키움
/** 그림자 상자 중심에서 방향광까지 거리 (m) */
const LIGHT_DISTANCE = 150;
const SUN_INTENSITY = 2.8;
const AMBIENT = 0.12;
/** 지구빛(지구조) 최대 세기. 지구가 꽉 찼을 때. 문서에 값 없음, 밤에 길이 보이는 정도로 맞춤 */
const EARTHSHINE = 0.5;
/** 태양 시반경(°). 해가 지평선을 지나는 동안 빛을 서서히 끔 */
const SUN_HALF_DEG = 0.27;
const RECOMPUTE_S = 0.5;
/** ISS 궤도 데이터를 다시 받는 간격. 서버 캐시와 같음 */
const ISS_REFRESH_MS = 2 * 3600_000;
/** ISS 점 크기 (px). 지구를 키운 만큼 궤도도 지구 반지름 비율로 키움 */
const ISS_SIZE = 4;
/** ISS 고도(지구 표면에서 떨어진 거리) 과장 배율. 실제 비율이면 지구 원반에 붙어 보이지 않음(예외, G9-28) */
const ISS_ALT_SCALE = 5;

/** ISS 궤도 요소를 받아 둠. 실패하면 ISS를 숨김 */
function useIssTle() {
  const rec = useRef<ReturnType<typeof parseTle>>(null);
  useEffect(() => {
    const load = () =>
      fetch("/api/iss")
        .then((r) => (r.ok ? r.text() : ""))
        .then((t) => {
          rec.current = parseTle(t) ?? rec.current;
        })
        .catch(() => {});
    load();
    const id = setInterval(load, ISS_REFRESH_MS);
    return () => clearInterval(id);
  }, []);
  return rec;
}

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

/** 기지에서 본 실제 태양·지구·ISS와 낮밤. 별은 아직 고정 */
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
  const sunSky = useMemo(() => createSun(), []);
  useEffect(() => () => sunSky.dispose(), [sunSky]);
  const sunDir = useRef(new Vector3(0, -1, 0));
  const sunUp = useRef(0);
  const sun = useRef<DirectionalLight>(null);
  const shine = useRef<DirectionalLight>(null);
  const since = useRef(Infinity);
  const iss = useRef<Points>(null);
  const issRec = useIssTle();
  const issGeo = useMemo(
    () => new BufferGeometry().setAttribute("position", new BufferAttribute(new Float32Array(3), 3)),
    [],
  );

  useFrame(({ camera }, dt) => {
    sunSky.update(sunDir.current, sunUp.current, camera);
    since.current += dt;
    if (since.current < RECOMPUTE_S / skyClock.speed) return;
    since.current = 0;
    const now = skyNow();
    const s = skyAt(now);
    const sd = new Vector3(s.sun.x, s.sun.y, s.sun.z);
    const ed = new Vector3(s.earth.x, s.earth.y, s.earth.z);
    earth.current?.position.copy(ed).multiplyScalar(EARTH_DISTANCE);
    const v = issRec.current && issAt(issRec.current, now);
    if (iss.current) {
      iss.current.visible = !!v?.lit;
      if (v) {
        const o = new Vector3(v.offset.x, v.offset.y, v.offset.z);
        const r = o.length();
        iss.current.position
          .copy(o)
          .multiplyScalar(((1 + (r - 1) * ISS_ALT_SCALE) / r) * EARTH_RADIUS)
          .addScaledVector(ed, EARTH_DISTANCE);
      }
    }
    earthMat.uniforms.sunDir.value.copy(sd);
    const altDeg = (Math.asin(s.sun.y) * 180) / Math.PI;
    const up = Math.min(1, Math.max(0, (altDeg + SUN_HALF_DEG) / (2 * SUN_HALF_DEG)));
    sunDir.current.copy(sd);
    sunUp.current = up;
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
      <points ref={iss} geometry={issGeo} visible={false}>
        <pointsMaterial color="#fff" size={ISS_SIZE} sizeAttenuation={false} />
      </points>
      <primitive object={sunSky.group} />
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
