// The parts of an old hill haveli: carved double doors with an iron chain, stone lattice (jaali), barred windows with thin cloth,
// wooden pillars, wall niches, hurricane lanterns, dhurries, and what stands in the courtyard.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { paper } from './textures.js';
const { sin, cos, PI, min, max, abs, round } = Math,
  V2 = (x, y) => new THREE.Vector2(x, y);

// a box with its grain along the longest side, measured in metres
export function plank(w, h, d, x = 0, y = 0, z = 0, S = 1.8) {
  const g = new THREE.BoxGeometry(w, h, d),
    p = g.attributes.position,
    n = g.attributes.normal,
    u = g.attributes.uv,
    o = (x * 3.7 + y * 5.3 + z * 1.9) % 1,
    ax = h >= max(w, d) ? 1 : w >= d ? 0 : 2;
  for (let i = 0; i < p.count; i++) {
    const P = [p.getX(i), p.getY(i), p.getZ(i)],
      N = [n.getX(i), n.getY(i), n.getZ(i)],
      rest = [0, 1, 2].filter((k) => k !== ax && abs(N[k]) < 0.5);
    abs(N[ax]) > 0.5
      ? u.setXY(i, P[(ax + 1) % 3] / S + o, P[(ax + 2) % 3] / S + o)
      : u.setXY(i, P[ax] / S + o, P[rest[0]] / S + o + 0.1);
  }
  return g.translate(x, y, z);
}
export const merge = (L) =>
  mergeGeometries(
    L.map((g) => {
      const q = g.index ? g.toNonIndexed() : g;
      for (const a of Object.keys(q.attributes)) if (!/^(position|normal|uv)$/.test(a)) q.deleteAttribute(a);
      return q;
    }),
  );

/* pierced lattice: staggered four-leaved holes in a thin slab, x and y centred on 0 */
const jaalis = {};
export function jaali(w, h, d = 0.024) {
  const key = [w, h, d].map((v) => v.toFixed(3)).join();
  if (jaalis[key]) return jaalis[key];
  const s = new THREE.Shape(),
    a = w / 2,
    b = h / 2;
  s.moveTo(-a, -b).lineTo(a, -b).lineTo(a, b).lineTo(-a, b).closePath();
  const nx = max(2, round((w - 0.03) / 0.125)),
    p = (w - 0.03) / nx,
    ny = max(2, round((h - 0.03) / (p * 0.52))),
    q = (h - 0.03) / ny;
  for (let j = 0; j < ny; j++)
    for (let i = 0; i < nx - (j & 1); i++) {
      const c = new THREE.Path(),
        x = -a + 0.015 + p * (i + 0.5 + (j & 1) * 0.5),
        y = -b + 0.015 + q * (j + 0.5);
      if (j === 0 || j === ny - 1) continue;
      for (let k = 0; k <= 12; k++) {
        const t = (-k / 12) * PI * 2,
          r = p * 0.36 * (1 + 0.24 * cos(4 * t));
        c[k ? 'lineTo' : 'moveTo'](x + cos(t) * r, y + sin(t) * r);
      }
      s.holes.push(c);
    }
  return (jaalis[key] = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }).translate(
    0,
    0,
    -d / 2,
  ));
}

