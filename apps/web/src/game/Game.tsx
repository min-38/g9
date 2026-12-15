"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { t, type MessageKey } from "@/i18n";

const Scene = dynamic(() => import("./Scene"), { ssr: false });
// 세션·언어를 브라우저에서 읽어 서버 렌더링하지 않음
const Hud = dynamic(() => import("./ui/Hud"), { ssr: false });
const isDev = process.env.NODE_ENV === "development";
// 프로덕션 빌드에서는 조건이 상수로 접혀 디버그 패널 코드가 빠진다.
const DebugPanel = isDev
  ? dynamic(() => import("./DebugPanel"), { ssr: false })
  : () => null;

export default function Game() {
  const [outside, setOutside] = useState(false);
  const [hint, setHint] = useState<MessageKey | null>(null);
  const debugRef = useRef<HTMLPreElement>(null);
  // 개발용 표시는 기본으로 숨기고 ` 키로 켜고 끔
  const [debug, setDebug] = useState(false);
  useEffect(() => {
    if (!isDev) return;
    const onKey = (e: KeyboardEvent) => {
      const el = document.activeElement;
      if (
        e.code === "Backquote" &&
        el?.tagName !== "INPUT" &&
        el?.tagName !== "TEXTAREA"
      )
        setDebug((d) => !d);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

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
      <Hud sitHint={hint} />
      {isDev && (
        <pre
          ref={debugRef}
          style={{
            position: "absolute",
            left: "50%",
            top: 8,
            transform: "translateX(-50%)",
            margin: 0,
            padding: 8,
            font: "12px monospace",
            background: "rgba(0,0,0,0.5)",
            pointerEvents: "none",
            display: debug ? "block" : "none",
          }}
        />
      )}
      <DebugPanel hidden={!debug} />
    </div>
  );
}
