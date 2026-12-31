/**
 * 实体地球仪放不下所有信息，这里只保留重要的自然要素。
 * 名称使用数据里的原始名称（部分是繁体）。数据文件本身不删，只是不显示、不参与点击识别。
 */

// 撒哈拉内部或紧邻的沙漠、沙海和小区域，统一当作撒哈拉沙漠。
export const SAHARA_PARTS = new Set([
  "利比亚沙漠",
  "西部沙漠",
  "努比亞沙漠",
  "泰內雷沙漠",
  "迪乌夫沙漠",
  "卡兰西奥大沙海",
  "邁爾祖格沙漠",
  "德拉杜沙漠",
  "东部大尔格沙漠",
  "西大厄尔格",
  "舍什沙漠",
  "阿哈加尔高原",
  "阿杰尔的塔西利",
]);

const KEPT_DESERTS = new Set([
  "撒哈拉沙漠",
  "大漠",
  "塔克拉玛干沙漠",
  "喀拉哈里沙漠",
  "納米比沙漠",
  "鲁卜哈利沙漠",
  "塔尔沙漠",
  "卡拉庫姆沙漠",
  "克孜勒库姆沙漠",
  "阿他加马沙漠",
  "奇瓦瓦沙漠",
  "索诺拉沙漠",
  "大沙沙漠",
  "大维多利亚沙漠",
  "吉布森沙漠",
  "叙利亚沙漠",
]);

const KEPT_MOUNTAINS = new Set([
  "喜马拉雅山脉",
  "喀喇昆仑山脉",
  "昆仑山脉",
  "天山山脈",
  "阿尔泰山脉",
  "祁连山",
  "秦岭",
  "大兴安岭",
  "阿尔金山脉",
  "安地斯山脈",
  "洛磯山脈",
  "阿巴拉契亚山脉",
  "阿尔卑斯山",
  "比利牛斯山",
  "乌拉尔山脉",
  "高加索山脉",
  "阿特拉斯山脈",
  "大分水岭",
  "札格羅斯山脈",
  "興都庫什山脈",
  "喀爾巴阡山脈",
  "斯堪的纳维亚山脉",
  "落基山脉",
  "太行山",
  "南岭",
  "武夷山脉",
  "阴山",
  "小兴安岭",
  "帕米爾高原",
]);

const KEPT_PLATEAUS = new Set([
  "青藏高原",
  "云贵高原",
  "黄土高原",
  "蒙古高原",
  "巴西高原",
  "德干高原",
  "中西伯利亞高原",
  "东非高原",
  "埃塞俄比亚高原",
  "伊朗高原",
  "墨西哥高地",
  "科羅拉多高原",
  "澳大利亚西部高原",
  "巴塔哥尼亚高原",
  "南極高原",
  "阿拉伯高原",
]);

const KEPT_PLAINS = new Set([
  "华北平原",
  "东北平原",
  "西西伯利亚平原",
  "东欧大草原",
  "東歐大草原",
  "北歐平原",
  "大平原",
  "中央低地",
  "亚马逊盆地",
  "亞馬遜盆地",
  "刚果盆地",
  "撒哈拉以南",
  "萨赫勒平原",
  "潘帕",
  "哈薩克草原",
  "中央平原",
  "四川盆地",
  "塔里木盆地",
  "准噶尔盆地",
  "柴达木盆地",
  "大盆地",
  "大自流盆地",
  "墨累-達令流域",
  "墨累-达令流域",
  "图兰低地",
]);

// 主要的海：其余较小的海不标注。
const KEPT_SEAS = new Set([
  "地中海",
  "加勒比海",
  "南海",
  "阿拉伯海",
  "红海",
  "黑海",
  "日本海",
  "裏海",
  "里海",
  "孟加拉湾",
  "墨西哥湾",
]);

// 重要河流（含同一条河的上游和别名河段）。其余支流、分流不画、不标、不参与点击。
const KEPT_RIVERS = new Set([
  "Yangtze", "Tongtian", "Tuotuo",
  "Huang", "Yellow",
  "Nile", "Mountain Nile", "White Nile", "Blue Nile", "Abay", "Albert Nile", "Victoria Nile",
  "Amazonas", "Ucayali",
  "Mississippi", "Missouri",
  "Lena", "Ob", "Yenisey", "Yenisei",
  "Congo", "Lualaba",
  "Niger", "Danube", "Volga",
  "Mekong", "Ganges", "Indus",
  "Brahmaputra", "Dihang",
  "Ayeyarwady", "Irrawaddy Delta",
  "Ertis", "Irtysh",
  "Amur", "Zambezi", "Paraná", "Murray", "Darling",
  "Mackenzie", "St. Lawrence",
  "Euphrates", "Al Furat", "Firat", "Tigris",
  "Orinoco", "Yukon", "Colorado", "Rio Grande", "Grande",
  "Rhine", "Rhein", "Dicle", "Xi", "Columbia", "Salween", "Nu",
]);

const DROPPED_FORESTS = new Set(["Mangroves"]);

export function isSaharaPart(feature) {
  return feature?.properties?.kind === "Desert" && SAHARA_PARTS.has(feature.properties.name);
}

/** 区域要素是否保留显示。 */
export function isImportantRegion(feature) {
  const { kind, name } = feature.properties;
  if (kind === "Desert") return KEPT_DESERTS.has(name);
  if (kind === "Range/mtn") return KEPT_MOUNTAINS.has(name);
  if (kind === "Plateau") return KEPT_PLATEAUS.has(name);
  if (kind === "Plain" || kind === "Lowland" || kind === "Basin") return KEPT_PLAINS.has(name);
  return true;
}

export function isImportantSea(feature) {
  if (feature.properties.kind !== "sea") return true;
  return KEPT_SEAS.has(feature.properties.name);
}

export function isImportantForest(feature) {
  return !DROPPED_FORESTS.has(feature.properties.name);
}

/** 河流：保留重要河流和运河。运河属于河流图层，绘制、标注并支持点击。不保留细小支流。 */
export function isImportantRiver(feature) {
  const p = feature.properties;
  if (p.canal) return true;
  return KEPT_RIVERS.has(p.name);
}

/** 道路：只画主要公路。 */
export function isImportantRoad(feature) {
  return feature.properties.type === "Major Highway";
}
