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

test("新增非洲动物不会出现在其他大陆的沙漠", () => {
  const african = ["giraffe", "spotted-hyena", "zebra", "hippopotamus", "black-rhinoceros", "cheetah", "meerkat", "ostrich", "lemur", "okapi"];
  for (const nameEn of ["Sahara", "Sonoran Desert", "Great Sandy Desert", "Gobi Desert", "Africa", "非洲"]) {
    const hits = speciesForFeature(species, { properties: { name: nameEn === "Sahara" ? "撒哈拉沙漠" : nameEn, nameEn } }, 100);
    assert.equal(hits.some((s) => african.includes(s.id)), false, nameEn);
  }
});