/* thin old cotton with a printed border: the moon and every shape behind it come through */
export const clothT = () =>
  paper(
    (c, w, h) => {
      const g = c.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, '#8b93a0');
      g.addColorStop(0.7, '#a9aca9');
      g.addColorStop(1, '#8a7f6c');
      c.fillStyle = g;
      c.fillRect(0, 0, w, h);
      for (let x = 0; x < w; x++) {
        const k = sin(x * 0.11 + sin(x * 0.031) * 3) * 0.5 + sin(x * 0.043) * 0.5;
        c.fillStyle = k > 0 ? `rgba(255,255,255,${k * 0.12})` : `rgba(12,20,38,${-k * 0.34})`;
        c.fillRect(x, 0, 1, h);
      }
      c.globalAlpha = 0.16;
      c.fillStyle = '#26334a';
      for (let y = 0; y < h; y += 2) c.fillRect(0, y, w, 1);
      // block print: small butis, a border at the hem
      c.globalAlpha = 0.3;
      c.fillStyle = '#4a2430';
      const buti = (x, y, s) => {
        for (let i = 0; i < 5; i++) {
          const a = i * 1.2566 - 1.57;
          c.beginPath();
          c.ellipse(x + cos(a) * s * 0.5, y + sin(a) * s * 0.5, s * 0.42, s * 0.2, a, 0, 7);
          c.fill();
        }
        c.fillRect(x - 1, y + s * 0.6, 2, s * 0.9);
      };
      for (let j = 0; j < 9; j++)
        for (let i = 0; i < 6; i++) buti(((i + (j % 2) * 0.5 + 0.25) * w) / 6, 30 + j * 46, 9);
      c.fillRect(0, h - 62, w, 5);
      c.fillRect(0, h - 16, w, 7);
      for (let i = 0; i < 11; i++) buti((i + 0.5) * (w / 11), h - 40, 11);
      // damp and years
      for (let i = 0; i < 26; i++) {
        const x = (i * 97.3) % w,
          y = h - ((i * 61.7) % (h * 0.5)) * ((i % 3) / 2 + 0.2),
          r = 14 + ((i * 31) % 50),
          q = c.createRadialGradient(x, y, r * 0.4, x, y, r);
        q.addColorStop(0, '#4a3a2433');
        q.addColorStop(0.85, '#3a2c1a4c');
        q.addColorStop(1, '#3a2c1a00');
        c.globalAlpha = 0.6;
        c.fillStyle = q;
        c.fillRect(x - r, y - r, 2 * r, 2 * r);
      }
    },
    256,
    512,
  );
export function drape(w, h, folds = 5, deep = 0.011) {
  const g = new THREE.PlaneGeometry(w, h, 40, 6),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) / w,
      y = p.getY(i) / h;
    p.setZ(i, sin(x * folds * 2 * PI + sin(y * 4 + x * 9) * 0.5) * deep * (0.7 - y * 0.6));
  }
  g.computeVertexNormals();
  return g;
}

/* one leaf of a door. The hinge is at x = 0, the leaf reaches to x = w, y is centred on 0 */
const leaves = {};
export function doorLeaf(m, w, h, { lattice, chain } = {}) {
  const key = [w.toFixed(3), h.toFixed(3), !!lattice, !!chain].join();
  let P = leaves[key];
  if (!P) {
    const wood = [],
      carved = [],
      iron = [],
      T = 0.05,
      st = 0.075,
      at = lattice ? [0, 0.235, 0.96, 1] : [0, 0.3, 0.64, 1],
      Y = (k) => -h / 2 + 0.05 + (h - 0.1) * k;
    wood.push(plank(st, h, T, st / 2 + 0.004, 0, 0), plank(st, h, T, w - st / 2 - 0.004, 0, 0));
    for (const k of at) wood.push(plank(w - 0.01, k % 1 ? 0.085 : 0.1, T - 0.004, w / 2, Y(k), 0));
    for (let i = 0; i < 3; i++) {
      const y0 = Y(at[i]) + 0.04,
        y1 = Y(at[i + 1]) - 0.04,
        pw = w - 2 * st + 0.01;
      if (y1 - y0 < 0.05) continue;
      if (lattice && i === 1)
        wood.push(
          jaali(pw, y1 - y0 + 0.02)
            .clone()
            .translate(w / 2, (y0 + y1) / 2, 0),
        );
      else carved.push(new THREE.BoxGeometry(pw, y1 - y0, 0.03).translate(w / 2, (y0 + y1) / 2, 0));
    }
    // straps, studs, a ring to pull
    for (const s of [-1, 1]) {
      const z = s * (T / 2 + 0.001);
      for (const k of [at[1], at[2]]) {
        iron.push(new THREE.BoxGeometry(w * 0.62, 0.032, 0.006).translate(w * 0.31, Y(k), z));
        for (let i = 0; i < 6; i++)
          iron.push(
            new THREE.SphereGeometry(0.013, 8, 5, 0, 2 * PI, 0, PI / 2)
              .rotateX((s * PI) / 2)
              .translate(w * (0.09 + i * 0.163), Y(k), z + s * 0.002),
          );
      }
      iron.push(
        new THREE.TorusGeometry(0.038, 0.006, 6, 20)
          .rotateX(s * 0.16)
          .translate(w - 0.045, -0.09, z + s * 0.012),
        new THREE.CylinderGeometry(0.022, 0.026, 0.012, 12).rotateX(PI / 2).translate(w - 0.045, -0.05, z),
      );
    }
    if (chain)
      // the saankal: it is hooked over the lintel, or it hangs down and swings
      for (const s of [-1, 1])
        for (let i = 0; i < 8; i++)
          iron.push(
            new THREE.TorusGeometry(0.017, 0.0045, 5, 12)
              .scale(1, 1.6, 1)
              .rotateY(i & 1 ? PI / 2 : 0.2)
              .translate(w - 0.05 + sin(i * 2.4) * 0.002, h / 2 - 0.1 - i * 0.042, s * (T / 2 + 0.018)),
          );
    P = leaves[key] = { wood: merge(wood), iron: merge(iron), carved: carved.length ? merge(carved) : null };
  }
  const g = new THREE.Group();
  for (const [k, mat] of [
    ['wood', m.dark],
    ['carved', m.carved],
    ['iron', m.iron],
  ])
    if (P[k]) {
      const o = new THREE.Mesh(P[k], mat);
      o.castShadow = o.receiveShadow = k !== 'iron';
      g.add(o);
    }
  if (lattice) {
    const c = new THREE.Mesh(drape(w - 0.13, h * 0.7, 3, 0.004), lattice);
    c.position.set(w / 2, h * 0.09, 0.02);
    c.receiveShadow = true;
    g.add(c);
  }
  return g;
}
// doors have their own copies of the wood, so that the dog's eyes can pick them out (vision.js)
export const doorMats = [];
const mine = new Map();
const own = (m) => {
  if (!mine.has(m)) {
    const q = {};
    for (const k of ['dark', 'carved', 'iron']) {
      q[k] = m[k].clone();
      if (Object.hasOwn(m[k], 'onBeforeCompile')) q[k].onBeforeCompile = m[k].onBeforeCompile;
      doorMats.push(q[k]);
    }
    mine.set(m, q);
  }
  return mine.get(m);
};
/* two leaves in a doorway of width w; open(k, dir) turns them: k 0 shut, 1 open, dir which way */
export function doubleDoor(m, w, h, o = {}) {
  const g = new THREE.Group(),
    L = new THREE.Group(),
    R = new THREE.Group(),
    l = w / 2 - 0.022;
  m = own(m);
  L.add(doorLeaf(m, l, h, o));
  const r = doorLeaf(m, l, h, { ...o, chain: 1 });
  r.scale.x = -1;
  R.add(r);
  L.position.x = -w / 2 + 0.02;
  R.position.x = w / 2 - 0.02;
  g.add(L, R);
  const e = (k) => k * k * (3 - 2 * k);
  g.userData.open = (k, dir = 1, wide = 1.6) => {
    k = min(1, max(0, k));
    L.rotation.y = -dir * wide * e(k);
    R.rotation.y = dir * wide * e(k ** 1.25);
  };
  return g;
}

