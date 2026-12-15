"use client";

import { use, useEffect, useMemo, type ReactNode, type RefObject } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import {
  AnimationMixer,
  type Material,
  type Mesh,
  type PointLight,
  type SkinnedMesh,
} from "three";
import { clone } from "three/examples/jsm/utils/SkeletonUtils.js";
import { createAnimator, type AnimRequest } from "./animator";
import { attachClubDoors } from "./clubDoors";
import { attachLightBeams } from "./lightBeams";
import { loadModel } from "./loadModel";
import { Placeholder } from "./Placeholder";

export type { AnimRequest };

/** 이보다 작은(경계 구 반지름, m) 부품은 그림자를 드리우지 않음. 그림자 패스 그리기 호출 줄이기(G9-58) */
const MIN_CASTER_RADIUS = 0.25;

interface Props {
  name: string;
  /** false면 이 모델의 어떤 메시도 그림자를 드리우지 않음(돔 안 소품: 해가 돔 벽에 막힘) */
  castShadow?: boolean;
  position?: [number, number, number];
  rotationY?: number;
  /** 애니메이션이 있는 glb에서만 씀. 임시 모델·정적 모델은 무시 */
  animation?: RefObject<AnimRequest | null>;
  /** 불투명도(0~1). 주면 재질을 이 인스턴스 전용으로 복제해 매 프레임 적용 */
  opacity?: RefObject<number>;
}

/** 실제 glb가 있으면 그것을, 없으면 같은 크기·원점의 임시 모델을 그린다. Suspense 안에서 쓴다. */
export function Model({
  name,
  castShadow = true,
  position,
  rotationY = 0,
  animation,
  opacity,
}: Props): ReactNode {
  const model = use(loadModel(name));
  const object = useMemo(() => {
    if (!model) return null;
    // scene.clone()은 스킨 메시를 원본 뼈에 묶어 둬서 복제본이 움직이지 않음
    const copy = clone(model.scene);
    copy.updateMatrixWorld(true);
    copy.traverse((o) => {
      if ((o as Mesh).isMesh) {
        const m = o as Mesh;
        m.receiveShadow = true;
        // 캐릭터(스킨 메시)는 늘 그림자를 드리움. 나머지는 큰 부품만
        if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere();
        const r =
          m.geometry.boundingSphere!.radius * m.matrixWorld.getMaxScaleOnAxis();
        m.castShadow =
          castShadow &&
          ((m as SkinnedMesh).isSkinnedMesh || r >= MIN_CASTER_RADIUS);
      }
      // Blender 내보내기 범위(돔 반지름의 절반 남짓)에서 빛이 끊겨 벽이 어두움. 거리 제곱 감쇠만 씀
      if ((o as PointLight).isPointLight) (o as PointLight).distance = 0;
    });
    return copy;
  }, [model, castShadow]);

  const animator = useMemo(
    () =>
      object && animation && model?.animations.length
        ? createAnimator(new AnimationMixer(object), model.animations)
        : null,
    [object, model, animation],
  );

  // 입력 없이 도는 정적 모델(클럽 조명 club_lighting_loop): 모든 클립을 반복 재생
  const loop = useMemo(() => {
    if (!object || animation || !model?.animations.length) return null;
    const mixer = new AnimationMixer(object);
    for (const clip of model.animations) mixer.clipAction(clip).play();
    return mixer;
  }, [object, model, animation]);

  // 같은 glb의 다른 인스턴스(다른 플레이어)는 재질을 공유하므로 처음 바꿀 때 복제해서 따로 바꿈.
  // 복제는 memo 밖(첫 호출)에서: 개발 모드에서 memo가 두 번 돌면 다른 복제본을 잡게 됨
  const setOpacity = useMemo(() => {
    if (!object || !opacity) return null;
    const meshes: Mesh[] = [];
    object.traverse((o) => {
      if ((o as Mesh).isMesh) meshes.push(o as Mesh);
    });
    let list: Material[] | null = null;
    return (a: number) => {
      if (!list && a === 1) return;
      list ??= meshes.flatMap((m) => {
        const own = (Array.isArray(m.material) ? m.material : [m.material]).map(
          (x) => x.clone(),
        );
        m.material = Array.isArray(m.material) ? own : own[0];
        return own;
      });
      for (const m of list) {
        // 디더 투명(alphaHash): 겹친 면(헬멧·머리·몸)이 쌓여 불투명해지지 않고 정렬도 필요 없음
        if (m.alphaHash !== a < 1) {
          m.alphaHash = a < 1;
          m.needsUpdate = true;
        }
        m.opacity = a;
      }
    };
  }, [object, opacity]);

  const beams = useMemo(() => object && attachLightBeams(object), [object]);
  const doors = useMemo(() => object && attachClubDoors(object), [object]);
  const get = useThree((s) => s.get);
  useEffect(() => {
    if (!beams) return;
    const { gl, scene, camera } = get();
    void beams.precompile(gl, scene, camera);
  }, [beams, get]);

  useFrame(({ camera }, delta) => {
    doors?.();
    // 멀면 빔과 조명 애니메이션을 멈춤. 실제 조명은 카메라가 실내일 때만 켬
    const near = beams ? beams.update(camera) : true;
    if (loop && near) loop.update(delta);
    if (beams && near) beams.fit();
    if (setOpacity && opacity) setOpacity(opacity.current);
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
