import { describe, expect, test } from "vitest";
import {
  createPlayerState,
  step,
  type MoveInput,
  type PlayerState,
} from "./movement";
import { physics, TICK_HZ } from "./physics";
import type { Heightmap } from "./terrain";

const DT = 1 / TICK_HZ;
const world = {
  heightmap: {
    sizeM: 400,
    minH: 0,
    maxH: 0,
    samples: 401,
    heights: new Float32Array(401 * 401),
  } satisfies Heightmap,
};
const IDLE: MoveInput = { moveX: 0, moveZ: 0, jump: false, descend: false };
// 구조물이 없는 평지
const START = { x: 100, z: 50 };

function run(
  s: PlayerState,
  input: MoveInput,
  seconds: number,
  onTick?: (s: PlayerState) => void,
) {
  for (let i = 0; i < Math.round(seconds * TICK_HZ); i++) {
    s = step(s, input, DT, world);
    onTick?.(s);
  }
  return s;
}

describe("점프", () => {
  test("짧게 누르면 약 0.5m 뛰고 약 1.6초 뒤 착지", () => {
    let s = createPlayerState(world, START.x, START.z);
    s = run(s, { ...IDLE, jump: true }, 0.1);
    let maxY = s.y;
    let airTime = 0.1;
    while (!s.grounded) {
      s = step(s, IDLE, DT, world);
      maxY = Math.max(maxY, s.y);
      airTime += DT;
    }
    expect(maxY).toBeCloseTo(physics.JUMP_HEIGHT, 1);
    expect(airTime).toBeCloseTo(
      (2 * Math.sqrt(2 * physics.GRAVITY * physics.JUMP_HEIGHT)) /
        physics.GRAVITY,
      1,
    );
    expect(s.moveState).toBe("ground");
    expect(s.fuel).toBe(physics.FUEL_MAX);
  });
});

describe("제트팩·연료", () => {
  test("꾹 누르면 약 7.4m에서 연료가 다 떨어지고 자유낙하로 착지", () => {
    let s = createPlayerState(world, START.x, START.z);
    while (s.fuel > 0) s = step(s, { ...IDLE, jump: true }, DT, world);
    expect(s.y).toBeGreaterThan(7.3);
    expect(s.y).toBeLessThan(7.5);
    expect(s.moveState).toBe("ground");
    expect(s.grounded).toBe(false);
    const vy = s.vy;
    s = step(s, { ...IDLE, jump: true }, DT, world);
    expect(s.vy).toBeCloseTo(vy - physics.GRAVITY * DT);
    s = run(s, { ...IDLE, jump: true }, 10);
    expect(s.grounded).toBe(true);
  });

  test("상승 1초에 연료 1초분 사용", () => {
    let s = createPlayerState(world, START.x, START.z);
    s = run(s, { ...IDLE, jump: true }, physics.HOLD_THRESHOLD + 1);
    expect(s.moveState).toBe("ascend");
    expect(s.fuel).toBeCloseTo(physics.FUEL_MAX - 1, 1);
  });

  test("떼면 그 높이에 떠 있음", () => {
    let s = createPlayerState(world, START.x, START.z);
    s = run(s, { ...IDLE, jump: true }, 1.5);
    const y = s.y;
    s = run(s, IDLE, 5);
    expect(s.moveState).toBe("float");
    expect(s.y).toBeGreaterThan(y);
    expect(s.y - y).toBeLessThan(1);
    expect(Math.abs(s.vy)).toBeLessThan(0.01);
  });

  test("착지 0.5초 뒤부터 충전, 약 6초에 가득", () => {
    let s: PlayerState = {
      ...createPlayerState(world, START.x, START.z),
      fuel: 0,
      sinceLanded: 0,
    };
    s = run(s, IDLE, physics.FUEL_RECHARGE_DELAY - 0.05);
    expect(s.fuel).toBe(0);
    s = run(s, IDLE, 0.05 + physics.FUEL_RECHARGE_TIME / 2);
    expect(s.fuel).toBeCloseTo(physics.FUEL_MAX / 2, 1);
    s = run(s, IDLE, physics.FUEL_RECHARGE_TIME / 2 + 0.05);
    expect(s.fuel).toBe(physics.FUEL_MAX);
  });

  test("공중에서는 충전 없음", () => {
    let s = createPlayerState(world, START.x, START.z);
    s = run(s, { ...IDLE, jump: true }, 1.5);
    const fuel = s.fuel;
    s = run(s, IDLE, 3);
    expect(s.fuel).toBe(fuel);
  });
});

describe("하강", () => {
  function floating() {
    let s = createPlayerState(world, START.x, START.z);
    s = run(s, { ...IDLE, jump: true }, 2);
    return run(s, IDLE, 1);
  }

  test("Shift로 DESCEND_SPEED 하강, 떼면 다시 부유", () => {
    let s = run(floating(), { ...IDLE, descend: true }, 0.5);
    expect(s.descendReason).toBe("shift");
    expect(s.vy).toBeCloseTo(-physics.DESCEND_SPEED);
    s = run(s, IDLE, 0.1);
    expect(s.moveState).toBe("float");
  });

  test("공중 두 번 탭이면 자동 착지", () => {
    let s = floating();
    s = run(s, { ...IDLE, jump: true }, 0.05);
    s = run(s, IDLE, 0.1);
    s = run(s, { ...IDLE, jump: true }, 0.05);
    expect(s.descendReason).toBe("autoland");
    s = run(s, IDLE, 0.5);
    expect(s.vy).toBeCloseTo(-physics.AUTOLAND_SPEED);
    s = run(s, IDLE, 10);
    expect(s.grounded).toBe(true);
    expect(s.moveState).toBe("ground");
  });

  test("탭 간격이 0.3초를 넘으면 자동 착지 아님", () => {
    let s = floating();
    s = run(s, { ...IDLE, jump: true }, 0.05);
    s = run(s, IDLE, 0.4);
    s = run(s, { ...IDLE, jump: true }, 0.05);
    expect(s.moveState).toBe("float");
  });
});