/* hurricane lantern, 0.42 m high, standing on y = 0. The glass takes the lamp's own material */
let lanG;
export const lanternT = () =>
  paper((c, w, h) => {
    const g = c.createLinearGradient(0, h, 0, 0);
    g.addColorStop(0, '#5a2408');
    g.addColorStop(0.2, '#e8892f');
    g.addColorStop(0.34, '#ffd58e');
    g.addColorStop(0.55, '#c8641e');
    g.addColorStop(1, '#1c0a04');
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#fff2cc';
    c.fillRect(0, h * 0.62, 6, 10);
    for (let i = 0; i < 60; i++) {
      c.fillStyle = `rgba(20,8,3,${0.05 + (i % 5) * 0.03})`;
      c.fillRect(8 + ((i * 43) % w), 0, 3 + (i % 4), h * (0.2 + ((i * 17) % 40) / 100));
    }
  });
export function hurricane(m, mat) {
  if (!lanG) {
    const L = (p, s = 20) =>
        new THREE.LatheGeometry(
          p.map((q) => V2(...q)),
          s,
        ),
      tube = (P, r = 0.006) =>
        new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P.map((p) => new THREE.Vector3(...p))), 14, r, 6);
    const iron = [
      L([
        [0, 0],
        [0.085, 0],
        [0.095, 0.02],
        [0.095, 0.055],
        [0.07, 0.075],
        [0.04, 0.085],
        [0.036, 0.105],
        [0.06, 0.112],
        [0.06, 0.12],
        [0, 0.12],
      ]),
      L([
        [0.05, 0.268],
        [0.062, 0.276],
        [0.05, 0.3],
        [0.036, 0.31],
        [0.036, 0.335],
        [0.055, 0.345],
        [0.03, 0.362],
        [0, 0.366],
      ]),
      tube(
        [
          [-0.09, 0.3, 0],
          [-0.075, 0.42, 0],
          [0, 0.462, 0],
          [0.075, 0.42, 0],
          [0.09, 0.3, 0],
        ],
        0.0035,
      ),
    ];
    for (const s of [-1, 1])
      iron.push(
        tube([
          [s * 0.075, 0.05, 0],
          [s * 0.1, 0.1, 0],
          [s * 0.1, 0.25, 0],
          [s * 0.085, 0.315, 0],
          [s * 0.03, 0.325, 0],
        ]),
      );
    for (const z of [-1, 1])
      iron.push(
        tube(
          [
            [-0.095, 0.19, 0],
            [0, 0.19, z * 0.075],
            [0.095, 0.19, 0],
          ],
          0.0025,
        ),
      );
    const fl = new THREE.SphereGeometry(0.013, 10, 8).scale(1, 2.1, 0.6).translate(0, 0.155, 0),
      u = fl.attributes.uv;
    for (let i = 0; i < u.count; i++) u.setXY(i, 0.01, 0.36);
    lanG = [
      merge(iron),
      merge([
        fl,
        L(
          [
            [0.044, 0.12],
            [0.062, 0.15],
            [0.067, 0.185],
            [0.058, 0.23],
            [0.046, 0.27],
          ],
          24,
        ),
      ]),
    ];
    lanG[1].attributes.uv.needsUpdate = true;
  }
  const g = new THREE.Group(),
    a = new THREE.Mesh(lanG[0], m.iron),
    b = new THREE.Mesh(lanG[1], mat);
  a.castShadow = false; // its own light sits inside
  g.add(a, b);
  g.userData.glass = b;
  return g;
}
export const lanternMat = (t) =>
  new THREE.MeshStandardMaterial({
    color: 0x2a1a0c,
    emissiveMap: t,
    emissive: 0xffffff,
    emissiveIntensity: 1.7,
    roughness: 0.12,
    transparent: true,
    opacity: 0.85,
  });

