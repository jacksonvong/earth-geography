import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import {
  SPEED_PRESETS,
  createClock,
  tickClock,
  setPaused,
  setSpeed,
  resetToRealtime,
  earthRotationY,
} from "./clock.js";
import { sunWorldDirection, subsolarLocalDirection, subsolarLatitudeDeg } from "./sun.js";
import { vectorToLonLat, lonLatToVector, findContainingFeature, findNearestLineFeature, distanceToLineGeometry } from "./geo.js";
import { Line2 } from "three/addons/lines/Line2.js";
import { LineGeometry } from "three/addons/lines/LineGeometry.js";
import { LineMaterial } from "three/addons/lines/LineMaterial.js";
import { SELECTION_OUTLINE_PX, selectionOutlinePaths } from "./selection-outline.js";
import { drawOverlay, getOverlayLabels, OVERLAY_WIDTH, OVERLAY_HEIGHT } from "./overlay.js";
import { describeNature, describeAdmin, describeSpecies, describeLandmark, KIND_EN } from "./info.js";
import { markerPoints, landmarkPoints, landmarkPopupsWithoutNaturalDupes, speechTextFromCard, pickLangPack, haversineKm } from "./life.js";
import { createSpeechController, browserSpeechAdapter, hasCantoneseVoice } from "./speech.js";
import { AXIS_TILT_DEG, seasonName, SEASON_LABEL, formatSimDate, moonPhase, solarTermDate, dayLengthHours } from "./seasons.js";
import { SPECIAL_PARALLELS, parallelPoints, meridianPoints, regularParallelLats, meridianLons, graticuleDegreeLabels } from "./graticule.js";
import { buildSearchIndex, searchPlaces, KIND_LABEL } from "./search.js";
import { TEXTBOOK_TOPICS, describeTextbook, topicById } from "./textbook.js";
import { QUIZ_QUESTIONS, isCorrectAnswer, quizResultMessage, isLastQuizQuestion, shuffleQuestionOptions, formatOptionLabel } from "./quiz.js";

const canvas = document.querySelector("#earth-canvas");
const pauseButton = document.querySelector("#pause-button");
const statusText = document.querySelector("#status-text");
const loadingText = document.querySelector("#loading-text");
const speedButtons = document.querySelectorAll("[data-speed]");
const popupLayer = document.querySelector("#globe-popups");
const markerLayer = document.querySelector("#globe-markers");
const labelLayer = document.querySelector("#globe-labels");

const clock = createClock(Date.now());

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x050b12);

const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 100);
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;

const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.enablePan = false;
controls.rotateSpeed = 0.7;

const sunDirection = new THREE.Vector3(0, 0, 1);
function applyDayNight(material) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uSunDirection = { value: sunDirection };
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
      varying vec3 vWorldNormal;`,
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
      vWorldNormal = normalize(mat3(modelMatrix) * transformed);`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
      uniform vec3 uSunDirection;
      varying vec3 vWorldNormal;`,
      )
      .replace(
        "#include <dithering_fragment>",
        `float sunAmount = dot(normalize(vWorldNormal), normalize(uSunDirection));
      float daylight = smoothstep(-0.06, 0.06, sunAmount);
      gl_FragColor.rgb *= mix(0.28, 1.0, daylight);
      #include <dithering_fragment>`,
      );
    material.userData.shader = shader;
  };
}

const earthMaterial = new THREE.MeshBasicMaterial({ color: 0xffffff });
applyDayNight(earthMaterial);
const earth = new THREE.Mesh(new THREE.SphereGeometry(1, 96, 96), earthMaterial);
earth.visible = false;
// 地轴倾角放在外层，自转仍绕地球自己的南北轴。默认不倾斜，保持第三版的竖直地轴。
const tiltGroup = new THREE.Group();
tiltGroup.add(earth);
scene.add(tiltGroup);
scene.add(createStarfield());

let lastFitDistance = 0;

function distanceToFitEarth() {
  const radius = 1;
  const padding = 1.22;
  const vFov = (camera.fov * Math.PI) / 180;
  const aspect = camera.aspect;
  const hFov = 2 * Math.atan(Math.tan(vFov / 2) * aspect);
  const distV = (radius * padding) / Math.sin(vFov / 2);
  const distH = (radius * padding) / Math.sin(hFov / 2);
  return Math.max(distV, distH);
}

function layoutCamera() {
  const fit = distanceToFitEarth();
  if (!lastFitDistance) {
    camera.position.set(0, 0.15, fit);
  } else {
    const scale = fit / lastFitDistance;
    camera.position.multiplyScalar(scale);
  }
  lastFitDistance = fit;
  // 最近距离约为默认距离的 0.57 倍，此时地球在屏幕上的大小约为默认的两倍。
  controls.minDistance = fit * 0.57;
  controls.maxDistance = fit * 2.4;
  controls.update();
}

function createStarfield() {
  const count = 900;
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i += 1) {
    const radius = 18 + Math.random() * 22;
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    positions[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
    positions[i * 3 + 1] = radius * Math.sin(phi) * Math.sin(theta);
    positions[i * 3 + 2] = radius * Math.cos(phi);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  return new THREE.Points(
    geometry,
    new THREE.PointsMaterial({ color: 0xd7e6f5, size: 0.045, sizeAttenuation: true }),
  );
}

const overlayCanvas = document.createElement("canvas");
overlayCanvas.width = OVERLAY_WIDTH;
overlayCanvas.height = OVERLAY_HEIGHT;
const overlayContext = overlayCanvas.getContext("2d");
const overlayTexture = new THREE.CanvasTexture(overlayCanvas);
overlayTexture.colorSpace = THREE.SRGBColorSpace;
overlayTexture.anisotropy = renderer.capabilities.getMaxAnisotropy();
const overlayMaterial = new THREE.MeshBasicMaterial({
  map: overlayTexture,
  transparent: true,
  depthWrite: false,
});
applyDayNight(overlayMaterial);
const overlay = new THREE.Mesh(new THREE.SphereGeometry(1.004, 96, 96), overlayMaterial);
earth.add(overlay);

const view = {
  mode: "nature",
  layers: { mountain: true, plateau: false, river: false, plain: true, basin: false, forest: false, road: false, ocean: false, desert: false },
  provinces: false,
  selection: null,
  // 道路后面的开关：地图上的红色动物点、绿色植物点、蓝色人文景观点
  showAnimalDots: false,
  showPlantDots: false,
  showLandmarkDots: false,
  // 生命区块的按钮：地球上弹出的动物 / 植物图片卡片
  showAnimalCards: false,
  showPlantCards: false,
  // 行政区域里的人文景观按钮：弹出的人文景观图片卡片
  showLandmarkCards: false,
  // 行政区域里的自然景观按钮：弹出的自然景观图片卡片，默认关闭
  showNaturalCards: false,
  textbookOverlay: null,
  textbookTopic: null,
  axisTilt: false,
  graticule: false,
  seasons: false,
  showAxis: false,
  showShadow: false,
  showCompass: false,
  showMoon: false,
  showSubsolar: false,
};
const geoData = {};
let searchIndex = [];
let currentCard = null;
let currentLang = "zh";
/** 最近一次打开地点卡片时的经纬度，用来在拨回实时后刷新当地时间。 */
let lastPlace = null;
let activePopups = [];
let popupSequence = 0;
const popupRemovedAt = new Map();
const POPUP_REAPPEAR_DELAY_MS = 1500;
let lastPopupKey = "";
// 从国家或地点卡片、或从弹窗进入动植物 / 地标详情前的那张卡片
let previousCard = null;
let previousLang = "zh";
const infoBack = document.querySelector("#info-back");
const imageViewer = document.querySelector("#image-viewer");
const imageViewerImg = document.querySelector("#image-viewer-img");
const imageViewerCaption = document.querySelector("#image-viewer-caption");
const imageViewerClose = document.querySelector("#image-viewer-close");
let imageViewerOpener = null;

/** 在页面上方弹出一层，把详情卡片里的图片居中放大显示。不改变当前卡片和返回状态。 */
function openImageViewer(src, alt) {
  if (!src) return;
  imageViewerOpener = document.activeElement;
  imageViewerImg.src = src;
  imageViewerImg.alt = alt || "";
  imageViewerCaption.textContent = alt || "";
  imageViewer.hidden = false;
  imageViewerClose.focus();
}

function closeImageViewer() {
  if (imageViewer.hidden) return;
  imageViewer.hidden = true;
  imageViewerImg.removeAttribute("src");
  if (imageViewerOpener && typeof imageViewerOpener.focus === "function" && imageViewerOpener.isConnected) {
    imageViewerOpener.focus();
  }
  imageViewerOpener = null;
}

imageViewerClose.addEventListener("click", (event) => {
  event.stopPropagation();
  closeImageViewer();
});
imageViewer.addEventListener("click", (event) => {
  // 点深色背景关闭；点图片本身不关闭
  if (event.target === imageViewer || event.target.classList.contains("image-viewer-figure")) closeImageViewer();
});
window.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !imageViewer.hidden) {
    event.preventDefault();
    closeImageViewer();
  }
});

const modeButtons = document.querySelectorAll("[data-mode]");
const layerInputs = document.querySelectorAll("[data-layer]");
const natureLayers = document.querySelector("#nature-layers");
const layerStatus = document.querySelector("#layer-status");
const infoCard = document.querySelector("#info-card");
const infoCollapse = document.querySelector("#info-collapse");
const infoKind = document.querySelector("#info-kind");
const infoTitle = document.querySelector("#info-title");
const infoLines = document.querySelector("#info-lines");
const infoText = document.querySelector("#info-text");
const infoFlag = document.querySelector("#info-flag");
const infoIntro = document.querySelector("#info-intro");
const infoIntroBlock = document.querySelector("#info-intro-block");
const infoIntroLabel = infoIntroBlock.querySelector(".info-intro-label");
const infoClose = document.querySelector("#info-close");
const infoGallery = document.querySelector("#info-gallery");
const speechButtons = document.querySelectorAll("[data-speech]");
const speakButton = document.querySelector("#speak-button");
const speechNote = document.querySelector("#speech-note");
const animalDotsToggle = document.querySelector("#animal-dots-toggle");
const plantDotsToggle = document.querySelector("#plant-dots-toggle");
const landmarkDotsToggle = document.querySelector("#landmark-dots-toggle");
const animalsCardToggle = document.querySelector("#animals-card-toggle");
const plantsCardToggle = document.querySelector("#plants-card-toggle");
const landmarkCardToggle = document.querySelector("#landmark-card-toggle");
const naturalCardToggle = document.querySelector("#natural-card-toggle");
const adminLayers = document.querySelector("#admin-layers");
const textbookLayers = document.querySelector("#textbook-layers");
const topicList = document.querySelector("#topic-list");
const graticuleToggle = document.querySelector("#graticule-toggle");
const seasonsToggle = document.querySelector("#seasons-toggle");
const placeSearch = document.querySelector("#place-search");
const searchResults = document.querySelector("#search-results");
const quizLayer = document.querySelector("#quiz-layer");
const quizCard = document.querySelector("#quiz-card");
const quizTitle = document.querySelector("#quiz-title");
const quizPrompt = document.querySelector("#quiz-prompt");
const quizOptions = document.querySelector("#quiz-options");
const quizFeedback = document.querySelector("#quiz-feedback");
const quizNext = document.querySelector("#quiz-next");
const quizProgress = document.querySelector("#quiz-progress");
const quizResult = document.querySelector("#quiz-result");
const quizStart = document.querySelector("#quiz-start");
const quizClose = document.querySelector("#quiz-close");
const seasonHud = document.querySelector("#season-hud");
const seasonDate = document.querySelector("#season-date");
const seasonText = document.querySelector("#season-text");
const moonHud = document.querySelector("#moon-hud");
const moonCanvas = document.querySelector("#moon-canvas");
const moonLabel = document.querySelector("#moon-label");
const yearSpeedButton = document.querySelector("#year-speed");

