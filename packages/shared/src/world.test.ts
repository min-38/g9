import { describe, expect, test } from "vitest";
import { getSurfaceHeight } from "./collision";
import type { Heightmap } from "./terrain";
import {
  AIRLOCK_HATCH,
  FLAT_ZONES,
  LANDER,
  LANDER_ROTATION_Y,
  LANDER_STAIR,
  LANDING_PAD,
  LANDING_PAD_HEIGHT,
  PLACEMENTS,
  SPAWN,
  STRUCTURES,
} from "./world";

const flat: Heightmap = {
  sizeM: 400,
  minH: 0,
  maxH: 0,
  samples: 401,
  heights: new Float32Array(401 * 401),
};
const at = (x: number, z: number) => (p: { x: number; z: number }) =>
  p.x === x && p.z === z;

describe("착륙장 배치", () => {
  const { x, z } = LANDING_PAD;
  // 착륙선 로컬 +Z(계단 쪽)로 d만큼 간 월드 좌표
  const out = (d: number) =>
    [
      x + Math.sin(LANDER_ROTATION_Y) * d,
      z + Math.cos(LANDER_ROTATION_Y) * d,
    ] as const;

  test("모델·충돌체·평탄 구역이 같은 중심", () => {
    expect(PLACEMENTS.find((p) => p.model === "landing_pad")).toMatchObject({
      x,
      z,
    });
    expect(FLAT_ZONES.find((f) => f.name === "landing_pad")).toMatchObject({
      x,
      z,
    });
    expect(
      STRUCTURES.filter((s) => s.kind === "cylinder" && at(x, z)(s)),
    ).toHaveLength(2); // 상판, 착륙선
  });

  test("착륙선은 착륙장 중심 상판 위", () => {
    expect(PLACEMENTS.find((p) => p.model === "lander")).toMatchObject({
      x,
      z,
      y: LANDING_PAD_HEIGHT,
    });
    expect(getSurfaceHeight(flat, x, z)).toBeCloseTo(
      LANDING_PAD_HEIGHT + LANDER.height,
    );
  });

  test("착륙선 계단 디딤판마다 그 높이에 섬", () => {
    const [first, second] = LANDER_STAIR.steps;
    expect(getSurfaceHeight(flat, ...out(2.5))).toBeCloseTo(
      LANDING_PAD_HEIGHT + first!.top,
    );
    expect(getSurfaceHeight(flat, ...out(2.3))).toBeCloseTo(
      LANDING_PAD_HEIGHT + second!.top,
    );
  });

  test("스폰은 착륙선 밖, 상판 위", () => {
    const d = Math.hypot(SPAWN.x - x, SPAWN.z - z);
    expect(d).toBeGreaterThan(LANDER.stairEnd + 0.4);
    expect(d).toBeLessThan(LANDING_PAD.radius - 0.4);
    expect(getSurfaceHeight(flat, SPAWN.x, SPAWN.z)).toBeCloseTo(
      LANDING_PAD_HEIGHT,
    );
  });

  test("계단이 외부 해치를 향함", () => {
    const [sx, sz] = out(1);
    const toHatch = Math.atan2(AIRLOCK_HATCH.x - x, AIRLOCK_HATCH.z - z);
    expect(Math.atan2(sx - x, sz - z)).toBeCloseTo(toHatch);
    expect(
      Math.hypot(SPAWN.x - x, SPAWN.z - z) +
        Math.hypot(AIRLOCK_HATCH.x - SPAWN.x, AIRLOCK_HATCH.z - SPAWN.z),
    ).toBeCloseTo(Math.hypot(AIRLOCK_HATCH.x - x, AIRLOCK_HATCH.z - z)); // 스폰은 착륙장 중심과 해치 사이 직선 위
  });

  test("착륙장 중심에서 에어록 외부 해치까지 약 26m", () => {
    expect(Math.hypot(x - AIRLOCK_HATCH.x, z - AIRLOCK_HATCH.z)).toBeCloseTo(
      26,
      0,
    );
  });
});
