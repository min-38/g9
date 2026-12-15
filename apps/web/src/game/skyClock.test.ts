import { expect, test } from "vitest";
import { setSkySpeed, skyClock, skyNow } from "./skyClock";

test("배속을 바꿔도 하늘 시각이 튀지 않고, 바꾼 뒤에는 그 배속으로 흐름", () => {
  const t0 = Date.now();
  const before = skyNow(t0 + 1000).getTime();
  setSkySpeed(60, t0 + 1000);
  expect(skyNow(t0 + 1000).getTime()).toBe(before);
  expect(skyNow(t0 + 2000).getTime() - before).toBe(60_000);
  setSkySpeed(1, t0 + 2000);
  expect(skyNow(t0 + 2000).getTime()).toBe(before + 60_000);
  expect(skyNow(t0 + 3000).getTime()).toBe(before + 61_000);
  expect(skyClock.speed).toBe(1);
});
