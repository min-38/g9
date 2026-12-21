"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import {
  Check,
  ChevronDown,
  ChevronRight,
  Cloud,
  Ellipsis,
  Mail,
  Moon,
  Sunrise,
  Sunset,
  UserPlus,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import {
  ACTIVITIES,
  AVAILABILITIES,
  focusTodayMs,
  formatFocus,
  startOfDay,
} from "@g9/shared";
import { t, type MessageKey } from "@/i18n";
import { requestGesture } from "../player/gestureInput";
import { pressInteract } from "../player/interactInput";
import { isTyping } from "../player/useMoveInput";
import { skipOnboardingLanding } from "../onboarding/runtime";
import { skyNow } from "../skyClock";
import Chat from "./Chat";
import Panel from "./Panel";
import { MiniMap } from "./Map";
import { sunCrossing } from "./sky";
import {
  anchors,
  escape,
  isGesture,
  keyLabel,
  wheelSlot,
  matchKey,
  setActivity,
  setStatus,
  togglePanel,
  ui,
  useUI,
  acceptRequest,
  declineRequest,
  type BindAction,
  type UIState,
} from "./store";
import { ACTIVITY_ICON, ICON, WHEEL_ICON } from "./icons";
import css from "./hud.module.css";

/** 내 닉네임 글자색. 친구 민트, 그 외 회백색. interaction.md '한·영 레이아웃' */
export const NAME_COLOR = {
  me: "#A6BAE8",
  friend: "#B4D8C9",
  other: "#F1F3EF",
};

/** 휠 반지름(px)과 가운데 취소 영역. hud.module.css .wheel·.wheelCenter와 같게 */
const WHEEL_R = 160;
const WHEEL_CENTER_R = 62;
const SLOT_R = 112;
/** 화면 가운데에 띄우는 패널. 나머지는 우상단 열에서 채널·진입점 아래에 둠 */
const CENTER_PANELS: string[] = ["settings", "wheelEdit", "map", "sky"];
/** 하단 안내 문구의 {key}에 넣을 단축키. 없으면 상호작용 키 */
const HINT_KEY: Partial<Record<MessageKey, BindAction>> = {
  onbHintJetpack: "jump",
  onbHintDescend: "descend",
};

/** HUD 배율. 1280×720 기준(interaction.md '한·영 레이아웃')보다 큰 화면에서 비율대로 키움 */
function hudScale() {
  return Math.min(
    2,
    Math.max(1, Math.min(innerWidth / 1280, innerHeight / 720)),
  );
}

function useHudScale() {
  const [s, setS] = useState(1);
  useEffect(() => {
    const on = () => setS(hudScale());
    on();
    window.addEventListener("resize", on);
    return () => window.removeEventListener("resize", on);
  }, []);
  return s;
}

export function useNow(ms: number) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(id);
  }, [ms]);
  return now;
}

export function myName(s: UIState) {
  return s.me.guest ? t("guestName", { n: s.me.tag }) : s.me.nickname;
}

