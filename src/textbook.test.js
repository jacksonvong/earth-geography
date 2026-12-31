import test from "node:test";
import assert from "node:assert/strict";
import { TEXTBOOK_TOPICS, describeTextbook, topicById } from "./textbook.js";
import { QUIZ_QUESTIONS, isCorrectAnswer, questionForTopic, quizResultMessage, isLastQuizQuestion } from "./quiz.js";

const REQUIRED = [
  "地球是球体",
  "方向",
  "影子",
  "自转与昼夜交替",
  "地轴",
  "公转与四季",
  "正午影长",
  "二分二至",
  "昼夜长短",
  "月相",
  "季节与生活",
  "七大洲和四大洋",
  "海陆分布",
  "五种地形",
];

test("课本知识点覆盖指定小学科学主题", () => {
  const titles = TEXTBOOK_TOPICS.map((t) => t.titles.zh);
  for (const title of REQUIRED) assert.ok(titles.includes(title), title);
});

test("每条知识点都有普通话、粤语和英文讲解", () => {
  for (const topic of TEXTBOOK_TOPICS) {
    for (const lang of ["zh", "yue", "en"]) {
      assert.ok(topic.titles[lang], topic.id + " title " + lang);
      assert.ok(topic.texts[lang] && topic.texts[lang].length > 20, topic.id + " text " + lang);
    }
    assert.match(topic.texts.zh, /[\u4e00-\u9fff]/);
    assert.equal(/[\u4e00-\u9fff]/.test(topic.texts.en), false, topic.id);
  }
});

test("五种地形讲解包含山地、高原、平原、盆地、丘陵", () => {
  const text = topicById("terrain-types").texts.zh;
  for (const word of ["山地", "高原", "平原", "盆地", "丘陵"]) assert.ok(text.includes(word), word);
});

test("海陆分布讲解包含三成和七成", () => {
  const text = topicById("land-ocean").texts.zh;
  assert.ok(text.includes("三成"));
  assert.ok(text.includes("七成"));
});

test("知识点卡片带三语内容", () => {
  const card = describeTextbook("axis");
  assert.equal(card.langs.zh.title, "地轴");
  assert.equal(card.langs.en.title, "Earth’s axis");
  assert.ok(card.langs.yue.intro);
});

test("每个课本知识点都有测验题，且正确答案下标有效", () => {
  assert.ok(QUIZ_QUESTIONS.length > TEXTBOOK_TOPICS.length);
  for (const topic of TEXTBOOK_TOPICS) {
    const topicQuestions = QUIZ_QUESTIONS.filter((q) => q.topicId === topic.id);
    assert.ok(topicQuestions.length >= 2, topic.id);
    const q = questionForTopic(topic.id);
    assert.ok(q, topic.id);
  }
  for (const q of QUIZ_QUESTIONS) {
    assert.equal(q.options.zh.length, 4);
    assert.equal(q.options.yue.length, 4);
    assert.equal(q.options.en.length, 4);
    assert.ok(q.prompt.zh && q.prompt.yue && q.prompt.en);
    assert.ok(q.answer >= 0 && q.answer < 4);
    assert.ok(Number.isFinite(q.flyTo.lon) && Number.isFinite(q.flyTo.lat));
    assert.equal(isCorrectAnswer(q, q.answer), true);
    assert.equal(isCorrectAnswer(q, (q.answer + 1) % 4), false);
    assert.equal(/[\u4e00-\u9fff]/.test(q.prompt.en), false, q.prompt.en);
  }
});

test("测验做完后给出成绩，并且最后一题之后不再重复", () => {
  assert.equal(quizResultMessage(QUIZ_QUESTIONS.length, QUIZ_QUESTIONS.length), "全部打对了。答对 28 题，答错 0 题");
  assert.equal(quizResultMessage(20, 28), "答对 20 题，答错 8 题");
  assert.equal(isLastQuizQuestion(QUIZ_QUESTIONS.length - 1), true);
  assert.equal(isLastQuizQuestion(0), false);
});
