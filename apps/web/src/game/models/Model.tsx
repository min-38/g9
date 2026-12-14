"use client";

import { use, useMemo, type ReactNode } from "react";
import type { Mesh } from "three";
import { loadModel } from "./loadModel";
import { Placeholder } from "./Placeholder";

interface Props {
  name: string;
  position?: [number, number, number];
  rotationY?: number;
}

/** 실제 glb가 있으면 그것을, 없으면 같은 크기·원점의 임시 모델을 그린다. Suspense 안에서 쓴다. */
export function Model({ name, position, rotationY = 0 }: Props): ReactNode {
  const scene = use(loadModel(name));
  const object = useMemo(() => {
    if (!scene) return null;
    const copy = scene.clone();
    copy.traverse((o) => {
      if ((o as Mesh).isMesh) o.castShadow = o.receiveShadow = true;
    });
    return copy;
  }, [scene]);

  return (
    <group position={position} rotation-y={rotationY}>
      {object ? <primitive object={object} /> : <Placeholder name={name} />}
    </group>
  );
}
