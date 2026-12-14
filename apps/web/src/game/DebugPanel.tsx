"use client";

import { useControls } from "leva";
import { physics, type Physics } from "@g9/shared";

// 개발 모드 전용. 값을 바꾸면 공용 physics 객체에 바로 써서 다음 프레임부터 반영된다.
export default function DebugPanel() {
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
  return null;
}
