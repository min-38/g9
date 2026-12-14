import { useEffect } from "react";
import { GESTURES, type GestureName } from "@g9/shared";
import { isTyping } from "./useMoveInput";

// 내 캐릭터 하나뿐이라 모듈에 한 칸만 둠. 키 입력과 개발용 패널이 같이 씀
let pending: GestureName | null = null;

export function requestGesture(name: GestureName) {
  pending = name;
}

/** 쌓인 요청을 꺼냄(한 번만) */
export function takeGesture(): GestureName | null {
  const g = pending;
  pending = null;
  return g;
}

/** 숫자 키 1~9, 0 = num_1~num_10 */
export function useGestureKeys() {
  useEffect(() => {
    const onDown = (e: KeyboardEvent) => {
      if (e.repeat || isTyping()) return;
      const m = /^Digit(\d)$/.exec(e.code);
      if (m) requestGesture(GESTURES[(Number(m[1]) + 9) % 10]);
    };
    window.addEventListener("keydown", onDown);
    return () => window.removeEventListener("keydown", onDown);
  }, []);
}
