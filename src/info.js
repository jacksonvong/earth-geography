/**
 * 介绍卡片文字。自然地理介绍地形并附代表动植物；
 * 行政区域介绍国家或地区并附标志性建筑、景区。
 */
import { geometryArea, geometryContains, findContainingFeature } from "./geo.js";
import { isImportantRegion, isImportantSea, isImportantForest, isImportantRiver, isImportantRoad, isSaharaPart } from "./importance.js";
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
import { placeDescription } from "./place-descriptions.js";
import { speciesForFeature, speciesForForest, landmarksForCountry, landmarksForProvince } from "./life.js";
import { describeLocalTime } from "./localtime.js";

const KIND_NOTE = {
  山脉: "山脉是连在一起的、高高隆起的山地，山峰一个接一个，像一条长长的带子。",
  高原: "高原是海拔较高、顶面比较宽广平坦的地方，边缘往往比较陡。",
  平原: "平原是地势低平、起伏很小的宽广平地，常常有河流经过，适合人们居住和种庄稼。",
  盆地: "盆地是四周高、中间低的地形，像一个大盆。",
  沙漠: "沙漠是降水很少、地面多沙或砾石、植物稀少的地方。",
};

// 与 KIND_NOTE 一一对应的粤语和英文，保证三种语言说的是同一段简介。
const KIND_NOTE_YUE = {
  山脉: "山脈係連埋一齊、高高隆起嘅山地，山峰一個接一個，好似一條長長嘅帶子。",
  高原: "高原係海拔較高、頂面比較寬廣平坦嘅地方，邊緣往往比較陡。",
  平原: "平原係地勢低平、起伏好細嘅寬廣平地，成日有河流經過，適合人居住同種莊稼。",
  盆地: "盆地係四周高、中間低嘅地形，好似一個大盆。",
  沙漠: "沙漠係降水好少、地面多沙或者礫石、植物稀少嘅地方。",
};
const KIND_NOTE_EN = {
  山脉: "A mountain range is a chain of high, raised mountains, with peaks one after another like a long belt.",
  高原: "A plateau is a high area with a broad, fairly flat top, and its edges are often steep.",
  平原: "A plain is a wide, low and very flat area of land. Rivers often flow across it, and it is good for people to live and grow crops.",
  盆地: "A basin is land that is high around the edges and low in the middle, like a big bowl.",
  沙漠: "A desert is a place with very little rain, where the ground is mostly sand or gravel and few plants grow.",
};
const BIOME_NOTE_YUE = {
  1: "呢度成年溫暖多雨，樹木高大茂密，係地球上物種最多嘅森林之一。",
  2: "呢度有明顯嘅旱季，樹木喺旱季會落葉，以減少水分流失。",
  3: "呢度係熱帶同亞熱帶山地嘅針葉林，氣候比較涼爽。",
  4: "呢度四季分明，闊葉樹同針葉樹混埋一齊生長，秋天好多樹葉會變色、跌落。",
  5: "呢度以針葉樹為主，多分佈喺山地或者氣候溫和嘅地區。",
  6: "呢度冬季漫長寒冷，主要生長耐寒嘅針葉樹，係世界上面積好大嘅森林帶。",
  14: "紅樹林生長喺熱帶、亞熱帶嘅海邊泥灘上，樹根能夠喺海水漲落嘅地方站穩。",
};
const BIOME_NOTE_EN = {
  1: "It is warm and rainy all year round, with tall, dense trees, and it is one of the forests with the most species on Earth.",
  2: "There is a clear dry season, and the trees lose their leaves in the dry season to lose less water.",
  3: "This is a conifer forest in tropical and subtropical mountains, and the climate is fairly cool.",
  4: "The four seasons are distinct, broadleaf trees and conifers grow together, and in autumn many leaves change color and fall.",
  5: "Conifers are the main trees here, mostly in mountains or in areas with a mild climate.",
  6: "The winters are long and cold, and cold-hardy conifers are the main trees. It is one of the largest forest belts in the world.",
  14: "Mangroves grow on muddy shores in tropical and subtropical areas, and their roots can stand firm where the tide rises and falls.",
};
const ROAD_TYPE_YUE = {
  主要公路: "主要公路",
  次要公路: "次要公路",
  道路: "道路",
  环路: "環路",
  绕行道路: "繞行道路",
};
const ROAD_TYPE_EN = {
  "Major Highway": "major highway",
  "Secondary Highway": "secondary highway",
  Road: "road",
  Beltway: "beltway",
  Bypass: "bypass",
  Unknown: "road",
};

