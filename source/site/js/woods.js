// The forest behind the house: a bamboo grove, a graveyard, a well and a hut. Everything sits around x = 1000.
import * as THREE from 'three';
import { rope as strawRope } from './props.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { nodes, links } from './house.js';
import { solids, walls, ring, stand, tie, follow, slide, segHit } from './solid.js';
import { makeArm, body as castBody, still, cloneBody } from './real.js';
import { makeKid } from './kid.js';
import { bamboo, blocks, bellGate, gateThreads, memorial, signBoard } from './bamboo.js';
import { bank, chunri, grove, scarf, treeParts, wishTree, shrine } from './trees.js';
import { forestBits } from './x-d-forest.js';
import { loadSurface } from './textures.js';
import { clamp, mix, smooth } from './sdf.js';
import { graveBits, drowned } from './x-d-graves.js';
const { sin, cos, atan2, hypot, PI, max, min, abs, random, floor } = Math;
export const WX = 1000;
const EY = [0.04, 0.115, 0.057, 0.043, 0.058]; // where the statue's eyes and mouth sit on its head
// the way in, as one line from the gate to the hut
const PATH = [
  [0, 1],
  [2.6, -5],
  [2.6, -8.6],
  [-2.6, -10.8],
  [-2.6, -14],
  [2.7, -16.8],
  [2.7, -20.2],
  [0, -24],
  [0, -41],
  [3, -44.4],
  [3, -48.8],
  [0, -52],
  [0, -74],
  [-4.8, -77.6],
  [-4.8, -83.4],
  [-3.2, -88],
  [-3.2, -96.5],
  [-1.4, -100],
].map((p) => [p[0] + WX, p[1]]);
const LEN = [];
{
  let s = 0;
  PATH.forEach((p, i) => {
    if (i) s += hypot(p[0] - PATH[i - 1][0], p[1] - PATH[i - 1][1]);
    LEN.push(s);
  });
}
const along = (s) => {
  for (let i = 1; i < PATH.length; i++)
    if (s <= LEN[i] || i === PATH.length - 1) {
      const k = clamp((s - LEN[i - 1]) / (LEN[i] - LEN[i - 1])),
        a = PATH[i - 1],
        b = PATH[i];
      return { x: mix(a[0], b[0], k), z: mix(a[1], b[1], k), a: atan2(b[0] - a[0], b[1] - a[1]) };
    }
};
const project = (p) => {
  let best = 1e9,
    s = 0;
  for (let i = 1; i < PATH.length; i++) {
    const a = PATH[i - 1],
      b = PATH[i],
      dx = b[0] - a[0],
      dz = b[1] - a[1],
      L = LEN[i] - LEN[i - 1],
      k = clamp(((p.x - a[0]) * dx + (p.z - a[1]) * dz) / (L * L)),
      d = hypot(p.x - a[0] - dx * k, p.z - a[1] - dz * k);
    if (d < best) {
      best = d;
      s = LEN[i - 1] + L * k;
    }
  }
  return s;
};
export const woodsPath = { along, project, LEN };

