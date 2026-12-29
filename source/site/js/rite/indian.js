// The things of a Kumaon hill shrine: brass bells, hurricane lanterns, clay diyas, marigold garlands,
// small memorial stones, and the stone drapery of the carved figures.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { scarf } from '../trees.js';
const { sin, cos, abs, exp, min, max, PI, hypot } = Math;
const V2 = (p) => new THREE.Vector2(...p);
const lathe = (pts, s) => new THREE.LatheGeometry(pts.map(V2), s);
const smooth = (a, b, x) => {
  const t = max(0, min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

// a little brass bell that hangs from y = 0
export const bell = () =>
  mergeGeometries([
    new THREE.CylinderGeometry(0.003, 0.003, 0.07, 4).translate(0, -0.035, 0),
    lathe(
      [
        [0.046, -0.15],
        [0.038, -0.14],
        [0.03, -0.1],
        [0.026, -0.082],
        [0.012, -0.068],
        [0, -0.066],
      ],
      9,
    ),
    new THREE.SphereGeometry(0.011, 6, 4).translate(0, -0.158, 0),
  ]);

// a clay lamp with its lip; the wick is at (0, .045, .05)
export const diya = () =>
  lathe(
    [
      [0, 0],
      [0.035, 0],
      [0.062, 0.028],
      [0.068, 0.045],
      [0.056, 0.044],
      [0.038, 0.022],
      [0, 0.018],
    ],
    12,
  ).scale(1, 1, 1.18);

// a hurricane lantern; its base stands at y = 0, the middle of the glass is at .16
export function hurricane() {
  const metal = [
      lathe(
        [
          [0, 0],
          [0.105, 0],
          [0.115, 0.035],
          [0.085, 0.07],
          [0.05, 0.085],
          [0.055, 0.095],
          [0, 0.095],
        ],
        14,
      ),
      lathe(
        [
          [0.062, 0.228],
          [0.075, 0.238],
          [0.04, 0.27],
          [0.052, 0.285],
          [0.03, 0.31],
          [0, 0.312],
        ],
        14,
      ),
      new THREE.TorusGeometry(0.115, 0.005, 5, 20, PI).translate(0, 0.25, 0),
    ],
    glass = lathe(
      [
        [0.045, 0.095],
        [0.072, 0.13],
        [0.076, 0.17],
        [0.058, 0.228],
      ],
      14,
    );
  for (const s of [-1, 1]) {
    metal.push(new THREE.CylinderGeometry(0.008, 0.008, 0.2, 5).translate(s * 0.108, 0.155, 0));
    metal.push(new THREE.CylinderGeometry(0.005, 0.005, 0.13, 4).translate(s * 0.078, 0.165, 0));
  }
  metal.push(new THREE.TorusGeometry(0.075, 0.004, 4, 16).rotateX(PI / 2).translate(0, 0.165, 0));
  return { metal: mergeGeometries(metal), glass };
}

// a small worn memorial stone, about .95 high, facing +z
export function memorial() {
  // a rough standing stone, no two edges alike, a little figure cut into its face
  const s = new THREE.Shape(
      [
        [-0.17, 0],
        [0.19, 0],
        [0.22, 0.27],
        [0.15, 0.52],
        [0.17, 0.74],
        [0.05, 0.98],
        [-0.04, 0.87],
        [-0.15, 0.8],
        [-0.14, 0.5],
        [-0.21, 0.25],
      ].map(V2),
    ),
    slab = new THREE.ExtrudeGeometry(s, {
      depth: 0.09,
      bevelThickness: 0.035,
      bevelSize: 0.02,
      bevelSegments: 1,
    }).translate(0, 0, -0.045),
    rock = new THREE.DodecahedronGeometry(0.13, 0),
    head = new THREE.SphereGeometry(0.045, 7, 5).toNonIndexed().scale(1, 1.2, 0.5).translate(0, 0.62, 0.08),
    body = new THREE.ConeGeometry(0.07, 0.2, 7).toNonIndexed().scale(1, 1, 0.35).translate(0, 0.48, 0.082),
    g = mergeGeometries(
      [
        slab,
        rock.clone().scale(1.6, 0.6, 1.1).translate(-0.12, 0.04, 0.04),
        rock.clone().scale(1.2, 0.8, 1).rotateY(2).translate(0.17, 0.05, -0.03),
        head,
        body,
      ].map((q) => (q.clearGroups(), q)),
    );
  const p = g.attributes.position,
    ao = new Float32Array(p.count);
  for (let i = 0; i < p.count; i++) ao[i] = 0.5 + 0.5 * smooth(0, 0.3, p.getY(i));
  g.setAttribute('ao', new THREE.BufferAttribute(ao, 1));
  return g;
}
// a chunri laid over such a stone
export const tie = () => scarf(0.34, 0.62, 0.02, 0.86, 0.105, 0.05, 2);

// a marigold garland laid over the chest, on the grid of the cloth that was fitted there (21 x 17 points)
export function garland(bib, r = 0.017) {
  const p = bib.attributes.position,
    at = (i, j) => new THREE.Vector3().fromBufferAttribute(p, j * 21 + i).add(new THREE.Vector3(0, 0, 0.012)),
    curve = new THREE.CatmullRomCurve3(
      [
        [1, 0],
        [3, 5],
        [6, 11],
        [10, 14],
        [14, 11],
        [17, 5],
        [19, 0],
      ].map(([i, j]) => at(i, j)),
    ),
    n = Math.ceil(curve.getLength() / (r * 1.35)),
    base = new THREE.IcosahedronGeometry(r, 1),
    b = base.attributes.position;
  for (let i = 0; i < b.count; i++) {
    const k = 1 + 0.28 * sin(b.getX(i) * 900) * sin(b.getY(i) * 800 + b.getZ(i) * 700);
    b.setXYZ(i, b.getX(i) * k, b.getY(i) * k, b.getZ(i) * k);
  }
  base.computeVertexNormals();
  return mergeGeometries(
    curve.getSpacedPoints(n).map((q, i) =>
      base
        .clone()
        .rotateY(i * 1.7)
        .rotateX(i * 2.3)
        .translate(q.x, q.y, q.z),
    ),
  );
}

// a sheet of stone with a little thickness, from f(u, v) with u, v in 0..1
function sheet(f, nu, nv, th = 0.007) {
  const pos = [],
    uv = [],
    ix = [],
    N = (nu + 1) * (nv + 1);
  const g = new THREE.BufferGeometry();
  for (let j = 0; j <= nv; j++)
    for (let i = 0; i <= nu; i++) {
      pos.push(...f(i / nu, j / nv));
      uv.push(0.3 + (i / nu) * 0.22, 0.3 + (j / nv) * 0.22);
    }
  for (let j = 0; j < nv; j++)
    for (let i = 0; i < nu; i++) {
      const a = j * (nu + 1) + i;
      ix.push(a, a + nu + 1, a + 1, a + 1, a + nu + 1, a + nu + 2);
    }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(ix);
  g.computeVertexNormals();
  const n = g.attributes.normal.array,
    inner = pos.map((v, i) => v - n[i] * th),
    all = [...ix, ...ix.map((_, k) => ix[k - (k % 3) + [0, 2, 1][k % 3]] + N)];
  g.setAttribute('position', new THREE.Float32BufferAttribute([...pos, ...inner], 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute([...n, ...n.map((v) => -v)], 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute([...uv, ...uv], 2));
  g.setAttribute('ao', new THREE.BufferAttribute(new Float32Array(N * 2).fill(0.85), 1));
  g.setIndex(all);
  return g;
}
const headOf = (eyes) => [
  (eyes[0][0] + eyes[1][0]) / 2,
  (eyes[0][1] + eyes[1][1]) / 2,
  (eyes[0][2] + eyes[1][2]) / 2 - 0.085,
];
// the end of the sari drawn over the head, framing the face, falling over the shoulders
function veil(eyes) {
  const [cx, cy, cz] = headOf(eyes);
  return sheet(
    (u, v) => {
      const a = (u - 0.5) * 2 * 2.35,
        t = min(1, v / 0.42),
        k = max(0, (v - 0.42) / 0.58),
        b = t * 1.62,
        fold = 1 + 0.085 * sin(a * 11 + k * 2) * smooth(0, 0.5, k),
        rx = (0.112 * sin(b) + 0.115 * smooth(0, 0.75, k)) * fold,
        rz = (0.116 * sin(b) + 0.06 * smooth(0, 0.75, k)) * fold,
        back = smooth(2.3, 0.6, abs(a)), // the hem hangs lowest behind
        y = cy + 0.008 + 0.128 * cos(b) - k * (0.25 + 0.22 * back);
      return [cx + sin(a) * rx, y, cz - cos(a) * rz - 0.012 * k];
    },
    40,
    18,
  );
}
// the pagri: cloth wound round and round, a tail down the back
function turban(eyes) {
  const [cx, cy, cz] = headOf(eyes),
    L = [];
  for (let i = 0; i < 4; i++)
    L.push(
      new THREE.TorusGeometry(0.096 - i * 0.012, 0.033, 7, 26)
        .rotateX(PI / 2 + [0.14, -0.2, 0.22, -0.08][i])
        .rotateZ([0.16, -0.18, 0.06, -0.04][i])
        .translate(cx, cy + 0.07 + i * 0.031, cz),
    );
  L.push(new THREE.SphereGeometry(0.072, 16, 10).scale(1, 0.95, 1).translate(cx, cy + 0.14, cz));
  for (const g of L) {
    g.setAttribute(
      'ao',
      new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(0.9), 1),
    );
    const u = g.attributes.uv;
    for (let i = 0; i < u.count; i++) u.setXY(i, 0.3 + u.getX(i) * 0.3, 0.3 + u.getY(i) * 0.1);
  }
  const tail = sheet(
    (u, v) => [
      cx + (u - 0.5) * (0.07 + v * 0.05) - 0.04,
      cy + 0.07 - v * 0.3,
      cz - 0.1 - 0.04 * sin(v * 2) + 0.006 * sin(u * 14),
    ],
    8,
    8,
  );
  return mergeGeometries([...L, tail]);
}
// cut the gown into the clothes of the hills, and add what goes over the head
export function dress(who, geo, eyes) {
  if (who !== 'rite_mother' && who !== 'rite_father') return { geo, extra: null };
  const g = geo.clone(),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i);
    if (who === 'rite_mother') {
      // the pleats of the sari, fanned in front
      const k = smooth(0.82, 0.66, y) * smooth(0.04, 0.1, y) * smooth(0.1, 0.06, abs(x)) * (z > 0.02 ? 1 : 0);
      z += k * (0.022 * abs(sin(x * 105 + y * 3)) - 0.006);
    } else {
      // the dhoti: two legs, tucked in between, with folds that run down to the middle
      const low = smooth(0.82, 0.62, y) * smooth(0.06, 0.14, y),
        mid = exp(-((x / 0.04) ** 2));
      z *= 1 - 0.7 * mid * low;
      z += low * 0.012 * sin((y - abs(x) * 1.7) * 62) * (z > 0 ? 1 : -0.4);
      const s = x < 0 ? -0.1 : 0.1,
        shin = smooth(0.58, 0.3, y) * smooth(0.08, 0.16, y);
      x = s + (x - s) * (1 - 0.42 * shin);
    }
    p.setXYZ(i, x, y, z);
  }
  g.computeVertexNormals();
  g.computeBoundingBox();
  g.computeBoundingSphere();
  return { geo: g, extra: who === 'rite_mother' ? veil(eyes) : turban(eyes) };
}