const speechAdapter = browserSpeechAdapter();
const speech = createSpeechController({
  ...speechAdapter,
  getText: (langId) => speechTextFromCard(currentCard, langId),
  onChange: () => updateSpeechButtons(),
});

function dataReady() {
  return Boolean(geoData.countries && geoData.regions);
}

function redrawOverlay() {
  if (!dataReady()) return;
  drawOverlay(overlayContext, geoData, view);
  overlayTexture.needsUpdate = true;
  rebuildGlobeLabels();
}

function hideCard() {
  closeImageViewer();
  previousCard = null;
  speech.stop();
  updateSpeechButtons();
  infoCard.hidden = true;
  infoCard.classList.remove("is-collapsed");
  infoCollapse.setAttribute("aria-expanded", "true");
  infoCollapse.setAttribute("aria-label", "折叠右侧面板");
  infoCollapse.title = "折叠";
  infoCollapse.textContent = "›";
  currentCard = null;
  lastPlace = null;
  view.selection = null;
  redrawOverlay();
  rebuildSelectionOutline();
  clearPopups();
}

function renderGallery(card, langId) {
  infoGallery.replaceChildren();
  const items = card.gallery || [];
  if (!items.length) {
    infoGallery.hidden = true;
    return;
  }
  infoGallery.hidden = false;
  for (const item of items) {
    const btn = document.createElement("div");
    btn.className = "gallery-item";
    const img = document.createElement("img");
    img.src = item.image;
    img.alt = item.names?.[langId] || item.names?.zh || "";
    // 点图片放大查看；点下面的名称仍进入该动植物或地标的详情
    const zoomBtn = document.createElement("button");
    zoomBtn.type = "button";
    zoomBtn.className = "gallery-zoom";
    zoomBtn.title = langId === "en" ? "Click to enlarge" : langId === "yue" ? "點擊放大" : "点击放大";
    zoomBtn.setAttribute("aria-label", zoomBtn.title + "：" + img.alt);
    zoomBtn.append(img);
    zoomBtn.addEventListener("click", (event) => {
      event.stopPropagation();
      openImageViewer(item.image, img.alt);
    });
    const caption = document.createElement("span");
    caption.className = "gallery-caption";
    const kind = document.createElement("span");
    kind.className = "gallery-kind";
    const typeLabel =
      item.type === "animal" || item.type === "动物"
        ? langId === "en"
          ? "Animal"
          : langId === "yue"
            ? "動物"
            : "动物"
        : item.type === "plant" || item.type === "植物"
          ? langId === "en"
            ? "Plant"
            : langId === "yue"
              ? "植物"
              : "植物"
          : item.names
            ? langId === "en"
              ? KIND_EN[item.type] || item.type
              : item.type
            : "";
    kind.textContent = typeLabel;
    const name = document.createElement("span");
    name.textContent = item.names?.[langId] || item.names?.zh || "";
    caption.append(kind, document.createElement("br"), name);
    const captionBtn = document.createElement("button");
    captionBtn.type = "button";
    captionBtn.className = "gallery-caption-btn";
    captionBtn.append(caption);
    btn.append(zoomBtn, captionBtn);
    captionBtn.addEventListener("click", () => {
      if (item.species) {
        const [lon, lat] = item.coords || item.species.coords[0];
        openDetail(describeSpecies(item.species, lon, lat, clock.simulatedTimeMs));
      } else if (item.landmark) {
        openDetail(describeLandmark(item.landmark, clock.simulatedTimeMs));
      }
    });
    infoGallery.append(btn);
  }
}

function applyCardLanguage(langId) {
  if (!currentCard) return;
  currentLang = langId;
  const pack = pickLangPack(currentCard, langId);
  infoKind.textContent = pack.kind;
  infoTitle.textContent = pack.title;
  infoIntroLabel.textContent = langId === "en" ? "Introduction" : langId === "yue" ? "簡介" : "简介";
  if (pack.intro) {
    infoIntro.textContent = pack.intro;
    infoIntroBlock.hidden = false;
  } else {
    infoIntro.textContent = "";
    infoIntroBlock.hidden = true;
  }
  infoLines.replaceChildren();
  for (const [label, value] of pack.lines || []) {
    const dt = document.createElement("dt");
    dt.textContent = label;
    const dd = document.createElement("dd");
    dd.textContent = value;
    infoLines.append(dt, dd);
  }
  infoText.textContent = pack.text || "";
  if (currentCard.flag) {
    infoFlag.alt = langId === "en" ? "Flag of " + pack.title : currentCard.flagAlt || "";
  }
  updateSpeechNote();
  renderGallery(currentCard, langId);
  updateBackButton();
}

function updateSpeechNote() {
  if (!currentCard) return;
  const missing = !hasCantoneseVoice(speechAdapter.getVoices());
  if (missing) {
    speechNote.hidden = false;
    speechNote.textContent =
      currentLang === "en"
        ? "No Cantonese voice is installed. Cantonese will be read using the closest available Chinese voice."
        : "当前系统没有粤语专用语音，粤语按钮会用最接近的中文语音朗读。";
  } else {
    speechNote.hidden = true;
  }
}

function updateSpeechButtons() {
  const state = speech.getState();
  speechButtons.forEach((button) => {
    const selected = button.dataset.speech === currentLang;
    button.classList.toggle("is-active", selected);
    button.setAttribute("aria-pressed", String(selected));
  });
  speakButton.classList.toggle("is-active", state.speaking);
  speakButton.setAttribute("aria-pressed", String(state.speaking));
  speakButton.setAttribute(
    "aria-label",
    currentLang === "en" ? (state.speaking ? "Pause reading" : "Read aloud") : state.speaking ? "暂停朗读" : "朗读介绍",
  );
}

function updateBackButton() {
  const canBack = Boolean(previousCard && currentCard?.detail);
  infoBack.hidden = !canBack;
  infoBack.textContent = currentLang === "en" ? "← Back" : "← 返回";
}

/** 打开动植物或地标详情，并记住上一层的国家或地点卡片。 */
function openDetail(result) {
  if (currentCard && !currentCard.detail) {
    previousCard = currentCard;
    previousLang = currentLang;
  } else if (!currentCard) {
    previousCard = null;
  }
  result.detail = true;
  showCard(result);
}

function goBack() {
  if (!previousCard) return;
  const card = previousCard;
  const lang = previousLang;
  previousCard = null;
  currentLang = lang;
  showCard(card);
}

function showCard(result) {
  // 换卡片时先停掉上一次朗读，并把按钮恢复成未朗读。否则要点两次才会读新卡片。
  speech.stop();
  currentCard = result;
  if (result.flag) {
    infoFlag.src = result.flag;
    infoFlag.alt = result.flagAlt || "";
    infoFlag.hidden = false;
  } else {
    infoFlag.removeAttribute("src");
    infoFlag.alt = "";
    infoFlag.hidden = true;
  }
  applyCardLanguage(currentLang);
  infoCard.hidden = false;
  view.selection = result.feature
    ? { geometry: result.feature.geometry }
    : { marker: result.marker };
  redrawOverlay();
  rebuildSelectionOutline();
  updateSpeechButtons();
  updateBackButton();
}

function setMode(mode) {
  view.mode = mode;
  modeButtons.forEach((button) => {
    const active = button.dataset.mode === mode;
    button.classList.toggle("is-active", active);
    button.setAttribute("aria-selected", String(active));
  });
  natureLayers.hidden = mode !== "nature";
  adminLayers.hidden = mode !== "admin";
  textbookLayers.hidden = mode !== "textbook";
  if (mode !== "textbook") {
    view.textbookOverlay = null;
    view.textbookTopic = null;
    view.showCompass = false;
    view.showShadow = false;
    view.showMoon = false;
    hideQuiz();
    if (!view.seasons) {
      view.axisTilt = false;
      view.showAxis = false;
      axisLine.visible = false;
    }
  }
  hideCard();
  refreshMarkers();
  redrawOverlay();
}

modeButtons.forEach((button) => {
  button.addEventListener("click", () => setMode(button.dataset.mode));
});

layerInputs.forEach((input) => {
  input.addEventListener("change", () => {
    view.layers[input.dataset.layer] = input.checked;
    redrawOverlay();
  });
});


infoClose.addEventListener("click", hideCard);
infoBack.addEventListener("click", goBack);

const sidePanel = document.querySelector(".side-panel");
const sidePanelToggle = document.querySelector("#side-panel-toggle");

/** 折叠或展开左右面板。折叠后只留下展开按钮。 */
function setPanelCollapsed(panel, button, collapsed, collapseLabel, expandLabel, collapseMark, expandMark) {
  panel.classList.toggle("is-collapsed", collapsed);
  button.setAttribute("aria-expanded", String(!collapsed));
  button.setAttribute("aria-label", collapsed ? expandLabel : collapseLabel);
  button.title = collapsed ? "展开" : "折叠";
  button.textContent = collapsed ? expandMark : collapseMark;
}

sidePanelToggle.addEventListener("click", () => {
  setPanelCollapsed(
    sidePanel,
    sidePanelToggle,
    !sidePanel.classList.contains("is-collapsed"),
    "折叠左侧面板",
    "展开左侧面板",
    "‹",
    "›",
  );
});
infoCollapse.addEventListener("click", () => {
  setPanelCollapsed(
    infoCard,
    infoCollapse,
    !infoCard.classList.contains("is-collapsed"),
    "折叠右侧面板",
    "展开右侧面板",
    "›",
    "‹",
  );
});

// 开关只控制地图上的标记点。
animalDotsToggle.addEventListener("change", () => {
  view.showAnimalDots = animalDotsToggle.checked;
  refreshMarkers();
});
plantDotsToggle.addEventListener("change", () => {
  view.showPlantDots = plantDotsToggle.checked;
  refreshMarkers();
});
landmarkDotsToggle.addEventListener("change", () => {
  view.showLandmarkDots = landmarkDotsToggle.checked;
  refreshMarkers();
});

