import { describe, expect, it } from "vitest";
import {
  DUST,
  DUST_LOW,
  FOOTPRINT,
  addFootprint,
  createDustPool,
  createFootprintPool,
  emitDust,
  footEvent,
  footprintOpacity,
  onRegolith,
  stepFootprints,
  type FootEvent,
} from "./footprints";
import { createPlayerState, step, type MoveInput } from "./movement";
import { smokeAlive, stepSmoke } from "./smoke";
import type { Heightmap } from "./terrain";
import { AIRLOCK, LANDING_PAD, LANDING_PAD_HEIGHT } from "./world";

const DT = 1 / 60;
const N = 401;
/** 400m 높이맵. 높이 = f(x, z) */
function map(f: (x: number, z: number) => number): Heightmap {
  const heights = new Float32Array(N * N);
  for (let r = 0; r < N; r++)
    for (let c = 0; c < N; c++) heights[r * N + c] = f(c - 200, r - 200);
  return { sizeM: 400, minH: -1000, maxH: 1000, samples: N, heights };
}
const flat = map(() => 0);
const world = { heightmap: flat };
const idle: MoveInput = { moveX: 0, moveZ: 0, jump: false, descend: false };

/** 기지에서 먼 빈 땅에서 input을 seconds초 동안 넣고 발 디딤을 셈 */
function run(inputs: (t: number) => MoveInput, seconds: number) {
  let s = createPlayerState(world, -100, -100);
  const events: FootEvent[] = [];
  for (let t = 0; t < seconds; t += DT) {
    const next = step(s, inputs(t), DT, world);
    events.push(footEvent(s, next));
    s = next;
  }
  return events.filter(Boolean);
}

describe("발 디딤 판단", () => {
  it("걸으면 걸음마다 step, 착지 먼지는 없음", () => {
    const events = run(() => ({ ...idle, moveX: 1 }), 5);
    expect(events.length).toBeGreaterThan(4);
    expect(events.every((e) => e === "step")).toBe(true);
  });

  it("점프 뒤 착지는 land 한 번", () => {
    const events = run((t) => ({ ...idle, jump: t < 0.05 }), 3);
    expect(events).toEqual(["land"]);
  });

  it("걷다가 점프해도 착지 먼지는 착지 한 번만", () => {
    const events = run(
      (t) => ({ ...idle, moveX: 1, jump: t > 1 && t < 1.05 }),
      3.5,
    );
    expect(events.filter((e) => e === "land")).toHaveLength(1);
  });

  it("제트팩 비행 뒤 착지도 land", () => {
    // 꾹 눌러 상승, 떼고 두 번 탭으로 자동 착지
    const tap = (t: number, a: number) => t > a && t < a + 0.05;
    const events = run(
      (t) => ({ ...idle, jump: t < 1 || tap(t, 1.3) || tap(t, 1.45) }),
      8,
    );
    expect(events).toEqual(["land"]);
  });
});

describe("달 표면 판단", () => {
  it("지형 위만 달 표면. 착륙장 윗면·실내 바닥은 아님", () => {
    expect(onRegolith(flat, -100, 0, -100)).toBe(true);
    expect(onRegolith(flat, -100, 0.5, -100)).toBe(false); // 공중
    expect(
      onRegolith(flat, LANDING_PAD.x, LANDING_PAD_HEIGHT, LANDING_PAD.z),
    ).toBe(false);
    expect(onRegolith(flat, AIRLOCK.x, 0, AIRLOCK.z)).toBe(false); // 지붕 아래
  });
});

describe("발자국", () => {
  it("지형 높이와 경사에 붙고 좌우 발이 몸 중심 양옆", () => {
    const slope = map((x) => x * 0.5); // 동쪽으로 오르막
    const pool = createFootprintPool(4);
    const l = addFootprint(pool, slope, 10, 0, 0, 1);
    const r = addFootprint(pool, slope, 10, 0, 0, -1);
    // 북쪽(+Z)을 볼 때 왼발은 +X
    // 지면에서 띄운 만큼(법선 방향 lift) x가 조금 밀림
    expect(pool.pos[l * 3]).toBeCloseTo(10 + FOOTPRINT.sideOffset, 1);
    expect(pool.pos[r * 3]).toBeCloseTo(10 - FOOTPRINT.sideOffset, 1);
    expect(pool.pos[l * 3]! - pool.pos[r * 3]!).toBeCloseTo(
      2 * FOOTPRINT.sideOffset,
      3,
    );
    const y = (i: number) => pool.pos[i * 3 + 1]!;
    expect(y(l) - y(r)).toBeCloseTo(FOOTPRINT.sideOffset, 2);
    // 법선이 경사를 따름: 기울기 0.5면 (-0.5, 1, 0) 정규화
    expect(pool.normal[l * 3]! / pool.normal[l * 3 + 1]!).toBeCloseTo(-0.5, 3);
  });

  it("상한을 넘으면 가장 오래된 칸을 덮어씀", () => {
    const pool = createFootprintPool(3);
    const used = Array.from({ length: 5 }, () =>
      addFootprint(pool, flat, 0, 0, 0, 1),
    );
    expect(used).toEqual([0, 1, 2, 0, 1]);
  });

  it("한동안 진하다가 수명 끝에 서서히 사라짐", () => {
    const pool = createFootprintPool(1);
    addFootprint(pool, flat, 0, 0, 0, 1);
    stepFootprints(pool, FOOTPRINT.life - FOOTPRINT.fade);
    expect(footprintOpacity(pool.age[0]!)).toBeCloseTo(FOOTPRINT.opacity);
    stepFootprints(pool, FOOTPRINT.fade / 2);
    expect(footprintOpacity(pool.age[0]!)).toBeCloseTo(FOOTPRINT.opacity / 2);
    stepFootprints(pool, FOOTPRINT.fade);
    expect(footprintOpacity(pool.age[0]!)).toBe(0);
    expect(footprintOpacity(Infinity)).toBe(0); // 빈 칸
  });
});

describe("착지 먼지", () => {
  it("한 번에 상한까지만 뿜고 낮게 퍼진 뒤 수명 안에 사라짐", () => {
    const pool = createDustPool();
    emitDust(pool, 0, 0, 0);
    emitDust(pool, 0, 0, 0);
    const alive = () =>
      Array.from({ length: pool.capacity }, (_, i) => i).filter((i) =>
        smokeAlive(pool, i),
      );
    expect(alive().length).toBeLessThanOrEqual(DUST.capacity);
    let top = 0;
    for (let t = 0; t < DUST.lifeMax; t += DT) {
      stepSmoke(pool, DT, DUST);
      for (const i of alive()) top = Math.max(top, pool.pos[i * 3 + 1]!);
    }
    expect(top).toBeLessThan(0.2);
    expect(alive()).toHaveLength(0);
  });
});

describe("저사양 착지 먼지", () => {
  it("입자 수가 줄고, 한 번 뿜는 양이 버퍼에 다 들어감", () => {
    expect(DUST_LOW.capacity).toBeLessThan(DUST.capacity);
    expect(DUST_LOW.capacity).toBeGreaterThanOrEqual(DUST_LOW.burst);
  });
});
