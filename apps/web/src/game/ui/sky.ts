// 다음 해돋이·해넘이와 관측값(G9-54). 우상단 행과 천체 관측 패널이 같은 캐시를 써서 같은 이벤트·남은 시간을 보여줌
import { updateCrossing, type CrossingCache } from "@g9/shared";
import { t } from "@/i18n";

let cache: CrossingCache | null = null;

/** 하늘 시각 now(ms) 기준 다음 해돋이·해넘이와 남은 시간 문구. 찾지 못하면 null */
export function sunCrossing(now: number) {
  try {
    cache = updateCrossing(cache, now);
  } catch {
    cache = null; // 하늘 시각이 잘못되면(관측값 없음) 다음 호출에서 다시 찾음
    return null;
  }
  const c = cache.crossing;
  if (!c) return null;
  const min = Math.max(0, Math.floor((c.at.getTime() - now) / 60_000));
  const d = Math.floor(min / 1440);
  const h = Math.floor((min % 1440) / 60);
  return {
    rise: c.rise,
    left:
      d > 0 ? t("durDayHour", { d, h }) : t("durHourMin", { h, m: min % 60 }),
  };
}
