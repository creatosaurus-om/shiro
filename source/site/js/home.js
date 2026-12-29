// What stands in a hill haveli: the rope bed, the family shelf, hurricane lanterns, the hearth, string puppets.
import * as THREE from 'three';
import { Bench, mats, relief, lotus, vine } from './containers.js';
import { noise, paper } from './textures.js';
import { cloth } from './props.js';
const { sin, cos, abs, max, min, PI, exp, atan2 } = Math,
  std = (color, roughness = 0.8, o = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...o }),
  cast = (g) => (g.traverse((o) => o.isMesh && (o.castShadow = o.receiveShadow = true)), g),
  lib = {},
  once = (k, f) => (lib[k] ||= f());

/* a sheet from a function of u and v */
const sheet = (n, m, f, su = 2, sv = su) => {
  const P = [],
    U = [],
    I = [];
  for (let j = 0; j <= m; j++)
    for (let i = 0; i <= n; i++) {
      P.push(...f(i / n, j / m));
      U.push((i / n) * su, (1 - j / m) * sv);
    }
  for (let j = 0; j < m; j++)
    for (let i = 0; i < n; i++) {
      const k = j * (n + 1) + i;
      I.push(k, k + n + 1, k + 1, k + 1, k + n + 1, k + n + 2);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  g.setIndex(I);
  g.computeVertexNormals();
  return g;
};

/* ---------- the charpai: turned legs, a frame, a net of rope. The bedding (futon() in props.js) lies on it ---------- */
export function charpai() {
  const b = new Bench(),
    X = 0.655,
    Z0 = -1.13,
    Z1 = 1.17,
    leg = [[0, 0], [0.024, 0.002], [0.034, 0.03], [0.022, 0.05], [0.036, 0.075], [0.04, 0.12], [0.034, 0.155], [0.024, 0.17], [0.036, 0.19], [0.03, 0.225], [0, 0.235]]; // prettier-ignore
  for (const s of [-1, 1]) {
    for (const z of [Z0, Z1]) b.turn(mats.woodDark, leg, s * X, 0, z, { k: 4, s: 22 });
    b.add(
      new THREE.CapsuleGeometry(0.026, Z1 - Z0 - 0.06, 6, 14),
      mats.wood,
      s * X,
      0.1,
      (Z0 + Z1) / 2,
      PI / 2,
    );
  }
  for (const z of [Z0, Z1])
    b.add(new THREE.CapsuleGeometry(0.024, X * 2 - 0.06, 6, 14), mats.wood, 0, 0.1, z, 0, 0, PI / 2);
  // rope, knotted over the frame
  for (let i = 0; i < 26; i++)
    for (const s of [-1, 1])
      b.ring(mats.jute, 0.03, 0.0065, s * X, 0.1, Z0 + 0.09 + i * 0.085, { rx: 0, s: 12, q: 5, ry: 0.2 * s });
  for (let i = 0; i < 14; i++)
    b.ring(mats.jute, 0.028, 0.0065, -0.55 + i * 0.085, 0.1, Z1, { rx: 0, ry: PI / 2 - 0.2, s: 12, q: 5 });
  for (let i = 0; i < 8; i++)
    b.tube(mats.jute, [[-0.56 + i * 0.16, 0.098, Z1], [-0.5 + i * 0.145, 0.085, Z1 - 0.09]], 0.006, 2, 5); // prettier-ignore
  return b.done();
}

/* ---------- the family shelf: carved wood, her photo, marigolds, two lamps. No god, only the dead of this house ---------- */
const flowers = (b, pts, s = 0.0145) => {
  const A = once('mari0', () => std(0xc46a10, 0.9)),
    B = once('mari1', () => std(0xb8420c, 0.9)),
    base = once('mariG', () => {
      const g = new THREE.SphereGeometry(1, 12, 9),
        p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const k = 1 + 0.2 * sin(atan2(p.getX(i), p.getZ(i)) * 6 + p.getY(i) * 9);
        p.setXYZ(i, p.getX(i) * k, p.getY(i) * 0.8, p.getZ(i) * k);
      }
      g.computeVertexNormals();
      return g;
    });
  pts.forEach(([x, y, z], i) => {
    const g = base.clone(),
      k = s * (0.85 + 0.3 * abs(sin(i * 7.3)));
    g.scale(k, k, k);
    b.add(g, i % 4 === 3 ? B : A, x, y, z, sin(i * 5) * 2, i * 1.3, cos(i * 3) * 2);
  });
};
export function familyShelf() {
  const b = new Bench(),
    w = mats.wood,
    k = mats.woodDark,
    red = mats.cloth(0);
  // the chest below, with a red cloth on it
  b.box(w, 1.3, 0.44, 0.5, 0, 0.25, 0, { r: 0.008 });
  b.box(k, 1.36, 0.05, 0.56, 0, 0.035, 0, { r: 0.012 });
  b.box(k, 1.36, 0.035, 0.56, 0, 0.478, 0, { r: 0.01 });
  for (const s of [-1, 0, 1]) {
    b.box(k, 0.36, 0.3, 0.012, s * 0.41, 0.245, 0.252, { r: 0.005 });
    b.box(w, 0.3, 0.24, 0.012, s * 0.41, 0.245, 0.259, { r: 0.005 });
    b.ring(mats.brass, 0.02, 0.003, s * 0.41, 0.27, 0.27, { rx: 0.2, s: 20, q: 6 });
  }
  const top = sheet(
    40,
    30,
    (u, v) => {
      const x = (u - 0.5) * 1.1,
        L = 0.84 * v,
        z = -0.2 + min(L, 0.485),
        d = max(0, L - 0.485);
      return [
        x,
        0.4985 - d + 0.0015 * sin(x * 30),
        z + (d > 0 ? 0.006 + 0.01 * d * sin(x * 24 + 1) + d * 0.02 : 0),
      ];
    },
    2.2,
    1.6,
  );
  b.add(top, red);
  b.add(sheet(40, 2, (u, v) => { const x = (u - 0.5) * 1.1; return [x, 0.152 - v * 0.018, 0.3 + 0.0035 * sin(x * 24 + 1)]; }, 1), mats.brass); // prettier-ignore
  // posts, a cusped arch, a small roof
  for (const s of [-1, 1]) {
    b.turn(k, [[0.034, 0], [0.036, 0.05], [0.022, 0.08], [0.034, 0.11], [0.024, 0.16], [0.028, 0.5], [0.024, 0.86], [0.036, 0.9], [0.024, 0.94], [0.036, 1.0], [0.036, 1.05]], s * 0.58, 0.495, 0.0, { k: 3, s: 20 }); // prettier-ignore
    b.turn(
      k,
      [
        [0.03, 0],
        [0.024, 0.5],
        [0.03, 1.05],
      ],
      s * 0.58,
      0.495,
      -0.2,
      { k: 2, s: 12 },
    );
    b.box(w, 0.02, 1.05, 0.24, s * 0.6, 1.02, -0.11, { r: 0.004 });
  }
  b.box(k, 1.2, 1.08, 0.014, 0, 1.03, -0.225, { r: 0 });
  {
    const S = new THREE.Shape(),
      H = new THREE.Path();
    S.moveTo(-0.58, 0.98);
    S.lineTo(0.58, 0.98);
    S.lineTo(0.58, 1.56);
    S.lineTo(-0.58, 1.56);
    S.closePath();
    H.moveTo(-0.53, 0.985);
    H.lineTo(-0.53, 1.1);
    const c = [[-0.44, 1.24], [-0.3, 1.36], [-0.14, 1.44], [0, 1.51], [0.14, 1.44], [0.3, 1.36], [0.44, 1.24], [0.53, 1.1]]; // prettier-ignore
    let [px, py] = [-0.53, 1.1];
    for (const [x, y] of c) {
      const mx = (px + x) / 2,
        my = (py + y) / 2;
      H.quadraticCurveTo(mx + (mx < 0 ? -0.035 : 0.035), my + 0.055, x, y);
      [px, py] = [x, y];
    }
    H.lineTo(0.53, 0.985);
    S.holes.push(H);
    b.add(new THREE.ExtrudeGeometry(S, { depth: 0.022, bevelSize: 0.005, bevelThickness: 0.005, bevelSegments: 2, curveSegments: 8 }), once('archW', () => { const m = w.clone(); return m; }), 0, 0, 0); // prettier-ignore
  }
  b.box(k, 1.32, 0.035, 0.36, 0, 1.575, -0.08, { r: 0.01 });
  b.box(w, 1.4, 0.03, 0.42, 0, 1.607, -0.07, { r: 0.01 });
  for (let i = 0; i < 9; i++) b.turn(mats.brass, [[0, 0], [0.012, 0], [0.006, 0.012], [0.014, 0.026], [0.004, 0.044], [0, 0.056]], -0.6 + i * 0.15, 1.62, 0.1, { k: 3, s: 12 }); // prettier-ignore
  // an inner step with small things on it
  b.box(k, 1.1, 0.03, 0.17, 0, 0.72, -0.13, { r: 0.006 });
  b.box(mats.brass, 1.1, 0.012, 0.006, 0, 0.72, -0.043, { r: 0.001 });
  const lota = (x, y, z, s) => b.turn(mats.brass, [[0, 0], [0.03, 0], [0.05, 0.03], [0.048, 0.055], [0.028, 0.074], [0.042, 0.09], [0.04, 0.09], [0.02, 0.07]].map((p) => p.map((q) => q * s)), x, y, z, { k: 4, s: 26 }); // prettier-ignore
  lota(-0.42, 0.735, -0.12, 1);
  lota(0.43, 0.735, -0.12, 0.8);
  lota(-0.3, 0.735, -0.13, 0.6);
  // plate with red powder and rice, a hand bell, a holder for incense
  b.turn(mats.brass, [[0, 0.002], [0.1, 0.002], [0.12, 0.014], [0.118, 0.016], [0.098, 0.006], [0, 0.006]], 0.02, 0.5, 0.12, { k: 0, s: 36 }); // prettier-ignore
  b.turn(once('kumkum', () => std(0x8a0f0c, 1)), [[0.028, 0], [0.018, 0.01], [0, 0.017]], -0.01, 0.506, 0.13, { k: 3, s: 16 }); // prettier-ignore
  b.turn(once('rice', () => std(0xc4b896, 0.9)), [[0.026, 0], [0.015, 0.008], [0, 0.013]], 0.062, 0.506, 0.105, { k: 3, s: 16 }); // prettier-ignore
  b.turn(mats.brass, [[0.033, 0], [0.03, 0.008], [0.022, 0.03], [0.012, 0.042], [0.005, 0.046], [0.007, 0.06], [0.004, 0.075], [0.009, 0.1], [0, 0.106]], -0.42, 0.5, 0.1, { k: 4, s: 24 }); // prettier-ignore
  b.turn(
    mats.brass,
    [
      [0, 0],
      [0.03, 0],
      [0.012, 0.012],
      [0.02, 0.03],
      [0, 0.034],
    ],
    0.42,
    0.5,
    0.1,
    { k: 3, s: 20 },
  );
  for (let i = 0; i < 3; i++) b.cyl(once('agar', () => std(0x2c1c12, 1)), 0.0014, 0.0014, 0.2, 0.42 + (i - 1) * 0.016, 0.62, 0.1, { rz: -(i - 1) * 0.16, s: 5 }); // prettier-ignore
  // the frame of the photo leans at the back
  for (const s of [-1, 1]) {
    b.box(k, 0.028, 0.324, 0.024, s * 0.114, 1.13, -0.066, { r: 0.006 });
    b.box(k, 0.256, 0.028, 0.024, 0, 1.13 + s * 0.146, -0.066, { r: 0.006 });
    b.box(mats.brass, 0.004, 0.268, 0.006, s * 0.0985, 1.13, -0.053, { r: 0.001 });
  }
  b.box(k, 0.24, 0.3, 0.012, 0, 1.13, -0.076, { r: 0 });
  b.box(k, 0.36, 0.25, 0.12, 0, 0.85, -0.14, { r: 0.008 });
  // garland: over the corners and down both sides, a deep loop below
  const G = [];
  for (let i = 0; i <= 44; i++) {
    const t = i / 44,
      a = (t - 0.5) * 2,
      x = 0.145 * (abs(a) < 0.5 ? a * 2 : Math.sign(a) * (1 - (abs(a) - 0.5) * 0.12));
    G.push([x, abs(a) < 0.5 ? 1.0 - 0.09 * cos(a * PI) - 0.03 + 0.02 : 1.0 + (abs(a) - 0.5) * 0.6, -0.034]);
  }
  for (let i = 0; i <= 12; i++) G.push([-0.13 + (i / 12) * 0.26, 1.298 + 0.012 * sin((i / 12) * PI), -0.05]);
  flowers(b, G);
  // one along the arch, dried
  const D = [];
  for (let i = 0; i <= 56; i++) {
    const x = -0.52 + (i / 56) * 1.04,
      t = ((i / 56) * 3) % 1;
    D.push([x, 1.545 - 0.075 * sin(t * PI), 0.036]);
  }
  flowers(b, D, 0.0125);
  // fallen heads
  flowers(b, [...Array(9)].map((_, i) => [-0.3 + ((i * 0.37) % 1) * 0.62, 0.508, 0.03 + ((i * 0.61) % 1) * 0.2]), 0.012); // prettier-ignore
  // stands for the two lamps
  for (const s of [-1, 1]) b.turn(mats.brass, [[0, 0], [0.034, 0], [0.03, 0.008], [0.009, 0.018], [0.008, 0.05], [0.014, 0.056], [0.008, 0.064], [0.03, 0.088], [0.034, 0.098], [0, 0.092]], s * 0.28, 0.5, 0.101, { k: 3, s: 22 }); // prettier-ignore
  const g = b.done();
  return g;
}

