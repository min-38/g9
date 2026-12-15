import { describe, expect, test } from "vitest";
import {
  cameraFadeOpacity,
  cameraLook,
  cameraSettings,
  physics,
} from "./physics";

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

describe("cameraLook", () => {
  const DEG = Math.PI / 180;
  const min = cameraSettings.PITCH_MIN_DEG * DEG;

  test("궤도 한계 위에서는 궤도 그대로, 캐릭터를 바라봄", () => {
    const l = cameraLook(0.3, 20 * DEG);
    expect(l.orbitPitch).toBeCloseTo(20 * DEG);
    expect(l.lookingUp).toBe(false);
  });

  test("한계 아래로는 궤도는 멈추고 시선만 올라감 (지구 고도 40°를 볼 수 있음)", () => {
    const l = cameraLook(0, -40 * DEG);
    expect(l.orbitPitch).toBeCloseTo(min);
    expect(l.lookingUp).toBe(true);
    expect(Math.asin(l.dir.y) / DEG).toBeCloseTo(40);
    expect(l.dir.z).toBeLessThan(0); // yaw 0은 북쪽(-z)을 봄
  });

  test("경계에서 시선이 캐릭터 쪽 방향과 같아 튀지 않음", () => {
    const yaw = 1.1;
    const l = cameraLook(yaw, min - 1e-9);
    // 카메라 → 캐릭터 = -(궤도 방향)
    const toTarget = {
      x: -Math.cos(min) * Math.sin(yaw),
      y: -Math.sin(min),
      z: -Math.cos(min) * Math.cos(yaw),
    };
    expect(l.dir.x).toBeCloseTo(toTarget.x, 6);
    expect(l.dir.y).toBeCloseTo(toTarget.y, 6);
    expect(l.dir.z).toBeCloseTo(toTarget.z, 6);
  });
});
