// 내 캐릭터와 머리 위·옆 표시를 매 프레임 놓는 함수들. Player의 useFrame이 부름
// 상태(PlayerState·앉기)와 보간 위치만 받으므로 다른 플레이어 표시도 같은 함수를 쓸 수 있음
import type { Camera, Group, Mesh } from "three";
import { Vector3 } from "three";
import {
  getSurfaceHeight,
  physics,
  sitPose,
  type Heightmap,
  type PlayerState,
  type SitState,
} from "@g9/shared";

const LOW_FUEL = 0.2;
/** 이동 방향으로 도는 빠르기 (/s). 문서에 값 없음 */
const TURN_RATE = 10;
/** 머리 위 닉네임과 헬멧 윗면 사이 화면 간격 (px). 거리와 상관없이 같은 틈. 문서에 값 없음 */
const TAG_GAP_PX = 6;
const tagPos = new Vector3();

/** 앉기 중에는 자리 방향, 아니면 이동 방향(모델은 +Z를 봄)으로 짧은 쪽으로 부드럽게 회전 */
export function turnFacing(
  facing: Group,
  s: PlayerState,
  sit: SitState | null,
  delta: number,
) {
  if (sit) {
    facing.rotation.y = sitPose(sit).rotationY;
  } else if (Math.hypot(s.vx, s.vz) > 0.1) {
    const target = Math.atan2(s.vx, s.vz);
    const r = facing.rotation;
    const diff = Math.atan2(Math.sin(target - r.y), Math.cos(target - r.y));
    r.y += diff * (1 - Math.exp(-TURN_RATE * delta));
  }
}

/** 공중이면 바로 아래 지면에 원형 그림자 */
export function placeShadow(
  shadow: Mesh,
  hm: Heightmap,
  s: PlayerState,
  x: number,
  y: number,
  z: number,
) {
  shadow.visible = !s.grounded && !s.hopping;
  shadow.position.set(x, getSurfaceHeight(hm, x, z, y) + 0.03, z);
}

/** 연료 게이지: 쓰거나 충전 중에만, 20% 미만이면 깜빡임 */
export function updateFuelGauge(
  gauge: Group,
  fill: Mesh,
  s: PlayerState,
  camera: Camera,
  elapsed: number,
) {
  const ratio = s.fuel / physics.FUEL_MAX;
  const blinkOff = ratio < LOW_FUEL && Math.floor(elapsed * 4) % 2 === 1;
  gauge.visible = (ratio < 1 || s.moveState === "ascend") && !blinkOff;
  gauge.quaternion.copy(camera.quaternion);
  fill.scale.y = Math.max(ratio, 0.001);
  fill.position.y = (ratio - 1) * 0.3;
}

/** 머리 위 닉네임·말풍선: 화면 좌표로 옮김. 카메라 뒤면 숨김 */
export function placeNameTag(
  tag: HTMLElement,
  x: number,
  y: number,
  z: number,
  camera: Camera,
  size: { width: number; height: number },
) {
  tagPos.set(x, y + physics.BODY_HEIGHT, z).project(camera);
  const { width, height } = size;
  tag.style.visibility = tagPos.z < 1 ? "visible" : "hidden";
  tag.style.transform = `translate(${((tagPos.x + 1) / 2) * width}px, ${((1 - tagPos.y) / 2) * height - TAG_GAP_PX}px) translate(-50%, -100%)`;
}

/** 개발 모드 디버그 표시 문구 */
export function debugText(
  hm: Heightmap,
  s: PlayerState,
  anim: { name: string; seq: number },
  sit: SitState | null,
) {
  return [
    `state  ${s.moveState}${s.descendReason ? ` (${s.descendReason})` : ""}`,
    `fuel   ${s.fuel.toFixed(2)} / ${physics.FUEL_MAX}s`,
    `alt    ${(s.y - getSurfaceHeight(hm, s.x, s.z, s.y)).toFixed(2)}m`,
    `speed  h ${Math.hypot(s.vx, s.vz).toFixed(2)}  v ${s.vy.toFixed(2)} m/s`,
    `pos    ${s.x.toFixed(1)}, ${s.y.toFixed(1)}, ${s.z.toFixed(1)}`,
    `anim   ${anim.name} #${anim.seq}`,
    `seat   ${sit ? `${sit.seat.id} ${sit.phase}` : "-"}`,
  ].join("\n");
}