/* ---------- the hearth: a stove of mud, black from sixty years of smoke ---------- */
export const mud = () =>
  once('mud', () => {
    const map = paper((c, w, h) => {
      const d = c.createImageData(w, h);
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
          const a = noise((x / w) * 6, (y / h) * 6, 6, 6),
            q = noise((x / w) * 40, (y / h) * 40, 40, 40),
            s = noise((x / w) * 90, (y / h) * 12, 90, 12),
            t = 0.62 + a * 0.35 + (q - 0.5) * 0.2 + (s - 0.5) * 0.12;
          d.data.set([128 * t, 92 * t, 62 * t, 255], (y * w + x) * 4);
        }
      c.putImageData(d, 0, 0);
    });
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    return std(0xffffff, 0.97, { map, bumpMap: map, bumpScale: 1.5 });
  });
export function chulha() {
  const b = new Bench(),
    S = new THREE.Shape();
  // seen from the front: a block with a mouth
  S.moveTo(-0.27, 0);
  S.lineTo(-0.12, 0);
  S.lineTo(-0.12, 0.1);
  S.quadraticCurveTo(-0.1, 0.165, 0, 0.17);
  S.quadraticCurveTo(0.1, 0.165, 0.12, 0.1);
  S.lineTo(0.12, 0);
  S.lineTo(0.27, 0);
  S.quadraticCurveTo(0.285, 0.12, 0.25, 0.2);
  S.quadraticCurveTo(0.2, 0.236, 0, 0.23);
  S.quadraticCurveTo(-0.2, 0.236, -0.25, 0.2);
  S.quadraticCurveTo(-0.285, 0.12, -0.27, 0);
  const g = new THREE.ExtrudeGeometry(S, { depth: 0.34, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 3, curveSegments: 10 }), // prettier-ignore
    p = g.attributes.position;
  g.deleteAttribute('normal');
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i),
      n = (noise(x * 9 + 20, y * 9 + z * 7 + 20) - 0.5) * 0.02;
    p.setXYZ(i, x + n, max(0, y + n * 0.6), z - 0.17 + n);
  }
  g.computeVertexNormals();
  b.add(g, mud());
  const soot = once('soot', () => std(0x090706, 1));
  b.box(soot, 0.235, 0.16, 0.02, 0, 0.082, -0.1, { r: 0 });
  b.box(soot, 0.235, 0.006, 0.36, 0, 0.004, 0.02, { r: 0 });
  // three knobs carry the pot
  for (let i = 0; i < 3; i++) b.add(new THREE.SphereGeometry(0.028, 12, 9), mud(), sin(i * 2.09) * 0.1, 0.236, cos(i * 2.09) * 0.1); // prettier-ignore
  // ash, and wood that did not burn to the end
  b.turn(once('ash', () => std(0x6e6a64, 1)), [[0.1, 0], [0.06, 0.014], [0, 0.02]], 0, 0.004, 0.06, { k: 3, s: 20 }); // prettier-ignore
  for (let i = 0; i < 4; i++) b.cyl(i % 2 ? mats.woodDark : soot, 0.013 + (i % 3) * 0.003, 0.016, 0.34, -0.06 + i * 0.04, 0.03 + (i % 2) * 0.022, 0.16, { rx: PI / 2 + 0.03, ry: 0, rz: 0.1 * (i - 1.5), s: 9 }); // prettier-ignore
  // the black pot on it
  b.turn(once('potB', () => std(0x141210, 0.6, { metalness: 0.5 })), [[0, 0], [0.09, 0.004], [0.142, 0.05], [0.142, 0.1], [0.118, 0.135], [0.135, 0.15], [0.13, 0.153], [0.108, 0.135], [0.13, 0.1], [0.12, 0.05], [0, 0.02]], 0, 0.258, 0, { k: 4, s: 36 }); // prettier-ignore
  b.turn(mats.bare, [[0.133, 0], [0.12, 0.008], [0.05, 0.02], [0.014, 0.022], [0.016, 0.036], [0, 0.038]], 0, 0.41, 0, { k: 3, s: 32 }); // prettier-ignore
  return b.done();
}
// pots, plates and ladles; all of it merged. n decides which
const POT = {
  patila: [[0, 0.002], [0.09, 0.002], [0.11, 0.016], [0.112, 0.12], [0.128, 0.128], [0.126, 0.132], [0.106, 0.124], [0.104, 0.018], [0, 0.01]], // prettier-ignore
  gagar: [[0, 0.002], [0.05, 0], [0.1, 0.05], [0.115, 0.11], [0.09, 0.17], [0.045, 0.2], [0.04, 0.225], [0.064, 0.245], [0.061, 0.247], [0.036, 0.225]], // prettier-ignore
  katori: [
    [0, 0.002],
    [0.032, 0.002],
    [0.05, 0.03],
    [0.052, 0.045],
    [0.05, 0.045],
    [0.03, 0.007],
    [0, 0.007],
  ],
  glass: [
    [0, 0.002],
    [0.026, 0.002],
    [0.034, 0.1],
    [0.036, 0.102],
    [0.032, 0.1],
    [0.024, 0.008],
    [0, 0.008],
  ],
  thali: [
    [0, 0.002],
    [0.12, 0.002],
    [0.13, 0.022],
    [0.134, 0.023],
    [0.123, 0.006],
    [0, 0.006],
  ],
};
export const pot = (b, kind, m, x, y, z, s = 1, o = {}) =>
  b.turn(
    m,
    POT[kind].map((p) => p.map((q) => q * s)),
    x,
    y,
    z,
    { k: kind === 'gagar' ? 4 : 0, s: 32, ...o },
  );
