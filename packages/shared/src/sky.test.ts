import { describe, expect, it } from "vitest";
import { altitude, nextSunCrossing, skyAt } from "./sky";

const DAY = 86400_000;
const start = new Date("2026-12-15T00:00:00Z");

describe("기지에서 본 하늘", () => {
  it("지구는 한 달 내내 북쪽 고도 약 40° 근처(칭동 ±7°)", () => {
    for (let i = 0; i < 30; i++) {
      const { earth } = skyAt(new Date(start.getTime() + i * DAY));
      expect(altitude(earth)).toBeGreaterThan(31);
      expect(altitude(earth)).toBeLessThan(49);
      expect(earth.z).toBeLessThan(0); // 북쪽
      expect(
        Math.abs(Math.atan2(earth.x, -earth.z)) * (180 / Math.PI),
      ).toBeLessThan(12);
    }
  });

  it("보름달 때 달에서 본 지구는 그믐, 그믐달 때 지구는 보름", () => {
    expect(skyAt(new Date("2025-01-13T22:27:00Z")).earthLit).toBeLessThan(0.02);
    expect(skyAt(new Date("2025-01-29T12:36:00Z")).earthLit).toBeGreaterThan(
      0.98,
    );
  });

  it("보름달 때 기지는 낮, 그믐달 때 밤", () => {
    expect(skyAt(new Date("2025-01-13T22:27:00Z")).sun.y).toBeGreaterThan(0);
    expect(skyAt(new Date("2025-01-29T12:36:00Z")).sun.y).toBeLessThan(0);
  });

  it("한 달 동안 낮과 밤이 약 절반씩", () => {
    let day = 0;
    for (let i = 0; i < 30 * 24; i++)
      if (skyAt(new Date(start.getTime() + i * 3600_000)).sun.y > 0) day++;
    expect(day / (30 * 24)).toBeGreaterThan(0.4);
    expect(day / (30 * 24)).toBeLessThan(0.6);
  });

  it("다음 해돋이·해넘이 시각에 태양 고도가 0", () => {
    const c = nextSunCrossing(start)!;
    expect(c).not.toBeNull();
    expect(c.at.getTime() - start.getTime()).toBeLessThan(16 * DAY);
    expect(Math.abs(altitude(skyAt(c.at).sun))).toBeLessThan(0.05);
    const after = skyAt(new Date(c.at.getTime() + 3600_000)).sun.y;
    expect(after > 0).toBe(c.rise);
  });
});
