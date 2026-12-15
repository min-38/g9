// ISS 밖 인공위성: 저궤도 행렬과 정지궤도. 출처: docs/tech/external-apis.md '인공위성' (CelesTrak + satellite.js)

export interface Tle {
  name: string;
  l1: string;
  l2: string;
}

/** 표시 상한. 저사양 모드는 줄임 (docs/tech/architecture.md '성능 기준') */
export const SAT_LIMIT = { leo: 24, geo: 12 };
export const SAT_LIMIT_LOW = { leo: 8, geo: 4 };
/** 하루 공전 수가 이보다 많으면 저궤도 (약 2000km 아래) */
const LEO_REVS_PER_DAY = 11;

/** CelesTrak 3줄 TLE 묶음. 형식이 틀린 항목은 건너뜀 */
export function parseTles(text: string): Tle[] {
  const lines = text.split(/\r?\n/).map((l) => l.trimEnd());
  const out: Tle[] = [];
  for (let i = 0; i + 2 < lines.length; i++) {
    const [n, a, b] = [lines[i], lines[i + 1], lines[i + 2]];
    if (
      a?.startsWith("1 ") &&
      b?.startsWith("2 ") &&
      n &&
      !n.startsWith("1 ") &&
      !n.startsWith("2 ")
    ) {
      out.push({ name: n.trim(), l1: a, l2: b });
      i += 2;
    }
  }
  return out;
}

/** 하루 공전 수 (2행 53~63열) */
export const revsPerDay = (t: Tle) => Number(t.l2.slice(52, 63));
export const isLeo = (t: Tle) => revsPerDay(t) > LEO_REVS_PER_DAY;
/** 국제 식별 번호의 발사 부분(1행 10~14열, 예 "25123" = 2025년 123번째 발사) */
const launchOf = (t: Tle) => t.l1.slice(9, 14);

/**
 * 짧은 행렬: 최근 발사된 스타링크 중 가장 늦은 발사 한 묶음. 발사 직후 몇 주는 한 줄로 늘어서 돎.
 * 묶음 안은 궤도 위 순서(평균 근점 이각 + 근지점 인수)대로
 */
export function pickLeoTrain(tles: Tle[], max = SAT_LIMIT.leo): Tle[] {
  const starlink = tles.filter(
    (t) => t.name.startsWith("STARLINK") && isLeo(t),
  );
  const pool = starlink.length ? starlink : tles.filter(isLeo);
  const latest = pool.map(launchOf).sort().at(-1);
  const along = (t: Tle) =>
    (Number(t.l2.slice(34, 42)) + Number(t.l2.slice(43, 51))) % 360;
  return pool
    .filter((t) => launchOf(t) === latest)
    .sort((a, b) => along(a) - along(b))
    .slice(0, max);
}

/** 정지궤도: 경도가 고르게 퍼지게 max개 (승교점 적경 + 근지점 인수 + 평균 근점 이각 = 대략의 경도 순) */
export function pickGeo(tles: Tle[], max = SAT_LIMIT.geo): Tle[] {
  const geo = tles.filter((t) => Math.abs(revsPerDay(t) - 1.0027) < 0.01);
  const lon = (t: Tle) =>
    (Number(t.l2.slice(17, 25)) +
      Number(t.l2.slice(34, 42)) +
      Number(t.l2.slice(43, 51))) %
    360;
  const sorted = geo.sort((a, b) => lon(a) - lon(b));
  if (sorted.length <= max) return sorted;
  return Array.from(
    { length: max },
    (_, i) => sorted[Math.floor((i * sorted.length) / max)],
  );
}

/** 저사양이면 저궤도는 앞에서부터, 정지궤도는 고르게 줄임 */
export function limitSatellites(leo: Tle[], geo: Tle[], low: boolean) {
  const lim = low ? SAT_LIMIT_LOW : SAT_LIMIT;
  const step = Math.max(1, Math.floor(geo.length / lim.geo));
  return {
    leo: leo.slice(0, lim.leo),
    geo: geo.filter((_, i) => i % step === 0).slice(0, lim.geo),
  };
}

export const tleText = (ts: Tle[]) =>
  ts.map((t) => `${t.name}\n${t.l1}\n${t.l2}`).join("\n");
