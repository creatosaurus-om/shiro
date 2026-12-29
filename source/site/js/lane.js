// Single things that stand in the lane and in the shop: the old saloon, the scooter, the hand pump, the banyan,
// the deodars, the tea stall, the scale. Everything looks along +z unless it says otherwise.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { smoothProfile } from './props.js';
import { noise } from './textures.js';
const { sin, cos, PI, abs, min, max, sqrt } = Math,
  V3 = (x, y, z) => new THREE.Vector3(x, y, z),
  std = (color, roughness = 0.8, o = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...o });

/* parts of one thing, collected by material and joined, so that a thing costs a few draw calls */
export function kit() {
  const bag = new Map(),
    put = (m, g) => {
      g = g.index ? g.toNonIndexed() : g;
      for (const a of Object.keys(g.attributes))
        if (!['position', 'normal', 'uv'].includes(a)) g.deleteAttribute(a);
      if (!bag.has(m)) bag.set(m, []);
      bag.get(m).push(g);
      return g;
    };
  return {
    put,
    box: (m, w, h, d, x, y, z, rx = 0, ry = 0, rz = 0) =>
      put(m, new THREE.BoxGeometry(w, h, d).rotateX(rx).rotateZ(rz).rotateY(ry).translate(x, y, z)),
    ball: (m, r, x, y, z, sx = 1, sy = 1, sz = 1) =>
      put(m, new THREE.SphereGeometry(r, 20, 14).scale(sx, sy, sz).translate(x, y, z)),
    turn: (m, pts, x, y, z, s = 24) =>
      put(m, new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(...p)), s).translate(x, y, z)), // prettier-ignore
    disc: (m, r, w, x, y, z, axis = 'x', s = 28) => {
      const g = new THREE.CylinderGeometry(r, r, w, s);
      if (axis === 'x') g.rotateZ(PI / 2);
      if (axis === 'z') g.rotateX(PI / 2);
      return put(m, g.translate(x, y, z));
    },
    tube: (m, pts, r, n = 14, s = 7) =>
      put(m, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => V3(...p))), n, r, s)),
    done(shadow = true) {
      const G = new THREE.Group();
      for (const [m, L] of bag) {
        const o = new THREE.Mesh(mergeGeometries(L), m);
        o.castShadow = shadow;
        o.receiveShadow = true;
        G.add(o);
      }
      return G;
    },
  };
}
// one rectangle of the painted atlas (pixels, from the top left) on a flat board of w x h that looks along +z
export function board(w, h, [x, y, a, b]) {
  const g = new THREE.PlaneGeometry(w, h),
    u = g.attributes.uv;
  for (let i = 0; i < u.count; i++)
    u.setXY(i, (x + 1 + u.getX(i) * (a - 2)) / 1024, 1 - (y + b - 1 - u.getY(i) * (b - 2)) / 1024);
  return g;
}

