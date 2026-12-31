/**
 * 经纬网：经线、纬线，以及赤道、南北回归线、南北极圈。
 * 坐标与 geo.js 一致：经度 0 在局部 -X，东经 90 在局部 +Z。
 */
import { lonLatToVector } from "./geo.js";
import { POLAR_CIRCLE_DEG, TROPIC_DEG } from "./seasons.js";

export const GRATICULE_STEP_DEG = 15;

export const SPECIAL_PARALLELS = [
  { id: "antarctic", lat: -POLAR_CIRCLE_DEG, names: { zh: "南极圈", yue: "南極圈", en: "Antarctic Circle" }, color: 0x7ec8ff },
  { id: "tropic-capricorn", lat: -TROPIC_DEG, names: { zh: "南回归线", yue: "南回歸線", en: "Tropic of Capricorn" }, color: 0xffc857 },
  { id: "equator", lat: 0, names: { zh: "赤道", yue: "赤道", en: "Equator" }, color: 0xff6b6b },
  { id: "tropic-cancer", lat: TROPIC_DEG, names: { zh: "北回归线", yue: "北回歸線", en: "Tropic of Cancer" }, color: 0xffc857 },
  { id: "arctic", lat: POLAR_CIRCLE_DEG, names: { zh: "北极圈", yue: "北極圈", en: "Arctic Circle" }, color: 0x7ec8ff },
];

/** 一条纬线上的点，闭合。radius 略大于 1，避免和球面重叠闪烁。 */
export function parallelPoints(latDeg, radius = 1.008, segments = 180) {
  const points = [];
  for (let i = 0; i <= segments; i += 1) {
    const lon = -180 + (360 * i) / segments;
    const v = lonLatToVector(lon, latDeg, radius);
    points.push(v);
  }
  return points;
}

/** 一条经线上的点，从南极到北极。 */
export function meridianPoints(lonDeg, radius = 1.008, segments = 90) {
  const points = [];
  for (let i = 0; i <= segments; i += 1) {
    const lat = -90 + (180 * i) / segments;
    const v = lonLatToVector(lonDeg, lat, radius);
    points.push(v);
  }
  return points;
}

/** 普通纬线纬度，不含五条特殊纬线。 */
export function regularParallelLats(step = GRATICULE_STEP_DEG) {
  const special = new Set(SPECIAL_PARALLELS.map((p) => Number(p.lat.toFixed(4))));
  const lats = [];
  for (let lat = -90 + step; lat <= 90 - step; lat += step) {
    if (![...special].some((s) => Math.abs(s - lat) < 0.2)) lats.push(lat);
  }
  return lats;
}

/** 经线经度，含 0 度与 180 度。 */
export function meridianLons(step = GRATICULE_STEP_DEG) {
  const lons = [];
  for (let lon = -180; lon < 180; lon += step) lons.push(lon);
  return lons;
}
