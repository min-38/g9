// 그날 구름. 출처: docs/tech/external-apis.md '지구 실사' (NASA GIBS 전 지구 일일 합성)
const DAY_MS = 86400_000;
/** VIIRS NOAA-21 실제 색. 하루 동안 찍은 띠를 이어 붙인 전 지구 지도 (적도 쪽 띠 사이와 극야는 검게 빔) */
export const CLOUD_LAYER = "VIIRS_NOAA21_CorrectedReflectance_TrueColor";
export const CLOUD_SIZE = { width: 2048, height: 1024 };

/** 하루를 다 채운 어제(UTC) 날짜. back일 더 거슬러 올라감 */
export function cloudDay(now: Date, back = 0): string {
  return new Date(now.getTime() - (1 + back) * DAY_MS)
    .toISOString()
    .slice(0, 10);
}

/** GIBS WMS로 받는 등장방형(경도 -180~180, 위도 90~-90) JPEG 주소 */
export function cloudImageUrl(day: string): string {
  const q = new URLSearchParams({
    SERVICE: "WMS",
    REQUEST: "GetMap",
    VERSION: "1.1.1",
    LAYERS: CLOUD_LAYER,
    SRS: "EPSG:4326",
    BBOX: "-180,-90,180,90",
    WIDTH: String(CLOUD_SIZE.width),
    HEIGHT: String(CLOUD_SIZE.height),
    FORMAT: "image/jpeg",
    TIME: day,
  });
  return `https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi?${q}`;
}
