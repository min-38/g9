import { describe, expect, test } from "vitest";
import {
  canMoveTo,
  clearDistance,
  getCeilingHeight,
  getSurfaceHeight,
} from "./collision";
import {
  createPlayerState,
  step,
  type MoveInput,
  type PlayerState,
} from "./movement";
import { physics } from "./physics";
import type { Heightmap } from "./terrain";

// 평평한 지형(높이 0)만 두고 구조물만 본다
const flat: Heightmap = {
  sizeM: 400,
  minH: 0,
  maxH: 0,
  samples: 401,
  heights: new Float32Array(401 * 401),
};
const world = { heightmap: flat };
const DT = 1 / 60;
const STEP = 0.05; // 60Hz에서 3m/s로 한 칸
const idle: MoveInput = { moveX: 0, moveZ: 0, jump: false, descend: false };

/** step()으로 (tx, tz)를 향해 걷기. 닿거나 maxS초가 지나면 멈춤 */
function walkTo(s: PlayerState, tx: number, tz: number, maxS = 20) {
  for (let i = 0; i < maxS / DT; i++) {
    const dx = tx - s.x;
    const dz = tz - s.z;
    const d = Math.hypot(dx, dz);
    if (d < 0.1) break;
    s = step(s, { ...idle, moveX: dx / d, moveZ: dz / d }, DT, world);
  }
  return s;
}

/** (x, z) 바닥에서 시작 */
const floorAt = (x: number, z: number): PlayerState => ({
  ...createPlayerState(world, x, z),
  y: 0,
});

/** y 높이에서 떨어뜨려 내려앉은 상태 */
function dropAt(x: number, y: number, z: number) {
  let s: PlayerState = { ...floorAt(x, z), y, grounded: false };
  for (let i = 0; i < 20 / DT && !s.grounded; i++) s = step(s, idle, DT, world);
  return s;
}

describe("돔 지붕 높이(위에서 볼 때)", () => {
  test("허브 중심 6m, 북쪽 가장자리 0m", () => {
    expect(getSurfaceHeight(flat, 0, 0)).toBeCloseTo(6);
    expect(getSurfaceHeight(flat, 0, -6)).toBeCloseTo(0);
    expect(getSurfaceHeight(flat, 0, -3)).toBeCloseTo(6 * Math.sqrt(0.75));
  });

  test("열람실·라운지 중심 4.5m, 에어록 3m, 통로 2.5m", () => {
    expect(getSurfaceHeight(flat, 14, 0)).toBeCloseTo(4.5);
    expect(getSurfaceHeight(flat, -14, 0)).toBeCloseTo(4.5);
    expect(getSurfaceHeight(flat, 0, 11)).toBe(3);
    expect(getSurfaceHeight(flat, 8, 0)).toBe(2.5);
    expect(getSurfaceHeight(flat, 0, 7.5)).toBe(2.5);
  });

  test("실내에서는 발 아래가 바닥, 머리 위가 천장", () => {
    expect(getSurfaceHeight(flat, 0, 0, 0)).toBe(0);
    expect(getCeilingHeight(0, 0, 0)).toBeCloseTo(5.8);
    expect(getCeilingHeight(8, 0, 0)).toBeCloseTo(2.3);
    expect(getCeilingHeight(0, 11, 0)).toBeCloseTo(2.8);
  });
});

describe("남쪽 해치에서 열람실·라운지까지 걸어감", () => {
  test("해치 → 에어록 → 통로 → 허브 → 열람실 → 허브 → 라운지", () => {
    let s = floorAt(0, 25);
    for (const [x, z] of [
      [0, 11], // 에어록
      [0, 7.5], // 통로
      [0, 0], // 허브
      [14, 0], // 열람실
      [0, 0],
      [-12.8, 0], // 라운지 (중앙은 테이블)
    ]) {
      s = walkTo(s, x, z);
      expect(Math.hypot(s.x - x, s.z - z)).toBeLessThan(0.15);
      expect(s.y).toBeCloseTo(0); // 지붕에 오르지 않고 바닥으로
      expect(s.grounded).toBe(true);
    }
  });
});

