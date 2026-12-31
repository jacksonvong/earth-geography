/**
 * 把地理数据画到一张等距圆柱投影的透明画布上，再贴到地球外面一层。
 * 画布的横坐标和地球贴图一致：经度 0 度在左边缘。
 */
import { lonToU, latToV, unwrapLine, shiftRingNear, geometryContains } from "./geo.js";
import { riverNameZh, BIOME_ZH } from "./names.js";
import { isImportantRegion, isImportantSea, isImportantForest, isImportantRiver, isImportantRoad } from "./importance.js";

export const OVERLAY_WIDTH = 4096;
export const OVERLAY_HEIGHT = 2048;

export const COUNTRY_COLORS = [
  "#ffd166",
  "#8fd694",
  "#f4978e",
  "#90c2e7",
  "#c3a6e0",
  "#f6bd60",
  "#84dcc6",
];

export const LAYER_STYLE = {
  forest: { fill: "rgba(24, 122, 52, 0.42)", stroke: "rgba(16, 92, 40, 0.7)" },
  plain: { fill: "rgba(214, 232, 120, 0.5)", stroke: "rgba(120, 140, 40, 0.9)" },
  plateau: { fill: "rgba(214, 150, 72, 0.5)", stroke: "rgba(140, 84, 30, 0.9)" },
  mountain: { fill: "rgba(150, 92, 52, 0.55)", stroke: "rgba(92, 50, 22, 0.95)" },
  // 亮青色，和深蓝的海洋区分开。
  river: { stroke: "rgba(46, 245, 255, 0.98)" },
  road: { stroke: "rgba(230, 70, 40, 0.9)" },
  desert: { fill: "rgba(236, 200, 120, 0.55)", stroke: "rgba(170, 125, 50, 0.9)" },
  ocean: { fill: "rgba(0, 190, 170, 0.48)", stroke: "rgba(210, 255, 250, 1)" },
  sea: { fill: "rgba(255, 190, 65, 0.46)", stroke: "rgba(255, 226, 140, 1)" },
};

// 每次重画时记录已经放下的标签框，后来的标签如果压在上面就不再画。
let placedLabels = [];
let overlayLabels = [];

const LABEL_FONT = '"PingFang SC", "Hiragino Sans GB", "Noto Sans SC", "Noto Sans CJK SC", "Microsoft YaHei", sans-serif';

function xOf(lon, width) {
  return (lon / 360) * width;
}

function yOf(lat, height) {
  return latToV(lat) * height;
}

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

