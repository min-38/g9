// ISS 위치. 출처: docs/tech/external-apis.md (CelesTrak 궤도 데이터 + satellite.js)
// satellite.js는 6.x 고정: 7.x는 진입점이 wasm 모듈까지 끌어와 next build(Turbopack)가 컴파일 단계에서 멈춤
import { Body, GeoVector } from "astronomy-engine";
import { propagate, twoline2satrec, type SatRec } from "satellite.js";
import { BASE_SITE } from "./world";
import { toLocal, type Dir } from "./sky";

export const EARTH_RADIUS_KM = 6371;

/** CelesTrak TLE 문자열에서 궤도 요소. 형식이 틀리면 null */
export function parseTle(text: string): SatRec | null {
  const lines = text.split(/\r?\n/).map((l) => l.trim());
  const l1 = lines.find((l) => l.startsWith("1 "));
  const l2 = lines.find((l) => l.startsWith("2 "));
  if (!l1 || !l2) return null;
  try {
    const rec = twoline2satrec(l1, l2);
    return rec.error ? null : rec;
  } catch {
    return null;
  }
}

export interface IssView {
  /** 지구 중심에서 ISS까지, 지구 반지름 단위 (게임 좌표) */
  offset: Dir;
  /** 햇빛을 받는 중(지구 그림자 밖) */
  lit: boolean;
}

/**
 * 기지에서 본 ISS의 지구 기준 위치. satellite.js의 TEME 좌표를 J2000으로 취급함(세차 차이 약 0.35°, 연출에는 무시)
 */
export function issAt(
  rec: SatRec,
  date: Date,
  site: { lat: number; lon: number } = BASE_SITE,
): IssView | null {
  const pv = propagate(rec, date);
  if (!pv) return null;
  const r = {
    x: pv.position.x / EARTH_RADIUS_KM,
    y: pv.position.y / EARTH_RADIUS_KM,
    z: pv.position.z / EARTH_RADIUS_KM,
  };
  const sun = GeoVector(Body.Sun, date, false);
  const sl = Math.hypot(sun.x, sun.y, sun.z);
  const along = (r.x * sun.x + r.y * sun.y + r.z * sun.z) / sl;
  const r2 = r.x * r.x + r.y * r.y + r.z * r.z;
  // 원통 그림자: 태양 반대편이고 태양-지구 축에서 지구 반지름 안
  const lit = along > 0 || r2 - along * along > 1;
  return { offset: toLocal(date, r, site), lit };
}
