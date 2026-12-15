import { describe, expect, test } from "vitest";
import {
  azimuth,
  formatAltitude,
  formatAzimuth,
  updateCrossing,
} from "./observation";
import { altitude, skyAt } from "./sky";

describe("방위각", () => {
  test("북 0°, 동 90°, 남 180°, 서 270°", () => {
    expect(azimuth({ x: 0, y: 0, z: -1 })).toBeCloseTo(0);
    expect(azimuth({ x: 1, y: 0, z: 0 })).toBeCloseTo(90);
    expect(azimuth({ x: 0, y: 0, z: 1 })).toBeCloseTo(180);
    expect(azimuth({ x: -1, y: 0, z: 0 })).toBeCloseTo(270);
  });
  test("세 자리 + 소수 한 자리, 360.0으로 반올림되면 000.0°", () => {
    expect(formatAzimuth(9.3)).toBe("009.3°");
    expect(formatAzimuth(282.94)).toBe("282.9°");
    expect(formatAzimuth(359.96)).toBe("000.0°");
    expect(formatAzimuth(359.94)).toBe("359.9°");
  });
});

describe("고도 표기", () => {
  test("부호와 소수 한 자리", () => {
    expect(formatAltitude(35.62)).toBe("+35.6°");
    expect(formatAltitude(-11.94)).toBe("−11.9°");
  });
  test("0°에 가까우면 두 자리로 위아래 구분", () => {
    expect(formatAltitude(0.04)).toBe("+0.04°");
    expect(formatAltitude(-0.03)).toBe("−0.03°");
    expect(formatAltitude(0.05)).toBe("+0.1°");
  });
});

describe("G9-54 검수 시각 (KST = UTC+9)", () => {
  const kst = (d: number, h: number, m: number) =>
    Date.UTC(2026, 11, d, h - 9, m);
  const left = (now: number) => {
    const c = updateCrossing(null, now).crossing!;
    const min = Math.floor((c.at.getTime() - now) / 60_000);
    return {
      rise: c.rise,
      d: Math.floor(min / 1440),
      h: Math.floor((min % 1440) / 60),
      m: min % 60,
    };
  };
  const sun = (now: number) => skyAt(new Date(now)).sun;

  test("12월 30일 09:00: +11.9°, 282.9°, 해넘이까지 1일 12시간", () => {
    const t = kst(30, 9, 0);
    expect(formatAltitude(altitude(sun(t)))).toBe("+11.9°");
    expect(formatAzimuth(azimuth(sun(t)))).toBe("282.9°");
    expect(left(t)).toMatchObject({ rise: false, d: 1, h: 12 });
  });
  test("12월 31일 21:44: +0.03°, 268.4°, 해넘이까지 0시간 6분", () => {
    const t = kst(31, 21, 44);
    expect(formatAltitude(altitude(sun(t)))).toBe("+0.03°");
    expect(formatAzimuth(azimuth(sun(t)))).toBe("268.4°");
    expect(left(t)).toMatchObject({ rise: false, d: 0, h: 0, m: 6 });
  });
  test("같은 정각 구간 21:55: −0.03°, 해돋이까지 14일 14시간, 21:44 캐시가 갱신됨", () => {
    const t = kst(31, 21, 55);
    expect(formatAltitude(altitude(sun(t)))).toBe("−0.03°");
    expect(formatAzimuth(azimuth(sun(t)))).toBe("268.4°");
    expect(left(t)).toMatchObject({ rise: true, d: 14, h: 14 });
    const prev = updateCrossing(null, kst(31, 21, 44));
    expect(updateCrossing(prev, t).crossing!.rise).toBe(true);
  });
  test("1월 5일 09:00: −31.2°, 221.3°, 해돋이까지 10일 3시간", () => {
    const t = Date.UTC(2027, 0, 5, 0, 0);
    expect(formatAltitude(altitude(sun(t)))).toBe("−31.2°");
    expect(formatAzimuth(azimuth(sun(t)))).toBe("221.3°");
    expect(left(t)).toMatchObject({ rise: true, d: 10, h: 3 });
  });
});

describe("다음 해돋이·해넘이 캐시", () => {
  const t0 = Date.UTC(2026, 11, 15);
  const first = updateCrossing(null, t0);
  const at = first.crossing!.at.getTime();

  test("예정 시각 전에는 다시 찾지 않음", () => {
    expect(updateCrossing(first, at - 60_000)).toBe(first);
  });
  test("예정 시각을 지나면 반대 이벤트를 다시 찾음, 태양 고도 부호도 바뀜", () => {
    const before = skyAt(new Date(at - 120_000)).sun.y;
    const after = skyAt(new Date(at + 120_000)).sun.y;
    expect(Math.sign(before)).not.toBe(Math.sign(after));
    const next = updateCrossing(first, at + 120_000);
    expect(next).not.toBe(first);
    expect(next.crossing!.rise).toBe(!first.crossing!.rise);
  });
  test("하늘 시각이 뒤로 가면 다시 찾음", () => {
    expect(updateCrossing(first, t0 - 86400_000)).not.toBe(first);
  });
});
