// 온보딩 진행 상태(G9-33). Player가 매 프레임 진행시키고 카메라·착륙선·HUD가 읽음
// 매 프레임 값이라 React 상태 대신 모듈에 둠(clubDoor·myPose와 같은 방식). 단계가 바뀔 때만 UI 상태에 알림
import {
  HUB_SPAWN,
  LANDER_ROTATION_Y,
  LANDING_PAD_HEIGHT,
  SPAWN,
} from "@g9/shared";
import { setOnboarding, ui } from "../ui/store";
import {
  skipLanding,
  startOnboarding,
  stepOnboarding,
  type OnboardingInput,
  type OnboardingState,
} from "./flow";
import { END_CAM_YAW } from "./landing";

const first = ui.get().onboarding === "landing";

export const onboarding: { state: OnboardingState } = {
  state: startOnboarding(first),
};

/** 시작 자리. 첫 접속은 착륙선 계단 앞에서 해치를 봄, 이후는 허브. y는 발 높이, yaw는 캐릭터, camYaw는 3인칭 카메라 */
export const START = first
  ? {
      x: SPAWN.x,
      y: LANDING_PAD_HEIGHT,
      z: SPAWN.z,
      yaw: LANDER_ROTATION_Y,
      camYaw: END_CAM_YAW,
    }
  : { ...HUB_SPAWN, camYaw: 0 };

function apply(next: OnboardingState) {
  const phase = onboarding.state.phase;
  onboarding.state = next;
  if (next.phase !== phase) setOnboarding(next.phase);
}

export function advanceOnboarding(input: OnboardingInput, dt: number) {
  apply(stepOnboarding(onboarding.state, input, dt));
}

/** HUD 건너뛰기 버튼 */
export function skipOnboardingLanding() {
  apply(skipLanding(onboarding.state));
}
