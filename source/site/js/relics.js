// The old Indian things the story of chapters 2 to 4 is told with: what falls, what is eaten, what is wound, rung and turned.
import * as THREE from 'three';
import { Bench, mats, relief, vine, lotus } from './containers.js';
import { sculpt, cone, ell, smin } from './sdf.js';
import { paper, noise } from './textures.js';
const { sin, cos, PI, max, min, abs, random, atan2, hypot } = Math;
const std = (color, roughness = 0.6, o = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...o });
const keep = {},
  once = (k, f) => (keep[k] ??= f());
const tex = (f, w, h) => {
  const t = paper(f, w, h);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
};

/* ---------- things that fall ---------- */
const lota = [[0, 0], [0.034, 0], [0.04, 0.008], [0.072, 0.045], [0.07, 0.085], [0.04, 0.112], [0.038, 0.122], [0.058, 0.138], [0.055, 0.14], [0.034, 0.122], [0.032, 0.112], [0, 0.05]]; // prettier-ignore
export const things = {
  // unglazed clay, thin as a biscuit
  pot() {
    const b = new Bench(),
      s = 0.9 + random() * 0.35;
    b.turn(mats.clay, [[0, 0.002], [0.045, 0], [0.085, 0.05], [0.083, 0.095], [0.05, 0.13], [0.047, 0.142], [0.066, 0.158], [0.062, 0.16], [0.042, 0.142], [0, 0.03]], 0, 0, 0, { k: 3, s: 26 }); // prettier-ignore
    const g = b.done();
    g.scale.setScalar(s);
    return g;
  },
  lota(m = mats.brass, s = 1) {
    const b = new Bench();
    b.turn(m, lota, 0, 0, 0, { k: 3, s: 30 });
    const g = b.done();
    g.scale.setScalar(s);
    return g;
  },
  // the jar for pickle and salt: brown glaze above, bare below, a cloth tied over the mouth
  jar() {
    const b = new Bench(),
      top = once('glaze', () => std(0x4a2410, 0.16)),
      low = once('bisque', () => std(0xb5a98e, 0.45)),
      n = 28;
    b.turn(low, [[0, 0], [0.056, 0], [0.066, 0.012], [0.07, 0.07], [0.07, 0.095]], 0, 0, 0, { k: 2, s: n }); // prettier-ignore
    b.turn(top, [[0.0705, 0.092], [0.068, 0.12], [0.05, 0.145], [0.042, 0.152], [0.042, 0.165], [0.05, 0.17], [0, 0.172]], 0, 0, 0, { k: 2, s: n }); // prettier-ignore
    b.turn(
      mats.cotton,
      [
        [0, 0.182],
        [0.03, 0.181],
        [0.052, 0.172],
        [0.05, 0.156],
        [0.064, 0.138],
      ],
      0,
      0,
      0,
      {
        k: 3,
        s: 44,
        f(p) {
          for (let i = 0; i < p.count; i++) {
            const y = p.getY(i),
              k = 1 + 0.12 * sin(atan2(p.getX(i), p.getZ(i)) * 11) * max(0, (0.165 - y) / 0.03);
            p.setX(i, p.getX(i) * k);
            p.setZ(i, p.getZ(i) * k);
          }
        },
      },
    );
    b.ring(mats.thread, 0.052, 0.003, 0, 0.158, 0, { s: 24, q: 5 });
    return b.done();
  },
  frame() {
    const b = new Bench();
    for (const s of [-1, 1]) {
      b.box(mats.woodDark, 0.04, 0.46, 0.03, s * 0.17, 0, 0);
      b.box(mats.woodDark, 0.38, 0.04, 0.03, 0, s * 0.21, 0);
    }
    b.box(mats.news, 0.32, 0.4, 0.008, 0, 0, -0.008);
    return b.done();
  },
  // a hurricane lantern that has gone out
  lamp() {
    const b = new Bench(),
      m = mats.tin,
      g = once('lampglass', () =>
        std(0x2b2a24, 0.08, { transparent: true, opacity: 0.55, side: 2, depthWrite: false }),
      );
    b.turn(m, [[0, 0], [0.075, 0], [0.08, 0.01], [0.078, 0.045], [0.04, 0.06], [0.036, 0.085], [0, 0.086]], 0, 0, 0, { k: 2, s: 26 }); // prettier-ignore
    b.turn(m, [[0.05, 0.2], [0.052, 0.215], [0.03, 0.24], [0.034, 0.262], [0, 0.268]], 0, 0, 0, { k: 2, s: 24 }); // prettier-ignore
    b.turn(
      g,
      [
        [0.036, 0.086],
        [0.055, 0.125],
        [0.05, 0.165],
        [0.036, 0.2],
      ],
      0,
      0,
      0,
      { k: 3, s: 24 },
    );
    for (const s of [-1, 1]) b.tube(m, [[s * 0.074, 0.03, 0], [s * 0.092, 0.08, 0], [s * 0.088, 0.19, 0], [s * 0.045, 0.225, 0]], 0.006, 18, 6); // prettier-ignore
    b.ring(mats.iron, 0.085, 0.0025, 0, 0.225, 0, { rx: 0.35, arc: PI, s: 26, q: 5 });
    return b.done();
  },
};

