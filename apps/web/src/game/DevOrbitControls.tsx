"use client";

import { useEffect, useRef, type RefObject } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import type { Vector3 } from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";

// shortcut: 확인용 임시 궤도 카메라(캐릭터를 따라감), G9-6(3인칭 카메라)에서 지움
export default function DevOrbitControls({
  followRef,
}: {
  followRef: RefObject<Vector3>;
}) {
  const camera = useThree((s) => s.camera);
  const dom = useThree((s) => s.gl.domElement);
  const controls = useRef<OrbitControls>(null);

  useEffect(() => {
    const c = new OrbitControls(camera, dom);
    c.target.copy(followRef.current);
    controls.current = c;
    return () => c.dispose();
  }, [camera, dom, followRef]);

  useFrame(() => {
    const c = controls.current;
    if (!c) return;
    // 캐릭터가 움직인 만큼 카메라와 중심을 같이 옮김
    camera.position.add(followRef.current).sub(c.target);
    c.target.copy(followRef.current);
    c.update();
  });
  return null;
}
