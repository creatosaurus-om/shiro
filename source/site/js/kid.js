// Chhotu, the child of the forest. From behind: a small boy in an old wet kurta. The hair hides that her face is on upside down.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { body, castMeta } from './real.js';
import { clamp, mix, smooth } from './sdf.js';
const { sin, cos, PI, max, min, abs, sqrt, sign } = Math;
let H = null;
const canvas = (w, h, f) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  f(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = 'srgb';
  t.anisotropy = 4;
  return t;
};
// wet hair: a cap on the skull and nearly three hundred flat locks that stick together toward their ends
function makeHair() {
  let s = 4711;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647,
    PV = castMeta('kid').bones.find((b) => b.n === 'head').o,
    O = [0, 0.932, 0.006],
    A = [0.101, 0.106, 0.117];
  const map = canvas(128, 256, (x, w, h) => {
    x.clearRect(0, 0, w, h);
    for (let i = 0; i < 74; i++) {
      const X = 4 + r() * (w - 8),
        L = h * (0.72 + r() * 0.28),
        g = 10 + r() * 26,
        q = r() < 0.12 ? 22 : 0;
      x.strokeStyle = `rgb(${g + q},${g + q},${g + 4 + q})`;
      x.lineWidth = 1.5 + r() * 3;
      x.beginPath();
      x.moveTo(X, 0);
      x.bezierCurveTo(X + (r() - 0.5) * 10, L * 0.4, X + (r() - 0.5) * 16, L * 0.7, mix(X, w / 2, 0.5), L);
      x.stroke();
    }
  });
  const mat = new THREE.MeshStandardMaterial({
    map,
    alphaTest: 0.4,
    side: 2,
    roughness: 0.46,
    envMapIntensity: 0.35,
    color: 0x3e4452,
  });
  const G = [[], [], []];
  const clumps = [];
  for (let i = 0; i < 30; i++)
    clumps.push({ a: (i / 30) * PI * 2 + (r() - 0.5) * 0.12, l: r(), k: 0.45 + r() * 0.4 });
  const front = (y) => 0.082 + 0.012 * smooth(0.72, 0.5, y),
    back = (y) => 0.078 + 0.014 * smooth(0.7, 0.4, y);
  for (let i = 0; i < 280; i++) {
    const a0 = i * 2.39996,
      a = ((a0 % (2 * PI)) + 2 * PI) % (2 * PI),
      c = clumps.reduce((m, q) => {
        const d = (z) => abs(((z.a - a + 3 * PI) % (2 * PI)) - PI);
        return d(q) < d(m) ? q : m;
      }),
      isF = cos(a) > -0.12,
      end = isF ? 0.845 - c.l * 0.035 - r() * 0.012 : 0.85 - c.l * 0.04 - r() * 0.015,
      n = 9,
      w0 = 0.0125 + r() * 0.007,
      up = 0.1 + r() * 0.5,
      lift = 1 + r() * 0.05,
      ph = r() * 9,
      pos = [],
      nor = [],
      uv = [],
      ix = [];
    for (let j = 0; j <= n; j++) {
      const v = j / n;
      // first over the skull, then straight down
      const arc = min(1, v / 0.42),
        f = up + (PI / 2 - up) * arc,
        dn = max(0, (v - 0.42) / 0.58);
      let y = v < 0.42 ? O[1] + cos(f) * A[1] * lift : mix(O[1], end, dn),
        q = v < 0.42 ? sin(f) : 1 - 0.05 * sin(min(1, dn * 2.2) * PI);
      const da = ((c.a - a + 3 * PI) % (2 * PI)) - PI,
        th = a + da * c.k * smooth(0.25, 1, v) + sin(v * 7 + ph) * 0.02 * v;
      let x = sin(th) * A[0] * q * lift,
        z = O[2] + cos(th) * A[2] * q * lift;
      const low = smooth(0.9, 0.79, y);
      if (low > 0) {
        const lim = 0.074,
          tx = sign(x) * min(abs(x), lim) * (1 - 0.1 * low),
          tz = isF ? max(z * 0.9, front(y)) : min(z, -back(y));
        x = mix(x, tx, low);
        z = mix(z, tz + (isF ? 1 : -1) * (i % 4) * 0.0022, low);
      }
      const w = w0 * (0.55 + 0.45 * smooth(0, 0.3, v)) * (1 - 0.72 * smooth(0.55, 1, v)),
        nx = sin(th),
        nz = cos(th),
        ny = v < 0.42 ? cos(f) : 0,
        tw = sin(v * 5 + ph) * 0.35;
      for (const e of [-1, 1]) {
        pos.push(x + e * w * cos(th + tw) - PV[0], y - PV[1], z - e * w * sin(th + tw) - PV[2]);
        nor.push(nx + e * 0.5 * nz, ny, nz - e * 0.5 * nx);
        uv.push((e + 1) / 2, 1 - v);
      }
      if (j) {
        const b = j * 2;
        ix.push(b - 2, b - 1, b, b - 1, b + 1, b);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(ix);
    G[isF ? (sin(a) > 0 ? 1 : 2) : 0].push(g);
  }
  // the cap
  const cap = new THREE.SphereGeometry(1, 36, 18, 0, PI * 2, 0, PI),
    p = cap.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      z = p.getZ(i),
      y = p.getY(i),
      th = Math.atan2(x, z),
      m = mix(2.0, 0.62, smooth(-0.35, 0.75, cos(th))),
      f = min(Math.acos(clamp(y, -1, 1)), m),
      q = sin(f) ** 0.8 * 0.985;
    p.setXYZ(
      i,
      O[0] + sin(th) * q * A[0] - PV[0],
      O[1] + cos(f) * A[1] * 1.03 - PV[1],
      O[2] + cos(th) * q * A[2] - PV[2],
    );
  }
  cap.computeVertexNormals();
  const cm = new THREE.MeshStandardMaterial({ color: 0x07070a, roughness: 0.42, side: 2 });
  return { G: G.map((g) => mergeGeometries(g)), mat, cap, cm, PV };
}
export function makeKid() {
  const r = body('kid', true),
    { B, M, root } = r,
    meta = castMeta('kid');
  H ||= makeHair();
  const mesh = (g, m) => {
    const o = new THREE.Mesh(g, m);
    o.castShadow = o.receiveShadow = true;
    return o;
  };
  const hair = H.G.map((g) => {
    const o = mesh(g, H.mat);
    o.castShadow = false; // the cap and the dress are enough
    B.head.add(o);
    return o;
  });
  B.head.add(mesh(H.cap, H.cm));
  // a thin neck
  const nk = mesh(
    (H.neck ||= new THREE.CylinderGeometry(0.031, 0.046, 0.1, 18, 4)),
    (H.skin ||= new THREE.MeshStandardMaterial({ color: 0x737a79, roughness: 0.5 })),
  );
  nk.position.set(0, 0.822, -0.008);
  nk.rotation.x = 0.12;
  B.body.add(nk);
  // the collar of his kurta
  if (!H.collar) {
    const pr = [
        [0.036, 0.797],
        [0.041, 0.807],
        [0.051, 0.808],
        [0.064, 0.801],
        [0.076, 0.789],
        [0.082, 0.772],
      ],
      g = new THREE.LatheGeometry(
        pr.map((q) => new THREE.Vector2(...q)),
        36,
      ),
      p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const a = Math.atan2(p.getX(i), p.getZ(i)),
        f = 1 + 0.035 * sin(a * 11 + 1) + 0.02 * sin(a * 17);
      p.setXYZ(i, p.getX(i) * f * 1.08, p.getY(i) + 0.003 * sin(a * 5), p.getZ(i) * f * 0.86 - 0.004);
    }
    g.computeVertexNormals();
    H.cloth ||= new THREE.MeshStandardMaterial({ color: 0x8b8b84, roughness: 0.7, side: 2 });
    H.collar = g;
  }
  B.body.add(mesh(H.collar, H.cloth));
  // eyes and teeth: under the hair, seen by nobody until it is too late
  const S = meta.S;
  H.eye ||= new THREE.MeshPhysicalMaterial({
    roughness: 0.12,
    clearcoat: 1,
    map: canvas(256, 256, (x) => {
      x.fillStyle = '#8d8a80';
      x.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 60; i++) {
        x.strokeStyle = `rgba(110,40,38,${0.1 + ((i * 7) % 5) * 0.05})`;
        x.lineWidth = 0.8;
        x.beginPath();
        const a = i * 2.4;
        x.moveTo(128 + cos(a) * 120, 128 + sin(a) * 120);
        x.lineTo(128 + cos(a + 0.12) * (62 + ((i * 13) % 30)), 128 + sin(a + 0.12) * (62 + ((i * 13) % 30)));
        x.stroke();
      }
      const g = x.createRadialGradient(128, 128, 8, 128, 128, 58);
      g.addColorStop(0, '#000');
      g.addColorStop(0.45, '#020202');
      g.addColorStop(0.5, '#23292b');
      g.addColorStop(0.9, '#0b0e10');
      g.addColorStop(1, 'rgba(60,60,58,0)');
      x.fillStyle = g;
      x.beginPath();
      x.arc(128, 128, 60, 0, 7);
      x.fill();
    }),
  });
  if (!H.eg) {
    const g = (H.eg = new THREE.SphereGeometry(1, 28, 20)),
      p = g.attributes.position,
      u = g.attributes.uv;
    for (let i = 0; i < p.count; i++) u.setXY(i, 0.5 + p.getX(i) * 0.5, 0.5 + p.getY(i) * 0.5);
  }
  const eyes = meta.eyes.map(([x, y, z]) => {
    const g = new THREE.Group(),
      e = new THREE.Mesh(H.eg, H.eye);
    g.position.set(x, y, z - 0.0138);
    e.scale.setScalar(0.0178);
    g.add(e);
    g.scale.y = 0.02;
    g.visible = false;
    g.userData.e = e;
    B.head.add(g);
    return g;
  });
  if (!H.teeth) {
    const P = meta.mouth,
      L = [];
    for (let i = 1; i < P.length - 1; i++)
      for (const s of [-1, 1]) {
        // small, flat, not quite in line; two are missing
        if ((s < 0 && i === 4) || (s > 0 && i === 9)) continue;
        const g = new THREE.SphereGeometry(1, 12, 10),
          k = 1 - abs(i - 6) / 9,
          q = g.attributes.position,
          c = new Float32Array(q.count * 3),
          sh = 0.55 + ((i * 53 + s * 17) % 11) * 0.035,
          sq = (v) => sign(v) * abs(v) ** 0.55;
        for (let n = 0; n < q.count; n++) {
          const root = smooth(-0.9, 0.8, q.getY(n) * s);
          q.setXYZ(n, sq(q.getX(n)) * (1 - 0.18 * root), sq(q.getY(n)), sq(q.getZ(n)));
          c.set([sh * (1 - 0.55 * root), sh * (0.93 - 0.6 * root), sh * (0.76 - 0.55 * root)], n * 3);
        }
        g.setAttribute('color', new THREE.BufferAttribute(c, 3));
        g.computeVertexNormals();
        g.scale(0.0033, (s < 0 ? 0.0058 : 0.0044) * (0.55 + 0.45 * k), 0.0022);
        g.rotateZ((((i * 37) % 7) - 3) * 0.035);
        g.translate(
          P[i][0],
          P[i][1] + (s < 0 ? -0.0052 : 0.0058) * k + (((i * 29) % 5) - 2) * 0.0004,
          P[i][2] - 0.008 - (((i * 31) % 4) - 1) * 0.0006,
        );
        L.push(g);
      }
    H.teeth = mergeGeometries(L);
    H.ivory = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.32 });
    H.maw = new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3(P.map(([x, y, z]) => new THREE.Vector3(x, y, z - 0.019))),
      24,
      0.013,
      8,
    );
    H.dark = new THREE.MeshStandardMaterial({ color: 0x050203, roughness: 0.4 });
  }
  B.head.add(new THREE.Mesh(H.maw, H.dark), new THREE.Mesh(H.teeth, H.ivory));
  const o = {
    ...r,
    hair,
    eyes,
    // his head alone
    headOnly() {
      M.body.visible = M.cloth.visible = false;
      B.body.children.forEach((c) => !c.isBone && (c.visible = false));
      root.position.y = -0.83;
    },
    // 0: the curtain is closed; 1: his face is free
    part(k) {
      hair[1].rotation.set(0, 0.95 * k, 0.1 * k);
      hair[2].rotation.set(0, -0.95 * k, -0.1 * k);
      hair[1].position.x = 0.012 * k;
      hair[2].position.x = -0.012 * k;
    },
    open(k, t = 0) {
      eyes.forEach((g, i) => {
        g.visible = k > 0.02;
        g.scale.y = max(0.02, k * 0.7);
        g.userData.e.rotation.set(sin(t * 23) * 0.03, sin(t * 17) * 0.05, 0);
      });
    },
    animate(t, k = 0) {
      B.body.rotation.z = sin(t * 0.7) * 0.012;
      B.body.position.y = sin(t * 1.4) * 0.002;
      B.head.rotation.x = 0.16 + sin(t * 0.6) * 0.02;
      B.head.rotation.z = k;
      for (const s of ['L', 'R']) {
        const d = s === 'L' ? 1 : -1;
        B['arm' + s].rotation.set(-0.05, 0, -d * 0.1 + sin(t * 0.7 + d) * 0.01);
        B['fore' + s].rotation.set(-0.16, 0, 0);
        B['hand' + s].rotation.set(-0.1, 0, 0);
      }
    },
    // face hidden in the crook of his arm, against the tree: counting
    count(t) {
      this.animate(t);
      B.head.rotation.x = 0.42;
      for (const [q, d] of [
        ['L', 1],
        ['R', -1],
      ]) {
        B['arm' + q].rotation.set(-1.75, 0, -d * 0.15);
        B['fore' + q].rotation.set(-0.75, 0, -d * 1.25);
        B['hand' + q].rotation.set(0, 0, 0);
      }
    },
    // arms toward you, fingers down
    reach(k) {
      for (const s of ['L', 'R']) {
        const d = s === 'L' ? 1 : -1;
        B['arm' + s].rotation.set(mix(-0.05, -1.45, k), 0, -d * 0.12);
        B['fore' + s].rotation.set(mix(-0.16, -0.1, k), 0, 0);
        B['hand' + s].rotation.set(mix(-0.1, 0.7, k), 0, 0);
      }
    },
    mats: [M.body.material, M.head.material, M.cloth.material],
  };
  o.animate(0);
  return o;
}
