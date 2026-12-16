import { afterAll, afterEach, beforeAll, describe, expect, test } from "vitest";
import {
  clubDoor,
  insideClub,
  nearClubDoor,
  sealedInClub,
  stepClubDoor,
} from "./club";
import {
  canMoveTo,
  clearDistance,
  getCeilingHeight,
  getSurfaceHeight,
  rayDistance,
} from "./collision";
import {
  createPlayerState,
  step,
  type MoveInput,
  type PlayerState,
} from "./movement";
import { cameraSettings, physics } from "./physics";
import { SEATS } from "./seats";
import type { Heightmap } from "./terrain";

// 충돌 검사는 땅에 붙어 걷는 기준(뛰듯 걷기 비행 중 높이로 흔들리지 않게)
const HOP = physics.WALK_HOP_PHYSICS;
beforeAll(() => {
  physics.WALK_HOP_PHYSICS = 0;
});
afterAll(() => {
  physics.WALK_HOP_PHYSICS = HOP;
});

// 평평한 지형(높이 0)만 두고 구조물만 본다
const flat: Heightmap = {
  sizeM: 400,
  minH: 0,
  maxH: 0,
  samples: 401,
  heights: new Float32Array(401 * 401),
};
const world = { heightmap: flat };
const DT = 1 / 60;
const STEP = 0.05; // 60Hz에서 3m/s로 한 칸
const idle: MoveInput = { moveX: 0, moveZ: 0, jump: false, descend: false };

/** step()으로 (tx, tz)를 향해 걷기. 닿거나 maxS초가 지나면 멈춤 */
function walkTo(s: PlayerState, tx: number, tz: number, maxS = 20) {
  for (let i = 0; i < maxS / DT; i++) {
    const dx = tx - s.x;
    const dz = tz - s.z;
    const d = Math.hypot(dx, dz);
    if (d < 0.1) break;
    s = step(s, { ...idle, moveX: dx / d, moveZ: dz / d }, DT, world);
  }
  return s;
}

/** (x, z) 바닥에서 시작 */
const floorAt = (x: number, z: number): PlayerState => ({
  ...createPlayerState(world, x, z),
  y: 0,
});

/** y 높이에서 떨어뜨려 내려앉은 상태 */
function dropAt(x: number, y: number, z: number) {
  let s: PlayerState = { ...floorAt(x, z), y, grounded: false };
  for (let i = 0; i < 20 / DT && !s.grounded; i++) s = step(s, idle, DT, world);
  return s;
}

describe("돔 지붕 높이(위에서 볼 때)", () => {
  test("허브 중심 6m, 북쪽 가장자리 0m", () => {
    expect(getSurfaceHeight(flat, 0, 0)).toBeCloseTo(6);
    expect(getSurfaceHeight(flat, 0, -6)).toBeCloseTo(0);
    expect(getSurfaceHeight(flat, 0, -3)).toBeCloseTo(6 * Math.sqrt(0.75));
  });

  test("열람실·라운지 중심 4.5m, 에어록 3m, 통로 2.5m", () => {
    expect(getSurfaceHeight(flat, 15, 0)).toBeCloseTo(4.5);
    expect(getSurfaceHeight(flat, -14, 0)).toBeCloseTo(4.5);
    expect(getSurfaceHeight(flat, 0, 11)).toBe(3);
    expect(getSurfaceHeight(flat, 8, 0)).toBe(2.5);
    expect(getSurfaceHeight(flat, 0, 7.5)).toBe(2.5);
  });

  test("실내에서는 발 아래가 바닥, 머리 위가 천장", () => {
    expect(getSurfaceHeight(flat, 0, 0, 0)).toBe(0);
    expect(getCeilingHeight(0, 0, 0)).toBeCloseTo(5.8);
    expect(getCeilingHeight(8, 0, 0)).toBeCloseTo(2.3);
    expect(getCeilingHeight(0, 11, 0)).toBeCloseTo(2.8);
  });
});

