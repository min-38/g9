import { describe, expect, it } from "vitest";
import { aimedPlanet, planetsAt, stepDwell, type PlanetView } from "./planets";
import { skyAt, type Dir } from "./sky";

const DEG = Math.PI / 180;
const DAY = 86400_000;
const angle = (a: Dir, b: Dir) =>
  Math.acos(Math.min(1, a.x * b.x + a.y * b.y + a.z * b.z)) / DEG;

describe("행성 위치", () => {
  it("수성은 태양에서 28.5°, 금성은 47.5° 넘게 떨어지지 않음 (최대 이각)", () => {
    const t = new Date("2026-01-01T00:00:00Z").getTime();
    for (let i = 0; i < 365; i += 5) {
      const d = new Date(t + i * DAY);
      const sun = skyAt(d).sun;
      const ps = planetsAt(d);
      const at = (n: string) => ps.find((p) => p.name === n)!;
      expect(angle(at("mercury").dir, sun)).toBeLessThan(28.6);
      expect(angle(at("venus").dir, sun)).toBeLessThan(47.6);
      for (const p of ps)
        expect(Math.hypot(p.dir.x, p.dir.y, p.dir.z)).toBeCloseTo(1, 6);
    }
  });

  it("밝기: 금성은 -3.5등급보다 밝고 토성은 -0.6~1.5등급", () => {
    const ps = planetsAt(new Date("2026-12-15T00:00:00Z"));
    expect(ps.find((p) => p.name === "venus")!.mag).toBeLessThan(-3.5);
    const s = ps.find((p) => p.name === "saturn")!.mag;
    expect(s).toBeGreaterThan(-0.6);
    expect(s).toBeLessThan(1.5);
  });
});

describe("행성 이름표", () => {
  const up = (x: number): PlanetView => ({
    name: "mars",
    dir: { x, y: Math.sqrt(1 - x * x), z: 0 },
    mag: 1,
  });
  const view = { x: 0, y: 1, z: 0 };

  it("시선 1° 안의 행성만, 지평선 아래는 제외", () => {
    expect(aimedPlanet(view, [up(Math.sin(0.8 * DEG))])).toBe("mars");
    expect(aimedPlanet(view, [up(Math.sin(1.5 * DEG))])).toBeNull();
    expect(
      aimedPlanet({ x: 0, y: -1, z: 0 }, [
        { name: "venus", dir: { x: 0, y: -1, z: 0 }, mag: -4 },
      ]),
    ).toBeNull();
  });

  it("0.7초 머물면 표시, 벗어나면 바로 숨기고 처음부터", () => {
    let s = stepDwell({ name: null, t: 0 }, "jupiter", 1 / 60);
    for (let i = 0; i < 40; i++) s = stepDwell(s, "jupiter", 1 / 60);
    expect(s.shown).toBeNull(); // 약 0.68초
    s = stepDwell(s, "jupiter", 0.05);
    expect(s.shown).toBe("jupiter");
    s = stepDwell(s, null, 1 / 60);
    expect(s.shown).toBeNull();
    s = stepDwell(s, "jupiter", 0.5);
    expect(s.shown).toBeNull();
  });
});
