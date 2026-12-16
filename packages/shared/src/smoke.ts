// 제트팩 상승 연기. 렌더링과 분리된 순수 시뮬레이션(입자 위치·나이). 그리기는 apps/web game/effects/jetpackSmoke.ts
// 입력·연료·애니메이션과 묶지 않고 "지금 분사 중인가"와 노즐 월드 위치·방향만 받음. 다른 플레이어도 같은 걸 씀

/**
 * 노즐 출구 중심 (m, glTF 좌표, +X 노즐. -X 노즐은 x 부호만 반대).
 * astronaut.blend 양쪽 Thruster Bell에서 잼. glb에 노즐 노드가 없어서 숫자로 둠(노드 추가는 별도 작업)
 */
export const JETPACK_NOZZLE = {
  /** 노즐이 따라가는 뼈 이름 */
  bone: "chest",
  /** chest 뼈 기준. bind 자세에서 축 정렬이고 뼈 원점 높이 0.543m라 y = 0.346 - 0.543 */
  chest: [0.068, -0.197, -0.179],
  /** 캐릭터 원점 기준. 뼈가 없는 임시 모델에서 씀 */
  local: [0.068, 0.346, -0.179],
} as const;

/** 연기 수치. 저사양은 capacity·rate를 낮춰서 넘김. 문서에 값 없음(art.md '동글동글한 제트팩 연기') */
export const SMOKE = {
  /** 동시에 살아 있는 최대 입자 수(두 노즐 합). 넘치면 가장 오래된 것부터 덮어씀 */
  capacity: 96,
  /** 노즐 하나의 초당 방출 수. capacity ≥ rate x 2 x lifeMax 여야 잘리지 않음 */
  rate: 26,
  /** 수명 (s) */
  lifeMin: 1.0,
  lifeMax: 1.6,
  /** 노즐 아래(-Y)로 나가는 첫 속도 (m/s) */
  speed: 0.9,
  /** 바깥쪽(노즐 쪽 ±X) 드리프트 첫 속도 (m/s) */
  outward: 0.2,
  /** 방향 흔들림 (m/s) */
  jitter: 0.13,
  /** 속도 감쇠 (/s). 처음엔 뿜고 곧 제자리에서 번짐 */
  drag: 1.8,
  /** 반지름 (m). 태어날 때 → 사라질 때 */
  sizeStart: 0.035,
  sizeEnd: 0.17,
  /** 최대 불투명도 */
  opacity: 0.5,
  /** 이보다 긴 프레임(탭 전환 등)이면 남은 연기를 지우고 새로 시작 (s) */
  resetDelta: 0.5,
};

export type SmokeConfig = typeof SMOKE;

/** 저사양 모드 연기(G9-59). 입자 수·방출량을 절반으로. 문서에 값 없음 */
export const SMOKE_LOW: SmokeConfig = { ...SMOKE, capacity: 48, rate: 13 };

/** three Vector3도 그대로 넘길 수 있음 */
interface Vec3 {
  x: number;
  y: number;
  z: number;
}

/** 고정 크기 입자 버퍼. age ≥ life면 빈 칸 */
export interface SmokePool {
  capacity: number;
  /** 다음에 쓸 칸(링 버퍼) */
  next: number;
  /** 다음 프레임 방출로 넘기는 소수 입자 */
  carry: number;
  pos: Float32Array;
  vel: Float32Array;
  age: Float32Array;
  life: Float32Array;
}

export function createSmokePool(capacity: number): SmokePool {
  const n = Math.max(2, Math.floor(capacity));
  return {
    capacity: n,
    next: 0,
    carry: 0,
    pos: new Float32Array(n * 3),
    vel: new Float32Array(n * 3),
    age: new Float32Array(n),
    life: new Float32Array(n),
  };
}

export function smokeAlive(pool: SmokePool, i: number) {
  return pool.age[i] < pool.life[i];
}

/** 남은 입자를 모두 지움 */
export function clearSmoke(pool: SmokePool) {
  pool.life.fill(0);
  pool.age.fill(0);
  pool.carry = 0;
  pool.next = 0;
}

/** t초 동안 속도 배율 e^(-drag·t)와 이동 거리 배율 (1 - e^(-drag·t))/drag */
function decay(t: number, drag: number) {
  const k = Math.exp(-drag * t);
  return { k, move: drag > 0 ? (1 - k) / drag : t };
}

/** 입자 i를 t초 진행. k·move는 decay(t)로 미리 계산한 값 */
function advance(
  pool: SmokePool,
  i: number,
  t: number,
  k: number,
  move: number,
) {
  for (let a = i * 3; a < i * 3 + 3; a++) {
    pool.pos[a] += pool.vel[a] * move;
    pool.vel[a] *= k;
  }
  pool.age[i] += t;
}