describe("남쪽 해치에서 열람실·라운지까지 걸어감", () => {
  test("해치 → 에어록 → 통로 → 허브 → 열람실 → 허브 → 라운지", () => {
    let s = floorAt(0, 25);
    for (const [x, z] of [
      [0, 11], // 에어록
      [0, 7.5], // 통로
      [0, 0], // 허브
      [12.4, 0], // 열람실 입구 안쪽 (가운데는 공용 테이블)
      [0, 0],
      [-12.8, 0], // 라운지 (중앙은 테이블)
    ]) {
      s = walkTo(s, x, z);
      expect(Math.hypot(s.x - x, s.z - z)).toBeLessThan(0.15);
      expect(s.y).toBeCloseTo(0); // 지붕에 오르지 않고 바닥으로
      expect(s.grounded).toBe(true);
    }
  });
});

describe("기지 외벽을 뚫지 못함", () => {
  test.each([
    {
      name: "북쪽에서 허브로",
      from: [0, -20],
      to: [0, 0],
      stop: (_x: number, z: number) => z < -5.8,
    },
    {
      name: "동쪽에서 열람실로",
      from: [40, 0],
      to: [15, 0],
      stop: (x: number) => x > 20,
    },
    {
      name: "서쪽에서 라운지로",
      from: [-40, 0],
      to: [-14, 0],
      stop: (x: number) => x < -18,
    },
    {
      name: "동쪽에서 에어록 옆벽으로",
      from: [10, 11],
      to: [0, 11],
      stop: (x: number) => x > 2,
    },
    {
      name: "동쪽에서 에어록 통로 옆벽으로",
      from: [6, 7.5],
      to: [0, 7.5],
      stop: (x: number) => x > 1.25,
    },
    {
      name: "남쪽에서 열람실 통로 옆벽으로",
      from: [8, 6],
      to: [8, 0],
      stop: (_x: number, z: number) => z > 1.25,
    },
  ])("밖: $name", ({ from, to, stop }) => {
    const s = walkTo(floorAt(from[0], from[1]), to[0], to[1], 30);
    expect(stop(s.x, s.z)).toBe(true);
    expect(s.y).toBeLessThan(1);
  });

  test.each([
    {
      name: "허브에서 북쪽 벽으로",
      from: [0, 0],
      to: [0, -10],
      stop: (_x: number, z: number) => z > -5.8,
    },
    {
      name: "열람실에서 남쪽 벽으로",
      from: [11.5, 0],
      to: [11.5, 10],
      stop: (_x: number, z: number) => z < 3.6,
    },
    {
      name: "라운지에서 서쪽 벽으로",
      from: [-13, 3],
      to: [-20, 3],
      stop: (x: number) => x > -17.8,
    },
    {
      name: "통로에서 남쪽 벽으로",
      from: [8, 0],
      to: [8, 5],
      stop: (_x: number, z: number) => z < 1.25,
    },
    {
      name: "에어록에서 동쪽 벽으로",
      from: [0, 11],
      to: [5, 11],
      stop: (x: number) => x < 2,
    },
    {
      name: "허브 출입구 옆 벽(동남쪽)으로",
      from: [3, 3],
      to: [8, 8],
      stop: (x: number, z: number) => Math.hypot(x, z) < 6,
    },
  ])("안: $name", ({ from, to, stop }) => {
    const s = walkTo(floorAt(from[0], from[1]), to[0], to[1], 30);
    expect(stop(s.x, s.z)).toBe(true);
    expect(s.y).toBeCloseTo(0);
  });

  test("발 높이에서 몸 반지름만큼 떨어져 멈춤", () => {
    // 열람실 통로 남쪽 벽 안쪽 면 z = 1.05
    expect(canMoveTo(flat, 0, 8, 0.6, 8, 0.64)).toBe(true);
    expect(canMoveTo(flat, 0, 8, 0.64, 8, 0.68)).toBe(false);
  });

  test("비스듬히 걸어도 벽에 몸이 묻히지 않고 벽을 따라 미끄러짐", () => {
    let x = 6,
      z = 0;
    for (let i = 0; i < 150; i++) {
      const dx = 0.02,
        dz = 0.02;
      if (canMoveTo(flat, 0, x, z, x + dx, z + dz)) {
        x += dx;
        z += dz;
      } else if (canMoveTo(flat, 0, x, z, x + dx, z)) x += dx;
      else if (canMoveTo(flat, 0, x, z, x, z + dz)) z += dz;
    }
    expect(z).toBeLessThanOrEqual(1.05 - physics.BODY_RADIUS + 1e-6);
    expect(x).toBeGreaterThan(8.9);
  });
});

