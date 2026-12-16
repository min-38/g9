"use client";

import { useEffect } from "react";
import { useThree } from "@react-three/fiber";
import { quality } from "./quality";
import { ui } from "./ui/store";

/**
 * Canvas frameloop="never"에서 quality.maxFps 간격으로만 그림. 픽셀 비율도 quality.maxDpr(저사양 모드는 lowDpr)로 자름.
 * 이동은 Player의 고정 틱이라 그리는 간격이 바뀌어도 결과가 같음
 */
export default function RenderCap() {
  const get = useThree((s) => s.get);
  useEffect(() => {
    let id = 0;
    let start = -1;
    let last = 0;
    const loop = (t: number) => {
      id = requestAnimationFrame(loop);
      const interval = 1000 / quality.maxFps;
      if (start < 0) start = last = t - interval;
      const elapsed = t - last;
      // 1ms 여유: 60Hz 화면에서 rAF 간격이 상한보다 조금 짧아도 거르지 않게
      if (elapsed < interval - 1) return;
      // 일정한 격자로 넘겨 144Hz처럼 나누어떨어지지 않는 주사율에서도 평균이 상한에 맞음. 많이 밀리면(탭 복귀) 지금으로 맞춤
      last = Math.max(last + interval, t - interval);
      const s = get();
      const cap = ui.get().prefs.lowQuality ? quality.lowDpr : quality.maxDpr;
      const dpr = Math.min(window.devicePixelRatio, cap);
      if (s.viewport.dpr !== dpr) s.setDpr(dpr);
      // never 모드에서 R3F는 이 값과 지난 값의 차를 delta로 씀(초). 첫 delta가 한 프레임이 되게 시작 시각을 뺌
      s.advance((t - start) / 1000);
    };
    id = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(id);
  }, [get]);
  return null;
}
