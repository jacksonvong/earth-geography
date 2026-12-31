import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import * as geo from "./geo.js";
import { describeNature, describeAdmin } from "./info.js";
import { speciesForFeature } from "./life.js";

const load = (n) => JSON.parse(fs.readFileSync(new URL("../public/data/" + n + ".json", import.meta.url)));
const data = Object.fromEntries(
  ["countries", "admin1", "regions", "rivers", "roads", "forests", "oceans", "species", "landmarks", "intros"].map((n) => [n, load(n)]),
);
const forest = { forest: true };
const ids = (card) => card.gallery.map((g) => g.id);

test("森林卡片只显示点击地点实际存在的动植物", () => {
  const cases = [
    [-60, -5, ["jaguar", "brazil-nut"]],
    [29.5, -1.4, ["mountain-gorilla"]],
    [20, 0, ["african-elephant"]],
    [80, 22, ["tiger"]],
    [110, -1, ["reticulated-python"]],
    [104, 30, ["giant-panda", "bamboo", "metasequoia"]],
    [-118.8, 36.6, ["giant-sequoia"]],
    [145, -37, ["eucalyptus", "koala"]],
    [-80, 35, []],
    [60, 60, []],
    [25, 63, ["brown-bear"]],
  ];
  for (const [lon, lat, expected] of cases) {
    const card = describeNature(data, forest, lon, lat, geo);
    assert.equal(card.kind, "森林", lon + "," + lat);
    assert.deepEqual(ids(card), expected, lon + "," + lat);
  }
  for (const f of data.forests.features) {
    assert.deepEqual(speciesForFeature(data.species.species, f), []);
  }
});

test("青藏高原卡片显示当地动植物", () => {
  const card = describeNature(data, { plateau: true }, 88, 33, geo);
  assert.equal(card.title, "青藏高原");
  assert.deepEqual(ids(card), ["snow-leopard", "tibetan-antelope", "snow-lotus"]);
});

test("国家卡片的地标属于该国，省 / 州卡片只显示当地地标", () => {
  for (const m of data.landmarks.landmarks) {
    const containing = data.countries.features.filter((f) => geo.geometryContains(f.geometry, ...m.coords));
    for (const c of containing) assert.equal(c.properties.code, m.country, m.id);
  }
  assert.deepEqual(ids(describeAdmin(data, false, 104, 35, geo)), ["great-wall", "forbidden-city", "west-lake", "potala-palace", "terracotta-army", "mogao-caves", "li-river", "zhangjiajie", "jiuzhaigou", "lijiang"]);
  assert.deepEqual(ids(describeAdmin(data, true, 116.4, 39.9, geo)), ["great-wall", "forbidden-city", "summer-palace", "temple-of-heaven"]);
  assert.deepEqual(ids(describeAdmin(data, true, 91.1, 29.6, geo)), ["potala-palace"]);
  assert.deepEqual(ids(describeAdmin(data, true, 113.3, 23.1, geo)), ["canton-tower"]);
});
