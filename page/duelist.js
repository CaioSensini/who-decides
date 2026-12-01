import * as THREE from "./vendor/three.js";

const HEIGHT = 1.85;
const FLASH_TIME = 0.3;
const BLADE = 1.005;
const CHEST = 0.16;

// Limb directions, with the duelist facing +x and its right side on +z.
// Each limb has a direction on guard, winding up and at full lunge.
const STANCE = [
  ["Spine", "Spine1", [0.08, 1, 0], [-0.02, 1, 0], [0.3, 1, 0]],
  ["Spine1", "Spine2", [0.1, 1, 0], [0, 1, 0], [0.36, 1, 0]],
  ["Neck", "Head", [0.14, 1, 0], [0.12, 1, 0], [0.26, 1, 0]],
  ["Head", "HeadTop_End", [0.05, 1, 0], [0.08, 1, 0], [0.02, 1, 0]],
  ["RightArm", "RightForeArm", [0.42, -0.86, 0.26], [0.08, -0.95, 0.35], [1, -0.04, 0.06]],
  ["RightForeArm", "RightHand", [0.92, 0.3, -0.08], [0.9, 0.5, -0.1], [1, 0.04, 0]],
  ["RightHand", "RightHandMiddle1", [1, 0.2, 0], [1, 0.3, 0], [1, 0.02, 0]],
  ["LeftArm", "LeftForeArm", [-0.66, -0.3, -0.6], [-0.6, -0.15, -0.7], [-0.82, -0.42, -0.3]],
  ["LeftForeArm", "LeftHand", [-0.2, 0.96, -0.1], [-0.05, 1, 0], [-0.94, -0.22, -0.16]],
  ["LeftHand", "LeftHandMiddle1", [0.55, 0.7, 0.1], [0.6, 0.6, 0.1], [-0.95, -0.1, 0]],
  ["RightUpLeg", "RightLeg", [0.56, -0.82, 0.1], [0.5, -0.86, 0.1], [0.9, -0.44, 0.06]],
  ["RightLeg", "RightFoot", [-0.2, -0.98, 0], [-0.3, -0.95, 0], [0.06, -1, 0]],
  ["RightFoot", "RightToeBase", [0.86, -0.5, 0.04], [0.86, -0.5, 0.04], [0.86, -0.5, 0.04]],
  ["LeftUpLeg", "LeftLeg", [-0.02, -0.95, -0.32], [0.1, -0.95, -0.34], [-0.62, -0.76, -0.2]],
  ["LeftLeg", "LeftFoot", [-0.56, -0.82, -0.06], [-0.66, -0.74, -0.06], [-0.76, -0.65, -0.06]],
  ["LeftFoot", "LeftToeBase", [0.5, -0.5, -0.7], [0.5, -0.5, -0.7], [0.5, -0.5, -0.7]],
];

// How the limbs rest once the duelist has fallen on its back.
const FALLEN = {
  Spine: [0.04, 1, 0],
  Spine1: [0, 1, 0],
  Neck: [-0.06, 1, 0],
  Head: [0, 1, 0.1],
  RightArm: [-0.12, -0.5, 0.85],
  RightForeArm: [-0.08, -0.3, 0.95],
  RightHand: [-0.1, -0.2, 0.95],
  LeftArm: [-0.12, -0.6, -0.8],
  LeftForeArm: [-0.1, 0.2, -0.95],
  LeftHand: [-0.1, 0.2, -0.95],
  RightUpLeg: [0.3, -0.95, 0.2],
  RightLeg: [-0.3, -0.95, 0.1],
  RightFoot: [0.75, -0.6, 0.25],
  LeftUpLeg: [0, -1, -0.2],
  LeftLeg: [-0.06, -1, -0.12],
  LeftFoot: [0.7, -0.6, -0.4],
};

