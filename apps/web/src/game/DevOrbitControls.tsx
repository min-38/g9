"use client";

import { useEffect } from "react";
import { useThree } from "@react-three/fiber";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";

// shortcut: 지형 확인용 임시 궤도 카메라, G9-6(3인칭 카메라)에서 지움
export default function DevOrbitControls() {
  const camera = useThree((s) => s.camera);
  const dom = useThree((s) => s.gl.domElement);
  useEffect(() => {
    const controls = new OrbitControls(camera, dom);
    return () => controls.dispose();
  }, [camera, dom]);
  return null;
}
