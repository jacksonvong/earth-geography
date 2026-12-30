import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { findContainingFeature, findNearestLineFeature, distanceToLineGeometry } from "./geo.js";
import { describeNature, describeAdmin } from "./info.js";

const load = (name) => JSON.parse(fs.readFileSync(new URL(`../public/data/${name}.json`, import.meta.url)));
const data = {
  countries: load("countries"),
  admin1: load("admin1"),
  regions: load("regions"),
  rivers: load("rivers"),
  roads: load("roads"),
  forests: load("forests"),
};
const helpers = { findContainingFeature, findNearestLineFeature, distanceToLineGeometry };
const allLayers = { mountain: true, plateau: true, river: true, plain: true, forest: true, road: true };

test("自然地理：青藏高原上的点介绍为高原", () => {
  const result = describeNature(data, allLayers, 88, 33, helpers);
  assert.equal(result.kind, "高原");
  assert.equal(result.title, "青藏高原");
});

test("自然地理：太平洋上的点介绍为海洋", () => {
  const result = describeNature(data, allLayers, -140, 0, helpers);
  assert.equal(result.kind, "海洋");
});

test("行政区域：北京的点介绍为中国", () => {
  const result = describeAdmin(data, false, 116.4, 39.9, helpers);
  assert.equal(result.title, "中华人民共和国");
  assert.ok(result.lines.some(([k, v]) => k === "首都" && v === "北京"));
});

test("行政区域打开省界后，北京的点介绍为省级行政区", () => {
  const result = describeAdmin(data, true, 116.4, 39.9, helpers);
  assert.equal(result.kind, "省 / 州");
  assert.equal(result.title, "北京市");
});
