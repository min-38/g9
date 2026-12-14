import { describe, expect, test } from "vitest";
import { canMoveTo, clearDistance, getSurfaceHeight } from "./collision";
import type { Heightmap } from "./terrain";

// 평평한 지형(높이 0)만 두고 구조물만 본다
const flat: Heightmap = {
  sizeM: 400,
  minH: 0,
  maxH: 0,
  samples: 401,
  heights: new Float32Array(401 * 401),
};
const STEP = 0.05; // 60Hz에서 3m/s로 한 칸

/** 발 높이를 표면에 붙인 채 (x, z)에서 (dx, dz) 방향으로 n칸 걷고 멈춘 위치 */
function walk(x: number, z: number, dx: number, dz: number, n: number) {
  let y = getSurfaceHeight(flat, x, z);
  for (let i = 0; i < n; i++) {
    const nx = x + dx * STEP;
    const nz = z + dz * STEP;
    if (!canMoveTo(flat, y, x, z, nx, nz)) break;
    x = nx;
    z = nz;
    y = getSurfaceHeight(flat, x, z);
  }
  return { x, z, y };
}

describe("돔 충돌 높이", () => {
  test("허브 중심 6m, 가장자리 0m", () => {
    expect(getSurfaceHeight(flat, 0, 0)).toBeCloseTo(6);
    // 북쪽 가장자리(동·서·남은 통로가 붙어 있음)
    expect(getSurfaceHeight(flat, 0, -6)).toBeCloseTo(0);
    expect(getSurfaceHeight(flat, 0, 3)).toBeCloseTo(6 * Math.sqrt(0.75));
  });

  test("열람실·라운지 중심 4.5m", () => {
    expect(getSurfaceHeight(flat, 14, 0)).toBeCloseTo(4.5);
    expect(getSurfaceHeight(flat, -14, 0)).toBeCloseTo(4.5);
  });

  test("에어록 3m, 통로 2.5m", () => {
    expect(getSurfaceHeight(flat, 0, 11)).toBe(3);
    expect(getSurfaceHeight(flat, 8, 0)).toBe(2.5);
    expect(getSurfaceHeight(flat, 0, 7.5)).toBe(2.5);
  });
});

describe("기지 외벽을 뚫지 못함", () => {
  test("북쪽에서 허브로 걸어가면 돔 옆에서 멈춤", () => {
    const end = walk(0, -20, 0, 1, 1000);
    expect(end.z).toBeLessThan(-5);
    expect(end.y).toBeLessThan(1);
  });

  test("남쪽에서 에어록으로 걸어가면 벽 앞에서 멈춤", () => {
    const end = walk(0, 30, 0, -1, 1000);
    expect(end.z).toBeGreaterThanOrEqual(13);
  });

  test("동쪽에서 열람실로 걸어가면 돔 옆에서 멈춤", () => {
    const end = walk(40, 0, -1, 0, 1000);
    expect(end.x).toBeGreaterThan(17);
  });
});

describe("통로와 돔 사이에 틈이 없음", () => {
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
    // (0, 1, -20)에서 남쪽(+z)으로: 높이 1.3m 아래 돔 표면(반지름 약 5.86m)에 닿기 전
    const d = clearDistance(flat, 0, 1, -20, 0, 0, 1, 30, 0.3);
    expect(d).toBeGreaterThan(13.5);
    expect(d).toBeLessThan(14.2);
  });

  test("아래로 향하면 지면 margin 위에서 멈춤", () => {
    const d = clearDistance(flat, 100, 2, 50, 0, -1, 0, 10, 0.3);
    expect(d).toBeCloseTo(1.6, 1);
  });
});

describe("돔 위에 설 수 있음", () => {
  test("허브 꼭대기에 내려앉으면 표면 높이에 섬", () => {
    expect(getSurfaceHeight(flat, 0.5, 0.5)).toBeGreaterThan(5.9);
  });

  test("꼭대기 근처 완만한 곳은 걸어다닐 수 있음", () => {
    const end = walk(0, 0, 1, 0, 20);
    expect(end.x).toBeCloseTo(1);
  });
});
