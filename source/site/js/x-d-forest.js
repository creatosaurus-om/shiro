// Small things along the forest path, at the height of a dog: fireflies that go out, eyes that are only dew, a cobweb, leaves he
// kicks up, peeling bark, a torn chunri, a goat's bones, a child's lost chappal, an owl without a sound.
import * as THREE from 'three';
import { chunri, scarf } from './trees.js';
import { smooth, mix } from './sdf.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
const { sin, cos, PI, hypot, atan2, max, min, abs, random, floor } = Math,
  T = THREE,
  ball = (r, a = 10, b = 7) => new T.SphereGeometry(r, a, b);
let MAT, DOT;
const mats = () => {
  if (MAT) return;
  MAT = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, side: 2 });
  const c = document.createElement('canvas'),
    x = c.getContext('2d'),
    g = x.createRadialGradient(16, 16, 0, 16, 16, 16);
  c.width = c.height = 32;
  g.addColorStop(0, '#fff');
  g.addColorStop(0.25, 'rgba(255,255,255,.7)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g;
  x.fillRect(0, 0, 32, 32);
  DOT = new T.CanvasTexture(c);
};
const dots = (n, size) => {
  const g = new T.BufferGeometry();
  for (const k of ['position', 'color']) g.setAttribute(k, new T.BufferAttribute(new Float32Array(n * 3), 3));
  const o = new T.Points(
    g,
    new T.PointsMaterial({ size, map: DOT, vertexColors: true, transparent: true, depthWrite: false, fog: false, blending: 2 }),
  ); // prettier-ignore
  o.frustumCulled = false;
  o.layers.set(1);
  return o;
};
// many painted pieces, one mesh
const kit = () => {
  const L = [];
  return {
    add(g, c, p = [0, 0, 0], r = [0, 0, 0], s = 1) {
      g = g.index ? g.toNonIndexed() : g;
      g.deleteAttribute('uv');
      const q = new T.Color(c),
        n = g.attributes.position.count,
        a = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) q.toArray(a, i * 3);
      g.setAttribute('color', new T.BufferAttribute(a, 3));
      const m = new T.Matrix4().makeRotationFromEuler(new T.Euler(...r, 'YXZ'));
      L.push(g.applyMatrix4(m.scale(new T.Vector3(s, s, s)).setPosition(...p)));
    },
    mesh() {
      const o = new T.Mesh(mergeGeometries(L), MAT);
      o.receiveShadow = true;
      return o;
    },
  };
};
const blade = (h, w, lean) => {
  const g = new T.PlaneGeometry(w, h, 1, 6).translate(0, h / 2, 0),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const v = p.getY(i) / h;
    p.setXYZ(i, p.getX(i) * (1 - v * 0.85), p.getY(i) * (1 - 0.18 * v * v), lean * v * v);
  }
  g.computeVertexNormals();
  return g;
};
function owl() {
  const g = new T.Group(),
    b = kit(),
    f = kit();
  b.add(ball(0.09, 14, 10).scale(1, 1.55, 0.9), 0x4e3820, [0, 0.13, 0]);
  b.add(ball(0.078, 12, 9).scale(1, 1.4, 0.8), 0x6e5636, [0, 0.12, 0.022]);
  b.add(new T.BoxGeometry(0.07, 0.14, 0.012), 0x6b4d2e, [0, 0.01, -0.07], [0.35, 0, 0]);
  f.add(ball(0.08, 14, 10), 0x4e3820, [0, 0.03, 0]);
  for (const s of [-1, 1]) {
    f.add(ball(0.036, 12, 8).scale(1, 1.3, 0.35), 0x9c8a68, [s * 0.026, 0.032, 0.067], [0, s * 0.25, 0]);
    f.add(ball(0.0125), 0x050304, [s * 0.027, 0.038, 0.078]);
  }
  f.add(new T.ConeGeometry(0.008, 0.03, 5), 0xb08a50, [0, 0.016, 0.086], [2.7, 0, 0]);
  const head = f.mesh(),
    wing = [-1, 1].map((s) => {
      const w = kit(),
        q = new T.PlaneGeometry(0.4, 0.17, 6, 2).rotateX(-PI / 2).translate(s * 0.2, 0, 0),
        p = q.attributes.position;
      for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) * (1 - (abs(p.getX(i)) / 0.44) ** 3) - 0.04);
      w.add(q, 0x4a3520);
      const o = w.mesh();
      o.position.set(s * 0.05, 0.2, -0.01);
      g.add(o);
      return o;
    });
  head.position.y = 0.245;
  g.add(b.mesh(), head);
  return { g, head, wing };
}