export default function Hud({ sitHint }: { sitHint: MessageKey | null }) {
  const s = useUI();
  const pointer = useRef({ x: 0, y: 0 });
  const [slot, setSlot] = useState<number | null>(null);
  const slotRef = useRef<number | null>(null);

  useEffect(() => {
    // 화면 가운데 기준으로 가리킨 칸. 가운데 원 안이면 취소
    const pick = () =>
      wheelSlot(
        pointer.current.x - innerWidth / 2,
        pointer.current.y - innerHeight / 2,
        WHEEL_CENTER_R * hudScale(),
      );
    const onMove = (e: PointerEvent) => {
      pointer.current = { x: e.clientX, y: e.clientY };
      if (!ui.get().wheelOpen) return;
      slotRef.current = pick();
      setSlot(slotRef.current);
    };
    const onDown = (e: KeyboardEvent) => {
      const st = ui.get();
      if (st.recording) return;
      if (e.code === "Escape") {
        if (isTyping()) (document.activeElement as HTMLElement).blur();
        else escape();
        e.preventDefault();
        return;
      }
      if (isTyping()) return;
      if (matchKey("wheel", e.code)) {
        if (!e.repeat && !st.wheelOpen) {
          slotRef.current = pick();
          setSlot(slotRef.current);
          ui.set({ wheelOpen: true });
        }
        return;
      }
    };
    const onUp = (e: KeyboardEvent) => {
      if (!matchKey("wheel", e.code) || !ui.get().wheelOpen) return;
      ui.set({ wheelOpen: false });
      const i = slotRef.current;
      if (i === null) return;
      const action = ui.get().prefs.wheel[i];
      if (isGesture(action)) requestGesture(action);
      else if (action === "status") ui.set({ picker: true });
      else pressInteract();
    };
    const onBlur = () => ui.set({ wheelOpen: false });
    window.addEventListener("pointermove", onMove);
    window.addEventListener("keydown", onDown);
    window.addEventListener("keyup", onUp);
    window.addEventListener("blur", onBlur);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("keydown", onDown);
      window.removeEventListener("keyup", onUp);
      window.removeEventListener("blur", onBlur);
    };
  }, []);

  const menu = s.panel?.kind === "settings";
  const scale = useHudScale();

  return (
    <div className={css.root}>
      <NameTag s={s} />
      <div className={css.ui} style={{ "--s": scale } as CSSProperties}>
        <TopLeft s={s} />
        <TopRight s={s} />
        {s.wheelOpen && <Wheel s={s} slot={slot} />}
        <Chat s={s} name={myName(s)} />
        {s.panel && CENTER_PANELS.includes(s.panel.kind) && (
          <Panel s={s} view={s.panel} />
        )}
        <button
          className={`${css.btn} ${css.menuBtn}`}
          aria-pressed={menu}
          onClick={(e) =>
            togglePanel({ kind: "settings", tab: "settings" }, e.currentTarget)
          }
        >
          <span className={css.kbd}>Esc</span>
          {t("menu")}
        </button>
        {s.planet && (
          <div className={`${css.box} ${css.planetLabel}`} role="status">
            {t(`planet_${s.planet}`)}
          </div>
        )}
        {sitHint && (
          <div className={`${css.box} ${css.sitHint}`} role="status">
            {t(sitHint, {
              key: keyLabel(s.prefs.keys[HINT_KEY[sitHint] ?? "interact"]),
            })}
          </div>
        )}
        {/* 온보딩(G9-33): 착륙 연출 건너뛰기, 허브 도착 안내 */}
        {s.onboarding === "landing" && (
          <button
            className={`${css.btn} ${css.skipBtn}`}
            onClick={skipOnboardingLanding}
          >
            {t("onbSkip")}
          </button>
        )}
        {s.onboarding === "hub" && (
          <div className={`${css.box} ${css.onbCard}`} role="status">
            {t("onbHubCard")}
          </div>
        )}
      </div>
    </div>
  );
}

/** 내 머리 위: 말풍선, 입력 중 표시, 닉네임. 위치는 Player가 매 프레임 옮김 */
function NameTag({ s }: { s: UIState }) {
  return (
    <div
      className={css.tag3d}
      ref={(el) => {
        if (el) anchors.set("me", el);
        else anchors.delete("me");
      }}
      style={{ transform: "translate(-9999px, 0)" }}
    >
      {s.bubble && <div className={css.bubble}>{s.bubble}</div>}
      {s.typing && (
        <div className={css.typing} aria-label={t("typing")}>
          <Ellipsis size={18} />
        </div>
      )}
      <div className={css.name} style={{ color: NAME_COLOR.me }}>
        {myName(s)}
      </div>
    </div>
  );
}

function TopLeft({ s }: { s: UIState }) {
  const now = useNow(1000);
  const total = focusTodayMs(s.sessions, now, startOfDay(now));
  const focus = s.status === "focus";
  return (
    <div className={css.topLeft}>
      <button
        className={`${css.box} ${css.me}`}
        data-status={s.status}
        aria-expanded={s.picker}
        onClick={() => ui.set({ picker: !s.picker })}
      >
        <span className={css.meLine}>
          <span className={css.dot} data-status={s.status} />
          <span
            className={
              focus
                ? css.focusText
                : s.status === "online"
                  ? css.onlineText
                  : undefined
            }
          >
            {t(`status_${s.status}`)}
          </span>
          <span aria-hidden>·</span>
          <span>{t(`act_${s.activity}`)}</span>
          <ChevronDown size={ICON} className={css.chev} aria-hidden />
        </span>
        <span className={`${css.row} ${css.sub}`}>
          <span>{t("focusToday")}</span>
          <b className={css.num}>{formatFocus(total)}</b>
        </span>
      </button>
      {s.picker && <StatusPicker s={s} />}
    </div>
  );
}

