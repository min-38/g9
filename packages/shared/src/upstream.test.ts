import { describe, expect, test } from "vitest";
import { retryGuard } from "./upstream";

describe("retryGuard", () => {
  test("실패한 키는 간격 동안 다시 묻지 않고, 지나면 다시 물음", async () => {
    let t = 0;
    let calls = 0;
    const guarded = retryGuard(1000, () => t);
    const fail = () => {
      calls++;
      return Promise.reject(new Error("down"));
    };
    await expect(guarded("a", fail)).rejects.toThrow("down");
    t = 999;
    await expect(guarded("a", fail)).rejects.toThrow("retry later");
    expect(calls).toBe(1);
    // 다른 키는 따로 셈
    await expect(guarded("b", () => Promise.resolve(2))).resolves.toBe(2);
    t = 1000;
    await expect(guarded("a", () => Promise.resolve(1))).resolves.toBe(1);
  });
});