export function ladle(b, m, x, y, z, l = 0.3) {
  b.add(new THREE.BoxGeometry(0.013, l, 0.003), m, x, y - l / 2, z);
  b.add(new THREE.SphereGeometry(0.036, 18, 10, 0, 7, PI / 2, PI / 2), m, x, y - l + 0.004, z + 0.03);
  b.ring(m, 0.01, 0.002, x, y + 0.01, z, { rx: 0, s: 14, q: 5 });
}
export function grindstone() {
  const b = new Bench(),
    st = once('sil', () => std(0x4c4b48, 0.9, { map: mud().map }));
  const g = new THREE.BoxGeometry(0.24, 0.055, 0.42, 10, 2, 16),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) / 0.12,
      z = p.getZ(i) / 0.21,
      k = 1 - 0.12 * z ** 4,
      dip = p.getY(i) > 0 ? 0.014 * exp(-(x * x) * 2) * (1 - z * z) : 0;
    p.setXYZ(i, p.getX(i) * k, p.getY(i) + 0.028 - dip, p.getZ(i) * (1 - 0.05 * x * x));
  }
  g.computeVertexNormals();
  b.add(g, st);
  b.add(new THREE.CapsuleGeometry(0.031, 0.18, 8, 18), st, 0, 0.076, 0.04, 0, 0.12, PI / 2);
  return b.done();
}

