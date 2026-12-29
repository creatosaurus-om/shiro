// Furniture that really opens: hinges, lids, drawers, and what lies inside. And the six things for the ritual.
// makeBox(kind, opts) stands on the floor at its own origin and looks toward +z. makeItem(kind) lies on the floor.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { noise, fbm, paper, makers } from './textures.js';
const { sin, cos, abs, min, max, PI, sqrt, hypot, atan2, floor } = Math,
  clamp = (x, a = 0, b = 1) => max(a, min(b, x)),
  ease = (a, b, x) => ((x = clamp((x - a) / (b - a))), x * x * (3 - 2 * x)),
  std = (color, roughness = 0.8, o = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...o }),
  rep = (t, x = 1, y = x) => ((t.wrapS = t.wrapT = THREE.RepeatWrapping), t.repeat.set(x, y), t),
  V = (...a) => new THREE.Vector3(...a);
const rand = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;

/* ---------- surfaces, each made once ---------- */
const lib = {},
  once = (k, f) => (lib[k] ||= f());
// the house gives its own timber, so that nothing is made twice
export const useTimber = (surface) => {
  lib.timberT = surface;
};
const timberT = () => once('timberT', () => makers.timber());
// paint over tin or steel: scratches, rust that creeps in from the edges, dust
const painted = (base, rust, seed, n = 60) =>
  rep(
    paper(
      (c, w, h) => {
        c.fillStyle = base;
        c.fillRect(0, 0, w, h);
        const r = rand(seed),
          d = c.getImageData(0, 0, w, h),
          q = [1, 3, 5].map((i) => parseInt(rust.slice(i, i + 2), 16));
        for (let y = 0; y < h; y++)
          for (let x = 0; x < w; x++) {
            const i = (y * w + x) * 4,
              a = fbm(x / w, y / h, 5, 5, 4),
              b = noise((x / w) * 90, (y / h) * 90, 90, 90),
              k = clamp((a + b * 0.12 - 0.66) * 14),
              t = 0.8 + a * 0.4 + (b - 0.5) * 0.06;
            for (let j = 0; j < 3; j++)
              d.data[i + j] = (d.data[i + j] * (1 - k) + q[j] * (0.6 + b * 0.6) * k) * t;
          }
        c.putImageData(d, 0, 0);
        for (let i = 0; i < n; i++) {
          c.strokeStyle = i % 3 ? '#00000030' : '#ffffff22';
          c.lineWidth = 0.6 + r();
          c.beginPath();
          const x = r() * w,
            y = r() * h;
          c.moveTo(x, y);
          c.lineTo(x + (r() - 0.5) * 60, y + (r() - 0.5) * 24);
          c.stroke();
        }
      },
      256,
      256,
    ),
  );
const weave = (base, dark, size = 128) =>
  rep(
    paper(
      (c, w, h) => {
        const n = 16,
          s = w / n;
        c.fillStyle = dark;
        c.fillRect(0, 0, w, h);
        c.fillStyle = base;
        for (let y = 0; y < n; y++)
          for (let x = 0; x < n; x++) {
            c.globalAlpha = 0.65 + 0.35 * noise(x * 1.7 + 3, y * 1.3 + 9);
            if ((x + y) % 2) c.fillRect(x * s, y * s + 1, s, s - 2);
            else c.fillRect(x * s + 1, y * s, s - 2, s);
          }
        c.globalAlpha = 1;
      },
      size,
      size,
    ),
  );
// printed cotton for saris and quilts
const print = (base, mark, border) =>
  rep(
    paper(
      (c, w, h) => {
        c.fillStyle = base;
        c.fillRect(0, 0, w, h);
        c.fillStyle = mark;
        for (let y = 0; y < 8; y++)
          for (let x = 0; x < 8; x++) {
            const X = (x + (y % 2) * 0.5 + 0.25) * (w / 8),
              Y = (y + 0.5) * (h / 8);
            c.globalAlpha = 0.75;
            for (let i = 0; i < 5; i++) {
              c.beginPath();
              c.ellipse(X + cos(i * 1.257) * 4, Y + sin(i * 1.257) * 4, 2.6, 1.7, i * 1.257, 0, 7);
              c.fill();
            }
          }
        c.globalAlpha = 1;
        if (border) {
          c.fillStyle = border;
          c.fillRect(0, h * 0.94, w, h * 0.03);
          c.fillRect(0, h * 0.98, w, h * 0.01);
        }
        const d = c.getImageData(0, 0, w, h);
        for (let i = 0; i < d.data.length; i += 4) {
          const x = (i / 4) % w,
            y = floor(i / 4 / w),
            k =
              (0.93 + ((x ^ y) & 1) * 0.09) *
              (0.7 + 0.5 * noise((x / w) * 5 + 40, (y / h) * 5 + 40, 256, 256));
          for (let j = 0; j < 3; j++) d.data[i + j] *= k;
        }
        c.putImageData(d, 0, 0);
      },
      256,
      256,
    ),
  );
const newsprint = () =>
  rep(
    paper(
      (c, w, h) => {
        c.fillStyle = '#9c8a63';
        c.fillRect(0, 0, w, h);
        c.fillStyle = '#2b251a';
        c.font = '700 26px "Tiro Devanagari Hindi","Noto Serif Devanagari","Nirmala UI",serif';
        c.fillText('पर्वत समाचार', 14, 32);
        c.font = '9px "Tiro Devanagari Hindi","Noto Serif Devanagari","Nirmala UI",serif';
        for (let x = 0; x < 3; x++)
          for (let y = 0; y < 24; y++) {
            if (x === 1 && y > 3 && y < 12) continue;
            c.globalAlpha = 0.6;
            c.fillText(
              ['गाँव में तीन दिन से वर्षा', 'सड़क बंद रही, लोग घर में', 'कालीधार के पास कुत्ता मिला'][(x + y) % 3].slice(
                0,
                22 - (y % 5),
              ),
              8 + (x * w) / 3,
              50 + y * 8.6,
            );
          }
        c.globalAlpha = 0.5;
        c.fillRect(w / 3 + 6, 72, w / 3 - 14, 58);
        c.globalAlpha = 1;
      },
      256,
      256,
    ),
  );
export const mats = {
  get wood() {
    return once('wood', () => new THREE.MeshStandardMaterial({ ...timberT(), color: 0xc9a184 }));
  },
  get woodDark() {
    return once('woodDark', () => new THREE.MeshStandardMaterial({ ...timberT(), color: 0x7a5646 }));
  },
  get woodPale() {
    return once('woodPale', () => std(0xa98a5c, 0.8));
  },
  get steel() {
    return once('steel', () => {
      const map = painted('#5c6b62', '#5a2e18', 11);
      return std(0xffffff, 0.42, { map, metalness: 0.35, bumpMap: map, bumpScale: 0.6 });
    });
  },
  get tin() {
    return once('tin', () => {
      const map = painted('#2f4f66', '#6b3416', 77, 90);
      return std(0xffffff, 0.46, { map, metalness: 0.4, bumpMap: map, bumpScale: 0.7 });
    });
  },
  get tinRed() {
    return once('tinRed', () => {
      const map = painted('#6e2a22', '#4a2412', 31, 90);
      return std(0xffffff, 0.5, { map, metalness: 0.35, bumpMap: map, bumpScale: 0.7 });
    });
  },
  get bare() {
    return once('bare', () =>
      std(0xffffff, 0.3, { map: painted('#a9adae', '#6d6a64', 5, 120), metalness: 0.92 }),
    );
  },
  get brass() {
    return once('brass', () =>
      std(0xffffff, 0.32, { map: painted('#b98f3e', '#4d3a1c', 23, 50), metalness: 0.95 }),
    );
  },
  get iron() {
    return once('iron', () => std(0x1b1a1a, 0.55, { metalness: 0.7 }));
  },
  get mirror() {
    return once('mirror', () => std(0x9aa6ae, 0.07, { metalness: 1 }));
  },
  get dark() {
    return once('dark', () => std(0x0b0908, 0.95));
  },
  get clay() {
    return once('clay', () => {
      const map = rep(
        paper(
          (c, w, h) => {
            const d = c.createImageData(w, h);
            for (let y = 0; y < h; y++)
              for (let x = 0; x < w; x++) {
                const a = fbm(x / w, y / h, 4, 6, 4),
                  b = noise((x / w) * 8, (y / h) * 80, 8, 80),
                  s = clamp((fbm(x / w + 0.4, y / h, 3, 3, 3) - 0.52) * 5),
                  t = 0.62 + a * 0.5 + (b - 0.5) * 0.16;
                d.data.set([(150 - s * 78) * t, (82 - s * 40) * t, (50 - s * 20) * t, 255], (y * w + x) * 4);
              }
            c.putImageData(d, 0, 0);
          },
          256,
          256,
        ),
      );
      return std(0xffffff, 0.86, { map, bumpMap: map, bumpScale: 1.2, side: 2 });
    });
  },
  get jute() {
    return once('jute', () => {
      const map = rep(weave('#8d7448', '#3a2d18'), 5, 5);
      return std(0xffffff, 0.98, { map, bumpMap: map, bumpScale: 1.5, side: 2 });
    });
  },
  get cane() {
    return once('cane', () => std(0xffffff, 0.75, { map: rep(weave('#94703c', '#5a401f'), 1, 1), side: 2 }));
  },
  get news() {
    return once('news', () => std(0xffffff, 0.95, { map: newsprint(), side: 2 }));
  },
  get cotton() {
    return once('cotton', () =>
      std(0xa39a86, 0.97, { map: rep(weave('#ffffff', '#c9c2b2'), 6, 6), side: 2 }),
    );
  },
  get thread() {
    return once('thread', () => std(0x9d1410, 0.85));
  },
  get grain() {
    return once('grain', () => {
      const map = rep(
        paper(
          (c, w, h) => {
            c.fillStyle = '#5a4420';
            c.fillRect(0, 0, w, h);
            const r = rand(9);
            for (let i = 0; i < 5200; i++) {
              c.fillStyle = `hsl(${36 + r() * 8},${36 + r() * 20}%,${26 + r() * 36}%)`;
              c.beginPath();
              c.ellipse(r() * w, r() * h, 3.4, 1.6, r() * 7, 0, 7);
              c.fill();
            }
          },
          256,
          256,
        ),
        2,
        2,
      );
      return std(0xffffff, 0.9, { map, bumpMap: map, bumpScale: 2 });
    });
  },
  cloth(i) {
    const L = [
      ['#6d1a22', '#c79a4a', '#c79a4a'],
      ['#1f4a44', '#a8b48a', '#a5722c'],
      ['#7a5a1e', '#5a1c1a', '#6a1a1a'],
      ['#2b2f52', '#9aa2b8', '#8a6a2c'],
      ['#8a8272', '#6c4a4a', '#7a2a2a'],
      ['#55243f', '#c08a5a', '#b48a3a'],
    ];
    i = ((i % L.length) + L.length) % L.length;
    return once('cloth' + i, () => std(0xffffff, 0.92, { map: print(...L[i]), side: 2 }));
  },
};

