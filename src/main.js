import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import {
  SPEED_PRESETS,
  createClock,
  tickClock,
  setPaused,
  setSpeed,
  earthRotationY,
} from "./clock.js";
import { sunWorldDirection } from "./sun.js";
import { vectorToLonLat, findContainingFeature, findNearestLineFeature, distanceToLineGeometry } from "./geo.js";
import { drawOverlay, OVERLAY_WIDTH, OVERLAY_HEIGHT } from "./overlay.js";
import { describeNature, describeAdmin } from "./info.js";

// 画布和界面节点
const canvas = document.querySelector("#earth-canvas");
const pauseButton = document.querySelector("#pause-button");
const statusText = document.querySelector("#status-text");
const loadingText = document.querySelector("#loading-text");
const speedButtons = document.querySelectorAll("[data-speed]");

// 唯一的时钟状态。地球转角和晨昏线都从这里的模拟时间算出来。
// 从当前真实时间开始，这样晨昏线对应当前时刻。
const clock = createClock(Date.now());

// 场景、相机、渲染器
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x071018);

const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 100);

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;

// 拖动旋转视角，滚轮或双指缩放。地球自己的自转不走 OrbitControls。
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.enablePan = false;
controls.rotateSpeed = 0.7;

// 晨昏线：按模拟时间算出太阳方向，再在着色器里区分白天和黑夜。
const sunDirection = new THREE.Vector3(0, 0, 1);
/** 给材质加上按太阳方向区分白天和黑夜的着色。黑夜保留一部分亮度，方便看清地表。 */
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

// 贴图地球。贴图完成前先隐藏，避免出现黑色空球。
const earth = new THREE.Mesh(
  new THREE.SphereGeometry(1, 96, 96),
  earthMaterial,
);
earth.visible = false;
scene.add(earth);

// 少量星点，只做背景，不参与交互
scene.add(createStarfield());

// 记录上一次“刚好装下地球”的距离，窗口变化时按比例保留用户缩放
let lastFitDistance = 0;

/** 按当前画面比例，算出能完整看见地球的相机距离 */
function distanceToFitEarth() {
  const radius = 1;
  const padding = 1.38;
  const aspect = camera.aspect;
  const vFov = THREE.MathUtils.degToRad(camera.fov);
  const fitHeightDistance = (radius * padding) / Math.tan(vFov / 2);
  const hFov = 2 * Math.atan(Math.tan(vFov / 2) * aspect);
  const fitWidthDistance = (radius * padding) / Math.tan(hFov / 2);
  return Math.max(fitHeightDistance, fitWidthDistance);
}

/** 让地球完整落在标题和控制条之间，窄屏也不会被左右裁切 */
function layoutCamera() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);

  const fitDistance = distanceToFitEarth();
  if (lastFitDistance === 0) {
    camera.position.set(0, 0.28, fitDistance);
  } else {
    camera.position.setLength(camera.position.length() * (fitDistance / lastFitDistance));
  }
  lastFitDistance = fitDistance;
  controls.minDistance = fitDistance * 0.45;
  controls.maxDistance = fitDistance * 2.4;
  controls.update();
}

/** 刷新速度按钮、暂停按钮和状态文字 */
function renderControls() {
  const preset = SPEED_PRESETS[clock.speed];
  speedButtons.forEach((button) => {
    button.classList.toggle("is-active", button.dataset.speed === clock.speed);
  });
  pauseButton.textContent = clock.paused ? "继续" : "暂停";
  pauseButton.classList.toggle("is-paused", clock.paused);
  statusText.textContent = `${preset.label} · ${clock.paused ? "已暂停" : "运行中"}`;
}

speedButtons.forEach((button) => {
  button.addEventListener("click", () => {
    setSpeed(clock, button.dataset.speed);
    renderControls();
  });
});

pauseButton.addEventListener("click", () => {
  setPaused(clock, !clock.paused);
  renderControls();
});

window.addEventListener("resize", layoutCamera);

/** 生成稀疏星空 */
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

// 第二版：自然地理 / 行政区域，图层覆盖在地球外面一层，跟着地球一起转。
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
  layers: { mountain: true, plateau: true, river: true, plain: false, forest: false, road: false },
  provinces: false,
  selection: null,
};
const geoData = {};

