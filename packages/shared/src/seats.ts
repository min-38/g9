// 앉는 자리와 앉기 상태. 규칙: docs/system/interaction.md '앉기'
// 렌더링과 분리된 순수 함수. 앉은 동안에는 step() 대신 이 상태가 캐릭터 위치를 정함
import {
  SIT_DOWN_TIME,
  SIT_EDGE_OFFSET,
  SIT_HIP_HEIGHT,
  STAND_UP_TIME,
  STUDY_EXIT_TIME,
  STUDY_HANDS_ON,
  STUDY_LOOP,
  type SitAnim,
} from "./animation";
import { physics } from "./physics";
import { PROP_PLACEMENTS } from "./props";
import library from "../../../assets/lunar_library_seats.json";
import { PROP_SEATS } from "./world";

export interface Seat {
  /** 소품 모델:배치 순번:자리 순번. 다른 사람이 앉은 자리를 주고받을 때 씀 */
  id: string;
  /** 앉은 캐릭터 원점 */
  x: number;
  y: number;
  z: number;
  /** 앉아서 보는 방향(캐릭터 rotation.y, +Z = 0) */
  rotationY: number;
  /** 일어선 뒤 설 곳: 좌면 앞, 몸 반지름 바깥 */
  standX: number;
  standZ: number;
  /** 열람실 책상 의자: 공부 자세 */
  study: boolean;
  /** 앉기 탐색에 원점 말고도 쓰는 진입점(열람실 의자 옆·뒤). 가구 충돌 때문에 원점 가까이 못 가는 자리 */
  entry?: { x: number; z: number };
}

const PROP_SEAT_LIST: Seat[] = PROP_PLACEMENTS.flatMap((p, i) =>
  (PROP_SEATS[p.model] ?? []).map((s, n) => {
    // 소품 로컬 → 월드 (three.js rotation.y)
    const c = Math.cos(p.rotationY);
    const sn = Math.sin(p.rotationY);
    const edgeX = p.x + s.x * c + s.z * sn;
    const edgeZ = p.z - s.x * sn + s.z * c;
    const rotationY = p.rotationY + s.facing;
    const fx = Math.sin(rotationY);
    const fz = Math.cos(rotationY);
    const stand = physics.BODY_RADIUS + physics.SIT_STAND_GAP;
    return {
      id: `${p.model}:${i}:${n}`,
      x: edgeX + fx * SIT_EDGE_OFFSET,
      y: p.y + s.y - SIT_HIP_HEIGHT,
      z: edgeZ + fz * SIT_EDGE_OFFSET,
      rotationY,
      standX: edgeX + fx * stand,
      standZ: edgeZ + fz * stand,
      study: s.study ?? false,
    };
  }),
);

/**
 * 열람실 11자리(창가 5, 공용 테이블 6). Codex가 lunar_library.blend에서 잰 공부 자세 원점·방향과 일어설 곳.
 * 앞으로 일어서면 책상·테이블 안이라 의자 옆·뒤 stand 좌표를 일어설 곳이자 진입점으로 씀
 */
const LIBRARY_SEATS: Seat[] = library.places.map((p) => ({
  id: `library:${p.id}`,
  x: p.avatar.x,
  y: p.avatar.y,
  z: p.avatar.z,
  rotationY: p.avatar.rotationY,
  standX: p.stand.x,
  standZ: p.stand.z,
  study: p.pose === "sit_study",
  entry: { x: p.stand.x, z: p.stand.z },
}));

export const SEATS: Seat[] = [...PROP_SEAT_LIST, ...LIBRARY_SEATS];

/**
 * 발 위치 (x, y, z)에서 SIT_RANGE 안의 가장 가까운 빈 자리(원점이나 진입점까지 거리). 없으면 null.
 * 발이 좌면보다 높으면(벤치 위·지붕 위) 앉지 않음
 */
export function nearestSeat(
  x: number,
  y: number,
  z: number,
  taken: ReadonlySet<string> = new Set(),
): Seat | null {
  let best: Seat | null = null;
  let bestD = physics.SIT_RANGE;
  for (const s of SEATS) {
    if (taken.has(s.id) || Math.abs(y - s.y) > SIT_HIP_HEIGHT) continue;
    let d = Math.hypot(x - s.x, z - s.z);
    if (s.entry) d = Math.min(d, Math.hypot(x - s.entry.x, z - s.entry.z));
    if (d <= bestD) {
      best = s;
      bestD = d;
    }
  }
  return best;
}

