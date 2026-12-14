// 이동 상태에서 캐릭터 애니메이션 이름을 고름. 클립 이름: docs/tech/assets.md '캐릭터'
import type { PlayerState } from "./movement";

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
  "idle" | "walk" | "jump" | "float" | "ascend" | "land" | "sit" | GestureName;

/** 한 번만 재생하고 마지막 자세를 유지하는 클립. 나머지는 반복 */
export const ANIM_ONCE: ReadonlySet<AnimName> = new Set<AnimName>([
  "jump",
  "land",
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

/** 이보다 빠르면 걷기 (m/s). 문서에 값 없음 */
const WALK_MIN_SPEED = 0.1;

/**
 * landLeft: 착지 클립의 남은 시간(s). 착지 순간 클립 길이로 두고 매 프레임 줄임
 * gesture: 재생 중인 제스처. 지상에서 멈춰 있을 때만 들어옴(움직이면 호출하는 쪽이 해제)
 * sitting: 착석 상태(아직 조작 없음)
 */
export function pickAnim(
  s: PlayerState,
  landLeft: number,
  gesture: GestureName | null = null,
  sitting = false,
): AnimName {
  if (sitting) return "sit";
  if (s.moveState === "ascend") return "ascend";
  if (s.moveState === "float" || s.moveState === "descend") return "float";
  if (!s.grounded) return "jump"; // 짧은 점프: 상태는 ground, 공중만 표시
  if (gesture) return gesture;
  if (landLeft > 0) return "land";
  return Math.hypot(s.vx, s.vz) > WALK_MIN_SPEED ? "walk" : "idle";
}
