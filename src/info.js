/**
 * 介绍卡片的文字。自然地理下介绍地形，行政区域下介绍国家或地区。
 */
import { geometryArea } from "./geo.js";
import {
  riverNameZh,
  CONTINENT_ZH,
  SUBREGION_ZH,
  BIOME_ZH,
  BIOME_NOTE,
  REGION_KIND_ZH,
  ROAD_TYPE_ZH,
  admin1TypeZh,
} from "./names.js";
import { countryFlag, admin1Flag, introKey } from "./flags.js";

const KIND_NOTE = {
  山脉: "山脉是连在一起的、高高隆起的山地，山峰一个接一个，像一条长长的带子。",
  高原: "高原是海拔较高、顶面比较宽广平坦的地方，边缘往往比较陡。",
  平原: "平原是地势低平、起伏很小的宽广平地，常常有河流经过，适合人们居住和种庄稼。",
  盆地: "盆地是四周高、中间低的地形，像一个大盆。",
  沙漠: "沙漠是降水很少、地面多沙或砾石、植物稀少的地方。",
};

export function formatLonLat(lon, lat) {
  const lonText = lon >= 0 ? `东经 ${lon.toFixed(1)}°` : `西经 ${Math.abs(lon).toFixed(1)}°`;
  const latText = lat >= 0 ? `北纬 ${lat.toFixed(1)}°` : `南纬 ${Math.abs(lat).toFixed(1)}°`;
  if (Math.abs(lat) < 0.05) return `${lonText}，赤道`;
  return `${lonText}，${latText}`;
}

function formatPopulation(pop) {
  if (!Number.isFinite(pop) || pop <= 0) return null;
  if (pop >= 100000000) return `约 ${(pop / 100000000).toFixed(2)} 亿人`;
  if (pop >= 10000) return `约 ${Math.round(pop / 10000).toLocaleString("zh-CN")} 万人`;
  return `约 ${pop.toLocaleString("zh-CN")} 人`;
}

const TYPE_ZH = {
  "Sovereign country": "主权国家",
  Country: "国家或地区",
  Dependency: "属地",
  Disputed: "有争议的地区",
  Indeterminate: "地位未定的地区",
  Sovereignty: "主权地区",
  "Lease": "租借地",
};

/**
 * 自然地理模式下，判断点击处是什么地形。
 * 返回 { title, kind, lines, feature }。
 */
export function describeNature(data, layers, lon, lat, helpers) {
  const { findContainingFeature, findNearestLineFeature, distanceToLineGeometry } = helpers;
  const regions = data.regions.features;
  const candidates = [];

  const addPolygon = (feature, kind, priority) => {
    if (feature) candidates.push({ feature, kind, priority, area: geometryArea(feature.geometry) });
  };

  if (layers.mountain) {
    addPolygon(
      findContainingFeature(regions, lon, lat, (f) => f.properties.kind === "Range/mtn"),
      "山脉",
      1,
    );
  }
  if (layers.plateau) {
    addPolygon(
      findContainingFeature(regions, lon, lat, (f) => f.properties.kind === "Plateau"),
      "高原",
      2,
    );
  }
  if (layers.plain) {
    addPolygon(
      findContainingFeature(regions, lon, lat, (f) =>
        ["Plain", "Lowland", "Basin"].includes(f.properties.kind),
      ),
      "平原",
      3,
    );
  }
  if (layers.forest && data.forests) {
    addPolygon(findContainingFeature(data.forests.features, lon, lat), "森林", 4);
  }

  // 河流和道路是线，点击点离线足够近才算点中
  const lineHits = [];
  if (layers.river && data.rivers) {
    const river = findNearestLineFeature(data.rivers.features, lon, lat, 1.2);
    if (river) lineHits.push({ feature: river, kind: "河流", distance: distanceToLineGeometry(river.geometry, lon, lat) });
  }
  if (layers.road && data.roads) {
    const road = findNearestLineFeature(data.roads.features, lon, lat, 0.8);
    if (road) lineHits.push({ feature: road, kind: "道路", distance: distanceToLineGeometry(road.geometry, lon, lat) });
  }

  // 河流和道路很细。点在面状地形里面时，只有离线很近才算点中线；
  // 不在任何面状地形里时，放宽一点，方便点中。
  const lineWins = lineHits.length > 0 && (candidates.length === 0 || lineHits.some((h) => h.distance <= 0.35));
  if (lineWins) {
    const hit = lineHits[0];
    if (hit.kind === "河流") {
      const name = riverNameZh(hit.feature.properties.name);
      return {
        title: name,
        kind: "河流",
        feature: hit.feature,
        lines: [
          ["类型", "河流"],
          ["位置", formatLonLat(lon, lat)],
        ],
        text: "河流是陆地表面流动的水体，从高处流向低处，最后常常流入湖泊、海洋或其他河流。河流两岸往往有平原和城市。",
      };
    }
    const type = ROAD_TYPE_ZH[hit.feature.properties.type] || "道路";
    return {
      title: type,
      kind: "道路",
      feature: hit.feature,
      lines: [
        ["类型", type],
        ["位置", formatLonLat(lon, lat)],
      ],
      text: "道路把城市和乡村连接起来，人们沿着道路出行、运输货物。地图上的道路来自 Natural Earth 的主要公路数据。",
    };
  }

  if (candidates.length > 0) {
    // 重叠时取面积较小的地形，更具体
    candidates.sort((a, b) => a.area - b.area || a.priority - b.priority);
    const hit = candidates[0];
    const props = hit.feature.properties;
    if (hit.kind === "森林") {
      const biome = BIOME_ZH[props.biome] || "森林";
      return {
        title: biome,
        kind: "森林",
        feature: hit.feature,
        lines: [
          ["类型", "森林"],
          ["位置", formatLonLat(lon, lat)],
        ],
        text: `${BIOME_NOTE[props.biome] || "森林是树木密集生长的地方。"}森林能保持水土、调节气候，也是许多动物的家。`,
      };
    }
    const kind = REGION_KIND_ZH[props.kind] || hit.kind;
    const lines = [
      ["类型", kind],
      ["位置", formatLonLat(lon, lat)],
    ];
    if (props.nameEn && props.nameEn !== props.name) lines.push(["英文名", props.nameEn]);
    return {
      title: props.name,
      kind,
      feature: hit.feature,
      lines,
      text: KIND_NOTE[kind] || "",
    };
  }

  const country = findContainingFeature(data.countries.features, lon, lat);
  const anyLayerOn = Object.values(layers).some(Boolean);
  if (!country) {
    return {
      title: "海洋",
      kind: "海洋",
      feature: null,
      marker: { lon, lat },
      lines: [["位置", formatLonLat(lon, lat)]],
      text: "这里是海洋。地球表面大约七成是海洋，三成是陆地。",
    };
  }
  return {
    title: country.properties.name,
    kind: "陆地",
    feature: null,
    marker: { lon, lat },
    lines: [
      ["所在国家或地区", country.properties.name],
      ["位置", formatLonLat(lon, lat)],
    ],
    text: anyLayerOn
      ? "这里没有落在已打开的地形图层上。可以打开左侧其他图层，或者点一处画出来的山脉、高原、河流、平原、森林或道路。"
      : "左侧的图层都关着。打开山脉、高原、河流、平原、森林或道路，再点一处地形，就能看到它的介绍。",
  };
}

