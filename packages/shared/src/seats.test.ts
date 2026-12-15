import { describe, expect, test } from "vitest";
import {
  SIT_DOWN_TIME,
  STAND_UP_TIME,
  STUDY_EXIT_TIME,
  STUDY_HANDS_ON,
} from "./animation";
import { canMoveTo } from "./collision";
import { physics } from "./physics";
import { PROP_PLACEMENTS } from "./props";
import {
  SEATS,
  nearestSeat,
  sitAnim,
  sitPose,
  sitStep,
  startSit,
  type Seat,
  type SitState,
} from "./seats";
import type { Heightmap } from "./terrain";

const flat: Heightmap = {
  sizeM: 400,
  minH: 0,
  maxH: 0,
  samples: 401,
  heights: new Float32Array(401 * 401),
};
const DT = 1 / 60;
const byModel = (m: string) => SEATS.filter((s) => s.id.startsWith(m + ":"));

/** leave 입력을 주며 sec초 진행 */
function run(s: SitState | null, sec: number, leave = false) {
  for (let i = 0; i < Math.round(sec / DT) && s; i++) s = sitStep(s, leave, DT);
  return s;
}

describe("자리 목록", () => {
  test("허브 벤치 4개 x 2, 에어록 벤치 3, 라운지 소파 5. ID는 겹치지 않음", () => {
    expect(byModel("prop_hub_bench")).toHaveLength(8);
    expect(byModel("prop_airlock_bench")).toHaveLength(3);
    expect(byModel("prop_lounge_sofa")).toHaveLength(5);
    expect(new Set(SEATS.map((s) => s.id)).size).toBe(SEATS.length);
  });

  test("열람실: 창가 5 + 공용 6, 모두 공부 자세이고 의자 배치와 짝이 맞음", () => {
    const lib = byModel("library");
    expect(lib.filter((s) => s.id.includes("window"))).toHaveLength(5);
    expect(lib.filter((s) => s.id.includes("shared"))).toHaveLength(6);
    expect(SEATS.filter((s) => s.study)).toEqual(lib);
    const chairs = PROP_PLACEMENTS.filter(
      (p) => p.model === "prop_library_chair",
    );
    expect(chairs).toHaveLength(11);
    // 원점은 의자 중심에서 정면으로 0.177m: 골반이 좌면 앞 끝 바로 뒤(벤치 sit과 같은 관계)
    for (const s of lib) {
      const near = chairs.some((c) => Math.hypot(c.x - s.x, c.z - s.z) < 0.35);
      expect(near, s.id).toBe(true);
    }
  });

  test("열람실 창가 자리는 통창(동쪽 반원), 공용석은 테이블을 봄", () => {
    for (const s of byModel("library").filter((s) => s.id.includes("window")))
      expect(
        facesToward(
          s,
          15 + 5 * Math.sin(s.rotationY),
          5 * Math.cos(s.rotationY),
        ),
      ).toBe(true);
    for (const s of byModel("library").filter((s) => s.id.includes("shared")))
      expect(facesToward(s, 14.4, s.z)).toBe(true);
  });

  test("엉덩이 높이(원점 + 0.415)가 좌면 윗면에 닿음", () => {
    // 배치 높이 + 좌면: 허브 0.03 + 0.415, 에어록 0.035 + 0.464, 소파 0.03 + 0.461
    for (const s of byModel("prop_hub_bench"))
      expect(s.y + 0.415).toBeCloseTo(0.445);
    for (const s of byModel("prop_airlock_bench"))
      expect(s.y + 0.415).toBeCloseTo(0.499);
    for (const s of byModel("prop_lounge_sofa"))
      expect(s.y + 0.415).toBeCloseTo(0.491);
  });

  const facesToward = (s: Seat, x: number, z: number) =>
    Math.sin(s.rotationY) * (x - s.x) + Math.cos(s.rotationY) * (z - s.z) >
    0.9 * Math.hypot(x - s.x, z - s.z);
  test("허브 벤치는 허브 가운데, 소파는 테이블, 에어록 벤치는 에어록 가운데(서쪽)를 봄", () => {
    for (const s of byModel("prop_hub_bench"))
      expect(facesToward(s, 0, 0)).toBe(true);
    for (const s of byModel("prop_lounge_sofa"))
      expect(facesToward(s, -14.3, 0)).toBe(true);
    for (const s of byModel("prop_airlock_bench"))
      expect(facesToward(s, -5, s.z)).toBe(true);
  });

  test("일어선 자리는 좌면 앞이고 어느 방향으로든 움직일 수 있음(몸이 소품·벽에 묻히지 않음)", () => {
    for (const s of SEATS) {
      const d = Math.hypot(s.standX - s.x, s.standZ - s.z);
      if (!s.entry) expect(d).toBeLessThan(0.6);
      expect(d).toBeGreaterThan(0.25);
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        const ok = canMoveTo(
          flat,
          0,
          s.standX,
          s.standZ,
          s.standX + Math.cos(a) * 0.02,
          s.standZ + Math.sin(a) * 0.02,
        );
        expect(ok, `${s.id} 방향 ${i}`).toBe(true);
      }
    }
  });
});

