// 발자국과 착지 먼지(G9-29). 렌더링과 분리된 순수 로직. 그리기는 apps/web game/effects/footprints.ts·landingDust.ts
// 규칙: docs/concept/world.md '하늘'(발자국이 남았다 사라짐, 착지 먼지가 천천히 퍼짐)
import { getCeilingHeight } from "./collision";
import type { PlayerState } from "./movement";
import {
  createSmokePool,
  SMOKE,
  type SmokeConfig,
  type SmokePool,
} from "./smoke";
import { getGroundHeight, getGroundNormal, type Heightmap } from "./terrain";

/** 발자국 수치. 문서에 값 없음 */
export const FOOTPRINT = {
  /** 동시에 남는 최대 수. 넘치면 가장 오래된 것부터 덮어씀 */
  capacity: 160,
  /** 남아 있는 시간 (s) */
  life: 30,
  /** 사라지기 시작해 0이 되기까지 (s). 수명 끝부분 */
  fade: 8,
  /** 몸 중심에서 발까지 옆 간격 (m) */
  sideOffset: 0.13,
  /** 크기 (m). 우주화 바닥 */
  width: 0.13,
  length: 0.3,
  /** 지면 위로 띄우는 높이 (m). 지형 메시와 겹쳐 깜빡이지 않게 */
  lift: 0.02,
  /** 이 안이면 달 표면(지형) 위에 선 것으로 봄 (m). 착륙장(0.1m)·기지 바닥·소품 위는 제외 */
  groundTolerance: 0.02,
  /** 최대 불투명도 */
  opacity: 0.55,
};

/** 착지 먼지 수치. 입자 버퍼·나이별 모양은 제트팩 연기(smoke.ts)를 같이 씀. 문서에 값 없음 */
export const DUST: SmokeConfig & {
  /** 착지 한 번에 뿜는 입자 수 */
  burst: number;
  /** 첫 수직 속도 (m/s). 낮게 퍼지게 작게 */
  rise: number;
  /** 발 둘레에서 태어나는 반지름 (m) */
  spawnRadius: number;
} = {
  ...SMOKE,
  capacity: 48,
  burst: 24,
  rate: 0,
  lifeMin: 1.6,
  lifeMax: 2.4,
  /** 바깥쪽 첫 수평 속도 (m/s) */
  speed: 0.7,
  outward: 0,
  jitter: 0.12,
  rise: 0.12,
  drag: 1.4,
  spawnRadius: 0.2,
  sizeStart: 0.05,
  sizeEnd: 0.24,
  opacity: 0.32,
};

/** 저사양 모드 착지 먼지(G9-59). 입자 수를 절반으로. 문서에 값 없음 */
export const DUST_LOW: typeof DUST = { ...DUST, capacity: 24, burst: 12 };

/** 이번 틱에 일어난 발 디딤. land = 점프·비행 뒤 착지(먼지 + 두 발), step = 뛰듯 걷기 한 걸음(한 발) */
export type FootEvent = "land" | "step" | null;

/**
 * 틱 전후 상태로 발 디딤을 판단. 착지는 movement.ts가 착지 때만 0으로 되돌리는 sinceLanded를 그대로 씀
 * (뛰듯 걷기 걸음은 착지로 치지 않아 먼지가 반복되지 않음)
 */
export function footEvent(prev: PlayerState, cur: PlayerState): FootEvent {
  if (cur.sinceLanded < prev.sinceLanded) return "land";
  if (prev.hopping && !cur.hopping && cur.grounded) return "step";
  return null;
}

/** 실외 달 표면(지형) 위에 서 있는지. 머리 위가 막혔으면(실내) 아님 */
export function onRegolith(hm: Heightmap, x: number, y: number, z: number) {
  return (
    Math.abs(y - getGroundHeight(hm, x, z)) <= FOOTPRINT.groundTolerance &&
    getCeilingHeight(x, z, y) === Infinity
  );
}

