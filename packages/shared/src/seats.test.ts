import { describe, expect, test } from "vitest";
import {
  SIT_DOWN_TIME,
  STAND_UP_TIME,
  STUDY_EXIT_TIME,
  STUDY_HANDS_ON,
} from "./animation";
import { canMoveTo } from "./collision";
import { physics } from "./physics";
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
    expect(SEATS.some((s) => s.study)).toBe(false); // 열람실 의자(G9-21) 전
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