/* the round white saloon of every small town, forty years old. It has not moved for ten of them */
export function saloon(signs) {
  const root = new THREE.Group(),
    K = kit(),
    paint = new THREE.MeshPhysicalMaterial({
      color: 0x6d6657,
      roughness: 0.75,
      clearcoat: 0.15,
      clearcoatRoughness: 0.25,
      side: 2,
    }),
    glass = new THREE.MeshPhysicalMaterial({ color: 0x05070a, roughness: 0.06, clearcoat: 1 }),
    chrome = std(0x9da0a2, 0.28, { metalness: 0.95 }),
    rust = std(0x4a2a18, 0.95),
    black = std(0x0b0b0c, 0.9),
    curve = (P) => (z) => {
      let i = 0;
      while (i < P.length - 2 && z > P[i + 1][0]) i++;
      const [a, p] = P[i],
        [b, q] = P[i + 1],
        t = min(1, max(0, (z - a) / (b - a)));
      return p + (q - p) * t * t * (3 - 2 * t);
    },
    // a body drawn as cross-sections from tail to nose: belt width, top height, bottom height
    skin = (z0, z1, n, sec, m) => {
      const N = 30,
        P = [],
        U = [],
        I = [];
      for (let j = 0; j <= n; j++) {
        const z = z0 + ((z1 - z0) * j) / n;
        for (let i = 0; i <= N; i++) {
          const [x, y] = sec(z, i / N);
          P.push(x, y, z);
          U.push(i / N, j / n);
        }
      }
      for (let j = 0; j < n; j++)
        for (let i = 0; i < N; i++) {
          const k = j * (N + 1) + i;
          I.push(k, k + 1, k + N + 1, k + 1, k + N + 2, k + N + 1);
        }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
      g.setIndex(I);
      g.computeVertexNormals();
      K.put(m, g);
    },
    arch = (w, y0, y1, e) => (t) => {
      const a = PI * (1 - t),
        c = cos(a),
        s = sin(a);
      return [w * Math.sign(c) * abs(c) ** e, y0 + (y1 - y0) * s ** e];
    },
    W = curve([[-2.1, 0.5], [-1.8, 0.7], [-1, 0.79], [0.7, 0.79], [1.6, 0.75], [2.02, 0.64], [2.1, 0.52]]), // prettier-ignore
    Tp = curve([[-2.1, 0.62], [-1.85, 0.86], [-1.2, 1.0], [0.9, 1.0], [1.75, 0.95], [2.02, 0.84], [2.1, 0.68]]); // prettier-ignore
  skin(-2.1, 2.1, 46, (z, t) => arch(W(z), 0.3, Tp(z), 0.42)(t), paint);
  const Cw = curve([[-1.32, 0.5], [-0.9, 0.63], [0.45, 0.64], [0.98, 0.56]]), // prettier-ignore
    Ct = curve([[-1.32, 0.98], [-0.72, 1.46], [-0.2, 1.54], [0.35, 1.5], [0.98, 0.98]]); // prettier-ignore
  skin(-1.32, 0.98, 30, (z, t) => arch(Cw(z), 0.95, Ct(z), 0.5)(t), paint);
  // glass, a finger outside the skin: windscreen, rear window, side windows
  for (const s of [-1, 1])
    for (const [z0, z1] of [
      [-0.98, -0.42],
      [-0.36, 0.52],
    ]) {
      // prettier-ignore
      const g = new THREE.PlaneGeometry(z1 - z0, 0.33, 6, 4),
        p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const z = p.getX(i) + (z0 + z1) / 2,
          v = p.getY(i) / 0.33 + 0.5,
          top = Ct(z) - 0.09,
          y = 1.03 + (min(top, 1.4) - 1.03) * v,
          q = (y - 0.95) / (Ct(z) - 0.95),
          x = Cw(z) * sqrt(max(0, 1 - q ** 4)) ** 0.5 + 0.012;
        p.setXYZ(i, s * x, y, z);
      }
      if (s > 0) g.index.array.reverse();
      g.computeVertexNormals();
      K.put(glass, g);
    }
  const pane = (z0, y0, z1, y1, w0, w1) => {
    const g = new THREE.BufferGeometry(),
      d = z1 < z0 ? 1 : -1;
    g.setAttribute(
      'position',
      new THREE.Float32BufferAttribute([-w0, y0, z0, w0, y0, z0, w1, y1, z1, -w1, y1, z1], 3),
    );
    g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
    g.setIndex(d > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]);
    g.computeVertexNormals();
    K.put(glass, g);
  };
  pane(0.97, 1.04, 0.56, 1.42, 0.5, 0.45);
  pane(-1.3, 1.06, -0.87, 1.4, 0.4, 0.4);
  // front: a wide chrome mouth, two round eyes in swollen wings, bumpers
  for (const s of [-1, 1]) {
    K.ball(paint, 0.3, s * 0.6, 0.6, 1.4, 0.72, 0.98, 1.95);
    K.ball(paint, 0.3, s * 0.62, 0.58, -1.34, 0.72, 1.0, 1.9);
    K.turn(chrome, [[0.105, 0], [0.115, 0.03], [0.1, 0.05]], 0, 0, 0).rotateX(PI / 2).translate(s * 0.6, 0.72, 1.97); // prettier-ignore
    K.box(chrome, 0.05, 0.04, 0.12, s * 0.8, 0.88, -0.1);
    K.box(rust, 0.02, 0.09, 1.7, s * 0.785, 0.33, -0.05);
    K.box(chrome, 0.05, 0.16, 0.06, s * 0.38, 0.42, 2.2);
  }
  for (let i = 0; i < 6; i++)
    K.box(chrome, 0.72 - i * 0.03, 0.016, 0.03, 0, 0.5 + i * 0.042, 2.09 - i * 0.008);
  for (const z of [2.17, -2.16]) K.box(chrome, 1.5, 0.09, 0.05, 0, 0.4, z);
  K.box(black, 1.3, 0.2, 3.7, 0, 0.3, 0);
  const plate = new THREE.Mesh(board(0.42, 0.105, [512, 896, 256, 64]), signs);
  plate.position.set(0, 0.42, 2.2);
  root.add(plate);
  root.add(K.done());
  for (const x of [-0.66, 0.66])
    for (const z of [-1.3, 1.36]) {
      const w = kit(),
        q = new THREE.Group();
      w.disc(black, 0.31, 0.16, 0, 0, 0);
      w.disc(chrome, 0.14, 0.175, 0, 0, 0);
      w.box(rust, 0.17, 0.3, 0.05, 0, 0, 0);
      q.add(w.done());
      q.position.set(x, 0.31, z);
      root.add(q);
    }
  const eye = std(0x6d7172, 0.12),
    tail = std(0x2a0504, 0.2);
  for (const s of [-1, 1]) {
    const a = new THREE.Mesh(new THREE.SphereGeometry(0.095, 20, 12), eye);
    a.scale.z = 0.4;
    a.position.set(s * 0.6, 0.72, 1.99);
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 8), tail);
    b.position.set(s * 0.6, 0.68, -1.93);
    root.add(a, b);
  }
  return { root };
}

