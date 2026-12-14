import { physics } from "./physics";
import { getGroundHeight, type Heightmap } from "./terrain";
import { STRUCTURES, type Structure } from "./world";

/** 구조물 윗면 높이. (x, z)가 구조물 밖이면 -Infinity */
function structureTop(s: Structure, x: number, z: number): number {
  switch (s.kind) {
    case "dome": {
      // 반타원체: 높이 x √(1 - (d / 반지름)²)
      const t = 1 - ((x - s.x) ** 2 + (z - s.z) ** 2) / s.radius ** 2;
      return t >= 0 ? s.height * Math.sqrt(t) : -Infinity;
    }
    case "box":
      return x >= s.minX && x <= s.maxX && z >= s.minZ && z <= s.maxZ
        ? s.height
        : -Infinity;
    case "cylinder":
      return (x - s.x) ** 2 + (z - s.z) ** 2 <= s.radius ** 2
        ? s.height
        : -Infinity;
  }
}

/** 설 수 있는 표면 높이: 지형과 구조물 윗면 중 높은 쪽 */
export function getSurfaceHeight(hm: Heightmap, x: number, z: number): number {
  let h = getGroundHeight(hm, x, z);
  for (const s of STRUCTURES) h = Math.max(h, structureTop(s, x, z));
  return h;
}

/**
 * (x, y, z)에서 단위 방향 (dx, dy, dz)로 maxDist까지 갈 때 지형·구조물 표면에 margin보다 가까워지기 전 거리.
 * 카메라가 벽·지형 속으로 들어가지 않게 캐릭터 쪽으로 당길 때 씀. 0.1m 간격으로 표본 조사.
 */
export function clearDistance(
  hm: Heightmap,
  x: number,
  y: number,
  z: number,
  dx: number,
  dy: number,
  dz: number,
  maxDist: number,
  margin: number,
): number {
  const stepLen = 0.1;
  for (let d = stepLen; d <= maxDist; d += stepLen) {
    if (y + dy * d < getSurfaceHeight(hm, x + dx * d, z + dz * d) + margin) {
      return Math.max(0, d - stepLen);
    }
  }
  return maxDist;
}

/** 표면 법선(단위 벡터, y가 위). 구조물 포함. 미끄러짐 판단용 */
export function getSurfaceNormal(
  hm: Heightmap,
  x: number,
  z: number,
): [number, number, number] {
  const d = 0.1;
  const dx =
    (getSurfaceHeight(hm, x + d, z) - getSurfaceHeight(hm, x - d, z)) / (2 * d);
  const dz =
    (getSurfaceHeight(hm, x, z + d) - getSurfaceHeight(hm, x, z - d)) / (2 * d);
  const len = Math.hypot(dx, 1, dz);
  return [-dx / len, 1 / len, -dz / len];
}

/**
 * 발 높이 footY에서 (fromX, fromZ) → (toX, toZ)로 갈 수 있는지.
 * 오르막이 MAX_SLOPE_DEG보다 가파르면 막힘: 돔 옆면·박스 벽이 벽이 되고, 위에서는 설 수 있다.
 */
export function canMoveTo(
  hm: Heightmap,
  footY: number,
  fromX: number,
  fromZ: number,
  toX: number,
  toZ: number,
): boolean {
  const rise = getSurfaceHeight(hm, toX, toZ) - footY;
  const run = Math.hypot(toX - fromX, toZ - fromZ);
  return rise <= run * Math.tan((physics.MAX_SLOPE_DEG * Math.PI) / 180);
}