/* ---------- saris over a stand of wood ---------- */
export function sariStand(w = 1.5) {
  const b = new Bench();
  for (const s of [-1, 1]) {
    b.turn(mats.woodDark, [[0.024, 0], [0.026, 0.3], [0.02, 0.33], [0.027, 0.37], [0.021, 0.8], [0.026, 1.4], [0.018, 1.45], [0.03, 1.5], [0.03, 1.62], [0, 1.66]], (s * w) / 2, 0, 0, { k: 3, s: 16 }); // prettier-ignore
    b.box(mats.woodDark, 0.05, 0.05, 0.36, (s * w) / 2, 0.025, 0, { r: 0.012 });
  }
  b.cyl(mats.wood, 0.017, 0.017, w, 0, 1.56, 0, { rz: PI / 2, s: 14 });
  b.box(mats.woodDark, w, 0.04, 0.025, 0, 0.17, 0, { r: 0.008 });
  // three cloths, each folded over the bar, front longer than back or the other way
  [
    [-0.5, 0.48, 1.36, 0.9, 5],
    [-0.02, 0.56, 1.1, 1.38, 0],
    [0.5, 0.5, 1.4, 1.0, 1],
  ].forEach(([x0, wd, f, r, c], q) => {
    b.add(
      sheet(
        40,
        44,
        (u, v) => {
          const L = v * (f + r) - r, // from the back hem over the bar to the front hem
            s = Math.sign(L),
            d = abs(L),
            X = (u - 0.5) * wd * (1 + 0.05 * sin(q + d * 2)),
            open = min(1, d * 2.2),
            z = s * (0.021 + 0.03 * open * (0.6 + 0.4 * sin(q * 2)) + (q === 1 ? 0.012 : 0)),
            y = 1.578 - max(0, d - 0.02),
            fold = open * (0.02 * sin(X * 34 + q + d * 0.8) + 0.011 * sin(X * 71 + q * 3));
          return [x0 + X, y + 0.012 * sin(X * 9 + q) * open, z + fold];
        },
        2,
        4,
      ),
      mats.cloth(c),
    );
  });
  return b.done();
}

