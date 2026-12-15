import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const tau = Math.PI * 2;
const sphere = new THREE.SphereGeometry(1, 24, 16);
const snow = 0xf6faff;
const gold = 0xffb11a;
const red = 0xed163b;
const ink = 0x261329;

function add(parent, object, x = 0, y = 0, z = 0) {
  parent.add(object);
  object.position.set(x, y, z);
  return object;
}

const finishes = new Map();
function paint(color) {
  if (!finishes.has(color)) finishes.set(color, new THREE.MeshStandardMaterial({ color, roughness: 0.47 }));
  return finishes.get(color);
}

function ball(parent, color, x, y, z, r, h = r, d = r) {
  const item = add(parent, new THREE.Mesh(sphere, paint(color)), x, y, z);
  item.scale.set(r, h, d);
  return item;
}

function tube(parent, color, points, size) {
  const path = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  return add(
    parent,
    new THREE.Mesh(new THREE.TubeGeometry(path, Math.max(20, points.length * 2), size, 8), paint(color)),
  );
}

function glowMap() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const mask = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  mask.addColorStop(0, 'white');
  mask.addColorStop(0.28, 'rgba(255,255,255,.48)');
  mask.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = mask;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(canvas);
}

function shadow(parent, map, x, z, w, h) {
  const material = new THREE.MeshBasicMaterial({
    map,
    color: 0x29599e,
    transparent: true,
    depthWrite: false,
    opacity: 0.64,
  });
  const shape = add(parent, new THREE.Mesh(new THREE.PlaneGeometry(w, h), material), x, -0.045, z);
  shape.rotation.x = -Math.PI / 2;
}

function present(parent, x, z, angle, size, color, ribbon) {
  const gift = add(parent, new THREE.Group(), x, size * 0.5, z);
  gift.rotation.y = angle;
  gift.scale.setScalar(size);
  function box(c, w, h, d, y = 0) {
    add(gift, new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, 0.045), paint(c)), 0, y);
  }
  box(color, 1, 0.94, 1);
  box(color, 1.06, 0.29, 1.06, 0.37);
  box(ribbon, 0.2, 1, 1.075, 0.025);
  box(ribbon, 1.075, 1.005, 0.2, 0.025);
  for (const i of [-1, 1]) {
    tube(
      gift,
      ribbon,
      [
        [0, 0.54, 0],
        [i * 0.27, 0.82, 0],
        [i * 0.41, 0.64, 0.03],
        [0, 0.55, 0],
      ],
      0.063,
    );
  }
  ball(gift, ribbon, 0, 0.6, 0, 0.13);
}

function snowman(parent, map) {
  // Keep both arms outside the path swept by the lowest ornaments.
  const man = add(parent, new THREE.Group(), -2.79, 0, 2.04);
  man.rotation.y = 0.29;
  man.scale.setScalar(0.94);
  shadow(parent, map, man.position.x, man.position.z, 1.55, 2.4);
  ball(man, snow, 0, 0.48, 0, 0.57, 0.53, 0.54);
  ball(man, snow, 0, 1.24, 0, 0.49, 0.46, 0.47);
  for (const side of [-1, 1]) {
    ball(man, ink, side * 0.175, 1.29, 0.43, 0.047, 0.062, 0.047);
    ball(man, 0xff8890, side * 0.28, 1.19, 0.38, 0.076, 0.043, 0.026).rotation.y = side * 0.6;
    const waving = side === -1;
    tube(
      man,
      0x813926,
      [
        [0.4 * side, 0.57, 0],
        [0.62 * side, 0.76, 0],
        waving ? [-0.66, 1.03, 0] : [0.8, 0.93, 0],
      ],
      0.032,
    );
    tube(
      man,
      0x813926,
      [
        waving ? [-0.64, 0.83, 0] : [0.69, 0.83, 0],
        waving ? [-0.75, 0.93, 0] : [0.84, 0.83, 0],
      ],
      0.028,
    );
  }
  tube(
    man,
    ink,
    [
      [-0.09, 1.135, 0.454],
      [0, 1.1, 0.455],
      [0.09, 1.135, 0.454],
    ],
    0.015,
  );
  const nose = add(
    man,
    new THREE.Mesh(new THREE.ConeGeometry(0.072, 0.27, 18), paint(0xff6a0c)),
    0,
    1.217,
    0.56,
  );
  nose.rotation.x = Math.PI * 0.49;
  for (const y of [0.38, 0.6]) ball(man, ink, 0, y, 0.533, 0.05);
  ball(man, red, 0, 0.884, 0, 0.483, 0.137, 0.474);
  ball(man, red, -0.28, 0.677, 0.409, 0.105, 0.306, 0.085).rotation.z = -0.26;
  ball(man, snow, -0.328, 0.507, 0.419, 0.1, 0.035, 0.081).rotation.z = -0.26;
  const hat = add(man, new THREE.Group(), 0, 1.55, 0);
  hat.rotation.z = 0.15;
  ball(hat, red, 0, 0.095, 0, 0.457, 0.428, 0.459);
  ball(hat, snow, 0, 0, 0, 0.523, 0.118, 0.514);
  ball(hat, snow, 0, 0.587, 0, 0.158);
  for (let i = -3; i <= 3; i++)
    ball(hat, 0xff5261, i * 0.109, 0.223, Math.sqrt(0.18 - (i * 0.109) ** 2), 0.02, 0.04, 0.025);
  return man;
}

