import { connection } from "next/server";
import { cacheLife } from "next/cache";
import { retryGuard, UPSTREAM_TIMEOUT_MS } from "@g9/shared";

// ISS 궤도 데이터(TLE). docs/tech/external-apis.md: 외부 API는 서버가 받아 캐시하고 클라이언트에는 서버 데이터만 줌
// CelesTrak은 같은 데이터를 2시간보다 자주 받으면 막으므로 2시간 캐시
const SOURCE =
  "https://celestrak.org/NORAD/elements/gp.php?CATNR=25544&FORMAT=TLE";

async function issTle() {
  "use cache";
  cacheLife({ stale: 300, revalidate: 7200, expire: 86400 });
  const res = await fetch(SOURCE, {
    signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
  });
  const text = await res.text();
  // 실패는 던져서 캐시에 남기지 않음
  if (!res.ok || !text.includes("\n1 25544"))
    throw new Error(`celestrak ${res.status}`);
  return text;
}

const guarded = retryGuard();

export async function GET() {
  await connection(); // 빌드 때 받지 않음
  try {
    return new Response(await guarded("iss", issTle), {
      headers: { "content-type": "text/plain; charset=utf-8" },
    });
  } catch {
    return new Response("unavailable", { status: 503 });
  }
}