/* a steel scooter with a shield in front, on its stand */
export function scooter() {
  const K = kit(),
    paint = std(0x3f5f63, 0.42, { metalness: 0.2 }),
    dark = std(0x0d0d0e, 0.75),
    chrome = std(0x8f9294, 0.32, { metalness: 0.9 }),
    lens = std(0x8b8f8c, 0.12);
  for (const z of [-0.58, 0.62]) {
    K.put(dark, new THREE.TorusGeometry(0.17, 0.055, 10, 28).rotateY(PI / 2).translate(0, 0.225, z));
    K.disc(paint, 0.1, 0.07, 0, 0.225, z);
  }
  // shield, floor, side panels, seat
  const sh = new THREE.PlaneGeometry(0.44, 0.62, 10, 10),
    p = sh.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      v = p.getY(i) / 0.62 + 0.5;
    p.setXYZ(i, x * (0.72 + 0.4 * sin(v * 2.6)), 0.3 + v * 0.6, 0.47 - v * 0.13 - x * x * 1.5);
  }
  sh.computeVertexNormals();
  K.put(((paint.side = 2), paint), sh);
  K.box(paint, 0.3, 0.035, 0.55, 0, 0.27, 0.16);
  for (const s of [-1, 1]) {
    K.ball(paint, 0.2, s * 0.13, 0.43, -0.45, 0.62, 0.95, 1.75);
    K.tube(chrome, [[s * 0.02, 0.97, 0.36], [s * 0.18, 1.0, 0.34], [s * 0.33, 0.97, 0.26]], 0.014); // prettier-ignore
    K.tube(
      dark,
      [
        [s * 0.25, 0.99, 0.31],
        [s * 0.35, 0.96, 0.25],
      ],
      0.02,
      4,
    );
    K.tube(
      chrome,
      [
        [s * 0.2, 0.99, 0.34],
        [s * 0.27, 1.14, 0.34],
      ],
      0.006,
      4,
    );
    K.ball(chrome, 0.05, s * 0.29, 1.18, 0.34, 1, 0.8, 0.35);
    K.tube(
      chrome,
      [
        [s * 0.05, 0.26, -0.05],
        [s * 0.16, 0.02, -0.12],
      ],
      0.012,
      4,
    );
  }
  K.ball(paint, 0.17, 0, 0.44, 0.62, 0.55, 0.5, 1.5);
  K.tube(
    paint,
    [
      [0, 0.3, 0.6],
      [0, 0.95, 0.37],
    ],
    0.035,
    4,
    12,
  );
  K.ball(paint, 0.1, 0, 0.98, 0.38, 1.1, 0.8, 1);
  K.disc(lens, 0.07, 0.05, 0, 0.98, 0.46, 'z');
  K.ball(dark, 0.17, 0, 0.645, -0.28, 0.85, 0.36, 1.25);
  K.ball(dark, 0.15, 0, 0.655, -0.64, 0.9, 0.4, 1.2);
  K.put(dark, new THREE.TorusGeometry(0.17, 0.05, 10, 24).rotateX(0.25).translate(0, 0.52, -0.87)); // the spare wheel
  return K.done();
}

