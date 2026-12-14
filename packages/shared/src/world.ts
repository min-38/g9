// 맵 배치 수치. 출처: docs/concept/world.md '달 맵', docs/specs/mvp1-terrain.md.
// 좌표는 코드 좌표(x = 동, z = -북). 문서 표의 (X, 북)을 z = -북으로 바꿔 적음.
// scripts/에서 Node가 직접 import하므로 이 파일은 다른 파일을 import하지 않는다.

/** 맵 한 변 (m). 원점이 중심 */
export const MAP_SIZE_M = 400;
/** 이 반지름부터 테두리 언덕이 시작되고 중심 쪽으로 밀어냄 (m) */
export const BOUNDARY_PUSH_RADIUS = 180;
/** 넘을 수 없는 반지름 (m) */
export const BOUNDARY_RADIUS = 200;
/** 테두리 언덕 최고 높이 (m) */
export const RIM_HEIGHT = 15;

/** 높이 0으로 평평한 구역 */
export const FLAT_ZONES = [
  { name: "base", x: 0, z: 0, radius: 20 },
  { name: "club", x: 70, z: -25, radius: 10 },
  { name: "landing_pad", x: 0, z: 115, radius: 6 },
] as const;

/** 큰 크레이터: 지름 56m, 깊이 8m */
export const BIG_CRATER = { x: -115, z: 45, radius: 28, depth: 8 } as const;

/** 능선 전망대: 주변보다 10m 높음 */
export const RIDGE = { x: -80, z: -120, height: 10 } as const;

// 기지 평면: docs/concept/world.md '기지 평면', docs/images/g9_base_plan.png
export const HUB = { x: 0, z: 0, radius: 6, height: 6 };
export const LIBRARY = { x: 14, z: 0, radius: 4, height: 4.5 };
export const LOUNGE = { x: -14, z: 0, radius: 4, height: 4.5 };
export const AIRLOCK = { x: 0, z: 11, width: 4, depth: 4, height: 3 };
export const CORRIDOR_SIZE = 2.5; // 폭·높이
/**
 * 임시 통로를 양 끝에서 돔·에어록 안으로 늘리는 길이 (m).
 * 돔은 위로 갈수록 좁아져 평면 길이 그대로면 통로 윗부분과 돔 사이에 틈이 생김. 실제 모델은 돔에 구멍이 있어 필요 없음
 */
export const CORRIDOR_OVERLAP = 1.5;
export const CLUB = { x: 70, z: -25, radius: 7 };
export const LANDING_PAD = { x: 0, z: 115, radius: 4 };

/** 첫 접속 스폰: 착륙장 */
export const SPAWN = { x: LANDING_PAD.x, z: LANDING_PAD.z } as const;

/** 모델 배치. 모델 원점 규칙은 docs/tech/assets.md '좌표와 원점'. rotationY는 라디안 */
export const PLACEMENTS = [
  { model: "base_hub", x: HUB.x, z: HUB.z, rotationY: 0 },
  { model: "base_library", x: LIBRARY.x, z: LIBRARY.z, rotationY: 0 },
  { model: "base_lounge", x: LOUNGE.x, z: LOUNGE.z, rotationY: 0 },
  { model: "base_airlock", x: AIRLOCK.x, z: AIRLOCK.z, rotationY: 0 },
  // 통로 원점은 한쪽 끝 바닥 중심, +X로 뻗음
  { model: "base_corridor_4m", x: HUB.radius, z: 0, rotationY: 0 },
  { model: "base_corridor_4m", x: -HUB.radius, z: 0, rotationY: Math.PI },
  { model: "base_corridor_3m", x: 0, z: HUB.radius, rotationY: -Math.PI / 2 },
  { model: "club_outdoor", x: CLUB.x, z: CLUB.z, rotationY: 0 },
  { model: "landing_pad", x: LANDING_PAD.x, z: LANDING_PAD.z, rotationY: 0 },
] as const;

/** 충돌 모양. 바닥 높이 0인 평탄 구역 위에 있으므로 height는 절대 높이 */
export type Structure =
  | { kind: "dome"; x: number; z: number; radius: number; height: number }
  | {
      kind: "box";
      minX: number;
      maxX: number;
      minZ: number;
      maxZ: number;
      height: number;
    }
  | { kind: "cylinder"; x: number; z: number; radius: number; height: number };

/** 클럽 무대(임시): 원판 북쪽 끝. 세부 크기는 미정(world.md '공간 규칙') */
export const CLUB_STAGE = {
  width: 6,
  depth: 3,
  height: 1,
  floorHeight: 0.2,
} as const;
export const LANDING_PAD_HEIGHT = 0.1;

const half = CORRIDOR_SIZE / 2;
export const STRUCTURES: Structure[] = [
  { kind: "dome", ...HUB },
  { kind: "dome", ...LIBRARY },
  { kind: "dome", ...LOUNGE },
  {
    kind: "box",
    minX: AIRLOCK.x - AIRLOCK.width / 2,
    maxX: AIRLOCK.x + AIRLOCK.width / 2,
    minZ: AIRLOCK.z - AIRLOCK.depth / 2,
    maxZ: AIRLOCK.z + AIRLOCK.depth / 2,
    height: AIRLOCK.height,
  },
  {
    kind: "box",
    minX: HUB.radius - CORRIDOR_OVERLAP,
    maxX: LIBRARY.x - LIBRARY.radius + CORRIDOR_OVERLAP,
    minZ: -half,
    maxZ: half,
    height: CORRIDOR_SIZE,
  },
  {
    kind: "box",
    minX: LOUNGE.x + LOUNGE.radius - CORRIDOR_OVERLAP,
    maxX: -HUB.radius + CORRIDOR_OVERLAP,
    minZ: -half,
    maxZ: half,
    height: CORRIDOR_SIZE,
  },
  {
    kind: "box",
    minX: -half,
    maxX: half,
    minZ: HUB.radius - CORRIDOR_OVERLAP,
    maxZ: AIRLOCK.z - AIRLOCK.depth / 2 + CORRIDOR_OVERLAP,
    height: CORRIDOR_SIZE,
  },
  { kind: "cylinder", ...CLUB, height: CLUB_STAGE.floorHeight },
  {
    kind: "box",
    minX: CLUB.x - CLUB_STAGE.width / 2,
    maxX: CLUB.x + CLUB_STAGE.width / 2,
    minZ: CLUB.z - CLUB.radius,
    maxZ: CLUB.z - CLUB.radius + CLUB_STAGE.depth,
    height: CLUB_STAGE.height,
  },
  { kind: "cylinder", ...LANDING_PAD, height: LANDING_PAD_HEIGHT },
];
