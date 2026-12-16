// 실제 별(예일 밝은 별 목록, 9096개)과 은하수. 출처: docs/concept/world.md '하늘'
// 별 자료 public/sky/stars.bin은 scripts/gen-stars.ts가 만듦. 별마다 Float32 [x, y, z(J2000), V 등급, B-V]
import {
  AdditiveBlending,
  BackSide,
  BufferAttribute,
  BufferGeometry,
  Group,
  Matrix4,
  Mesh,
  Points,
  ShaderMaterial,
  SphereGeometry,
  Vector3,
} from "three";
import type { Frame } from "@g9/shared";

const STARS = "/sky/stars.bin";
/** 별 구 반지름 (m). 태양(1400)·지구(1200)보다 바깥, 카메라 far(2000) 안 */
const STAR_DISTANCE = 1500;
const MILKY_DISTANCE = 1600;
/** 태양 둘레에서 별을 가리는 범위 (°): 안쪽은 다 가리고 바깥쪽까지 서서히 */
const GLARE_IN_DEG = 4;
const GLARE_OUT_DEG = 12;
const DEG = Math.PI / 180;

/** B-V 색지수 → 대략의 RGB (Ballesteros 색온도 → 흑체 근사) */
export function starColor(bv: number): [number, number, number] {
  const t = 4600 * (1 / (0.92 * bv + 1.7) + 1 / (0.92 * bv + 0.62));
  const k = t / 100;
  const r = k <= 66 ? 255 : 329.7 * Math.pow(k - 60, -0.1332);
  const g =
    k <= 66 ? 99.47 * Math.log(k) - 161.12 : 288.12 * Math.pow(k - 60, -0.0755);
  const b = k >= 66 ? 255 : k <= 19 ? 0 : 138.52 * Math.log(k - 10) - 305.04;
  const c = (v: number) => Math.min(1, Math.max(0, v / 255));
  // 너무 진하지 않게 흰색 쪽으로 당김
  return [c(r), c(g), c(b)].map((v) => 0.3 + 0.7 * v) as [
    number,
    number,
    number,
  ];
}

const starShader = {
  vertexShader: `
    attribute float mag;
    attribute vec3 color;
    uniform float pixelRatio;
    uniform vec3 sunDir;
    uniform float sunUp;
    uniform vec2 glare;
    varying vec3 vColor;
    void main() {
      vec4 wp = modelMatrix * vec4(position, 1.0);
      // 등급: 밝을수록 크고 진하게 (6.5등급 1.4px, 시리우스 약 6px)
      float size = clamp(5.0 - 0.6 * mag, 1.4, 6.0);
      float bright = clamp(0.3 + 0.7 * pow(10.0, -0.15 * (mag - 1.0)), 0.3, 1.0);
      float c = dot(normalize(wp.xyz), sunDir);
      bright *= 1.0 - sunUp * smoothstep(glare.y, glare.x, c);
      vColor = color * bright;
      gl_PointSize = size * pixelRatio;
      gl_Position = projectionMatrix * viewMatrix * wp;
    }`,
  fragmentShader: `
    varying vec3 vColor;
    void main() {
      float a = smoothstep(0.5, 0.2, length(gl_PointCoord - 0.5));
      gl_FragColor = vec4(vColor * a, 1.0);
    }`,
};

