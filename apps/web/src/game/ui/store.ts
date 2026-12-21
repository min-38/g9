// 인게임 UI 상태. docs/system/interaction.md '화면 배치 (구석 분산형)'
// React 밖(Player, 카메라, 키 입력)에서도 읽어야 해서 모듈 하나에 둠
import { useSyncExternalStore } from "react";
import {
  BUBBLE_SECONDS,
  GESTURES,
  type Activity,
  type Availability,
  type ChatMode,
  type FocusSession,
  type GestureName,
  type MapPlaceId,
  type PlanetName,
  SPAWN,
} from "@g9/shared";
import { setLocale } from "@/i18n";
import type { OnboardingPhase } from "../onboarding/flow";

export type PanelView =
  | { kind: "friends" }
  | { kind: "requests" }
  | { kind: "people" }
  | { kind: "settings"; tab: "settings" | "controls" }
  | { kind: "wheelEdit" }
  | { kind: "map" }
  | { kind: "sky" }
  | { kind: "card"; id: string }
  | { kind: "report"; id: string; back: PanelView }
  | { kind: "block"; id: string; back: PanelView };

/** 같은 채널의 다른 사람. 멀티플레이(MoonRoom)가 채움 */
export interface RemotePlayer {
  id: string;
  nickname: string;
  tag: string;
  guest: boolean;
  friend: boolean;
  status: Availability;
  activity: Activity;
  focusMs: number;
  /** 친구 요청 가능 거리 안. 카드와 월드 E 안내가 같은 값을 씀 */
  near: boolean;
}
export interface Friend {
  id: string;
  nickname: string;
  online: boolean;
  channel: number | null;
  status: Availability;
  activity: Activity;
  channelFull: boolean;
}
export interface FriendRequest {
  id: string;
  nickname: string;
}
export interface RadioMessage {
  id: number;
  from: string;
  text: string;
}

/** 휠에 넣을 수 있는 동작. 기본 춤 칸은 춤 1 */
export const WHEEL_ACTIONS = [
  "dance_01",
  "dance_02",
  "wave",
  "v_sign",
  "high_five",
  "thumbs_up",
  "clap",
  "status",
  "interact",
] as const;
export type WheelAction = (typeof WHEEL_ACTIONS)[number];
/** 위에서 시계 방향 */
const DEFAULT_WHEEL: WheelAction[] = [
  "wave",
  "v_sign",
  "high_five",
  "dance_01",
  "thumbs_up",
  "clap",
  "status",
  "interact",
];

/** 바꿀 수 있는 단축키. 값은 KeyboardEvent.code. "Shift"는 왼쪽·오른쪽 둘 다 */
export const BINDABLE = [
  "jump",
  "descend",
  "wheel",
  "interact",
  "chatMode",
] as const;
export type BindAction = (typeof BINDABLE)[number];
const DEFAULT_KEYS: Record<BindAction, string> = {
  jump: "Space",
  descend: "Shift",
  wheel: "KeyG",
  interact: "KeyE",
  chatMode: "Tab",
};

interface Prefs {
  bgm: number;
  sfx: number;
  allowRequests: boolean;
  wheel: WheelAction[];
  keys: Record<BindAction, string>;
  /** 저사양 모드. 그림자·파티클·위성 수·렌더 해상도를 낮춤(G9-59) */
  lowQuality: boolean;
}

export interface UIState {
  me: { nickname: string; tag: string; guest: boolean };
  channel: number;
  status: Availability;
  activity: Activity;
  /** 오늘 집중 구간. 게스트는 접속 중에만(메모리) */
  sessions: FocusSession[];
  panel: PanelView | null;
  picker: boolean;
  chatMode: ChatMode;
  radio: RadioMessage[];
  bubble: string | null;
  typing: boolean;
  wheelOpen: boolean;
  recording: BindAction | null;
  prefs: Prefs;
  players: RemotePlayer[];
  friends: Friend[];
  requests: FriendRequest[];
  /** 평상시 새 요청 작은 알림. 집중 중에는 안 띄움 */
  toast: FriendRequest | null;
  /** 하늘 지구 구름의 관측 날짜(UTC). 자료가 없으면 null (G9-36) */
  cloudDay: string | null;
  /** 시야 중심에 0.7초 머문 행성. 이름표로 표시 (G9-38) */
  planet: PlanetName | null;
  /** 기지 지도 목적지와 상세 지도 범위 (G9-52) */
  mapTarget: MapPlaceId | null;
  mapView: "base" | "moon";
  /** 첫 접속 온보딩 단계(G9-33). 매 프레임 값은 onboarding/runtime.ts */
  onboarding: OnboardingPhase;
}

