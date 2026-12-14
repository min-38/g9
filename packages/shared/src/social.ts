// 상태·활동·채팅·집중 기록. 서버와 클라이언트가 같이 씀
// 출처: docs/system/interaction.md '채팅'·'상태', docs/system/focus-music.md '집중 기록'

export const AVAILABILITIES = ["online", "focus", "away"] as const;
export type Availability = (typeof AVAILABILITIES)[number];

/** 활동 프리셋 8개. interaction.md '상태' */
export const ACTIVITIES = [
  "study",
  "coding",
  "reading",
  "work",
  "writing",
  "drawing",
  "music",
  "rest",
] as const;
export type Activity = (typeof ACTIVITIES)[number];

/** 말풍선 40자, 무전 100자 */
export const CHAT_LIMIT = { nearby: 40, radio: 100 } as const;
export type ChatMode = keyof typeof CHAT_LIMIT;
/** 말풍선이 머리 위에 떠 있는 시간 (s) */
export const BUBBLE_SECONDS = 5;

/** 글자 수. 한글 음절·이모지 하나를 한 글자로 셈(코드 포인트) */
export function chatLength(text: string): number {
  return [...text].length;
}

/** 빈 메시지와 한도를 넘긴 메시지는 보내지 않음 */
export function canSendChat(text: string, mode: ChatMode): boolean {
  const n = chatLength(text.trim());
  return n > 0 && chatLength(text) <= CHAT_LIMIT[mode];
}

/** 집중 상태로 둔 구간 하나. end가 null이면 진행 중 (ms, epoch) */
export interface FocusSession {
  activity: Activity;
  start: number;
  end: number | null;
}

/** dayStart 이후로 집중한 시간 합계 (ms). 자정을 넘긴 세션은 오늘 몫만 셈 */
export function focusTodayMs(
  sessions: readonly FocusSession[],
  now: number,
  dayStart: number,
): number {
  let total = 0;
  for (const s of sessions) {
    const a = Math.max(s.start, dayStart);
    const b = Math.min(s.end ?? now, now);
    if (b > a) total += b - a;
  }
  return total;
}

/** 시:분. 42분이면 "00:42" */
export function formatFocus(ms: number): string {
  const min = Math.floor(ms / 60000);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(Math.floor(min / 60))}:${pad(min % 60)}`;
}

/** 이 시각이 속한 날의 0시 (로컬 시간) */
export function startOfDay(now: number): number {
  const d = new Date(now);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}
