import { afterEach, describe, expect, test, vi } from "vitest";

/** store.ts는 import할 때 location·localStorage·document를 읽음. 저장값을 넣고 모듈을 새로 읽음 */
async function load(saved?: string, search = "", onboarded = false) {
  vi.resetModules();
  const mem = new Map<string, string>();
  if (saved !== undefined) mem.set("g9.prefs", saved);
  if (onboarded) mem.set("g9.onboarded", "1");
  vi.stubGlobal("location", { search });
  vi.stubGlobal("document", { documentElement: {} });
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => mem.get(k) ?? null,
    setItem: (k: string, v: string) => mem.set(k, v),
  });
  return { store: await import("./store"), mem };
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("집중 기록", () => {
  test("집중 시작·활동 변경·해제로 구간을 나눔", async () => {
    const { store } = await load();
    vi.useFakeTimers();
    vi.setSystemTime(1000);
    store.setStatus("focus");
    vi.setSystemTime(2000);
    store.setActivity("study");
    vi.setSystemTime(3000);
    store.setStatus("online");
    expect(store.ui.get().sessions).toEqual([
      { activity: "rest", start: 1000, end: 2000 },
      { activity: "study", start: 2000, end: 3000 },
    ]);
  });

  test("집중 중이 아니면 활동을 바꿔도 구간이 생기지 않음", async () => {
    const { store } = await load();
    store.setActivity("study");
    expect(store.ui.get().sessions).toEqual([]);
  });
});

describe("단축키", () => {
  test("bindKey는 겹치는 키를 맞바꾸고 저장함", async () => {
    const { store, mem } = await load();
    expect(store.bindKey("jump", "KeyE")).toBe("ok");
    const keys = store.ui.get().prefs.keys;
    expect(keys.jump).toBe("KeyE");
    expect(keys.interact).toBe("Space");
    expect(JSON.parse(mem.get("g9.prefs")!).keys.jump).toBe("KeyE");
  });

  test("채팅 모드 전환 키는 Enter가 되지 않음", async () => {
    const { store } = await load();
    expect(store.bindKey("chatMode", "Enter")).toBe("enter");
    expect(store.ui.get().prefs.keys.chatMode).toBe("Tab");
  });

  test("이동·숫자 제스처·Esc·Alt는 거절하고 키를 바꾸지 않음", async () => {
    const { store } = await load();
    for (const code of [
      "KeyW",
      "KeyD",
      "Digit1",
      "Digit0",
      "Escape",
      "AltLeft",
      "AltRight",
    ])
      expect(store.bindKey("interact", code)).toBe("reserved");
    expect(store.ui.get().prefs.keys.interact).toBe("KeyE");
  });

  test("오른쪽 Shift로 지정해도 Shift로 저장해 양쪽 다 받음", async () => {
    const { store } = await load();
    expect(store.bindKey("jump", "ShiftRight")).toBe("ok");
    const keys = store.ui.get().prefs.keys;
    expect(keys.jump).toBe("Shift");
    // 하강의 Shift와 맞바꿈
    expect(keys.descend).toBe("Space");
    expect(store.matchKey("jump", "ShiftLeft")).toBe(true);
  });

  test("matchKey: Shift는 왼쪽·오른쪽 둘 다", async () => {
    const { store } = await load();
    expect(store.matchKey("descend", "ShiftLeft")).toBe(true);
    expect(store.matchKey("descend", "ShiftRight")).toBe(true);
    expect(store.matchKey("descend", "KeyS")).toBe(false);
  });
});

