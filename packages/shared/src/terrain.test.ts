import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import {
  getGroundHeight,
  getGroundNormal,
  parseHeightmap,
  type Heightmap,
} from "./terrain";
import { canMoveTo, getSurfaceHeight } from "./collision";
import {
  AIRLOCK_HATCH,
  BIG_CRATER,
  FLAT_ZONES,
  LANDING_PAD,
  OLD_PROBE,
  OLD_PROBE_FEET,
} from "./world";

const dir = new URL("../../../public/terrain/", import.meta.url);
const buf = readFileSync(new URL("moon_heightmap.bin", dir));
const meta = JSON.parse(
  readFileSync(new URL("moon_heightmap.json", dir), "utf8"),
);
const moon = parseHeightmap(
  buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength),
  meta,
);

describe("오래된 탐사선 배치", () => {
  const { x, z, rotationY: r } = OLD_PROBE;
  const c = Math.cos(r);
  const s = Math.sin(r);

  test("y는 발판 자리 지면 높이 중 가장 낮은 값 (높이맵이 바뀌면 OLD_PROBE.y 갱신)", () => {
    const feet = OLD_PROBE_FEET.map(([lx, lz]) =>
      getGroundHeight(moon, x + lx * c + lz * s, z - lx * s + lz * c),
    );
    expect(OLD_PROBE.y).toBeCloseTo(Math.min(...feet), 3);
  });

  test("해치에서 약 28m, 걸어서 몸체 앞까지 가고 몸체는 못 지나감", () => {
    const dist = Math.hypot(x - AIRLOCK_HATCH.x, z - AIRLOCK_HATCH.z);
    expect(dist).toBeGreaterThan(27);
    expect(dist).toBeLessThan(29);
    const ux = (x - AIRLOCK_HATCH.x) / dist;
    const uz = (z - AIRLOCK_HATCH.z) / dist;
    let px = AIRLOCK_HATCH.x + ux;
    let pz = AIRLOCK_HATCH.z + uz;
    let walked = 1;
    while (walked < dist) {
      const foot = getSurfaceHeight(moon, px, pz, 50);
      if (!canMoveTo(moon, foot, px, pz, px + ux * 0.1, pz + uz * 0.1)) break;
      px += ux * 0.1;
      pz += uz * 0.1;
      walked += 0.1;
    }
    // 몸체 반폭 0.62~대각 0.78 + 몸 반지름 앞에서 멈춤
    expect(dist - walked).toBeGreaterThan(0.6);
    expect(dist - walked).toBeLessThan(1.5);
  });

  test("착륙장 불빛 길(해치→착륙장 중심 선분)에서 20m 넘게 떨어짐", () => {
    const ax = LANDING_PAD.x - AIRLOCK_HATCH.x;
    const az = LANDING_PAD.z - AIRLOCK_HATCH.z;
    const t = Math.min(
      1,
      Math.max(
        0,
        ((x - AIRLOCK_HATCH.x) * ax + (z - AIRLOCK_HATCH.z) * az) /
          (ax * ax + az * az),
      ),
    );
    const d = Math.hypot(
      x - (AIRLOCK_HATCH.x + ax * t),
      z - (AIRLOCK_HATCH.z + az * t),
    );
    expect(d).toBeGreaterThan(20);
  });
});

describe("생성된 달 높이맵", () => {
  test.each(FLAT_ZONES)("평탄 구역 $name 높이 0 ± 0.05m", (zone) => {
    for (let a = 0; a < 16; a++) {
      for (const r of [0, zone.radius * 0.5, zone.radius - 0.01]) {
        const x = zone.x + Math.cos((a / 16) * 2 * Math.PI) * r;
        const z = zone.z + Math.sin((a / 16) * 2 * Math.PI) * r;
        expect(Math.abs(getGroundHeight(moon, x, z))).toBeLessThanOrEqual(0.05);
      }
    }
  });

  test("큰 크레이터 바닥이 테두리 바깥보다 6m 넘게 낮음", () => {
    const bottom = getGroundHeight(moon, BIG_CRATER.x, BIG_CRATER.z);
    const outside = getGroundHeight(
      moon,
      BIG_CRATER.x + BIG_CRATER.radius + 12,
      BIG_CRATER.z,
    );
    expect(outside - bottom).toBeGreaterThan(6);
  });
});

// 3 x 3 샘플(sizeM 2): 높이 = x + 10 * z 칸 번호
function grid(): Heightmap {
  const heights = Float32Array.from([0, 1, 2, 10, 11, 12, 20, 21, 22]);
  return { sizeM: 2, minH: 0, maxH: 22, samples: 3, heights };
}

describe("getGroundHeight", () => {
  test("격자점은 샘플 값 그대로", () => {
    expect(getGroundHeight(grid(), -1, -1)).toBe(0);
    expect(getGroundHeight(grid(), 1, 1)).toBe(22);
  });

  test("격자 사이는 쌍선형 보간", () => {
    expect(getGroundHeight(grid(), -0.5, -0.5)).toBeCloseTo(5.5);
    expect(getGroundHeight(grid(), 0.25, 0.75)).toBeCloseTo(18.75);
  });

  test("맵 밖은 가장자리 값", () => {
    expect(getGroundHeight(grid(), 50, 50)).toBe(22);
  });
});

describe("getGroundNormal", () => {
  test("평지는 위를 향함", () => {
    const flat: Heightmap = { ...grid(), heights: new Float32Array(9) };
    expect(getGroundNormal(flat, 0, 0)).toEqual([-0, 1, -0]);
  });

  test("동쪽으로 오르막이면 서쪽으로 기움", () => {
    const [nx, ny] = getGroundNormal(grid(), 0, 0);
    expect(nx).toBeLessThan(0);
    expect(ny).toBeGreaterThan(0);
  });
});
