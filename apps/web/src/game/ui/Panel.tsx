"use client";

import { useEffect, useState, type ReactNode } from "react";
import {
  ArrowRight,
  Ban,
  Check,
  ChevronLeft,
  CirclePlus,
  Copy,
  Ellipsis,
  Flag,
  Hand,
  Link,
  MapPin,
  Shapes,
  UserPlus,
  X,
} from "lucide-react";
import {
  altitude,
  azimuth,
  formatAltitude,
  formatAzimuth,
  formatFocus,
  skyAt,
  type Sky,
} from "@g9/shared";
import { t, type MessageKey } from "@/i18n";
import { requestGesture } from "../player/gestureInput";
import { skyNow } from "../skyClock";
import { sunCrossing } from "./sky";
import {
  WHEEL_ACTIONS,
  acceptRequest,
  bindKey,
  blockPlayer,
  closePanel,
  declineRequest,
  keyLabel,
  savePrefs,
  ui,
  type BindAction,
  type PanelView,
  type RemotePlayer,
  type UIState,
} from "./store";
import { ICON, WHEEL_ICON } from "./icons";
import { MapPanel } from "./Map";
import css from "./hud.module.css";

/** 친구·받은 요청·사용자·정보 카드·설정이 함께 쓰는 우측 패널 */
export default function Panel({ s, view }: { s: UIState; view: PanelView }) {
  switch (view.kind) {
    case "friends":
      return <Friends s={s} />;
    case "requests":
      return <Requests s={s} />;
    case "people":
      return <People s={s} />;
    case "card":
      return <Card s={s} id={view.id} />;
    case "report":
      return <Report s={s} view={view} />;
    case "block":
      return <Block s={s} view={view} />;
    case "settings":
      return <Settings s={s} tab={view.tab} />;
    case "wheelEdit":
      return <WheelEdit s={s} />;
    case "map":
      return <MapPanel s={s} />;
    case "sky":
      return <SkyPanel />;
  }
}

function Shell({
  title,
  back,
  center,
  fit,
  children,
}: {
  title: string;
  back?: PanelView;
  /** Esc 메뉴(설정·조작·휠 편집)는 화면 가운데 */
  center?: boolean;
  /** 가운데 패널 높이를 내용에 맞춤 */
  fit?: boolean;
  children: ReactNode;
}) {
  return (
    <section
      className={[css.panel, center && css.center, fit && css.fit]
        .filter(Boolean)
        .join(" ")}
      role="dialog"
      aria-label={title}
    >
      <div className={css.panelHead}>
        {back && (
          <button
            className={css.icon}
            aria-label={t("back")}
            onClick={() => ui.set({ panel: back })}
          >
            <ChevronLeft size={ICON + 3} />
          </button>
        )}
        <h2>{title}</h2>
        <button
          className={css.icon}
          aria-label={t("close")}
          onClick={closePanel}
        >
          <X size={ICON + 2} />
        </button>
      </div>
      <div className={css.panelBody}>{children}</div>
    </section>
  );
}

const statusLine = (p: { status: string; activity: string }) =>
  p.status === "away"
    ? t("status_away")
    : `${t(`status_${p.status}` as MessageKey)} · ${t(`act_${p.activity}` as MessageKey)}`;

function copy(text: string, done: () => void) {
  navigator.clipboard?.writeText(text).then(done, () => {});
}