/* ---------- kathputli: a carved head, a painted stare, arms of rag, a skirt and nothing under it ---------- */
const paint = (k) =>
  once('face' + k, () =>
    paper(
      (c, w, h) => {
        const skin = ['#9c5a34', '#8a4a2a', '#a8683c', '#7d4326'][k % 4],
          man = k % 2;
        c.fillStyle = skin;
        c.fillRect(0, 0, w, h);
        // hair at the back
        c.fillStyle = '#0d0a09';
        c.fillRect(w * 0.46, 0, w * 0.54, h * 0.75);
        c.fillRect(0, 0, w * 0.04, h * 0.75);
        c.fillRect(0, 0, w, h * (man ? 0.2 : 0.27));
        const X = w * 0.25,
          Y = h * 0.47;
        for (const s of [-1, 1]) {
          // the eyes are much too big, and they never close
          const x = X + s * w * 0.055;
          c.save();
          c.translate(x, Y);
          c.rotate(s * -0.1);
          c.fillStyle = '#0a0807';
          c.beginPath();
          c.moveTo(-s * 21, 5);
          c.quadraticCurveTo(-s * 2, -21, s * 33, -4);
          c.quadraticCurveTo(0, 19, -s * 21, 5);
          c.fill();
          c.fillStyle = '#d9cdb2';
          c.beginPath();
          c.moveTo(-s * 16, 3);
          c.quadraticCurveTo(-s * 2, -15, s * 20, -3);
          c.quadraticCurveTo(0, 13, -s * 16, 3);
          c.fill();
          c.fillStyle = '#0a0807';
          c.beginPath();
          c.arc(0, -1.5, 7.6, 0, 7);
          c.fill();
          c.restore();
          c.strokeStyle = '#0a0807';
          c.lineWidth = 6;
          c.beginPath();
          c.moveTo(x - s * 19, Y - 22);
          c.quadraticCurveTo(x + s * 4, Y - 38, x + s * 31, Y - 20);
          c.stroke();
        }
        c.fillStyle = '#7c1510';
        if (man) {
          c.beginPath();
          c.ellipse(X, h * 0.705, 13, 4.5, 0, 0, 7);
          c.fill();
          c.strokeStyle = '#0a0807';
          c.lineWidth = 7;
          for (const s of [-1, 1]) {
            c.beginPath();
            c.moveTo(X + s * 2, h * 0.655);
            c.quadraticCurveTo(X + s * 20, h * 0.63, X + s * 37, h * 0.675);
            c.stroke();
          }
          c.fillStyle = '#b8371c';
          c.fillRect(X - 3, Y - 52, 6, 28);
        } else {
          c.beginPath();
          c.moveTo(X - 18, h * 0.7);
          c.quadraticCurveTo(X - 6, h * 0.675, X, h * 0.688);
          c.quadraticCurveTo(X + 6, h * 0.675, X + 18, h * 0.7);
          c.quadraticCurveTo(X, h * 0.76, X - 18, h * 0.7);
          c.fill();
          c.beginPath();
          c.arc(X, Y - 32, 6, 0, 7);
          c.fill();
          c.fillStyle = '#c89a3a';
          for (let i = 0; i < 9; i++) c.fillRect(X - 42 + i * 10.5, h * 0.262, 5, 9);
        }
        // the paint has come off in flakes; the wood is grey under it
        for (let i = 0; i < 95; i++) {
          const x = (i * 97.3 + k * 41) % (w * 0.5),
            y = (i * 61.7 + k * 23) % h,
            r = 1 + ((i * 13) % 7) * 0.9;
          c.fillStyle = i % 3 ? '#5a4634aa' : '#1c120caa';
          c.beginPath();
          c.ellipse(x, y, r * 1.6, r, i, 0, 7);
          c.fill();
        }
        c.strokeStyle = '#1c120c';
        c.lineWidth = 1.6;
        for (let i = 0; i < 2; i++) {
          let x = X - 40 + i * 62 + k * 5,
            y = h * 0.2;
          c.beginPath();
          c.moveTo(x, y);
          for (let j = 0; j < 9; j++) c.lineTo((x += sin(j * 5 + k + i) * 7), (y += 17));
          c.stroke();
        }
      },
      512,
      256,
    ),
  );
