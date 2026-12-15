import { describe, expect, it } from "vitest";
import {
  SAT_LIMIT,
  SAT_LIMIT_LOW,
  isLeo,
  limitSatellites,
  parseTles,
  pickGeo,
  pickLeoTrain,
  tleText,
  type Tle,
} from "./satellites";

const L1 =
  "1 25544U 98067A   26348.50000000  .00016717  00000+0  10270-3 0  9990";
const L2 =
  "2 25544  51.6416 247.4627 0006703 130.5360 325.0288 15.50000000 12345";
const f = (v: number, w: number, d: number) => v.toFixed(d).padStart(w, " ");
/** 테스트에 쓰는 열만 바꾼 TLE: 발사(1행 10~14), 승교점 적경(2행 18~25), 근지점 인수(35~42), 평균 근점 이각(44~51), 하루 공전 수(53~63) */
function mk(
  name: string,
  launch: string,
  raan: number,
  argp: number,
  m: number,
  revs: number,
): Tle {
  const l1 = L1.slice(0, 9) + launch + L1.slice(14);
  const l2 =
    L2.slice(0, 17) +
    f(raan, 8, 4) +
    L2.slice(25, 34) +
    f(argp, 8, 4) +
    " " +
    f(m, 8, 4) +
    " " +
    f(revs, 11, 8) +
    L2.slice(63);
  return { name, l1, l2 };
}

describe("위성 고르기", () => {
  it("3줄 TLE 묶음을 읽고 다시 씀", () => {
    const ts = [
      mk("STARLINK-1", "26100", 10, 0, 1, 15.1),
      mk("TDRS 3", "88091", 0, 0, 0, 1.0027),
    ];
    const back = parseTles(tleText(ts) + "\n");
    expect(back).toEqual(ts);
    expect(back.map(isLeo)).toEqual([true, false]);
    expect(parseTles("garbage\n1 x")).toEqual([]);
  });

  it("저궤도 행렬은 가장 늦은 스타링크 발사 한 묶음, 궤도 순서대로 최대 24개", () => {
    const old = Array.from({ length: 30 }, (_, i) =>
      mk(`STARLINK-${i}`, "25300", 0, 0, i, 15.06),
    );
    const fresh = Array.from({ length: 28 }, (_, i) =>
      mk(`STARLINK-${100 + i}`, "26140", 0, 10, 80 - i, 15.6),
    );
    const train = pickLeoTrain([
      ...old,
      ...fresh,
      mk("ONEWEB-1", "26150", 0, 0, 0, 13.2),
    ]);
    expect(train).toHaveLength(SAT_LIMIT.leo);
    expect(train.every((t) => t.l1.slice(9, 14) === "26140")).toBe(true);
    const along = train.map((t) => Number(t.l2.slice(43, 51)));
    expect([...along].sort((a, b) => a - b)).toEqual(along);
  });

  it("정지궤도는 경도가 고르게 12개", () => {
    const geo = Array.from({ length: 120 }, (_, i) =>
      mk(`GEO-${i}`, "20001", i * 3, 0, 0, 1.0027),
    );
    const picked = pickGeo([...geo, mk("MOLNIYA", "20002", 0, 0, 0, 2.006)]);
    expect(picked).toHaveLength(SAT_LIMIT.geo);
    expect(picked.map((t) => Number(t.l2.slice(17, 25)))).toEqual(
      Array.from({ length: 12 }, (_, i) => i * 30),
    );
  });

  it("저사양은 저궤도 8 + 정지궤도 4", () => {
    const leo = Array.from({ length: 24 }, (_, i) =>
      mk(`S-${i}`, "26140", 0, 0, i, 15.6),
    );
    const geo = Array.from({ length: 12 }, (_, i) =>
      mk(`G-${i}`, "20001", i * 30, 0, 0, 1.0027),
    );
    const low = limitSatellites(leo, geo, true);
    expect(low.leo).toHaveLength(SAT_LIMIT_LOW.leo);
    expect(low.geo.map((t) => t.name)).toEqual(["G-0", "G-3", "G-6", "G-9"]);
    const full = limitSatellites(leo, geo, false);
    expect([full.leo.length, full.geo.length]).toEqual([24, 12]);
  });
});
