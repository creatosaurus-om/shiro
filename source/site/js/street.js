// The lane home: Mr. Sato's kirana shop at one end, the gate of the old haveli at the other. Everything sits around x = 100.
import * as THREE from 'three';
import { shopGoods, smoothProfile } from './props.js';
import { picture, packed } from './img.js';
import {
  kit,
  board,
  saloon,
  scooter,
  handPump,
  banyan,
  deodars,
  teaStall,
  scale,
  jars,
  packets,
  sacks,
} from './lane.js';
import { backdrop, below, above, ground, drum, firewood } from './hill.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { loadSurface, noise } from './textures.js';
import { reflective } from './gfx.js';
import { walls, solids, ring } from './solid.js';
import { bank } from './trees.js';
import { hillStone } from './bamboo.js';
import { laneLife } from './x-d-lane.js';
export const X0 = 100;
export async function makeStreet(scene, floors, tick) {
  const T = {};
  await Promise.all(
    ['asphalt', 'timber', 'plaster', 'ground', 'stone', 'peel', 'drystone', 'slate', 'cedar'].map(
      async (k) => {
        T[k] = await loadSurface(k);
      },
    ),
  );
  const art = {};
  await Promise.all(
    ['signs', 'packs'].map(async (k) => {
      art[k] = await picture(packed('TEX', k) || `tex/${k}.webp`);
      art[k].colorSpace = THREE.SRGBColorSpace;
      art[k].anisotropy = 8;
    }),
  );
  await tick();
  const S = (t, o = {}) => new THREE.MeshStandardMaterial({ ...T[t], ...o }),
    C = (color, roughness = 0.8, o = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...o });
  const m = {
    road: reflective(S('asphalt', { envMapIntensity: 0.12 }), 1.9),
    tile: reflective(S('stone', { color: 0xc9cdd2, envMapIntensity: 0.6 }), 1),
    yard: reflective(S('ground', { envMapIntensity: 0.12 }), 1),
    // walls of the lane: loose stone, and plaster that was painted long ago
    drystone: S('drystone', { color: 0x8d9088 }),
    blue: S('peel', { color: 0x6f9db8 }),
    ochre: S('peel', { color: 0xc29a58 }),
    green: S('peel', { color: 0x86ab97 }),
    pink: S('peel', { color: 0xb8857a }),
    lime: S('peel', { color: 0xb3ada0 }),
    timber: S('timber'),
    dark: S('timber', { color: 0x5a4c46 }),
    plaster: S('plaster'),
    slate: S('slate', { color: 0x6d747c, side: 2 }),
    tin: C(0x4d4640, 0.6, { metalness: 0.5, side: 2 }),
    pole: S('plaster', { color: 0x8a8a86 }),
    old: S('timber', { color: 0x8c8378 }),
    signs: new THREE.MeshStandardMaterial({ map: art.signs, roughness: 0.72 }),
    rust: S('peel', { color: 0x7a4326, roughness: 0.9, roughnessMap: null, metalness: 0.25 }),
    earth: S('ground', { color: 0x59654c, roughnessMap: null, roughness: 1 }),
    white: C(0xb9bdbf, 0.5),
    wire: C(0x050506),
    leaf: C(0x14201a, 0.9, { side: 2 }),
    red: C(0x8e1519, 0.6),
    stone: S('stone', { color: 0xa9b0aa }),
    mud: S('ground', {
      color: 0xb7a48f,
      roughnessMap: null,
      roughness: 0.93,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    }),
  };
  let Y0 = 0; // the level a house stands on
  const bag = {},
    add = (g, k) => {
      g = g.index ? g.toNonIndexed() : g;
      for (const a of Object.keys(g.attributes))
        if (!['position', 'normal', 'uv'].includes(a)) g.deleteAttribute(a);
      (bag[k] ||= []).push(g);
    };
  const box = (k, w, h, d, x, y, z, ry = 0, U = 1.8) => {
    const g = new THREE.BoxGeometry(w, h, d),
      n = g.attributes.normal,
      p = g.attributes.position,
      u = g.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      const X = p.getX(i) + x,
        Y = p.getY(i) + y,
        Z = p.getZ(i) + z;
      let a, b;
      if (abs(n.getY(i)) > 0.5) [a, b] = [X, Z];
      else [a, b] = abs(n.getX(i)) > 0.5 ? [Z, Y] : [X, Y];
      if ((k === 'timber' || k === 'dark' || k === 'old') && h > max(w, d)) [a, b] = [b, a];
      u.setXY(i, a / U, b / U);
    }
    if (ry) g.rotateY(ry);
    g.translate(x + X0, y + Y0, z);
    add(g, k);
  };
  const { abs, min, max, sin, cos, PI } = Math,
    lathe = (k, pts, x, y, z, s = 24) => {
      const g = new THREE.LatheGeometry(
        pts.map((p) => new THREE.Vector2(...p)),
        s,
      );
      g.translate(x + X0, y, z);
      add(g, k);
    };
  const wall = (x0, x1, z0, z1) => walls.push([x0 + X0, x1 + X0, z0, z1]),
    solid = (x, z, w, d) => solids.push([x + X0 - w / 2, x + X0 + w / 2, z - d / 2, z + d / 2]);
  const plane = (k, x0, x1, z0, z1, U) => {
    const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0);
    g.rotateX(-PI / 2);
    g.translate((x0 + x1) / 2 + X0, 0, (z0 + z1) / 2);
    const p = g.attributes.position,
      u = g.attributes.uv;
    for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i) / U, p.getZ(i) / U);
    const o = new THREE.Mesh(g, m[k]);
    o.receiveShadow = true;
    scene.add(o);
    floors.push(o);
  };
  plane('road', -3.1, 4.8, -99, 26, 4.2);
  plane('tile', -9.6, -3.1, 0.8, 8.2, 1.6);
  plane('yard', 4.8, 11.5, -91, -77, 3.5);
  // something painted on a flat rectangle; a = where it looks (0 = +z)
  const paintOn = (w, h, cell, x, y, z, a, tilt = 0) => {
    const g = board(w, h, cell);
    g.rotateZ(tilt);
    g.rotateY(a);
    g.translate(x + X0, y, z);
    add(g, 'signs');
  };
  // the tar ends in mud, stones and weeds long before the walls
  const verge = (x0, x1, z0, z1) => {
    const g = new THREE.PlaneGeometry(1, z1 - z0, 8, Math.round((z1 - z0) * 3)).rotateX(-PI / 2),
      p = g.attributes.position,
      u = g.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      const t = p.getX(i) + 0.5,
        z = p.getZ(i) + (z0 + z1) / 2,
        n = noise(z * 0.9 + 60, t * 3 + x0 * 9 + 60);
      const x = x0 + (x1 - x0) * t;
      p.setXYZ(i, x + X0, 0.045 - 0.075 * t ** 1.4 * (0.55 + n) + 0.02 * (n - 0.5), z);
      u.setXY(i, x / 2.4, z / 2.4);
    }
    g.computeVertexNormals();
    if (x1 < x0) {
      g.index.array.reverse();
      g.computeVertexNormals();
    }
    add(g, 'mud');
  };
  verge(-3.05, -1.95, -98, 0.7);
  verge(-3.05, -2.1, 8.3, 25);
  verge(4.75, 3.95, -82.6, 25);
  verge(4.75, 3.95, -98, -85.6);
  // walls down both sides, each piece built by somebody else in another year
  const rnd = (n) => (((sin(n * 127.1) * 43758.5453) % 1) + 1) % 1;
  const KINDS = ['drystone', 'blue', 'drystone', 'ochre', 'lime', 'drystone', 'pink', 'drystone', 'green'];
  const bw = (x, z0, z1, gap, i0 = x < 0 ? 0 : 4) => {
    // in the gap something else stands, a little further back
    for (const [a, b, o] of gap ? [[z0, gap[0], 0], [gap[0], gap[1], x < 0 ? -0.09 : 0.09], [gap[1], z1, 0]] : [[z0, z1, 0]]) wall(x - 0.1 + o, x + 0.1 + o, a, b); // prettier-ignore
    const s = x < 0 ? 1 : -1;
    for (let z = z1, i = i0; z > z0 + 0.01; i++) {
      let q = max(z0, z - 5 - rnd(i * 3 + x) * 4);
      if (q - z0 < 1.5) q = z0;
      const parts = gap && gap[0] < z && gap[1] > q ? [[max(gap[1], q), z], [q, max(gap[0], q)]] : [[q, z]]; // prettier-ignore
      for (const [a, b] of parts) {
        if (b - a < 0.02) continue;
        const L = b - a,
          m0 = (a + b) / 2,
          k = KINDS[i % KINDS.length];
        if (k === 'drystone') {
          box(k, 0.2, 1.62, L, x, 0.81, m0, 0, 1.5);
          for (let y = a; y < b - 0.05;) {
            const w = min(b - y, 0.24 + rnd(y * 3.1) * 0.35),
              h = 0.09 + rnd(y * 7.7) * 0.055;
            box(
              k,
              0.25 + rnd(y) * 0.06,
              h,
              w - 0.015,
              x + (rnd(y * 5) - 0.5) * 0.04,
              1.62 + h / 2,
              y + w / 2,
              0,
              1.5,
            );
            y += w;
          }
        } else {
          box(k, 0.16, 1.68, L, x, 0.84, m0, 0, 2.6);
          box('drystone', 0.21, 0.3, L, x, 0.15, m0, 0, 1.5);
          box('lime', 0.24, 0.085, L, x, 1.722, m0, 0, 2.6);
        }
        for (const e of [a, b])
          box('drystone', 0.27, 1.74, 0.24, x - s * 0.02, 0.87, max(z0 + 0.12, min(z1 - 0.12, e)), 0, 1.5);
      }
      z = q;
    }
  };
  // below the road the mountain falls away. Only a few plots are built on the edge; between them a low parapet
  bw(-3.1, -9, 0.8);
  bw(-3.1, -29.6, -21, [-27.9, -22.9], 3);
  bw(-3.1, -50, -43.5, null, 2);
  const DROP = [
    [-21, -9],
    [-43.5, -29.6],
    [-99, -50],
  ];
  const STAIRS = -36.2;
  for (const [a, b] of DROP) {
    wall(-3.2, -3, a, b);
    box('drystone', 0.34, 7, b - a, -3.32, -3.52, (a + b) / 2, 0, 1.5);
    for (let z = a; z < b - 0.2;) {
      const L = min(b - z, 1.15 + rnd(z * 3.3) * 0.5),
        q = z + L / 2,
        h = 0.5 + rnd(z * 5.1) * 0.07;
      if (abs(q - STAIRS) > 1.25) {
        box('drystone', 0.36, h, L, -3.24, h / 2, q, 0, 1.5);
        // every other stone was painted white once, for headlights
        if (rnd(z * 7.7) > 0.18)
          box(rnd(z * 2.3) > 0.45 ? 'lime' : 'drystone', 0.4, 0.13 + rnd(z) * 0.05, L * 0.8, -3.24, h + 0.06, q, (rnd(z * 9) - 0.5) * 0.05, 1.5); // prettier-ignore
      }
      z += L;
    }
  }
  // steps go down to somebody's field. Two poles are tied across
  for (let i = 0; i < 17; i++) box('stone', 0.42, 5, 1.5 + 0.12 * sin(i * 5), -3.4 - i * 0.36, -2.52 - i * 0.2, STAIRS + 0.05 * sin(i * 3), 0.05 * sin(i * 7), 1.2); // prettier-ignore
  for (const s of [-1, 1]) {
    box('old', 0.09, 1.05, 0.09, -3.2, 0.5, STAIRS + s * 0.98);
    const g = new THREE.CylinderGeometry(0.024, 0.032, 2.2, 8).rotateX(PI / 2 + s * 0.13);
    add(
      g
        .clone()
        .rotateX(-s * 0.2)
        .translate(X0 - 3.17, 0.3, STAIRS),
      'old',
    );
    add(g.translate(X0 - 3.18, 0.62, STAIRS), 'old');
  }
  for (const z of [-21.1, -29.5]) box('drystone', 6.6, 8, 0.4, -6.5, -4.02, z, 0, 1.5);
  box('drystone', 6.4, 8, 0.4, -6.5, -4.02, -8.9, 0, 1.5);
  scene.add(ground(below, -62, -3.36, -112, 6, m.earth, X0, 0.7, 1.7));
  bw(-3.1, 8.2, 26);
  // and above it the mountain goes on: steps between two houses, fields, trees
  bw(4.8, -83, -15.3, [-64.4, -59.6]);
  bw(4.8, -13.7, 26, null, 1);
  wall(4.7, 4.9, -15.3, -13.7);
  for (let i = 0; i < 12; i++) {
    const h = 0.17 * (i + 1);
    box(
      'stone',
      0.36,
      h,
      1.6 + 0.06 * sin(i * 5),
      4.98 + i * 0.33,
      h / 2,
      -14.5 + 0.03 * sin(i * 3),
      0.03 * sin(i * 7),
      1.2,
    );
  }
  for (const s of [-1, 1]) box('drystone', 4.4, 2.4, 0.26, 6.9, 1.2, -14.5 + s * 0.95, 0, 1.5);
  for (const [x0, x1, z0, z1] of [
    [4.95, 34, -13.6, 27],
    [8.9, 34, -15.4, -13.6],
    [4.95, 34, -59.2, -15.4],
    [8.4, 34, -64.8, -59.2],
    [4.95, 34, -75.5, -64.8],
  ])
    scene.add(ground(above, x0, x1, z0, z1, m.earth, X0, 0.8, 1.8));
  bw(4.8, -99, -85.2);
  paintOn(3.1, 1.16, [512, 256, 512, 192], 4.705, 0.92, -21.4, -PI / 2);
  paintOn(3.1, 1.16, [0, 448, 512, 192], 4.705, 0.92, -52.4, -PI / 2);
  for (const [z, t] of [[-28.55, 0.03], [-8.1, -0.05], [-57.3, 0.04]]) paintOn(0.4, 0.6, [256, 640, 256, 384], 4.688, 1.22, z, -PI / 2, t); // prettier-ignore
  paintOn(0.34, 0.34, [896, 896, 128, 128], 4.687, 1.2, -29.2, -PI / 2, -0.06);
  // both ends of the lane lie under a fall of stones
  bank(scene, [[[-3, -98.1], [4.8, -98.3]], [[-2.8, -98.8], [4.6, -99]], [[-3, 25.4], [4.8, 25.6]], [[-2.8, 26.1], [4.6, 26.3]]], [], { X: X0, mat: Object.assign(hillStone().clone(), { color: new THREE.Color(0x77776f) }), ferns: 0, size: 1.15 }); // prettier-ignore
  // sleeping houses, hedges and trees behind the walls
  const glow = [],
    winM = new THREE.MeshStandardMaterial({ color: 0, emissive: 0xffa24e, emissiveIntensity: 0.4 });
  glow.push(winM);
  // two storeys, thick walls, a slate roof that hangs far over; s: the side that looks at the lane
  const slab = (k, len, run, x, y, z, pitch, along = 0) => {
    const g = new THREE.BoxGeometry(run, 0.07, len),
      p = g.attributes.position,
      u = g.attributes.uv;
    for (let i = 0; i < p.count; i++) u.setXY(i, p.getZ(i) / 1.9, p.getX(i) / 1.9);
    g.rotateZ(pitch);
    if (along) g.rotateY(along);
    g.translate(x + X0, y + Y0, z);
    add(g, k);
  };
  // a carved window: frame, bars, one shutter that never quite closes. n = +1 looks to +x
  const window_ = (x, y, z, n, w = 0.8, h = 1.05, open = 0.3, glowing) => {
    box('dark', 0.1, h + 0.2, w + 0.2, x, y, z);
    box('wire', 0.04, h, w, x + n * 0.045, y, z);
    box('old', 0.2, 0.06, w + 0.36, x + n * 0.06, y - h / 2 - 0.1, z);
    box('old', 0.16, 0.08, w + 0.3, x + n * 0.05, y + h / 2 + 0.11, z);
    for (let i = 0; i < 5; i++)
      box('pole', 0.016, h, 0.016, x + n * 0.075, y, z - w / 2 + (w * (i + 0.5)) / 5);
    for (const q of [-1, 1]) {
      const a = q > 0 ? open : open * 0.25,
        L = w / 2,
        g = new THREE.BoxGeometry(0.035, h - 0.02, L);
      g.translate(0, 0, (-q * L) / 2);
      g.rotateY(n * q * a);
      g.translate(x + X0 + n * 0.1, y + Y0, z + (q * w) / 2);
      add(g, 'dark');
      // carved posts, and a cusped arch over them
      const e = z + q * (w / 2 + 0.06);
      box('dark', 0.13, h + 0.1, 0.07, x + n * 0.1, y, e);
      for (let j = 0; j < 5; j++)
        box('old', 0.05, 0.075, 0.075, x + n * 0.155, y - h * 0.4 + j * h * 0.2, e, 0.78);
      for (let j = 0; j < 3; j++) box('dark', 0.05, 0.05 + j * 0.055, w / 6 + 0.01, x + n * 0.15, y + h / 2 - 0.02 - j * 0.027, z + (q * w * (j + 0.5)) / 6); // prettier-ignore
    }
    for (let j = 0; j < 6; j++)
      box('old', 0.05, 0.06, 0.06, x + n * 0.13, y + h / 2 + 0.2, z + (j - 2.5) * (w / 5.4), 0.78);
    if (glowing) {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.9, h * 0.94), winM);
      p.rotation.y = (n * PI) / 2;
      p.position.set(x + X0 + n * 0.068, y + Y0, z);
      scene.add(p);
    }
  };
  const PAINT = ['lime', 'blue', 'ochre', 'lime', 'pink', 'green'];
  let hn = 0;
  const house = (x, z, w, h, d, lit, level = 0) => {
    Y0 = level;
    const i = hn++,
      k = PAINT[i % 6],
      s = x < 0 ? 1 : -1,
      f = x + (s * w) / 2,
      pitch = 0.5 + rnd(i) * 0.14,
      half = w / 2 + 0.75,
      run = half / cos(pitch),
      top = h + half * Math.tan(pitch) - 0.75 * Math.tan(pitch);
    box(k, w, h, d, x, h / 2, z, 0, 2.6);
    box('drystone', w + 0.1, 0.9, d + 0.1, x, 0.45, z, 0, 1.5);
    for (const q of [-1, 1]) {
      slab(
        'slate',
        d + 1.1,
        run,
        x + (q * half) / 2,
        top - (half / 2) * Math.tan(pitch) + 0.05,
        z,
        -q * pitch,
      );
      const g = new THREE.Shape([new THREE.Vector2(-w / 2, 0), new THREE.Vector2(w / 2, 0), new THREE.Vector2(0, top - h)]), // prettier-ignore
        e = new THREE.ShapeGeometry(g),
        u = e.attributes.uv;
      for (let j = 0; j < u.count; j++) u.setXY(j, u.getX(j) / 2.6, u.getY(j) / 2.6);
      if (q < 0) e.rotateY(PI);
      e.translate(x + X0, h + Y0, z + (q * d) / 2);
      add(e, k);
    }
    box('old', 0.14, 0.14, d + 1, x, top, z);
    for (let j = 0; j < 3; j++)
      window_(f, h - 1.15, z - d / 2 + (d * (j + 0.75)) / 3.5, s, 0.8, 1.05, rnd(i * 7 + j) * 1.6, lit === j);
    if (i % 2 === 0) {
      // a wooden gallery under the eaves, grey and out of true
      const y = h - 2.05;
      box('old', 0.95, 0.07, d - 0.3, f + s * 0.47, y, z);
      for (let j = 0; j < 5; j++) {
        const q = z - d / 2 + 0.3 + (j * (d - 0.6)) / 4;
        box('old', 0.09, 2.1, 0.09, f + s * 0.88, y + 1.02, q);
        box('old', 0.7, 0.06, 0.06, f + s * 0.4, y - 0.12, q);
      }
      for (const v of [0.22, 0.82]) box('old', 0.05, 0.06, d - 0.4, f + s * 0.88, y + v, z);
      for (let j = 0; j < d * 4; j++)
        if (rnd(j + i * 31) > 0.16)
          box('old', 0.03, 0.6, 0.04, f + s * 0.88, y + 0.52, z - d / 2 + 0.3 + j * 0.24);
    }
    Y0 = 0;
  };
  house(-7.6, -5.4, 6, 4.4, 6.6, -1);
  // on the hill side a row of houses, a floor higher than the lane; below the road only roofs
  for (let i = 0; i < 8; i++)
    if (i !== 6)
      house(
        9.6 + (i % 2) * 0.8,
        -10 - i * 9,
        6,
        4.8 - (i % 3) * 0.5,
        6.6,
        i === 4 ? 1 : i === 2 ? 0 : -1,
        1.25,
      );
  for (const [x, z, y] of [
    [-9.8, -39.6, -6.3],
    [-10.4, -57.5, -6.6],
    [-14.5, -66.5, -8.6],
    [-10, -78, -6.4],
  ])
    house(x, z, 5.4, 4, 6.4, -1, y);
  house(9.4, 14, 6, 5, 9, -1, 1.25);
  house(-8, 16, 6, 4.6, 9, 1);
  house(9.8, 4, 6, 4.4, 7, -1, 1.25);
  house(1, -106, 14, 5, 7, -1);
  {
    // the old saloon has stood in this gap between two houses for longer than anybody remembers
    const c = saloon(m.signs);
    c.root.position.set(X0 - 3.98, -0.03, -25.4);
    c.root.rotation.y = 0.02;
    scene.add(c.root);
    plane('yard', -11, -3.1, -29.6, -21, 3.5);
    box('drystone', 0.3, 2.2, 8.4, -9.5, 1.1, -25.3, 0, 1.5);
  }
  {
    // cedars stand over everything
    const L = [];
    for (let i = 0; i < 44; i++) {
      const s = i % 2 ? 1 : -1,
        z = 24 - i * 2.9;
      const x = s > 0 ? (z < -74 && z > -96 ? 18 : 14.2) + rnd(i) * 6 : -12 - rnd(i) * 14;
      L.push([x, z, 11 + rnd(i * 3) * 8, s > 0 ? above(x, z) - 0.4 : below(x, z) - 0.4]);
    }
    // the near ones: their feet are far below the parapet, their arms hang over the road
    for (const [x, z, h] of [
      [-7.3, -11.2, 15],
      [-6.5, -20.2, 13],
      [-7.7, -31.2, 16],
      [-6.7, -42.6, 13],
      [-7.5, -52.2, 15],
      [-6.9, -63, 12],
      [-8.1, -71.5, 16],
      [-7.0, -84.5, 14],
      [-7.7, -94, 16],
    ])
      // prettier-ignore
      L.push([x, z, h, below(x, z) - 0.3]);
    L.push(
      [-6.8, -24.2, 13],
      [-4, 11.4, 12],
      [-1.5, -101.5, 15],
      [2.4, -103, 13],
      [6.6, -5.2, 12, 1],
      [7.2, -33.2, 13, 1],
      [7.4, -39.6, 12, 1],
      [7.4, -69.5, 13, 1],
    );
    scene.add(deodars(L, X0));
    const far = backdrop();
    scene.add(far);
    // when the village loses its current, so does the valley
    glow.push({ get emissiveIntensity() { return far.material.uniforms.k.value; }, set emissiveIntensity(v) { far.material.uniforms.k.value = v; } }); // prettier-ignore
  }
  // utility poles, wires, street lamps
  const lamps = [],
    coneV =
      'varying vec2 u;varying float e;varying vec3 p;void main(){u=uv;p=(modelViewMatrix*vec4(position,1.)).xyz;e=abs(dot(normalize(normalMatrix*normal),normalize(p)));gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    // close to the eye it thins out: whoever walks under a lamp still sees who walks beside him
    coneF =
      'varying vec2 u;varying float e;varying vec3 p;uniform float k;void main(){gl_FragColor=vec4(vec3(1.,.68,.36)*u.y*u.y*e*e*.13*k*smoothstep(3.,10.,length(p)),1.);}';
  const lampAt = (x, y, z, I, dist, color, E, cone) => {
    const mat = new THREE.MeshStandardMaterial({ color: 0, emissive: color, emissiveIntensity: E });
    glow.push(mat);
    const L = {
      l: { position: new THREE.Vector3(x + X0, y, z), distance: dist, intensity: 0, color },
      mat,
      I,
      x: x + X0,
      z,
      on: 1,
      seed: (((z * 1.37) % 9) + 9) % 9,
      E,
    };
    if (cone) {
      const c = new THREE.Mesh(
        new THREE.ConeGeometry(2.7, 4.5, 40, 1, true),
        new THREE.ShaderMaterial({
          uniforms: { k: { value: 1 } },
          vertexShader: coneV,
          fragmentShader: coneF,
          transparent: true,
          depthWrite: false,
          side: 2,
          blending: THREE.AdditiveBlending,
        }),
      );
      c.position.set(x + X0, y - 2.2, z);
      c.layers.set(1);
      scene.add(c);
      L.cone = c.material.uniforms.k;
    }
    lamps.push(L);
    return L;
  };
  // a bare bulb in its socket, on a wire
  const bulb = (L, up) => {
    const p = L.l.position,
      b = new THREE.Mesh(new THREE.SphereGeometry(0.032, 16, 12), L.mat);
    b.position.copy(p);
    b.position.y += 0.02;
    scene.add(b);
    box('wire', 0.035, 0.06, 0.035, p.x - X0, p.y + 0.075, p.z);
    box('wire', 0.008, up, 0.008, p.x - X0, p.y + 0.1 + up / 2, p.z);
  };
  for (let i = 0; i < 8; i++) {
    const z = 16 - i * 14,
      x = 4.55;
    // each pole leans its own way; the lamp hangs where it always did
    const lx = (rnd(i * 5 + 2) - 0.62) * 0.09,
      lz = (rnd(i * 9 + 4) - 0.5) * 0.11,
      at = (y, ox = 0) => [x + lx * y + ox, y, z + lz * y];
    {
      const g = new THREE.CylinderGeometry(0.075, 0.15, 7.6, 8);
      g.translate(0, 3.8, 0);
      const p = g.attributes.position;
      for (let j = 0; j < p.count; j++) {
        const y = p.getY(j);
        p.setX(j, p.getX(j) + lx * y);
        p.setZ(j, p.getZ(j) + lz * y);
      }
      g.translate(x + X0, 0, z);
      add(g, i % 3 === 1 ? 'old' : 'pole');
    }
    const [ax, , az] = at(6.7),
      [bx, , bz] = at(6.05);
    box('old', 1.8, 0.08, 0.08, ax, 6.7, az);
    box('old', 1.2, 0.07, 0.07, bx, 6.05, bz);
    for (const o of [-0.8, 0, 0.8]) lathe('white', [[0, 0], [0.035, 0], [0.045, 0.05], [0.02, 0.08], [0.03, 0.12], [0, 0.13]], ax + o, 6.74, az, 10); // prettier-ignore
    solids.push(ring(x + X0, z, 0.15));
    const L = lampAt(x - 1.7, 4.45, z, 46, 15, 0xffb870, 3.6, 1),
      b = new THREE.Mesh(new THREE.SphereGeometry(0.07, 16, 10, 0, PI * 2, PI / 2, PI / 2).scale(1.9, 0.6, 0.8), L.mat),
      wire = (P, r = 0.011, n = 10) =>
        add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P.map((p) => new THREE.Vector3(p[0] + X0, p[1], p[2]))), n, r, 4), 'wire'); // prettier-ignore
    b.position.set(x - 1.7 + X0, 4.55, z);
    scene.add(b);
    {
      const [px, , pz] = at(4.35),
        g = new THREE.TubeGeometry(
          new THREE.CatmullRomCurve3([[px, 4.3, pz], [x - 0.6, 4.78, z], [x - 1.45, 4.66, z]].map((p) => new THREE.Vector3(p[0] + X0, p[1], p[2]))), 12, 0.022, 8); // prettier-ignore
      add(g, 'pole');
      box('pole', 0.46, 0.07, 0.17, x - 1.66, 4.61, z);
    }
    L.street = i;
    if (i === 5) {
      // this one has been dying for years: it buzzes, drops out, catches again
      const k = () => {
        const t = performance.now() / 1000,
          q = sin(t * 1.7) + sin(t * 2.9 + 1) + sin(t * 0.63);
        return q > 1.35 ? (sin(t * 47) > 0.1 ? 0.75 : 0.08) : q < -2.1 ? 0.12 : 1;
      };
      for (const p of ['I', 'E']) {
        const v = L[p];
        Object.defineProperty(L, p, { get: () => v * k(), enumerable: true });
      }
      const c = L.cone;
      L.cone = { get value() { return c.value; }, set value(v) { c.value = v * k(); } }; // prettier-ignore
    }
    // wires: along the lane, across to the houses, and what forty years of repairs have left hanging
    const nx = i < 7 ? [(rnd(i * 5 + 7) - 0.62) * 0.09, (rnd(i * 9 + 13) - 0.5) * 0.11] : [0, 0];
    for (let q = 0; q < 9; q++) {
      const hi = q < 3,
        o = hi ? (q - 1) * 0.8 : (q - 5.5) * 0.19,
        y = hi ? 6.87 : 6.1 - (q % 3) * 0.16,
        sag = 0.45 + rnd(i * 11 + q) * (hi ? 0.35 : 1.15);
      wire(
        [0, 0.25, 0.5, 0.75, 1].map((t) => [
          x + o + (lx * (1 - t) + nx[0] * t) * y,
          y - sag * 4 * t * (1 - t),
          z - t * 14 + (lz * (1 - t) + nx[1] * t) * y,
        ]),
        hi ? 0.01 : 0.008 + 0.006 * rnd(q),
      );
    }
    for (let q = 0; q < 5; q++) {
      const s = q % 2 ? 1 : -1,
        tz = z + (rnd(i * 3 + q) - 0.5) * 9,
        tx = s > 0 ? 6.5 : -4.7;
      wire([at(5.9 - q * 0.1), [(x + tx) / 2, 4.75 - rnd(q + i) * 0.4, (z + tz) / 2], [tx, 4.3, tz]], 0.008);
    }
    for (let q = 0; q < 7; q++) {
      const r = 0.12 + rnd(i * 7 + q) * 0.17,
        P = [];
      for (let t = 0; t <= 12; t++) {
        const a = (t / 12) * PI * 2.2 + q,
          [cx, cy, cz] = at(5.55 + rnd(q * 3 + i) * 0.5);
        P.push([cx + cos(a) * r, cy + sin(a * 1.5 + q) * 0.16, cz + sin(a) * r]);
      }
      wire(P, 0.008, 26);
    }
    if (i === 2 || i === 6) {
      const [cx, , cz] = at(3.1);
      box('tin', 0.3, 0.42, 0.24, cx + 0.02, 3.1, cz + 0.2);
      wire([at(5.6), [cx + 0.2, 4.4, cz + 0.2], [cx, 3.3, cz + 0.22]], 0.012);
    }
  }
  // the tea stall, shut; its bulb has been forgotten
  {
    const t = teaStall(m.old, m.signs, m.stone);
    t.position.set(X0 + 4.34, 0, -33);
    scene.add(t);
  }
  solid(4.22, -33, 0.95, 1.7);
  lampAt(3.72, 2.02, -33.4, 5, 6, 0xffb469, 3);
  lamps.at(-1).steady = 1;
  bulb(lamps.at(-1), 0.35);
  {
    const v = scooter();
    v.position.set(X0 + 4.36, 0.01, -16.4);
    v.rotation.set(0, PI + 0.07, 0.1);
    scene.add(v);
    solids.push(ring(4.38 + X0, -17.05, 0.2, 4.4 + X0, -15.75));
    solids.push(ring(4.3 + X0, -15.46, 0.05, 4.62 + X0, -15.46));
    const p = handPump(m.stone);
    p.position.set(X0 - 2.78, 0, -13.2);
    p.rotation.y = PI / 2 - 0.3;
    scene.add(p);
    solids.push(ring(-2.78 + X0, -13.2, 0.2));
  }
  // one kilometre: it has said so for a hundred years
  {
    const k = kit(),
      g = new THREE.ExtrudeGeometry(new THREE.Shape().moveTo(-0.17, 0).lineTo(0.17, 0).lineTo(0.17, 0.4).absarc(0, 0.4, 0.17, 0, PI, false).lineTo(-0.17, 0), { depth: 0.16, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 2, curveSegments: 14 }); // prettier-ignore
    k.put(m.pole, g.translate(0, 0, -0.08));
    const o = k.done(),
      f = new THREE.Mesh(board(0.3, 0.42, [768, 896, 128, 128]), m.signs);
    f.position.set(0, 0.29, 0.094);
    o.add(f);
    o.position.set(X0 + 4.38, -0.02, -7.2);
    o.rotation.set(-0.05, -0.25, 0.06);
    scene.add(o);
    solid(4.38, -7.2, 0.36, 0.26);
  }
  // an oil drum for rainwater, and next winter's firewood
  const lids = [];
  {
    const d = drum(m.rust),
      f = firewood(m.old, m.timber, m.tin, m.stone);
    d.o.position.set(4.35 + X0, 0, -47.4);
    d.lid.position.set(4.35 + X0, 0.9, -47.4);
    f.position.set(4.3 + X0, 0, -48.65);
    scene.add(d.o, d.lid, f);
    lids.push(d.lid);
    solids.push(ring(4.35 + X0, -47.4, 0.29));
    solid(4.29, -48.65, 0.86, 1.6);
  }
  // doors in the hill side of the lane: a carved frame, two leaves with studs, a little roof of slate
  for (const z of [-43.4, -56.2]) {
    const x = 4.72;
    for (const s of [-1, 1]) {
      for (let i = 0; i < 3; i++)
        box(
          'dark',
          0.12 - i * 0.03,
          1.95 + i * 0.07,
          0.08,
          x - 0.08 + i * 0.02,
          0.98 + i * 0.035,
          z + s * (0.52 + i * 0.075),
        );
      for (let j = 0; j < 9; j++) box('old', 0.04, 0.07, 0.07, x - 0.14, 0.2 + j * 0.21, z + s * 0.52, 0.78);
      box('dark', 0.05, 1.9, 0.47, x - 0.05, 0.95, z + s * 0.24);
      for (let j = 0; j < 3; j++) {
        box('old', 0.03, 0.44, 0.32, x - 0.075, 0.36 + j * 0.6, z + s * 0.24);
        box('dark', 0.03, 0.28, 0.18, x - 0.09, 0.36 + j * 0.6, z + s * 0.24);
      }
      box('dark', 0.5, 0.09, 0.09, x - 0.2, 2.1, z + s * 0.66);
    }
    box('dark', 0.16, 0.14, 1.42, x - 0.08, 2.02, z);
    for (let j = 0; j < 9; j++) box('old', 0.05, 0.08, 0.08, x - 0.17, 2.02, z + (j - 4) * 0.145, 0.78);
    box('stone', 0.4, 0.14, 1.5, x - 0.12, 0.07, z, 0, 1.2);
    slab('slate', 1.75, 0.72, x - 0.22, 2.3, z, 0.38);
    solid(x - 0.12, z, 0.4, 1.5);
  }
  {
    // the banyan has pushed the wall aside. At its foot a small worn stone for a child, in red cloth
    const b = banyan({ map: T.cedar.map, normalMap: T.cedar.normalMap });
    b.position.set(X0 + 6.25, 0.1, -62);
    scene.add(b);
    b.traverse((o) => o.isInstancedMesh && (o.castShadow = false));
    for (let i = 0; i < 9; i++)
      box('drystone', 0.34, 0.3 + rnd(i) * 0.08, 0.5, 4.95, 0.15, -59.85 - i * 0.54, 0, 1.5);
    plane('yard', 5, 8.4, -64.6, -59.4, 3.5);
    for (const z of [-59.5, -64.5]) box('drystone', 2.2, 1.6, 0.24, 5.8, 0.8, z, 0, 1.5);
    const k = kit(),
      red = C(0x7a1210, 0.85, { side: 2 }),
      g = new THREE.ExtrudeGeometry(new THREE.Shape().moveTo(-0.15, 0).lineTo(0.15, 0).lineTo(0.14, 0.38).absarc(0, 0.38, 0.14, 0, PI, false).lineTo(-0.15, 0), { depth: 0.1, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 3, curveSegments: 14 }), // prettier-ignore
      p = g.attributes.position;
    for (let i = 0; i < p.count; i++)
      p.setZ(i, p.getZ(i) + 0.02 * noise(p.getX(i) * 20 + 50, p.getY(i) * 20 + 50));
    g.computeVertexNormals();
    k.put(m.stone, g.translate(0, 0.1, -0.05));
    // two hands, pressed into the stone
    for (const s of [-1, 1]) k.ball(m.stone, 0.035, s * 0.045, 0.36, 0.085, 0.8, 1.3, 0.5);
    const c = new THREE.PlaneGeometry(0.36, 0.26, 16, 8),
      q = c.attributes.position;
    for (let i = 0; i < q.count; i++) {
      const v = 0.5 - q.getY(i) / 0.26,
        w = q.getX(i);
      q.setXYZ(
        i,
        w * (0.92 + v * 0.16),
        0.46 - v * 0.26,
        0.095 + 0.02 * v + 0.012 * sin(w * 60) * v - 1.1 * w * w,
      );
    }
    c.computeVertexNormals();
    k.put(red, c.translate(0, -0.13, 0));
    k.box(m.stone, 0.52, 0.12, 0.46, 0, 0.05, 0);
    k.turn(C(0x5d3a26, 0.9), [[0, 0], [0.03, 0], [0.045, 0.025], [0.04, 0.026], [0, 0.012]], 0.14, 0.11, 0.17, 14); // prettier-ignore
    const o = k.done();
    o.position.set(X0 + 4.4, 0, -62);
    o.rotation.set(0, -PI / 2, 0.05);
    scene.add(o);
  }
  solid(4.35, -62, 0.5, 0.5);
  // the convex traffic mirror. It shows the real road, bent as such a mirror bends it, and it may show more:
  // mirror.before / mirror.after are called around its picture, so somebody can be in there and nowhere else
  const mirror = { before: null, after: null, pos: new THREE.Vector3(X0 + 4.42, 2.6, -30.2) };
  {
    const R = 1.62,
      th = 0.26,
      px = 512,
      G = new THREE.Group(),
      rt = new THREE.WebGLRenderTarget(px, px, { type: THREE.HalfFloatType, samples: 2 }),
      mc = new THREE.PerspectiveCamera((2 * th * 360) / PI, 1, 0.5, 60),
      half = Math.tan(2 * th),
      g = new THREE.SphereGeometry(R, 48, 14, 0, PI * 2, 0, th).rotateX(PI / 2).translate(0, 0, -R),
      p = g.attributes.position,
      u = g.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        y = p.getY(i),
        r = Math.hypot(x, y) || 1e-6,
        k = Math.tan(2 * Math.asin(Math.min(1, r / R))) / half / 2;
      u.setXY(i, 0.5 - (x / r) * k, 0.5 + (y / r) * k);
    }
    const face = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: rt.texture, color: 0xf2fbff })),
      rad = R * sin(th),
      orange = C(0x7e3a14, 0.55),
      rim = new THREE.Mesh(new THREE.TorusGeometry(rad + 0.012, 0.022, 10, 48), orange),
      back = new THREE.Mesh(
        new THREE.SphereGeometry(rad * 1.04, 32, 10, 0, PI * 2, 0, PI / 2).rotateX(-PI / 2).scale(1, 1, 0.3),
        orange,
      ),
      hood = new THREE.Mesh(
        new THREE.CylinderGeometry(rad + 0.05, rad + 0.05, 0.2, 32, 1, true, 0, PI * 0.8).rotateX(PI / 2),
        C(0x7e3a14, 0.55, { side: 2 }),
      );
    rim.position.z = back.position.z = -0.055;
    hood.position.z = 0.03;
    hood.rotation.z = PI * 0.6;
    G.add(face, rim, back, hood);
    G.position.copy(mirror.pos);
    G.lookAt(X0 + 2.95, 1.05, -24.6);
    scene.add(G);
    lathe(
      'orange',
      [
        [0.04, 0],
        [0.04, 3.3],
        [0, 3.32],
      ],
      4.6,
      0,
      -30.4,
      12,
    );
    m.orange = orange;
    solids.push(ring(4.6 + X0, -30.4, 0.08));
    let n = 0,
      busy = false;
    const w = new THREE.Vector3();
    face.onBeforeRender = (R3, sc, cam) => {
      if (busy || !(cam.layers.mask & 2)) return; // not for the wet road's own reflection
      const far = cam.getWorldPosition(w).distanceTo(mirror.pos) * Math.tan((cam.fov * PI) / 360);
      if (n++ % (far < 2.6 ? 1 : far < 6 ? 2 : 24)) return;
      busy = true;
      mc.position.copy(mirror.pos);
      mc.quaternion.copy(G.quaternion);
      mc.rotateY(PI);
      const old = R3.getRenderTarget(),
        tm = R3.toneMapping,
        au = R3.shadowMap.autoUpdate;
      G.visible = false;
      R3.toneMapping = THREE.NoToneMapping;
      R3.shadowMap.autoUpdate = false;
      const mu = sc.matrixWorldAutoUpdate;
      sc.matrixWorldAutoUpdate = true; // somebody may stand elsewhere in here
      mirror.before?.();
      R3.setRenderTarget(rt);
      R3.clear();
      R3.render(sc, mc);
      R3.setRenderTarget(old);
      mirror.after?.();
      sc.matrixWorldAutoUpdate = mu;
      G.visible = true;
      R3.toneMapping = tm;
      R3.shadowMap.autoUpdate = au;
      busy = false;
    };
    mirror.group = G;
  }
  // --- Mr. Sato's shop: one room, open to the lane ---
  const sx = -3.1;
  box('green', 0.16, 3, 0.9, sx, 1.5, 1.25, 0, 2.6);
  box('green', 0.16, 3, 0.5, sx, 1.5, 7.95, 0, 2.6);
  box('green', 0.16, 0.5, 7.4, sx, 2.75, 4.5, 0, 2.6);
  wall(sx - 0.1, sx + 0.1, 0.8, 1.7);
  wall(sx - 0.07, sx + 0.1, 3.2, 8.2);
  wall(-9.7, -9.5, 0.8, 8.2);
  wall(-9.6, -3, 0.7, 0.9);
  wall(-9.6, -3, 8.1, 8.3);
  box('green', 0.1, 3, 7.4, -9.6, 1.5, 4.5, 0, 2.6);
  box('green', 6.5, 3, 0.1, -6.35, 1.5, 0.8, 0, 2.6);
  box('green', 6.5, 3, 0.1, -6.35, 1.5, 8.2, 0, 2.6);
  box('drystone', 6.9, 0.55, 0.3, -6.4, 0.27, 0.72, 0, 1.5);
  box('old', 6.6, 0.06, 7.6, -6.35, 3, 4.5);
  for (let i = 0; i < 6; i++) box('dark', 6.4, 0.13, 0.12, -6.35, 2.91, 1.4 + i * 1.25);
  for (const q of [-1, 1]) slab('slate', 7.8, 4.45, -6.35 + q * 2.05, 4.0, 4.5, -q * 0.42);
  for (const z of [0.8, 8.2]) {
    const g = new THREE.ShapeGeometry(new THREE.Shape([[-3.3, 0], [3.3, 0], [0, 1.6]].map((p) => new THREE.Vector2(...p)))); // prettier-ignore
    if (z < 4) g.rotateY(PI);
    g.translate(-6.35 + X0, 3, z);
    add(g, 'green');
  }
  {
    // a tin awning on two poles of bamboo
    const g = new THREE.PlaneGeometry(1.5, 7.6, 1, 300),
      p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setZ(i, 0.018 * sin(p.getY(i) * 78));
    g.rotateX(-PI / 2);
    g.rotateZ(-0.2);
    g.computeVertexNormals();
    g.translate(sx + 0.68 + X0, 3.36, 4.5);
    add(g, 'tin');
  }
  for (const z of [1.7, 3.2, 5.45, 7.7]) box('old', 0.1, 2.5, 0.1, sx, 1.25, z);
  box('old', 0.13, 0.12, 6.1, sx, 2.46, 4.7);
  // the counter to the lane, its boards kicked and patched
  for (let i = 0; i < 18; i++)
    box('old', 0.04, 0.84, 0.236, sx + 0.12 + 0.005 * sin(i * 7), 0.44, 3.34 + i * 0.247);
  box('dark', 0.62, 0.05, 4.52, sx - 0.08, 0.9, 5.45);
  paintOn(3.4, 0.85, [0, 0, 1024, 256], sx + 0.2, 2.86, 4.6, PI / 2);
  box('dark', 0.1, 0.95, 3.54, sx + 0.13, 2.86, 4.6);
  paintOn(0.62, 0.155, [512, 960, 256, 64], sx + 0.15, 0.62, 4.4, PI / 2, 0.02);
  lampAt(sx + 0.9, 2.6, 4.6, 5.5, 8, 0xffc27a, 2);
  lamps.at(-1).steady = 1;
  bulb(lamps.at(-1), 0.6);
  for (const [x, z] of [
    [-7.4, 5.6],
    [-5.4, 3],
  ]) {
    const L = lampAt(x, 2.7, z, 11, 8, 0xe2f0e6, 5);
    L.steady = 1;
    L.shop = 1;
    // a tube light on its batten
    const t = new THREE.Mesh(new THREE.CapsuleGeometry(0.016, 1.16, 4, 12).rotateZ(PI / 2), L.mat);
    t.position.set(x + X0, 2.76, z);
    scene.add(t);
    box('white', 1.3, 0.045, 0.06, x, 2.82, z);
    for (const s of [-1, 1]) box('white', 0.03, 0.07, 0.04, x + s * 0.62, 2.77, z);
    box('wire', 0.014, 0.014, 3.4, x + 0.5, 2.83, z + 1.6);
  }
  // his counter, the scale, jars, and chains of packets above it all
  box('old', 2.6, 0.95, 0.55, -7.6, 0.475, 6.35);
  for (let i = 0; i < 5; i++) box('dark', 0.05, 0.86, 0.03, -8.75 + i * 0.575, 0.48, 6.065);
  box('dark', 2.7, 0.05, 0.62, -7.6, 0.97, 6.35);
  solid(-7.6, 6.35, 2.6, 0.6);
  {
    const t = scale();
    t.position.set(X0 - 8.5, 0.995, 6.34);
    t.rotation.y = 0.25;
    scene.add(t);
  }
  const J = [];
  for (let i = 0; i < 4; i++) J.push([-6.98 + i * 0.205, 0.995, 6.42 + 0.02 * sin(i * 5), i]);
  for (let i = 0; i < 9; i++) J.push([sx - 0.1, 0.925, 3.62 + i * 0.44 + 0.04 * sin(i * 5), i * 5 + 2]);
  for (let i = 0; i < 6; i++) J.push([-7.3 + i * 0.3, 2.315, 3.1, i + 1]);
  scene.add(jars(J, X0));
  const H = [];
  for (let i = 0; i < 21; i++)
    H.push([sx + 0.05, 2.42, 3.34 + i * 0.207, PI / 2, 4 + ((i * 5) % 4), (i >> 1) * 3]);
  for (let i = 0; i < 6; i++) H.push([sx - 0.05, 2.42, 1.62 + 0.04 * i, PI / 2 + 0.5 * i, 7 - i, i]);
  for (let i = 0; i < 12; i++)
    H.push([-8.85 + i * 0.215, 2.72, 6.52, PI, 3 + ((i * 7) % 4), (i >> 1) * 5 + 1]);
  scene.add(packets(H, X0, m.signs));
  box('wire', 2.7, 0.012, 0.012, -7.6, 2.73, 6.52);
  paintOn(0.46, 0.69, [0, 640, 256, 384], -5.72, 1.72, 8.14, PI, 0.02);
  paintOn(0.5, 0.375, [768, 448, 256, 192], -5.05, 1.82, 8.14, PI, -0.03);
  scene.add(
    sacks(
      [
        [-3.62, 5.05, 0.27, 0.62, 0xb9a77c],
        [-3.66, 4.42, 0.26, 0.56, 0x9a5a24],
        [-3.72, 6.35, 0.3, 0.7, 0xc4b48c],
        [-3.7, 7.0, 0.29, 0.62, 0x6d6a3a],
        [-3.68, 7.62, 0.28, 0.66, 0xa98a4c],
        [-4.3, 7.75, 0.27, 0.58, 0x7a3a1c],
      ],
      X0,
    ),
  );
  for (const [x, z, r] of [[-3.62, 5.05, 0.28], [-3.66, 4.42, 0.29], [-3.72, 6.35, 0.31], [-3.7, 7, 0.3], [-3.68, 7.62, 0.29], [-4.3, 7.75, 0.28]]) solids.push(ring(x + X0, z, r)); // prettier-ignore
  const goods = [];
  const shelf = (x, z, w, ax) => {
    for (let y = 0; y < 5; y++) {
      ax ? box('old', 0.42, 0.03, w, x, 0.2 + y * 0.42, z) : box('old', w, 0.03, 0.42, x, 0.2 + y * 0.42, z);
      for (let i = 0; i < w / 0.15; i++)
        goods.push([
          ax ? x + sin(i * 9 + y) * 0.05 : x - w / 2 + 0.08 + i * 0.15,
          0.215 + y * 0.42,
          ax ? z - w / 2 + 0.08 + i * 0.15 : z + sin(i * 7 + y) * 0.05,
          i * 3 + y * 5 + ((i / 4) | 0),
        ]);
    }
    for (const s of [-1, 1])
      ax
        ? box('old', 0.42, 2.1, 0.03, x, 1.05, z + (s * w) / 2)
        : box('old', 0.03, 2.1, 0.42, x + (s * w) / 2, 1.05, z);
    ax ? solid(x, z, 0.5, w) : solid(x, z, w, 0.5);
  };
  shelf(-9.25, 3.6, 4.2, 1);
  shelf(-7.6, 7.93, 2.8, 0);
  shelf(-6.6, 1.15, 4, 0);
  shelf(-6.4, 3.1, 2.2, 0);
  scene.add(shopGoods(goods, X0, art.packs));
  // --- the haveli: a plastered gateway, a yard gone wild, a carved door under a slate veranda ---
  {
    // the gateway: a cusped arch that has lost half its plaster
    const o = new THREE.Shape([[-1.62, 0], [1.62, 0], [1.62, 3.35], [-1.62, 3.35]].map((p) => new THREE.Vector2(...p))), // prettier-ignore
      P = [],
      W = 0.99;
    for (let i = 0; i <= 63; i++) {
      const a = (i / 63) * PI,
        c = 1 - 0.075 * (1 - abs(sin(a * 4.5)));
      P.push(new THREE.Vector2(cos(a) * W * (i % 63 ? c : 1), 1.85 + sin(a) * 0.86 * c));
    }
    P.push(new THREE.Vector2(-W, 0.001), new THREE.Vector2(W, 0.001));
    o.holes.push(new THREE.Path(P));
    const g = new THREE.ExtrudeGeometry(o, { depth: 0.46, bevelEnabled: false }),
      u = g.attributes.uv;
    for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) / 2.6, u.getY(i) / 2.6);
    g.rotateY(-PI / 2);
    g.translate(4.8 + 0.23 + X0, 0, -84.1);
    add(g, 'lime');
  }
  for (const s of [-1, 1]) {
    solid(4.8, -84.1 + s * 1.37, 0.74, 0.76);
    solid(5.53, -84.1 + s * 0.93, 0.86, 0.05);
  }
  for (const s of [-1, 1]) {
    const z = -84.1 + s * 1.5;
    box('lime', 0.66, 3.5, 0.44, 4.8, 1.75, z, 0, 2.6);
    box('drystone', 0.74, 0.7, 0.52, 4.8, 0.35, z, 0, 1.5);
    for (const y of [2.05, 3.5]) box('lime', 0.76, 0.09, 0.54, 4.8, y, z, 0, 2.6);
    lathe('lime', smoothProfile([[0.24, 0], [0.26, 0.06], [0.2, 0.1], [0.27, 0.24], [0.22, 0.42], [0.07, 0.56], [0.045, 0.66], [0, 0.78]], 4), 4.8, 3.54, z, 20); // prettier-ignore
    // its iron leaves have rusted open
    for (let i = 0; i < 7; i++) box('wire', 0.022, 1.95, 0.022, 5.14 + i * 0.13, 1.03, -84.1 + s * 0.93);
    for (const y of [0.2, 1.1, 1.9]) box('wire', 0.9, 0.04, 0.02, 5.52, y, -84.1 + s * 0.93);
  }
  box('lime', 0.6, 0.1, 2.9, 4.8, 3.4, -84.1, 0, 2.6);
  paintOn(0.76, 0.52, [512, 448, 256, 192], 4.562, 3.03, -84.1, -PI / 2);
  // the yard walls: exactly as high as the hands that will lie on them
  const fence = (z) => {
    box('lime', 6.5, 1.42, 0.13, 8.1, 0.71, z, 0, 2.6);
    box('drystone', 6.5, 0.4, 0.17, 8.1, 0.2, z, 0, 1.5);
    for (let x = 4.95; x < 11.2;) {
      const w = min(11.35 - x, 0.22 + rnd(x * 9 + z) * 0.3);
      box('drystone', w - 0.012, 0.075 + rnd(x * 5) * 0.02, 0.17, x + w / 2, 1.455, z, 0, 1.5);
      x += w;
    }
    wall(4.8, 11.4, z - 0.06, z + 0.06);
  };
  fence(-77.6);
  fence(-90.4);
  box('lime', 0.2, 2.7, 6.1, 11.4, 1.35, -80.1, 0, 2.6);
  box('lime', 0.2, 2.7, 5.4, 11.4, 1.35, -87.75, 0, 2.6);
  box('lime', 0.2, 0.7, 1.9, 11.4, 2.35, -84.1, 0, 2.6);
  wall(11.22, 11.5, -91, -85.05);
  wall(11.22, 11.5, -83.15, -77);
  const doorW = [X0 + 11.3, X0 + 11.5, -85.05, -83.15];
  walls.push(doorW);
  for (const [z, d] of [[-80.1, 6.1], [-87.75, 5.4]]) box('drystone', 0.26, 0.62, d, 11.38, 0.31, z, 0, 1.5); // prettier-ignore
  box('stone', 0.34, 0.03, 1.9, 11.34, 0.015, -84.1);
  // the door frame, carved in three steps, with a brow above it
  for (const s of [-1, 1])
    for (let i = 0; i < 3; i++) {
      box(
        'dark',
        0.1 - i * 0.02,
        2.16 + i * 0.1,
        0.09,
        11.26 - i * 0.03,
        1.08 + i * 0.05,
        -84.1 + s * (0.965 + i * 0.09),
      );
      for (let j = 0; j < 9; j++)
        box(
          'dark',
          0.03,
          0.09,
          0.05,
          11.2 - i * 0.03,
          0.3 + j * 0.22 + i * 0.05,
          -84.1 + s * (0.965 + i * 0.09),
          0.78,
        );
    }
  for (let i = 0; i < 3; i++)
    box('dark', 0.1 + i * 0.03, 0.08, 2.1 + i * 0.2, 11.26 - i * 0.03, 2.055 + i * 0.085, -84.1);
  for (let i = 0; i < 15; i++) box('dark', 0.05, 0.07, 0.07, 11.14, 2.35, -85.2 + i * 0.157, 0.78);
  for (const [z, o] of [[-79.1, 0.5], [-81.3, 0.12], [-87.2, 1.2], [-89.2, 0.2]]) window_(11.3, 1.45, z, -1, 0.86, 1.2, o); // prettier-ignore
  // the veranda
  slab('slate', 14.2, 2.05, 10.52, 2.73, -84, 0.31);
  box('old', 0.12, 0.14, 13.6, 9.92, 2.42, -84);
  for (let i = 0; i < 18; i++) box('old', 0.07, 0.07, 0.07, 9.8, 2.42, -90.6 + i * 0.79);
  for (const z of [-79.2, -81.9, -86.2, -89.2]) {
    lathe('old', smoothProfile([[0.12, 0], [0.12, 0.2], [0.075, 0.26], [0.1, 0.42], [0.065, 0.6], [0.06, 1.7], [0.09, 1.84], [0.06, 1.92], [0.12, 2.06], [0.12, 2.36]], 4), 9.92, 0, z, 14); // prettier-ignore
    box('old', 0.12, 0.12, 0.8, 9.92, 2.28, z);
    solids.push(ring(9.92 + X0, z, 0.12));
  }
  // the floor above: shutters, a balcony nobody stands on, a roof against the sky
  box('lime', 0.24, 3.3, 14.2, 11.52, 4.35, -84, 0, 2.6);
  for (const [z, o] of [[-78.6, 0.2], [-80.9, 1.5], [-87.3, 0.1], [-89.5, 0.6]]) window_(11.4, 4.35, z, -1, 0.9, 1.45, o); // prettier-ignore
  {
    box('old', 0.8, 0.1, 2.3, 11.05, 3.42, -84.1);
    window_(11.4, 4.4, -84.1, -1, 1, 1.6, 0.9);
    for (const s of [-1, 1]) {
      box('old', 0.09, 1.75, 0.09, 10.7, 4.3, -84.1 + s * 1.08);
      box('old', 0.09, 0.62, 0.09, 11, 3.12, -84.1 + s * 0.9);
      box('old', 0.7, 0.06, 0.05, 11.04, 4.05, -84.1 + s * 1.08);
    }
    box('old', 0.06, 0.06, 2.2, 10.7, 4.05, -84.1);
    for (let i = 0; i < 15; i++)
      if (i !== 9 && i !== 4) box('old', 0.03, 0.56, 0.05, 10.7, 3.74, -85.1 + i * 0.143);
    slab('slate', 2.8, 1.25, 10.95, 5.35, -84.1, 0.36);
  }
  box('lime', 0.42, 0.14, 14.3, 11.42, 5.98, -84, 0, 2.6);
  for (let i = 0; i < 24; i++) box('old', 0.3, 0.12, 0.09, 11.3, 5.84, -90.8 + i * 0.59);
  slab('slate', 15.2, 3.9, 12.5, 6.65, -84, 0.42);
  // darkness behind the door, for as long as the real hallway is not standing there
  const blind = new THREE.Group();
  for (const [w, h, x, y] of [
    [0.1, 2.8, 12.9, 1.4],
    [1.5, 0.05, 12.2, 2.2],
  ]) {
    const q = new THREE.Mesh(new THREE.BoxGeometry(w, h, 4), m.wire);
    q.position.set(x + X0, y, -84.1);
    blind.add(q);
  }
  scene.add(blind);
  // two heavy leaves with iron studs and a chain. Whoever moves door.position.z (the old sliding door, 0..1.5 m)
  // swings them open into the hall
  const door = new THREE.Group(),
    leaves = [];
  door.position.set(X0 + 11.36, 0, -85.02);
  for (const s of [1, -1]) {
    const k = kit(),
      wood = m.dark,
      iron = m.wire;
    k.box(wood, 0.055, 2.02, 0.925, 0, 1.01, s * 0.4625);
    for (let r = 0; r < 3; r++)
      for (let c = 0; c < 2; c++) {
        const y = 0.38 + r * 0.63,
          z = s * (0.25 + c * 0.42);
        for (const f of [-1, 1]) {
          k.box(wood, 0.02, 0.5, 0.33, f * 0.036, y, z);
          k.box(wood, 0.02, 0.36, 0.2, f * 0.05, y, z);
          k.ball(wood, 0.06, f * 0.06, y, z, 0.35, 1, 1);
        }
      }
    for (const y of [0.07, 0.695, 1.325, 1.95])
      for (let i = 0; i < 7; i++) for (const f of [-1, 1]) k.put(iron, new THREE.SphereGeometry(0.014, 8, 6).scale(0.7, 1, 1).translate(f * 0.03, y, s * (0.07 + i * 0.13))); // prettier-ignore
    k.put(
      iron,
      new THREE.TorusGeometry(0.055, 0.008, 8, 20).rotateY(PI / 2).translate(-0.045, 1.05, s * 0.84),
    );
    if (s > 0)
      for (let i = 0; i < 9; i++) {
        const g = new THREE.TorusGeometry(0.02, 0.005, 6, 12).scale(0.65, 1, 1);
        if (i % 2) g.rotateY(PI / 2);
        k.put(iron, g.translate(-0.05 - 0.008 * sin(i), 1.92 - i * 0.031, 0.86));
      }
    const l = k.done();
    l.position.z = s > 0 ? 0 : 1.86;
    door.add(l);
    leaves.push([l, s]);
  }
  Object.defineProperty(door.position, 'z', {
    get: () => -85.02,
    set: (z) => {
      const k = max(0, min(1, (-85.02 - z) / 1.5));
      for (const [l, s] of leaves) {
        l.rotation.y = s * k * (s > 0 ? 1.5 : 1.38);
        // the hall is narrower than the gateway: open, the leaves stand in front of its walls, not inside them
        l.position.z = (s > 0 ? 0 : 1.86) + s * 0.2 * k;
      }
    },
    enumerable: true,
  });
  scene.add(door);
  const pl = lampAt(10.7, 2.25, -82.6, 9, 9, 0xffa95e, 3);
  {
    // a hurricane lantern on a hook
    const k = kit(),
      f = new THREE.Mesh(new THREE.SphereGeometry(0.03, 12, 10).scale(0.7, 1.5, 0.7), pl.mat),
      g = new THREE.Mesh(
        new THREE.SphereGeometry(0.075, 20, 14).scale(1, 1.2, 1),
        new THREE.MeshPhysicalMaterial({
          color: 0xffd9a8,
          roughness: 0.1,
          transparent: true,
          opacity: 0.2,
          depthWrite: false,
        }),
      );
    k.turn(
      m.tin,
      smoothProfile(
        [
          [0, -0.16],
          [0.085, -0.16],
          [0.09, -0.11],
          [0.04, -0.085],
        ],
        3,
      ),
      0,
      0,
      0,
    );
    k.turn(
      m.tin,
      smoothProfile(
        [
          [0.055, 0.085],
          [0.06, 0.11],
          [0.03, 0.15],
          [0, 0.17],
        ],
        3,
      ),
      0,
      0,
      0,
    );
    for (const s of [-1, 1]) k.tube(m.wire, [[0, -0.12, s * 0.08], [0, 0, s * 0.115], [0, 0.13, s * 0.05]], 0.006); // prettier-ignore
    k.tube(
      m.wire,
      [
        [0, 0.12, -0.06],
        [0, 0.27, 0],
        [0, 0.12, 0.06],
      ],
      0.004,
    );
    k.box(m.wire, 0.006, 0.3, 0.006, 0, 0.42, 0);
    const o = k.done(false);
    o.add(f, g);
    o.position.set(X0 + 10.7, 2.1, -82.6);
    scene.add(o);
  }
  pl.porch = 1;
  for (let i = 0; i < 6; i++) {
    const g = new THREE.CylinderGeometry(0.34, 0.38, 0.05, 9);
    g.rotateY(i * 2);
    g.translate(X0 + 5.6 + i * 0.98, 0.012, -84.1 + sin(i * 2.4) * 0.16);
    add(g, 'stone');
  }
  {
    const N = 6600,
      g = new THREE.PlaneGeometry(0.018, 0.3);
    g.translate(0, 0.15, 0);
    const I = new THREE.InstancedMesh(g, m.leaf, N),
      q = new THREE.Object3D();
    for (let i = 0; i < N; i++) {
      // the yard first, then the feet of the walls all down the lane
      const yard = i < 2600,
        v = (i * 0.7549) % 1,
        z = yard ? -90.2 + ((i * 0.618) % 1) * 12.5 : 24 - ((i * 0.618) % 1) * 106,
        x = yard ? 5 + v * 6.2 : i % 2 ? 4.68 - v * v * 0.55 : -2.98 + v * v * 0.7;
      if (
        yard ? abs(z + 84.1) < 0.75 : noise(z * 0.7 + 90, 5) < 0.42 || (i % 2 === 0 && z > 0.8 && z < 8.2)
      ) {
        q.scale.setScalar(0);
      } else q.scale.set(1, 0.5 + ((i * 0.37) % 1), 1);
      q.position.set(X0 + x, 0, z);
      q.rotation.set(sin(i) * 0.3, i, cos(i * 3) * 0.3);
      q.updateMatrix();
      I.setMatrixAt(i, q.matrix);
    }
    I.computeBoundingSphere();
    I.receiveShadow = true;
    scene.add(I);
  }
  await tick();
  for (const k in bag) {
    const o = new THREE.Mesh(mergeGeometries(bag[k]), m[k]);
    o.castShadow = !['mud', 'wire', 'signs'].includes(k);
    o.receiveShadow = true;
    scene.add(o);
  }
  return { lamps, glow, door, mirror, lids, doorW, blind, mats: m, signs: m.signs, tiny: laneLife(scene, lamps, m.road) };
}