const face = () =>
  once('faceG', () => {
    const g = new THREE.SphereGeometry(1, 48, 40),
      p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        y = p.getY(i),
        z = p.getZ(i),
        f = max(0, z),
        nose =
          0.5 * exp(-((x / 0.15) ** 2) - ((y + 0.12) / 0.2) ** 2) +
          0.16 * exp(-((x / 0.1) ** 2) - ((y - 0.12) / 0.24) ** 2),
        brow = 0.09 * exp(-(((y - 0.3) / 0.1) ** 2) - (x / 0.5) ** 2),
        eye = -0.11 * exp(-(((abs(x) - 0.33) / 0.19) ** 2) - ((y - 0.08) / 0.12) ** 2),
        lip = 0.1 * exp(-((x / 0.2) ** 2) - ((y + 0.46) / 0.07) ** 2),
        chin = 0.12 * exp(-((x / 0.22) ** 2) - ((y + 0.72) / 0.14) ** 2),
        k = y < 0 ? 1 - 0.3 * y * y : 1;
      p.setXYZ(i, x * 0.046 * k, y * 0.064, z * 0.047 * (y < 0 ? 1 - 0.12 * y * y : 1) + f * (nose + brow + eye + lip + chin) * 0.043); // prettier-ignore
    }
    g.computeVertexNormals();
    return g;
  });
const stringM = () =>
  once(
    'stringM',
    () => new THREE.MeshStandardMaterial({ color: 0x8a8272, roughness: 1, emissive: 0x15130f }),
  );
