/**
 * 经纬度与球面坐标的换算，以及点是否落在地理多边形里。
 * 贴图左右对调过半圈，所以经度 0 在贴图左边缘，正面中央（局部 +Z）大约是东经 90 度。
 */

const DEG = Math.PI / 180;

/** 经纬度（度）转地球局部坐标，半径 radius。与 sun.js 的直射点方向一致。 */
export function lonLatToVector(lonDeg, latDeg, radius = 1) {
  const lon = lonDeg * DEG;
  const lat = latDeg * DEG;
  const cosLat = Math.cos(lat);
  return {
    x: -Math.cos(lon) * cosLat * radius,
    y: Math.sin(lat) * radius,
    z: Math.sin(lon) * cosLat * radius,
  };
}

/** 地球局部坐标转经纬度（度）。 */
export function vectorToLonLat(x, y, z) {
  const length = Math.hypot(x, y, z) || 1;
  const lat = Math.asin(Math.max(-1, Math.min(1, y / length))) / DEG;
  let lon = Math.atan2(z, -x) / DEG;
  if (lon < 0) lon += 360;
  if (lon > 180) lon -= 360;
  return { lon, lat };
}

/** 经度转贴图横坐标比例，0 到 1。经度 0 在左边缘。 */
export function lonToU(lonDeg) {
  const u = lonDeg / 360;
  return u - Math.floor(u);
}

/** 纬度转贴图纵坐标比例，0 在北极，1 在南极。 */
export function latToV(latDeg) {
  return (90 - latDeg) / 180;
}

/**
 * 把一条经纬度折线展开，使相邻点的经度差不超过 180 度。
 * 这样跨过经度 0 度或 180 度的线不会横穿整张贴图。
 */
export function unwrapLine(coords) {
  const out = [];
  let prev = null;
  for (const [lon, lat] of coords) {
    let x = lon;
    if (prev !== null) {
      while (x - prev > 180) x -= 360;
      while (x - prev < -180) x += 360;
    }
    out.push([x, lat]);
    prev = x;
  }
  return out;
}

/** 把展开后的环整体平移 360 度的整数倍，让它的平均经度靠近参考经度。 */
export function shiftRingNear(ring, refLon) {
  if (ring.length === 0) return ring;
  let sum = 0;
  for (const [lon] of ring) sum += lon;
  const mean = sum / ring.length;
  const shift = Math.round((refLon - mean) / 360) * 360;
  return shift === 0 ? ring : ring.map(([lon, lat]) => [lon + shift, lat]);
}

function ringContains(lon, lat, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    const crosses = yi > lat !== yj > lat;
    if (crosses && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) {
      inside = !inside;
    }
  }
  return inside;
}

/** 一个 GeoJSON Polygon 的坐标（外环加内环）是否包含该点。 */
export function polygonContains(polygon, lon, lat) {
  if (!polygon || polygon.length === 0) return false;
  const outer = shiftRingNear(unwrapLine(polygon[0]), lon);
  if (!ringContains(lon, lat, outer)) return false;
  for (let h = 1; h < polygon.length; h += 1) {
    const hole = shiftRingNear(unwrapLine(polygon[h]), lon);
    if (ringContains(lon, lat, hole)) return false;
  }
  return true;
}

/** Polygon 或 MultiPolygon 几何是否包含该点。 */
export function geometryContains(geometry, lon, lat) {
  if (!geometry) return false;
  if (geometry.type === "Polygon") return polygonContains(geometry.coordinates, lon, lat);
  if (geometry.type === "MultiPolygon") {
    return geometry.coordinates.some((polygon) => polygonContains(polygon, lon, lat));
  }
  return false;
}

/** 多边形在经纬度平面上的近似面积，只用来比较大小。 */
export function geometryArea(geometry) {
  if (!geometry) return 0;
  const polygons =
    geometry.type === "Polygon"
      ? [geometry.coordinates]
      : geometry.type === "MultiPolygon"
        ? geometry.coordinates
        : [];
  let area = 0;
  for (const polygon of polygons) {
    polygon.forEach((ring, index) => {
      const unwrapped = unwrapLine(ring);
      let sum = 0;
      for (let i = 0, j = unwrapped.length - 1; i < unwrapped.length; j = i, i += 1) {
        sum += unwrapped[j][0] * unwrapped[i][1] - unwrapped[i][0] * unwrapped[j][1];
      }
      const ringArea = Math.abs(sum / 2);
      area += index === 0 ? ringArea : -ringArea;
    });
  }
  return area;
}

/** 点到线段的距离（经纬度平面，跨经度接缝时先展开）。 */
function distanceToSegment(lon, lat, a, b) {
  const [ax, ay] = a;
  let [bx, by] = b;
  while (bx - ax > 180) bx -= 360;
  while (bx - ax < -180) bx += 360;
  let px = lon;
  while (px - ax > 180) px -= 360;
  while (px - ax < -180) px += 360;
  const dx = bx - ax;
  const dy = by - ay;
  const lengthSq = dx * dx + dy * dy;
  let t = lengthSq === 0 ? 0 : ((px - ax) * dx + (lat - ay) * dy) / lengthSq;
  t = Math.max(0, Math.min(1, t));
  const cx = ax + t * dx;
  const cy = ay + t * dy;
  // 经度方向的距离随纬度缩小
  const scale = Math.cos(lat * DEG);
  return Math.hypot((px - cx) * scale, lat - cy);
}

/** 点到线几何（LineString 或 MultiLineString）的最短距离，单位约为度。 */
export function distanceToLineGeometry(geometry, lon, lat) {
  if (!geometry) return Infinity;
  const lines =
    geometry.type === "LineString"
      ? [geometry.coordinates]
      : geometry.type === "MultiLineString"
        ? geometry.coordinates
        : [];
  let best = Infinity;
  for (const line of lines) {
    for (let i = 1; i < line.length; i += 1) {
      const d = distanceToSegment(lon, lat, line[i - 1], line[i]);
      if (d < best) best = d;
    }
  }
  return best;
}

/** 找出包含该点的要素；多个重叠时取面积最小的那个。 */
export function findContainingFeature(features, lon, lat, predicate = () => true) {
  let best = null;
  let bestArea = Infinity;
  for (const feature of features) {
    if (!predicate(feature)) continue;
    if (!geometryContains(feature.geometry, lon, lat)) continue;
    const area = geometryArea(feature.geometry);
    if (area < bestArea) {
      best = feature;
      bestArea = area;
    }
  }
  return best;
}

/** 找出离该点最近、且距离不超过 maxDistance 的线要素。 */
export function findNearestLineFeature(features, lon, lat, maxDistance) {
  let best = null;
  let bestDistance = maxDistance;
  for (const feature of features) {
    const d = distanceToLineGeometry(feature.geometry, lon, lat);
    if (d < bestDistance) {
      best = feature;
      bestDistance = d;
    }
  }
  return best;
}
