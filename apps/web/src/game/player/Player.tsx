"use client";

import { use, useMemo, useRef, useState, type RefObject } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import type { Group, Mesh } from "three";
import { Vector3 } from "three";
import {
  ANIM_ONCE,
  BOUNDARY_PUSH_RADIUS,
  CLUB,
  SPAWN,
  TICK_HZ,
  clubDoor,
  createPlayerState,
  gestureDuration,
  getSurfaceHeight,
  nearClubDoor,
  physics,
  pickAnim,
  step,
  stepClubDoor,
  type GestureName,
} from "@g9/shared";
import { loadModel } from "../models/loadModel";
import { Model, type AnimRequest } from "../models/Model";
import { useHeightmap } from "../terrain/useHeightmap";
import { takeGesture, useGestureKeys } from "./gestureInput";
import { useMoveInput } from "./useMoveInput";

const DT = 1 / TICK_HZ;
const LOW_FUEL = 0.2;
/** 이동 방향으로 도는 빠르기 (/s). 문서에 값 없음 */
const TURN_RATE = 10;

interface Props {
  /** 카메라가 따라갈 위치(렌더링 보간된 캐릭터 위치) */
  followRef: RefObject<Vector3>;
  /** 180m 밖에 나가고 들어올 때만 호출 */
  onOutsideChange: (outside: boolean) => void;
  /** 개발 모드 디버그 표시(없으면 안 씀) */
  debugRef?: RefObject<HTMLPreElement | null>;
}