const KIND_YUE = {
  山脉: "山脈",
  高原: "高原",
  平原: "平原",
  盆地: "盆地",
  沙漠: "沙漠",
  森林: "森林",
  海洋: "海洋",
  海: "海",
  河流: "河流",
  运河: "運河",
  道路: "道路",
  "国家或地区": "國家或地區",
  "省 / 州": "省 / 州",
  动物: "動物",
  植物: "植物",
  标志建筑: "標誌建築",
  景区: "景區",
  人文景观: "人文景觀",
  自然景观: "自然景觀",
};

export const KIND_EN = {
  山脉: "Mountain range",
  高原: "Plateau",
  平原: "Plain",
  盆地: "Basin",
  沙漠: "Desert",
  森林: "Forest",
  河流: "River",
  运河: "Canal",
  道路: "Road",
  "国家或地区": "Country / region",
  "省 / 州": "Province / state",
  动物: "Animal",
  植物: "Plant",
  标志建筑: "Landmark",
  景区: "Scenic spot",
  人文景观: "Cultural site",
  自然景观: "Natural landscape",
  海洋: "Ocean",
  海: "Sea",
  行政区域: "Administrative region",
};

export function formatLonLat(lon, lat) {
  const lonText = lon >= 0 ? `东经 ${lon.toFixed(1)}°` : `西经 ${Math.abs(lon).toFixed(1)}°`;
  const latText = lat >= 0 ? `北纬 ${lat.toFixed(1)}°` : `南纬 ${Math.abs(lat).toFixed(1)}°`;
  if (Math.abs(lat) < 0.05) return `${lonText}，赤道`;
  return `${lonText}，${latText}`;
}

function formatLonLatEn(lon, lat) {
  const lonText = lon >= 0 ? `${lon.toFixed(1)}°E` : `${Math.abs(lon).toFixed(1)}°W`;
  const latText = lat >= 0 ? `${lat.toFixed(1)}°N` : `${Math.abs(lat).toFixed(1)}°S`;
  if (Math.abs(lat) < 0.05) return lonText + ", Equator";
  return `${lonText}, ${latText}`;
}

function formatArea(area) {
  const digits = area < 10 ? 2 : 0;
  return area.toLocaleString("zh-CN", { maximumFractionDigits: digits }) + " 平方千米";
}

function formatAreaEn(area) {
  const digits = area < 10 ? 2 : 0;
  return area.toLocaleString("en-US", { maximumFractionDigits: digits }) + " km²";
}

function formatPopulation(pop) {
  if (!Number.isFinite(pop) || pop <= 0) return null;
  if (pop >= 100000000) return `约 ${(pop / 100000000).toFixed(2)} 亿人`;
  if (pop >= 10000) return `约 ${Math.round(pop / 10000).toLocaleString("zh-CN")} 万人`;
  return `约 ${pop.toLocaleString("zh-CN")} 人`;
}

function formatPopulationEn(pop) {
  if (!Number.isFinite(pop) || pop <= 0) return null;
  if (pop >= 999995000) {
    return "about " + (pop / 1000000000).toLocaleString("en-US", { maximumFractionDigits: 3 }) + " billion";
  }
  if (pop >= 999995) {
    return "about " + (pop / 1000000).toLocaleString("en-US", { maximumFractionDigits: 2 }) + " million";
  }
  return "about " + pop.toLocaleString("en-US");
}

function englishCapital(props) {
  return props.capitalEn || props.capital;
}

const TYPE_ZH = {
  "Sovereign country": "主权国家",
  Country: "国家或地区",
  Dependency: "属地",
  Disputed: "有争议的地区",
  Indeterminate: "地位未定的地区",
  Sovereignty: "主权地区",
  Lease: "租借地",
};

function withLocal(lines, timeMs, lon, lat) {
  const local = describeLocalTime(timeMs, lon, lat);
  return {
    lines: [...lines, ["当地时间", local.timeText], ["昼夜", local.dayNight]],
    local,
  };
}