/** 살아 있는 입자를 dt만큼 움직이고 나이를 더함. 감쇠는 프레임에 한 번만 계산 */
export function stepSmoke(
  pool: SmokePool,
  dt: number,
  cfg: SmokeConfig = SMOKE,
) {
  const { k, move } = decay(dt, cfg.drag);
  for (let i = 0; i < pool.capacity; i++)
    if (smokeAlive(pool, i)) advance(pool, i, dt, k, move);
}
/** 노즐 하나가 이번 프레임에 뿜는 자리 */
export interface SmokeNozzle {
  /** 지난 프레임 노즐 월드 위치. null이면 to 한 점에서 뿜음 */
  from: Vec3 | null;
  /** 이번 프레임(렌더링될) 노즐 월드 위치 */
  to: Vec3;
  /** 노즐 월드 아래 방향(단위 벡터). 태어날 때 복사하고 이후 캐릭터와 무관 */
  down: Vec3;
  /** 바깥쪽 월드 방향(단위 벡터) */
  out: Vec3;
}

/**
 * 이번 프레임(dt) 동안 노즐 하나가 내보낼 입자 수. 소수는 pool.carry에 남겨 다음 프레임에 이어 셈.
 * 한 노즐이 capacity 절반을 넘지 않게 자름
 */
export function smokeCount(
  pool: SmokePool,
  dt: number,
  cfg: SmokeConfig = SMOKE,
) {
  const total = pool.carry + cfg.rate * dt;
  const n = Math.floor(total);
  pool.carry = total - n;
  return Math.min(n, Math.floor(pool.capacity / 2));
}

/**
 * 노즐마다 n개씩 뿜음. 긴 프레임에도 한 점에 뭉치지 않게 지난 위치 → 이번 위치 사이에 나눠 놓고,
 * 먼저 태어난 입자일수록 그만큼 나이를 먹여 앞으로 보냄. rand는 0~1(테스트에서 고정)
 */
export function emitSmoke(
  pool: SmokePool,
  nozzles: readonly SmokeNozzle[],
  n: number,
  dt: number,
  cfg: SmokeConfig = SMOKE,
  rand: () => number = Math.random,
) {
  for (const { from, to, down, out } of nozzles) {
    const start = from ?? to;
    for (let k = 0; k < n; k++) {
      const f = (k + 1) / n; // 1 = 이번 프레임 끝(지금 렌더링되는 위치)
      const i = pool.next;
      pool.next = (i + 1) % pool.capacity;
      const p = i * 3;
      pool.pos[p] = start.x + (to.x - start.x) * f;
      pool.pos[p + 1] = start.y + (to.y - start.y) * f;
      pool.pos[p + 2] = start.z + (to.z - start.z) * f;
      const j = () => (rand() * 2 - 1) * cfg.jitter;
      pool.vel[p] = down.x * cfg.speed + out.x * cfg.outward + j();
      pool.vel[p + 1] = down.y * cfg.speed + out.y * cfg.outward + j();
      pool.vel[p + 2] = down.z * cfg.speed + out.z * cfg.outward + j();
      pool.age[i] = 0;
      pool.life[i] = cfg.lifeMin + (cfg.lifeMax - cfg.lifeMin) * rand();
      // 새 입자만 출생 시각이 달라 개별 계산
      const t = (1 - f) * dt;
      const { k: kk, move } = decay(t, cfg.drag);
      advance(pool, i, t, kk, move);
    }
  }
}

/**
 * 한 프레임 진행. active = 지금 분사 중(moveState "ascend")인지. 꺼지면 새로 뿜지 않고 남은 연기는 수명대로 사라짐.
 * dt가 resetDelta보다 길면(탭이 멈췄다 돌아옴) 남은 연기를 지우고 false를 줌(지난 노즐 위치도 버리라는 뜻)
 */
export function updateSmoke(
  pool: SmokePool,
  dt: number,
  active: boolean,
  nozzles: readonly SmokeNozzle[],
  cfg: SmokeConfig = SMOKE,
  rand: () => number = Math.random,
): boolean {
  if (dt > cfg.resetDelta) {
    clearSmoke(pool);
    return false;
  }
  if (dt <= 0) return true;
  stepSmoke(pool, dt, cfg);
  if (!active) {
    pool.carry = 0;
    return true;
  }
  emitSmoke(pool, nozzles, smokeCount(pool, dt, cfg), dt, cfg, rand);
  return true;
}

/**
 * 나이에 따른 반지름(m)과 불투명도. 빠르게 커지다 느려지고, 짧게 나타났다 부드럽게 사라짐.
 * out을 넘기면 그 객체에 써서 돌려줌(매 프레임 할당 없이)
 */
export function smokeLook(
  age: number,
  life: number,
  cfg: SmokeConfig = SMOKE,
  out = { size: 0, opacity: 0 },
) {
  const t = Math.min(Math.max(age / life, 0), 1);
  const grow = 1 - (1 - t) * (1 - t);
  const fadeIn = Math.min(1, t / 0.08);
  const fadeOut = 1 - t * t * (3 - 2 * t);
  out.size = cfg.sizeStart + (cfg.sizeEnd - cfg.sizeStart) * grow;
  out.opacity = cfg.opacity * fadeIn * fadeOut;
  return out;
}
