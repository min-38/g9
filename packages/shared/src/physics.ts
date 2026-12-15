// 수치 출처: docs/system/movement.md '수치 초기값'. 숫자는 이 파일에만 둔다.
// 개발 모드 디버그 패널이 값을 바꿀 수 있게 객체 하나로 둔다.
export const physics = {
  /** 달 중력 (m/s²) */
  GRAVITY: 1.62,
  /** 지상 최대 수평 속도 (m/s). 실제 뛰듯 걷기는 1~1.4 m/s, 조작감 예외로 올림 */
  WALK_SPEED: 2.0,
  /** 지상 가속 (m/s²). 실제 마찰 한계는 0.6 x GRAVITY ≈ 1, 조작감 예외로 올림. 뛰듯 걷기에서는 땅에 닿은 동안만 */
  GROUND_ACCEL: 6,
  /** 제트팩 상태(ascend·float·descend) 수평 가속 (m/s²). 수평 속도는 WALK_SPEED까지만 */
  AIR_ACCEL: 4,
  /** 제트팩 상태 수평 감속 (/s). 이동 입력이 없을 때만. 진공이라 0 */
  AIR_DRAG: 0,
  /** 점프 높이 (m). 우주복 때문에 아폴로 기록 0.5m 안팎 */
  JUMP_HEIGHT: 0.5,
  /** 이만큼 누르고 있으면 제트팩으로 전환 (s) */
  HOLD_THRESHOLD: 0.2,
  /** 제트팩 상승 속도 (m/s) */
  ASCEND_SPEED: 2.0,
  /** 상승 가능 시간 (s) */
  FUEL_MAX: 3.6,
  /** 착지 후 충전 시작까지 (s) */
  FUEL_RECHARGE_DELAY: 0.5,
  /** 0 → 가득 (s) */
  FUEL_RECHARGE_TIME: 6,
  /** Shift 하강 (m/s) */
  DESCEND_SPEED: 1.0,
  /** 두 번 탭·자리비움 착지 (m/s) */
  AUTOLAND_SPEED: 1.2,
  /** 부유 흔들림 폭 (±m, 시각 효과만) */
  FLOAT_BOB_AMPLITUDE: 0.1,
  /** 부유 흔들림 주기 (s) */
  FLOAT_BOB_PERIOD: 3,
  /** 뛰듯 걷기 한 걸음에 뜨는 높이 (m). 아폴로 영상 기준 5~10cm 추정. 한 걸음 비행 시간은 이 높이의 포물선 */
  WALK_HOP_HEIGHT: 0.05,
  /** 뛰듯 걷기 방식. 1 = 물리(실제로 떴다 내려옴), 0 = 시각 효과만(모델만 뜨고 물리는 땅에 붙음). 비교용 */
  WALK_HOP_PHYSICS: 1,
  /** 물리 뛰듯 걷기에서 걸음마다 땅에 닿아 있는 시간 (s). 이 동안만 가속·방향 전환. 문서에 값 없음 */
  WALK_STANCE_TIME: 0.15,
  /** 지면 기준 최대 고도, 실외 (m) */
  ALTITUDE_CAP: 15,
  /** 캐릭터 키 (m). 천장·출입구 높이 판단. docs/tech/assets.md '좌표와 원점' */
  BODY_HEIGHT: 1.2,
  /** 실내 천장과 머리 사이 최소 간격 (m). movement.md '연료'(천장 - 0.3m) */
  CEILING_MARGIN: 0.3,
  /** 캐릭터 몸 반지름 (m). 벽에서 이만큼 떨어져 멈춤. 문서에 값 없음, astronaut.glb 팔 끝 폭(±0.4m) 기준 */
  BODY_RADIUS: 0.4,
  /** 다른 플레이어와 겹치면 밀어내는 반경 (m) */
  PUSH_RADIUS: 0.5,
  /** 이보다 가파르면 오르지 못하고 미끄러짐 (도). movement.md '물리 규칙', specs/mvp1-scene.md */
  MAX_SLOPE_DEG: 45,
  /** 공중 두 번 탭으로 자동 착지하는 간격 (s). movement.md '조작' */
  DOUBLE_TAP_WINDOW: 0.3,
  /** 부유에서 수직 속도가 0으로 줄어드는 비율 (/s). 제트팩 추력으로 봄. 문서에 값 없음, 플레이 테스트로 조정 */
  FLOAT_DAMPING: 4,
  /** 경계(반지름 200m)에서 중심 쪽으로 밀어내는 속도 (m/s). 180m에서 0부터 늘어남. 문서에 값 없음, WALK_SPEED보다 커야 200m에 닿지 않음 */
  BOUNDARY_PUSH_SPEED: 4,
  /** 이 거리(수평, m) 안의 빈 자리에 E로 앉음. interaction.md '앉기'. 좌석 앞에 붙어 섰을 때(0.26~0.31m)만 닿게 */
  SIT_RANGE: 0.6,
  /** 일어선 자리: 좌면 앞 끝에서 몸 반지름 + 이만큼 (m). 소품 충돌 앞면이 좌면 앞 끝보다 최대 5.8cm 앞(소파 호 안쪽 1.85 < 쿠션 1.908)이라 그보다 넉넉히 */
  SIT_STAND_GAP: 0.1,
};

