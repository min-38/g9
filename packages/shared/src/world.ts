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
  { name: "landing_pad", x: -12, z: 36, radius: 6 },
] as const;

/** 큰 크레이터: 지름 56m, 깊이 8m */
export const BIG_CRATER = { x: -115, z: 45, radius: 28, depth: 8 } as const;

/** 능선 전망대: 주변보다 10m 높음 */
export const RIDGE = { x: -80, z: -120, height: 10 } as const;

// 기지 평면: docs/concept/world.md '기지 평면', docs/images/g9_base_plan.png
export const HUB = { x: 0, z: 0, radius: 6, height: 6 };
// 열람실은 지름 10m, 서쪽 외곽 X 10이 허브 통로 끝(G9-21)
export const LIBRARY = { x: 15, z: 0, radius: 5, height: 4.5 };
export const LOUNGE = { x: -14, z: 0, radius: 4, height: 4.5 };
export const AIRLOCK = { x: 0, z: 11, width: 4, depth: 4, height: 3 };
export const CORRIDOR_SIZE = 2.5; // 폭·높이
/**
 * 임시 통로 모델을 양 끝에서 돔·에어록 안으로 늘리는 길이 (m). 그림용(충돌은 STRUCTURES의 tube).
 * 돔은 위로 갈수록 좁아져 평면 길이 그대로면 통로 윗부분과 돔 사이에 틈이 생김. 실제 모델은 돔에 구멍이 있어 필요 없음
 */
export const CORRIDOR_OVERLAP = 1.5;
export const CLUB = { x: 70, z: -25, radius: 7 };
/** 기지 남남서. 중심에서 에어록 외부 해치까지 약 26m */
export const LANDING_PAD = { x: -12, z: 36, radius: 4 };
/** 착륙장 상판 높이 (m). landing_pad.glb 상판 윗면 */
export const LANDING_PAD_HEIGHT = 0.1;
/**
 * 착륙선 경계(m). lander.glb에서 잰 값: 동체·다리 반지름 1.9, 높이 3.87, 원점은 발 바닥.
 * 계단이 로컬 +Z(끝 z 2.61)
 */
export const LANDER = { radius: 1.9, height: 3.87, stairEnd: 2.61 };
/** 에어록 외부 해치(기지 정문) 가운데 */
export const AIRLOCK_HATCH = { x: AIRLOCK.x, z: AIRLOCK.z + AIRLOCK.depth / 2 };
/** 착륙선 rotationY: 계단(로컬 +Z)이 외부 해치를 향함. three.js에서 로컬 +Z는 (sin, cos)로 돔 */
export const LANDER_ROTATION_Y = Math.atan2(
  AIRLOCK_HATCH.x - LANDING_PAD.x,
  AIRLOCK_HATCH.z - LANDING_PAD.z,
);
const STAIR_DIR = [
  Math.sin(LANDER_ROTATION_Y),
  Math.cos(LANDER_ROTATION_Y),
] as const;
/**
 * 착륙선 계단 디딤판(착륙선 로컬). lander.glb Exit tread·Stair stringer에서 잰 값.
 * front: 디딤판 바깥 끝 z, top: 윗면 높이. 디딤판마다 상자 하나라 디딤판 높이에 섬(난간은 충돌 없음)
 */
export const LANDER_STAIR = {
  halfWidth: 0.55,
  start: 1.6,
  steps: [
    { front: 2.61, top: 0.18 },
    { front: 2.42, top: 0.36 },
    { front: 2.23, top: 0.54 },
    { front: 2.05, top: 0.73 },
    { front: 1.86, top: 0.91 },
  ],
};
/**
 * 오래된 탐사선(G9-18). 해치에서 동남쪽 약 28m, 탐사 카메라(모델 +Z)가 해치를 봄.
 * y는 발판 네 개 자리의 getGroundHeight 중 가장 낮은 값(발판이 모두 지면에 닿음).
 * 이 파일은 높이맵을 읽지 않으므로 값을 적어 두고 terrain.test.ts가 현재 높이맵과 맞는지 확인함
 */
export const OLD_PROBE = {
  x: 26,
  z: 24,
  y: 0.622,
  rotationY: Math.atan2(AIRLOCK_HATCH.x - 26, AIRLOCK_HATCH.z - 24),
};
/** 탐사선 발판 중심(모델 로컬 x, z). prop_old_probe.glb Dusty foot */
export const OLD_PROBE_FEET: [number, number][] = [
  [-0.94, 0.68],
  [-0.94, -0.68],
  [0.94, 0.68],
  [0.94, -0.68],
];