describe("천장에 머리가 닿음", () => {
  test.each([
    { name: "허브", x: 0, z: 0, ceiling: 5.8 },
    { name: "통로", x: 8, z: 0, ceiling: 2.3 },
    { name: "에어록", x: 0, z: 11, ceiling: 2.8 },
  ])("$name에서 점프", ({ x, z, ceiling }) => {
    let s = floorAt(x, z);
    let top = 0;
    s = step(s, { ...idle, jump: true }, DT, world);
    for (let i = 0; i < 6 / DT; i++) {
      s = step(s, idle, DT, world);
      top = Math.max(top, s.y);
    }
    expect(top + physics.BODY_HEIGHT).toBeLessThanOrEqual(
      ceiling - physics.CEILING_MARGIN + 1e-6,
    );
    expect(s.grounded).toBe(true);
    expect(s.y).toBeCloseTo(0);
  });
});

describe("지붕 위에 설 수 있음", () => {
  test.each([
    { name: "허브", x: 0.5, z: 0.5, y: 5.9 },
    { name: "열람실", x: 15, z: 0, y: 4.5 },
    { name: "라운지", x: -14, z: 0, y: 4.5 },
    { name: "에어록", x: 0, z: 11, y: 3 },
    { name: "열람실 통로", x: 8, z: 0, y: 2.5 },
  ])("$name 위에 내려앉음", ({ x, z, y }) => {
    const s = dropAt(x, 12, z);
    expect(s.y).toBeGreaterThan(y - 0.05);
  });

  test("허브 꼭대기 근처 완만한 곳은 걸어다닐 수 있음", () => {
    const s = walkTo(dropAt(0, 8, 0), 1, 0, 3);
    expect(s.x).toBeGreaterThan(0.85);
    expect(s.y).toBeGreaterThan(5.8);
  });
});

describe("실내 소품", () => {
  test("라운지 테이블 앞에서 몸 반지름만큼 떨어져 멈춤", () => {
    // 테이블 동쪽 끝 x = -13.59
    const s = walkTo(floorAt(-12.5, 0), -16, 0, 5);
    expect(s.x).toBeGreaterThan(-13.59 + physics.BODY_RADIUS - 0.06);
    expect(s.y).toBeCloseTo(0);
  });

  test("곡선 소파와 테이블 사이를 지나갈 수 있음", () => {
    // 소파 앞(테이블 서쪽) 호를 따라 남 → 북
    // 소파 호 중심(-14.26, 0)에서 반지름 1.28: 테이블(0.71)과 좌석 앞(1.85) 사이, 몸 반지름 0.4씩 띄움
    const at = (deg: number) => [
      -14.26 + 1.28 * Math.cos((deg * Math.PI) / 180),
      1.28 * Math.sin((deg * Math.PI) / 180),
    ];
    let s = floorAt(at(60)[0], at(60)[1]);
    for (const [x, z] of [90, 135, 180, 225, 270, 300].map(at)) {
      s = walkTo(s, x, z, 5);
      expect(Math.hypot(s.x - x, s.z - z)).toBeLessThan(0.15);
    }
  });

  test("소파 등받이 쪽에서는 막힘", () => {
    const s = walkTo(floorAt(-17.2, 0), -14.3, 0, 5);
    expect(s.x).toBeLessThan(-16.79 + 0.01);
  });

  test("돌려 놓은 허브 벤치도 막음", () => {
    // 북동 벤치 중심 (4.15, -2.16), 허브 중심에서 다가감
    const s = walkTo(floorAt(1.5, -0.8), 4.15, -2.16, 5);
    expect(Math.hypot(s.x - 4.15, s.z + 2.16)).toBeGreaterThan(0.6);
  });

  test("러그는 막지 않고, 벤치 위에는 내려앉을 수 있음", () => {
    expect(canMoveTo(flat, 0, 1.9, 0, 1.95, 0)).toBe(true);
    expect(dropAt(4.15, 2, -2.16).y).toBeCloseTo(0.45, 2);
  });

  test("출입구·통로·에어록 걷는 폭 안에 소품이 없음", () => {
    // 천장(2.3m) 아래 1.9m까지 설 곳이 바닥(0)뿐이어야 함
    const h = 1.25 - physics.BODY_RADIUS;
    const floor = (x: number, z: number) => getSurfaceHeight(flat, x, z, 1.9);
    for (let t = -h; t <= h; t += 0.05) {
      for (let x = 5; x <= 11; x += 0.05) {
        expect(floor(x, t)).toBe(0); // 허브 ↔ 열람실
        expect(floor(-x, t)).toBe(0); // 허브 ↔ 라운지
      }
      for (let z = 5; z <= 15; z += 0.05) expect(floor(t, z)).toBe(0); // 허브 ↔ 에어록 ↔ 해치
    }
  });
});