/** 行政区域模式下，介绍国家或省、州。 */
export function describeAdmin(data, provinces, lon, lat, helpers) {
  const { findContainingFeature } = helpers;
  const country = findContainingFeature(data.countries.features, lon, lat);
  if (!country) {
    return {
      title: "海洋",
      kind: "海洋",
      feature: null,
      marker: { lon, lat },
      lines: [["位置", formatLonLat(lon, lat)]],
      text: "这里是海洋，不属于任何国家的陆地。",
    };
  }
  const props = country.properties;
  const continent = CONTINENT_ZH[props.continent] || props.continent;
  const subregion = SUBREGION_ZH[props.subregion] || props.subregion;

  let province = null;
  if (provinces && data.admin1) {
    province = findContainingFeature(data.admin1.features, lon, lat);
  }

  const lines = [];
  if (province) {
    lines.push(["所在国家或地区", props.name]);
  }
  lines.push(["大洲", continent || "—"]);
  if (subregion && subregion !== continent) lines.push(["地区", subregion]);
  if (!province && props.capital) lines.push(["首都", props.capital]);
  const population = formatPopulation(props.pop);
  if (!province && population) lines.push(["人口", population]);
  if (props.type && TYPE_ZH[props.type]) lines.push(["类别", TYPE_ZH[props.type]]);
  lines.push(["点击位置", formatLonLat(lon, lat)]);

  if (province) {
    const p = province.properties;
    const provinceLines = [];
    const typeZh = admin1TypeZh(p.type);
    if (typeZh) provinceLines.push(["行政级别", typeZh]);
    const intro = data.intros && data.intros.admin1 ? data.intros.admin1[introKey(p)] : null;
    return {
      title: p.name,
      kind: "省 / 州",
      feature: province,
      lines: [...provinceLines, ...lines],
      text: `${p.name}是${props.name}的一个省级行政区。地图上较细的线是省界或州界。`,
      flag: admin1Flag(p),
      flagAlt: `${p.name}的旗帜`,
      intro: intro || `${p.name}是${props.name}的省级行政区。`,
    };
  }

  const capitalText = props.capital ? `首都是${props.capital}。` : "";
  const intro = data.intros && data.intros.countries ? data.intros.countries[props.code] : null;
  return {
    title: props.name,
    kind: "国家或地区",
    feature: country,
    lines,
    text: `${props.name}位于${continent || "地球"}${subregion && subregion !== continent ? `的${subregion}` : ""}。${capitalText}人口数字来自 Natural Earth 的估计值。`,
    flag: countryFlag(props.code),
    flagAlt: `${props.name}的旗帜`,
    intro: intro || null,
  };
}