function packLangs({ title, kind, text, intro, lines, titleEn, textEn, introEn, textYue, introYue, titleYue, enValues = {}, lon, lat }) {
  const yueTitle = title; // 专名大多相同；粤语朗读用同一写法
  const linesZh = lines;
  const linesYue = lines.map(([k, v]) => [k, v]);
  const labelsEn = {
    当地时间: "Local time",
    昼夜: "Day / night",
    点击位置: "Location",
    大洲: "Continent",
    地区: "Region",
    首都: "Capital",
    人口: "Population",
    国家面积: "Area",
    类别: "Type",
    所在国家或地区: "Country",
    行政级别: "Admin level",
    生物群系: "Biome",
    类型: "Type",
  };
  const linesEn = lines.map(([k, v]) => {
    const label = labelsEn[k] || k;
    if (Object.hasOwn(enValues, k)) return [label, enValues[k]];
    if (k === "昼夜") return [label, v === "白天" ? "Day" : "Night"];
    if (k === "点击位置") return [label, formatLonLatEn(lon, lat)];
    return [label, v];
  });
  return {
    zh: {
      title,
      kind,
      text,
      intro: intro || "",
      lines: linesZh,
    },
    yue: {
      title: titleYue || yueTitle,
      kind: KIND_YUE[kind] || kind,
      text: textYue || text,
      intro: introYue || intro || "",
      lines: linesYue,
    },
    en: {
      title: titleEn || title,
      kind: KIND_EN[kind] || kind,
      text: textEn || text,
      // 英文简介缺失时留空，不把中文简介当作英文显示
      intro: introEn || "",
      lines: linesEn,
    },
  };
}

function galleryFromSpecies(list) {
  return (list || []).map((sp) => ({
    id: sp.id,
    type: sp.kind,
    names: sp.names,
    text: sp.text,
    image: sp.image,
    coords: sp.coords?.[0] || null,
    species: sp,
  }));
}

function galleryFromLandmarks(list) {
  return (list || []).map((lm) => ({
    id: lm.id,
    type: lm.kind === "natural" ? "自然景观" : lm.kind === "scenic" ? "景区" : lm.kind === "cultural" ? "人文景观" : "标志建筑",
    names: lm.names,
    text: lm.text,
    image: lm.image,
    coords: lm.coords,
    landmark: lm,
  }));
}

// 「点击位置」「当地时间」「昼夜」只在分类为「国家或地区」的卡片上显示（朗读也只读这些卡片上的）。
const PLACE_TIME_FIELDS = new Set(["点击位置", "当地时间", "昼夜"]);

function finishCard(base, timeMs, lon, lat, gallery = []) {
  let { lines, local } = withLocal(base.lines || [], timeMs, lon, lat);
  if (base.kind !== "国家或地区") {
    lines = lines.filter(([label]) => !PLACE_TIME_FIELDS.has(label));
  }
  const langs = packLangs({ ...base, lines, lon, lat });
  return {
    ...base,
    lines,
    langs,
    local,
    lon,
    lat,
    gallery,
    title: langs.zh.title,
    kind: langs.zh.kind,
    text: langs.zh.text,
    intro: langs.zh.intro || null,
  };
}

/**
 * 自然地理模式下，判断点击处是什么地形。
 */
const ALL_NATURE_LAYERS = {
  mountain: true,
  plateau: true,
  river: true,
  plain: true,
  basin: true,
  forest: true,
  road: true,
  ocean: false,
  desert: true,
};

/**
 * 自然地理的点击识别。先按左侧打开的图层判断，保持原来打开图层时的结果。
 * 打开的图层在这里没有对应元素时，再忽略开关查找所有自然元素，
 * 这样即使没有打开山脉，点中山脉也会显示山脉详情。
 * 海洋不参与这个补充查找；点到海洋或没有标注的陆地时返回没有 feature 的卡片，由调用方决定不显示。
 */
export function describeNature(data, layers, lon, lat, helpers, timeMs = Date.now()) {
  const shown = describeNatureWithLayers(data, layers, lon, lat, helpers, timeMs);
  if (shown.feature && shown.kind !== "海洋" && shown.kind !== "海") return shown;
  const any = describeNatureWithLayers(data, ALL_NATURE_LAYERS, lon, lat, helpers, timeMs);
  if (any.feature && any.kind !== "海洋" && any.kind !== "海") return any;
  return shown;
}