export default function Player({
  followRef,
  onOutsideChange,
  debugRef,
}: Props) {
  const hm = useHeightmap();
  const world = useMemo(() => ({ heightmap: hm }), [hm]);
  const readInput = useMoveInput();
  useGestureKeys();
  const camera = useThree((s) => s.camera);

  const [spawn] = useState(() => createPlayerState(world, SPAWN.x, SPAWN.z));
  const cur = useRef(spawn);
  const prev = useRef(spawn);
  const acc = useRef(0);
  const outside = useRef(false);

  // 착지 클립 길이. glb가 없으면 0(착지 동작 없음)
  const astronaut = use(loadModel("astronaut"));
  const landDuration =
    astronaut?.animations.find((c) => c.name === "land")?.duration ?? 0;
  const landLeft = useRef(0);
  const gesture = useRef<{ name: GestureName; left: number } | null>(null);
  const anim = useRef<AnimRequest>({ name: "idle", seq: 0, once: false });

  const body = useRef<Group>(null);
  const facing = useRef<Group>(null);
  const shadow = useRef<Mesh>(null);
  const gauge = useRef<Group>(null);
  const fill = useRef<Mesh>(null);

  useFrame((state, delta) => {
    // 고정 60Hz로 계산하고 그 사이는 보간. 탭이 멈췄다 돌아오면 한 번에 몰아 돌리지 않게 상한
    acc.current = Math.min(acc.current + delta, 0.25);
    // 한 프레임에 틱이 여러 번 돌아도 착지·이륙을 틱마다 확인해서 놓치지 않음
    let event = false;
    let moving = false;
    let active = false; // 이동·점프·하강 키. 제스처 해제용
    while (acc.current >= DT) {
      const input = readInput(camera);
      moving = input.moveX !== 0 || input.moveZ !== 0;
      active ||= moving || input.jump || input.descend;
      prev.current = cur.current;
      // 클럽 문: 통로 근처에 있으면 열고 비면 닫음. 충돌과 문짝 렌더링이 이 값을 같이 씀
      const c = cur.current;
      clubDoor.open = stepClubDoor(
        clubDoor.open,
        nearClubDoor(c.x - CLUB.x, c.z - CLUB.z),
        DT,
      );
      cur.current = step(cur.current, input, DT, world);
      acc.current -= DT;
      if (prev.current.grounded !== cur.current.grounded) {
        event = true;
        landLeft.current = cur.current.grounded ? landDuration : 0;
      }
    }
    const a = acc.current / DT;
    const p = prev.current;
    const s = cur.current;
    const x = p.x + (s.x - p.x) * a;
    const y = p.y + (s.y - p.y) * a;
    const z = p.z + (s.z - p.z) * a;
    body.current?.position.set(x, y, z);
    followRef.current.set(x, y, z);

    // 이동 방향(모델은 +Z를 봄)으로 짧은 쪽으로 부드럽게 회전
    if (facing.current && Math.hypot(s.vx, s.vz) > 0.1) {
      const target = Math.atan2(s.vx, s.vz);
      const r = facing.current.rotation;
      const diff = Math.atan2(Math.sin(target - r.y), Math.cos(target - r.y));
      r.y += diff * (1 - Math.exp(-TURN_RATE * delta));
    }

    // 착지 중에 이동 키를 누르면 착지 동작을 끊고 걷기로
    if (moving && cur.current.grounded) landLeft.current = 0;
    // 제스처: 지상에서만 시작, 시간이 다 되거나 움직이면 해제(대기·이동으로 섞여 돌아감)
    const g = takeGesture();
    if (g && s.grounded) {
      const clip = astronaut?.animations.find((c) => c.name === g);
      gesture.current = {
        name: g,
        left: gestureDuration(g, clip?.duration ?? 0),
      };
      event = true; // 같은 제스처를 다시 눌러도 처음부터
    }
    if (gesture.current && (active || !s.grounded || gesture.current.left <= 0))
      gesture.current = null;
    // 착지·이륙마다 seq를 올려서 같은 once 클립도 처음부터 다시 재생
    const name = pickAnim(s, landLeft.current, gesture.current?.name ?? null);
    if (event || name !== anim.current.name) {
      anim.current = {
        name,
        seq: anim.current.seq + (event ? 1 : 0),
        once: ANIM_ONCE.has(name),
      };
    }
    landLeft.current = Math.max(0, landLeft.current - delta);
    if (gesture.current) gesture.current.left -= delta;

    // 공중이면 바로 아래 지면에 원형 그림자
    if (shadow.current) {
      shadow.current.visible = !s.grounded;
      shadow.current.position.set(x, getSurfaceHeight(hm, x, z, y) + 0.03, z);
    }

    // 연료 게이지: 쓰거나 충전 중에만, 20% 미만이면 깜빡임
    const ratio = s.fuel / physics.FUEL_MAX;
    if (gauge.current && fill.current) {
      const blinkOff =
        ratio < LOW_FUEL && Math.floor(state.clock.elapsedTime * 4) % 2 === 1;
      gauge.current.visible =
        (ratio < 1 || s.moveState === "ascend") && !blinkOff;
      gauge.current.quaternion.copy(camera.quaternion);
      fill.current.scale.y = Math.max(ratio, 0.001);
      fill.current.position.y = (ratio - 1) * 0.3;
    }

    const isOutside = Math.hypot(s.x, s.z) > BOUNDARY_PUSH_RADIUS;
    if (isOutside !== outside.current) {
      outside.current = isOutside;
      onOutsideChange(isOutside);
    }

    if (debugRef?.current) {
      debugRef.current.textContent = [
        `state  ${s.moveState}${s.descendReason ? ` (${s.descendReason})` : ""}`,
        `fuel   ${s.fuel.toFixed(2)} / ${physics.FUEL_MAX}s`,
        `alt    ${(s.y - getSurfaceHeight(hm, s.x, s.z, s.y)).toFixed(2)}m`,
        `speed  h ${Math.hypot(s.vx, s.vz).toFixed(2)}  v ${s.vy.toFixed(2)} m/s`,
        `pos    ${s.x.toFixed(1)}, ${s.y.toFixed(1)}, ${s.z.toFixed(1)}`,
        `anim   ${anim.current.name} #${anim.current.seq}`,
      ].join("\n");
    }
  });

  return (
    <>
      <group ref={body}>
        <group ref={facing}>
          <Model name="astronaut" animation={anim} />
        </group>
        {/* 연료 게이지: 캐릭터 옆, 항상 카메라를 향함 */}
        <group ref={gauge} position={[0.55, 0.9, 0]}>
          <mesh>
            <planeGeometry args={[0.08, 0.6]} />
            <meshBasicMaterial
              color="#222"
              transparent
              opacity={0.6}
              depthTest={false}
            />
          </mesh>
          <mesh ref={fill} renderOrder={1}>
            <planeGeometry args={[0.06, 0.6]} />
            <meshBasicMaterial color="#7fe0c4" depthTest={false} />
          </mesh>
        </group>
      </group>
      <mesh ref={shadow} rotation-x={-Math.PI / 2} visible={false}>
        <circleGeometry args={[0.35, 24]} />
        <meshBasicMaterial
          color="#000"
          transparent
          opacity={0.35}
          depthWrite={false}
        />
      </mesh>
    </>
  );
}
