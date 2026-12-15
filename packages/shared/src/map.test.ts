import { describe, expect, test } from "vitest";
import { MAP_PLACES, mapDistance, mapEdge, mapHeading } from "./map";
import { AIRLOCK_HATCH, HUB, SPAWN } from "./world";

const club = MAP_PLACES.find((p) => p.id === "club")!;

describe("실내 클럽까지 수평 거리", () => {
  test("클럽 공용 좌표 (70, -25)", () => {
    expect([club.x, club.z]).toEqual([70, -25]);
  });
  test("착륙장 스폰 99m, 허브 74m", () => {
    expect(SPAWN.x).toBeCloseTo(-10.3764, 3);
    expect(SPAWN.z).toBeCloseTo(32.8881, 3);
    expect(mapDistance(SPAWN, club)).toBe(99);
    expect(mapDistance(HUB, club)).toBe(74);
  });
  test("에어록 앞 80m, 동쪽 외곽 120m (G9-52 검수표)", () => {
    expect(mapDistance({ x: AIRLOCK_HATCH.x, z: 14.2 }, club)).toBe(80);
    expect(mapDistance({ x: 175, z: 34 }, club)).toBe(120);
  });
});

describe("지도 방향", () => {
  test("북쪽(-Z)을 보면 위, 동쪽(+X)은 오른쪽, 남쪽은 아래", () => {
    expect(mapHeading(Math.PI)).toBeCloseTo(0);
    expect(mapHeading(Math.PI / 2)).toBeCloseTo(Math.PI / 2);
    expect(Math.abs(mapHeading(0))).toBeCloseTo(Math.PI);
    expect(mapHeading(-Math.PI / 2)).toBeCloseTo(-Math.PI / 2);
  });
});

describe("가장자리 표시", () => {
  test("안쪽 점은 그대로", () => {
    expect(mapEdge(100, 50, 480, 232, 14)).toMatchObject({
      x: 100,
      y: 50,
      outside: false,
    });
  });
  test("가운데는 그대로", () => {
    expect(mapEdge(240, 116, 480, 232, 14).outside).toBe(false);
  });
  test("동쪽 밖 점은 오른쪽 가장자리, 화살표는 오른쪽", () => {
    const e = mapEdge(2000, 116, 480, 232, 14);
    expect(e).toMatchObject({ x: 466, y: 116, outside: true });
    expect(e.angle).toBeCloseTo(Math.PI / 2);
  });
});