describe("nearestSeat", () => {
  test("열람실: 진입점(일어설 곳)에서 그 자리를 찾음. 원점 0.6m 안으로는 가구 때문에 못 감", () => {
    for (const s of byModel("library")) {
      expect(nearestSeat(s.standX, 0.03, s.standZ)?.id, s.id).toBe(s.id);
      expect(Math.hypot(s.standX - s.x, s.standZ - s.z)).toBeGreaterThan(
        physics.SIT_RANGE,
      );
    }
  });

  const hub = byModel("prop_hub_bench")[0]!;
  test("일어선 자리에서는 그 자리", () => {
    expect(nearestSeat(hub.standX, 0, hub.standZ)?.id).toBe(hub.id);
  });
  test("SIT_RANGE 밖·차지된 자리·벤치 위는 아님", () => {
    const fx = Math.sin(hub.rotationY);
    const fz = Math.cos(hub.rotationY);
    const far = physics.SIT_RANGE + 0.05;
    expect(nearestSeat(hub.x + fx * far, 0, hub.z + fz * far)).toBeNull();
    expect(
      nearestSeat(hub.standX, 0, hub.standZ, new Set([hub.id]))?.id,
    ).not.toBe(hub.id);
    expect(nearestSeat(hub.x, 0.45, hub.z)).toBeNull(); // 좌면 위에 서 있음
    expect(nearestSeat(hub.x, 2.5, hub.z)).toBeNull(); // 지붕 위
  });
});

describe("열람실 자리까지 걸어갈 수 있음", () => {
  // 서쪽 출입구 안쪽에서 0.1m 격자로 canMoveTo가 허락하는 칸만 따라 퍼짐
  test("출입구에서 11자리의 진입점에 모두 닿음", () => {
    const S = 0.1;
    const key = (i: number, j: number) => i * 1000 + j;
    const toXZ = (i: number, j: number) => [10 + i * S, -5 + j * S] as const;
    const start = key(10, 50); // (11, 0)
    const seen = new Set([start]);
    const queue = [start];
    while (queue.length) {
      const k = queue.pop()!;
      const i = Math.floor(k / 1000);
      const j = k % 1000;
      const [x, z] = toXZ(i, j);
      for (const [di, dj] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const ni = i + di;
        const nj = j + dj;
        if (ni < 0 || ni > 100 || nj < 0 || nj > 100) continue;
        const nk = key(ni, nj);
        if (seen.has(nk)) continue;
        const [nx, nz] = toXZ(ni, nj);
        if (!canMoveTo(flat, 0, x, z, nx, nz)) continue;
        seen.add(nk);
        queue.push(nk);
      }
    }
    for (const s of byModel("library")) {
      const i = Math.round((s.standX - 10) / S);
      const j = Math.round((s.standZ + 5) / S);
      const near = [-1, 0, 1].some((a) =>
        [-1, 0, 1].some((b) => seen.has(key(i + a, j + b))),
      );
      expect(near, s.id).toBe(true);
    }
  });
});

describe("앉기 상태", () => {
  const seat = byModel("prop_hub_bench")[0]!;
  const study: Seat = { ...seat, id: "study", study: true };
  const begin = (s: Seat) => startSit(s, s.standX, 0, s.standZ, 0);

  test("sit_down 0.8초 뒤 앉음, E·이동 입력이 없으면 계속 앉아 있음", () => {
    let s = run(begin(seat), SIT_DOWN_TIME - 0.05);
    expect(s?.phase).toBe("down");
    expect(sitAnim(s!)).toBe("sit_down");
    s = run(s, 10);
    expect(s?.phase).toBe("seated");
    expect(sitAnim(s!)).toBe("sit");
    expect(sitPose(s!)).toMatchObject({
      x: seat.x,
      y: seat.y,
      z: seat.z,
      rotationY: seat.rotationY,
    });
  });

  test("앉는 중 시작 위치에서 자리로 옮겨 감", () => {
    const s = begin(seat);
    expect(sitPose(s)).toMatchObject({ x: seat.standX, z: seat.standZ, y: 0 });
  });

  test("앉은 채 입력하면 stand_up 0.8초 뒤 일어선 자리에서 끝남", () => {
    let s = run(begin(seat), 2);
    s = sitStep(s!, true, DT);
    expect(s?.phase).toBe("up");
    expect(sitAnim(s!)).toBe("stand_up");
    const last = run(s, STAND_UP_TIME - 2 * DT);
    expect(last?.phase).toBe("up");
    expect(sitPose(last!).x).toBeCloseTo(seat.standX, 2);
    expect(run(last, 2 * DT)).toBeNull();
  });

  test("앉는 중 입력은 다 앉은 뒤 바로 일어섬", () => {
    let s = sitStep(begin(seat), true, DT);
    s = run(s, SIT_DOWN_TIME);
    expect(s?.phase).toBe("up");
  });

  test("공부 자세: 손이 책상 위면 마무리 구간을 거쳐 일어섬", () => {
    let s = run(begin(study), SIT_DOWN_TIME + 3);
    expect(sitAnim(s!)).toBe("sit_study");
    s = sitStep(s!, true, DT);
    expect(s?.phase).toBe("exit");
    expect(sitAnim(s!)).toBe("sit_study_exit");
    s = run(s, STUDY_EXIT_TIME + DT);
    expect(s?.phase).toBe("up");
  });

  test("공부 자세: 손이 아직 무릎에 있으면 바로 일어섬", () => {
    const s = run(begin(study), SIT_DOWN_TIME + STUDY_HANDS_ON[0] / 2);
    expect(sitStep(s!, true, DT)?.phase).toBe("up");
  });
});
