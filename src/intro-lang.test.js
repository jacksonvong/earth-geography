import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { findContainingFeature, findNearestLineFeature, distanceToLineGeometry } from "./geo.js";
import { describeAdmin } from "./info.js";

const load = (name) => JSON.parse(fs.readFileSync(new URL(`../public/data/${name}.json`, import.meta.url)));
const data = {
  countries: load("countries"),
  admin1: load("admin1"),
  intros: load("intros"),
  introsLang: load("intros-lang"),
  landmarks: load("landmarks"),
};
const helpers = { findContainingFeature, findNearestLineFeature, distanceToLineGeometry };
const hasChinese = (s) => /[\u4e00-\u9fff]/.test(s);

test("英文卡片：中国的简介是英文，不是中文简介", () => {
  const result = describeAdmin(data, false, 116.4, 39.9, helpers);
  assert.equal(result.langs.zh.intro, data.intros.countries.CHN);
  assert.match(result.langs.en.intro, /China/);
  assert.equal(hasChinese(result.langs.en.intro), false);
  assert.notEqual(result.langs.en.intro, result.langs.zh.intro);
});

test("英文卡片：广东省的简介是英文", () => {
  const result = describeAdmin(data, true, 113.3, 23.1, helpers);
  assert.equal(result.kind, "省 / 州");
  assert.match(result.langs.en.intro, /Guangdong/);
  assert.equal(hasChinese(result.langs.en.intro), false);
});

test("英文简介：所有国家和地区都有英文简介，且不含中文", () => {
  const en = data.introsLang.en;
  for (const [code, text] of Object.entries(en.countries)) {
    assert.ok(text && !hasChinese(text), code);
  }
  for (const [key, text] of Object.entries(en.admin1)) {
    assert.ok(text && !hasChinese(text), key);
  }
  assert.equal(Object.keys(en.countries).length, Object.keys(data.intros.countries).length);
  assert.equal(Object.keys(en.admin1).length, Object.keys(data.intros.admin1).length);
});

test("没有英文简介数据时，英文卡片不显示中文简介", () => {
  const without = { ...data, introsLang: null };
  const result = describeAdmin(without, false, 116.4, 39.9, helpers);
  assert.equal(hasChinese(result.langs.en.intro), false);
  assert.notEqual(result.langs.en.intro, result.langs.zh.intro);
});

test("粤语简介使用繁体，中文简介保持不变", () => {
  const result = describeAdmin(data, false, 116.4, 39.9, helpers);
  assert.equal(result.langs.zh.intro, data.intros.countries.CHN);
  assert.match(result.langs.yue.intro, /中華人民共和國/);
});
