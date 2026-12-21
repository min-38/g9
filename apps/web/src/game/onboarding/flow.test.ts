import { describe, expect, test } from "vitest";
import {
  HINTS,
  HUB_CARD_S,
  LANDING_S,
  onboardingHint,
  skipLanding,
  startOnboarding,
  stepOnboarding,
  type OnboardingInput,
  type OnboardingState,
} from "./flow";

const idle: OnboardingInput = {
  moved: false,
  jetpack: false,
  descend: false,
  inHub: false,
};
const run = (s: OnboardingState, input: Partial<OnboardingInput>, dt = 0.1) =>
  stepOnboarding(s, { ...idle, ...input }, dt);

describe("온보딩 단계", () => {
  test("처음이면 착륙 연출, 본 적 있으면 끝난 상태로 시작", () => {
    expect(startOnboarding(true).phase).toBe("landing");
    expect(startOnboarding(false).phase).toBe("done");
  });

  test("착륙 연출은 10초 뒤 안내로, 연출 중 조작은 무시", () => {
    let s = startOnboarding(true);
    s = run(s, { moved: true, inHub: true }, LANDING_S - 0.01);
    expect(s.phase).toBe("landing");
    s = run(s, {}, 0.02);
    expect(s).toEqual({ phase: "guide", t: 0, hint: 0 });
  });

  test("건너뛰기는 착륙 연출에서만", () => {
    expect(skipLanding(startOnboarding(true)).phase).toBe("guide");
    const hub: OnboardingState = { phase: "hub", t: 1, hint: 3 };
    expect(skipLanding(hub)).toBe(hub);
  });

  test("힌트는 해당 조작을 해야 순서대로 넘어감", () => {
    let s = skipLanding(startOnboarding(true));
    expect(onboardingHint(s)).toBe(HINTS[0]);
    s = run(s, { jetpack: true, descend: true }); // 순서가 아닌 조작
    expect(s.hint).toBe(0);
    s = run(s, { moved: true });
    expect(onboardingHint(s)).toBe(HINTS[1]);
    s = run(s, { jetpack: true });
    expect(onboardingHint(s)).toBe(HINTS[2]);
    s = run(s, { descend: true });
    expect(onboardingHint(s)).toBeNull();
    expect(s.phase).toBe("guide");
  });

  test("힌트 중이라도 허브에 들어가면 카드 6초 뒤 끝", () => {
    let s = run(skipLanding(startOnboarding(true)), { inHub: true });
    expect(s.phase).toBe("hub");
    expect(onboardingHint(s)).toBeNull();
    s = run(s, {}, HUB_CARD_S - 0.01);
    expect(s.phase).toBe("hub");
    s = run(s, {}, 0.02);
    expect(s.phase).toBe("done");
    expect(run(s, { inHub: true })).toBe(s);
  });
});