// 按钮只控制地球上弹出的图片卡片。
function bindCardButton(button, key) {
  button.addEventListener("click", () => {
    view[key] = !view[key];
    button.classList.toggle("is-active", view[key]);
    button.setAttribute("aria-pressed", String(view[key]));
    lastPopupKey = "";
    // 不清空已显示的卡片：打开一类卡片时，另一类已经显示的卡片保持不变
    updateRotationPopups();
  });
}
bindCardButton(animalsCardToggle, "showAnimalCards");
bindCardButton(plantsCardToggle, "showPlantCards");
bindCardButton(landmarkCardToggle, "showLandmarkCards");
bindCardButton(naturalCardToggle, "showNaturalCards");

speechButtons.forEach((button) => {
  button.addEventListener("click", () => {
    if (!currentCard) return;
    const langId = button.dataset.speech;
    // 切换语言只改文字，并停掉正在进行的朗读，不自动开始新的朗读。
    if (speech.getState().speaking) speech.stop();
    if (currentLang !== langId) applyCardLanguage(langId);
    updateSpeechButtons();
  });
});

speakButton.addEventListener("click", () => {
  if (!currentCard) return;
  speech.toggle(currentLang);
  updateSpeechButtons();
});

if (typeof speechSynthesis !== "undefined") {
  speechSynthesis.addEventListener("voiceschanged", updateSpeechNote);
}

function renderControls() {
  const preset = SPEED_PRESETS[clock.speed];
  speedButtons.forEach((button) => {
    button.classList.toggle("is-active", button.dataset.speed === clock.speed);
  });
  pauseButton.textContent = clock.paused ? "▶" : "❚❚";
  pauseButton.classList.toggle("is-paused", clock.paused);
  statusText.textContent = `${preset.label} · ${clock.paused ? "已暂停" : "运行中"}`;
}

speedButtons.forEach((button) => {
  button.addEventListener("click", () => {
    if (button.dataset.speed === "realtime") {
      // 实时不只改速度：模拟时间也回到现在，并继续按真实时间走。
      resetToRealtime(clock, Date.now());
      setPaused(clock, false);
      refreshOpenPlaceTime();
    } else {
      setSpeed(clock, button.dataset.speed);
    }
    renderControls();
  });
});

pauseButton.addEventListener("click", () => {
  setPaused(clock, !clock.paused);
  renderControls();
});

window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  updateSelectionOutlineResolution();
  layoutCamera();
});