describe("저장 설정 읽기", () => {
  test("깨진 저장값이면 기본값", async () => {
    const { store } = await load("{not json");
    expect(store.ui.get().prefs.keys.interact).toBe("KeyE");
    expect(store.ui.get().prefs.wheel).toHaveLength(8);
  });

  test("모르는 휠 동작이 든 옛 저장값은 기본 휠", async () => {
    const { store } = await load(
      JSON.stringify({
        wheel: [
          "moonwalk",
          "wave",
          "clap",
          "clap",
          "clap",
          "clap",
          "clap",
          "clap",
        ],
      }),
    );
    expect(store.ui.get().prefs.wheel[0]).toBe("wave");
    expect(store.ui.get().prefs.wheel).not.toContain("moonwalk");
  });

  test("올바른 휠과 키는 그대로", async () => {
    const wheel = [
      "clap",
      "wave",
      "v_sign",
      "high_five",
      "dance_01",
      "thumbs_up",
      "status",
      "interact",
    ];
    const { store } = await load(
      JSON.stringify({ wheel, keys: { jump: "KeyJ" } }),
    );
    expect(store.ui.get().prefs.wheel).toEqual(wheel);
    expect(store.ui.get().prefs.keys.jump).toBe("KeyJ");
  });
});

describe("휠 칸 고르기", () => {
  test("가운데 원은 취소, 위부터 시계 방향 8칸", async () => {
    const { store } = await load();
    const { wheelSlot } = store;
    expect(wheelSlot(10, -10, 62)).toBeNull();
    expect(wheelSlot(0, -100, 62)).toBe(0);
    expect(wheelSlot(100, 0, 62)).toBe(2);
    expect(wheelSlot(0, 100, 62)).toBe(4);
    expect(wheelSlot(-100, 0, 62)).toBe(6);
    expect(wheelSlot(-70, -70, 62)).toBe(7);
  });

  test("칸 경계는 22.5°", async () => {
    const { store } = await load();
    const at = (deg: number) => {
      const r = (deg * Math.PI) / 180;
      return store.wheelSlot(100 * Math.sin(r), -100 * Math.cos(r), 62);
    };
    expect(at(22.4)).toBe(0);
    expect(at(22.6)).toBe(1);
    expect(at(-22.6)).toBe(7);
    expect(at(337.6)).toBe(0);
  });
});

describe("저사양 모드", () => {
  test("켜면 g9.prefs에 저장되고 다시 불러와도 켜져 있음", async () => {
    const { store, mem } = await load();
    expect(store.ui.get().prefs.lowQuality).toBe(false);
    store.savePrefs({ lowQuality: true });
    const again = await load(mem.get("g9.prefs"));
    expect(again.store.ui.get().prefs.lowQuality).toBe(true);
  });

  test("저장값이 true가 아니면 꺼짐", async () => {
    const { store } = await load(JSON.stringify({ lowQuality: "yes" }));
    expect(store.ui.get().prefs.lowQuality).toBe(false);
  });
});

describe("온보딩 (G9-33)", () => {
  test("처음이면 착륙부터. 안내 중 목적지는 허브, 끝나면 저장하고 지움", async () => {
    const { store, mem } = await load();
    expect(store.ui.get().onboarding).toBe("landing");
    store.setOnboarding("guide");
    expect(store.ui.get().mapTarget).toBe("hub");
    store.setOnboarding("hub");
    expect(mem.has("g9.onboarded")).toBe(false);
    store.setOnboarding("done");
    expect(store.ui.get().onboarding).toBe("done");
    expect(store.ui.get().mapTarget).toBeNull();
    expect(mem.get("g9.onboarded")).toBe("1");
  });

  test("안내 중 다른 목적지를 골랐으면 끝나도 그대로", async () => {
    const { store } = await load();
    store.setOnboarding("guide");
    store.ui.set({ mapTarget: "library" });
    store.setOnboarding("done");
    expect(store.ui.get().mapTarget).toBe("library");
  });

  test("끝낸 적 있으면 건너뛰고, ?onboarding=1이면 다시 봄", async () => {
    expect((await load(undefined, "", true)).store.ui.get().onboarding).toBe(
      "done",
    );
    expect(
      (await load(undefined, "?onboarding=1", true)).store.ui.get().onboarding,
    ).toBe("landing");
  });
});
