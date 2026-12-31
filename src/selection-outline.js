/**
 * 选中轮廓：把国家、省州、山脉、平原、高原、盆地、沙漠、森林、河流、道路等几何拆成球面折线。
 * 线宽按屏幕像素计算，放大时仍保持大约 1 像素。
 */
import { unwrapLine } from "./geo.js";

/** 选中黄框在屏幕上的宽度，单位是 CSS 像素。 */
export const SELECTION_OUTLINE_PX = 1;

function polygonsOf(geometry) {
  if (!geometry) return [];
  if (geometry.type === "Polygon") return [geometry.coordinates];
  if (geometry.type === "MultiPolygon") return geometry.coordinates;
  return [];
}

function linesOf(geometry) {
  if (!geometry) return [];
  if (geometry.type === "LineString") return [geometry.coordinates];
  if (geometry.type === "MultiLineString") return geometry.coordinates;
  return [];
}

/** 一条折线展开后，跨经度接缝也不会从地球中间穿过去。 */
function pathFromCoords(coords) {
  if (!coords || coords.length < 2) return null;
  return unwrapLine(coords).map(([lon, lat]) => [lon, lat]);
}

/**
 * 选中要素的轮廓折线。
 * 多边形画出每一圈边界；河流等线状要素画出线路本身。
 */
export function selectionOutlinePaths(geometry) {
  const paths = [];
  for (const polygon of polygonsOf(geometry)) {
    for (const ring of polygon) {
      const path = pathFromCoords(ring);
      if (path) paths.push(path);
    }
  }
  for (const line of linesOf(geometry)) {
    const path = pathFromCoords(line);
    if (path) paths.push(path);
  }
  return paths;
}
