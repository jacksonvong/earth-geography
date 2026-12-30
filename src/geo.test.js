import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import {
  lonLatToVector,
  vectorToLonLat,
  lonToU,
  unwrapLine,
  geometryContains,
  findContainingFeature,
  distanceToLineGeometry,
} from "./geo.js";

const near = (a, b, eps = 1e-9) => Math.abs(a - b) < eps;

test("东经 90 度在局部 +Z 方向", () => {
  const v = lonLatToVector(90, 0);
  assert.ok(near(v.x, 0) && near(v.y, 0) && near(v.z, 1));
});

test("经度 0 度在局部 -X 方向，北极在 +Y", () => {
  const v = lonLatToVector(0, 0);
  assert.ok(near(v.x, -1) && near(v.z, 0));
  const north = lonLatToVector(30, 90);
  assert.ok(near(north.y, 1));
});

test("局部坐标转回经纬度", () => {
  for (const [lon, lat] of [[116.4, 39.9], [-74, 40.7], [0, 0], [-179, -20], [179.5, 66]]) {
    const v = lonLatToVector(lon, lat);
    const back = vectorToLonLat(v.x, v.y, v.z);
    assert.ok(near(back.lon, lon, 1e-6), `lon ${back.lon} vs ${lon}`);
    assert.ok(near(back.lat, lat, 1e-6), `lat ${back.lat} vs ${lat}`);
  }
});

test("经度 0 度对应贴图左边缘", () => {
  assert.ok(near(lonToU(0), 0));
  assert.ok(near(lonToU(90), 0.25));
  assert.ok(near(lonToU(-90), 0.75));
});

test("跨经度接缝的折线被展开", () => {
  const line = unwrapLine([[-179, 10], [179, 10], [178, 11]]);
  assert.deepEqual(line, [[-179, 10], [-181, 10], [-182, 11]]);
});

const square = {
  type: "Polygon",
  coordinates: [[[10, 10], [20, 10], [20, 20], [10, 20], [10, 10]]],
};

test("简单多边形内外判断", () => {
  assert.equal(geometryContains(square, 15, 15), true);
  assert.equal(geometryContains(square, 25, 15), false);
});

test("跨经度 0 度的多边形", () => {
  const seam = {
    type: "Polygon",
    coordinates: [[[355, -5], [5, -5], [5, 5], [355, 5], [355, -5]]],
  };
  assert.equal(geometryContains(seam, 0, 0), true);
  assert.equal(geometryContains(seam, -2, 0), true);
  assert.equal(geometryContains(seam, 10, 0), false);
});

test("跨 180 度经线的多边形", () => {
  const dateline = {
    type: "Polygon",
    coordinates: [[[170, -5], [-170, -5], [-170, 5], [170, 5], [170, -5]]],
  };
  assert.equal(geometryContains(dateline, 179, 0), true);
  assert.equal(geometryContains(dateline, -175, 0), true);
  assert.equal(geometryContains(dateline, 160, 0), false);
});

test("带洞的多边形", () => {
  const holed = {
    type: "Polygon",
    coordinates: [
      [[0, 0], [10, 0], [10, 10], [0, 10], [0, 0]],
      [[4, 4], [6, 4], [6, 6], [4, 6], [4, 4]],
    ],
  };
  assert.equal(geometryContains(holed, 2, 2), true);
  assert.equal(geometryContains(holed, 5, 5), false);
});

test("点到线段的距离", () => {
  const line = { type: "LineString", coordinates: [[0, 0], [10, 0]] };
  assert.ok(near(distanceToLineGeometry(line, 5, 2), 2, 1e-9));
});

test("真实国家数据：北京在中国，太平洋上的点不在任何国家", () => {
  const countries = JSON.parse(fs.readFileSync(new URL("../public/data/countries.json", import.meta.url)));
  const beijing = findContainingFeature(countries.features, 116.4, 39.9);
  assert.equal(beijing?.properties.code, "CHN");
  const paris = findContainingFeature(countries.features, 2.35, 48.86);
  assert.equal(paris?.properties.code, "FRA");
  const pacific = findContainingFeature(countries.features, -140, 0);
  assert.equal(pacific, null);
});
