/**
 * 旋转弹窗的位置：尽量留在原地点上方，和附近弹窗重叠时移到旁边。
 * 只移动，不隐藏任何弹窗。x、y 为弹窗左上角。
 */
const GAP = 6;

function intersection(a, b, gap = 0) {
  const w = Math.min(a.x + a.width, b.x + b.width + gap) - Math.max(a.x, b.x - gap);
  const h = Math.min(a.y + a.height, b.y + b.height + gap) - Math.max(a.y, b.y - gap);
  return w > 0 && h > 0 ? w * h : 0;
}

export function separatePopups(items, viewport, panels = [], options = {}) {
  const maxShift = options.maxShift ?? Infinity;
  const placed = [];
  const result = new Map();

  const bounds = viewport
    ? {
        left: viewport.left ?? 0,
        top: viewport.top ?? 0,
        right: viewport.right,
        bottom: viewport.bottom,
      }
    : null;

  const clamp = (item, x, y) => {
    if (!bounds) return { x, y };
    return {
      x: Math.max(bounds.left, Math.min(x, bounds.right - item.width)),
      y: Math.max(bounds.top, Math.min(y, bounds.bottom - item.height)),
    };
  };

  for (const item of items) {
    const penalty = (x, y) => {
      const box = { x, y, width: item.width, height: item.height };
      let sum = 0;
      for (const other of placed) sum += intersection(box, other, GAP / 2);
      for (const panel of panels) sum += intersection(box, panel, 0);
      if (bounds) {
        const c = clamp(item, x, y);
        sum += (Math.abs(c.x - x) + Math.abs(c.y - y)) * 100;
      }
      return sum;
    };
    const cost = (x, y) => Math.hypot(x - item.x, y - item.y);

    let best = { x: item.x, y: item.y };
    let bestPenalty = penalty(item.x, item.y);
    let bestCost = 0;

    if (bestPenalty > 0) {
      const candidates = [];
      const add = (x, y) => {
        const c = clamp(item, x, y);
        candidates.push(c);
      };
      add(item.x, item.y);
      if (item.previous) add(item.x + item.previous.dx, item.y + item.previous.dy);

      const stepX = item.width + GAP;
      const stepY = item.height + GAP;
      for (let ring = 1; ring <= 3; ring++) {
        for (let ix = -ring * 2; ix <= ring * 2; ix++) {
          for (let iy = -ring * 2; iy <= ring * 2; iy++) {
            if (Math.max(Math.abs(ix), Math.abs(iy)) <= (ring - 1) * 2) continue;
            add(item.x + (ix * stepX) / 2, item.y + (iy * stepY) / 2);
          }
        }
      }
      for (const other of [...placed, ...panels]) {
        add(other.x - item.width - GAP, item.y);
        add(other.x + other.width + GAP, item.y);
        add(item.x, other.y - item.height - GAP);
        add(item.x, other.y + other.height + GAP);
      }

      // 优先完全不重叠的位置，其次选离原地点最近的位置。
      for (const c of candidates) {
        const p = penalty(c.x, c.y);
        let distance = cost(c.x, c.y);
        // 保持上一帧的偏移，减少转动时来回跳动。
        if (item.previous && Math.abs(c.x - (item.x + item.previous.dx)) < 0.01 &&
            Math.abs(c.y - (item.y + item.previous.dy)) < 0.01) {
          distance = Math.max(0, distance - 30);
        }
        if (cost(c.x, c.y) > maxShift) continue;
        if (p < bestPenalty || (p === bestPenalty && distance < bestCost)) {
          best = c;
          bestPenalty = p;
          bestCost = distance;
        }
      }
    }
    placed.push({ x: best.x, y: best.y, width: item.width, height: item.height });
    result.set(item.id, { dx: best.x - item.x, dy: best.y - item.y });
  }
  return result;
}