/* ---------- food: a steel thali, two rotis with ghee, a lump of jaggery ---------- */
const rotiT = () =>
  once('roti', () =>
    tex(
      (c, w, h) => {
        c.fillStyle = '#b08a56';
        c.fillRect(0, 0, w, h);
        for (let i = 0; i < 260; i++) {
          c.fillStyle = `rgba(${220 + random() * 20},${185 + random() * 20},130,.12)`;
          c.beginPath();
          c.arc(random() * w, random() * h, 6 + random() * 14, 0, 7);
          c.fill();
        }
        for (let i = 0; i < 46; i++) {
          c.fillStyle = `rgba(${40 + random() * 40},${22 + random() * 16},8,${0.25 + random() * 0.45})`;
          c.beginPath();
          c.ellipse(random() * w, random() * h, 2 + random() * 9, 2 + random() * 6, random() * 3, 0, 7);
          c.fill();
        }
      },
      256,
      256,
    ),
  );
export function thali() {
  const g = new THREE.Group(),
    b = new Bench();
  b.turn(mats.bare, [[0, 0.004], [0.125, 0.003], [0.132, 0.008], [0.14, 0.026], [0.143, 0.026], [0.136, 0.004], [0.128, 0], [0, 0.0005]], 0, 0, 0, { k: 0, s: 44 }); // prettier-ignore
  b.done(g);
  const f = new Bench(),
    m = once('rotiM', () => std(0xffffff, 0.55, { map: rotiT(), side: 2 }));
  for (let i = 0; i < 2; i++) {
    const q = new THREE.CylinderGeometry(0.093, 0.093, 0.005, 40, 1),
      p = q.attributes.position;
    for (let j = 0; j < p.count; j++) {
      const x = p.getX(j),
        z = p.getZ(j),
        a = atan2(x, z),
        r = hypot(x, z) / 0.093,
        k = 1 + 0.035 * sin(a * 3 + i * 2) + 0.02 * sin(a * 7 + i);
      p.setXYZ(j, x * k, p.getY(j) + r * r * 0.006 * sin(a * 2 + i * 3) + r * r * 0.004, z * k);
    }
    q.computeVertexNormals();
    f.add(q, m, i * 0.014 - 0.02, 0.01 + i * 0.0075, i * 0.012 - 0.006, 0, i * 1.3, 0);
  }
  const s = new THREE.IcosahedronGeometry(0.021, 1);
  s.deleteAttribute('uv');
  s.setAttribute(
    'uv',
    new THREE.BufferAttribute(new Float32Array(s.attributes.position.count * 2).fill(0.5), 2),
  );
  s.scale(1.25, 0.75, 1);
  f.add(
    s,
    once('gur', () => std(0x4a2408, 0.38)),
    0.098,
    0.017,
    0.03,
    0.3,
    1,
    0,
  );
  const e = f.done();
  g.add(e);
  return { g, m: [e] };
}

