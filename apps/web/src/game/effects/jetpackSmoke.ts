import {
  Color,
  DynamicDrawUsage,
  IcosahedronGeometry,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  ShaderMaterial,
  Vector3,
  type Bone,
  type Object3D,
} from "three";
import {
  JETPACK_NOZZLE,
  SMOKE,
  createSmokePool,
  smokeAlive,
  smokeLook,
  updateSmoke,
  type MoveState,
  type SmokeConfig,
  type SmokeNozzle,
  type SmokePool,
} from "@g9/shared";

/** 옅은 회백색. art.md 흰·연회색 계열. 문서에 값 없음 */
const COLOR = "#e6e4df";

// 반지름 1 구. 입자마다 instanceMatrix 크기로 맞춤
const sphere = new IcosahedronGeometry(1, 1);

const vertexShader = `
attribute float aAlpha;
varying float vAlpha;
varying float vFacing;
varying float vUp;
void main() {
  vAlpha = aAlpha;
  vec3 n = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
  vUp = n.y;
  vFacing = abs(normalize(mat3(viewMatrix) * n).z);
  gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
}`;
// 가장자리로 갈수록 투명하게 해서 구 윤곽 대신 둥근 뭉게 모양. 위쪽을 조금 밝게
const fragmentShader = `
uniform vec3 color;
varying float vAlpha;
varying float vFacing;
varying float vUp;
void main() {
  float soft = smoothstep(0.0, 0.75, vFacing);
  gl_FragColor = vec4(color * (0.86 + 0.14 * vUp), vAlpha * soft);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

// 모든 연기가 같이 씀. 깊이 테스트는 켜서 벽·바닥 뒤 연기는 가려지고, 깊이 쓰기는 꺼서 입자끼리 가리지 않음
const material = new ShaderMaterial({
  uniforms: { color: { value: new Color(COLOR) } },
  vertexShader,
  fragmentShader,
  transparent: true,
  depthWrite: false,
});

/** 입자 버퍼 크기만큼의 뭉게 입자 메시. 월드 좌표에 그대로 둠. 착지 먼지(landingDust.ts)도 같이 씀 */
export function createPuffMesh(capacity: number, color = COLOR) {
  const geometry = sphere.clone();
  const alpha = new InstancedBufferAttribute(
    new Float32Array(capacity),
    1,
  ).setUsage(DynamicDrawUsage);
  geometry.setAttribute("aAlpha", alpha);
  const mat = color === COLOR ? material : material.clone(); // clone은 uniforms도 복사
  if (mat !== material) mat.uniforms.color!.value.set(color);
  const mesh = new InstancedMesh(geometry, mat, capacity);
  mesh.instanceMatrix.setUsage(DynamicDrawUsage);
  mesh.count = 0;
  mesh.frustumCulled = false; // 입자가 계속 움직여 경계 구가 맞지 않음
  return {
    mesh,
    /** 살아 있는 입자만 앞에서부터 채워 그림 */
    /** flatten: 세로 크기 배율(1 = 구). 낮게 깔리는 먼지는 납작하게 */
    draw(pool: SmokePool, cfg: SmokeConfig, flatten = 1) {
      let n = 0;
      for (let i = 0; i < pool.capacity; i++) {
        if (!smokeAlive(pool, i)) continue;
        const { size, opacity } = smokeLook(
          pool.age[i]!,
          pool.life[i]!,
          cfg,
          look,
        );
        const p = i * 3;
        matrix
          .makeScale(size, size * flatten, size)
          .setPosition(pool.pos[p]!, pool.pos[p + 1]!, pool.pos[p + 2]!);
        mesh.setMatrixAt(n, matrix);
        alpha.setX(n, opacity);
        n++;
      }
      mesh.count = n;
      if (n) {
        mesh.instanceMatrix.needsUpdate = true;
        alpha.needsUpdate = true;
      }
    },
    dispose() {
      geometry.dispose();
      if (mat !== material) mat.dispose();
      mesh.dispose();
    },
  };
}

/** 노즐이 붙는 노드와 그 노드 기준 +X 노즐 위치 */
interface NozzleAnchor {
  root: Object3D;
  node: Object3D;
  offset: readonly [number, number, number];
}

/** 캐릭터 루트 아래에서 chest 뼈를 찾음. 없으면(임시 모델) 캐릭터 루트 기준 위치 */
function findAnchor(root: Object3D): NozzleAnchor {
  const bone = root.getObjectByName(JETPACK_NOZZLE.bone);
  return bone && (bone as Bone).isBone
    ? { root, node: bone, offset: JETPACK_NOZZLE.chest }
    : { root, node: root, offset: JETPACK_NOZZLE.local };
}

const matrix = new Matrix4();
const look = { size: 0, opacity: 0 };

/**
 * 제트팩 양쪽 노즐 연기. mesh는 월드 좌표에 그대로 둠(캐릭터 그룹 밖, 장면 바로 아래).
 * 입자는 태어날 때 노즐의 월드 위치·방향을 복사하고 그 뒤로는 캐릭터와 무관하게 움직임.
 * 입자 수와 방출량은 cfg 하나로 정함(저사양은 capacity·rate를 낮춘 값을 넘김)
 */
export function createJetpackSmoke(cfg: SmokeConfig = SMOKE) {
  const pool = createSmokePool(cfg.capacity);
  const puffs = createPuffMesh(pool.capacity);
  const { mesh } = puffs;

  // +X 노즐, -X 노즐
  const sides = [1, -1] as const;
  const prev = sides.map(() => new Vector3());
  const nozzles: (SmokeNozzle & {
    from: Vector3 | null;
    to: Vector3;
    down: Vector3;
    out: Vector3;
  })[] = sides.map(() => ({
    from: null,
    to: new Vector3(),
    down: new Vector3(),
    out: new Vector3(),
  }));
  let anchor: NozzleAnchor | null = null;
  let hasPrev = false;

  return {
    mesh,
    /**
     * 매 프레임, 캐릭터 위치·회전과 애니메이션을 적용한 뒤에 부름.
     * state: 이동 상태. "ascend"일 때만 새로 뿜음. root: 캐릭터 원점 노드(모델이 +Z를 봄)
     */
    update(delta: number, state: MoveState, root: Object3D | null) {
      const active = state === "ascend" && !!root;
      // 루트가 바뀌면 지난 노즐 위치에서 보간하지 않음
      if (anchor && anchor.root !== root) {
        anchor = null;
        hasPrev = false;
      }
      if (!active) {
        // 분사가 꺼지면 노즐 계층을 읽지 않고, 다시 켜질 때 지난 위치에서 보간하지 않게 버림
        hasPrev = false;
        if (!mesh.count) {
          pool.carry = 0;
          return;
        }
      } else if (root) {
        // 임시 모델이면 나중에 glb 뼈가 붙을 수 있어 다시 찾음(노드 몇 개라 가벼움)
        if (!anchor || anchor.node === root) anchor = findAnchor(root);
        // 렌더링 직전에야 갱신되는 월드 행렬을 지금 값으로. 부모(캐릭터 위치·방향)부터 뼈까지
        anchor.node.updateWorldMatrix(true, false);
        const m = anchor.node.matrixWorld;
        const [ox, oy, oz] = anchor.offset;
        sides.forEach((side, k) => {
          const nz = nozzles[k];
          if (hasPrev) prev[k].copy(nz.to);
          nz.from = hasPrev ? prev[k] : null;
          nz.to.set(side * ox, oy, oz).applyMatrix4(m);
          nz.down.set(0, -1, 0).transformDirection(m);
          nz.out.set(side, 0, 0).transformDirection(m);
        });
      }
      const kept = updateSmoke(pool, delta, active, nozzles, cfg);
      hasPrev = kept && active;

      puffs.draw(pool, cfg);
    },
    dispose: puffs.dispose,
  };
}
