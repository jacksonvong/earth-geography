import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import {
  DAY_MS,
  SPEED_PRESETS,
  createClock,
  tickClock,
  setPaused,
  setSpeed,
  resetToRealtime,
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
    ["实时", "1秒=1分钟", "1秒=5分钟", "1秒=1小时", "1秒=1天"],
  );
});

test("1秒=1天时，真实 1 秒对应模拟 1 天", () => {
  const clock = createClock(0);
  setSpeed(clock, "day");
  tickClock(clock, 1000);
  assert.equal(clock.simulatedTimeMs, 24 * 60 * 60 * 1000);
});

test("第三版的四档速度仍然可用", () => {
  const clock = createClock(0);
  assert.equal(setSpeed(clock, "realtime"), true);
  assert.equal(setSpeed(clock, "minute"), true);
  assert.equal(setSpeed(clock, "fiveMinutes"), true);
  assert.equal(setSpeed(clock, "hour"), true);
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

test("点实时会把模拟时间拨回当前真实时间，然后按实时速度继续", () => {
  const clock = createClock(1_000);
  setSpeed(clock, "hour");
  tickClock(clock, 2_000);
  assert.equal(clock.simulatedTimeMs, 1_000 + 2_000 * 60 * 60);

  const now = 9_000_000;
  assert.equal(resetToRealtime(clock, now), true);
  assert.equal(clock.speed, "realtime");
  assert.equal(clock.simulatedTimeMs, now);

  tickClock(clock, 1_000);
  assert.equal(clock.simulatedTimeMs, now + 1_000);
});

test("更快的速度档只改速度，不会把时间拨回现在", () => {
  const clock = createClock(5_000);
  setSpeed(clock, "minute");
  assert.equal(clock.simulatedTimeMs, 5_000);
  assert.equal(resetToRealtime(clock, Number.NaN), false);
  assert.equal(clock.simulatedTimeMs, 5_000);
});

test("页面上的实时按钮会调用拨回当前时间", () => {
  const main = fs.readFileSync(new URL("./main.js", import.meta.url), "utf8");
  assert.match(main, /resetToRealtime\(clock, Date\.now\(\)\)/);
  assert.match(main, /button\.dataset\.speed === "realtime"/);
});
