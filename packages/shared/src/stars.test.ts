import { describe, expect, it } from "vitest";
import { altitude, celestialFrame, raDec, type Dir, type Frame } from "./sky";

const DEG = Math.PI / 180;
const DAY = 86400_000;
const SIDEREAL_MONTH = 27.321661 * DAY;
const apply = (f: Frame, v: Dir): Dir => ({
  x: v.x * f.x.x + v.y * f.y.x + v.z * f.z.x,
  y: v.x * f.x.y + v.y * f.y.y + v.z * f.z.y,
  z: v.x * f.x.z + v.y * f.y.z + v.z * f.z.z,
});
const angle = (a: Dir, b: Dir) =>
  Math.acos(Math.min(1, a.x * b.x + a.y * b.y + a.z * b.z)) / DEG;

describe("별하늘 방향", () => {
  const t = new Date("2026-12-15T00:00:00Z").getTime();

  it("북극성은 J2000 북극 근처", () => {
    expect(raDec(2 + 31 / 60 + 49 / 3600, 89.264).z).toBeGreaterThan(0.9998);
  });

  it("달 남극 하늘(황도 남극 근처, 황새치자리)이 남쪽 고도 약 50°에 고정", () => {
    const pole = raDec(6, -66.56);
    for (let i = 0; i < 28; i += 3) {
      const d = apply(celestialFrame(new Date(t + i * DAY)), pole);
      // 기지 남위 50°, 달 자전축은 황도 극에서 1.5°
      expect(Math.abs(altitude(d) - 50)).toBeLessThan(2.5);
      expect(d.z).toBeGreaterThan(0); // 남쪽 (z = -북)
    }
  });

  it("오리온 허리띠는 2026-12-15 0시(UTC) 서쪽 고도 약 29°, 북두칠성은 기지(남위 50°)에서 뜨지 않음", () => {
    const f = celestialFrame(new Date(t));
    const belt = apply(f, raDec(5.6, -1.2));
    expect(Math.abs(altitude(belt) - 29)).toBeLessThan(3);
    expect(Math.abs(Math.atan2(belt.x, -belt.z) / DEG + 92)).toBeLessThan(5); // 방위 약 268°(서)
    for (let i = 0; i < 28; i++) {
      const dipper = apply(
        celestialFrame(new Date(t + i * DAY)),
        raDec(12.2, 56),
      );
      expect(altitude(dipper)).toBeLessThan(-8);
    }
  });

  it("별은 약 27.3일(항성월)마다 같은 자리, 반 주기면 반대편", () => {
    const orion = raDec(5.5, 0);
    const a = apply(celestialFrame(new Date(t)), orion);
    expect(
      angle(a, apply(celestialFrame(new Date(t + SIDEREAL_MONTH)), orion)),
    ).toBeLessThan(1);
    expect(
      angle(a, apply(celestialFrame(new Date(t + SIDEREAL_MONTH / 2)), orion)),
    ).toBeGreaterThan(60);
  });
});