/* ---------- a child's ball: rags, sewn round more rags ---------- */
export function ragBall(r = 0.085) {
  const map = tex(
    (c, w, h) => {
      const L = ['#6f1a1e', '#1f3a4a', '#8a6a2a', '#5b5a4c', '#3d1f3c', '#7a3c1c'];
      for (let i = 0; i < 8; i++)
        for (let j = 0; j < 4; j++) {
          c.fillStyle = L[(i * 5 + j * 3 + ((i * j) % 4)) % 6];
          c.fillRect((i * w) / 8, (j * h) / 4, w / 8 + 1, h / 4 + 1);
          c.fillStyle = 'rgba(214,190,140,.35)';
          if ((i + j) % 3 === 0)
            for (let q = 0; q < 12; q++)
              c.fillRect((i * w) / 8 + 6 + (q % 4) * 14, (j * h) / 4 + 8 + ((q / 4) | 0) * 18, 4, 5);
        }
      c.strokeStyle = '#cbbd9a';
      c.lineWidth = 2;
      c.setLineDash([5, 5]);
      for (let i = 0; i <= 8; i++) {
        c.beginPath();
        c.moveTo((i * w) / 8, 0);
        c.lineTo((i * w) / 8, h);
        c.stroke();
      }
      for (let j = 1; j < 4; j++) {
        c.beginPath();
        c.moveTo(0, (j * h) / 4);
        c.lineTo(w, (j * h) / 4);
        c.stroke();
      }
      c.setLineDash([]);
      for (let i = 0; i < 700; i++) {
        c.fillStyle = `rgba(${20 + random() * 30},${14 + random() * 20},8,${random() * 0.22})`;
        c.beginPath();
        c.arc(random() * w, random() * h, 2 + random() * 9, 0, 7);
        c.fill();
      }
    },
    512,
    256,
  );
  const g = new THREE.SphereGeometry(r, 40, 28),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) / r,
      y = p.getY(i) / r,
      z = p.getZ(i) / r,
      a = atan2(z, x),
      k = 1 - 0.035 * abs(cos(a * 4)) ** 12 + 0.02 * sin(x * 5 + y * 3) * cos(z * 4);
    p.setXYZ(i, x * r * k, y * r * k * 0.96, z * r * k);
  }
  g.computeVertexNormals();
  const o = new THREE.Mesh(g, std(0x857a6a, 0.98, { map, bumpMap: map, bumpScale: 1 }));
  o.castShadow = true;
  return o;
}

/* ---------- the clock that stopped: a carved case, numbers in Devanagari ---------- */
export const NUM = ['', '१', '२', '३', '४', '५', '६', '७', '८', '९', '१०', '११', '१२'];
export function clockCase() {
  const b = new Bench(),
    w = mats.woodDark;
  b.box(w, 0.36, 0.56, 0.15, 0, 0.29, -0.005, { r: 0.006 });
  b.box(w, 0.42, 0.035, 0.2, 0, 0.018, 0, { r: 0.008 });
  b.box(w, 0.42, 0.03, 0.2, 0, 0.58, 0, { r: 0.008 });
  // the crown
  b.add(
    relief(0.34, 0.11, 0.016, (x, y) => vine(x, y, 13), 60, 16),
    w,
    0,
    0.645,
    0.072,
  );
  b.box(w, 0.34, 0.1, 0.05, 0, 0.643, 0.044, { r: 0.012 });
  for (const s of [-1, 1]) {
    b.turn(w, [[0.014, 0], [0.018, 0.02], [0.012, 0.05], [0.017, 0.1], [0.012, 0.26], [0.018, 0.44], [0.013, 0.49], [0.018, 0.53]], s * 0.172, 0.035, 0.078, { k: 2, s: 14 }); // prettier-ignore
    b.turn(mats.brass, [[0, 0.05], [0.006, 0.046], [0.014, 0.026], [0.008, 0.008], [0.014, 0]], s * 0.175, 0.594, 0.02, { k: 2, s: 14 }); // prettier-ignore
  }
  // the ring round the glass
  b.ring(mats.brass, 0.134, 0.006, 0, 0.3807, 0.086, { rx: 0, s: 40, q: 7 });
  return b.done();
}