/* striped cotton rug */
export const dhurrieT = (C) =>
  paper(
    (c, w, h) => {
      c.fillStyle = C[0];
      c.fillRect(0, 0, w, h);
      const S = [
        [0.03, 0.05, 1],
        [0.1, 0.012, 2],
        [0.125, 0.012, 2],
        [0.19, 0.07, 3],
        [0.3, 0.012, 1],
        [0.33, 0.03, 2],
        [0.46, 0.08, 1],
        [0.49, 0.02, 2],
      ];
      for (const [a, t, k] of S)
        for (const y of [a, 1 - a - t]) {
          c.fillStyle = C[k];
          c.fillRect(0, y * h, w, t * h);
        }
      c.fillStyle = C[2];
      for (const y of [0.225, 0.775])
        for (let i = 0; i < 12; i++) {
          c.beginPath();
          c.moveTo(((i + 0.5) * w) / 12, (y - 0.03) * h);
          c.lineTo(((i + 0.95) * w) / 12, y * h);
          c.lineTo(((i + 0.5) * w) / 12, (y + 0.03) * h);
          c.lineTo(((i + 0.05) * w) / 12, y * h);
          c.fill();
        }
      for (let y = 0; y < h; y += 2) {
        c.fillStyle = `rgba(0,0,0,${0.12 + 0.1 * sin(y * 7.7)})`;
        c.fillRect(0, y, w, 1);
      }
      for (let i = 0; i < 40; i++) {
        const x = (i * 137.5) % w,
          y = (i * 83.1) % h,
          r = 20 + ((i * 29) % 60),
          g = c.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, i % 3 ? '#1a120a55' : '#8a7a6033');
        g.addColorStop(1, '#1a120a00');
        c.fillStyle = g;
        c.fillRect(x - r, y - r, 2 * r, 2 * r);
      }
    },
    256,
    512,
  );