// Each skirt is a surface of revolution with rounded scallops and a shaded underside.
const layers = [
  { y: 0.8, radius: 2.08, color: 0x00865c, lobes: 12 },
  { y: 1.72, radius: 1.73, color: 0x019861, lobes: 11 },
  { y: 2.62, radius: 1.39, color: 0x00a36a, lobes: 9 },
  { y: 3.51, radius: 1.04, color: 0x11ac70, lobes: 8 },
];
function skirt({ y, radius, lobes, color }, index) {
  const geometry = new THREE.BufferGeometry();
  const points = [],
    faces = [],
    colors = [];
  const n = lobes * 12;
  const rings = [
    // radius, height, amount of scalloping, ambient occlusion
    [0.01, -0.05, 0, 0.22],
    [0.86, -0.06, 0.9, 0.33],
    [0.975, -0.04, 1, 0.58],
    [1, 0.02, 1, 0.84],
    [1, 0.095, 0.98, 1],
    [0.959, 0.2, 0.86, 1],
    [0.82, 0.49, 0.55, 0.91],
    [0.73, 0.7, 0.32, 0.64],
    [0.645, 0.94, 0.14, 0.27],
    [0.56, 1.18, 0, 0.18],
    [0.01, 1.65, 0, 0.2],
  ];
  if (index === 3)
    rings.splice(
      6,
      5,
      [0.78, 0.57, 0.5, 1],
      [0.51, 1, 0.19, 1],
      [0.23, 1.49, 0.04, 1],
      [0.13, 1.64, 0, 0.98],
      [0, 1.7, 0, 0.8],
    );
  rings.forEach(([r, h, wave, shade], row) => {
    for (let i = 0; i < n; i++) {
      const a = (i * tau) / n;
      const s = Math.cos(a * lobes + index * 2);
      const localR = radius * r + 0.052 * s * wave;
      points.push(Math.sin(a) * localR, y + h - 0.095 * s * wave, Math.cos(a) * localR);
      const tint = new THREE.Color(color).multiplyScalar(shade * (1 + 0.044 * s));
      colors.push(tint.r, tint.g, tint.b);
      if (!row) continue;
      const b = (row - 1) * n + i,
        c = (row - 1) * n + ((i + 1) % n);
      faces.push(b, c, c + n, b, c + n, b + n);
    }
  });
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(faces);
  geometry.computeVertexNormals();
  return new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.83 }));
}

