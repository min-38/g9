import { describe, expect, test } from "vitest";
import {
  LANDER,
  LANDING_PAD,
  LANDING_PAD_HEIGHT,
  SPAWN,
  cameraSettings as C,
} from "@g9/shared";
import { LANDING_S } from "./flow";
import {
  END_CAM_YAW,
  LANDER_FEET,
  TOUCHDOWN_S,
  landerDrop,
  landingShot,
  walkerPose,
} from "./landing";

const ground = () => 0;

describe("착륙 연출 동선", () => {
  test("착륙선은 30m에서 감속하며 내려와 7초에 닿음", () => {
    expect(landerDrop(0)).toBe(30);
    expect(landerDrop(TOUCHDOWN_S)).toBe(0);
    expect(landerDrop(LANDING_S)).toBe(0);
    // 닿기 직전 0.1초 동안 거의 움직이지 않음(감속)
    expect(landerDrop(TOUCHDOWN_S - 0.1)).toBeLessThan(0.01);
    for (let t = 0.5; t <= TOUCHDOWN_S; t += 0.5)
      expect(landerDrop(t)).toBeLessThan(landerDrop(t - 0.5));
  });

  test("캐릭터는 착륙 전에 숨고, 계단을 내려와 10초에 스폰 상판 위에 섬", () => {
    expect(walkerPose(TOUCHDOWN_S - 0.1).visible).toBe(false);
    const top = walkerPose(TOUCHDOWN_S);
    expect(top.visible && top.walking).toBe(true);
    expect(top.y).toBeGreaterThan(LANDING_PAD_HEIGHT + 0.5);
    const end = walkerPose(LANDING_S);
    expect(end.walking).toBe(false);
    expect(end.x).toBeCloseTo(SPAWN.x);
    expect(end.z).toBeCloseTo(SPAWN.z);
    expect(end.y).toBeCloseTo(LANDING_PAD_HEIGHT);
    // 내려가기만 함
    for (let t = TOUCHDOWN_S + 0.1; t <= LANDING_S; t += 0.1)
      expect(walkerPose(t).y).toBeLessThanOrEqual(walkerPose(t - 0.1).y);
  });

  test("착지 먼지 자리는 착륙선 다리 네 곳", () => {
    expect(LANDER_FEET).toHaveLength(4);
    for (const f of LANDER_FEET)
      expect(Math.hypot(f.x - LANDING_PAD.x, f.z - LANDING_PAD.z)).toBeCloseTo(
        LANDER.radius,
      );
  });

  test("하강 중 카메라는 고정 자리에서 착륙선을 봄", () => {
    const a = landingShot(0, ground);
    const b = landingShot(TOUCHDOWN_S - 1, ground);
    expect(b.cam).toEqual(a.cam);
    expect(a.look[1]).toBeGreaterThan(b.look[1]);
    expect(a.look[0]).toBe(LANDING_PAD.x);
  });

  test("연출 끝 카메라는 3인칭 시작 자리와 같고 착륙선 밖", () => {
    const { cam, look } = landingShot(LANDING_S, ground);
    expect(look[0]).toBeCloseTo(SPAWN.x);
    expect(look[1]).toBeCloseTo(LANDING_PAD_HEIGHT + C.TARGET_HEIGHT);
    expect(look[2]).toBeCloseTo(SPAWN.z);
    const dx = cam[0] - look[0];
    const dy = cam[1] - look[1];
    const dz = cam[2] - look[2];
    expect(Math.hypot(dx, dy, dz)).toBeCloseTo(C.DISTANCE);
    expect(Math.atan2(dx, dz)).toBeCloseTo(
      Math.atan2(Math.sin(END_CAM_YAW), Math.cos(END_CAM_YAW)),
    );
    expect(Math.asin(dy / C.DISTANCE)).toBeCloseTo(
      (C.PITCH_DEFAULT_DEG * Math.PI) / 180,
    );
    // 연출 내내 카메라가 착륙선 동체 안으로 들어가지 않음
    for (let t = 0; t <= LANDING_S; t += 0.25) {
      const c = landingShot(t, ground).cam;
      expect(
        Math.hypot(c[0] - LANDING_PAD.x, c[2] - LANDING_PAD.z),
      ).toBeGreaterThan(LANDER.radius + 1);
    }
  });
});
