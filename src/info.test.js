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
  species: load("species"),
  landmarks: load("landmarks"),
  intros: load("intros"),
};
const helpers = { findContainingFeature, findNearestLineFeature, distanceToLineGeometry };
const allLayers = { mountain: true, plateau: true, river: true, plain: true, forest: true, road: true };
const noon = Date.UTC(2026, 5, 21, 4, 0, 0); // 北京附近白天

test("自然地理：青藏高原上的点介绍为高原，并带动植物，不显示点击位置、当地时间和昼夜", () => {
  const result = describeNature(data, allLayers, 88, 33, helpers, noon);
  assert.equal(result.kind, "高原");
  assert.equal(result.title, "青藏高原");
  for (const lang of ["zh", "yue", "en"]) {
    const labels = result.langs[lang].lines.map(([k]) => k);
    for (const banned of ["点击位置", "当地时间", "昼夜", "Location", "Local time", "Day / night"]) {
      assert.equal(labels.includes(banned), false, lang + " " + banned);
    }
  }
  assert.ok(result.gallery.length >= 1);
  assert.ok(result.langs.zh.title);
  assert.ok(result.langs.en.title);
});

test("自然地理：太平洋上的点介绍为海洋", () => {
  const result = describeNature(data, allLayers, -140, 0, helpers, noon);
  assert.equal(result.kind, "海洋");
});

test("行政区域：北京的点介绍为中国，并有地标", () => {
  const result = describeAdmin(data, false, 116.4, 39.9, helpers, noon);
  assert.equal(result.title, "中华人民共和国");
  assert.ok(result.lines.some(([k, v]) => k === "首都" && v === "北京"));
  assert.ok(result.gallery.some((g) => g.names.zh.includes("长城") || g.names.zh.includes("故宫")));
});

test("行政区域打开省界后，北京的点介绍为省级行政区", () => {
  const result = describeAdmin(data, true, 116.4, 39.9, helpers, noon);
  assert.equal(result.kind, "省 / 州");
  assert.equal(result.title, "北京市");
});