export async function buildWoods(scene, floors, mats, tick) {
  const std = (color, roughness = 0.85, o = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...o }),
    rnd = ((i) => () => {
      i = (i * 16807) % 2147483647;
      return i / 2147483647;
    })(77),
    lamps = [],
    out = { lamps, jizo: [], arms: [], rock: null };
  const m = {
      ground: mats.ground,
      rock: mats.rock,
      timber: mats.timber,
      dark: mats.dark,
      tatami: mats.tatami,
      sindoor: std(0xb82808, 0.6),
      cloth: chunri(),
      brass: std(0x9a7a38, 0.4, { metalness: 0.8 }),
      iron: std(0x1c1a18, 0.55, { metalness: 0.65 }),
      glass: std(0x1a120a, 0.3, { emissive: 0xffa552, emissiveIntensity: 0.25 }),
      bark: 0,
      black: std(0x020203, 0.4),
    },
    bag = {},
    add = (g, k) => {
      g = g.index ? g.toNonIndexed() : g;
      for (const a of Object.keys(g.attributes))
        if (!['position', 'normal', 'uv'].includes(a)) g.deleteAttribute(a);
      (bag[k] ||= []).push(g);
      return g;
    };
  {
    const [ce, mo] = await Promise.all(['cedar', 'moss'].map(loadSurface));
    const S = (t, o) => new THREE.MeshStandardMaterial({ map: t.map, normalMap: t.normalMap, ...o });
    m.bark = S(ce, { color: 0x9a8f86, roughness: 0.95 });
    m.rock = S(mo, { color: 0x9b9c96, roughness: 0.95 });
    out.rock = m.rock;
  }
  const box = (k, w, h, d, x, y, z, ry = 0, rz = 0) => {
    const g = new THREE.BoxGeometry(w, h, d),
      p = g.attributes.position,
      n = g.attributes.normal,
      u = g.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      const X = p.getX(i) + x,
        Y = p.getY(i) + y,
        Z = p.getZ(i) + z;
      let a, b;
      if (abs(n.getY(i)) > 0.5) [a, b] = [X, Z];
      else [a, b] = abs(n.getX(i)) > 0.5 ? [Z, Y] : [X, Y];
      if (h > max(w, d) && k !== 'rock') [a, b] = [b, a];
      u.setXY(i, a / 1.8, b / 1.8);
    }
    if (rz) g.rotateZ(rz);
    if (ry) g.rotateY(ry);
    g.translate(x + WX, y, z);
    add(g, k);
  };
  const lathe = (k, pts, x, y, z, s = 20) => {
      const g = new THREE.LatheGeometry(
        pts.map((p) => new THREE.Vector2(...p)),
        s,
      );
      g.translate(x + WX, y, z);
      add(g, k);
    },
    solid = (x0, x1, z0, z1) => solids.push(Object.assign([x0 + WX, x1 + WX, z0, z1], { wood: 1 })),
    wallS = (x0, x1, z0, z1) => walls.push([x0 + WX, x1 + WX, z0, z1]);
  const plane = (k, x0, x1, z0, z1, U = 3.4, y = 0) => {
    const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0);
    g.rotateX(-PI / 2);
    g.translate((x0 + x1) / 2 + WX, y, (z0 + z1) / 2);
    const p = g.attributes.position,
      u = g.attributes.uv;
    for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i) / U, p.getZ(i) / U);
    const o = new THREE.Mesh(g, m[k]);
    o.receiveShadow = true;
    scene.add(o);
    floors.push(o);
  };
  plane('ground', -26, 26, -124, 1.9, 2.6); // beyond the gate (z 1.9) stands the garden, see join.js
  // the open ground; the trees begin at its edge. He can walk in between them, as far as the bank of stones (see below)
  const free = [
    [-4, 4, -45, 3.4],
    [2, 4, -48.5, -44.5],
    [-9, 9, -78, -48],
    [-6, -3.6, -83.5, -77.5],
    [-7, 7, -101, -83],
    [-6, 0, -107, -101],
  ];
  // no way back through the gate until the photograph is whole
  solid(-1.4, 1.4, 1.9, 2.0);
  out.shut = solids.at(-1);
  // the trees. Every stretch has its own: old oaks behind the gate, then red pines, deodars over the graves, and
  // crooked buransh round the well, so that nobody walks in a circle without knowing it
  {
    const o = new THREE.Object3D(),
      L = [],
      inside = (x, z, r, g) => r.some(([a, b, c, d]) => x > a - g && x < b + g && z > c - g && z < d + g),
      moss = { map: m.rock.map, normalMap: m.rock.normalMap },
      sow = (n, gap, near, wide, pick, tries = 9000) => {
        const own = [];
        while (own.length < n && tries-- > 0) {
          const x = -14 + rnd() * 28,
            z = -111 + rnd() * 112.5;
          if (inside(x, z, free, near) || !inside(x, z, free, wide)) continue;
          if (own.some((q) => hypot(q.x - x, q.z - z) < gap)) continue;
          const [k, s] = pick(z, rnd());
          own.push({ k, x, z, s });
        }
        L.push(...own);
      },
      zone = (z) => (z > -19 ? 0 : z > -46 ? 1 : z > -80 ? 2 : 3);
    // the big ones
    sow(290, 1.25, 0.5, 4.4, (z, q) => {
      const k = [
        ['oak', 'oak', 'oak', 'deodar'],
        ['pine', 'pine', 'pine', 'oak'],
        ['deodar', 'deodar', 'oak', 'pine'],
        ['buransh', 'oak', 'buransh', 'deodar'],
      ][zone(z)][floor(q * 4)];
      return [k, (k === 'oak' ? 0.85 : 0.8) + rnd() * 0.45];
    });
    // what closes the view between them
    sow(260, 0.85, 1.0, 3.8, (z, q) =>
      q < 0.5 ? ['young', 0.7 + rnd() * 0.5] : ['bush', 1.1 + rnd() * 0.8],
    );
    sow(520, 0.42, 0.12, 2.4, () => ['fern', 0.6 + rnd() * 0.7]);
    /* three things that lie across the way */
    // 1. a deodar that fell long ago; ferns and seedlings live on it
    {
      const g = new THREE.CylinderGeometry(0.62, 0.5, 5.6, 16, 10),
        p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const a = atan2(p.getZ(i), p.getX(i)),
          k = 1 + 0.08 * sin(a * 7 + p.getY(i)) + 0.05 * sin(p.getY(i) * 3);
        p.setX(i, p.getX(i) * k);
        p.setZ(i, p.getZ(i) * k);
        if (p.getY(i) < -2.7) p.setY(i, p.getY(i) + 0.5 * sin(a * 5) ** 2); // splintered
      }
      g.computeVertexNormals();
      g.rotateZ(PI / 2 + 0.03)
        .rotateY(0.06)
        .translate(WX - 1.7, 0.5, -6.75);
      stand(add(g, 'bark'), { wood: 1 });
      solids.push(Object.assign(ring(WX + 0.92, -6.6, 0.32), { wood: 1 }));
      for (let i = 0; i < 9; i++) {
        const h = 0.4 + rnd() * 0.9,
          c = new THREE.CylinderGeometry(0.02, 0.065, h, 6).translate(0, h / 2 + 0.45, 0);
        c.rotateX((rnd() - 0.5) * 2.4)
          .rotateZ((rnd() - 0.5) * 0.7)
          .translate(WX - 4 + i * 0.6, 0.5, -6.75);
        add(c, 'bark');
      }
      for (let i = 0; i < 22; i++)
        L.push({
          k: 'fern',
          x: -4.1 + rnd() * 4.9,
          y: i % 2 ? 1.0 : 0,
          z: -6.75 + (i % 2 ? (rnd() - 0.5) * 0.3 : i % 4 ? 0.72 : -0.72),
          s: 0.6 + rnd() * 0.6,
        });
      for (const [x, z, k, s] of [
        [-3.6, -6.2, 'young', 0.75],
        [-2.4, -7.3, 'young', 0.9],
        [-0.7, -7.3, 'bush', 1.1],
        [-3.4, -7.4, 'bush', 1.4],
        [0.5, -7.2, 'young', 0.6],
      ])
        L.push({ k, x, z, s });
    }
    // 2. the tree of wishes
    {
      const t = wishTree(moss, m.brass, 1.3, 1);
      t.position.set(WX + 0.75, 0, -12.35);
      t.rotation.y = 1.2;
      scene.add(t);
      stand(t.children[0], { wood: 1 });
      for (const [x, z, k, s] of [
        [2.2, -12.1, 'bush', 1.5],
        [3.3, -12.6, 'oak', 0.9],
        [2.7, -12.9, 'young', 0.9],
        [-0.7, -12.9, 'fern', 1.3],
        [-0.5, -11.8, 'fern', 1.1],
        [1.7, -11.7, 'fern', 1.3],
        [2.9, -11.7, 'fern', 1.2],
        [1.6, -13, 'bush', 1.1],
      ])
        L.push({ k, x, z, s });
    }
    // 3. a fall of rock with a buransh on it, and one thin clump of bamboo
    {
      for (let i = 0; i < 15; i++) {
        const q = i < 6 ? 0.55 + rnd() * 0.35 : 0.22 + rnd() * 0.25,
          g = new THREE.IcosahedronGeometry(q, 2),
          p = g.attributes.position,
          e = rnd() * 9;
        for (let j = 0; j < p.count; j++) {
          const [X, Y, Z] = [p.getX(j), p.getY(j), p.getZ(j)],
            k = 1 + 0.2 * sin((X * 3) / q + e) * sin((Y * 4) / q + e) + 0.09 * sin((Z * 7) / q + e);
          p.setXYZ(j, X * k * 1.15, max(-q * 0.7, min(q * 0.75, Y * k)), Z * k);
        }
        g.computeVertexNormals();
        const x = i < 6 ? -3.6 + i * 0.85 : -4 + rnd() * 5,
          z = -18.45 + (rnd() - 0.5) * (i < 6 ? 0.3 : 1.3);
        g.rotateY(rnd() * 6).translate(WX + x, i < 6 ? q * 0.55 : q * 0.4 + (i % 3 === 0 ? 0.75 : 0), z);
        stand(add(g, 'rock'), { wood: 1, k: 1.03 });
      }
      L.push(
        { k: 'buransh', x: -1.3, y: 0.55, z: -18.5, s: 0.95 },
        { k: 'buransh', x: -3.1, y: 0.3, z: -18.7, s: 0.85 },
      );
      for (let i = 0; i < 12; i++)
        L.push({
          k: 'fern',
          x: -3.9 + rnd() * 5,
          y: i % 2 ? 0.85 : 0,
          z: -18.45 + (rnd() - 0.5) * 1.5,
          s: 0.7 + rnd() * 0.5,
        });
      const BB = bamboo(),
        P = [];
      for (let i = 0; i < 13; i++) P.push([0.45 + rnd() * 0.7, -18.1 - rnd() * 1.0]);
      for (const [x, z] of P) solids.push(ring(WX + x, z, 0.05));
      blocks(
        scene,
        BB.stemG(7, 0.8, 0.62, 6),
        BB.mat,
        P,
        99,
        (o, [x, z], i, c) => {
          o.position.set(x + WX, -0.05, z);
          o.rotation.set((rnd() - 0.5) * 0.3, rnd() * 6, (rnd() - 0.5) * 0.3);
          o.scale.setScalar(0.75 + rnd() * 0.3);
          c.setHSL(0.17, 0.2, 0.4 + rnd() * 0.25);
        },
        1,
      );
      blocks(
        scene,
        BB.leafG,
        BB.leaf,
        Array.from({ length: 60 }, (_, i) => P[i % 13]),
        99,
        (o, [x, z], i, c) => {
          o.position.set(x + WX, 1.5 + rnd() * 3.4, z);
          o.rotation.set((rnd() - 0.5) * 0.7, rnd() * 6.3, -0.1 - rnd() * 0.5);
          o.scale.setScalar(0.5 + rnd() * 0.5);
          c.setHSL(0.24, 0.1, 0.5 + rnd() * 0.3);
        },
        2,
      );
    }
    // the end of the forest for him: a bank of mossy stones, all the way round, and across the way beside the three things
    bank(
      scene,
      [
        [[-1.9, 2], [-5.4, 1.9], [-5.6, -10], [-5.3, -22], [-5.7, -34], [-5.5, -46.4], [1.5, -46.6]],
        [[1.9, 2], [5.4, 1.9], [5.5, -12], [5.7, -26], [5.3, -40], [5.5, -46.4], [4.5, -46.5]],
        [[-5.5, -46.4], [-10.4, -46.6], [-10.7, -62], [-10.4, -79.6], [-7.2, -80.2], [-6.9, -82.2], [-8.4, -83.2], [-8.7, -95], [-8.4, -106.3], [-5.9, -106.8]],
        [[5.5, -46.4], [10.4, -46.6], [10.7, -60], [10.5, -61.8]],
        [[10.5, -64.2], [10.7, -70], [10.4, -80.2], [2, -80.4], [-2.9, -80.6]],
        [[8.4, -80.4], [8.7, -92], [8.5, -102.3], [0.1, -102.4]],
        [[-4.5, -6.7], [-5.5, -6.7]],
        [[-0.8, -12.4], [0.05, -12.4]],
        [[1.5, -12.5], [5.4, -12.4]],
        [[-4.1, -18.5], [-5.4, -18.4]],
      ],
      L,
      { X: WX, mat: Object.assign(m.rock.clone(), { color: new THREE.Color(0x586c5e) }) },
    ); // prettier-ignore
    grove(scene, L, { X: WX, moss, key: (p) => floor(p.z / 13) });
    // the shrine of the dead children, seen from every grave
    const s = shrine(m.rock, m.brass, new THREE.MeshBasicMaterial({ color: 0xffb050 }));
    s.position.set(WX + 9.75, 0, -63);
    s.rotation.y = -PI / 2;
    s.scale.setScalar(1.25);
    scene.add(s);
    solid(8.8, 10.7, -63.95, -62.05);
    const F = new THREE.InstancedMesh(
      new THREE.PlaneGeometry(0.1, 0.04),
      std(0x573a22, 0.9, { side: 2, polygonOffset: true, polygonOffsetFactor: -2 }),
      2600,
    );
    for (let i = 0; i < 2600; i++) {
      o.position.set(WX - 10 + rnd() * 20, 0.008 + rnd() * 0.012, -108 + rnd() * 112);
      o.rotation.set(-PI / 2 + (rnd() - 0.5) * 0.3, 0, rnd() * 6.3);
      o.scale.setScalar(0.7 + rnd());
      if (o.position.z > 1.8) o.scale.setScalar(0);
      o.updateMatrix();
      F.setMatrixAt(i, o.matrix);
    }
    F.receiveShadow = true;
    F.frustumCulled = false;
    scene.add(F);
  }
  await tick?.();
  // cedars
  const cedar = (x, z, r, s) => {
    const g = new THREE.CylinderGeometry(r * 0.7, r * 1.25, 11, 14, 8),
      p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const a = atan2(p.getZ(i), p.getX(i)),
        k = 1 + 0.09 * sin(a * 7 + p.getY(i)) + 0.05 * sin(a * 13);
      p.setX(i, p.getX(i) * k);
      p.setZ(i, p.getZ(i) * k);
    }
    g.computeVertexNormals();
    g.translate(x + WX, 5.4, z);
    add(g, 'bark');
    (out.trees ||= []).push([x + WX, z, r]);
    if (s) stand(g, { wood: 1 });
  };
  cedar(0, -43.9, 0.55, 1);
  for (const [x, z] of [
    [-3.3, -28],
    [3.4, -31.5],
    [-3.5, -35.5],
    [3.3, -39],
    [-8.2, -49.4],
    [8, -76.6],
    [-8.4, -66],
    [8.3, -58],
    [6.2, -84.4],
    [-6.3, -99.6],
    [5.8, -99],
  ])
    cedar(x, z, 0.32 + rnd() * 0.12, 1);
  // their boughs: the crown of a deodar, without its trunk
  for (const [x, z] of [
    [0, -43.9],
    [-3.3, -28],
    [3.3, -39],
    [-8.4, -66],
    [8.3, -58],
    [-6.3, -99.6],
  ]) {
    const o = new THREE.Mesh(treeParts('deodar', 0).at(-1).g, treeParts('deodar', 0).at(-1).m);
    o.position.set(WX + x, 0.2, z);
    o.rotation.y = z;
    o.layers.set(1);
    scene.add(o);
  }
  // hurricane lanterns hung on crooked sticks: real lights
  const lantern = (x, z, I = 9, dist = 9) => {
    // a crooked branch rammed into the ground, stones round its foot; the lantern hangs from the crook
    const d = x < 0 ? -1 : 1,
      P = [
        [0.27, -0.1, 0.026],
        [0.24, 0.5, 0.023],
        [0.29, 1.05, 0.02],
        [0.2, 1.42, 0.017],
        [0.06, 1.5, 0.014],
        [-0.06, 1.44, 0.01],
      ],
      cu = new THREE.CatmullRomCurve3(
        P.map((q) => new THREE.Vector3(x + WX + q[0] * d, q[1], z + sin(q[1] * 5 + z) * 0.03)),
      );
    add(new THREE.TubeGeometry(cu, 14, 0.021, 6), 'bark');
    solids.push(ring(x + WX + d * 0.26, z, 0.17));
    for (let i = 0; i < 6; i++)
      box(
        'rock',
        0.13 + rnd() * 0.08,
        0.1 + rnd() * 0.08,
        0.13 + rnd() * 0.06,
        x + d * 0.26 + sin(i * 1.05) * 0.13,
        0.05,
        z + cos(i * 1.05) * 0.13,
        rnd() * 3,
      );
    box('iron', 0.006, 0.26, 0.006, x, 1.36, z);
    lathe(
      'iron',
      [
        [0, 0.84],
        [0.1, 0.85],
        [0.105, 0.9],
        [0.06, 0.93],
        [0.045, 0.95],
        [0, 0.95],
      ],
      x,
      0,
      z,
      14,
    );
    lathe(
      'iron',
      [
        [0.045, 1.1],
        [0.07, 1.11],
        [0.05, 1.14],
        [0.025, 1.17],
        [0.035, 1.2],
        [0, 1.2],
      ],
      x,
      0,
      z,
      14,
    );
    for (const s of [-1, 1]) {
      box('iron', 0.014, 0.26, 0.014, x + s * 0.09, 1.02, z);
      box('iron', 0.05, 0.012, 0.012, x + s * 0.07, 1.15, z);
    }
    const hoop = new THREE.TorusGeometry(0.095, 0.006, 5, 20, PI);
    hoop.translate(x + WX, 1.15, z);
    add(hoop, 'iron');
    const mat = std(0x2a1c0c, 0.3, {
        emissive: 0xffa552,
        emissiveIntensity: 1.9,
        transparent: true,
        opacity: 0.8,
      }),
      b = new THREE.Mesh(new THREE.SphereGeometry(0.052, 14, 10).scale(1, 1.55, 1), mat);
    b.position.set(x + WX, 1.025, z);
    scene.add(b);
    const L = {
      l: { position: new THREE.Vector3(x + WX, 1.95, z), distance: dist, intensity: 0, color: 0xffa050 },
      mat,
      I,
      x: x + WX,
      z,
      on: 1,
      seed: (((z * 1.37) % 9) + 9) % 9,
      E: 1.9,
    };
    lamps.push(L);
    return L;
  };
  for (const p of [
    [3.5, -2.4],
    [-3.4, -9.6],
    [3.4, -15],
    [-3.3, -21.6],
    [-2.2, -42.6],
    [5, -50],
    [-5.2, -57],
    [5.2, -69],
    [2.9, -57.2],
    [-3.1, -68.6],
    [-6.6, -75.6],
    [5.2, -86.6],
    [-6.2, -91],
  ])
    lantern(...p);
  // the gate of the hill shrine: stone, brass bells, red cloth
  {
    const G = bellGate(WX, 1.9);
    scene.add(G.posts, G.top);
    for (const s of [-1, 1]) solid(s * 1.5 - 0.2, s * 1.5 + 0.2, 1.7, 2.1);
    scene.add(tie(gateThreads(WX, 1.95), out.shut, solids));
    const a = signBoard(['कालीधार · देव वन', 'सूरज ढलने के बाद भीतर न जाएँ'], 0.95, 0.45, 1.15);
    a.position.set(WX - 2.25, 0, 2.2);
    a.rotation.y = 0.25;
    const b = signBoard(['बच्चों का थान', 'यहाँ शोर न करें'], 0.85, 0.4, 0.95);
    b.position.set(WX - 2.9, 0, -46.3);
    b.rotation.y = 0.3;
    const c = signBoard(['पुराना कुआँ', 'रात में पानी न भरें'], 0.75, 0.38, 0.85);
    c.position.set(WX + 4.1, 0, -93.2);
    c.rotation.y = -0.9;
    scene.add(a, b, c);
  }
  // graves in crooked rows
  {
    const G = [];
    for (const x of [-7.6, -6, 6, 7.6])
      for (let z = -52; z > -77; z -= 2.6) G.push([x + (rnd() - 0.5) * 0.5, z + (rnd() - 0.5) * 0.5]);
    for (const x of [-4.3, 4.3]) for (const z of [-52.5, -74.5]) G.push([x, z]);
    for (const [x, z] of G) {
      if (x > 5 && abs(z + 63) < 1.5) continue; // the way to the shrine
      if (hypot(x + 5.2, z + 57) < 0.9 || hypot(x - 5.2, z + 69) < 0.9 || hypot(x + 6.6, z + 75.6) < 0.9)
        continue;
      const h = 0.42 + rnd() * 0.42,
        t = (rnd() - 0.5) * 0.2,
        w = 0.24 + rnd() * 0.14,
        ry = (rnd() - 0.5) * 0.4;
      // a flat plinth, and a worn upright stone with a rounded head
      box('rock', 0.6, 0.1, 0.5, x, 0.05, z, ry * 0.5);
      box('rock', w, h, 0.11, x, 0.1 + h / 2, z, ry, t);
      const cap = new THREE.CylinderGeometry(w / 2, w / 2, 0.108, 12, 1, false, PI / 2, PI)
        .rotateX(PI / 2)
        .rotateZ(t);
      cap.rotateY(ry);
      cap.translate(x + WX - sin(t) * cos(ry) * h * 0.5, 0.1 + h / 2 + cos(t) * h * 0.5, z);
      add(cap, 'rock');
      {
        const e = w / 2 - 0.05;
        solids.push(ring(x + WX - e * cos(ry), z + e * sin(ry), 0.1, x + WX + e * cos(ry), z - e * sin(ry)));
      }
      if (rnd() < 0.5) {
        // sindoor on its brow, and now and then a chunri over one shoulder
        box(
          'sindoor',
          w * 0.42,
          h * 0.2,
          0.004,
          x - sin(t) * h * 0.3,
          0.1 + h * 0.78,
          z + 0.056 * cos(ry),
          ry,
          t + 0.1,
        );
        if (rnd() < 0.6)
          add(scarf(0.15, h * 0.75, x + WX + w * 0.3, 0.12 + h * 0.98, z + 0.075, ry, rnd() * 9), 'cloth');
      }
      if (rnd() < 0.22)
        lathe(
          'brass',
          [
            [0, 0.1],
            [0.035, 0.1],
            [0.055, 0.135],
            [0.045, 0.14],
          ],
          x + 0.1,
          0,
          z + 0.17,
          10,
        );
    }
    out.graves = G;
  }
  // the well
  {
    const x = 2.4,
      z = -92;
    lathe(
      'rock',
      [
        [0.9, 0],
        [0.9, 0.5],
        [0.72, 0.52],
        [0.7, 0.45],
        [0.34, 0.012],
      ],
      x,
      0,
      z,
      28,
    );
    // cut stones laid round the lip, and a second ring of them below
    for (const [n, y, H, R] of [
      [15, 0.64, 0.24, 0.82],
      [17, 0.14, 0.26, 0.91],
    ])
      for (let i = 0; i < n; i++) {
        const a = (i / n) * PI * 2 + y;
        box('rock', (2 * PI * R) / n - 0.018, H + rnd() * 0.025, 0.22, x + sin(a) * R, y, z + cos(a) * R, a);
      }
    box('rock', 2.6, 0.06, 2.4, x, 0.02, z, 0.05);
    const w = new THREE.Mesh(
      new THREE.CircleGeometry(0.385, 32).rotateX(-PI / 2),
      new THREE.MeshPhysicalMaterial({ color: 0x05070b, roughness: 0.04, clearcoat: 1 }),
    );
    w.position.set(x + WX, 0.06, z); // above the slab the well stands on
    scene.add(w);
    // two stone pillars, a beam, and an iron pulley wheel
    for (const q of [[x, 1.02], [x - 0.99, 0.15], [x + 0.99, 0.15]]) solids.push(Object.assign(ring(q[0] + WX, z, q[1]), { wood: 1 })); // prettier-ignore
    for (const s of [-1, 1]) {
      let y = 0;
      while (y < 2.42) {
        const H = min(0.26 + rnd() * 0.18, 2.45 - y);
        box(
          'rock',
          0.22 + rnd() * 0.04,
          H - 0.008,
          0.26 + rnd() * 0.04,
          x + s * 0.99,
          y + H / 2,
          z,
          (rnd() - 0.5) * 0.15,
        );
        y += H;
      }
    }
    box('timber', 2.45, 0.14, 0.16, x, 2.51, z);
    for (const s of [-1, 1]) box('iron', 0.016, 0.3, 0.02, x + s * 0.045, 2.33, z);
    box('iron', 0.13, 0.025, 0.025, x, 2.2, z);
    const wheel = new THREE.TorusGeometry(0.15, 0.022, 8, 24);
    wheel.translate(x + WX - 0.15, 2.2, z);
    add(wheel, 'iron');
    for (let i = 0; i < 4; i++) box('iron', 0.29, 0.014, 0.014, x - 0.15, 2.2, z, 0, (i * PI) / 4);
    const tied = new THREE.CylinderGeometry(0.0165, 0.0165, 1.74, 6).rotateZ(0.37);
    tied.translate(x + WX - 0.62, 1.39, z);
    add(tied, 'timber');
    // a brass pot left on the stone, mouth up
    lathe(
      'brass',
      [
        [0, 0.76],
        [0.08, 0.77],
        [0.15, 0.85],
        [0.14, 0.93],
        [0.07, 0.99],
        [0.065, 1.02],
        [0.095, 1.05],
      ],
      x - 0.55,
      0,
      z - 0.6,
      20,
    );
    const rope = strawRope(0.0165, 1.6);
    rope.position.set(x + WX, 1.35, z);
    scene.add(rope);
    const b = new THREE.Group();
    {
      const q = new THREE.Mesh(
        new THREE.CylinderGeometry(0.15, 0.12, 0.22, 18, 1, true),
        std(0x8a6a2e, 0.34, { side: 2, metalness: 0.85 }),
      );
      b.add(q);
      // rolled rim, a band, and the iron handle let down to one side
      for (const [r, y, t, mt] of [
        [0.152, 0.11, 0.012, q.material],
        [0.127, -0.07, 0.007, m.iron],
      ]) {
        const o = new THREE.Mesh(new THREE.TorusGeometry(r, t, 8, 24).rotateX(PI / 2), mt);
        o.position.y = y;
        b.add(o);
      }
      const hd = new THREE.Mesh(new THREE.TorusGeometry(0.152, 0.008, 6, 20, PI), m.iron);
      hd.position.y = 0.1;
      hd.rotation.x = PI * 0.86;
      b.add(hd);
      // hair, nothing but wet hair: a coil of it inside, and long strands stuck to the outside of the bucket
      const coil = [],
        over = [],
        strand = (P, w0, to) => {
          const cu = new THREE.CatmullRomCurve3(P.map((q) => new THREE.Vector3(...q))),
            n = 12,
            pos = [],
            uv = [],
            ix = [],
            up = new THREE.Vector3(),
            sd = new THREE.Vector3();
          for (let i = 0; i <= n; i++) {
            const q = cu.getPoint(i / n),
              t = cu.getTangent(i / n),
              w = w0 * (1 - 0.7 * (i / n) ** 2);
            up.set(q.x, q.y < 0.11 && hypot(q.x, q.z) > 0.15 ? 0 : 0.3, q.z).normalize();
            sd.crossVectors(t, up).normalize();
            for (const e of [-1, 1]) {
              pos.push(q.x + sd.x * w * e, q.y + sd.y * w * e, q.z + sd.z * w * e);
              uv.push((e + 1) / 2, 1 - i / n);
            }
            if (i) ix.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2 - 1, i * 2 + 1, i * 2);
          }
          const g = new THREE.BufferGeometry();
          g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
          g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
          g.setIndex(ix);
          g.computeVertexNormals();
          to.push(g);
        };
      for (let i = 0; i < 330; i++) {
        const a = rnd() * 6.3,
          q = 0.02 + rnd() * 0.115,
          y = 0.13 + rnd() * 0.02 - q * q * 3.2,
          d = rnd() < 0.8 ? 1 : -1,
          P = [];
        for (let j = 0; j < 5; j++) {
          const e = a + d * j * 0.55,
            Q = min(0.143, max(0.01, q + sin(j * 1.7 + i) * 0.022));
          P.push([cos(e) * Q, y + 0.014 * sin(j * 2.1 + i), sin(e) * Q]);
        }
        strand(P, 0.0025 + rnd() * 0.004, coil);
      }
      for (let i = 0; i < 170; i++) {
        // they lie together in five or six wet tails
        const a = [0.3, 1.1, 2.4, 3.3, 4.6, 5.5][i % 6] + (rnd() - 0.5) * 0.5,
          l = 0.1 + rnd() * rnd() * 0.34,
          c = (e, q, y) => [cos(e) * q, y, sin(e) * q],
          m = [0.3, 1.1, 2.4, 3.3, 4.6, 5.5][i % 6];
        strand(
          [
            c(a - 0.9, 0.06, 0.128),
            c(a - 0.3, 0.12, 0.132),
            c(a, 0.153, 0.13),
            c(mix(a, m, 0.3), 0.166, 0.09),
            c(mix(a, m, 0.6), 0.158 - l * 0.05, 0.05 - l * 0.4),
            c(mix(a, m, 0.85), 0.15, 0.03 - l),
          ],
          0.002 + rnd() * 0.0035,
          over,
        );
      }
      const hm = makeKid().hair[0].material.clone();
      hm.roughness = 0.22;
      hm.envMapIntensity = 1.3;
      hm.color.setHex(0x3a3c46);
      const deep = new THREE.Mesh(
        new THREE.SphereGeometry(0.143, 20, 8, 0, 7, 0, 1.4).scale(1, 0.66, 1),
        new THREE.MeshStandardMaterial({ color: 0x030304, roughness: 0.3 }),
      );
      deep.position.y = 0.01;
      const out = new THREE.Mesh(mergeGeometries(over), hm);
      b.add(deep, new THREE.Mesh(mergeGeometries(coil), hm), out);
      b.userData.out = out;
    }
    b.position.set(x + WX, 0.3, z);
    b.visible = false;
    scene.add(b);
    out.well = { x: x + WX, z, rope, bucket: b };
  }
  // the hut, with a crack in its wall
  {
    const x0 = -5.8,
      x1 = -0.4,
      z0 = -106.4,
      z1 = -101.3,
      H = 2.3;
    plane('rock', x0, x1, z0, z1, 1.3, 0.006);
    // dry stone walls: courses of cut stone over a dark core; on the front, one gap to look through
    const courses = [0, 0.17, 0.33, 0.48, 0.62, 0.73, 0.84, 1.01, 1.16, 1.33, 1.48, 1.66, 1.8, 1.97, 2.13, H];
    const boards = (ax, c, a, b, gap) => {
      const front = !ax && c > -102;
      for (let r = 0; r < courses.length - 1; r++) {
        const y0 = courses[r],
          y1 = courses[r + 1],
          cuts = [];
        if (gap && y0 < 2.05) cuts.push(gap);
        if (front && y0 > 0.6 && y1 < 0.86) cuts.push([-4.41, -4.19]);
        const spans = [];
        let s = a;
        for (const [g0, g1] of cuts.sort((p, q) => p[0] - q[0])) {
          spans.push([s, g0]);
          s = g1;
        }
        spans.push([s, b]);
        for (const [s0, s1] of spans) {
          let q = s0;
          while (q < s1 - 0.01) {
            let w = 0.22 + rnd() * 0.3;
            if (s1 - q - w < 0.18) w = s1 - q;
            const mid = q + w / 2,
              d = 0.1 + rnd() * 0.035,
              bw = w - 0.012,
              bh = y1 - y0 - 0.012;
            ax
              ? box('rock', d, bh, bw, c, (y0 + y1) / 2, mid)
              : box('rock', bw, bh, d, mid, (y0 + y1) / 2, c);
            ax
              ? box('black', 0.05, y1 - y0, w, c, (y0 + y1) / 2, mid)
              : box('black', w, y1 - y0, 0.05, mid, (y0 + y1) / 2, c);
            q += w;
          }
        }
      }
    };
    boards(0, z1, x0, x1, [-2, -0.9]);
    boards(0, z0, x0, x1);
    boards(1, x0, z0, z1);
    boards(1, x1, z0, z1);
    wallS(x0, -2, z1 - 0.05, z1 + 0.05);
    wallS(-0.9, x1, z1 - 0.05, z1 + 0.05);
    wallS(x0, x1, z0 - 0.05, z0 + 0.05);
    wallS(x0 - 0.05, x0 + 0.05, z0, z1);
    wallS(x1 - 0.05, x1 + 0.05, z0, z1);
    {
      const cx = (x0 + x1) / 2,
        cz = (z0 + z1) / 2,
        g = new THREE.CylinderGeometry(0.01, 4.3, 1.66, 4, 1);
      g.rotateY(PI / 4);
      g.translate(cx + WX, H + 0.79, cz);
      add(g, 'black');
      // rows of split slate on all four sides
      for (let r = 0; r < 9; r++) {
        const half = 3.2 - r * 0.345,
          y = H + 0.02 + r * 0.183;
        for (let side = 0; side < 4; side++)
          for (let q = -half; q < half - 0.05;) {
            const w = min(0.3 + rnd() * 0.25, half - q),
              s = new THREE.BoxGeometry(w - 0.012, 0.03 + rnd() * 0.012, 0.42);
            s.rotateX(0.5);
            s.translate(q + w / 2, y + rnd() * 0.015, half - 0.14 + rnd() * 0.03);
            s.rotateY((side * PI) / 2);
            s.translate(cx + WX, 0, cz);
            add(s, 'rock');
            q += w;
          }
      }
    }
    // a heavy timber frame round the doorway
    for (const q of [-2.04, -0.86]) box('timber', 0.11, 2.12, 0.18, q, 1.06, z1);
    box('timber', 1.36, 0.13, 0.19, -1.45, 2.14, z1);
    const d = new THREE.Group(),
      q = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.05, 0.05), m.timber);
    q.position.set(0.55, 1.02, 0);
    q.castShadow = true;
    d.add(q);
    // planks, iron straps, and the chain (saankal) hanging loose
    const bit = (w, h, t, x, y, mt) => {
      const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, t), mt);
      o.position.set(x, y, 0.03);
      d.add(o);
    };
    for (let i = 1; i < 5; i++) bit(0.008, 2.0, 0.004, i * 0.22, 1.02, m.black);
    for (const y of [0.3, 1.05, 1.75]) bit(1.04, 0.07, 0.012, 0.55, y, m.iron);
    for (let i = 0; i < 7; i++) {
      const o = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.006, 6, 12), m.iron);
      o.position.set(0.97, 1.45 - i * 0.037, 0.05);
      o.rotation.y = i % 2 ? PI / 2 : 0;
      d.add(o);
    }
    d.position.set(WX - 2, 0, z1 + 0.06);
    scene.add(d);
    const w = [WX - 2, WX - 0.9, z1 - 0.02, z1 + 0.08];
    walls.push(w);
    out.hut = { door: d, wall: w, x0: x0 + WX, x1: x1 + WX, z0, z1, crack: { x: WX - 4.3, z: z1 } };
    box('timber', 0.9, 0.32, 0.5, -5.2, 0.16, -105.8);
    solid(-5.65, -4.75, -106.05, -105.55);
    const L = lantern(-5.1, -102.1, 5, 6);
    L.hut = 1;
    for (let i = 0; i < 7; i++)
      add(scarf(0.1, 0.4 + rnd() * 0.3, WX - 5 + i * 0.62, 2.15, -103.4 + sin(i * 3) * 1.4, i, i), 'cloth');
  }
  // seven little memorial stones; tonight, one too many
  const stoneMap = m.rock.map;
  for (let i = 0; i < 7; i++) {
    const r = memorial(stoneMap, i + 1),
      g = r.root,
      H = r.B.head,
      black = new THREE.MeshStandardMaterial({ color: 0x050303, roughness: 0.3 }),
      ey = [],
      live = (H.userData.live = []),
      gem = (x, y, z, q, s, mt, a = live) => {
        const e = new THREE.Mesh(new THREE.SphereGeometry(q, 20, 14), mt);
        e.position.set(x, y, z);
        e.scale.set(...s);
        H.add(e);
        a.push(e);
        return e;
      };
    for (const s of [-1, 1]) {
      gem(s * EY[0], EY[1], EY[2] - 0.007, 0.015, [1.2, 0.7, 0.65], black).visible = false;
      gem(
        s * EY[0],
        EY[1],
        EY[2] - 0.004,
        0.0135,
        [1, 0.8, 0.8],
        new THREE.MeshPhysicalMaterial({ color: 0x7d705e, roughness: 0.06, clearcoat: 1 }),
      ).visible = false;
      gem(
        s * EY[0],
        EY[1],
        EY[2] + 0.0055,
        0.0066,
        [1, 1, 0.5],
        new THREE.MeshBasicMaterial({ color: 0x050101 }),
      ).visible = false;
    }
    const mo = gem(0, EY[3], EY[4] - 0.007, 0.016, [1, 0.1, 0.5], black, []);
    {
      // not a neat round hole: a torn, uneven one, longer downwards
      const q = mo.geometry.attributes.position;
      for (let k = 0; k < q.count; k++) {
        const x = q.getX(k),
          y = q.getY(k),
          a = atan2(y, x),
          j = 1 + 0.2 * sin(a * 5 + i) + 0.12 * sin(a * 11);
        q.setXY(k, x * j * (y < 0 ? 0.8 : 1), y * j * (y < 0 ? 1.3 : 0.8));
      }
    }
    mo.visible = false;
    g.visible = false;
    scene.add(g);
    follow(g, 0.17);
    out.jizo.push({ g, h: H, mo, ey, M: r.M, x: 0, z: 0 });
  }
  out.pud = new THREE.Mesh(
    new THREE.CircleGeometry(0.52, 40).rotateX(-PI / 2),
    new THREE.MeshPhysicalMaterial({
      color: 0x030507,
      roughness: 0.02,
      metalness: 0.3,
      clearcoat: 1,
      transparent: true,
      opacity: 0.9,
      polygonOffset: true,
      polygonOffsetFactor: -3,
    }),
  );
  out.pud.visible = false;
  scene.add(out.pud);
  for (let i = 0; i < 10; i++) {
    const a = makeArm();
    a.visible = false;
    scene.add(a);
    out.arms.push(a);
  }
  for (const k in bag) {
    const o = new THREE.Mesh(mergeGeometries(bag[k]), m[k]);
    o.castShadow = o.receiveShadow = true;
    scene.add(o);
  }
  // prettier-ignore
  out.bits = forestBits(scene, {
    X: WX, full: 1, trees: out.trees, flies: [-4.6, 4.6, -44, -2, 46], web: [1.45, -5.7, 0.5],
    eyes: [[-3.4, -4.2], [3.5, -11], [-3.7, -15.2], [3.6, -21], [-3.2, -26], [2.9, -33.5], [-3, -40]],
    caps: [[0.95, -5.9, 7], [-1.6, -5.9, 6], [3.2, -8.3, 5], [-1.2, -13.2, 7], [-3.1, -20.5, 6], [2.9, -27, 6], [-2.8, -34.8, 7], [0.95, -43.1, 8]],
  });
  out.bits2 = graveBits(scene, WX, out.graves);
  // nodes, so scents and people find the way
  PATH.forEach(([x, z], i) => {
    nodes['w' + i] = [x, z];
    if (i) links.push(['w' + (i - 1), 'w' + i]);
  });
  nodes.wWell = [WX + 1.2, -90.8];
  nodes.wHut = [WX - 2.4, -103.6];
  nodes.wDoor = [WX - 1.45, -100.9];
  links.push(['w16', 'wWell'], ['w17', 'wDoor'], ['wDoor', 'wHut']);
  return out;
}