/* ---------- the box with the three wheels: old hill wood, iron and brass ---------- */
export function wheelBox() {
  const g = new THREE.Group(),
    lid = new THREE.Group(),
    b = new Bench(),
    l = new Bench(),
    w = mats.woodDark;
  b.box(w, 0.62, 0.26, 0.34, 0, 0.13, 0, { r: 0.004 });
  for (const s of [-1, 1]) {
    for (const z of [-0.173, 0.173]) {
      b.box(mats.brass, 0.045, 0.262, 0.006, s * 0.288, 0.131, z, { r: 0.001 });
      for (const y of [0.03, 0.13, 0.23])
        b.add(new THREE.SphereGeometry(0.006, 10, 8), mats.iron, s * 0.288, y, z + (z < 0 ? -0.003 : 0.003));
    }
    b.ring(mats.iron, 0.04, 0.005, s * 0.316, 0.13, 0, { rx: 0, ry: PI / 2, rz: PI, arc: PI, q: 7 });
    l.box(mats.brass, 0.04, 0.006, 0.36, s * 0.22, 0.037, -0.17, { r: 0.001 });
  }
  // the key hole: a small brass flower
  b.cyl(mats.brass, 0.032, 0.036, 0.012, 0, 0.045, -0.174, { rx: PI / 2, s: 28 });
  b.box(mats.dark, 0.007, 0.028, 0.004, 0, 0.041, -0.1815, { r: 0 });
  b.cyl(mats.dark, 0.006, 0.006, 0.004, 0, 0.054, -0.1815, { rx: PI / 2, s: 12 });
  l.box(w, 0.64, 0.035, 0.36, 0, 0.017, -0.17, { r: 0.005 });
  l.add(relief(0.38, 0.3, 0.012, lotus, 60, 46).rotateX(-PI / 2), w, 0, 0.034, -0.17);
  b.done(g);
  l.done(lid);
  return { g, lid };
}

