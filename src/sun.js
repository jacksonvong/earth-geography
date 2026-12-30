/**
 * 晨昏线由当前模拟时间决定，不来自贴图上的明暗。
 * 太阳直射点的经度跟 UTC 时刻走，纬度跟一年中的日期走。
 */

const DAY_MS = 24 * 60 * 60 * 1000;

/** 太阳直射经度，单位度，范围约 -180 到 180。UTC 12 点时大约在 0 度经线。 */
export function subsolarLongitudeDeg(timeMs) {
  const utcMs = ((timeMs % DAY_MS) + DAY_MS) % DAY_MS;
  const utcHours = utcMs / (60 * 60 * 1000);
  let lon = (12 - utcHours) * 15;
  if (lon > 180) lon -= 360;
  if (lon < -180) lon += 360;
  return lon;
}

/** 太阳直射纬度，单位度。近似值，夏至附近约 +23.4，冬至附近约 -23.4。 */
export function subsolarLatitudeDeg(timeMs) {
  const date = new Date(timeMs);
  const start = Date.UTC(date.getUTCFullYear(), 0, 0);
  const day = (Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()) - start) / DAY_MS;
  return 23.44 * Math.sin((2 * Math.PI * (day - 81)) / 365);
}

/**
 * 直射点在地球自身坐标系中的方向。
 * 贴图左右对调过，正面中央大约是东经 90 度。
 */
export function subsolarLocalDirection(timeMs) {
  const lon = (subsolarLongitudeDeg(timeMs) * Math.PI) / 180;
  const lat = (subsolarLatitudeDeg(timeMs) * Math.PI) / 180;
  const cosLat = Math.cos(lat);
  return {
    x: -Math.cos(lon) * cosLat,
    y: Math.sin(lat),
    z: Math.sin(lon) * cosLat,
  };
}

/** 把地球自身坐标系里的方向转到世界坐标，跟上地球绕竖直轴的自转。 */
export function rotateY(direction, angle) {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return {
    x: direction.x * c + direction.z * s,
    y: direction.y,
    z: -direction.x * s + direction.z * c,
  };
}

export function sunWorldDirection(timeMs, earthRotationY) {
  return rotateY(subsolarLocalDirection(timeMs), earthRotationY);
}