// one eye, as large as the hole it looks through
function makeEye(scene) {
  const cv = (w, f) => {
      const c = document.createElement('canvas');
      c.width = c.height = w;
      f(c.getContext('2d'), w);
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = 'srgb';
      return t;
    },
    g = new THREE.Group(),
    R = 0.1;
  const ball = new THREE.Mesh(
    new THREE.SphereGeometry(R, 48, 32),
    new THREE.MeshPhysicalMaterial({
      roughness: 0.08,
      clearcoat: 1,
      map: cv(512, (x, w) => {
        const c = w / 2;
        x.fillStyle = '#978873';
        x.fillRect(0, 0, w, w);
        {
          // yellowed and red toward the lids, never an even white
          const q = x.createRadialGradient(c * 1.1, c * 0.9, c * 0.3, c, c, c);
          q.addColorStop(0, 'rgba(170,158,136,.6)');
          q.addColorStop(0.6, 'rgba(140,84,62,.45)');
          q.addColorStop(1, 'rgba(74,18,14,.95)');
          x.fillStyle = q;
          x.fillRect(0, 0, w, w);
        }
        for (let i = 0; i < 90; i++) {
          let a = i * 2.4,
            r = c * 1.05;
          x.strokeStyle = `rgba(128,${22 + (i % 5) * 6},20,${0.22 + (i % 4) * 0.13})`;
          x.lineWidth = 0.7 + (i % 3) * 0.7;
          x.beginPath();
          x.moveTo(c + cos(a) * r, c + sin(a) * r);
          while (r > c * (0.5 + ((i * 17) % 10) * 0.03)) {
            r -= 11;
            a += sin(i * 7 + r * 0.21) * 0.05;
            x.lineTo(c + cos(a) * r, c + sin(a) * r);
          }
          x.stroke();
        }
        const I = c * 0.4,
          q = x.createRadialGradient(c, c, I * 0.2, c, c, I);
        q.addColorStop(0, '#2a1c10');
        q.addColorStop(0.55, '#3b2a18');
        q.addColorStop(0.86, '#1c130b');
        q.addColorStop(1, '#15130f');
        x.fillStyle = q;
        x.beginPath();
        x.arc(c, c, I, 0, 7);
        x.fill();
        for (let i = 0; i < 170; i++) {
          const a = i * 0.037 * PI * 0.33 * 2 * 1.65;
          x.strokeStyle = i % 2 ? 'rgba(20,22,20,.30)' : 'rgba(190,140,80,.16)';
          x.lineWidth = 1 + (i % 3) * 0.6;
          x.beginPath();
          x.moveTo(c + cos(a) * I * 0.25, c + sin(a) * I * 0.25);
          x.lineTo(c + cos(a + 0.05) * I * 0.93, c + sin(a + 0.05) * I * 0.93);
          x.stroke();
        }
      }),
    }),
  );
  {
    const p = ball.geometry.attributes.position,
      u = ball.geometry.attributes.uv;
    for (let i = 0; i < p.count; i++) u.setXY(i, 0.5 + (p.getX(i) / R) * 0.5, 0.5 + (p.getY(i) / R) * 0.5);
  }
  const eye = new THREE.Group();
  eye.add(ball);
  const pup = new THREE.Mesh(
    new THREE.CircleGeometry(0.021, 40),
    new THREE.MeshBasicMaterial({ color: 0x010101 }),
  );
  pup.position.z = R * 1.006;
  eye.add(pup);
  g.add(eye);
  // old dead skin round it
  const skin = new THREE.MeshStandardMaterial({
    side: 2,
    roughness: 0.62,
    bumpScale: 5,
    map: cv(512, (x, w) => {
      x.fillStyle = '#6b5f55';
      x.fillRect(0, 0, w, w);
      for (let i = 0; i < 900; i++) {
        const X = ((i * 97.3) % w) + sin(i) * 5,
          Y = (i * 53.7) % w,
          r = 3 + ((i * 7) % 26);
        const q = x.createRadialGradient(X, Y, 0, X, Y, r);
        q.addColorStop(0, i % 3 ? 'rgba(52,38,38,.22)' : 'rgba(150,140,124,.16)');
        q.addColorStop(1, 'rgba(0,0,0,0)');
        x.fillStyle = q;
        x.fillRect(X - r, Y - r, r * 2, r * 2);
      }
      for (let i = 0; i < 34; i++) {
        x.strokeStyle = `rgba(24,15,15,${0.2 + (i % 4) * 0.1})`;
        x.lineWidth = 1 + (i % 3);
        x.beginPath();
        const Y = (i / 34) * w;
        x.moveTo(0, Y);
        for (let k = 1; k <= 12; k++)
          x.lineTo((k / 12) * w, Y + sin(k * 1.3 + i * 2.1) * 6 + sin(k * 3.1 + i) * 3);
        x.stroke();
      }
    }),
  });
  skin.bumpMap = skin.map;
  const lid = (up) => {
      const o = new THREE.Mesh(
        new THREE.SphereGeometry(R * 1.07, 48, 20, 0, PI * 2, up ? 0 : PI / 2, PI / 2),
        skin,
      );
      // a thick, wet edge
      const e = new THREE.Mesh(
        new THREE.TorusGeometry(R * 1.055, 0.0042, 8, 60).rotateX(PI / 2),
        new THREE.MeshStandardMaterial({ color: 0x54302c, roughness: 0.25 }),
      );
      o.add(e);
      g.add(o);
      return o;
    },
    top = lid(true),
    bot = lid(false),
    cover = new THREE.Mesh(
      new THREE.PlaneGeometry(3, 3),
      new THREE.MeshBasicMaterial({ color: 0, fog: false }),
    );
  cover.position.z = 0.25;
  g.add(cover);
  // the socket: a sheet with a hole that swells toward the eye
  const sg = new THREE.RingGeometry(R * 0.93, 0.6, 64, 24),
    p = sg.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      r = hypot(x, y),
      a = atan2(y, x),
      d = r - R;
    p.setZ(
      i,
      0.035 +
        0.05 * smooth(0, 0.11, d) * (y > 0 ? 1.25 : 0.75) +
        0.006 * sin(d * 130 + sin(a * 5) * 1.2) * smooth(0.16, 0.0, d),
    );
  }
  sg.computeVertexNormals();
  g.add(new THREE.Mesh(sg, skin));
  // lashes: wet, stuck together in points, some gone. Each lid carries its own
  {
    const lash = (up) => {
      const L = [];
      for (let i = 0; i < (up ? 46 : 26); i++) {
        if ((i * 7) % 11 === 3) continue;
        const a = PI * (0.12 + (0.76 * i) / (up ? 45 : 25)),
          c = floor(i / 3) * 3 + 1,
          b = PI * (0.12 + (0.76 * c) / (up ? 45 : 25)),
          l = (up ? 0.036 : 0.017) * (0.7 + ((i * 37) % 10) * 0.06),
          r = R * 1.062,
          P = [
            new THREE.Vector3(cos(a) * r, 0, sin(a) * r),
            new THREE.Vector3(
              cos(mix(a, b, 0.5)) * (r + l * 0.6),
              up ? -l * 0.32 : l * 0.1,
              sin(a) * r + l * 0.62,
            ),
            new THREE.Vector3(cos(b) * (r + l * 0.9), up ? l * 0.1 : -l * 0.3, sin(b) * r + l),
          ];
        L.push(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(...P), 5, 0.0007, 4));
      }
      return new THREE.Mesh(
        mergeGeometries(L),
        new THREE.MeshStandardMaterial({ color: 0x0a0706, roughness: 0.3 }),
      );
    };
    top.add(lash(true));
    bot.add(lash(false));
    // the edge of a real lid is never a circle
    for (const [o, s] of [
      [top, 1],
      [bot, -1],
    ])
      o.traverse((q) => {
        const p = q.geometry?.attributes.position;
        if (!p) return;
        for (let i = 0; i < p.count; i++) {
          const x = p.getX(i) / R,
            z = p.getZ(i);
          if (z < 0 || abs(p.getY(i)) > R * 0.6) continue;
          const k = 1 - abs(p.getY(i)) / (R * 0.6);
          p.setY(
            i,
            p.getY(i) +
              k *
                R *
                (0.09 * sin(x * 4.2 + s) - s * 0.17 * x * x + 0.025 * sin(x * 17) + (s > 0 ? 0.1 * x : 0.03)),
          );
        }
        q.geometry.computeVertexNormals();
      });
    // a heavy fold over the upper lid, a bag under the lower
    for (const [y, r, w] of [
      [0.052, 0.112, 0.015],
      [-0.07, 0.106, 0.012],
    ]) {
      const f = new THREE.Mesh(
        new THREE.TorusGeometry(r, w, 10, 40, PI * 0.86)
          .rotateZ(PI * 0.07 + (y < 0 ? PI : 0))
          .scale(1, 0.62, 1),
        skin,
      );
      f.position.set(0, y * 0.2, 0.052);
      g.add(f);
    }
  }
  g.traverse((o) => o.layers.set(1));
  g.visible = false;
  scene.add(g);
  return {
    g,
    cover,
    set(o, q) {
      top.rotation.x = 0.16 - 0.52 * o;
      bot.rotation.x = -0.1 + 0.36 * o;
      pup.scale.setScalar(q);
    },
    look(x, y) {
      eye.rotation.set(y, x, 0);
    },
  };
}

