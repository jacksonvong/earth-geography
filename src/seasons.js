/**
 * 四季、地轴倾角、昼夜长短和月相。
 * 地轴倾角约 23.5 度；太阳直射点随一年中的日期在南北回归线之间移动。
 */
import { DAY_MS } from "./clock.js";
import { subsolarLatitudeDeg } from "./sun.js";

/** 地轴相对公转轨道面垂线的倾角，单位度。 */
export const AXIS_TILT_DEG = 23.5;

/** 回归线纬度，与 sun.js 中的直射纬度振幅一致。 */
export const TROPIC_DEG = 23.44;

/** 极圈纬度。 */
export const POLAR_CIRCLE_DEG = 90 - TROPIC_DEG;

const DEG = Math.PI / 180;

/** 北半球天文四季：春分、夏至、秋分、冬至附近换季。南半球相反。 */
export function seasonName(timeMs, hemisphere = "north") {
  const date = new Date(timeMs);
  const month = date.getUTCMonth() + 1;
  const day = date.getUTCDate();
  const md = month * 100 + day;
  let north;
  if (md >= 321 && md < 621) north = "spring";
  else if (md >= 621 && md < 923) north = "summer";
  else if (md >= 923 && md < 1221) north = "autumn";
  else north = "winter";
  if (hemisphere === "south") {
    return { spring: "autumn", summer: "winter", autumn: "spring", winter: "summer" }[north];
  }
  return north;
}

export const SEASON_LABEL = {
  zh: { spring: "春季", summer: "夏季", autumn: "秋季", winter: "冬季" },
  yue: { spring: "春季", summer: "夏季", autumn: "秋季", winter: "冬季" },
  en: { spring: "spring", summer: "summer", autumn: "autumn", winter: "winter" },
};

/** 南北半球季节相反。 */
export function oppositeSeason(season) {
  return { spring: "autumn", summer: "winter", autumn: "spring", winter: "summer" }[season] || season;
}

/**
 * 某纬度在给定直射纬度下的昼长（小时）。
 * 极昼 24，极夜 0。
 */
export function dayLengthHours(latDeg, subsolarLatDeg) {
  const lat = latDeg * DEG;
  const dec = subsolarLatDeg * DEG;
  const cosH = -Math.tan(lat) * Math.tan(dec);
  if (cosH <= -1) return 24;
  if (cosH >= 1) return 0;
  return ((2 * Math.acos(Math.max(-1, Math.min(1, cosH)))) / DEG) / 15;
}

/** 正午太阳高度角（度）。 */
export function noonSunAltitudeDeg(latDeg, subsolarLatDeg) {
  return 90 - Math.abs(latDeg - subsolarLatDeg);
}

/**
 * 正午影长相对杆高的倍数。太阳在地平线以下时返回 Infinity。
 * 影长 = 杆高 / tan(正午太阳高度)。
 */
export function noonShadowRatio(latDeg, subsolarLatDeg) {
  const alt = noonSunAltitudeDeg(latDeg, subsolarLatDeg);
  if (alt <= 0) return Infinity;
  return 1 / Math.tan(alt * DEG);
}

/** 二分二至的代表日期（UTC 正午），用于演示。 */
export function solarTermDate(year, term) {
  const map = {
    "vernal-equinox": Date.UTC(year, 2, 20, 12, 0, 0),
    "summer-solstice": Date.UTC(year, 5, 21, 12, 0, 0),
    "autumn-equinox": Date.UTC(year, 8, 23, 12, 0, 0),
    "winter-solstice": Date.UTC(year, 11, 21, 12, 0, 0),
  };
  return map[term] ?? Date.UTC(year, 2, 20, 12, 0, 0);
}

/** 直射点是否落在南北回归线之间（含回归线附近的数值误差）。 */
export function subsolarBetweenTropics(timeMs) {
  const lat = subsolarLatitudeDeg(timeMs);
  return lat <= TROPIC_DEG + 0.05 && lat >= -TROPIC_DEG - 0.05;
}

const SYNODIC_MONTH_MS = 29.530588853 * DAY_MS;
const KNOWN_NEW_MOON_MS = Date.UTC(2000, 0, 6, 18, 14, 0);

/**
 * 月相：以朔望月近似。
 * fraction 0 为新月，0.5 为满月。
 */
export function moonPhase(timeMs) {
  const age = ((timeMs - KNOWN_NEW_MOON_MS) % SYNODIC_MONTH_MS + SYNODIC_MONTH_MS) % SYNODIC_MONTH_MS;
  const fraction = age / SYNODIC_MONTH_MS;
  const names = [
    { max: 0.03, id: "new", zh: "新月", yue: "新月", en: "new moon" },
    { max: 0.22, id: "waxing-crescent", zh: "娥眉月", yue: "娥眉月", en: "waxing crescent" },
    { max: 0.28, id: "first-quarter", zh: "上弦月", yue: "上弦月", en: "first quarter" },
    { max: 0.47, id: "waxing-gibbous", zh: "盈凸月", yue: "盈凸月", en: "waxing gibbous" },
    { max: 0.53, id: "full", zh: "满月", yue: "滿月", en: "full moon" },
    { max: 0.72, id: "waning-gibbous", zh: "亏凸月", yue: "虧凸月", en: "waning gibbous" },
    { max: 0.78, id: "third-quarter", zh: "下弦月", yue: "下弦月", en: "third quarter" },
    { max: 0.97, id: "waning-crescent", zh: "残月", yue: "殘月", en: "waning crescent" },
    { max: 1.01, id: "new", zh: "新月", yue: "新月", en: "new moon" },
  ];
  const found = names.find((item) => fraction < item.max) || names[0];
  return {
    ageDays: age / DAY_MS,
    fraction,
    id: found.id,
    names: { zh: found.zh, yue: found.yue, en: found.en },
  };
}

/** 格式化模拟日期，例如 2026-06-21。 */
export function formatSimDate(timeMs) {
  const d = new Date(timeMs);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}