function Friends({ s }: { s: UIState }) {
  const [code, setCode] = useState("");
  const [copied, setCopied] = useState(false);
  if (s.me.guest)
    return (
      <Shell title={t("friendsTitle")}>
        <p className={css.empty}>{t("membersOnly")}</p>
      </Shell>
    );
  const myCode = `${s.me.nickname}#${s.me.tag}`;
  return (
    <Shell title={t("friendsTitle")}>
      <div className={css.label}>{t("friends")}</div>
      {s.friends.length === 0 && <p className={css.empty}>{t("noFriends")}</p>}
      {s.friends.map((f) => (
        <div key={f.id} className={css.person}>
          <span className={css.avatar} />
          <div className={css.who}>
            <b>{f.nickname}</b>
            <span>
              {f.online
                ? `${statusLine(f)} · ${t("channelName", { n: f.channel ?? 0 })}`
                : t("offline")}
            </span>
          </div>
          {f.online && f.channel !== s.channel && (
            <button
              className={css.pbtn}
              disabled={f.channelFull}
              title={f.channelFull ? t("channelFull") : undefined}
            >
              <ArrowRight size={ICON - 1} aria-hidden />
              {t("joinChannel")}
            </button>
          )}
        </div>
      ))}
      <div className={css.label}>{t("myFriendCode")}</div>
      <div className={css.fieldRow}>
        <input
          className={css.field}
          value={myCode}
          readOnly
          aria-label={t("myFriendCode")}
        />
        <button
          className={css.pbtn}
          onClick={() => copy(myCode, () => setCopied(true))}
        >
          {copied ? (
            <Check size={ICON - 1} aria-hidden />
          ) : (
            <Copy size={ICON - 1} aria-hidden />
          )}
          {copied ? t("copied") : t("copyCode")}
        </button>
      </div>
      <div className={css.label}>{t("addByCode")}</div>
      <div className={css.fieldRow}>
        <input
          className={css.field}
          value={code}
          placeholder="Name#1234"
          aria-label={t("addByCode")}
          onChange={(e) => setCode(e.target.value)}
        />
        {/* shortcut: 친구 요청 API가 없어 비활성. friend_requests가 생기면 보냄 */}
        <button className={`${css.pbtn} ${css.primary}`} disabled>
          {t("sendRequest")}
        </button>
      </div>
      {/* shortcut: 채널 입장 링크(MoonRoom)가 없어 비활성 */}
      <button className={`${css.pbtn} ${css.wide}`} disabled>
        <Link size={ICON - 1} aria-hidden />
        {t("copyInvite")}
      </button>
      <p className={css.hint}>{t("inviteHint")}</p>
      <p className={css.hint}>{t("needsServer")}</p>
    </Shell>
  );
}

function Requests({ s }: { s: UIState }) {
  return (
    <Shell title={t("requestsTitle")}>
      {s.requests.length === 0 && (
        <p className={css.empty}>{t("noRequests")}</p>
      )}
      {s.requests.map((r) => (
        <div key={r.id} className={css.person} style={{ flexWrap: "wrap" }}>
          <span className={css.avatar} />
          <div className={css.who}>
            <b>{r.nickname}</b>
            <span>{t("friendRequest")}</span>
          </div>
          <div className={css.actions} style={{ width: "100%", marginTop: 0 }}>
            <button className={css.pbtn} onClick={() => declineRequest(r.id)}>
              {t("decline")}
            </button>
            <button
              className={`${css.pbtn} ${css.primary}`}
              onClick={() => acceptRequest(r.id)}
            >
              <Check size={ICON - 1} aria-hidden />
              {t("accept")}
            </button>
          </div>
        </div>
      ))}
    </Shell>
  );
}

