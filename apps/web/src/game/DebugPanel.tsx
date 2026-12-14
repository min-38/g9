"use client";

import { Leva, button, useControls } from "leva";
import { GESTURES, physics, type Physics } from "@g9/shared";
import { requestGesture } from "./player/gestureInput";
import { skyClock } from "./skyClock";

// 개발 모드 전용. 값을 바꾸면 공용 physics 객체에 바로 써서 다음 프레임부터 반영된다.
export default function DebugPanel({ hidden }: { hidden: boolean }) {
  useControls(
    "physics",
    Object.fromEntries(
      (Object.keys(physics) as (keyof Physics)[]).map((key) => [
        key,
        {
          value: physics[key],
          onChange: (v: number) => {
            physics[key] = v;
          },
        },
      ]),
    ),
  );
  // 상호작용 휠이 생기기 전까지 숫자 키 밖의 제스처를 여기서 재생
  useControls(
    "gesture",
    Object.fromEntries(
      GESTURES.filter((g) => !g.startsWith("num_")).map((g) => [
        g,
        button(() => requestGesture(g)),
      ]),
    ),
  );
  // 하늘 시각을 일 단위로 옮겨 낮밤 확인
  useControls("sky", {
    offsetDays: {
      value: skyClock.offsetDays,
      min: -30,
      max: 30,
      step: 0.25,
      onChange: (v: number) => {
        skyClock.offsetDays = v;
      },
    },
  });
  return <Leva hidden={hidden} />;
}