// g.children: [body, head]. The feet are at 0, the neck at 0.39; the strings end at `up` above the floor (own size)
export function puppet(k, up = 2.4) {
  const g = new THREE.Group(),
    b = new Bench(),
    H = new Bench(),
    man = k % 2,
    c1 = mats.cloth(k * 5 + 1),
    c2 = mats.cloth(k * 3 + 2),
    wood = once('pw' + (k % 4), () => std([0x9c5a34, 0x8a4a2a, 0xa8683c, 0x7d4326][k % 4], 0.6)),
    N = 14;
  // the skirt hangs, and there are no legs
  const skirt = sheet(
    112,
    16,
    (u, v) => {
      const a = u * PI * 2,
        r = 0.032 + (man ? 0.062 : 0.085) * v ** 0.8,
        f = 1 + 0.2 * v * sin(a * N + k) + 0.08 * sin(a * 3 + k * 2) * v;
      return [sin(a) * r * f, 0.27 - 0.268 * v + 0.007 * sin(a * 5 + k) * v, cos(a) * r * f * 0.85];
    },
    4,
    1.1,
  );
  b.add(skirt, c1);
  b.add(sheet(112, 1, (u, v) => { const a = u * PI * 2, r = 0.032 + (man ? 0.062 : 0.085), f = 1.012 + 0.2 * sin(a * N + k) + 0.08 * sin(a * 3 + k * 2); return [sin(a) * r * f, 0.02 - 0.014 * v + 0.007 * sin(a * 5 + k), cos(a) * r * f * 0.85]; }), mats.brass); // prettier-ignore
  b.turn(c2, [[0.031, 0.26], [0.036, 0.29], [0.044, 0.325], [0.045, 0.35], [0.03, 0.372], [0.014, 0.38], [0.013, 0.4]], 0, 0, 0, { k: 4, s: 22 }); // prettier-ignore
  b.ring(mats.brass, 0.034, 0.004, 0, 0.268, 0, { s: 26, q: 6 });
  const hand = [];
  for (const s of [-1, 1]) {
    // arms of rag: they lift where the string holds them
    const q = 0.5 + 0.5 * sin(k * 7 + s * 2),
      e = [s * (0.085 + 0.02 * q), 0.285 + 0.03 * q, 0.03],
      w = [s * (0.1 + 0.015 * q), 0.235 + 0.11 * q, 0.075];
    b.tube(c2, [[s * 0.038, 0.35, 0], [s * 0.062, 0.325, 0.008], e, w], 0.0125, 16, 9);
    b.ring(mats.brass, 0.013, 0.003, ...w, { rx: 0.4, ry: s * 0.4, s: 14, q: 5 });
    b.add(new THREE.SphereGeometry(0.012, 12, 9).scale(0.8, 1.7, 0.6), wood, w[0] + s * 0.005, w[1] - 0.004, w[2] + 0.015, 0.9, 0, -s * 0.3); // prettier-ignore
    b.add(new THREE.SphereGeometry(0.0045, 8, 6).scale(1, 2, 1), wood, w[0] - s * 0.007, w[1] + 0.006, w[2] + 0.013); // prettier-ignore
    hand.push([w[0], w[1] + 0.012, w[2]]);
  }
  // beads
  for (let i = 0; i < 13; i++) {
    const a = -1.35 + (i / 12) * 2.7;
    b.add(new THREE.SphereGeometry(0.0052, 8, 6), mats.brass, sin(a) * 0.034, 0.362 - 0.03 * cos(a) ** 2, 0.012 + cos(a) * 0.036); // prettier-ignore
  }
  // the strings go up into the dark
  const str = (p, x1, z1) => {
    const A = new THREE.Vector3(...p),
      B = new THREE.Vector3(x1, up, z1),
      L = A.distanceTo(B),
      q = new THREE.CylinderGeometry(0.0011, 0.0011, L, 4, 1, true);
    q.translate(0, L / 2, 0);
    q.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize())); // prettier-ignore
    b.add(q, stringM(), ...p);
  };
  str(hand[0], -0.03, 0.03);
  str(hand[1], 0.03, 0.03);
  str([0, 0.36, -0.04], 0, -0.04);
  const body = b.done();
  // the head is a thing of its own, so that it can turn
  const fm = once('faceM' + (k % 8), () => std(0xffffff, 0.42, { map: paint(k % 8) }));
  H.add(face().clone(), fm, 0, 0.062, 0);
  if (man) {
    // turban
    const pts = [];
    for (let i = 0; i <= 90; i++) {
      const t = i / 90,
        a = t * PI * 2 * 4.2;
      pts.push([
        cos(a) * (0.05 - 0.022 * t),
        0.092 + 0.042 * t + 0.007 * sin(a + 1),
        sin(a) * (0.05 - 0.02 * t) - 0.004,
      ]);
    }
    H.tube(c2, pts, 0.0125, 150, 8);
    H.tube(c2, [[-0.02, 0.1, -0.05], [-0.03, 0.07, -0.062], [-0.028, 0.02, -0.06], [-0.034, -0.03, -0.058]], 0.009, 14, 6); // prettier-ignore
    H.add(new THREE.SphereGeometry(0.0085, 10, 8), mats.brass, 0, 0.112, 0.056);
  } else {
    // a veil over the back of the head
    H.add(
      sheet(
        30,
        24,
        (u, v) => {
          const a = (u - 0.5) * 3.9,
            t = v * 1.35;
          if (t < 0.5) {
            const e = (t / 0.5) * 1.5;
            return [sin(a) * sin(e) * 0.056, 0.066 + 0.071 * cos(e), -0.006 - cos(a) * sin(e) * 0.056];
          }
          const d = t - 0.5;
          return [sin(a) * (0.056 + d * 0.022 + 0.004 * sin(a * 7) * d), 0.071 - d * 0.18, -0.006 - cos(a) * (0.056 + d * 0.012) - d * 0.006]; // prettier-ignore
        },
        2,
        1.2,
      ),
      c2,
    );
    H.ring(mats.brass, 0.0085, 0.0011, 0.012, 0.042, 0.062, { rx: 0, ry: 0.5, s: 18, q: 5 });
    for (const s of [-1, 1]) H.add(new THREE.SphereGeometry(0.006, 9, 7).scale(1, 1.6, 1), mats.brass, s * 0.046, 0.034, 0.01); // prettier-ignore
  }
  const head = H.done();
  head.position.set(0, 0.388, 0);
  g.add(body, head);
  cast(g);
  g.traverse(
    (o) => o.material && (o.material === mats.brass || o.material === stringM()) && (o.castShadow = false),
  );
  return { g, head };
}
/* an old printed cloth on the wall behind them, torn at the hem */
export function backdrop(w, h) {
  const m = std(0x8a7468, 0.95, { map: cloth('#5a1418', '#b5823a', 'buti'), side: 2 }),
    g = sheet(
      90,
      26,
      (u, v) => {
        const x = (u - 0.5) * w,
          tear = v > 0.9 ? 0.035 * noise(u * 60 + 5, 7) * (v - 0.9) * 10 : 0;
        return [x, -v * h + 0.035 * abs(sin(u * PI * 7)) * (v - 1) + tear, 0.03 + 0.028 * sin(x * 13) * (0.3 + v) + 0.012 * sin(x * 31 + 2) * v]; // prettier-ignore
      },
      w * 1.6,
      h * 1.6,
    ),
    o = new THREE.Mesh(g, m);
  o.receiveShadow = true;
  return o;
}

