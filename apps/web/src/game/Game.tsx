"use client";

import dynamic from "next/dynamic";
import { useRef, useState } from "react";
import { t, type MessageKey } from "@/i18n";

const Scene = dynamic(() => import("./Scene"), { ssr: false });
const isDev = process.env.NODE_ENV === "development";
// 프로덕션 빌드에서는 조건이 상수로 접혀 디버그 패널 코드가 빠진다.
const DebugPanel = isDev
  ? dynamic(() => import("./DebugPanel"), { ssr: false })
  : () => null;

export default function Game() {
  const [outside, setOutside] = useState(false);
  const [hint, setHint] = useState<MessageKey | null>(null);
  const debugRef = useRef<HTMLPreElement>(null);

  return (
    <div style={{ position: "fixed", inset: 0 }}>
      <Scene
        onOutsideChange={setOutside}
        onHintChange={setHint}
        debugRef={isDev ? debugRef : undefined}
      />
      {outside && (
        <div
          role="status"
          style={{
            position: "absolute",
            top: "18%",
            width: "100%",
            textAlign: "center",
            fontSize: 18,
            textShadow: "0 0 6px #000",
            pointerEvents: "none",
          }}
        >
          {t("boundaryWarning")}
        </div>
      )}
      {hint && (
        <div
          role="status"
          style={{
            position: "absolute",
            bottom: "22%",
            width: "100%",
            textAlign: "center",
            fontSize: 16,
            textShadow: "0 0 6px #000",
            pointerEvents: "none",
          }}
        >
          {t(hint)}
        </div>
      )}
      {isDev && (
        <pre
          ref={debugRef}
          style={{
            position: "absolute",
            left: 8,
            bottom: 8,
            margin: 0,
            padding: 8,
            font: "12px monospace",
            background: "rgba(0,0,0,0.5)",
            pointerEvents: "none",
          }}
        />
      )}
      <DebugPanel />
    </div>
  );
}
