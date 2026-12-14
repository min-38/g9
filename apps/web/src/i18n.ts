// UI 문구는 한·영 두 벌. 키로만 꺼내 쓴다.
// 기본 언어는 영어.
// shortcut: 언어 고르기 없이 en 고정, 다국어 범위가 정해지면(docs/README.md '아직 정하지 않은 것') 언어 선택 추가
const messages = {
  ko: {
    title: "g9",
    enter: "들어가기",
    boundaryWarning: "신호가 약해요. 기지 쪽으로 돌아가세요",
    sitHint: "E 앉기",
  },
  en: {
    title: "g9",
    enter: "Enter",
    boundaryWarning: "The signal is weak. Head back toward the base.",
    sitHint: "E  Sit",
  },
} as const;

export type Locale = keyof typeof messages;
export type MessageKey = keyof (typeof messages)["ko"];

export function t(key: MessageKey, locale: Locale = "en"): string {
  return messages[locale][key];
}
