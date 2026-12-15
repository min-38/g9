// 천체 관측 패널(G9-54) 수치. docs/specs/g9-54-sky-observation.md
// 방향은 sky.ts의 게임 좌표 단위 벡터(x 동, y 위, z = -북)
import { nextSunCrossing, type Dir } from "./sky";

const DEG = 180 / Math.PI;
/** 음수 부호(U+2212) */
const MINUS = "−";

/** 방위각 (도, 북 0° 시계 방향, 0 이상 360 미만) */
export function azimuth(d: Dir): number {
  const a = Math.atan2(d.x, -d.z) * DEG;
  return a < 0 ? a + 360 : a;
}

/**
 * 고도 표기: 부호 + 소수 한 자리. 한 자리에서 0.0이 되어 위아래 구분이 사라지면 두 자리.
 * 부호는 실제 값을 따름(+0.04 → +0.04°)
 */
export function formatAltitude(alt: number): string {
  const digits = alt !== 0 && Math.abs(alt) < 0.05 ? 2 : 1;
  const s = Math.abs(alt).toFixed(digits);
  return `${alt < 0 ? MINUS : "+"}${s}°`;
}

/** 방위각 표기: 정수 세 자리 + 소수 한 자리(009.3°). 360.0으로 반올림되면 000.0° */
export function formatAzimuth(az: number): string {
  let s = az.toFixed(1);
  if (s === "360.0") s = "0.0";
  return `${s.padStart(5, "0")}°`;
}

export interface CrossingCache {
  /** 이 시각부터 찾은 결과 */
  from: number;
  crossing: { rise: boolean; at: Date } | null;
}

const RETRY_MS = 3600_000;

/**
 * 다음 해돋이·해넘이 캐시. 예정 시각을 지났거나 하늘 시각이 뒤로 가면 다시 찾음.
 * 찾지 못했으면(null) 1시간 뒤 다시 찾음
 */
export function updateCrossing(
  prev: CrossingCache | null,
  now: number,
  site?: { lat: number; lon: number },
): CrossingCache {
  if (prev && now >= prev.from) {
    const until = prev.crossing
      ? prev.crossing.at.getTime()
      : prev.from + RETRY_MS;
    if (now < until) return prev;
  }
  return { from: now, crossing: nextSunCrossing(new Date(now), site) };
}
