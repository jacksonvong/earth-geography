/**
 * 搜索国家、山脉、河流和城市。
 * 名称同时匹配中文、英文和首都名；结果按完全匹配、开头匹配、包含匹配排序。
 */
import { riverNameZh } from "./names.js";

/** 常见简称，方便搜“中国”“美国”这类课本里的叫法。 */
const COUNTRY_ALIASES = {
  CHN: ["中国", "中國", "China"],
  USA: ["美国", "美國", "United States", "America"],
  GBR: ["英国", "英國", "UK", "Britain"],
  RUS: ["俄罗斯", "俄羅斯", "Russia"],
  KOR: ["韩国", "韓國", "South Korea"],
  PRK: ["朝鲜", "朝鮮", "North Korea"],
  AUS: ["澳大利亚", "澳洲", "Australia"],
};

/** 去掉空白并转成小写，方便中英文一起搜。 */
export function normalizeQuery(value) {
  return String(value || "")
    .normalize("NFKC")
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase();
}

function namesOf(item) {
  return [item.name, item.nameEn, item.nameYue, ...(item.aliases || [])].filter(Boolean);
}

function scoreName(query, name) {
  const n = normalizeQuery(name);
  if (!n || !query) return 0;
  if (n === query) return 100;
  if (n.startsWith(query)) return 80;
  if (n.includes(query)) return 50;
  return 0;
}

function bestScore(query, item) {
  let best = 0;
  for (const name of namesOf(item)) best = Math.max(best, scoreName(query, name));
  return best;
}

/** 多边形或折线坐标的平均经纬度，用来把镜头转到该地理事物。 */
export function geometryAnchor(geometry) {
  if (!geometry) return null;
  const coords = [];
  const walk = (node) => {
    if (!Array.isArray(node) || node.length === 0) return;
    if (typeof node[0] === "number") {
      coords.push(node);
      return;
    }
    for (const child of node) walk(child);
  };
  walk(geometry.coordinates);
  if (!coords.length) return null;
  let lon = 0;
  let lat = 0;
  for (const [x, y] of coords) {
    lon += x;
    lat += y;
  }
  lon /= coords.length;
  lat /= coords.length;
  if (lon > 180) lon -= 360;
  if (lon < -180) lon += 360;
  return { lon, lat };
}

/**
 * 从已加载的地理数据和城市表建立搜索索引。
 * cities: [{ name, nameEn, lon, lat, country }]
 */
export function buildSearchIndex(data, cities = []) {
  const items = [];
  for (const feature of data?.countries?.features || []) {
    const p = feature.properties || {};
    const lon = Number.isFinite(p.labelX) ? p.labelX : geometryAnchor(feature.geometry)?.lon;
    const lat = Number.isFinite(p.labelY) ? p.labelY : geometryAnchor(feature.geometry)?.lat;
    if (!Number.isFinite(lon) || !Number.isFinite(lat)) continue;
    items.push({
      id: "country:" + (p.code || p.name),
      kind: "country",
      name: p.name,
      nameEn: p.nameEn,
      aliases: [p.capital, p.capitalEn, ...(COUNTRY_ALIASES[p.code] || [])].filter(Boolean),
      lon,
      lat,
      feature,
    });
  }
  for (const feature of data?.regions?.features || []) {
    const p = feature.properties || {};
    if (p.kind !== "Range/mtn") continue;
    const anchor = geometryAnchor(feature.geometry);
    if (!anchor) continue;
    items.push({
      id: "mountain:" + (p.nameEn || p.name),
      kind: "mountain",
      name: p.name,
      nameEn: p.nameEn,
      lon: anchor.lon,
      lat: anchor.lat,
      feature,
    });
  }
  const riverSeen = new Set();
  for (const feature of data?.rivers?.features || []) {
    const en = feature.properties?.name;
    const zh = riverNameZh(en);
    const key = zh && zh !== "无名河流" ? zh : en;
    if (!key || riverSeen.has(key)) continue;
    const anchor = geometryAnchor(feature.geometry);
    if (!anchor) continue;
    riverSeen.add(key);
    items.push({
      id: "river:" + key,
      kind: "river",
      name: zh && zh !== "无名河流" ? zh : en,
      nameEn: en,
      lon: anchor.lon,
      lat: anchor.lat,
      feature,
    });
  }
  for (const city of cities || []) {
    if (!city?.name || !Number.isFinite(city.lon) || !Number.isFinite(city.lat)) continue;
    items.push({
      id: "city:" + (city.nameEn || city.name),
      kind: "city",
      name: city.name,
      nameEn: city.nameEn,
      aliases: city.aliases || [],
      lon: city.lon,
      lat: city.lat,
      city,
    });
  }
  return items;
}

export const KIND_LABEL = {
  country: { zh: "国家", yue: "國家", en: "Country" },
  mountain: { zh: "山脉", yue: "山脈", en: "Mountain" },
  river: { zh: "河流", yue: "河流", en: "River" },
  city: { zh: "城市", yue: "城市", en: "City" },
};

/**
 * 搜索。空查询返回空数组。最多 limit 条。
 */
export function searchPlaces(index, query, limit = 8) {
  const q = normalizeQuery(query);
  if (!q) return [];
  return (index || [])
    .map((item) => ({ item, score: bestScore(q, item) }))
    .filter((row) => row.score > 0)
    .sort((a, b) => b.score - a.score || String(a.item.name).localeCompare(String(b.item.name), "zh"))
    .slice(0, limit)
    .map((row) => row.item);
}