/** 친구 먼저, 나머지는 닉네임순. 게스트는 한 줄로 묶음 */
function People({ s }: { s: UIState }) {
  const [menu, setMenu] = useState<string | null>(null);
  const byName = (a: RemotePlayer, b: RemotePlayer) =>
    a.nickname.localeCompare(b.nickname);
  const members = s.players.filter((p) => !p.guest);
  const friends = members.filter((p) => p.friend).sort(byName);
  const others = members.filter((p) => !p.friend).sort(byName);
  const guests = s.players.length - members.length;
  const self: PanelView = { kind: "people" };
  const row = (p: RemotePlayer) => (
    <div key={p.id}>
      <div className={css.person}>
        <span className={css.avatar} />
        <button
          className={css.who}
          onClick={() => ui.set({ panel: { kind: "card", id: p.id } })}
        >
          <b>{p.nickname}</b>
          <span>{statusLine(p)}</span>
        </button>
        {/* 위치 안내는 친구만. shortcut: 핑 표시는 멀티플레이가 생기면 */}
        {p.friend && (
          <button className={css.icon} aria-label={t("ping")} title={t("ping")}>
            <MapPin size={ICON} />
          </button>
        )}
        {!s.me.guest && (
          <button
            className={css.icon}
            aria-label={t("more")}
            aria-expanded={menu === p.id}
            onClick={() => setMenu(menu === p.id ? null : p.id)}
          >
            <Ellipsis size={ICON + 1} />
          </button>
        )}
      </div>
      {menu === p.id && (
        <div className={css.menuPop}>
          <button
            onClick={() =>
              ui.set({ panel: { kind: "report", id: p.id, back: self } })
            }
          >
            <Flag size={ICON - 1} aria-hidden />
            {t("report")}
          </button>
        </div>
      )}
    </div>
  );
  return (
    <Shell
      title={t("peopleTitle", { channel: t("channelName", { n: s.channel }) })}
    >
      {s.players.length === 0 && <p className={css.empty}>{t("noPeople")}</p>}
      {friends.length > 0 && (
        <div className={css.label}>{t("friendsGroup")}</div>
      )}
      {friends.map(row)}
      {others.length > 0 && <div className={css.label}>{t("othersGroup")}</div>}
      {others.map(row)}
      {guests > 0 && (
        <p className={css.hint}>{t("guestsCount", { n: guests })}</p>
      )}
    </Shell>
  );
}

function Card({ s, id }: { s: UIState; id: string }) {
  const [more, setMore] = useState(false);
  const p = s.players.find((x) => x.id === id);
  if (!p) return null;
  const back: PanelView = { kind: "card", id };
  const canRequest = !s.me.guest && !p.guest && !p.friend && p.near;
  return (
    <Shell title={t("cardTitle")}>
      <div className={css.cardHead}>
        <span className={css.avatar} />
        <div>
          <div className={css.cardName}>{p.nickname}</div>
          <div className={css.hint} style={{ margin: 0 }}>
            {p.nickname}#{p.tag}
          </div>
        </div>
      </div>
      <p className={css.hint}>{statusLine(p)}</p>
      <div className={css.row}>
        <span>{t("focusToday")}</span>
        <b className={css.num}>{formatFocus(p.focusMs)}</b>
      </div>
      <div className={css.actions} style={{ justifyContent: "flex-start" }}>
        {!p.friend && !s.me.guest && (
          <button
            className={`${css.pbtn} ${css.primary}`}
            disabled={!canRequest}
            title={canRequest ? undefined : t("tooFar")}
          >
            <UserPlus size={ICON - 1} aria-hidden />
            {t("addFriend")}
          </button>
        )}
        <button className={css.pbtn} onClick={() => requestGesture("wave")}>
          <Hand size={ICON - 1} aria-hidden />
          {t("wave")}
        </button>
        {!s.me.guest && (
          <button
            className={css.pbtn}
            aria-label={t("more")}
            aria-expanded={more}
            onClick={() => setMore(!more)}
          >
            <Ellipsis size={ICON} />
          </button>
        )}
      </div>
      {!p.friend && !s.me.guest && !canRequest && (
        <p className={css.hint}>{t("tooFar")}</p>
      )}
      {more && (
        <div className={css.menuPop}>
          <button
            onClick={() => ui.set({ panel: { kind: "block", id, back } })}
          >
            <Ban size={ICON - 1} aria-hidden />
            {t("block")}
          </button>
          <button
            onClick={() => ui.set({ panel: { kind: "report", id, back } })}
          >
            <Flag size={ICON - 1} aria-hidden />
            {t("report")}
          </button>
        </div>
      )}
    </Shell>
  );
}

function Target({ p }: { p: RemotePlayer }) {
  return (
    <div className={css.cardHead}>
      <span className={css.avatar} />
      <div>
        <div className={css.cardName}>{p.nickname}</div>
        <div className={css.hint} style={{ margin: 0 }}>
          {p.nickname}#{p.tag}
        </div>
      </div>
    </div>
  );
}

