// 태양 원반과 빛 번짐. 출처: docs/concept/world.md '하늘' (대기가 없어 하늘은 검고 원반은 또렷함)
import {
  AdditiveBlending,
  Group,
  Mesh,
  PlaneGeometry,
  ShaderMaterial,
  SphereGeometry,
  Vector3,
  type Camera,
} from "three";

const DEG = Math.PI / 180;
/** 하늘 구 반지름 (m). 별(1500)보다 안쪽, 지구(1200)보다 바깥 */
const DISTANCE = 1400;
/** 원반 시반경. 실제 0.27°의 약 1.5배: 실제 크기면 화면에서 10px 남짓이라 지구(연출용 3배)에 비해 너무 작음 */
const DISC_DEG = 0.4;
/** 빛 번짐 판 전체 폭 (°) */
const GLARE_DEG = 24;
/** 주연 감광 계수 (가시광 근사). I = 1 - u(1 - μ) */
const LIMB_U = 0.6;
/** 태양을 정면으로 볼 때 번짐을 키우는 범위 (°)와 배율 */
const LOOK_DEG = 25;
const LOOK_BOOST = 1.2;

const discShader = {
  vertexShader: `
    varying float vMu;
    void main() {
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vec3 n = normalize(mat3(modelMatrix) * normal);
      vMu = max(dot(n, normalize(cameraPosition - wp.xyz)), 0.0);
      gl_Position = projectionMatrix * viewMatrix * wp;
    }`,
  fragmentShader: `
    uniform float limb;
    varying float vMu;
    void main() {
      float i = 1.0 - limb * (1.0 - vMu);
      // 과노출 흰 원반. 가장자리 얇은 띠만 옅은 호박색으로 감광 (대기가 없어 해돋이·해넘이에도 붉어지지 않음)
      vec3 amber = vec3(1.0, 0.8, 0.5);
      vec3 c = mix(amber * mix(0.75, 1.0, i), vec3(1.0), smoothstep(0.08, 0.3, vMu));
      gl_FragColor = vec4(c, 1.0);
    }`,
};

const glareShader = {
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv * 2.0 - 1.0;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }`,
  fragmentShader: `
    uniform float strength;
    uniform float disc;
    varying vec2 vUv;
    void main() {
      float r = length(vUv);
      // 원반 바로 바깥의 밝은 테두리 + 넓고 옅은 호박색 광륜
      float x = max(r - disc, 0.0);
      float core = exp(-x / 0.012);
      float halo = exp(-x / 0.08) * 0.35 + exp(-x / 0.3) * 0.12;
      float g = (core * 0.6 + halo) * (1.0 - smoothstep(0.85, 1.0, r));
      vec3 c = mix(vec3(1.0, 0.78, 0.5), vec3(1.0, 0.95, 0.88), core);
      gl_FragColor = vec4(c * g * strength, 1.0);
    }`,
};

export function createSun() {
  const group = new Group();
  const discMat = new ShaderMaterial({
    ...discShader,
    uniforms: { limb: { value: LIMB_U } },
    toneMapped: false,
  });
  const disc = new Mesh(
    new SphereGeometry(DISTANCE * Math.tan(DISC_DEG * DEG), 24, 12),
    discMat,
  );
  const glareSize = 2 * DISTANCE * Math.tan((GLARE_DEG / 2) * DEG);
  const glareMat = new ShaderMaterial({
    ...glareShader,
    uniforms: {
      strength: { value: 1 },
      disc: { value: (2 * DISC_DEG) / GLARE_DEG },
    },
    blending: AdditiveBlending,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
  });
  const glare = new Mesh(new PlaneGeometry(glareSize, glareSize), glareMat);
  glare.renderOrder = 1;
  group.add(disc, glare);
  const view = new Vector3();
  const cosLook = Math.cos(LOOK_DEG * DEG);

  return {
    group,
    /** 매 프레임: 원반 위치, 번짐을 카메라 쪽으로 돌리고 세기 조절 */
    update(dir: Vector3, up: number, camera: Camera) {
      group.visible = up > 0;
      if (!group.visible) return;
      disc.position.copy(dir).multiplyScalar(DISTANCE);
      glare.position.copy(disc.position);
      glare.quaternion.copy(camera.quaternion);
      camera.getWorldDirection(view);
      const look = Math.max(0, (view.dot(dir) - cosLook) / (1 - cosLook));
      glareMat.uniforms.strength.value = up * (1 + LOOK_BOOST * look * look);
    },
    dispose() {
      disc.geometry.dispose();
      glare.geometry.dispose();
      discMat.dispose();
      glareMat.dispose();
    },
  };
}
