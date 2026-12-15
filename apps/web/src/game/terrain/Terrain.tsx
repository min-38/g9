"use client";

import { useEffect, useMemo } from "react";
import { useThree } from "@react-three/fiber";
import {
  LOD,
  Mesh,
  MeshStandardMaterial,
  RepeatWrapping,
  SRGBColorSpace,
  TextureLoader,
} from "three";
import { useHeightmap } from "./useHeightmap";
import { buildChunk } from "./buildChunk";

const CHUNK_SIZE = 50;
/** [격자 간격 m, 이 거리부터 사용 m]. 가까운 곳 1m, 먼 곳 성기게 */
const LEVELS: [number, number][] = [
  [1, 0],
  [5, 80],
];
/** 레골리스 텍스처 한 장이 덮는 크기 m와 범프 세기. 검수 시작값 */
const TILE_M = 18;
const BUMP_SCALE = 0.045;
/** 텍스처를 못 받으면 쓰는 단색(따뜻한 회베이지, docs/concept/art.md) */
const FALLBACK_COLOR = "#a39a8c";

export default function Terrain() {
  const hm = useHeightmap();
  const maxAnisotropy = useThree((s) => s.gl.capabilities.getMaxAnisotropy());

  const { material, chunks, dispose } = useMemo(() => {
    const material = new MeshStandardMaterial({
      color: FALLBACK_COLOR,
      roughness: 1,
    });
    const half = hm.sizeM / 2;
    const chunks: LOD[] = [];
    for (let z = -half; z < half; z += CHUNK_SIZE) {
      for (let x = -half; x < half; x += CHUNK_SIZE) {
        // LOD 거리는 오브젝트 위치 기준이라 청크 중심에 두고 정점을 그만큼 옮긴다
        const cx = x + CHUNK_SIZE / 2;
        const cz = z + CHUNK_SIZE / 2;
        const lod = new LOD();
        lod.position.set(cx, 0, cz);
        for (const [step, distance] of LEVELS) {
          const geometry = buildChunk(hm, x, z, CHUNK_SIZE, step).translate(
            -cx,
            0,
            -cz,
          );
          const mesh = new Mesh(geometry, material);
          mesh.receiveShadow = true;
          lod.addLevel(mesh, distance);
        }
        chunks.push(lod);
      }
    }
    const dispose = () => {
      material.dispose();
      for (const lod of chunks)
        for (const { object } of lod.levels)
          (object as Mesh).geometry.dispose();
    };
    return { material, chunks, dispose };
  }, [hm]);

  useEffect(() => dispose, [dispose]);

  // 색은 sRGB, 범프는 색 공간 변환 없이(기본 NoColorSpace). 둘 다 받은 뒤에 한 번에 바꾸고, 실패하면 단색 그대로
  useEffect(() => {
    let cancelled = false;
    const loader = new TextureLoader();
    const loaded = Promise.all([
      loader.loadAsync("/terrain/moon_regolith_color.webp"),
      loader.loadAsync("/terrain/moon_regolith_bump.webp"),
    ]);
    loaded
      .then(([map, bump]) => {
        if (cancelled) return;
        for (const t of [map, bump]) {
          t.wrapS = t.wrapT = RepeatWrapping;
          t.repeat.set(1 / TILE_M, 1 / TILE_M);
          t.anisotropy = maxAnisotropy; // 비스듬히 보는 원거리 지면의 깜빡임·뭉개짐 줄임
        }
        map.colorSpace = SRGBColorSpace;
        material.map = map;
        material.bumpMap = bump;
        material.bumpScale = BUMP_SCALE;
        material.color.set("#ffffff");
        material.needsUpdate = true;
      })
      .catch((e: unknown) => console.warn("regolith texture", e));
    return () => {
      cancelled = true;
      loaded.then((ts) => ts.forEach((t) => t.dispose())).catch(() => {});
    };
  }, [material, maxAnisotropy]);

  return (
    <>
      {chunks.map((lod, i) => (
        <primitive key={i} object={lod} />
      ))}
    </>
  );
}
