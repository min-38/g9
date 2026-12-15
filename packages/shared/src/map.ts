// 기지 지도(G9-52). docs/specs/g9-52-base-map.md
// 지도 위치는 world.ts의 공용 좌표에서 구함. 북쪽 = 월드 -Z = 지도 위
import {
  BIG_CRATER,
  CLUB,
  HUB,
  LANDING_PAD,
  LIBRARY,
  OLD_PROBE,
  RIDGE,
} from "./world";

export type MapPlaceId =
  "hub" | "library" | "landing" | "probe" | "club" | "crater" | "ridge";

export interface MapPlace {
  id: MapPlaceId;
  x: number;
  z: number;
  /** 기지 주변 지도에 표시 */
  base: boolean;
  /** 달 지도에 표시. 가까운 기지 시설은 허브(‘기지’) 하나로 묶음 */
  moon: boolean;
}

export const MAP_PLACES: MapPlace[] = [
  { id: "hub", x: HUB.x, z: HUB.z, base: true, moon: true },
  { id: "library", x: LIBRARY.x, z: LIBRARY.z, base: true, moon: false },
  {
    id: "landing",
    x: LANDING_PAD.x,
    z: LANDING_PAD.z,
    base: true,
    moon: false,
  },
  { id: "probe", x: OLD_PROBE.x, z: OLD_PROBE.z, base: true, moon: false },
  { id: "club", x: CLUB.x, z: CLUB.z, base: true, moon: true },
  { id: "crater", x: BIG_CRATER.x, z: BIG_CRATER.z, base: false, moon: true },
  { id: "ridge", x: RIDGE.x, z: RIDGE.z, base: false, moon: true },
];

/** 고도 차를 뺀 X·Z 수평 직선 거리 (m, 반올림) */
export function mapDistance(
  a: { x: number; z: number },
  b: { x: number; z: number },
): number {
  return Math.round(Math.hypot(a.x - b.x, a.z - b.z));
}

/**
 * 북쪽이 위인 지도에서 바라보는 방향 (rad, 위 = 0, 시계 방향).
 * yaw는 캐릭터 rotationY. 모델은 로컬 +Z를 보므로 바라보는 쪽은 월드 (sin, cos)
 */
export function mapHeading(yaw: number): number {
  return Math.atan2(Math.sin(yaw), -Math.cos(yaw));
}

/**
 * 지도 가운데에서 (x, y)로 가는 선을 가장자리 안쪽(pad)에서 자른 점.
 * outside면 점이 지도 밖이라 가장자리 화살표로 그림. angle은 위 = 0, 시계 방향
 */
export function mapEdge(
  x: number,
  y: number,
  width: number,
  height: number,
  pad: number,
) {
  const cx = width / 2;
  const cy = height / 2;
  const dx = x - cx;
  const dy = y - cy;
  const f = Math.min(1, (cx - pad) / Math.abs(dx), (cy - pad) / Math.abs(dy));
  return {
    x: cx + dx * f,
    y: cy + dy * f,
    outside: f < 1,
    angle: Math.atan2(dx, -dy),
  };
}
