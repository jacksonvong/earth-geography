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

// 画布和界面节点
const canvas = document.querySelector("#earth-canvas");
const pauseButton = document.querySelector("#pause-button");
const statusText = document.querySelector("#status-text");
const loadingText = document.querySelector("#loading-text");
const speedButtons = document.querySelectorAll("[data-speed]");

// 唯一的时钟状态。地球转角每帧都从这里算出来。
// 从 0 开始，默认先看到贴图中央附近的陆地。
const clock = createClock(0);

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

// 光照：让球面有明暗，看起来是立体地球
const ambient = new THREE.AmbientLight(0xffffff, 0.95);
scene.add(ambient);
const sun = new THREE.DirectionalLight(0xffffff, 1.15);
// 灯光放在相机一侧，让正面大陆清楚可见。第一版不做昼夜分界。
sun.position.set(1.2, 1.4, 5);
scene.add(sun);

// 贴图地球。贴图完成前先隐藏，避免出现黑色空球。
const earth = new THREE.Mesh(
  new THREE.SphereGeometry(1, 64, 64),
  new THREE.MeshPhongMaterial({
    color: 0xffffff,
    shininess: 8,
  }),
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

let lastNow = performance.now();

function frame(now) {
  const realDeltaMs = now - lastNow;
  lastNow = now;

  // 先推进时钟，再用模拟时间算出地球朝向
  tickClock(clock, realDeltaMs);
  earth.rotation.y = earthRotationY(clock);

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