function topper(parent, map) {
  const star = add(parent, new THREE.Group(), 0, 5.51, 0);
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5,
      r = i % 2 ? 0.287 : 0.522;
    const x = Math.sin(a) * r,
      y = Math.cos(a) * r;
    if (!i) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: 0.065,
    bevelThickness: 0.12,
    bevelSize: 0.088,
    bevelSegments: 8,
  });
  add(
    star,
    new THREE.Mesh(
      geometry,
      new THREE.MeshStandardMaterial({ color: 0xffc526, emissive: 0xff9500, emissiveIntensity: 0.46 }),
    ),
  );
  for (const i of [-1, 1]) {
    ball(star, ink, i * 0.143, 0.032, 0.19, 0.036, 0.055, 0.033);
    ball(star, 0xff7229, i * 0.218, -0.043, 0.19, 0.052, 0.032, 0.022);
  }
  tube(
    star,
    ink,
    [
      [-0.062, -0.025, 0.197],
      [0, -0.073, 0.197],
      [0.062, -0.025, 0.197],
    ],
    0.016,
  );
  const glow = add(
    star,
    new THREE.Sprite(
      new THREE.SpriteMaterial({
        map,
        color: 0xffbc27,
        opacity: 0.73,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    ),
    0,
    0,
    -0.32,
  );
  glow.scale.setScalar(1.56);
}

function lights(parent, map) {
  const bulbs = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.055, 10, 8),
    new THREE.MeshBasicMaterial({ color: 0xfff6b0 }),
    layers.reduce((total, _, row) => total + 42 - row * 7, 0),
  );
  parent.add(bulbs);
  let bulb = 0;
  const warmth = new THREE.SpriteMaterial({
    map,
    color: 0xff9c20,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  layers.forEach(({ radius, y }, row) => {
    const count = 42 - row * 7;
    const curve = (t) => {
      const a = t * tau;
      const height = 0.255 + 0.27 * (0.5 + 0.5 * Math.cos(a * 4 + row * 1.8 + 0.5));
      const r = radius * (1.1 - height * 0.53) + 0.045;
      return [Math.sin(a) * r, y + height, Math.cos(a) * r];
    };
    tube(
      parent,
      0xe59413,
      Array.from({ length: 121 }, (_, i) => curve(i / 120)),
      0.016,
    );
    for (let i = 0; i < count; i++) {
      const [x, h, z] = curve(i / count);
      bulbs.setMatrixAt(bulb++, new THREE.Matrix4().makeTranslation(x, h, z));
      add(parent, new THREE.Sprite(warmth), x * 1.025, h, z * 1.025).scale.setScalar(0.39);
    }
  });
}

export function buildDiorama(scene) {
  const map = glowMap();
  const root = add(scene, new THREE.Group());
  const leaves = add(root, new THREE.Group());
  layers.forEach((layer, i) => leaves.add(skirt(layer, i)));
  add(root, new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.37, 0.96, 24), paint(0x894227)), 0, 0.48);
  lights(root, map);
  topper(scene, map);
  shadow(scene, map, 0, 0, 6, 5.6);
  shadow(scene, map, 1.74, 1, 3, 3.5);
  const snowmanGroup = snowman(scene, map);
  present(scene, 2.02, 1.24, -0.32, 0.85, red, gold);
  present(scene, 1.38, 2.02, 0.25, 0.64, gold, red);
  present(scene, 2.45, 2.02, -0.22, 0.52, 0x19b5cc, snow);
  const colors = [red, gold, 0x28cfff, 0xfff4d6];

  // Two rings of slots per skirt. Interleave levels for profiles with only a few projects.
  const slots = [];
  for (const row of [1, 2, 0, 3]) {
    const { radius, y } = layers[row];
    for (const upper of [false, true]) {
      const count = (upper ? 15 : 19) - row * 3;
      for (let i = 0; i < count; i++) {
        const angle = ((i + row * 0.31 + (upper ? 0.46 : 0)) * tau) / count;
        const h = upper ? (row === 3 ? 0.91 : 0.66) : 0.105;
        const r = radius * (upper ? (row === 3 ? 0.58 : 0.782) : 1) + 0.09;
        slots.push({ angle, h: y + h, r, row, upper, i });
      }
    }
  }
  slots.sort((a, b) => ((a.i * 7) % 19) - ((b.i * 7) % 19) || a.upper - b.upper);

  // A single draw call for the baubles, caps and highlights. Rebuild only when the profile changes.
  const baubles = new THREE.InstancedMesh(
    new THREE.SphereGeometry(1, 16, 12),
    paint(0xffffff),
    slots.length * 3,
  );
  root.add(baubles);
  function decorate(occupied) {
    let next = 0;
    function place(color, x, y, z, rx, ry = rx, rz = rx) {
      const matrix = new THREE.Matrix4().makeScale(rx, ry, rz);
      matrix.setPosition(x, y, z);
      baubles.setMatrixAt(next, matrix);
      baubles.setColorAt(next, new THREE.Color(color));
      next++;
    }
    slots.forEach(({ angle, h, r, row, upper, i }, index) => {
      if (occupied.has(index) || (upper && row !== 3)) return;
      const size = upper ? 0.103 : 0.147;
      const x = Math.sin(angle) * r,
        z = Math.cos(angle) * r;
      place(gold, x, h + size, z, 0.046, 0.04, 0.046);
      place(colors[(i + row * 2 + (upper ? 1 : 0)) % 4], x, h, z, size);
      place(
        0xfff6ea,
        x + size * Math.sin(angle - 0.4) * 0.88,
        h + size * 0.49,
        z + size * Math.cos(angle - 0.4) * 0.88,
        size * 0.16,
        size * 0.21,
        size * 0.14,
      );
    });
    baubles.count = next;
    baubles.instanceMatrix.needsUpdate = true;
    if (baubles.instanceColor) baubles.instanceColor.needsUpdate = true;
    baubles.computeBoundingSphere();
  }
  decorate(new Set());
  return { root, leaves, slots, decorate, snowmanGroup };
}