// 은하수: 은하 좌표 위도 b 둘레의 옅은 띠. 은하 중심 쪽이 두껍고 밝음, 잡음으로 얼룩, 중심부 암흑대
const milkyShader = {
  vertexShader: `
    varying vec3 vDir;
    void main() {
      vDir = position;
      gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0);
    }`,
  fragmentShader: `
    uniform float strength;
    varying vec3 vDir;
    // J2000 적도 → 은하 좌표
    const mat3 EQ2GAL = mat3(
      -0.0548755604, 0.4941094279, -0.8676661490,
      -0.8734370902, -0.4448296300, -0.1980763734,
      -0.4838350155, 0.7469822445, 0.4559837762);
    float hash(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
    float noise(vec3 p) {
      vec3 i = floor(p); vec3 f = fract(p); f = f * f * (3.0 - 2.0 * f);
      return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
                 mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
    }
    float fbm(vec3 p) { return 0.5 * noise(p) + 0.25 * noise(p * 2.1) + 0.125 * noise(p * 4.3) + 0.0625 * noise(p * 8.7); }
    void main() {
      vec3 g = EQ2GAL * normalize(vDir);
      float b = asin(clamp(g.z, -1.0, 1.0));
      float l = atan(g.y, g.x);
      float bulge = exp(-l * l / 0.5);
      float w = 0.1 + 0.12 * bulge;
      float band = exp(-b * b / (w * w)) * (0.45 + 0.55 * bulge);
      float core = exp(-(l * l + b * b * 4.0) / 0.06) * 0.6;
      float n = fbm(g * 6.0);
      float rift = 1.0 - 0.55 * exp(-pow((b - 0.015) / 0.03, 2.0)) * smoothstep(1.2, 0.2, abs(l + 0.3));
      float i = (band * (0.4 + 0.9 * n) + core) * rift;
      gl_FragColor = vec4(vec3(0.78, 0.8, 0.9) * i * strength, 1.0);
    }`,
};

export function createStars(pixelRatio: number) {
  const group = new Group();
  group.matrixAutoUpdate = false;
  const sunDir = { value: new Vector3(0, -1, 0) };
  const sunUp = { value: 0 };
  const starMat = new ShaderMaterial({
    ...starShader,
    uniforms: {
      pixelRatio: { value: pixelRatio },
      sunDir,
      sunUp,
      glare: {
        value: [Math.cos(GLARE_IN_DEG * DEG), Math.cos(GLARE_OUT_DEG * DEG)],
      },
    },
    blending: AdditiveBlending,
    transparent: true,
    depthWrite: false,
  });
  const geo = new BufferGeometry();
  const points = new Points(geo, starMat);
  points.frustumCulled = false;
  const milkyMat = new ShaderMaterial({
    ...milkyShader,
    uniforms: { strength: { value: 0.07 } },
    side: BackSide,
    depthWrite: false,
  });
  const milky = new Mesh(new SphereGeometry(MILKY_DISTANCE, 64, 32), milkyMat);
  milky.renderOrder = -1;
  group.add(milky, points);

  let alive = true;
  /** 별 목록을 받아 채움. 요청은 effect에서 시작(G9-62) */
  const load = () =>
    fetch(STARS)
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(r.status)))
      .then((buf) => {
        if (!alive) return;
        const f = new Float32Array(buf);
        const n = f.length / 5;
        const pos = new Float32Array(n * 3);
        const mag = new Float32Array(n);
        const col = new Float32Array(n * 3);
        for (let i = 0; i < n; i++) {
          pos[i * 3] = f[i * 5] * STAR_DISTANCE;
          pos[i * 3 + 1] = f[i * 5 + 1] * STAR_DISTANCE;
          pos[i * 3 + 2] = f[i * 5 + 2] * STAR_DISTANCE;
          mag[i] = f[i * 5 + 3];
          col.set(starColor(f[i * 5 + 4]), i * 3);
        }
        geo.setAttribute("position", new BufferAttribute(pos, 3));
        geo.setAttribute("mag", new BufferAttribute(mag, 1));
        geo.setAttribute("color", new BufferAttribute(col, 3));
      })
      .catch(() => {});

  const m = new Matrix4();
  const ax = [new Vector3(), new Vector3(), new Vector3()];
  return {
    group,
    load,
    /** J2000 축(celestialFrame)으로 돌리고, 태양 근처 별은 눈부심으로 가림 */
    update(f: Frame, sun: Vector3, up: number) {
      ax[0].set(f.x.x, f.x.y, f.x.z);
      ax[1].set(f.y.x, f.y.y, f.y.z);
      ax[2].set(f.z.x, f.z.y, f.z.z);
      group.matrix.copy(m.makeBasis(ax[0], ax[1], ax[2]));
      group.matrixWorldNeedsUpdate = true;
      sunDir.value.copy(sun);
      sunUp.value = up;
    },
    dispose() {
      alive = false;
      geo.dispose();
      starMat.dispose();
      milky.geometry.dispose();
      milkyMat.dispose();
    },
  };
}
