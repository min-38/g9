// 하늘 시각. 디버그 패널에서 시각을 옮겨 낮밤을 확인함
export const skyClock = { offsetDays: 0 };
export const skyNow = (now = Date.now()) =>
  new Date(now + skyClock.offsetDays * 86400_000);
