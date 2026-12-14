// 실내 소품 배치. Codex가 lunar_base.blend에서 내보낸 JSON을 그대로 읽음 (G9-14)
import placements from "../../../assets/lunar_base_prop_placements.json";
import { OLD_PROBE, PROP_SIZES, type Structure } from "./world";

export interface PropPlacement {
  model: string;
  room: string;
  x: number;
  y: number;
  z: number;
  rotationY: number;
}

export const PROP_PLACEMENTS: PropPlacement[] = [
  ...placements,
  // 기지 밖 사진 명소 소품(G9-18). 블렌더 배치 JSON 밖이라 여기서 더함
  { model: "prop_old_probe", room: "outside", ...OLD_PROBE },
];

/** 크기가 있는 소품만 충돌 모양으로 */
export const PROP_STRUCTURES: Structure[] = PROP_PLACEMENTS.flatMap((p) => {
  const size = PROP_SIZES[p.model];
  if (!size) return [];
  return [
    {
      kind: "prop" as const,
      x: p.x,
      y: p.y,
      z: p.z,
      rotationY: p.rotationY,
      halfX: size.width / 2,
      halfZ: size.depth / 2,
      height: size.height,
      arc: size.arc,
    },
  ];
});
