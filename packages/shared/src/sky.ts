// 기지에서 본 실제 태양·지구 방향. 출처: docs/concept/world.md '하늘', '낮과 밤', docs/tech/external-apis.md
import {
  Body,
  GeoMoon,
  GeoVector,
  Observer,
  ObserverVector,
  RotationAxis,
  type Vector,
} from "astronomy-engine";
import { BASE_SITE } from "./world";

export interface Dir {
  x: number;
  y: number;
  z: number;
}
export interface Sky {
  /** 태양 쪽 단위 벡터 (게임 좌표: x 동, y 위, z = -북) */
  sun: Dir;
  /** 지구 쪽 단위 벡터 */
  earth: Dir;
  /** 달에서 본 지구의 밝은 면 비율 0~1 */
  earthLit: number;
}

const unit = (v: { x: number; y: number; z: number }): Dir => {
  const l = Math.hypot(v.x, v.y, v.z);
  return { x: v.x / l, y: v.y / l, z: v.z / l };
};
const dot = (a: Dir, b: Dir) => a.x * b.x + a.y * b.y + a.z * b.z;
const cross = (a: Dir, b: Dir): Dir => ({
  x: a.y * b.z - a.z * b.y,
  y: a.z * b.x - a.x * b.z,
  z: a.x * b.y - a.y * b.x,
});
const DEG = Math.PI / 180;

/** J2000 적도 좌표 벡터를 기지의 동·위·남 좌표로 바꾸는 함수 */
function localFrame(date: Date, site: { lat: number; lon: number }) {
  // IAU 자전 모델: 본초자오선은 적도 교점(RA α+90°)에서 적도를 따라 W만큼 동쪽
  const axis = RotationAxis(Body.Moon, date);
  const p = unit(axis.north);
  const a = axis.ra * 15 * DEG;
  const node: Dir = { x: -Math.sin(a), y: Math.cos(a), z: 0 };
  const w = axis.spin * DEG;
  const pn = cross(p, node);
  const bx: Dir = {
    x: node.x * Math.cos(w) + pn.x * Math.sin(w),
    y: node.y * Math.cos(w) + pn.y * Math.sin(w),
    z: node.z * Math.cos(w) + pn.z * Math.sin(w),
  };
  const by = cross(p, bx);
  const φ = site.lat * DEG;
  const λ = site.lon * DEG;
  const [cφ, sφ, cλ, sλ] = [Math.cos(φ), Math.sin(φ), Math.cos(λ), Math.sin(λ)];
  return (v: Dir): Dir => {
    const b = { x: dot(v, bx), y: dot(v, by), z: dot(v, p) };
    const up = cφ * cλ * b.x + cφ * sλ * b.y + sφ * b.z;
    const east = -sλ * b.x + cλ * b.y;
    const north = -sφ * cλ * b.x - sφ * sλ * b.y + cφ * b.z;
    return { x: east, y: up, z: -north };
  };
}

/** J2000 적도 좌표 방향을 기지의 게임 좌표 방향으로 */
export function toLocal(
  date: Date,
  v: { x: number; y: number; z: number },
  site: { lat: number; lon: number } = BASE_SITE,
): Dir {
  return localFrame(date, site)(v);
}

export function skyAt(
  date: Date,
  site: { lat: number; lon: number } = BASE_SITE,
): Sky {
  const moon: Vector = GeoMoon(date); // 지구 → 달
  const sunGeo = GeoVector(Body.Sun, date, false); // 지구 → 태양
  const toLocal = localFrame(date, site);
  const earth = unit({ x: -moon.x, y: -moon.y, z: -moon.z });
  const sun = unit({
    x: sunGeo.x - moon.x,
    y: sunGeo.y - moon.y,
    z: sunGeo.z - moon.z,
  });
  // 지구에서 태양과 달 사이 각(위상각)으로 밝은 면 비율
  const cosPhase = dot(unit(sunGeo), unit(moon));
  return {
    sun: unit(toLocal(sun)),
    earth: unit(toLocal(earth)),
    earthLit: (1 + cosPhase) / 2,
  };
}

export interface Frame {
  x: Dir;
  y: Dir;
  z: Dir;
}

/**
 * 지구 고정 좌표(x: 경도 0° 적도, y: 동경 90° 적도, z: 북극)의 세 축을 기지 게임 좌표로. 현재 시각의 지구 자전(항성시)·세차·장동 포함
 */
export function earthFrame(
  date: Date,
  site: { lat: number; lon: number } = BASE_SITE,
): Frame {
  const local = localFrame(date, site);
  const axis = (lat: number, lon: number) =>
    unit(local(unit(ObserverVector(date, new Observer(lat, lon, 0), false))));
  return { x: axis(0, 0), y: axis(0, 90), z: axis(90, 0) };
}

/** J2000 적도 좌표 세 축을 기지 게임 좌표로. 별·은하수를 이 축으로 돌림(달 항성일 약 27.3일 주기) */
export function celestialFrame(
  date: Date,
  site: { lat: number; lon: number } = BASE_SITE,
): Frame {
  const local = localFrame(date, site);
  return {
    x: local({ x: 1, y: 0, z: 0 }),
    y: local({ x: 0, y: 1, z: 0 }),
    z: local({ x: 0, y: 0, z: 1 }),
  };
}

/** 적경(시)·적위(도)를 J2000 단위 벡터로 */
export function raDec(raHours: number, decDeg: number): Dir {
  const a = raHours * 15 * DEG;
  const d = decDeg * DEG;
  return {
    x: Math.cos(d) * Math.cos(a),
    y: Math.cos(d) * Math.sin(a),
    z: Math.sin(d),
  };
}

/** 고도 (도) */
export const altitude = (d: Dir) =>
  Math.asin(Math.max(-1, Math.min(1, d.y))) / DEG;

const STEP_MS = 6 * 3600_000; // 달의 해는 시간당 약 0.5°라 6시간 간격으로도 교차를 놓치지 않음
const LIMIT_MS = 32 * 86400_000;

/** 다음 해돋이(rise) 또는 해넘이. 1분 정밀도 */
export function nextSunCrossing(
  from: Date,
  site: { lat: number; lon: number } = BASE_SITE,
): { rise: boolean; at: Date } | null {
  const alt = (t: number) => skyAt(new Date(t), site).sun.y;
  let t0 = from.getTime();
  let a0 = alt(t0);
  for (let t1 = t0 + STEP_MS; t1 - from.getTime() <= LIMIT_MS; t1 += STEP_MS) {
    const a1 = alt(t1);
    if (a0 <= 0 !== a1 <= 0) {
      let lo = t0;
      let hi = t1;
      while (hi - lo > 60_000) {
        const mid = (lo + hi) / 2;
        if (alt(mid) <= 0 === a0 <= 0) lo = mid;
        else hi = mid;
      }
      return { rise: a0 <= 0, at: new Date(hi) };
    }
    t0 = t1;
    a0 = a1;
  }
  return null; // 극지방처럼 해가 안 지는 위치
}