describe("통로와 돔 사이 지붕에 틈이 없음", () => {
  // 통로 위(높이 2.5m)를 돔 쪽으로 걸을 때 표면이 2.5m 아래로 꺼지지 않아야 함
  test.each([
    { name: "열람실 통로 → 허브", x: 8, z: 0, dx: -1, dz: 0 },
    { name: "열람실 통로 → 열람실", x: 8, z: 1.2, dx: 1, dz: 0 },
    { name: "라운지 통로 → 허브", x: -8, z: -1.2, dx: 1, dz: 0 },
    { name: "라운지 통로 → 라운지", x: -8, z: 0, dx: -1, dz: 0 },
    { name: "에어록 통로 → 허브", x: 1.2, z: 7.5, dx: 0, dz: -1 },
  ])("$name", ({ x, z, dx, dz }) => {
    for (let i = 0; i <= 60; i++) {
      expect(
        getSurfaceHeight(flat, x + dx * i * STEP, z + dz * i * STEP),
      ).toBeGreaterThanOrEqual(2.5);
    }
  });
});

describe("clearDistance", () => {
  test("가구는 무시함: 모든 자리에서 앉아 어느 쪽으로 돌려도 머리 속으로 당겨지지 않음", () => {
    const C = cameraSettings;
    for (const s of SEATS)
      for (const pd of [C.PITCH_MIN_DEG, 0, C.PITCH_DEFAULT_DEG])
        for (let yd = 0; yd < 360; yd += 30) {
          const p = (pd * Math.PI) / 180;
          const y = (yd * Math.PI) / 180;
          const d = clearDistance(
            flat,
            s.x,
            s.y + C.TARGET_HEIGHT,
            s.z,
            Math.cos(p) * Math.sin(y),
            Math.sin(p),
            Math.cos(p) * Math.cos(y),
            C.DISTANCE,
            C.SURFACE_MARGIN,
          );
          expect(d, `${s.id} ${pd}/${yd}`).toBeGreaterThan(0.5);
        }
  });

  test("막힌 것이 없으면 maxDist", () => {
    expect(clearDistance(flat, 100, 2, 50, 0, 0, 1, 10, 0.3)).toBe(10);
  });

  test("허브 돔이 가로막으면 돔 앞에서 멈춤", () => {
    const d = clearDistance(flat, 0, 1, -20, 0, 0, 1, 30, 0.3);
    expect(d).toBeGreaterThan(13.5);
    expect(d).toBeLessThan(14.2);
  });

  test("아래로 향하면 지면 margin 위에서 멈춤", () => {
    const d = clearDistance(flat, 100, 2, 50, 0, -1, 0, 10, 0.3);
    expect(d).toBeCloseTo(1.6, 1);
  });

  test("실내에서는 벽 앞에서 멈춤", () => {
    // 허브 중심 높이 1m에서 북쪽: 안쪽 면 약 5.7m
    const d = clearDistance(flat, 0, 1, 0, 0, 0, -1, 12, 0.3);
    expect(d).toBeGreaterThan(5.3);
    expect(d).toBeLessThan(5.8);
  });
});

