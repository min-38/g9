import { BufferAttribute, BufferGeometry } from "three";
import { getGroundHeight, getGroundNormal, type Heightmap } from "@g9/shared";

const SKIRT_DEPTH = 2;

/**
 * 청크 하나의 지형 메시. (x0, z0)부터 size m 사각형을 step m 간격 격자로.
 * 해상도가 다른 이웃 청크 사이 틈은 가장자리를 아래로 내린 스커트로 가린다.
 * UV는 월드 (x, -z) m 그대로(위에서 볼 때 u 동쪽, v 북쪽). 청크·LOD가 달라도 질감이 이어진다.
 */
export function buildChunk(
  hm: Heightmap,
  x0: number,
  z0: number,
  size: number,
  step: number,
): BufferGeometry {
  const n = size / step + 1;
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const vertex = (x: number, z: number, drop: number) => {
    positions.push(x, getGroundHeight(hm, x, z) - drop, z);
    normals.push(...getGroundNormal(hm, x, z));
    uvs.push(x, -z);
    return positions.length / 3 - 1;
  };

  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) vertex(x0 + i * step, z0 + j * step, 0);
  for (let j = 0; j < n - 1; j++) {
    for (let i = 0; i < n - 1; i++) {
      const a = j * n + i;
      indices.push(a, a + n, a + 1, a + 1, a + n, a + n + 1);
    }
  }

  // 가장자리 네 변을 (위에서 볼 때) 시계 방향으로 돌며 스커트. 면은 청크 바깥을 향함
  const edge: number[] = [];
  for (let i = 0; i < n - 1; i++) edge.push(i);
  for (let j = 0; j < n - 1; j++) edge.push(j * n + n - 1);
  for (let i = n - 1; i > 0; i--) edge.push((n - 1) * n + i);
  for (let j = n - 1; j > 0; j--) edge.push(j * n);
  const dropped = edge.map((v) =>
    vertex(positions[v * 3]!, positions[v * 3 + 2]!, SKIRT_DEPTH),
  );
  for (let k = 0; k < edge.length; k++) {
    const a = edge[k]!;
    const b = edge[(k + 1) % edge.length]!;
    const da = dropped[k]!;
    const db = dropped[(k + 1) % edge.length]!;
    indices.push(a, b, da, b, db, da);
  }

  const geometry = new BufferGeometry();
  geometry.setAttribute(
    "position",
    new BufferAttribute(new Float32Array(positions), 3),
  );
  geometry.setAttribute(
    "normal",
    new BufferAttribute(new Float32Array(normals), 3),
  );
  geometry.setAttribute("uv", new BufferAttribute(new Float32Array(uvs), 2));
  geometry.setIndex(indices);
  geometry.computeBoundingSphere();
  return geometry;
}
