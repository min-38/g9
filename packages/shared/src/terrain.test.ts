import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import {
  getGroundHeight,
  getGroundNormal,
  parseHeightmap,
  type Heightmap,
} from "./terrain";
import { BIG_CRATER, FLAT_ZONES } from "./world";

const dir = new URL("../../../public/terrain/", import.meta.url);
const buf = readFileSync(new URL("moon_heightmap.bin", dir));
const meta = JSON.parse(
  readFileSync(new URL("moon_heightmap.json", dir), "utf8"),
);
const moon = parseHeightmap(
  buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength),
  meta,
);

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