/**
 * 기지가 놓인 달 표면 위치 (셀레노그래픽 도, 동경 +). 지구가 북쪽 하늘 고도 약 40°에 오도록 고름(G9-27).
 * 지형 구역(G9-19)이 정해지면 그 위치로 바꿈
 */
export const BASE_SITE = { lat: -50, lon: 0 } as const;

/** 첫 접속 스폰: 착륙장 상판 위, 착륙선 계단 앞. 계단 끝에서 몸 반지름 0.4 + 여유만큼 띄움 */
const SPAWN_DIST = LANDER.stairEnd + 0.9;
export const SPAWN = {
  x: LANDING_PAD.x + STAIR_DIR[0] * SPAWN_DIST,
  z: LANDING_PAD.z + STAIR_DIR[1] * SPAWN_DIST,
} as const;

/**
 * 두 번째 접속부터의 스폰: 허브 가운데 바닥(G9-33). 정문(남쪽)으로 들어온 것처럼 북쪽(-Z)을 봄.
 * y는 발 높이(지붕이 아니라 바닥에 서게), yaw는 캐릭터 rotationY
 */
export const HUB_SPAWN = { x: HUB.x, y: 0, z: HUB.z, yaw: Math.PI } as const;

/**
 * 불빛 길(유도등) 자리(G9-33). 착륙장 가장자리에서 외부 해치까지 일직선, 착륙선 계단과 같은 방향.
 * 양 끝에서 1m씩 띄우고 약 2m 간격(문서에 값 없음). docs/system/onboarding.md '흐름' 4
 */
const GUIDE_FROM = LANDING_PAD.radius + 1;
const GUIDE_TO =
  Math.hypot(AIRLOCK_HATCH.x - LANDING_PAD.x, AIRLOCK_HATCH.z - LANDING_PAD.z) -
  1;
const GUIDE_COUNT = Math.round((GUIDE_TO - GUIDE_FROM) / 2) + 1;
export const GUIDE_LIGHTS = Array.from({ length: GUIDE_COUNT }, (_, i) => {
  const d = GUIDE_FROM + ((GUIDE_TO - GUIDE_FROM) * i) / (GUIDE_COUNT - 1);
  return {
    x: LANDING_PAD.x + STAIR_DIR[0] * d,
    z: LANDING_PAD.z + STAIR_DIR[1] * d,
  };
});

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
  // 착륙을 마친 착륙선: 착륙장 중심 상판 위
  {
    model: "lander",
    x: LANDING_PAD.x,
    y: LANDING_PAD_HEIGHT,
    z: LANDING_PAD.z,
    rotationY: LANDER_ROTATION_Y,
  },
] as const;

/**
 * 충돌 모양. 바닥 높이 0인 평탄 구역 위에 있으므로 높이는 절대 높이.
 * dome·room·tube는 속이 빈 껍데기(벽 두께 WALL_THICKNESS)라 안을 걸을 수 있고 지붕 위에도 설 수 있음.
 * box·cylinder는 속이 찬 덩어리
 */
export type Structure =
  | {
      kind: "dome";
      x: number;
      z: number;
      radius: number;
      height: number;
      /** 출입구 방향(단위 벡터 [x, z]). 폭·높이 DOOR_SIZE로 뚫림 */
      doors: [number, number][];
    }
  | {
      kind: "room";
      minX: number;
      maxX: number;
      minZ: number;
      maxZ: number;
      height: number;
      doors: [number, number][];
    }
  | {
      kind: "tube";
      minX: number;
      maxX: number;
      minZ: number;
      maxZ: number;
      height: number;
      /** 뚫린 방향(양 끝) */
      axis: "x" | "z";
    }
  | {
      kind: "box";
      minX: number;
      maxX: number;
      minZ: number;
      maxZ: number;
      height: number;
    }
  | { kind: "cylinder"; x: number; z: number; radius: number; height: number }
  /** 클럽 외피와 출입문. 모양은 club.ts, 중심 (x, z) */
  | { kind: "club"; x: number; z: number }
  | {
      /** 실내 소품. 원점 중심 상자를 rotationY만큼 돌린 것. 디딤 높이 없이 막힘 */
      kind: "prop";
      x: number;
      y: number;
      z: number;
      rotationY: number;
      halfX: number;
      halfZ: number;
      height: number;
      arc?: PropArc;
    };

/** 곡선 소품의 고리 조각 모양(소품 로컬 좌표). 중심 (0, cz)에서 inner~outer 반지름, z ≤ maxZ 부분만 */
export interface PropArc {
  cz: number;
  inner: number;
  outer: number;
  maxZ: number;
}

