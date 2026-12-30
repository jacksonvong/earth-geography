/**
 * 把地理数据画到一张等距圆柱投影的透明画布上，再贴到地球外面一层。
 * 画布的横坐标和地球贴图一致：经度 0 度在左边缘。
 */
import { lonToU, latToV, unwrapLine, shiftRingNear } from "./geo.js";
import { riverNameZh, BIOME_ZH } from "./names.js";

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
  river: { stroke: "rgba(20, 110, 220, 0.95)" },
  road: { stroke: "rgba(230, 70, 40, 0.9)" },
};

// 每次重画时记录已经放下的标签框，后来的标签如果压在上面就不再画。
let placedLabels = [];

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
      best = { lon, lat: (minY + maxY) / 2, size };
    }
  }
  return best;
}

function drawLabel(ctx, text, lon, lat, width, height, size, color = "#1d2a1f") {
  const x = lonToU(lon) * width;
  const y = yOf(lat, height);
  ctx.font = "600 " + size + "px " + LABEL_FONT;
  const halfW = ctx.measureText(text).width / 2 + 10;
  const halfH = size * 0.85;
  const boxes = [];
  for (const shift of [-width, 0, width]) {
    boxes.push({ x0: x + shift - halfW, x1: x + shift + halfW, y0: y - halfH, y1: y + halfH });
  }
  const overlaps = boxes.some((b) =>
    placedLabels.some((p) => b.x0 < p.x1 && b.x1 > p.x0 && b.y0 < p.y1 && b.y1 > p.y0),
  );
  if (overlaps) return false;
  placedLabels.push(...boxes);

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineJoin = "round";
  ctx.lineWidth = Math.max(3, size / 5);
  ctx.strokeStyle = "rgba(255, 255, 255, 0.85)";
  ctx.fillStyle = color;
  for (const shift of [-width, 0, width]) {
    ctx.strokeText(text, x + shift, y);
    ctx.fillText(text, x + shift, y);
  }
  return true;
}

function drawRegionLabels(ctx, features, width, height, minSize, fontSize, color) {
  const candidates = [];
  for (const feature of features) {
    const point = labelPoint(feature.geometry);
    if (!point || point.size < minSize) continue;
    candidates.push({ text: feature.properties.name, point });
  }
  // 先放大的地形，小的如果放不下就省略
  candidates.sort((a, b) => b.point.size - a.point.size);
  for (const c of candidates) {
    drawLabel(ctx, c.text, c.point.lon, c.point.lat, width, height, fontSize, color);
  }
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

/**
 * 按当前模式和开关重画覆盖层。
 * state: { mode, layers: { mountain, plateau, river, plain, forest, road }, provinces, selection }
 */
export function drawOverlay(ctx, data, state) {
  const { width, height } = ctx.canvas;
  ctx.clearRect(0, 0, width, height);
  placedLabels = [];

  if (state.mode === "admin") {
    drawAdmin(ctx, data, state, width, height);
  } else {
    drawNature(ctx, data, state, width, height);
  }
  drawSelection(ctx, state.selection, width, height);
}

function drawNature(ctx, data, state, width, height) {
  const layers = state.layers;
  const regions = data.regions.features;
  const ofKind = (...kinds) => regions.filter((f) => kinds.includes(f.properties.kind));

  if (layers.forest && data.forests) {
    drawPolygons(ctx, data.forests.features, LAYER_STYLE.forest, width, height, 1.5);
  }
  if (layers.plain) {
    const plains = ofKind("Plain", "Lowland", "Basin");
    drawPolygons(ctx, plains, LAYER_STYLE.plain, width, height, 2);
    drawRegionLabels(ctx, plains, width, height, 20, 20, "#3d4a10");
  }
  if (layers.plateau) {
    const plateaus = ofKind("Plateau");
    drawPolygons(ctx, plateaus, LAYER_STYLE.plateau, width, height, 2);
    drawRegionLabels(ctx, plateaus, width, height, 12, 20, "#5a3410");
  }
  if (layers.mountain) {
    const mountains = ofKind("Range/mtn");
    drawPolygons(ctx, mountains, LAYER_STYLE.mountain, width, height, 2);
    drawRegionLabels(ctx, mountains, width, height, 10, 18, "#3e220c");
  }
  if (layers.road && data.roads) {
    drawLines(ctx, data.roads.features, LAYER_STYLE.road.stroke, width, height, 2.2);
  }
  if (layers.river && data.rivers) {
    drawLines(ctx, data.rivers.features, LAYER_STYLE.river.stroke, width, height, 3.2);
    const rivers = data.rivers.features
      .filter((f) => f.properties.rank <= 4 && riverNameZh(f.properties.name) !== "无名河流")
      .sort((a, b) => a.properties.rank - b.properties.rank);
    const named = new Set();
    for (const feature of rivers) {
      const name = riverNameZh(feature.properties.name);
      // 同一条河分成几段时只标一次
      if (named.has(name)) continue;
      const mid = lineMidpoint(feature.geometry);
      if (!mid) continue;
      if (drawLabel(ctx, name, mid[0], mid[1] + 1.2, width, height, 18, "#0b3d80")) named.add(name);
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
    if (!point || point.size < 60) continue;
    const { labelX, labelY, name } = feature.properties;
    countryLabels.push({
      name,
      size: point.size,
      lon: Number.isFinite(labelX) ? labelX : point.lon,
      lat: Number.isFinite(labelY) ? labelY : point.lat,
    });
  }
  countryLabels.sort((a, b) => b.size - a.size);
  for (const c of countryLabels) {
    drawLabel(ctx, c.name, c.lon, c.lat, width, height, c.size > 600 ? 26 : 20, "#1b1f2a");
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
  if (selection.marker) {
    const { lon, lat } = selection.marker;
    const x = lonToU(lon) * width;
    const y = yOf(lat, height);
    ctx.beginPath();
    ctx.arc(x, y, 11, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(255, 240, 120, 0.95)";
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = "rgba(120, 60, 0, 0.95)";
    ctx.stroke();
  }
  ctx.restore();
}

function hexToRgba(hex, alpha) {
  const value = parseInt(hex.slice(1), 16);
  const r = (value >> 16) & 255;
  const g = (value >> 8) & 255;
  const b = value & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export { BIOME_ZH };
