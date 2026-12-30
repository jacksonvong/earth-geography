import test from "node:test";
import assert from "node:assert/strict";
import {
  DAY_MS,
  SPEED_PRESETS,
  createClock,
  tickClock,
  setPaused,
  setSpeed,
  earthRotationY,
} from "./clock.js";

test("实时速度下，真实 1 秒对应模拟 1 秒", () => {
  const clock = createClock(0);
  tickClock(clock, 1000);
  assert.equal(clock.simulatedTimeMs, 1000);
});

test("1秒=1分钟时，真实 1 秒对应模拟 1 分钟", () => {
  const clock = createClock(0);
  setSpeed(clock, "minute");
  tickClock(clock, 1000);
  assert.equal(clock.simulatedTimeMs, 60_000);
});

test("1秒=1小时时，真实 1 秒对应模拟 1 小时", () => {
  const clock = createClock(0);
  setSpeed(clock, "hour");
  tickClock(clock, 1000);
  assert.equal(clock.simulatedTimeMs, 3_600_000);
});

test("1秒=5分钟时，真实 1 秒对应模拟 5 分钟", () => {
  const clock = createClock(0);
  setSpeed(clock, "fiveMinutes");
  tickClock(clock, 1000);
  assert.equal(clock.simulatedTimeMs, 5 * 60_000);
});

test("速度档从慢到快排列", () => {
  assert.deepEqual(
    Object.values(SPEED_PRESETS).map((preset) => preset.label),
    ["实时", "1秒=1分钟", "1秒=5分钟", "1秒=1小时"],
  );
});

test("旧的一天档已经去掉", () => {
  const clock = createClock(0);
  assert.equal(setSpeed(clock, "day"), false);
});

test("暂停时模拟时间不前进，继续后接着走", () => {
  const clock = createClock(0);
  setPaused(clock, true);
  tickClock(clock, 5000);
  assert.equal(clock.simulatedTimeMs, 0);

  setPaused(clock, false);
  tickClock(clock, 1000);
  assert.equal(clock.simulatedTimeMs, 1000);
});

test("自转角由模拟时间推导，满一天正好转过一整圈", () => {
  const clock = createClock(0);
  clock.simulatedTimeMs = DAY_MS;
  assert.equal(earthRotationY(clock), Math.PI * 2);
});

test("未知速度档不会改时钟", () => {
  const clock = createClock(0);
  assert.equal(setSpeed(clock, "warp"), false);
  assert.equal(clock.speed, "realtime");
});
