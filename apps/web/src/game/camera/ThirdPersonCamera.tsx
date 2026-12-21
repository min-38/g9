"use client";

import { useEffect, useRef, type RefObject } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Vector3 } from "three";
import {
  cameraLook,
  cameraSettings as C,
  clearDistance,
  getSurfaceHeight,
  physics,
} from "@g9/shared";
import { useHeightmap } from "../terrain/useHeightmap";
import { landingShot } from "../onboarding/landing";
import { START, onboarding } from "../onboarding/runtime";
import { isTyping } from "../player/useMoveInput";
import { ui } from "../ui/store";

const DEG = Math.PI / 180;
/** 마우스 회전 감도 (라디안/px) */
const ROTATE_SPEED = 0.005;
/** 휠 줌 감도 (배율/px) */
const ZOOM_SPEED = 0.001;
/** 부드럽게 따라가는 빠르기 (/s). 클수록 빨리 붙음 */
const FOLLOW_RATE = 12;

const goalTarget = new Vector3();
const smooth = (rate: number, dt: number) => 1 - Math.exp(-rate * dt);

/**
 * 캐릭터 뒤쪽 위에서 따라가는 3인칭 자유 시점.
 * 오른쪽 드래그 회전(포인터 락 없음, 왼쪽 클릭은 비워 둠), 휠 줌, 고도에 따라 거리 증가, 가리면 당김.
 */
export default function ThirdPersonCamera({
  followRef,
}: {
  followRef: RefObject<Vector3>;
}) {
  const hm = useHeightmap();
  const camera = useThree((s) => s.camera);
  const dom = useThree((s) => s.gl.domElement);

  // 목표값(입력이 바꿈)과 화면에 쓰는 값(목표로 부드럽게 다가감)
  const goal = useRef({
    yaw: START.camYaw,
    pitch: C.PITCH_DEFAULT_DEG * DEG,
    zoom: C.DISTANCE,
  });
  const view = useRef({
    yaw: START.camYaw,
    pitch: C.PITCH_DEFAULT_DEG * DEG,
    distance: C.DISTANCE,
  });
  const target = useRef(new Vector3());
  const started = useRef(false);
  /** 지난 프레임이 착륙 연출 카메라였는지 */
  const cinematic = useRef(false);

  useEffect(() => {
    let dragging = false;
    const onDown = (e: PointerEvent) => {
      // 상호작용 휠이 열린 동안에는 돌리지 않음
      if (e.button !== 2 || isTyping() || ui.get().wheelOpen) return;
      dragging = true;
      dom.setPointerCapture(e.pointerId);
    };
    const onMove = (e: PointerEvent) => {
      if (!dragging) return;
      const g = goal.current;
      g.yaw -= e.movementX * ROTATE_SPEED;
      g.pitch = Math.min(
        C.PITCH_MAX_DEG * DEG,
        Math.max(
          -C.LOOK_UP_MAX_DEG * DEG,
          g.pitch + e.movementY * ROTATE_SPEED,
        ),
      );
    };
    const onUp = (e: PointerEvent) => {
      if (e.button !== 2) return;
      dragging = false;
      if (dom.hasPointerCapture(e.pointerId))
        dom.releasePointerCapture(e.pointerId);
    };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      if (isTyping()) return;
      const g = goal.current;
      g.zoom = Math.min(
        C.DISTANCE_MAX,
        Math.max(C.DISTANCE_MIN, g.zoom * Math.exp(e.deltaY * ZOOM_SPEED)),
      );
    };
    const noMenu = (e: Event) => e.preventDefault(); // 오른쪽 드래그용
    dom.addEventListener("pointerdown", onDown);
    dom.addEventListener("pointermove", onMove);
    dom.addEventListener("pointerup", onUp);
    dom.addEventListener("wheel", onWheel, { passive: false });
    dom.addEventListener("contextmenu", noMenu);
    return () => {
      dom.removeEventListener("pointerdown", onDown);
      dom.removeEventListener("pointermove", onMove);
      dom.removeEventListener("pointerup", onUp);
      dom.removeEventListener("wheel", onWheel);
      dom.removeEventListener("contextmenu", noMenu);
    };
  }, [dom]);

  useFrame((_, delta) => {
    // 착륙 연출(G9-33): 연출 카메라. 끝나거나 건너뛰면 그 자리에서 3인칭으로 이어받음
    if (onboarding.state.phase === "landing") {
      const { cam, look } = landingShot(onboarding.state.t, (x, z) =>
        getSurfaceHeight(hm, x, z),
      );
      camera.position.set(...cam);
      camera.lookAt(...look);
      cinematic.current = true;
      return;
    }
    const f = followRef.current;
    const g = goal.current;
    const v = view.current;
    if (cinematic.current) {
      // 지금 카메라 자리를 시점 값으로 바꿔 거기서부터 목표(goal)로 부드럽게 다가감
      cinematic.current = false;
      started.current = true;
      const t = target.current.set(f.x, f.y + C.TARGET_HEIGHT, f.z);
      const ox = camera.position.x - t.x;
      const oy = camera.position.y - t.y;
      const oz = camera.position.z - t.z;
      v.distance = Math.hypot(ox, oy, oz);
      v.yaw = Math.atan2(ox, oz);
      v.pitch = Math.asin(oy / v.distance);
    }
    const k = started.current ? smooth(FOLLOW_RATE, delta) : 1;
    started.current = true;

    target.current.lerp(goalTarget.set(f.x, f.y + C.TARGET_HEIGHT, f.z), k);
    const t = target.current;
    // 각도는 짧은 쪽으로 보간
    v.yaw += Math.atan2(Math.sin(g.yaw - v.yaw), Math.cos(g.yaw - v.yaw)) * k;
    v.pitch += (g.pitch - v.pitch) * k;

    // 고도가 높을수록 멀리: 지면 + ALTITUDE_CAP에서 +ALTITUDE_EXTRA_MAX
    const altitude = Math.max(0, f.y - getSurfaceHeight(hm, f.x, f.z, f.y));
    const want =
      g.zoom +
      C.ALTITUDE_EXTRA_MAX * Math.min(1, altitude / physics.ALTITUDE_CAP);

    // 카메라 방향(캐릭터에서 카메라 쪽 단위 벡터). 궤도 한계 아래로는 제자리에서 고개만 듦
    const look = cameraLook(v.yaw, v.pitch);
    const cp = Math.cos(look.orbitPitch);
    const dx = cp * Math.sin(v.yaw);
    const dy = Math.sin(look.orbitPitch);
    const dz = cp * Math.cos(v.yaw);

    // 가리면 바로 당기고, 풀리면 부드럽게 물러남
    const free = clearDistance(
      hm,
      t.x,
      t.y,
      t.z,
      dx,
      dy,
      dz,
      want,
      C.SURFACE_MARGIN,
    );
    v.distance =
      free < v.distance ? free : v.distance + (free - v.distance) * k;

    camera.position.set(
      t.x + dx * v.distance,
      t.y + dy * v.distance,
      t.z + dz * v.distance,
    );
    if (look.lookingUp)
      camera.lookAt(
        camera.position.x + look.dir.x,
        camera.position.y + look.dir.y,
        camera.position.z + look.dir.z,
      );
    else camera.lookAt(t);
  });

  return null;
}
