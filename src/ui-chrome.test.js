import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const html = fs.readFileSync(new URL("../index.html", import.meta.url), "utf8");

test("顶部搜索框可见，占位文字是搜索地点", () => {
  assert.match(html, /id="place-search"/);
  assert.match(html, /placeholder="搜索地点"/);
  assert.match(html, /class="search-icon"/);
});

test("标题旁使用真实地球贴图作为标志", () => {
  assert.match(html, /class="brand-globe"/);
  assert.match(html, /src="\/earth.jpg"/);
});

test("语言按钮在名称下方带喇叭或波形图标", () => {
  assert.match(html, /speech-btn-label">普通话/);
  assert.match(html, /speech-btn-label">粤语/);
  assert.match(html, /speech-btn-label">English/);
  assert.equal((html.match(/class="icon-speaker"/g) || []).length, 3);
  assert.equal((html.match(/class="icon-wave"/g) || []).length, 3);
});

test("三种查看方式仍是独立按钮", () => {
  assert.match(html, /data-mode="nature"/);
  assert.match(html, /data-mode="admin"/);
  assert.match(html, /data-mode="textbook"/);
});

test("三个查看方式与搜索框在同一行，并位于顶栏右侧", () => {
  const header = html.slice(html.indexOf('<header class="top-bar">'), html.indexOf("</header>"));
  const searchAt = header.indexOf('class="search-box"');
  const modeAt = header.indexOf('class="mode-switch"');
  assert.ok(searchAt >= 0 && modeAt > searchAt);
  assert.equal(header.includes("top-center"), false);
  const css = fs.readFileSync(new URL("./style.css", import.meta.url), "utf8");
  assert.match(css, /\.mode-switch \{[^}]*justify-self:\s*end/s);
  assert.match(css, /\.search-box \{[^}]*justify-self:\s*center/s);
});
