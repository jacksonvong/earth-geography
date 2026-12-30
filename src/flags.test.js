import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { findContainingFeature, findNearestLineFeature, distanceToLineGeometry } from "./geo.js";
import { describeAdmin } from "./info.js";
import { countryFlag, admin1Flag, COUNTRY_FLAGS } from "./flags.js";

const load = (name) => JSON.parse(fs.readFileSync(new URL(`../public/data/${name}.json`, import.meta.url)));
const data = {
  countries: load("countries"),
  admin1: load("admin1"),
  intros: load("intros"),
};
const helpers = { findContainingFeature, findNearestLineFeature, distanceToLineGeometry };

function publicFile(url) {
  return new URL(`../public${url}`, import.meta.url);
}

test("除南极洲和锡亚琴冰川外，每个国家或地区都有本地旗帜", () => {
  const missing = data.countries.features
    .map((f) => f.properties.code)
    .filter((code) => !countryFlag(code));
  assert.deepEqual(missing.sort(), ["ATA", "KAS"]);
  for (const url of Object.values(COUNTRY_FLAGS)) {
    assert.equal(fs.existsSync(publicFile(url)), true, url);
  }
});

test("行政区域：中国卡片带国旗和简介", () => {
  const result = describeAdmin(data, false, 116.4, 39.9, helpers);
  assert.equal(result.title, "中华人民共和国");
  assert.equal(result.flag, "/flags/CHN.svg");
  assert.equal(result.intro, data.intros.countries.CHN);
  assert.ok([...result.intro].length >= 40, result.intro);
  assert.match(result.intro, /东亚/);
});

test("省界打开后，北京显示中国国旗和简介", () => {
  const result = describeAdmin(data, true, 116.4, 39.9, helpers);
  assert.equal(result.title, "北京市");
  assert.equal(result.flag, "/flags/CHN.svg");
  assert.equal(result.intro, data.intros.admin1["CHN|Beijing|北京市"]);
  assert.ok([...result.intro].length >= 40, result.intro);
  assert.match(result.intro, /首都/);
});

test("加利福尼亚州显示本州旗帜", () => {
  const result = describeAdmin(data, true, -119.5, 37.2, helpers);
  assert.equal(result.title, "加利福尼亚州");
  assert.match(result.flag, /USA-california\.png$/);
  assert.equal(fs.existsSync(publicFile(result.flag)), true);
  assert.match(result.intro, /加利福尼亚州/);
});

test("华盛顿州和华盛顿哥伦比亚特区的旗帜不同", () => {
  const state = admin1Flag({ code: "USA", nameEn: "Washington", name: "华盛顿州" });
  const dc = admin1Flag({ code: "USA", nameEn: "Washington", name: "华盛顿哥伦比亚特区" });
  assert.match(state, /washington_state\.png$/);
  assert.match(dc, /washington_dc\.png$/);
});

test("没有自己旗帜的省使用所属国家的旗帜", () => {
  const flag = admin1Flag({ code: "CHN", nameEn: "Guangdong", name: "广东省" });
  assert.equal(flag, "/flags/CHN.svg");
});
