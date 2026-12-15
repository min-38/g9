import { connection } from "next/server";
import { cacheLife } from "next/cache";
import {
  cloudDay,
  cloudImageUrl,
  retryGuard,
  UPSTREAM_TIMEOUT_MS,
} from "@g9/shared";

// 그날 구름이 보이는 지구 이미지(NASA GIBS). docs/tech/external-apis.md: 외부 API는 서버가 받아 캐시하고 클라이언트에는 서버 데이터만 줌
/** 데이터가 없는 날은 거의 검은 JPEG(약 3KB)이 옴 */
const MIN_BYTES = 50_000;
/** 어제부터 이 일수만큼만 거슬러 찾음 */
const MAX_BACK_DAYS = 5;

async function cloudImage(day: string) {
  "use cache";
  cacheLife({ stale: 3600, revalidate: 6 * 3600, expire: 2 * 86400 });
  const res = await fetch(cloudImageUrl(day), {
    signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
  });
  const buf = new Uint8Array(await res.arrayBuffer());
  // 실패는 던져서 캐시에 남기지 않음
  if (!res.ok || buf.length < MIN_BYTES)
    throw new Error(`gibs ${res.status} ${buf.length}`);
  return buf;
}

// 비었거나 실패한 날짜는 UPSTREAM_RETRY_MS 동안 다시 묻지 않고 바로 전날로 넘어감
const guarded = retryGuard();

export async function GET() {
  await connection(); // 빌드 때 받지 않음
  const now = new Date();
  // 최신 유효 관측분: 어제 합성이 아직 덜 됐거나 비었으면 하루씩 거슬러 올라감
  for (let back = 0; back < MAX_BACK_DAYS; back++) {
    const day = cloudDay(now, back);
    try {
      return new Response(await guarded(day, () => cloudImage(day)), {
        headers: {
          "content-type": "image/jpeg",
          "cache-control": "public, max-age=3600",
          "x-observed": day,
        },
      });
    } catch {}
  }
  return new Response("unavailable", { status: 503 });
}
