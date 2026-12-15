import { describe, expect, it } from "vitest";
import {
  ANIM_ONCE,
  gestureDuration,
  hopPeriod,
  pickAnim,
  walkHop,
} from "./animation";
import { physics } from "./physics";
import type { PlayerState } from "./movement";

const base: PlayerState = {
  x: 0,
  y: 0,
  z: 0,
  vx: 0,
  vy: 0,
  vz: 0,
  moveState: "ground",
  descendReason: null,
  fuel: 1,
  grounded: true,
  sinceLanded: 0,
  jumpHeld: 0,
  sinceAirPress: Infinity,
  hopping: false,
  stance: 0,
};
const at = (p: Partial<PlayerState>) => ({ ...base, ...p });

describe("pickAnim", () => {
  it("지상: 정지 idle, 이동 walk", () => {
    expect(pickAnim(base, 0)).toBe("idle");
    expect(pickAnim(at({ vx: 2 }), 0)).toBe("walk");
  });
  it("짧은 점프는 ground 상태에서 공중이면 jump", () => {
    expect(pickAnim(at({ grounded: false }), 0)).toBe("jump");
  });
  it("제트팩 ascend, 부유·하강 float", () => {
    expect(pickAnim(at({ grounded: false, moveState: "ascend" }), 0)).toBe(
      "ascend",
    );
    expect(pickAnim(at({ grounded: false, moveState: "float" }), 0)).toBe(
      "float",
    );
    expect(pickAnim(at({ grounded: false, moveState: "descend" }), 0)).toBe(
      "float",
    );
  });
  it("착지 클립이 남아 있으면 land, 이동 중이어도", () => {
    expect(pickAnim(at({ vx: 2 }), 0.3)).toBe("land");
  });
  it("착석이 가장 우선", () => {
    expect(pickAnim(at({ vx: 2 }), 0.3, "wave", "sit")).toBe("sit");
  });
  it("지상 제스처는 착지·대기보다 우선, 공중이면 무시", () => {
    expect(pickAnim(base, 0.3, "num_3")).toBe("num_3");
    expect(pickAnim(at({ grounded: false }), 0, "num_3")).toBe("jump");
  });
  it("제스처 유지 시간: 기본 3초, 하이파이브 1회, 춤은 무한", () => {
    expect(gestureDuration("num_10", 3)).toBe(3);
    expect(gestureDuration("high_five", 1.2)).toBe(1.2);
    expect(gestureDuration("dance_01", 2.4)).toBe(Infinity);
    expect(gestureDuration("dance_02", 2.4)).toBe(Infinity);
    expect(ANIM_ONCE.has("dance_02")).toBe(false);
  });
});

describe("walkHop", () => {
  it("걸음 시작·끝은 땅, 가운데에서 WALK_HOP_HEIGHT", () => {
    const T = hopPeriod();
    expect(walkHop(0, physics.WALK_SPEED)).toBe(0);
    expect(walkHop(T / 2, physics.WALK_SPEED)).toBeCloseTo(
      physics.WALK_HOP_HEIGHT,
    );
    expect(walkHop(T * 1.999, physics.WALK_SPEED)).toBeCloseTo(0, 2);
  });

  it("한 걸음은 달 중력 포물선 비행 시간", () => {
    // 0.05m: 2·√(2·0.05/1.62) ≈ 0.5s
    expect(hopPeriod()).toBeCloseTo(0.497, 2);
  });

  it("느리면 낮게, 멈추면 안 뜸", () => {
    const T = hopPeriod();
    expect(walkHop(T / 2, physics.WALK_SPEED / 2)).toBeCloseTo(
      physics.WALK_HOP_HEIGHT / 2,
    );
    expect(walkHop(T / 2, 0)).toBe(0);
  });
});
