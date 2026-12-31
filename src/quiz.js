/**
 * 课本小测验。答对后地球飞到对应地点。
 * 全部题目做完后给出成绩，不再从头重复。
 * 出题时打乱四个选项，并标成 A、B、C、D。
 */

export const QUIZ_QUESTIONS = [
  {
    topicId: "earth-sphere",
    flyTo: { lon: 20, lat: 10 },
    prompt: {
      zh: "从太空看，地球的形状最接近哪一种？",
      yue: "從太空睇，地球嘅形狀最接近邊一種？",
      en: "From space, Earth’s shape is closest to which of these?",
    },
    options: {
      zh: ["球体", "正方形", "圆盘", "圆柱"],
      yue: ["球體", "正方形", "圓盤", "圓柱"],
      en: ["A sphere", "A square", "A flat disk", "A cylinder"],
    },
    answer: 0,
  },
  {
    topicId: "directions",
    flyTo: { lon: 116.4, lat: 39.9 },
    prompt: {
      zh: "面对地图时，通常上方是哪个方向？",
      yue: "面對地圖時，通常上方係邊個方向？",
      en: "On a map, which direction is usually at the top?",
    },
    options: {
      zh: ["北", "南", "东", "西"],
      yue: ["北", "南", "東", "西"],
      en: ["North", "South", "East", "West"],
    },
    answer: 0,
  },
  {
    topicId: "shadows",
    flyTo: { lon: 116.4, lat: 39.9 },
    prompt: {
      zh: "一天中，影子通常在什么时候最短？",
      yue: "一日之中，影子通常喺幾時最短？",
      en: "When is a shadow usually shortest during the day?",
    },
    options: {
      zh: ["正午", "清晨", "傍晚", "半夜"],
      yue: ["正午", "清晨", "傍晚", "半夜"],
      en: ["Noon", "Early morning", "Evening", "Midnight"],
    },
    answer: 0,
  },
  {
    topicId: "rotation-daynight",
    flyTo: { lon: 116.4, lat: 20 },
    prompt: {
      zh: "昼夜交替主要是因为地球在做什么运动？",
      yue: "晝夜交替主要係因為地球喺做咩運動？",
      en: "Day and night happen mainly because Earth is doing what?",
    },
    options: {
      zh: ["自转", "公转", "不动", "只绕月亮转"],
      yue: ["自轉", "公轉", "唔郁", "只繞月亮轉"],
      en: ["Spinning on its axis", "Orbiting only", "Standing still", "Orbiting the Moon"],
    },
    answer: 0,
  },
  {
    topicId: "axis",
    flyTo: { lon: 0, lat: 80 },
    prompt: {
      zh: "地轴大约倾斜多少度？",
      yue: "地軸大約傾斜幾多度？",
      en: "About how many degrees is Earth’s axis tilted?",
    },
    options: {
      zh: ["23.5 度", "0 度", "90 度", "45 度"],
      yue: ["23.5 度", "0 度", "90 度", "45 度"],
      en: ["23.5 degrees", "0 degrees", "90 degrees", "45 degrees"],
    },
    answer: 0,
  },
  {
    topicId: "revolution-seasons",
    flyTo: { lon: 151, lat: -33 },
    prompt: {
      zh: "北半球是夏季时，南半球通常是什么季节？",
      yue: "北半球係夏季時，南半球通常係咩季節？",
      en: "When it is summer in the Northern Hemisphere, what season is it usually in the Southern Hemisphere?",
    },
    options: {
      zh: ["冬季", "夏季", "春季", "秋季"],
      yue: ["冬季", "夏季", "春季", "秋季"],
      en: ["Winter", "Summer", "Spring", "Autumn"],
    },
    answer: 0,
  },
  {
    topicId: "noon-shadow",
    flyTo: { lon: 116.4, lat: 39.9 },
    prompt: {
      zh: "同一根杆子，正午太阳越高，影子会怎样？",
      yue: "同一根杆子，正午太陽越高，影子會點樣？",
      en: "For the same stick, if the noon Sun is higher, what happens to the shadow?",
    },
    options: {
      zh: ["更短", "更长", "长度不变", "消失后不再出现"],
      yue: ["更短", "更長", "長度不變", "消失之後唔再出現"],
      en: ["It gets shorter", "It gets longer", "It stays the same", "It vanishes forever"],
    },
    answer: 0,
  },
  {
    topicId: "equinox-solstice",
    flyTo: { lon: 0, lat: 23.44 },
    prompt: {
      zh: "夏至时，太阳直射哪一条线？",
      yue: "夏至時，太陽直射邊一條線？",
      en: "At the June solstice, the Sun is overhead at which line?",
    },
    options: {
      zh: ["北回归线", "南回归线", "北极圈", "南极圈"],
      yue: ["北回歸線", "南回歸線", "北極圈", "南極圈"],
      en: ["Tropic of Cancer", "Tropic of Capricorn", "Arctic Circle", "Antarctic Circle"],
    },
    answer: 0,
  },
  {
    topicId: "day-length",
    flyTo: { lon: 20, lat: 70 },
    prompt: {
      zh: "夏至前后，北极圈内可能出现什么现象？",
      yue: "夏至前後，北極圈內可能出現咩現象？",
      en: "Around the June solstice, what can happen inside the Arctic Circle?",
    },
    options: {
      zh: ["极昼", "全年黑夜", "没有太阳", "昼夜永远等长"],
      yue: ["極晝", "全年黑夜", "冇太陽", "晝夜永遠等長"],
      en: ["Midnight sun", "Night all year", "No Sun at all", "Day and night always equal"],
    },
    answer: 0,
  },
  {
    topicId: "moon-phases",
    flyTo: { lon: 116.4, lat: 20 },
    prompt: {
      zh: "满月时，我们看到的月亮亮面大约是怎样的？",
      yue: "滿月時，我哋見到嘅月亮光面大約係點樣？",
      en: "At full moon, how much of the Moon’s lit face do we see?",
    },
    options: {
      zh: ["几乎整个圆面", "完全看不见", "只有一条细线", "只有一半且永远不变"],
      yue: ["幾乎成個圓面", "完全睇唔到", "只有一條幼線", "只有一半而且永遠不變"],
      en: ["Almost the whole disk", "Nothing at all", "Only a thin line", "Always exactly half"],
    },
    answer: 0,
  },
  {
    topicId: "seasons-life",
    flyTo: { lon: 116.4, lat: 35 },
    prompt: {
      zh: "中国大部分地区，收获粮食的季节通常是？",
      yue: "中國大部分地區，收穫糧食嘅季節通常係？",
      en: "In most of China, which season is usually harvest time?",
    },
    options: {
      zh: ["秋季", "冬季", "只在夏季", "没有季节"],
      yue: ["秋季", "冬季", "只喺夏季", "冇季節"],
      en: ["Autumn", "Winter", "Only summer", "There are no seasons"],
    },
    answer: 0,
  },
  {
    topicId: "continents-oceans",
    flyTo: { lon: 90, lat: 30 },
    prompt: {
      zh: "七大洲中面积最大的是哪一洲？",
      yue: "七大洲中面積最大嘅係邊一洲？",
      en: "Which continent has the largest area?",
    },
    options: {
      zh: ["亚洲", "欧洲", "大洋洲", "南极洲"],
      yue: ["亞洲", "歐洲", "大洋洲", "南極洲"],
      en: ["Asia", "Europe", "Oceania", "Antarctica"],
    },
    answer: 0,
  },
  {
    topicId: "land-ocean",
    flyTo: { lon: -150, lat: 0 },
    prompt: {
      zh: "地球表面陆地和海洋大约是怎样的比例？",
      yue: "地球表面陸地同海洋大約係點樣嘅比例？",
      en: "About what share of Earth’s surface is land and ocean?",
    },
    options: {
      zh: ["陆地三成、海洋七成", "陆地七成、海洋三成", "各占一半", "几乎全是陆地"],
      yue: ["陸地三成、海洋七成", "陸地七成、海洋三成", "各佔一半", "幾乎全部係陸地"],
      en: ["About 3 land and 7 ocean", "About 7 land and 3 ocean", "Half and half", "Almost all land"],
    },
    answer: 0,
  },
  {
    topicId: "terrain-types",
    flyTo: { lon: 88, lat: 33 },
    prompt: {
      zh: "四周高、中间低的地形叫什么？",
      yue: "四周高、中間低嘅地形叫咩？",
      en: "What do we call land that is high around the edges and low in the middle?",
    },
    options: {
      zh: ["盆地", "平原", "高原", "丘陵"],
      yue: ["盆地", "平原", "高原", "丘陵"],
      en: ["A basin", "A plain", "A plateau", "Hills"],
    },
    answer: 0,
  },
  {
    topicId: "earth-sphere",
    flyTo: { lon: 20, lat: 10 },
    prompt: {
      zh: "麦哲伦船队完成环球航行，主要说明了什么？",
      yue: "麥哲倫船隊完成環球航行，主要說明咗咩？",
      en: "What did Magellan’s fleet mainly show by sailing around the world?",
    },
    options: {
      zh: ["地球是球体", "地球是平的", "地球不会转动", "地球只有陆地"],
      yue: ["地球係球體", "地球係平嘅", "地球唔會轉", "地球只有陸地"],
      en: ["Earth is a sphere", "Earth is flat", "Earth does not spin", "Earth is only land"],
    },
    answer: 0,
  },
  {
    topicId: "directions",
    flyTo: { lon: 0, lat: 90 },
    prompt: {
      zh: "地球上最北的地方是哪里？",
      yue: "地球上最北嘅地方係邊度？",
      en: "Where is the northernmost place on Earth?",
    },
    options: {
      zh: ["北极", "南极", "赤道", "本初子午线"],
      yue: ["北極", "南極", "赤道", "本初子午線"],
      en: ["The North Pole", "The South Pole", "The equator", "The prime meridian"],
    },
    answer: 0,
  },
  {
    topicId: "shadows",
    flyTo: { lon: 116.4, lat: 39.9 },
    prompt: {
      zh: "物体的影子出现在哪一侧？",
      yue: "物體嘅影子出現喺邊一側？",
      en: "On which side does an object’s shadow fall?",
    },
    options: {
      zh: ["背向太阳的一侧", "朝向太阳的一侧", "永远在东边", "永远在北边"],
      yue: ["背向太陽嗰側", "朝向太陽嗰側", "永遠喺東邊", "永遠喺北邊"],
      en: ["The side away from the Sun", "The side facing the Sun", "Always on the east", "Always on the north"],
    },
    answer: 0,
  },
  {
    topicId: "rotation-daynight",
    flyTo: { lon: 116.4, lat: 20 },
    prompt: {
      zh: "地球自转大约多少小时转一圈？",
      yue: "地球自轉大約幾多個鐘轉一圈？",
      en: "About how many hours does Earth take to spin once?",
    },
    options: {
      zh: ["24 小时", "12 小时", "365 天", "1 小时"],
      yue: ["24 個鐘", "12 個鐘", "365 日", "1 個鐘"],
      en: ["24 hours", "12 hours", "365 days", "1 hour"],
    },
    answer: 0,
  },
  {
    topicId: "axis",
    flyTo: { lon: 0, lat: 80 },
    prompt: {
      zh: "地轴穿过地球的哪两个地方？",
      yue: "地軸穿過地球邊兩個地方？",
      en: "Which two places does Earth’s axis pass through?",
    },
    options: {
      zh: ["北极和南极", "东边和西边", "赤道两端", "两个大洋"],
      yue: ["北極同南極", "東邊同西邊", "赤道兩端", "兩個大洋"],
      en: ["The North Pole and the South Pole", "East and west", "The two ends of the equator", "Two oceans"],
    },
    answer: 0,
  },
  {
    topicId: "revolution-seasons",
    flyTo: { lon: 110, lat: 20 },
    prompt: {
      zh: "地球绕太阳公转一周大约是多久？",
      yue: "地球繞太陽公轉一圈大約係幾耐？",
      en: "About how long does Earth take to orbit the Sun once?",
    },
    options: {
      zh: ["一年", "一天", "一个月", "一小时"],
      yue: ["一年", "一日", "一個月", "一個鐘"],
      en: ["One year", "One day", "One month", "One hour"],
    },
    answer: 0,
  },
  {
    topicId: "noon-shadow",
    flyTo: { lon: 116.4, lat: 39.9 },
    prompt: {
      zh: "一天中，什么时候太阳最高、影子最短？",
      yue: "一日之中，幾時太陽最高、影子最短？",
      en: "During the day, when is the Sun highest and the shadow shortest?",
    },
    options: {
      zh: ["正午", "日出时", "日落时", "半夜"],
      yue: ["正午", "日出時", "日落時", "半夜"],
      en: ["Noon", "Sunrise", "Sunset", "Midnight"],
    },
    answer: 0,
  },
  {
    topicId: "equinox-solstice",
    flyTo: { lon: 0, lat: 0 },
    prompt: {
      zh: "春分或秋分时，太阳直射哪里？",
      yue: "春分或者秋分時，太陽直射邊度？",
      en: "At the March or September equinox, where is the Sun overhead?",
    },
    options: {
      zh: ["赤道", "北回归线", "南回归线", "北极圈"],
      yue: ["赤道", "北回歸線", "南回歸線", "北極圈"],
      en: ["The equator", "The Tropic of Cancer", "The Tropic of Capricorn", "The Arctic Circle"],
    },
    answer: 0,
  },
  {
    topicId: "day-length",
    flyTo: { lon: 0, lat: 0 },
    prompt: {
      zh: "赤道附近，全年昼夜长短通常怎样？",
      yue: "赤道附近，全年晝夜長短通常點樣？",
      en: "Near the equator, how do day and night usually compare through the year?",
    },
    options: {
      zh: ["相差不大", "永远是极昼", "永远是极夜", "只有冬季有白天"],
      yue: ["相差唔大", "永遠係極晝", "永遠係極夜", "只有冬季先有白天"],
      en: ["They stay similar", "It is always midnight sun", "It is always polar night", "Day comes only in winter"],
    },
    answer: 0,
  },
  {
    topicId: "moon-phases",
    flyTo: { lon: 116.4, lat: 20 },
    prompt: {
      zh: "我们看见月亮，主要是因为什么？",
      yue: "我哋見到月亮，主要係因為咩？",
      en: "Why can we see the Moon?",
    },
    options: {
      zh: ["它反射太阳的光", "它自己燃烧发光", "它是一颗恒星", "它比太阳更亮"],
      yue: ["佢反射太陽嘅光", "佢自己燃燒發光", "佢係一粒恆星", "佢比太陽更光"],
      en: ["It reflects sunlight", "It burns and makes its own light", "It is a star", "It is brighter than the Sun"],
    },
    answer: 0,
  },
  {
    topicId: "seasons-life",
    flyTo: { lon: 116.4, lat: 35 },
    prompt: {
      zh: "中国大部分地区，天气寒冷、人们注意保暖的季节通常是？",
      yue: "中國大部分地區，天氣寒冷、人們注意保暖嘅季節通常係？",
      en: "In most of China, which season is usually cold, so people keep warm?",
    },
    options: {
      zh: ["冬季", "夏季", "只在秋季", "没有季节"],
      yue: ["冬季", "夏季", "只喺秋季", "冇季節"],
      en: ["Winter", "Summer", "Only autumn", "There are no seasons"],
    },
    answer: 0,
  },
  {
    topicId: "continents-oceans",
    flyTo: { lon: -150, lat: 0 },
    prompt: {
      zh: "四大洋中面积最大的是哪一个？",
      yue: "四大洋中面積最大嘅係邊一個？",
      en: "Which of the four oceans has the largest area?",
    },
    options: {
      zh: ["太平洋", "大西洋", "印度洋", "北冰洋"],
      yue: ["太平洋", "大西洋", "印度洋", "北冰洋"],
      en: ["Pacific Ocean", "Atlantic Ocean", "Indian Ocean", "Arctic Ocean"],
    },
    answer: 0,
  },
  {
    topicId: "land-ocean",
    flyTo: { lon: -150, lat: 0 },
    prompt: {
      zh: "地球表面，陆地和海洋哪一个面积更大？",
      yue: "地球表面，陸地同海洋邊一個面積更大？",
      en: "On Earth’s surface, which covers more area, land or ocean?",
    },
    options: {
      zh: ["海洋", "陆地", "一样大", "只有沙漠"],
      yue: ["海洋", "陸地", "一樣大", "只有沙漠"],
      en: ["Ocean", "Land", "They are equal", "Only deserts"],
    },
    answer: 0,
  },
  {
    topicId: "terrain-types",
    flyTo: { lon: 104, lat: 35 },
    prompt: {
      zh: "地势低平、起伏很小的宽广平地叫什么？",
      yue: "地勢低平、起伏好細嘅寬廣平地叫咩？",
      en: "What do we call a wide, low area of land that is nearly flat?",
    },
    options: {
      zh: ["平原", "山地", "高原", "盆地"],
      yue: ["平原", "山地", "高原", "盆地"],
      en: ["A plain", "A mountain", "A plateau", "A basin"],
    },
    answer: 0,
  },
];