const PREFS_KEY = "g9.prefs";
// shortcut: 회원도 브라우저에 저장. 로그인이 생기면 profiles.onboarded로 옮김
const ONBOARDED_KEY = "g9.onboarded";

/** 온보딩을 끝낸 적 없으면 첫 접속. ?onboarding=1이면 끝냈어도 다시 봄(확인용) */
function firstVisit(q: URLSearchParams) {
  if (q.get("onboarding") === "1") return true;
  try {
    return localStorage.getItem(ONBOARDED_KEY) !== "1";
  } catch {
    return false;
  }
}

function loadPrefs(): Prefs {
  const base: Prefs = {
    bgm: 0.6,
    sfx: 0.75,
    allowRequests: true,
    wheel: DEFAULT_WHEEL,
    keys: DEFAULT_KEYS,
    lowQuality: false,
  };
  try {
    const saved = JSON.parse(localStorage.getItem(PREFS_KEY) ?? "{}");
    // 지금 있는 동작의 키만 읽음(예전 채팅 열기 키 chat은 버림, G9-51)
    const keys = { ...DEFAULT_KEYS };
    for (const a of BINDABLE)
      if (typeof saved.keys?.[a] === "string") keys[a] = saved.keys[a];
    // Enter는 입력창 전송 키. 예전에 전환 키를 Enter로 둔 설정은 Tab으로 되돌림
    if (isEnter(keys.chatMode)) keys.chatMode = DEFAULT_KEYS.chatMode;
    // 휠 동작 목록이 바뀌어 모르는 동작이 남은 옛 저장값은 기본 휠로(WHEEL_ICON[a]가 없어 휠이 깨짐)
    const wheel =
      Array.isArray(saved.wheel) &&
      saved.wheel.length === DEFAULT_WHEEL.length &&
      saved.wheel.every((a: unknown) =>
        (WHEEL_ACTIONS as readonly unknown[]).includes(a),
      )
        ? saved.wheel
        : DEFAULT_WHEEL;
    return {
      ...base,
      ...saved,
      keys,
      wheel,
      lowQuality: saved.lowQuality === true,
    };
  } catch {
    return base;
  }
}

function init(): UIState {
  const q = new URLSearchParams(location.search);
  if (q.get("lang") === "ko") setLocale("ko");
  document.documentElement.lang = q.get("lang") === "ko" ? "ko" : "en";
  return {
    // shortcut: 로그인·계정 작업 전 임시 세션. 회원으로 보고 ?guest=1이면 게스트. 로그인이 생기면 Supabase 세션으로 교체
    me: {
      nickname: "Player",
      tag: String(1000 + Math.floor(Math.random() * 9000)),
      guest: q.get("guest") === "1",
    },
    // shortcut: 채널 배정은 MoonRoom 입장 결과로 교체. 지금은 혼자라 달-1
    channel: 1,
    status: "online",
    activity: "rest",
    sessions: [],
    panel: null,
    picker: false,
    chatMode: "nearby",
    radio: [],
    bubble: null,
    typing: false,
    wheelOpen: false,
    recording: null,
    prefs: loadPrefs(),
    players: [],
    friends: [],
    requests: [],
    toast: null,
    cloudDay: null,
    planet: null,
    mapTarget: null,
    mapView: "base",
    onboarding: firstVisit(q) ? "landing" : "done",
  };
}

let state = init();
const listeners = new Set<() => void>();

export const ui = {
  get: () => state,
  set(patch: Partial<UIState>) {
    state = { ...state, ...patch };
    listeners.forEach((l) => l());
  },
  subscribe(l: () => void) {
    listeners.add(l);
    return () => listeners.delete(l);
  },
};

export function useUI(): UIState {
  return useSyncExternalStore(ui.subscribe, ui.get, ui.get);
}