/* ---------- the cupboard you can hide in: slats in front, carving above ---------- */
export function slatCupboard() {
  const b = new Bench(),
    w = mats.wood,
    k = mats.woodDark;
  b.box(w, 0.86, 0.04, 0.44, 0, 1.29, 0, { r: 0.006 });
  b.box(k, 0.94, 0.03, 0.5, 0, 1.325, 0.005, { r: 0.01 });
  b.box(w, 0.86, 0.06, 0.44, 0, 0.05, 0, { r: 0.01 });
  b.add(
    relief(0.86, 0.09, 0.013, (x, y) => vine(x, y, 11), 80, 10),
    w,
    0,
    1.385,
    0.2,
  );
  b.box(w, 0.86, 0.09, 0.016, 0, 1.385, 0.192, { r: 0.003 });
  for (const s of [-1, 1]) {
    b.box(w, 0.035, 1.24, 0.42, s * 0.41, 0.66, -0.01, { r: 0.004 });
    b.turn(k, [[0.022, 0.08], [0.024, 0.14], [0.016, 0.17], [0.022, 0.21], [0.018, 0.6], [0.024, 0.66], [0.018, 0.72], [0.022, 1.12], [0.016, 1.16], [0.024, 1.2], [0.024, 1.27]], s * 0.415, 0, 0.205, { k: 2, s: 14 }); // prettier-ignore
    for (const z of [-1, 1]) b.turn(k, [[0, 0], [0.02, 0.001], [0.028, 0.014], [0.018, 0.03]], s * 0.39, 0, z * 0.18, { k: 2, s: 12 }); // prettier-ignore
    for (const q of [-0.172, 0.172]) b.box(w, 0.04, 1.2, 0.03, s * 0.2 + q, 0.67, 0.205, { r: 0.005 });
    for (const y of [0.09, 1.25]) b.box(w, 0.32, 0.045, 0.03, s * 0.2, y, 0.205, { r: 0.005 });
    for (let i = 0; i < 12; i++)
      b.box(w, 0.31, 0.055, 0.009, s * 0.2, 0.155 + i * 0.094, 0.203, { rx: 0.5, r: 0.002 });
    b.ring(mats.brass, 0.018, 0.003, s * 0.03, 0.66, 0.228, { rx: 0.2, s: 18, q: 6 });
  }
  b.box(k, 0.82, 1.24, 0.02, 0, 0.66, -0.205, { r: 0 });
  b.box(mats.dark, 0.76, 1.18, 0.008, 0, 0.67, 0.165, { r: 0 });
  return b.done();
}
/* a leaf of the cupboard in the wall: it hangs on its outer edge. s -1 left, 1 right */
export function wallLeaf(s, w, h) {
  const b = new Bench(),
    X = (-s * w) / 2,
    m = mats.wood;
  b.box(m, w - 0.006, h, 0.026, X, 0, 0, { r: 0.004 });
  for (const q of [-1, 1]) {
    b.box(m, 0.07, h, 0.04, X + q * (w / 2 - 0.04), 0, 0.002, { r: 0.008 });
    b.box(m, w - 0.14, 0.07, 0.038, X, q * (h / 2 - 0.036), 0.002, { r: 0.008 });
  }
  b.box(m, w - 0.14, 0.07, 0.038, X, -0.12, 0.002, { r: 0.008 });
  b.add(relief(w - 0.14, h * 0.5, 0.02, lotus, 40, 60), mats.woodDark, X, h * 0.18, 0.012);
  b.add(
    relief(w - 0.14, h * 0.34, 0.02, (x, y) => lotus(y, x, 1.4), 40, 40),
    mats.woodDark,
    X,
    -h * 0.275,
    0.012,
  );
  b.cyl(mats.brass, 0.02, 0.024, 0.01, -s * (w - 0.045), -0.1, 0.026, { rx: PI / 2 });
  b.ring(mats.brass, 0.028, 0.004, -s * (w - 0.045), -0.126, 0.036, { rx: 0.2, s: 22, q: 7 });
  return b.done();
}
