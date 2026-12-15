import { physics } from "./physics";
import { getGroundHeight, type Heightmap } from "./terrain";
import { PROP_STRUCTURES } from "./props";
import { clubDoor, clubSpans } from "./club";
import {
  CLUB,
  DOOR_SIZE,
  STRUCTURES,
  WALL_THICKNESS,
  type Structure,
} from "./world";

/** 구조물과 평면 경계 상자 [minX, maxX, minZ, maxZ]. 상자 밖에서는 spansAt이 늘 빈 배열이라 먼저 걸러 냄 */
interface Solid {
  s: Structure;
  b: [number, number, number, number];
}
const toSolid = (s: Structure): Solid => ({ s, b: boundsOf(s) });
const SOLIDS = [...STRUCTURES, ...PROP_STRUCTURES].map(toSolid);
/** 소품을 뺀 기지 구조물 */
const SHELLS = SOLIDS.slice(0, STRUCTURES.length);

function covers({ b }: Solid, x: number, z: number) {
  return x >= b[0] && x <= b[1] && z >= b[2] && z <= b[3];
}

/** 경계 상자가 평면 사각형 [x0, x1] x [z0, z1]에 걸치는 것만 */
function overlapping(
  list: Solid[],
  x0: number,
  x1: number,
  z0: number,
  z1: number,
) {
  return list.filter(
    ({ b }) => b[1] >= x0 && b[0] <= x1 && b[3] >= z0 && b[2] <= z1,
  );
}

/** 한 기둥(x, z)에서 막힌 높이 구간 [아래, 위] */
type Span = [number, number];

/** 반타원체 높이: 높이 x √(1 - (d / 반지름)²). 밖이면 -Infinity */
function ellipsoid(radius: number, height: number, d: number): number {
  const t = 1 - (d / radius) ** 2;
  return t >= 0 ? height * Math.sqrt(t) : -Infinity;
}

/** 출입구(방향 dir, 중심 cx·cz에서 그쪽 절반, 폭 DOOR_SIZE) 안이면 바닥~DOOR_SIZE를 비움 */
function cutDoors(
  spans: Span[],
  doors: [number, number][],
  dx: number,
  dz: number,
): Span[] {
  for (const [ux, uz] of doors) {
    const along = dx * ux + dz * uz;
    const side = Math.abs(dx * uz - dz * ux);
    if (along <= 0 || side > DOOR_SIZE / 2) continue;
    spans = spans.flatMap(([b, t]): Span[] => {
      if (t <= DOOR_SIZE) return [];
      return [[Math.max(b, DOOR_SIZE), t]];
    });
  }
  return spans;
}

function inRect(
  s: { minX: number; maxX: number; minZ: number; maxZ: number },
  x: number,
  z: number,
) {
  return x >= s.minX && x <= s.maxX && z >= s.minZ && z <= s.maxZ;
}

/** 구조물이 (x, z) 기둥에서 막는 높이 구간들 */
function spansAt(s: Structure, x: number, z: number): Span[] {
  const T = WALL_THICKNESS;
  switch (s.kind) {
    case "dome": {
      const d = Math.hypot(x - s.x, z - s.z);
      const top = ellipsoid(s.radius, s.height, d);
      if (top === -Infinity) return [];
      // 안쪽 면은 두께만큼 작은 반타원체. 그 밖(벽 고리)은 바닥부터 막힘
      const inner = ellipsoid(s.radius - T, s.height - T, d);
      const spans: Span[] = [[Math.max(0, inner), top]];
      return cutDoors(spans, s.doors, x - s.x, z - s.z);
    }
    case "room": {
      if (!inRect(s, x, z)) return [];
      const inside =
        x > s.minX + T && x < s.maxX - T && z > s.minZ + T && z < s.maxZ - T;
      const spans: Span[] = [[inside ? s.height - T : 0, s.height]];
      const cx = (s.minX + s.maxX) / 2;
      const cz = (s.minZ + s.maxZ) / 2;
      return cutDoors(spans, s.doors, x - cx, z - cz);
    }
    case "tube": {
      if (!inRect(s, x, z)) return [];
      // 양옆 벽은 바닥부터, 가운데는 지붕만. 양 끝은 뚫림
      const side =
        s.axis === "x"
          ? Math.min(z - s.minZ, s.maxZ - z)
          : Math.min(x - s.minX, s.maxX - x);
      return [[side < T ? 0 : s.height - T, s.height]];
    }
    case "box":
      return inRect(s, x, z) ? [[-Infinity, s.height]] : [];
    case "cylinder":
      return (x - s.x) ** 2 + (z - s.z) ** 2 <= s.radius ** 2
        ? [[-Infinity, s.height]]
        : [];
    case "club":
      return clubSpans(x - s.x, z - s.z, clubDoor.open);
    case "prop": {
      // 월드 → 소품 로컬 (three.js rotation.y의 역회전)
      const dx = x - s.x;
      const dz = z - s.z;
      const c = Math.cos(s.rotationY);
      const n = Math.sin(s.rotationY);
      const lx = dx * c - dz * n;
      const lz = dx * n + dz * c;
      if (Math.abs(lx) > s.halfX || Math.abs(lz) > s.halfZ) return [];
      if (s.arc) {
        const r = Math.hypot(lx, lz - s.arc.cz);
        if (r < s.arc.inner || r > s.arc.outer || lz > s.arc.maxZ) return [];
      }
      return [[-Infinity, s.y + s.height]];
    }
  }
}

