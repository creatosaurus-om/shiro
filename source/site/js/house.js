// Grandmother Kiku's haveli and its courtyard. North is -z; the garden lies to the south.
import * as THREE from 'three';
import { bellGate, gateThreads } from './bamboo.js';
import { still } from './real.js';
import { picture, packed } from './img.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { loadSurface, paper } from './textures.js';
import { smoothProfile, cloth, cushion, futon, television, dialPhone, carton } from './props.js';
import { makeBox, makeDiya, useTimber, Bench, mats as old } from './containers.js';
import {
  charpai,
  familyShelf,
  chulha,
  mud,
  pot,
  ladle,
  grindstone,
  sariStand,
  puppet,
  backdrop,
  slatCupboard,
  wallLeaf,
} from './home.js';
import { reflective } from './gfx.js';
import {
  plank,
  jaali,
  clothT,
  drape,
  doubleDoor,
  hurricane,
  lanternMat,
  lanternT,
  dhurrieT,
  niche,
  sootT,
  pillar,
  shrub,
  tulsi,
  handPump,
} from './haveli.js';
import { buildMaze, C0, DOOR } from './maze.js';
import { walls, solids, ring, tie, segHit } from './solid.js';
export { walls, solids };
export const nodes = {
  bed: [-3.3, -2.3],
  bedDoor: [-2.2, -1],
  hallW: [-2.2, -0.15],
  hallM: [1, -0.15],
  hallE: [4.4, -0.15],
  altarDoor: [1, -1],
  altar: [1, -2.9],
  side: [-1, -3],
  kitDoor: [5, -1],
  kitchen: [4.9, -2.6],
  livDoor: [-2, 0.7],
  living: [-1.9, 1.7],
  genDoor: [4.4, 0.7],
  genIn: [4.4, 1.35],
  stair: [2.2, 1.0],
  genkan: [4.4, 3.6],
  gate: [4.4, 5.5],
  grave: [-6.2, 9.7],
  hole: [-4.7, 5.3],
  yard: [-1, 6.6],
  yardE: [4.4, 6.6],
};
export const links =
  'bed bedDoor,bedDoor hallW,hallW hallM,hallM hallE,hallM altarDoor,altarDoor altar,altar side,side bed,hallE kitDoor,kitDoor kitchen,hallW livDoor,livDoor living,hallE genDoor,genDoor genIn,genIn genkan,genIn stair,genkan gate,gate yardE,yard grave,hole yard,yard yardE'
    .split(',')
    .map((s) => s.split(' '));
// the staircase: one ramp, built identically in both floors' spaces so walking through is seamless
export const STX = -119.6,
  STY = -2.6,
  STZ = 0.15;
