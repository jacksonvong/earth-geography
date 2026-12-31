import test from "node:test";
import assert from "node:assert/strict";
import { vectorToLonLat } from "./geo.js";
import {
  SPECIAL_PARALLELS,
  parallelPoints,
  meridianPoints,
  regularParallelLats,
  meridianLons,
} from "./graticule.js";
import { POLAR_CIRCLE_DEG, TROPIC_DEG } from "./seasons.js";

test("特殊纬线包含赤道、南北回归线和南北极圈", () => {
  const ids = SPECIAL_PARALLELS.map((p) => p.id);
  assert.deepEqual(ids, ["antarctic", "tropic-capricorn", "equator", "tropic-cancer", "arctic"]);
  const equator = SPECIAL_PARALLELS.find((p) => p.id === "equator");
  assert.equal(equator.lat, 0);
  assert.ok(Math.abs(SPECIAL_PARALLELS.find((p) => p.id === "tropic-cancer").lat - TROPIC_DEG) < 1e-9);
  assert.ok(Math.abs(SPECIAL_PARALLELS.find((p) => p.id === "arctic").lat - POLAR_CIRCLE_DEG) < 1e-9);
});

test("赤道上的点纬度接近 0", () => {
  const pts = parallelPoints(0);
  for (const p of pts) {
    const ll = vectorToLonLat(p.x, p.y, p.z);
    assert.ok(Math.abs(ll.lat) < 1e-6);
  }
});

test("经线从南极附近到北极附近", () => {
  const pts = meridianPoints(90);
  const south = vectorToLonLat(pts[0].x, pts[0].y, pts[0].z);
  const north = vectorToLonLat(pts[pts.length - 1].x, pts[pts.length - 1].y, pts[pts.length - 1].z);
  assert.ok(south.lat < -89);
  assert.ok(north.lat > 89);
});

test("普通纬线不含赤道和回归线", () => {
  const lats = regularParallelLats();
  assert.equal(lats.includes(0), false);
  assert.equal(lats.some((lat) => Math.abs(lat - TROPIC_DEG) < 0.2), false);
  assert.ok(lats.includes(30));
});

test("经线每隔 15 度一条", () => {
  const lons = meridianLons();
  assert.equal(lons.length, 24);
  assert.ok(lons.includes(0));
  assert.ok(lons.includes(-180) || lons.includes(180));
});