function allSpans(x: number, z: number): Span[] {
  const out: Span[] = [];
  for (const o of SOLIDS)
    if (covers(o, x, z)) for (const sp of spansAt(o.s, x, z)) out.push(sp);
  return out;
}

/** 구조물의 평면 경계 상자 [minX, maxX, minZ, maxZ] */
function boundsOf(s: Structure): [number, number, number, number] {
  switch (s.kind) {
    case "room":
    case "tube":
    case "box":
      return [s.minX, s.maxX, s.minZ, s.maxZ];
    case "dome":
    case "cylinder":
      return [s.x - s.radius, s.x + s.radius, s.z - s.radius, s.z + s.radius];
    case "club": {
      const r = CLUB.radius;
      return [s.x - r, s.x + r, s.z - r, s.z + r];
    }
    case "prop": {
      const r = Math.hypot(s.halfX, s.halfZ);
      return [s.x - r, s.x + r, s.z - r, s.z + r];
    }
  }
}

/** solids 중 (x, y, z)를 품은 것이 있는지 */
function inSolid(solids: Solid[], x: number, y: number, z: number): boolean {
  for (const o of solids) {
    if (!covers(o, x, z)) continue;
    for (const [b, t] of spansAt(o.s, x, z)) if (y > b && y < t) return true;
  }
  return false;
}

/**
 * 설 수 있는 표면 높이: 지형과 구조물 윗면 중 y 이하에서 가장 높은 것.
 * y를 안 주면 맨 위 표면(지붕 포함). 실내에서는 발 높이를 줘야 지붕이 아니라 바닥이 나옴
 */
export function getSurfaceHeight(
  hm: Heightmap,
  x: number,
  z: number,
  y = Infinity,
): number {
  let h = getGroundHeight(hm, x, z);
  for (const [, t] of allSpans(x, z)) if (t <= y + 1e-6 && t > h) h = t;
  return h;
}

/** 발 높이 footY에서 머리 위로 처음 막히는 높이(천장 아랫면). 없으면 Infinity */
export function getCeilingHeight(x: number, z: number, footY: number): number {
  let c = Infinity;
  for (const [b, t] of allSpans(x, z)) if (t > footY + 1e-6 && b < c) c = b;
  return Math.max(c, footY);
}

/** solids 중 (x, y, z)에 margin보다 가까운 것이 있는지 */
function nearSolid(
  solids: Solid[],
  x: number,
  y: number,
  z: number,
  margin: number,
) {
  return solids.some(
    (o) =>
      covers(o, x, z) &&
      spansAt(o.s, x, z).some(([b, t]) => y > b - margin && y < t + margin),
  );
}

/**
 * (x, y, z)에서 단위 방향 (dx, dy, dz)로 maxDist까지 갈 때 지형·기지 구조물에 margin보다 가까워지기 전 거리.
 * 카메라가 벽·지형 속으로 들어가지 않게 캐릭터 쪽으로 당길 때 씀. 0.1m 간격으로 표본 조사.
 * 가구(소품)는 무시함. 앉으면 몸이 의자·책상에 붙어 있어 처음부터 막혀 카메라가 머리 속으로 들어옴
 */
export function clearDistance(
  hm: Heightmap,
  x: number,
  y: number,
  z: number,
  dx: number,
  dy: number,
  dz: number,
  maxDist: number,
  margin: number,
): number {
  const stepLen = 0.1;
  const ex = x + dx * maxDist;
  const ez = z + dz * maxDist;
  const shells = overlapping(
    SHELLS,
    Math.min(x, ex),
    Math.max(x, ex),
    Math.min(z, ez),
    Math.max(z, ez),
  );
  for (let d = stepLen; d <= maxDist; d += stepLen) {
    const px = x + dx * d;
    const py = y + dy * d;
    const pz = z + dz * d;
    if (
      py < getGroundHeight(hm, px, pz) + margin ||
      nearSolid(shells, px, py, pz, margin)
    ) {
      return Math.max(0, d - stepLen);
    }
  }
  return maxDist;
}