describe("수평 이동", () => {
  test("공중 수평 속도는 WALK_SPEED 이하", () => {
    let s = createPlayerState(world, START.x, START.z);
    s = run(s, { ...IDLE, jump: true }, 2);
    let max = 0;
    run(
      s,
      { ...IDLE, moveX: 1 },
      10,
      (t) => (max = Math.max(max, Math.hypot(t.vx, t.vz))),
    );
    expect(max).toBeLessThanOrEqual(physics.WALK_SPEED + 1e-9);
  });

  test("제트팩 공중에서 입력을 놓아도 수평 속도 유지(진공)", () => {
    let s = createPlayerState(world, START.x, START.z);
    s = run(s, { ...IDLE, jump: true }, 2);
    s = run(s, { ...IDLE, moveX: 1 }, 3);
    const vx = s.vx;
    s = run(s, IDLE, 1);
    expect(vx).toBeGreaterThan(0.5);
    expect(s.vx).toBeCloseTo(vx);
  });

  test("점프 중에는 WASD로 수평 속도가 바뀌지 않음", () => {
    let s = createPlayerState(world, START.x, START.z);
    s = run(s, { ...IDLE, moveX: 1 }, 3);
    const vx = s.vx;
    s = step(s, { ...IDLE, jump: true, moveX: 1 }, DT, world);
    s = run(s, { ...IDLE, moveZ: 1 }, 0.5);
    expect(s.grounded).toBe(false);
    expect(s.vx).toBeCloseTo(vx);
    expect(s.vz).toBe(0);
  });

  test("지상: 정지에서 약 1.2초에 WALK_SPEED", () => {
    let s = createPlayerState(world, START.x, START.z);
    s = run(s, { ...IDLE, moveX: 1 }, 1);
    expect(s.vx).toBeLessThan(physics.WALK_SPEED);
    s = run(s, { ...IDLE, moveX: 1 }, 0.3);
    expect(s.vx).toBeCloseTo(physics.WALK_SPEED);
    s = run(s, { ...IDLE, moveX: 1 }, 3);
    expect(s.vx).toBeCloseTo(physics.WALK_SPEED);
  });
});

describe("고도·경계", () => {
  test("고도는 지면 + ALTITUDE_CAP을 넘지 않음", () => {
    let s: PlayerState = {
      ...createPlayerState(world, START.x, START.z),
      y: physics.ALTITUDE_CAP - 0.1,
      grounded: false,
      moveState: "ascend",
      jumpHeld: 1,
    };
    s = run(s, { ...IDLE, jump: true }, 1);
    expect(s.y).toBeLessThanOrEqual(physics.ALTITUDE_CAP);
  });

  test("180m 밖에 서 있으면 중심 쪽으로 밀려남", () => {
    let s = createPlayerState(world, 190, 0);
    s = run(s, IDLE, 3);
    expect(s.x).toBeLessThan(190);
  });

  test("바깥으로 계속 걸어도 200m를 넘지 못함", () => {
    let s = createPlayerState(world, 150, 0);
    let max = 0;
    run(
      s,
      { ...IDLE, moveX: 1 },
      60,
      (t) => (max = Math.max(max, Math.hypot(t.x, t.z))),
    );
    expect(max).toBeLessThanOrEqual(200);
  });

  test("바깥으로 날아가도 200m를 넘지 못함", () => {
    let s: PlayerState = {
      ...createPlayerState(world, 199, 0),
      vx: 3,
      grounded: false,
      moveState: "float",
    };
    s = run(s, { ...IDLE, moveX: 1 }, 5);
    expect(Math.hypot(s.x, s.z)).toBeLessThanOrEqual(200);
  });
});

describe("기지 벽·돔", () => {
  test("걸어서 허브 벽을 뚫지 못함", () => {
    let s = createPlayerState(world, 0, -20);
    s = run(s, { ...IDLE, moveZ: 1 }, 20);
    expect(s.z).toBeLessThan(-5);
    expect(s.y).toBeLessThan(1);
  });

  test("허브 위에 내려앉으면 돔 표면에 섬", () => {
    let s: PlayerState = {
      ...createPlayerState(world, 0.5, 0.5),
      y: 7,
      grounded: false,
      moveState: "float",
    };
    s = run(s, { ...IDLE, descend: true }, 3);
    expect(s.grounded).toBe(true);
    expect(s.y).toBeGreaterThan(5.9);
  });

  test("통로 지붕 끝에서 걸어 나가면 순간이동 없이 떨어짐", () => {
    let s = createPlayerState(world, 8, 0);
    expect(s.y).toBe(2.5);
    let minStepDrop = 0;
    let prevY = s.y;
    s = run(s, { ...IDLE, moveZ: 1 }, 6, (t) => {
      minStepDrop = Math.max(minStepDrop, prevY - t.y);
      prevY = t.y;
    });
    expect(s.y).toBe(0);
    expect(minStepDrop).toBeLessThan(0.2);
  });

  test("돔 가장자리(45° 넘는 곳)에 서면 미끄러져 내려감", () => {
    let s: PlayerState = {
      ...createPlayerState(world, 0, -5.5),
      grounded: true,
    };
    s = run(s, IDLE, 5);
    expect(s.z).toBeLessThan(-5.9);
    expect(s.y).toBeLessThan(0.5);
  });
});
