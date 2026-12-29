// Sculpts smooth organic meshes from signed distance functions (surface nets).
import * as THREE from 'three';
const { min, max, abs, sqrt, hypot, ceil } = Math;
export const clamp = (x, a = 0, b = 1) => min(b, max(a, x));
export const mix = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
export const smin = (a, b, k) => {
  const h = max(k - abs(a - b), 0) / k;
  return min(a, b) - h * h * k * 0.25;
};
// capsule whose radius changes from r1 to r2
export const cone = (x, y, z, a, b, r1, r2) => {
  const bx = b[0] - a[0],
    by = b[1] - a[1],
    bz = b[2] - a[2],
    px = x - a[0],
    py = y - a[1],
    pz = z - a[2];
  const t = clamp((px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz));
  return hypot(px - bx * t, py - by * t, pz - bz * t) - mix(r1, r2, t);
};
export const ell = (x, y, z, c, r) => {
  const px = x - c[0],
    py = y - c[1],
    pz = z - c[2];
  const k0 = hypot(px / r[0], py / r[1], pz / r[2]),
    k1 = hypot(px / r[0] ** 2, py / r[1] ** 2, pz / r[2] ** 2);
  return k1 < 1e-9 ? -min(...r) : (k0 * (k0 - 1)) / k1;
};
// paint(x,y,z,normal) returns [r,g,b,furLength]
export function sculpt(f, lo, hi, h, paint) {
  const n = [0, 1, 2].map((i) => ceil((hi[i] - lo[i]) / h) + 1),
    [nx, ny, nz] = n;
  const v = new Float32Array(nx * ny * nz),
    id = new Int32Array(nx * ny * nz).fill(-1);
  const at = (i, j, k) => i + nx * (j + ny * k);
  for (let k = 0; k < nz; k++)
    for (let j = 0; j < ny; j++)
      for (let i = 0; i < nx; i++) v[at(i, j, k)] = f(lo[0] + i * h, lo[1] + j * h, lo[2] + k * h);
  const P = [],
    I = [];
  const E = [
    [0, 1],
    [2, 3],
    [4, 5],
    [6, 7],
    [0, 2],
    [1, 3],
    [4, 6],
    [5, 7],
    [0, 4],
    [1, 5],
    [2, 6],
    [3, 7],
  ];
  const c = new Float32Array(8);
  for (let k = 0; k < nz - 1; k++)
    for (let j = 0; j < ny - 1; j++)
      for (let i = 0; i < nx - 1; i++) {
        let s = 0;
        for (let q = 0; q < 8; q++) {
          c[q] = v[at(i + (q & 1), j + ((q >> 1) & 1), k + (q >> 2))];
          if (c[q] < 0) s++;
        }
        if (!s || s === 8) continue;
        let X = 0,
          Y = 0,
          Z = 0,
          m = 0;
        for (const [a, b] of E)
          if (c[a] < 0 !== c[b] < 0) {
            const t = c[a] / (c[a] - c[b]);
            X += mix(a & 1, b & 1, t);
            Y += mix((a >> 1) & 1, (b >> 1) & 1, t);
            Z += mix(a >> 2, b >> 2, t);
            m++;
          }
        id[at(i, j, k)] = P.length / 3;
        P.push(lo[0] + (i + X / m) * h, lo[1] + (j + Y / m) * h, lo[2] + (k + Z / m) * h);
      }
  const quad = (a, b, c, d, flip) => (flip ? I.push(a, c, b, a, d, c) : I.push(a, b, c, a, c, d));
  for (let k = 1; k < nz - 1; k++)
    for (let j = 1; j < ny - 1; j++)
      for (let i = 1; i < nx - 1; i++) {
        const o = v[at(i, j, k)] < 0;
        if (o !== v[at(i + 1, j, k)] < 0)
          quad(id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[at(i, j, k)], id[at(i, j - 1, k)], !o);
        if (o !== v[at(i, j + 1, k)] < 0)
          quad(id[at(i - 1, j, k - 1)], id[at(i - 1, j, k)], id[at(i, j, k)], id[at(i, j, k - 1)], !o);
        if (o !== v[at(i, j, k + 1)] < 0)
          quad(id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[at(i, j, k)], id[at(i - 1, j, k)], !o);
      }
  const N = new Float32Array(P.length),
    C = new Float32Array(P.length),
    F = new Float32Array(P.length / 3),
    e = h * 0.4;
  for (let q = 0; q < P.length; q += 3) {
    let nn;
    for (let r = 0; r < 2; r++) {
      const [x, y, z] = [P[q], P[q + 1], P[q + 2]];
      const g = [
        f(x + e, y, z) - f(x - e, y, z),
        f(x, y + e, z) - f(x, y - e, z),
        f(x, y, z + e) - f(x, y, z - e),
      ];
      const l = sqrt(g[0] ** 2 + g[1] ** 2 + g[2] ** 2) || 1;
      nn = g.map((a) => a / l);
      if (!r) {
        const d = clamp(f(x, y, z), -h, h) * 0.8;
        for (let a = 0; a < 3; a++) P[q + a] -= nn[a] * d;
      }
    }
    N.set(nn, q);
    const p = paint(P[q], P[q + 1], P[q + 2], nn);
    C.set(p.slice(0, 3), q);
    F[q / 3] = p[3] || 0;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(N, 3));
  g.setAttribute('color', new THREE.BufferAttribute(C, 3));
  g.setAttribute('fur', new THREE.BufferAttribute(F, 1));
  g.setIndex(I);
  return g;
}
