import { Vector3, type Object3D } from "three";
import { CLUB_SHELL, clubDoor } from "@g9/shared";

const { slideAxisXZ, leafTravel, leaves } = CLUB_SHELL.door;
const axis = new Vector3(slideAxisXZ[0], 0, slideAxisXZ[1]);
/** 문짝 배율. 폭 1.246 → 1.251(가운데 4mm 틈), 높이 2.48 → 2.505(문턱 0.2 ~ 윗선 2.7) */
const LEAF_COVER = { xz: 1.004, y: 1.01 };

/**
 * 클럽 출입문 두 짝(club_door_left·right)을 공유 진행값 clubDoor.open으로 미는 함수.
 * 충돌(packages/shared club.ts)과 같은 값을 읽음. 문 노드가 없으면 null
 */
export function attachClubDoors(object: Object3D) {
  const found = leaves.flatMap((l) => {
    const node = object.getObjectByName(l.node);
    return node
      ? [
          {
            node,
            closed: node.position.clone(),
            shift: l.slideSign * leafTravel,
          },
        ]
      : [];
  });
  if (!found.length) return null;
  // shortcut: 모델 문짝이 통로보다 작아(폭 1.246×2 < 2.5, 위아래 1cm) 닫혀도 틈으로 밖이 보임. 폭·높이를 조금 키워 덮음, Codex가 문짝 크기를 맞추면 제거
  for (const f of found)
    f.node.scale.set(LEAF_COVER.xz, LEAF_COVER.y, LEAF_COVER.xz);
  return () => {
    for (const f of found)
      f.node.position
        .copy(f.closed)
        .addScaledVector(axis, f.shift * clubDoor.open);
  };
}