describe("기지 외벽을 뚫지 못함", () => {
  test.each([
    {
      name: "북쪽에서 허브로",
      from: [0, -20],
      to: [0, 0],
      stop: (x: number, z: number) => z < -5.8,
    },
    {
      name: "동쪽에서 열람실로",
      from: [40, 0],
      to: [14, 0],
      stop: (x: number) => x > 18,
    },
    {
      name: "서쪽에서 라운지로",
      from: [-40, 0],
      to: [-14, 0],
      stop: (x: number) => x < -18,
    },
    {
      name: "동쪽에서 에어록 옆벽으로",
      from: [10, 11],
      to: [0, 11],
      stop: (x: number) => x > 2,
    },
    {
      name: "동쪽에서 에어록 통로 옆벽으로",
      from: [6, 7.5],
      to: [0, 7.5],
      stop: (x: number) => x > 1.25,
    },
    {
      name: "남쪽에서 열람실 통로 옆벽으로",
      from: [8, 6],
      to: [8, 0],
      stop: (x: number, z: number) => z > 1.25,
    },
  ])("밖: $name", ({ from, to, stop }) => {
    const s = walkTo(floorAt(from[0], from[1]), to[0], to[1], 30);
    expect(stop(s.x, s.z)).toBe(true);
    expect(s.y).toBeLessThan(1);
  });

  test.each([
    {
      name: "허브에서 북쪽 벽으로",
      from: [0, 0],
      to: [0, -10],
      stop: (x: number, z: number) => z > -5.8,
    },
    {
      name: "열람실에서 동쪽 벽으로",
      from: [14, 0],
      to: [20, 0],
      stop: (x: number) => x < 17.8,
    },
    {
      name: "라운지에서 서쪽 벽으로",
      from: [-13, 3],
      to: [-20, 3],
      stop: (x: number) => x > -17.8,
    },
    {
      name: "통로에서 남쪽 벽으로",
      from: [8, 0],
      to: [8, 5],
      stop: (x: number, z: number) => z < 1.25,
    },
    {
      name: "에어록에서 동쪽 벽으로",
      from: [0, 11],
      to: [5, 11],
      stop: (x: number) => x < 2,
    },
    {
      name: "허브 출입구 옆 벽(동남쪽)으로",
      from: [3, 3],
      to: [8, 8],
      stop: (x: number, z: number) => Math.hypot(x, z) < 6,
    },
  ])("안: $name", ({ from, to, stop }) => {
    const s = walkTo(floorAt(from[0], from[1]), to[0], to[1], 30);
    expect(stop(s.x, s.z)).toBe(true);
    expect(s.y).toBeCloseTo(0);
  });

  test("발 높이에서 몸 반지름만큼 떨어져 멈춤", () => {
    // 열람실 통로 남쪽 벽 안쪽 면 z = 1.05
    expect(canMoveTo(flat, 0, 8, 0.6, 8, 0.64)).toBe(true);
    expect(canMoveTo(flat, 0, 8, 0.64, 8, 0.68)).toBe(false);
  });

  test("비스듬히 걸어도 벽에 몸이 묻히지 않고 벽을 따라 미끄러짐", () => {
    let x = 6, z = 0;
    for (let i = 0; i < 150; i++) {
      const dx = 0.02, dz = 0.02;
      if (canMoveTo(flat, 0, x, z, x + dx, z + dz)) { x += dx; z += dz; }
      else if (canMoveTo(flat, 0, x, z, x + dx, z)) x += dx;
      else if (canMoveTo(flat, 0, x, z, x, z + dz)) z += dz;
    }
    expect(z).toBeLessThanOrEqual(1.05 - physics.BODY_RADIUS + 1e-6);
    expect(x).toBeGreaterThan(8.9);
  });
});

describe("천장에 머리가 닿음", () => {
  test.each([
    { name: "허브", x: 0, z: 0, ceiling: 5.8 },
    { name: "통로", x: 8, z: 0, ceiling: 2.3 },
    { name: "에어록", x: 0, z: 11, ceiling: 2.8 },
  ])("$name에서 점프", ({ x, z, ceiling }) => {
    let s = floorAt(x, z);
    let top = 0;
    s = step(s, { ...idle, jump: true }, DT, world);
    for (let i = 0; i < 6 / DT; i++) {
      s = step(s, idle, DT, world);
      top = Math.max(top, s.y);
    }
    expect(top + physics.BODY_HEIGHT).toBeLessThanOrEqual(
      ceiling - physics.CEILING_MARGIN + 1e-6,
    );
    expect(s.grounded).toBe(true);
    expect(s.y).toBeCloseTo(0);
  });
});

describe("지붕 위에 설 수 있음", () => {
  test.each([
    { name: "허브", x: 0.5, z: 0.5, y: 5.9 },
    { name: "열람실", x: 14, z: 0, y: 4.5 },
    { name: "라운지", x: -14, z: 0, y: 4.5 },
    { name: "에어록", x: 0, z: 11, y: 3 },
    { name: "열람실 통로", x: 8, z: 0, y: 2.5 },
  ])("$name 위에 내려앉음", ({ x, z, y }) => {
    const s = dropAt(x, 12, z);
    expect(s.y).toBeGreaterThan(y - 0.05);
  });

  test("허브 꼭대기 근처 완만한 곳은 걸어다닐 수 있음", () => {
    const s = walkTo(dropAt(0, 8, 0), 1, 0, 3);
    expect(s.x).toBeGreaterThan(0.85);
    expect(s.y).toBeGreaterThan(5.8);
  });
});

