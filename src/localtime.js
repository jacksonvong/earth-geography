/**
 * 用经度估算当地时间，并用太阳直射点判断该点是白天还是黑夜。
 * 这是近似：每 15 度经度约差 1 小时，不考虑法定时区边界。
 */
import { subsolarLongitudeDeg, subsolarLatitudeDeg } from "./sun.js";

/** 当地时刻相对 UTC 的小时偏移，按经度粗算。 */
export function localOffsetHours(lon) {
  let hours = lon / 15;
  if (hours > 12) hours -= 24;
  if (hours < -12) hours += 24;
  return hours;
}

/** 给定 UTC 毫秒和经度，返回当地 Date（用偏移改写 UTC 分量）。 */
export function localDate(timeMs, lon) {
  const offsetMs = localOffsetHours(lon) * 60 * 60 * 1000;
  return new Date(timeMs + offsetMs);
}

/** 格式化当地时间，例如 2026-12-30 14:05。 */
export function formatLocalTime(timeMs, lon) {
  const d = localDate(timeMs, lon);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  const hh = String(d.getUTCHours()).padStart(2, "0");
  const mm = String(d.getUTCMinutes()).padStart(2, "0");
  return `${y}-${m}-${day} ${hh}:${mm}`;
}

/**
 * 该点相对太阳的高度角近似：>0 白天，<=0 黑夜。
 * 用球面点积：位置单位向量 · 太阳方向。
 */
export function sunAmountAt(timeMs, lon, lat) {
  const sunLon = (subsolarLongitudeDeg(timeMs) * Math.PI) / 180;
  const sunLat = (subsolarLatitudeDeg(timeMs) * Math.PI) / 180;
  const lonR = (lon * Math.PI) / 180;
  const latR = (lat * Math.PI) / 180;
  const cosLat = Math.cos(latR);
  const cosSunLat = Math.cos(sunLat);
  // 地理坐标下的单位向量（与贴图左右对调无关，这里用真实经纬度）
  const px = Math.cos(latR) * Math.cos(lonR);
  const py = Math.sin(latR);
  const pz = Math.cos(latR) * Math.sin(lonR);
  const sx = cosSunLat * Math.cos(sunLon);
  const sy = Math.sin(sunLat);
  const sz = cosSunLat * Math.sin(sunLon);
  return px * sx + py * sy + pz * sz;
}

export function isDaylight(timeMs, lon, lat) {
  return sunAmountAt(timeMs, lon, lat) > 0;
}

export function dayNightLabel(timeMs, lon, lat) {
  return isDaylight(timeMs, lon, lat) ? "白天" : "黑夜";
}

/** 卡片用的当地时间一行。 */
export function describeLocalTime(timeMs, lon, lat) {
  return {
    timeText: formatLocalTime(timeMs, lon),
    dayNight: dayNightLabel(timeMs, lon, lat),
    isDay: isDaylight(timeMs, lon, lat),
  };
}