// The sword hand closes around the grip.
const GRIP = ["Index", "Middle", "Ring", "Pinky"].flatMap((finger) => [
  [`RightHand${finger}1`, `RightHand${finger}2`, [0.75, -0.65, 0]],
  [`RightHand${finger}2`, `RightHand${finger}3`, [-0.25, -0.9, -0.3]],
  [`RightHand${finger}3`, `RightHand${finger}4`, [-0.85, -0.1, -0.4]],
]);

const FORWARD = new THREE.Vector3(1, 0, 0);
const UP = new THREE.Vector3(0, 1, 0);
const a = new THREE.Vector3();
const b = new THREE.Vector3();
const turn = new THREE.Quaternion();
const parentTurn = new THREE.Quaternion();

const vector = (xyz) => new THREE.Vector3(...xyz).normalize();
const smooth = (t) => t * t * (3 - 2 * t);
const between = (t, start, end) => smooth(Math.min(1, Math.max(0, (t - start) / (end - start))));

export async function loadDuelist(url) {
  const { scene } = await new THREE.GLTFLoader().loadAsync(url);
  return scene;
}

function createSword() {
  const steel = new THREE.MeshStandardMaterial({ color: 0xf3f6fa, roughness: 0.22, metalness: 0.55, emissive: 0x3a4048 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x1d2026, roughness: 0.45, metalness: 0.6 });
  const part = (geometry, material, y) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.y = y;
    mesh.castShadow = true;
    return mesh;
  };
  const sword = new THREE.Group();
  sword.add(
    part(new THREE.CylinderGeometry(0.004, 0.011, 0.92, 8), steel, 0.54),
    part(new THREE.SphereGeometry(0.011, 10, 8), steel, 1),
    part(new THREE.CylinderGeometry(0.078, 0.03, 0.05, 28), steel, 0.065),
    part(new THREE.CylinderGeometry(0.014, 0.016, 0.17, 10), dark, -0.03),
    part(new THREE.SphereGeometry(0.024, 12, 10), dark, -0.12),
  );
  return sword;
}

