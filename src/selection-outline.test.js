import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { SELECTION_OUTLINE_PX, selectionOutlinePaths } from "./selection-outline.js";

test("选中黄框按屏幕像素保持 1 像素，覆盖层不再画粗线", () => {
  assert.equal(SELECTION_OUTLINE_PX, 1);
  const overlay = fs.readFileSync(new URL("./overlay.js", import.meta.url), "utf8");
  const main = fs.readFileSync(new URL("./main.js", import.meta.url), "utf8");
  assert.equal(overlay.includes("ctx.lineWidth = 5"), false);
  assert.equal(overlay.includes("rgba(255, 240, 120, 0.98)\", width, height, 7"), false);
  assert.match(main, /SELECTION_OUTLINE_PX/);
  assert.match(main, /linewidth:\s*SELECTION_OUTLINE_PX\s*\*\s*renderer\.getPixelRatio\(\)/);
});

test("所有带几何的选中要素都走同一条 1 像素黄框", () => {
  const multiPolygon = selectionOutlinePaths({
    type: "MultiPolygon",
    coordinates: [
      [[[100, 20], [110, 20], [110, 30], [100, 30], [100, 20]]],
      [[[112, 20], [114, 20], [114, 22], [112, 22], [112, 20]]],
    ],
  });
  assert.equal(multiPolygon.length, 2);

  const multiLine = selectionOutlinePaths({
    type: "MultiLineString",
    coordinates: [
      [[104, 30], [106, 31]],
      [[108, 30], [110, 29]],
    ],
  });
  assert.equal(multiLine.length, 2);

  const main = fs.readFileSync(new URL("./main.js", import.meta.url), "utf8");
  assert.match(main, /view\.selection = result\.feature\s*\?\s*\{ geometry: result\.feature\.geometry \}/);
  assert.match(main, /selectionOutlinePaths\(geometry\)/);
});

test("国家和山脉的多边形会拆出边界，河流会拆出线路", () => {
  const country = selectionOutlinePaths({
    type: "Polygon",
    coordinates: [[[100, 20], [110, 20], [110, 30], [100, 30], [100, 20]]],
  });
  assert.equal(country.length, 1);
  assert.equal(country[0].length, 5);

  const river = selectionOutlinePaths({
    type: "LineString",
    coordinates: [[104, 30], [106, 31], [108, 30]],
  });
  assert.equal(river.length, 1);
  assert.deepEqual(river[0][0], [104, 30]);
});

test("跨 180 度经线的轮廓会展开，不会横穿地球", () => {
  const paths = selectionOutlinePaths({
    type: "LineString",
    coordinates: [[170, 10], [-170, 12]],
  });
  assert.equal(paths.length, 1);
  const lons = paths[0].map((point) => point[0]);
  assert.ok(Math.abs(lons[1] - lons[0]) <= 180);
});
