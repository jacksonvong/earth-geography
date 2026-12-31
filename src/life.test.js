import test from "node:test";
import assert from "node:assert/strict";
import {
  haversineKm,
  speciesForFeature,
  landmarksForCountry,
  landmarkPopupsWithoutNaturalDupes,
  findSpeciesNear,
  speechTextFromCard,
  markerPoints,
} from "./life.js";

const species = [
  {
    id: "snow-leopard",
    kind: "animal",
    names: { zh: "雪豹", yue: "雪豹", en: "Snow leopard" },
    coords: [[88, 35]],
    regions: ["青藏高原", "Tibetan Plateau"],
    text: { zh: "高原猫科。", yue: "高原貓科。", en: "Highland cat." },
  },
  {
    id: "bamboo",
    kind: "plant",
    names: { zh: "竹子", yue: "竹", en: "Bamboo" },
    coords: [[104, 30]],
    regions: ["四川盆地"],
    text: { zh: "竹子。", yue: "竹。", en: "Bamboo." },
  },
];

test("haversine 同点距离为 0", () => {
  assert.equal(haversineKm(0, 0, 0, 0), 0);
});

test("青藏高原特征匹配雪豹", () => {
  const feature = { properties: { name: "青藏高原", nameEn: "Tibetan Plateau" }, geometry: { type: "Point", coordinates: [90, 34] } };
  const hits = speciesForFeature(species, feature);
  assert.equal(hits[0].id, "snow-leopard");
});

test("按国家取地标", () => {
  const landmarks = [
    { id: "a", country: "CHN", names: { zh: "长城" } },
    { id: "b", country: "FRA", names: { zh: "铁塔" } },
  ];
  assert.equal(landmarksForCountry(landmarks, "CHN").length, 1);
});

test("自然景观关闭时人文景观仍包含同名自然地点", () => {
  const landmarks = [{ id: "zhangjiajie" }, { id: "great-wall" }];
  const natural = [{ id: "zhangjiajie" }];
  const shown = landmarkPopupsWithoutNaturalDupes(landmarks, natural, false);
  assert.deepEqual(shown.map((item) => item.id), ["zhangjiajie", "great-wall"]);
});

test("自然景观打开时人文景观不再重复显示同名地点", () => {
  const landmarks = [{ id: "zhangjiajie" }, { id: "great-wall" }];
  const natural = [{ id: "zhangjiajie" }];
  const shown = landmarkPopupsWithoutNaturalDupes(landmarks, natural, true);
  assert.deepEqual(shown.map((item) => item.id), ["great-wall"]);
});

test("附近物种查找", () => {
  const sp = findSpeciesNear(species, 88.2, 35.1, "animal", 500);
  assert.equal(sp.id, "snow-leopard");
});

test("标记点展开坐标", () => {
  assert.equal(markerPoints(species, "animal").length, 1);
});

test("朗读文本包含标题和说明", () => {
  const card = {
    langs: {
      zh: { title: "青藏高原", kind: "高原", intro: "世界屋脊", text: "很高。", lines: [["海拔", "4000米"]] },
    },
    gallery: [{ names: { zh: "雪豹" }, text: { zh: "高山猫科" } }],
  };
  const text = speechTextFromCard(card, "zh");
  assert.match(text, /青藏高原/);
  assert.match(text, /雪豹/);
});