/* a niche in the wall for a lamp: pointed arch, soot above. Faces +z, y = its floor */
export function niche(w = 0.34, h = 0.46) {
  const arch = (s, a, b, o = 0) => {
      s.moveTo(-a, -o);
      s.lineTo(a, -o);
      s.lineTo(a, b * 0.55);
      s.quadraticCurveTo(a, b * 0.82, a * 0.35, b * 0.92);
      s.quadraticCurveTo(a * 0.08, b * 0.96, 0, b * 1.05);
      s.quadraticCurveTo(-a * 0.08, b * 0.96, -a * 0.35, b * 0.92);
      s.quadraticCurveTo(-a, b * 0.82, -a, b * 0.55);
      s.lineTo(-a, -o);
      return s;
    },
    s = arch(new THREE.Shape(), w / 2 + 0.055, h + 0.05, 0.045);
  s.holes.push(arch(new THREE.Path(), w / 2, h));
  const back = new THREE.ShapeGeometry(arch(new THREE.Shape(), w / 2 + 0.01, h + 0.005, 0.01), 8),
    p = back.attributes.position,
    u = back.attributes.uv;
  for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i) / (w + 0.02) + 0.5, p.getY(i) / (h * 1.06));
  return {
    rim: new THREE.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: false, curveSegments: 6 }),
    back: back.translate(0, 0, 0.004),
    diya: new THREE.LatheGeometry(
      [V2(0, 0), V2(0.02, 0), V2(0.042, 0.02), V2(0.038, 0.022), V2(0, 0.01)],
      14,
    ).translate(0, 0.002, 0.026),
  };
}
export const sootT = () =>
  paper((c, w, h) => {
    c.fillStyle = '#17130f';
    c.fillRect(0, 0, w, h);
    const g = c.createRadialGradient(w / 2, h * 0.98, 4, w / 2, h * 0.9, h * 0.7);
    g.addColorStop(0, '#5a4630');
    g.addColorStop(0.5, '#2a2018');
    g.addColorStop(1, '#0a080700');
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#5c4a35';
    c.fillRect(0, h - 14, w, 14);
  });

/* a turned wooden pillar on a stone foot, with brackets that carry the eaves */
export function pillar(put, x, z, h, r = 0.085) {
  put(plank(0.3, 0.2, 0.3, x, 0.1, z, 0.9), 'rock');
  const L = (p, s) =>
    new THREE.LatheGeometry(
      p.map((q) => V2(...q)),
      s,
    );
  const g = L(
      [
        [r * 1.45, 0.2],
        [r * 1.5, 0.3],
        [r * 1.05, 0.36],
        [r * 1.35, 0.46],
        [r * 1.05, 0.58],
        [r, 0.62],
        [r * 0.86, h - 0.42],
        [r * 1.2, h - 0.38],
        [r * 0.95, h - 0.34],
        [r * 1.4, h - 0.25],
        [r * 1.4, h - 0.2],
      ],
      10,
    ),
    u = g.attributes.uv;
  for (let i = 0; i < u.count; i++) u.setXY(i, u.getY(i) * 1.4 + x, u.getX(i) * 0.35 + 0.02);
  put(g.translate(x, 0, z), 'dark');
  const s = new THREE.Shape();
  s.moveTo(-0.52, 0.2).lineTo(0.52, 0.2).lineTo(0.52, 0.13);
  s.quadraticCurveTo(0.36, 0.13, 0.32, 0.06).quadraticCurveTo(0.24, 0.07, 0.16, 0).lineTo(-0.16, 0);
  s.quadraticCurveTo(-0.24, 0.07, -0.32, 0.06).quadraticCurveTo(-0.36, 0.13, -0.52, 0.13);
  put(
    new THREE.ExtrudeGeometry(s, { depth: 0.13, bevelEnabled: false, curveSegments: 5 }).translate(
      x,
      h - 0.2,
      z - 0.065,
    ),
    'dark',
  );
}

/* a wild shrub: long leaves on thin stems, a different one every time */
export function shrub(put, x, z, s, seed = 1) {
  let a = seed * 7919;
  const rnd = () => ((a = (a * 16807) % 2147483647), a / 2147483647);
  for (let i = 0; i < 5; i++) rnd();
  for (let i = 0; i < 46 * s + 22; i++) {
    const w = rnd() * 2 * PI,
      up = 0.35 + rnd() * 1.0,
      l = s * (0.7 + rnd() * 0.75),
      b = 0.035 + rnd() * 0.05,
      g = new THREE.PlaneGeometry(b, l, 1, 5),
      p = g.attributes.position;
    for (let j = 0; j < p.count; j++) {
      const t = p.getY(j) / l + 0.5,
        e = t * up * 1.5;
      p.setXYZ(
        j,
        p.getX(j) * sin(min(1, t * 1.15 + 0.12) * PI) ** 0.6 * 1.3,
        (sin(e) / (up * 1.5)) * l * (1.05 - up * 0.28) + 0.02,
        ((1 - cos(e)) / (up * 1.5)) * l + 0.05 * rnd() * t,
      );
    }
    g.computeVertexNormals();
    // half of them start higher up, from a stem
    g.rotateY(w).translate(
      x + sin(w) * s * 0.18 * rnd(),
      i % 2 ? 0 : rnd() * s * 0.4,
      z + cos(w) * s * 0.18 * rnd(),
    );
    put(g, 'leaf');
  }
}

