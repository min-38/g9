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
} from "three";
import { rayDistance } from "@g9/shared";

/** 카메라가 이보다 멀면 조명·빔·애니메이션을 끔, 이보다 가까우면 켬 (m). 켜고 끌 때 셰이더를 다시 만들므로 간격을 둠. 문서에 값 없음 */
const OFF_DISTANCE = 50;
const ON_DISTANCE = 40;
/** 빔 밝기(0~1). 조명 쪽이 가장 밝고 끝으로 갈수록 사라짐. 문서에 값 없음 */
const BEAM_OPACITY = 0.12;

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

  let on = true;
  return {
    /** 카메라 거리로 켜고 끔. 켜져 있으면 true */
    update(camera: Camera): boolean {
      object.getWorldPosition(center);
      const d = camera.position.distanceTo(center);
      if (on ? d > OFF_DISTANCE : d < ON_DISTANCE) {
        on = !on;
        for (const b of beams) b.spot.visible = on;
      }
      return on;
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