export function makeWoods(h, A) {
  const { X, st, D, C, man, H2, snd, house } = h,
    { scene } = X,
    W = X.woods,
    { shot, move, wait, begin, end, talk, dogAt, face, show, see, at, after, hint, cut, task } = {
      ...h,
      ...A,
      hint: X.hint,
    },
    far = (a, b) => hypot(a.x - b.x, a.z - b.z),
    say = (w, t, s = 3) => X.say(w, t, s, true),
    u = (v) => v + WX;
  const pan = (q) => clamp(-sin(atan2(q.x - D.x, q.z - D.z) - C.yaw) * 0.95, -0.95, 0.95),
    ang = (q) => abs(((((atan2(q.x - D.x, q.z - D.z) - C.yaw + PI) % (2 * PI)) + 2 * PI) % (2 * PI)) - PI),
    t3 = (t) => task(`The forest: ${G.pc} of 4 pieces`, t);
  const lit = (f) =>
      W.lamps.forEach((l, i) => {
        l.on = f(l, i);
      }),
    G = {
      amb: 0,
      gust: 2,
      knock: 4,
      w: null,
      wt: 14,
      echo: 0,
      eT: 0,
      stopT: 0,
      side: 1,
      pc: 0,
      beats: [],
      cur: null,
      o: null,
      tail: null,
    };
  // where to go next on the way to end: the path bends round what has fallen across it, a straight line does not
  const onward = (end) => {
    const s = project(D),
      d = project(end) - s;
    return abs(d) < 1.6 ? end : along(s + (d < 0 ? -1.6 : 1.6));
  };
  let kids = [],
    stones = null;
  function reset() {
    G.beats = [];
    G.cur = null;
    st.trail = null;
    kids.forEach((k) => (scene.remove(k), k.userData.r.sk.dispose())); // its bones are a picture on the graphics card
    kids = [];
    W.jizo.forEach((j) => {
      j.g.visible = false;
    });
    W.arms.forEach((a) => {
      a.visible = false;
    });
    W.pud.visible = false;
    W.well.bucket.visible = false;
    W.well.rope.visible = true;
    W.hut.door.rotation.y = 0;
    if (!walls.includes(W.hut.wall)) walls.push(W.hut.wall);
    stones?.forEach((o) => (o.visible = false));
    G.amb = 0;
    G.w = G.o = G.tail = null;
    man.walk();
    man.look = man.gape = st.wdA = 0;
    H2.opt = {};
    // whoever leaves in the middle of a scene leaves nothing behind
    if (W.eye) W.eye.g.visible = false;
    W.wet?.forEach((a) => (a.visible = false));
    G.dress && W.jizo.forEach((j) => G.dress(j, false));
    lit(() => 1);
    st.wd = null;
  }
  // the nearest way to look with r metres free in front: no scare inside a trunk
  const open = (r) =>
    [0, 0.5, -0.5, 1, -1, 1.6, -1.6, 2.3, -2.3, PI]
      .map((o) => C.yaw + o)
      .find((a) => {
        const x = sin(a),
          z = cos(a);
        return !solids.some((w) =>
          segHit(D.x + x * 0.4, D.z + z * 0.4, D.x + x * r, D.z + z * r, w, 0.16),
        );
      }) ?? C.yaw;
  // a child of the photograph: Hana's little shape, sometimes with his face
  function child() {
    const r = makeKid(),
      c = r.root;
    r.animate(random() * 9);
    c.userData.r = r;
    c.visible = false;
    scene.add(c);
    kids.push(c);
    return c;
  }
  const put = (g, x, z, a) => {
    g.position.set(x, 0, z);
    g.rotation.y = a;
    g.visible = true;
  };
  /* the forest has its own habits: wind, knocking bamboo, a second pair of feet, and someone who is not there when you look */
  function amb(dt) {
    if (!G.amb) return;
    if ((G.gust -= dt) < 0) {
      G.gust = 3 + random() * 5;
      snd.gust(random() * 1.6 - 0.8, 0.7 + random() * 0.6);
    }
    if ((G.knock -= dt) < 0) {
      G.knock = 2 + random() * 6;
      random() < 0.75 ? snd.knock(random() * 1.8 - 0.9) : snd.owl(random() - 0.5);
    }
    // footsteps that start a little after yours, and stop a little after you do. Always on the same side
    if (G.amb > 1) {
      if (D.v > 1) {
        G.stopT = 0;
        if ((G.eT -= dt) < 0) {
          G.eT = 0.5;
          if (G.echo > 2.5) snd.grass(0.75 * G.side, 0.6);
        }
        G.echo += dt;
      } else if ((G.stopT += dt) < 0.75 && G.echo > 3) {
        if ((G.eT -= dt) < 0) {
          G.eT = 0.3;
          snd.grass(0.75 * G.side, 0.9);
        }
      } else if (G.stopT > 1 && G.echo) {
        G.echo = 0;
        G.side = -G.side;
      }
    }
    if (!st.cine) {
      const s = project(D);
      if (G.cur) {
        if (G.cur(dt)) G.cur = null;
      } else if (G.beats.length && s > G.beats[0][0]) G.cur = G.beats.shift()[1]() || null;
    }
    if (stray(dt) || tail(dt)) return;
    if (st.cine || G.hush) return;
    const w = G.w;
    if (!w) {
      if ((G.wt -= dt) < 0) {
        const s = project(D),
          L = [];
        for (const [q, o] of [
          [9, 3.2],
          [12, -3.2],
          [-6, 2],
          [-7, -2],
          [15, 0],
        ]) {
          const p = along(clamp(s + q, 0, LEN.at(-1))),
            z = { x: clamp(p.x + o, u(-8.4), u(8.4)), z: p.z };
          slide(z, 0.3); // beside the trunk, not in it
          if (far(z, D) > 5) L.push(z);
        }
        const q = L[(random() * L.length) | 0];
        if (q) {
          G.w = { ...q, t: 0, seen: 0, gl: random() < 0.55 ? (random() < 0.5 ? 1 : -1) : 0 };
          man.place(q.x, q.z, atan2(D.x - q.x, D.z - q.z));
          man.pose = { L: [-0.1, 0.06, -0.15] };
          show(1, 1);
          man.mode = G.w.gl ? 'glide' : 'still';
          man.watch = true;
          if (G.w.gl) man.a += (G.w.gl * PI) / 2;
          if (random() < 0.5) snd.breath(pan(q), 1.2);
        }
      }
      return;
    }
    w.t += dt;
    if (w.gl) {
      // across, between the trees, without a step, and the face stays on you
      const e = atan2(D.x - man.x, D.z - man.z) + (w.gl * PI) / 2;
      w.x = man.x += sin(e) * dt * 0.75;
      w.z = man.z += cos(e) * dt * 0.75;
      man.a = e;
    } else face(man, D.x, D.z, 9);
    const a = ang(w),
      d = far(w, D);
    if (a < 0.5) {
      if (!w.seen) snd.presence(0.25, pan(w));
      w.seen += dt;
    }
    if (w.seen > (w.gl ? 1.5 : 0.75) || d < 4 || w.t > 14 || (w.seen > 0.1 && a > 1.1)) {
      snd.presence(0);
      if (w.seen > 0.1 && random() < 0.5) {
        X.black(0.12);
        snd.clack();
      }
      show(0, 1);
      G.w = null;
      G.wt = 12 + random() * 22;
    }
  }
  // off the path, where the lantern light ends, someone is standing. He comes nearer whenever you look away
  function stray(dt) {
    const p = along(project(D)),
      d = far(p, D),
      o = G.o;
    if (st.cine || G.hush || (o ? d < 2.1 : d < 2.95)) {
      if (o) {
        G.o = null;
        st.still = o.still;
        X.danger('');
        snd.presence(0);
        if (o.on) {
          show(0, 1);
          X.black(0.1);
          snd.clack();
        }
        G.wt = max(G.wt, 9);
      }
      return false;
    }
    if (!o) {
      gone();
      G.o = { t: 0, on: 0, d: 6, still: st.still, n: 0 };
      return true;
    }
    o.t += dt;
    st.still = 1;
    if (o.t < 1.1) return true;
    const q = { x: D.x + ((D.x - p.x) / d) * o.d, z: D.z + ((D.z - p.z) / d) * o.d };
    if (!o.on) {
      o.on = 1;
      slide(q, 0.3);
      Object.assign(o, q);
      man.place(q.x, q.z, atan2(D.x - q.x, D.z - q.z));
      man.pose = { L: [-0.1, 0.06, -0.15] };
      show(1, 1);
      man.mode = 'still';
      man.watch = true;
      X.hint('The light ends here. Go back to the path.');
      snd.breath(pan(q), 0.8);
      return true;
    }
    man.a = atan2(D.x - man.x, D.z - man.z);
    o.n += dt * (ang(man) > 0.9 ? 1.9 : 0.62);
    snd.presence(clamp(0.75 - far(man, D) * 0.1, 0, 0.6), pan(man));
    X.danger(String.fromCharCode(8203), clamp(1.1 - far(man, D) / 5));
    if (o.n > 1) {
      o.n = 0;
      const e = far(man, D),
        k = max(0.8, e - 1.25) / e;
      if (ang(man) < 0.9) X.black(0.14);
      man.place(D.x + (man.x - D.x) * k, D.z + (man.z - D.z) * k, man.a);
      snd.grass(pan(man), 1);
      if (e < 1.3) {
        const s = project(D);
        st.lives--;
        G.o = null;
        st.still = o.still;
        X.danger('');
        snd.presence(0);
        const why = 'Stay in the lantern light. When you leave the path, he comes closer.';
        if (st.lives <= 0) h.fail('The forest kept him', why, 'still');
        else
          X.lunge(() => {
            show(0, 1);
            const b = along(s);
            dogAt(b.x, b.z, b.a);
            C.yaw = b.a;
            X.fade(1);
            say('', why, 3);
          }, 'drag');
      }
    }
    return true;
  }
  // no thicket between the two
  const sees = (a, b) => {
    for (let i = 1; i < 24; i++) {
      const x = mix(a.x, b.x, i / 24),
        z = mix(a.z, b.z, i / 24);
      if (solids.some((q) => x > q[0] && x < q[1] && z > q[2] && z < q[3])) return false;
    }
    return true;
  };
  // look back, and he is standing on the path. Look back again, and he is nearer
  function tail(dt) {
    const T = G.tail;
    if (!T || st.cine || G.hush || G.amb < 2) {
      if (T?.on) {
        T.on = 0;
        X.headlight(0, 0, 0, 0);
        show(0, 1);
      }
      return false;
    }
    const s = project(D),
      p = along(s),
      b = PI - abs(((((C.yaw - p.a) % (2 * PI)) + 3 * PI) % (2 * PI)) - PI);
    if (!T.on) {
      if (b > 1.1 || s < 6) return false;
      // as far away as he can be and still be seen: the path bends
      let q = null;
      for (let d = T.d; d > 3 && !q; d -= 0.8) {
        const c = along(max(0, s - d));
        if (far(c, D) > 2.6 && ang(c) < 0.5 && sees(D, c)) q = c;
      }
      if (!q) return false;
      gone();
      man.place(q.x, q.z, atan2(D.x - q.x, D.z - q.z));
      man.pose = {};
      show(1, 1);
      man.mode = 'still';
      man.watch = true;
      T.on = 1;
      T.t = 0;
      snd.presence(0.22, 0);
      return true;
    }
    T.t += dt;
    man.a = atan2(D.x - man.x, D.z - man.z);
    {
      const e = far(man, D) || 1;
      X.headlight(
        man.x + ((D.x - man.x) / e) * 1.1 + 0.4,
        2.0,
        man.z + ((D.z - man.z) / e) * 1.1,
        0.9,
        0xc4d4ff,
      );
    }
    if (b > 1.7 || T.t > 6 || far(man, D) < 2.4) {
      T.on = 0;
      X.headlight(0, 0, 0, 0);
      if (b <= 1.7) {
        X.black(0.14);
        snd.clack();
      }
      show(0, 1);
      snd.presence(0);
      T.d = T.d < 4 ? 12 : T.d - 3;
      G.wt = max(G.wt, 6);
      return false;
    }
    return true;
  }
  // someone stands there until you look properly
  const glimpse = (g, x, z, snd1) => {
    {
      const q = { x, z };
      slide(q, 0.2);
      ({ x, z } = q);
    }
    put(g, x, z, atan2(D.x - x, D.z - z));
    let seen = 0,
      t = 0;
    return (dt) => {
      const q = { x, z };
      t += dt;
      g.rotation.y = atan2(D.x - x, D.z - z);
      g.userData.r?.animate(h.T);
      if (ang(q) < 0.6 && X.clear(D, q, 0)) {
        if (!seen) snd.presence(0.3, pan(q));
        seen += dt;
      } else if (seen > 0.15) seen = 9;
      if (seen > 0.8 || far(q, D) < 2.6 || t > 16) {
        g.visible = false;
        snd.presence(0);
        snd1?.();
        return true;
      }
    };
  };
  const outBehind = () => {
    const L = W.lamps.filter((l) => l.z > D.z - 1 && l.z < D.z + 26).sort((a, b) => b.z - a.z);
    L.forEach((l, i) =>
      after(i * 0.5, () => {
        l.on = 0;
        snd.clack();
      }),
    );
    return null;
  };
  const outNear = () => {
    const l = W.lamps.slice().sort((a, b) => far(a, D) - far(b, D))[0];
    l.on = 0;
    snd.clack();
    snd.gust(0, 1.4);
    return null;
  };
  const wrongVoice = (t, x) => () => {
    X.from = x;
    X.say('Hana?', t, 2.8, true);
    return null;
  };
  let caught = 0;
  function* childCatch(kid) {
    // her back. Her head turns all the way round. Her hair opens. The face is on the wrong way up
    begin();
    st.noskip = true;
    X.noskip(true);
    kids.forEach((k) => {
      k.visible = false;
    });
    const a = open(1.25),
      f = [sin(a), cos(a)],
      fw = (d, y, s = 0) => [D.x + f[0] * d + f[1] * s, y, D.z + f[1] * d - f[0] * s],
      r = kid.userData.r,
      H = r.B.head,
      wd = st.still,
      quick = caught++ > 0,
      q0 = quick ? 1.0 : 0,
      L0 = W.lamps.map((l) => l.on);
    const light = (d, y, s, I) => {
      const p = fw(d, y, s);
      X.headlight(p[0], p[1], p[2], I, 0xd2ddf4);
    };
    st.still = 1;
    X.black(0.4);
    snd.presence(0);
    X.wind(0);
    lit(() => 0);
    snd.clack();
    yield* wait(0.6);
    st.hideDog = true;
    put(kid, ...fw(1.0, 0).filter((_, i) => i !== 1), a);
    r.part(0);
    r.open(0);
    r.reach(0);
    light(0.2, 1.45, 0.5, 0.34);
    X.clearSub();
    X.say('A child', 'C05', 1.8, true);
    // 1. the head turns, the body does not
    let t = q0;
    while (t < 1.9) {
      t += h.dt;
      r.animate(h.T);
      H.rotation.x = 0.1 * (1 - smooth(0.6, 1.7, t));
      H.rotation.y = PI * smooth(0.55, 1.75, t) + (t > 0.55 && t < 1.75 ? sin(h.T * 41) * 0.03 : 0);
      if (t > 0.55 && t < 1.75 && floor(t * 7) !== floor((t - h.dt) * 7)) snd.crack?.();
      cut(fw(0.02, 0.98), fw(1, 0.93), 42 - t * 5, 1.2);
      yield;
    }
    // 2. nothing. Then the hair opens, by itself
    snd.brace(1.9, 7);
    t = 0;
    let dr = 0;
    while (t < 1.85) {
      // only a gap, and light from one side only: teeth where the forehead should be, the rest is dark
      t += h.dt;
      H.rotation.y = PI;
      r.part(0.5 * smooth(1.25, 1.7, t));
      light(0.72, 1.12, 0.52, 0.06);
      if ((dr -= h.dt) < 0) {
        dr = 0.8;
        snd.drip();
      }
      cut(fw(0.02 + 0.44 * smooth(0, 1.6, t), 0.97 - 0.02 * t), fw(1, 0.935), mix(32, 34, t / 2), 0.8);
      yield;
    }
    // 3. the eyes, under the nose, open
    snd.sting();
    snd.after(1.3, () => snd.child(9)); // afterwards, in the dark
    X.shake(1.6);
    t = 0;
    while (t < 0.2) {
      // no more than the lids parting: the rest happens in the dark
      t += h.dt;
      r.open(smooth(0, 0.16, t) * 0.8, h.T);
      H.rotation.z = sin(h.T * 47) * 0.02;
      light(0.72, 1.0, 0.5, 0.07);
      cut(fw(0.46, 0.94), fw(1, 0.935), 34, 3);
      yield;
    }
    kid.visible = false;
    r.part(0);
    r.open(0);
    H.rotation.set(0, 0, 0);
    X.black(1.6);
    X.shake(2);
    snd.yelp();
    yield* wait(1.3);
    lit((_, i) => L0[i]);
    X.clearSub();
    st.hideDog = false;
    st.still = wd;
    X.headlight(0, 0, 0, 0);
    st.noskip = false;
    X.noskip(false);
    X.wind(0.12);
    end();
    C.yaw = a;
  }
  function* stoneCatch(j) {
    begin();
    st.noskip = true;
    X.noskip(true);
    const a = open(1.25),
      f = [sin(a), cos(a)],
      L0 = W.lamps.map((l) => l.on);
    X.black(0.6);
    snd.brace(0.65);
    lit(() => 0);
    yield* wait(0.62);
    st.hideDog = true;
    W.jizo.forEach((q) => {
      q.g.visible = q === j;
    });
    j.g.position.set(D.x + f[0] * 0.85, 0.12, D.z + f[1] * 0.85);
    j.g.rotation.set(0, a + PI, 0);
    j.h.rotation.z = 0;
    X.headlight(D.x + f[0] * 0.3 + f[1] * 0.3, 1.2, D.z + f[1] * 0.3 - f[0] * 0.3, 0.5, 0xd6deea);
    // half-wet stone, so that the face can be read
    for (const k in j.M) {
      j.M[k].material.color.setHex(k === 'bib' ? 0x5a2a24 : 0xb4babc);
      j.M[k].material.roughness = 0.5;
    }
    j.mo.scale.set(1, 0.2, 0.4);
    let t = 0;
    while (t < 2.05) {
      t += h.dt;
      j.h.rotation.y = PI * 0.95 * (1 - smooth(0.15, 1.15, t));
      if (t <= h.dt * 1.5) snd.grind(0, 0.48, 1.3);
      if (t > 0.5 && t - h.dt <= 0.5) snd.brace(0.9, 6);
      {
        const o = smooth(1.2, 1.45, t);
        j.mo.visible = o > 0.05;
        j.mo.scale.set(0.8 + o * 0.5, 0.1 + o * 1.7, 0.5);
        j.ey.forEach((e) => e.scale.set(1.05 + o * 0.25, 0.16 + o * 1.25, 0.35));
        j.h.userData.live.forEach((e, n) => {
          e.visible = o > 0.3;
          e.scale.y = 0.66 * o;
          if (n % 3) e.position.x = (n < 3 ? -EY[0] : EY[0]) + sin(h.T * 9) * 0.0016;
        });
      }
      if (t > 1.42 && t - h.dt <= 1.42) {
        snd.sting(); // on the frame it moves
        X.shake(1.2);
      }
      {
        // it does not hurry. Then it is there
        const d = 0.85 - 0.42 * smooth(1.42, 1.52, t);
        j.g.position.x = D.x + f[0] * d;
        j.g.position.z = D.z + f[1] * d;
        if (t > 1.42) j.h.rotation.z = sin(h.T * 50) * 0.04;
      }
      cut(
        [D.x, 0.98, D.z],
        [D.x + f[0], 0.94 - 0.11 * smooth(1.42, 1.52, t), D.z + f[1]],
        42 - smooth(1.2, 1.8, t) * 6,
        2,
      );
      yield;
    }
    X.black(0.7);
    lit((_, i) => L0[i]);
    j.mo.visible = false;
    j.h.userData.live.forEach((e) => {
      e.visible = false;
    });
    j.g.rotation.x = 0;
    j.g.position.y = 0;
    st.hideDog = false;
    X.headlight(0, 0, 0, 0);
    st.noskip = false;
    X.noskip(false);
    end();
    C.yaw = a;
  }
  function gone() {
    if (G.o || G.tail?.on) {
      if (G.o) st.still = G.o.still;
      if (G.tail) G.tail.on = 0;
      G.o = null;
      X.danger('');
      X.headlight(0, 0, 0, 0);
      show(0, 1);
      snd.presence(0);
    }
    if (G.w) {
      G.w = null;
      show(0, 1);
      snd.presence(0);
    }
  }
  function* hit(kind, back) {
    st.lives--;
    if (st.lives <= 0) {
      h.fail('The forest kept him', back.why, 'still');
      while (true) yield;
    }
    if (typeof kind === 'function') yield* kind();
    else if (kind === 'real') {
      C.yaw = open(1.4);
      yield* h.real('Carry me.');
    } else {
      let over = false;
      X.lunge(() => {
        over = true;
      }, kind);
      while (!over) yield;
    }
    show(0, 1);
    snd.presence(0);
    dogAt(...back.at);
    C.yaw = back.at[2];
    D.nose = max(D.nose, 70);
    X.fade(1);
    say(
      '',
      st.lives === 2
        ? back.free || 'His fingers slip off your collar.'
        : back.last || 'Next time, he won’t let go.',
      back.last ? 4 : 2.6,
    );
  }
  // x left out: Shiro walked here himself, so he stays where he is
  function enter(x, z, a) {
    const walked = x === undefined;
    if (!walked) X.world('woods');
    gate(false);
    X.rain(false);
    X.tint(0);
    X.dark(0);
    X.wind(0.12);
    X.headlight(0, 0, 0, 0);
    st.still = 0.25;
    st.follow = false;
    st.diary = 1;
    X.diary(true);
    A.stop();
    st.showLives = true;
    st.lives = max(st.lives || 3, 1);
    if (!walked) {
      H2.hide();
      dogAt(x, z, a);
      C.yaw = a;
    }
    G.amb = 1;
    G.wt = 10;
    G.w = null;
    G.hush = 0;
    lit(() => 1);
    if (!walked) X.fade(1);
  }
  // the bell gate: open to walk through, or only to look through
  function gate(v) {
    const i = solids.indexOf(W.shut);
    if (v && i >= 0) solids.splice(i, 1);
    if (!v && i < 0) solids.push(W.shut);
  }

  /* ---------- 30: the grove, and the game against the tree ---------- */
  function* grove(live) {
    h.save(30);
    begin();
    X.clearSub();
    live ? enter() : enter(u(0), 0.4, PI);
    st.lives = 3;
    if (!live) H2.stand(u(0.9), 1.2, PI);
    H2.opt = { down: 0.2 };
    snd.gust(0, 1.2);
    X.chapterTitle('Behind the house', '');
    yield* shot(
      4.6,
      move([u(-0.7), 1.55, 3.9], [u(-0.45), 1.45, 3.2], [u(0.2), 1.1, -4], undefined, 58, 50),
      null,
      () => {
        H2.go(h.dt, u(0.9), 1.2, 1.4);
      },
    );
    H2.stand(u(0.9), 1.2, PI);
    X.chapterTitle('');
    talk(null, 'Hana', 'H63', 4.9);
    H2.opt = {};
    yield* h.faceShot(H2, 5, 0.35, { away: 1.15, inn: 0.25, c: 0xcfdcff });
    talk(null, 'Hana', 'H64', 7);
    snd.little();
    yield* shot(2.2, move([u(-0.8), 0.55, -1.4], [u(-0.76), 0.55, -1.33], [u(0.5), 0.9, 1.1], undefined, 44));
    yield* h.faceShot(H2, 4.9, -0.3, { inn: 0.22, c: 0xcfdcff });
    H2.opt = {};
    yield* h.settle(PI);
    end();
    if (!live) st.lives = 3;
    const kidB = child(0);
    H2.stand(u(0.9), 1.2, PI);
    G.beats = [
      [7.5, outNear],
      [15, () => glimpse(kidB, u(3.2), D.z - 7, () => X.say('A child', 'C14', 3))],
      [21, wrongVoice('F05', 0.8)],
    ];
    let bell = 5;
    G.tail = { d: 12, on: 0 };
    G.pc = 0;
    t3('The rest of the photograph is in the forest. Follow the scent, not her voice.');
    while (D.z > -24.5) {
      if ((bell -= h.dt) < 0) {
        bell = 5;
        if (D.z > -16) snd.little();
      }
      if (D.z < -4) G.amb = 2;
      st.target = onward({ x: u(0), z: -25 });
      if (D.z < -14 && !st.wdA) {
        st.wdA = 1;
        snd.child(2);
      }
      yield;
    }
    st.wdA = 0;
    st.target = null;
    gone();
    G.hush = 1;
    yield* daruma();
  }
  function* daruma() {
    // hide and seek, counting to the deodar: move while it counts, stand still when it turns
    G.beats = [];
    G.cur = null;
    kids.forEach((k) => (k.visible = false));
    const kid = child(0),
      bad = child(1),
      more = [child(1), child(1), child(1)],
      K = { x: u(0), z: -42.9 };
    put(kid, K.x, K.z, PI);
    const tick = kid.userData.r;
    begin();
    snd.presence(0);
    dogAt(D.x, D.z, PI);
    yield* shot(
      3.6,
      move([u(1.2), 0.8, -26.5], [u(0.7), 0.8, -29], [u(0), 0.7, -42], undefined, 42, 26),
      null,
      () => tick.count(h.T),
    );
    say('', 'A child is counting against the tree.', 2.8);
    snd.child(4);
    yield* shot(
      3,
      move([u(0.8), 0.7, -38.5], [u(0.5), 0.7, -39.6], [u(0), 0.7, -42.9], undefined, 34, 28),
      null,
      () => tick.count(h.T),
    );
    yield* h.settle(PI);
    end();
    st.wd = { s: 'count', go: true };
    const back = {
      at: [u(0), -25, PI],
      free: 'You moved. It saw you. Back to the start: walk only while it counts.',
      last: 'It saw you again. One heart left. When it shouts “पकड़ लिया!”, freeze.',
      why: 'Move only while it counts. When it turns around, do not move at all.',
    };
    let round = 0,
      first = 1;
    const count = function* (fast) {
      // chanting: go
      const S = ['C01', '', 'C02', '', 'C03', ''],
        n = S.length,
        d = fast ? 0.3 + random() * 0.16 : 0.42 + random() * 0.24;
      st.wd.go = true;
      X.headlight(K.x, 1.5, K.z + 1.5, 0.9, 0xffc890);
      for (let i = 0; i < n; i++) {
        if (S[i]) X.say('A child', S[i], 1.2, true);
        snd.child(i);
        let t = 0;
        const q = i === n - 1 && random() < 0.4 ? d * 2.4 : d;
        while (t < q) {
          t += h.dt;
          st.still = 0.4;
          tick.count(h.T);
          if (D.z < -40.9) return true;
          yield;
        }
      }
      return false;
    };
    while (true) {
      t3(
        first
          ? 'Get to the tree. Move while it counts. FREEZE when it turns around.'
          : 'Get to the tree. Move while it counts.',
      );
      if (yield* count(round > 2)) break;
      // it turns
      st.wd.go = false;
      X.headlight(K.x, 1.35, K.z + 1.1, 2.6, 0xdfe8ff);
      X.say('A child', 'C04', 0.8, true);
      snd.after(1.15, () => snd.child(9));
      snd.clack();
      // her head comes round first
      {
        let q = 0;
        while (q < 0.3) {
          q += h.dt;
          tick.animate(h.T);
          tick.B.head.rotation.y = PI * smooth(0, 0.16, q);
          kid.rotation.y = PI - PI * smooth(0.14, 0.3, q);
          tick.B.head.rotation.y *= 1 - smooth(0.14, 0.3, q);
          yield;
        }
      }
      kid.visible = false;
      round++;
      // when the counting stops she is never where the voice was. Every time a little nearer
      const free = first,
        br = bad.userData.r,
        away = D.z - K.z,
        gap = max(1.6, min(away - 0.4, [0, 5.5, 4, 3, 2.4][min(4, round)])),
        bx = mix(D.x, K.x, gap / away) + (round % 2 ? 1 : -1) * (0.5 + gap * 0.05);
      const bq = { x: bx, z: D.z - gap };
      slide(bq, 0.2);
      put(bad, bq.x, bq.z, atan2(D.x - bq.x, D.z - bq.z));
      br.animate(h.T);
      br.part(0);
      br.reach(round > 2 ? 0.75 : 0);
      X.black(0.12);
      X.headlight(bx + 0.5, 1.5, D.z - gap + 0.9, 1.1, 0xdfe8ff);
      snd.presence(0.35, 0);
      X.zoom(round < 2 ? 0.66 : 0.8);
      more.forEach((q, i) => {
        if (round > i + 2) {
          const s = i % 2 ? 1 : -1;
          put(q, u(s * (2.7 - i * 0.3)), D.z - 1.4 + i * 1.7, 0);
          q.rotation.y = atan2(D.x - q.position.x, D.z - q.position.z);
          q.userData.r.animate(i);
        }
      });
      X.shake(0.25);
      let fr = 0,
        t = 0,
        caught = false;
      const L = 1.5 + random() * 1.3;
      while (t < L) {
        t += h.dt;
        st.still = 1;
        if (t <= 0.55) st.barked = false; // a bark while it counted is no mistake
        // she does not breathe. Her head only follows
        br.B.head.rotation.z = smooth(0.5, L, t) * 0.42;
        br.B.head.rotation.x = 0.16 - 0.12 * smooth(0.5, L, t);
        X.danger(first ? 'DON’T MOVE' : String.fromCharCode(8203), 0.8);
        if (t > 0.55 && free && D.v > 0.3 && !fr) {
          fr = 1;
          X.say('', 'It’s looking. Don’t move a paw.', 2, true);
          snd.breath(0, 1.6);
        }
        if (t > 0.55 && !free && (D.v > 0.3 || D.smell > 0.4 || st.barked)) {
          caught = true;
          X.headlight(0, 0, 0, 0);
          break;
        }
        if (random() < h.dt * 0.3) snd.breath(random() - 0.5, 0.9);
        yield;
      }
      st.barked = false;
      X.danger('');
      snd.presence(0);
      X.zoom(1);
      if (caught) {
        more.forEach((q) => {
          q.visible = false;
        });
        yield* hit(() => childCatch(bad), back);
        bad.visible = false;
        st.wd.go = false;
        yield* wait(st.lives < 3 ? 3.2 : 0); // time to read what went wrong; nobody counts yet
        round = 0;
      } else {
        first = 0;
        X.black(0.12);
      }
      bad.visible = false;
      more.forEach((q) => {
        q.visible = false;
      });
      put(kid, K.x, K.z, PI);
      yield;
    }
    // the tree
    X.headlight(0, 0, 0, 0);
    st.wd = { s: 'tree' };
    kid.visible = false;
    snd.presence(0);
    X.wind(0);
    st.still = 1;
    say('', 'There is no child. Only the photograph, nailed to the bark.', 3);
    const ph = X.photoMesh();
    ph.position.set(u(0), 0.72, -43.28);
    ph.visible = true;
    yield* at(
      u(0),
      -42.6,
      1.15,
      'Take the photograph',
      () => {
        t3('Take the piece of the photograph.');
      },
      true,
    );
    begin();
    snd.crack();
    yield* shot(1.6, move([u(0.7), 0.7, -42], [u(0.5), 0.72, -42.3], [u(0), 0.72, -43.3], undefined, 40));
    ph.visible = false;
    X.say('A child', 'C13', 1.8, true);
    [bad, ...more].forEach((q, i) => {
      put(q, u(-1.8 + i * 1.2), -39.6 + (i % 2) * 0.5, PI);
      q.userData.r.animate(i * 2);
      q.userData.r.reach(0);
    });
    X.headlight(u(0), 1.7, -41.2, 1.6, 0xb8ccff);
    C.yaw = 0;
    D.a = 0;
    snd.before(1);
    yield* shot(
      2.6,
      move([u(0.1), 0.55, -43], [u(0.1), 0.6, -43], [u(0), 0.75, -39], undefined, 58, 44, 2),
      null,
      (t) => {
        [bad, ...more].forEach((q, i) => {
          q.userData.r.B.head.rotation.z = smooth(1.3 + i * 0.12, 1.75 + i * 0.12, t) * 0.7;
        });
        if (t > 1.3 && t - h.dt <= 1.3) snd.crack();
      },
    );
    X.black(0.5);
    snd.sting();
    kids.forEach((k) => {
      k.visible = false;
    });
    X.headlight(0, 0, 0, 0);
    yield* wait(0.5);
    yield* h.settle(2.1);
    end();
    G.hush = 0;
    G.wt = 9;
    X.wind(0.12);
    st.still = 0.25;
    G.pc = 1;
    say('', 'One piece. The smell goes on, toward the graves.', 3);
    yield* graves(true);
  }

  /* ---------- 31: one statue too many ---------- */
  function* graves(live) {
    h.save(31);
    if (!live) {
      begin();
      enter(u(1.6), -43, PI * 0.8);
      st.lives = 3;
      end();
    }
    G.amb = 2;
    G.tail ||= { d: 9, on: 0 };
    G.pc = 1;
    st.wd = null;
    while (D.z > -51) {
      t3('Go on to the children’s stones.');
      st.target = onward({ x: u(0), z: -52 });
      yield;
    }
    st.target = null;
    gone();
    G.hush = 1;
    st.lives = max(st.lives, 2);
    const J = W.jizo,
      cx = u(0),
      cz = -63,
      R = 3.7;
    let f = 0,
      found = 0,
      seat = [],
      moved = 0;
    const back = {
      at: [u(0), -54, PI],
      free: 'The stone is warm. It lets you go.',
      why: 'One of the stones moves when you look away. Smell the seven stones, and bark at the false one.',
    };
    // the false one is wet through and black, its bib too, and it holds its head wrong
    let blink = 7;
    const dress = (j, v) => {
      for (const k in j.M) {
        const m = j.M[k].material;
        m.color.setHex(!v ? 0xffffff : k === 'bib' ? 0x3a1c18 : 0x7c848a);
        m.roughness = v ? 0.3 : 0.92;
        m.envMapIntensity = v ? 1.2 : 1;
      }
      j.g.rotation.x = 0;
      j.mo.visible = false;
      j.mo.scale.set(1, 0.2, 0.4);
      j.h.userData.live.forEach((e) => (e.visible = false));
    };
    G.dress = dress;
    const lay = () => {
      seat = J.map((_, i) => {
        const a = (i / 7) * PI * 2 + 0.45;
        return [cx + sin(a) * R, cz + cos(a) * R];
      }).sort(() => random() - 0.5);
      J.forEach((j, i) => {
        [j.x, j.z] = seat[i];
        j.a = atan2(cx - j.x, cz - j.z);
        j.g.position.set(j.x, 0, j.z);
        j.g.rotation.y = j.a;
        j.h.rotation.set(0, 0, 0);
        j.g.visible = true;
        dress(j, false);
      });
      const o = J.map((j, i) => [far(j, D), i]).sort((a, b) => b[0] - a[0]);
      f = o[(random() * 3) | 0][1];
      dress(J[f], true);
      moved = 0;
      blink = 7;
    };
    lay();
    begin();
    dogAt(D.x, D.z, PI);
    snd.bigbell(0.25);
    yield* shot(4, move([u(1.3), 0.42, -70.4], [u(0.7), 0.46, -69.2], [cx, 0.62, cz], undefined, 46, 40));
    say('', 'Six little stones for six children. There have always been six.', 4.2);
    yield* shot(
      4.5,
      move(
        [cx, 0.6, cz + 0.4],
        [cx + 0.1, 0.62, cz + 0.2],
        [J[0].x, 0.7, J[0].z],
        [J[1].x, 0.7, J[1].z],
        44,
        40,
      ),
    );
    say('', 'Tonight there are seven. Each one came when somebody called its name.', 3.8);
    snd.breath(0.4, 1.4);
    yield* shot(
      2.5,
      move([D.x + 0.5, 0.8, D.z + 1.4], [D.x + 0.4, 0.8, D.z + 1.1], [cx, 0.6, cz], undefined, 50),
    );
    C.yaw = PI;
    end();
    st.barked = false;
    let hintd = 0,
      cool = 0,
      dp = 1,
      free = 1;
    const ring = X.wetRing(),
      pud = W.pud;
    G.pc = 1;
    while (found < 3) {
      const F = J[f];
      st.wd = { s: 'jizo', f: F, n: found };
      t3(
        (X.touch
          ? 'One of the seven stones is false. It moves when you look away, and it is wet. Bark at it. '
          : 'One of the seven stones is false. It moves when you look away, and it is wet. Bark at it. ') +
          found +
          ' of 3',
      );
      cool = max(0, cool - h.dt);
      ring.visible = D.smell > 0.3 && far(F, D) < 6;
      ring.position.set(F.x, 0.012, F.z);
      pud.visible = F.g.visible && far(F, D) < 9;
      pud.position.set(F.x, 0.01, F.z);
      if (far(F, D) < 3.4 && (dp -= h.dt) < 0) {
        dp = 0.9 + random() * 0.5;
        snd.drip();
      }
      // they turn to follow you, but only when you are not looking; and the false one comes closer
      for (const j of J) {
        const out = ang(j) > 0.95 || !X.clear(j, D, 0);
        if (out) {
          j.a = atan2(D.x - j.x, D.z - j.z);
          if (j === F && cool <= 0 && far(j, cz ? { x: D.x, z: D.z } : D) > 0.8) {
            const d = far(j, D),
              sp = (1 + found * 0.35) * h.dt;
            j.x += ((D.x - j.x) / d) * sp;
            j.z += ((D.z - j.z) / d) * sp;
            moved += sp;
            if (random() < h.dt * 1.6) snd.grind(pan(j), 0.6, 0.9);
          }
          j.g.position.set(j.x, 0, j.z);
          j.g.rotation.y = j.a;
        }
        if (j === F) {
          // near you it is not stone any more: real eyes, and a mouth that has begun to open
          const e = far(j, D),
            n = smooth(3.6, 1.6, e);
          j.h.rotation.z = 0.16 + 0.26 * n;
          j.g.rotation.x = 0.12 * n;
          j.h.userData.live.forEach((q, i) => {
            q.visible = n > 0.15;
            q.scale.y = 0.62 * min(1, n * 1.6);
            if (i % 3) q.position.x = (i < 3 ? -EY[0] : EY[0]) + sin(h.T * 9) * 0.0012 * n;
          });
          j.mo.visible = n > 0.3;
          j.mo.scale.set(1.05, 0.1 + n * 0.55, 0.5);
        }
      }
      // the lanterns go out for a moment. When they are back, one of the seven has come out of the ring
      if ((blink -= h.dt) < 0 && cool <= 0 && far(F, D) > 2.7) {
        blink = 5.5 + random() * 4 - found;
        const d = far(F, D),
          k = max(2, d - 1.7) / d;
        X.black(0.32);
        snd.clack();
        snd.grind(pan(F), 0.7);
        F.x = D.x + (F.x - D.x) * k;
        F.z = D.z + (F.z - D.z) * k;
        F.a = atan2(D.x - F.x, D.z - F.z);
        F.g.position.set(F.x, 0, F.z);
        F.g.rotation.y = F.a;
        moved += 1.2;
      }
      snd.presence(clamp(0.55 - far(F, D) * 0.08, 0, 0.5), pan(F));
      if (moved > 1 && !hintd) {
        hintd = 1;
        X.hint('Something moved behind you.');
      }
      if (far(F, D) < 0.85 && ang(F) > 0.95 && cool <= 0) {
        ring.visible = false;
        if (free) {
          free = 0;
          snd.grind(0, 1.6, 1.2);
          snd.breath(0, 2);
          X.shake(0.6);
          say('', 'Stone, grinding. Right behind you.', 2.4);
          const d = far(F, D) || 1;
          F.x = D.x + ((F.x - D.x) / d) * 2.6;
          F.z = D.z + ((F.z - D.z) / d) * 2.6;
          F.g.position.set(F.x, 0, F.z);
          cool = 3;
          yield;
          continue;
        }
        yield* hit(() => stoneCatch(F), back);
        lay();
        cool = 3;
        st.barked = false;
        continue;
      }
      if (st.barked) {
        st.barked = false;
        const n = J.filter(
          (j) =>
            far(j, D) < 3.1 &&
            abs(((((atan2(j.x - D.x, j.z - D.z) - D.a + PI) % (2 * PI)) + 2 * PI) % (2 * PI)) - PI) < 1,
        ).sort((a, b) => far(a, D) - far(b, D))[0];
        if (n === F) {
          found++;
          snd.crash(pan(F), 1.1);
          snd.after(0.35, () => snd.roar(0.8));
          X.shake(1);
          h.burst(F.x, 0.7, F.z);
          F.g.visible = false;
          st.foe = null;
          snd.presence(0);
          let t = 0;
          while (t < 1.1) {
            t += h.dt;
            yield;
          }
          if (found < 3) {
            X.black(0.6);
            snd.clack();
            lay();
            cool = 3;
            st.barked = false;
            if (found === 2) {
              lit((l) => l.on * 0.25);
              J.forEach((j) => {
                const d = far(j, D) || 1;
                j.x = D.x + ((j.x - D.x) / d) * 2.9;
                j.z = D.z + ((j.z - D.z) / d) * 2.9;
                j.a = atan2(D.x - j.x, D.z - j.z);
                j.g.position.set(j.x, 0, j.z);
                j.g.rotation.y = j.a;
              });
              snd.bigbell(0.3);
            }
            say(
              '',
              found === 1
                ? 'It’s broken. But when you count again… seven.'
                : 'Seven again. They have all come closer.',
              2.8,
            );
          }
        } else if (n) {
          snd.boom();
          X.say('', 'That one is real. The false one is closer now.', 2.8, true);
          cool = 0;
          const d = far(F, D);
          if (d > 2.4) {
            F.x = D.x + ((F.x - D.x) / d) * (d - 1.5);
            F.z = D.z + ((F.z - D.z) / d) * (d - 1.5);
            F.g.position.set(F.x, 0, F.z);
          }
        } else X.hint('Get close to one, and bark.');
      }
      yield;
    }
    ring.visible = pud.visible = false;
    lit(() => 1);
    st.wd = null;
    snd.presence(0);
    J.forEach((j) => dress(j, false));
    const real = J.filter((_, i) => i !== f);
    real.forEach((j, i) => {
      j.x = u(-1.5 + i * 0.6);
      j.z = -76.4;
      j.a = 0;
      j.g.position.set(j.x, 0, j.z);
      j.g.rotation.y = 0;
    });
    snd.bigbell(0.4);
    say('', 'Six. All of them are looking at the ground in front of them.', 3.2);
    let dug = false;
    A.bury([
      {
        x: u(0),
        z: -74.9,
        r: 0.95,
        found: () => {
          dug = true;
        },
      },
    ]);
    while (!dug) {
      t3(
        X.touch
          ? 'Tap Smell in front of the six stones, and wait there.'
          : 'Hold Q in front of the six stones, and stay there.',
      );
      st.wd = { s: 'dig' };
      if (far(D, { x: u(0), z: -74.9 }) > 3) st.target = { x: u(0), z: -74.4 };
      else st.target = null;
      yield;
    }
    A.bury([]);
    st.target = null;
    // hands in the earth
    snd.brace(1);
    yield* wait(1);
    snd.sting();
    X.shake(1);
    const AR = W.arms.slice(0, 6);
    AR.forEach((a, i) => {
      const w = (i / 6) * PI * 2;
      a.position.set(D.x + sin(w) * 0.85, -0.9, D.z + cos(w) * 0.85);
      a.rotation.set(-PI / 2, 0, 0, 'YXZ');
      a.visible = true;
    });
    st.root = true;
    let t = 0;
    while (t < 1.7) {
      t += h.dt;
      AR.forEach((a, i) => {
        a.position.y = -0.9 + smooth(i * 0.06, 0.35 + i * 0.06, t) * 0.75 - smooth(1.2, 1.7, t) * 0.9;
        a.rotation.z = sin(h.T * 9 + i) * 0.2;
      });
      yield;
    }
    AR.forEach((a) => {
      a.visible = false;
    });
    st.root = false;
    D.nose = max(D.nose, 60);
    G.pc = 2;
    say('', 'Another piece. A white dog at the family’s feet.', 3);
    yield* four();
    G.beats = [
      [LEN[12] + 1, outBehind],
      [
        LEN[13] - 0.5,
        () => {
          const j = J[5];
          return glimpse(j.g, u(-4.7), -82.6, () => snd.scrape(0, 0.8));
        },
      ],
      [LEN[14] + 1.5, wrongVoice('F03', -0.8)],
    ];
    G.hush = 0;
    G.wt = 7;
    G.tail = { d: 9, on: 0 };
    yield* well(true);
  }

  // the four stones of the last night, seen once through the bamboo. They are copies of the real ones, a little closer together
  const FS = { x: u(16.6), z: -70.5 };
  function* four() {
    yield* wait(2.4);
    begin();
    stones ||= X.rite.statues.map((q, i) => {
      const o = q.g.clone(true),
        a = (i * PI) / 2 + 0.62;
      o.position.set(FS.x + sin(a) * 3.1, 0, FS.z + cos(a) * 3.1);
      o.rotation.y = a + PI;
      // the real plinths belong to the clearing, so the copies get their own
      const [w, ph, d] = q.plinth;
      for (const [e, y0, y1] of [
        [0.5, -0.1, 0.19],
        [0.14, 0.15, ph - 0.12],
        [0.28, ph - 0.14, ph - 0.01],
      ]) {
        const b = new THREE.Mesh(new THREE.BoxGeometry(w + e, y1 - y0, d + e), W.rock);
        b.position.y = (y0 + y1) / 2;
        o.add(b);
      }
      scene.add(o);
      return o;
    });
    stones.forEach((o) => (o.visible = true));
    st.still = 1;
    G.hush = 1;
    const am = G.amb;
    G.amb = 0;
    snd.presence(0);
    yield* shot(
      2.2,
      () => ({ pos: [D.x - 0.75, 0.42, D.z - 0.5], look: [D.x, 0.5, D.z], fov: 36 }),
      null,
      (t) => {
        D.a += (atan2(FS.x - D.x, FS.z - D.z) - D.a) * min(1, h.dt * 3);
        if (t > 1 && t - h.dt <= 1) snd.bigbell(0.2);
      },
    );
    X.headlight(FS.x - 1.5, 4.2, FS.z - 3.2, 2.2, 0xa9bfe8);
    say('', 'Four old stones, in a ring.', 2.8);
    yield* shot(
      4.2,
      move([u(7.3), 1.05, -73.3], [u(8.5), 1.15, -72.9], [FS.x, 1.0, FS.z], undefined, 44, 38),
    );
    // and he is in the middle of them, with his back to us
    man.place(FS.x, FS.z, atan2(FS.x - u(8.6), FS.z + 72.8));
    man.pose = {};
    show(1, 1);
    yield* shot(
      3.4,
      move([u(8.6), 1.35, -72.8], [u(9.2), 1.4, -72.6], [FS.x, 1.35, FS.z], [FS.x, 1.5, FS.z], 30, 17),
      null,
      (t) => {
        man.look = smooth(1.9, 2.7, t) * 1.25;
        if (t > 2 && t - h.dt <= 2) snd.crack();
      },
    );
    man.look = 0;
    X.black(0.35);
    snd.clack();
    show(0, 1);
    X.headlight(0, 0, 0, 0);
    stones.forEach((o) => (o.visible = false));
    G.amb = am;
    G.hush = 0;
    st.still = 0.25;
    yield* h.settle(PI);
    end();
  }

  /* ---------- 32: the well and the hut ---------- */
  function* well(live) {
    h.save(32);
    if (!live) {
      begin();
      enter(u(-4.8), -79, PI);
      st.lives = 3;
      end();
    }
    G.amb = 2;
    G.tail ||= { d: 9, on: 0 };
    G.pc = 2;
    st.wd = null;
    W.jizo.forEach((j, i) => {
      if (!live) j.g.visible = false;
    });
    const w = W.well,
      B = w.bucket;
    B.visible = false;
    B.rotation.set(0, 2.4, 0);
    const tail = B.userData.out;
    tail.position.y = 0;
    tail.scale.set(1, 1, 1);
    tail.visible = true;
    let heard = 0;
    st.lives = max(st.lives, 2);
    yield* at(w.x - 1.1, w.z + 0.9, 1.0, 'Look into the well', (t, n) => {
      t3('Someone is crying in the well.');
      if ((heard -= h.dt) < 0) {
        heard = 3.2;
        snd.sob(pan(w));
      }
    });
    gone();
    G.hush = 1;
    begin();
    w.rope.visible = false;
    st.hideDog = false;
    dogAt(w.x - 0.95, w.z + 0.75, atan2(0.95, -0.75));
    D.up = -0.6;
    yield* shot(
      2.2,
      move([w.x - 1.6, 1.3, w.z + 1.5], [w.x - 0.9, 1.5, w.z + 0.9], [w.x, 0.6, w.z], undefined, 50, 46),
    );
    X.headlight(w.x + 0.55, 1.25, w.z + 0.1, 0.3, 0xb4b6ba);
    st.hideDog = true;
    snd.drip();
    // black water. Then wet fingers on the stone, and the crown of a head under wet hair. Never a face
    st.still = 1;
    const low = (W.low ||= child()), // the same one on every try
      lr = low.userData.r,
      hands = (W.wet ||= [0.4, 0.4, 0.25].map((l, i) => {
        const a = drowned(l, i ? 1 : -1);
        scene.add(a);
        return a;
      })).slice(0, 2),
      claw = W.wet[2];
    scene.add(low);
    if (!kids.includes(low)) kids.push(low);
    lr.animate(0);
    lr.headOnly();
    put(low, w.x, w.z - 0.03, 0);
    low.visible = false;
    say('', 'Black water, a long way down.', 2.6);
    const over = (k) => ({
      pos: [w.x - 0.06, mix(1.78, 1.3, k), w.z + 0.34 - 0.04 * k],
      look: [w.x, 0.1, w.z - 0.1],
      fov: mix(44, 40, k),
      hand: 0.7,
    });
    snd.well(); // drops, then nails and hair coming up, then not a sound
    yield* shot(3.4, (k) => over(k * 0.4));
    X.clearSub();
    // two hands out of the black water; the fingers find the stone
    hands.forEach((a, i) => {
      const b = PI + (i ? -0.62 : 0.5);
      a.rotation.set(-0.86, b, 0, 'YXZ');
      a.userData.o = [w.x + sin(b) * 0.15, -0.115, w.z + cos(b) * 0.15];
      a.visible = true;
    });
    yield* shot(
      2.6,
      (k) => over(0.4 + k * 0.3),
      null,
      (t) => {
        hands.forEach((a, i) => {
          const q = smooth(0.5 + i * 0.75, 0.62 + i * 0.75, t),
            slip = 0.02 * smooth(1.9, 2.6, t) * i,
            o = a.userData.o;
          a.position.set(o[0], o[1] - 0.3 * (1 - q) - slip, o[2]);
          if (t > 0.6 + i * 0.75 && t - h.dt <= 0.6 + i * 0.75) snd.slap?.(i ? 0.3 : -0.3);
        });
      },
    );
    low.visible = true;
    yield* shot(
      1.25,
      (k) => over(0.7 + k * 0.1),
      null,
      (t) => {
        // the crown of a head, streaming; it begins to lift its face. Nobody sees which
        low.position.y = -1.16 + 0.58 * smooth(0, 1.15, t) ** 1.5;
        lr.B.head.rotation.set(0.75 - 0.6 * smooth(0.75, 1.25, t), 0.2, 0);
        X.headlight(w.x + 0.5, 1.1, w.z + 0.1, 0.26 * (1 - 0.6 * smooth(0.8, 1.2, t)), 0xa9b6cc);
        if (t > 1.0 && t - h.dt <= 1.0) snd.breath(0, 1.2);
      },
    );
    snd.boom();
    X.black(0.45);
    snd.clack();
    low.visible = false;
    hands.forEach((a) => {
      a.visible = false;
    });
    X.headlight(w.x + 0.55, 1.4, w.z + 0.2, 0.4, 0xa9b6cc);
    yield* shot(1.7, (k) => over(1 - k * 0.2));
    X.black(0.3);
    scene.remove(low);
    kids = kids.filter((q) => q !== low);
    st.still = 0.25;
    X.headlight(0, 0, 0, 0);
    D.up = 0;
    st.hideDog = false;
    yield* wait(0.4);
    yield* h.settle(atan2(w.x - D.x, w.z - D.z));
    end();
    // pull the rope: it gets heavier, and then it pulls back
    w.rope.visible = true;
    B.visible = true;
    for (let i = 0; i < 5; i++) {
      yield* at(
        w.x - 1.05,
        w.z + 0.8,
        1.15,
        'Pull the rope',
        () => {
          t3('Something hangs on the rope. Pull it up. ' + i + ' of 5');
          st.wd = { s: 'rope' };
          B.position.y = mix(B.position.y, 0.12 + i * 0.16, 0.1);
          w.rope.position.y = 1.35 + i * 0.05;
        },
        true,
      );
      snd.creak(0.3);
      D.bark = 0.4;
      X.shake(0.2 + i * 0.1);
      if (i === 1) X.say('A child', 'C06', 1.8, true);
      if (i === 2) {
        snd.scrape(0, 0.8);
        snd.yelp();
        D.x -= 0.05;
        D.z += 0.05;
        X.shake(1);
        X.hint('It’s pulling back!');
      }
      if (i === 3) X.say('A child', 'C07', 3.2, true);
      let t = 0;
      while (t < 0.75) {
        t += h.dt;
        B.position.y = mix(B.position.y, i === 2 ? 0.1 : 0.2 + i * 0.16, 0.12);
        yield;
      }
    }
    begin();
    snd.drip();
    dogAt(w.x - 0.95, w.z + 0.75, atan2(0.95, -0.75));
    X.headlight(w.x - 0.55, 1.35, w.z - 0.1, 0.3, 0xcfd6e4);
    yield* shot(
      2.4,
      move([w.x - 1.3, 1.45, w.z + 1.1], [w.x - 0.95, 1.35, w.z + 0.8], [w.x, 0.8, w.z], undefined, 44, 40),
      null,
      () => {
        B.position.y = mix(B.position.y, 0.92, 0.1);
        B.rotation.y += h.dt * 0.5;
        B.rotation.x = sin(h.T * 2.6) * 0.1;
        B.rotation.z = cos(h.T * 2.1) * 0.08;
      },
    );
    say('', 'Hair. Long, black, wet hair. And under it, the edge of a photograph.', 3.6);
    yield* shot(
      3.6,
      move([w.x - 0.95, 1.35, w.z + 0.8], [w.x - 0.62, 1.3, w.z + 0.55], [w.x, 0.93, w.z], undefined, 36, 30),
      null,
      (t) => {
        // the bucket stops turning. The hair goes on: strand by strand it is pulled in, from below
        const q = smooth(0.3, 2.0, t);
        if (t - h.dt <= 0.3) B.userData.a = B.rotation.y;
        B.rotation.set(0.02 * sin(h.T * 2), B.userData.a + 0.5 * q, 0);
        const p = [1.5, 1.95, 2.3, 2.6].reduce((v, e) => v + 0.25 * smooth(e, e + 0.12, t), 0);
        tail.scale.set(1 - 0.06 * p, 1 - 0.72 * p, 1 - 0.06 * p);
        tail.position.y = 0.09 * p;
        X.headlight(w.x - 0.55, 1.35, w.z - 0.1, 0.3 - 0.16 * smooth(2.2, 3, t), 0xcfd6e4);
        for (const e of [1.5, 1.95, 2.3, 2.6])
          if (t > e && t - h.dt <= e) {
            snd.crack();
            X.shake(0.25);
          }
        if (t > 2.65 && t - h.dt <= 2.65) snd.brace(0.6);
        // four wet fingers come over the rim from the inside. Black
        const g = claw,
          a = atan2(-0.62, 0.55) + 0.3;
        g.visible = t > 3.2;
        g.rotation.set(-0.75, a, 0, 'YXZ');
        g.scale.setScalar(0.72);
        g.position.set(
          B.position.x + sin(a) * 0.035,
          B.position.y + mix(-0.12, 0.0, smooth(3.2, 3.27, t)),
          B.position.z + cos(a) * 0.035,
        );
        if (t > 3.22 && t - h.dt <= 3.22) {
          snd.sting();
          X.shake(0.8);
        }
      },
    );
    claw.visible = false;
    X.black(0.5);
    snd.crash(0, 0.7);
    snd.after(0.6, () => snd.child(9));
    B.visible = false;
    X.headlight(0, 0, 0, 0);
    yield* wait(0.5);
    yield* h.settle(PI * 1.1);
    end();
    G.pc = 3;
    say('', 'The bucket is gone. The piece is in your teeth. One left.', 3.2);
    G.hush = 0;
    G.wt = 6;
    yield* hut();
  }
  function* hut() {
    const H = W.hut,
      k = H.crack;
    st.wd = null;
    let c = 0;
    yield* at(k.x, k.z + 0.55, 0.8, 'Look through the crack', () => {
      t3('A light is on in the hut. Look through the crack in the wall.');
      if ((c -= h.dt) < 0) {
        c = 5;
        snd.whisper(pan(k));
      }
    });
    gone();
    G.hush = 1;
    const peep = (yaw = 0) => ({
      pos: [k.x, 0.74, k.z - 0.1],
      look: [k.x + sin(yaw) * 2 + 1.6, 0.72, k.z - 3],
      fov: 36,
    });
    begin();
    X.noskip(true);
    st.noskip = true;
    X.black(0.3);
    X.veil('peep');
    st.hideDog = true;
    H2.stand(u(-2.6), -105.2, PI);
    H2.opt = { kneel: 1, down: 0.3 };
    snd.breath(0, 0.8);
    X.headlight(u(-2.2), 1.7, -104.3, 0.8, 0xffb066);
    yield* shot(3.4, (q) => peep(-0.1 + q * 0.1));
    X.say('Hana?', 'F06', 3, true);
    yield* shot(3.2, () => peep(0));
    X.black(0.35);
    snd.clack();
    H2.hide();
    yield* shot(2.4, (q) => peep(q * 0.3));
    say('', 'Nobody. The lamp is still swinging.', 2.4);
    yield* shot(2.2, (q) => peep(0.3 - q * 0.5));
    X.clearSub();
    // the hole goes dark. It is not dark: something stands on the other side and looks out
    st.still = 1;
    snd.presence(0);
    const E = (W.eye ||= makeEye(scene));
    E.g.position.set(k.x, 0.74, k.z - 0.62);
    E.g.visible = true;
    E.set(0, 1);
    X.headlight(k.x + 0.16, 0.92, k.z - 0.2, 0.0, 0xffe2c0);
    const near = (q = 0) => ({
      pos: [k.x, 0.74, k.z - 0.1],
      look: [k.x, 0.74, k.z - 1],
      fov: 40 - q,
      hand: 0.6,
    });
    X.black(0.12);
    E.cover.visible = true;
    // the hole stays black. A breath, and something wet that moves in the dark
    yield* shot(1.6, () => near());
    snd.breath(0, 1.1);
    snd.brace(1.35);
    yield* shot(
      1.95,
      (q) => near(q * 2),
      null,
      (t) => {
        // half a second: the lid comes up unevenly, the eye slides over and finds him. Lit from one side only
        const v = t - 1.4;
        E.cover.visible = v <= 0;
        X.headlight(k.x + 0.34, 0.86, k.z - 0.4, v > 0 ? 0.05 * smooth(0, 0.05, v) : 0, 0xffc890);
        E.set(
          0.8 * smooth(0, 0.14, v) * (1 - 0.75 * smooth(0.46, 0.55, v)),
          mix(1, 0.5, smooth(0.15, 0.4, v)),
        );
        E.look(
          mix(-0.55, 0.02, smooth(0.16, 0.24, v)) + sin(h.T * 43) * 0.012,
          mix(0.16, 0.02, smooth(0.16, 0.24, v)),
        );
        if (v > 0 && v - h.dt <= 0) {
          snd.sting();
          X.shake(0.7);
        }
      },
    );
    X.black(0.4);
    X.veil('');
    E.g.visible = false;
    st.still = 0.25;
    st.hideDog = false;
    X.headlight(0, 0, 0, 0);
    dogAt(k.x + 0.3, k.z + 1.7, 0.9);
    yield* wait(0.5);
    X.noskip(false);
    st.noskip = false;
    yield* h.settle(2.2);
    t3('…');
    end();
    t3('Something moved. The door.');
    // the door opens by itself
    let t = 0;
    while (t < 1.6) {
      t += h.dt;
      yield;
    }
    snd.slide(1.4);
    snd.creak(0.6);
    {
      const i = walls.indexOf(H.wall);
      if (i >= 0) walls.splice(i, 1);
    }
    t = 0;
    while (t < 1.2) {
      t += h.dt;
      H.door.rotation.y = smooth(0, 1.1, t) * 1.75;
      yield;
    }
    say('', 'The door swings open. By itself.', 2.4);
    const ph = X.photoMesh();
    ph.position.set(u(-3.2), 0.02, -105.2);
    ph.rotation.set(-PI / 2, 0, 0.4);
    ph.visible = true;
    yield* at(u(-3.2), -104.9, 0.8, 'Take the last piece', () => {
      t3('The last piece is inside the hut.');
      // the scent goes in by the door, not through the wall
      if (D.z > H.z1)
        st.target = {
          x: u(-1.45),
          z: abs(D.x - u(-1.45)) < 0.4 && D.z < H.z1 + 0.9 ? H.z1 - 0.8 : H.z1 + 0.5,
        };
    });
    G.pc = 4;
    ph.visible = false;
    ph.rotation.set(0, 0, 0);
    H.door.rotation.y = 0;
    if (!walls.includes(H.wall)) walls.push(H.wall);
    snd.slam();
    X.shake(0.8);
    snd.clack();
    lit(() => 0.12);
    st.still = 1;
    let dug = false,
      kn = 1.6,
      tm = 26;
    A.bury([
      {
        x: u(-5.2),
        z: -103.6,
        r: 0.85,
        found: () => {
          dug = true;
        },
      },
    ]);
    say('', 'He’s outside. He’s walking around the hut.', 2.6);
    let w = 0;
    X.danger(String.fromCharCode(8203), 0.5);
    while (!dug) {
      tm -= h.dt;
      w += h.dt * 0.8;
      const p = { x: (H.x0 + H.x1) / 2 + sin(w) * 3.4, z: (H.z0 + H.z1) / 2 + cos(w) * 3.2 };
      st.foe = D.smell > 0.4 ? null : p;
      snd.presence(0.62, pan(p));
      t3(
        'Locked in. ' +
          (X.touch ? 'Tap Smell' : 'Hold Q') +
          ' to find a loose board, and dig your way out. ' +
          max(0, Math.ceil(tm)),
      );
      st.wd = { s: 'hut' };
      if ((kn -= h.dt) < 0) {
        kn = 2.6 + random() * 2;
        snd.scrape(pan(p), 1.1);
        X.shake(0.5);
        if (random() < 0.5) snd.heavy(pan(p), 1);
      }
      if (tm < 0) {
        A.bury([]);
        snd.presence(0);
        st.foe = null;
        yield* hit('drag', {
          at: [u(-2.8), -103.6, PI],
          why: 'Smell for the loose board in the corner of the hut, and stay over it.',
        });
        tm = 26;
        A.bury([
          {
            x: u(-5.2),
            z: -103.6,
            r: 0.85,
            found: () => {
              dug = true;
            },
          },
        ]);
      }
      yield;
    }
    A.bury([]);
    X.danger('');
    st.foe = null;
    snd.presence(0);
    begin();
    snd.dig();
    yield* shot(1.4, () => ({ pos: [D.x + 1.3, 0.6, D.z + 0.3], look: [D.x - 0.2, 0.3, D.z], fov: 46 }));
    X.black(0.3);
    snd.crash(0, 0.8);
    // the same hole, from outside: he comes up under the front wall and shakes the earth off
    dogAt(u(-5.0), -101.15, 0.25);
    D.lift = -0.42;
    D.rear = 0.5;
    yield* shot(
      2.2,
      move(
        [u(-3.7), 0.5, -98.2],
        [u(-3.4), 0.62, -98.0],
        [u(-5.0), 0.25, -101.0],
        [u(-4.5), 0.35, -100],
        44,
        40,
      ),
      null,
      (t) => {
        D.lift = -0.42 * (1 - smooth(0.25, 0.8, t));
        D.rear = 0.5 * (1 - smooth(0.5, 1, t));
        if (t < 0.8) X.shake(0.12);
        if (t > 0.6) h.dogGo(u(-4.3), -99.2, 1.5);
      },
    );
    D.lift = D.rear = 0;
    yield* home(true);
  }

  /* ---------- 33: follow the bell ---------- */
  function* home(live) {
    h.save(33);
    G.pc = 4;
    G.beats = [];
    G.cur = null;
    begin();
    if (live) enter();
    else enter(u(-3.2), -96, 0);
    if (!live) st.lives = 3;
    G.hush = 1;
    G.amb = 1;
    lit((l) => (l.hut ? 0 : 0.5));
    const S0 = LEN.at(-1),
      J = W.jizo;
    J.forEach((j, i) => {
      j.g.visible = i < 6;
      j.x = u(i % 2 ? 1.5 : -1.5);
      j.z = -56 - i * 2.4;
      j.g.position.set(j.x, 0, j.z);
      j.g.rotation.y = i % 2 ? -PI / 2 : PI / 2;
      j.h.rotation.set(0, 0, 0);
    });
    const kid = child(0),
      bad = child(1);
    snd.little();
    say('', 'The bell. That is the way home.', 2.6);
    yield* shot(
      2.8,
      move([u(-2.2), 1.2, -98.4], [u(-2.4), 1.1, -98], [u(-3.4), 0.8, -90], undefined, 52, 46),
    );
    yield* h.settle(live ? 0.25 : 0);
    end();
    let s = project(D),
      sm = s + 9,
      on = false,
      held = 0, // the forest holds its breath before he comes
      slow = 0,
      bell = 0,
      step = 0,
      stage = 0,
      vt = 4,
      arm = 0,
      cool = 0,
      wait2 = 0,
      step2 = 0,
      frozen = 0,
      graceT = 0,
      gl = 6;
    st.barked = false;
    D.thrift = 0.2;
    const AR = W.arms;
    let rounds = 0;
    const restart = () => {
      s = project(D);
      sm = s + 9;
      slow = 0;
      graceT = 4;
      md = 'run';
      man.walk();
      show(on ? 1 : 0, 1);
    };
    // how he hunts: behind, then beside among the graves, then waiting on the path, then on hands and feet
    let md = 'run',
      lead = -2,
      hid = 0,
      done = {};
    while (D.z < -1) {
      s = project(D);
      cool = max(0, cool - h.dt);
      graceT = max(0, graceT - h.dt);
      const gap = sm - s;
      st.wd = { s: 'home', frozen };
      t3(frozen > 0 || stage === 2 ? '' : on ? 'RUN! Follow the bell home!' : 'Follow the bell home.');
      st.target = onward({ x: u(0), z: 0 });
      if ((bell -= h.dt) < 0) {
        bell = 2.4;
        snd.little();
      }
      if (!on && !held && D.z > -91.5) {
        held = 1;
        snd.brace(1.6);
      }
      if (!on && D.z > -88) {
        on = true;
        sm = s + 5.5;
        graceT = 3;
        const p = along(min(S0, sm));
        man.place(p.x, p.z, 0);
        show(1, 1);
        snd.roar(1.2);
        X.shake(0.8);
        X.wind(0.6);
        lit((l, i) => (l.hut ? 0 : 0.8));
        X.glance(1.7, 0, 0.75);
        after(1.8, () => say('Genzo', 'G10', 4.4));
      }
      if (on && !frozen) {
        slow = max(0, slow - h.dt);
        if (st.barked) {
          st.barked = false;
          if (gap < 5 && cool <= 0) {
            slow = 1.4;
            cool = 5;
            snd.hurt();
            X.shake(0.4);
          }
        }
        if (md === 'run' && !done.side && D.z > -73 && D.z < -66 && gap > 2.6) {
          md = 'side';
          done.side = 1;
          lead = 0.5;
        }
        if (md === 'side' && (lead > 10.5 || D.z > -61)) {
          md = 'gone';
          hid = 0;
          show(0, 1);
        }
        if (md === 'gone' && D.z > -62 && (hid += h.dt) > 0.5) {
          md = 'ahead';
          snd.bigbell(0.3);
          show(1, 1);
        }
        if ((md === 'ahead' && far(D, { x: u(1.5), z: -51.6 }) < 3.3) || (md === 'gone' && D.z > -52)) {
          // the lanterns go out. He is not there. He is behind you, and lower
          md = 'four';
          X.black(0.22);
          snd.clack();
          lit((l) => (l.z > -46 ? 0.8 : 0));
          s = project(D);
          sm = s + 6;
          const p = along(min(S0, sm));
          man.place(p.x, p.z, 0);
          show(1, 1);
          done.look = 0;
        }
        if (md === 'four' && !done.look && D.z > -41.5) {
          done.look = 1;
          snd.roar(1);
          sm = min(sm, s + 4);
          graceT = 2;
          X.glance(1.5, 0, 0.7);
        }
        const v = slow > 0 ? 0.8 : gap > 9 ? 4.2 : gap > 5 ? 3.45 : gap > 2.5 ? 3.1 : 2.75;
        sm -= v * h.dt;
        if (md !== 'run' && md !== 'four') sm = max(sm, s + 5);
        if (graceT > 0) sm = max(sm, s + 2.5);
        const p = along(clamp(sm, 0, S0));
        if (gap < 2.2) {
          p.x = mix(p.x, D.x, 1 - gap / 2.2);
          p.z = mix(p.z, D.z, 1 - gap / 2.2);
        }
        if (md === 'side') {
          // he runs beside you, behind the graves, and he is faster
          lead += h.dt * 2.6;
          man.x = u(-4.9 + 1.7 * smooth(2, 8, lead));
          man.z = D.z + lead;
          man.a = 0;
          // he does not even run
          man.mode = 'glide';
          man.watch = true;
          man.pose = {};
        } else if (md === 'ahead') {
          man.place(u(1.5), -51.6, atan2(D.x - u(1.5), D.z + 51.6));
          man.mode = 'still';
          man.watch = true;
          man.pose = { L: [-1.5, 0.25, -0.1], R: [-0.1, 0.06, -0.15] };
        } else {
          man.x = mix(man.x, p.x, 0.25);
          man.z = mix(man.z, p.z, 0.25);
          man.a = atan2(D.x - man.x, D.z - man.z);
          man.v = v;
          man.mode = md === 'four' ? 'crawl' : 'hunt';
          man.watch = true;
          man.twitch = slow > 0 ? 1 : 0;
          man.pose = md === 'four' ? {} : { L: [-2.3 + sin(h.T * 9) * 0.15, 0.1, -0.5] };
        }
        if (stage !== 1) {
          // a little cold light on him, so that he is never only a sound
          const e = far(D, man) || 1,
            q = md === 'side' ? 0.5 : 1.3 / e;
          X.headlight(
            man.x + (D.x - man.x) * min(0.8, q) + 0.35,
            md === 'four' ? 1.25 : 1.95,
            man.z + (D.z - man.z) * min(0.8, md === 'side' ? 0.1 : q),
            md === 'gone' ? 0 : X.glancing() ? 5 : md === 'run' || md === 'four' ? 0.9 : 2.2,
            0xc4d4ff,
          );
        }
        st.foe = md === 'gone' ? null : man;
        snd.presence(md === 'gone' ? 0 : clamp(1.1 / (1 + max(0, gap) * 0.2)), pan(man), 1);
        X.danger(gap < 3 ? String.fromCharCode(8203) : '', 1 - gap / 4);
        st.wd.near = gap < 2.8;
        if (md !== 'ahead' && md !== 'gone' && (step += v * h.dt) > (md === 'four' ? 0.5 : 0.95)) {
          step = 0;
          snd.heavy(pan(man), 1.1 / (1 + max(0, gap) * 0.16));
          if (gap < 4) X.shake(0.1);
        }
        if ((gl -= h.dt) < 0 && gap > 2.8 && gap < 8 && (md === 'run' || md === 'four')) {
          gl = 9 + random() * 5;
          X.glance(0.8, 0, 0.7);
        }
        if (gap < 0.75) {
          yield* hit(st.lives === 3 ? 'real' : 'drag', {
            at: [along(min(S0, s + 3)).x, along(min(S0, s + 3)).z, 0],
            why: 'Run for the bell. Bark when he is close: it slows him.',
          });
          restart();
        }
      }
      // the graves reach up
      if (D.z > -76 && D.z < -52 && (arm -= h.dt) < 0) {
        arm = 0.85;
        const a = AR.find((a) => !a.visible) || AR[0];
        a.userData.t = 0;
        a.position.set(
          D.x + (random() < 0.5 ? -1 : 1) * (0.7 + random() * 0.7),
          -0.9,
          D.z + 3 + random() * 1.5,
        );
        a.rotation.set(-PI / 2 + (random() - 0.3) * 0.7, random() * 6, 0, 'YXZ');
        a.visible = true;
        snd.crack();
      }
      AR.forEach((a) => {
        if (!a.visible) return;
        const t = (a.userData.t = (a.userData.t || 0) + h.dt);
        a.position.y = -0.9 + smooth(0, 0.3, t) * 0.62 - smooth(2, 2.6, t) * 0.75;
        a.rotation.z = sin(h.T * 8 + a.position.x) * 0.25;
        if (t > 2.7) a.visible = false;
        if (t > 0.3 && hypot(a.position.x - D.x, a.position.z - D.z) < 0.42 && cool <= 3) {
          cool = 5.5;
          D.v *= 0.5;
          snd.yelp();
          X.shake(0.7);
        }
      });
      // halfway up the grove the child stands in his way. Then she is not there, and something small is running beside him
      if (stage === 0 && D.z > -41) {
        stage = 1;
        put(kid, u(1.1), -23.5, PI);
        X.headlight(u(0.5), 1.6, -25, 1.6, 0xcfdcff);
        snd.presence(0.2);
      }
      if (stage === 1) {
        const H = kid.userData.r.B.head;
        kid.userData.r.animate(h.T);
        H.rotation.y = PI * smooth(-39, -30, D.z);
        if (D.z > -29.5) {
          stage = 4;
          kid.visible = false;
          X.black(0.12);
          snd.clack();
          say('A child', 'C08', 1.2);
          wait2 = 5;
        }
      }
      if (stage === 4 && wait2 > 0) {
        wait2 -= h.dt;
        if ((step2 -= h.dt) < 0) {
          step2 = 0.17;
          snd.grass(sin(h.T * 0.7) * 0.9, 0.8);
        }
      }
      if (stage === 4 && D.z > -20) {
        stage = 5;
        X.flash(1);
        snd.after(0.7, () => snd.thunder(1.2));
        snd.roar(1.1);
        after(1.6, () => !st.cine && say('Hana?', 'F07', 2)); // not under the thunder
      }
      if ((vt -= h.dt) < 0 && !snd.hushed()) {
        vt = 5 + random() * 4;
        snd.breath(pan(man), 1.3);
      }
      yield;
    }
    st.target = null;
    st.foe = null;
    man.walk();
    man.look = 0;
    X.headlight(0, 0, 0, 0);
    D.thrift = 1;
    snd.presence(0);
    X.danger('');
    begin();
    show(1, 1);
    man.place(u(0.3), -6.2, 0);
    man.v = 0;
    man.pose = { L: [-0.1, 0.08, -0.2] };
    H2.stand(u(0.8), 1.6, PI);
    H2.opt = { down: 0.4 };
    dogAt(u(0), 1.0, PI);
    snd.slam();
    snd.bigbell(0.6);
    yield* shot(
      2.6,
      move([u(-1.2), 1.4, 3.1], [u(-1.1), 1.4, 2.9], [u(0.2), 1, -5], undefined, 50, 40),
      null,
      (t) => {
        if (t > 1.7 && t - h.dt <= 1.7) {
          X.black(0.15);
          show(0, 1);
          snd.clack();
        }
      },
    );
    talk(null, 'Hana', 'H65', 5);
    yield* shot(1.6, move([u(2.3), 0.8, 0.2], [u(2.26), 0.82, 0.24], [u(0.5), 0.85, 1.3], undefined, 44));
    H2.opt = { down: 0.15 };
    yield* h.faceShot(H2, 3.4, 0.3, { rise: -0.04, c: 0xcfdcff });
    talk(null, 'Hana', 'H66', 6.9);
    H2.opt = {};
    yield* h.faceShot(H2, 6.9, -0.35, { away: 1.2, inn: 0.42, c: 0xcfdcff });
    snd.little();
    D.a = PI;
    yield* shot(
      2.8,
      move([u(0.5), 0.7, 2.8], [u(0.4), 0.7, 2.6], [u(0), 0.7, -6], undefined, 46, 34),
      null,
      (t) => {
        if (t > 1.1 && t - h.dt <= 1.1) snd.little();
      },
    );
    talk(null, 'Hana', 'H93', 3.7);
    X.wind(0);
    st.showLives = false;
    reset();
    st.wd = null;
    H2.opt = {};
    X.dark(0.5);
    gate(true);
    yield* h.settle(0);
    end();
  }
  const ahead = (p) => {
    if (p.x < 900) return null;
    const s = project(p),
      q = -cos(C.yaw) > 0 ? 1 : -1;
    return along(clamp(s + q * 3, 0, LEN.at(-1)));
  };
  function update(dt) {
    if (X.worldName() !== 'woods') return;
    amb(dt);
    W.bits(dt, h.T, D, st.foe, st.wd?.s === 'count' && !st.wd.go);
    W.bits2(dt);
    // near the gate, the garden and the house stand behind it
    if (D.z > -30) X.join('torii');
    else if (D.z < -33) X.join();
  }
  return {
    ahead,
    grove,
    graves,
    well,
    home,
    reset,
    update,
    T: {
      kid: () => child(),
      jz: () => W.jizo[2],
      arm: () => W.arms[0],
      child: () => childCatch(child()),
      stone: () => stoneCatch(W.jizo[2]),
      four,
    },
  };
}