/* o: { X, flies: [x0, x1, z0, z1, n], eyes: [[x, z]], web: [x, z, turn], caps: [[x, z, n]], full } ; full = the things of the first walk.
   Returns update(dt, time, dog, foe, dark): foe = where he is, dark = every light holds its breath */
export function forestBits(root, o) {
  mats();
  const X = o.X,
    K = kit(),
    R = (a, b) => a + random() * (b - a);
  for (const [x, z, n] of o.caps)
    for (let i = 0; i < n; i++) {
      const s = R(0.5, 1.5),
        a = R(0, 6.3),
        r = R(0.03, 0.2),
        p = [X + x + sin(a) * r, 0, z + cos(a) * r],
        t = [R(-0.2, 0.2), a, R(-0.2, 0.2)],
        V = [[0, 0.058], [0.018, 0.055], [0.034, 0.042], [0.04, 0.026], [0.03, 0.03], [0.006, 0.034]]; // prettier-ignore
      K.add(new T.CylinderGeometry(0.006, 0.009, 0.05, 6).translate(0, 0.02, 0), 0xc9bfa6, p, t, s);
      K.add(new T.LatheGeometry(V.map((q) => new T.Vector2(...q)), 10), i % 3 ? 0xb9a27c : 0x8c4a2c, p, t, s); // prettier-ignore
    }
  // two drops at the ends of two blades of grass: from afar they are eyes
  const E = [];
  for (const [x, z] of o.eyes) {
    const y = R(0.3, 0.4),
      a = atan2(-x, 2.5);
    for (let i = 0; i < 7; i++) {
      const e = i < 2,
        h = e ? y / 0.82 : R(0.2, 0.5),
        s = e ? (i ? 0.028 : -0.028) : R(-0.1, 0.1),
        l = e ? 0.12 : R(-0.2, 0.2);
      K.add(blade(h, 0.014, l), e ? 0x4a5a2c : 0x35431f, [X + x + cos(a) * s, 0, z - sin(a) * s], [0, a, 0]);
      if (e) E.push({ x: X + x + cos(a) * s + sin(a) * l, y: y - 0.006, z: z - sin(a) * s + cos(a) * l, t: 0, w: i * 0.45 });
    }
  }
  const [x0, x1, z0, z1, n] = o.flies,
    F = Array.from({ length: n }, () => ({ x: X + R(x0, x1), y: R(0.15, 1.2), z: R(z0, z1), s: R(0, 99), k: 0 })),
    P = dots(n + E.length, 0.085),
    pp = P.geometry.attributes.position,
    pc = P.geometry.attributes.color;
  root.add(P);
  // an orb web in the fork of a dead twig
  const web = new T.Group();
  let silk, drops;
  {
    const [x, z, ry] = o.web,
      l = [],
      at = (a, r) => [sin(a) * r * (1 + 0.12 * sin(a * 3)), cos(a) * r, -0.03 * (1 - r / 0.2)],
      d = dots(110, 0.011),
      N = 15;
    for (let i = 0; i < N; i++) l.push(...at(0, 0), ...at((i / N) * 2 * PI, 0.2));
    for (let i = 0; i < N * 11; i++) {
      if (sin(i * 2.4) + sin(i * 0.37) > 1.5) continue; // torn here and there
      const r = (k) => 0.03 + (k / N) * 0.0145;
      l.push(...at((i / N) * 2 * PI, r(i)), ...at(((i + 1) / N) * 2 * PI, r(i + 1)));
      if (i % 3 < 2) {
        const j = floor(i / 3) * 2 + (i % 3);
        d.geometry.attributes.position.setXYZ(j, ...at(((i + 0.5) / N) * 2 * PI, r(i) - 0.002));
        d.geometry.attributes.color.setXYZ(j, 0.4, 0.5, 0.62);
      }
    }
    const g = new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute(l, 3)),
      w = new T.LineSegments(g, (silk = new T.LineBasicMaterial({ color: 0x8294a6, transparent: true, depthWrite: false })));
    drops = d.material;
    w.layers.set(1);
    web.add(w, d);
    web.position.set(X + x, 0.36, z);
    web.rotation.y = ry;
    root.add(web);
    for (const s of [-1, 1]) {
      const c = new T.CatmullRomCurve3(
        [[0, -0.02], [0.05, 0.1], [0.2, 0.26], [0.21, 0.46], [0.1, 0.68]].map(([a, b]) => new T.Vector3(a * s, b, 0)), // prettier-ignore
      );
      K.add(new T.TubeGeometry(c, 10, 0.009, 5), 0x4a3a2c, [X + x, 0, z], [0, ry, 0]);
    }
  }
  // the leaves he kicks up
  const LN = 36,
    LV = new T.InstancedMesh(new T.PlaneGeometry(0.1, 0.045), new T.MeshStandardMaterial({ color: 0x6b4526, roughness: 0.9, side: 2 }), LN),
    lv = Array.from({ length: LN }, () => ({ y: -1, x: 0, z: 0, vx: 0, vy: 0, vz: 0, r: 0, s: 1 })),
    ob = new T.Object3D();
  LV.frustumCulled = false;
  LV.layers.set(1);
  root.add(LV);
  let li = 0,
    lt = 0,
    flap,
    rag,
    OW;
  if (o.full) {
    const chappal = (c, p, r) => {
      const sole = (h, y) => {
        const g = new T.CylinderGeometry(0.034, 0.034, h, 18),
          q = g.attributes.position;
        for (let i = 0; i < q.count; i++) q.setZ(i, q.getZ(i) * 2.2), q.setX(i, q.getX(i) * (1 + q.getZ(i) * 2.4));
        return g.translate(0, y, 0);
      };
      K.add(sole(0.008, 0.004), 0x2f5f9a, p, r);
      K.add(sole(0.005, 0.0105), c, p, r);
      for (const s of [-1, 1]) {
        const v = new T.QuadraticBezierCurve3(new T.Vector3(0, 0.01, 0.045), new T.Vector3(s * 0.02, 0.05, 0.02), new T.Vector3(s * 0.032, 0.01, -0.022)); // prettier-ignore
        K.add(new T.TubeGeometry(v, 8, 0.004, 5), 0x2f5f9a, p, r);
      }
    };
    // one lies where it was lost. The other stands before the tree, its toe to the bark
    chappal(0x7d7866, [X + 2.75, 0.03, -10.1], [0.1, 2.2, 1.15]);
    chappal(0x7d7866, [X + 0.42, 0.012, -42.72], [0, PI, 0]);
    // a goat that never came down from the hill: skull, ribs, and the bell on its rope
    {
      const x = X - 2.9,
        z = -16.2,
        B = 0x7c7058;
      K.add(ball(0.05, 12, 9).scale(0.85, 0.8, 1.15), B, [x, 0.05, z]);
      K.add(new T.CylinderGeometry(0.018, 0.036, 0.13, 8).rotateX(PI / 2), B, [x, 0.036, z + 0.095], [0.12, 0, 0]);
      for (const s of [-1, 1]) {
        K.add(ball(0.0155), 0x080605, [x + s * 0.034, 0.058, z + 0.034]);
        const c = new T.QuadraticBezierCurve3(new T.Vector3(s * 0.02, 0.08, 0), new T.Vector3(s * 0.06, 0.2, -0.03), new T.Vector3(s * 0.13, 0.17, -0.14)); // prettier-ignore
        K.add(new T.TubeGeometry(c, 8, 0.011, 6), 0x3b3127, [x, 0, z]);
      }
      for (let i = 0; i < 6; i++)
        K.add(new T.TorusGeometry(0.12 - i * 0.008, 0.006, 5, 12, 2.3), B, [x + 0.02, -0.01, z - 0.24 - i * 0.055], [0.12, R(-0.15, 0.15), 0.4]); // prettier-ignore
      K.add(new T.CylinderGeometry(0.012, 0.028, 0.045, 10), 0xa07c34, [x + 0.12, 0.028, z - 0.09], [0, 0, 1.2]);
      const c = new T.CatmullRomCurve3([[0.1, 0.02, -0.1], [0.2, 0.01, -0.3], [-0.05, 0.012, -0.62], [-0.5, 0.01, -0.6]].map((q) => new T.Vector3(...q))); // prettier-ignore
      K.add(new T.TubeGeometry(c, 20, 0.007, 5), 0x7a6240, [x, 0, z]);
    }
    // the skin of a deodar (made like cedar() in woods.js): the point on its bark at height y, side a (in fourteenths of a turn)
    const skin = ([cx, cz, r], y, a) => {
      const f = (i, j) => {
          const t = (i / 14) * 2 * PI,
            q = atan2(cos(t), sin(t)),
            Y = -5.5 + j * 1.375,
            k = r * mix(1.25, 0.7, j / 8) * (1 + 0.09 * sin(q * 7 + Y) + 0.05 * sin(q * 13));
          return [sin(t) * k, cos(t) * k];
        },
        i = floor(a),
        j = floor((y + 0.1) / 1.375),
        v = (y + 0.1) / 1.375 - j,
        e = (i) => [0, 1].map((c) => mix(f(i, j)[c], f(i, j + 1)[c], v)),
        [p, q] = [e(i), e(i + 1)];
      return { x: cx + mix(p[0], q[0], a - i), z: cz + mix(p[1], q[1], a - i), a: atan2(-(q[1] - p[1]), q[0] - p[0]) };
    };
    // somebody has kept count on the tree, no higher than a child can reach
    for (let i = 0; i < 26; i++) {
      const five = i % 5 === 4,
        s = skin(o.trees[0], 0.55 + floor(i / 10) * 0.16, [0.18, 13.2][floor(i / 5) % 2] + (five ? 0.24 : (i % 5) * 0.14));
      K.add(new T.BoxGeometry(0.009, five ? 0.21 : 0.1, 0.008), 0xc79a68, [s.x, 0.55 + floor(i / 10) * 0.16, s.z], [0, s.a, five ? 1.2 : R(-0.12, 0.12)]); // prettier-ignore
    }
    // bark that comes off in strips; one of them still moves
    const strip = (h) => {
      const g = new T.PlaneGeometry(0.1, h, 4, 8).translate(0, h / 2, 0),
        p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const v = p.getY(i) / h;
        p.setZ(i, 0.012 + 0.2 * v * v * v - (p.getX(i) * 9 * v) ** 2 * 0.09);
      }
      g.computeVertexNormals();
      return g;
    };
    o.trees.slice(1, 5).forEach((t, i) => {
      const c = t[0] < X ? 2 : 11;
      for (let j = 0; j < 3; j++) {
        const y = 0.2 + j * 0.28,
          s = skin(t, y, c + 0.2 + j * 0.3),
          h = R(0.25, 0.5);
        if (i || j) K.add(strip(h), 0x3e2a1e, [s.x, y, s.z], [0, s.a, 0]);
        else {
          const k = kit();
          k.add(strip(0.5), 0x3e2a1e);
          flap = k.mesh();
          flap.position.set(s.x, y, s.z);
          flap.rotation.set(0, s.a, 0, 'YXZ');
          root.add(flap);
        }
      }
    });
    // half a chunri on a thorn
    K.add(new T.CylinderGeometry(0.006, 0.014, 0.85, 5).translate(0, 0.42, 0), 0x46382a, [X - 3.1, 0, -13.2], [0.1, 0, -0.18]);
    K.add(new T.CylinderGeometry(0.005, 0.009, 0.32, 5).translate(0, 0.15, 0), 0x46382a, [X - 3.0, 0.5, -13.17], [0, 0, -0.9]);
    const g = scarf(0.2, 0.52, 0, 0, 0, 0, 2),
      p = g.attributes.position;
    for (let i = 49; i < 56; i++) p.setY(i, p.getY(i) + [0.02, 0.17, 0.05, 0.22, 0.1, 0, 0.13][i - 49]);
    rag = new T.Mesh(g, chunri());
    rag.position.set(X - 2.8, 0.68, -13.17);
    rag.rotation.y = 0.5;
    root.add(rag);
    OW = owl();
    root.add(OW.g);
  }
  root.add(K.mesh());
  const seat = [X - 0.2, 1.08, -6.75];
  let fly = 0,
    turn = 0;
  return (dt, t, D, foe, dark) => {
    const fd = foe ? hypot(foe.x - D.x, foe.z - D.z) : 99;
    F.forEach((f, i) => {
      const x = f.x + sin(t * 0.31 + f.s) * 0.5,
        y = f.y + sin(t * 0.7 + f.s * 2) * 0.12,
        z = f.z + cos(t * 0.23 + f.s) * 0.5,
        d = hypot(x - D.x, z - D.z),
        on = dark || d < 1.7 || fd < 7 || (foe && hypot(x - foe.x, z - foe.z) < 7) ? 0 : 1;
      f.k += (on - f.k) * min(1, dt * (on ? 0.5 : 9)); // out at once, back slowly
      const b = f.k * smooth(0.1, 0.9, sin(t * (1.1 + (f.s % 1) * 0.8) + f.s)) * smooth(17, 10, d);
      pp.setXYZ(i, x, y, z);
      pc.setXYZ(i, b * 0.75, b, b * 0.2);
    });
    E.forEach((e, i) => {
      const d = hypot(e.x - D.x, e.z - D.z);
      if (d < 1.9 || e.t) e.t += dt;
      if (d > 9) e.t = 0;
      const q = max(0, e.t - e.w),
        y = e.y - 4.9 * q * q,
        b = y > 0 ? smooth(11, 7, d) * mix(0.35, 0.8, smooth(1, 4, d)) : 0;
      pp.setXYZ(n + i, e.x, max(0, y), e.z);
      pc.setXYZ(n + i, b, b * 0.85, b * 0.5);
    });
    pp.needsUpdate = pc.needsUpdate = true;
    const wd = hypot(web.position.x - D.x, web.position.z - D.z);
    silk.opacity = 0.17 * smooth(3.4, 1, wd); // seen late, like every web
    drops.opacity = 0.6 * smooth(2.6, 0.9, wd);
    web.rotation.x = sin(t * 1.3) * 0.03 + sin(t * 17) * 0.05 * smooth(2, 0.8, wd) * min(1, D.v);
    // leaves
    if (D.v > 1.2 && (lt -= dt) < 0) {
      lt = R(0.05, 0.6 / D.v);
      Object.assign(lv[li++ % LN], { x: D.x - sin(D.a) * 0.2 + R(-0.12, 0.12), y: 0.03, z: D.z - cos(D.a) * 0.2 + R(-0.12, 0.12), vx: -sin(D.a) * R(0.1, 0.6) + R(-0.3, 0.3), vz: -cos(D.a) * R(0.1, 0.6) + R(-0.3, 0.3), vy: R(0.6, 0.9) + D.v * 0.15, r: R(0, 9), s: R(0.6, 1.2) }); // prettier-ignore
    }
    lv.forEach((l, i) => {
      if (l.y > 0.016) {
        l.vy = max(-0.45, l.vy - 4 * dt); // a leaf does not fall, it sinks
        l.x += (l.vx + (l.vy < 0 ? sin(t * 7 + l.r) * 0.3 : 0)) * dt;
        l.z += l.vz * dt;
        l.y = max(0.015, l.y + l.vy * dt);
      }
      const a = smooth(0.015, 0.1, l.y);
      ob.position.set(l.x, l.y, l.z);
      ob.rotation.set(-PI / 2 + a * sin(t * 8 + l.r) * 1.2, a * sin(t * 6 + l.r), l.r);
      ob.scale.setScalar(l.y < 0 ? 0 : l.s);
      ob.updateMatrix();
      LV.setMatrixAt(i, ob.matrix);
    });
    LV.instanceMatrix.needsUpdate = true;
    if (!OW) return;
    flap.rotation.x = 0.05 + 0.05 * sin(t * 2.1) + 0.04 * sin(t * 5.3);
    rag.rotation.x = 0.08 * sin(t * 1.4) + 0.04 * sin(t * 3.7);
    rag.rotation.z = 0.07 * sin(t * 1.1 + 1);
    // the owl only watches; when he comes near it is gone, and nothing was heard. If somebody is behind him, it looks at that
    const d = hypot(seat[0] - D.x, seat[2] - D.z);
    if (d > 15) fly = 0;
    else if (fly || (d < 3.1 && !foe)) fly += dt;
    OW.g.visible = fly < 3;
    const w = foe || D,
      k = smooth(0, 0.35, fly),
      s = max(0, fly - 0.25);
    OW.g.position.set(seat[0] - s * s * 1.3, seat[1] + s * 0.55 + sin(fly * 9) * 0.03 * k, seat[2] - s * 1.6);
    OW.g.rotation.set(k * 0.9, mix(0.5, -2.4, k), 0, 'YXZ');
    const to = atan2(w.x - seat[0], w.z - seat[2]) - 0.5;
    turn += (atan2(sin(to), cos(to)) - turn) * min(1, dt * 5);
    OW.head.rotation.set(-0.8 * k + 0.12, turn * (1 - k), fly ? 0 : 0.25 * smooth(0.6, 0.9, sin(t * 0.4)));
    OW.wing.forEach((q, i) => {
      const e = i ? 1 : -1;
      q.scale.setScalar(0.45 + 0.75 * k);
      q.rotation.set(0, 0, e * mix(-1.45, 0.25 + sin(fly * 13) * 0.6 * smooth(1.8, 0.9, fly), k));
    });
  };
}