/** 把一个多边形路径加入当前路径，并在左右各复制一份，保证跨接缝的部分也能画出来。 */
function addPolygonPath(ctx, polygon, width, height) {
  const outer = unwrapLine(polygon[0]);
  const rings = [outer];
  let sum = 0;
  for (const [lon] of outer) sum += lon;
  const mean = sum / outer.length;
  for (let h = 1; h < polygon.length; h += 1) {
    rings.push(shiftRingNear(unwrapLine(polygon[h]), mean));
  }
  for (const shift of [-360, 0, 360]) {
    for (const ring of rings) {
      ring.forEach(([lon, lat], index) => {
        const x = xOf(lon + shift, width);
        const y = yOf(lat, height);
        if (index === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.closePath();
    }
  }
}

function drawPolygons(ctx, features, style, width, height, lineWidth) {
  for (const feature of features) {
    ctx.beginPath();
    for (const polygon of polygonsOf(feature.geometry)) {
      addPolygonPath(ctx, polygon, width, height);
    }
    if (style.fill) {
      ctx.fillStyle = style.fill;
      ctx.fill("evenodd");
    }
    if (style.stroke) {
      ctx.strokeStyle = style.stroke;
      ctx.lineWidth = lineWidth;
      ctx.stroke();
    }
  }
}

function drawLines(ctx, features, color, width, height, lineWidth) {
  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  for (const feature of features) {
    for (const line of linesOf(feature.geometry)) {
      const unwrapped = unwrapLine(line);
      for (const shift of [-360, 0, 360]) {
        unwrapped.forEach(([lon, lat], index) => {
          const x = xOf(lon + shift, width);
          const y = yOf(lat, height);
          if (index === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
      }
    }
  }
  ctx.stroke();
}

/** 多边形最大外环的中心，用来放名称。 */
function labelPoint(geometry) {
  let best = null;
  let bestSize = -1;
  for (const polygon of polygonsOf(geometry)) {
    const ring = unwrapLine(polygon[0]);
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const [lon, lat] of ring) {
      minX = Math.min(minX, lon);
      maxX = Math.max(maxX, lon);
      minY = Math.min(minY, lat);
      maxY = Math.max(maxY, lat);
    }
    const size = (maxX - minX) * (maxY - minY);
    if (size > bestSize) {
      bestSize = size;
      let lon = (minX + maxX) / 2;
      lon = ((lon % 360) + 360) % 360;
      best = { lon, lat: (minY + maxY) / 2, size, w: maxX - minX, h: maxY - minY };
    }
  }
  return best;
}



// 面积小的国家或区域，名称字号也相对缩小。以德国为基准：德国两个字的大小保持不变。
// 用区域跨度（外接框宽高的几何平均）和名称字数衡量“装得下”的程度，再按平方根缓和差距，
// 并限制在基准的 0.5 到 1.15 倍之间，避免小地方的字小到看不清、大地方的字过大。
const LABEL_REF_FIT = 8.35 / 2;
function areaLabelSize(baseSize, spanW, spanH, text) {
  const chars = Math.max(1, [...String(text)].length);
  const span = Math.sqrt(Math.max(0.0001, spanW) * Math.max(0.0001, spanH));
  const ratio = Math.sqrt(span / chars / LABEL_REF_FIT);
  return baseSize * Math.min(1.15, Math.max(0.5, ratio));
}

// 地名分级：1 缩小时也显示，2 中等大小起显示，3 放大后才显示。
// 数据里没有知名度，按面积（山脉、高原、平原）或长度（河流）排序作为替代，
// 再用少量人工指定保证：中国缩小时有喜马拉雅山脉、长江、黄河，中等大小时有天山、阿尔泰山脉。
const TIER_ALWAYS = new Set([
  "喜马拉雅山脉",
  "阿尔卑斯山",
  "青藏高原",
  "长江",
  "黄河",
]);
const TIER_MEDIUM = new Set([
  "京杭大运河",
  "苏伊士运河",
  "巴拿马运河",
  "天山山脉",
  "阿尔泰山脉",
  "昆仑山脉",
  "大兴安岭",
  "比利牛斯山",
  "云贵高原",
  "黄土高原",
  "华北平原",
  "东北平原",
  "黑龙江",
  "雅鲁藏布江－布拉马普特拉河",
  "雅鲁藏布江",
]);
// 长江、尼罗河的上游河段在数据里等级也很高，缩小和中等大小时不单独标出。
const FAMOUS_RIVERS = new Set(["长江", "黄河", "尼罗河", "亚马孙河", "密西西比河"]);

const TIER_DETAIL = new Set(["通天河", "沱沱河", "当曲", "白尼罗河", "维多利亚尼罗河", "艾伯特尼罗河"]);

const AREA_TIERS = {
  "Range/mtn": [60, 15],
  Plateau: [250, 30],
  Plain: [200, 30],
  Lowland: [200, 30],
  Basin: [200, 30],
};

function regionTier(kind, name, area) {
  if (TIER_ALWAYS.has(name)) return 1;
  if (TIER_MEDIUM.has(name)) return 2;
  const [top, mid] = AREA_TIERS[kind] || [Infinity, Infinity];
  if (area >= top) return 1;
  if (area >= mid) return 2;
  return 3;
}

function riverTier(name, lengthKm, canal) {
  if (TIER_ALWAYS.has(name)) return 1;
  if (TIER_MEDIUM.has(name)) return 2;
  if (TIER_DETAIL.has(name) || canal) return 3;
  // 缩小时只保留最著名的大河。湄公河、勒拿河、额尔齐斯河、印度河、伏尔加河等放到中等大小再显示。
  if (FAMOUS_RIVERS.has(name)) return 1;
  if (lengthKm >= 2200) return 2;
  if (lengthKm >= 900) return 2;
  return 3;
}

function ringArea(ring) {
  let sum = 0;
  for (let i = 0; i < ring.length; i += 1) {
    const [x1, y1] = ring[i];
    const [x2, y2] = ring[(i + 1) % ring.length];
    sum += x1 * y2 - x2 * y1;
  }
  return Math.abs(sum / 2);
}

/** 最大外环的面积（平方度，已按纬度收缩经度），用来代替知名度排序。 */
function largestRingArea(geometry) {
  let best = 0;
  for (const polygon of polygonsOf(geometry)) {
    const ring = unwrapLine(polygon[0]);
    if (!ring.length) continue;
    const meanLat = ring.reduce((s, p) => s + p[1], 0) / ring.length;
    const area = ringArea(ring) * Math.max(0.15, Math.cos((meanLat * Math.PI) / 180));
    best = Math.max(best, area);
  }
  return best;
}

/** 最大外环上各点的主方向，返回沿线的两个点，用来让名称顺着山脉走向。 */
function regionAxis(geometry) {
  let best = null;
  let bestSize = -1;
  for (const polygon of polygonsOf(geometry)) {
    const ring = unwrapLine(polygon[0]);
    const xs = ring.map((p) => p[0]);
    const ys = ring.map((p) => p[1]);
    const size = (Math.max(...xs) - Math.min(...xs)) * (Math.max(...ys) - Math.min(...ys));
    if (size > bestSize) {
      bestSize = size;
      best = ring;
    }
  }
  if (!best || best.length < 3) return null;
  const meanLat = best.reduce((s, p) => s + p[1], 0) / best.length;
  const k = Math.max(0.15, Math.cos((meanLat * Math.PI) / 180));
  const pts = best.map(([lon, lat]) => [lon * k, lat]);
  const mx = pts.reduce((s, p) => s + p[0], 0) / pts.length;
  const my = pts.reduce((s, p) => s + p[1], 0) / pts.length;
  let xx = 0;
  let yy = 0;
  let xy = 0;
  for (const [x, y] of pts) {
    xx += (x - mx) ** 2;
    yy += (y - my) ** 2;
    xy += (x - mx) * (y - my);
  }
  const theta = 0.5 * Math.atan2(2 * xy, xx - yy);
  const dx = Math.cos(theta);
  const dy = Math.sin(theta);
  let minT = Infinity;
  let maxT = -Infinity;
  for (const [x, y] of pts) {
    const t = (x - mx) * dx + (y - my) * dy;
    minT = Math.min(minT, t);
    maxT = Math.max(maxT, t);
  }
  // 取主轴中间一段，避免端点落到区域之外太远
  const a = minT + (maxT - minT) * 0.3;
  const b = minT + (maxT - minT) * 0.7;
  return [
    [(mx + dx * a) / k, my + dy * a],
    [(mx + dx * b) / k, my + dy * b],
  ];
}

function kmBetween(a, b) {
  const d = Math.PI / 180;
  const dl = (b[0] - a[0]) * d;
  const dp = (b[1] - a[1]) * d;
  const s = Math.sin(dp / 2) ** 2 + Math.cos(a[1] * d) * Math.cos(b[1] * d) * Math.sin(dl / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(s));
}

function lineLengthKm(line) {
  let len = 0;
  for (let i = 1; i < line.length; i += 1) len += kmBetween(line[i - 1], line[i]);
  return len;
}

/** 河流最长一段的中点，以及中点前后沿河道的两个点，用来让名称顺着河道。 */
function riverAnchor(geometry) {
  let best = null;
  let bestLen = -1;
  for (const line of linesOf(geometry)) {
    const len = lineLengthKm(line);
    if (len > bestLen) {
      bestLen = len;
      best = line;
    }
  }
  if (!best || best.length < 2) return null;
  const line = unwrapLine(best);
  const half = bestLen / 2;
  let acc = 0;
  let mid = Math.floor(line.length / 2);
  for (let i = 1; i < line.length; i += 1) {
    acc += kmBetween(line[i - 1], line[i]);
    if (acc >= half) {
      mid = i;
      break;
    }
  }
  const reach = Math.max(bestLen * 0.12, 60);
  let i0 = mid;
  let d0 = 0;
  while (i0 > 0 && d0 < reach) {
    d0 += kmBetween(line[i0 - 1], line[i0]);
    i0 -= 1;
  }
  let i1 = mid;
  let d1 = 0;
  while (i1 < line.length - 1 && d1 < reach) {
    d1 += kmBetween(line[i1], line[i1 + 1]);
    i1 += 1;
  }
  return { point: line[mid], dir: [line[i0], line[i1]] };
}


// 区域数据里有一部分名称是繁体或台湾译名，页面使用简体中文，显示前统一转换。
const TRADITIONAL_CHARS = {
  脈: "脉", 亞: "亚", 磯: "矶", 爾: "尔", 馬: "马", 蘭: "兰", 庫: "库", 內: "内", 達: "达", 維: "维",
  東: "东", 歐: "欧", 烏: "乌", 諾: "诺", 圖: "图", 興: "兴", 裡: "里", 納: "纳", 頓: "顿", 凱: "凯",
  寧: "宁", 萊: "莱", 義: "义", 薩: "萨", 圓: "圆", 頂: "顶", 揚: "扬", 國: "国", 華: "华", 極: "极",
  濱: "滨", 倫: "伦", 愛: "爱", 茲: "兹", 親: "亲", 盧: "卢", 邁: "迈", 鹽: "盐", 擔: "担", 幾: "几",
  羅: "罗", 遜: "逊", 魯: "鲁", 裏: "里", 屬: "属", 領: "领",
};
const SIMPLIFIED_NAMES = {
  安地斯山脉: "安第斯山脉",
  洛矶山脉: "落基山脉",
  衣索比亚高原: "埃塞俄比亚高原",
  札格罗斯山脉: "扎格罗斯山脉",
  "Borohoro Mountains": "博罗霍罗山",
};

function simplifiedName(name) {
  if (!name) return name;
  const converted = [...name].map((ch) => TRADITIONAL_CHARS[ch] || ch).join("");
  return SIMPLIFIED_NAMES[converted] || converted;
}

function hasChinese(text) {
  return /[\u4e00-\u9fff]/.test(text || "");
}

function drawLabel(ctx, text, lon, lat, width, height, size, color = "#1d2a1f", halo = "", extra = null) {
  const x = lonToU(lon) * width;
  const y = yOf(lat, height);
  ctx.font = "600 " + size + "px " + LABEL_FONT;
  const halfW = ctx.measureText(text).width / 2 + 10;
  const halfH = size * 0.85;
  const boxes = [];
  for (const shift of [-width, 0, width]) {
    boxes.push({ x0: x + shift - halfW, x1: x + shift + halfW, y0: y - halfH, y1: y + halfH });
  }
  // 是否显示由屏幕上的缩放级别和重叠判断决定，贴图阶段不丢弃名称，
  // 否则放大后本该出现的细节名称会因为在贴图上重叠而永远缺失。

  // 名称不画进贴图，交给屏幕上的文字层，字号随地球缩放一起变化。
  // 地图上的文字一律不描边，halo 参数保留但不使用。
  overlayLabels.push({ text, lon, lat, size, color, halo: "", ...(extra || {}) });
  return true;

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineJoin = "round";
  ctx.lineWidth = halo === "rgba(255, 255, 255, 0.85)" ? Math.max(3, size / 5) : Math.max(4, size / 4.5);
  ctx.strokeStyle = halo;
  ctx.fillStyle = color;
  for (const shift of [-width, 0, width]) {
    ctx.strokeText(text, x + shift, y);
    ctx.fillText(text, x + shift, y);
  }
  return true;
}

// 没有底色时，名称用亮色字，不再描边。
const NAME_ONLY_COLOR = "#fff6c8";

// 青藏高原的外接框中心紧挨喜马拉雅山脉，名称会和喜马拉雅山脉重叠而被隐藏。
// 改放到高原内部偏北的位置，两层同时打开时两个名称都能显示。
const REGION_LABEL_POS = {
  青藏高原: [90, 35.8],
};

function drawRegionLabels(ctx, features, width, height, minSize, fontSize, color, halo, labelKind) {
  const candidates = [];
  for (const feature of features) {
    const point = labelPoint(feature.geometry);
    if (!point || point.size < minSize) continue;
    const name = simplifiedName(feature.properties.name);
    // 高原、平原、沙漠按区域大小调整字号；山脉名称沿线排列，保持原字号。
    const regionFont = labelKind === "plateau" || labelKind === "plain" || labelKind === "basin" || labelKind === "desert"
      ? areaLabelSize(fontSize, point.w, point.h, name)
      : fontSize;
    const kind = feature.properties.kind;
    const tier = regionTier(kind, name, largestRingArea(feature.geometry));
    const extra = { kind: labelKind, tier };
    const fixed = REGION_LABEL_POS[name];
    if (fixed) {
      point.lon = fixed[0];
      point.lat = fixed[1];
    }
    // 山脉名称顺着山脉走向；高原、平原名称水平放在区域中间。
    if (labelKind === "mountain") {
      const axis = regionAxis(feature.geometry);
      if (axis) extra.dir = axis;
    }
    candidates.push({ text: name, point, extra, font: regionFont });
  }
  candidates.sort((a, b) => a.extra.tier - b.extra.tier || b.point.size - a.point.size);
  for (const c of candidates) {
    drawLabel(ctx, c.text, c.point.lon, c.point.lat, width, height, c.font, color, halo, c.extra);
  }
}

/**
 * 大洋名称。跨日期变更线的大洋（太平洋）外接框中心会落到别处，
 * 所以用预先选好的标签位置；同一个大洋分成几块时，只在最大的一块上标一次。
 */
const OCEAN_LABEL_POS = {
  太平洋: [160, 5],
  大西洋: [-30, 5],
  印度洋: [78, -25],
  北冰洋: [0, 84],
  南冰洋: [20, -66],
};

function drawOceanLabels(ctx, features, width, height, fontSize, color, halo) {
  for (const feature of features) {
    const name = simplifiedName(feature.properties.name);
    const fixed = OCEAN_LABEL_POS[name];
    if (fixed) {
      drawLabel(ctx, name, fixed[0], fixed[1], width, height, fontSize, color, halo);
      continue;
    }
    const point = labelPoint(feature.geometry);
    if (point) drawLabel(ctx, name, point.lon, point.lat, width, height, fontSize, color, halo);
  }
}

let oceanCanvas = null;

function drawOceans(ctx, data, width, height) {
  const document = ctx.canvas.ownerDocument;
  let target = ctx;
  if (document) {
    if (!oceanCanvas) oceanCanvas = document.createElement("canvas");
    if (oceanCanvas.width !== width) oceanCanvas.width = width;
    if (oceanCanvas.height !== height) oceanCanvas.height = height;
    target = oceanCanvas.getContext("2d");
    target.clearRect(0, 0, width, height);
  }
  const oceans = data.oceans.features.filter((f) => f.properties.kind === "ocean");
  const seas = data.oceans.features.filter((f) => f.properties.kind === "sea" && isImportantSea(f));

  // 海洋只显示名称，不画面和边界。
  drawOceanLabels(target, oceans, width, height, 44, "#ffffff", "");
  if (oceans.some((f) => f.properties.name === "太平洋")) {
    drawLabel(target, "太平洋", -135, -10, width, height, 44, "#ffffff", "");
  }
  for (const sea of seas) {
    drawOceanSeaLabel(target, sea, width, height);
  }
  if (document) ctx.drawImage(oceanCanvas, 0, 0);
}

function drawOceanSeaLabel(ctx, sea, width, height) {
  let point = labelPoint(sea.geometry);
  if (!point) return;
  let lon = point.lon > 180 ? point.lon - 360 : point.lon;
  let lat = point.lat;
  if (!geometryContains(sea.geometry, lon, lat)) {
    // 外接框中心落在海上区域之外时，选择区域内靠近中心的位置。
    let best = null;
    let bestDistance = Infinity;
    for (const polygon of polygonsOf(sea.geometry)) {
      const ring = polygon[0];
      const xs = ring.map((p) => p[0]), ys = ring.map((p) => p[1]);
      const minX = Math.min(...xs), maxX = Math.max(...xs);
      const minY = Math.min(...ys), maxY = Math.max(...ys);
      for (let i = 1; i < 20; i++) {
        for (let j = 1; j < 20; j++) {
          const x = minX + ((maxX - minX) * i) / 20;
          const y = minY + ((maxY - minY) * j) / 20;
          if (!geometryContains(sea.geometry, x, y)) continue;
          const dx = Math.abs(((x - lon + 540) % 360) - 180);
          const d = dx * dx + (y - lat) ** 2;
          if (d < bestDistance) {
            bestDistance = d;
            best = [x, y];
          }
        }
      }
    }
    if (best) [lon, lat] = best;
  }
  drawLabel(ctx, simplifiedName(sea.properties.name), lon, lat, width, height, 26, "#fff4c2", "");
}

/** 一条线的中点，用来放河流名称。 */
function lineMidpoint(geometry) {
  let best = null;
  let bestLength = -1;
  for (const line of linesOf(geometry)) {
    if (line.length > bestLength) {
      bestLength = line.length;
      best = line[Math.floor(line.length / 2)];
    }
  }
  return best;
}

const CONTINENT_FILL = {
  Asia: "rgba(255, 176, 72, 0.5)",
  Africa: "rgba(88, 176, 92, 0.5)",
  Europe: "rgba(120, 168, 232, 0.5)",
  "North America": "rgba(232, 120, 120, 0.5)",
  "South America": "rgba(196, 132, 220, 0.5)",
  Oceania: "rgba(80, 196, 188, 0.5)",
  Antarctica: "rgba(220, 230, 240, 0.55)",
};

const CONTINENT_LABELS = [
  { lon: 90, lat: 40, names: { zh: "亚洲", yue: "亞洲", en: "Asia" } },
  { lon: 20, lat: 5, names: { zh: "非洲", yue: "非洲", en: "Africa" } },
  { lon: 15, lat: 52, names: { zh: "欧洲", yue: "歐洲", en: "Europe" } },
  { lon: -100, lat: 45, names: { zh: "北美洲", yue: "北美洲", en: "North America" } },
  { lon: -60, lat: -15, names: { zh: "南美洲", yue: "南美洲", en: "South America" } },
  { lon: 135, lat: -25, names: { zh: "大洋洲", yue: "大洋洲", en: "Oceania" } },
  { lon: 20, lat: -80, names: { zh: "南极洲", yue: "南極洲", en: "Antarctica" } },
];

const OCEAN_LABELS = [
  { lon: -150, lat: 0, names: { zh: "太平洋", yue: "太平洋", en: "Pacific Ocean" } },
  { lon: -30, lat: 10, names: { zh: "大西洋", yue: "大西洋", en: "Atlantic Ocean" } },
  { lon: 75, lat: -20, names: { zh: "印度洋", yue: "印度洋", en: "Indian Ocean" } },
  { lon: 0, lat: 80, names: { zh: "北冰洋", yue: "北極海", en: "Arctic Ocean" } },
];

/** 课本模式：按知识点给大洲、海陆或地形上色。 */
function drawTextbook(ctx, data, state, width, height) {
  const overlay = state.textbookOverlay;
  if (overlay === "continents") {
    if (data.oceans) {
      const oceans = data.oceans.features.filter((f) => f.properties.kind === "ocean");
      drawPolygons(ctx, oceans, { fill: "rgba(20, 90, 170, 0.28)", stroke: "rgba(180, 220, 255, 0.7)" }, width, height, 1.4);
    }
    for (const feature of data.countries.features) {
      const fill = CONTINENT_FILL[feature.properties.continent] || "rgba(200, 200, 200, 0.4)";
      ctx.beginPath();
      for (const polygon of polygonsOf(feature.geometry)) addPolygonPath(ctx, polygon, width, height);
      ctx.fillStyle = fill;
      ctx.fill("evenodd");
    }
    for (const item of CONTINENT_LABELS) {
      drawLabel(ctx, item.names.zh, item.lon, item.lat, width, height, 28, "#1b1f2a", "rgba(255,255,255,0.85)");
    }
    for (const item of OCEAN_LABELS) {
      drawLabel(ctx, item.names.zh, item.lon, item.lat, width, height, 24, "#08345c", "rgba(220,240,255,0.85)");
    }
    return;
  }
  if (overlay === "landOcean") {
    if (data.oceans) {
      drawPolygons(
        ctx,
        data.oceans.features.filter((f) => f.properties.kind === "ocean"),
        { fill: "rgba(20, 110, 200, 0.42)", stroke: "rgba(180, 220, 255, 0.8)" },
        width,
        height,
        1.6,
      );
    }
    for (const feature of data.countries.features) {
      ctx.beginPath();
      for (const polygon of polygonsOf(feature.geometry)) addPolygonPath(ctx, polygon, width, height);
      ctx.fillStyle = "rgba(214, 176, 96, 0.55)";
      ctx.fill("evenodd");
    }
    drawLabel(ctx, "陆地约三成", 20, 20, width, height, 26, "#3a2a10", "");
    drawLabel(ctx, "海洋约七成", -150, 0, width, height, 26, "#08345c", "");
    return;
  }
  if (overlay === "terrain") {
    const layers = { mountain: true, plateau: true, plain: true, basin: true, forest: false, road: false, ocean: false, desert: false, river: false };
    drawNature(ctx, data, { ...state, layers }, width, height);
    // 丘陵在数据里没有单独图层，用江南丘陵作为例子标出来。
    drawLabel(ctx, "江南丘陵", 115.5, 27.6, width, height, 20, "#3e220c", "", { kind: "mountain" });
    drawLabel(ctx, "四川盆地", 105.5, 30.5, width, height, 20, "#3a4a18", "", { kind: "basin" });
    return;
  }
  drawNature(ctx, data, state, width, height);
}

/**
 * 按当前模式和开关重画覆盖层。
 * state: { mode, layers: { mountain, plateau, river, plain, basin, forest, road, ocean, desert }, provinces, selection }
 */
export function drawOverlay(ctx, data, state) {
  const { width, height } = ctx.canvas;
  ctx.clearRect(0, 0, width, height);
  placedLabels = [];
  overlayLabels = [];

  if (state.mode === "admin") {
    drawAdmin(ctx, data, state, width, height);
  } else if (state.mode === "textbook") {
    drawTextbook(ctx, data, state, width, height);
  } else {
    drawNature(ctx, data, state, width, height);
  }
  drawSelection(ctx, state.selection, width, height);
}

function drawNature(ctx, data, state, width, height) {
  const layers = state.layers;
  const regions = data.regions.features;
  const ofKind = (...kinds) => regions.filter((f) => kinds.includes(f.properties.kind));

  // 海洋在最底层，陆地地形盖在上面
  if (layers.ocean && data.oceans) drawOceans(ctx, data, width, height);
  if (layers.forest && data.forests) {
    drawPolygons(ctx, data.forests.features.filter(isImportantForest), LAYER_STYLE.forest, width, height, 1.5);
  }
  // 平原、盆地、高原、沙漠只显示名称，不画面和边界。盆地单独一层，不跟平原一起显示。
  if (layers.plain) {
    const plains = ofKind("Plain", "Lowland").filter(isImportantRegion);
    drawRegionLabels(ctx, plains, width, height, 20, 22, NAME_ONLY_COLOR, "", "plain");
  }
  if (layers.basin) {
    const basins = ofKind("Basin").filter(isImportantRegion);
    drawRegionLabels(ctx, basins, width, height, 20, 22, NAME_ONLY_COLOR, "", "basin");
  }
  if (layers.plateau) {
    const plateaus = ofKind("Plateau").filter(isImportantRegion);
    drawRegionLabels(ctx, plateaus, width, height, 12, 22, NAME_ONLY_COLOR, "", "plateau");
  }
  if (layers.mountain) {
    // 山脉平时只显示名称，点击山脉后由选中效果框出该山脉。
    const mountains = ofKind("Range/mtn").filter(isImportantRegion);
    drawRegionLabels(ctx, mountains, width, height, 10, 18, "#3e220c", undefined, "mountain");
  }
  if (layers.desert) {
    const deserts = ofKind("Desert").filter(isImportantRegion);
    drawRegionLabels(ctx, deserts, width, height, 20, 22, NAME_ONLY_COLOR, "", "desert");
  }
  if (layers.road && data.roads) {
    drawLines(ctx, data.roads.features.filter(isImportantRoad), LAYER_STYLE.road.stroke, width, height, 2.2);
  }
  if (layers.river && data.rivers) {
    // 贴图线宽约 1.7，默认视角下大约是屏幕上的 1 像素。
    drawLines(ctx, data.rivers.features.filter(isImportantRiver), LAYER_STYLE.river.stroke, width, height, 1.7);
    // 运河算作河流：打开河流图层时一起画出线路，并且不论等级都标出名称。
    const rivers = data.rivers.features
      .filter((f) => isImportantRiver(f) && riverNameZh(f.properties.name) !== "无名河流");
    // 同一条河分成几段时合并长度，只在最长的一段上标一次。
    const byName = new Map();
    for (const feature of rivers) {
      const name = simplifiedName(feature.properties.names?.zh || riverNameZh(feature.properties.name));
      // 没有中文名的河流不标名称，避免在地球上出现英文标识。
      if (!hasChinese(name)) continue;
      let len = 0;
      for (const line of linesOf(feature.geometry)) len += lineLengthKm(line);
      const entry = byName.get(name) || { name, len: 0, canal: Boolean(feature.properties.canal), lines: [] };
      entry.len += len;
      // 同一条河的各段放在一起，名称放在最长的那一段上，而不是最长的那个要素上。
      entry.lines.push(...linesOf(feature.geometry));
      byName.set(name, entry);
    }
    const entries = [...byName.values()].map((e) => ({ ...e, tier: riverTier(e.name, e.len, e.canal) }));
    entries.sort((a, b) => a.tier - b.tier || b.len - a.len);
    for (const entry of entries) {
      const anchor = riverAnchor({ type: "MultiLineString", coordinates: entry.lines });
      if (!anchor) continue;
      drawLabel(ctx, entry.name, anchor.point[0], anchor.point[1], width, height, 18, "#0b3d80", undefined, {
        kind: "river",
        tier: entry.tier,
        dir: anchor.dir,
      });
    }
  }
}

function drawAdmin(ctx, data, state, width, height) {
  for (const feature of data.countries.features) {
    const color = COUNTRY_COLORS[(feature.properties.color || 1) - 1] || COUNTRY_COLORS[0];
    ctx.beginPath();
    for (const polygon of polygonsOf(feature.geometry)) {
      addPolygonPath(ctx, polygon, width, height);
    }
    ctx.fillStyle = hexToRgba(color, 0.5);
    ctx.fill("evenodd");
  }
  // 国界
  const borders = data.countries.features;
  ctx.strokeStyle = "rgba(40, 40, 50, 0.85)";
  ctx.lineWidth = 2.2;
  for (const feature of borders) {
    ctx.beginPath();
    for (const polygon of polygonsOf(feature.geometry)) {
      addPolygonPath(ctx, polygon, width, height);
    }
    ctx.stroke();
  }
  if (state.provinces && data.admin1) {
    ctx.strokeStyle = "rgba(60, 60, 70, 0.6)";
    ctx.lineWidth = 1.2;
    for (const feature of data.admin1.features) {
      ctx.beginPath();
      for (const polygon of polygonsOf(feature.geometry)) {
        addPolygonPath(ctx, polygon, width, height);
      }
      ctx.stroke();
    }
  }
  // 国家名称，先放大国
  const countryLabels = [];
  for (const feature of data.countries.features) {
    const point = labelPoint(feature.geometry);
    if (!point) continue;
    const { labelX, labelY, name } = feature.properties;
    countryLabels.push({
      name: simplifiedName(name),
      size: point.size,
      w: point.w,
      h: point.h,
      lon: Number.isFinite(labelX) ? labelX : point.lon,
      lat: Number.isFinite(labelY) ? labelY : point.lat,
    });
  }
  countryLabels.sort((a, b) => b.size - a.size);
  for (const c of countryLabels) {
    drawLabel(ctx, c.name, c.lon, c.lat, width, height, areaLabelSize(c.size > 600 ? 26 : 20, c.w, c.h, c.name), "#1b1f2a", undefined, {
      country: true,
      kind: "country",
      area: c.size,
      baseSize: c.size > 600 ? 26 : 20,
      spanW: c.w,
      spanH: c.h,
    });
  }
}

function drawSelection(ctx, selection, width, height) {
  if (!selection) return;
  ctx.save();
  if (selection.geometry && selection.geometry.type.includes("Polygon")) {
    ctx.beginPath();
    for (const polygon of polygonsOf(selection.geometry)) {
      addPolygonPath(ctx, polygon, width, height);
    }
    ctx.fillStyle = "rgba(255, 255, 255, 0.28)";
    ctx.fill("evenodd");
    ctx.strokeStyle = "rgba(255, 240, 120, 0.98)";
    ctx.lineWidth = 5;
    ctx.stroke();
  } else if (selection.geometry) {
    drawLines(ctx, [selection], "rgba(255, 240, 120, 0.98)", width, height, 7);
  }
  // 点击位置不再画黄色圆点。
  ctx.restore();
}

function hexToRgba(hex, alpha) {
  const value = parseInt(hex.slice(1), 16);
  const r = (value >> 16) & 255;
  const g = (value >> 8) & 255;
  const b = value & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function getOverlayLabels() {
  return overlayLabels;
}

export { BIOME_ZH };