async function loadJson(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url} ${response.status}`);
  return response.json();
}

async function loadGeoData() {
  const files = {
    countries: "/data/countries.json",
    admin1: "/data/admin1.json",
    regions: "/data/regions.json",
    rivers: "/data/rivers.json",
    roads: "/data/roads.json",
    forests: "/data/forests.json",
    oceans: "/data/oceans.json",
    intros: "/data/intros.json",
    introsLang: "/data/intros-lang.json",
    species: "/data/species.json",
    landmarks: "/data/landmarks.json",
    naturalLandscapes: "/data/natural-landscapes.json",
    countryAreas: "/data/country-areas.json",
    cities: "/data/cities.json",
  };
  const entries = await Promise.all(
    Object.entries(files).map(async ([key, url]) => {
      try {
        return [key, await loadJson(url)];
      } catch (error) {
        console.error(error);
        return [key, null];
      }
    }),
  );
  for (const [key, value] of entries) geoData[key] = value;
  if (dataReady()) {
    layerStatus.textContent = "点一个地点看介绍；可打开动物 / 植物标记。";
    searchIndex = buildSearchIndex(geoData, geoData.cities?.cities || []);
    redrawOverlay();
    refreshMarkers();
  } else {
    layerStatus.textContent = "地理数据加载失败";
  }
}

loadGeoData();

infoFlag.classList.add("is-zoomable");
infoFlag.title = "点击放大";
infoFlag.addEventListener("click", () => {
  if (infoFlag.hidden || !infoFlag.getAttribute("src")) return;
  openImageViewer(infoFlag.getAttribute("src"), infoFlag.alt);
});

/** 地名专用投影：只要地点在地球正面就返回位置，直到转到背面才返回 null。 */
function projectLabelLonLat(lon, lat) {
  const v = lonLatToVector(lon, lat);
  const world = earth.localToWorld(new THREE.Vector3(v.x, v.y, v.z));
  const ndc = world.clone().project(camera);
  if (ndc.z > 1 || ndc.z < -1) return null;
  const d = camera.position.length();
  if (d <= 1) return null;
  // 轮廓处法线与相机方向的点积等于 1/d，小于它就是背面。
  const facing = world.clone().normalize().dot(camera.position.clone().normalize());
  if (facing < 1 / d) return null;
  const rect = canvasRect();
  return {
    x: rect.left + (ndc.x * 0.5 + 0.5) * rect.width,
    y: rect.top + (-ndc.y * 0.5 + 0.5) * rect.height,
  };
}

function projectLonLat(lon, lat) {
  const v = lonLatToVector(lon, lat);
  const local = new THREE.Vector3(v.x, v.y, v.z);
  const world = earth.localToWorld(local.clone());
  const camDir = world.clone().sub(camera.position).normalize();
  const toPoint = world.clone().sub(camera.position);
  // 背面不显示
  const facing = world.clone().normalize().dot(camera.position.clone().normalize()) > -0.05
    ? world.clone().normalize().dot(camera.getWorldDirection(new THREE.Vector3()).multiplyScalar(-1))
    : -1;
  const ndc = world.clone().project(camera);
  if (ndc.z > 1 || ndc.z < -1) return null;
  // 用点积判断是否朝向相机
  const normal = world.clone().normalize();
  const viewDir = camera.position.clone().normalize();
  if (normal.dot(viewDir) < 0.12) return null;
  const rect = canvasRect();
  return {
    x: rect.left + (ndc.x * 0.5 + 0.5) * rect.width,
    y: rect.top + (-ndc.y * 0.5 + 0.5) * rect.height,
  };
}

function refreshMarkers() {
  markerLayer.replaceChildren();
  const speciesList = geoData.species?.species || [];
  const points = [];
  if (view.mode === "nature") {
    if (view.showAnimalDots) points.push(...markerPoints(speciesList, "animal"));
    if (view.showPlantDots) points.push(...markerPoints(speciesList, "plant"));
  } else if (view.mode === "admin" && view.showLandmarkDots) {
    const landmarks = geoData.landmarks?.landmarks || geoData.landmarks || [];
    points.push(...landmarkPoints(landmarks).filter((p) => p.lon !== undefined));
  }
  markerLayer.dataset.count = String(points.length);
  for (const point of points) {
    const el = document.createElement("button");
    el.type = "button";
    el.className = "globe-marker " + (point.kind === "landmark" ? "is-landmark" : point.kind === "plant" ? "is-plant" : "is-animal");
    el.title = point.kind === "landmark" ? point.landmark.names.zh : point.species.names.zh;
    el.dataset.lon = String(point.lon);
    el.dataset.lat = String(point.lat);
    el.addEventListener("click", (event) => {
      event.stopPropagation();
      if (point.kind === "landmark") showCard(describeLandmark(point.landmark, clock.simulatedTimeMs));
      else showCard(describeSpecies(point.species, point.lon, point.lat, clock.simulatedTimeMs));
    });
    markerLayer.append(el);
  }
  layoutMarkers();
}

let globeLabelEls = [];
let globeLabelGeneration = 0;
// 名称尺寸只随字号变化，拖动地球时字号不变。缓存后不必每帧读取 offsetWidth，避免强制重新布局。
const labelSizeCache = new WeakMap();
function cachedLabelSize(el, fontPx) {
  const key = fontPx.toFixed(2);
  const cached = labelSizeCache.get(el);
  if (cached && cached.key === key) return cached;
  const box = { key, w: el.offsetWidth, h: el.offsetHeight || fontPx };
  labelSizeCache.set(el, box);
  return box;
}
// 名称重叠按经纬度判断，拖动地球不会改变结果。缩放不变时直接沿用上一帧的隐藏结果。
let countryOverlapCache = { key: "", hidden: null };
let natureOverlapCache = { key: "", hidden: null };
function overlapHidden(cache, key, compute) {
  if (cache.hidden && cache.key === key) return cache.hidden;
  const hidden = compute();
  cache.key = key;
  cache.hidden = hidden;
  return hidden;
}
function setStyle(el, prop, value) {
  if (el.style[prop] !== value) el.style[prop] = value;
}

/** 按当前图层重建屏幕上的地名文字。 */
function rebuildGlobeLabels() {
  labelLayer.replaceChildren();
  globeLabelGeneration++;
  countryOverlapCache = { key: "", hidden: null };
  natureOverlapCache = { key: "", hidden: null };
  globeLabelEls = getOverlayLabels().map((label) => {
    const el = document.createElement("span");
    el.className = "globe-label";
    el.textContent = label.text;
    el.dataset.lon = String(label.lon);
    el.dataset.lat = String(label.lat);
    el.dataset.size = String(label.size);
    if (label.baseSize) el.dataset.baseSize = String(label.baseSize);
    el.style.color = label.color;
    // 地图文字不描边。
    el.dataset.halo = "";
    el.dataset.haloWidth = "0";
    el.dataset.kind = label.kind || "";
    if (label.tier) el.dataset.tier = String(label.tier);
    if (label.kind) el.classList.add("is-" + label.kind);
    if (label.dir) {
      el.dataset.dir = label.dir.map(([lon, lat]) => lon.toFixed(3) + "," + lat.toFixed(3)).join(";");
    }
    if (label.country) {
      el.dataset.country = "1";
      el.dataset.area = String(label.area);
      el.dataset.spanW = String(label.spanW);
      el.dataset.spanH = String(label.spanH);
    }
    labelLayer.append(el);
    return el;
  });
  layoutGlobeLabels();
}

/**
 * 地名固定在所属经纬度上，随地球转动。
 * 字号按当前地球在屏幕上的大小换算，地球放大时名称变大，缩小时名称变小。
 */
function globeScreenCenter() {
  const rect = canvasRect();
  const center = new THREE.Vector3(0, 0, 0).project(camera);
  return {
    x: rect.left + (center.x * 0.5 + 0.5) * rect.width,
    y: rect.top + (-center.y * 0.5 + 0.5) * rect.height,
  };
}

function labelNearLimb(pos) {
  const radius = globeScreenRadius();
  if (!(radius > 0)) return false;
  const center = globeScreenCenter();
  const dist = Math.hypot(pos.x - center.x, pos.y - center.y);
  // 离屏幕球心超过半径的 82% 时，地点已经靠近轮廓，名称不再显示。
  return dist > radius * 0.82;
}

function clipLabelsToGlobe() {
  const radius = globeScreenRadius();
  if (!(radius > 0)) return;
  const center = globeScreenCenter();
  const rect = labelLayer.getBoundingClientRect();
  labelLayer.style.clipPath = "circle(" + radius.toFixed(1) + "px at " + (center.x - rect.left).toFixed(1) + "px " + (center.y - rect.top).toFixed(1) + "px)";
}

function layoutGlobeLabels() {
  clipLabelsToGlobe();
  earth.updateMatrixWorld();
  camera.updateMatrixWorld();
  if (!globeLabelEls.length) return;
  const radius = globeScreenRadius();
  if (!defaultGlobeRadius && radius > 0) defaultGlobeRadius = radius;
  const base = defaultGlobeRadius || radius;
  const current = radius || base;
  // 贴图宽 4096 像素对应一整圈，球心附近每个贴图像素约占当前屏幕半径 * 2π / 4096。
  const pxPerTexturePx = (current * Math.PI * 2) / OVERLAY_WIDTH;
  const zoom = base > 0 ? current / base : 1;
  // 自然地名分级：缩小只显示第 1 级，默认（中等）显示到第 2 级，放大后显示全部。
  const maxTier = zoom < 0.85 ? 1 : zoom < 1.25 ? 2 : 3;
  const degToPx = (current * Math.PI) / 180;
  const shown = [];
  const natureShown = [];
  for (const el of globeLabelEls) {
    const lon = Number(el.dataset.lon);
    const lat = Number(el.dataset.lat);
    const pos = projectLabelLonLat(lon, lat);
    if (!pos) {
      setStyle(el, "display", "none");
      continue;
    }
    // 地点在正面就一直显示，靠近边缘也不因为转动而隐藏。伸出地球轮廓的部分由文字层裁掉。
    const tier = Number(el.dataset.tier || 0);
    if (tier && tier > maxTier) {
      setStyle(el, "display", "none");
      continue;
    }
    const size = Number(el.dataset.size);
    const fontPx = size * pxPerTexturePx;
    setStyle(el, "display", "block");
    setStyle(el, "left", pos.x + "px");
    setStyle(el, "top", pos.y + "px");
    setStyle(el, "fontSize", fontPx.toFixed(2) + "px");
    // 所有地图文字都不描边，也不加阴影。沙漠、平原、盆地、丘陵都一样。
    setStyle(el, "webkitTextStroke", "0px transparent");
    setStyle(el, "textShadow", "none");
    setStyle(el, "paintOrder", "fill");
    const angle = labelScreenAngle(el);
    setStyle(el, "transform", "translate(-50%, -50%) " + labelSurfaceTransform(el, lon, lat));
    if (!el.dataset.country) {
      const measured = cachedLabelSize(el, fontPx);
      let textW = measured.w;
      let textH = measured.h;
      if (angle) {
        const rad = (angle * Math.PI) / 180;
        const w0 = textW;
        const h0 = textH;
        textW = Math.abs(w0 * Math.cos(rad)) + Math.abs(h0 * Math.sin(rad));
        textH = Math.abs(w0 * Math.sin(rad)) + Math.abs(h0 * Math.cos(rad));
      }
      const kindRank = el.dataset.kind === "plateau" || el.dataset.kind === "plain" || el.dataset.kind === "basin" ? 1 : 0;
      natureShown.push({ el, pos, w: textW, h: textH, size, tier: tier || 3, rank: kindRank });
    }
    if (el.dataset.country) {
      const measured = cachedLabelSize(el, fontPx);
      const textW = measured.w;
      const textH = measured.h;
      // 名称和国土都随地球缩放，两者比例不变。
      // 名称宽于国家宽度的若干倍时，默认和缩小视角隐藏；放大后只要不和别的国家名重叠就显示。
      const latRad = (lat * Math.PI) / 180;
      const spanW = Number(el.dataset.spanW) * Math.cos(latRad) * degToPx;
      const spanH = Number(el.dataset.spanH) * degToPx;
      // 名称本身随地球缩放，但“装不装得下”按默认视角的字号衡量，
      // 这样缩小后小国家名称仍会因为相对国土太大而隐藏，和之前的判断一致。
      const defaultSizeFactor = current > 0 ? base / current : 1;
      // 小国家的字已经按面积缩小，但“装不装得下”仍按缩小前的字号衡量，缩小后小国家名称照旧隐藏。
      const shrink = el.dataset.baseSize ? Number(el.dataset.baseSize) / size : 1;
      const fits = textW * shrink * defaultSizeFactor <= spanW * 3.2 && textH * shrink * defaultSizeFactor <= spanH * 3.4;
      // 小国名称可以宽于国家本身。放大后国家间距变大，只要不和已显示的国家名称重叠就可以显示。
      // 默认视角和缩小后仍要求名称相对国家足够小，避免小国名重新挤在一起。
      const zoomedIn = defaultGlobeRadius > 0 && current > defaultGlobeRadius * 1.12;
      if (!fits && !zoomedIn) {
        setStyle(el, "display", "none");
        continue;
      }
      shown.push({ el, pos, area: Number(el.dataset.area), w: textW, h: textH });
    }
  }
  // 国家名称互相重叠时，保留国土更大的那个。
  // 重叠按球面角度计算，再乘当前地球半径换成像素：放大后间距变大，名称才会分开；
  // 转动地球不改变两点之间的角度，所以名称不会因为转动而忽隐忽现。
  shown.sort((a, b) => b.area - a.area);
  // 放大后小国家名称要能显示（包括卢森堡），这时不再按重叠隐藏国家名称。是否放大只看缩放，不看转动。
  const countriesZoomedIn = defaultGlobeRadius > 0 && current > defaultGlobeRadius * 1.12;
  if (!countriesZoomedIn) {
    const hidden = overlapHidden(countryOverlapCache, current.toFixed(2) + "|" + globeLabelGeneration, () =>
      hideStableOverlaps(shown, current, 0, 0, countryCompetitors(pxPerTexturePx, maxTier)),
    );
    for (const item of shown) if (hidden.has(item.el)) setStyle(item.el, "display", "none");
  }
  // 文字框按留白后的框判断重叠。先保留级别更高的名称，同级保留字号更大的，不移动位置。
  natureShown.sort((a, b) => a.tier - b.tier || a.rank - b.rank || b.size - a.size || b.w - a.w);
  const naturePlaced = [];
  // 留白跟着地球缩放，缩小时不会因为固定留白把著名河流的名称挤掉。
  const naturePadX = 3 * Math.min(1, zoom);
  const naturePadY = 4.5 * Math.min(1, zoom);
  {
    const hidden = overlapHidden(natureOverlapCache, current.toFixed(2) + "|" + maxTier + "|" + globeLabelGeneration, () =>
      hideStableOverlaps(natureShown, current, naturePadX, naturePadY, natureCompetitors(pxPerTexturePx, maxTier)),
    );
    for (const item of natureShown) {
      // 塔里木、准噶尔、柴达木和周围山脉的名称框在默认视角会重叠。
      // 山脉名称先保留，盆地名称仍显示，否则打开盆地图层后这几个名称会消失。
      if (hidden.has(item.el) && item.el.dataset.kind !== "basin") setStyle(item.el, "display", "none");
    }
  }
}


/** 估算名称文字框大小。背面的名称没有布局尺寸，用字数和字号估算，这样重叠判断不依赖它是否转到正面。 */
function estimatedLabelBox(el, pxPerTexturePx) {
  const fontPx = Number(el.dataset.size) * pxPerTexturePx;
  const chars = [...el.textContent].length;
  return { w: chars * fontPx * 1.02, h: fontPx * 1.15 };
}

function countryCompetitors(pxPerTexturePx, maxTier) {
  const items = [];
  for (const el of globeLabelEls) {
    if (!el.dataset.country) continue;
    const box = estimatedLabelBox(el, pxPerTexturePx);
    items.push({ el, area: Number(el.dataset.area), ...box });
  }
  items.sort((a, b) => b.area - a.area);
  return items;
}

function natureCompetitors(pxPerTexturePx, maxTier) {
  const items = [];
  for (const el of globeLabelEls) {
    if (el.dataset.country) continue;
    const tier = Number(el.dataset.tier || 0);
    if (tier && tier > maxTier) continue;
    const size = Number(el.dataset.size);
    const box = estimatedLabelBox(el, pxPerTexturePx);
    const kindRank = el.dataset.kind === "plateau" || el.dataset.kind === "plain" || el.dataset.kind === "basin" ? 1 : 0;
    items.push({ el, size, tier: tier || 3, rank: kindRank, ...box });
  }
  items.sort((a, b) => a.tier - b.tier || a.rank - b.rank || b.size - a.size || b.w - a.w);
  return items;
}

/**
 * 重叠按经纬度上的位置判断，不看屏幕位置，所以转动地球不会让名称忽隐忽现。
 * 参与比较的包括背面的名称，避免旁边的名称转到背面时，被它挡住的名称突然出现。
 * 放大后地球半径变大，同样的经纬度间距对应更多像素，原本重叠的名称会分开。
 */
function hideStableOverlaps(visible, radius, padX, padY, competitors) {
  if (!(radius > 0)) return;
  const degToPx = (radius * Math.PI) / 180;
  const kept = [];
  const hidden = new Set();
  for (const item of competitors) {
    const lon = Number(item.el.dataset.lon);
    const lat = Number(item.el.dataset.lat);
    const cos = Math.max(0.2, Math.cos((lat * Math.PI) / 180));
    const box = {
      x0: lon - (item.w / 2 + padX) / (degToPx * cos),
      x1: lon + (item.w / 2 + padX) / (degToPx * cos),
      y0: lat - (item.h / 2 + padY) / degToPx,
      y1: lat + (item.h / 2 + padY) / degToPx,
    };
    const hit = kept.some((p) => box.x0 < p.x1 && box.x1 > p.x0 && box.y0 < p.y1 && box.y1 > p.y0);
    if (hit) hidden.add(item.el);
    else kept.push(box);
  }
  return hidden;
}

/** 把地名放进所在位置的地球切平面：普通名称沿东西方向，山脉和河流沿各自走向。 */
function labelSurfaceTransform(el, lon, lat) {
  const worldPoint = (a, b) => {
    const v = lonLatToVector(a, b);
    return earth.localToWorld(new THREE.Vector3(v.x, v.y, v.z));
  };
  const normal = worldPoint(lon, lat).normalize();
  const east =
    worldPoint(lon + 0.1, lat)
      .sub(worldPoint(lon - 0.1, lat));
  east.addScaledVector(normal, -east.dot(normal)).normalize();
  let right = east.clone();

  if (el.dataset.dir) {
    const pts = el.dataset.dir.split(";").map((s) => s.split(",").map(Number));
    if (pts.length === 2) {
      let lon0 = pts[0][0];
      let lon1 = pts[1][0];
      if (lon1 - lon0 > 180) lon1 -= 360;
      if (lon1 - lon0 < -180) lon1 += 360;
      const dir = worldPoint(lon1, pts[1][1]).sub(worldPoint(lon0, pts[0][1]));
      dir.addScaledVector(normal, -dir.dot(normal));
      if (dir.lengthSq() > 1e-10) right = dir.normalize();
    }
  }

  const toCss = (v) => {
    const c = v.clone().transformDirection(camera.matrixWorldInverse);
    return new THREE.Vector3(c.x, -c.y, c.z);
  };
  let u = toCss(right);
  const n = toCss(normal);
  // 山脉、河流名称保持正向，不倒着写。
  if (el.dataset.dir && u.x < 0) u.negate();
  // 在 CSS 坐标中，向上为 -y；下方方向由法线和文字方向确定，避免文字镜像。
  // 这里先转回相机坐标求北方，再换算成 CSS 坐标。
  const rightCamera = new THREE.Vector3(u.x, -u.y, u.z);
  const normalCamera = new THREE.Vector3(n.x, -n.y, n.z);
  const north = new THREE.Vector3().crossVectors(normalCamera, rightCamera).normalize();
  const down = new THREE.Vector3(-north.x, north.y, -north.z);
  // CSS 的 translate() 需要和 3D 矩阵一起使用；加一个很弱的透视让外侧略微收小。
  const values = [
    u.x, u.y, u.z, 0,
    down.x, down.y, down.z, 0,
    n.x, n.y, n.z, 0,
    0, 0, 0, 1,
  ];
  return "matrix3d(" + values.map((v) => +v.toFixed(5)).join(",") + ")";
}

/** 名称沿线方向在屏幕上的角度（度）。没有方向或接近水平时返回 0；文字保持正向，不倒着写。 */
function labelScreenAngle(el) {
  if (!el.dataset.dir) return 0;
  const pts = el.dataset.dir.split(";").map((s) => s.split(",").map(Number));
  if (pts.length !== 2) return 0;
  const a = projectLabelLonLat(pts[0][0], pts[0][1]);
  const b = projectLabelLonLat(pts[1][0], pts[1][1]);
  if (!a || !b) return 0;
  let deg = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
  if (deg > 90) deg -= 180;
  if (deg < -90) deg += 180;
  return Math.abs(deg) < 4 ? 0 : deg;
}

function layoutMarkers() {
  for (const el of markerLayer.children) {
    const lon = Number(el.dataset.lon);
    const lat = Number(el.dataset.lat);
    const pos = projectLonLat(lon, lat);
    if (!pos) {
      el.style.display = "none";
      continue;
    }
    el.style.display = "block";
    el.style.left = `${pos.x}px`;
    el.style.top = `${pos.y}px`;
  }
}

function clearPopups() {
  popupLayer.replaceChildren();
  activePopups = [];
  lastPopupKey = "";
}

const MAX_ROTATION_POPUPS = 10;
// 朝向相机的程度：1 为正对屏幕中心，越小越靠近地球边缘
const FRONT_FACING_MIN = 0.45;

function facingCamera(lon, lat) {
  const v = lonLatToVector(lon, lat);
  const world = earth.localToWorld(new THREE.Vector3(v.x, v.y, v.z));
  return world.clone().normalize().dot(camera.position.clone().normalize());
}

/** 当前模式下，地球上可以弹出的动物、植物或地标位置。 */
function rotationPopupCandidates() {
  const items = [];
  if (view.mode === "nature") {
    const speciesList = (geoData.species?.species || []).filter(
      (sp) => (sp.kind === "plant" ? view.showPlantCards : view.showAnimalCards),
    );
    for (const sp of speciesList) {
      (sp.coords || []).forEach(([lon, lat], index) => {
        items.push({
          id: sp.id,
          entityId: sp.id,
          group: sp.kind === "plant" ? "plant" : "animal",
          species: sp,
          lon,
          lat,
          image: sp.image,
          label: sp.names?.[currentLang] || sp.names?.zh || "",
        });
      });
    }
  } else if (view.mode === "admin") {
    if (view.showLandmarkCards) {
      const landmarks = landmarkPopupsWithoutNaturalDupes(
        geoData.landmarks?.landmarks || geoData.landmarks || [],
        geoData.naturalLandscapes?.places || [],
        view.showNaturalCards,
      );
      for (const lm of landmarks) {
        if (!lm.coords) continue;
        items.push({
          id: lm.id,
          entityId: lm.id,
          group: "landmark",
          landmark: lm,
          lon: lm.coords[0],
          lat: lm.coords[1],
          image: lm.image,
          label: lm.names?.[currentLang] || lm.names?.zh || "",
        });
      }
    }
    // 自然景观卡片默认关闭，打开后与人文景观卡片同样弹出、倾斜和点击。
    if (view.showNaturalCards) {
      const places = geoData.naturalLandscapes?.places || [];
      for (const place of places) {
        if (!place.coords) continue;
        items.push({
          id: "natural-" + place.id,
          entityId: place.id,
          group: "natural",
          landmark: place,
          lon: place.coords[0],
          lat: place.coords[1],
          image: place.image,
          label: place.names?.[currentLang] || place.names?.zh || "",
        });
      }
    }
  }
  return items;
}

/**
 * 地球转到某处时，正面可见的当地动物、植物或地标从小到大弹出。
 * 不需要点击；最多同时显示几个，避免盖住地球。
 */
function updateRotationPopups() {
  if (!earth.visible || !dataReady()) return;
  const visible = [];
  const activeBefore = new Map(activePopups.map((p) => [p.id, p]));
  for (const item of rotationPopupCandidates()) {
    const facing = facingCamera(item.lon, item.lat);
    // 已显示的卡片也用同一个正面阈值：转到边缘就收起，把位置让给现在靠近中心的卡片
    if (facing < FRONT_FACING_MIN) continue;
    const pos = projectLonLat(item.lon, item.lat);
    if (!pos) continue;
    visible.push({ ...item, facing, pos });
  }
  // 已经显示的卡片尽量保留：同一物种有多个地点时，继续用原来的地点，
  // 不因为另一个地点此刻更朝向镜头就跳过去；已显示的卡片只要仍在正面就继续保留，
  // 只有空位才补新的卡片。这样转动时卡片不会来回跳动、反复重新弹出。
  const activeById = new Map(activePopups.map((p) => [p.id, p]));
  const byEntity = new Map();
  for (const item of visible) {
    const key = item.entityId || item.id;
    const list = byEntity.get(key) || [];
    list.push(item);
    byEntity.set(key, list);
  }
  const stable = [];
  for (const list of byEntity.values()) {
    const prev = activeById.get(list[0].id);
    if (prev) {
      // 原来的地点已转到背面：直接收起这张卡片，不挪到该物种的另一个地点
      const same = list.find((c) => Math.abs(c.lon - prev.lon) < 1e-6 && Math.abs(c.lat - prev.lat) < 1e-6);
      if (same) stable.push(same);
      continue;
    }
    stable.push(list.reduce((a, b) => (b.facing > a.facing ? b : a)));
  }
  const nowMs = performance.now();
  // 不因为卡片之前已经显示就优先保留。每一类都按朝向镜头的程度排序，
  // 靠近当前中心的卡片优先；转到边缘的卡片即使之前显示过，也会让位给中心的卡片。
  const ranked = stable
    .filter((c) => activeById.has(c.id) || !popupRemovedAt.has(c.id) || nowMs - popupRemovedAt.get(c.id) > POPUP_REAPPEAR_DELAY_MS)
    .sort((a, b) => b.facing - a.facing || String(a.id).localeCompare(String(b.id)));
  // 动物、植物、人文景观各自最多 10 张，互相不占名额；
  // 280 公里内只留一张的规则也只在同一类里比较，打开植物不会挤掉附近的动物。
  const chosen = [];
  const groupCount = new Map();
  for (const item of ranked) {
    const group = item.group || "landmark";
    if ((groupCount.get(group) || 0) >= MAX_ROTATION_POPUPS) continue;
    if (chosen.some((c) => (c.entityId || c.id) === (item.entityId || item.id))) continue;
    if (chosen.some((other) => (other.group || "landmark") === group && haversineKm(other.lon, other.lat, item.lon, item.lat) < 280)) continue;
    chosen.push(item);
    groupCount.set(group, (groupCount.get(group) || 0) + 1);
  }
  const key = view.mode + "|" + currentLang + "|" + chosen.map((c) => c.id).join(",");
  if (key !== lastPopupKey) {
    const previous = new Map(activePopups.map((p) => [p.id, p]));
    const next = [];
    for (const item of chosen) {
      const existing = previous.get(item.id);
      if (existing) {
        previous.delete(item.id);
        existing.lon = item.lon;
        existing.lat = item.lat;
        const existingLabel = existing.el.querySelector(".popup-label");
        if (existingLabel.textContent !== item.label) {
          existingLabel.textContent = item.label;
          existing.el.querySelector("img").alt = item.label;
        }
        existing.species = item.species;
        existing.landmark = item.landmark;
        next.push(existing);
        continue;
      }
      const el = document.createElement("button");
      el.type = "button";
      el.className = "globe-popup";
      el.dataset.popupId = item.id;
      el.addEventListener("pointerdown", (event) => event.stopPropagation());
      // 卡片重叠时，鼠标移到或键盘聚焦到某一张卡片，就把它提到最上层；离开后恢复原来的层级。
      const raisePopup = () => { el.style.zIndex = "10"; };
      const restorePopup = () => { el.style.zIndex = ""; };
      el.addEventListener("pointerenter", raisePopup);
      el.addEventListener("pointerleave", restorePopup);
      el.addEventListener("focus", raisePopup);
      el.addEventListener("blur", restorePopup);
      el.addEventListener("click", (event) => {
        event.stopPropagation();
        const popup = activePopups.find((p) => p.id === item.id);
        if (!popup) return;
        if (popup.species) openDetail(describeSpecies(popup.species, popup.lon, popup.lat, clock.simulatedTimeMs));
        else if (popup.landmark) openDetail(describeLandmark(popup.landmark, clock.simulatedTimeMs));
      });
      const img = document.createElement("img");
      img.src = item.image;
      img.alt = item.label;
      const label = document.createElement("div");
      label.className = "popup-label";
      label.textContent = item.label;
      el.append(img, label);
      popupLayer.append(el);
      next.push({
        id: item.id,
        el,
        lon: item.lon,
        lat: item.lat,
        species: item.species,
        landmark: item.landmark,
        order: popupSequence++,
      });
    }
    for (const leftover of previous.values()) {
      leftover.el.remove();
      popupRemovedAt.set(leftover.id, performance.now());
    }
    activePopups = next;
    lastPopupKey = key;
  }
  layoutPopups();
}

let defaultGlobeRadius = 0;

/** 地球轮廓在屏幕上的半径（像素），随放大缩小变化。 */
function globeScreenRadius() {
  const rect = canvasRect();
  const d = camera.position.length();
  if (d <= 1) return 0;
  const axis = camera.position.clone().normalize();
  let side = new THREE.Vector3().crossVectors(axis, new THREE.Vector3(0, 1, 0));
  if (side.lengthSq() < 1e-6) side = new THREE.Vector3(1, 0, 0);
  side.normalize();
  // 切点处，球心到切点的连线与相机方向的夹角余弦为 1/d
  const cosA = 1 / d;
  const sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA));
  const limb = axis.multiplyScalar(cosA).add(side.multiplyScalar(sinA));
  const center = new THREE.Vector3(0, 0, 0).project(camera);
  const edge = limb.project(camera);
  return Math.hypot(((edge.x - center.x) * rect.width) / 2, ((edge.y - center.y) * rect.height) / 2);
}

/** 动物卡片的角度与所在位置的地球表面一致：正对镜头时不倾斜，越靠近边缘倾斜越大。 */
function animalCardTilt(lon, lat) {
  const v = lonLatToVector(lon, lat);
  const world = earth.localToWorld(new THREE.Vector3(v.x, v.y, v.z));
  camera.updateMatrixWorld();
  const n = world.normalize().transformDirection(camera.matrixWorldInverse);
  // 相机坐标 y 向上，CSS 坐标 y 向下。
  const x = n.x;
  const y = -n.y;
  const z = n.z;
  const len = Math.hypot(x, y);
  if (len < 1e-4) return "rotate(0deg)";
  const angle = (Math.atan2(len, z) * 180) / Math.PI;
  // 旋转轴为屏幕正前方 (0, 0, 1) 与表面法线的叉积，使卡片外侧远离镜头。
  return `perspective(600px) rotate3d(${(-y / len).toFixed(4)}, ${(x / len).toFixed(4)}, 0, ${angle.toFixed(2)}deg)`;
}

function layoutPopups() {
  const items = [];
  const radius = globeScreenRadius();
  if (!defaultGlobeRadius && radius > 0) defaultGlobeRadius = radius;
  // 缩小时弹窗跟着地球一起变小，卡片底部仍贴在原来的地点上。
  // 卡片和卡片上的文字不随缩放改变大小。
  const scale = 1;
  const top = document.querySelector(".top-bar").getBoundingClientRect().bottom;
  const controlsTop = document.querySelector(".controls").getBoundingClientRect().top;
  const viewRect = canvasRect();
  // 按出现顺序放置，已有弹窗尽量保持原来的位置。
  const ordered = [...activePopups].sort((a, b) => a.order - b.order);
  for (const popup of ordered) {
    const pos = projectLonLat(popup.lon, popup.lat);
    popup.el.style.scale = String(scale);
    const offscreen =
      !pos ||
      pos.x < viewRect.left ||
      pos.x > viewRect.right ||
      pos.y < top ||
      pos.y > controlsTop;
    if (offscreen) {
      popup.el.style.visibility = "hidden";
      popup.el.style.pointerEvents = "none";
      continue;
    }
    popup.el.style.visibility = "visible";
    popup.el.style.pointerEvents = "auto";
    // 动物、植物和人文景观卡片都按所在位置的球面倾斜：正面保持正对，靠近边缘侧过去。
    popup.el.style.setProperty("--popup-tilt", animalCardTilt(popup.lon, popup.lat));
    popup.el.style.left = pos.x + "px";
    popup.el.style.top = pos.y + "px";
    const width = popup.el.offsetWidth;
    const height = popup.el.offsetHeight;
    const visualW = width * scale;
    const visualH = height * scale;
    const layoutLeft = pos.x - 36;
    const layoutTop = pos.y - 80;
    items.push({
      id: popup.id,
      x: layoutLeft + width / 2 - visualW / 2,
      y: layoutTop + height - visualH,
      width: visualW,
      height: visualH,
      anchorX: pos.x,
      anchorY: pos.y,
    });
  }
  // 卡片固定在所属地点上方，不为了避开重叠而移开，也不因为重叠而隐藏，
  // 这样位置始终对应真实地点，转动时也不会因为重新排布而跳动。
  for (const item of items) {
    const popup = activePopups.find((p) => p.id === item.id);
    popup.offset = { dx: 0, dy: 0 };
    popup.el.style.translate = "0px 0px";
  }
}

const raycaster = new THREE.Raycaster();
const pointerDown = { x: 0, y: 0, time: 0 };

canvas.addEventListener("pointerdown", (event) => {
  pointerDown.x = event.clientX;
  pointerDown.y = event.clientY;
  pointerDown.time = performance.now();
});

canvas.addEventListener("pointerup", (event) => {
  const moved = Math.hypot(event.clientX - pointerDown.x, event.clientY - pointerDown.y);
  if (moved > 6 || performance.now() - pointerDown.time > 600) return;
  if (!earth.visible || !dataReady()) return;

  const rect = canvasRect();
  const ndc = new THREE.Vector2(
    ((event.clientX - rect.left) / rect.width) * 2 - 1,
    -((event.clientY - rect.top) / rect.height) * 2 + 1,
  );
  raycaster.setFromCamera(ndc, camera);
  const hit = raycaster.intersectObject(earth, false)[0];
  if (!hit) return;

  const local = earth.worldToLocal(hit.point.clone());
  const { lon, lat } = vectorToLonLat(local.x, local.y, local.z);
  const helpers = { findContainingFeature, findNearestLineFeature, distanceToLineGeometry };
  previousCard = null;
  const result =
    view.mode === "admin"
      ? describeAdmin(geoData, view.provinces, lon, lat, helpers, clock.simulatedTimeMs)
      : describeNature(geoData, view.layers, lon, lat, helpers, clock.simulatedTimeMs);
  // 自然地理里点到海洋或没有标注的陆地时不选中，也不改变当前卡片。
  if (view.mode === "nature" && (!result.feature || result.kind === "海洋" || result.kind === "海")) return;
  lastPlace = { lon, lat, mode: view.mode, provinces: view.provinces };
  showCard(result);
});

/** 已打开的国家卡片上，当地时间跟着当前模拟时间更新。朗读中的卡片只改文字，不重新开始朗读。 */
function refreshOpenPlaceTime() {
  if (!lastPlace || infoCard.hidden || !currentCard || currentCard.detail || !dataReady()) return;
  const pack = pickLangPack(currentCard, "zh");
  if (!(pack.lines || []).some(([label]) => label === "当地时间")) return;
  const helpers = { findContainingFeature, findNearestLineFeature, distanceToLineGeometry };
  const result =
    lastPlace.mode === "admin"
      ? describeAdmin(geoData, lastPlace.provinces, lastPlace.lon, lastPlace.lat, helpers, clock.simulatedTimeMs)
      : describeNature(geoData, view.layers, lastPlace.lon, lastPlace.lat, helpers, clock.simulatedTimeMs);
  currentCard = result;
  applyCardLanguage(currentLang);
}

let lastNow = performance.now();

let cachedCanvasRect = null;
function canvasRect() {
  if (!cachedCanvasRect) cachedCanvasRect = canvas.getBoundingClientRect();
  return cachedCanvasRect;
}

function frame(now) {
  cachedCanvasRect = null;
  const realDeltaMs = now - lastNow;
  lastNow = now;

  tickClock(clock, realDeltaMs);
  earth.rotation.y = earthRotationY(clock);
  tiltGroup.rotation.z = view.axisTilt ? (-AXIS_TILT_DEG * Math.PI) / 180 : 0;
  tiltGroup.updateMatrixWorld(true);
  // 第三版在地轴竖直时用 sunWorldDirection。倾斜后改用地球局部直射方向转到世界坐标，晨昏线仍跟模拟时间走。
  if (view.axisTilt) {
    const local = subsolarLocalDirection(clock.simulatedTimeMs);
    const world = earth.localToWorld(new THREE.Vector3(local.x, local.y, local.z)).normalize();
    sunDirection.set(world.x, world.y, world.z);
  } else {
    const sun = sunWorldDirection(clock.simulatedTimeMs, earth.rotation.y);
    sunDirection.set(sun.x, sun.y, sun.z);
  }

  updateFlyTo();
  updateSeasonHud();
  updateMoonHud();
  updateShadowDemo();
  updateCompassLabels();
  updateSubsolarMarker();

  controls.update();
  layoutMarkers();
  layoutGlobeLabels();
  layoutGraticuleLabels();
  updateRotationPopups();
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

function startEarth(texture) {
  texture.colorSpace = THREE.SRGBColorSpace;
  earth.material.map = texture;
  earth.material.needsUpdate = true;
  earth.visible = true;
  loadingText.classList.add("is-hidden");
  lastNow = performance.now();
  requestAnimationFrame(frame);
}

layoutCamera();
renderControls();
renderer.render(scene, camera);

new THREE.TextureLoader().load(
  "/earth.jpg",
  (texture) => {
    startEarth(texture);
  },
  undefined,
  () => {
    loadingText.textContent = "地球贴图加载失败";
  },
);


/** 选中黄框挂在地球上，线宽按屏幕像素计算，放大后仍大约 1 像素。 */
const selectionOutlineGroup = new THREE.Group();
earth.add(selectionOutlineGroup);
const selectionOutlineMaterial = new LineMaterial({
  color: 0xfff078,
  linewidth: SELECTION_OUTLINE_PX * renderer.getPixelRatio(),
  transparent: true,
  opacity: 0.98,
  depthTest: true,
});
selectionOutlineMaterial.resolution.set(window.innerWidth * renderer.getPixelRatio(), window.innerHeight * renderer.getPixelRatio());

function updateSelectionOutlineResolution() {
  const ratio = renderer.getPixelRatio();
  selectionOutlineMaterial.linewidth = SELECTION_OUTLINE_PX * ratio;
  selectionOutlineMaterial.resolution.set(window.innerWidth * ratio, window.innerHeight * ratio);
}

function clearSelectionOutline() {
  for (const child of [...selectionOutlineGroup.children]) {
    selectionOutlineGroup.remove(child);
    child.geometry.dispose();
  }
}

/** 按当前选中的要素重画 1 像素黄框。国家、省州、山脉、平原、高原、盆地、沙漠、森林、河流和道路都用这一条线。 */
function rebuildSelectionOutline() {
  clearSelectionOutline();
  const geometry = view.selection?.geometry;
  if (!geometry) return;
  updateSelectionOutlineResolution();
  for (const path of selectionOutlinePaths(geometry)) {
    const positions = [];
    for (const [lon, lat] of path) {
      const point = lonLatToVector(lon, lat, 1.014);
      positions.push(point.x, point.y, point.z);
    }
    if (positions.length < 6) continue;
    const lineGeometry = new LineGeometry();
    lineGeometry.setPositions(positions);
    const line = new Line2(lineGeometry, selectionOutlineMaterial);
    line.computeLineDistances();
    selectionOutlineGroup.add(line);
  }
}

/** 经纬网、地轴、影子杆、直射点和方向标记，都挂在地球上，跟着自转。 */
const graticuleGroup = new THREE.Group();
graticuleGroup.visible = false;
earth.add(graticuleGroup);
const axisLine = new THREE.Line(
  new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, -1.45, 0), new THREE.Vector3(0, 1.45, 0)]),
  new THREE.LineBasicMaterial({ color: 0xffe08a }),
);
axisLine.visible = false;
earth.add(axisLine);
const shadowGroup = new THREE.Group();
shadowGroup.visible = false;
earth.add(shadowGroup);
const gnomon = new THREE.Mesh(
  new THREE.CylinderGeometry(0.008, 0.008, 0.16, 8),
  new THREE.MeshBasicMaterial({ color: 0xf4f7fb }),
);
shadowGroup.add(gnomon);
const shadowMesh = new THREE.Mesh(
  new THREE.CylinderGeometry(0.006, 0.006, 1, 8),
  new THREE.MeshBasicMaterial({ color: 0x1a1a1a }),
);
shadowGroup.add(shadowMesh);
const subsolarMarker = new THREE.Mesh(
  new THREE.SphereGeometry(0.025, 12, 12),
  new THREE.MeshBasicMaterial({ color: 0xffd35a }),
);
subsolarMarker.visible = false;
earth.add(subsolarMarker);
const moonMesh = new THREE.Mesh(
  new THREE.SphereGeometry(0.12, 24, 24),
  new THREE.MeshBasicMaterial({ color: 0xd9dde3 }),
);
moonMesh.visible = false;
scene.add(moonMesh);

const compassLayer = document.createElement("div");
compassLayer.className = "globe-labels";
compassLayer.id = "compass-labels";
document.body.append(compassLayer);

function lineFromPoints(points, color, opacity = 0.7) {
  const geometry = new THREE.BufferGeometry().setFromPoints(points.map((p) => new THREE.Vector3(p.x, p.y, p.z)));
  return new THREE.Line(geometry, new THREE.LineBasicMaterial({ color, transparent: true, opacity }));
}

function buildGraticule() {
  graticuleGroup.clear();
  // 经纬网用很淡的灰白色，尽量不抢地图内容。
  for (const lat of regularParallelLats()) {
    graticuleGroup.add(lineFromPoints(parallelPoints(lat), 0xc5ced6, 0.16));
  }
  for (const lon of meridianLons()) {
    graticuleGroup.add(lineFromPoints(meridianPoints(lon), 0xc5ced6, 0.16));
  }
  for (const special of SPECIAL_PARALLELS) {
    graticuleGroup.add(lineFromPoints(parallelPoints(special.lat, 1.01), special.color, 0.42));
  }
}
buildGraticule();

const graticuleLabelLayer = document.createElement("div");
graticuleLabelLayer.className = "globe-labels";
graticuleLabelLayer.id = "graticule-labels";
graticuleLabelLayer.hidden = true;
document.body.append(graticuleLabelLayer);

/** 经纬网度数标签固定在地球上的经纬度，跟着地球转动。 */
const graticuleLabelEls = graticuleDegreeLabels().map((label) => {
  const el = document.createElement("span");
  el.className = "graticule-label";
  el.textContent = label.text;
  el.dataset.lon = String(label.lon);
  el.dataset.lat = String(label.lat);
  el.dataset.kind = label.kind;
  graticuleLabelLayer.append(el);
  return el;
});

function layoutGraticuleLabels() {
  graticuleLabelLayer.hidden = !view.graticule;
  if (!view.graticule) return;
  const radius = globeScreenRadius();
  if (radius > 0) {
    const center = globeScreenCenter();
    const rect = graticuleLabelLayer.getBoundingClientRect();
    graticuleLabelLayer.style.clipPath = "circle(" + radius.toFixed(1) + "px at " + (center.x - rect.left).toFixed(1) + "px " + (center.y - rect.top).toFixed(1) + "px)";
  }
  for (const el of graticuleLabelEls) {
    const pos = projectLabelLonLat(Number(el.dataset.lon), Number(el.dataset.lat));
    if (!pos) {
      el.style.display = "none";
      continue;
    }
    el.style.display = "block";
    el.style.left = pos.x + "px";
    el.style.top = pos.y + "px";
  }
}

function setGraticule(on) {
  view.graticule = Boolean(on);
  graticuleToggle.checked = view.graticule;
  graticuleGroup.visible = view.graticule;
  layoutGraticuleLabels();
}

function setSeasons(on) {
  view.seasons = Boolean(on);
  seasonsToggle.checked = view.seasons;
  if (view.seasons) {
    view.axisTilt = true;
    view.showAxis = true;
    view.showSubsolar = true;
  } else {
    // 关掉四季后，只有当前课本演示仍需要地轴时才保持倾斜。
    const demo = topicById(view.textbookTopic)?.demo;
    const keepTilt = Boolean(demo?.tilt || demo?.axis || demo?.seasons);
    view.axisTilt = keepTilt;
    view.showAxis = keepTilt;
    view.showSubsolar = false;
  }
  axisLine.visible = view.showAxis;
  subsolarMarker.visible = view.showSubsolar;
  yearSpeedButton.hidden = !view.seasons;
  seasonHud.hidden = !view.seasons;
  if (view.seasons && clock.speed === "realtime") {
    setSpeed(clock, "day");
    renderControls();
  }
}

let flyAnim = null;
/** 把镜头转到该经纬度，地球暂停，方便看介绍卡片。 */
function flyToLonLat(lon, lat) {
  setPaused(clock, true);
  renderControls();
  const start = camera.position.clone();
  const dist = start.length();
  flyAnim = { lon, lat, start, dist, t0: performance.now(), dur: 900 };
}

function updateFlyTo() {
  if (!flyAnim) return;
  const t = Math.min(1, (performance.now() - flyAnim.t0) / flyAnim.dur);
  const ease = 1 - (1 - t) ** 3;
  const v = lonLatToVector(flyAnim.lon, flyAnim.lat);
  const world = earth.localToWorld(new THREE.Vector3(v.x, v.y, v.z)).normalize();
  const target = world.multiplyScalar(flyAnim.dist);
  camera.position.lerpVectors(flyAnim.start, target, ease);
  camera.lookAt(0, 0, 0);
  controls.update();
  if (t >= 1) flyAnim = null;
}

function updateSeasonHud() {
  if (!view.seasons) return;
  const north = seasonName(clock.simulatedTimeMs, "north");
  const south = seasonName(clock.simulatedTimeMs, "south");
  const lat = subsolarLatitudeDeg(clock.simulatedTimeMs);
  seasonDate.textContent = formatSimDate(clock.simulatedTimeMs);
  seasonText.textContent =
    "北半球" + SEASON_LABEL.zh[north] + " · 南半球" + SEASON_LABEL.zh[south] +
    " · 直射 " + lat.toFixed(1) + "°" +
    " · 北京昼长 " + dayLengthHours(39.9, lat).toFixed(1) + " 小时";
}

function drawMoonPhase(fraction) {
  const ctx = moonCanvas.getContext("2d");
  const w = moonCanvas.width;
  const h = moonCanvas.height;
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = "#1a2230";
  ctx.beginPath();
  ctx.arc(w / 2, h / 2, 40, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#e8edf2";
  ctx.beginPath();
  ctx.arc(w / 2, h / 2, 38, 0, Math.PI * 2);
  ctx.fill();
  // 用椭圆遮罩近似月相：0 新月，0.5 满月。
  const phase = fraction;
  ctx.fillStyle = "#1a2230";
  ctx.beginPath();
  if (phase < 0.5) {
    ctx.arc(w / 2, h / 2, 38, -Math.PI / 2, Math.PI / 2, false);
    ctx.ellipse(w / 2, h / 2, 38 * Math.cos(phase * Math.PI * 2), 38, 0, Math.PI / 2, -Math.PI / 2, true);
  } else {
    ctx.arc(w / 2, h / 2, 38, Math.PI / 2, -Math.PI / 2, false);
    ctx.ellipse(w / 2, h / 2, 38 * Math.cos(phase * Math.PI * 2), 38, 0, -Math.PI / 2, Math.PI / 2, true);
  }
  ctx.fill();
}

function updateMoonHud() {
  moonHud.hidden = !view.showMoon;
  moonMesh.visible = view.showMoon;
  if (!view.showMoon) return;
  const phase = moonPhase(clock.simulatedTimeMs);
  drawMoonPhase(phase.fraction);
  moonLabel.textContent = phase.names.zh;
  const angle = phase.fraction * Math.PI * 2;
  moonMesh.position.set(Math.cos(angle) * 2.2, 0.4, Math.sin(angle) * 2.2);
}

function updateShadowDemo() {
  shadowGroup.visible = view.showShadow;
  if (!view.showShadow) return;
  const lon = 116.4;
  const lat = 39.9;
  const base = lonLatToVector(lon, lat, 1.01);
  const up = new THREE.Vector3(base.x, base.y, base.z).normalize();
  shadowGroup.position.set(base.x, base.y, base.z);
  shadowGroup.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), up);
  const sunLocal = earth.worldToLocal(sunDirection.clone().multiplyScalar(2));
  const sunDir = sunLocal.normalize();
  const sunAmount = up.dot(sunDir);
  const altitude = Math.asin(Math.max(-1, Math.min(1, sunAmount)));
  const length = sunAmount > 0.05 ? Math.min(0.45, 0.16 / Math.tan(altitude)) : 0.45;
  // 影子朝向太阳的反方向，并投影到当地水平面。
  const shadowDir = sunDir.clone().negate();
  shadowDir.addScaledVector(up, -shadowDir.dot(up));
  if (shadowDir.lengthSq() < 1e-6) shadowDir.set(1, 0, 0);
  shadowDir.normalize();
  gnomon.position.set(0, 0.08, 0);
  shadowMesh.scale.set(1, length, 1);
  shadowMesh.position.copy(shadowDir.clone().multiplyScalar(length / 2));
  shadowMesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), shadowDir);
}

const COMPASS_POINTS = [
  { lon: 0, lat: 90, text: "北" },
  { lon: 0, lat: -90, text: "南" },
  { lon: 90, lat: 0, text: "东" },
  { lon: -90, lat: 0, text: "西" },
];
function updateCompassLabels() {
  compassLayer.replaceChildren();
  if (!view.showCompass) return;
  for (const p of COMPASS_POINTS) {
    const pos = projectLabelLonLat(p.lon, p.lat === 90 ? 80 : p.lat === -90 ? -80 : p.lat);
    if (!pos) continue;
    const el = document.createElement("span");
    el.className = "globe-label";
    el.textContent = p.text;
    el.style.left = pos.x + "px";
    el.style.top = pos.y + "px";
    el.style.fontSize = "16px";
    el.style.color = "#ffe08a";
    // 方向文字也是地图上的字，不描边。
    el.style.webkitTextStroke = "0px transparent";
    el.style.textShadow = "none";
    compassLayer.append(el);
  }
}

function updateSubsolarMarker() {
  subsolarMarker.visible = view.showSubsolar;
  if (!view.showSubsolar) return;
  const local = subsolarLocalDirection(clock.simulatedTimeMs);
  subsolarMarker.position.set(local.x * 1.03, local.y * 1.03, local.z * 1.03);
}

const TOPIC_ICONS = {
  "earth-sphere": "🌐",
  directions: "🧭",
  shadows: "🌑",
  "rotation-daynight": "🔄",
  axis: "📍",
  "revolution-seasons": "☀️",
  "noon-shadow": "📏",
  "equinox-solstice": "🌗",
  "day-length": "🕒",
  "moon-phases": "🌙",
  "seasons-life": "🍂",
  "continents-oceans": "🗺️",
  "land-ocean": "🌊",
  "terrain-types": "⛰️",
};

function renderTopicList() {
  topicList.replaceChildren();
  for (const topic of TEXTBOOK_TOPICS) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "topic-btn";
    btn.dataset.topic = topic.id;
    const icon = document.createElement("span");
    icon.className = "topic-icon";
    icon.setAttribute("aria-hidden", "true");
    icon.textContent = TOPIC_ICONS[topic.id] || "•";
    const label = document.createElement("span");
    label.textContent = topic.titles.zh;
    btn.append(icon, label);
    btn.addEventListener("click", () => selectTopic(topic.id));
    topicList.append(btn);
  }
}
renderTopicList();

function syncLayerInputs() {
  layerInputs.forEach((input) => {
    input.checked = Boolean(view.layers[input.dataset.layer]);
  });
}

function applyTopicDemo(topic) {
  const demo = topic.demo || {};
  view.textbookTopic = topic.id;
  view.textbookOverlay = demo.overlay || null;
  if (demo.layers) Object.assign(view.layers, demo.layers);
  syncLayerInputs();
  // 换主题时先收起上一个主题的演示物件，再按新主题打开。
  view.showCompass = Boolean(demo.compass);
  view.showShadow = Boolean(demo.shadow);
  view.showMoon = Boolean(demo.moon);
  if (demo.graticule) setGraticule(true);
  if (demo.seasons) setSeasons(true);
  else {
    view.seasons = false;
    seasonsToggle.checked = false;
    yearSpeedButton.hidden = true;
    seasonHud.hidden = true;
    view.showSubsolar = false;
    subsolarMarker.visible = false;
    view.axisTilt = Boolean(demo.tilt || demo.axis);
    view.showAxis = Boolean(demo.axis || demo.tilt);
    axisLine.visible = view.showAxis;
  }
  if (demo.jump) {
    const year = new Date(clock.simulatedTimeMs).getUTCFullYear() || 2026;
    clock.simulatedTimeMs = solarTermDate(year, demo.jump);
  }
  if (demo.speed === "hour") setSpeed(clock, "hour");
  if (demo.speed === "day") setSpeed(clock, "day");
  if (demo.spin) setPaused(clock, false);
  renderControls();
  redrawOverlay();
  if (demo.flyTo) flyToLonLat(demo.flyTo.lon, demo.flyTo.lat);
}

function selectTopic(id) {
  const topic = topicById(id);
  if (!topic) return;
  if (view.mode !== "textbook") setMode("textbook");
  topicList.querySelectorAll(".topic-btn").forEach((btn) => {
    btn.classList.toggle("is-active", btn.dataset.topic === id);
  });
  applyTopicDemo(topic);
  showCard(describeTextbook(id));
}

function runSearch(query) {
  const hits = searchPlaces(searchIndex, query, 8);
  searchResults.replaceChildren();
  if (!hits.length) {
    searchResults.hidden = true;
    return hits;
  }
  searchResults.hidden = false;
  for (const hit of hits) {
    const li = document.createElement("li");
    const btn = document.createElement("button");
    btn.type = "button";
    const kind = document.createElement("span");
    kind.className = "search-kind";
    kind.textContent = KIND_LABEL[hit.kind]?.zh || hit.kind;
    btn.append(kind, document.createTextNode(hit.name));
    btn.addEventListener("click", () => openSearchHit(hit));
    li.append(btn);
    searchResults.append(li);
  }
  return hits;
}

function openSearchHit(hit) {
  searchResults.hidden = true;
  placeSearch.value = hit.name;
  flyToLonLat(hit.lon, hit.lat);
  const helpers = { findContainingFeature, findNearestLineFeature, distanceToLineGeometry };
  previousCard = null;
  if (hit.kind === "country" || hit.kind === "city") {
    if (view.mode !== "admin") setMode("admin");
    lastPlace = { lon: hit.lon, lat: hit.lat, mode: "admin", provinces: view.provinces };
    showCard(describeAdmin(geoData, view.provinces, hit.lon, hit.lat, helpers, clock.simulatedTimeMs));
  } else {
    if (view.mode !== "nature") setMode("nature");
    if (hit.kind === "mountain") view.layers.mountain = true;
    if (hit.kind === "river") view.layers.river = true;
    syncLayerInputs();
    redrawOverlay();
    lastPlace = { lon: hit.lon, lat: hit.lat, mode: "nature", provinces: view.provinces };
    showCard(describeNature(geoData, view.layers, hit.lon, hit.lat, helpers, clock.simulatedTimeMs));
  }
}

placeSearch.addEventListener("input", () => runSearch(placeSearch.value));
placeSearch.addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    const hits = searchPlaces(searchIndex, placeSearch.value, 1);
    if (hits[0]) openSearchHit(hits[0]);
  }
  if (event.key === "Escape") searchResults.hidden = true;
});
document.addEventListener("click", (event) => {
  if (!event.target.closest(".search-box")) searchResults.hidden = true;
});

graticuleToggle.addEventListener("change", () => setGraticule(graticuleToggle.checked));
seasonsToggle.addEventListener("change", () => setSeasons(seasonsToggle.checked));

let quizIndex = 0;
let quizLocked = false;
let quizCorrect = 0;
/** 当前这一题打乱后的选项。答题时按这次的顺序判断对错。 */
let quizShown = null;
function hideQuiz() {
  quizLayer.hidden = true;
  quizLocked = false;
}
function renderQuiz() {
  // 每次出题都打乱四个选项，三种语言一起换位，正确答案不再固定在第一个。
  quizShown = shuffleQuestionOptions(QUIZ_QUESTIONS[quizIndex]);
  const q = quizShown;
  const topic = topicById(q.topicId);
  quizTitle.textContent = topic?.titles.zh || "小测验";
  quizPrompt.textContent = q.prompt.zh;
  quizProgress.textContent = "第 " + (quizIndex + 1) + " / " + QUIZ_QUESTIONS.length + " 题";
  quizFeedback.hidden = true;
  quizResult.hidden = true;
  quizNext.hidden = true;
  quizNext.textContent = isLastQuizQuestion(quizIndex) ? "查看结果" : "下一题";
  quizLocked = false;
  quizOptions.hidden = false;
  quizOptions.replaceChildren();
  q.options.zh.forEach((text, index) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.textContent = formatOptionLabel(index, text);
    btn.addEventListener("click", () => answerQuiz(index));
    quizOptions.append(btn);
  });
}
function showQuizResult() {
  quizOptions.hidden = true;
  quizFeedback.hidden = true;
  quizNext.hidden = true;
  quizPrompt.textContent = "";
  quizTitle.textContent = "测验结果";
  quizProgress.textContent = "共 " + QUIZ_QUESTIONS.length + " 题";
  quizResult.hidden = false;
  quizResult.textContent = quizResultMessage(quizCorrect, QUIZ_QUESTIONS.length);
}
function startQuiz() {
  if (view.mode !== "textbook") setMode("textbook");
  quizIndex = 0;
  quizCorrect = 0;
  quizLayer.hidden = false;
  infoCard.hidden = true;
  renderQuiz();
}
function answerQuiz(index) {
  if (quizLocked) return false;
  // 按打乱后的当前题目判断，而不是题库里原来的下标。
  const q = quizShown || QUIZ_QUESTIONS[quizIndex];
  const ok = isCorrectAnswer(q, index);
  quizLocked = true;
  if (ok) quizCorrect += 1;
  // 保留已选答案：答对用绿框，答错用红框。答错时不标出、也不写出正确答案。
  [...quizOptions.querySelectorAll("button")].forEach((button, optionIndex) => {
    button.disabled = true;
    if (optionIndex === Number(index)) button.classList.add(ok ? "is-correct" : "is-wrong");
  });
  quizFeedback.hidden = false;
  if (ok) {
    quizFeedback.textContent = "答对了！地球正在转到对应的地方。";
    flyToLonLat(q.flyTo.lon, q.flyTo.lat);
    quizNext.hidden = false;
  } else {
    quizFeedback.textContent = "答错了。";
    quizNext.hidden = false;
  }
  return ok;
}
quizStart.addEventListener("click", startQuiz);
quizClose.addEventListener("click", hideQuiz);
quizNext.addEventListener("click", () => {
  // 做完最后一题就显示成绩，不再回到第一题。
  if (isLastQuizQuestion(quizIndex)) {
    showQuizResult();
    return;
  }
  quizIndex += 1;
  renderQuiz();
});

window.__earthDebug = {
  showNature(lon, lat) {
    const helpers = { findContainingFeature, findNearestLineFeature, distanceToLineGeometry };
    const result = describeNature(geoData, view.layers, lon, lat, helpers, clock.simulatedTimeMs);
    lastPlace = { lon, lat, mode: "nature", provinces: view.provinces };
    showCard(result);
    return result.title;
  },
  showAdmin(lon, lat, provinces = false) {
    view.provinces = provinces;
    const helpers = { findContainingFeature, findNearestLineFeature, distanceToLineGeometry };
    const result = describeAdmin(geoData, provinces, lon, lat, helpers, clock.simulatedTimeMs);
    lastPlace = { lon, lat, mode: "admin", provinces };
    showCard(result);
    return result.title;
  },
  project(lon, lat) {
    return projectLonLat(lon, lat);
  },
  setAnimals(on) {
    view.showAnimalDots = Boolean(on);
    animalDotsToggle.checked = view.showAnimalDots;
    refreshMarkers();
  },
  setMode,
  setNaturalCards(on) {
    view.showNaturalCards = Boolean(on);
    naturalCardToggle.classList.toggle("is-active", view.showNaturalCards);
    naturalCardToggle.setAttribute("aria-pressed", String(view.showNaturalCards));
    lastPopupKey = "";
    updateRotationPopups();
  },
  setLandmarkCards(on) {
    view.showLandmarkCards = Boolean(on);
    landmarkCardToggle.classList.toggle("is-active", view.showLandmarkCards);
    landmarkCardToggle.setAttribute("aria-pressed", String(view.showLandmarkCards));
    lastPopupKey = "";
    updateRotationPopups();
  },
  setGraticule,
  setSeasons,
  selectTopic,
  search: runSearch,
  flyToLonLat,
  startQuiz,
  answerQuiz,
  getQuizShown: () => (quizShown ? { answer: quizShown.answer, options: quizShown.options.zh.slice() } : null),
  getView: () => ({ ...view, paused: clock.paused, timeMs: clock.simulatedTimeMs, tilt: tiltGroup.rotation.z }),
};

