import { describe, expect, it } from "vitest";
import { pickAnim } from "./animation";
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
    expect(pickAnim(at({ vx: 2 }), 0.3, true)).toBe("sit");
  });
});
