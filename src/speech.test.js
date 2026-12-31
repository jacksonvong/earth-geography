import test from "node:test";
import assert from "node:assert/strict";
import {
  pickVoice,
  hasCantoneseVoice,
  createSpeechController,
  SPEECH_LANGS,
} from "./speech.js";

const voices = [
  { lang: "zh-CN", name: "Tingting" },
  { lang: "en-US", name: "Samantha" },
  { lang: "zh-HK", name: "Sinji" },
];

test("挑普通话语音", () => {
  assert.equal(pickVoice(voices, ["zh-CN", "zh"]).name, "Tingting");
});

test("挑粤语语音", () => {
  assert.equal(pickVoice(voices, ["zh-HK", "yue", "zh"]).name, "Sinji");
});

test("没有粤语时退到其他中文", () => {
  const only = [{ lang: "zh-CN", name: "Tingting" }];
  assert.equal(pickVoice(only, ["zh-HK", "yue", "zh"]).name, "Tingting");
  assert.equal(hasCantoneseVoice(only), false);
  assert.equal(hasCantoneseVoice(voices), true);
});

test("切换语言会重读，再点同语言暂停", () => {
  const spoken = [];
  const controller = createSpeechController({
    getVoices: () => voices,
    cancel: () => spoken.push("cancel"),
    speak: (opts) => spoken.push(opts.text),
    getText: (id) => ({ zh: "你好", yue: "你好呀", en: "Hello" })[id],
  });
  const first = controller.toggle("zh");
  assert.equal(first.speaking, true);
  assert.equal(first.activeLang, "zh");
  assert.ok(spoken.includes("你好"));
  const second = controller.toggle("zh");
  assert.equal(second.speaking, false);
  assert.equal(second.activeLang, null);
});

test("朗读结束后再点一次会重新开始，换内容前的结束事件不会清掉新朗读", () => {
  const spoken = [];
  let endFirst = null;
  const controller = createSpeechController({
    getVoices: () => voices,
    cancel: () => spoken.push("cancel"),
    speak: (opts) => {
      spoken.push(opts.text);
      endFirst = opts.onEnd;
    },
    getText: (id) => ({ zh: "你好", yue: "你好呀", en: "Hello" })[id],
  });
  controller.toggle("zh");
  const staleEnd = endFirst;
  controller.onEnd();
  assert.equal(controller.getState().speaking, false);
  const again = controller.toggle("zh");
  assert.equal(again.speaking, true);
  staleEnd();
  assert.equal(controller.getState().speaking, true);
  controller.stop();
  assert.equal(controller.getState().speaking, false);
});

test("三种语言标签齐全", () => {
  assert.deepEqual(
    SPEECH_LANGS.map((l) => l.id),
    ["zh", "yue", "en"],
  );
});