/** 저사양 모드만 구독. 장면 컴포넌트가 채팅·패널 같은 다른 UI 변화에 다시 그려지지 않게 */
export function useLowQuality(): boolean {
  return useSyncExternalStore(
    ui.subscribe,
    () => ui.get().prefs.lowQuality,
    () => false,
  );
}

/** 내 수평 위치와 바라보는 방향(rotationY). Player가 매 프레임 씀, 지도가 읽음 */
export const myPose = { x: SPAWN.x, z: SPAWN.z, yaw: 0 };

/** 머리 위 표시 DOM. Player가 매 프레임 화면 위치로 옮김 */
export const anchors = new Map<string, HTMLElement>();

// ---- 상태·집중 기록. focus-music.md '집중 기록': 집중 시작 = 세션 시작, 해제·종료 = ended_at

export function setStatus(status: Availability) {
  const s = ui.get();
  if (status === s.status) return;
  const now = Date.now();
  let sessions = s.sessions.map((x) =>
    x.end === null ? { ...x, end: now } : x,
  );
  if (status === "focus")
    sessions = [...sessions, { activity: s.activity, start: now, end: null }];
  ui.set({ status, sessions });
}

/** 집중 중에 활동을 바꾸면 구간을 나눠 활동별로 누적 */
export function setActivity(activity: Activity) {
  const s = ui.get();
  if (activity === s.activity) return;
  const now = Date.now();
  const sessions =
    s.status === "focus"
      ? [
          ...s.sessions.map((x) => (x.end === null ? { ...x, end: now } : x)),
          { activity, start: now, end: null },
        ]
      : s.sessions;
  ui.set({ activity, sessions });
}

/** 온보딩 단계가 바뀔 때(onboarding/runtime.ts). 안내가 시작되면 지도 목적지를 허브로, 끝나면 저장하고 그 목적지를 지움 */
export function setOnboarding(phase: OnboardingPhase) {
  const { mapTarget } = ui.get();
  if (phase === "guide") return ui.set({ onboarding: phase, mapTarget: "hub" });
  if (phase === "done") {
    localStorage.setItem(ONBOARDED_KEY, "1");
    return ui.set({
      onboarding: phase,
      mapTarget: mapTarget === "hub" ? null : mapTarget,
    });
  }
  ui.set({ onboarding: phase });
}

// ---- 우측 패널: 같은 진입점을 다시 누르면 접고, 다른 진입점이면 내용을 바꿈

let opener: HTMLElement | null = null;

function sameView(a: PanelView | null, b: PanelView) {
  return (
    !!a &&
    a.kind === b.kind &&
    ("id" in a ? a.id === (b as { id: string }).id : true)
  );
}

export function togglePanel(view: PanelView, from?: HTMLElement | null) {
  if (sameView(ui.get().panel, view)) return closePanel();
  if (from) opener = from;
  ui.set({ panel: view, picker: false, toast: null });
}

/** 닫힌 패널의 포커스는 진입점으로 */
export function closePanel() {
  ui.set({ panel: null });
  opener?.focus();
  opener = null;
}

/** Esc: 하위 화면 → 패널 → 상태 선택 → 휠 순으로 닫고, 닫을 게 없으면 메뉴 */
export function escape() {
  const s = ui.get();
  if (s.wheelOpen) return ui.set({ wheelOpen: false });
  if (s.picker) return ui.set({ picker: false });
  if (s.panel && "back" in s.panel) return ui.set({ panel: s.panel.back });
  if (s.panel?.kind === "wheelEdit")
    return ui.set({ panel: { kind: "settings", tab: "settings" } });
  if (s.panel) return closePanel();
  togglePanel({ kind: "settings", tab: "settings" });
}

// ---- 채팅

let radioId = 0;
let bubbleTimer: ReturnType<typeof setTimeout> | undefined;

export function sendChat(text: string) {
  const s = ui.get();
  if (s.me.guest) return;
  const msg = text.trim();
  // shortcut: 서버가 없어 내 화면에만 표시. MoonRoom이 생기면 서버로 보내고(근처는 수평 거리로 거름) 받은 메시지로 표시
  if (s.chatMode === "nearby") {
    clearTimeout(bubbleTimer);
    bubbleTimer = setTimeout(
      () => ui.set({ bubble: null }),
      BUBBLE_SECONDS * 1000,
    );
    ui.set({ bubble: msg });
  } else {
    ui.set({
      radio: [
        ...s.radio,
        { id: radioId++, from: s.me.nickname, text: msg },
      ].slice(-50),
    });
  }
}