/* ---------- a bell on a chain, as they hang at a shrine door. Origin at the hook ---------- */
export function shrineBell(i, drop = 0.29) {
  const g = new THREE.Group(),
    b = new Bench(),
    s = [1.16, 1.05, 0.95, 0.86][i],
    m = mats.brass.clone();
  m.color.set([0xb99a78, 0xd0b48c, 0xc8a878, 0xe0c8a0][i]);
  m.emissive = new THREE.Color(0xff8a30);
  m.emissiveIntensity = 0;
  const y = -drop - 0.17 * s;
  b.turn(m, [[0, 0.17], [0.022, 0.168], [0.046, 0.152], [0.058, 0.12], [0.062, 0.07], [0.07, 0.035], [0.09, 0.006], [0.094, 0], [0.086, 0.001], [0.062, 0.036], [0.054, 0.07], [0.04, 0.14], [0, 0.155]].map(([a, c]) => [a * s, c * s]), 0, y, 0, { k: 3, s: 40 }); // prettier-ignore
  for (const [r, h] of [
    [0.0635, 0.066],
    [0.0625, 0.074],
    [0.05, 0.15],
    [0.085, 0.012],
  ])
    b.ring(m, r * s, 0.0024, 0, y + h * s, 0, { s: 40, q: 6 });
  b.ring(m, 0.018, 0.005, 0, y + 0.182 * s, 0, { rx: 0, q: 8, s: 20 });
  // tongue
  b.cyl(mats.iron, 0.0035, 0.0035, 0.13 * s, 0, y + 0.075 * s, 0, { s: 8 });
  b.add(new THREE.SphereGeometry(0.016 * s, 16, 12), mats.iron, 0, y + 0.004, 0);
  // iron chain up to the beam
  const n = Math.floor((drop - 0.03) / 0.026);
  for (let k = 0; k < n; k++)
    b.ring(mats.iron, 0.013, 0.0028, 0, -0.012 - k * 0.026, 0, {
      rx: 0,
      ry: k % 2 ? PI / 2 : 0,
      q: 5,
      s: 12,
    });
  // red cloth tied on by somebody who asked for something
  for (let k = 0; k < 2; k++) {
    const q = new THREE.PlaneGeometry(0.034, 0.17, 3, 10),
      p = q.attributes.position;
    for (let j = 0; j < p.count; j++) {
      const v = 0.5 - p.getY(j) / 0.17;
      p.setX(j, p.getX(j) * (0.5 + 0.7 * v) + sin(v * 5 + i + k * 3) * 0.012 * v);
      p.setZ(j, sin(v * 7 + k * 2 + i * 2) * 0.012 * v + 0.012);
    }
    q.translate(0, -0.085, 0);
    q.computeVertexNormals();
    b.add(q, once('chunni', () => std(0x5a0f12, 0.92, { side: 2 })), k * 0.012 - 0.006, -drop + 0.03, 0, 0, k * 2.4 + i, k ? 0.12 : -0.1); // prettier-ignore
  }
  b.done(g);
  return { g, m };
}

