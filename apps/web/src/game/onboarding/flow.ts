// 첫 접속 온보딩 단계 진행(G9-33). 렌더링과 분리된 순수 로직
// 명세: docs/specs/g9-33-onboarding.md, 흐름: docs/system/onboarding.md
import type { MessageKey } from "@/i18n";

/** landing: 착륙 연출(조작 막음) → guide: 힌트·불빛 길 → hub: 허브 안내 카드 → done */
export type OnboardingPhase = "landing" | "guide" | "hub" | "done";

export interface OnboardingState {
  phase: OnboardingPhase;
  /** 지금 단계에 들어온 뒤 지난 시간 (s) */
  t: number;
  /** 보여 줄 힌트 순번. HINTS.length면 힌트를 다 봄 */
  hint: number;
}

/** 이번 프레임에 한 조작과 위치 */
export interface OnboardingInput {
  moved: boolean;
  /** 제트팩 상승 중 */
  jetpack: boolean;
  /** Shift 하강 중 */
  descend: boolean;
  inHub: boolean;
}

/** 착륙 연출 길이 (s). onboarding.md '흐름' 2 */
export const LANDING_S = 10;
/** 허브 안내 카드 표시 시간 (s). 문서에 값 없음 */
export const HUB_CARD_S = 6;
/** 힌트 순서. 해당 조작을 하면 다음으로. onboarding.md '흐름' 3 */
export const HINTS = [
  "onbHintMove",
  "onbHintJetpack",
  "onbHintDescend",
] as const satisfies readonly MessageKey[];

export function startOnboarding(first: boolean): OnboardingState {
  return { phase: first ? "landing" : "done", t: 0, hint: 0 };
}

const done: Record<number, (i: OnboardingInput) => boolean> = {
  0: (i) => i.moved,
  1: (i) => i.jetpack,
  2: (i) => i.descend,
};

export function stepOnboarding(
  s: OnboardingState,
  input: OnboardingInput,
  dt: number,
): OnboardingState {
  const t = s.t + dt;
  switch (s.phase) {
    case "landing":
      return t >= LANDING_S ? skipLanding(s) : { ...s, t };
    case "guide":
      // 힌트를 다 보지 않아도 허브에 들어가면 끝냄
      if (input.inHub) return { ...s, phase: "hub", t: 0 };
      return { ...s, t, hint: s.hint + (done[s.hint]?.(input) ? 1 : 0) };
    case "hub":
      return t >= HUB_CARD_S ? { ...s, phase: "done", t: 0 } : { ...s, t };
    case "done":
      return s;
  }
}

/** 착륙 연출을 끝내고 안내로. 다른 단계에서는 그대로 */
export function skipLanding(s: OnboardingState): OnboardingState {
  return s.phase === "landing" ? { phase: "guide", t: 0, hint: 0 } : s;
}

export function onboardingHint(s: OnboardingState): MessageKey | null {
  return s.phase === "guide" ? (HINTS[s.hint] ?? null) : null;
}
