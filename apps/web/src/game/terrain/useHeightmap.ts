import { use } from "react";
import { parseHeightmap, type Heightmap, type HeightmapMeta } from "@g9/shared";

let promise: Promise<Heightmap> | undefined;

async function load(): Promise<Heightmap> {
  const [bin, meta] = await Promise.all([
    fetch("/terrain/moon_heightmap.bin").then((r) => r.arrayBuffer()),
    fetch("/terrain/moon_heightmap.json").then(
      (r) => r.json() as Promise<HeightmapMeta>,
    ),
  ]);
  return parseHeightmap(bin, meta);
}

/** 높이맵을 한 번만 받아 공유한다. Suspense 안에서 쓴다. */
export function useHeightmap(): Heightmap {
  promise ??= load();
  return use(promise);
}