/** 沙漠点击：撒哈拉的各个小沙漠统一识别为撒哈拉沙漠；不重要的沙漠不识别。 */
function findDesert(regions, lon, lat) {
  const hit = findContainingFeature(regions, lon, lat, (f) => f.properties.kind === "Desert" && (isImportantRegion(f) || isSaharaPart(f)));
  if (hit && isSaharaPart(hit)) {
    return regions.find((f) => f.properties.kind === "Desert" && f.properties.name === "撒哈拉沙漠") || hit;
  }
  return hit;
}

function describeNatureWithLayers(data, layers, lon, lat, helpers, timeMs = Date.now()) {
  const { findContainingFeature, findNearestLineFeature, distanceToLineGeometry } = helpers;
  const regions = data.regions.features;
  const candidates = [];

  const addPolygon = (feature, kind, priority) => {
    if (feature) candidates.push({ feature, kind, priority, area: geometryArea(feature.geometry) });
  };

  if (layers.mountain) {
    addPolygon(
      findContainingFeature(regions, lon, lat, (f) => f.properties.kind === "Range/mtn" && isImportantRegion(f)),
      "山脉",
      1,
    );
  }
  if (layers.plateau) {
    addPolygon(
      findContainingFeature(regions, lon, lat, (f) => f.properties.kind === "Plateau" && isImportantRegion(f)),
      "高原",
      2,
    );
  }
  if (layers.plain) {
    addPolygon(
      findContainingFeature(regions, lon, lat, (f) =>
        ["Plain", "Lowland"].includes(f.properties.kind) && isImportantRegion(f),
      ),
      "平原",
      3,
    );
  }
  if (layers.basin) {
    addPolygon(
      findContainingFeature(regions, lon, lat, (f) => f.properties.kind === "Basin" && isImportantRegion(f)),
      "盆地",
      3,
    );
  }
  if (layers.forest && data.forests) {
    addPolygon(findContainingFeature(data.forests.features, lon, lat, isImportantForest), "森林", 4);
  }
  if (layers.desert) {
    addPolygon(
      findDesert(regions, lon, lat),
      "沙漠",
      // 许多沙漠同时落在高原、盆地或山脉范围内，打开沙漠图层时优先显示沙漠
      0,
    );
  }

  const lineHits = [];
  if (layers.river && data.rivers) {
    const river = findNearestLineFeature(data.rivers.features.filter(isImportantRiver), lon, lat, 1.2);
    if (river) lineHits.push({ feature: river, kind: "河流", distance: distanceToLineGeometry(river.geometry, lon, lat) });
  }
  if (layers.road && data.roads) {
    const road = findNearestLineFeature(data.roads.features.filter(isImportantRoad), lon, lat, 0.8);
    if (road) lineHits.push({ feature: road, kind: "道路", distance: distanceToLineGeometry(road.geometry, lon, lat) });
  }

  const lineWins = lineHits.length > 0 && (candidates.length === 0 || lineHits.some((h) => h.distance <= 0.35));
  if (lineWins) {
    const hit = lineHits.sort((a, b) => a.distance - b.distance)[0];
    if (hit.kind === "河流") {
      const props = hit.feature.properties;
      // 运河和河流一样处理，但用运河自己的名称和介绍。
      if (props.canal && props.names) {
        return finishCard(
          {
            title: props.names.zh,
            kind: "运河",
            feature: hit.feature,
            marker: { lon, lat },
            lines: [["点击位置", formatLonLat(lon, lat)]],
            text: props.text.zh,
            titleEn: props.names.en,
            textEn: props.text.en,
            titleYue: props.names.yue,
            textYue: props.text.yue,
          },
          timeMs,
          lon,
          lat,
          [],
        );
      }

      const name = riverNameZh(hit.feature.properties.name);
      const riverText = placeDescription(hit.feature.properties.name, name);
      const gallery = galleryFromSpecies(speciesForFeature(data.species?.species || data.species, hit.feature));
      return finishCard(
        {
          title: name,
          kind: "河流",
          feature: hit.feature,
          marker: { lon, lat },
          lines: [["点击位置", formatLonLat(lon, lat)]],
          text: riverText?.zh || `${name}是一条重要河流。地图上的青色线条表示河流走向。`,
          titleEn: hit.feature.properties.name || "Unnamed river",
          textEn: riverText?.en || (hit.feature.properties.name
            ? hit.feature.properties.name + " is an important river. The cyan lines on the map show the course of the river."
            : "This is an unnamed river. The cyan lines on the map show the course of the river."),
          textYue: riverText?.yue || name + "係一條重要河流。地圖上嘅青色線條表示河流走向。",
        },
        timeMs,
        lon,
        lat,
        gallery,
      );
    }
    const name = hit.feature.properties.name || "道路";
    const type = ROAD_TYPE_ZH[hit.feature.properties.type] || "道路";
    return finishCard(
      {
        title: name,
        kind: "道路",
        feature: hit.feature,
        marker: { lon, lat },
        lines: [
          ["类型", type],
          ["点击位置", formatLonLat(lon, lat)],
        ],
        text: `${name === "道路" ? "这条道路" : name}属于${type}，是连接城市和地区的主要公路。地图上的红色线条表示主要道路的走向。`,
        titleEn: hit.feature.properties.name || "Road",
        textEn: (hit.feature.properties.name || "This road") + " is a " + (ROAD_TYPE_EN[hit.feature.properties.type] || "road") + ", a main road linking cities and regions. The red lines on the map show the course of the main roads.",
        textYue: (name === "道路" ? "呢條道路" : name) + "屬於" + (ROAD_TYPE_YUE[type] || type) + "，係連接城市同地區嘅主要公路。地圖上嘅紅色線條表示主要道路嘅走向。",
        enValues: { 类型: hit.feature.properties.type || "Road" },
      },
      timeMs,
      lon,
      lat,
      [],
    );
  }

  if (candidates.length > 0) {
    candidates.sort((a, b) => a.priority - b.priority || a.area - b.area);
    const hit = candidates[0];
    const props = hit.feature.properties;
    const name = hit.kind === "森林" && props.biome && BIOME_ZH[props.biome] ? BIOME_ZH[props.biome] : (props.name || props.nameEn || hit.kind);
    const kindZh = hit.kind;
    const note = KIND_NOTE[kindZh] || KIND_NOTE[hit.kind] || "";
    const biome = props.biome ? BIOME_ZH[props.biome] || props.biome : null;
    const lines = [["点击位置", formatLonLat(lon, lat)]];
    if (biome) lines.unshift(["生物群系", biome]);
    const speciesList = data.species?.species || data.species;
    let matchedSpecies;
    if (hit.kind === "森林") {
      const localRegions = regions
        .filter((f) => geometryContains(f.geometry, lon, lat))
        .sort((a, b) => geometryArea(a.geometry) - geometryArea(b.geometry));
      const country = findContainingFeature(data.countries?.features || [], lon, lat);
      const province = findContainingFeature(data.admin1?.features || [], lon, lat);
      matchedSpecies = speciesForForest(speciesList, hit.feature, localRegions, country, province, lon, lat);
    } else {
      matchedSpecies = speciesForFeature(speciesList, hit.feature, 6);
    }
    const gallery = galleryFromSpecies(matchedSpecies);
    const placeText = placeDescription(props.name, props.nameEn, biome ? String(props.biome) : null);
    const extra = biome && BIOME_NOTE[props.biome] ? BIOME_NOTE[props.biome] : "";
    const extraYue = biome && BIOME_NOTE_YUE[props.biome] ? BIOME_NOTE_YUE[props.biome] : "";
    const extraEn = biome && BIOME_NOTE_EN[props.biome] ? BIOME_NOTE_EN[props.biome] : "";
    return finishCard(
      {
        title: name,
        kind: kindZh,
        feature: hit.feature,
        marker: { lon, lat },
        lines,
        text: placeText?.zh || `${note}${extra ? extra : ""}`,
        titleEn: hit.kind === "森林" ? (props.nameEn || props.name || name) : (props.nameEn || name),
        enValues: biome ? { 生物群系: props.name || biome } : {},
        textEn: placeText?.en || (KIND_NOTE_EN[kindZh] || KIND_NOTE_EN[hit.kind] || "") + extraEn,
        textYue: placeText?.yue || (KIND_NOTE_YUE[kindZh] || KIND_NOTE_YUE[hit.kind] || "") + extraYue,
      },
      timeMs,
      lon,
      lat,
      gallery,
    );
  }

  if (layers.ocean && data.oceans) {
    const seas = data.oceans.features.filter((f) => f.properties.kind === "sea" && isImportantSea(f));
    const oceans = data.oceans.features.filter((f) => f.properties.kind === "ocean");
    // 海位于大洋边缘，先判断海，再判断大洋
    const sea = findContainingFeature(seas, lon, lat);
    const ocean = sea ? null : findContainingFeature(oceans, lon, lat);
    const hit = sea || ocean;
    if (hit) {
      const props = hit.properties;
      return finishCard(
        {
          title: props.name,
          kind: sea ? "海" : "海洋",
          feature: hit,
          marker: { lon, lat },
          lines: [],
          text: (sea && placeDescription(props.name)?.zh) || props.text,
          titleEn: props.nameEn || props.name,
          textEn: (sea && placeDescription(props.name)?.en) || props.textEn,
          titleYue: props.nameYue || props.name,
          textYue: (sea && placeDescription(props.name)?.yue) || props.textYue,
        },
        timeMs,
        lon,
        lat,
        [],
      );
    }
  }

  return finishCard(
    {
      title: "海洋或未标注陆地",
      kind: "海洋",
      feature: null,
      marker: { lon, lat },
      lines: [["点击位置", formatLonLat(lon, lat)]],
      text: "这里没有打开的地形图层，或者点到了海洋。可以打开左侧图层后再试。",
      titleEn: "Ocean or unlabeled land",
      textEn: "No terrain layer is turned on here, or this point is in the ocean. You can turn on a layer on the left and try again.",
      textYue: "呢度冇打開嘅地形圖層，或者撳到海洋。可以打開左邊嘅圖層之後再試。",
    },
    timeMs,
    lon,
    lat,
    [],
  );
}

