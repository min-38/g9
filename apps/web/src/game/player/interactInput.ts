import { useEffect } from "react";
import { matchKey } from "../ui/store";
import { isTyping } from "./useMoveInput";

// 내 캐릭터 하나뿐이라 모듈에 한 칸만 둠. interaction.md '상호작용 키'
let pending = false;

/** E를 눌렀는지 꺼냄(한 번만) */
export function takeInteract(): boolean {
  const p = pending;
  pending = false;
  return p;
}

/** 상호작용 휠의 사물 칸 */
export function pressInteract() {
  pending = true;
}

/** E: 가장 가까운 사물 실행(지금은 앉기·일어서기) */
export function useInteractKey() {
  useEffect(() => {
    const onDown = (e: KeyboardEvent) => {
      if (matchKey("interact", e.code) && !e.repeat && !isTyping())
        pending = true;
    };
    window.addEventListener("keydown", onDown);
    return () => window.removeEventListener("keydown", onDown);
  }, []);
}