/* ---------- a stone lion, as they sit before the small temples of the hills. Looks to +z ---------- */
let lionG = null;
export function stoneLion() {
  lionG ??= (() => {
    const f = (x, y, z) => {
      const X = abs(x);
      let d = cone(x, y, z, [0, 0.2, -0.13], [0, 0.44, 0.05], 0.15, 0.135); // trunk
      d = smin(d, ell(x, y, z, [0, 0.4, 0.13], [0.115, 0.14, 0.09]), 0.08); // chest
      d = smin(d, ell(X, y, z, [0.125, 0.13, -0.06], [0.075, 0.125, 0.15]), 0.04); // thighs
      d = smin(d, ell(X, y, z, [0.135, 0.03, 0.05], [0.05, 0.035, 0.09]), 0.03); // back feet
      d = smin(d, cone(X, y, z, [0.075, 0.38, 0.14], [0.08, 0.05, 0.2], 0.056, 0.045), 0.035); // fore legs
      d = smin(d, ell(X, y, z, [0.082, 0.032, 0.225], [0.054, 0.036, 0.07]), 0.02);
      for (const q of [-0.024, 0, 0.024])
        d = max(d, -(hypot(X - 0.082 - q * 1.1, (y - 0.03) * 0.5, z - 0.3) - 0.0065) - 0.0); // toes
      // the mane: rows of cut locks
      const a = atan2(x, y - 0.64),
        m =
          ell(x, y, z, [0, 0.61, 0.02], [0.175, 0.205, 0.15]) +
          0.013 * sin(a * 13 + z * 30 + 1.2 * sin(y * 20)) +
          0.004 * sin(y * 80 + a * 3);
      d = smin(d, m, 0.03);
      // the face stands out of it
      let h = ell(x, y, z, [0, 0.665, 0.11], [0.115, 0.115, 0.095]);
      h = smin(h, ell(x, y, z, [0, 0.635, 0.19], [0.068, 0.05, 0.062]), 0.035); // muzzle
      h = smin(h, ell(x, y, z, [0, 0.557, 0.165], [0.056, 0.026, 0.062]), 0.02); // lower jaw
      h = max(h, -ell(X, y, z, [0.05, 0.692, 0.2], [0.036, 0.026, 0.026])); // the hollows of the eyes
      h = smin(h, cone(X, y, z, [0.014, 0.708, 0.212], [0.092, 0.752, 0.165], 0.018, 0.011), 0.01); // brows, drawn together
      h = min(h, ell(X, y, z, [0.047, 0.69, 0.174], [0.021, 0.017, 0.022])); // eyes that bulge
      h = smin(h, ell(x, y, z, [0, 0.664, 0.243], [0.026, 0.018, 0.016]), 0.012); // nose
      d = min(d, h);
      d = max(d, -ell(x, y - 2.2 * x * x, z, [0, 0.597, 0.235], [0.062, 0.024, 0.085])); // the open mouth
      d = min(d, cone(X, y, z, [0.036, 0.622, 0.222], [0.034, 0.583, 0.228], 0.011, 0.003)); // teeth
      d = min(d, cone(X, y, z, [0.026, 0.567, 0.206], [0.028, 0.6, 0.212], 0.008, 0.003));
      d = min(d, ell(X, y, z, [0.012, 0.612, 0.224], [0.011, 0.014, 0.009]));
      d = smin(d, ell(X, y, z, [0.112, 0.775, 0.055], [0.03, 0.034, 0.02]), 0.015); // ears
      d = smin(d, cone(x, y, z, [0.06, 0.1, -0.24], [0.0, 0.42, -0.21], 0.024, 0.03), 0.02); // the tail lies up his back
      // two hundred years of rain
      return (
        d +
        (noise(x * 22 + 40, y * 22 + z * 17 + 40) - 0.5) * 0.014 +
        max(0, noise(x * 70 + 80, y * 70 + z * 50 + 80) - 0.72) * 0.022
      );
    };
    return sculpt(f, [-0.24, -0.02, -0.33], [0.24, 0.87, 0.33], 0.0115, (x, y, z, n) => {
      const a = noise(x * 9 + 20, y * 9 + z * 6 + 20),
        b = noise(x * 40 + 60, z * 40 + y * 31 + 60),
        moss = max(0, n[1] * 0.7 + a - 0.72) * 1.4,
        wet = n[1] < -0.2 ? 0.6 : 1,
        streak = noise(x * 46 + 90, z * 46 + y * 3 + 90),
        k = (0.12 + a * 0.3 + b * 0.12 - max(0, streak - 0.55) * 0.4) * wet;
      // sindoor on his brow, as on every stone the village still speaks to
      const sd = z > 0.1 ? min(1, max(0, 1.2 - hypot(x * 34, (y - 0.755) * 20) + (b - 0.5) * 0.7)) : 0;
      return [
        k * (1 - moss * 0.55) * 0.95 * (1 - sd) + sd * 0.5,
        k * (1 - moss * 0.25) * 0.96 * (1 - sd) + sd * 0.07,
        k * (1 - moss * 0.7) * 0.92 * (1 - sd) + sd * 0.012,
        0,
      ];
    });
  })();
  const g = new THREE.Group(),
    st = once('lionM', () => std(0x7a7f7a, 0.92, { vertexColors: true })),
    blk = once('blockM', () => std(0x343936, 0.95)),
    o = new THREE.Mesh(lionG, st),
    b = new Bench();
  o.position.y = 0.22;
  o.layers.set(1); // thirty thousand triangles each: not once more in the puddles
  b.box(blk, 0.44, 0.17, 0.62, 0, 0.085, 0, { r: 0.02 });
  b.box(blk, 0.5, 0.06, 0.68, 0, 0.03, 0, { r: 0.02 });
  b.box(blk, 0.47, 0.045, 0.65, 0, 0.195, 0, { r: 0.018 });
  // a strip of red cloth round the neck, faded where the rain hits it
  const c = new THREE.TorusGeometry(0.16, 0.012, 7, 48),
    p = c.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const a = atan2(p.getY(i), p.getX(i));
    p.setZ(i, p.getZ(i) * 1.5 + 0.008 * sin(a * 7));
  }
  c.computeVertexNormals();
  b.add(
    c,
    once('chunni', () => std(0x5a0f12, 0.92, { side: 2 })),
    0,
    0.655,
    0.07,
    PI / 2 + 0.5,
    0,
    0,
  );
  b.done(g);
  g.add(o);
  // the eyes: dark until he looks the right way
  const eyes = [-1, 1].map((s) => {
    const e = new THREE.Mesh(
      once('lionEye', () => new THREE.SphereGeometry(0.0105, 12, 10)),
      new THREE.MeshBasicMaterial({ color: 0x050505 }),
    );
    e.position.set(s * 0.049, 0.911, 0.193);
    g.add(e);
    return e;
  });
  g.traverse((q) => (q.castShadow = q.receiveShadow = true));
  g.scale.setScalar(0.92);
  return { g, eyes };
}