const modeButtons = document.querySelectorAll("[data-mode]");
const layerInputs = document.querySelectorAll("[data-layer]");
const provinceToggle = document.querySelector("#province-toggle");
const natureLayers = document.querySelector("#nature-layers");
const adminLayers = document.querySelector("#admin-layers");
const layerStatus = document.querySelector("#layer-status");
const infoCard = document.querySelector("#info-card");
const infoKind = document.querySelector("#info-kind");
const infoTitle = document.querySelector("#info-title");
const infoLines = document.querySelector("#info-lines");
const infoText = document.querySelector("#info-text");
const infoFlag = document.querySelector("#info-flag");
const infoIntro = document.querySelector("#info-intro");
const infoIntroBlock = document.querySelector("#info-intro-block");
const infoClose = document.querySelector("#info-close");

function dataReady() {
  return Boolean(geoData.countries && geoData.regions);
}

function redrawOverlay() {
  if (!dataReady()) return;
  drawOverlay(overlayContext, geoData, view);
  overlayTexture.needsUpdate = true;
}

function hideCard() {
  infoCard.hidden = true;
  view.selection = null;
  redrawOverlay();
}

function showCard(result) {
  infoKind.textContent = result.kind;
  infoTitle.textContent = result.title;
  if (result.flag) {
    infoFlag.src = result.flag;
    infoFlag.alt = result.flagAlt || "";
    infoFlag.hidden = false;
  } else {
    infoFlag.removeAttribute("src");
    infoFlag.alt = "";
    infoFlag.hidden = true;
  }
  if (result.intro) {
    infoIntro.textContent = result.intro;
    infoIntroBlock.hidden = false;
  } else {
    infoIntro.textContent = "";
    infoIntroBlock.hidden = true;
  }
  infoLines.replaceChildren();
  for (const [label, value] of result.lines) {
    const dt = document.createElement("dt");
    dt.textContent = label;
    const dd = document.createElement("dd");
    dd.textContent = value;
    infoLines.append(dt, dd);
  }
  infoText.textContent = result.text;
  infoCard.hidden = false;
  view.selection = result.feature
    ? { geometry: result.feature.geometry }
    : { marker: result.marker };
  redrawOverlay();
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
  hideCard();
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

provinceToggle.addEventListener("change", () => {
  view.provinces = provinceToggle.checked;
  hideCard();
});

infoClose.addEventListener("click", hideCard);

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
    intros: "/data/intros.json",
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
    layerStatus.textContent = "点一个地点，右侧显示介绍。";
    redrawOverlay();
  } else {
    layerStatus.textContent = "地理数据加载失败";
  }
}

loadGeoData();

// 点击和拖动要分开：按下后移动很少才算点击。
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

  const rect = canvas.getBoundingClientRect();
  const ndc = new THREE.Vector2(
    ((event.clientX - rect.left) / rect.width) * 2 - 1,
    -((event.clientY - rect.top) / rect.height) * 2 + 1,
  );
  raycaster.setFromCamera(ndc, camera);
  const hit = raycaster.intersectObject(earth, false)[0];
  if (!hit) return;

  // 交点转回地球自身坐标，再换成经纬度
  const local = earth.worldToLocal(hit.point.clone());
  const { lon, lat } = vectorToLonLat(local.x, local.y, local.z);
  const helpers = { findContainingFeature, findNearestLineFeature, distanceToLineGeometry };
  const result =
    view.mode === "admin"
      ? describeAdmin(geoData, view.provinces, lon, lat, helpers)
      : describeNature(geoData, view.layers, lon, lat, helpers);
  showCard(result);
});

let lastNow = performance.now();

function frame(now) {
  const realDeltaMs = now - lastNow;
  lastNow = now;

  // 先推进时钟，再用模拟时间算出地球朝向
  tickClock(clock, realDeltaMs);
  earth.rotation.y = earthRotationY(clock);
  const sun = sunWorldDirection(clock.simulatedTimeMs, earth.rotation.y);
  sunDirection.set(sun.x, sun.y, sun.z);

  controls.update();
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

/** 贴图就绪后再显示地球，并开始动画 */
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