function Report({
  s,
  view,
}: {
  s: UIState;
  view: Extract<PanelView, { kind: "report" }>;
}) {
  const [reason, setReason] = useState("");
  const p = s.players.find((x) => x.id === view.id);
  if (!p) return null;
  return (
    <Shell title={t("reportTitle")} back={view.back}>
      <Target p={p} />
      <div className={css.label}>{t("reportReason")}</div>
      <textarea
        className={css.field}
        style={{
          width: "100%",
          boxSizing: "border-box",
          minHeight: 64,
          resize: "vertical",
        }}
        value={reason}
        placeholder={t("reportPlaceholder")}
        onChange={(e) => setReason(e.target.value)}
      />
      <p className={css.hint}>{t("reportNote")}</p>
      <div className={css.actions}>
        <button
          className={css.pbtn}
          onClick={() => ui.set({ panel: view.back })}
        >
          {t("cancel")}
        </button>
        {/* shortcut: 신고 API(reports, 최근 채팅 스냅샷)가 생기면 보냄. moderation.md */}
        <button
          className={css.pbtn}
          disabled={!reason.trim()}
          onClick={() => ui.set({ panel: view.back })}
        >
          <Flag size={ICON - 1} aria-hidden />
          {t("sendReport")}
        </button>
      </div>
    </Shell>
  );
}

function Block({
  s,
  view,
}: {
  s: UIState;
  view: Extract<PanelView, { kind: "block" }>;
}) {
  const p = s.players.find((x) => x.id === view.id);
  if (!p) return null;
  return (
    <Shell title={t("blockTitle")} back={view.back}>
      <Target p={p} />
      <p className={css.hint}>{t("blockNote", { name: p.nickname })}</p>
      <div className={css.actions}>
        <button
          className={css.pbtn}
          onClick={() => ui.set({ panel: view.back })}
        >
          {t("cancel")}
        </button>
        <button
          className={`${css.pbtn} ${css.danger}`}
          onClick={() => blockPlayer(p.id)}
        >
          <Ban size={ICON - 1} aria-hidden />
          {t("block")}
        </button>
      </div>
    </Shell>
  );
}

const CONTROLS: {
  label: MessageKey;
  key?: BindAction;
  fixed?: string;
  fixedText?: MessageKey;
}[] = [
  { label: "key_move", fixed: "W A S D" },
  { label: "key_jump", key: "jump" },
  { label: "key_descend", key: "descend" },
  { label: "key_rotate", fixedText: "rightDrag" },
  { label: "key_zoom", fixedText: "mouseWheel" },
  { label: "key_numbers", fixed: "1-0" },
  { label: "key_wheel", key: "wheel" },
  { label: "key_interact", key: "interact" },
  { label: "key_chat", fixed: "Enter" },
  { label: "key_chatMode", key: "chatMode" },
];

