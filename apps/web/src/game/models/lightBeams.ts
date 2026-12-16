import {
  AdditiveBlending,
  Color,
  ConeGeometry,
  DoubleSide,
  Mesh,
  Object3D,
  ShaderMaterial,
  Vector3,
  type Camera,
  type SpotLight,
  type WebGLRenderer,
} from "three";
import { insideClub, rayDistance } from "@g9/shared";

/** 카메라가 이보다 멀면 빔·조명 애니메이션을 끔, 이보다 가까우면 켬 (m). 경계에서 깜빡이지 않게 간격을 둠. 문서에 값 없음 */
const OFF_DISTANCE = 50;
const ON_DISTANCE = 40;
/** 빔 밝기(0~1). 조명 쪽이 가장 밝고 끝으로 갈수록 사라짐. 문서에 값 없음 */
const BEAM_OPACITY = 0.12;
/** 실제로 비추는 스포트라이트: 트러스 가운데, 왼쪽·오른쪽 타워 위, 무대 왼쪽. 나머지 9개는 빔만 보임(G9-64) */
const LIT_SPOTS = new Set([
  "club_fixture_04_spot",
  "club_fixture_08_spot",
  "club_fixture_10_spot",
  "club_fixture_12_spot",
]);

// 꼭짓점이 원점, 밑면이 -Z 쪽 1m. 반지름은 빔마다 scale로 맞춤
const cone = new ConeGeometry(1, 1, 24, 1, true)
  .translate(0, -0.5, 0)
  .rotateX(Math.PI / 2);

const vertexShader = `
varying float vFade;
void main() {
  vFade = uv.y; // 꼭짓점 1, 밑면 0
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;
const fragmentShader = `
uniform vec3 color;
uniform float opacity;
varying float vFade;
void main() {
  gl_FragColor = vec4(color * opacity * vFade, 1.0);
}`;

const origin = new Vector3();
const dir = new Vector3();
const center = new Vector3();
const local = new Vector3();

/**
 * 모델 속 스포트라이트마다 엷은 공중 빔을 붙임. 빔은 라이트의 자식이라 헤드와 함께 돌고,
 * 원점·방향(로컬 -Z)·색·바깥 원뿔각은 라이트에서 읽음. 길이는 공유 충돌의 벽·바닥·천장까지.
 * 스포트라이트가 없으면 null
 */
export function attachLightBeams(object: Object3D) {
  const spots: SpotLight[] = [];
  object.traverse((o) => {
    if ((o as SpotLight).isSpotLight) spots.push(o as SpotLight);
  });
  if (!spots.length) return null;

  const beams = spots.map((spot) => {
    // SkeletonUtils.clone은 target을 복제만 하고 장면에 붙이지 않아 방향이 갱신되지 않음. 로컬 -Z 1m에 다시 붙임
    spot.target.position.set(0, 0, -1);
    spot.add(spot.target);
    const mesh = new Mesh(
      cone,
      new ShaderMaterial({
        uniforms: {
          color: { value: new Color().copy(spot.color) },
          opacity: { value: BEAM_OPACITY },
        },
        vertexShader,
        fragmentShader,
        transparent: true,
        blending: AdditiveBlending,
        depthWrite: false,
        side: DoubleSide,
      }),
    );
    mesh.userData.radius = Math.tan(spot.angle);
    mesh.frustumCulled = false; // 길이를 scale로 바꿔서 경계 구가 맞지 않음
    spot.add(mesh);
    return { spot, mesh, max: spot.distance || 13 };
  });

  // 실제 조명은 조명을 받는 모든 픽셀이 조명 수만큼 계산해 비쌈(G9-56). 4개만 남기고(G9-64) 카메라가 실내에 있을 때만 켬.
  // visible 대신 layers로 끔: 자식인 빔 메시는 계속 보이고, 조명 수가 바뀐 셰이더는 재질마다 캐시됨
  const lights = spots.filter((s) => LIT_SPOTS.has(s.name));
  for (const s of spots) if (!LIT_SPOTS.has(s.name)) s.layers.disableAll();
  let lit = true;
  const setLit = (v: boolean) => {
    if (v === lit) return;
    lit = v;
    for (const s of lights) {
      if (v) s.layers.enableAll();
      else s.layers.disableAll();
    }
  };

  let on = true;
  return {
    /** 카메라 거리로 빔을 켜고 끄고, 카메라가 실내면 실제 조명을 켬. 빔이 켜져 있으면 true */
    update(camera: Camera): boolean {
      object.getWorldPosition(center);
      const d = camera.position.distanceTo(center);
      if (on ? d > OFF_DISTANCE : d < ON_DISTANCE) {
        on = !on;
        for (const b of beams) b.mesh.visible = on;
      }
      object.worldToLocal(local.copy(camera.position));
      setLit(on && insideClub(local.x, local.y, local.z));
      return on;
    },
    /** 조명을 켠 셰이더와 끈 셰이더를 미리 만들어 처음 드나들 때 멈추지 않게 함. compile은 동기로 프로그램을 만든 뒤 상태를 되돌림 */
    precompile(renderer: WebGLRenderer, scene: Object3D, camera: Camera) {
      const was = lit;
      setLit(!was);
      const done = renderer.compileAsync(scene, camera);
      setLit(was);
      return done;
    },
    /** 빔 길이를 지금 헤드 방향으로 다시 잼. 조명 애니메이션을 돌린 뒤 부름 */
    fit() {
      for (const b of beams) {
        b.spot.getWorldPosition(origin);
        dir.set(0, 0, -1).transformDirection(b.spot.matrixWorld);
        const len = rayDistance(
          origin.x,
          origin.y,
          origin.z,
          dir.x,
          dir.y,
          dir.z,
          b.max,
        );
        const r = b.mesh.userData.radius * len;
        b.mesh.scale.set(r, r, len);
      }
    },
  };
}