describe("실내 클럽", () => {
  // 클럽 중심 (70, -25), 출입구는 남서쪽. 문 평면은 바깥으로 6.21m
  const cx = 70;
  const cz = -25;
  const door: [number, number] = [-0.8660254, 0.5];
  const at = (r: number, dir: [number, number] = door) =>
    [cx + dir[0] * r, cz + dir[1] * r] as [number, number];
  const inside = (x: number, z: number) => dropAt(x, 0.5, z);
  const along = (s: PlayerState) => (s.x - cx) * door[0] + (s.z - cz) * door[1];
  afterEach(() => {
    clubDoor.open = 0;
  });

  /** Player처럼 틱마다 문을 진행시키며 걷기. jumpAt 반지름을 지날 때 한 번 점프 */
  function walkDoor(
    s: PlayerState,
    tx: number,
    tz: number,
    maxS = 15,
    jumpAt = -1,
  ) {
    for (let i = 0; i < maxS / DT; i++) {
      clubDoor.open = stepClubDoor(
        clubDoor.open,
        nearClubDoor(s.x - cx, s.z - cz),
        DT,
      );
      const dx = tx - s.x;
      const dz = tz - s.z;
      const d = Math.hypot(dx, dz);
      if (d < 0.1) break;
      const r = Math.hypot(s.x - cx, s.z - cz);
      const jump = jumpAt > 0 && r < jumpAt && r > jumpAt - 0.1;
      s = step(s, { ...idle, moveX: dx / d, moveZ: dz / d, jump }, DT, world);
    }
    return s;
  }

  test("문턱 경사: 반지름 6.69에서 0.2, 6.99에서 0", () => {
    expect(getSurfaceHeight(flat, ...at(6.6), 1)).toBeCloseTo(0.2);
    expect(getSurfaceHeight(flat, ...at(6.84), 1)).toBeCloseTo(0.1);
    expect(getSurfaceHeight(flat, ...at(7.1), 1)).toBe(0);
  });

  test("밖에서 다가가면 문이 열려 들어가고, 안에서 다가가면 열려 나옴. 떠나면 닫힘", () => {
    let s = walkDoor(floorAt(...at(12)), cx, cz);
    expect(Math.hypot(s.x - cx, s.z - cz)).toBeLessThan(0.15);
    expect(s.y).toBeCloseTo(0.2);
    expect(clubDoor.open).toBe(0); // 통로에서 멀어져 닫힘
    s = walkDoor(s, ...at(12));
    expect(Math.hypot(s.x - at(12)[0], s.z - at(12)[1])).toBeLessThan(0.15);
    expect(s.y).toBeCloseTo(0);
  });

  test("문을 지나며 점프해도 들어감", () => {
    const s = walkDoor(floorAt(...at(10)), cx, cz, 15, 7.6);
    expect(Math.hypot(s.x - cx, s.z - cz)).toBeLessThan(0.15);
  });

  test("닫히는 중에 들어오면 그 자리에서 다시 열림", () => {
    let open = 1;
    for (let i = 0; i < 0.3 / DT; i++) open = stepClubDoor(open, false, DT);
    expect(open).toBeCloseTo(0.6, 1);
    const reopen = stepClubDoor(open, true, DT);
    expect(reopen).toBeGreaterThan(open);
    // 닫히던 문(0.5) 앞에서 출발해도 막히지 않고 들어감
    clubDoor.open = 0.5;
    const s = walkDoor(floorAt(...at(8)), cx, cz);
    expect(Math.hypot(s.x - cx, s.z - cz)).toBeLessThan(0.15);
  });

  test("닫힌 문은 안팎에서 막음", () => {
    clubDoor.open = 0;
    const out = walkTo(floorAt(...at(10)), cx, cz, 8);
    expect(along(out)).toBeGreaterThan(
      6.21 + 0.05 + physics.BODY_RADIUS - 0.06,
    );
    const inn = walkTo(inside(...at(4)), ...at(10), 8);
    expect(along(inn)).toBeLessThan(6.21 - 0.05 - physics.BODY_RADIUS + 0.06);
  });

  test("반쯤 열린 문은 문짝 위치만 막음", () => {
    // 문짝은 옆으로 0.625 ± 0.623에서 시작해 1.29 × 진행값만큼 밀려남
    const [lx, lz] = at(6.21);
    const slide: [number, number] = [0.5, 0.8660254];
    const leafAt = (s: number) =>
      getCeilingHeight(lx + slide[0] * s, lz + slide[1] * s, 0.2);
    clubDoor.open = 0;
    expect(leafAt(0.3)).toBeCloseTo(0.2);
    clubDoor.open = 0.5;
    expect(leafAt(0.3)).toBe(2.7); // 가운데는 비었고 윗선만
    expect(leafAt(1.3)).toBeCloseTo(0.2); // 오른쪽 문짝 (0.625 + 0.645 = 1.27)
    expect(leafAt(-1.3)).toBeCloseTo(0.2);
  });

  test.each([
    { name: "북", dir: [0, -1] as [number, number] },
    { name: "동", dir: [1, 0] as [number, number] },
    { name: "남", dir: [0, 1] as [number, number] },
    { name: "북서", dir: [-Math.SQRT1_2, -Math.SQRT1_2] as [number, number] },
  ])("$name쪽 외벽은 밖에서도 안에서도 막음", ({ dir }) => {
    const out = walkTo(floorAt(...at(12, dir)), cx, cz, 10);
    expect(Math.hypot(out.x - cx, out.z - cz)).toBeGreaterThan(7);
    const inn = walkTo(inside(...at(5, dir)), ...at(12, dir), 10);
    expect(Math.hypot(inn.x - cx, inn.z - cz)).toBeLessThan(6.8);
  });

  test("실내 곡면 천장과 출입구 윗선", () => {
    expect(getCeilingHeight(cx, cz, 0.2)).toBeCloseTo(5.02);
    // 안쪽 단면 (6.39, 4.2)–(6.29, 4.4) 사이
    expect(getCeilingHeight(...at(6.34, [1, 0]), 0.2)).toBeCloseTo(4.3);
    expect(getCeilingHeight(...at(6.6), 0.2)).toBeCloseTo(2.7);
  });

  test("밖에서 곡면 지붕 위로 내려오면 그 높이에 착지", () => {
    expect(dropAt(cx, 12, cz).y).toBeCloseTo(5.56);
    // 바깥 단면 (6.235, 4.64)–(5.98, 4.83) 사이
    expect(dropAt(cx, 12, cz - 6).y).toBeCloseTo(4.815, 2);
  });

  test("무대는 걸어서 못 오르고 뛰어 오름, 스크린과 타워는 막음", () => {
    // 무대 남쪽 끝 z = -27.9
    const s = walkTo(inside(cx, cz + 1), cx, cz - 4.4, 5);
    expect(s.z).toBeGreaterThan(cz - 2.9 + physics.BODY_RADIUS - 0.06);
    const top = dropAt(cx, 3, cz - 4.4);
    expect(top.y).toBeCloseTo(1);
    // 무대 위에서 스크린(남쪽 면 z = -30.33) 쪽으로
    const back = walkTo(top, cx, cz - 6.5, 5);
    expect(back.z).toBeGreaterThan(cz - 5.33 + physics.BODY_RADIUS - 0.06);
    // 서쪽 타워 받침(중심 x = 65.75, z = -28.13, 반지름 0.415)
    const tw = walkTo(inside(cx - 4.25, cz), cx - 4.25, cz - 3.13, 5);
    expect(Math.hypot(tw.x - (cx - 4.25), tw.z - (cz - 3.13))).toBeGreaterThan(
      0.8,
    );
  });
});