describe("실내 소품", () => {
  test("라운지 테이블 앞에서 몸 반지름만큼 떨어져 멈춤", () => {
    // 테이블 동쪽 끝 x = -13.59
    const s = walkTo(floorAt(-12.5, 0), -16, 0, 5);
    expect(s.x).toBeGreaterThan(-13.59 + physics.BODY_RADIUS - 0.06);
    expect(s.y).toBeCloseTo(0);
  });

  test("곡선 소파와 테이블 사이를 지나갈 수 있음", () => {
    // 소파 앞(테이블 서쪽) 호를 따라 남 → 북
    // 소파 호 중심(-14.26, 0)에서 반지름 1.28: 테이블(0.71)과 좌석 앞(1.85) 사이, 몸 반지름 0.4씩 띄움
    const at = (deg: number) => [-14.26 + 1.28 * Math.cos((deg * Math.PI) / 180), 1.28 * Math.sin((deg * Math.PI) / 180)];
    let s = floorAt(at(60)[0], at(60)[1]);
    for (const [x, z] of [90, 135, 180, 225, 270, 300].map(at)) {
      s = walkTo(s, x, z, 5);
      expect(Math.hypot(s.x - x, s.z - z)).toBeLessThan(0.15);
    }
  });

  test("소파 등받이 쪽에서는 막힘", () => {
    const s = walkTo(floorAt(-17.2, 0), -14.3, 0, 5);
    expect(s.x).toBeLessThan(-16.79 + 0.01);
  });

  test("돌려 놓은 허브 벤치도 막음", () => {
    // 북동 벤치 중심 (4.15, -2.16), 허브 중심에서 다가감
    const s = walkTo(floorAt(1.5, -0.8), 4.15, -2.16, 5);
    expect(Math.hypot(s.x - 4.15, s.z + 2.16)).toBeGreaterThan(0.6);
  });

  test("러그는 막지 않고, 벤치 위에는 내려앉을 수 있음", () => {
    expect(canMoveTo(flat, 0, 1.9, 0, 1.95, 0)).toBe(true);
    expect(dropAt(4.15, 2, -2.16).y).toBeCloseTo(0.45, 2);
  });

  test("출입구·통로·에어록 걷는 폭 안에 소품이 없음", () => {
    // 천장(2.3m) 아래 1.9m까지 설 곳이 바닥(0)뿐이어야 함
    const h = 1.25 - physics.BODY_RADIUS;
    const floor = (x: number, z: number) => getSurfaceHeight(flat, x, z, 1.9);
    for (let t = -h; t <= h; t += 0.05) {
      for (let x = 5; x <= 11; x += 0.05) {
        expect(floor(x, t)).toBe(0); // 허브 ↔ 열람실
        expect(floor(-x, t)).toBe(0); // 허브 ↔ 라운지
      }
      for (let z = 5; z <= 15; z += 0.05) expect(floor(t, z)).toBe(0); // 허브 ↔ 에어록 ↔ 해치
    }
  });
});

describe("통로와 돔 사이 지붕에 틈이 없음", () => {
  // 통로 위(높이 2.5m)를 돔 쪽으로 걸을 때 표면이 2.5m 아래로 꺼지지 않아야 함
  test.each([
    { name: "열람실 통로 → 허브", x: 8, z: 0, dx: -1, dz: 0 },
    { name: "열람실 통로 → 열람실", x: 8, z: 1.2, dx: 1, dz: 0 },
    { name: "라운지 통로 → 허브", x: -8, z: -1.2, dx: 1, dz: 0 },
    { name: "라운지 통로 → 라운지", x: -8, z: 0, dx: -1, dz: 0 },
    { name: "에어록 통로 → 허브", x: 1.2, z: 7.5, dx: 0, dz: -1 },
  ])("$name", ({ x, z, dx, dz }) => {
    for (let i = 0; i <= 60; i++) {
      expect(
        getSurfaceHeight(flat, x + dx * i * STEP, z + dz * i * STEP),
      ).toBeGreaterThanOrEqual(2.5);
    }
  });
});

describe("clearDistance", () => {
  test("막힌 것이 없으면 maxDist", () => {
    expect(clearDistance(flat, 100, 2, 50, 0, 0, 1, 10, 0.3)).toBe(10);
  });

  test("허브 돔이 가로막으면 돔 앞에서 멈춤", () => {
    const d = clearDistance(flat, 0, 1, -20, 0, 0, 1, 30, 0.3);
    expect(d).toBeGreaterThan(13.5);
    expect(d).toBeLessThan(14.2);
  });

  test("아래로 향하면 지면 margin 위에서 멈춤", () => {
    const d = clearDistance(flat, 100, 2, 50, 0, -1, 0, 10, 0.3);
    expect(d).toBeCloseTo(1.6, 1);
  });

  test("실내에서는 벽 앞에서 멈춤", () => {
    // 허브 중심 높이 1m에서 북쪽: 안쪽 면 약 5.7m
    const d = clearDistance(flat, 0, 1, 0, 0, 0, -1, 12, 0.3);
    expect(d).toBeGreaterThan(5.3);
    expect(d).toBeLessThan(5.8);
  });
});
