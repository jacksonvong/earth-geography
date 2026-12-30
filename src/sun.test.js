import test from "node:test";
import assert from "node:assert/strict";
import {
  subsolarLongitudeDeg,
  subsolarLatitudeDeg,
  subsolarLocalDirection,
} from "./sun.js";

test("UTC 12 点时太阳直射经度约为 0 度", () => {
  const t = Date.UTC(2026, 5, 21, 12, 0, 0);
  assert.ok(Math.abs(subsolarLongitudeDeg(t)) < 0.01);
});

test("UTC 0 点时太阳直射经度约为 180 度", () => {
  const t = Date.UTC(2026, 5, 21, 0, 0, 0);
  assert.ok(Math.abs(Math.abs(subsolarLongitudeDeg(t)) - 180) < 0.01);
});

test("UTC 6 点时太阳直射经度约为东经 90 度", () => {
  const t = Date.UTC(2026, 5, 21, 6, 0, 0);
  assert.ok(Math.abs(subsolarLongitudeDeg(t) - 90) < 0.01);
});

test("夏至直射点在北回归线附近，冬至在南回归线附近", () => {
  const june = subsolarLatitudeDeg(Date.UTC(2026, 5, 21, 12, 0, 0));
  const december = subsolarLatitudeDeg(Date.UTC(2026, 11, 21, 12, 0, 0));
  assert.ok(june > 22 && june < 24);
  assert.ok(december < -22 && december > -24);
});

test("东经 90 度的直射点朝向正面，也就是局部 +Z", () => {
  const t = Date.UTC(2026, 2, 21, 6, 0, 0);
  const dir = subsolarLocalDirection(t);
  assert.ok(dir.z > 0.9);
  assert.ok(Math.abs(dir.x) < 0.15);
});