/* a cast iron hand pump on its wet slab; the spout looks along +z */
export function handPump(stone) {
  const K = kit(),
    iron = std(0x2b4038, 0.6, { metalness: 0.45 }),
    worn = std(0x5a4a3c, 0.55, { metalness: 0.7 });
  K.turn(
    stone,
    [
      [0, 0.09],
      [0.33, 0.09],
      [0.37, 0.05],
      [0.38, 0],
    ],
    0,
    0,
    0.06,
    9,
  );
  K.turn(iron, smoothProfile([[0.13, 0.08], [0.12, 0.11], [0.055, 0.15], [0.05, 0.6], [0.085, 0.64], [0.085, 0.98], [0.1, 1.0], [0.1, 1.03], [0.04, 1.07], [0, 1.07]], 4), 0, 0, 0); // prettier-ignore
  K.tube(iron, [[0, 0.72, 0.05], [0, 0.75, 0.2], [0, 0.7, 0.28], [0, 0.6, 0.3]], 0.032, 14, 12); // prettier-ignore
  K.box(iron, 0.04, 0.2, 0.05, 0, 1.12, -0.06);
  K.tube(worn, [[0, 1.12, 0.03], [0, 1.2, -0.08], [0, 1.1, -0.3], [0, 0.62, -0.46], [0, 0.42, -0.47]], 0.017, 18, 8); // prettier-ignore
  K.tube(
    worn,
    [
      [0, 1.12, 0.02],
      [0, 1.0, 0.0],
    ],
    0.01,
    3,
  );
  return K.done();
}

/* the village fig: a trunk of many trunks, roots that hang from its arms, red threads wound around it */
export function banyan(barkMap) {
  const K = kit(),
    bark = std(0x8d7f72, 0.95, barkMap),
    red = std(0x8c1210, 0.75),
    pale = std(0xb08a3a, 0.8),
    leaf = std(0x101a12, 0.85, { side: 2 }),
    limb = (P, r0, r1, n = 16, s = 10, seed = 0) => {
      const c = new THREE.CatmullRomCurve3(P.map((p) => V3(...p))),
        g = new THREE.TubeGeometry(c, n, 1, s),
        q = g.attributes.position,
        u = g.attributes.uv,
        a = V3(),
        b = V3();
      for (let i = 0; i < q.count; i++) {
        const t = u.getX(i);
        c.getPointAt(min(1, max(0, t)), a);
        b.fromBufferAttribute(q, i).sub(a);
        const w = 0.8 + 0.4 * noise(u.getY(i) * 9 + seed, t * 6 + seed, 9, 256);
        b.multiplyScalar((r0 + (r1 - r0) * sqrt(t)) * w);
        q.setXYZ(i, a.x + b.x, a.y + b.y, a.z + b.z);
        u.setXY(i, u.getY(i) * max(1, r0 * 6), t * 5);
      }
      g.computeVertexNormals();
      K.put(bark, g);
      return c;
    };
  // the trunk is a bundle; each strand has its own foot
  const N = 11;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * PI * 2,
      r = 0.42 + 0.14 * sin(i * 5),
      f = 0.8 + 0.28 * sin(i * 3.3);
    limb(
      [
        [cos(a) * f, 0, sin(a) * f],
        [cos(a) * r * 1.05, 0.55, sin(a) * r * 1.05],
        [cos(a + 0.25) * r, 1.9, sin(a + 0.25) * r],
        [cos(a + 0.5) * r * 0.9, 3.2 + 0.4 * sin(i), sin(a + 0.5) * r * 0.9],
      ],
      0.33,
      0.24,
      14,
      10,
      i * 7,
    );
  }
  const arms = [];
  for (let i = 0; i < 10; i++) {
    const a = i * 0.68 + 0.2,
      l = 2.7 + 1.5 * abs(sin(i * 2.7)),
      h = 3 + (i % 3) * 0.5;
    arms.push(
      limb(
        [
          [cos(a) * 0.25, h - 0.6, sin(a) * 0.25],
          [cos(a) * l * 0.35, h + 0.5, sin(a) * l * 0.35],
          [cos(a + 0.12) * l * 0.7, h + 0.8 + 0.4 * sin(i * 4), sin(a + 0.12) * l * 0.7],
          [cos(a - 0.1) * l, h + 1.3, sin(a - 0.1) * l],
        ],
        0.3,
        0.06,
        14,
        8,
        i * 11,
      ),
    );
  }
  // roots hang down from the arms like hair; a few have reached the ground
  let n = 0;
  for (const c of arms)
    for (let j = 0; j < 9; j++) {
      const p = c.getPointAt(0.3 + 0.075 * j),
        k = sin(n++ * 12.9) * 0.5 + 0.5,
        low = max(2.15, p.y - 0.8 - k * 1.7),
        d = 0.06 * sin(n * 3);
      K.tube(bark, [[p.x, p.y, p.z], [p.x + d, (p.y + low) / 2, p.z + d], [p.x - d * 0.5, low, p.z]], 0.007 + 0.011 * k, 5, 4); // prettier-ignore
    }
  // threads: hundreds of turns at the height of a hand
  for (let i = 0; i < 34; i++) {
    const y = 0.85 + (i / 34) * 0.95 + 0.03 * sin(i * 7),
      P = [];
    for (let j = 0; j <= 30; j++) {
      const a = (j / 30) * PI * 2,
        r = 0.79 - 0.07 * (y - 0.8) + 0.035 * sin(a * 11 + i) + 0.012 * sin(i * 3);
      P.push([cos(a) * r, y + 0.05 * sin(a * 2 + i * 1.3), sin(a) * r]);
    }
    K.tube(i % 7 === 3 ? pale : red, P, 0.006 + 0.004 * (i % 3), 60, 4);
  }
  // rags tied to the arms
  for (let i = 0; i < 26; i++) {
    const c = arms[i % arms.length],
      p = c.getPointAt(0.25 + ((i * 0.37) % 0.6)),
      l = 0.35 + 0.3 * ((i * 0.61) % 1),
      g = new THREE.PlaneGeometry(0.05, l, 1, 5),
      q = g.attributes.position;
    for (let j = 0; j < q.count; j++) q.setZ(j, 0.03 * sin(q.getY(j) * 14 + i));
    g.computeVertexNormals();
    g.rotateY(i * 1.9).translate(p.x, p.y - l / 2 - 0.05, p.z);
    K.put(((red.side = 2), red), g);
  }
  const G = K.done();
  // leaves: small cards in clouds around the ends of the arms
  const L = new THREE.InstancedMesh(new THREE.CircleGeometry(0.1, 5).scale(0.62, 1, 1), leaf, 4200),
    o = new THREE.Object3D();
  for (let i = 0; i < 4200; i++) {
    const c = arms[i % arms.length],
      p = c.getPointAt(0.45 + ((i * 0.618) % 0.55)),
      a = i * 2.399,
      r = 1.35 * sqrt((i * 0.7549) % 1);
    o.position.set(p.x + cos(a) * r, p.y + 0.35 + 0.8 * sin(i * 1.7), p.z + sin(a) * r);
    o.rotation.set(i * 1.1, i * 2.3, i * 0.7);
    o.scale.setScalar(0.7 + ((i * 0.37) % 0.8));
    o.updateMatrix();
    L.setMatrixAt(i, o.matrix);
  }
  L.computeBoundingSphere();
  G.add(L);
  return G;
}

