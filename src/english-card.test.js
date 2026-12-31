import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { findContainingFeature, findNearestLineFeature, distanceToLineGeometry } from "./geo.js";
import { describeNature, describeAdmin, describeSpecies, describeLandmark } from "./info.js";
import { speechTextFromCard } from "./life.js";

const load = (name) => JSON.parse(fs.readFileSync(new URL(`../public/data/${name}.json`, import.meta.url)));
const data = Object.fromEntries(
  ["countries", "admin1", "regions", "rivers", "roads", "forests", "species", "landmarks", "intros"].map((n) => [n, load(n)]),
);
data.introsLang = load("intros-lang");
const helpers = { findContainingFeature, findNearestLineFeature, distanceToLineGeometry };
const day = Date.UTC(2026, 5, 21, 4, 0, 0);
const night = Date.UTC(2026, 5, 21, 16, 0, 0);
const chinese = /[\u3400-\u9fff\u3000-\u303f\uff00-\uffef]/;
const noFeature = { findContainingFeature: () => null, findNearestLineFeature: () => null, distanceToLineGeometry: () => 0 };

function assertEnglish(card, label) {
  const en = card.langs.en;
  for (const field of ["title", "kind", "text", "intro"]) {
    assert.equal(chinese.test(String(en[field] || "")), false, label + " " + field + ": " + en[field]);
  }
  assert.equal(en.lines.length, card.lines.length, label);
  for (const [key, value] of en.lines) {
    assert.ok(value !== null && value !== undefined && value !== "", label + " " + key);
    assert.equal(chinese.test(key + " " + value), false, label + " " + key + ": " + value);
  }
}

test("英文卡片：中国字段使用英文值，中文字段不变", () => {
  const card = describeAdmin(data, false, 104, 35, helpers, day);
  assert.deepEqual(card.langs.en.lines, [
    ["Continent", "Asia"],
    ["Region", "Eastern Asia"],
    ["Capital", "Beijing"],
    ["Population", "about 1.398 billion"],
    ["Type", "Country"],
    ["Location", "104.0°E, 35.0°N"],
    ["Local time", "2026-06-21 10:56"],
    ["Day / night", "Day"],
  ]);
  const zh = Object.fromEntries(card.langs.zh.lines);
  assert.equal(zh["大洲"], "亚洲");
  assert.equal(zh["地区"], "东亚");
  assert.equal(zh["首都"], "北京");
  assert.equal(zh["人口"], "约 13.98 亿人");
  assert.equal(zh["类别"], "国家或地区");
  assert.equal(zh["点击位置"], "东经 104.0°，北纬 35.0°");
  assert.deepEqual(card.langs.yue.lines, card.langs.zh.lines);
  assert.ok(card.flag);
  assert.match(card.langs.en.intro, /China/);
  assert.equal(chinese.test(speechTextFromCard(card, "en")), false);

  const dark = describeAdmin(data, false, 104, 35, helpers, night);
  assert.equal(Object.fromEntries(dark.langs.en.lines)["Day / night"], "Night");
  assert.equal(Object.fromEntries(dark.langs.zh.lines)["昼夜"], "黑夜");
});

test("英文卡片：广东省显示英文国家和行政级别", () => {
  const card = describeAdmin(data, true, 113.3, 23.1, helpers, day);
  const en = Object.fromEntries(card.langs.en.lines);
  assert.equal(card.langs.en.title, "Guangdong");
  assert.equal(en.Country, "People's Republic of China");
  assert.equal(en["Admin level"], "Province");
  assert.equal(Object.fromEntries(card.langs.zh.lines)["所在国家或地区"], "中华人民共和国");
  assertEnglish(card, "Guangdong");
});

test("英文卡片：全部国家和地区及省级行政区的字段都是英文", () => {
  const countries = new Map(data.countries.features.map((f) => [f.properties.code, f]));
  const fixed = (country, province = null) => ({
    ...noFeature,
    findContainingFeature: (features) => (features === data.countries.features ? country : province),
  });
  for (const country of data.countries.features) {
    const p = country.properties;
    const card = describeAdmin(data, false, -20, -15, fixed(country), day);
    assertEnglish(card, p.code);
    const en = Object.fromEntries(card.langs.en.lines);
    assert.equal(en.Continent, p.continent);
    if (p.capital) assert.equal(en.Capital, p.capitalEn);
  }
  for (const province of data.admin1.features) {
    const country = countries.get(province.properties.code) || data.countries.features[0];
    const card = describeAdmin(data, true, 20, 15, fixed(country, province), day);
    assertEnglish(card, province.properties.code + ":" + province.properties.nameEn);
    assert.equal(Object.fromEntries(card.langs.en.lines).Country, country.properties.nameEn);
  }
});

test("英文人口：百万和较小数量按英文格式显示", () => {
  const base = data.countries.features[0];
  const cases = [
    [14645468, "about 14.65 million"],
    [300000, "about 300,000"],
    [825, "about 825"],
    [999999, "about 1 million"],
    [999999999, "about 1 billion"],
  ];
  for (const [pop, expected] of cases) {
    const feature = { ...base, properties: { ...base.properties, pop } };
    const card = describeAdmin(data, false, 0, 10, {
      ...noFeature,
      findContainingFeature: (features) => (features === data.countries.features ? feature : null),
    }, day);
    assert.equal(Object.fromEntries(card.langs.en.lines).Population, expected);
  }
});

test("英文自然地理：森林、无名河流、道路、海洋、动植物和地标使用英文", () => {
  const forest = data.forests.features[0];
  const f = describeNature(data, { forest: true }, -40, 0, {
    ...noFeature,
    findContainingFeature: (features) => (features === data.forests.features ? forest : null),
  }, day);
  const forestEn = Object.fromEntries(f.langs.en.lines);
  assert.equal(forestEn.Biome, forest.properties.name);
  assert.equal(forestEn.Location, undefined);
  assertEnglish(f, "forest");

  for (const [layer, collection, feature, title] of [
    ["river", "rivers", { properties: { name: "" } }, "Unnamed river"],
    ["road", "roads", { properties: { type: "Secondary Highway" } }, "Road"],
  ]) {
    const card = describeNature(data, { [layer]: true }, 10, 10, {
      ...noFeature,
      findNearestLineFeature: (features) => (features === data[collection].features || (features.length > 0 && features.every((f) => data[collection].features.includes(f))) ? feature : null),
    }, day);
    assert.equal(card.langs.en.title, title);
    assertEnglish(card, layer);
    if (layer === "road") assert.equal(Object.fromEntries(card.langs.en.lines).Type, "Secondary Highway");
  }
  assert.equal(describeNature(data, {}, -140, 0, noFeature, day).langs.en.kind, "Ocean");
  assert.equal(describeAdmin(data, false, -140, 0, noFeature, day).langs.en.kind, "Administrative region");
  for (const sp of data.species.species) assertEnglish(describeSpecies(sp, ...sp.coords[0], day), sp.id);
  for (const lm of data.landmarks.landmarks || data.landmarks) assertEnglish(describeLandmark(lm, day), lm.id);
});
