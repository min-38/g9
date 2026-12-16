import { describe, expect, it } from "vitest";
import {
  SMOKE,
  SMOKE_LOW,
  createSmokePool,
  smokeAlive,
  smokeLook,
  updateSmoke,
  type SmokeNozzle,
  type SmokePool,
} from "./smoke";

const DT = 1 / 60;
const v = (x: number, y: number, z: number) => ({ x, y, z });
const nozzle = (to = v(0, 1, 0), from: SmokeNozzle["from"] = null) => ({
  from,
  to,
  down: v(0, -1, 0),
  out: v(1, 0, 0),
});
const half = () => 0.5; // 흔들림 0, 수명 가운데
const alive = (pool: SmokePool) =>
  Array.from({ length: pool.capacity }, (_, i) => i).filter((i) =>
    smokeAlive(pool, i),
  );

function run(pool: SmokePool, seconds: number, active: boolean, dt = DT) {
  for (let t = 0; t < seconds - 1e-9; t += dt)
    updateSmoke(pool, dt, active, [nozzle(), nozzle()], SMOKE, half);
}

describe("제트팩 연기", () => {
  it("분사 중에만 새로 뿜음", () => {
    const pool = createSmokePool(SMOKE.capacity);
    run(pool, 1, false);
    expect(alive(pool)).toHaveLength(0);
    run(pool, 0.5, true);
    // 두 노즐 x rate x 0.5s
    expect(alive(pool).length).toBeCloseTo(SMOKE.rate, -1);
  });

  it("분사가 멈추면 남은 연기는 수명 안에 모두 사라짐", () => {
    const pool = createSmokePool(SMOKE.capacity);
    run(pool, 1, true);
    run(pool, SMOKE.lifeMin * 0.5, false);
    expect(alive(pool).length).toBeGreaterThan(0);
    run(pool, SMOKE.lifeMax, false);
    expect(alive(pool)).toHaveLength(0);
  });

  it("고정 버퍼를 넘지 않음", () => {
    const pool = createSmokePool(8);
    const cfg = { ...SMOKE, rate: 1000 };
    for (let i = 0; i < 30; i++)
      updateSmoke(pool, DT, true, [nozzle(), nozzle()], cfg, half);
    expect(alive(pool)).toHaveLength(8);
  });

  it("태어난 뒤에는 노즐이 움직여도 따라가지 않음", () => {
    const pool = createSmokePool(SMOKE.capacity);
    updateSmoke(pool, 0.1, true, [nozzle()], SMOKE, half);
    const [i] = alive(pool);
    const before = pool.pos.slice(i * 3, i * 3 + 3);
    const vel = pool.vel.slice(i * 3, i * 3 + 3);
    updateSmoke(pool, DT, false, [nozzle(v(50, 50, 50))], SMOKE, half);
    // 자기 속도로만 움직임: 아래(-Y)·바깥(+X)
    expect(pool.pos[i * 3]).toBeGreaterThan(before[0]);
    expect(pool.pos[i * 3 + 1]).toBeLessThan(before[1]);
    expect(Math.abs(pool.pos[i * 3 + 2] - before[2])).toBeLessThan(1e-6);
    expect(vel[1]).toBeLessThan(0);
  });

  it("긴 프레임은 지난 위치에서 이번 위치까지 나눠 뿜음", () => {
    const pool = createSmokePool(SMOKE.capacity);
    const cfg = { ...SMOKE, speed: 0, outward: 0, jitter: 0, rate: 50 };
    updateSmoke(pool, 0.2, true, [nozzle(v(1, 0, 0), v(0, 0, 0))], cfg, half);
    const xs = alive(pool)
      .map((i) => pool.pos[i * 3])
      .sort((a, b) => a - b);
    expect(xs).toHaveLength(10);
    expect(xs[0]).toBeCloseTo(0.1, 5);
    expect(xs[9]).toBeCloseTo(1, 5);
    // 먼저 태어난 입자가 더 늙음
    const ages = alive(pool).map((i) => pool.age[i]);
    expect(Math.max(...ages)).toBeCloseTo(0.18, 5);
    expect(Math.min(...ages)).toBe(0);
  });

  it("탭이 멈췄다 돌아온 긴 프레임은 남은 연기를 지우고 새로 시작", () => {
    const pool = createSmokePool(SMOKE.capacity);
    run(pool, 0.5, true);
    expect(updateSmoke(pool, 5, true, [nozzle()], SMOKE, half)).toBe(false);
    expect(alive(pool)).toHaveLength(0);
    expect(updateSmoke(pool, DT, true, [nozzle()], SMOKE, half)).toBe(true);
  });

  it("커지면서 희미해짐", () => {
    const start = smokeLook(0, 1);
    const mid = smokeLook(0.5, 1);
    const end = smokeLook(1, 1);
    expect(start.size).toBeCloseTo(SMOKE.sizeStart);
    expect(end.size).toBeCloseTo(SMOKE.sizeEnd);
    expect(mid.size).toBeGreaterThan(start.size);
    expect(start.opacity).toBe(0);
    expect(mid.opacity).toBeGreaterThan(0);
    expect(end.opacity).toBe(0);
  });
});

describe("저사양 연기", () => {
  it("입자 수와 방출량이 줄고, 수명 동안 방출한 입자가 버퍼에 다 들어감", () => {
    expect(SMOKE_LOW.capacity).toBeLessThan(SMOKE.capacity);
    expect(SMOKE_LOW.rate).toBeLessThan(SMOKE.rate);
    // 두 노즐이 lifeMax 동안 뿜은 입자가 capacity를 넘으면 오래된 연기가 일찍 잘림
    for (const c of [SMOKE, SMOKE_LOW])
      expect(c.capacity).toBeGreaterThanOrEqual(c.rate * 2 * c.lifeMax);
  });
});