/* deodars: tiers of flat, drooping branches. [x, z, height, foot] */
export function deodars(list, X0) {
  const P = [],
    tri = (...v) => P.push(...v);
  for (let t = 0; t < 19; t++) {
    const y = 0.16 + (t / 19) * 0.82,
      R = 0.2 * (1 - y) ** 0.8 + 0.008,
      n = 9;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * PI * 2 + t * 1.13,
        r = R * (0.72 + 0.45 * abs(sin(i * 3.7 + t * 5.1))),
        c = cos(a),
        s = sin(a),
        at = (k, side, dy) => [c * r * k - s * side * r, y + dy, s * r * k + c * side * r];
      // a blade in five steps with torn edges, hanging lower at its end
      for (let j = 0; j < 5; j++) {
        const k0 = j / 5,
          k1 = (j + 1) / 5,
          w0 = 0.34 * sin(PI * (0.15 + k0 * 0.8)),
          w1 = 0.34 * sin(PI * (0.15 + k1 * 0.8)) * (j % 2 ? 1.25 : 0.75),
          d = (k) => 0.014 * k - 0.05 * k * k;
        tri(...at(k0, -w0, d(k0) - 0.012), ...at(k0, w0, d(k0) - 0.012), ...at(k1, 0, d(k1)));
        tri(...at(k0, w0, d(k0) - 0.012), ...at(k1, w1, d(k1) - 0.026), ...at(k1, 0, d(k1)));
        tri(...at(k0, -w0, d(k0) - 0.012), ...at(k1, 0, d(k1)), ...at(k1, -w1, d(k1) - 0.026));
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.computeVertexNormals();
  const G = new THREE.Group(),
    I = new THREE.InstancedMesh(g, std(0x0c1411, 0.95, { side: 2 }), list.length),
    B = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.003, 0.02, 1, 7).translate(0, 0.5, 0), std(0x2a211c, 1), list.length), // prettier-ignore
    o = new THREE.Object3D();
  list.forEach(([x, z, h, y = 0], i) => {
    o.position.set(x + X0, y, z);
    o.rotation.set(0.03 * sin(i * 3), i * 2.1, 0.03 * cos(i * 5));
    o.scale.set(h * 0.95, h, h * 0.95);
    o.updateMatrix();
    I.setMatrixAt(i, o.matrix);
    B.setMatrixAt(i, o.matrix);
  });
  I.computeBoundingSphere();
  B.computeBoundingSphere();
  G.add(I, B);
  return G;
}

