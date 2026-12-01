import * as THREE from "./vendor/three.js";
import { WIDTH } from "../src/game.js";
import { createDuelist, loadDuelist } from "./duelist.js";

const SPAN = 17;
const BACKDROP = 0x1a1d24;
const COLORS = [0x4a9be6, 0xff6a3a];

const toWorld = (x) => (x / WIDTH - 0.5) * SPAN;

function addLights(scene) {
  scene.add(new THREE.HemisphereLight(0xe6ecf6, 0x343842, 1.9));
  const key = new THREE.DirectionalLight(0xfff0dc, 3.2);
  key.position.set(-3, 7, 6);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.bias = -0.0006;
  key.shadow.radius = 4;
  Object.assign(key.shadow.camera, { left: -10, right: 10, top: 5, bottom: -5, near: 1, far: 22 });
  const rim = new THREE.DirectionalLight(0xa8ccff, 3);
  rim.position.set(5, 4, -6);
  scene.add(key, rim);
  return key;
}

function addHall(scene) {
  const add = (geometry, material, x, y, z) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.receiveShadow = true;
    scene.add(mesh);
    return mesh;
  };
  const floor = add(new THREE.PlaneGeometry(80, 50), new THREE.MeshStandardMaterial({ color: 0x1b1e25, roughness: 0.9 }), 0, -0.14, 0);
  floor.rotation.x = -Math.PI / 2;

  const piste = new THREE.MeshStandardMaterial({ color: 0x363b46, roughness: 0.6, metalness: 0.25 });
  add(new THREE.RoundedBoxGeometry(SPAN + 2, 0.12, 2.2, 3, 0.03), piste, 0, -0.06, 0);
  const paint = new THREE.MeshStandardMaterial({ color: 0x767d8a, roughness: 0.8 });
  for (let i = 0; i <= 10; i++) add(new THREE.BoxGeometry(i === 5 ? 0.07 : 0.03, 0.008, 2), paint, toWorld(i * 10), 0.003, 0);
  const edge = new THREE.MeshBasicMaterial({ color: 0xff6a3a });
  add(new THREE.BoxGeometry(SPAN + 2, 0.02, 0.02), edge, 0, -0.02, 1.1);

  // The ends of the line, where nobody can step back any further.
  [0, WIDTH].forEach((x, i) => {
    const glow = new THREE.MeshBasicMaterial({ color: COLORS[i] });
    const post = toWorld(x) + (i ? 0.45 : -0.45);
    add(new THREE.BoxGeometry(0.14, 1.15, 0.14), piste, post, 0.5, -1.02);
    add(new THREE.BoxGeometry(0.16, 0.05, 0.16), glow, post, 1.1, -1.02);
    add(new THREE.BoxGeometry(SPAN / 2 + 1, 0.06, 0.06), glow, (i ? 1 : -1) * (SPAN / 4 + 0.5), 3.1, -4.75);
    add(new THREE.BoxGeometry(0.05, 0.01, 2), glow, toWorld(x), 0.006, 0);
  });

  const wall = new THREE.MeshStandardMaterial({ color: 0x23272f, roughness: 0.95 });
  for (let i = -8; i <= 8; i++) add(new THREE.BoxGeometry(1.9, 9, 0.2), wall, i * 2, 4, -5 + (i % 2) * 0.12);
}

// Short spikes that fly out of whoever was hit.
function createSparks(scene) {
  const group = new THREE.Group();
  const material = new THREE.MeshBasicMaterial({ color: 0xffe2b0 });
  const spikes = Array.from({ length: 11 }, (_, i) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.016, 0.016), material);
    mesh.rotation.z = i * 0.571 + (i % 3) * 0.19;
    group.add(mesh);
    return mesh;
  });
  scene.add(group);
  return (x, side, flash) => {
    group.visible = flash < 0.26;
    if (!group.visible) return;
    const done = flash / 0.26;
    group.position.set(x + side * 0.16, 1.28, 0.25);
    spikes.forEach((mesh, i) => {
      const reach = (0.12 + (i % 4) * 0.07) * (0.6 + 2.6 * Math.sqrt(done));
      mesh.position.set(Math.cos(mesh.rotation.z) * reach, Math.sin(mesh.rotation.z) * reach, 0);
      mesh.scale.set((1 - done) * (1 + (i % 3) * 0.5), 1 - done, 1 - done);
    });
  };
}

