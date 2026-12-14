"use client";

import { useEffect, useMemo } from "react";
import { LOD, Mesh, MeshStandardMaterial } from "three";
import { useHeightmap } from "./useHeightmap";
import { buildChunk } from "./buildChunk";

const CHUNK_SIZE = 50;
/** [격자 간격 m, 이 거리부터 사용 m]. 가까운 곳 1m, 먼 곳 성기게 */
const LEVELS: [number, number][] = [
  [1, 0],
  [5, 80],
];

export default function Terrain() {
  const hm = useHeightmap();

  const { chunks, dispose } = useMemo(() => {
    const material = new MeshStandardMaterial({
      color: "#a39a8c",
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
    return { chunks, dispose };
  }, [hm]);

  useEffect(() => dispose, [dispose]);

  return (
    <>
      {chunks.map((lod, i) => (
        <primitive key={i} object={lod} />
      ))}
    </>
  );
}
