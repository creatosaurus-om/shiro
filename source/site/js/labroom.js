// What stands in the room that is not there: five small rooms of Kiku's own things, and the places to hide.
// The walls between them move; these do not. All measures in metres from the corner of the maze.
import * as THREE from 'three';
import { makeBox, mats, Bench } from './containers.js';
import { slatCupboard, charpai, chulha, grindstone, familyShelf, puppet } from './home.js';
import { sari, garland, portrait, weld } from './keepsakes.js';
import { still } from './real.js';
const { sin, cos, PI, abs } = Math;
// cells [i, j] of the corner; every room is two by two and open inside
export const ROOMS = [
  { n: 'pots', i: 0, j: 0 },
  { n: 'beds', i: 7, j: 0 },
  { n: 'puppets', i: 0, j: 7 },
  { n: 'photos', i: 7, j: 7 },
  { n: 'washing', i: 4, j: 3 },
];
// the walls that always stand, as [v, i, j]: something leans on them
export const FIXED = [
  [0, 5, 3],
  [1, 4, 4],
  [0, 2, 7],
  [1, 6, 6],
  [0, 2, 3],
];
// the wall each knot is nailed to
export const KNOTS = [
  { w: [1, 0, 1], room: 0 },
  { w: [1, 9, 1], room: 1 },
  { w: [0, 1, 9], room: 2 },
  { w: [0, 8, 9], room: 3 },
  { w: [0, 5, 3], room: 4 },
];
const NAME = {
  cupboard: 'Hide in the almirah',
  jar: 'Hide in the big matka',
  bed: 'Hide under the charpai',
  desk: 'Hide in the tin trunk',
  sari: 'Hide behind the saris',
};
export const SPOTS = [
  ['jar', 4.3, 0.42, 0],
  ['bed', 20.1, 0.56, 0],
  ['cupboard', 0.3, 18.9, PI / 2],
  ['desk', 22.12, 18.9, -PI / 2],
  ['sari', 10.32, 11.35, PI / 2],
  ['desk', 0.38, 11.25, PI / 2],
  ['cupboard', 22.2, 11.25, -PI / 2],
  ['jar', 11.25, 0.42, 0],
  ['sari', 6.25, 17.18, PI],
  ['bed', 15.56, 16.25, PI / 2],
  ['cupboard', 6.25, 7.8, 0],
];
const SIZE = {
    cupboard: [0.86, 0.46],
    jar: [0.56, 0.56],
    bed: [1.9, 0.9],
    desk: [1, 0.56],
    sari: [1.5, 0.3],
  },
  EYE = {
    cupboard: [0.26, 0.56],
    jar: [0, 0.82],
    bed: [0.12, 0.25],
    desk: [0.14, 0.46],
    sari: [-0.06, 0.52],
  };