/* ---------- a workbench: shapes are collected by material and become few meshes ---------- */
const metres = (g, S = 1.2, grain) => {
  // texture in metres, along the longest side
  g.computeBoundingBox();
  const q = g.boundingBox.getSize(V()),
    p = g.attributes.position,
    n = g.attributes.normal,
    u = g.attributes.uv,
    o = (p.count * 0.137) % 1,
    a0 = [q.x, q.y, q.z],
    long = grain ?? a0.indexOf(max(...a0));
  for (let i = 0; i < p.count; i++) {
    const P = [p.getX(i), p.getY(i), p.getZ(i)],
      N = [abs(n.getX(i)), abs(n.getY(i)), abs(n.getZ(i))],
      k = N.indexOf(max(...N)),
      f = [0, 1, 2].filter((j) => j !== k);
    if (f[1] === long) f.reverse();
    u.setXY(i, P[f[0]] / S + o, P[f[1]] / S + o * 3 + q.x);
  }
  return g;
};
export class Bench {
  constructor() {
    this.b = new Map();
  }
  add(g, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    if (rx || ry || rz)
      g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)));
    g.translate(x, y, z);
    if (!this.b.has(m)) this.b.set(m, []);
    this.b.get(m).push(g);
    return this;
  }
  // a board or plate with broken edges
  box(m, w, h, d, x = 0, y = 0, z = 0, o = {}) {
    const r = min(o.r ?? 0.004, min(w, h, d) * 0.3),
      g = r > 0.0012 ? new RoundedBoxGeometry(w, h, d, 1, r) : new THREE.BoxGeometry(w, h, d);
    metres(g, o.S, o.grain);
    return this.add(g, m, x, y, z, o.rx, o.ry, o.rz);
  }
  cyl(m, r0, r1, h, x = 0, y = 0, z = 0, o = {}) {
    return this.add(
      new THREE.CylinderGeometry(r0, r1, h, o.s ?? 20, 1, !!o.open),
      m,
      x,
      y,
      z,
      o.rx,
      o.ry,
      o.rz,
    );
  }
  turn(m, pts, x = 0, y = 0, z = 0, o = {}) {
    const g = new THREE.LatheGeometry(
      (o.k === 0 ? pts : curve(pts, o.k)).map((p) => new THREE.Vector2(...p)),
      o.s ?? 32,
    );
    if (o.f) (o.f(g.attributes.position), g.computeVertexNormals());
    return this.add(g, m, x, y, z, o.rx, o.ry, o.rz);
  }
  ring(m, R, r, x = 0, y = 0, z = 0, o = {}) {
    return this.add(
      new THREE.TorusGeometry(R, r, o.q ?? 8, o.s ?? 32, o.arc),
      m,
      x,
      y,
      z,
      o.rx ?? PI / 2,
      o.ry,
      o.rz,
    );
  }
  tube(m, pts, r, n = 40, q = 7) {
    return this.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => V(...p))), n, r, q), m);
  }
  done(g = new THREE.Group()) {
    for (const [m, L] of this.b) {
      const o = new THREE.Mesh(
        mergeGeometries(
          L.map((q) => {
            const a = q.index ? q.toNonIndexed() : q;
            for (const k of Object.keys(a.attributes))
              if (!['position', 'normal', 'uv'].includes(k)) a.deleteAttribute(k);
            a.morphAttributes = {};
            return a;
          }),
        ),
        m,
      );
      o.castShadow = o.receiveShadow = true;
      g.add(o);
    }
    this.b.clear();
    return g;
  }
}
const curve = (pts, k = 5) => {
  const c = new THREE.CatmullRomCurve3(
      pts.map(([x, y]) => V(x, y, 0)),
      false,
      'centripetal',
    ),
    n = (pts.length - 1) * k;
  return [...Array(n + 1)].map((_, i) => {
    const p = c.getPoint(i / n);
    return [max(0, p.x), p.y];
  });
};

/* ---------- things that lie inside ---------- */
// folded cloth: soft layers, the folds show at the front
const folded = (b, m, w, h, d, x, y, z, ry = 0, seed = 1) => {
  const n = max(2, floor(h / 0.018));
  for (let i = 0; i < n; i++) {
    const g = new THREE.BoxGeometry(w, h / n + 0.001, d, 10, 2, 6),
      p = g.attributes.position;
    for (let j = 0; j < p.count; j++) {
      const X = (p.getX(j) / w) * 2,
        Z = (p.getZ(j) / d) * 2,
        e = 1 - max(X ** 8, Z ** 8) * 0.35,
        w0 = (noise(X * 2 + i * 3 + seed * 7, Z * 2 + 5) - 0.5) * 0.012;
      p.setXYZ(
        j,
        p.getX(j) * (1 + 0.02 * sin(i * 2.7 + seed)) + 0.004 * sin(i * 5 + seed),
        p.getY(j) * e + w0 * (i / n),
        p.getZ(j) * (1 + 0.03 * sin(i * 3.9 + seed)) + (abs(Z) > 0.98 ? 0.004 * sin(X * 6 + i) : 0),
      );
    }
    g.computeVertexNormals();
    metres(g, 0.5, 0);
    b.add(g, m, x, y + h / n / 2 + (i * h) / n, z, 0, ry + 0.02 * sin(i * 4 + seed), 0);
  }
};
// a cloth that was only thrown in
const crumpled = (b, m, w, d, h, x, y, z, seed = 1) => {
  const g = new THREE.PlaneGeometry(w, d, 34, 26).rotateX(-PI / 2),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const X = p.getX(i) / w,
      Z = p.getZ(i) / d,
      e = clamp(1 - (max(abs(X), abs(Z)) * 2) ** 6);
    p.setY(
      i,
      h *
        e *
        (0.35 +
          0.75 * noise(X * 5 + seed * 3 + 9, Z * 5 + 20) +
          0.3 * abs(sin(X * 14 + noise(Z * 4 + 8, X * 4 + seed + 9) * 7))),
    );
  }
  g.computeVertexNormals();
  metres(g, 0.5, 0);
  b.add(g, m, x, y, z);
};
const lota = (b, m, x, y, z, k = 1) =>
  b.turn(
    m,
    [
      [0, 0.004],
      [0.028, 0],
      [0.034, 0.006],
      [0.054, 0.035],
      [0.052, 0.062],
      [0.03, 0.082],
      [0.029, 0.09],
      [0.043, 0.102],
      [0.041, 0.103],
      [0.026, 0.09],
      [0.024, 0.08],
      [0, 0.03],
    ].map(([a, c]) => [a * k, c * k]),
    x,
    y,
    z,
    { k: 4, s: 28 },
  );
const dabba = (b, m, r, h, x, y, z, lid = 1) => {
  b.turn(
    m,
    [
      [0, 0.002],
      [r, 0.002],
      [r, 0.006],
      [r, h * 0.8],
      ...(lid
        ? [
            [r * 1.03, h * 0.8],
            [r * 1.03, h * 0.98],
            [r * 0.94, h],
            [0, h],
          ]
        : [
            [r * 0.97, h * 0.8],
            [r * 0.97, 0.01],
            [0, 0.01],
          ]),
    ],
    x,
    y,
    z,
    { k: 0, s: 26 },
  );
};
const bangle = (b, m, x, y, z, r = 0.032, rx = PI / 2) => b.ring(m, r, 0.003, x, y, z, { rx, s: 26, q: 6 });
const bone = (b, x, y, z, l, ry) => {
  const m = once('bone', () => std(0x9b8f74, 0.7));
  b.add(new THREE.CapsuleGeometry(0.007, l, 4, 8), m, x, y, z, PI / 2, ry, 0);
  for (const s of [-1, 1])
    for (const q of [-1, 1])
      b.add(
        new THREE.SphereGeometry(0.0105, 10, 8),
        m,
        x + ((sin(ry) * l) / 2) * s + cos(ry) * 0.006 * q,
        y,
        z + ((cos(ry) * l) / 2) * s - sin(ry) * 0.006 * q,
      );
};

/* ---------- carving ---------- */
// a panel whose face is a height function: h(x, y) with x, y in -1..1
export const relief = (w, h, depth, f, nx = 40, ny = 56) => {
  const g = new THREE.PlaneGeometry(w, h, nx, ny),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++)
    p.setZ(i, f((p.getX(i) / w) * 2, (p.getY(i) / h) * 2, (h / w) * 1) * depth);
  g.computeVertexNormals();
  return metres(g, 1.2, h > w ? 1 : 0);
};
// lotus wheels between leaves, as on the old doors of the hills
export const lotus = (X, Y, k) => {
  const e = max(abs(X), abs(Y)),
    frame = e > 0.93 ? 0.7 : e > 0.87 ? 0.1 : 0;
  if (frame) return frame;
  Y *= k;
  const cell = 1.1,
    n = max(1, floor((k * 2) / 1.75)),
    s = (k * 1.74) / n;
  const j = clamp(floor((Y + k * 0.87) / s), 0, n - 1),
    y = Y + k * 0.87 - (j + 0.5) * s,
    r = hypot(X, y) / min(0.8, s * 0.47),
    a = atan2(y, X);
  void cell;
  if (r < 1) {
    if (r < 0.2) return 0.95 - r * r * 8;
    if (r > 0.92) return 0.75;
    const t = abs(sin(a * 4)) ** 0.5,
      b = abs(cos(a * 4)) ** 0.5;
    return r < 0.55
      ? 0.25 + 0.6 * t * sin(((r - 0.2) / 0.35) * PI)
      : 0.12 + 0.62 * b * sin(((r - 0.5) / 0.42) * PI) ** 0.7;
  }
  return 0.12 + 0.36 * abs(sin(X * 9 + sin(y * 7) * 1.2)) * abs(cos(y * 8));
};
export const vine = (X, Y, k) => {
  if (abs(Y) > 0.84) return 0.7;
  const c = 0.42 * sin(X * k),
    d = abs(Y - c),
    q = ((((X * k) / PI) % 1) + 1) % 1,
    leaf = hypot((q - 0.5) * 2.4, (Y + c * 0.9) * 1.6);
  return max(0.75 * clamp(1 - d * 6), leaf < 0.75 ? 0.62 * sqrt(1 - (leaf / 0.75) ** 2) : 0.1);
};