/** rayDistance 표본 간격 (m). 가장 얇은 면(클럽 외피 가장자리 약 0.11m, 문짝 0.1m)보다 작아야 건너뛰지 않음 */
const RAY_STEP = 0.05;

/**
 * (x, y, z)에서 단위 방향으로 구조물(지형 제외)에 처음 닿기까지 거리, 없으면 maxDist. RAY_STEP 간격 표본 뒤 1cm까지 좁힘.
 * 출발점을 품은 구조물(조명이 박힌 타워)은 무시함. 조명 빔 길이용
 */
export function rayDistance(
  x: number,
  y: number,
  z: number,
  dx: number,
  dy: number,
  dz: number,
  maxDist: number,
): number {
  // 광선 구간의 평면 경계 상자에 걸치는 구조물만 봄
  const ex = x + dx * maxDist;
  const ez = z + dz * maxDist;
  const solids = overlapping(
    SOLIDS,
    Math.min(x, ex),
    Math.max(x, ex),
    Math.min(z, ez),
    Math.max(z, ez),
  ).filter((o) => !inSolid([o], x, y, z));
  for (let d = RAY_STEP; d <= maxDist; d += RAY_STEP) {
    if (inSolid(solids, x + dx * d, y + dy * d, z + dz * d)) {
      // 직전 빈 표본과 사이를 반으로 좁혀 면 위치를 1cm 안으로
      let lo = d - RAY_STEP;
      let hi = d;
      while (hi - lo > 0.01) {
        const m = (lo + hi) / 2;
        if (inSolid(solids, x + dx * m, y + dy * m, z + dz * m)) hi = m;
        else lo = m;
      }
      return lo;
    }
  }
  return maxDist;
}

/** 표면 법선(단위 벡터, y가 위). 구조물 포함. footY가 있으면 그 높이에서 밟고 있는 면 기준. 미끄러짐 판단용 */
export function getSurfaceNormal(
  hm: Heightmap,
  x: number,
  z: number,
  footY = Infinity,
): [number, number, number] {
  const d = 0.1;
  // 이웃 표본은 발보다 조금 위(약 84°까지)의 면까지 봄. 실내에서 지붕을 잡지 않게
  const y = footY + d * 10;
  const h = (px: number, pz: number) => getSurfaceHeight(hm, px, pz, y);
  const dx = (h(x + d, z) - h(x - d, z)) / (2 * d);
  const dz = (h(x, z + d) - h(x, z - d)) / (2 * d);
  const len = Math.hypot(dx, 1, dz);
  return [-dx / len, 1 / len, -dz / len];
}

/**
 * 발 높이 footY에서 (fromX, fromZ) → (toX, toZ)로 갈 수 있는지.
 * 오르막이 MAX_SLOPE_DEG보다 가파르거나, 몸 높이(BODY_HEIGHT) 안에 벽·천장이 있으면 막힘.
 * 도착점과 그 둘레 BODY_RADIUS 지점을 봐서 벽에서 몸 반지름만큼 떨어져 멈춤
 */
export function canMoveTo(
  hm: Heightmap,
  footY: number,
  fromX: number,
  fromZ: number,
  toX: number,
  toZ: number,
): boolean {
  const run = Math.hypot(toX - fromX, toZ - fromZ);
  const tan = Math.tan((physics.MAX_SLOPE_DEG * Math.PI) / 180);
  if (getGroundHeight(hm, toX, toZ) - footY > run * tan) return false;
  const solid = (px: number, pz: number, dist: number) => {
    for (const o of SOLIDS) {
      if (!covers(o, px, pz)) continue;
      // 소품은 경사가 아니라 턱이라 몸 둘레에서 디딤 여유를 주지 않음
      const climb = footY + (o.s.kind === "prop" ? run : dist) * tan;
      for (const [b, t] of spansAt(o.s, px, pz))
        if (t > climb && b < footY + physics.BODY_HEIGHT) return true;
    }
    return false;
  };
  if (solid(toX, toZ, run)) return false;
  // 몸 둘레 8곳. 이미 닿아 있던 곳은 그쪽으로 다가갈 때만 막아서, 벽을 따라 미끄러지거나 떨어질 수 있음
  const r = physics.BODY_RADIUS;
  for (let i = 0; i < 8; i++) {
    const ox = Math.cos((i * Math.PI) / 4) * r;
    const oz = Math.sin((i * Math.PI) / 4) * r;
    if (!solid(toX + ox, toZ + oz, run + r)) continue;
    const toward = ox * (toX - fromX) + oz * (toZ - fromZ) > 0;
    if (toward || !solid(fromX + ox, fromZ + oz, r)) return false;
  }
  return true;
}