function Settings({ s, tab }: { s: UIState; tab: "settings" | "controls" }) {
  const p = s.prefs;
  const setTab = (tab: "settings" | "controls") =>
    ui.set({ panel: { kind: "settings", tab } });
  return (
    <Shell title={t("menu")} center>
      <div className={css.tabs} role="tablist">
        {(["settings", "controls"] as const).map((k) => (
          <button
            key={k}
            role="tab"
            aria-selected={tab === k}
            className={css.tab}
            onClick={() => setTab(k)}
          >
            {t(k)}
          </button>
        ))}
      </div>
      {tab === "settings" ? (
        <>
          <button
            className={`${css.pbtn}`}
            style={{ width: "100%" }}
            onClick={() => ui.set({ panel: null, picker: true })}
          >
            <CirclePlus size={ICON} aria-hidden />
            {t("changeStatus")}
          </button>
          <button
            className={`${css.pbtn}`}
            style={{ width: "100%", marginTop: 6 }}
            onClick={() => ui.set({ panel: { kind: "wheelEdit" } })}
          >
            <Shapes size={ICON} aria-hidden />
            {t("editWheel")}
          </button>
          {/* shortcut: BGM·효과음이 아직 없어 값만 저장. 소리가 들어오면 이 값으로 볼륨 */}
          {(["bgm", "sfx"] as const).map((k) => (
            <label key={k} style={{ display: "block", marginTop: 12 }}>
              <span className={css.row}>
                <b>{t(k)}</b>
                <b className={css.num}>{Math.round(p[k] * 100)}%</b>
              </span>
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round(p[k] * 100)}
                className={css.slider}
                onChange={(e) =>
                  savePrefs({ [k]: Number(e.target.value) / 100 })
                }
              />
            </label>
          ))}
          <div
            className={css.row}
            style={{ marginTop: 12, alignItems: "center" }}
          >
            <div>
              <b>{t("lowQuality")}</b>
              <div className={css.hint} style={{ margin: 0 }}>
                {p.lowQuality ? t("on") : t("off")}
              </div>
            </div>
            <button
              role="switch"
              aria-checked={p.lowQuality}
              aria-label={t("lowQuality")}
              className={css.switch}
              onClick={() => savePrefs({ lowQuality: !p.lowQuality })}
            />
          </div>
          {!s.me.guest && (
            <div
              className={css.row}
              style={{ marginTop: 12, alignItems: "center" }}
            >
              <div>
                <b>{t("allowRequests")}</b>
                <div className={css.hint} style={{ margin: 0 }}>
                  {p.allowRequests ? t("on") : t("off")}
                </div>
              </div>
              <button
                role="switch"
                aria-checked={p.allowRequests}
                aria-label={t("allowRequests")}
                className={css.switch}
                onClick={() => savePrefs({ allowRequests: !p.allowRequests })}
              />
            </div>
          )}
        </>
      ) : (
        <Controls s={s} />
      )}
    </Shell>
  );
}