/* ---------- the kinds ---------- */
const make = {
  // the steel almirah every house has: grey-green paint, a lever handle, a mirror for the one who comes home late
  almirah(o, r) {
    const W = 0.92,
      H = 1.86,
      D = 0.48,
      m = o.red ? mats.tinRed : mats.steel,
      b = new Bench(),
      G = new THREE.Group();
    for (const s of [-1, 1]) b.box(m, 0.014, H - 0.1, D, s * (W / 2 - 0.007), H / 2 + 0.03, 0, { r: 0.002 });
    b.box(m, W, H - 0.1, 0.01, 0, H / 2 + 0.03, -D / 2 + 0.005, { r: 0 });
    b.box(m, W + 0.012, 0.05, D + 0.012, 0, H - 0.02, 0.004, { r: 0.012 });
    b.box(m, W, 0.05, D, 0, 0.105, 0, { r: 0.004 });
    for (const x of [-1, 1])
      for (const z of [-1, 1])
        b.box(mats.iron, 0.035, 0.09, 0.035, x * (W / 2 - 0.03), 0.045, z * (D / 2 - 0.03));
    const ys = [0.14, 0.62, 1.06, 1.46];
    for (const y of ys.slice(1)) b.box(m, W - 0.03, 0.014, D - 0.05, 0, y, -0.012, { r: 0.002 });
    // a small locker behind its own door
    b.box(m, 0.012, 0.4, D - 0.06, 0.06, 1.26, -0.012, { r: 0 });
    b.box(m, 0.37, 0.37, 0.01, 0.255, 1.262, 0.17, { r: 0.002 });
    b.cyl(mats.bare, 0.014, 0.014, 0.012, 0.12, 1.26, 0.18, { rx: PI / 2 });
    // what a family keeps
    if (!o.bare) {
      const b = o.inn;
      let x = -0.34;
      for (let i = 0; i < 3; i++) {
        const w = 0.2 + r() * 0.03;
        let y = ys[1] + 0.008;
        for (let k = 0; k < 2 + ((r() * 3) | 0); k++) {
          const h = 0.036 + r() * 0.03;
          folded(
            b,
            mats.cloth((r() * 6) | 0),
            w,
            h,
            0.28,
            x + w / 2 - 0.05,
            y,
            -0.03,
            (r() - 0.5) * 0.12,
            i + k * 3,
          );
          y += h;
        }
        x += w + 0.025;
      }
      folded(b, mats.cloth(4), 0.4, 0.17, 0.32, -0.22, ys[2] + 0.008, -0.03, 0.03, 5);
      folded(b, mats.cotton, 0.42, 0.12, 0.3, -0.16, ys[3] + 0.008, -0.03, 0.05, 8);
      b.box(mats.tinRed, 0.36, 0.17, 0.27, 0.24, ys[3] + 0.093, -0.03, { r: 0.012, ry: 0.06 });
      crumpled(b, mats.cloth((r() * 6) | 0), 0.42, 0.34, 0.13, -0.2, ys[0], -0.05, r() * 9);
      lota(b, mats.brass, 0.33, ys[0], -0.1, 1.1);
      b.box(mats.news, 0.34, 0.004, 0.36, 0.2, ys[0] + 0.003, 0.0, { r: 0, S: 0.4 });
    } else b.box(mats.news, 0.7, 0.004, 0.36, 0, ys[0] + 0.003, 0, { r: 0, S: 0.4 });
    b.done(G);
    const doors = [-1, 1].map((s) => {
      const g = new THREE.Group(),
        d = new Bench(),
        w = W / 2 - 0.004,
        X = (-s * w) / 2;
      d.box(m, w, H - 0.2, 0.016, X, H / 2 + 0.03, 0, { r: 0.004 });
      // pressed frames in the sheet
      const mir = o.mirror && s > 0;
      for (const [y, h] of mir
        ? [[0.36, 0.3]]
        : [
            [0.5, 0.58],
            [1.4, 0.66],
          ]) {
        for (const q of [-1, 1]) {
          d.box(m, w - 0.12, 0.012, 0.008, X, y + (q * h) / 2, 0.01, { r: 0.0025 });
          d.box(m, 0.012, h, 0.008, X + q * (w / 2 - 0.06), y, 0.01, { r: 0.0025 });
        }
      }
      if (mir) {
        d.box(mats.mirror, w - 0.11, 1.04, 0.004, X, 1.17, 0.0115, { r: 0 });
        for (const q of [-1, 1]) {
          d.box(mats.bare, w - 0.09, 0.012, 0.01, X, 1.17 + q * 0.522, 0.011);
          d.box(mats.bare, 0.012, 1.05, 0.01, X + q * (w / 2 - 0.052), 1.17, 0.011);
        }
      }
      for (const y of [0.35, 1.0, 1.65]) d.cyl(m, 0.008, 0.008, 0.07, 0, y, 0.004, { s: 10 });
      // louvres near the foot, a lever and a keyhole on one leaf
      if (s < 0) {
        for (let i = 0; i < 5; i++)
          d.box(mats.iron, 0.12, 0.004, 0.006, X, 1.62 - i * 0.018, 0.008, { r: 0 });
        d.box(mats.bare, 0.034, 0.15, 0.008, w - 0.045, 1.02, 0.012);
        d.cyl(mats.bare, 0.011, 0.011, 0.04, w - 0.045, 1.05, 0.03, { rx: PI / 2 });
        d.box(mats.bare, 0.02, 0.11, 0.012, w - 0.045, 1.0, 0.05, { r: 0.005 });
        d.cyl(mats.iron, 0.005, 0.005, 0.004, w - 0.045, 0.965, 0.017, { rx: PI / 2, s: 10 });
      }
      d.done(g);
      g.position.set(s * (W / 2 - 0.002), 0, D / 2 + 0.008);
      G.add(g);
      return g;
    });
    return {
      g: G,
      slot: V(0.12, ys[0] + 0.006, 0.08),
      size: { w: W, h: H, d: D },
      noisy: 0.7,
      sound: 'creak',
      pose(v) {
        doors[0].rotation.y = -1.95 * ease(0, 0.85, v);
        doors[1].rotation.y = 1.85 * ease(0.15, 1, v);
      },
    };
  },
  // carved deodar, turned posts, brass rings
  cupboard(o, r) {
    const W = 1.02,
      H = 1.42,
      D = 0.46,
      m = mats.wood,
      k = mats.woodDark,
      b = new Bench(),
      G = new THREE.Group();
    for (const s of [-1, 1]) {
      b.box(m, 0.03, H - 0.12, D - 0.04, s * (W / 2 - 0.04), H / 2, -0.01);
      // turned posts at the front
      const P = [[0.03, 0.06], [0.032, 0.12], [0.022, 0.15], [0.03, 0.19], [0.026, 0.4], [0.031, 0.62], [0.034, 0.66], [0.022, 0.69], [0.034, 0.72], [0.029, 0.9], [0.025, 1.15], [0.03, 1.2], [0.021, 1.23], [0.032, 1.27], [0.032, 1.32]]; // prettier-ignore
      b.turn(k, P, s * (W / 2 - 0.035), 0, D / 2 - 0.035, { k: 3, s: 18 });
      for (const z of [-1, 1])
        b.turn(k, [[0, 0], [0.022, 0], [0.034, 0.025], [0.024, 0.055], [0.036, 0.08]], s * (W / 2 - 0.045), 0, z * (D / 2 - 0.04), { k: 3, s: 16 }); // prettier-ignore
    }
    b.box(k, W - 0.06, H - 0.12, 0.016, 0, H / 2, -D / 2 + 0.02);
    b.box(m, W, 0.05, D, 0, 0.095, 0, { r: 0.01 });
    b.box(m, W + 0.03, 0.03, D + 0.03, 0, H - 0.085, 0, { r: 0.01 });
    b.box(k, W + 0.07, 0.035, D + 0.06, 0, H - 0.052, 0.005, { r: 0.014 });
    // the crown
    b.add(
      relief(W - 0.02, 0.1, 0.014, (X, Y) => vine(X, Y, 13), 90, 12),
      m,
      0,
      H + 0.01,
      D / 2 - 0.02,
    );
    b.box(m, W - 0.02, 0.1, 0.02, 0, H + 0.01, D / 2 - 0.032);
    const ys = [0.12, 0.56, 0.95];
    for (const y of ys.slice(1)) b.box(m, W - 0.09, 0.02, D - 0.07, 0, y, -0.02);
    if (!o.bare) {
      const b = o.inn;
      for (let i = 0; i < 4; i++)
        lota(
          b,
          i % 2 ? mats.brass : mats.bare,
          -0.33 + i * 0.2,
          ys[2] + 0.01,
          -0.06 + (i % 2) * 0.03,
          1 + (i % 3) * 0.2,
        );
      folded(b, mats.cloth((r() * 6) | 0), 0.34, 0.13, 0.28, -0.22, ys[1] + 0.01, -0.03, 0.04, 3);
      folded(b, mats.cloth((r() * 6) | 0), 0.3, 0.08, 0.28, 0.2, ys[1] + 0.01, -0.03, -0.06, 4);
      // plates leaning at the back
      for (let i = 0; i < 4; i++)
        b.turn(mats.bare, [[0, 0], [0.09, 0.001], [0.105, 0.014], [0.103, 0.015], [0.088, 0.004], [0, 0.003]], -0.28 + i * 0.03, ys[0] + 0.11, -0.15, { k: 0, s: 28, rz: -1.35 }); // prettier-ignore
      crumpled(b, mats.cotton, 0.34, 0.3, 0.09, 0.26, ys[0], -0.06, r() * 9);
    }
    b.done(G);
    const doors = [-1, 1].map((s) => {
      const g = new THREE.Group(),
        d = new Bench(),
        w = (W - 0.14) / 2,
        h = H - 0.24,
        X = (-s * w) / 2;
      d.box(m, w, h, 0.02, X, 0, 0);
      for (const q of [-1, 1]) {
        d.box(m, 0.05, h, 0.032, X + q * (w / 2 - 0.026), 0, 0.002, { r: 0.006 });
        d.box(m, w - 0.09, 0.05, 0.03, X, q * (h / 2 - 0.026), 0.002, { r: 0.006 });
      }
      d.add(relief(w - 0.095, h - 0.095, 0.017, lotus, 36, 92), k, X, 0, 0.009);
      for (const y of [-0.42, 0.42]) d.box(mats.iron, 0.09, 0.022, 0.006, -s * 0.045, y, 0.02);
      const kx = -s * (w - 0.026);
      d.cyl(mats.brass, 0.017, 0.02, 0.008, kx, 0.02, 0.022, { rx: PI / 2 });
      d.ring(mats.brass, 0.022, 0.0035, kx, -0.002, 0.03, { rx: 0.2, s: 22, q: 7 });
      d.done(g);
      g.position.set(s * (W / 2 - 0.07), H / 2 + 0.01, D / 2 - 0.035);
      G.add(g);
      return g;
    });
    return {
      g: G,
      slot: V(0.02, ys[0] + 0.002, 0.08),
      size: { w: W + 0.06, h: H + 0.06, d: D + 0.05 },
      noisy: 0.55,
      sound: 'creak',
      pose(v) {
        doors[1].rotation.y = 1.95 * ease(0, 0.8, v);
        doors[0].rotation.y = -1.8 * ease(0.2, 1, v);
      },
    };
  },
  // a tin trunk with painted flowers; the newspapers in it are older than Hana
  trunk(o, r) {
    const W = 0.86,
      H = 0.42,
      D = 0.5,
      h = 0.31,
      m = o.red ? mats.tinRed : mats.tin,
      b = new Bench(),
      G = new THREE.Group(),
      wall = (B, y0, hh, bot) => {
        for (const s of [-1, 1]) {
          B.box(m, W, hh, 0.008, 0, y0 + hh / 2, s * (D / 2 - 0.004), { r: 0.002 });
          B.box(m, 0.008, hh, D - 0.01, s * (W / 2 - 0.004), y0 + hh / 2, 0, { r: 0.002 });
          for (const q of [-1, 1]) B.box(mats.iron, 0.035, hh, 0.035, s * (W / 2 - 0.015), y0 + hh / 2, q * (D / 2 - 0.015), { r: 0.004 }); // prettier-ignore
        }
        B.box(m, W - 0.005, 0.008, D - 0.005, 0, bot, 0, { r: 0 });
      };
    wall(b, 0.02, h - 0.02, 0.026);
    // the rolled rim, two ribs, handles
    for (const y of [h - 0.006, 0.035])
      for (const s of [-1, 1]) {
        b.cyl(mats.iron, 0.007, 0.007, W, 0, y, s * (D / 2), { rz: PI / 2, s: 8 });
        b.cyl(mats.iron, 0.007, 0.007, D, s * (W / 2), y, 0, { rx: PI / 2, s: 8 });
      }
    for (const s of [-1, 1]) {
      b.ring(mats.iron, 0.05, 0.006, s * (W / 2 + 0.008), 0.19, 0, {
        rx: 0,
        ry: PI / 2 + s * 0.12,
        rz: PI,
        arc: PI,
        q: 6,
      });
      b.box(mats.iron, 0.006, 0.03, 0.14, s * (W / 2 + 0.003), 0.195, 0);
    }
    // lining and contents
    b.box(mats.news, W - 0.03, 0.004, D - 0.03, 0, 0.034, 0, { r: 0, S: 0.42 });
    for (const s of [-1, 1]) {
      b.box(mats.news, W - 0.03, h - 0.06, 0.003, 0, 0.17, s * (D / 2 - 0.0105), { r: 0, S: 0.42, grain: 0 });
      b.box(mats.news, 0.003, h - 0.06, D - 0.03, s * (W / 2 - 0.0105), 0.17, 0, { r: 0, S: 0.42 });
    }
    if (!o.bare) {
      const b = o.inn;
      folded(b, mats.cloth((r() * 6) | 0), 0.38, 0.1, 0.36, -0.2, 0.036, 0, 0.05, 2);
      folded(b, mats.cloth((r() * 6) | 0), 0.34, 0.12, 0.34, 0.2, 0.036, 0, -0.04, 6);
      crumpled(b, mats.cloth(1 + ((r() * 5) | 0)), 0.5, 0.36, 0.07, -0.12, 0.135, -0.02, r() * 9);
      for (let i = 0; i < 4; i++)
        bangle(b, i % 2 ? mats.brass : mats.thread, 0.26 + r() * 0.05, 0.166 + i * 0.006, -0.08 + r() * 0.05);
    }
    b.done(G);
    const lid = new THREE.Group(),
      L = new Bench();
    wall(L, 0, H - h, H - h - 0.004);
    L.box(m, W - 0.1, 0.012, D - 0.1, 0, H - h + 0.004, 0, { r: 0.005 });
    // painted flowers on the front
    L.box(
      once('hasp', () => mats.bare),
      0.05,
      0.1,
      0.008,
      0,
      0.012,
      D / 2 + 0.006,
    );
    L.done(lid);
    lid.children.forEach((q) => q.geometry.translate(0, 0, D / 2));
    lid.position.set(0, h, -D / 2);
    G.add(lid);
    const f = new THREE.Mesh(
      new THREE.PlaneGeometry(W - 0.1, h - 0.07),
      once('flowers', () =>
        std(0xffffff, 0.6, {
          transparent: true,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -2,
          map: paper(
            (c, w, hh) => {
              const q = rand(4),
                fl = (x, y, s, a) => {
                  for (let i = 0; i < 7; i++) {
                    c.fillStyle = a;
                    c.beginPath();
                    c.ellipse(x + cos(i * 0.9) * s, y + sin(i * 0.9) * s, s * 0.62, s * 0.36, i * 0.9, 0, 7);
                    c.fill();
                  }
                  c.fillStyle = '#c79a3a';
                  c.beginPath();
                  c.arc(x, y, s * 0.4, 0, 7);
                  c.fill();
                },
                leaf = (x, y, a, s) => {
                  c.fillStyle = '#5f7a4a';
                  c.beginPath();
                  c.ellipse(x, y, s, s * 0.32, a, 0, 7);
                  c.fill();
                };
              for (const x of [w * 0.22, w * 0.78]) {
                for (let i = 0; i < 9; i++)
                  leaf(x + cos(i * 0.7) * 52, hh / 2 + sin(i * 0.7) * 40, i * 0.7, 20);
                fl(x, hh / 2, 25, '#b5453a');
                fl(x - 44, hh / 2 + 28, 12, '#c9b48a');
                fl(x + 44, hh / 2 - 26, 12, '#c9b48a');
              }
              c.strokeStyle = '#c9b48a';
              c.lineWidth = 4;
              c.strokeRect(5, 5, w - 10, hh - 10);
              // most of it has gone
              c.globalCompositeOperation = 'destination-out';
              for (let i = 0; i < 260; i++) {
                c.globalAlpha = q() * 0.7;
                c.beginPath();
                c.ellipse(q() * w, q() * hh, 2 + q() * 16, 1 + q() * 5, q() * 3, 0, 7);
                c.fill();
              }
            },
            512,
            160,
          ),
        }),
      ),
    );
    f.position.set(0, 0.165, D / 2 + 0.001);
    f.receiveShadow = true;
    G.add(f);
    return {
      g: G,
      slot: V(0.14, 0.175, 0.08),
      size: { w: W + 0.03, h: H, d: D + 0.02 },
      noisy: 0.85,
      sound: 'creak',
      pose(v) {
        const e = ease(0, 1, v);
        lid.rotation.x = -1.92 * e;
      },
    };
  },
  // a low chest of drawers. opts.drawer: which one opens (0 = the lowest)
  drawers(o, r) {
    const W = 0.8,
      H = 0.86,
      D = 0.44,
      m = mats.wood,
      k = mats.woodDark,
      b = new Bench(),
      G = new THREE.Group(),
      which = o.drawer ?? 1,
      hh = 0.232;
    for (const s of [-1, 1]) {
      b.box(m, 0.03, H - 0.08, D, s * (W / 2 - 0.015), H / 2, 0);
      for (const z of [-1, 1]) b.turn(k, [[0, 0], [0.02, 0], [0.032, 0.03], [0.022, 0.05], [0.032, 0.07]], s * (W / 2 - 0.05), 0, z * (D / 2 - 0.05), { k: 3, s: 16 }); // prettier-ignore
    }
    b.box(k, W - 0.03, H - 0.1, 0.014, 0, H / 2, -D / 2 + 0.01);
    b.box(k, W + 0.06, 0.032, D + 0.05, 0, H - 0.014, 0.008, { r: 0.011 });
    for (let i = 0; i < 4; i++) b.box(m, W - 0.03, 0.018, D - 0.01, 0, 0.076 + i * (hh + 0.018), 0);
    b.box(mats.cotton, 0.42, 0.003, D * 0.98, 0.05, H + 0.0035, 0.01, { r: 0 });
    b.done(G);
    const dr = [0, 1, 2].map((i) => {
      const g = new THREE.Group(),
        d = new Bench(),
        w = W - 0.068,
        h = hh - 0.012;
      d.box(m, w, h, 0.02, 0, h / 2, D / 2 - 0.006, { r: 0.006 });
      d.add(
        relief(w - 0.05, h - 0.05, 0.009, (X, Y) => lotus(Y, X, 3.6), 96, 26),
        k,
        0,
        h / 2,
        D / 2 + 0.003,
      );
      for (const s of [-1, 1]) {
        d.box(m, 0.012, h * 0.76, D - 0.04, s * (w / 2 - 0.012), h * 0.4, -0.01);
        d.cyl(mats.brass, 0.018, 0.022, 0.006, s * 0.2, h / 2, D / 2 + 0.016, { rx: PI / 2 });
        d.ring(mats.brass, 0.026, 0.0035, s * 0.2, h / 2 - 0.022, D / 2 + 0.024, { rx: 0.25, s: 24, q: 7 });
      }
      d.box(m, w - 0.02, h * 0.76, 0.012, 0, h * 0.4, -D / 2 + 0.035);
      d.box(m, w - 0.02, 0.01, D - 0.04, 0, 0.012, -0.01);
      if (i === which) {
        d.box(mats.news, w - 0.04, 0.003, D - 0.06, 0, 0.019, -0.01, { r: 0, S: 0.42 });
        if (!o.bare) {
          const d = o.inn;
          folded(d, mats.cloth((r() * 6) | 0), 0.24, 0.07, 0.24, -0.2, 0.02, -0.04, 0.08, 3);
          crumpled(d, mats.cotton, 0.24, 0.2, 0.05, 0.22, 0.02, -0.07, r() * 9);
          for (let q = 0; q < 3; q++) bangle(d, mats.brass, 0.26 + q * 0.012, 0.03 + q * 0.004, 0.1);
          // spectacles
          for (const s of [-1, 1])
            d.ring(mats.iron, 0.021, 0.0016, -0.2 + s * 0.026, 0.093, 0.0, {
              rx: PI / 2 - 0.12,
              s: 22,
              q: 5,
            });
        }
      }
      d.done(g);
      g.position.y = 0.09 + i * (hh + 0.018);
      G.add(g);
      return g;
    });
    const y0 = dr[which].position.y + 0.023;
    return {
      g: G,
      at: dr[which],
      slot: V(0.03, y0, 0.1),
      size: { w: W + 0.06, h: H, d: D + 0.05 },
      noisy: 0.35,
      sound: 'slide',
      pose(v, B) {
        const z = ease(0, 1, v) * 0.32;
        dr[which].position.z = z;
        dr[which].rotation.x = 0.03 * ease(0.6, 1, v);
        B.slot.z = 0.1 + z;
      },
    };
  },
  // a water pot of clay on a ring of straw, with a plate for a lid
  matka(o, r) {
    const G = new THREE.Group(),
      b = new Bench(),
      k = o.scale || 1,
      wob = (p) => {
        for (let i = 0; i < p.count; i++) {
          const x = p.getX(i),
            y = p.getY(i),
            z = p.getZ(i),
            f = 1 + 0.012 * sin(atan2(x, z) * 2 + y * 7) + 0.008 * noise(x * 20 + 30, y * 20 + z * 9 + 30);
          p.setX(i, x * f);
          p.setZ(i, z * f);
        }
      };
    b.turn(mats.clay, [[0, 0.032], [0.07, 0.034], [0.15, 0.085], [0.196, 0.18], [0.186, 0.265], [0.128, 0.325], [0.1, 0.345], [0.098, 0.368], [0.124, 0.386], [0.122, 0.392], [0.09, 0.37], [0.088, 0.345], [0.12, 0.318], [0.174, 0.26], [0.182, 0.18], [0.14, 0.1], [0, 0.05]], 0, 0, 0, { k: 5, s: 48, f: wob }); // prettier-ignore
    // two white painted lines, and dots
    const chalk = once('chalk', () => std(0xb7ac96, 0.95));
    for (const [R, y] of [
      [0.1655, 0.292],
      [0.145, 0.312],
    ])
      b.ring(chalk, R, 0.0022, 0, y, 0, { s: 48, q: 5 });
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * PI * 2;
      b.add(new THREE.SphereGeometry(0.0045, 7, 5), chalk, sin(a) * 0.182, 0.27, cos(a) * 0.182);
    }
    for (let i = 0; i < 3; i++)
      b.ring(mats.jute, 0.115 - i * 0.006, 0.017, 0, 0.016 + i * 0.012, 0, { s: 30, q: 9 });
    b.add(
      new THREE.CircleGeometry(0.15, 32).rotateX(-PI / 2),
      o.water ? once('water', () => std(0x05070a, 0.03, { metalness: 0.3 })) : mats.grain,
      0,
      0.285,
      0,
    );
    b.done(G);
    const lid = new THREE.Group(),
      L = new Bench();
    L.turn(mats.clay, [[0, 0.0], [0.09, 0.0], [0.128, 0.012], [0.127, 0.018], [0.08, 0.014], [0.03, 0.02], [0.02, 0.03], [0.026, 0.042], [0, 0.046]], 0, 0, 0, { k: 4, s: 36 }); // prettier-ignore
    L.done(lid);
    G.add(lid);
    G.scale.setScalar(k);
    void r;
    return {
      g: G,
      slot: V(0, 0.288, 0.01).multiplyScalar(k),
      size: { w: 0.4 * k, h: 0.44 * k, d: 0.4 * k },
      noisy: 0.6,
      sound: 'clack',
      pose(v) {
        // up, to the side, down; at last it leans against the belly
        const a = ease(0, 0.3, v),
          s = ease(0.2, 0.7, v),
          d = ease(0.6, 1, v);
        lid.position.set(0.272 * s, 0.387 + 0.05 * a - 0.312 * d, 0.05 * s);
        lid.rotation.z = -1.13 * d - 0.15 * a * (1 - d);
      },
    };
  },
  // a wicker basket with a lid
  basket(o, r) {
    const G = new THREE.Group(),
      b = new Bench(),
      woven = (f, rows, n, m) => {
        // every strand goes over one stake and under the next
        const P = [],
          U = [],
          I = [],
          c = n * 4;
        for (let j = 0; j <= rows * 2; j++)
          for (let i = 0; i <= c; i++) {
            const a = (i / c) * PI * 2,
              row = floor(j / 2),
              e = j % 2 ? 1 : 0.25,
              s = sin((a * n) / 2 + row * PI) * 0.0055 * e,
              [R, y] = f(j / (rows * 2)),
              q = R + s;
            P.push(sin(a) * q, y + (j % 2 ? 0 : 0), cos(a) * q);
            U.push((i / c) * n * 0.25, row * 0.37 + (j % 2) * 0.05);
          }
        for (let j = 0; j < rows * 2; j++)
          for (let i = 0; i < c; i++) {
            const k = j * (c + 1) + i;
            I.push(k, k + 1, k + c + 1, k + 1, k + c + 2, k + c + 1);
          }
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
        g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
        g.setIndex(I);
        g.computeVertexNormals();
        m.add(g, mats.cane);
      };
    woven((t) => [0.2 + 0.055 * sin(t * 1.9), 0.012 + t * 0.27], 20, 26, b);
    b.ring(mats.cane, 0.254, 0.011, 0, 0.285, 0, { s: 48 });
    b.ring(mats.cane, 0.2, 0.01, 0, 0.012, 0, { s: 40 });
    b.add(new THREE.CircleGeometry(0.2, 30).rotateX(-PI / 2), mats.cane, 0, 0.014, 0);
    for (const s of [-1, 1])
      b.ring(mats.cane, 0.05, 0.008, s * 0.258, 0.27, 0, { rx: 0, ry: PI / 2, arc: PI, q: 7 });
    if (!o.bare) {
      const b = o.inn;
      crumpled(b, mats.cloth((r() * 6) | 0), 0.33, 0.33, 0.09, 0, 0.12, 0, r() * 9);
      // onions and wool
      const on = once('onion', () => std(0x7a3a3a, 0.45)),
        wool = once('wool', () => std(0x5a5148, 1, { map: mats.jute.map }));
      for (let i = 0; i < 5; i++) {
        const a = 2.1 + i * 0.62,
          y = 0.175 + (i % 2) * 0.012;
        b.turn(on, [[0, 0], [0.026, 0.006], [0.034, 0.024], [0.022, 0.044], [0.005, 0.056], [0.004, 0.07], [0, 0.071]], sin(a) * 0.14, y, cos(a) * 0.14, { k: 3, s: 16, rx: 0.5 * sin(i * 3), rz: 0.6 * cos(i * 5) }); // prettier-ignore
      }
      b.add(new THREE.SphereGeometry(0.05, 20, 14), wool, -0.12, 0.2, 0.08);
      b.add(new THREE.CircleGeometry(0.22, 30).rotateX(-PI / 2), mats.dark, 0, 0.13, 0);
    }
    b.done(G);
    const lid = new THREE.Group(),
      L = new Bench();
    woven((t) => [0.266 * cos(t * 1.45), 0.012 + 0.075 * sin(t * 1.5)], 18, 26, L);
    L.ring(mats.cane, 0.264, 0.01, 0, 0.01, 0, { s: 48 });
    L.ring(mats.cane, 0.026, 0.007, 0, 0.102, 0, { rx: 0, q: 7 });
    L.done(lid);
    G.add(lid);
    return {
      g: G,
      slot: V(0.03, 0.2, 0.06),
      size: { w: 0.56, h: 0.4, d: 0.52 },
      noisy: 0.12,
      sound: 'grass',
      pose(v) {
        const a = ease(0, 0.35, v),
          s = ease(0.15, 0.75, v),
          d = ease(0.55, 1, v);
        lid.position.set(-0.12 * s - 0.17 * d, 0.288 + 0.07 * a - 0.245 * d, -0.03 * s);
        lid.rotation.z = 0.3 * a + 0.85 * d;
      },
    };
  },
  // the spice shelf: tins in rows. The front ones are pushed aside, and something stood behind them
  tins(o, r) {
    const W = 0.74,
      H = 0.98,
      D = 0.24,
      G = new THREE.Group(),
      b = new Bench(),
      m = mats.wood,
      ys = [0.17, 0.47, 0.76];
    for (const s of [-1, 1]) b.box(m, 0.024, H, D, s * (W / 2 - 0.012), H / 2, 0);
    for (const y of ys) b.box(m, W - 0.03, 0.02, D - 0.01, 0, y, 0);
    b.box(m, W - 0.03, H - 0.16, 0.012, 0, H / 2 + 0.06, -D / 2 + 0.008);
    for (const y of ys) b.box(mats.woodDark, W - 0.03, 0.02, 0.012, 0, y + 0.03, D / 2 - 0.008);
    b.add(
      relief(W, 0.07, 0.012, (X, Y) => vine(X, Y, 11), 70, 10),
      m,
      0,
      H - 0.01,
      D / 2 + 0.002,
    );
    for (let k = 0; k < 3; k++)
      for (let i = 0; i < 6; i++) {
        if (k === 1 && i > 0 && i < 5) continue;
        if (r() < 0.12) continue;
        const R = 0.036 + r() * 0.014,
          h = 0.09 + r() * 0.08;
        dabba(b, [mats.bare, mats.brass, mats.bare, mats.tinRed][(r() * 4) | 0], R, min(h, k === 2 ? 0.12 : 0.2), -0.29 + i * 0.116, ys[k] + 0.01, 0.0 + (r() - 0.5) * 0.04); // prettier-ignore
      }
    b.done(G);
    const mv = [0, 1, 2, 3].map((i) => {
      const g = new THREE.Group(),
        t = new Bench(),
        R = 0.04 + (i % 2) * 0.006,
        h = 0.12 + ((i * 7) % 3) * 0.025;
      dabba(t, i % 3 ? mats.bare : mats.brass, R, h, 0, 0, 0);
      const lab = once('spice' + i, () =>
        std(0xffffff, 0.9, {
          map: paper(
            (c, w, hh) => {
              c.fillStyle = '#b8a780';
              c.fillRect(0, 0, w, hh);
              c.fillStyle = '#2a1c14';
              c.font = '700 40px "Tiro Devanagari Hindi","Noto Sans Devanagari","Nirmala UI",serif';
              c.textAlign = 'center';
              c.fillText(['हल्दी', 'जीरा', 'मिर्च', 'धनिया'][i], w / 2, hh * 0.68);
            },
            128,
            64,
          ),
        }),
      );
      t.add(
        new THREE.CylinderGeometry(R * 1.012, R * 1.012, 0.034, 14, 1, true, -0.8, 1.6),
        lab,
        0,
        h * 0.42,
        0,
      );
      t.done(g);
      G.add(g);
      return { g, x: -0.174 + i * 0.116, R };
    });
    return {
      g: G,
      slot: V(0, ys[1] + 0.011, -0.02),
      size: { w: W, h: H + 0.03, d: D + 0.02 },
      noisy: 1,
      sound: 'clatter',
      pose(v) {
        mv.forEach((t, i) => {
          const s = i < 2 ? -1 : 1,
            e = ease(0.1 * (i % 2 ? 2 - i : i - 1) + 0.05, 0.75 + 0.05 * i, v),
            inner = i === 1 || i === 2;
          t.g.position.set(
            t.x + s * e * (inner ? 0.085 : 0.035),
            ys[1] + 0.01,
            0.035 + e * (inner ? 0.035 : -0.05),
          );
          t.g.rotation.y = -s * e * 1.4 + (i - 1) * 0.2;
        });
      },
    };
  },
  // a jute sack of grain: the neck is untied and rolled down
  sack(o, r) {
    const G = new THREE.Group(),
      N = 40,
      M = 26,
      shape = (v) => {
        const P = [];
        for (let j = 0; j <= M; j++) {
          const t = j / M;
          let R, y;
          if (t < 0.62) {
            const q = t / 0.62;
            R = 0.2 * sqrt(clamp(1 - (1 - min(1, q * 3.2)) ** 2)) + 0.045 * sin(q * PI);
            y = 0.4 * q ** 1.15;
          } else {
            const q = (t - 0.62) / 0.38,
              // closed: gathered to a neck, then a ruff. Open: rolled outward
              rc = q < 0.45 ? 0.2 - 0.165 * ease(0, 0.45, q) : 0.035 + 0.075 * ease(0.45, 1, q),
              yc = 0.4 + q * 0.19,
              a = q * 4.4,
              ro = 0.2 + 0.026 * (1 - cos(a)) * (1 + q * 0.2),
              yo = 0.4 + 0.045 * sin(min(a, 1.57)) - 0.035 * ease(1.57, 4.4, a) + 0.012 * sin(a);
            R = rc + (ro - rc) * v;
            y = yc + (yo - yc) * v;
          }
          for (let i = 0; i <= N; i++) {
            const a = (i / N) * PI * 2,
              top = clamp((t - 0.5) * 3),
              n = (noise(sin(a) * 2.2 + 9, cos(a) * 2.2 + y * 7 + 9) - 0.5) * 0.05,
              f = 0.013 * sin(a * 9 + y * 4) * top * (1 - v * 0.6),
              k = R + (n + f) * min(1, t * 6) * (R > 0.06 ? 1 : 0.4);
            P.push(sin(a) * k * 1.06, y + 0.012 * sin(a * 2 + 1) * top, cos(a) * k * 0.95);
          }
        }
        return new Float32Array(P);
      },
      A = shape(0),
      B = shape(1),
      geo = (p) => {
        const g = new THREE.BufferGeometry(),
          U = [],
          I = [];
        for (let j = 0; j <= M; j++) for (let i = 0; i <= N; i++) U.push((i / N) * 2, (j / M) * 1.1);
        for (let j = 0; j < M; j++)
          for (let i = 0; i < N; i++) {
            const k = j * (N + 1) + i;
            I.push(k, k + 1, k + N + 1, k + 1, k + N + 2, k + N + 1);
          }
        g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
        g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
        g.setIndex(I);
        g.computeVertexNormals();
        return g;
      },
      g = geo(A);
    g.morphAttributes.position = [new THREE.Float32BufferAttribute(B, 3)];
    g.morphAttributes.normal = [geo(B).attributes.normal];
    const s = new THREE.Mesh(
      g,
      once('sackM', () => mats.jute.clone()),
    );
    s.morphTargetInfluences = [0];
    s.castShadow = s.receiveShadow = true;
    G.add(s);
    const top = new THREE.CircleGeometry(0.205, 30, 0, PI * 2).rotateX(-PI / 2),
      grain = new THREE.Mesh(top, mats.grain);
    grain.position.y = 0.385;
    grain.receiveShadow = true;
    G.add(grain);
    const tie = new THREE.Group(),
      T = new Bench();
    for (let i = 0; i < 3; i++)
      T.ring(mats.cane, 0.04, 0.005, 0, i * 0.008, 0, { s: 22, q: 6, rx: PI / 2 + 0.06 * i });
    T.tube(mats.cane, [[0.03, 0.008, 0.03], [0.05, -0.02, 0.06], [0.055, -0.07, 0.085]], 0.004, 14, 6); // prettier-ignore
    T.done(tie);
    G.add(tie);
    G.rotation.y = 0;
    void r;
    return {
      g: G,
      slot: V(0.01, 0.388, 0.03),
      size: { w: 0.5, h: 0.6, d: 0.46 },
      noisy: 0.08,
      sound: 'grass',
      pose(v) {
        const e = ease(0.2, 1, v),
          d = ease(0.05, 0.4, v);
        s.morphTargetInfluences[0] = e;
        grain.visible = v > 0.15;
        // the string falls beside it
        tie.position.set(0.25 * d, 0.48 - 0.47 * d * d, 0.12 * d);
        tie.scale.setScalar(1 + d * 0.3);
      },
    };
  },
  // the wedding chest: iron bands, studs, and a carved front
  chest(o, r) {
    const W = 1.04,
      H = 0.58,
      D = 0.54,
      h = 0.42,
      m = mats.wood,
      k = mats.woodDark,
      I = mats.iron,
      b = new Bench(),
      G = new THREE.Group();
    for (const s of [-1, 1]) {
      b.box(m, W, h - 0.05, 0.026, 0, h / 2 + 0.025, s * (D / 2 - 0.013), { r: 0.006 });
      b.box(m, 0.026, h - 0.05, D - 0.05, s * (W / 2 - 0.013), h / 2 + 0.025, 0, { r: 0.006 });
      b.box(k, 0.09, 0.055, D + 0.01, s * (W / 2 - 0.07), 0.028, 0, { r: 0.01 });
    }
    b.box(m, W - 0.04, 0.02, D - 0.04, 0, 0.07, 0);
    b.box(k, W + 0.02, 0.045, D + 0.02, 0, 0.075, 0, { r: 0.012 });
    b.add(
      relief(W - 0.24, 0.25, 0.015, (X, Y) => lotus(Y, X, 2.9), 110, 40),
      k,
      0,
      0.255,
      D / 2,
    );
    const stud = (B, x, y, z) =>
      B.add(new THREE.SphereGeometry(0.009, 10, 6, 0, 7, 0, PI / 2), I, x, y, z, PI / 2);
    for (const x of [-0.45, 0.45]) {
      b.box(I, 0.045, h - 0.06, 0.005, x, h / 2 + 0.03, D / 2 + 0.003, { r: 0.0015 });
      for (let i = 0; i < 5; i++) stud(b, x, 0.12 + i * 0.066, D / 2 + 0.005);
    }
    for (const s of [-1, 1]) b.ring(I, 0.055, 0.008, s * (W / 2 + 0.012), 0.27, 0, { rx: 0, ry: PI / 2, rz: PI, arc: PI, q: 7 }); // prettier-ignore
    b.box(mats.dark, W - 0.06, 0.004, D - 0.06, 0, 0.083, 0, { r: 0 });
    if (!o.bare) {
      const b = o.inn;
      folded(b, mats.cloth(0), 0.44, 0.15, 0.4, -0.23, 0.086, 0, 0.03, 4);
      folded(b, mats.cloth((r() * 6) | 0), 0.4, 0.17, 0.38, 0.24, 0.086, 0, -0.05, 7);
      crumpled(b, mats.cloth((r() * 6) | 0), 0.56, 0.4, 0.08, -0.14, 0.23, -0.02, r() * 9);
      lota(b, mats.brass, -0.38, 0.25, 0.12, 1.1);
      for (let i = 0; i < 5; i++)
        bangle(b, mats.brass, 0.36 + r() * 0.05, 0.262 + i * 0.005, -0.1 + r() * 0.06);
    }
    b.done(G);
    const lid = new THREE.Group(),
      L = new Bench(),
      lh = H - h;
    // a bowed lid of five staves
    for (let i = 0; i < 6; i++) {
      const a = -0.72 + i * 0.288,
        R = 0.42;
      L.box(m, W, 0.026, 0.124, 0, lh - 0.03 - R * (1 - cos(a)), R * sin(a) * 0.93, { rx: a, r: 0.004 });
    }
    for (const s of [-1, 1]) {
      const sh = new THREE.Shape();
      sh.moveTo(-D / 2 + 0.01, 0);
      sh.lineTo(D / 2 - 0.01, 0);
      for (let i = 0; i <= 10; i++) {
        const a = 0.62 - i * 0.124;
        sh.lineTo(0.4 * sin(a) * 1.05, lh - 0.035 - 0.42 * (1 - cos(a)));
      }
      const g = new THREE.ExtrudeGeometry(sh, { depth: 0.024, bevelEnabled: false });
      g.rotateY(PI / 2);
      metres(g, 1.2, 2);
      L.add(g, m, s * (W / 2 - 0.013) - 0.012, 0, 0);
    }
    for (const s of [-1, 1]) L.box(m, W, 0.045, 0.024, 0, 0.0225, s * (D / 2 - 0.012), { r: 0.005 });
    for (const x of [-0.45, 0.45])
      for (let i = 0; i < 6; i++) {
        const a = -0.72 + i * 0.288;
        L.box(I, 0.045, 0.005, 0.12, x, lh - 0.0135 - 0.42 * (1 - cos(a)), 0.433 * sin(a) * 0.93, {
          rx: a,
          r: 0.001,
        });
        L.add(new THREE.SphereGeometry(0.009, 10, 6, 0, 7, 0, PI / 2), I, x, lh - 0.011 - 0.42 * (1 - cos(a)), 0.434 * sin(a) * 0.93); // prettier-ignore
      }
    L.box(I, 0.06, 0.12, 0.007, 0, -0.01, D / 2 + 0.006, { r: 0.002 });
    L.cyl(mats.brass, 0.022, 0.022, 0.005, 0, -0.03, D / 2 + 0.012, { rx: PI / 2 });
    L.done(lid);
    lid.children.forEach((q) => q.geometry.translate(0, 0, D / 2));
    lid.position.set(0, h, -D / 2);
    G.add(lid);
    return {
      g: G,
      slot: V(0.12, 0.268, 0.08),
      size: { w: W + 0.03, h: H, d: D + 0.03 },
      noisy: 0.65,
      sound: 'creak',
      pose(v) {
        lid.rotation.x = -1.85 * ease(0, 1, v);
      },
    };
  },
};
export const KINDS = Object.keys(make);
let seedN = 5;
// opts: seed, bare (almost empty), mirror (almirah), red (almirah, trunk), drawer 0..2, water and scale (matka)
export function makeBox(kind, opts = {}) {
  const r = rand((opts.seed ?? seedN++) * 7919 + 13);
  r();
  r();
  const inn = new Bench(),
    q = make[kind]({ ...opts, inn }, r),
    // what lies in it is only drawn while it is open
    inside = inn.done(),
    B = {
      kind,
      v: 0,
      g: q.g,
      slot: q.slot,
      size: q.size,
      noisy: q.noisy,
      sound: q.sound,
      // 0 shut, 1 open: call it every frame while it moves
      open(v) {
        B.v = v = clamp(v);
        q.pose(v, B);
        inside.visible = v > 0.01;
        for (const o of B.held) o.visible = v > 0.04;
      },
      held: [],
      inn: inside,
      // lay a thing inside. It is only drawn while the box is open, and it moves with the drawer
      put(o) {
        const p = B.slot.clone();
        if (q.at) p.sub(q.at.position);
        else p.divide(q.g.scale);
        (q.at || q.g).add(o);
        o.position.copy(p);
        B.held.push(o);
        o.visible = B.v > 0.04;
        return o;
      },
      take(o = B.held[0]) {
        B.held = B.held.filter((e) => e !== o);
        o?.removeFromParent();
        return o;
      },
    };
  (q.at || q.g).add(inside);
  q.g.name = 'box_' + kind;
  B.open(0);
  return B;
}