// ---- 설정

export function savePrefs(patch: Partial<Prefs>) {
  const prefs = { ...ui.get().prefs, ...patch };
  ui.set({ prefs });
  localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
}

// 함수 선언: 모듈 초기화(init → loadPrefs) 때 이미 써서 호이스팅이 필요함
function isEnter(code: string) {
  return code === "Enter" || code === "NumpadEnter";
}

/** 다른 동작에 줄 수 없는 고정 키: 이동 WASD, 숫자 제스처, 메뉴 Esc, 브라우저 메뉴와 겹치는 Alt. interaction.md '상호작용 키' */
const RESERVED_KEY = /^(Key[WASD]|Digit\d|Escape|Alt(Left|Right)?)$/;

/** ok: 바꿈 / reserved: 고정 키라 거절 / enter: 채팅 모드 전환 키가 Enter가 돼서 거절 */
export type BindResult = "ok" | "reserved" | "enter";

/**
 * 새 키가 다른 동작에 쓰이고 있으면 서로 바꿈.
 * 채팅 모드 전환 키가 Enter가 되면(직접이든 맞바꿈이든) 바꾸지 않음. Enter는 메시지 전송 키
 */
export function bindKey(action: BindAction, key: string): BindResult {
  if (RESERVED_KEY.test(key)) return "reserved";
  // 좌우 Shift·Ctrl은 기본값 "Shift"처럼 공통 이름으로 저장해 양쪽 다 받음(matchKey)
  const code = key.replace(/^(Shift|Control)(Left|Right)$/, "$1");
  const keys = { ...ui.get().prefs.keys };
  const taken = BINDABLE.find((a) => a !== action && matchKey(a, code));
  if (taken) keys[taken] = keys[action];
  keys[action] = code;
  if (isEnter(keys.chatMode)) return "enter";
  savePrefs({ keys });
  return "ok";
}

export function matchKey(action: BindAction, code: string): boolean {
  const b = ui.get().prefs.keys[action];
  return code === b || code === b + "Left" || code === b + "Right";
}

/** 화면 가운데에서 (dx, dy)만큼 떨어진 포인터가 가리키는 휠 칸(위 = 0, 시계 방향 8칸). 가운데 원(centerR) 안이면 취소(null) */
export function wheelSlot(dx: number, dy: number, centerR: number) {
  if (Math.hypot(dx, dy) < centerR) return null;
  const a = Math.atan2(dx, -dy);
  return ((Math.round(a / (Math.PI / 4)) % 8) + 8) % 8;
}

export function keyLabel(code: string): string {
  return code.replace(/^Key|^Digit/, "").replace(/(Left|Right)$/, "");
}

export function isGesture(a: WheelAction): a is GestureName & WheelAction {
  return (GESTURES as readonly string[]).includes(a);
}

// ---- 서버 연결 지점. 지금은 화면 상태만 바꿈
// shortcut: 친구·요청·신고·차단·핑·채널 이동은 서버(MoonRoom)와 DB(friendships, friend_requests, reports, blocks)가 생기면 여기서 요청

export function acceptRequest(id: string) {
  ui.set({
    requests: ui.get().requests.filter((r) => r.id !== id),
    toast: null,
  });
}
export function declineRequest(id: string) {
  ui.set({
    requests: ui.get().requests.filter((r) => r.id !== id),
    toast: null,
  });
}
/** 서버가 새 요청을 넘겨줄 때 부름. 집중 중이면 '받은 요청'에만 쌓음 */
export function receiveRequest(req: FriendRequest) {
  const s = ui.get();
  ui.set({
    requests: [...s.requests, req],
    toast: s.status === "focus" ? null : req,
  });
}
export function blockPlayer(id: string) {
  const s = ui.get();
  ui.set({
    players: s.players.filter((p) => p.id !== id),
    friends: s.friends.filter((f) => f.id !== id),
  });
  closePanel();
}
