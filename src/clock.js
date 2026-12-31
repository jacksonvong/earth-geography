/**
 * 第一版时钟：页面上唯一的时间状态。
 * 地球自转角不单独保存，一律由 simulatedTimeMs 算出，避免角度和时钟各走各的。
 */

/** 一天的毫秒数。地球大约 24 小时自转一圈。 */
export const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * 速度档。前四档保持第三版；第五档用于观看一年中的四季。
 * simulatedMsPerRealMs：每过 1 毫秒真实时间，模拟时间前进多少毫秒。
 */
export const SPEED_PRESETS = {
  realtime: {
    id: "realtime",
    label: "实时",
    simulatedMsPerRealMs: 1,
  },
  minute: {
    id: "minute",
    label: "1秒=1分钟",
    simulatedMsPerRealMs: 60,
  },
  fiveMinutes: {
    id: "fiveMinutes",
    label: "1秒=5分钟",
    simulatedMsPerRealMs: 5 * 60,
  },
  hour: {
    id: "hour",
    label: "1秒=1小时",
    simulatedMsPerRealMs: 60 * 60,
  },
  day: {
    id: "day",
    label: "1秒=1天",
    simulatedMsPerRealMs: 24 * 60 * 60,
  },
};

/**
 * 创建时钟状态。
 * 第一版从模拟时间 0 开始，默认视角稳定，方便看到陆地。
 * 真实速度仍然是每过 1 毫秒真实时间，模拟时间前进 1 毫秒。
 * @param {number} nowMs 起始模拟时间
 * @returns {{ paused: boolean, speed: string, simulatedTimeMs: number }}
 */
export function createClock(nowMs = 0) {
  return {
    paused: false,
    speed: "realtime",
    simulatedTimeMs: nowMs,
  };
}

/**
 * 按真实经过的时间推进模拟时钟。暂停时什么也不做。
 * @param {{ paused: boolean, speed: string, simulatedTimeMs: number }} clock
 * @param {number} realDeltaMs 真实经过的毫秒数
 */
export function tickClock(clock, realDeltaMs) {
  // 暂停，或这一帧没有前进，都不改模拟时间
  if (clock.paused || realDeltaMs <= 0) {
    return;
  }

  const preset = SPEED_PRESETS[clock.speed];
  // 未知速度档时保持原样，避免把时钟推到非法状态
  if (!preset) {
    return;
  }

  clock.simulatedTimeMs += realDeltaMs * preset.simulatedMsPerRealMs;
}

/**
 * 切换暂停或继续。
 * @param {{ paused: boolean }} clock
 * @param {boolean} paused
 */
export function setPaused(clock, paused) {
  clock.paused = Boolean(paused);
}

/**
 * 切换速度档。只接受预设速度之一。
 * 这一步只改速度，不改模拟时间。更快的档位会把时间往前推。
 * @param {{ speed: string }} clock
 * @param {string} speed
 * @returns {boolean} 是否切换成功
 */
export function setSpeed(clock, speed) {
  if (!SPEED_PRESETS[speed]) {
    return false;
  }
  clock.speed = speed;
  return true;
}

/**
 * 点「实时」时调用：速度回到实时，模拟时间拨回当前真实时间。
 * 加速、四季或课本演示把时间推走之后，再点实时就会从现在接着走。
 * @param {{ speed: string, simulatedTimeMs: number }} clock
 * @param {number} nowMs 当前真实时间
 * @returns {boolean}
 */
export function resetToRealtime(clock, nowMs) {
  if (!Number.isFinite(nowMs)) {
    return false;
  }
  clock.speed = "realtime";
  clock.simulatedTimeMs = nowMs;
  return true;
}

/**
 * 由模拟时间推导地球绕竖直轴的自转角（弧度）。
 * 自西向东为正方向：时间每过一天，角度增加一整圈。
 * @param {{ simulatedTimeMs: number }} clock
 * @returns {number}
 */
export function earthRotationY(clock) {
  return (clock.simulatedTimeMs / DAY_MS) * Math.PI * 2;
}
