import {
  DUST,
  clearSmoke,
  createDustPool,
  emitDust,
  stepSmoke,
} from "@g9/shared";
import { createPuffMesh } from "./jetpackSmoke";

/** 달 먼지 회색. 연기(#e6e4df)보다 어둡게. 문서에 값 없음 */
const COLOR = "#aaa69e";
/** 먼지 덩어리 세로 배율. 위로 솟지 않고 바닥에 깔려 퍼지게. 문서에 값 없음 */
const FLATTEN = 0.45;

/** 착지 먼지. 착지 순간 burst()로 한 번 뿜고 이후 낮게 퍼지며 사라짐. 입자 수는 DUST.capacity가 상한 */
export function createLandingDust(cfg = DUST) {
  const pool = createDustPool(cfg);
  const puffs = createPuffMesh(pool.capacity, COLOR);
  return {
    mesh: puffs.mesh,
    burst(x: number, y: number, z: number) {
      emitDust(pool, x, y, z, cfg);
    },
    update(delta: number) {
      if (delta > cfg.resetDelta) clearSmoke(pool);
      else if (
        !puffs.mesh.count &&
        pool.age.every((a, i) => a >= pool.life[i]!)
      )
        return;
      else stepSmoke(pool, delta, cfg);
      puffs.draw(pool, cfg, FLATTEN);
    },
    dispose: puffs.dispose,
  };
}