/* the tulsi in its whitewashed stand: a red band, a ledge for the lamp on the house side (-z) */
export function tulsi(put, x, z) {
  const b = (k, w, h, y, d = w, dz = 0) => put(plank(w, h, d, x, y + h / 2, z + dz, 1.2), k);
  b('rock', 0.72, 0.1, 0);
  b('lime2', 0.56, 0.14, 0.1);
  b('geru', 0.565, 0.035, 0.15);
  b('lime2', 0.4, 0.5, 0.24);
  b('geru', 0.408, 0.05, 0.28);
  b('geru', 0.408, 0.03, 0.66);
  b('lime2', 0.52, 0.06, 0.74);
  for (const [a, c] of [
    [0.25, 0],
    [-0.25, 0],
    [0, 0.25],
    [0, -0.25],
  ])
    put(plank(a ? 0.05 : 0.55, 0.1, a ? 0.55 : 0.05, x + a, 0.85, z + c, 1.2), 'lime2');
  b('rock', 0.46, 0.04, 0.8);
  b('lime2', 0.26, 0.03, 0.4, 0.16, -0.26);
  for (let i = 0; i < 11; i++) {
    const w = i * 2.4,
      l = 0.34 + (i % 4) * 0.06,
      k = 0.1 + (i % 3) * 0.09,
      top = [x + sin(w) * k, 0.84 + l, z + cos(w) * k],
      g = new THREE.CylinderGeometry(0.003, 0.006, l, 5).translate(0, l / 2, 0);
    g.rotateX(k * 1.5)
      .rotateY(w)
      .translate(x, 0.84, z);
    put(g, 'dark');
    for (let j = 0; j < 24; j++) {
      const t = 0.3 + (j / 24) * 0.75,
        q = new THREE.CircleGeometry(0.022, 6).scale(0.62, 1.35, 1).translate(0, 0.03, 0);
      q.rotateX(0.7 + (j % 3) * 0.3).rotateY(j * 2.1 + i);
      q.translate(x + (top[0] - x) * t, 0.84 + l * t, z + (top[2] - z) * t);
      put(q, 'leaf');
    }
  }
}

/* the hand pump of every Indian village, on its concrete apron */
export function handPump(put, x, z, ry) {
  const L = [],
    c = (r0, r1, h, X, Y, Z = 0, rx = 0, rz = 0, s = 16) =>
      L.push(new THREE.CylinderGeometry(r0, r1, h, s).rotateX(rx).rotateZ(rz).translate(X, Y, Z));
  c(0.085, 0.085, 0.62, 0, 0.36);
  c(0.14, 0.14, 0.025, 0, 0.1);
  c(0.13, 0.13, 0.02, 0, 0.67);
  c(0.1, 0.1, 0.24, 0, 0.8);
  c(0.13, 0.13, 0.02, 0, 0.93);
  L.push(plank(0.2, 0.24, 0.13, 0.02, 1.05, 0));
  c(0.028, 0.03, 0.3, 0.2, 0.8, 0, 0, PI / 2 + 0.12);
  c(0.03, 0.028, 0.12, 0.35, 0.745, 0, 0, 0.25);
  c(0.016, 0.018, 1.05, -0.5, 0.96, 0, 0, -PI / 2 + 0.42, 8);
  c(0.024, 0.02, 0.14, -0.98, 0.745, 0, 0, -PI / 2 + 0.42, 8);
  for (const g of L) put(g.rotateY(ry).translate(x, 0, z), 'pump');
  const f = (w, h, d, X, Z) =>
    put(
      plank(w, h, d, X, h / 2, Z, 1.6)
        .rotateY(ry)
        .translate(x, 0, z),
      'rock',
    );
  f(1.5, 0.07, 1.1, 0.25, 0);
  f(1.6, 0.11, 0.08, 0.25, 0.56);
  f(1.6, 0.11, 0.08, 0.25, -0.56);
  f(0.08, 0.11, 1.2, -0.52, 0);
}