describe("rayDistance", () => {
  const near = (d: number, want: number) =>
    expect(Math.abs(d - want)).toBeLessThan(0.01);
  afterEach(() => {
    clubDoor.open = 0;
  });

  test("클럽 실내에서 바닥·천장·벽까지", () => {
    near(rayDistance(70, 2, -25, 0, -1, 0, 13), 1.8); // 바닥 0.2
    near(rayDistance(70, 2, -25, 0, 1, 0, 13), 3.02); // 천장 5.02
    expect(rayDistance(70, 2, -25, 1, 0, 0, 13)).toBeCloseTo(6.8, 1); // 외벽 안쪽
    near(rayDistance(70, 2, -25, 0, 0, -1, 13), 5.33); // 스크린 앞면
  });

  test("닫힌 문에서 멈추고, 열리면 밖으로 나감", () => {
    clubDoor.open = 0;
    near(rayDistance(70, 1.5, -25, -0.8660254, 0, 0.5, 13), 6.16);
    clubDoor.open = 1;
    expect(rayDistance(70, 1.5, -25, -0.8660254, 0, 0.5, 13)).toBe(13);
  });

  test("조명이 박힌 타워는 무시하고 그 너머 면까지", () => {
    // 동쪽 타워 중심 높이 3m에서 동쪽: 안쪽 곡면 반지름 약 6.75
    const d = rayDistance(74.25, 3, -28.13, 1, 0, 0, 13);
    expect(d).toBeCloseTo(Math.sqrt(6.752 ** 2 - 3.13 ** 2) - 4.25, 1);
    // 아래로 향하면 타워 속을 지나 바닥(0.2)까지
    expect(rayDistance(74.25, 3, -28.13, 0, -1, 0, 13)).toBeCloseTo(2.8, 1);
  });

  test("문이 닫혀 있으면 어느 조명의 어느 방향 빔도 외피 밖으로 나가지 않음", () => {
    // 조명 헤드 13개(클럽 로컬), 빔 원점은 헤드에서 0.219m
    const heads = [
      ...[-3.96, -2.64, -1.32, 0, 1.32, 2.64, 3.96].map((x) => [x, 4.26, -2.1]),
      ...[-4.25, 4.25].flatMap((x) => [
        [x, 3.41, -2.89],
        [x, 2.07, -2.89],
      ]),
      [-2.55, 1.25, -4.84],
      [2.55, 1.25, -4.84],
    ];
    clubDoor.open = 0;
    for (const [hx, hy, hz] of heads)
      for (let a = 0; a < 360; a += 6)
        for (let e = -84; e <= 84; e += 6) {
          const c = Math.cos((e * Math.PI) / 180);
          const d = [
            c * Math.cos((a * Math.PI) / 180),
            Math.sin((e * Math.PI) / 180),
            c * Math.sin((a * Math.PI) / 180),
          ];
          const o = [
            70 + hx + d[0] * 0.219,
            hy + d[1] * 0.219,
            -25 + hz + d[2] * 0.219,
          ];
          const len = rayDistance(o[0], o[1], o[2], d[0], d[1], d[2], 13);
          const end = o.map((v, i) => v + d[i] * len);
          expect(Math.hypot(end[0] - 70, end[2] + 25)).toBeLessThan(6.85);
          expect(end[1]).toBeGreaterThan(0.15);
          expect(end[1]).toBeLessThan(5.1);
        }
  });

  test("막힌 것이 없으면 maxDist", () => {
    expect(rayDistance(100, 2, 50, 1, 0, 0, 13)).toBe(13);
  });
});