/* ---------- salt and black mustard on the floor, poured by hand, and rangoli between ---------- */
export function saltRing(R = 1.05) {
  const m = std(0xffffff, 0.9, {
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      map: paper(
        (c, w) => {
          const C = w / 2,
            k = (w / 2) * 0.86;
          c.clearRect(0, 0, w, w);
          // salt: a line that was never quite even
          for (let i = 0; i < 15000; i++) {
            const a = random() * 6.2832,
              q = 0.012 + 0.012 * noise(a * 5 + 10, 4),
              r = k * (1 + 0.012 * sin(a * 3 + 1) + (random() + random() + random() - 1.5) * q * 1.4);
            c.fillStyle = `rgba(${225 + random() * 30},${222 + random() * 28},${208 + random() * 30},.8)`;
            c.fillRect(C + cos(a) * r, C + sin(a) * r, 1 + random() * 1.6, 1 + random() * 1.6);
          }
          // mustard along the inside
          for (let i = 0; i < 2600; i++) {
            const a = random() * 6.2832,
              r = k * (0.955 + (random() + random() - 1) * 0.022);
            c.fillStyle = random() < 0.8 ? '#120b07' : '#3a2212';
            c.beginPath();
            c.arc(C + cos(a) * r, C + sin(a) * r, 0.9 + random() * 0.9, 0, 7);
            c.fill();
          }
          // rangoli in rice flour: loops round dots
          c.strokeStyle = 'rgba(226,218,198,.9)';
          c.fillStyle = 'rgba(170,44,26,.9)';
          for (let i = 0; i < 24; i++) {
            const a = (i / 24) * 6.2832;
            c.save();
            c.translate(C + cos(a) * k * 0.84, C + sin(a) * k * 0.84);
            c.rotate(a + PI / 2);
            c.lineWidth = 2.6 + random();
            c.beginPath();
            c.moveTo(-k * 0.11, 0);
            c.bezierCurveTo(-k * 0.05, -k * 0.12, k * 0.05, -k * 0.12, k * 0.11, 0);
            c.moveTo(-k * 0.05, 0);
            c.quadraticCurveTo(0, k * 0.08, k * 0.05, 0);
            c.quadraticCurveTo(0, -k * 0.07, -k * 0.05, 0);
            c.stroke();
            c.beginPath();
            c.arc(0, -k * 0.012, 4, 0, 7);
            c.fill();
            c.restore();
          }
          // worn away where people have walked
          c.globalCompositeOperation = 'destination-out';
          for (let i = 0; i < 90; i++) {
            const a = random() * 7,
              r = k * (0.7 + random() * 0.24);
            c.fillStyle = `rgba(0,0,0,${random() * 0.35})`;
            c.beginPath();
            c.arc(C + cos(a) * r, C + sin(a) * r, 8 + random() * 26, 0, 7);
            c.fill();
          }
        },
        1024,
        1024,
      ),
    }),
    s = (R / 0.86) * 2,
    o = new THREE.Mesh(new THREE.PlaneGeometry(s, s), m);
  o.rotation.x = -PI / 2;
  o.receiveShadow = true;
  return o;
}
