import test from "node:test";
import assert from "node:assert/strict";
import {
  localOffsetHours,
  formatLocalTime,
  isDaylight,
  dayNightLabel,
  describeLocalTime,
} from "./localtime.js";

test("东经 120 度大约东八区", () => {
  assert.equal(localOffsetHours(120), 8);
});

test("格林尼治正午时东经 120 度是傍晚 20 点", () => {
  const utcNoon = Date.UTC(2026, 5, 21, 12, 0, 0);
  assert.equal(formatLocalTime(utcNoon, 120), "2026-06-21 20:00");
});

test("夏至正午赤道是白天", () => {
  const utcNoon = Date.UTC(2026, 5, 21, 12, 0, 0);
  assert.equal(isDaylight(utcNoon, 0, 0), true);
  assert.equal(dayNightLabel(utcNoon, 0, 0), "白天");
});

test("夏至午夜赤道是黑夜", () => {
  const utcMidnight = Date.UTC(2026, 5, 21, 0, 0, 0);
  assert.equal(isDaylight(utcMidnight, 0, 0), false);
  assert.equal(dayNightLabel(utcMidnight, 0, 0), "黑夜");
});

test("describeLocalTime 同时给出时间和昼夜", () => {
  const utcNoon = Date.UTC(2026, 5, 21, 12, 0, 0);
  const info = describeLocalTime(utcNoon, 0, 0);
  assert.equal(info.timeText, "2026-06-21 12:00");
  assert.equal(info.isDay, true);
  assert.equal(info.dayNight, "白天");
});