// One scene drawn several times: each screen of the page poses the same two duelists.
export async function createStage() {
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  renderer.setScissorTest(true);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.25;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(BACKDROP);
  scene.fog = new THREE.Fog(BACKDROP, 9, 20);
  const camera = new THREE.PerspectiveCamera(24, 2, 0.1, 60);
  const key = addLights(scene);
  addHall(scene);

  const source = await loadDuelist(new URL("./models/duelist.glb", import.meta.url).href);
  const duelists = COLORS.map((color) => createDuelist(source, color));
  for (const { root } of duelists) scene.add(root);
  const sparks = duelists.map(() => createSparks(scene));
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const point = new THREE.Vector3();

  const gl = renderer.getContext();
  const pixel = new Uint8Array(4);
  let quality = 1;
  return {
    // Shadows go first. Fewer pixels, which blur the picture, only come after.
    lower() {
      if (key.castShadow) key.castShadow = false;
      else quality = Math.max(0.5, quality - 0.1);
    },
    // A single hiccup should not make the picture worse for good.
    raise() {
      if (quality < 1) quality = Math.min(1, quality + 0.1);
      else key.castShadow = true;
    },
    draw(canvas, { players, motion, time, measuring }) {
      const scale = Math.min(devicePixelRatio, 2) * quality;
      const width = Math.round(canvas.clientWidth * scale);
      const height = Math.round(canvas.clientHeight * scale);
      if (width === 0 || height === 0) return null;
      if (canvas.width !== width || canvas.height !== height) Object.assign(canvas, { width, height });
      const size = renderer.domElement;
      // Only ever grows. Resizing for each screen would cost more than drawing it.
      if (size.width < width || size.height < height) {
        renderer.setSize(Math.max(size.width, width), Math.max(size.height, height), false);
      }
      renderer.setViewport(0, 0, width, height);
      renderer.setScissor(0, 0, width, height);

      // Frames both duelists, and opens up when they walk apart.
      const [left, right] = players.map((player) => toWorld(player.x));
      const spread = Math.abs(left - right) + 2.5;
      const middle = (left + right) / 2;
      camera.aspect = width / height;
      const distance = Math.max(6.2, (spread * 2.35) / camera.aspect);
      const hit = Math.min(...motion.map(({ flash }) => flash));
      const shake = calm || hit > 0.22 ? 0 : (0.22 - hit) * 0.28;
      camera.position.set(middle + Math.sin(hit * 110) * shake, 1.05 + distance * 0.1 + Math.cos(hit * 90) * shake, distance);
      camera.lookAt(middle, 1.14, 0);
      camera.updateProjectionMatrix();

      const apart = players.some(({ hp }) => hp === 0) ? Infinity : right - left;
      duelists.forEach(({ pose }, i) => {
        pose({ ...motion[i], time: time + i * 1.3, x: toWorld(players[i].x), hp: players[i].hp, facing: i === 0 ? 1 : -1, distance: apart });
        sparks[i](toWorld(players[i].x), i === 0 ? 1 : -1, motion[i].flash);
      });
      const start = performance.now();
      renderer.render(scene, camera);
      // Reading a pixel waits for the graphics card to finish.
      if (measuring) gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
      const cost = performance.now() - start;
      canvas.getContext("2d").drawImage(size, 0, size.height - height, width, height, 0, 0, width, height);
      // Where each duelist is across the picture, from 0 to 1.
      return { cost, at: [left, right].map((x) => point.set(x, 1.2, 0).project(camera).x / 2 + 0.5) };
    },
  };
}
