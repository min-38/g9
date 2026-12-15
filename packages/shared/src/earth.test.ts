import { describe, expect, it } from "vitest";
import { earthFrame, skyAt, type Dir, type Frame } from "./sky";

const DEG = Math.PI / 180;
/** 달에서 본 지구 자전 주기: 달이 하루 약 13° 공전하므로 항성일보다 김 (태음일 24시간 50분) */
const LUNAR_DAY_MS = 89428_000;
const dot = (a: Dir, b: Dir) => a.x * b.x + a.y * b.y + a.z * b.z;
/** 지구 고정 좌표의 위도·경도 지점 방향 (게임 좌표) */
const point = (f: Frame, lat: number, lon: number): Dir => {
  const [cl, sl, co, so] = [
    Math.cos(lat * DEG),
    Math.sin(lat * DEG),
    Math.cos(lon * DEG),
    Math.sin(lon * DEG),
  ];
  return {
    x: cl * co * f.x.x + cl * so * f.y.x + sl * f.z.x,
    y: cl * co * f.x.y + cl * so * f.y.y + sl * f.z.y,
    z: cl * co * f.x.z + cl * so * f.y.z + sl * f.z.z,
  };
};
const angle = (a: Dir, b: Dir) => Math.acos(Math.min(1, dot(a, b))) / DEG;

describe("지구 자전", () => {
  it("세 축이 직교하는 단위 벡터", () => {
    const f = earthFrame(new Date("2026-12-15T00:00:00Z"));
    for (const v of [f.x, f.y, f.z]) expect(dot(v, v)).toBeCloseTo(1, 6);
    expect(dot(f.x, f.y)).toBeCloseTo(0, 6);
    expect(dot(f.x, f.z)).toBeCloseTo(0, 6);
    // 오른손 좌표: x × y = z
    const c = {
      x: f.x.y * f.y.z - f.x.z * f.y.y,
      y: f.x.z * f.y.x - f.x.x * f.y.z,
      z: f.x.x * f.y.y - f.x.y * f.y.x,
    };
    expect(dot(c, f.z)).toBeCloseTo(1, 6);
  });

  it("그 시각 정오인 지역이 태양 쪽 (균시차 ±4°, 달 시차 0.2° 허용)", () => {
    // 춘분 12시 UTC: 적도 경도 0° 부근, 동지 12시 UTC: 남위 23.4° 경도 0° 부근, 동지 0시 UTC: 경도 180°
    const cases: [string, number, number][] = [
      ["2026-03-20T12:00:00Z", 0, 0],
      ["2026-12-21T12:00:00Z", -23.4, 0],
      ["2026-12-21T00:00:00Z", -23.4, 180],
      ["2026-06-21T06:00:00Z", 23.4, 90],
    ];
    for (const [iso, lat, lon] of cases) {
      const d = new Date(iso);
      expect(angle(point(earthFrame(d), lat, lon), skyAt(d).sun)).toBeLessThan(
        5,
      );
    }
  });

  it("달에서 보면 약 24시간 50분마다 같은 면, 반 주기면 반대 면", () => {
    const t = new Date("2026-12-15T03:00:00Z").getTime();
    const a = earthFrame(new Date(t));
    const full = earthFrame(new Date(t + LUNAR_DAY_MS));
    const half = earthFrame(new Date(t + LUNAR_DAY_MS / 2));
    // 달 궤도가 타원이라 하루 각속도가 고르지 않음(수 도)
    expect(angle(a.x, full.x)).toBeLessThan(5);
    expect(angle(a.x, half.x)).toBeGreaterThan(170);
    // 지구 자전축은 거의 그대로(달 자전축과 기울기 차이만큼만 흔들림)
    expect(angle(a.z, half.z)).toBeLessThan(4);
  });
});