// the courtyard reaches as far east as the stairs do: whoever stands in it (yardAt, every frame) has the ground under him, no steps
let yard = false;
export const yardAt = (p) => (yard = p.z > 4.7 && p.x > 5 && p.x < 40);
export const floorY = (x) => {
  if (yard && x > 5 && x < 40) return 0;
  let o = 0;
  if (x > 398 && x < 440) return -Math.max(0, Math.min(32.1, x - 404)) * 0.54167;
  if (x < -106.9) {
    x -= STX;
    o = STY;
  } else if (x > 50 || x < 7) return 0;
  return Math.max(0, Math.min(1, (x - 7.4) / 4.8)) * 2.6 + o;
};
// the same, but the boards themselves: where a paw stands
export const treadY = (x) => {
  if (yard && x > 5 && x < 40) return 0;
  if (x > 404 && x < 436.1) return -(Math.floor((x - 404) / 0.3) + 0.5) * 0.3 * 0.54167 + 0.012;
  let o = 0;
  if (x < -106.9) {
    x -= STX;
    o = STY;
  } else if (x > 50 || x < 7) return floorY(x);
  if (x < 7.37) return o;
  return Math.min(16, Math.floor((x - 7.37) / 0.3) + 1) * 0.1625 + (x < 12.2 ? 0.018 : 0) + o;
};
// the nearest place to x that is at least r away from both edges of its board
export const boardX = (x, r) => {
  if (yard && x > 5 && x < 40) return x;
  const e =
    x > 404 && x < 436.1
      ? 404
      : x > 7.37 && x < 12.17
        ? 7.37
        : x > STX + 7.37 && x < STX + 12.17
          ? STX + 7.37
          : 0;
  if (!e)
    return x > 7.37 - r && x < 7.4 ? 7.37 - r : x > STX + 7.37 - r && x < STX + 7.4 ? STX + 7.37 - r : x;
  const k = e + Math.floor((x - e) / 0.3) * 0.3;
  return Math.max(k + r, Math.min(k + 0.3 - r, x));
};
export const clear = (a, b, pad) => !walls.some((w) => segHit(a.x, a.z, b.x, b.z, w, pad));
// routes may pass through doors; sight may not
const way = (a, b, pad) => !walls.some((w) => !w.door && segHit(a.x, a.z, b.x, b.z, w, pad));
const steps = {}; // from node to node: the links never change, so each way is looked up once
export function route(from, to) {
  // the lane, the maze and the woods have no nodes: never send anyone to those of the house, a kilometre away
  if (from.x > 50 || way(from, to)) return [to];
  const near = (p) => {
    let k,
      d = 1e9;
    for (const n in nodes) {
      const q = { x: nodes[n][0], z: nodes[n][1] },
        h = Math.hypot(q.x - p.x, q.z - p.z),
        e = h < d ? h + (way(p, q, 0.02) ? 0 : 50) : d;
      if (e < d) {
        d = e;
        k = n;
      }
    }
    return k;
  };
  const s = near(from),
    e = near(to);
  const out = (steps[s + ' ' + e] ||= chain(s, e)).map((n) => ({ x: nodes[n][0], z: nodes[n][1] }));
  out.push(to);
  while (out.length > 1 && (way(from, out[1], 0.2) || Math.hypot(from.x - out[0].x, from.z - out[0].z) < 0.4))
    out.shift();
  return out;
}
function chain(s, e) {
  const prev = { [s]: null },
    Q = [s];
  while (Q.length) {
    const n = Q.shift();
    if (n === e) break;
    for (const [a, b] of links)
      for (const [x, y] of [
        [a, b],
        [b, a],
      ])
        if (x === n && !(y in prev)) {
          prev[y] = n;
          Q.push(y);
        }
  }
  const out = [];
  for (let n = e; n; n = prev[n]) out.unshift(n);
  return out;
}
export const U = -100; // the upper floor is built off to one side and reached by the stairs
Object.assign(nodes, {
  stairB: [6.75, -0.15],
  stairT: [12.4, -0.15],
  uStairB: [U - 12.6, 0],
  uTop: [U - 6.7, 0],
  uE: [U + 5.8, 0],
  uShutD: [U + 5.8, 0.8],
  uShut: [U + 5.8, 2.1],
  uM: [U + 0.5, 0],
  uW: [U - 4.5, 0],
  uDollD: [U - 4.5, -0.8],
  uDoll: [U - 4.5, -2.4],
  uGap: [U - 2, -2.6],
  uKikuD: [U + 0.5, -0.8],
  uKiku: [U + 0.5, -1.9],
  uBathD: [U + 5, -0.8],
  uBath: [U + 5, -2],
  uStorD: [U - 4.2, 0.8],
  uStor: [U - 4.2, 2.6],
  uGap2: [U - 1.5, 2.8],
  uStudyD: [U + 1.2, 0.8],
  uStudy: [U + 1.2, 2.6],
});
links.push(['hallE', 'stairB'], ['stairB', 'stairT']);
links.push(
  ...'uStairB uTop,uTop uW,uE uM,uE uShutD,uShutD uShut,uM uW,uW uDollD,uDollD uDoll,uDoll uGap,uGap uKiku,uKiku uKikuD,uKikuD uM,uE uBathD,uBathD uBath,uW uStorD,uStorD uStor,uStor uGap2,uGap2 uStudy,uStudy uStudyD,uStudyD uM'
    .split(',')
    .map((s) => s.split(' ')),
);
export async function makeHouse(scene, floors, tick, upRoot, mazeRoot) {
  const T = {};
  await Promise.all(
    ['floor', 'timber', 'mud', 'lime', 'plain', 'ground', 'stone', 'slab', 'patal', 'carved'].map(
      async (k) => {
        T[k] = await loadSurface(k);
        await tick();
      },
    ),
  );
  useTimber(T.timber);
  const M = (t, o = {}) => new THREE.MeshStandardMaterial({ ...T[t], ...o });
  const m = {
    floor: reflective(M('floor', { envMapIntensity: 0.5 }), 1.5),
    tatami: reflective(M('mud', { envMapIntensity: 0.5 }), 0.25), // mud floor, washed by hand
    ground: reflective(M('ground', { envMapIntensity: 0.8 }), 1.7),
    stone: reflective(M('slab', { envMapIntensity: 0.6 }), 0.9),
    timber: M('timber'),
    dark: M('timber', { color: 0x6a5a52 }),
    plaster: M('lime', { color: 0xdcd2c0 }), // painted walls with the red band: v = 0 is the floor
    lime: M('plain', { color: 0xdcd2c0 }),
    lime2: M('plain', { color: 0xd8d2c0 }),
    geru: M('plain', { color: 0x9a3a22 }),
    carved: M('carved'),
    rubble: M('slab', { color: 0xc2beb0 }),
    pump: M('plain', { color: 0x54685e, metalness: 0.45, roughness: 0.75 }),
    soot: new THREE.MeshStandardMaterial({ map: sootT(), roughness: 1 }),
    rock: M('stone', { color: 0xb8c0b8 }),
    lacquer: new THREE.MeshPhysicalMaterial({ color: 0x0d0808, roughness: 0.18, clearcoat: 1 }),
    gold: new THREE.MeshStandardMaterial({ color: 0xd9a441, metalness: 1, roughness: 0.3 }),
    iron: new THREE.MeshStandardMaterial({ color: 0x17181a, metalness: 0.7, roughness: 0.5 }),
    leaf: new THREE.MeshStandardMaterial({ color: 0x1a2a1c, roughness: 0.8 }),
    roof: M('patal'),
    torii: new THREE.MeshStandardMaterial({ color: 0x8e1519, roughness: 0.65 }),
    linen: new THREE.MeshStandardMaterial({ color: 0xb9b3a6, roughness: 0.95 }),
    quilt: new THREE.MeshStandardMaterial({ color: 0x5b2230, roughness: 0.95 }),
    dhA: new THREE.MeshStandardMaterial({
      map: dhurrieT(['#5b2a24', '#2a3148', '#b09a72', '#7d5a2c']),
      roughness: 1,
    }),
    dhB: new THREE.MeshStandardMaterial({
      map: dhurrieT(['#34405a', '#7a2f28', '#a8a08a', '#22283a']),
      roughness: 1,
    }),
    dhC: new THREE.MeshStandardMaterial({
      map: dhurrieT(['#7c6a48', '#4f2a20', '#2c4744', '#9a8860']),
      roughness: 1,
    }),
    felt: new THREE.MeshStandardMaterial({ map: cloth('#6e0f16', '#b5682f', 'buti'), roughness: 0.95 }),
    cushion: new THREE.MeshStandardMaterial({ color: 0x39455f, roughness: 0.95 }),
    steel: new THREE.MeshStandardMaterial({ color: 0x9a9da0, metalness: 0.9, roughness: 0.32 }),
    ceramic: new THREE.MeshPhysicalMaterial({ color: 0x8c9c98, roughness: 0.2, clearcoat: 0.8 }),
  };
  const bag = {},
    put = (g, k) => (bag[k] ||= []).push(g.index ? g.toNonIndexed() : g);
  const flush = () => {
    for (const k in bag) {
      const o = new THREE.Mesh(
        mergeGeometries(
          bag[k].map((g) => {
            for (const a of Object.keys(g.attributes))
              if (!['position', 'normal', 'uv'].includes(a)) g.deleteAttribute(a);
            return g;
          }),
        ),
        m[k],
      );
      o.castShadow = o.receiveShadow = true;
      scene.add(o);
      delete bag[k];
    }
  };
  // box with UVs in metres so the texture scale stays true
  const box = (k, w, h, d, x, y, z, ry = 0, turn = 0, S = /^(plaster|lime)$/.test(k) ? 3.6 : 1.8) => {
    const g = new THREE.BoxGeometry(w, h, d),
      n = g.attributes.normal,
      p = g.attributes.position,
      u = g.attributes.uv,
      long = h > Math.max(w, d) ? 1 : 0;
    for (let i = 0; i < p.count; i++) {
      const X = p.getX(i) + x * 0.7,
        Y = p.getY(i) + y,
        Z = p.getZ(i) + z * 0.7;
      let a, b;
      if (Math.abs(n.getY(i)) > 0.5) [a, b] = d > w && k !== 'tatami' ? [Z, X] : [X, Z];
      else [a, b] = Math.abs(n.getX(i)) > 0.5 ? [Z, Y] : [X, Y];
      if ((long && S !== 3.6) || turn) [a, b] = [b, a]; // the red band of a wall always lies along the floor
      u.setXY(i, a / S, b / S);
    }
    if (ry) g.rotateY(ry);
    g.translate(x, y, z);
    put(g, k);
  };
  const lathe = (k, pts, x, y, z, s = 40) => {
    if (/ceramic|iron|gold/.test(k)) pts = smoothProfile(pts);
    const g = new THREE.LatheGeometry(
      pts.map((p) => new THREE.Vector2(...p)),
      s,
    );
    g.translate(x, y, z);
    put(g, k);
  };
  const solid = (x, z, w, d) => solids.push([x - w / 2, x + w / 2, z - d / 2, z + d / 2]),
    pole = (x, z, r, ...to) => solids.push(ring(x, z, r, ...to));
  const plane = (k, x0, x1, z0, z1, S = k === 'tatami' ? 3.6 : k === 'stone' ? 2.4 : 1.8, turn) => {
    const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0);
    g.rotateX(-Math.PI / 2);
    g.translate((x0 + x1) / 2, 0, (z0 + z1) / 2);
    const p = g.attributes.position,
      u = g.attributes.uv;
    for (let i = 0; i < p.count; i++)
      turn ? u.setXY(i, p.getZ(i) / S, p.getX(i) / S) : u.setXY(i, p.getX(i) / S, p.getZ(i) / S);
    const o = new THREE.Mesh(g, m[k]);
    o.receiveShadow = true;
    scene.add(o);
    floors.push(o);
  };
  plane('tatami', -6, -1, -5, -1);
  plane('tatami', -1, 3, -5, -1);
  plane('floor', 3, 7, -5, -1);
  plane('floor', -6, 7, -1, 0.7);
  plane('tatami', -6, 1.5, 0.7, 4.7);
  plane('stone', 1.5, 7, 0.7, 4.7);
  // the garden is a place of its own inside the house's space: it steps aside when another place is shown there.
  // the hedge is what closes it off behind the red gate, until the gate opens onto the forest
  const PI2 = Math.PI / 2,
    inner = scene,
    garden = new THREE.Group(),
    hedge = new THREE.Group();
  scene.add(garden);
  garden.add(hedge);
  scene = garden;
  plane('ground', -16, 17, 4.7, 13.6, 4.2);
  scene = hedge;
  plane('ground', -16, 17, 13.6, 24, 4.2);
  scene = inner;

  // walls: thick lime plaster, wooden half pillars, heavy door frames with a carved lintel
  const H = 2.45,
    D = 1.9,
    wall = (ax, c, a, b, gaps = [], skip) => {
      const seg = (s, e) => {
        if (e - s < 0.02) return;
        walls.push(ax ? [c - 0.05, c + 0.05, s, e] : [s, e, c - 0.05, c + 0.05]);
        if (skip) return;
        const L = e - s,
          q = (s + e) / 2;
        const B = (k, l, h, y, t) => (ax ? box(k, t, h, l, c, y, q) : box(k, l, h, t, q, y, c));
        B('plaster', L, H, H / 2, 0.08);
        B('rubble', L, 0.09, 0.045, 0.115);
        const n = Math.max(1, Math.round(L / 2.7));
        for (let i = 0; i <= n; i++) {
          if (L < 1.3 && i) break;
          const o = L < 1.3 ? q : s + 0.09 + ((L - 0.18) * i) / n,
            P = (k, w, h, y, t) => (ax ? box(k, t, h, w, c, y, o) : box(k, w, h, t, o, y, c));
          if ((L < 1.3 || i === 0 || i === n) && gaps.length && L < 6) continue; // the door frames stand there
          P('rock', 0.17, 0.16, 0.08, 0.16);
          P('dark', 0.11, H - 0.4, H / 2, 0.135);
          P('dark', 0.15, 0.06, 0.2, 0.15);
          P('dark', 0.15, 0.05, H - 0.42, 0.15);
          P('dark', 0.24, 0.07, H - 0.32, 0.15);
          P('dark', 0.42, 0.09, H - 0.235, 0.15);
        }
        B('dark', L, 0.1, H - 0.14, 0.13);
      };
      let s = a;
      for (const [g, w] of gaps) {
        seg(s, g - w / 2);
        ax
          ? box('plaster', 0.08, H - D, w, c, (H + D) / 2, g)
          : box('plaster', w, H - D, 0.08, g, (H + D) / 2, c);
        for (const q of [-1, 1]) {
          const o = g + q * (w / 2 + 0.055);
          ax
            ? box('dark', 0.2, D + 0.1, 0.11, c, D / 2 + 0.05, o)
            : box('dark', 0.11, D + 0.1, 0.2, o, D / 2 + 0.05, c);
          ax ? solid(c, o, 0.21, 0.12) : solid(o, c, 0.12, 0.21);
          ax ? box('rock', 0.23, 0.13, 0.15, c, 0.065, o) : box('rock', 0.15, 0.13, 0.23, o, 0.065, c);
        }
        ax
          ? box('dark', 0.21, 0.13, w + 0.42, c, D + 0.065, g)
          : box('dark', w + 0.42, 0.13, 0.21, g, D + 0.065, c);
        ax
          ? box('timber', 0.17, 0.05, w + 0.3, c, D + 0.155, g)
          : box('timber', w + 0.3, 0.05, 0.17, g, D + 0.155, c);
        for (const q of [-1, 1]) {
          // a small carved panel over the door, on both sides
          const t = new THREE.PlaneGeometry(0.22, 0.22);
          if (q < 0) t.rotateY(Math.PI);
          if (ax) t.rotateY(Math.PI / 2);
          t.translate(ax ? c + q * 0.052 : g, D + 0.3, ax ? g : c + q * 0.052);
          put(t, 'carved');
        }
        s = g + w / 2;
      }
      seg(s, b);
    };
  wall(0, -5, -6, 7);
  wall(0, -1, -6, 7, [
    [-2.2, 1.2],
    [1, 1.2],
    [5, 1.2],
  ]);
  wall(0, 0.7, -6, 7, [
    [-2, 1.7],
    [4.4, 1.6],
  ]);
  wall(1, -6, -5, -3.3);
  // the west end of the hallway is the front door, to the yard and the road
  wall(1, -6, -1.7, 4.7, [[-0.15, 1.5]]);
  const frontW = [-6.05, -5.95, -0.9, 0.6];
  walls.push(frontW);
  walls.push([-6.05, -5.95, -3.3, -1.7]);
  box('plaster', 0.08, 0.75, 1.6, -6, 0.375, -2.5);
  box('plaster', 0.08, 0.7, 1.6, -6, 2.1, -2.5);
  for (const y of [0.78, 1.73]) box('timber', 0.14, 0.07, 1.7, -6, y, -2.5);
  for (const z of [-3.3, -1.7]) box('timber', 0.14, 1, 0.07, -6, 1.25, z);
  wall(1, 7, -5, -1);
  wall(1, 7, 0.7, 4.7);
  wall(1, -1, -5, -1, [[-3, 1]]);
  wall(1, 3, -5, -1);
  wall(1, 1.5, 0.7, 4.7);
  wall(0, 4.7, -6, -5.4);
  wall(0, 4.7, 1.1, 3.6);
  wall(0, 4.7, 5.2, 7);
  const doorW = [3.6, 5.2, 4.65, 4.75];
  for (const x of [3.545, 5.255]) solid(x, 4.77, 0.13, 0.38);
  walls.push([-5.4, 1.1, 4.65, 4.75], doorW);
  box('timber', 13.2, 0.06, 9.9, 0.5, H + 0.02, -0.15);
  for (let i = 0; i < 15; i++) box('dark', 0.12, 0.13, 9.7, -5.9 + i * 0.92, H - 0.05, -0.15);
  box('dark', 13.8, 0.12, 0.9, 0.5, H + 0.02, 5.1); // ceiling, eaves

  // the courtyard side: thin old cotton glows with moonlight behind iron bars or pierced wood
  const glow = [],
    shojiT = clothT();
  const shojiM = new THREE.MeshStandardMaterial({
    map: shojiT,
    color: 0x8a8f98,
    emissiveMap: shojiT,
    emissive: 0x7fa0d8,
    emissiveIntensity: 0.42,
    roughness: 1,
    side: 2,
  });
  glow.push(shojiM);
  const paneG = drape(0.9286 - 0.04, D - 0.44);
  let paneN = 0;
  const pane = (x, w) => {
    const g = new THREE.Mesh(paneG, shojiM),
      h = D - 0.45,
      y = 0.42 + h / 2;
    g.position.set(x, y, 4.722); // outside the bars: they stand black against the glow
    g.receiveShadow = true;
    scene.add(g);
    for (const s of [-1, 1]) box('dark', 0.07, D, 0.12, x + s * (w / 2), D / 2, 4.7);
    for (const y of [0.04, 0.42, D - 0.04]) box('dark', w, 0.08, 0.1, x, y, 4.7);
    put(new THREE.BoxGeometry(w - 0.08, 0.32, 0.05).translate(x, 0.23, 4.7), 'carved');
    if (paneN++ % 2)
      put(
        jaali(w - 0.06, h - 0.04)
          .clone()
          .translate(x, y, 4.678),
        'dark',
      );
    else {
      for (let i = 1; i < 10; i++)
        put(
          new THREE.CylinderGeometry(0.0095, 0.0095, h, 7).translate(x - w / 2 + (w * i) / 10, y, 4.685),
          'iron',
        );
      box('iron', w, 0.035, 0.008, x, 0.42 + h * 0.56, 4.685);
      // its wooden shutters stand open, into the room
      for (const s of [-1, 1]) {
        const a = s * (1.42 + 0.12 * Math.sin(x * 9 + s)),
          at = (g) =>
            g
              .translate(s * 0.15, 0, 0)
              .rotateY(a)
              .translate(x + s * (-w / 2 + 0.05) * -1, y, 4.64);
        put(at(plank(0.3, h - 0.03, 0.028)), 'dark');
        const e = [x + s * (w / 2 - 0.05), 4.64];
        pole(...e, 0.03, e[0] + s * 0.27 * Math.cos(a), e[1] - s * 0.27 * Math.sin(a));
        for (const q of [-1, 1])
          put(at(new THREE.BoxGeometry(0.24, h / 2 - 0.08, 0.036).translate(0, (q * h) / 4, 0)), 'carved');
      }
    }
  };
  for (let i = 0; i < 7; i++) pane(-5.4 + 0.4643 + i * 0.9286, 0.9286, 1);
  // the main door to the courtyard. The story moves leaves[1] between x = 4.8 (shut) and 3.95 (open): both leaves turn with it
  const leaves = [4, 4.8].map((x) => {
    const g = new THREE.Group();
    g.position.set(x, D / 2, 4.7);
    scene.add(g);
    return g;
  });
  // a thing that takes its pose from another one, just before it is drawn
  const linked = (g, pose) => {
      g.updateMatrixWorld = function (f) {
        pose(g);
        THREE.Object3D.prototype.updateMatrixWorld.call(this, f);
      };
      return g;
    },
    main = linked(doubleDoor(m, 1.6, D - 0.02, { lattice: shojiM }), (g) =>
      g.userData.open((4.8 - leaves[1].position.x) / 0.85, 1, 1.75),
    );
  main.position.set(4.4, D / 2, 4.7);
  scene.add(main);
  for (const s of [-1, 1]) box('dark', 0.12, D + 0.1, 0.22, 4.4 + s * 0.86, D / 2 + 0.05, 4.7);
  box('dark', 2.1, 0.14, 0.24, 4.4, D + 0.07, 4.7);
  box('plaster', 6.5, H - D, 0.08, -2.15, (H + D) / 2, 4.7);
  box('plaster', 1.6, H - D, 0.08, 4.4, (H + D) / 2, 4.7);
  box('timber', 6.5, 0.1, 0.13, -2.15, D + 0.05, 4.7);
  put(new THREE.PlaneGeometry(0.24, 0.24).translate(4.4, D + 0.31, 4.745), 'carved');
  put(new THREE.PlaneGeometry(0.24, 0.24).rotateY(Math.PI).translate(4.4, D + 0.31, 4.655), 'carved');

  // bedroom window: two halves of a thin curtain behind iron bars; a shape can pass behind them
  const winU = { s: { value: -9 }, k: { value: 1 }, lit: { value: 1 }, hd: { value: 0 } },
    winM = (z) =>
      new THREE.ShaderMaterial({
        uniforms: { ...winU, z: { value: z } },
        side: 2,
        vertexShader:
          'varying vec2 u;void main(){u=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        // the shape walks by; the hand is pressed into the cloth: it stretches over the fingers, and pulls folds towards them
        fragmentShader: `varying vec2 u;uniform float s,k,z,lit,hd;
float cap(vec2 p,vec2 a,vec2 b,float r,float e){vec2 q=b-a;float t=clamp(dot(p-a,q)/dot(q,q),0.,1.);return length(p-a-q*t)-mix(r,e,t);}
float un(float a,float b,float k){float h=clamp(.5+.5*(b-a)/k,0.,1.);return mix(b,a,h)-k*h*(1.-h);}
float fin(float d,vec2 p,vec2 a,vec2 b,vec2 c){d=un(d,cap(p,a,b,.0125,.0105),.012);return un(d,cap(p,b,c,.0105,.007),.004);}
float hand(vec2 p){
  float d=length((p-vec2(.002,-.012))*vec2(1.,.8))-.042;
  d=un(d,length(p-vec2(-.022,-.052))-.022,.022);
  d=fin(d,p,vec2(-.032,.022),vec2(-.052,.082),vec2(-.056,.128));
  d=fin(d,p,vec2(-.011,.03),vec2(-.016,.1),vec2(-.012,.158));
  d=fin(d,p,vec2(.011,.028),vec2(.02,.094),vec2(.029,.145));
  d=fin(d,p,vec2(.031,.016),vec2(.052,.066),vec2(.069,.1));
  return fin(d,p,vec2(-.036,-.028),vec2(-.078,-.004),vec2(-.102,.036));}
void main(){
  vec2 p=vec2(z-u.x*1.,u.y+1.255)-vec2(s,0.);
  // a blanket over a head that hangs to one side: no neck, one shoulder too high
  vec2 w=p+vec2(.012*sin(p.y*9.),0.);
  float hd0=(length((w-vec2(.035+.1*(w.y-1.5),1.52))/vec2(.098,.15))-1.)*.1,nk=(length((w-vec2(.02,1.36))/vec2(.15,.14))-1.)*.13,b=(length((w-vec2(-.01-.14*(w.y-1.1),.8))/vec2(.29,.5))-1.)*.26;
  float d=un(un(hd0,nk,.07),b,.1),m=smoothstep(-.022,.06,d);
  float on=min(hd,1.),dr=max(hd-1.,0.);
  vec2 q=(vec2(z-u.x,u.y+1.255)-vec2(-2.98,1.33-.13*dr))/1.4;
  float r=length(q),a=atan(q.y,q.x),e=.004,sd=hand(q);
  vec2 g=vec2(hand(q+vec2(e,0.))-sd,hand(q+vec2(0.,e))-sd)/e;
  // cloth over the hand: steep at its edge, flat on top; it hangs in a wide shallow tent around it
  float edge=smoothstep(.03,.004,sd)*smoothstep(-.013,.002,sd)*on,tent=exp(-max(sd,0.)*17.)*on;
  float touch=smoothstep(.006+.03*(1.-on),-.007,sd)*on;
  float pull=sin(a*9.+sin(a*4.+1.)*1.6+dr*.6)*exp(-max(sd,0.)*13.)*smoothstep(.004,.03,sd)*on;
  pull+=sin(q.x*150.+sin(q.y*20.)*1.4)*exp(-abs(q.x)*16.)*smoothstep(-.03,-.09,q.y)*exp(min(q.y,0.)*3.5)*on*.8;
  float f=sin(u.x*46.+sin(u.y*3.+u.x*8.)*.9)*.5+sin(u.x*21.+1.)*.5;
  f=mix(f,pull*1.25,clamp(tent*1.1,0.,1.));
  vec3 c=vec3(.085,.13,.215)*(.8+.25*u.y)*(1.+.34*f)*(.94+.06*sin(u.y*700.))*(1.-.35*smoothstep(-.33,-.36,u.y)*step(-.4,u.y));
  c*=mix(.05,1.,mix(1.,m,k));
  // the arm behind it is only a shadow; the skin that touches is nearly black
  float arm=smoothstep(.05,-.02,cap(q,vec2(.0,-.06),vec2(.07,-.42),.03,.05));
  c*=1.-on*.45*arm*(1.-touch);
  c*=1.-.82*touch*(1.-.25*smoothstep(-.004,-.02,sd));
  float side=dot(normalize(g+1e-4),normalize(vec2(-.5,.86)));
  c+=vec3(.10,.13,.19)*edge*max(side,0.)*.9;
  c*=1.-.5*edge*max(-side,0.);
  gl_FragColor=vec4(c*lit,1.);}`,
      });
  const sash = [-2.9, -2.1].map((z, i) => {
    const o = new THREE.Group(),
      p = new THREE.Mesh(drape(0.82, 0.94, 6, 0.012), winM(z));
    p.rotation.y = Math.PI / 2;
    o.add(p);
    o.position.set(-5.99 + i * 0.035, 1.255, z);
    scene.add(o);
    return o;
  });
  {
    const r = new THREE.CylinderGeometry(0.009, 0.009, 1.76, 8);
    put(r.rotateX(Math.PI / 2).translate(-5.945, 1.7, -2.5), 'iron');
    for (let i = 1; i < 10; i++)
      put(new THREE.CylinderGeometry(0.008, 0.008, 0.94, 7).translate(-6.035, 1.25, -3.3 + i * 0.16), 'iron');
    for (const y of [1.0, 1.5]) box('iron', 0.008, 0.028, 1.6, -6.035, y, -2.5);
    box('rock', 0.2, 0.05, 1.8, -5.98, 0.72, -2.5);
  }
  // striped cotton rugs, and niches in the walls where the lamps used to burn
  const rug = (k, x, z, w, d, ry = 0) =>
      put(
        new THREE.PlaneGeometry(w, d)
          .rotateX(-Math.PI / 2)
          .rotateY(ry)
          .translate(x, 0.009, z),
        k,
      ),
    nook = (x, z, ry, y = 1.22) => {
      const n = niche();
      for (const [g, k] of [
        [n.rim, 'lime2'],
        [n.back, 'soot'],
        [n.diya, 'geru'],
      ])
        put(g.rotateY(ry).translate(x, y, z), k);
    };
  rug('dhA', -2.5, -2.5, 1.1, 1.9, 0.06);
  rug('dhB', 1, -3.1, 1.3, 1.9, -0.03);
  rug('dhC', -3.7, 2.7, 2, 2.7, 0.04);
  rug('dhA', -1.2, -0.17, 0.8, 2.6, Math.PI / 2 + 0.02);
  nook(-0.4, -0.95, 0);
  nook(3.45, -0.95, 0);
  nook(2.5, 0.65, Math.PI);
  nook(-4.6, 0.65, Math.PI);
  nook(-3.6, -4.95, 0);
  nook(-1.05, -1.9, -Math.PI / 2);
  nook(6.95, 1.1, -Math.PI / 2);
  nook(-5.2, 0.75, 0);
  // Shiro's bowl, steel
  lathe(
    'steel',
    [
      [0, 0.01],
      [0.1, 0.01],
      [0.13, 0.06],
      [0.12, 0.065],
      [0.09, 0.025],
      [0, 0.02],
    ],
    6.1,
    0,
    -2.1,
  );
  {
    const g = new THREE.SphereGeometry(0.09, 24, 10, 0, 7, 0, 1.2);
    g.scale(1, 0.45, 1);
    g.translate(6.1, 0.02, -2.1);
    put(g, 'timber');
  }
  // hurricane lanterns
  const lampT = lanternT();
  const lamps = [];
  const lamp = (x, z, I = 5, dist = 7, y = 0) => {
    const mat = lanternMat(lampT),
      g = hurricane(m, mat);
    glow.push(mat);
    g.position.set(x, y, z);
    g.rotation.y = x * 7 + z * 3;
    scene.add(g);
    const l = { position: new THREE.Vector3(x, y + 0.62, z), distance: dist, intensity: 0, color: 0xff9a4a };
    if (!y) pole(x, z, 0.11);
    lamps.push({ l, g, mat, I, x, z, on: 1, seed: Math.random() * 9 });
  };
  lamp(-1.45, -4.5, 5, 7);
  lamp(-0.55, -1.5, 1.8, 5);
  lamp(6.2, -0.8, 2, 7);
  lamps.at(-1).l.position.z += 0.4;
  lamp(-5.05, 0.5, 2, 6);
  lamp(-5.5, 4.2, 2.6, 6);
  lamp(6.5, -1.5, 2.4, 6);

  // bedroom
  const set = (o, x, y, z, ry = 0) => {
    o.position.set(x, y, z);
    o.rotation.y = ry;
    scene.add(o);
    return o;
  };
  set(charpai(), -4.3, 0, -3.6);
  set(futon(), -4.3, 0, -3.6);
  solid(-4.3, -3.6, 1.32, 2.4);
  set(makeBox('drawers', { seed: 4 }).g, -2.76, 0, -4.71);
  set(makeBox('matka', { seed: 2, scale: 0.8 }).g, -2.17, 0, -4.7, 0.6);
  solid(-2.6, -4.72, 1.2, 0.48);
  {
    // on the drawers: a steel glass, a comb, a small bottle of oil
    const b = new Bench();
    pot(b, 'glass', old.bare, -0.24, 0, 0.05);
    pot(b, 'katori', old.brass, -0.1, 0, -0.06, 0.8);
    b.turn(old.brass, [[0, 0], [0.022, 0], [0.024, 0.05], [0.01, 0.07], [0.011, 0.09], [0, 0.092]], 0.27, 0, -0.04, { k: 3, s: 20 }); // prettier-ignore
    set(b.done(), -2.76, 0.862, -4.71);
  }
  // the shelf room: the family shelf of carved wood
  solid(1, -4.65, 1.5, 0.62);
  set(familyShelf(), 1, 0, -4.68);
  const flameM = new THREE.MeshStandardMaterial({ color: 0, emissive: 0xffb050, emissiveIntensity: 7 });
  glow.push(flameM);
  for (const s of [-1, 1]) {
    const d = makeDiya(flameM);
    d.position.set(1 + s * 0.28, 0.597, -4.579);
    scene.add(d);
  }
  const photo = new THREE.Mesh(
    new THREE.PlaneGeometry(0.2, 0.26),
    new THREE.MeshStandardMaterial({
      roughness: 0.2,
      map: await picture(packed('TEX', 'kiku') || 'tex/kiku.webp').then((t) => {
        t.colorSpace = 'srgb';
        return t;
      }),
    }),
  );
  photo.position.set(1, 1.13, -4.74);
  photo.position.z = -4.7415;
  scene.add(photo);
  // three pale marks where charms used to hang
  const markM = new THREE.MeshStandardMaterial({ color: 0xd9cdb2, roughness: 1 });
  for (const x of [-0.45, 2.1, 2.5]) {
    const k = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 0.34), markM);
    k.position.set(x, 1.3, -4.955);
    scene.add(k);
  }
  const seat = cloth('#31405e', '#aeb7c4', 'buti');
  set(cushion(0.62, cloth('#5a2a1c', '#c2a76a', 'buta')), 1, 0, -3.75, 0.1);
  set(makeBox('matka', { seed: 7 }).g, 2.62, 0, -4.62, 0.4);
  pole(2.62, -4.62, 0.2);
  set(carton(0.5, 0.4, 0.4, 'रसोई'), 2.6, 0, -1.4, 0);
  set(carton(0.42, 0.3, 0.36, 'दादी'), 2.58, 0.41, -1.42, -1.37);
  solid(2.6, -1.4, 0.5, 0.4); // boxes Hana is packing
  // kitchen
  // a hearth of mud on a platform, and hollows under it for the pots
  solid(5.3, -4.68, 3.2, 0.6);
  {
    const b = new Bench(),
      M = mud(),
      soot = new THREE.MeshStandardMaterial({
        color: 0x0c0907,
        roughness: 1,
        transparent: true,
        opacity: 0.8,
      });
    b.box(M, 3.24, 0.09, 0.64, 0, 0.805, 0.02, { r: 0.03 });
    b.box(M, 3.2, 0.1, 0.6, 0, 0.05, 0, { r: 0.02 });
    b.box(old.dark, 3.18, 0.7, 0.02, 0, 0.42, -0.28, { r: 0 });
    for (const x of [-1.52, -0.52, 0.52, 1.52]) b.box(M, 0.16, 0.72, 0.6, x, 0.42, 0, { r: 0.03 });
    // under it
    pot(b, 'gagar', old.brass, -1.2, 0.1, -0.02, 1.3);
    pot(b, 'gagar', old.bare, -0.84, 0.1, 0.02, 1.15);
    pot(b, 'patila', old.bare, 1.2, 0.1, 0, 1.25);
    pot(b, 'patila', old.brass, 1.2, 0.262, 0.0, 1);
    pot(b, 'patila', old.bare, 0.86, 0.1, 0.05, 0.9);
    // firewood in the middle, below the stove
    for (let i = 0; i < 17; i++)
      b.cyl(i % 3 ? old.woodDark : old.wood, 0.03, 0.036, 0.46, -0.36 + (i % 6) * 0.135 + ((i / 6) | 0) * 0.05, 0.135 + ((i / 6) | 0) * 0.066, 0, { rx: PI2, rz: 0.06 * Math.sin(i * 5), s: 8 }); // prettier-ignore
    // on top
    pot(b, 'gagar', old.brass, 1.36, 0.85, -0.08, 1.05);
    pot(b, 'patila', old.bare, 1.06, 0.85, -0.1, 0.8);
    pot(b, 'katori', old.bare, 0.5, 0.85, 0.1);
    pot(b, 'katori', old.bare, 0.5, 0.862, 0.1);
    pot(b, 'glass', old.bare, 0.64, 0.85, -0.02);
    pot(b, 'glass', old.brass, 0.73, 0.85, 0.05);
    for (let i = 0; i < 5; i++) pot(b, 'thali', old.bare, 0.4 + i * 0.022, 0.99, -0.2, 1, { rz: -1.38 });
    // a board on the wall: tins, small pots, and ladles on nails
    b.box(old.wood, 3.2, 0.03, 0.24, 0, 1.5, -0.17, { r: 0.006 });
    for (const x of [-1.4, 0, 1.4]) b.box(old.woodDark, 0.04, 0.14, 0.18, x, 1.42, -0.19, { r: 0.006 });
    for (let i = 0; i < 13; i++) {
      const x = -1.45 + i * 0.24 + Math.sin(i * 7) * 0.03,
        q = [old.bare, old.brass, old.bare, old.tinRed, old.bare][(i * 3) % 5],
        r = 0.05 + ((i * 0.37) % 1) * 0.025,
        h = 0.1 + ((i * 0.61) % 1) * 0.12;
      i % 4 === 2
        ? pot(b, 'katori', q, x, 1.515, -0.17, 1.3)
        : b.turn(q, [[0, 0], [r, 0], [r, h * 0.8], [r * 1.04, h * 0.8], [r * 1.04, h * 0.97], [r * 0.9, h], [0, h]], x, 1.515, -0.17, { k: 0, s: 26 }); // prettier-ignore
    }
    for (let i = 0; i < 6; i++)
      ladle(b, i % 3 ? old.bare : old.brass, 0.25 + i * 0.14, 1.36, -0.24, 0.24 + (i % 3) * 0.05);
    set(b.done(), 5.3, 0, -4.68);
    set(chulha(), 4.72, 0.85, -4.62);
    set(grindstone(), 6.05, 0.85, -4.62, 1.45);
    // the smoke of sixty years on the wall
    const s = new THREE.Mesh(
      new THREE.PlaneGeometry(1.5, 1.6),
      Object.assign(soot, {
        depthWrite: false,
        alphaMap: paper((c, w, h) => {
          const g = c.createRadialGradient(w / 2, h * 0.8, 4, w / 2, h * 0.62, h * 0.6);
          g.addColorStop(0, '#fff');
          g.addColorStop(0.45, '#999');
          g.addColorStop(1, '#000');
          c.fillStyle = g;
          c.fillRect(0, 0, w, h);
        }, 128, 128),
      }),
    ); // prettier-ignore
    s.position.set(4.72, 1.6, -4.94);
    scene.add(s);
  }
  box('timber', 1.1, 0.05, 0.8, 5, 0.68, -3.2 + 0.1);
  for (const a of [-1, 1])
    for (const b of [-1, 1]) box('dark', 0.05, 0.66, 0.05, 5 + a * 0.48, 0.33, -3.1 + b * 0.34);
  {
    const b = new Bench();
    pot(b, 'thali', old.bare, -0.2, 0, 0.05);
    pot(b, 'katori', old.bare, -0.24, 0.007, 0.02, 0.8);
    pot(b, 'glass', old.bare, 0.02, 0, -0.1);
    pot(b, 'patila', old.brass, 0.3, 0, 0.0, 0.8);
    set(b.done(), 5, 0.705, -3.1);
  }
  // living room: low table, cushions, an old television left on
  lathe(
    'timber',
    [
      [0, 0.3],
      [0.5, 0.3],
      [0.52, 0.32],
      [0.5, 0.345],
      [0, 0.345],
    ],
    -3.7,
    0,
    2.7,
    64,
  );
  for (const a of [0.8, 2.4, 3.9, 5.5])
    box('timber', 0.06, 0.3, 0.06, -3.7 + Math.cos(a) * 0.36, 0.15, 2.7 + Math.sin(a) * 0.36);
  for (const [w, d] of [[1, 0.7], [0.88, 0.88], [0.7, 1]]) solid(-3.7, 2.7, w, d); // prettier-ignore
  set(cushion(0.56, seat), -2.75, 0, 2.6, 0.3);
  set(cushion(0.56, seat, 0.5), -4.7, 0, 2.9, -0.2);
  lathe(
    'steel',
    [
      [0, 0],
      [0.03, 0],
      [0.04, 0.07],
      [0.035, 0.07],
      [0.02, 0.01],
    ],
    -3.55,
    0.345,
    2.55,
  );
  box('timber', 0.5, 0.35, 0.9, -0.0 + 1.1, 0.175, 2.6);
  set(television(), 1.12, 0.35, 2.6, -Math.PI / 2);
  solid(1.1, 2.6, 0.55, 0.9);
  const tvM = new THREE.ShaderMaterial({
    uniforms: { t: { value: 0 }, k: { value: 1 }, w: { value: 0 } },
    vertexShader:
      'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:
      'varying vec2 u;uniform float t,k,w;float el(vec2 p,vec2 c,vec2 r){return length((p-c)/r);}void main(){float n=fract(sin(dot(floor(u*vec2(150.,110.))+floor(t*24.),vec2(12.98,78.23)))*43758.5);vec2 c=u-.5;float v=smoothstep(.52,.4,max(abs(c.x),abs(c.y)));vec2 q=u+vec2(sin(u.y*40.+t*9.)*.006,0.);float dog=min(min(el(q,vec2(.4,.2),vec2(.1,.12)),el(q,vec2(.4,.36),vec2(.055,.06))),min(el(q,vec2(.365,.43),vec2(.016,.04)),el(q,vec2(.435,.43),vec2(.016,.04))));float man=min(el(q,vec2(.63,.3),vec2(.13,.42)),el(q,vec2(.63,.8),vec2(.055,.09)));float ey=min(el(q,vec2(.61,.81),vec2(.009,.008)),el(q,vec2(.65,.81),vec2(.009,.008)));float sh=max(1.-smoothstep(.9,1.1,dog),(1.-smoothstep(.9,1.1,man))*smoothstep(.45,1.,w))*step(.01,w);n=mix(n,.62+n*.2,step(.01,w)*.75);n*=1.-sh*.93;n+=step(ey,1.)*smoothstep(.8,1.,w)*3.;gl_FragColor=vec4(vec3(.5,.65,.95)*(.12*(1.-sh)+n*.85+.35*step(.96,fract(u.y+t*.23)))*v*1.1*k,1.);}',
  });
  const tv = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.36), tvM);
  tv.rotation.y = -Math.PI / 2;
  tv.position.set(0.885, 0.62, 2.6);
  tv.visible = false; // it is never on
  scene.add(tv);
  const tvL = { position: new THREE.Vector3(0.55, 0.6, 2.6), distance: 5, intensity: 0, color: 0x86a8ff };
  // entrance: shoe shelf, umbrella (the slippers: x-d-house.js)
  box('timber', 0.4, 0.8, 1.5, 6.75, 0.4, 2.2);
  solid(6.75, 2.2, 0.4, 1.5);
  lathe(
    'iron',
    [
      [0.12, 0],
      [0.13, 0.5],
      [0.12, 0.5],
    ],
    6.6,
    0,
    4.3,
  );
  pole(6.6, 4.3, 0.13);
  {
    const g = new THREE.CylinderGeometry(0.03, 0.045, 0.9, 16);
    g.rotateZ(0.14);
    g.translate(6.63, 0.5, 4.3);
    put(g, 'quilt');
  }
  let phone;
  box('timber', 0.5, 0.62, 0.36, 2.7, 0.31, -0.77);
  solid(2.7, -0.77, 0.5, 0.36);
  set(dialPhone(m.lacquer), 2.7, 0.62, -0.77);
  {
    // the receiver can be knocked off: it is a thing of its own, and it hangs by its cord
    const g = new THREE.Group(),
      a = new THREE.Mesh(new THREE.CapsuleGeometry(0.02, 0.17, 6, 14), m.lacquer);
    a.rotation.z = Math.PI / 2;
    g.add(a);
    for (const s of [-1, 1]) {
      const c = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.028, 0.045, 18), m.lacquer);
      c.position.set(s * 0.092, -0.022, 0);
      g.add(c);
    }
    g.traverse((o) => (o.castShadow = true));
    scene.add(g);
    const cord = new THREE.Mesh(
      new THREE.CylinderGeometry(0.005, 0.005, 1, 6).translate(0, -0.5, 0),
      m.lacquer,
    );
    scene.add(cord);
    phone = { g, cord, t: -1, still: 0, w: 0 };
    phone.pose = (dt) => {
      const p = phone;
      if (p.t < 0) {
        g.position.set(2.7, 0.755, -0.76);
        g.rotation.set(0, 0, 0);
        cord.visible = false;
        return;
      }
      if (p.t < 90) p.t += dt;
      if (p.held) {
        g.position.set(p.held[0], p.held[1], p.held[2]);
        g.rotation.set(0, 0, p.held[3]);
        cord.visible = false;
        return;
      }
      if (!p.still) p.w = 0.62 * Math.exp(-p.t * 0.11) * Math.sin(p.t * 4.1);
      cord.visible = true;
      const L = Math.min(0.3, 0.05 + p.t * 0.9);
      cord.position.set(2.7, 0.7, -0.555);
      cord.rotation.set(0, 0, p.w);
      cord.scale.y = L;
      g.position.set(2.7 + Math.sin(p.w) * (L + 0.1), 0.7 - Math.cos(p.w) * (L + 0.1), -0.555);
      g.rotation.set(0, 0, Math.PI / 2 + p.w);
    };
    phone.pose(0);
  } // telephone

  // garden
  flush();
  scene = garden;
  // the roof, as you see it from out there
  for (const s of [1, -1]) {
    const g = new THREE.BoxGeometry(25.5, 0.12, 6.9);
    for (let i = 0, u = g.attributes.uv; i < u.count; i++) u.setXY(i, u.getX(i) * 13, u.getY(i) * 3.5);
    g.rotateX(s * 0.53);
    g.translate(5, 4.33, s * 2.95);
    put(g, 'roof');
  }
  box('roof', 25.6, 0.22, 0.36, 5, 6.1, 0);
  for (let i = 0; i < 9; i++) {
    const g = new THREE.CylinderGeometry(0.42, 0.46, 0.07, 9);
    g.rotateY(i * 1.7);
    g.scale(1, 1, 0.8);
    g.translate(4.4 + Math.sin(i * 2.1) * 0.22, 0.012, 5.4 + i * 0.95);
    put(g, 'rock');
  }
  const tl = [7.0, 7.4];
  tulsi(put, ...tl);
  const sf = new THREE.Mesh(
    new THREE.SphereGeometry(0.014, 12, 10).scale(1, 2, 1),
    new THREE.MeshStandardMaterial({ color: 0, emissive: 0xffa850, emissiveIntensity: 5 }),
  );
  glow.push(sf.material);
  sf.position.set(tl[0], 0.475, tl[1] - 0.29);
  lathe(
    'geru',
    [
      [0, 0],
      [0.02, 0],
      [0.045, 0.022],
      [0.04, 0.024],
      [0, 0.01],
    ],
    tl[0],
    0.43,
    tl[1] - 0.27,
    16,
  );
  scene.add(sf);
  solid(...tl, 0.58, 0.58);
  const gl = {
    position: new THREE.Vector3(tl[0], 1, tl[1] - 0.35),
    distance: 7,
    intensity: 0,
    color: 0xff9040,
  };
  lamps.push({ l: gl, mat: sf.material, I: 5, x: tl[0], z: tl[1], on: 1, seed: 4, E: 5 });
  // the same gate as the one in woods.js, to the centimetre
  const bg = bellGate(4.4, 13.6);
  scene.add(bg.posts);
  for (const s of [-1, 1]) solid(4.4 + s * 1.5, 13.6, 0.3, 0.3);
  box('rock', 3.3, 0.05, 0.6, 4.4, 0.004, 13.6);
  flush();
  scene = hedge;
  scene.add(bg.top);
  for (let i = 0; i < 46; i++) {
    const x = -9.4 + ((i * 7.31) % 1) * 1 + (i % 23) * 0.86 * (i % 2 ? 1 : 0.98),
      z = 14.4 + ((i * 0.618) % 1) * 2.6,
      h = 5 + ((i * 0.37) % 1) * 2,
      g = new THREE.CylinderGeometry(0.03, 0.045, h, 10);
    g.rotateZ(Math.sin(i * 3) * 0.05);
    g.translate(x, h / 2, z);
    put(g, 'leaf');
    for (let j = 0; j < 7; j++) {
      const q = new THREE.PlaneGeometry(0.05, 0.5);
      q.translate(0, -0.25, 0);
      q.rotateZ(Math.sin(i * j) * 1.2);
      q.rotateY(i * j);
      q.translate(x, h * (0.35 + j * 0.08), z);
      put(q, 'leaf');
    }
  }
  flush();
  scene = garden;
  for (const [x, z, s] of [
    [-7, 9, 1.1],
    [-3.2, 11.5, 0.9],
    [9, 11, 1],
    [0.6, 10, 0.7],
    [-8.2, 6.2, 0.8],
    [9.6, 6, 0.8],
  ]) {
    shrub(put, x, z, s, ((x * 10) | 0) + 200);
    pole(x, z, 0.4 * s);
  }
  const gateW = [3.0, 5.8, 13.54, 13.66];
  scene.add(tie(gateThreads(4.4, 13.6), gateW));
  walls.push(
    gateW,
    [-10, 3.05, 13.9, 14.1],
    [5.75, 11, 13.9, 14.1],
    [-10.1, -9.9, 4.7, 14],
    [10.9, 11.1, 4.7, 14],
    [-10, -6, 4.6, 4.75],
    [7, 11, 4.6, 4.75],
  );
  box('plaster', 4, 2.2, 0.1, -8, 1.1, 4.72);
  box('plaster', 4, 2.2, 0.1, 9, 1.1, 4.72);
  // the walls of the courtyard: stone laid without mortar, flat slabs on top
  const dry = (w, d, x, z) => {
    box('rubble', w, 1.15, d, x, 0.575, z);
    const n = Math.round(Math.max(w, d) / 0.55);
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n - 0.5,
        l = Math.max(w, d) / n,
        q = plank(
          w > d ? l * 0.97 : 0.4 + (i % 3) * 0.03,
          0.06 + (i % 4) * 0.012,
          w > d ? 0.4 + (i % 3) * 0.03 : l * 0.97,
        );
      q.rotateZ(Math.sin(i * 7) * 0.03).rotateX(Math.sin(i * 5) * 0.03);
      put(q.translate(x + (w > d ? t * w : 0), 1.17, z + (w > d ? 0 : t * d)), 'rubble');
    }
  };
  dry(0.32, 9.2, -10.05, 9.35);
  dry(0.32, 9.2, 11.05, 9.35);
  // the veranda: a stone step and pillars under the eaves
  box('rubble', 13.2, 0.05, 0.86, 0.5, 0.0, 5.25);
  for (const x of [-5.9, -3.5, -1.1, 1.9, 6.6]) {
    pillar(put, x, 5.5, H - 0.04);
    solid(x, 5.5, 0.36, 0.36);
  }
  box('dark', 13.6, 0.14, 0.14, 0.4, H - 0.05, 5.5);
  handPump(put, 8.9, 8.6, 0.5);
  pole(8.9, 8.6, 0.1);
  flush();
  scene = hedge;
  dry(12.6, 0.32, -3.7, 14.1);
  dry(5, 0.32, 8.7, 14.1);
  flush();
  scene = garden;
  lathe(
    'rock',
    [
      [0, 0],
      [0.17, 0],
      [0.16, 0.3],
      [0.1, 0.42],
      [0, 0.45],
    ],
    -6.4,
    0,
    10.9,
    9,
  );
  pole(-6.4, 10.9, 0.16);
  for (let i = 0; i < 9; i++) {
    const g = new THREE.IcosahedronGeometry(0.06 + (i % 3) * 0.02, 1);
    g.translate(-6.4 + Math.cos(i * 0.7) * 0.55, 0.03, 10.35 + Math.sin(i * 0.7) * 0.4);
    put(g, 'rock');
  }
  const hole = new THREE.Mesh(
    new THREE.CircleGeometry(0.3, 32, 0, Math.PI),
    new THREE.MeshBasicMaterial({ color: 0 }),
  );
  hole.position.set(-4.7, 0.0, 4.79);
  scene.add(hole);
  flush();
  scene = inner;
  // cupboards with slatted doors, and big water jars
  const spots = [],
    glaze = new THREE.MeshPhysicalMaterial({ color: 0x33251c, roughness: 0.24, clearcoat: 0.7 });
  const spot = (kind, name, x, z, yaw, cam) => {
    spots.push({ kind, name, x, z, yaw, cam: cam || [x, 0.3, z] });
  };
  const cupboard = (x, z, yaw) => {
    const g = slatCupboard();
    g.position.set(x, 0, z);
    g.rotation.y = yaw;
    scene.add(g);
    const c = Math.abs(Math.cos(yaw)) > 0.7;
    solid(x, z, c ? 0.86 : 0.46, c ? 0.46 : 0.86);
    spot('cupboard', 'Hide in the almirah', x, z, yaw, [
      x + Math.sin(yaw) * 0.26,
      0.56,
      z + Math.cos(yaw) * 0.26,
    ]);
  };
  const urn = (x, z, yaw) => {
    const g = still('prop_jar', 'body');
    g.rotation.y = yaw * 2;
    g.position.set(x, 0, z);
    g.castShadow = true;
    scene.add(g);
    pole(x, z, 0.32);
    spot('jar', 'Hide in the big matka', x, z, yaw, [x, 0.82, z]);
  };
  spot('table', 'Hide under the table', -3.7, 2.7, 0, [-3.7, 0.2, 2.7]);
  for (const a of [-1, 1]) for (const b of [-1, 1]) pole(5 + a * 0.5, -3.1 + b * 0.35, 0.03);
  spot('table', 'Hide under the table', 5, -3.1, 0, [5, 0.3, -3.1]);
  spot('bed', 'Hide under the charpai', -4.3, -2.9, 0.9, [-4.0, 0.26, -2.7]);
  cupboard(-4.3, 0.43, Math.PI);
  cupboard(1.86, 2.6, Math.PI / 2);
  cupboard(2.72, -2.7, -Math.PI / 2);
  urn(3.42, -4.3, 0.3);
  urn(6.6, 3.6, -2.2);
  urn(1.05, 4.2, -2.6);
  // q.k (0 shut, 1 open) is moved by acts.js; the leaves follow it by themselves
  const doors = [],
    door = (x, z, w, ax, name) => {
      const g = doubleDoor(m, w, D - 0.03);
      g.rotation.y = ax ? Math.PI / 2 : 0;
      g.position.set(x, D / 2, z);
      scene.add(g);
      const q = {
        g,
        x,
        z,
        w,
        ax,
        name,
        open: false,
        k: 0,
        dir: ax || z > 0 ? 1 : -1, // the way it opens; setDoor turns it away from whoever pushes
        wall: ax ? [x - 0.05, x + 0.05, z - w / 2, z + w / 2] : [x - w / 2, x + w / 2, z - 0.05, z + 0.05],
      };
      q.wall.door = true;
      linked(g, () => g.userData.open(q.k, q.dir));
      doors.push(q);
      return q;
    };
  door(-2.2, -1, 1.2, 0, 'bedroom');
  door(1, -1, 1.2, 0, 'altar');
  const frames = [],
    stairs = (ox, oy, oz) => {
      const X = (x) => x + ox,
        Y = (y) => y + oy,
        cz = oz - 0.15,
        L = 4.8,
        N = 16,
        rise = 2.6 / N,
        run = L / N;
      for (let i = 0; i < N; i++) {
        const h = rise * (i + 1),
          x = 7.4 + run * (i + 0.5);
        box('timber', run, h, 2.3, X(x), Y(h / 2), cz);
        box('dark', run + 0.05, 0.028, 2.3, X(x - 0.02), Y(h + 0.004), cz);
      }
      box('timber', 0.5, 0.05, 2.3, X(12.45), Y(2.576), cz);
      const an = Math.atan(2.6 / L),
        len = Math.hypot(2.6, L);
      for (const s of [-1, 1]) {
        box('lime', 5.7, 5.2, 0.1, X(9.8), Y(2.6), cz + s * 1.2);
        walls.push([X(6.95), X(12.65), cz + s * 1.2 - 0.05, cz + s * 1.2 + 0.05]);
        const g = new THREE.BoxGeometry(len, 0.07, 0.07);
        g.rotateZ(an);
        g.translate(X(9.8), Y(2.22), cz + s * 1.06);
        put(g, 'dark');
        const k = new THREE.BoxGeometry(len, 0.2, 0.03);
        k.rotateZ(an);
        k.translate(X(9.8), Y(1.44), cz + s * 1.135);
        put(k, 'dark');
        for (let i = 0; i < 9; i++) {
          const x = 7.6 + i * 0.57;
          box('dark', 0.035, 0.84, 0.035, X(x), Y(((x - 7.4) / L) * 2.6 + 0.5), cz + s * 1.06);
        }
        box('timber', 0.12, 5.2, 0.12, X(7.06), Y(2.6), cz + s * 1.13);
        box('timber', 0.12, 2.6, 0.12, X(12.5), Y(3.9), cz + s * 1.13);
        box('lime', 0.1, 2.5, 0.36, X(12.6), Y(3.85), cz + s * 1.0);
        walls.push([X(12.55), X(12.65), cz + s * 1.0 - 0.2, cz + s * 1.0 + 0.2]);
      }
      box('timber', 5.8, 0.06, 2.5, X(9.8), Y(5.08), cz);
      for (let i = 0; i < 7; i++) box('dark', 0.08, 0.1, 2.4, X(7.3 + i * 0.85), Y(5.0), cz);
      box('lime', 0.1, 2.7, 2.4, X(7), Y(3.78), cz);
      box('timber', 0.14, 0.12, 2.4, X(7), Y(2.44), cz);
      lamp(X(9.8), cz - 1.02, 2.6, 8, Y(2.35));
      lamps.at(-1).l.position.z += 0.55;
      box('dark', 0.26, 0.03, 0.2, X(9.8), Y(2.36), cz - 1.08);
      for (let i = 0; i < 4; i++) {
        const f = new THREE.Group(),
          x = 8.3 + i * 1.05,
          y = ((x - 7.4) / L) * 2.6 + 1.75;
        const pm = new THREE.Mesh(
          new THREE.PlaneGeometry(0.3, 0.38),
          new THREE.MeshStandardMaterial({
            roughness: 0.25,
            map: paper((c, w, h) => {
              c.fillStyle = ['#7d7a70', '#77705f', '#6f6f6a', '#80786a'][i];
              c.fillRect(0, 0, w, h);
              c.fillStyle = '#c9c0b0';
              c.beginPath();
              c.ellipse(w / 2, h * 0.42, 40, 54, 0, 0, 7);
              c.fill();
              c.fillStyle = '#1d1b1b';
              c.beginPath();
              c.ellipse(w / 2, h * 0.27, 48, i % 2 ? 40 : 28, 0, 0, 7);
              c.fill();
              c.beginPath();
              c.ellipse(w / 2, h * 1.03, 98, 84, 0, 0, 7);
              c.fill();
              c.fillStyle = '#2a2624';
              for (const s of [-1, 1]) {
                c.beginPath();
                c.ellipse(w / 2 + s * 16, h * 0.41, 6, 4, 0, 0, 7);
                c.fill();
              }
            }),
          }),
        );
        const fr = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.46, 0.03), m.lacquer);
        fr.position.z = -0.02;
        f.add(pm, fr);
        f.position.set(X(x), Y(y), cz + 1.13);
        f.rotation.y = Math.PI;
        scene.add(f);
        frames.push(f);
      }
    };
  stairs(0, 0, 0);
  // the start of the upper hallway, seen from below
  box('timber', 3.4, 0.05, 1.6, 14.3, 2.576, -0.15);
  for (const s of [-1, 1]) box('lime', 3.4, 2.5, 0.1, 14.3, 3.83, -0.15 + s * 0.8);
  box('timber', 3.4, 0.06, 1.7, 14.3, 5.08, -0.15);
  box('lacquer', 0.1, 2.6, 1.7, 16, 3.85, -0.15);
  lamp(13, 0.3, 1.9, 7, 2.6);
  lamps.at(-1).l.position.z -= 0.3;
  flush();
  await tick();

  /* ================= UPPER FLOOR ================= */
  scene = upRoot;
  const nLamps = lamps.length,
    u = (x) => x + U;
  plane('floor', u(-7), u(7), -0.8, 1.1);
  plane('tatami', u(-7), u(-2), -5, -0.8);
  plane('tatami', u(-2), u(3), -5, -0.8);
  plane('stone', u(3), u(7), -5, -0.8, 1.8);
  plane('floor', u(-7), u(-1.5), 1.1, 4.7);
  plane('tatami', u(-1.5), u(4.6), 1.1, 4.7);
  // draw something into a group of its own, so that it can be hidden or moved later
  const into = (g, f) => {
    flush();
    const o = scene;
    scene = g;
    f();
    flush();
    scene = o;
    return g;
  };
  wall(0, -5, u(-7), u(-0.4));
  wall(0, -5, u(1.4), u(7));
  // the back of Kiku's room makes way when her door leads somewhere else
  const kikuBack = into(new THREE.Group(), () => {
    wall(0, -5, u(-0.4), u(1.4));
    box('timber', 1.5, 0.05, 1.0, u(0.2), 0.47, -2.7);
    for (const a of [-1, 1])
      for (const b of [-1, 1]) box('dark', 0.06, 0.46, 0.06, u(0.2 + a * 0.69), 0.23, -2.7 + b * 0.44);
    solids.push(Object.assign([u(-0.55), u(0.95), -3.2, -2.2], { of: scene }));
  });
  upRoot.add(kikuBack);
  wall(0, -0.8, u(-7), u(7), [
    [u(-4.5), 1.1],
    [u(0.5), 1.1],
    [u(5), 1.1],
  ]);
  wall(0, 0.8, u(-7), u(7), [
    [u(-4.2), 1.1],
    [u(1.2), 1.1],
    [u(5.8), 1.1],
  ]);
  wall(1, u(-7), -5, -0.8);
  wall(1, u(-7), 0.8, 4.7);
  wall(1, u(7), -5, 4.7);
  wall(1, u(-2), -5, -0.8, [[-2.6, 1]]);
  wall(1, u(3), -5, -0.8);
  wall(1, u(-1.5), 0.8, 4.7, [[2.8, 1]]);
  wall(1, u(4.6), 0.8, 4.7);
  wall(0, 4.7, u(-7), u(-1));
  wall(0, 4.7, u(2.75), u(7));
  walls.push([u(-1), u(2.75), 4.65, 4.75]);
  for (let i = 0; i < 4; i++) pane(u(-1 + 0.4643 + i * 0.9286), 0.9286, 1);
  box('plaster', 3.8, H - D, 0.08, u(0.87), (H + D) / 2, 4.7);
  box('timber', 3.8, 0.1, 0.13, u(0.87), D + 0.05, 4.7);
  box('timber', 14.2, 0.06, 9.9, u(0), H + 0.02, -0.15);
  for (let i = 0; i < 16; i++) box('dark', 0.12, 0.13, 9.7, u(-6.9 + i * 0.92), H - 0.05, -0.15);
  // the same staircase, and the bottom of it
  stairs(STX, STY, STZ);
  box('timber', 3.6, 0.05, 1.7, STX + 5.2, -2.625, 0);
  for (const s of [-1, 1]) box('lime', 3.6, 2.5, 0.1, STX + 5.2, -1.35, s * 0.85);
  box('timber', 3.6, 0.06, 1.8, STX + 5.2, -0.13, 0);
  box('lacquer', 0.1, 2.6, 1.8, STX + 3.4, -1.3, 0);
  lamp(STX + 6.2, -0.65, 2, 7, -2.6);
  lamps.at(-1).l.position.z += 0.4;
  // the shut room: sealed until Hana opens it
  plane('tatami', u(4.6), u(7), 1.1, 4.7);
  const shutW = [u(5.2), u(6.4), 0.75, 0.85];
  walls.push(shutW);
  // the story slides "shut" from 5.8 to 6.75 when it opens: the boards fall into the hallway and the leaves turn into the room
  const shut = new THREE.Group();
  {
    const d = doubleDoor(m, 1.1, D - 0.02),
      B = [
        [-0.45, 0.08],
        [0.1, -0.1],
        [0.6, 0.05],
      ].map(([y, a], i) => {
        const b = new THREE.Mesh(plank(1.35, 0.13, 0.035, 0, 0, 0), m.timber);
        b.castShadow = true;
        d.add(b);
        return { b, y, a, i };
      }),
      // red thread, wound round the boards again and again, and rags
      red = new THREE.MeshStandardMaterial({ color: 0x5e1210, roughness: 1, side: 2 }),
      th = new THREE.Group();
    for (let i = 0; i < 7; i++) {
      const t = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 1.25, 6), red);
      t.position.set(0.04 * Math.sin(i * 4), 0.1 + 0.2 * Math.sin(i * 2.3), -0.082);
      t.rotation.z = 0.5 + i * 0.27;
      th.add(t);
    }
    for (let i = 0; i < 6; i++) {
      const o = new THREE.Mesh(drape(0.05, 0.26 + (i % 3) * 0.07, 1, 0.012), red);
      o.position.set(-0.42 + i * 0.17, 0.12 - (i % 2) * 0.45, -0.09);
      o.rotation.z = (i - 2.5) * 0.08;
      th.add(o);
    }
    d.add(th);
    linked(shut, (g) => {
      const k = Math.max(0, Math.min(1, (g.position.x - u(5.8)) / 0.95));
      d.position.x = u(5.8) - g.position.x;
      d.rotation.z = -g.rotation.z;
      d.userData.open(k, 1, 1.5);
      th.visible = k < 0.05;
      for (const { b, y, a, i } of B) {
        const f = k * k;
        b.position.set(
          Math.sin(i * 5) * 0.12 * k,
          y + (0.03 + i * 0.035 - D / 2 - y) * f,
          -0.06 - (0.22 + i * 0.1) * k,
        );
        b.rotation.set((-Math.PI / 2) * k, 0, a * (1 + 2.4 * k));
      }
    });
    shut.add(d);
  }
  shut.position.set(u(5.8), D / 2, 0.8);
  scene.add(shut);
  box('timber', 1.0, 0.46, 0.6, u(5.8), 0.23, 4.0);
  solid(u(5.8), 4.0, 1.0, 0.6);
  lamp(u(4.8), 4.45, 1.6, 5);
  lamp(u(-6.6), 0.45, 1.9, 7);
  lamps.at(-1).l.position.z -= 0.3;
  lamp(u(3.2), -0.45, 2.8, 7);
  lamp(u(-2.4), -4.5, 3, 6);
  lamp(u(-1.6), -1.2, 2.4, 6);
  lamp(u(-1.1), 4.3, 2.2, 6);
  lamp(u(3.4), -1.2, 2.2, 6);
  lamp(u(-6.6), 4.3, 1.8, 6);
  rug('dhB', u(0.3), -2.7, 1.6, 2.3, 0.05);
  rug('dhC', u(-4.4), -2.2, 1.4, 2.2, Math.PI / 2);
  rug('dhA', u(2.4), 2.7, 1.5, 2.3, -0.08);
  rug('dhA', u(3), 0, 0.8, 2.6, Math.PI / 2);
  nook(u(-1.6), -0.75, 0);
  nook(u(2.8), 0.75, Math.PI);
  nook(u(-3), -0.85, Math.PI);
  nook(u(3.6), 0.75, Math.PI);
  // the puppet room: three rows of kathputli on their strings, and nobody holds them
  const dolls = [];
  for (let r = 0; r < 3; r++) {
    const y = 0.32 * (r + 1),
      z = -3.85 - r * 0.42;
    box('dark', 4.7, 0.05, 0.05, u(-4.5), 2.4, z);
    for (let i = 0; i < 5; i++) {
      const s = 0.8 - r * 0.05 + ((i * 0.37) % 1) * 0.08,
        { g, head: hd } = puppet(r * 5 + i, (2.4 - y) / s);
      hd.rotation.y = Math.sin(i * 5 + r * 3) * 0.25;
      g.rotation.y = Math.sin(i * 9 + r) * 0.12;
      g.scale.setScalar(s);
      g.position.set(u(-6.1 + i * 0.8), y, z + 0.02);
      scene.add(g);
      dolls.push({ g, head: hd, row: r, i });
    }
  }
  solid(u(-4.5), -4.37, 4.5, 1.26);
  box('timber', 4.6, 0.17, 0.05, u(-4.5), 0.085, -3.76); // the edge of their stage
  set(backdrop(4.7, 2.24), u(-4.5), 2.3, -4.93);
  box('felt', 4.6, 0.02, 1.3, u(-4.5), 0.01, -4.3, 0, 0, 0.62);
  // Kiku's room: low table to hide under, dressing mirror, a cupboard in the wall, saris on their stand
  box('timber', 0.9, 0.5, 0.4, u(-1.2), 0.25, -4.7);
  solid(u(-1.2), -4.7, 0.9, 0.45);
  box('dark', 0.7, 0.9, 0.04, u(-1.2), 0.98, -4.8);
  {
    const g = new THREE.Mesh(
      new THREE.PlaneGeometry(0.6, 0.8),
      new THREE.MeshStandardMaterial({ color: 0x9aa6b0, metalness: 1, roughness: 0.08 }),
    );
    g.position.set(u(-1.2), 0.98, -4.775);
    scene.add(g);
  }
  box('dark', 0.1, D, 0.9, u(1.42), D / 2, -4.55);
  box('dark', 1.6, 0.08, 0.95, u(2.2), D, -4.52);
  box('plaster', 1.6, H - D, 0.1, u(2.2), (H + D) / 2, -4.1);
  box('dark', 1.5, D, 0.03, u(2.2), D / 2, -4.93);
  solid(u(2.2), -4.52, 1.6, 0.85);
  box('dark', 1.5, 0.035, 0.035, u(2.2), 1.755, -4.6);
  for (let i = 0; i < 4; i++) {
    const g = new THREE.BoxGeometry(0.05, 0.95, 0.38);
    g.translate(u(2.42 + i * 0.13), 1.25, -4.6);
    put(g, i % 2 ? 'cushion' : 'linen');
  }
  const closet = [1.46, 2.94].map((x, i) => {
    const g = wallLeaf(i ? 1 : -1, 0.74, D - 0.06);
    g.position.set(u(x), D / 2, -4.12);
    scene.add(g);
    return g;
  });
  set(sariStand(1.44), u(2.35), 0, -1.35, Math.PI);
  solid(u(2.35), -1.35, 1.2, 0.3);
  walls.push([u(1.62), u(3.08), -1.46, -1.24]); // nobody sees through it, and the camera stays on Shiro's side
  // bath: a tank of stone, full of black water
  for (const [w, d, x, z] of [
    [1.7, 0.07, 5.9, -4.75],
    [1.7, 0.07, 5.9, -3.45],
    [0.07, 1.35, 5.07, -4.1],
    [0.07, 1.35, 6.73, -4.1],
  ])
    box('rock', w, 0.7, d, u(x), 0.35, z);
  {
    const w = new THREE.Mesh(
      new THREE.PlaneGeometry(1.6, 1.25),
      new THREE.MeshPhysicalMaterial({ color: 0x060708, roughness: 0.03, clearcoat: 1 }),
    );
    w.rotation.x = -Math.PI / 2;
    w.position.set(u(5.9), 0.58, -4.1);
    scene.add(w);
  }
  solid(u(5.9), -4.1, 1.8, 1.45);
  {
    const b = new Bench();
    b.turn(old.brass, [[0, 0], [0.12, 0], [0.125, 0.012], [0.155, 0.24], [0.166, 0.25], [0.15, 0.24], [0.12, 0.02], [0, 0.015]], 0, 0, 0, { k: 0, s: 40 }); // prettier-ignore
    b.ring(old.iron, 0.155, 0.004, 0, 0.245, 0, { rx: 0.5, arc: Math.PI, s: 30, q: 6 });
    pot(b, 'katori', old.bare, 0.32, 0, 0.12, 1.5);
    set(b.done(), u(4), 0, -4.5);
  }
  pole(u(4), -4.5, 0.17);
  solid(u(4.1), -3.6, 0.4, 0.25);
  box('timber', 0.4, 0.25, 0.25, u(4.1), 0.125, -3.6);
  // storage: shelves, trunks and one thing under a sheet
  for (const z of [2, 3.9]) {
    for (let y = 0; y < 4; y++) box('timber', 0.5, 0.04, 1.5, u(-6.7), 0.3 + y * 0.55, z);
    for (let i = 0; i < 9; i++)
      box(
        i % 3 ? (i % 2 ? 'timber' : 'steel') : 'quilt',
        0.34,
        0.2 + (i % 4) * 0.06,
        0.3,
        u(-6.7),
        0.42 + (i % 3) * 0.55 + (i % 4) * 0.03,
        z - 0.5 + ((i / 3) | 0) * 0.48,
        i * 0.2,
      );
    solid(u(-6.7), z, 0.5, 1.5);
  }
  set(makeBox('chest', { seed: 3 }).g, u(-2.3), 0, 4.34, Math.PI);
  solid(u(-2.3), 4.3, 1.1, 0.6);
  {
    const g = new THREE.LatheGeometry(
        [
          [0.42, 0],
          [0.36, 0.3],
          [0.27, 0.8],
          [0.2, 1.15],
          [0.15, 1.3],
          [0.13, 1.5],
          [0.07, 1.6],
          [0, 1.62],
        ].map((p) => new THREE.Vector2(...p)),
        60,
      ),
      p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const a = Math.atan2(p.getX(i), p.getZ(i)),
        k = 1 + Math.sin(a * 9 + 1) * 0.07 * (1 - p.getY(i) / 1.7);
      p.setX(i, p.getX(i) * k);
      p.setZ(i, p.getZ(i) * k);
    }
    g.computeVertexNormals();
    g.translate(u(-5.2), 0, 4.1);
    put(g, 'linen');
  }
  pole(u(-5.2), 4.1, 0.4);
  // Hana's childhood room: desk, books, and a drawing
  box('timber', 1.1, 0.05, 0.6, u(3.9), 0.62, 4.2);
  for (const a of [-1, 1]) box('dark', 0.05, 0.6, 0.55, u(3.9 + a * 0.5), 0.3, 4.2);
  solid(u(3.9), 4.2, 1.1, 0.6);
  for (let y = 0; y < 3; y++) {
    box('timber', 0.3, 0.04, 1.1, u(4.4), 0.3 + y * 0.4, 1.7);
    for (let i = 0; i < 11; i++)
      box(
        ['quilt', 'cushion', 'linen'][(i + y) % 3],
        0.2,
        0.2 + (i % 3) * 0.04,
        0.06,
        u(4.4),
        0.43 + y * 0.4 + (i % 3) * 0.02,
        1.24 + i * 0.085,
      );
  }
  solid(u(4.4), 1.7, 0.35, 1.1);
  {
    const d = new THREE.Mesh(
      new THREE.PlaneGeometry(0.5, 0.38),
      new THREE.MeshStandardMaterial({
        roughness: 0.9,
        map: paper(
          // four grey stones, a tall man with a sewn mouth between them, and a girl holding on to her dog
          (c, w, h) => {
            c.fillStyle = '#e4dcc6';
            c.fillRect(0, 0, w, h);
            c.lineCap = c.lineJoin = 'round';
            const wob = (n) => Math.sin(n * 12.9898) * 2.6,
              L = (k, lw, ...p) => {
                c.strokeStyle = k;
                c.lineWidth = lw;
                c.beginPath();
                p.forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](x + wob(x + i), y + wob(y - i)));
                c.stroke();
              },
              scrib = (k, x0, y0, x1, y1, n, lw = 5) => {
                const p = [];
                for (let i = 0; i <= n; i++) p.push([i % 2 ? x1 : x0, y0 + ((y1 - y0) * i) / n]);
                L(k, lw, ...p);
              },
              ring = (k, lw, x, y, r) => {
                const p = [];
                for (let i = 0; i <= 14; i++)
                  p.push([x + Math.cos(i * 0.47) * r, y + Math.sin(i * 0.47) * r]);
                L(k, lw, ...p);
              };
            // bamboo
            for (let i = 0; i < 13; i++) {
              const x = 16 + i * 40;
              L('#6f8a5a', 4, [x, 8], [x + 5, 70], [x - 2, 128 + (i % 3) * 12]);
            }
            // the four
            for (const [x, y, q] of [
              [62, 168, 1.15],
              [158, 136, 0.85],
              [352, 136, 0.85],
              [448, 168, 1.15],
            ]) {
              scrib('#8d8f8c', x - 20 * q, y, x + 20 * q, y + 104 * q, 15, 6);
              L(
                '#4d4f4e',
                5,
                [x - 23 * q, y + 106 * q],
                [x - 21 * q, y + 4],
                [x, y - 15 * q],
                [x + 21 * q, y + 4],
                [x + 23 * q, y + 106 * q],
                [x - 23 * q, y + 106 * q],
              );
            }
            // him. She pressed so hard that the crayon broke
            for (let i = 0; i < 3; i++) scrib('#0d0c0c', 228 - i * 3, 96, 284 + i * 3, 322, 30 + i * 5, 7);
            L('#0d0c0c', 9, [232, 126], [202, 214], [196, 262]);
            L('#0d0c0c', 9, [280, 126], [310, 214], [316, 262]);
            for (let i = 0; i < 4; i++) L('#0d0c0c', 3, [316, 262], [308 + i * 6, 286]);
            for (let i = 0; i < 4; i++) L('#0d0c0c', 3, [196, 262], [186 + i * 6, 286]);
            c.fillStyle = '#d5cdb8';
            c.beginPath();
            c.ellipse(256, 68, 27, 34, 0, 0, 7);
            c.fill();
            ring('#0d0c0c', 6, 256, 68, 30);
            for (const x of [245, 268]) for (let i = 0; i < 3; i++) ring('#0d0c0c', 4, x, 58, 2 + i * 1.5);
            L('#a3121c', 4, [244, 64], [240, 74], [246, 84]);
            L('#a3121c', 4, [238, 85], [274, 85]);
            for (let i = 0; i < 6; i++) L('#a3121c', 3, [240 + i * 6.5, 79], [241 + i * 6.5, 92]);
            // the girl and her dog
            ring('#b5532f', 5, 92, 300, 11);
            L('#c0392b', 6, [92, 312], [78, 346], [106, 346], [92, 312]);
            L('#b5532f', 4, [92, 322], [118, 330]);
            L('#fbf8ef', 11, [124, 344], [156, 344]);
            L('#77736a', 3, [118, 334], [128, 332], [156, 336], [164, 326]);
            for (const x of [126, 134, 150, 157]) L('#77736a', 3, [x, 348], [x, 362]);
            ring('#77736a', 3, 119, 336, 7);
            L('#5d4a34', 4, [6, 366], [250, 372], [506, 364]);
            c.fillStyle = '#4a3a8a';
            c.font = '26px "Tiro Devanagari Hindi", serif';
            c.textAlign = 'center';
            c.fillText('हाना, ५ साल', 410, 350);
          },
          512,
          384,
        ),
      }),
    );
    d.rotation.y = -Math.PI / 2;
    d.position.set(u(4.54), 1.05, 3);
    scene.add(d);
  }
  spot('table', 'Hide under the table', u(0.2), -2.7, 0.1, [u(0.2), 0.26, -2.75]);
  spot('desk', 'Hide under the desk', u(3.9), 4.15, Math.PI, [u(3.9), 0.32, 4.1]);
  cupboard(u(-2.8), 0.56, Math.PI);
  cupboard(u(-2.32), -1.5, -Math.PI / 2);
  cupboard(u(-4.1), 4.42, Math.PI);
  urn(u(6.55), -1.35, -2.2);
  urn(u(6.6), 4.3, Math.PI + 0.5);
  urn(u(-6.6), -4.55, 0.8);
  door(u(0.5), -0.8, 1.1, 0, 'kiku');
  door(u(5), -0.8, 1.1, 0, 'bath');
  door(u(-4.2), 0.8, 1.1, 0, 'storage');
  // a door that is not there until 4:21: it comes out of the wall and cuts the upstairs hallway in two
  const shutter = door(u(-0.6), 0, 1.56, 1, 'shutter');
  shutter.g.scale.y = 1.3;
  shutter.g.position.y = 1.21;
  shutter.g.visible = false;
  shutter.stay = true;
  flush();
  const up = { root: upRoot, kikuBack, shutter, lamps: lamps.splice(nLamps), dolls, closet, shut, shutW };
  scene = mazeRoot;
  const n0 = lamps.length,
    nd = doors.length;
  const maze = buildMaze({
    solids,
    box,
    plane,
    wall,
    lamp,
    solid,
    lathe,
    put,
    m,
    H,
    D,
    scene,
    cupboard,
    urn,
    spot,
    walls,
    lamps,
    into,
    floors,
  });
  for (const [x, z, w, ax] of [
    [360, -4, 1.3, 0],
    [364, 0, 1.3, 1],
    [360, 4, 1.3, 0],
    [356, 0, 1.3, 1],
  ])
    door(x, z, w, ax, 'three');
  for (let i = 0; i < 3; i++) for (const q of [-1, 1]) door(500 + i * 14 + 3.2, q * 1.3, 1.2, 0, 'hall');
  door(603.5, 0, 1.2, 1, 'stuck');
  door(596.5, 0, 1.2, 1, 'stuckin');
  door(DOOR, 0, 2.5, 1, 'end');
  door(C0, 0, 1.2, 1, 'start');
  door(398, 0, 1.2, 1, 'stair');
  door(498, 0, 1.2, 1, 'hallin');
  door(545, 0, 1.2, 1, 'hallout');
  flush();
  maze.lamps = lamps.splice(n0);
  for (const L of [lamps, up.lamps, maze.lamps]) L.push(maze.sleeve.lamp);
  maze.doors = doors.slice(nd);
  await tick();
  m.leaf.side = 2;
  m.quilt.side = 2;
  await tick();
  return {
    up,
    maze,
    doors,
    spots,
    frames,
    leaves,
    doorW,
    frontW,
    gateW,
    garden,
    hedge,
    sash,
    winU,
    mats: m,
    glow,
    lamps,
    shojiM,
    tvM,
    phone,
    tvL,
    flameM,
  };
}
