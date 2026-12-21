// 이동 로직. 규칙: docs/system/movement.md, docs/specs/mvp1-movement.md
// 렌더링과 분리된 순수 함수. 클라이언트 예측과 서버 검증(MVP 2)이 같은 코드를 쓴다.
import {
  canMoveTo,
  getCeilingHeight,
  getSurfaceHeight,
  getSurfaceNormal,
} from "./collision";
import { physics } from "./physics";
import type { Heightmap } from "./terrain";
import type { MoveState } from "./types";
import { BOUNDARY_PUSH_RADIUS, BOUNDARY_RADIUS } from "./world";

export interface MoveInput {
  /** 이동 방향(카메라 기준으로 이미 바꾼 월드 벡터). 길이 0~1 */
  moveX: number;
  moveZ: number;
  /** 스페이스 누르고 있음 */
  jump: boolean;
  /** Shift 누르고 있음 */
  descend: boolean;
}

export type DescendReason = "shift" | "autoland";

export interface PlayerState {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  moveState: MoveState;
  /** descend일 때 이유(속도가 다름) */
  descendReason: DescendReason | null;
  /** 남은 연료 (s) */
  fuel: number;
  /** 지면 접촉 */
  grounded: boolean;
  /** 착지 후 경과 시간 (s) */
  sinceLanded: number;
  /** 스페이스를 누르고 있는 시간 (s). 떼면 0 */
  jumpHeld: number;
  /** 공중에서 스페이스를 마지막으로 누른 뒤 경과 시간 (s). 두 번 탭 판단용 */
  sinceAirPress: number;
  /** 물리 뛰듯 걷기의 한 걸음 비행 중. 착지·애니메이션·충전은 지상처럼 다룸 */
  hopping: boolean;
  /** 이번에 땅에 닿은 뒤 경과 시간 (s). 뛰듯 걷기 한 걸음 판단용 */
  stance: number;
}

export interface MoveWorld {
  heightmap: Heightmap;
}

/** footY: 이 높이 이하에서 가장 높은 면에 섬. 안 주면 맨 위 표면(실내에서는 지붕) */
export function createPlayerState(
  world: MoveWorld,
  x: number,
  z: number,
  footY = Infinity,
): PlayerState {
  return {
    x,
    y: getSurfaceHeight(world.heightmap, x, z, footY),
    z,
    vx: 0,
    vy: 0,
    vz: 0,
    moveState: "ground",
    descendReason: null,
    fuel: physics.FUEL_MAX,
    grounded: true,
    sinceLanded: Infinity,
    jumpHeld: 0,
    sinceAirPress: Infinity,
    hopping: false,
    stance: 0,
  };
}

const DESCEND_SPEED: Record<DescendReason, () => number> = {
  shift: () => physics.DESCEND_SPEED,
  autoland: () => physics.AUTOLAND_SPEED,
};

function descend(s: PlayerState, reason: DescendReason) {
  s.moveState = "descend";
  s.descendReason = reason;
}