export function describeAdmin(data, provinces, lon, lat, helpers, timeMs = Date.now()) {
  const { findContainingFeature } = helpers;
  const country = findContainingFeature(data.countries.features, lon, lat);
  if (!country) {
    return finishCard(
      {
        title: "海洋或未标注地区",
        kind: "行政区域",
        feature: null,
        marker: { lon, lat },
        lines: [["点击位置", formatLonLat(lon, lat)]],
        text: "这里可能是海洋，或地图上未单独标出的地区。",
        titleEn: "Ocean or unlabeled area",
        textEn: "This may be ocean or an area not marked separately on the map.",
      },
      timeMs,
      lon,
      lat,
      [],
    );
  }

  const props = country.properties;
  const continent = CONTINENT_ZH[props.continent] || props.continent;
  const subregion = SUBREGION_ZH[props.subregion] || props.subregion;

  let province = null;
  if (provinces && data.admin1) {
    province = findContainingFeature(data.admin1.features, lon, lat);
  }

  const lines = [];
  const enValues = {
    所在国家或地区: props.nameEn || props.name,
    大洲: props.continent || "—",
    地区: props.subregion || "—",
    首都: englishCapital(props),
    人口: formatPopulationEn(props.pop),
    类别: props.type,
  };
  if (province) lines.push(["所在国家或地区", props.name]);
  lines.push(["大洲", continent || "—"]);
  if (subregion && subregion !== continent) lines.push(["地区", subregion]);
  if (!province && props.capital) lines.push(["首都", props.capital]);
  const area = data.countryAreas ? data.countryAreas[props.code] : null;
  if (!province && Number.isFinite(area) && area > 0) {
    lines.push(["国家面积", formatArea(area)]);
    enValues["国家面积"] = formatAreaEn(area);
  }
  const population = formatPopulation(props.pop);
  if (!province && population) lines.push(["人口", population]);
  if (props.type && TYPE_ZH[props.type]) lines.push(["类别", TYPE_ZH[props.type]]);
  lines.push(["点击位置", formatLonLat(lon, lat)]);

  const gallery = galleryFromLandmarks(
    landmarksForCountry(data.landmarks?.landmarks || data.landmarks, props.code, 10),
  );

  if (province) {
    const p = province.properties;
    const provinceLines = [];
    const typeZh = admin1TypeZh(p.type);
    if (typeZh) provinceLines.push(["行政级别", typeZh]);
    const intro = data.intros && data.intros.admin1 ? data.intros.admin1[introKey(p)] : null;
    return finishCard(
      {
        title: p.name,
        kind: "省 / 州",
        feature: province,
        marker: { lon, lat },
        lines: [...provinceLines, ...lines],
        enValues: { ...enValues, 行政级别: (p.type || "").replaceAll("|", " / ") },
        text: `${p.name}是${props.name}的一个省级行政区。地图上较细的线是省界或州界。`,
        flag: admin1Flag(p),
        flagAlt: `${p.name}的旗帜`,
        intro: intro || `${p.name}是${props.name}的省级行政区。`,
        titleEn: p.nameEn || p.name,
        textEn: `${p.nameEn || p.name} is a first-level administrative division of ${props.nameEn || props.name}.`,
        introEn: englishAdminIntro(data, p),
        introYue: cantoneseAdminIntro(data, p),
      },
      timeMs,
      lon,
      lat,
      galleryFromLandmarks(landmarksForProvince(data.landmarks?.landmarks || data.landmarks, props.code, province, 10, geometryContains)),
    );
  }

  const capitalText = props.capital ? `首都是${props.capital}。` : "";
  const intro = data.intros && data.intros.countries ? data.intros.countries[props.code] : null;
  return finishCard(
    {
      title: props.name,
      kind: "国家或地区",
      feature: country,
      marker: { lon, lat },
      lines,
      text: `${props.name}位于${continent || "地球"}${subregion && subregion !== continent ? `的${subregion}` : ""}。${capitalText}人口数字来自 Natural Earth 的估计值。`,
      flag: countryFlag(props.code),
      flagAlt: `${props.name}的旗帜`,
      intro: intro || null,
      titleEn: props.nameEn || props.name,
      textEn: `${props.nameEn || props.name} is in ${props.continent || "the world"}.${props.capital ? ` Capital: ${englishCapital(props)}.` : ""}`,
      enValues,
      introEn: englishCountryIntro(data, props),
      introYue: cantoneseCountryIntro(data, props),
    },
    timeMs,
    lon,
    lat,
    gallery,
  );
}