function Controls({ s }: { s: UIState }) {
  const rec = s.recording;
  // 채팅 모드 전환에 Enter(G9-51)나 고정 키(G9-61)를 누르면 안내하고 기존 키 유지
  const [notice, setNotice] = useState<MessageKey | null>(null);
  useEffect(() => {
    if (!rec) return;
    // 새 단축키 입력 중에는 게임 키보다 먼저 받아서 막음
    const onKey = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopImmediatePropagation();
      if (e.code !== "Escape") {
        const r = bindKey(rec, e.code);
        setNotice(
          r === "enter"
            ? "enterSendsMessages"
            : r === "reserved"
              ? "keyReserved"
              : null,
        );
      }
      ui.set({ recording: null });
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [rec]);
  return (
    <>
      <p className={css.hint}>{t("controlsHint")}</p>
      {notice && (
        <p className={css.hint} role="status">
          {t(notice)}
        </p>
      )}
      {CONTROLS.map((c) => (
        <div key={c.label} className={css.keyRow}>
          <span>{t(c.label)}</span>
          {c.key ? (
            <button
              className={`${css.keyBtn}`}
              data-recording={rec === c.key}
              data-keycapture={rec === c.key ? "" : undefined}
              onClick={() =>
                ui.set({ recording: rec === c.key ? null : c.key! })
              }
            >
              {rec === c.key ? t("pressKey") : keyLabel(s.prefs.keys[c.key])}
            </button>
          ) : (
            <span className={css.keyBtn}>
              {c.fixedText ? t(c.fixedText) : c.fixed}
            </span>
          )}
        </div>
      ))}
    </>
  );
}

function WheelEdit({ s }: { s: UIState }) {
  const [slot, setSlot] = useState(0);
  const wheel = s.prefs.wheel;
  return (
    <Shell
      title={t("editWheel")}
      back={{ kind: "settings", tab: "settings" }}
      center
    >
      <p className={css.hint}>{t("wheelEditHint")}</p>
      <div className={css.grid2}>
        <div className={css.stack}>
          <div className={css.label}>{t("wheelSlots")}</div>
          {wheel.map((a, i) => (
            <button
              key={i}
              className={css.choice}
              aria-pressed={slot === i}
              onClick={() => setSlot(i)}
            >
              <span className={`${css.kbd} ${css.num}`}>{i + 1}</span>
              {t(`wheel_${a}`)}
            </button>
          ))}
        </div>
        <div className={css.stack}>
          <div className={css.label}>{t("actions")}</div>
          {WHEEL_ACTIONS.map((a) => {
            const Icon = WHEEL_ICON[a];
            return (
              <button
                key={a}
                className={css.choice}
                aria-pressed={wheel[slot] === a}
                onClick={() =>
                  savePrefs({
                    wheel: wheel.map((w, i) => (i === slot ? a : w)),
                  })
                }
              >
                <Icon size={ICON} aria-hidden />
                {t(`wheel_${a}`)}
                {wheel[slot] === a && (
                  <Check size={ICON} className={css.check} />
                )}
              </button>
            );
          })}
        </div>
      </div>
    </Shell>
  );
}

/** 천체 관측(G9-54): 하늘 장면과 같은 하늘 시각(skyNow)·기지 위치로 계산한 고도·방위각 */
function SkyPanel() {
  const [body, setBody] = useState<"earth" | "sun">("earth");
  const [, tick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => tick((n) => n + 1), 1000);
    return () => clearInterval(id);
  }, []);
  const now = skyNow();
  let sky: Sky | null = null;
  try {
    sky = skyAt(now);
  } catch {
    sky = null;
  }
  const dir = sky?.[body];
  const alt = dir && Number.isFinite(dir.y) ? altitude(dir) : null;
  const sun = sunCrossing(now.getTime());
  const extra =
    body === "earth"
      ? {
          label: t("skyLit"),
          value: sky ? `${Math.round(sky.earthLit * 100)}%` : null,
        }
      : {
          label: t(sun?.rise === false ? "nextSunset" : "nextSunrise"),
          value: sun?.left ?? null,
        };
  return (
    <Shell title={t("skyTitle")} center fit>
      <div className={css.tabs} role="tablist">
        {(["earth", "sun"] as const).map((k) => (
          <button
            key={k}
            role="tab"
            aria-selected={body === k}
            className={css.tab}
            onClick={() => setBody(k)}
          >
            {t(k === "earth" ? "skyEarth" : "skySun")}
          </button>
        ))}
      </div>
      <div className={css.skyData} role="tabpanel">
        <AltitudeGauge alt={alt} />
        <dl className={css.skyRows}>
          <div>
            <dt>{t("skyAltitude")}</dt>
            <dd>
              <b className={css.num}>
                {alt === null ? "—" : formatAltitude(alt)}
              </b>
              {alt !== null && (
                <small>{t(alt > 0 ? "skyAbove" : "skyBelow")}</small>
              )}
            </dd>
          </div>
          <div>
            <dt>{t("skyAzimuth")}</dt>
            <dd>
              <b className={css.num}>
                {dir && alt !== null ? formatAzimuth(azimuth(dir)) : "—"}
              </b>
            </dd>
          </div>
          <div>
            <dt>{extra.label}</dt>
            <dd>
              <b className={css.num}>{extra.value ?? "—"}</b>
            </dd>
          </div>
        </dl>
      </div>
      {alt === null && (
        <p className={css.hint} role="status">
          {t("skyNoData")}
        </p>
      )}
    </Shell>
  );
}

/** 고도 그림: 위 +90°, 가운데 지평선, 아래 −90°. 관측값이 없으면 천체 표식을 숨김 */
function AltitudeGauge({ alt }: { alt: number | null }) {
  const y = (a: number) => 60 - (a / 90) * 48;
  return (
    <svg className={css.skyGauge} viewBox="0 0 100 120" aria-hidden>
      <rect x="0" y="60" width="100" height="60" className={css.skyGround} />
      {[90, 0, -90].map((a) => (
        <g key={a}>
          <line x1="34" x2="96" y1={y(a)} y2={y(a)} className={css.skyTick} />
          <text x="4" y={y(a) + 3.5}>
            {a > 0 ? "+90°" : a < 0 ? "−90°" : "0°"}
          </text>
        </g>
      ))}
      {alt !== null && (
        <>
          <line
            x1="34"
            x2="70"
            y1={y(alt)}
            y2={y(alt)}
            className={css.skyLevel}
          />
          <circle cx="72" cy={y(alt)} r="6" className={css.skyBody} />
        </>
      )}
    </svg>
  );
}
