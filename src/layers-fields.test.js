
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { findContainingFeature, findNearestLineFeature, distanceToLineGeometry } from "./geo.js";
import { describeNature, describeAdmin, describeSpecies, describeLandmark } from "./info.js";
import { speechTextFromCard } from "./life.js";

const load = (name) => JSON.parse(fs.readFileSync(new URL("../public/data/" + name + ".json", import.meta.url)));
const data = Object.fromEntries(
  ["countries", "admin1", "regions", "rivers", "roads", "forests", "oceans", "species", "landmarks", "intros"].map((n) => [n, load(n)]),
);
data.introsLang = load("intros-lang");
const helpers = { findContainingFeature, findNearestLineFeature, distanceToLineGeometry };
const day = Date.UTC(2026, 5, 21, 4, 0, 0);
const defaults = { mountain: true, plateau: true, river: true, plain: false, forest: false, road: false, ocean: false, desert: false };
const BANNED = ["点击位置", "当地时间", "昼夜", "Location", "Local time", "Day / night"];

function assertNoPlaceTime(card, label) {
  for (const lang of ["zh", "yue", "en"]) {
    const labels = card.langs[lang].lines.map(([k]) => k);
    for (const b of BANNED) assert.equal(labels.includes(b), false, label + " " + lang + " " + b);
    const spoken = speechTextFromCard(card, lang);
    for (const b of BANNED) {
      assert.equal(spoken.includes(b + (lang === "en" ? ":" : "：")), false, label + " speech " + lang + " " + b);
    }
  }
}

test("国家或地区卡片仍显示点击位置、当地时间和昼夜", () => {
  const card = describeAdmin(data, false, 104, 35, helpers, day);
  assert.equal(card.kind, "国家或地区");
  const zh = card.langs.zh.lines.map(([k]) => k);
  for (const k of ["点击位置", "当地时间", "昼夜", "大洲", "首都", "人口"]) assert.ok(zh.includes(k), k);
  assert.ok(speechTextFromCard(card, "zh").includes("当地时间："));
});

test("省 / 州卡片不显示点击位置、当地时间和昼夜", () => {
  const card = describeAdmin(data, true, 113.3, 23.1, helpers, day);
  assert.equal(card.kind, "省 / 州");
  assertNoPlaceTime(card, "province");
  assert.ok(card.langs.zh.lines.some(([k]) => k === "所在国家或地区"));
});

test("行政区域点到海洋时不显示这三个字段", () => {
  const card = describeAdmin(data, false, -140, 0, helpers, day);
  assertNoPlaceTime(card, "admin ocean");
});

test("沙漠图层默认关闭，点沙漠仍显示沙漠卡片", () => {
  // 图层开关只控制地图显示；点中沙漠时即使沙漠图层关闭也显示沙漠详情。
  const off = describeNature(data, defaults, 10, 23, helpers, day);
  assert.equal(off.kind, "沙漠");
  const on = describeNature(data, { ...defaults, desert: true }, 10, 23, helpers, day);
  assert.equal(on.kind, "沙漠");
  assert.ok(["撒哈拉沙漠", "泰內雷沙漠"].includes(on.title), on.title);
  assert.ok(on.feature);
  assertNoPlaceTime(on, "desert");
});

test("海洋图层默认关闭，打开后点大洋或海显示对应卡片，含三种语言", () => {
  const off = describeNature(data, defaults, -140, 0, helpers, day);
  assert.equal(off.title, "海洋或未标注陆地");
  const layers = { ...defaults, ocean: true };
  for (const [lon, lat, title, kind] of [
    [-140, 0, "太平洋", "海洋"],
    [-30, 0, "大西洋", "海洋"],
    [80, -20, "印度洋", "海洋"],
    [10, 80, "北冰洋", "海洋"],
    [20, -62, "南冰洋", "海洋"],
    [114, 15, "南海", "海"],
  ]) {
    const card = describeNature(data, layers, lon, lat, helpers, day);
    assert.equal(card.title, title, lon + "," + lat);
    assert.equal(card.kind, kind);
    assert.ok(card.langs.zh.text.length > 5);
    assert.ok(card.langs.en.text.length > 5);
    assert.ok(card.langs.yue.text.length > 5);
    assert.equal(/[\u3400-\u9fff]/.test(card.langs.en.title + card.langs.en.text), false);
    assertNoPlaceTime(card, title);
  }
});

test("动植物和地标卡片不显示点击位置、当地时间和昼夜", () => {
  for (const sp of data.species.species) assertNoPlaceTime(describeSpecies(sp, ...sp.coords[0], day), sp.id);
  for (const lm of data.landmarks.landmarks || data.landmarks) assertNoPlaceTime(describeLandmark(lm, day), lm.id);
});