/* the tea stall, shut for the night: planks, a tin roof, a clay stove, a kettle. It looks toward -x */
export function teaStall(wood, signs, stone) {
  const K = kit(),
    tin = std(0x5b4436, 0.7, { metalness: 0.45, side: 2 }),
    blue = std(0x2c4a52, 0.75, { map: wood.map, normalMap: wood.normalMap }),
    clay = std(0x6d4c38, 0.95),
    alu = std(0x8a8c8b, 0.42, { metalness: 0.85 }),
    soot = std(0x0c0b0a, 0.9),
    tarp = std(0x1f3d63, 0.55, { side: 2 }),
    glass = new THREE.MeshPhysicalMaterial({
      color: 0xaebfba,
      roughness: 0.08,
      transparent: true,
      opacity: 0.35,
    });
  // the hut
  for (const z of [-0.82, 0.82]) for (const x of [-0.3, 0.33]) K.box(wood, 0.07, x < 0 ? 2.05 : 2.3, 0.07, x, x < 0 ? 1.02 : 1.15, z); // prettier-ignore
  for (let i = 0; i < 11; i++) {
    const z = -0.76 + i * 0.152;
    K.box(blue, 0.025, 0.84, 0.143, -0.29 + 0.004 * sin(i * 5), 0.45, z); // the front below the counter
    K.box(blue, 0.02, 0.92, 0.143, -0.27 + 0.005 * sin(i * 3), 1.42, z, 0, 0, 0.012 * sin(i * 7)); // the shutter above it
  }
  for (const y of [1.12, 1.7]) K.box(wood, 0.03, 0.07, 1.62, -0.3, y, 0);
  K.box(wood, 0.72, 0.045, 1.72, -0.02, 0.9, 0);
  for (const z of [-0.8, 0.8]) K.box(blue, 0.62, 2, 0.02, 0.02, 1.02, z);
  K.box(soot, 0.05, 0.09, 0.07, -0.33, 1.2, 0.02); // its padlock
  const r = new THREE.PlaneGeometry(1.35, 2.1, 1, 84),
    p = r.attributes.position;
  for (let i = 0; i < p.count; i++) p.setZ(i, 0.018 * sin(p.getY(i) * 75));
  r.computeVertexNormals();
  K.put(
    tin,
    r
      .rotateX(-PI / 2)
      .rotateZ(0.2)
      .translate(-0.12, 2.24, 0),
  );
  const c = new THREE.PlaneGeometry(0.5, 1.7, 6, 16),
    q = c.attributes.position;
  for (let i = 0; i < q.count; i++) {
    const v = (q.getX(i) + 0.25) / 0.5;
    q.setXYZ(i, -0.42 - 0.5 * v, 2.12 - 0.2 * v - 0.09 * sin(v * PI) - 0.05 * v * abs(sin(q.getY(i) * 5)), q.getY(i)); // prettier-ignore
  }
  c.computeVertexNormals();
  K.put(tarp, c);
  // stove, kettle and glasses on the ledge
  K.turn(clay, [[0.13, 0], [0.15, 0.04], [0.14, 0.17], [0.1, 0.19], [0.09, 0.1]], -0.14, 0.92, -0.55); // prettier-ignore
  K.turn(alu, smoothProfile([[0, 0], [0.09, 0], [0.105, 0.05], [0.09, 0.11], [0.04, 0.145], [0.015, 0.15], [0.012, 0.175], [0, 0.175]], 4), -0.14, 1.11, -0.55); // prettier-ignore
  K.tube(
    alu,
    [
      [-0.24, 1.15, -0.55],
      [-0.3, 1.2, -0.55],
      [-0.33, 1.25, -0.55],
    ],
    0.012,
    6,
  );
  K.tube(
    alu,
    [
      [-0.05, 1.2, -0.55],
      [-0.14, 1.36, -0.55],
      [-0.23, 1.2, -0.55],
    ],
    0.007,
    10,
  );
  for (let i = 0; i < 6; i++)
    K.turn(glass, [[0, 0.004], [0.022, 0.004], [0.03, 0.08], [0.028, 0.08], [0.021, 0.008]], -0.3 + (i % 2) * 0.07, 0.925, 0.3 + (i >> 1) * 0.08, 14); // prettier-ignore
  K.box(stone, 0.2, 0.05, 1.3, -0.5, 0.36, 0.05); // a slab to sit on
  for (const z of [-0.45, 0.5]) K.box(stone, 0.16, 0.34, 0.14, -0.5, 0.17, z);
  const G = K.done(),
    s = new THREE.Mesh(board(1.5, 0.5, [0, 256, 512, 192]), signs);
  s.rotation.y = -PI / 2;
  s.position.set(-0.325, 1.55, 0);
  s.receiveShadow = true;
  G.add(s);
  return G;
}

