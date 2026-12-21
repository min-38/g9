"use client";

import { useLayoutEffect, useRef } from "react";
import { Object3D, type InstancedMesh } from "three";
import { GUIDE_LIGHTS, getGroundHeight } from "@g9/shared";
import { useHeightmap } from "../terrain/useHeightmap";

/** 유도등 원판 반지름(m)·색·지면 위 높이(m). 문서에 값 없음. Codex 유도등 모델이 생기면 교체 */
const RADIUS = 0.15;
const COLOR = "#9ff2e6";
const LIFT = 0.03;
const dummy = new Object3D();

/** 착륙장에서 외부 해치까지 불빛 길(G9-33). 늘 켜 둠. 인스턴스 하나라 그리기 호출 1번 */
export default function GuideLights() {
  const hm = useHeightmap();
  const mesh = useRef<InstancedMesh>(null);
  useLayoutEffect(() => {
    const m = mesh.current;
    if (!m) return;
    GUIDE_LIGHTS.forEach((p, i) => {
      dummy.position.set(p.x, getGroundHeight(hm, p.x, p.z) + LIFT, p.z);
      dummy.rotation.set(-Math.PI / 2, 0, 0);
      dummy.updateMatrix();
      m.setMatrixAt(i, dummy.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
    m.computeBoundingSphere();
  }, [hm]);
  return (
    <instancedMesh
      ref={mesh}
      args={[undefined, undefined, GUIDE_LIGHTS.length]}
    >
      <circleGeometry args={[RADIUS, 16]} />
      <meshBasicMaterial color={COLOR} toneMapped={false} />
    </instancedMesh>
  );
}
