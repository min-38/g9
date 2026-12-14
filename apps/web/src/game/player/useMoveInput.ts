import { useEffect, useRef } from "react";
import type { Camera } from "three";
import { Vector3 } from "three";
import type { MoveInput } from "@g9/shared";

const KEYS = [
  "KeyW",
  "KeyA",
  "KeyS",
  "KeyD",
  "Space",
  "ShiftLeft",
  "ShiftRight",
] as const;

/** 입력 요소(채팅 등)에 포커스가 있으면 게임 입력을 받지 않음 */
export function isTyping(): boolean {
  const el = document.activeElement as HTMLElement | null;
  return (
    !!el &&
    (el.tagName === "INPUT" ||
      el.tagName === "TEXTAREA" ||
      el.isContentEditable)
  );
}

const forward = new Vector3();

/** 키보드 상태를 모아 두고, 카메라 수평 방향 기준 이동 입력으로 바꿔 준다 */
export function useMoveInput() {
  const down = useRef(new Set<string>());

  useEffect(() => {
    const keys = down.current;
    const onDown = (e: KeyboardEvent) => {
      if (isTyping() || !(KEYS as readonly string[]).includes(e.code)) return;
      if (e.code === "Space") e.preventDefault(); // 페이지 스크롤 방지
      keys.add(e.code);
    };
    const onUp = (e: KeyboardEvent) => keys.delete(e.code);
    const clear = () => keys.clear();
    window.addEventListener("keydown", onDown);
    window.addEventListener("keyup", onUp);
    window.addEventListener("blur", clear);
    return () => {
      window.removeEventListener("keydown", onDown);
      window.removeEventListener("keyup", onUp);
      window.removeEventListener("blur", clear);
    };
  }, []);

  return (camera: Camera): MoveInput => {
    const k = down.current;
    if (isTyping()) k.clear();
    camera.getWorldDirection(forward);
    forward.y = 0;
    forward.normalize();
    const f = (k.has("KeyW") ? 1 : 0) - (k.has("KeyS") ? 1 : 0);
    const r = (k.has("KeyD") ? 1 : 0) - (k.has("KeyA") ? 1 : 0);
    // 오른쪽 = forward x 위 = (-fz, 0, fx)
    let x = forward.x * f - forward.z * r;
    let z = forward.z * f + forward.x * r;
    const len = Math.hypot(x, z);
    if (len > 1) {
      x /= len;
      z /= len;
    }
    return {
      moveX: x,
      moveZ: z,
      jump: k.has("Space"),
      descend: k.has("ShiftLeft") || k.has("ShiftRight"),
    };
  };
}
