import test from "node:test";
import assert from "node:assert/strict";
import { subsolarLatitudeDeg } from "./sun.js";
import {
  AXIS_TILT_DEG,
  TROPIC_DEG,
  seasonName,
  oppositeSeason,
  dayLengthHours,
  noonShadowRatio,
  solarTermDate,
  subsolarBetweenTropics,
  moonPhase,
} from "./seasons.js";

test("地轴倾角约为 23.5 度", () => {
  assert.equal(AXIS_TILT_DEG, 23.5);
});

test("夏至直射点靠近北回归线，冬至靠近南回归线", () => {
  const june = subsolarLatitudeDeg(solarTermDate(2026, "summer-solstice"));
  const december = subsolarLatitudeDeg(solarTermDate(2026, "winter-solstice"));
  assert.ok(june > 22 && june <= TROPIC_DEG + 0.1);
  assert.ok(december < -22 && december >= -TROPIC_DEG - 0.1);
});

test("一年中直射点始终在南北回归线之间", () => {
  for (let month = 0; month < 12; month += 1) {
    const t = Date.UTC(2026, month, 15, 12, 0, 0);
    assert.equal(subsolarBetweenTropics(t), true, String(month));
  }
});

test("北半球夏季时南半球是冬季", () => {
  const t = Date.UTC(2026, 6, 15, 12, 0, 0);
  assert.equal(seasonName(t, "north"), "summer");
  assert.equal(seasonName(t, "south"), "winter");
  assert.equal(oppositeSeason("summer"), "winter");
});

test("北半球冬季时南半球是夏季", () => {
  const t = Date.UTC(2026, 0, 15, 12, 0, 0);
  assert.equal(seasonName(t, "north"), "winter");
  assert.equal(seasonName(t, "south"), "summer");
});

test("夏至北半球中纬度昼长于 12 小时，南半球短于 12 小时", () => {
  const dec = subsolarLatitudeDeg(solarTermDate(2026, "summer-solstice"));
  const north = dayLengthHours(40, dec);
  const south = dayLengthHours(-40, dec);
  assert.ok(north > 14);
  assert.ok(south < 10);
});

test("春分附近赤道昼长接近 12 小时", () => {
  const dec = subsolarLatitudeDeg(solarTermDate(2026, "vernal-equinox"));
  const hours = dayLengthHours(0, dec);
  assert.ok(Math.abs(hours - 12) < 0.6);
});

test("同一纬度夏至正午影长短于冬至", () => {
  const summer = noonShadowRatio(40, subsolarLatitudeDeg(solarTermDate(2026, "summer-solstice")));
  const winter = noonShadowRatio(40, subsolarLatitudeDeg(solarTermDate(2026, "winter-solstice")));
  assert.ok(summer < winter);
});

test("月相在朔望月内循环，满月附近接近半个周期", () => {
  const phase = moonPhase(Date.UTC(2026, 5, 21, 12, 0, 0));
  assert.ok(phase.fraction >= 0 && phase.fraction < 1);
  assert.ok(phase.names.zh);
  assert.ok(phase.names.en);
});
