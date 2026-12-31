/**
 * 动物、植物分布，以及行政区域下的标志性建筑 / 景区。
 * 数据来自 public/data/species.json 与 landmarks.json，事实为公开常见知识。
 */

export function haversineKm(lon1, lat1, lon2, lat2) {
  const toRad = (d) => (d * Math.PI) / 180;
  const r = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * r * Math.asin(Math.sqrt(a));
}

const GENERIC_REGIONS = new Set([
  "沙漠", "荒漠", "戈壁", "desert", "deserts",
  "山脉", "山", "mountain", "mountains", "mountain range",
  "高原", "plateau", "平原", "plain", "盆地", "basin",
  "森林", "雨林", "forest", "rainforest",
  "海洋", "海", "ocean", "sea", "河流", "河", "river",
  "热带", "热带草原", "草原", "savanna",
  "非洲", "africa", "亚洲", "asia", "北美洲", "north america",
  "南美洲", "south america", "欧洲", "europe",
]);

function normalizeRegion(value) {
  return typeof value === "string" ? value.normalize("NFKC").trim().replace(/\s+/g, " ").toLowerCase() : "";
}

/** 只匹配该物种明确标注的具体地名，不用通用生境词或距离补足。 */
export function speciesForFeature(speciesList, feature, limit = 4) {
  if (!speciesList?.length || !feature?.properties) return [];
  const p = feature.properties;
  const names = new Set(
    [p.name, p.nameEn, p.name_zh].map(normalizeRegion).filter((n) => n && !GENERIC_REGIONS.has(n)),
  );
  if (!names.size) return [];
  return speciesList
    .filter((sp) =>
      (sp.regions || []).some((r) => {
        const key = normalizeRegion(r);
        return key && !GENERIC_REGIONS.has(key) && names.has(key);
      }),
    )
    .slice(0, limit);
}


/** 森林是全球性的生物群系，只显示点击处所在具体地区、且适应该森林类型的物种。 */
export function speciesForForest(speciesList, forestFeature, localRegions, country, province, lon, lat, limit = 4) {
  if (!speciesList?.length || !forestFeature) return [];
  const biome = Number(forestFeature.properties?.biome);
  const found = new Set();
  const areas = new Set();
  for (const region of localRegions || []) {
    for (const n of [region.properties?.name, region.properties?.nameEn]) {
      const key = normalizeRegion(n);
      if (key && !GENERIC_REGIONS.has(key)) areas.add(key);
    }
  }
  for (const s of speciesList) {
    const f = s.forest;
    if (!f || !f.biomes.includes(biome)) continue;
    const keys = [...(s.regions || []), ...(f.regions || [])].map(normalizeRegion);
    const inRegion = keys.some((k) => !GENERIC_REGIONS.has(k) && areas.has(k));
    const provinceKey = province ? province.properties.code + ":" + province.properties.nameEn : "";
    const inProvince = Boolean(provinceKey && (f.provinces || []).includes(provinceKey));
    const inCountry = (f.countries || []).some((c) => c.code === country?.properties?.code && c.biomes.includes(biome));
    const inBounds = Boolean(f.bounds && lon >= f.bounds[0][0] && lon <= f.bounds[1][0] && lat >= f.bounds[0][1] && lat <= f.bounds[1][1]);
    if (inRegion || inProvince || inCountry || inBounds) found.add(s);
  }
  return [...found].slice(0, limit);
}

export function landmarksForCountry(landmarks, countryCode, limit = 4) {
  if (!landmarks?.length || !countryCode) return [];
  return landmarks.filter((l) => l.country === countryCode).slice(0, limit);
}

export function landmarksForProvince(landmarks, countryCode, province, limit = 4, geometryContains) {
  if (!landmarks?.length || !countryCode || !province) return [];
  return landmarks.filter((l) => {
    if (l.country !== countryCode) return false;
    if (l.provinces) return l.provinces.includes(province.properties?.nameEn);
    return Boolean(l.coords && geometryContains?.(province.geometry, l.coords[0], l.coords[1]));
  }).slice(0, limit);
}

