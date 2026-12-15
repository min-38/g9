// 하늘의 지구: 낮 지표, 밤 도시 불빛, 대기 테두리, 실제 자전. 출처: docs/concept/world.md '하늘'
// 텍스처 public/sky/earth_*.jpg: Solar System Scope (CC BY 4.0, NASA 자료 기반). 출처 표기는 docs/tech/external-apis.md
import {
  Matrix4,
  Mesh,
  ShaderMaterial,
  SphereGeometry,
  Texture,
  TextureLoader,
  Vector3,
} from "three";
import type { Frame } from "@g9/shared";

const DAY_MAP = "/sky/earth_day.jpg";
const NIGHT_MAP = "/sky/earth_night.jpg";

const shader = {
  vertexShader: `
    varying vec3 vN;
    varying vec3 vView;
    varying vec2 vUv;
    void main() {
      vUv = uv;
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vN = normalize(mat3(modelMatrix) * normal);
      vView = normalize(cameraPosition - wp.xyz);
      gl_Position = projectionMatrix * viewMatrix * wp;
    }`,
  fragmentShader: `
    uniform vec3 sunDir;
    uniform sampler2D dayMap;
    uniform sampler2D nightMap;
    uniform float ready;
    varying vec3 vN;
    varying vec3 vView;
    varying vec2 vUv;
    void main() {
      vec3 n = normalize(vN);
      float d = dot(n, sunDir);
      float lit = smoothstep(-0.08, 0.12, d);
      vec3 day = mix(vec3(0.25, 0.5, 0.85), texture2D(dayMap, vUv).rgb, ready);
      vec3 night = texture2D(nightMap, vUv).rgb * ready;
      // 밝은 도시만 작은 호박색 점으로 살리고 바탕은 어둡게
      float city = max(night.r, night.g);
      vec3 lights = vec3(1.0, 0.68, 0.32) * city * smoothstep(0.18, 0.6, city) * 2.6;
      vec3 base = mix(vec3(0.01, 0.015, 0.04) + lights, day * (0.35 + 0.75 * max(d, 0.0)), lit);
      // 얇은 푸른 대기 테두리: 밤 쪽에도 남겨 어두운 면의 윤곽이 보이게
      float rim = pow(1.0 - max(dot(n, normalize(vView)), 0.0), 6.0);
      vec3 atmo = vec3(0.3, 0.55, 1.0) * rim * (0.35 + 0.8 * smoothstep(-0.25, 0.3, d));
      gl_FragColor = vec4(base + atmo, 1.0);
    }`,
};

export function createEarth(radius: number) {
  const mat = new ShaderMaterial({
    ...shader,
    uniforms: {
      sunDir: { value: new Vector3(0, 1, 0) },
      dayMap: { value: new Texture() },
      nightMap: { value: new Texture() },
      ready: { value: 0 },
    },
  });
  const mesh = new Mesh(new SphereGeometry(radius, 64, 32), mat);
  const loader = new TextureLoader();
  let alive = true;
  // 둘 다 받으면 켬. 실패하면 예전 단색 위상으로 남음
  Promise.all([loader.loadAsync(DAY_MAP), loader.loadAsync(NIGHT_MAP)])
    .then(([day, night]) => {
      if (!alive) return day.dispose(), night.dispose();
      mat.uniforms.dayMap.value = day;
      mat.uniforms.nightMap.value = night;
      mat.uniforms.ready.value = 1;
    })
    .catch(() => {});
  const m = new Matrix4();
  const ax = [new Vector3(), new Vector3(), new Vector3()];

  return {
    mesh,
    /** 지구 고정 좌표 축(earthFrame)으로 돌림. 구 텍스처의 u=0.5가 경도 0°, 위가 북극 */
    update(sunDir: Vector3, f: Frame) {
      mat.uniforms.sunDir.value.copy(sunDir);
      ax[0].set(f.x.x, f.x.y, f.x.z);
      ax[1].set(f.z.x, f.z.y, f.z.z);
      ax[2].set(-f.y.x, -f.y.y, -f.y.z);
      mesh.quaternion.setFromRotationMatrix(m.makeBasis(ax[0], ax[1], ax[2]));
    },
    dispose() {
      alive = false;
      mesh.geometry.dispose();
      mat.uniforms.dayMap.value.dispose();
      mat.uniforms.nightMap.value.dispose();
      mat.dispose();
    },
  };
}
