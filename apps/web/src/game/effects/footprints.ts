import {
  DynamicDrawUsage,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  PlaneGeometry,
  ShaderMaterial,
  Color,
  Vector3,
} from "three";
import {
  FOOTPRINT,
  addFootprint,
  createFootprintPool,
  footprintOpacity,
  stepFootprints,
  type Heightmap,
} from "@g9/shared";

/** 다져진 레골리스. 주변 지면보다 어두운 회색. 문서에 값 없음 */
const COLOR = "#2c2b29";

const vertexShader = `
attribute float aAlpha;
varying float vAlpha;
varying vec2 vUv;
void main() {
  vAlpha = aAlpha;
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
}`;
// 우주화 바닥 모양: 앞꿈치·뒤꿈치 타원 두 개에 가로 줄무늬 접지면. p.y = +1이 발끝
const fragmentShader = `
uniform vec3 color;
varying float vAlpha;
varying vec2 vUv;
float blob(vec2 p, vec2 c, vec2 r) {
  return 1.0 - smoothstep(0.8, 1.0, length((p - c) / r));
}
void main() {
  vec2 p = vec2(vUv.x * 2.0 - 1.0, 1.0 - vUv.y * 2.0);
  float shape = max(blob(p, vec2(0.0, 0.38), vec2(0.98, 0.62)),
                    blob(p, vec2(0.0, -0.56), vec2(0.82, 0.44)));
  float tread = step(0.5, fract(p.y * 5.0));
  float a = vAlpha * shape * (0.7 + 0.3 * tread);
  if (a < 0.003) discard;
  gl_FragColor = vec4(color, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

const matrix = new Matrix4();
const n = new Vector3();
const f = new Vector3();
const r = new Vector3();

/**
 * 발자국 데칼. 인스턴스 하나 = 버퍼 칸 하나(최대 FOOTPRINT.capacity개, 그리기 호출 1번).
 * 위치·방향은 찍을 때 한 번만 쓰고, 매 프레임은 불투명도만 갱신
 */
export function createFootprints(cfg = FOOTPRINT) {
  const pool = createFootprintPool(cfg.capacity);
  // 위를 보게 눕힌 판. uv.y = 0 쪽이 로컬 +Z(발끝)
  const geometry = new PlaneGeometry(cfg.width, cfg.length).rotateX(
    -Math.PI / 2,
  );
  const alpha = new InstancedBufferAttribute(
    new Float32Array(pool.capacity),
    1,
  ).setUsage(DynamicDrawUsage);
  geometry.setAttribute("aAlpha", alpha);
  const material = new ShaderMaterial({
    uniforms: { color: { value: new Color(COLOR) } },
    vertexShader,
    fragmentShader,
    transparent: true,
    depthWrite: false,
    // 지형 메시와 깊이가 겹쳐도 깜빡이지 않게 앞으로 당김
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const mesh = new InstancedMesh(geometry, material, pool.capacity);
  mesh.instanceMatrix.setUsage(DynamicDrawUsage);
  mesh.count = pool.capacity;
  mesh.frustumCulled = false; // 발자국이 맵 곳곳에 흩어져 경계 구가 맞지 않음
  matrix.makeScale(0, 0, 0);
  for (let i = 0; i < pool.capacity; i++) mesh.setMatrixAt(i, matrix);
  let alive = 0;

  return {
    mesh,
    /** 몸 중심 (x, z)에서 yaw 방향으로 side(1 = 왼발, -1 = 오른발) 발자국 하나 */
    add(hm: Heightmap, x: number, z: number, yaw: number, side: 1 | -1) {
      const i = addFootprint(pool, hm, x, z, yaw, side, cfg);
      // 지면 법선을 위(Y)로, 발끝 방향을 지면에 투영해 앞(Z)으로
      n.fromArray(pool.normal, i * 3);
      f.set(Math.sin(yaw), 0, Math.cos(yaw));
      f.addScaledVector(n, -f.dot(n)).normalize();
      r.crossVectors(n, f);
      matrix
        .makeBasis(r, n, f)
        .setPosition(
          pool.pos[i * 3]!,
          pool.pos[i * 3 + 1]!,
          pool.pos[i * 3 + 2]!,
        );
      mesh.setMatrixAt(i, matrix);
      mesh.instanceMatrix.needsUpdate = true;
      alive = pool.capacity;
    },
    update(delta: number) {
      if (!alive) return;
      stepFootprints(pool, delta);
      alive = 0;
      for (let i = 0; i < pool.capacity; i++) {
        const o = footprintOpacity(pool.age[i]!, cfg);
        alpha.setX(i, o);
        if (o > 0) alive++;
      }
      alpha.needsUpdate = true;
    },
    dispose() {
      geometry.dispose();
      material.dispose();
      mesh.dispose();
    },
  };
}