function langIntros(data, lang) {
  return data.introsLang?.[lang] || null;
}

/** 英文简介：优先英文维基百科开头；没有时用数据里的英文名组成一句，不回退到中文。 */
function englishCountryIntro(data, props) {
  const stored = langIntros(data, "en")?.countries?.[props.code];
  if (stored) return stored;
  return `${props.nameEn || props.name} is a country or territory shown on this map.`;
}

function englishAdminIntro(data, p) {
  const stored = langIntros(data, "en")?.admin1?.[introKey(p)];
  if (stored) return stored;
  return `${p.nameEn || p.name} is an administrative division of ${p.country || "its country"}.`;
}

/** 粤语简介沿用中文简介，转成繁体。 */
function cantoneseCountryIntro(data, props) {
  return langIntros(data, "yue")?.countries?.[props.code] || undefined;
}

function cantoneseAdminIntro(data, p) {
  return langIntros(data, "yue")?.admin1?.[introKey(p)] || undefined;
}

/** 物种卡片（点分布标记时）。 */
export function describeSpecies(species, lon, lat, timeMs = Date.now()) {
  const name = species.names.zh;
  return finishCard(
    {
      title: name,
      kind: species.kind === "plant" ? "植物" : "动物",
      feature: null,
      marker: { lon, lat },
      lines: [["点击位置", formatLonLat(lon, lat)]],
      text: "",
      intro: species.text.zh,
      introEn: species.text.en,
      introYue: species.text.yue,
      titleEn: species.names.en,
      textEn: "",
      titleYue: species.names.yue,
      // 粤语介绍只放在简介里，正文留空，避免同一段显示和朗读两次。
      textYue: "",
    },
    timeMs,
    lon,
    lat,
    galleryFromSpecies([species]),
  );
}

/** 地标卡片。 */
export function describeLandmark(landmark, timeMs = Date.now()) {
  const [lon, lat] = landmark.coords;
  const kind =
    landmark.kind === "natural"
      ? "自然景观"
      : landmark.kind === "scenic"
        ? "景区"
        : landmark.kind === "cultural"
          ? "人文景观"
          : "标志建筑";
  return finishCard(
    {
      title: landmark.names.zh,
      kind,
      feature: null,
      marker: { lon, lat },
      lines: [["点击位置", formatLonLat(lon, lat)]],
      text: "",
      intro: landmark.text.zh,
      introEn: landmark.text.en,
      introYue: landmark.text.yue,
      titleEn: landmark.names.en,
      textEn: "",
      titleYue: landmark.names.yue,
      textYue: "",
    },
    timeMs,
    lon,
    lat,
    galleryFromLandmarks([landmark]),
  );
}
