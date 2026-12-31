import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { speciesForFeature } from "./life.js";

const { species } = JSON.parse(fs.readFileSync(new URL("../public/data/species.json", import.meta.url)));

test("动植物记录不重复，且都有三种语言和图片", () => {
  assert.equal(new Set(species.map((s) => s.id)).size, species.length);
  assert.equal(new Set(species.map((s) => s.names.zh)).size, species.length);
  for (const s of species) {
    assert.ok(s.coords.length > 0, s.id);
    assert.ok(fs.existsSync(new URL("../public" + s.image, import.meta.url)), s.id);
    for (const lang of ["zh", "yue", "en"]) {
      assert.ok(s.names[lang], s.id + " name " + lang);
      assert.ok(s.text[lang], s.id + " text " + lang);
    }
  }
  for (const id of ["giraffe", "spotted-hyena", "zebra", "hippopotamus", "black-rhinoceros", "cheetah"]) {
    assert.ok(species.some((s) => s.id === id), id);
  }
});

test("雨林和草原补上了网纹蟒、缅甸蟒、汤氏瞪羚、尼罗鳄和角马", () => {
  for (const id of ["reticulated-python", "burmese-python", "thomsons-gazelle", "nile-crocodile", "blue-wildebeest", "sloth", "zebra"]) {
    const item = species.find((s) => s.id === id);
    assert.ok(item, id);
    assert.ok(item.coords.length > 0, id);
    assert.ok(fs.existsSync(new URL("../public" + item.image, import.meta.url)), id);
  }
});

test("每种动物和植物的中文介绍不少于约两百字", () => {
  const han = (text) => (text.match(/[\u4e00-\u9fff]/g) || []).length;
  for (const s of species) {
    assert.ok(han(s.text.zh) >= 200, s.id + " zh " + han(s.text.zh));
    assert.ok(han(s.text.yue) >= 200, s.id + " yue " + han(s.text.yue));
    assert.ok(s.text.en.split(/\s+/).length >= 120, s.id + " en");
  }
});

test("新增非洲动物不会出现在其他大陆的沙漠", () => {
  const african = ["giraffe", "spotted-hyena", "zebra", "hippopotamus", "black-rhinoceros", "cheetah", "meerkat", "ostrich", "lemur", "okapi", "thomsons-gazelle", "nile-crocodile", "blue-wildebeest"];
  for (const nameEn of ["Sahara", "Sonoran Desert", "Great Sandy Desert", "Gobi Desert", "Africa", "非洲"]) {
    const hits = speciesForFeature(species, { properties: { name: nameEn === "Sahara" ? "撒哈拉沙漠" : nameEn, nameEn } }, 100);
    assert.equal(hits.some((s) => african.includes(s.id)), false, nameEn);
  }
});
