// 이동 상태에서 캐릭터 애니메이션 이름을 고름. 클립 이름: docs/tech/assets.md '캐릭터'
import type { PlayerState } from "./movement";
import { physics } from "./physics";

/** 제스처 클립. 숫자 키 1~9, 0 = num_1~num_10, 나머지는 상호작용 휠(docs/system/interaction.md '제스처') */
export const GESTURES = [
  "num_1",
  "num_2",
  "num_3",
  "num_4",
  "num_5",
  "num_6",
  "num_7",
  "num_8",
  "num_9",
  "num_10",
  "wave",
  "v_sign",
  "thumbs_up",
  "clap",
  "high_five",
  "dance_01",
  "dance_02",
] as const;
export type GestureName = (typeof GESTURES)[number];

export type AnimName =
  | "idle"
  | "walk"
  | "jump"
  | "float"
  | "ascend"
  | "land"
  | SitAnim
  | GestureName;

/** 착석 클립. sit_study_exit은 sit_study 끝부분을 잘라 만든 것(loadModel) */
export type SitAnim =
  "sit_down" | "sit" | "sit_study" | "sit_study_exit" | "stand_up";

/** 한 번만 재생하고 마지막 자세를 유지하는 클립. 나머지는 반복 */
export const ANIM_ONCE: ReadonlySet<AnimName> = new Set<AnimName>([
  "jump",
  "land",
  "sit_down",
  "sit_study_exit",
  "stand_up",
  ...GESTURES.filter((g) => !g.startsWith("dance_")),
]);

/** 숫자·V·손 흔들기·엄지척·박수 유지 시간 (s). interaction.md '제스처' */
export const GESTURE_HOLD = 3;

/**
 * 제스처를 유지하는 시간 (s). 움직이면 그 전에 해제
 * 하이파이브는 클립 1회, 춤은 움직일 때까지 반복
 */
export function gestureDuration(name: GestureName, clipDuration: number) {
  if (name.startsWith("dance_")) return Infinity;
  if (name === "high_five") return clipDuration;
  return GESTURE_HOLD;
}

// 착석 클립 수치: docs/tech/assets.md '캐릭터', astronaut.blend에서 잼
/** sit_down·stand_up 길이 (s) */
export const SIT_DOWN_TIME = 0.8;
export const STAND_UP_TIME = 0.8;
/** 앉은 자세의 엉덩이 접촉 높이 (m, 원점 기준) */
export const SIT_HIP_HEIGHT = 0.415;
/** `sit` 자세에서 다리가 좌면 앞 끝을 넘어 내려가는 곳이 원점 뒤 0.15m. 원점을 좌면 앞 끝에서 이만큼 앞에 둠 */
export const SIT_EDGE_OFFSET = 0.15;
/** 클립 프레임 속도 */
export const CLIP_FPS = 30;
/** sit_study 한 바퀴 (s) */
export const STUDY_LOOP = 414 / CLIP_FPS;
/**
 * sit_study에서 손이 책상 위에 있는 구간 [시작, 끝) (s).
 * 이때 stand_up으로 바로 섞으면 손가락이 상판을 최대 3cm 뚫어서, 손을 거두는 마무리 구간을 거쳐 일어섬
 */
export const STUDY_HANDS_ON = [14 / CLIP_FPS, 385 / CLIP_FPS] as const;
/** 마무리 구간 시작 프레임. 여기서 클립 끝까지를 sit_study_exit으로 씀 */
export const STUDY_EXIT_FRAME = 379;
export const STUDY_EXIT_TIME = STUDY_LOOP - STUDY_EXIT_FRAME / CLIP_FPS;

/** 이보다 빠르면 걷기 (m/s). 문서에 값 없음 */
const WALK_MIN_SPEED = 0.1;

/**
 * landLeft: 착지 클립의 남은 시간(s). 착지 순간 클립 길이로 두고 매 프레임 줄임
 * gesture: 재생 중인 제스처. 지상에서 멈춰 있을 때만 들어옴(움직이면 호출하는 쪽이 해제)
 * sit: 앉기 상태의 클립(seats.ts sitAnim). 있으면 가장 우선
 */
export function pickAnim(
  s: PlayerState,
  landLeft: number,
  gesture: GestureName | null = null,
  sit: SitAnim | null = null,
): AnimName {
  if (sit) return sit;
  if (s.moveState === "ascend") return "ascend";
  if (s.moveState === "float" || s.moveState === "descend") return "float";
  if (!s.grounded && !s.hopping) return "jump"; // 짧은 점프: 상태는 ground, 공중만 표시
  if (gesture) return gesture;
  if (landLeft > 0) return "land";
  return Math.hypot(s.vx, s.vz) > WALK_MIN_SPEED ? "walk" : "idle";
}

/** 뛰듯 걷기 한 걸음 시간 (s): WALK_HOP_HEIGHT까지 떴다 내려오는 포물선 비행 시간 */
export function hopPeriod(): number {
  return 2 * Math.sqrt((2 * physics.WALK_HOP_HEIGHT) / physics.GRAVITY);
}

/**
 * 뛰듯 걷기 높이 (m, 시각 효과만. 물리 위치는 땅에 붙어 있음). docs/system/movement.md '물리 규칙'
 * phase: 걷는 동안 누적한 시간 (s). speed: 지상 수평 속도. 느리면 낮게 뜸
 */
export function walkHop(phase: number, speed: number): number {
  const u = (phase / hopPeriod()) % 1;
  const amp = Math.min(1, speed / physics.WALK_SPEED);
  return physics.WALK_HOP_HEIGHT * amp * 4 * u * (1 - u);
}
