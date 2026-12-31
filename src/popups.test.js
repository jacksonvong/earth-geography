import test from "node:test";
import assert from "node:assert/strict";
import { separatePopups } from "./popups.js";

const viewport = { left: 0, top: 52, right: 1440, bottom: 896 };
const item = (id, x, y) => ({ id, x, y, width: 72, height: 76 });
function boxes(items, offsets) {
  return items.map((p) => ({ ...p, x: p.x + offsets.get(p.id).dx, y: p.y + offsets.get(p.id).dy }));
}
function overlaps(a, b) {
  return a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
}

test("旋转弹窗：不相邻的弹窗保持在原地点", () => {
  const items = [item("a", 300, 300), item("b", 600, 400)];
  const offsets = separatePopups(items, viewport);
  for (const p of items) assert.deepEqual(offsets.get(p.id), { dx: 0, dy: 0 });
});

test("旋转弹窗：相邻或同一位置的弹窗全部保留且互不重叠", () => {
  const panels = [{ x: 0, y: 70, width: 180, height: 300 }];
  for (const items of [
    [item("a", 700, 50), item("b", 730, 80), item("c", 710, 120), item("d", 690, 90)],
    [item("a", 170, 100), item("b", 170, 100), item("c", 170, 100), item("d", 170, 100)],
    [item("a", 1400, 850), item("b", 1400, 850)],
  ]) {
    const offsets = separatePopups(items, viewport, panels);
    assert.equal(offsets.size, items.length);
    const result = boxes(items, offsets);
    for (let i = 0; i < result.length; i++) {
      assert.equal(overlaps(result[i], panels[0]), false);
      assert.ok(result[i].x >= viewport.left && result[i].x + result[i].width <= viewport.right);
      assert.ok(result[i].y >= viewport.top && result[i].y + result[i].height <= viewport.bottom);
      for (let j = i + 1; j < result.length; j++) assert.equal(overlaps(result[i], result[j]), false);
    }
  }
});
