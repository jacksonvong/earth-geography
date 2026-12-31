import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { speciesForFeature, speechTextFromCard } from "./life.js";
import { describeNature, describeAdmin, describeSpecies } from "./info.js";
import { findContainingFeature, findNearestLineFeature, distanceToLineGeometry, geometryContains } from "./geo.js";
import { isImportantRegion, isSaharaPart } from "./importance.js";

const load = (name) => JSON.parse(fs.readFileSync(new URL("../public/data/" + name + ".json", import.meta.url)));
const data = Object.fromEntries(
  ["countries", "admin1", "regions", "rivers", "roads", "forests", "oceans", "species", "landmarks", "intros"].map((n) => [n, load(n)]),
);
const helpers = { findContainingFeature, findNearestLineFeature, distanceToLineGeometry };
const species = data.species.species;
const region = (en) => data.regions.features.find((f) => f.properties.nameEn === en);
const ids = (feature) => speciesForFeature(species, feature).map((s) => s.id);
const layers = { mountain: false, plateau: true, river: false, plain: false, forest: false, road: false, ocean: false, desert: true };

function interiorPoint(feature) {
  const polygons = feature.geometry.type === "Polygon" ? [feature.geometry.coordinates] : feature.geometry.coordinates;
  const points = polygons.flatMap((p) => p[0]);
  const xs = points.map((p) => p[0]), ys = points.map((p) => p[1]);
  const [minX, maxX, minY, maxY] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  for (let i = 1; i < 40; i++) {
    for (let j = 1; j < 40; j++) {
      const lon = minX + ((maxX - minX) * i) / 40;
      const lat = minY + ((maxY - minY) * j) / 40;
      if (geometryContains(feature.geometry, lon, lat)) {
        const card = describeNature(data, layers, lon, lat, helpers);
        if (card.feature === feature) return [lon, lat];
      }
    }
  }
  throw new Error("找不到卡片位置：" + feature.properties.nameEn);
}

const cardFor = (en) => {
  const [lon, lat] = interiorPoint(region(en));
  return describeNature(data, layers, lon, lat, helpers);
};

test("撒哈拉沙漠显示骆驼和椰枣树，巨人柱只出现在索诺拉沙漠", () => {
  const sahara = describeNature(data, layers, 2, 23, helpers);
  assert.equal(sahara.title, "撒哈拉沙漠");
  assert.deepEqual(sahara.gallery.map((g) => g.id), ["camel", "date-palm"]);
  assert.deepEqual(cardFor("Sonoran Desert").gallery.map((g) => g.id), ["saguaro"]);
  for (const desert of data.regions.features.filter((f) => f.properties.kind === "Desert")) {
    assert.equal(ids(desert).includes("saguaro"), desert.properties.nameEn === "Sonoran Desert", desert.properties.nameEn);
  }
});

test("通用生境词、部分地名和远处坐标不会关联其他动植物", () => {
  const near = [
    { id: "a", regions: ["沙漠", "Desert", "Arctic", "海"], coords: [[0, 0]] },
    { id: "b", regions: ["很长的具体地区名称"], coords: [[0, 0]] },
  ];
  for (const name of ["撒哈拉沙漠", "Sonoran Desert", "Antarctic Plateau", "海", "很长的具体地区名称附近", "很长的具体地区名", ""]) {
    assert.deepEqual(
      speciesForFeature(near, { properties: { name, biome: "Desert" }, geometry: { type: "Point", coordinates: [0, 0] } }),
      [],
      name,
    );
  }
  assert.deepEqual(speciesForFeature(near, { properties: { name: "  arctic " } }).map((s) => s.id), ["a"]);
  assert.equal(ids(region("Transantarctic Mountains")).includes("polar-bear"), false);
  assert.deepEqual(ids(region("Taklamakan")), ["camel"]);
  assert.deepEqual(ids(region("Himalayas")), ["snow-leopard", "red-panda"]);
});

test("沙漠卡片三种语言只朗读沙漠自身介绍", () => {
  // 不重要的沙漠和并入撒哈拉的小沙漠不再单独显示，只检查保留下来的沙漠。
  for (const desert of data.regions.features.filter((f) => f.properties.kind === "Desert" && isImportantRegion(f))) {
    const card = cardFor(desert.properties.nameEn);
    for (const lang of ["zh", "yue", "en"]) {
      const spoken = speechTextFromCard(card, lang);
      assert.equal(spoken, speechTextFromCard({ ...card, gallery: [] }, lang));
      const pack = card.langs[lang];
      assert.ok(spoken.includes(pack.title));
      for (const g of card.gallery) {
        const name = g.names[lang];
        assert.equal(spoken.includes(name), false, desert.properties.nameEn + " " + lang + " " + name);
      }
    }
  }
  const sahara = describeNature(data, layers, 2, 23, helpers);
  for (const lang of ["zh", "yue", "en"]) {
    const spoken = speechTextFromCard(sahara, lang);
    assert.ok(spoken.includes(lang === "en" ? sahara.langs.en.text : sahara.langs[lang].text));
    for (const g of sahara.gallery) {
      assert.equal(spoken.includes(g.names[lang]), false);
      assert.equal(spoken.includes(g.text[lang]), false);
    }
  }
});

test("其他类型卡片的朗读仍包含图集内容", () => {
  const plateau = describeNature(data, layers, 88, 33, helpers);
  const country = describeAdmin(data, false, 116.4, 39.9, helpers);
  const camel = species.find((s) => s.id === "camel");
  for (const card of [plateau, country, describeSpecies(camel, 10, 20)]) {
    assert.ok(card.gallery.length > 0, card.title);
    for (const lang of ["zh", "yue", "en"]) {
      const spoken = speechTextFromCard(card, lang);
      for (const g of card.gallery) assert.ok(spoken.includes(g.names[lang]), card.title + " " + lang);
    }
  }
});
