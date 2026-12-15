import { describe, expect, it } from "vitest";
import { issAt, parseTle } from "./iss";

// CelesTrak 2026-12-14 받은 값
const TLE = `ISS (ZARYA)
1 25544U 98067A   26348.22579171  .00005703  00000+0  10829-3 0  9994
2 25544  51.6312 129.0423 0007114 127.3664 232.7974 15.49870566599663`;
const epoch = new Date("2026-12-14T05:25:00Z");
const len = (v: { x: number; y: number; z: number }) =>
  Math.hypot(v.x, v.y, v.z);

describe("ISS", () => {
  it("TLE를 읽고, 틀린 문자열은 null", () => {
    expect(parseTle(TLE)).not.toBeNull();
    expect(parseTle("nope")).toBeNull();
  });

  it("고도 약 420km(지구 반지름 1.06배 근처)", () => {
    const rec = parseTle(TLE)!;
    for (let m = 0; m < 92; m += 7) {
      const v = issAt(rec, new Date(epoch.getTime() + m * 60_000))!;
      expect(len(v.offset)).toBeGreaterThan(1.05);
      expect(len(v.offset)).toBeLessThan(1.08);
    }
  });

  it("약 92분에 한 바퀴, 일부 구간은 지구 그림자", () => {
    const rec = parseTle(TLE)!;
    const a = issAt(rec, epoch)!.offset;
    const half = issAt(rec, new Date(epoch.getTime() + 46 * 60_000))!.offset;
    const full = issAt(rec, new Date(epoch.getTime() + 92.9 * 60_000))!.offset;
    const d = (p: typeof a, q: typeof a) =>
      len({ x: p.x - q.x, y: p.y - q.y, z: p.z - q.z });
    expect(d(a, half)).toBeGreaterThan(1.5);
    expect(d(a, full)).toBeLessThan(0.15);
    let dark = 0;
    for (let m = 0; m < 93; m++)
      if (!issAt(rec, new Date(epoch.getTime() + m * 60_000))!.lit) dark++;
    expect(dark).toBeGreaterThan(0);
    expect(dark).toBeLessThan(45);
  });
});