/* the beam scale of the shop, and what stands beside it: iron weights, a brass bell */
export function scale() {
  const K = kit(),
    iron = std(0x17181a, 0.5, { metalness: 0.7 }),
    brass = std(0x9a7434, 0.36, { metalness: 0.95 });
  K.turn(iron, smoothProfile([[0.1, 0], [0.1, 0.02], [0.03, 0.04], [0.013, 0.08], [0.012, 0.4], [0.02, 0.43], [0, 0.45]], 4), 0, 0, 0); // prettier-ignore
  K.box(iron, 0.52, 0.022, 0.012, 0, 0.42, 0, 0, 0, 0.09);
  for (const s of [-1, 1]) {
    const x = s * 0.255,
      y = 0.42 + s * 0.023,
      b = y - 0.31;
    for (let i = 0; i < 3; i++) {
      const a = i * 2.094 + 0.4;
      K.tube(
        iron,
        [
          [x, y, 0],
          [x + cos(a) * 0.1, b, sin(a) * 0.1],
        ],
        0.0018,
        2,
        4,
      );
    }
    K.turn(brass, [[0, -0.022], [0.06, -0.018], [0.108, 0.004], [0.112, 0.004], [0.062, -0.014], [0, -0.018]], x, b, 0, 32); // prettier-ignore
  }
  [0.032, 0.026, 0.021, 0.016].forEach(
    (r, i) =>
    K.turn(iron, [[0, 0], [r, 0], [r, r * 1.5], [r * 0.5, r * 1.7], [r * 0.5, r * 2.2], [0, r * 2.3]], 0.4 + i * 0.065, 0, 0.12, 16), // prettier-ignore
  );
  return K.done();
}

/* glass jars with sweets and biscuits. [x, y, z, kind] */
export function jars(list, X0) {
  const G = new THREE.Group(),
    prof = smoothProfile([[0, 0.003], [0.075, 0.003], [0.092, 0.025], [0.092, 0.17], [0.068, 0.205], [0.066, 0.22]], 4), // prettier-ignore
    g = new THREE.LatheGeometry(prof.map((p) => new THREE.Vector2(...p)), 28), // prettier-ignore
    glass = new THREE.MeshPhysicalMaterial({
      color: 0xd5e2de,
      roughness: 0.05,
      transparent: true,
      opacity: 0.22,
      clearcoat: 1,
      side: 2,
      depthWrite: false,
    }),
    I = new THREE.InstancedMesh(g, glass, list.length),
    lid = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.072, 0.074, 0.03, 26).translate(0, 0.232, 0),
      std(0xffffff, 0.42, { metalness: 0.2 }),
      list.length,
    ),
    n = 70,
    sw = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.0165, 6, 4),
      std(0xffffff, 0.45),
      list.length * n,
    ),
    M = new THREE.Matrix4(),
    c = new THREE.Color(),
    C = [
      [0xb8362c, 0xd99a2b, 0xe8dcc0, 0x4f7d4a],
      [0xc9a15c, 0xb98b48],
      [0x7a3a16, 0x8d4a1f],
      [0xe5e0d0, 0xd8a9a0],
      [0xd98a1e, 0xc9761a],
      [0x3d5a2c, 0x55723a],
    ];
  list.forEach(([x, y, z, k], i) => {
    I.setMatrixAt(i, M.makeTranslation(x + X0, y, z));
    lid.setMatrixAt(i, M);
    lid.setColorAt(i, c.setHex([0x8f1d18, 0x9b9da0, 0x214c7a, 0xb58a20][(k * 3 + i) % 4]));
    const full = 0.6 + 0.4 * ((i * 0.618) % 1);
    for (let j = 0; j < n; j++) {
      const a = j * 2.399 + i,
        r = 0.074 * sqrt((j * 0.618) % 1);
      M.makeScale(1, k % 2 ? 0.55 : 1, 1).setPosition(x + X0 + cos(a) * r, y + 0.018 + (j / n) * 0.16 * full, z + sin(a) * r); // prettier-ignore
      sw.setMatrixAt(i * n + j, M);
      sw.setColorAt(i * n + j, c.setHex(C[k % 6][j % C[k % 6].length]));
    }
  });
  for (const o of [I, lid, sw]) o.computeBoundingSphere();
  sw.receiveShadow = lid.receiveShadow = true;
  G.add(sw, lid, I);
  return G;
}

