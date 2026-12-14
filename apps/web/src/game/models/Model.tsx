"use client";

import { use, useMemo, type ReactNode, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import { AnimationMixer, type Mesh, type PointLight } from "three";
import { clone } from "three/examples/jsm/utils/SkeletonUtils.js";
import { createAnimator, type AnimRequest } from "./animator";
import { loadModel } from "./loadModel";
import { Placeholder } from "./Placeholder";

export type { AnimRequest };

interface Props {
  name: string;
  position?: [number, number, number];
  rotationY?: number;
  /** 애니메이션이 있는 glb에서만 씀. 임시 모델·정적 모델은 무시 */
  animation?: RefObject<AnimRequest | null>;
}

/** 실제 glb가 있으면 그것을, 없으면 같은 크기·원점의 임시 모델을 그린다. Suspense 안에서 쓴다. */
export function Model({
  name,
  position,
  rotationY = 0,
  animation,
}: Props): ReactNode {
  const model = use(loadModel(name));
  const object = useMemo(() => {
    if (!model) return null;
    // scene.clone()은 스킨 메시를 원본 뼈에 묶어 둬서 복제본이 움직이지 않음
    const copy = clone(model.scene);
    copy.traverse((o) => {
      if ((o as Mesh).isMesh) o.castShadow = o.receiveShadow = true;
      // Blender 내보내기 범위(돔 반지름의 절반 남짓)에서 빛이 끊겨 벽이 어두움. 거리 제곱 감쇠만 씀
      if ((o as PointLight).isPointLight) (o as PointLight).distance = 0;
    });
    return copy;
  }, [model]);

  const animator = useMemo(
    () =>
      object && model?.animations.length
        ? createAnimator(new AnimationMixer(object), model.animations)
        : null,
    [object, model],
  );

  useFrame((_, delta) => {
    if (!animator) return;
    const req = animation?.current;
    if (req) animator.play(req);
    animator.update(delta);
  });

  return (
    <group position={position} rotation-y={rotationY}>
      {object ? <primitive object={object} /> : <Placeholder name={name} />}
    </group>
  );
}