test("河流线改成更细的亮青色，便于和海洋区分", () => {
  const overlay = fs.readFileSync(new URL("./overlay.js", import.meta.url), "utf8");
  assert.match(overlay, /river:\s*\{\s*stroke:\s*"rgba\(46, 245, 255, 0\.98\)"/);
  assert.match(overlay, /LAYER_STYLE\.river\.stroke,\s*width,\s*height,\s*1\.7/);
  assert.equal(overlay.includes("rgba(20, 110, 220, 0.95)"), false);
});

test("自然图层默认只打开山脉和平原，并新增默认关闭的盆地", () => {
  const html = fs.readFileSync(new URL("../index.html", import.meta.url), "utf8");
  const checked = (layer) => {
    const re = new RegExp('data-layer="' + layer + '"([^>]*)/>');
    const m = html.match(re);
    assert.ok(m, layer);
    return /checked/.test(m[1]);
  };
  assert.equal(checked("mountain"), true);
  assert.equal(checked("plain"), true);
  for (const layer of ["plateau", "river", "basin", "ocean", "desert", "forest", "road"]) {
    assert.equal(checked(layer), false, layer);
  }
  assert.match(html, /layer-name">盆地</);
  const basin = describeNature(data, { basin: true }, 105.5, 30.5, helpers, day);
  assert.equal(basin.kind, "盆地");
  assert.equal(basin.title, "四川盆地");
  const overlay = fs.readFileSync(new URL("./overlay.js", import.meta.url), "utf8");
  // 四川、准噶尔、柴达木盆地的外接框面积都小于平原用的 20，盆地图层要用更小的门槛。
  assert.match(overlay, /BASIN_LABEL_MIN_SIZE = 8/);
  assert.match(overlay, /drawRegionLabels\(ctx, basins, width, height, BASIN_LABEL_MIN_SIZE,/);
  for (const name of ["四川盆地", "塔里木盆地", "准噶尔盆地", "柴达木盆地"]) {
    assert.match(overlay, new RegExp('"' + name + '"'));
  }
  const main = fs.readFileSync(new URL("./main.js", import.meta.url), "utf8");
  assert.match(main, /dataset\.kind !== "basin"/);
});

test("自然地理和行政区域的弹出卡片默认关闭", () => {
  const html = fs.readFileSync(new URL("../index.html", import.meta.url), "utf8");
  for (const id of ["animals-card-toggle", "plants-card-toggle", "landmark-card-toggle", "natural-card-toggle"]) {
    assert.equal(new RegExp('id="' + id + '"[^>]*is-active').test(html), false, id);
    assert.match(html, new RegExp('id="' + id + '"[^>]*aria-pressed="false"'));
  }
  const main = fs.readFileSync(new URL("./main.js", import.meta.url), "utf8");
  assert.match(main, /showAnimalCards:\s*false/);
  assert.match(main, /showPlantCards:\s*false/);
  assert.match(main, /showLandmarkCards:\s*false/);
  assert.match(main, /showNaturalCards:\s*false/);
  assert.match(main, /webkitTextStroke", "0px transparent"/);
  const css = fs.readFileSync(new URL("./style.css", import.meta.url), "utf8");
  const overlay = fs.readFileSync(new URL("./overlay.js", import.meta.url), "utf8");
  assert.match(css, /\.globe-label \{[\s\S]*?-webkit-text-stroke:\s*0 transparent/);
  assert.match(css, /\.globe-label \{[\s\S]*?text-shadow:\s*none/);
  assert.match(css, /\.globe-label\.is-desert/);
  // 沙漠、平原、盆地、高原名称用黑色，并且不透明。
  assert.match(overlay, /NAME_ONLY_COLOR = "#000000"/);
  assert.equal(overlay.includes("#fff6c8"), false);
  assert.match(css, /\.globe-label\.is-desert \{[\s\S]*?opacity:\s*1/);
  assert.match(css, /\.globe-label\.is-desert \{[\s\S]*?color:\s*#000000/);
  assert.equal(css.includes("text-shadow: 0 1px 3px rgba(0, 0, 0, 0.8)"), false);
  assert.equal(overlay.includes("strokeText"), false);
  assert.equal(overlay.includes("NAME_ONLY_HALO"), false);
});

test("左右面板圆角是 8 像素，并带有折叠按钮", () => {
  const css = fs.readFileSync(new URL("./style.css", import.meta.url), "utf8");
  const html = fs.readFileSync(new URL("../index.html", import.meta.url), "utf8");
  const sideBlock = css.match(/\.side-panel \{\n  left:[\s\S]*?\n\}/)[0];
  const cardBlock = css.match(/\.info-card \{\n  right:[\s\S]*?\n\}/)[0];
  assert.match(sideBlock, /border-radius:\s*8px/);
  assert.match(cardBlock, /border-radius:\s*8px/);
  assert.equal(sideBlock.includes("18px"), false);
  assert.equal(cardBlock.includes("18px"), false);
  assert.match(html, /id="side-panel-toggle"/);
  assert.match(html, /id="info-collapse"/);
  assert.match(css, /\.topic-list \{[\s\S]*?gap:\s*3px/);
  assert.equal(css.includes(".topic-list {\n  display: flex;\n  flex-direction: column;\n  gap: 4px;\n  max-height: 46vh;\n  overflow: auto;"), false);
});

test("左侧自然图层有海洋和沙漠两行，样式与其他行一致且默认关闭", () => {
  const html = fs.readFileSync(new URL("../index.html", import.meta.url), "utf8");
  for (const layer of ["ocean", "desert"]) {
    const re = new RegExp('<label class="layer-row">\\s*<svg class="layer-icon"[\\s\\S]*?<input type="checkbox" data-layer="' + layer + '"([^>]*)/>\\s*<span class="switch"');
    const m = html.match(re);
    assert.ok(m, layer);
    assert.equal(/checked/.test(m[1]), false, layer + " default off");
  }
  assert.match(html, /layer-name">海洋</);
  assert.match(html, /layer-name">沙漠</);
});
