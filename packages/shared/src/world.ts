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
