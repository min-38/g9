import { describe, expect, it } from "vitest";
import {
  canSendChat,
  chatLength,
  focusTodayMs,
  formatFocus,
  type FocusSession,
} from "./social";

const MIN = 60000;

describe("채팅 길이", () => {
  it("한글 음절과 이모지를 한 글자로 셈", () => {
    expect(chatLength("같이 걸을래요?")).toBe(8);
    expect(chatLength("👋👋")).toBe(2);
  });
  it("말풍선 40자, 무전 100자까지", () => {
    expect(canSendChat("가".repeat(40), "nearby")).toBe(true);
    expect(canSendChat("가".repeat(41), "nearby")).toBe(false);
    expect(canSendChat("a".repeat(100), "radio")).toBe(true);
    expect(canSendChat("a".repeat(101), "radio")).toBe(false);
  });
  it("빈 메시지와 공백만 있는 메시지는 못 보냄", () => {
    expect(canSendChat("", "nearby")).toBe(false);
    expect(canSendChat("   ", "radio")).toBe(false);
  });
});

describe("오늘 집중 시간", () => {
  const day = new Date(2026, 11, 15).getTime();
  it("끝난 구간과 진행 중 구간을 더함", () => {
    const s: FocusSession[] = [
      { activity: "coding", start: day + 60 * MIN, end: day + 90 * MIN },
      { activity: "reading", start: day + 100 * MIN, end: null },
    ];
    expect(focusTodayMs(s, day + 112 * MIN, day)).toBe(42 * MIN);
  });
  it("자정을 넘긴 세션은 오늘 몫만", () => {
    const s: FocusSession[] = [
      { activity: "study", start: day - 30 * MIN, end: day + 10 * MIN },
    ];
    expect(focusTodayMs(s, day + 60 * MIN, day)).toBe(10 * MIN);
  });
  it("시:분으로 표시", () => {
    expect(formatFocus(42 * MIN)).toBe("00:42");
    expect(formatFocus(42 * MIN + 59_999)).toBe("00:42");
    expect(formatFocus(125 * MIN)).toBe("02:05");
    expect(formatFocus(0)).toBe("00:00");
  });
});