export function questionForTopic(topicId) {
  return QUIZ_QUESTIONS.find((q) => q.topicId === topicId) || null;
}

export function isCorrectAnswer(question, optionIndex) {
  return Boolean(question) && Number(optionIndex) === question.answer;
}

/** 四个选项的字母编号。 */
export const OPTION_LABELS = ["A", "B", "C", "D"];

/** 把选项写成 A. / B. / C. / D. 开头。 */
export function formatOptionLabel(index, text) {
  const label = OPTION_LABELS[index];
  return label ? `${label}. ${text}` : String(text ?? "");
}

/**
 * 打乱一道题的四个选项。
 * 普通话、粤语、English 使用同一次排列，正确答案下标跟着移动。
 * 不改动原来的题目对象。
 */
export function shuffleQuestionOptions(question, random = Math.random) {
  if (!question?.options?.zh) return question;
  const count = question.options.zh.length;
  const order = Array.from({ length: count }, (_, index) => index);
  // Fisher–Yates：从后往前，和前面某个位置交换。
  for (let i = count - 1; i > 0; i -= 1) {
    const j = Math.min(i, Math.max(0, Math.floor(Number(random()) * (i + 1))));
    const swap = order[i];
    order[i] = order[j];
    order[j] = swap;
  }
  const pick = (list) => order.map((from) => list[from]);
  return {
    ...question,
    options: {
      zh: pick(question.options.zh),
      yue: pick(question.options.yue),
      en: pick(question.options.en),
    },
    answer: order.indexOf(question.answer),
  };
}

/** 测验结束后的成绩说明。同时给出答对题数和答错题数。 */
export function quizResultMessage(correctCount, total) {
  const count = Math.max(0, Number(total) || 0);
  const correct = Math.min(count, Math.max(0, Number(correctCount) || 0));
  const wrong = count - correct;
  if (count > 0 && correct === count) return `全部打对了。答对 ${correct} 题，答错 ${wrong} 题`;
  return `答对 ${correct} 题，答错 ${wrong} 题`;
}

/** 是否已经做完最后一题。做完后不应再回到第一题。 */
export function isLastQuizQuestion(index, total = QUIZ_QUESTIONS.length) {
  return Number(index) >= Number(total) - 1;
}
