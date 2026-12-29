// Every surface is generated here: colour, normal and roughness maps from one height function.
import * as THREE from 'three';
import { picture, packed } from './img.js';
import { clamp, mix, smooth } from './sdf.js';
const R = new Float32Array(65536);
{
  let s = 7;
  for (let i = 0; i < 65536; i++) {
    s = (s * 16807) % 2147483647;
    R[i] = s / 2147483647;
  }
}
const rnd = (x, y) => R[(x & 255) + (y & 255) * 256];
// value noise that tiles every px,py cells
export const noise = (x, y, px = 256, py = 256) => {
  const i = Math.floor(x),
    j = Math.floor(y);
  let f = x - i,
    g = y - j;
  f *= f * (3 - 2 * f);
  g *= g * (3 - 2 * g);
  const w = (a, n) => ((a % n) + n) % n,
    a = w(i, px),
    b = w(i + 1, px),
    c = w(j, py),
    d = w(j + 1, py);
  return mix(mix(rnd(a, c), rnd(b, c), f), mix(rnd(a, d), rnd(b, d), f), g);
};
export const fbm = (u, v, fx, fy, o = 4) => {
  let s = 0,
    a = 0.5;
  for (let i = 0; i < o; i++) {
    s += a * noise(u * fx + i * 0, v * fy, fx, fy);
    fx *= 2;
    fy *= 2;
    a *= 0.5;
  }
  return s / (1 - 0.5 ** o);
};
function bake(size, bump, fn) {
  const mk = () => {
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const x = c.getContext('2d');
    return [c, x, x.createImageData(size, size)];
  };
  const A = mk(),
    N = mk(),
    G = mk(),
    H = new Float32Array(size * size);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const [r, g, b, h, ro] = fn(x / size, y / size),
        i = y * size + x;
      H[i] = h;
      A[2].data.set([r * 255, g * 255, b * 255, 255], i * 4);
      G[2].data.set([255, clamp(ro) * 255, 0, 255], i * 4);
    }
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const i = y * size + x,
        dx = (H[y * size + ((x + 1) % size)] - H[y * size + ((x + size - 1) % size)]) * bump,
        dy = (H[((y + 1) % size) * size + x] - H[((y + size - 1) % size) * size + x]) * bump,
        l = Math.hypot(dx, dy, 1);
      N[2].data.set(
        [((-dx / l) * 0.5 + 0.5) * 255, ((dy / l) * 0.5 + 0.5) * 255, ((1 / l) * 0.5 + 0.5) * 255, 255],
        i * 4,
      );
    }
  const [map, normalMap, roughnessMap] = [A, N, G].map(([c, x, d], i) => {
    x.putImageData(d, 0, 0);
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 8;
    if (!i) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  });
  return { map, normalMap, roughnessMap };
}
const wood = (planks, tone, rough) => (u, v) => {
  const p = Math.floor(v * planks),
    f = v * planks - p,
    k = rnd(p, 9),
    gap = smooth(0, 0.035, Math.min(f, 1 - f));
  const warp = noise(u * 4 + k * 40, v * 6, 256, 6) * 0.06,
    g = fbm(u + k, v + warp, 3, 90, 3),
    ring = 0.5 + 0.5 * Math.sin((v + warp) * 190 + g * 6);
  const s = mix(0.62, 1.15, g) * mix(0.8, 1.1, k) * mix(0.9, 1.05, ring) * mix(0.25, 1, gap),
    wear = fbm(u, v, 5, 5);
  return [
    tone[0] * s,
    tone[1] * s,
    tone[2] * s,
    gap * 0.8 + g * 0.12,
    rough + (g - 0.5) * 0.2 + (wear - 0.5) * 0.45 + (1 - gap) * 0.5,
  ];
};
export const makers = {
  asphalt: () =>
    bake(1024, 7, (u, v) => {
      const low = fbm(u, v, 4, 6, 3),
        p = 1 - smooth(0.37, 0.45, low),
        g = fbm(u, v, 160, 160, 2),
        w = fbm(u, v, 7, 7),
        cr = smooth(0.012, 0.0, Math.abs(fbm(u, v, 6, 6, 4) - 0.5)) * (1 - p);
      const t = mix(0.75, 1.3, g) * mix(1, 0.45, p) * mix(1, 0.5, cr);
      return [
        0.105 * t,
        0.108 * t,
        0.118 * t,
        mix(g * 0.55, 0.1, p) - cr * 0.4,
        mix(0.32 + g * 0.3 + (w - 0.5) * 0.3, 0.03, p),
      ];
    }),
  block: () =>
    bake(512, 5, (u, v) => {
      const y = v * 4,
        r = Math.floor(y),
        x = u * 4 + (r & 1) * 0.5,
        fx = x % 1,
        fy = y % 1,
        e = smooth(0, 0.035, Math.min(fx, 1 - fx)) * smooth(0, 0.07, Math.min(fy, 1 - fy)),
        n = fbm(u, v, 40, 40),
        s = fbm(u, v, 3, 5),
        st = smooth(0.5, 0.75, s);
      const t = mix(0.5, 1, e) * mix(0.8, 1.1, n) * mix(1, 0.55, st);
      return [0.3 * t, 0.3 * t, 0.295 * t, e * 0.7 + n * 0.3, 0.72 + n * 0.2 - st * 0.2];
    }),
  floor: () => bake(1024, 5, wood(9, [0.36, 0.21, 0.13], 0.3)),
  timber: () => bake(512, 4, wood(5, [0.27, 0.17, 0.11], 0.62)),
  tatami: () =>
    bake(1024, 3.5, (u, v) => {
      const m = (v * 2) % 1,
        edge = 1 - smooth(0.03, 0.038, Math.min(m, 1 - m)),
        n = fbm(u, v, 6, 6),
        s = fbm(u, v, 10, 200, 2);
      if (edge > 0.5) {
        const w = 0.5 + 0.5 * Math.sin(u * 700) * Math.sin(v * 700);
        return [0.07 + w * 0.03, 0.11 + w * 0.03, 0.09 + w * 0.03, 0.75 + w * 0.1, 0.85];
      }
      const w = Math.abs(Math.sin(v * 128 * Math.PI)),
        c = Math.abs(Math.sin(u * 48 * Math.PI)),
        t = mix(0.7, 1.08, s) * mix(0.72, 1, w) * mix(0.88, 1.06, n);
      return [0.6 * t, 0.54 * t, 0.34 * t, w * 0.5 + c * 0.12, 0.66 + n * 0.2];
    }),
  plaster: () =>
    bake(512, 1.5, (u, v) => {
      const n = fbm(u, v, 5, 5, 5),
        s = fbm(u, v, 60, 60, 2),
        d = smooth(0.56, 0.74, fbm(u, v, 3, 3));
      const t = mix(0.86, 1.05, n) * mix(1, 0.74, d);
      return [0.56 * t, 0.5 * t, 0.41 * t, s * 0.3 + n * 0.5, 0.84 + s * 0.12];
    }),
  ground: () =>
    bake(1024, 9, (u, v) => {
      const low = fbm(u, v, 5, 5, 3),
        p = 1 - smooth(0.4, 0.47, low),
        g = fbm(u, v, 80, 80, 3),
        m = fbm(u, v, 9, 9),
        peb = noise(u * 120, v * 120, 120, 120);
      const t = mix(0.6, 1.25, g) * mix(1, 0.5, p);
      const moss = smooth(0.45, 0.62, m);
      return [
        mix(0.17, 0.09, moss) * t,
        mix(0.16, 0.14, moss) * t,
        mix(0.15, 0.07, moss) * t,
        mix(peb * 0.6 + g * 0.5, 0.12, p),
        mix(0.8, 0.04, p),
      ];
    }),
  stone: () =>
    bake(512, 6, (u, v) => {
      const x = u * 4,
        y = v * 4,
        e = smooth(0, 0.06, Math.min(x % 1, 1 - (x % 1), y % 1, 1 - (y % 1))),
        n = fbm(u, v, 14, 14),
        k = rnd(x | 0, y | 0);
      const t = mix(0.4, 1, e) * mix(0.7, 1.15, n) * mix(0.8, 1.05, k);
      return [0.26 * t, 0.27 * t, 0.29 * t, e * 0.6 + n * 0.3, 0.2 + n * 0.45 + (1 - e) * 0.4];
    }),
};
// The game loads the baked copies in tex/. If one is missing, it is generated here instead.
// Every place that asks for the same surface gets the same pictures: one decode, one upload.
const got = {};
export const loadSurface = (name) => (got[name] ||= surface(name));
async function surface(name) {
  try {
    const [map, normalMap, roughnessMap] = await Promise.all(
      ['map', 'normalMap', 'roughnessMap'].map((k) =>
        picture(packed('TEX', `${name}-${k}`) || `tex/${name}-${k}.webp`),
      ),
    );
    for (const t of [map, normalMap, roughnessMap]) {
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.anisotropy = 4;
    }
    map.colorSpace = THREE.SRGBColorSpace;
    return { map, normalMap, roughnessMap };
  } catch {
    return makers[name]();
  }
}
export function paper(draw, w = 256, h = 256) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
