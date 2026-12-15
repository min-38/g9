import { connection } from "next/server";
import { cacheLife } from "next/cache";
import { parseTles, pickGeo, pickLeoTrain, tleText } from "@g9/shared";

// ISS 밖 인공위성 궤도 데이터(TLE). docs/tech/external-apis.md: 외부 API는 서버가 받아 캐시하고 클라이언트에는 서버 데이터만 줌
// CelesTrak은 같은 묶음을 2시간보다 자주 받으면 막으므로(403) 2시간 캐시. 표시할 것만 골라 보냄(저궤도 행렬 24 + 정지궤도 12)
const BASE = "https://celestrak.org/NORAD/elements/gp.php?FORMAT=TLE&GROUP=";
/** 저궤도 행렬은 스타링크 중 가장 늦은 발사 한 묶음(발사 직후 몇 주만 한 줄로 늘어섬). 약 1만 개라 서버에서 골라 줄여 보냄 */
const LEO_GROUP = "starlink";
const GEO_GROUP = "geo";

async function group(name: string) {
  "use cache";
  cacheLife({ stale: 300, revalidate: 7200, expire: 86400 });
  const res = await fetch(BASE + name);
  const tles = parseTles(await res.text());
  // 실패(막힘 포함)는 던져서 캐시에 남기지 않음
  if (!res.ok || !tles.length) throw new Error(`celestrak ${name} ${res.status}`);
  return tles;
}

/** 실패한 묶음은 이 시간 동안 다시 묻지 않음. 막힌 뒤 계속 요청하면 CelesTrak이 IP를 차단함 */
const RETRY_MS = 15 * 60_000;
const failedAt = new Map<string, number>();

async function guarded(name: string) {
  if (Date.now() - (failedAt.get(name) ?? -Infinity) < RETRY_MS) throw new Error("retry later");
  try {
    return await group(name);
  } catch (e) {
    failedAt.set(name, Date.now());
    throw e;
  }
}

export async function GET() {
  await connection(); // 빌드 때 받지 않음
  const [leo, geo] = await Promise.allSettled([guarded(LEO_GROUP), guarded(GEO_GROUP)]);
  const picked = [
    ...(leo.status === "fulfilled" ? pickLeoTrain(leo.value) : []),
    ...(geo.status === "fulfilled" ? pickGeo(geo.value) : []),
  ];
  if (!picked.length) return new Response("unavailable", { status: 503 });
  return new Response(tleText(picked), {
    headers: { "content-type": "text/plain; charset=utf-8" },
  });
}
