// 클럽 외피·출입문. 출처: docs/specs/g9-15-club.md, assets/lunar_club_shell.json
// 좌표는 클럽 로컬(중심 원점, 지면 y=0). 월드 위치는 world.ts CLUB
import shell from "../../../assets/lunar_club_shell.json";

/** [반지름, y] 단면점 */
type Profile = [number, number][];
/** 한 기둥에서 막힌 높이 구간 [아래, 위] */
type Span = [number, number];

export const CLUB_SHELL = shell as {
  outerRadiusHeight: Profile;
  innerRadiusHeight: Profile;
  door: {
    outwardXZ: [number, number];
    slideAxisXZ: [number, number];
    width: number;
    sillY: number;
    headerY: number;
    leafPlaneDistance: number;
    leafBlockingDepth: number;
    leafTravel: number;
    travelSeconds: number;
    leaves: { node: string; closedCenterOffset: number; slideSign: number }[];
    leafWidth: number;
    rampRadius: [number, number];
  };
};
const D = CLUB_SHELL.door;

/**
 * 출입구 주변 모양. club_outdoor.glb Club_DoorPortal·Club_DoorPockets에서 잰 값(바깥 방향 거리 along, 옆 거리 side).
 * 통로는 portalIn부터 바깥으로 뚫림. 문짝이 들어가는 벽장(pocket)과 문틀 옆벽(jamb)은 바닥부터 막힘
 */
const PORTAL = {
  portalIn: 6.08,
  pocket: { along: [5.9, 6.29], side: 2.6, top: 2.81 },
  jamb: { along: [6.08, 7], side: 1.6, top: 2.92 },
};
/** 통로 앞뒤로 이만큼 안에 들어오면 문이 열림 (m). 문서에 값 없음, 걷는 속도로 0.75초 안에 문짝에 닿지 않게 */
export const CLUB_DOOR_TRIGGER = 2.5;

/**
 * 문 개방 진행값(0 닫힘 ~ 1 열림). 충돌과 문짝 렌더링이 같은 값을 읽음.
 * shortcut: 한 클라이언트가 자기 플레이어로만 정하는 전역 값, 멀티플레이에서는 서버가 정해 내려줌
 */
export const clubDoor = { open: 0 };

/** 단면을 가장 먼 반지름에서 아래·위 갈래로 나눠 반지름 오름차순으로 */
function branches(p: Profile) {
  const max = Math.max(...p.map(([r]) => r));
  const first = p.findIndex(([r]) => r === max);
  let last = first;
  while (last + 1 < p.length && p[last + 1][0] === max) last++;
  return {
    max,
    lower: p.slice(0, first + 1),
    upper: p.slice(last).reverse(),
  };
}
const OUTER = branches(CLUB_SHELL.outerRadiusHeight);
const INNER = branches(CLUB_SHELL.innerRadiusHeight);

/** 오름차순 점들을 직선으로 이은 높이. 범위 밖은 끝값(단면 끝에서 중심까지 평평) */
function lerp(points: Profile, x: number): number {
  if (x <= points[0][0]) return points[0][1];
  for (let i = 1; i < points.length; i++) {
    const [x0, y0] = points[i - 1];
    const [x1, y1] = points[i];
    if (x <= x1) return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
  }
  return points[points.length - 1][1];
}

/** 클럽 로컬 (dx, y, dz)가 외피 안쪽 공간(바닥 위, 천장 아래)인지. 실내 조명을 켤지 정할 때 씀 */
export function insideClub(dx: number, y: number, dz: number): boolean {
  const d = Math.hypot(dx, dz);
  return d < INNER.max && y > lerp(INNER.lower, d) && y < lerp(INNER.upper, d);
}

/** 클럽 로컬 (dx, y, dz)에서 밖이 보이지 않는지: 외피 안쪽이고 문이 다 닫힘. 클럽 밖을 그리지 않을 때 씀(G9-60) */
export function sealedInClub(
  dx: number,
  y: number,
  dz: number,
  open: number,
): boolean {
  return open === 0 && insideClub(dx, y, dz);
}

/** 열린 정도 open에서 문짝 하나의 옆 방향 중심 */
export function leafCenter(
  leaf: (typeof D.leaves)[number],
  open: number,
): number {
  return leaf.closedCenterOffset + leaf.slideSign * D.leafTravel * open;
}

/** 클럽 로컬 (dx, dz) 기둥에서 외피·문이 막는 높이 구간 */
export function clubSpans(dx: number, dz: number, open: number): Span[] {
  const d = Math.hypot(dx, dz);
  if (d > OUTER.max) return [];
  const along = dx * D.outwardXZ[0] + dz * D.outwardXZ[1];
  const side = dx * D.slideAxisXZ[0] + dz * D.slideAxisXZ[1];
  const top = lerp(OUTER.upper, d);
  // 바깥 아래 곡면 안쪽은 지면까지 찬 것으로 봄
  const bottom = d <= OUTER.lower[0][0] ? -Infinity : lerp(OUTER.lower, d);
  let spans: Span[] =
    d < INNER.max
      ? [
          [bottom, lerp(INNER.lower, d)],
          [lerp(INNER.upper, d), top],
        ]
      : [[bottom, top]];

  const abs = Math.abs(side);
  if (along > 0 && abs <= D.width / 2 && along >= PORTAL.portalIn) {
    // 통로: 바닥(문턱 경사)과 윗선 위만 막음
    const [r0, r1] = D.rampRadius;
    const floor = d <= r0 ? D.sillY : (D.sillY * (r1 - d)) / (r1 - r0);
    spans = [[D.headerY, top]];
    if (floor > 0) spans.push([-Infinity, floor]);
  }
  if (along > 0 && abs > D.width / 2) {
    const { pocket, jamb } = PORTAL;
    if (
      along >= pocket.along[0] &&
      along <= pocket.along[1] &&
      abs <= pocket.side
    )
      spans.push([-Infinity, pocket.top]);
    if (along >= jamb.along[0] && along <= jamb.along[1] && abs <= jamb.side)
      spans.push([-Infinity, jamb.top]);
  }
  // 문짝: 문 평면에서 두께만큼 문턱~윗선. 닫힌 두 문짝 사이 틈(4mm)으로 빛·몸이 새지 않게 막는 폭은 통로의 절반
  if (Math.abs(along - D.leafPlaneDistance) <= D.leafBlockingDepth / 2) {
    for (const leaf of D.leaves) {
      if (Math.abs(side - leafCenter(leaf, open)) <= D.width / 4)
        spans.push([D.sillY, D.headerY]);
    }
  }
  return spans;
}

/** 클럽 로컬 (dx, dz)가 문을 여는 구역(통로 폭, 문 평면 앞뒤 CLUB_DOOR_TRIGGER)인지 */
export function nearClubDoor(dx: number, dz: number): boolean {
  const along = dx * D.outwardXZ[0] + dz * D.outwardXZ[1];
  const side = dx * D.slideAxisXZ[0] + dz * D.slideAxisXZ[1];
  return (
    Math.abs(side) <= D.width / 2 &&
    Math.abs(along - D.leafPlaneDistance) <= CLUB_DOOR_TRIGGER
  );
}

/** 열림 진행값을 dt만큼 진행. 구역에 누가 있으면 열고, 비면 닫음. 닫히는 중에 들어오면 그 자리에서 다시 열림 */
export function stepClubDoor(open: number, occupied: boolean, dt: number) {
  const next = open + ((occupied ? 1 : -1) * dt) / D.travelSeconds;
  return Math.min(1, Math.max(0, next));
}