/** 한 틱 진행. dt는 1 / TICK_HZ */
export function step(
  prev: PlayerState,
  input: MoveInput,
  dt: number,
  world: MoveWorld,
): PlayerState {
  const P = physics;
  const hm = world.heightmap;
  const s: PlayerState = { ...prev };
  const tanSlope = Math.tan((P.MAX_SLOPE_DEG * Math.PI) / 180);

  // --- 스페이스: 누른 순간, 누르고 있는 시간
  const pressed = input.jump && prev.jumpHeld === 0;
  s.jumpHeld = input.jump ? prev.jumpHeld + dt : 0;
  s.sinceAirPress += dt;
  let jumped = false;
  if (pressed) {
    if (s.grounded || s.hopping) {
      // 바로 저중력 점프. 상태는 ground 그대로, 공중(grounded = false)만 표시.
      // 뛰듯 걷기 비행 중에도 바로 점프(조작감 예외: 다음 착지까지 기다리지 않음)
      s.vy = Math.sqrt(2 * P.GRAVITY * P.JUMP_HEIGHT);
      s.grounded = false;
      s.hopping = false;
      jumped = true;
    } else if (s.sinceAirPress <= P.DOUBLE_TAP_WINDOW) {
      descend(s, "autoland");
      s.sinceAirPress = Infinity;
    } else {
      s.sinceAirPress = 0;
    }
  }

  // --- 이동 상태 전환
  const inAir = !s.grounded;
  if (
    inAir &&
    input.jump &&
    s.jumpHeld > P.HOLD_THRESHOLD &&
    s.fuel > 0 &&
    s.moveState !== "ascend" &&
    s.descendReason !== "autoland"
  ) {
    s.moveState = "ascend";
    s.descendReason = null;
  }
  if (s.moveState === "ascend" && !input.jump) s.moveState = "float";
  if (
    inAir &&
    input.descend &&
    (s.moveState === "float" || s.moveState === "ascend")
  )
    descend(s, "shift");
  if (
    s.moveState === "descend" &&
    s.descendReason === "shift" &&
    !input.descend
  ) {
    s.moveState = "float";
    s.descendReason = null;
  }

  // --- 수직 속도
  switch (s.moveState) {
    case "ascend":
      s.vy = P.ASCEND_SPEED;
      s.fuel -= dt;
      if (s.fuel <= 0) {
        // 연료가 떨어지면 자유낙하(점프와 같은 공중 상태). 상승 속도는 남아 조금 더 올라감
        s.fuel = 0;
        s.moveState = "ground";
      }
      break;
    case "float":
      s.vy *= Math.exp(-P.FLOAT_DAMPING * dt);
      break;
    case "descend":
      s.vy = -DESCEND_SPEED[s.descendReason ?? "shift"]();
      break;
    case "ground":
      if (!s.grounded) s.vy -= P.GRAVITY * dt;
      break;
  }

  // --- 수평 속도
  const len = Math.hypot(input.moveX, input.moveZ);
  const mx = len > 1 ? input.moveX / len : input.moveX;
  const mz = len > 1 ? input.moveZ / len : input.moveZ;
  const normal = getSurfaceNormal(hm, s.x, s.z, s.y);
  const steep =
    s.grounded && normal[1] < Math.cos((P.MAX_SLOPE_DEG * Math.PI) / 180);
  // 공중 조작은 제트팩 상태에서만. 점프·자유낙하 중에는 수평 속도 그대로
  const jetpack = s.moveState !== "ground";
  if (s.grounded && !steep) {
    // 목표 속도 쪽으로 GROUND_ACCEL만큼 다가감
    const tx = mx * P.WALK_SPEED - s.vx;
    const tz = mz * P.WALK_SPEED - s.vz;
    const gap = Math.hypot(tx, tz);
    const k = gap > 0 ? Math.min(1, (P.GROUND_ACCEL * dt) / gap) : 0;
    s.vx += tx * k;
    s.vz += tz * k;
  } else if (jetpack || steep) {
    if (mx !== 0 || mz !== 0) {
      s.vx += mx * P.AIR_ACCEL * dt;
      s.vz += mz * P.AIR_ACCEL * dt;
    } else {
      const drag = Math.exp(-P.AIR_DRAG * dt);
      s.vx *= drag;
      s.vz *= drag;
    }
    if (steep) {
      // 45°보다 가파른 곳: 내리막으로 미끄러짐
      const h = Math.hypot(normal[0], normal[2]);
      s.vx += (normal[0] / h) * P.GRAVITY * dt;
      s.vz += (normal[2] / h) * P.GRAVITY * dt;
    }
    const speed = Math.hypot(s.vx, s.vz);
    if (speed > P.WALK_SPEED) {
      s.vx *= P.WALK_SPEED / speed;
      s.vz *= P.WALK_SPEED / speed;
    }
  }

  // --- 물리 뛰듯 걷기: 이동 입력이 있으면 WALK_STANCE_TIME 디딘 뒤 WALK_HOP_HEIGHT만큼 뜀
  if (
    P.WALK_HOP_PHYSICS &&
    s.grounded &&
    !steep &&
    len > 0 &&
    s.stance >= P.WALK_STANCE_TIME
  ) {
    s.vy = Math.sqrt(2 * P.GRAVITY * P.WALK_HOP_HEIGHT);
    s.grounded = false;
    s.hopping = true;
    jumped = true;
  }

  // --- 수평 이동: 벽(45° 넘는 오르막)이면 축 하나씩 시도
  let dx = s.vx * dt;
  let dz = s.vz * dt;
  const r = Math.hypot(s.x, s.z);
  if (r > BOUNDARY_PUSH_RADIUS) {
    // 경계 밖: 중심 쪽으로 밀어냄. 180m에서 0, 200m에서 BOUNDARY_PUSH_SPEED
    const t = Math.min(
      1,
      (r - BOUNDARY_PUSH_RADIUS) / (BOUNDARY_RADIUS - BOUNDARY_PUSH_RADIUS),
    );
    dx -= (s.x / r) * P.BOUNDARY_PUSH_SPEED * t * dt;
    dz -= (s.z / r) * P.BOUNDARY_PUSH_SPEED * t * dt;
  }
  if (!canMoveTo(hm, s.y, s.x, s.z, s.x + dx, s.z + dz)) {
    if (canMoveTo(hm, s.y, s.x, s.z, s.x + dx, s.z)) {
      dz = 0;
      s.vz = 0;
    } else if (canMoveTo(hm, s.y, s.x, s.z, s.x, s.z + dz)) {
      dx = 0;
      s.vx = 0;
    } else {
      dx = dz = 0;
      s.vx = s.vz = 0;
    }
  }
  s.x += dx;
  s.z += dz;
  const r2 = Math.hypot(s.x, s.z);
  if (r2 > BOUNDARY_RADIUS) {
    s.x *= BOUNDARY_RADIUS / r2;
    s.z *= BOUNDARY_RADIUS / r2;
  }

  // --- 수직 이동, 지면 따라가기, 착지
  // 발 아래(오를 수 있는 만큼 위까지) 표면. 실내에서는 지붕이 아니라 바닥
  const run = Math.hypot(dx, dz);
  const footY = s.y;
  const surface = getSurfaceHeight(hm, s.x, s.z, footY + run * tanSlope);
  if (s.grounded && !jumped) {
    // 내리막은 45°까지, 또는 도착점 표면이 그만큼 가파르면(미끄러지는 중) 붙어서 감.
    // 박스 모서리처럼 도착점이 평평한데 많이 낮으면 떨어짐
    const drop = s.y - surface;
    const n2 = getSurfaceNormal(hm, s.x, s.z, surface);
    const tanHere = Math.hypot(n2[0], n2[2]) / n2[1];
    if (drop <= run * Math.max(tanSlope, tanHere) + 1e-6) {
      s.y = surface;
      s.vy = 0;
    } else {
      s.grounded = false; // 낭떠러지: 떨어짐
      s.y += s.vy * dt;
    }
  } else {
    s.y += s.vy * dt;
  }
  if (!s.grounded && s.y <= surface) {
    s.y = surface;
    s.vy = 0;
    s.grounded = true;
    s.moveState = "ground";
    s.descendReason = null;
    // 뛰듯 걷기 걸음은 착지로 치지 않음(연료 충전 지연이 매 걸음 다시 시작되지 않게)
    if (!s.hopping) s.sinceLanded = 0;
    s.hopping = false;
    s.stance = 0;
  }
  // 실내 높이 제한: 머리가 천장 - CEILING_MARGIN에 닿으면 멈춤
  const ceiling = getCeilingHeight(s.x, s.z, footY) - P.CEILING_MARGIN;
  if (s.y + P.BODY_HEIGHT > ceiling) {
    s.y = Math.max(surface, Math.min(s.y, ceiling - P.BODY_HEIGHT));
    if (s.vy > 0) s.vy = 0;
  }
  const cap = surface + P.ALTITUDE_CAP;
  if (s.y > cap) {
    s.y = cap;
    if (s.vy > 0) s.vy = 0;
  }

  if (s.grounded) s.stance += dt;
  // --- 연료: 지면에 닿고 FUEL_RECHARGE_DELAY 뒤부터 FUEL_RECHARGE_TIME에 걸쳐 가득. 뛰듯 걷기 중에도 충전
  if (s.grounded || s.hopping) {
    if (s.sinceLanded >= P.FUEL_RECHARGE_DELAY) {
      s.fuel = Math.min(
        P.FUEL_MAX,
        s.fuel + (P.FUEL_MAX / P.FUEL_RECHARGE_TIME) * dt,
      );
    }
    s.sinceLanded += dt;
  }
  return s;
}
