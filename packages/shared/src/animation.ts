// 이동 상태에서 캐릭터 애니메이션 이름을 고름. 클립 이름: docs/tech/assets.md '캐릭터'
import type { PlayerState } from "./movement";

export type AnimName =
  "idle" | "walk" | "jump" | "float" | "ascend" | "land" | "sit";

/** 한 번만 재생하고 마지막 자세를 유지하는 클립. 나머지는 반복 */
export const ANIM_ONCE: ReadonlySet<AnimName> = new Set(["jump", "land"]);

/** 이보다 빠르면 걷기 (m/s). 문서에 값 없음 */
const WALK_MIN_SPEED = 0.1;

/**
 * landLeft: 착지 클립의 남은 시간(s). 착지 순간 클립 길이로 두고 매 프레임 줄임
 * sitting: 착석 상태(아직 조작 없음)
 */
export function pickAnim(
  s: PlayerState,
  landLeft: number,
  sitting = false,
): AnimName {
  if (sitting) return "sit";
  if (s.moveState === "ascend") return "ascend";
  if (s.moveState === "float" || s.moveState === "descend") return "float";
  if (!s.grounded) return "jump"; // 짧은 점프: 상태는 ground, 공중만 표시
  if (landLeft > 0) return "land";
  return Math.hypot(s.vx, s.vz) > WALK_MIN_SPEED ? "walk" : "idle";
}