/**
 * 소품 충돌 크기(모델 경계 상자, m). public/models/prop_*.glb에서 잰 값.
 * 없는 소품(러그)은 충돌 없이 밟고 지나감
 */
export const PROP_SIZES: Record<
  string,
  { width: number; depth: number; height: number; arc?: PropArc }
> = {
  prop_hub_bench: { width: 1.62, depth: 0.6, height: 0.42 },
  prop_hub_info_board: { width: 1.42, depth: 0.48, height: 1.35 },
  prop_library_desk: { width: 1.08, depth: 0.66, height: 0.68 },
  prop_library_shared_table: { width: 2.3, depth: 0.9, height: 0.66 },
  prop_library_chair: { width: 0.5, depth: 0.41, height: 0.73 },
  prop_library_bookshelf: { width: 0.76, depth: 0.34, height: 1.07 },
  // 곡선 소파: 등받이 바깥 반지름 2.55, 좌석 앞 끝 1.85, 중심은 앞쪽(로컬 z 1.5) 테이블 자리
  prop_lounge_sofa: {
    width: 4.86,
    depth: 2.06,
    height: 0.79,
    arc: { cz: 1.5, inner: 1.85, outer: 2.55, maxZ: 1.03 },
  },
  prop_lounge_table: {
    width: 1.42,
    depth: 1.42,
    height: 0.36,
    arc: { cz: 0, inner: 0, outer: 0.71, maxZ: 0.71 }, // 원형
  },
  prop_lounge_plant: { width: 0.96, depth: 1.02, height: 1.17 },
  prop_airlock_lockers: { width: 2.34, depth: 0.44, height: 1.5 },
  prop_airlock_bench: { width: 2.26, depth: 0.38, height: 0.46 },
  // 탐사선은 몸체(전자 장비 상자 + 덮개)만 막음. 다리·태양 전지판·안테나는 통과
  prop_old_probe: { width: 1.24, depth: 0.94, height: 1.26 },
};

/**
 * 앉는 자리(소품 로컬 좌표, m). lunar_base.blend에서 잰 값.
 * x·z: 좌면 앞 끝 가운데, y: 좌면 윗면 높이, facing: 앉아서 보는 방향(로컬 +Z = 0, 라디안), study: 공부 자세
 */
export interface PropSeat {
  x: number;
  z: number;
  y: number;
  facing: number;
  study?: boolean;
}

/** 곡선 소파 쿠션 다섯 개: 호 중심 (0, 1.5)에서 반지름 1.908이 앞 끝, 각 0·±29.22·±58.44° */
const SOFA_SEAT_DEG = [58.44, 29.22, 0, -29.22, -58.44];

export const PROP_SEATS: Record<string, PropSeat[]> = {
  // 쿠션 폭 1.53을 두 자리로. 윗면 0.415, 앞 끝 z 0.278 (등받이 없음, +Z가 허브 가운데)
  prop_hub_bench: [-0.38, 0.38].map((x) => ({
    x,
    z: 0.278,
    y: 0.415,
    facing: 0,
  })),
  // 패드 세 칸(가운데 x -0.75, 0, 0.75). 윗면 0.464, 앞 끝 z 0.185
  prop_airlock_bench: [-0.75, 0, 0.75].map((x) => ({
    x,
    z: 0.185,
    y: 0.464,
    facing: 0,
  })),
  // 쿠션 윗면 0.461, 호 중심(테이블 쪽)을 봄
  prop_lounge_sofa: SOFA_SEAT_DEG.map((deg) => {
    const a = (deg * Math.PI) / 180;
    return {
      x: -1.908 * Math.sin(a),
      z: 1.5 - 1.908 * Math.cos(a),
      y: 0.461,
      facing: a,
    };
  }),
  // 열람실 의자는 좌석 JSON(assets/lunar_library_seats.json)을 그대로 씀: seats.ts
};

/** 기지 껍데기 충돌 두께 (m). 모델 벽·지붕 두께 약 0.2~0.23m */
export const WALL_THICKNESS = 0.2;
/** 출입구 폭·높이 (m). world.md '기지 평면' 통로 크기와 같음 */
export const DOOR_SIZE = CORRIDOR_SIZE;

