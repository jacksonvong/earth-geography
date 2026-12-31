import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { buildSearchIndex, searchPlaces, normalizeQuery } from "./search.js";

const load = (name) => JSON.parse(fs.readFileSync(new URL(`../public/data/${name}.json`, import.meta.url)));
const data = {
  countries: load("countries"),
  regions: load("regions"),
  rivers: load("rivers"),
};
const cities = load("cities").cities;
const index = buildSearchIndex(data, cities);

test("查询会去掉空白并忽略大小写", () => {
  assert.equal(normalizeQuery("  BeiJing "), "beijing");
});

test("搜索中国会得到国家，并带有经纬度", () => {
  const hits = searchPlaces(index, "中国");
  assert.ok(hits.length >= 1);
  assert.equal(hits[0].kind, "country");
  assert.match(hits[0].name, /中国|中华人民共和国/);
  assert.ok(Number.isFinite(hits[0].lon) && Number.isFinite(hits[0].lat));
});

test("搜索 Beijing 能找到北京", () => {
  const hits = searchPlaces(index, "Beijing");
  assert.ok(hits.some((h) => h.kind === "city" && h.name === "北京"));
});

test("搜索喜马拉雅能找到山脉", () => {
  const hits = searchPlaces(index, "喜马拉雅");
  assert.ok(hits.some((h) => h.kind === "mountain" && /喜马拉雅/.test(h.name)));
});

test("搜索长江能找到河流", () => {
  const hits = searchPlaces(index, "长江");
  assert.ok(hits.some((h) => h.kind === "river" && h.name === "长江"));
});

test("空查询没有结果", () => {
  assert.deepEqual(searchPlaces(index, "   "), []);
});