export function createDuelist(source, color) {
  const model = THREE.cloneSkinned(source);
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  body.add(model);

  const bones = {};
  let material;
  model.traverse((node) => {
    if (node.isBone) bones[node.name.replace(/^mixamorig:?/, "")] = node;
    if (!node.isMesh) return;
    material = node.material = node.material.clone();
    material.color.set(color);
    material.roughness = 0.5;
    node.castShadow = true;
    node.receiveShadow = true;
    node.frustumCulled = false;
  });

  const size = new THREE.Box3().setFromObject(model);
  model.scale.setScalar(HEIGHT / (size.max.y - size.min.y));
  model.updateMatrixWorld(true);
  const toe = bones.RightToeBase.getWorldPosition(b).sub(bones.RightFoot.getWorldPosition(a)).setY(0).normalize();
  model.quaternion.premultiply(turn.setFromUnitVectors(toe, FORWARD));
  root.updateMatrixWorld(true);

  // Where each bone points and how it is turned before any pose.
  const measure = ([name, child, ...directions]) => {
    const bone = bones[name];
    const direction = bones[child].getWorldPosition(new THREE.Vector3()).sub(bone.getWorldPosition(a)).normalize();
    return { name, bone, direction, rest: bone.getWorldQuaternion(new THREE.Quaternion()), directions: directions.map(vector), fallen: vector(FALLEN[name] ?? directions[0]) };
  };
  const limbs = STANCE.map(measure);
  const fingers = GRIP.map(measure);
  const ankle = bones.RightFoot.getWorldPosition(a).y;

  const sword = createSword();
  body.add(sword);

  const point = (limb, direction) => {
    turn.setFromUnitVectors(limb.direction, direction).multiply(limb.rest);
    limb.bone.parent.getWorldQuaternion(parentTurn).invert();
    limb.bone.quaternion.copy(parentTurn.multiply(turn));
    limb.bone.updateWorldMatrix(false, true);
  };

  // `distance` is how far the other duelist is, or Infinity when there is nobody standing.
  function pose({ x, hp, facing, walk, time, swing, flash, fall, distance }) {
    const alive = hp > 0;
    root.position.set(x, 0, 0);
    root.rotation.y = 0;
    body.rotation.set(0, 0, 0);
    body.position.set(0, 0, 0);
    root.updateMatrixWorld(true);

    const down = alive ? 0 : between(fall, 0, 0.75);

    // Winds up, thrusts fast and comes back slowly. The sword is out while the lunge can hit,
    // from 0.25 to 0.4 seconds. Up close the lunge is shorter.
    const windup = alive ? between(swing, 0, 0.12) * (1 - between(swing, 0.14, 0.22)) : 0;
    const thrust = alive ? between(swing, 0.15, 0.25) * (1 - between(swing, 0.4, 0.68)) : 0;
    const stretch = thrust * Math.min(1, Math.max(0.3, (distance - 0.95) / 1.05));
    const breath = Math.sin(time * 2.1) * 0.022;
    const stride = Math.sin(walk * 0.9) * 0.24 * (1 - thrust);
    const recoil = alive ? Math.max(0, 1 - flash / FLASH_TIME) ** 2 : 0;

    for (const limb of limbs) {
      const [guard, wind, lunge] = limb.directions;
      b.copy(guard).multiplyScalar(1 - Math.max(windup, stretch)).addScaledVector(wind, windup * (1 - stretch)).addScaledVector(lunge, stretch);
      if (limb.name === "Spine" || limb.name === "Spine1") b.x += breath - recoil * 0.28;
      if (limb.name === "Neck") b.x -= recoil * 0.3;
      if (limb.name === "RightForeArm") b.y += breath * 2 + recoil * 0.3;
      if (limb.name === "LeftForeArm") b.x += breath * 2;
      if (limb.name === "RightUpLeg") b.x += stride - breath;
      if (limb.name === "LeftUpLeg") b.x -= stride - breath;
      point(limb, b.normalize().lerp(limb.fallen, down).normalize());
    }
    for (const finger of fingers) point(finger, finger.directions[0]);

    // The lower foot always touches the floor.
    const right = bones.RightFoot.getWorldPosition(a).y;
    const left = bones.LeftFoot.getWorldPosition(b).y;
    body.position.y = ankle - Math.min(right, left);
    body.position.x = stretch * 0.2 - windup * 0.05 - recoil * 0.08;

    body.rotation.z = down * (Math.PI / 2 - 0.04);
    body.position.x += down * 0.4;
    body.position.y += down * (0.13 - body.position.y);
    root.updateMatrixWorld(true);

    const hand = bones.RightHand.getWorldPosition(a).lerp(bones.RightHandMiddle1.getWorldPosition(b), 0.6);
    const handX = hand.x;
    sword.position.copy(body.worldToLocal(hand));
    b.set(1, 0.36 + breath * 2 + windup * 0.12 - thrust * 0.34 + recoil * 0.2, -0.05).normalize();
    // The blade never goes through the other duelist: on guard it is raised, and in a lunge
    // it stops at the chest, as a foil that bends.
    const room = Math.max(0.12, distance - CHEST - (handX - x));
    const raised = b.x * BLADE > room ? Math.min(b.x, room / BLADE) : b.x;
    const level = b.x + (raised - b.x) * (1 - thrust);
    b.set(level, Math.sqrt(Math.max(0, 1 - level * level)) * Math.sign(b.y || 1), b.z).normalize();
    const length = Math.min(1, Math.max(0.35, (room + 0.05) / (b.x * BLADE)));
    sword.scale.y = alive ? length : 1;
    b.lerp(a.set(-0.06, 0.75, 0.65), down).normalize();
    sword.quaternion.setFromUnitVectors(UP, b);

    root.rotation.y = facing > 0 ? 0 : Math.PI;
    material.emissive.setScalar(recoil * 0.55);
  }

  return { root, pose };
}