export function furnish(root, LX, tex) {
  const spots = [],
    solids = [],
    put = (o, x, z, ry = 0, y = 0) => {
      o.position.set(LX + x, y, z);
      o.rotation.y = ry;
      root.add(o);
      return o;
    },
    solid = (x, z, w, d) => solids.push([LX + x - w / 2, LX + x + w / 2, z - d / 2, z + d / 2]);
  const make = {
    cupboard: () => slatCupboard(),
    jar: () => {
      const g = still('prop_jar', 'body');
      g.castShadow = true;
      return g;
    },
    // high on its legs, and the quilt hangs down over the edge
    bed(n) {
      const g = new THREE.Group(),
        b = charpai(),
        pad = new THREE.Mesh(
          new THREE.CapsuleGeometry(0.09, 0.72, 5, 12).rotateZ(PI / 2).scale(1, 0.8, 9.6),
          mats.cloth(2 + n),
        ),
        q = sari(n * 3, 0.7, 0.24);
      const L = new Bench();
      for (const x of [-0.655, 0.655])
        for (const z of [-1.13, 1.17]) L.cyl(mats.woodDark, 0.03, 0.022, 0.36, x, 0.18, z, { s: 12 });
      b.add(L.done());
      b.children.forEach((o) => o !== b.children.at(-1) && (o.position.y += 0.34));
      b.scale.set(0.68, 1, 0.82);
      pad.position.y = 0.48;
      pad.castShadow = true;
      q.position.set(0.47, 0.56, -0.62);
      q.rotation.y = PI / 2;
      g.add(b, pad, q);
      const o = new THREE.Group();
      g.rotation.y = -PI / 2;
      o.add(g);
      return o;
    },
    desk(n) {
      const b = makeBox('trunk', { seed: 5 + n, red: n % 2, bare: true });
      b.g.scale.set(1.16, 1.3, 1.1);
      b.open(0.55);
      return b.g;
    },
    // two long cloths on a line, a hand apart
    sari(n) {
      const g = new THREE.Group(),
        b = new Bench();
      for (const s of [-1, 1]) {
        const q = sari(n + (s > 0 ? 3 : 1), 0.74, 2.02);
        q.position.set(s * 0.43, 2.08, 0.1);
        q.rotation.y = s * 0.05;
        g.add(q);
      }
      b.cyl(mats.jute, 0.006, 0.006, 2.3, 0, 2.085, 0.1, { rz: PI / 2, s: 6 });
      g.add(b.done());
      return weld(g);
    },
  };
  SPOTS.forEach(([kind, x, z, yaw], n) => {
    put(make[kind](n), x, z, yaw);
    const f = [sin(yaw), cos(yaw)],
      [w, d] = SIZE[kind],
      [e, y] = EYE[kind],
      turned = abs(f[0]) > 0.7;
    solid(x, z, turned ? d : w, turned ? w : d);
    spots.push({
      kind,
      name: NAME[kind],
      x: LX + x,
      z,
      yaw,
      cam: [LX + x + f[0] * e, y, z + f[1] * e],
    });
  });

  /* ---------- 0: her kitchen. Pots with lids ---------- */
  const pots = [
    [0.45, 0.45, 1.9],
    [2.55, 0.38, 1.5],
    [3.15, 0.4, 1.7],
    [0.4, 1.2, 1.5],
  ].map(([x, z, s], i) => {
    const b = makeBox('matka', { seed: 3 + i, scale: s, bare: true });
    put(b.g, x, z, i);
    solid(x, z, 0.26 * s, 0.26 * s);
    return b;
  });
  put(chulha(), 1.5, 0.5);
  solid(1.5, 0.5, 1.1, 0.7);
  put(grindstone(), 3.1, 3.9, 0.7);
  /* ---------- 1: a bed on the ceiling, slept in ---------- */
  const bed = new THREE.Group();
  {
    const q = charpai(),
      sheet = sari(3, 1.1, 1.05),
      pad = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.09, 0.95, 5, 12).rotateZ(PI / 2).scale(1, 1, 10.5),
        mats.cloth(2),
      );
    q.rotation.x = PI;
    sheet.position.set(0.25, -0.12, 0.3);
    pad.position.y = -0.33;
    bed.add(q, sheet, pad);
    put(bed, 20, 2.7, 0.4, 2.36);
  }
  /* ---------- 2: puppets in a ring. They look at each other, and then at you ---------- */
  const ring = (look) => {
    const g = new THREE.Group();
    for (let i = 0; i < 5; i++) {
      const p = puppet(i + 3, 0.9),
        x = sin(i * 1.257) * 0.85,
        z = cos(i * 1.257) * 0.85;
      p.g.scale.setScalar(1.5);
      p.g.position.set(x, 1.05 + (i % 2) * 0.12, z);
      p.g.rotation.y = look ? Math.atan2(look[0] - x, look[1] - z) : i * 1.257 + PI;
      p.head.rotation.z = look ? 0 : 0.5 - (i % 3) * 0.4;
      g.add(p.g);
    }
    return put(weld(g), 2.5, 20);
  };
  const inward = ring(),
    outward = ring([1.25, 1.9]);
  /* ---------- 3: the dead of the house on every wall ---------- */
  const frames = [
    [18.6, 1.2, 0],
    [20.0, 1.35, 0],
    [22.44, 1.2, 1, 20.4],
    [22.44, 1.3, 1, 21.5],
  ].map(([x, y, side, z]) => {
    const p = portrait(tex.a, 0.5, 0.38);
    put(p, x, side ? z : 22.44, side ? -PI / 2 : PI, y);
    return p;
  });
  put(familyShelf(), 19.0, 22.14, PI);
  solid(19.0, 22.14, 1.3, 0.56);
  const mg = new THREE.Group();
  for (let i = 0; i < 5; i++) {
    const q = garland(2.1, 1.5 + (i % 2) * 0.4);
    q.position.set(0, -0.8, (i - 2) * 0.5);
    mg.add(q);
  }
  put(weld(mg), 20, 19.6, 0, 2.42);
  /* ---------- 4: the washing ---------- */
  const wash = [0, 1, 2, 3].map((i) => {
    const q = sari(i * 2 + 1, 0.95, 1.35);
    return put(q, 12.1 + (i % 2) * 1.3, 8.9 + i * 0.75, 0.25 * (i - 1), 2.3);
  });
  const reset = () => {
    pots.forEach((b) => b.open(0));
    bed.position.y = 2.36;
    bed.rotation.set(0, 0.4, 0);
    inward.visible = true;
    outward.visible = false;
    frames.forEach((p) => face(p, tex.a));
    wash.forEach((q) => (q.rotation.x = 0));
  };
  const face = (p, t) =>
    p.traverse((o) => {
      if (!o.material?.map || !o.userData.pic) return;
      o.material.map = t;
      if (o.material.emissiveMap) o.material.emissiveMap = t;
    });
  // the picture gets a material of its own, so that it can change
  for (const p of frames)
    p.traverse((o) => {
      if (o.material?.map === tex.a) {
        o.material = o.material.clone();
        o.userData.pic = 1;
      }
    });
  reset();
  return {
    spots,
    solids,
    pots,
    bed,
    inward,
    outward,
    frames,
    wash,
    reset,
    change: (t) => frames.forEach((p) => face(p, t)),
  };
}