/** 고정 크기 발자국 버퍼(링 버퍼). 칸 번호 = 인스턴스 번호. age ≥ life면 빈 칸 */
export interface FootprintPool {
  capacity: number;
  next: number;
  /** 칸마다 x, y, z */
  pos: Float32Array;
  /** 칸마다 지면 법선 x, y, z */
  normal: Float32Array;
  /** 발끝 방향(rotationY와 같은 기준: +Z에서 +X 쪽으로) */
  yaw: Float32Array;
  age: Float32Array;
}

export function createFootprintPool(
  capacity = FOOTPRINT.capacity,
): FootprintPool {
  const n = Math.max(1, Math.floor(capacity));
  return {
    capacity: n,
    next: 0,
    pos: new Float32Array(n * 3),
    normal: new Float32Array(n * 3),
    yaw: new Float32Array(n),
    age: new Float32Array(n).fill(Infinity),
  };
}

/**
 * 몸 중심 (x, z)에서 yaw를 보고 side(1 = 왼발, -1 = 오른발) 쪽 발 자리에 발자국 하나. 지형 높이·경사에 맞춤.
 * 돌려주는 값은 쓴 칸 번호
 */
export function addFootprint(
  pool: FootprintPool,
  hm: Heightmap,
  x: number,
  z: number,
  yaw: number,
  side: 1 | -1,
  cfg = FOOTPRINT,
) {
  // 발끝 (sin, cos)의 왼쪽(모델 +X) = (cos, -sin)
  const fx = x + Math.cos(yaw) * cfg.sideOffset * side;
  const fz = z - Math.sin(yaw) * cfg.sideOffset * side;
  const n = getGroundNormal(hm, fx, fz);
  const y = getGroundHeight(hm, fx, fz);
  const i = pool.next;
  pool.next = (i + 1) % pool.capacity;
  pool.pos.set(
    [fx + n[0] * cfg.lift, y + n[1] * cfg.lift, fz + n[2] * cfg.lift],
    i * 3,
  );
  pool.normal.set(n, i * 3);
  pool.yaw[i] = yaw;
  pool.age[i] = 0;
  return i;
}

export function stepFootprints(pool: FootprintPool, dt: number) {
  for (let i = 0; i < pool.capacity; i++) pool.age[i]! += dt;
}

/** 나이에 따른 불투명도. 수명 끝 fade초 동안 부드럽게 0으로, 수명이 지나면 0 */
export function footprintOpacity(age: number, cfg = FOOTPRINT) {
  if (!(age < cfg.life)) return 0;
  const t = Math.min(1, (cfg.life - age) / cfg.fade);
  return cfg.opacity * t * t * (3 - 2 * t);
}

export function createDustPool(cfg = DUST): SmokePool {
  return createSmokePool(cfg.capacity);
}

/**
 * 발 자리 (x, y, z) 둘레에 먼지를 한 번 뿜음. 수평으로 고르게 퍼지고 위로는 조금만.
 * 이후 움직임·모양은 stepSmoke·smokeLook(DUST)으로. rand는 0~1(테스트에서 고정)
 */
export function emitDust(
  pool: SmokePool,
  x: number,
  y: number,
  z: number,
  cfg = DUST,
  rand: () => number = Math.random,
) {
  const n = Math.min(cfg.burst, pool.capacity);
  for (let k = 0; k < n; k++) {
    const a = ((k + rand()) / n) * 2 * Math.PI;
    const dx = Math.sin(a);
    const dz = Math.cos(a);
    const i = pool.next;
    pool.next = (i + 1) % pool.capacity;
    const r = cfg.spawnRadius * (0.5 + 0.5 * rand());
    const v = cfg.speed * (0.6 + 0.4 * rand());
    const j = () => (rand() * 2 - 1) * cfg.jitter;
    pool.pos.set([x + dx * r, y + 0.03, z + dz * r], i * 3);
    pool.vel.set([dx * v + j(), cfg.rise * rand(), dz * v + j()], i * 3);
    pool.age[i] = 0;
    pool.life[i] = cfg.lifeMin + (cfg.lifeMax - cfg.lifeMin) * rand();
  }
}
