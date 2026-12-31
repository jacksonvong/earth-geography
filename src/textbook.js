/**
 * 小学科学课本知识点。每条包含三语标题与讲解，以及地球上的演示方式。
 */

export const TEXTBOOK_TOPICS = [
  {
    id: "earth-sphere",
    titles: { zh: "地球是球体", yue: "地球係球體", en: "Earth is a sphere" },
    texts: {
      zh: "地球是一个巨大的球体。我们站在地面上，只能看到眼前一小块地方，所以会觉得地面是平的。宇航员从太空看地球，看到的是一个蓝色的圆球。麦哲伦船队环球航行，也证明了地球是球体。",
      yue: "地球係一個巨大嘅球體。我哋企喺地面上，只可以睇到眼前一小塊地方，所以會覺得地面係平嘅。太空人從太空睇地球，見到嘅係一個藍色嘅圓球。麥哲倫船隊環球航行，亦證明咗地球係球體。",
      en: "Earth is a huge sphere. Standing on the ground, we see only a small patch, so the land can look flat. Astronauts in space see a blue ball. Magellan’s fleet sailed around the world, which also showed that Earth is a sphere.",
    },
    demo: { flyTo: { lon: 20, lat: 10 }, tilt: false, spin: true },
  },
  {
    id: "directions",
    titles: { zh: "方向", yue: "方向", en: "Directions" },
    texts: {
      zh: "面对地图，通常是上北、下南、左西、右东。在地球上，北极是最北的地方，南极是最南的地方。经线指示南北，纬线指示东西。早晨面向太阳，前面大约是东，后面大约是西。",
      yue: "面對地圖，通常係上北、下南、左西、右東。喺地球上，北極係最北嘅地方，南極係最南嘅地方。經線指示南北，緯線指示東西。早晨面向太陽，前面大約係東，後面大約係西。",
      en: "On a map, north is usually at the top, south at the bottom, west on the left and east on the right. On Earth, the North Pole is farthest north and the South Pole is farthest south. Meridians run north–south and parallels run east–west.",
    },
    demo: { flyTo: { lon: 116.4, lat: 39.9 }, graticule: true, compass: true },
  },
  {
    id: "shadows",
    titles: { zh: "影子", yue: "影子", en: "Shadows" },
    texts: {
      zh: "光沿直线传播。物体挡住阳光，就会在背光的一侧留下影子。一天里，太阳东升西落，影子的方向和长短也会跟着变化：早晨和傍晚影子长，中午影子短。",
      yue: "光沿直線傳播。物體擋住陽光，就會喺背光嗰側留下影子。一日入面，太陽東升西落，影子嘅方向同長短亦會跟着變化：早晨同傍晚影子長，中午影子短。",
      en: "Light travels in straight lines. When an object blocks sunlight, a shadow falls on the side away from the Sun. As the Sun rises in the east and sets in the west, the shadow changes direction and length: long in the morning and evening, short at noon.",
    },
    demo: { flyTo: { lon: 116.4, lat: 39.9 }, shadow: true, speed: "hour" },
  },
  {
    id: "rotation-daynight",
    titles: { zh: "自转与昼夜交替", yue: "自轉與晝夜交替", en: "Rotation and day and night" },
    texts: {
      zh: "地球绕着地轴自西向东自转，大约 24 小时转一圈。朝向太阳的一面是白天，背向太阳的一面是黑夜。因为地球不停自转，同一个地方就会经历白天和黑夜的交替。",
      yue: "地球繞住地軸自西向東自轉，大約 24 小時轉一圈。朝向太陽嗰面係白天，背向太陽嗰面係黑夜。因為地球不停自轉，同一個地方就會經歷白天同黑夜嘅交替。",
      en: "Earth spins west to east on its axis, once in about 24 hours. The side facing the Sun has day, and the side facing away has night. Because Earth keeps spinning, each place has day and night in turn.",
    },
    demo: { flyTo: { lon: 116.4, lat: 20 }, speed: "hour", terminator: true },
  },
  {
    id: "axis",
    titles: { zh: "地轴", yue: "地軸", en: "Earth’s axis" },
    texts: {
      zh: "地轴是地球自转的轴，它穿过北极和南极。地轴并不是竖直的，而是倾斜的，倾角大约 23.5 度。北极一端大致指向北极星附近。地球自转时，地轴的倾斜方向基本保持不变。",
      yue: "地軸係地球自轉嘅軸，佢穿過北極同南極。地軸並唔係豎直嘅，而係傾斜嘅，傾角大約 23.5 度。北極一端大致指向北極星附近。地球自轉時，地軸嘅傾斜方向基本保持不變。",
      en: "Earth’s axis is the line Earth spins around. It passes through the North Pole and the South Pole. The axis is tilted by about 23.5 degrees, and the north end points near the North Star. As Earth spins, the tilt stays almost the same.",
    },
    demo: { flyTo: { lon: 90, lat: 20 }, tilt: true, axis: true },
  },
  {
    id: "revolution-seasons",
    titles: { zh: "公转与四季", yue: "公轉與四季", en: "Revolution and the seasons" },
    texts: {
      zh: "地球绕太阳公转一周大约是一年。因为地轴倾斜，太阳直射点会在南北回归线之间来回移动。北半球夏季时，南半球是冬季；北半球冬季时，南半球是夏季。",
      yue: "地球繞太陽公轉一周大約係一年。因為地軸傾斜，太陽直射點會喺南北回歸線之間來回移動。北半球夏季時，南半球係冬季；北半球冬季時，南半球係夏季。",
      en: "Earth takes about one year to orbit the Sun. Because the axis is tilted, the subsolar point moves between the Tropic of Cancer and the Tropic of Capricorn. When it is summer in the Northern Hemisphere, it is winter in the Southern Hemisphere, and the reverse.",
    },
    demo: { flyTo: { lon: 110, lat: 20 }, tilt: true, axis: true, seasons: true, jump: "summer-solstice" },
  },
  {
    id: "noon-shadow",
    titles: { zh: "正午影长", yue: "正午影長", en: "Noon shadow length" },
    texts: {
      zh: "一天中，正午太阳最高，物体的影子最短。同一根杆子，太阳越高，正午影子越短。夏至前后，北回归线以北的正午影子往往比冬至前后短。测量正午影长，可以了解太阳高度的变化。",
      yue: "一日之中，正午太陽最高，物體嘅影子最短。同一根杆子，太陽越高，正午影子越短。夏至前後，北回歸線以北嘅正午影子往往比冬至前後短。測量正午影長，可以了解太陽高度嘅變化。",
      en: "At noon the Sun is highest and shadows are shortest. For the same stick, a higher Sun makes a shorter noon shadow. North of the Tropic of Cancer, noon shadows are usually shorter around the summer solstice than around the winter solstice.",
    },
    demo: { flyTo: { lon: 116.4, lat: 39.9 }, shadow: true, jump: "summer-solstice", tilt: true },
  },
  {
    id: "equinox-solstice",
    titles: { zh: "二分二至", yue: "二分二至", en: "Equinoxes and solstices" },
    texts: {
      zh: "春分和秋分时，太阳直射赤道，全球昼夜几乎等长。夏至时，太阳直射北回归线，北半球昼最长、夜最短。冬至时，太阳直射南回归线，北半球昼最短、夜最长。这四个日子合称二分二至。",
      yue: "春分同秋分時，太陽直射赤道，全球晝夜幾乎等長。夏至時，太陽直射北回歸線，北半球晝最長、夜最短。冬至時，太陽直射南回歸線，北半球晝最短、夜最長。呢四個日子合稱二分二至。",
      en: "At the March and September equinoxes the Sun is overhead at the equator, and day and night are nearly equal worldwide. At the June solstice the Sun is overhead at the Tropic of Cancer. At the December solstice it is overhead at the Tropic of Capricorn.",
    },
    demo: { flyTo: { lon: 0, lat: 0 }, graticule: true, tilt: true, seasons: true, jump: "summer-solstice" },
  },
  {
    id: "day-length",
    titles: { zh: "昼夜长短", yue: "晝夜長短", en: "Day length" },
    texts: {
      zh: "赤道附近全年昼夜长短相差不大。纬度越高，昼夜长短的季节变化越明显。北半球夏半年，越往北昼越长；冬半年则越往北昼越短。北极圈内还会出现极昼和极夜。",
      yue: "赤道附近全年晝夜長短相差不大。緯度越高，晝夜長短嘅季節變化越明顯。北半球夏半年，越往北晝越長；冬半年就越往北晝越短。北極圈內仲會出現極晝同極夜。",
      en: "Near the equator, day and night stay similar all year. At higher latitudes the seasonal change is stronger. In the northern summer half-year, days grow longer farther north. Inside the polar circles there can be midnight sun or polar night.",
    },
    demo: { flyTo: { lon: 20, lat: 66 }, graticule: true, tilt: true, seasons: true, jump: "summer-solstice" },
  },
  {
    id: "moon-phases",
    titles: { zh: "月相", yue: "月相", en: "Moon phases" },
    texts: {
      zh: "月亮本身不发光，我们看见的是它被太阳照亮的部分。月亮绕地球转，被照亮的一面朝向地球的多少会变化，于是出现新月、娥眉月、上弦月、满月等月相。月相变化一周大约是一个月。",
      yue: "月亮本身唔發光，我哋見到嘅係佢被太陽照亮嘅部分。月亮繞地球轉，被照亮嗰面朝向地球嘅多少會變化，於是出現新月、娥眉月、上弦月、滿月等月相。月相變化一周大約係一個月。",
      en: "The Moon does not make its own light. We see the part lit by the Sun. As the Moon orbits Earth, the amount of the lit side facing us changes, so we see a new moon, crescent, first quarter, full moon and the other phases. One cycle takes about a month.",
    },
    demo: { flyTo: { lon: 116.4, lat: 20 }, moon: true, speed: "day" },
  },
  {
    id: "seasons-life",
    titles: { zh: "季节与生活", yue: "季節與生活", en: "Seasons and daily life" },
    texts: {
      zh: "四季变化影响人们的生活。春季万物生长，人们播种；夏季炎热，要注意防暑；秋季收获粮食；冬季寒冷，要注意保暖。南北半球季节相反，所以同一时间，澳大利亚的季节和中国往往不同。",
      yue: "四季變化影響人哋嘅生活。春季萬物生長，人們播種；夏季炎熱，要注意防暑；秋季收穫糧食；冬季寒冷，要注意保暖。南北半球季節相反，所以同一時間，澳洲嘅季節同中國往往唔同。",
      en: "The seasons shape daily life. In spring plants grow and people sow seeds. Summer is hot, so people keep cool. Autumn is harvest time. Winter is cold, so people keep warm. The hemispheres have opposite seasons, so Australia and China often have different seasons at the same time.",
    },
    demo: { flyTo: { lon: 116.4, lat: 35 }, tilt: true, seasons: true, jump: "summer-solstice" },
  },
  {
    id: "continents-oceans",
    titles: { zh: "七大洲和四大洋", yue: "七大洲同四大洋", en: "Seven continents and four oceans" },
    texts: {
      zh: "地球上的陆地分成七大洲：亚洲、非洲、北美洲、南美洲、南极洲、欧洲和大洋洲。亚洲面积最大。四大洋是太平洋、大西洋、印度洋和北冰洋。太平洋面积最大、最深。",
      yue: "地球上嘅陸地分成七大洲：亞洲、非洲、北美洲、南美洲、南極洲、歐洲同大洋洲。亞洲面積最大。四大洋係太平洋、大西洋、印度洋同北冰洋。太平洋面積最大、最深。",
      en: "Earth’s land is divided into seven continents: Asia, Africa, North America, South America, Antarctica, Europe and Oceania. Asia is the largest. The four oceans are the Pacific, Atlantic, Indian and Arctic. The Pacific is the largest and deepest.",
    },
    demo: { flyTo: { lon: 90, lat: 20 }, overlay: "continents" },
  },
  {
    id: "land-ocean",
    titles: { zh: "海陆分布", yue: "海陸分佈", en: "Land and ocean" },
    texts: {
      zh: "地球表面大部分是海洋，陆地比较少。陆地大约占三成，海洋大约占七成，所以常说地球是“三分陆地、七分海洋”。陆地主要集中在北半球，海洋主要集中在南半球。",
      yue: "地球表面大部分係海洋，陸地比較少。陸地大約佔三成，海洋大約佔七成，所以常說地球係「三分陸地、七分海洋」。陸地主要集中喺北半球，海洋主要集中喺南半球。",
      en: "Most of Earth’s surface is ocean. Land is about three tenths and ocean about seven tenths, so people say “three parts land, seven parts ocean.” More land is in the Northern Hemisphere, and more ocean is in the Southern Hemisphere.",
    },
    demo: { flyTo: { lon: -150, lat: 0 }, overlay: "landOcean" },
  },
  {
    id: "terrain-types",
    titles: { zh: "五种地形", yue: "五種地形", en: "Five terrain types" },
    texts: {
      zh: "陆地表面高低起伏，主要有五种地形。山地高耸，坡度较陡。高原海拔较高，顶面比较宽广。平原地势低平。盆地四周高、中间低。丘陵起伏和缓，比山地矮。中国的地形这五种都有。",
      yue: "陸地表面高低起伏，主要有五種地形。山地高聳，坡度較陡。高原海拔較高，頂面比較寬廣。平原地勢低平。盆地四周高、中間低。丘陵起伏和緩，比山地矮。中國嘅地形呢五種都有。",
      en: "Land has five main terrain types. Mountains are high with steep slopes. Plateaus are high with broad tops. Plains are low and flat. Basins are high around the edges and low in the middle. Hills are lower and gentler than mountains. China has all five types.",
    },
    demo: { flyTo: { lon: 104, lat: 35 }, overlay: "terrain", layers: { mountain: true, plateau: true, plain: true, basin: true } },
  },
];

export function topicById(id) {
  return TEXTBOOK_TOPICS.find((topic) => topic.id === id) || null;
}

/** 把知识点做成介绍卡片，三种语言一起放进 langs。 */
export function describeTextbook(topicId) {
  const topic = topicById(topicId);
  if (!topic) return null;
  const langs = {};
  for (const lang of ["zh", "yue", "en"]) {
    langs[lang] = {
      title: topic.titles[lang],
      kind: lang === "en" ? "Textbook topic" : lang === "yue" ? "課本知識點" : "课本知识点",
      intro: topic.texts[lang],
      text: "",
      lines: [],
    };
  }
  return {
    title: topic.titles.zh,
    kind: "课本知识点",
    feature: null,
    marker: topic.demo?.flyTo || null,
    lines: [],
    text: "",
    intro: topic.texts.zh,
    langs,
    gallery: [],
    textbookId: topic.id,
    lon: topic.demo?.flyTo?.lon,
    lat: topic.demo?.flyTo?.lat,
  };
}