describe("insideClub", () => {
  test("실내 바닥 위 사람 키 높이는 안", () => {
    expect(insideClub(0, 1.7, 0)).toBe(true);
    expect(insideClub(5, 2, 3)).toBe(true);
  });
  test("외피 밖, 지붕 위, 바닥 아래는 밖", () => {
    expect(insideClub(7.5, 1.7, 0)).toBe(false);
    expect(insideClub(0, 6, 0)).toBe(false);
    expect(insideClub(0, 0.1, 0)).toBe(false);
  });
});

describe("sealedInClub", () => {
  test("실내이고 문이 닫혔으면 밖이 안 보임", () => {
    expect(sealedInClub(0, 1.7, 0, 0)).toBe(true);
  });
  test("문이 조금이라도 열렸으면 보임", () => {
    expect(sealedInClub(0, 1.7, 0, 0.01)).toBe(false);
    expect(sealedInClub(0, 1.7, 0, 1)).toBe(false);
  });
  test("외피 밖이나 지붕 위면 보임", () => {
    expect(sealedInClub(7.5, 1.7, 0, 0)).toBe(false);
    expect(sealedInClub(0, 6, 0, 0)).toBe(false);
  });
  test("문이 다 닫히면 stepClubDoor가 정확히 0을 줌", () => {
    expect(stepClubDoor(0.01, false, 1)).toBe(0);
  });
});
