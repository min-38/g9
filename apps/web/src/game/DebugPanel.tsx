"use client";

import { useEffect } from "react";
import { Leva, button, useControls } from "leva";
import { GESTURES, physics, type Physics } from "@g9/shared";
import { requestGesture } from "./player/gestureInput";
import { setSkySpeed, skyClock } from "./skyClock";
import { quality } from "./quality";
import { savePrefs, ui, useLowQuality } from "./ui/store";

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
  // 하늘 시각을 일 단위로 옮기거나 배속으로 돌려 낮밤·ISS 확인 (60배면 ISS 한 바퀴 약 1.5분)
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
    speed: {
      value: skyClock.speed,
      min: 1,
      max: 3600,
      step: 1,
      onChange: (v: number) => setSkySpeed(v),
    },
  });
  // 저사양 모드. 설정 탭 토글과 같은 값(prefs.lowQuality)을 보고 씀
  const low = useLowQuality();
  const [, setQuality] = useControls("quality", () => ({
    low: {
      value: ui.get().prefs.lowQuality,
      onChange: (v: boolean) => {
        if (v !== ui.get().prefs.lowQuality) savePrefs({ lowQuality: v });
      },
    },
    // G9-57 픽셀 비율 상한 비교용
    maxDpr: {
      value: quality.maxDpr,
      options: [1, 1.5, 2],
      onChange: (v: number) => {
        quality.maxDpr = v;
      },
    },
  }));
  useEffect(() => setQuality({ low }), [low, setQuality]);
  return <Leva hidden={hidden} />;
}
