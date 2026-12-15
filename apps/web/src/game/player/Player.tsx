"use client";

import {
  use,
  useEffect,
  useMemo,
  useRef,
  useState,
  type RefObject,
} from "react";
import { useFrame, useThree } from "@react-three/fiber";
import type { Group, Mesh } from "three";
import { Vector3 } from "three";
import {
  ANIM_ONCE,
  BOUNDARY_PUSH_RADIUS,
  CLUB,
  LIBRARY,
  SPAWN,
  TICK_HZ,
  cameraFadeOpacity,
  cameraSettings,
  clubDoor,
  createPlayerState,
  footEvent,
  getGroundHeight,
  onRegolith,
  type PlayerState,
  gestureDuration,
  getSurfaceHeight,
  nearClubDoor,
  nearestSeat,
  physics,
  pickAnim,
  walkHop,
  sitAnim,
  sitPose,
  sitStep,
  startSit,
  step,
  stepClubDoor,
  type GestureName,
  type SitState,
  type SmokeConfig,
} from "@g9/shared";
import type { MessageKey } from "@/i18n";
import { createFootprints } from "../effects/footprints";
import { createJetpackSmoke } from "../effects/jetpackSmoke";
import { createLandingDust } from "../effects/landingDust";
import { loadModel } from "../models/loadModel";
import { Model, type AnimRequest } from "../models/Model";
import { useHeightmap } from "../terrain/useHeightmap";
import { takeGesture, useGestureKeys } from "./gestureInput";
import { takeInteract, useInteractKey } from "./interactInput";
import { useMoveInput } from "./useMoveInput";
import { anchors, myPose, setInLibrary } from "../ui/store";

const DT = 1 / TICK_HZ;
const LOW_FUEL = 0.2;
/** 이동 방향으로 도는 빠르기 (/s). 문서에 값 없음 */
const TURN_RATE = 10;
/** 머리 위 닉네임과 헬멧 윗면 사이 화면 간격 (px). 거리와 상관없이 같은 틈. 문서에 값 없음 */
const TAG_GAP_PX = 6;
const tagPos = new Vector3();

interface Props {
  /** 카메라가 따라갈 위치(렌더링 보간된 캐릭터 위치) */
  followRef: RefObject<Vector3>;
  /** 180m 밖에 나가고 들어올 때만 호출 */
  onOutsideChange: (outside: boolean) => void;
  /** 화면 안내 문구가 바뀔 때만 호출 */
  onHintChange: (hint: MessageKey | null) => void;
  /** 개발 모드 디버그 표시(없으면 안 씀) */
  debugRef?: RefObject<HTMLPreElement | null>;
  /** 제트팩 연기 입자 수·방출량. 저사양 모드에서 줄인 값을 넘김(없으면 SMOKE) */
  smokeConfig?: SmokeConfig;
}