/** down: 자리로 옮겨 앉는 중, seated: 앉아 있음, exit: 공부 자세에서 손을 거두는 중, up: 일어서는 중 */
export type SitPhase = "down" | "seated" | "exit" | "up";

export interface SitState {
  seat: Seat;
  phase: SitPhase;
  /** 이 단계에 들어온 뒤 시간 (s) */
  t: number;
  /** 앉기 시작한 곳. 앉는 동안 여기서 자리로 옮겨 가고, 일어설 때 이 높이로 돌아옴 */
  from: { x: number; y: number; z: number; rotationY: number };
  /** 앉는 중에 일어서기 입력이 들어옴. 다 앉으면 바로 일어섬 */
  leave: boolean;
}

export function startSit(
  seat: Seat,
  x: number,
  y: number,
  z: number,
  rotationY: number,
): SitState {
  return {
    seat,
    phase: "down",
    t: 0,
    from: { x, y, z, rotationY },
    leave: false,
  };
}

/** 공부 자세에서 손이 책상 위에 있는지(앉은 뒤 시간 t로 sit_study 재생 위치를 셈) */
function handsOnDesk(t: number) {
  const loop = t % STUDY_LOOP;
  return loop >= STUDY_HANDS_ON[0] && loop < STUDY_HANDS_ON[1];
}

/**
 * 한 틱 진행. leave: E·이동·점프 입력. 다 일어서면 null(호출하는 쪽이 standX·standZ에서 이동을 재개)
 */
export function sitStep(
  s: SitState,
  leave: boolean,
  dt: number,
): SitState | null {
  const t = s.t + dt;
  switch (s.phase) {
    case "down":
      if (t < SIT_DOWN_TIME) return { ...s, t, leave: s.leave || leave };
      return {
        ...s,
        phase: "seated",
        t: t - SIT_DOWN_TIME,
        leave: s.leave || leave,
      };
    case "seated":
      if (!leave && !s.leave) return { ...s, t };
      return {
        ...s,
        phase: s.seat.study && handsOnDesk(s.t) ? "exit" : "up",
        t: 0,
        leave: false,
      };
    case "exit":
      return t < STUDY_EXIT_TIME ? { ...s, t } : { ...s, phase: "up", t: 0 };
    case "up":
      return t < STAND_UP_TIME ? { ...s, t } : null;
  }
}

const smooth = (k: number) => {
  const c = Math.min(1, Math.max(0, k));
  return c * c * (3 - 2 * c);
};

/** 캐릭터 원점과 방향 */
export function sitPose(s: SitState): {
  x: number;
  y: number;
  z: number;
  rotationY: number;
} {
  const { seat, from } = s;
  if (s.phase === "down") {
    const k = smooth(s.t / SIT_DOWN_TIME);
    const turn = Math.atan2(
      Math.sin(seat.rotationY - from.rotationY),
      Math.cos(seat.rotationY - from.rotationY),
    );
    return {
      x: from.x + (seat.x - from.x) * k,
      y: from.y + (seat.y - from.y) * k,
      z: from.z + (seat.z - from.z) * k,
      rotationY: from.rotationY + turn * k,
    };
  }
  if (s.phase === "up") {
    const k = smooth(s.t / STAND_UP_TIME);
    return {
      x: seat.x + (seat.standX - seat.x) * k,
      y: seat.y + (from.y - seat.y) * k,
      z: seat.z + (seat.standZ - seat.z) * k,
      rotationY: seat.rotationY,
    };
  }
  return { x: seat.x, y: seat.y, z: seat.z, rotationY: seat.rotationY };
}

export function sitAnim(s: SitState): SitAnim {
  switch (s.phase) {
    case "down":
      return "sit_down";
    case "seated":
      return s.seat.study ? "sit_study" : "sit";
    case "exit":
      return "sit_study_exit";
    case "up":
      return "stand_up";
  }
}