function StatusPicker({ s }: { s: UIState }) {
  return (
    <div className={css.picker} role="dialog" aria-label={t("statusTitle")}>
      <div className={css.panelHead}>
        <h2>{t("statusTitle")}</h2>
        <button
          className={css.icon}
          aria-label={t("close")}
          onClick={() => ui.set({ picker: false })}
        >
          <X size={ICON + 2} />
        </button>
      </div>
      <div className={css.panelBody}>
        <div className={css.label}>{t("statusLabel")}</div>
        <div className={css.stack} role="radiogroup">
          {AVAILABILITIES.map((a) => (
            <button
              key={a}
              role="radio"
              aria-checked={s.status === a}
              data-status={a}
              className={css.choice}
              onClick={() => setStatus(a)}
            >
              <span className={css.dot} data-status={a} />
              {t(`status_${a}`)}
              {s.status === a && <Check size={ICON} className={css.check} />}
            </button>
          ))}
        </div>
        <div className={css.label}>{t("activityLabel")}</div>
        <div className={css.grid2} role="radiogroup">
          {ACTIVITIES.map((a) => {
            const Icon = ACTIVITY_ICON[a];
            return (
              <button
                key={a}
                role="radio"
                aria-checked={s.activity === a}
                className={css.choice}
                onClick={() => setActivity(a)}
              >
                <Icon size={ICON} aria-hidden />
                {t(`act_${a}`)}
                {s.activity === a && (
                  <Check size={ICON} className={css.check} />
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/** 다음 해돋이·해넘이까지 남은 시간. 예정 시각을 지나면 다음 이벤트를 다시 찾음(sky.ts) */
function useSunCrossing() {
  return sunCrossing(skyNow(useNow(10_000)).getTime());
}

function TopRight({ s }: { s: UIState }) {
  const sun = useSunCrossing();
  const SunIcon = sun?.rise === false ? Sunset : Sunrise;
  const everyone = [{ status: s.status }, ...s.players];
  const count = (a: string) => everyone.filter((p) => p.status === a).length;
  const channel = t("channelName", { n: s.channel });
  const kind = s.panel?.kind;
  const sidePanel = !!kind && !CENTER_PANELS.includes(kind);
  const focus = s.status === "focus";
  const entry = (
    k: "friends" | "people" | "requests",
    label: MessageKey,
    Icon: LucideIcon,
    badge?: number,
  ) => (
    <button
      className={css.entry}
      aria-pressed={kind === k}
      onClick={(e) => togglePanel({ kind: k }, e.currentTarget)}
    >
      <Icon size={ICON - 1} aria-hidden />
      {t(label)}
      {!!badge && <span className={`${css.badge} ${css.num}`}>{badge}</span>}
    </button>
  );
  return (
    <div className={css.topRight}>
      <div className={css.channelWrap}>
        <div className={`${css.box} ${css.channel}`}>
          <button
            className={css.channelRow}
            aria-pressed={kind === "people"}
            onClick={(e) => togglePanel({ kind: "people" }, e.currentTarget)}
          >
            <span className={css.row} style={{ fontWeight: 700 }}>
              <span
                style={{ display: "inline-flex", alignItems: "center", gap: 6 }}
              >
                <Moon size={ICON - 1} aria-hidden />
                {channel}
              </span>
              <span className={css.num}>
                {everyone.length === 1
                  ? t("peopleCountOne")
                  : t("peopleCount", { n: everyone.length })}
              </span>
            </span>
          </button>
          {/* 천체 관측 진입점(G9-54). 채널 사용자 버튼과 따로 */}
          <button
            className={css.channelRow}
            aria-pressed={kind === "sky"}
            aria-haspopup="dialog"
            onClick={(e) => togglePanel({ kind: "sky" }, e.currentTarget)}
          >
            <span className={css.row} style={{ color: "var(--muted)" }}>
              <span
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 6,
                  fontSize: "var(--fs-s)",
                }}
              >
                <SunIcon size={ICON - 1} aria-hidden />
                {t(sun?.rise === false ? "nextSunset" : "nextSunrise")}
              </span>
              <span
                style={{ display: "inline-flex", alignItems: "center", gap: 2 }}
              >
                <b className={css.num} style={{ color: "var(--text)" }}>
                  {sun?.left ?? "--:--"}
                </b>
                <ChevronRight size={ICON - 2} aria-hidden />
              </span>
            </span>
          </button>
          {s.cloudDay && (
            <span className={`${css.row} ${css.channelNote}`}>
              <span
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 6,
                  fontSize: "var(--fs-s)",
                }}
              >
                <Cloud size={ICON - 1} aria-hidden />
                {t("earthClouds")}
              </span>
              <b className={css.num} style={{ color: "var(--text)" }}>
                {new Intl.DateTimeFormat(document.documentElement.lang, {
                  month: "short",
                  day: "numeric",
                  timeZone: "UTC",
                }).format(new Date(s.cloudDay))}
              </b>
            </span>
          )}
        </div>
        <div className={css.summary} role="tooltip">
          <b>{t("channelActivity")}</b>
          {(["online", "focus", "away"] as const).map((a) => (
            <div key={a} className={css.row}>
              <span>{t(`status_${a}`)}</span>
              <b className={css.num}>{count(a)}</b>
            </div>
          ))}
        </div>
      </div>
      <div className={`${css.box} ${css.entries}`}>
        {!s.me.guest && entry("friends", "friends", UserPlus)}
        {entry("people", "people", Users)}
        {!s.me.guest && entry("requests", "requests", Mail, s.requests.length)}
      </div>
      {/* 우측 패널과 작은 알림은 진입점 아래 같은 열에 둬서 채널 박스 높이가 바뀌어도 겹치지 않게 함.
          우측 패널이 열리면 지도를 숨김 */}
      {sidePanel && <Panel s={s} view={s.panel!} />}
      {s.toast && !s.panel && !focus && (
        <div className={css.toast} role="status">
          <div className={css.row}>
            <b>{s.toast.nickname}</b>
            <button
              className={css.icon}
              aria-label={t("close")}
              onClick={() => ui.set({ toast: null })}
            >
              <X size={ICON} />
            </button>
          </div>
          <div>{t("sentRequest")}</div>
          <div className={css.actions}>
            <button
              className={css.btn}
              onClick={() => declineRequest(s.toast!.id)}
            >
              {t("decline")}
            </button>
            <button
              className={css.btn}
              onClick={() => acceptRequest(s.toast!.id)}
            >
              <Check size={ICON} /> {t("accept")}
            </button>
          </div>
        </div>
      )}
      {!sidePanel && <MiniMap s={s} />}
    </div>
  );
}

/** 바깥 r, 안쪽 r 사이 i번째 부채꼴(위가 0, 시계 방향) */
function sectorPath(i: number) {
  const a0 = ((i - 0.5) * Math.PI) / 4;
  const a1 = ((i + 0.5) * Math.PI) / 4;
  const p = (r: number, a: number) =>
    `${WHEEL_R + r * Math.sin(a)} ${WHEEL_R - r * Math.cos(a)}`;
  const R = WHEEL_R - 1;
  const r = WHEEL_CENTER_R;
  return `M ${p(r, a0)} L ${p(R, a0)} A ${R} ${R} 0 0 1 ${p(R, a1)} L ${p(r, a1)} A ${r} ${r} 0 0 0 ${p(r, a0)} Z`;
}

function Wheel({ s, slot }: { s: UIState; slot: number | null }) {
  const action = slot === null ? null : s.prefs.wheel[slot];
  return (
    <div className={css.wheel} role="menu" aria-label={t("interactionWheel")}>
      <svg
        className={css.ring}
        width={WHEEL_R * 2}
        height={WHEEL_R * 2}
        aria-hidden
      >
        {s.prefs.wheel.map((_, i) => (
          <path
            key={i}
            d={sectorPath(i)}
            className={css.sector}
            data-on={slot === i}
          />
        ))}
        <circle
          cx={WHEEL_R}
          cy={WHEEL_R}
          r={WHEEL_CENTER_R - 4}
          className={css.wheelHub}
        />
      </svg>
      {s.prefs.wheel.map((a, i) => {
        const ang = (i * Math.PI) / 4;
        const Icon = WHEEL_ICON[a];
        return (
          <div
            key={i}
            role="menuitem"
            aria-current={slot === i}
            className={css.slot}
            style={{
              left: WHEEL_R + SLOT_R * Math.sin(ang),
              top: WHEEL_R - SLOT_R * Math.cos(ang),
            }}
          >
            <Icon size={20} strokeWidth={1.75} aria-hidden />
            {t(`wheel_${a}`)}
          </div>
        );
      })}
      <div className={css.wheelCenter}>
        {action && <b>{t(`wheel_${action}`)}</b>}
        <span>{t("wheelRelease", { key: keyLabel(s.prefs.keys.wheel) })}</span>
        <span>{t("wheelCancel")}</span>
      </div>
    </div>
  );
}