export default function Player({
  followRef,
  onOutsideChange,
  onHintChange,
  debugRef,
  smokeConfig,
}: Props) {
  const hm = useHeightmap();
  const world = useMemo(() => ({ heightmap: hm }), [hm]);
  const readInput = useMoveInput();
  useGestureKeys();
  useInteractKey();
  const camera = useThree((s) => s.camera);

  const [spawn] = useState(() => createPlayerState(world, SPAWN.x, SPAWN.z));
  const cur = useRef(spawn);
  const prev = useRef(spawn);
  const acc = useRef(0);
  const outside = useRef(false);
  const inLibrary = useRef(false);
  const sit = useRef<SitState | null>(null);
  const hint = useRef<MessageKey | null>(null);

  // 착지 클립 길이. glb가 없으면 0(착지 동작 없음)
  const astronaut = use(loadModel("astronaut"));
  const landDuration =
    astronaut?.animations.find((c) => c.name === "land")?.duration ?? 0;
  const landLeft = useRef(0);
  // 뛰듯 걷기 걸음 진행 시간 (s). 멈추면 0부터
  const hopPhase = useRef(0);
  const gesture = useRef<{ name: GestureName; left: number } | null>(null);
  const anim = useRef<AnimRequest>({ name: "idle", seq: 0, once: false });
  const opacity = useRef(1);

  const body = useRef<Group>(null);
  const facing = useRef<Group>(null);
  const shadow = useRef<Mesh>(null);
  const gauge = useRef<Group>(null);
  const fill = useRef<Mesh>(null);

  // 버퍼는 한 번만 할당. 다른 플레이어도 같은 걸 만들어 자기 상태로 update하면 됨
  const smoke = useMemo(() => createJetpackSmoke(smokeConfig), [smokeConfig]);
  useEffect(() => () => smoke.dispose(), [smoke]);
  // 발자국·착지 먼지(G9-29). 실외 달 표면에서만
  const footprints = useMemo(() => createFootprints(), []);
  const dust = useMemo(() => createLandingDust(), []);
  useEffect(
    () => () => {
      footprints.dispose();
      dust.dispose();
    },
    [footprints, dust],
  );
  // 다음 걸음에 찍을 발(1 = 왼발, -1 = 오른발)
  const nextFoot = useRef<1 | -1>(1);

  useFrame((state, delta) => {
    // 고정 60Hz로 계산하고 그 사이는 보간. 탭이 멈췄다 돌아오면 한 번에 몰아 돌리지 않게 상한
    acc.current = Math.min(acc.current + delta, 0.25);
    // 한 프레임에 틱이 여러 번 돌아도 착지·이륙을 틱마다 확인해서 놓치지 않음
    let event = false;
    let moving = false;
    let active = false; // 이동·점프·하강 키. 제스처 해제용
    // E: 앉아 있으면 일어서기, 아니면 가까운 빈 자리에 앉기(지상에서만)
    const interact = takeInteract();
    // 틱이 없는 프레임에도 입력을 잃지 않게 상태에 남김
    if (interact && sit.current) sit.current = { ...sit.current, leave: true };
    else if (interact) {
      const s = cur.current;
      const seat =
        s.grounded && s.moveState === "ground"
          ? nearestSeat(s.x, s.y, s.z)
          : null;
      if (seat) {
        sit.current = startSit(
          seat,
          s.x,
          s.y,
          s.z,
          facing.current?.rotation.y ?? 0,
        );
        gesture.current = null;
        landLeft.current = 0;
        event = true;
      }
    }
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
      if (sit.current) {
        // 앉은 동안 이동·점프는 위치를 바꾸지 않고 일어서기 입력으로만 씀
        const st = sit.current;
        const next = sitStep(st, moving || input.jump, DT);
        const s = cur.current;
        // 스페이스를 누른 채 일어서도 점프로 치지 않게 누른 시간은 계속 셈
        const held = input.jump ? s.jumpHeld + DT : 0;
        const p = next
          ? sitPose(next)
          : { x: st.seat.standX, y: st.from.y, z: st.seat.standZ };
        cur.current = {
          ...s,
          x: p.x,
          y: p.y,
          z: p.z,
          vx: 0,
          vy: 0,
          vz: 0,
          grounded: true,
          hopping: false,
          moveState: "ground",
          descendReason: null,
          jumpHeld: held,
        };
        if (next?.phase !== st.phase) event = true;
        sit.current = next;
      } else {
        cur.current = step(cur.current, input, DT, world);
        const s = cur.current;
        const foot = footEvent(prev.current, s);
        if (foot && onRegolith(hm, s.x, s.y, s.z)) {
          // 발끝은 이동 방향, 서 있으면 캐릭터가 보는 방향
          const yaw =
            Math.hypot(s.vx, s.vz) > 0.1
              ? Math.atan2(s.vx, s.vz)
              : (facing.current?.rotation.y ?? 0);
          if (foot === "land") {
            footprints.add(hm, s.x, s.z, yaw, 1);
            footprints.add(hm, s.x, s.z, yaw, -1);
            dust.burst(s.x, getGroundHeight(hm, s.x, s.z), s.z);
          } else {
            footprints.add(hm, s.x, s.z, yaw, nextFoot.current);
            nextFoot.current = nextFoot.current === 1 ? -1 : 1;
          }
        }
      }
      acc.current -= DT;
      // 뛰듯 걷기 걸음은 이륙·착지로 치지 않음
      const onGround = (t: PlayerState) => t.grounded || t.hopping;
      if (onGround(prev.current) !== onGround(cur.current)) {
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
    // 걸을 때 모델만 붕붕 뜸(물리 위치·카메라는 땅 기준)
    const hSpeed = Math.hypot(s.vx, s.vz);
    const walking =
      !physics.WALK_HOP_PHYSICS && s.grounded && !sit.current && hSpeed > 0.05;
    hopPhase.current = walking ? hopPhase.current + delta : 0;
    const hop = walking ? walkHop(hopPhase.current, hSpeed) : 0;
    body.current?.position.set(x, y + hop, z);
    followRef.current.set(x, y, z);
    // 카메라가 벽에 막혀 가까이 붙으면 반투명(헬멧이 화면을 가리지 않게)
    opacity.current = cameraFadeOpacity(
      camera.position.distanceTo(
        tagPos.set(x, y + cameraSettings.TARGET_HEIGHT, z),
      ),
    );

    // 앉기 중에는 자리 방향, 아니면 이동 방향(모델은 +Z를 봄)으로 짧은 쪽으로 부드럽게 회전
    if (facing.current && sit.current) {
      facing.current.rotation.y = sitPose(sit.current).rotationY;
    } else if (facing.current && Math.hypot(s.vx, s.vz) > 0.1) {
      const target = Math.atan2(s.vx, s.vz);
      const r = facing.current.rotation;
      const diff = Math.atan2(Math.sin(target - r.y), Math.cos(target - r.y));
      r.y += diff * (1 - Math.exp(-TURN_RATE * delta));
    }

    myPose.x = x;
    myPose.z = z;
    myPose.yaw = facing.current?.rotation.y ?? 0;

    // 제트팩 연기: 상승 중에만 새로 뿜음. 위치·방향을 정한 뒤라 이번 프레임에 그려질 노즐 자리에서 나옴
    // (Model은 자식이라 useFrame이 먼저 돌아 이번 프레임 애니메이션 자세도 이미 적용돼 있음)
    smoke.update(delta, s.moveState, facing.current);
    footprints.update(delta);
    dust.update(delta);

    // 착지 중에 이동 키를 누르면 착지 동작을 끊고 걷기로
    if (moving && cur.current.grounded) landLeft.current = 0;
    // 제스처: 지상에서만 시작, 시간이 다 되거나 움직이면 해제(대기·이동으로 섞여 돌아감)
    const g = takeGesture();
    if (g && s.grounded && !sit.current) {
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
    const name = pickAnim(
      s,
      landLeft.current,
      gesture.current?.name ?? null,
      sit.current ? sitAnim(sit.current) : null,
    );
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
      shadow.current.visible = !s.grounded && !s.hopping;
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

    const nextHint: MessageKey | null =
      !sit.current && s.grounded && nearestSeat(s.x, s.y, s.z)
        ? "sitHint"
        : null;
    if (nextHint !== hint.current) {
      hint.current = nextHint;
      onHintChange(nextHint);
    }

    // 머리 위 닉네임·말풍선: 화면 좌표로 옮김. 카메라 뒤면 숨김
    const tag = anchors.get("me");
    if (tag) {
      tagPos.set(x, y + physics.BODY_HEIGHT, z).project(camera);
      const { width, height } = state.size;
      tag.style.visibility = tagPos.z < 1 ? "visible" : "hidden";
      tag.style.transform = `translate(${((tagPos.x + 1) / 2) * width}px, ${((1 - tagPos.y) / 2) * height - TAG_GAP_PX}px) translate(-50%, -100%)`;
    }

    // 열람실에 들어가면 자동 집중. focus-music.md '집중 기록'
    const libNow =
      Math.hypot(s.x - LIBRARY.x, s.z - LIBRARY.z) < LIBRARY.radius;
    if (libNow !== inLibrary.current) {
      inLibrary.current = libNow;
      setInLibrary(libNow);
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
        `seat   ${sit.current ? `${sit.current.seat.id} ${sit.current.phase}` : "-"}`,
      ].join("\n");
    }
  });

  return (
    <>
      <group ref={body}>
        <group ref={facing}>
          <Model name="astronaut" animation={anim} opacity={opacity} />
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
      {/* 연기는 월드 좌표. 캐릭터 그룹 밖에 둬서 태어난 뒤에는 캐릭터를 따라가지 않음 */}
      <primitive object={smoke.mesh} />
      <primitive object={footprints.mesh} />
      <primitive object={dust.mesh} />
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
