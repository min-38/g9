// 행성 실제 위치. 출처: docs/concept/world.md '하늘', docs/tech/external-apis.md (astronomy-engine)
import { Body, GeoMoon, GeoVector, Illumination } from "astronomy-engine";
import { BASE_SITE } from "./world";
import { toLocal, type Dir } from "./sky";

export const PLANETS = [
  "mercury",
  "venus",
  "mars",
  "jupiter",
  "saturn",
] as const;
export type PlanetName = (typeof PLANETS)[number];
const BODY: Record<PlanetName, Body> = {
  mercury: Body.Mercury,
  venus: Body.Venus,
  mars: Body.Mars,
  jupiter: Body.Jupiter,
  saturn: Body.Saturn,
};

export interface PlanetView {
  name: PlanetName;
  /** 기지에서 본 단위 방향 (게임 좌표) */
  dir: Dir;
  /** 겉보기 등급(지구 기준. 달과 차이는 0.01등급 미만) */
  mag: number;
}

/** 달(기지)에서 본 다섯 행성의 방향과 밝기 */
export function planetsAt(
  date: Date,
  site: { lat: number; lon: number } = BASE_SITE,
): PlanetView[] {
  const moon = GeoMoon(date);
  return PLANETS.map((name) => {
    const p = GeoVector(BODY[name], date, true);
    const v = { x: p.x - moon.x, y: p.y - moon.y, z: p.z - moon.z };
    const l = Math.hypot(v.x, v.y, v.z);
    return {
      name,
      dir: toLocal(date, { x: v.x / l, y: v.y / l, z: v.z / l }, site),
      mag: Illumination(BODY[name], date).mag,
    };
  });
}

const DEG = Math.PI / 180;

/** 시선(단위 벡터)에서 maxDeg 안에 있는 가장 가까운 행성 하나. 지평선 아래는 제외 */
export function aimedPlanet(
  view: Dir,
  planets: PlanetView[],
  maxDeg = 1,
): PlanetName | null {
  let best: PlanetName | null = null;
  let bestCos = Math.cos(maxDeg * DEG);
  for (const p of planets) {
    if (p.dir.y <= 0) continue;
    const c = view.x * p.dir.x + view.y * p.dir.y + view.z * p.dir.z;
    if (c >= bestCos) {
      bestCos = c;
      best = p.name;
    }
  }
  return best;
}

export interface Dwell {
  name: PlanetName | null;
  /** 같은 행성을 겨눈 시간 (s) */
  t: number;
}

/** 이름표를 띄우기까지 머무는 시간 (s) */
export const PLANET_DWELL_S = 0.7;

/** 겨눈 행성이 그대로면 시간을 쌓고, 바뀌면 처음부터. 반환한 shown이 이름표 */
export function stepDwell(
  prev: Dwell,
  aimed: PlanetName | null,
  dt: number,
): Dwell & { shown: PlanetName | null } {
  const t = aimed && aimed === prev.name ? prev.t + dt : 0;
  return { name: aimed, t, shown: aimed && t >= PLANET_DWELL_S ? aimed : null };
}
