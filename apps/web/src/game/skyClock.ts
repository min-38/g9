// 하늘 시각. 디버그 패널에서 시각을 옮기거나 빠르게 돌려 낮밤·ISS를 확인함
const DAY_MS = 86400_000;
export const skyClock = { offsetDays: 0, speed: 1 };
// 배속을 바꿀 때 그 순간의 하늘 시각을 기준점으로 삼아 시각이 튀지 않게 함
let anchorReal = Date.now();
let anchorSky = anchorReal;

const base = (now: number) => anchorSky + (now - anchorReal) * skyClock.speed;

export function setSkySpeed(speed: number, now = Date.now()) {
  anchorSky = base(now);
  anchorReal = now;
  skyClock.speed = speed;
}

export const skyNow = (now = Date.now()) =>
  new Date(base(now) + skyClock.offsetDays * DAY_MS);
