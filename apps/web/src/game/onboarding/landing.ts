// 착륙 연출 동선(G9-33). t = 연출 시작부터 지난 시간 (s). 렌더링과 분리된 순수 함수
// 명세: docs/specs/g9-33-onboarding.md '흐름'·'카메라'
import {
  LANDER,
  LANDER_ROTATION_Y,
  LANDER_STAIR,
  LANDING_PAD,
  LANDING_PAD_HEIGHT,
  SPAWN,
  cameraSettings as C,
} from "@g9/shared";
import { LANDING_S } from "./flow";

type Vec3 = [number, number, number];

/** 착륙선이 상판에 닿는 시각 (s). 이후 캐릭터가 계단을 내려옴. 문서에 값 없음 */
export const TOUCHDOWN_S = 7;
/** 착륙선이 내려오기 시작하는 높이 (m). 문서에 값 없음 */
const DROP_HEIGHT = 30;
/** 하강을 보는 카메라: 착륙장 중심에서 계단 반대쪽 10m, 옆 6m, 지면 위 1.6m. 북쪽 하늘(지구 쪽)을 올려다보는 구도. 문서에 값 없음 */
const SHOT = { back: 10, side: 6, eye: 1.6 };
/** 연출 뒤 3인칭 카메라 방향: 캐릭터 바로 뒤에서 옆으로 40°. 바로 뒤는 착륙선에 가림. 문서에 값 없음 */
const END_SIDE = (40 * Math.PI) / 180;

/** 계단 방향(외부 해치 쪽)과 그 옆 방향 단위 벡터 (x, z) */
const F = [Math.sin(LANDER_ROTATION_Y), Math.cos(LANDER_ROTATION_Y)] as const;
const S = [-F[1], F[0]] as const;

/** 연출이 끝난 뒤 3인칭 카메라가 이어받는 yaw. S 쪽으로 돌림(SHOT과 같은 쪽) */
export const END_CAM_YAW = LANDER_ROTATION_Y + Math.PI + END_SIDE;

/** 착륙선 중심에서 스폰까지 (m) */
const STAND = Math.hypot(SPAWN.x - LANDING_PAD.x, SPAWN.z - LANDING_PAD.z);
/** 맨 위 디딤판과, 맨 아래 디딤판에서 한 칸 더 나가 상판에 닿는 곳 */
const TOP = LANDER_STAIR.steps.at(-1)!;
const BOTTOM = 2 * LANDER_STAIR.steps[0]!.front - LANDER_STAIR.steps[1]!.front;

const clamp01 = (u: number) => Math.min(1, Math.max(0, u));
const smooth = (u: number) => u * u * (3 - 2 * u);
const lerp = (a: Vec3, b: Vec3, u: number): Vec3 => [
  a[0] + (b[0] - a[0]) * u,
  a[1] + (b[1] - a[1]) * u,
  a[2] + (b[2] - a[2]) * u,
];
/** 착륙장 중심을 도는 호를 따라 a에서 b로. 직선으로 옮기면 착륙선 동체에 바짝 붙어 화면을 가림 */
function orbit(a: Vec3, b: Vec3, u: number): Vec3 {
  const polar = (p: Vec3) => [
    Math.atan2(p[0] - LANDING_PAD.x, p[2] - LANDING_PAD.z),
    Math.hypot(p[0] - LANDING_PAD.x, p[2] - LANDING_PAD.z),
  ];
  const [aa, ar] = polar(a);
  const [ba, br] = polar(b);
  const ang = aa! + Math.atan2(Math.sin(ba! - aa!), Math.cos(ba! - aa!)) * u;
  const r = ar! + (br! - ar!) * u;
  return [
    LANDING_PAD.x + Math.sin(ang) * r,
    a[1] + (b[1] - a[1]) * u,
    LANDING_PAD.z + Math.cos(ang) * r,
  ];
}
/** 착륙장 중심에서 계단 방향 f, 옆 방향 s만큼 간 수평 위치 */
const at = (f: number, s: number) =>
  [
    LANDING_PAD.x + F[0] * f + S[0] * s,
    LANDING_PAD.z + F[1] * f + S[1] * s,
  ] as const;

/** 착륙선이 제자리보다 얼마나 위에 있는지 (m). 닿을 때 속도가 0이 되게 감속 */
export function landerDrop(t: number): number {
  return DROP_HEIGHT * (1 - clamp01(t / TOUCHDOWN_S)) ** 2;
}

/** 착륙선 발 네 곳(착지 먼지 자리). 계단에서 45° 돌린 대각선, 다리 반지름 */
export const LANDER_FEET = [1, 3, 5, 7].map((k) => {
  const a = LANDER_ROTATION_Y + (k * Math.PI) / 4;
  return {
    x: LANDING_PAD.x + Math.sin(a) * LANDER.radius,
    z: LANDING_PAD.z + Math.cos(a) * LANDER.radius,
  };
});

/** 계단 방향 거리 d의 발 높이. 디딤판 윗면을 잇는 경사로 */
function stairY(d: number) {
  return (
    LANDING_PAD_HEIGHT + TOP.top * clamp01((BOTTOM - d) / (BOTTOM - TOP.front))
  );
}

/** 캐릭터: 착륙 전에는 착륙선 안(숨김), 이후 해치에서 계단을 걸어 내려와 스폰에 섬 */
export function walkerPose(t: number) {
  const u = clamp01((t - TOUCHDOWN_S) / (LANDING_S - TOUCHDOWN_S));
  const d = LANDER_STAIR.start + (STAND - LANDER_STAIR.start) * u;
  const [x, z] = at(d, 0);
  const visible = t >= TOUCHDOWN_S;
  return { x, y: stairY(d), z, visible, walking: visible && u < 1 };
}

/** 3인칭 카메라가 스폰의 캐릭터를 END_CAM_YAW·기본 각도·기본 거리로 볼 때 자리. ThirdPersonCamera와 같은 식 */
function endCamera(): Vec3 {
  const p = (C.PITCH_DEFAULT_DEG * Math.PI) / 180;
  const y = LANDING_PAD_HEIGHT + C.TARGET_HEIGHT;
  return [
    SPAWN.x + Math.cos(p) * Math.sin(END_CAM_YAW) * C.DISTANCE,
    y + Math.sin(p) * C.DISTANCE,
    SPAWN.z + Math.cos(p) * Math.cos(END_CAM_YAW) * C.DISTANCE,
  ];
}

/**
 * 연출 카메라 자리(cam)와 보는 곳(look). groundAt은 지면 높이.
 * 착륙: 고정 자리에서 착륙선 가운데를 따라 고개만 내림. 하선: 착륙장 둘레를 돌아 3인칭 시작 자리로 옮기며 캐릭터 가슴께를 봄
 */
export function landingShot(
  t: number,
  groundAt: (x: number, z: number) => number,
): { cam: Vec3; look: Vec3 } {
  const [ax, az] = at(-SHOT.back, SHOT.side);
  const cam: Vec3 = [ax, groundAt(ax, az) + SHOT.eye, az];
  const lander: Vec3 = [
    LANDING_PAD.x,
    LANDING_PAD_HEIGHT + landerDrop(t) + LANDER.height / 2,
    LANDING_PAD.z,
  ];
  if (t < TOUCHDOWN_S) return { cam, look: lander };
  const u = smooth(clamp01((t - TOUCHDOWN_S) / (LANDING_S - TOUCHDOWN_S)));
  const w = walkerPose(t);
  return {
    cam: orbit(cam, endCamera(), u),
    look: lerp(lander, [w.x, w.y + C.TARGET_HEIGHT, w.z], u),
  };
}
