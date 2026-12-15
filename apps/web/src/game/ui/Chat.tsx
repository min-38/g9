"use client";

import { useRef, useState } from "react";
import { Lock, MessageCircle, Radio, Send } from "lucide-react";
import { CHAT_LIMIT, canSendChat, chatLength, type ChatMode } from "@g9/shared";
import { t } from "@/i18n";
import { keyLabel, matchKey, sendChat, ui, type UIState } from "./store";
import { ICON } from "./icons";
import css from "./hud.module.css";

const MODE_ICON = { nearby: MessageCircle, radio: Radio };

/**
 * 좌하단: [무전] 로그 + 상시 입력창(G9-51). 집중 중에는 로그를 한 줄 안내로 접음.
 * 초안은 이 컴포넌트에 남아 Esc·바깥 클릭으로 포커스가 풀려도 유지됨
 */
export default function Chat({ s, name }: { s: UIState; name: string }) {
  const [text, setText] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const focus = s.status === "focus";

  const ok = canSendChat(text, s.chatMode);
  const submit = () => {
    if (!ok) return;
    sendChat(text);
    setText("");
    input.current?.focus();
  };
  const setMode = (m: ChatMode) => ui.set({ chatMode: m });

  return (
    <section className={`${css.box} ${css.chat}`}>
      <div className={css.logTitle}>
        <Radio size={ICON} aria-hidden />
        {t("radioTitle")}
      </div>
      {focus ? (
        <p className={css.folded}>{t("radioFolded")}</p>
      ) : (
        <div className={css.log} aria-live="polite">
          {s.radio.slice(-20).map((m) => (
            <div key={m.id} className={css.logLine}>
              <span className={css.tag}>{t("radioTag")}</span>
              <b>{m.from === s.me.nickname ? name : m.from}</b>
              {m.text}
            </div>
          ))}
        </div>
      )}
      {s.me.guest ? (
        <p className={css.readOnly}>
          <Lock size={ICON} aria-hidden />
          {t("guestReadOnly")}
        </p>
      ) : (
        // form을 쓰지 않음: 조합을 확정하는 Enter로 암묵 전송되지 않게 Enter는 아래에서만 처리
        <div className={css.composer} role="group">
          <div className={css.modes} role="tablist">
            {(["nearby", "radio"] as const).map((m) => {
              const Icon = MODE_ICON[m];
              return (
                <button
                  key={m}
                  type="button"
                  role="tab"
                  aria-selected={s.chatMode === m}
                  className={css.mode}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => setMode(m)}
                >
                  <Icon size={ICON - 1} aria-hidden />
                  {t(`mode_${m}`)}
                </button>
              );
            })}
            <span className={css.modeHint}>
              <span className={css.kbd}>{keyLabel(s.prefs.keys.chatMode)}</span>
              {t("switchMode")}
            </span>
          </div>
          <div className={css.messageLine}>
            <input
              ref={input}
              className={css.input}
              value={text}
              placeholder={t(`placeholder_${s.chatMode}`)}
              aria-label={t(`placeholder_${s.chatMode}`)}
              autoComplete="off"
              enterKeyHint="send"
              onChange={(e) => setText(e.target.value)}
              onFocus={() => ui.set({ typing: true })}
              onBlur={() => ui.set({ typing: false })}
              onKeyDown={(e) => {
                // 한글 조합 중 Enter는 조합 확정에만 씀(Safari는 keyCode 229로 옴)
                if (e.nativeEvent.isComposing || e.keyCode === 229) return;
                // Shift+Tab은 기본 역방향 탐색
                if (e.code === "Tab" && e.shiftKey) return;
                if (matchKey("chatMode", e.code)) {
                  e.preventDefault();
                  setMode(s.chatMode === "nearby" ? "radio" : "nearby");
                } else if (e.code === "Escape") {
                  // 창의 Esc(메뉴 열기)까지 가지 않게. 초안은 그대로 둠
                  e.stopPropagation();
                  e.currentTarget.blur();
                } else if (e.key === "Enter") {
                  e.preventDefault();
                  submit();
                }
              }}
            />
            <span
              className={`${css.count} ${css.num}`}
              data-over={chatLength(text) > CHAT_LIMIT[s.chatMode]}
            >
              {chatLength(text)}/{CHAT_LIMIT[s.chatMode]}
            </span>
            <button
              type="button"
              className={css.sendBtn}
              aria-label={t("sendMessage")}
              disabled={!ok}
              onMouseDown={(e) => e.preventDefault()}
              onClick={submit}
            >
              <Send size={ICON} aria-hidden />
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