/* ---------- the six things ---------- */
const diyaClay = (b, x, y, z, ry = 0, k = 1, rx = 0) =>
  b.turn(
    mats.clay,
    [
      [0, 0.003],
      [0.022, 0],
      [0.03, 0.006],
      [0.044, 0.024],
      [0.0445, 0.029],
      [0.04, 0.029],
      [0.026, 0.012],
      [0, 0.009],
    ],
    x,
    y,
    z,
    {
      k: 4,
      s: 36,
      ry,
      rx,
      f(p) {
        // pinched at one side: that is where the wick lies
        for (let i = 0; i < p.count; i++) {
          const X = p.getX(i),
            Y = p.getY(i),
            Z = p.getZ(i),
            a = atan2(X, Z),
            e = Math.exp(-((a / 0.42) ** 2)) * clamp(Y / 0.029);
          p.setXYZ(i, X * (1 - 0.35 * e) * k, (Y + 0.004 * e) * k, Z * (1 + 0.42 * e) * k);
        }
      },
    },
  );
const wick = (b, x, y, z, ry = 0, burnt = 1) => {
  const s = sin(ry),
    c = cos(ry),
    at = (d, h) => [x + s * d, y + h, z + c * d];
  b.tube(mats.cotton, [at(-0.01, 0.013), at(0.02, 0.016), at(0.045, 0.031), at(0.058, 0.037)], 0.0027, 14, 6);
  if (burnt) b.add(new THREE.SphereGeometry(0.0034, 8, 6), mats.dark, ...at(0.059, 0.038));
};
const label = (key, w, h, f) => once(key, () => std(0xffffff, 0.85, { map: paper(f, w, h) }));
const item = {
  // a cotton pouch, tied; the salt has come through the cloth
  salt(b) {
    const w = once('saltcloth', () =>
      std(0xc9c1ae, 0.96, { map: rep(weave('#ffffff', '#c4bba6'), 14, 9), side: 2 }),
    );
    const fold = (p) => {
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i),
          y = p.getY(i),
          z = p.getZ(i),
          a = atan2(x, z),
          t = clamp((y - 0.028) / 0.04),
          f = 1 + 0.17 * sin(a * 9 + 1) * t + 0.07 * (noise(x * 60 + 40, z * 60 + y * 50 + 40) - 0.5);
        p.setXYZ(i, x * f, y + 0.004 * sin(a * 5) * clamp((y - 0.08) * 30), z * f * 0.94);
      }
    };
    b.turn(w, [[0, 0.002], [0.03, 0], [0.045, 0.014], [0.046, 0.034], [0.034, 0.055], [0.013, 0.068], [0.011, 0.074], [0.022, 0.09], [0.03, 0.098]], 0, 0, 0, { k: 5, s: 54, f: fold }); // prettier-ignore
    for (let i = 0; i < 3; i++)
      b.ring(mats.thread, 0.0135, 0.0021, 0, 0.068 + i * 0.0035, 0, { s: 20, q: 6 });
    b.tube(mats.thread, [[0.012, 0.072, 0.005], [0.03, 0.068, 0.018], [0.042, 0.045, 0.032], [0.047, 0.022, 0.034]], 0.0017, 20, 5); // prettier-ignore
    // grains around the neck and at its foot
    const c = once('saltgrain', () => std(0xe9e6df, 0.35)),
      r = rand(3);
    for (let i = 0; i < 46; i++) {
      const a = r() * 7,
        d = i < 16 ? r() * 0.016 : 0.045 + r() * 0.022,
        s = 0.0016 + r() * 0.0018;
      b.add(new THREE.BoxGeometry(s, s, s), c, sin(a) * d, i < 16 ? 0.085 : s / 2, cos(a) * d, 0, a, 0);
    }
    b.add(new THREE.CircleGeometry(0.02, 18).rotateX(-PI / 2), c, 0, 0.0835, 0);
  },
  // a small glass bottle, nearly full of black mustard
  mustard(b, g) {
    b.cyl(mats.woodPale, 0.0135, 0.0115, 0.022, 0, 0.097, 0, { s: 16 });
    const n = 420,
      I = new THREE.InstancedMesh(new THREE.SphereGeometry(0.0021, 6, 5), std(0xffffff, 0.45), n),
      M = new THREE.Matrix4(),
      c = new THREE.Color(),
      r = rand(8);
    for (let i = 0; i < n; i++) {
      const a = i * 2.399,
        y = 0.006 + (i / n) * 0.054,
        R = (i > n * 0.86 ? 0.0275 * sqrt(r()) : 0.0275) * (y > 0.056 ? 0.96 : 1);
      M.makeTranslation(sin(a) * R, i > n * 0.86 ? 0.06 + r() * 0.002 : y, cos(a) * R);
      I.setMatrixAt(i, M);
      I.setColorAt(i, c.setHSL(0.05 + r() * 0.04, 0.5, 0.012 + r() * r() * 0.05));
    }
    g.add(I);
    b.cyl(
      once('seedcore', () => std(0x1c110a, 0.9)),
      0.027,
      0.027,
      0.054,
      0,
      0.033,
      0,
      { s: 20 },
    );
    b.add(new THREE.CylinderGeometry(0.0312, 0.0312, 0.026, 16, 1, true, -0.9, 1.8), label('mustardL', 128, 64, (c2, w, h) => { c2.fillStyle = '#c4ae78'; c2.fillRect(0, 0, w, h); c2.strokeStyle = '#7a2a1a'; c2.lineWidth = 3; c2.strokeRect(5, 5, w - 10, h - 10); c2.fillStyle = '#3a1a10'; c2.font = '700 34px "Tiro Devanagari Hindi","Noto Sans Devanagari","Nirmala UI",serif'; c2.textAlign = 'center'; c2.fillText('सरसों', w / 2, h * 0.66); }), 0, 0.034, 0); // prettier-ignore
    const glass = new THREE.Mesh(
      new THREE.LatheGeometry(
        curve([[0, 0.001], [0.028, 0.001], [0.0305, 0.006], [0.0305, 0.064], [0.024, 0.076], [0.0145, 0.082], [0.0145, 0.098], [0.017, 0.1], [0.0165, 0.103]], 4).map((p) => new THREE.Vector2(...p)), // prettier-ignore
        32,
      ),
      once('glass', () => std(0xbfd0c4, 0.05, { transparent: true, opacity: 0.2, depthWrite: false, side: 2, envMapIntensity: 1.6 })), // prettier-ignore
    );
    glass.renderOrder = 2;
    g.add(glass);
    g.userData.lie = 1;
  },
  // red and yellow thread, wound on a stick of wood
  thread(b) {
    const pts = [],
      y2 = once('threadY', () => std(0xb98420, 0.85));
    for (let i = 0; i <= 260; i++) {
      const t = i / 260,
        a = t * PI * 2 * 15,
        w = sin(t * PI * 5),
        R = 0.0215 + 0.006 * sin(t * PI) + 0.0014 * sin(a * 3);
      pts.push([w * 0.03, 0.03 + cos(a) * R, sin(a) * R]);
    }
    b.tube(mats.thread, pts, 0.0024, 520, 5);
    b.tube(y2, pts.map(([x, y, z], i) => [x + 0.004 * cos(i * 0.4), 0.03 + (y - 0.03) * 1.05, z * 1.05]).filter((_, i) => i % 3 === 0), 0.0011, 300, 4); // prettier-ignore
    b.add(new THREE.CapsuleGeometry(0.0185, 0.044, 6, 18), mats.thread, 0, 0.03, 0, 0, 0, PI / 2);
    b.cyl(mats.woodPale, 0.0075, 0.0075, 0.118, 0, 0.03, 0, { rz: PI / 2, s: 14 });
    for (const s of [-1, 1])
      b.add(new THREE.SphereGeometry(0.0095, 12, 9), mats.woodPale, s * 0.058, 0.03, 0);
    b.tube(mats.thread, [[0.02, 0.01, 0.024], [0.03, 0.003, 0.045], [0.0, 0.0025, 0.062], [-0.035, 0.0025, 0.05], [-0.05, 0.0025, 0.066]], 0.0021, 40, 5); // prettier-ignore
  },
  // a little brass pot of ghee, its lid tied down with a rag
  ghee(b) {
    b.turn(mats.brass, [[0, 0.003], [0.024, 0], [0.028, 0.004], [0.041, 0.022], [0.042, 0.038], [0.031, 0.053], [0.029, 0.058], [0.033, 0.064], [0.031, 0.065], [0.027, 0.058], [0, 0.056]], 0, 0, 0, { k: 5, s: 40 }); // prettier-ignore
    for (const y of [0.02, 0.041])
      b.ring(mats.brass, y < 0.03 ? 0.0405 : 0.0405, 0.0014, 0, y, 0, { s: 40, q: 5 });
    b.turn(once('gheeM', () => std(0xd9a83e, 0.28)), [[0.029, 0.058], [0.024, 0.0615], [0.014, 0.064], [0, 0.0635]], 0, 0, 0, { k: 4, s: 30, f: (p) => { for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + 0.003 * noise(p.getX(i) * 120 + 20, p.getZ(i) * 120 + 20)); } }); // prettier-ignore
    b.tube(once('gheeM'), [[0.028, 0.062, 0.006], [0.0345, 0.062, 0.009], [0.036, 0.052, 0.01], [0.0425, 0.036, 0.012], [0.0425, 0.028, 0.0125]], 0.0028, 18, 7); // prettier-ignore
    // the handle, up
    b.ring(mats.brass, 0.034, 0.002, 0, 0.06, 0, { rx: 0, arc: PI, q: 7, s: 28 });
    for (const s of [-1, 1]) b.add(new THREE.SphereGeometry(0.004, 9, 7), mats.brass, s * 0.034, 0.06, 0);
  },
  // a matchbox: half open, the heads are dark red
  matches(b) {
    const front = label('matchL', 192, 128, (c, w, h) => {
      c.fillStyle = '#a3281c';
      c.fillRect(0, 0, w, h);
      c.fillStyle = '#d9b65a';
      c.fillRect(8, 8, w - 16, h - 16);
      c.fillStyle = '#7e1a14';
      c.fillRect(12, 12, w - 24, h - 24);
      // a lamp with rays
      c.strokeStyle = '#d9b65a';
      c.lineWidth = 3;
      for (let i = 0; i < 13; i++) {
        const a = PI + (i / 12) * PI;
        c.beginPath();
        c.moveTo(w / 2 + cos(a) * 26, 64 + sin(a) * 26);
        c.lineTo(w / 2 + cos(a) * 44, 64 + sin(a) * 44);
        c.stroke();
      }
      c.fillStyle = '#f0d58a';
      c.beginPath();
      c.ellipse(w / 2, 52, 7, 15, 0, 0, 7);
      c.fill();
      c.beginPath();
      c.ellipse(w / 2, 66, 24, 9, 0, 0, PI);
      c.fill();
      c.font = '700 28px "Tiro Devanagari Hindi","Noto Sans Devanagari","Nirmala UI",serif';
      c.textAlign = 'center';
      c.fillText('दीपशिखा', w / 2, 108);
      c.globalAlpha = 0.25;
      c.fillStyle = '#000';
      for (let i = 0; i < 60; i++) c.fillRect((i * 37) % w, (i * 53) % h, 1 + (i % 9), 1);
    });
    const blue = once('matchB', () => std(0x26364c, 0.9)),
      strike = once('strike', () => std(0x2a1512, 0.98)),
      W = 0.074,
      H = 0.022,
      D = 0.05;
    for (const y of [0.0008, H - 0.0008]) b.box(blue, W, 0.0016, D, 0, y, 0, { r: 0 });
    for (const s of [-1, 1]) b.box(strike, W, H, 0.0016, 0, H / 2, s * (D / 2), { r: 0 });
    b.add(new THREE.PlaneGeometry(W - 0.001, D - 0.001).rotateX(-PI / 2), front, 0, H + 0.0004, 0);
    const x = 0.028;
    b.box(blue, W, 0.0014, D - 0.006, x, 0.003, 0, { r: 0 });
    for (const s of [-1, 1]) {
      b.box(blue, W, H - 0.006, 0.0014, x, H / 2, s * (D / 2 - 0.004), { r: 0 });
      b.box(blue, 0.0014, H - 0.006, D - 0.006, x + (s * W) / 2, H / 2, 0, { r: 0 });
    }
    const st = mats.woodPale,
      hd = once('matchhead', () => std(0x5a1512, 0.8));
    for (let i = 0; i < 13; i++) {
      const z = -0.018 + (i % 7) * 0.006,
        y = 0.008 + floor(i / 7) * 0.004,
        dx = x - 0.004 + 0.002 * sin(i * 7);
      b.box(st, 0.056, 0.0023, 0.0023, dx, y, z, { r: 0 });
      b.add(new THREE.SphereGeometry(0.0024, 7, 6), hd, dx + 0.029, y, z);
    }
    // one has fallen out
    b.box(st, 0.056, 0.0023, 0.0023, 0.035, 0.0013, 0.047, { r: 0, ry: 0.4 });
    b.add(new THREE.SphereGeometry(0.0024, 7, 6), hd, 0.062, 0.0016, 0.0357);
  },
  // four clay lamps, one in the other, tied with red thread. n: 1 = a single one
  diya(b, g, o) {
    const n = o.n ?? 4;
    for (let i = 0; i < n; i++)
      diyaClay(b, 0.0015 * sin(i * 4), i * 0.0125, 0.0015 * cos(i * 3), (n > 1 ? 0.12 : 0) * sin(i * 5), 1);
    wick(b, 0, (n - 1) * 0.0125, 0);
    if (n > 1) {
      const t = (n - 1) * 0.0125 + 0.029;
      for (const [a, k] of [
        [0.0, 1],
        [PI / 2, 1],
      ]) {
        const s = sin(a + 1.2) * k,
          c = cos(a + 1.2);
        b.tube(mats.thread, [[-s * 0.02, 0.0015, -c * 0.02], [-s * 0.037, 0.012, -c * 0.037], [-s * 0.047, t * 0.6, -c * 0.047], [-s * 0.045, t + 0.002, -c * 0.045], [0, t - 0.004, 0], [s * 0.045, t + 0.002, c * 0.045], [s * 0.047, t * 0.6, c * 0.047], [s * 0.037, 0.012, c * 0.037], [s * 0.02, 0.0015, c * 0.02]], 0.0016, 60, 5); // prettier-ignore
      }
      for (const s of [-1, 1])
        b.ring(mats.thread, 0.0075, 0.0015, s * 0.008, t - 0.001, 0.004, {
          rx: 1.2,
          rz: s * 0.4,
          s: 16,
          q: 5,
        });
    }
  },
};
export const ITEMS = Object.keys(item);
export function makeItem(kind, o = {}) {
  const g = new THREE.Group(),
    b = new Bench();
  item[kind](b, g, o);
  b.done(g);
  g.name = 'item_' + kind;
  g.traverse((q) => q.isMesh && !q.material.transparent && (q.castShadow = q.receiveShadow = true));
  g.scale.setScalar(o.scale ?? 1.15);
  return g;
}
// a burning lamp for the shelf: the flame is a mesh of its own, `flame`
export function makeDiya(flameM) {
  const g = new THREE.Group(),
    b = new Bench();
  diyaClay(b, 0, 0, 0);
  wick(b, 0, 0, 0);
  b.add(
    new THREE.CircleGeometry(0.034, 24).rotateX(-PI / 2),
    once('oil', () => std(0x3a2408, 0.08)),
    0,
    0.0215,
    0,
  );
  b.done(g);
  if (flameM) {
    const f = new THREE.Mesh(flameShape(), flameM);
    f.position.set(0, 0.04, 0.059);
    g.add(f);
    g.userData.flame = f;
  }
  return g;
}
export const flameShape = () =>
  once(
    'flameG',
    () =>
      new THREE.LatheGeometry(
        curve([[0, -0.003], [0.0045, 0.002], [0.0058, 0.008], [0.004, 0.018], [0.0015, 0.027], [0, 0.031]], 4).map((p) => new THREE.Vector2(...p)), // prettier-ignore
        14,
      ),
  );
