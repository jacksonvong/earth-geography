
import test from "node:test";
import assert from "node:assert/strict";
import { chooseUniquePopups } from "./life.js";
import { separatePopups } from "./popups.js";

test("同一种动物的多个坐标只保留一处", () => {
  const chosen = chooseUniquePopups([
    { id: "jaguar", entityId: "jaguar", lon: -60, lat: -5, facing: 0.9 },
    { id: "jaguar", entityId: "jaguar", lon: -70, lat: -10, facing: 0.7 },
    { id: "camel", entityId: "camel", lon: 55, lat: 25, facing: 0.8 },
  ]);
  assert.deepEqual(chosen.map((c) => c.entityId).sort(), ["camel", "jaguar"]);
  assert.equal(chosen.find((c) => c.entityId === "jaguar").facing, 0.9);
});

test("同一个地方的不同动植物只出现一个", () => {
  const chosen = chooseUniquePopups([
    { id: "giant-panda", entityId: "giant-panda", lon: 103.5, lat: 30.5, facing: 0.95 },
    { id: "bamboo", entityId: "bamboo", lon: 104, lat: 30, facing: 0.9 },
    { id: "kangaroo", entityId: "kangaroo", lon: 135, lat: -25, facing: 0.6 },
  ]);
  assert.deepEqual(chosen.map((c) => c.entityId), ["giant-panda", "kangaroo"]);
});

test("限制偏移时，弹窗不会被推离原地点很远", () => {
  const items = [
    { id: "a", x: 700, y: 40, width: 72, height: 76 },
    { id: "b", x: 710, y: 46, width: 72, height: 76 },
  ];
  const offsets = separatePopups(items, null, [], { maxShift: 36 });
  for (const item of items) {
    const o = offsets.get(item.id);
    assert.ok(Math.hypot(o.dx, o.dy) <= 36 + 1e-6);
  }
});
