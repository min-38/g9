"use client";

import dynamic from "next/dynamic";

const Scene = dynamic(() => import("./Scene"), { ssr: false });
// 프로덕션 빌드에서는 조건이 상수로 접혀 디버그 패널 코드가 빠진다.
const DebugPanel =
  process.env.NODE_ENV === "development"
    ? dynamic(() => import("./DebugPanel"), { ssr: false })
    : () => null;

export default function Game() {
  return (
    <div style={{ position: "fixed", inset: 0 }}>
      <Scene />
      <DebugPanel />
    </div>
  );
}