/** 북쪽 무대(클럽 로컬). height는 윗면 높이 */
export const CLUB_STAGE = {
  minX: -3,
  maxX: 3,
  minZ: -5.9,
  maxZ: -2.9,
  height: 1,
};
/** 무대 양옆 타워 받침(클럽 로컬). 바닥 0.2 위 3.6m */
export const CLUB_TOWERS = [-4.25, 4.25].map((x) => ({
  x,
  z: -3.13,
  radius: 0.415,
  height: 3.8,
}));
/** 스크린 프레임과 아래 지지대 두 개를 덮는 상자(클럽 로컬). club_outdoor.glb Club_ScreenFrame·Club_ScreenMount에서 잰 값 */
export const CLUB_SCREEN_SUPPORT = {
  minX: -2.49,
  maxX: 2.49,
  minZ: -5.77,
  maxZ: -5.33,
  height: 4.34,
};
const half = CORRIDOR_SIZE / 2;
const E: [number, number] = [1, 0];
const W: [number, number] = [-1, 0];
const S: [number, number] = [0, 1];
const N: [number, number] = [0, -1];

/**
 * 통로를 돔 안으로 늘리는 길이 (m). 돔은 가장자리가 낮아서(높이 2.5m 지점이 반지름보다 안쪽)
 * 통로 지붕이 돔 표면과 만나는 곳까지 늘려야 지붕 위·출입구 옆에 틈이 없음
 */
function domeOverlap(d: { radius: number; height: number }) {
  const r = d.radius * Math.sqrt(1 - (CORRIDOR_SIZE / d.height) ** 2);
  return d.radius - Math.sqrt(r * r - half * half);
}

export const STRUCTURES: Structure[] = [
  { kind: "dome", ...HUB, doors: [E, W, S] },
  { kind: "dome", ...LIBRARY, doors: [W] },
  { kind: "dome", ...LOUNGE, doors: [E] },
  {
    kind: "room",
    minX: AIRLOCK.x - AIRLOCK.width / 2,
    maxX: AIRLOCK.x + AIRLOCK.width / 2,
    minZ: AIRLOCK.z - AIRLOCK.depth / 2,
    maxZ: AIRLOCK.z + AIRLOCK.depth / 2,
    height: AIRLOCK.height,
    doors: [N, S], // 북: 허브 통로, 남: 외부 해치
  },
  {
    kind: "tube",
    axis: "x",
    minX: HUB.radius - domeOverlap(HUB),
    maxX: LIBRARY.x - LIBRARY.radius + domeOverlap(LIBRARY),
    minZ: -half,
    maxZ: half,
    height: CORRIDOR_SIZE,
  },
  {
    kind: "tube",
    axis: "x",
    minX: LOUNGE.x + LOUNGE.radius - domeOverlap(LOUNGE),
    maxX: -HUB.radius + domeOverlap(HUB),
    minZ: -half,
    maxZ: half,
    height: CORRIDOR_SIZE,
  },
  {
    kind: "tube",
    axis: "z",
    minX: -half,
    maxX: half,
    minZ: HUB.radius - domeOverlap(HUB),
    maxZ: AIRLOCK.z - AIRLOCK.depth / 2 + WALL_THICKNESS,
    height: CORRIDOR_SIZE,
  },
  { kind: "club", x: CLUB.x, z: CLUB.z },
  ...[CLUB_STAGE, CLUB_SCREEN_SUPPORT].map((b): Structure => ({
    kind: "box",
    minX: CLUB.x + b.minX,
    maxX: CLUB.x + b.maxX,
    minZ: CLUB.z + b.minZ,
    maxZ: CLUB.z + b.maxZ,
    height: b.height,
  })),
  ...CLUB_TOWERS.map((t): Structure => ({
    kind: "cylinder",
    ...t,
    x: CLUB.x + t.x,
    z: CLUB.z + t.z,
  })),
  { kind: "cylinder", ...LANDING_PAD, height: LANDING_PAD_HEIGHT },
  {
    kind: "cylinder",
    x: LANDING_PAD.x,
    z: LANDING_PAD.z,
    radius: LANDER.radius,
    height: LANDING_PAD_HEIGHT + LANDER.height,
  },
  // 계단은 외부 해치 쪽으로 돌아 있음. 디딤판 하나 = 바깥 끝부터 다음 디딤판 바깥 끝까지
  ...LANDER_STAIR.steps.map((s, i, all): Structure => {
    const back = all[i + 1]?.front ?? LANDER_STAIR.start;
    const mid = (s.front + back) / 2;
    return {
      kind: "prop",
      x: LANDING_PAD.x + STAIR_DIR[0] * mid,
      y: LANDING_PAD_HEIGHT,
      z: LANDING_PAD.z + STAIR_DIR[1] * mid,
      rotationY: LANDER_ROTATION_Y,
      halfX: LANDER_STAIR.halfWidth,
      halfZ: (s.front - back) / 2,
      height: s.top,
    };
  }),
];