/* chains of little packets, torn off one by one. [x, y (top), z, turn, how many, kind] */
export function packets(list, X0, signs) {
  const w = 0.085,
    h = 0.1,
    g = new THREE.PlaneGeometry(w, h, 5, 5),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const a = p.getX(i) / (w / 2),
      b = p.getY(i) / (h / 2);
    p.setZ(i, 0.011 * (1 - a * a) * (1 - b ** 4) + 0.0015 * sin(a * 9 + b * 5));
  }
  g.computeVertexNormals();
  const N = list.reduce((s, l) => s + l[4], 0),
    m = signs.clone(),
    cell = new Float32Array(N * 2),
    I = new THREE.InstancedMesh(g, m, N),
    o = new THREE.Object3D();
  m.side = 2;
  m.roughness = 0.34;
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 cell;')
      .replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv=(uv*.96+.02+cell)*.125;');
  };
  m.customProgramCacheKey = () => 'packets';
  let n = 0;
  for (const [x, y, z, a, c, k] of list)
    for (let i = 0; i < c; i++) {
      o.position.set(
        x + X0 + 0.004 * i * sin(k * 3 + x * 9),
        y - i * h - h / 2,
        z + 0.003 * i * cos(k + x * 5),
      );
      o.rotation.set(0.05 * sin(i * 2 + k), a + 0.22 * sin(k * 2.7 + x * 30 + i * 0.35), 0.03 * sin(i + k));
      o.updateMatrix();
      I.setMatrixAt(n, o.matrix);
      // the packets are the cells 4..7 of the third and fourth row of the atlas (counted from below: 2 and 1)
      cell.set([4 + (k % 4), k % 8 < 4 ? 2 : 1], n * 2);
      n++;
    }
  g.setAttribute('cell', new THREE.InstancedBufferAttribute(cell, 2));
  I.computeBoundingSphere();
  I.castShadow = I.receiveShadow = true;
  return I;
}

/* filled gunny sacks with rolled mouths. [x, z, radius, height, colour of what is in it] */
export function sacks(list, X0) {
  const K = kit(),
    jute = std(0x7d6748, 0.98, { side: 2 });
  for (const [x, z, r, h, c] of list) {
    const g = new THREE.LatheGeometry(
        smoothProfile([[0, 0], [r * 0.85, 0], [r * 1.04, h * 0.2], [r, h * 0.75], [r * 0.84, h * 0.95], [r * 0.95, h], [r * 0.99, h * 0.93], [r * 0.93, h * 0.86]], 3).map((p) => new THREE.Vector2(...p)), // prettier-ignore
        26,
      ),
      p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const a = Math.atan2(p.getZ(i), p.getX(i)),
        k = 1 + 0.045 * sin(a * 3 + x * 9) + 0.02 * sin(a * 13 + p.getY(i) * 20);
      p.setXYZ(i, p.getX(i) * k, p.getY(i), p.getZ(i) * k);
    }
    g.computeVertexNormals();
    K.put(jute, g.translate(x + X0, 0, z));
    K.ball(std(c, 0.9), r * 0.86, x + X0, h * 0.86, z, 1, 0.26, 1);
  }
  return K.done();
}