export type Physics = typeof physics;

/** 3인칭 카메라. 출처: docs/system/movement.md '카메라', docs/specs/mvp1-camera.md */
export const cameraSettings = {
  /** 기본 거리 (m) */
  DISTANCE: 6,
  DISTANCE_MIN: 2,
  DISTANCE_MAX: 12,
  /** 고도에 따라 늘리는 최대 거리 (m). 지면 + ALTITUDE_CAP에서 최대 */
  ALTITUDE_EXTRA_MAX: 3,
  /** 상하 궤도 각도 (도). 음수 = 지면 아래에서 올려다봄 */
  PITCH_MIN_DEG: -10,
  /** 궤도가 PITCH_MIN에 닿은 뒤 드래그를 더 올리면 카메라는 그 자리에서 고개만 듦. 최대 올려본 각 (도). 지구(고도 약 40°)와 높은 하늘을 보려고 */
  LOOK_UP_MAX_DEG: 80,
  PITCH_MAX_DEG: 70,
  /** 시작 상하 각도 (도). 문서에 값 없음 */
  PITCH_DEFAULT_DEG: 20,
  /** 카메라가 바라보는 캐릭터 기준 높이 (m). 키 1.2m의 가슴께. 문서에 값 없음 */
  TARGET_HEIGHT: 1.0,
  /** 지형·기지 표면에서 띄우는 거리 (m). 문서에 값 없음 */
  SURFACE_MARGIN: 0.3,
  /** 카메라가 캐릭터 기준점에 이보다 가까우면 캐릭터를 반투명하게 (m). 창가석 앞 창벽(1.3~1.6m)에 맞춤. 문서에 값 없음 */
  FADE_START: 2.0,
  /** 이 거리 이하에서 가장 투명 (m). 문서에 값 없음 */
  FADE_END: 1.4,
  /** 가장 투명할 때 불투명도. 문서에 값 없음 */
  FADE_MIN_OPACITY: 0.15,
};

/** 카메라-캐릭터 거리에 따른 캐릭터 불투명도. FADE_START 밖은 1, FADE_END 안은 FADE_MIN_OPACITY */
export function cameraFadeOpacity(distance: number): number {
  const { FADE_START, FADE_END, FADE_MIN_OPACITY } = cameraSettings;
  const t = Math.min(
    1,
    Math.max(0, (distance - FADE_END) / (FADE_START - FADE_END)),
  );
  return FADE_MIN_OPACITY + (1 - FADE_MIN_OPACITY) * t;
}

/**
 * 카메라 상하 입력(pitch, 라디안)을 궤도 각도와 시선 방향으로. pitch가 PITCH_MIN 위면 캐릭터를 바라보고(시선 고도 = -pitch),
 * 아래면 궤도는 PITCH_MIN에 두고 시선만 고도 -pitch까지 듦. 경계에서 두 시선이 같아 튀지 않음
 */
export function cameraLook(yaw: number, pitch: number) {
  const orbitPitch = Math.max(
    pitch,
    (cameraSettings.PITCH_MIN_DEG * Math.PI) / 180,
  );
  const e = -pitch;
  return {
    orbitPitch,
    /** 시선 단위 벡터 (월드) */
    dir: {
      x: -Math.cos(e) * Math.sin(yaw),
      y: Math.sin(e),
      z: -Math.cos(e) * Math.cos(yaw),
    },
    /** 궤도 한계 아래(제자리에서 고개를 든 상태) */
    lookingUp: pitch < orbitPitch,
  };
}

/** 이동 계산 주기 (Hz). 클라이언트 예측과 서버 검증이 같은 간격으로 계산 */
export const TICK_HZ = 60;