export function findSpeciesNear(speciesList, lon, lat, kind, maxKm = 900) {
  const pool = (speciesList || []).filter((s) => !kind || s.kind === kind);
  let best = null;
  let bestD = Infinity;
  for (const sp of pool) {
    for (const [slon, slat] of sp.coords || []) {
      const d = haversineKm(lon, lat, slon, slat);
      if (d < bestD) {
        bestD = d;
        best = sp;
      }
    }
  }
  if (best && bestD <= maxKm) return best;
  return null;
}

export function markerPoints(speciesList, kind) {
  const points = [];
  for (const sp of speciesList || []) {
    if (kind && sp.kind !== kind) continue;
    for (const [lon, lat] of sp.coords || []) {
      points.push({ lon, lat, species: sp, kind: sp.kind });
    }
  }
  return points;
}

export function landmarkPoints(landmarks, countryCode = null) {
  return (landmarks || [])
    .filter((l) => !countryCode || l.country === countryCode)
    .map((l) => ({ lon: l.coords[0], lat: l.coords[1], landmark: l, kind: "landmark" }));
}

/**
 * 自然景观打开时，人文景观弹窗不再重复显示同一地点。
 * 自然景观关闭时，仍返回原来的全部人文景观。
 */
export function landmarkPopupsWithoutNaturalDupes(landmarks, naturalPlaces, showNaturalCards) {
  const list = landmarks || [];
  if (!showNaturalCards) return list;
  const naturalIds = new Set((naturalPlaces || []).map((place) => place.id));
  return list.filter((landmark) => !naturalIds.has(landmark.id));
}

/** 把卡片内容按语言取出可朗读的纯文本。 */
export function speechTextFromCard(card, langId) {
  if (!card) return "";
  const pack = card.langs?.[langId] || card.langs?.zh;
  if (!pack) {
    return [card.title, card.intro, card.text].filter(Boolean).join("。");
  }
  const lines = (pack.lines || []).map(([k, v]) => `${k}：${v}`).join("。");
  // 沙漠卡片只朗读沙漠本身的介绍，不朗读图集中动植物的名称和说明。
  const isDesert = card.kind === "沙漠" || card.langs?.zh?.kind === "沙漠";
  // 动物、植物、地标卡片的图集里只有它自己，说明和简介相同，朗读时跳过，避免同一段读两遍。
  const gallery = (isDesert ? [] : card.gallery || [])
    .filter((g) => !(pack.intro && (g.text?.[langId] || g.text?.zh) === pack.intro))
    .map((g) => {
      const n = g.names?.[langId] || g.names?.zh || "";
      const t = g.text?.[langId] || g.text?.zh || "";
      return [n, t].filter(Boolean).join("，");
    })
    .filter(Boolean)
    .join("。");
  const result = [pack.title, pack.kind, lines, pack.intro, pack.text, gallery].filter(Boolean).join("。");
  if (langId === "en" && card.langs?.en) {
    return result.replace(/。/g, ". ").replace(/：/g, ": ").replace(/，/g, ", ").replace(/\. \. /g, ". ");
  }
  return result;
}

export function pickLangPack(card, langId) {
  return card?.langs?.[langId] || card?.langs?.zh || {
    title: card?.title || "",
    kind: card?.kind || "",
    intro: card?.intro || "",
    text: card?.text || "",
    lines: card?.lines || [],
  };
}

/**
 * 旋转弹窗去重：同一种动物、植物或同一个地标只保留最朝向相机的一处；
 * 彼此相距不超过 samePlaceKm 的不同对象视为同一个地方，只保留其中一个。
 */
export function chooseUniquePopups(candidates, limit = 4, samePlaceKm = 280) {
  const bestByEntity = new Map();
  for (const item of candidates || []) {
    const key = item.entityId || item.id;
    const prev = bestByEntity.get(key);
    if (!prev || item.facing > prev.facing) bestByEntity.set(key, item);
  }
  const ranked = [...bestByEntity.values()].sort(
    (a, b) => b.facing - a.facing || String(a.entityId || a.id).localeCompare(String(b.entityId || b.id)),
  );
  const chosen = [];
  for (const item of ranked) {
    const crowded = chosen.some(
      (other) => haversineKm(other.lon, other.lat, item.lon, item.lat) < samePlaceKm,
    );
    if (crowded) continue;
    chosen.push(item);
    if (chosen.length >= limit) break;
  }
  return chosen;
}
