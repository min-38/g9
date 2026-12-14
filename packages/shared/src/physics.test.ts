import { expect, test } from "vitest";
import { physics } from "./physics";

test("가득 찬 연료로 제트팩 상승 높이는 7.2m (movement.md)", () => {
  expect(physics.ASCEND_SPEED * physics.FUEL_MAX).toBeCloseTo(7.2);
});
