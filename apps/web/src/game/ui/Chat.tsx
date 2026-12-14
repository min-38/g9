"use client";

import { useEffect, useRef, useState } from "react";
import { Lock, MessageCircle, Radio, Send } from "lucide-react";
import { CHAT_LIMIT, canSendChat, chatLength, type ChatMode } from "@g9/shared";
import { t } from "@/i18n";
import { keyLabel, matchKey, sendChat, ui, type UIState } from "./store";
import { ICON } from "./icons";
import css from "./hud.module.css";

const MODE_ICON = { nearby: MessageCircle, radio: Radio };

/** 좌하단: [무전] 로그 + 말풍선·무전 입력. 집중 중에는 로그를 한 줄로 접음 */
export default function Chat({ s, name }: { s: UIState; name: string }) {
  const [text, setText] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const focus = s.status === "focus";
  const enterKey = keyLabel(s.prefs.keys.chat);

  useEffect(() => {
    if (s.chatOpen) input.current?.focus();
  }, [s.chatOpen]);

  const close = () => {
    input.current?.blur();
    ui.set({ chatOpen: false, typing: false });
  };
  const ok = canSendChat(text, s.chatMode);
  const submit = () => {
    if (!ok) return;
    sendChat(text);
    setText("");
    close();
  };
  const setMode = (m: ChatMode) => ui.set({ chatMode: m });

  return (
    <div className={css.chat}>
      {focus ? null : (
        <div className={`${css.box} ${css.log}`} aria-live="polite">
          <div className={css.logTitle}>
            <Radio size={ICON} aria-hidden />
            {t("radioTitle")}
          </div>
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
        <div className={`${css.box} ${css.readOnly}`}>
          <Lock size={ICON} aria-hidden />
          {t("guestReadOnly")}
        </div>
      ) : s.chatOpen ? (
        // form을 쓰지 않음: 조합을 확정하는 Enter로 암묵 전송되지 않게 Enter는 아래에서만 처리
        <div className={`${css.box} ${css.composer}`}>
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
          <input
            ref={input}
            className={css.input}
            value={text}
            placeholder={t(`placeholder_${s.chatMode}`)}
            aria-label={t(`mode_${s.chatMode}`)}
            autoComplete="off"
            onChange={(e) => setText(e.target.value)}
            onFocus={() => ui.set({ typing: true })}
            onBlur={() => ui.set({ chatOpen: false, typing: false })}
            onKeyDown={(e) => {
              // 한글 조합 중 Enter는 조합 확정에만 씀(Safari는 keyCode 229로 옴)
              if (e.nativeEvent.isComposing || e.keyCode === 229) return;
              if (matchKey("chatMode", e.code)) {
                e.preventDefault();
                setMode(s.chatMode === "nearby" ? "radio" : "nearby");
              } else if (e.code === "Escape") {
                e.stopPropagation();
                close();
              } else if (e.key === "Enter") {
                // 창의 Enter(채팅 열기)로 다시 열리지 않게
                e.preventDefault();
                e.stopPropagation();
                if (text.trim()) submit();
                else close();
              }
            }}
          />
          <div className={css.sendRow}>
            <span
              className={`${css.count} ${css.num}`}
              data-over={chatLength(text) > CHAT_LIMIT[s.chatMode]}
            >
              {chatLength(text)}/{CHAT_LIMIT[s.chatMode]}
            </span>
            <button
              className={css.sendBtn}
              disabled={!ok}
              onMouseDown={(e) => e.preventDefault()}
              onClick={submit}
            >
              <Send size={ICON - 1} aria-hidden />
              {t("send")}
            </button>
          </div>
        </div>
      ) : focus ? (
        <button className={css.btn} onClick={() => ui.set({ chatOpen: true })}>
          <Radio size={ICON} aria-hidden />
          {t("chatCollapsed")}
          <span className={css.focusPill}>{t("focusing")}</span>
          <span className={css.kbd}>{enterKey}</span>
        </button>
      ) : (
        <button className={css.btn} onClick={() => ui.set({ chatOpen: true })}>
          <MessageCircle size={ICON} aria-hidden />
          {t("chat")}
          <span className={css.kbd}>{enterKey}</span>
        </button>
      )}
    </div>
  );
}
