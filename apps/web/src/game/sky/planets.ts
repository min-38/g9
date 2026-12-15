// 행성: 실제 위치의 작은 빛점. 출처: docs/concept/world.md '하늘'
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  Points,
  ShaderMaterial,
  Vector3,
} from "three";
import { PLANETS, type PlanetView } from "@g9/shared";

/** 별(1500)보다 안쪽이라 별 위에 그려짐 */
const DISTANCE = 1450;
const COLOR = {
  mercury: "#cfc8bd",
  venus: "#fff6e2",
  mars: "#ffa070",
  jupiter: "#f4e2c4",
  saturn: "#ecd9a4",
} as const;
const DEG = Math.PI / 180;

const shader = {
  vertexShader: `
    attribute float mag;
    attribute vec3 color;
    uniform float pixelRatio;
    uniform vec3 sunDir;
    uniform float sunUp;
    varying vec3 vColor;
    void main() {
      // 작은 빛점: 금성 약 5.5px, 토성 약 3.7px
      float size = clamp(4.0 - 0.4 * mag, 2.5, 5.5);
      float c = dot(normalize(position), sunDir);
      // 태양 눈부심 안(4~12°)은 별처럼 가림
      float fade = 1.0 - sunUp * smoothstep(${Math.cos(12 * DEG).toFixed(6)}, ${Math.cos(4 * DEG).toFixed(6)}, c);
      vColor = color * fade;
      gl_PointSize = size * pixelRatio;
      gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0);
    }`,
  fragmentShader: `
    varying vec3 vColor;
    void main() {
      float a = smoothstep(0.5, 0.25, length(gl_PointCoord - 0.5));
      gl_FragColor = vec4(vColor * a, 1.0);
    }`,
};

export function createPlanets(pixelRatio: number) {
  const n = PLANETS.length;
  const pos = new BufferAttribute(new Float32Array(n * 3), 3);
  const mag = new BufferAttribute(new Float32Array(n), 1);
  const col = new Float32Array(n * 3);
  PLANETS.forEach((p, i) => new Color(COLOR[p]).toArray(col, i * 3));
  const geo = new BufferGeometry()
    .setAttribute("position", pos)
    .setAttribute("mag", mag)
    .setAttribute("color", new BufferAttribute(col, 3));
  const mat = new ShaderMaterial({
    ...shader,
    uniforms: {
      pixelRatio: { value: pixelRatio },
      sunDir: { value: new Vector3() },
      sunUp: { value: 0 },
    },
    blending: AdditiveBlending,
    transparent: true,
    depthWrite: false,
  });
  const points = new Points(geo, mat);
  points.frustumCulled = false;
  return {
    points,
    update(planets: PlanetView[], sun: Vector3, up: number) {
      planets.forEach((p, i) => {
        pos.setXYZ(
          i,
          p.dir.x * DISTANCE,
          p.dir.y * DISTANCE,
          p.dir.z * DISTANCE,
        );
        mag.setX(i, p.mag);
      });
      pos.needsUpdate = true;
      mag.needsUpdate = true;
      mat.uniforms.sunDir.value.copy(sun);
      mat.uniforms.sunUp.value = up;
    },
    dispose() {
      geo.dispose();
      mat.dispose();
    },
  };
}
