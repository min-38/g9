// 높이맵 조회. 형식: docs/tech/assets.md '파일'·'좌표와 원점'.
// 401 x 401 샘플, 1샘플 = 1m, 행 우선. 첫 행 = 북쪽 끝(z = -sizeM/2), 첫 열 = 서쪽 끝(x = -sizeM/2).

export interface HeightmapMeta {
  sizeM: number;
  minH: number;
  maxH: number;
}

export interface Heightmap extends HeightmapMeta {
  /** 한 변 샘플 수 (sizeM + 1) */
  samples: number;
  /** 높이 (m), 행 우선 */
  heights: Float32Array;
}

/** .bin(raw Uint16 little-endian)과 json 메타로 높이맵을 만든다. */
export function parseHeightmap(
  bin: ArrayBuffer,
  meta: HeightmapMeta,
): Heightmap {
  const samples = meta.sizeM + 1;
  if (bin.byteLength !== samples * samples * 2) {
    throw new Error(
      `heightmap: expected ${samples * samples * 2} bytes, got ${bin.byteLength}`,
    );
  }
  const view = new DataView(bin);
  const heights = new Float32Array(samples * samples);
  const scale = (meta.maxH - meta.minH) / 65535;
  for (let i = 0; i < heights.length; i++) {
    heights[i] = meta.minH + view.getUint16(i * 2, true) * scale;
  }
  return { ...meta, samples, heights };
}

/** (x, z) 지면 높이 (m). 쌍선형 보간, 맵 밖은 가장자리 값. */
export function getGroundHeight(hm: Heightmap, x: number, z: number): number {
  const max = hm.samples - 1;
  const half = hm.sizeM / 2;
  const fx = Math.min(Math.max(x + half, 0), max);
  const fz = Math.min(Math.max(z + half, 0), max);
  const x0 = Math.min(Math.floor(fx), max - 1);
  const z0 = Math.min(Math.floor(fz), max - 1);
  const tx = fx - x0;
  const tz = fz - z0;
  const h = hm.heights;
  const i = z0 * hm.samples + x0;
  const top = h[i]! + (h[i + 1]! - h[i]!) * tx;
  const bottom =
    h[i + hm.samples]! + (h[i + hm.samples + 1]! - h[i + hm.samples]!) * tx;
  return top + (bottom - top) * tz;
}

/** (x, z) 지면 법선(단위 벡터, y가 위). 경사 판단용. */
export function getGroundNormal(
  hm: Heightmap,
  x: number,
  z: number,
): [number, number, number] {
  const d = 0.5;
  const dx =
    (getGroundHeight(hm, x + d, z) - getGroundHeight(hm, x - d, z)) / (2 * d);
  const dz =
    (getGroundHeight(hm, x, z + d) - getGroundHeight(hm, x, z - d)) / (2 * d);
  const len = Math.hypot(dx, 1, dz);
  return [-dx / len, 1 / len, -dz / len];
}
