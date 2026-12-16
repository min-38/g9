"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import {
  BufferAttribute,
  BufferGeometry,
  DirectionalLight,
  Points,
  Vector3,
} from "three";
import {
  aimedPlanet,
  celestialFrame,
  earthFrame,
  issAt,
  parseTle,
  planetsAt,
  skyAt,
  stepDwell,
  type Dwell,
  type PlanetView,
} from "@g9/shared";
import { skyClock, skyNow } from "./skyClock";
import { createSun } from "./sky/sun";
import { createEarth } from "./sky/earth";
import { createStars } from "./sky/stars";
import { createPlanets } from "./sky/planets";
import { createSatellites } from "./sky/satellites";
import { ui, useLowQuality } from "./ui/store";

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

/** ISS 밖 위성 궤도 데이터를 다시 받는 간격. 서버 캐시와 같음 */
const SAT_REFRESH_MS = 2 * 3600_000;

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

/** 기지에서 본 실제 태양·지구·별·ISS와 낮밤 */
export default function Sky() {
  const dpr = useThree((s) => s.viewport.dpr);
  const low = useLowQuality();
  const starSky = useMemo(() => createStars(dpr), [dpr]);
  // 요청은 effect에서 시작하고 같은 effect에서 정리함(useMemo는 개발 모드에서 두 번 돌 수 있음)
  useEffect(() => {
    starSky.load();
    return () => starSky.dispose();
  }, [starSky]);
  const planetSky = useMemo(() => createPlanets(dpr), [dpr]);
  useEffect(() => () => planetSky.dispose(), [planetSky]);
  const satSky = useMemo(
    () => createSatellites(EARTH_RADIUS, ISS_ALT_SCALE, dpr),
    [dpr],
  );
  useEffect(() => {
    // 실패하면 위성 없이 둠
    const load = () =>
      fetch("/api/satellites")
        .then((r) => (r.ok ? r.text() : Promise.reject(r.status)))
        .then((t) => satSky.setTles(t))
        .catch(() => {});
    load();
    const id = setInterval(load, SAT_REFRESH_MS);
    return () => {
      clearInterval(id);
      satSky.dispose();
    };
  }, [satSky]);
  const planets = useRef<PlanetView[]>([]);
  const dwell = useRef<Dwell>({ name: null, t: 0 });
  const view = useMemo(() => new Vector3(), []);
  const earthSky = useMemo(
    () => createEarth(EARTH_RADIUS, (cloudDay) => ui.set({ cloudDay })),
    [],
  );
  useEffect(() => {
    const stop = earthSky.start();
    return () => {
      stop();
      earthSky.dispose();
    };
  }, [earthSky]);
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
    () =>
      new BufferGeometry().setAttribute(
        "position",
        new BufferAttribute(new Float32Array(3), 3),
      ),
    [],
  );

  useFrame(({ camera }, dt) => {
    sunSky.update(sunDir.current, sunUp.current, camera);
    // 시야 중심 약 1°에 0.7초 머문 행성 이름표
    camera.getWorldDirection(view);
    const d = stepDwell(dwell.current, aimedPlanet(view, planets.current), dt);
    dwell.current = d;
    if (ui.get().planet !== d.shown) ui.set({ planet: d.shown });
    since.current += dt;
    if (since.current < RECOMPUTE_S / skyClock.speed) return;
    since.current = 0;
    const now = skyNow();
    const s = skyAt(now);
    const sd = new Vector3(s.sun.x, s.sun.y, s.sun.z);
    const ed = new Vector3(s.earth.x, s.earth.y, s.earth.z);
    earthSky.mesh.position.copy(ed).multiplyScalar(EARTH_DISTANCE);
    earthSky.update(sd, earthFrame(now));
    satSky.update(now, earthSky.mesh.position, ui.get().prefs.lowQuality);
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
    const altDeg = (Math.asin(s.sun.y) * 180) / Math.PI;
    const up = Math.min(
      1,
      Math.max(0, (altDeg + SUN_HALF_DEG) / (2 * SUN_HALF_DEG)),
    );
    sunDir.current.copy(sd);
    sunUp.current = up;
    starSky.update(celestialFrame(now), sd, up);
    planets.current = planetsAt(now);
    planetSky.update(planets.current, sd, up);
    if (sun.current) {
      sun.current.position.copy(sd).multiplyScalar(LIGHT_DISTANCE);
      sun.current.intensity = SUN_INTENSITY * up;
      sun.current.visible = up > 0;
    }
    if (shine.current) {
      shine.current.position.copy(ed).multiplyScalar(LIGHT_DISTANCE);
      shine.current.intensity =
        EARTHSHINE * s.earthLit * (s.earth.y > 0 ? 1 : 0);
    }
  });

  return (
    <>
      <color attach="background" args={["#000"]} />
      <primitive object={starSky.group} />
      <primitive object={planetSky.points} />
      <primitive object={satSky.points} />
      <primitive object={earthSky.mesh} />
      <points ref={iss} geometry={issGeo} visible={false}>
        <pointsMaterial color="#fff" size={ISS_SIZE} sizeAttenuation={false} />
      </points>
      <primitive object={sunSky.group} />
      <ambientLight intensity={AMBIENT} />
      <directionalLight
        ref={sun}
        intensity={0}
        castShadow={!low}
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
