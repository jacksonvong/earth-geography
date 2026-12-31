import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { describeLandmark } from "./info.js";
import { landmarkPopupsWithoutNaturalDupes } from "./life.js";

const html = fs.readFileSync(new URL("../index.html", import.meta.url), "utf8");
const data = JSON.parse(fs.readFileSync(new URL("../public/data/natural-landscapes.json", import.meta.url)));
const places = data.places;
const required = ["张家界", "九寨沟", "桂林漓江", "富士山", "尼亚加拉瀑布", "大峡谷", "黄石国家公园", "伊瓜苏瀑布", "乌鲁鲁", "下龙湾", "桌山"];
const chinese = /[\u3400-\u9fff]/;

test("行政区域有自然景观按钮，且默认关闭", () => {
  assert.match(html, /id="landmark-card-toggle"/);
  assert.match(html, /id="natural-card-toggle"/);
  assert.match(html, /自然景观/);
  assert.equal(/id="natural-card-toggle"[^>]*is-active/.test(html), false);
  assert.match(html, /id="natural-card-toggle"[^>]*aria-pressed="false"/);
});

test("自然景观数据包含指定名胜，且都有坐标、图片和三语介绍", () => {
  const names = places.map((p) => p.names.zh);
  for (const name of required) assert.ok(names.includes(name), name);
  assert.ok(places.length >= 30);
  const ids = new Set();
  for (const place of places) {
    assert.equal(ids.has(place.id), false, place.id);
    ids.add(place.id);
    assert.equal(place.kind, "natural");
    assert.equal(place.coords.length, 2);
    assert.ok(Number.isFinite(place.coords[0]) && Number.isFinite(place.coords[1]), place.id);
    assert.ok(place.coords[0] >= -180 && place.coords[0] <= 180, place.id);
    assert.ok(place.coords[1] >= -90 && place.coords[1] <= 90, place.id);
    for (const lang of ["zh", "yue", "en"]) {
      assert.ok(place.names[lang], place.id + " name " + lang);
      assert.ok(place.text[lang] && place.text[lang].length > 12, place.id + " text " + lang);
    }
    assert.equal(chinese.test(place.text.en), false, place.id);
    const imagePath = new URL("../public" + place.image, import.meta.url);
    assert.equal(fs.existsSync(imagePath), true, place.image);
    assert.ok(fs.statSync(imagePath).size > 1000, place.image);
  }
});

test("两边都打开时，重叠的 16 个地点只作为自然景观出现", () => {
  const landmarks = JSON.parse(fs.readFileSync(new URL("../public/data/landmarks.json", import.meta.url))).landmarks;
  const overlap = [
    "zhangjiajie", "jiuzhaigou", "li-river", "mount-fuji", "niagara-falls", "grand-canyon",
    "yellowstone", "iguazu-falls", "uluru", "ha-long-bay", "table-mountain", "matterhorn",
    "milford-sound", "west-lake", "mount-tai", "sugarloaf",
  ];
  for (const id of overlap) {
    assert.ok(landmarks.some((item) => item.id === id), "landmark " + id);
    assert.ok(places.some((item) => item.id === id), "natural " + id);
  }
  const culturalOnly = landmarkPopupsWithoutNaturalDupes(landmarks, places, false);
  assert.equal(culturalOnly.length, landmarks.length);
  const bothOn = landmarkPopupsWithoutNaturalDupes(landmarks, places, true);
  for (const id of overlap) {
    assert.equal(bothOn.some((item) => item.id === id), false, id);
  }
  assert.ok(bothOn.some((item) => item.id === "great-wall"));
  assert.equal(bothOn.length, landmarks.length - overlap.length);
});

test("自然景观详情卡片分类为自然景观，并带三语标题", () => {
  const place = places.find((p) => p.id === "zhangjiajie");
  const card = describeLandmark(place, Date.UTC(2026, 5, 21, 4, 0, 0));
  assert.equal(card.kind, "自然景观");
  assert.equal(card.langs.zh.title, "张家界");
  assert.equal(card.langs.en.title, "Zhangjiajie");
  assert.equal(card.langs.en.kind, "Natural landscape");
  assert.ok(card.langs.yue.intro);
});
