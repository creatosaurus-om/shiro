// What the haveli is full of, in the corridors, the passage and the maze: saris on a line, brass bells, garlanded family pictures.
import * as THREE from 'three';
import { Bench, mats } from './containers.js';
const { sin, cos, PI, min, max } = Math,
  V2 = (x, y) => new THREE.Vector2(x, y),
  std = (color, roughness = 0.8, o = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...o });
const lib = {},
  once = (k, f) => (lib[k] ||= f());

// a sari hung over a line: two falls of creased cloth with a gold border; the line is at y = 0
export function sari(i = 0, w = 0.8, len = 1.5) {
  const g = new THREE.Group(),
    cl = once('sari' + (i % 6), () => mats.cloth(i % 6));
  for (const s of [-1, 1]) {
    const L = len * (s > 0 ? 1 : 0.62),
      q = new THREE.PlaneGeometry(w, L, 30, 16),
      p = q.attributes.position,
      u = q.attributes.uv;
    for (let k = 0; k < p.count; k++) {
      const x = p.getX(k),
        d = 0.5 - p.getY(k) / L, // 0 at the line, 1 at the hem
        f = sin((x / w) * 19 + i) * 0.035 + sin((x / w) * 43 + i * 3) * 0.012;
      p.setXYZ(
        k,
        x * (0.86 + d * 0.14),
        -d * L + 0.012 * sin((x / w) * 7 + i) * d,
        s * (0.012 + 0.03 * d) + f * min(1, d * 2.5),
      );
      u.setXY(k, u.getX(k) * w * 1.6, u.getY(k) * L * 1.6);
    }
    q.computeVertexNormals();
    const o = new THREE.Mesh(q, cl);
    o.castShadow = o.receiveShadow = true;
    g.add(o);
  }
  return g;
}

// a brass temple bell on its chain; the hook is at y = 0, the bell hangs "drop" below it
export function bell(r = 0.09, drop = 0.4) {
  const b = new Bench();
  for (let y = 0.02, i = 0; y < drop; y += 0.038, i++)
    b.add(
      new THREE.TorusGeometry(0.017, 0.0042, 5, 9).scale(1, 1.4, 1),
      mats.iron,
      0,
      -y,
      0,
      0,
      i % 2 ? PI / 2 : 0,
      0,
    );
  const g = new THREE.LatheGeometry(
    [
      [r * 1.08, 0],
      [r, r * 0.08],
      [r * 0.82, r * 0.35],
      [r * 0.68, r * 1],
      [r * 0.5, r * 1.32],
      [r * 0.16, r * 1.45],
      [r * 0.1, r * 1.65],
      [0, r * 1.66],
    ].map((p) => V2(...p)),
    24,
  );
  const bm = once('bellM', () => {
    const m = mats.brass.clone();
    m.side = 2;
    m.color.set(0xc9a860);
    return m;
  });
  b.add(g, bm, 0, -drop - r * 1.6, 0);
  b.add(new THREE.SphereGeometry(r * 0.17, 8, 6), mats.iron, 0, -drop - r * 1.62, 0);
  return b.done();
}

// a family picture in a carved frame with a marigold garland over it; centred, facing +z
export function garland(w, h) {
  const b = new Bench(),
    a = once('marigold', () => std(0xb8620c, 0.95)),
    c = once('marigold2', () => std(0x8c3d08, 0.95));
  const n = max(10, Math.round(w * 34));
  for (let i = 0; i <= n; i++) {
    const t = i / n,
      x = (t - 0.5) * w * 1.04,
      y = h / 2 - sin(t * PI) * h * 0.26;
    b.add(new THREE.IcosahedronGeometry(0.019 + (i % 3) * 0.003, 1), i % 4 ? a : c, x, y, 0.035);
  }
  for (const s of [-1, 1])
    for (let i = 1; i < 6; i++)
      b.add(new THREE.IcosahedronGeometry(0.018, 1), i % 2 ? a : c, s * w * 0.52, h / 2 - i * 0.033, 0.035);
  return b.done();
}
export function portrait(map, w = 0.5, h = 0.4, flowers = true) {
  const g = new THREE.Group(),
    p = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshStandardMaterial({ map, color: 0xb8ac94, roughness: 0.35 }),
    ),
    b = new Bench();
  p.position.z = 0.004;
  for (const s of [-1, 1]) {
    b.box(mats.woodDark, w + 0.1, 0.05, 0.04, 0, s * (h / 2 + 0.02), 0);
    b.box(mats.woodDark, 0.05, h, 0.038, s * (w / 2 + 0.022), 0, 0);
    for (const t of [-1, 1])
      b.add(
        new THREE.SphereGeometry(0.022, 8, 6),
        mats.brass,
        s * (w / 2 + 0.025),
        t * (h / 2 + 0.022),
        0.02,
      );
  }
  g.add(b.done(), p);
  if (flowers) g.add(garland(w, h + 0.06));
  return g;
}

// bake everything under a group into one mesh per material (strings and lines are left as they are)
export function weld(group) {
  group.updateMatrixWorld(true);
  const inv = group.matrixWorld.clone().invert(),
    b = new Bench(),
    gone = [];
  group.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh) return;
    const g = o.geometry.clone();
    g.applyMatrix4(inv.clone().multiply(o.matrixWorld));
    b.add(g, o.material);
    gone.push(o);
  });
  gone.forEach((o) => o.parent.remove(o));
  return b.done(group);
}
