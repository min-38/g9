import { describe, expect, test } from "vitest";
import { cameraFadeOpacity, cameraSettings, physics } from "./physics";

test("가득 찬 연료로 제트팩 상승 높이는 7.2m (movement.md)", () => {
  expect(physics.ASCEND_SPEED * physics.FUEL_MAX).toBeCloseTo(7.2);
});

describe("cameraFadeOpacity", () => {
  const C = cameraSettings;
  test("멀면 불투명, 아주 가까우면 최소, 사이는 거리에 따라 늘어남", () => {
    expect(cameraFadeOpacity(C.DISTANCE)).toBe(1);
    expect(cameraFadeOpacity(C.FADE_START)).toBe(1);
    expect(cameraFadeOpacity(C.FADE_END)).toBeCloseTo(C.FADE_MIN_OPACITY);
    expect(cameraFadeOpacity(0)).toBeCloseTo(C.FADE_MIN_OPACITY);
    const mid = cameraFadeOpacity((C.FADE_START + C.FADE_END) / 2);
    expect(mid).toBeGreaterThan(C.FADE_MIN_OPACITY);
    expect(mid).toBeLessThan(1);
  });
});
