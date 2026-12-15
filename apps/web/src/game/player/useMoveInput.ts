import { useEffect, useRef } from "react";
import type { Camera } from "three";
import { Vector3 } from "three";
import type { MoveInput } from "@g9/shared";
import { matchKey } from "../ui/store";

/** 글자를 넣는 칸이 아닌 입력(슬라이더·체크박스)은 게임 키를 막지 않음 */
const NON_TEXT = new Set(["range", "checkbox", "radio", "button", "submit"]);

/** 텍스트 입력(채팅 등)이나 새 단축키 입력에 포커스가 있으면 게임 입력을 받지 않음 */
export function isTyping(): boolean {
  const el = document.activeElement as HTMLElement | null;
  if (!el) return false;
  if (el.tagName === "INPUT")
    return !NON_TEXT.has((el as HTMLInputElement).type);
  return (
    el.tagName === "TEXTAREA" ||
    el.isContentEditable ||
    el.dataset.keycapture !== undefined
  );
}

const MOVE_KEYS = new Set(["KeyW", "KeyA", "KeyS", "KeyD"]);

const forward = new Vector3();

/** 키보드 상태를 모아 두고, 카메라 수평 방향 기준 이동 입력으로 바꿔 준다 */
export function useMoveInput() {
  const down = useRef(new Set<string>());

  useEffect(() => {
    const keys = down.current;
    const onDown = (e: KeyboardEvent) => {
      if (isTyping()) return;
      const jump = matchKey("jump", e.code);
      if (!jump && !MOVE_KEYS.has(e.code) && !matchKey("descend", e.code))
        return;
      if (jump) e.preventDefault(); // Space 페이지 스크롤 방지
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
      jump: [...k].some((c) => matchKey("jump", c)),
      descend: [...k].some((c) => matchKey("descend", c)),
    };
  };
}
