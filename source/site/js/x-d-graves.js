// Small things at the graves, the well and in the hut: what people left, what came out of the water, and what Genzo sews.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { parts3 as lib } from './real.js';
import { POSES, frame, turn } from './grip.js';
const { sin, cos, PI, abs } = Math,
  V = (...a) => new THREE.Vector3(...a);

export function graveBits(scene, WX, G) {
  let s = 91;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647,
    M = {
      dull: { roughness: 0.92 },
      wet: { roughness: 0.12, polygonOffset: true, polygonOffsetFactor: -2 },
      metal: { roughness: 0.38, metalness: 0.75 },
    },
    bag = { dull: [], wet: [], metal: [] },
    put = (k, c, g, x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0) => {
      g = g.index ? g.toNonIndexed() : g;
      g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')));
      g.translate(x + WX, y, z);
      const C = new THREE.Color(c),
        a = new Float32Array(g.attributes.position.count * 3);
      for (let i = 0; i < a.length; i += 9) {
        const q = 0.75 + r() * 0.45;
        for (let j = 0; j < 9; j += 3) a.set([C.r * q, C.g * q, C.b * q], i + j);
      }
      g.setAttribute('color', new THREE.BufferAttribute(a, 3));
      bag[k].push(g);
    },
    ball = (k, c, R, x, y, z, a = 1, b = 1, d = 1, n = 7) =>
      put(k, c, new THREE.SphereGeometry(R, n, 5).scale(a, b, d), x, y, z),
    box = (k, c, w, h, d, ...p) => put(k, c, new THREE.BoxGeometry(w, h, d), ...p),
    turned = (k, c, P, x, y, z, n = 11) =>
      put(k, c, new THREE.LatheGeometry(P.map((p) => new THREE.Vector2(...p)), n), x, y, z),
    line = (k, c, P, R = 0.002, n = 8, q = 4) =>
      put(k, c, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P.map((p) => V(...p))), n, R, q)),
    flower = (x, y, z, k = 1) =>
      put('dull', [0x6a3a0a, 0x4a2a0a, 0x7a4a10, 0x2e1c0c][(r() * 4) | 0], new THREE.IcosahedronGeometry(0.019 * k, 0).scale(1, 0.62, 1), x, y + 0.009, z, r() * 6),
    diya = (x, y, z, c = 0x6b3820) => {
      turned('dull', c, [[0, 0], [0.026, 0], [0.043, 0.02], [0.038, 0.021], [0.02, 0.008], [0, 0.007]], x, y, z);
      line('dull', 0x050403, [[x + 0.012, y + 0.01, z], [x + 0.03, y + 0.017, z], [x + 0.046, y + 0.027, z]], 0.003, 3);
    },
    candle = (x, y, z, h) => {
      put('wet', 0xb8ab8c, new THREE.CylinderGeometry(0.013, 0.017, h, 9), x, y + h / 2, z);
      line('dull', 0x050403, [[x, y + h, z], [x + 0.003, y + h + 0.011, z]], 0.0015, 1);
      for (let i = 0; i < 6; i++) ball('wet', 0xb8ab8c, 0.014 + r() * 0.012, x + sin(i * 1.1) * 0.024, y, z + cos(i * 1.1) * 0.024, 1, 0.3, 1);
    };

  // one mesh for each place
  const flush = () => {
    for (const k in bag) {
      if (!bag[k].length) continue;
      const o = new THREE.Mesh(mergeGeometries(bag[k]), M[k]);
      o.receiveShadow = true;
      scene.add(o);
      bag[k] = [];
    }
  };
  for (const k in M) M[k] = new THREE.MeshStandardMaterial({ vertexColors: true, side: 2, ...M[k] });
  /* the graves nearest to the way: what people still bring, and it all dies here */
  G.filter((q) => abs(q[0]) < 6.6).forEach(([x, z], i) => {
    const e = -Math.sign(x),
      X = x + e * 0.42; // the side he passes
    if (i % 3 < 2)
      for (let k = 0; k < 24; k++) {
        const a = k * 0.262;
        flower(X + sin(a) * (0.13 + r() * 0.012), 0, z + cos(a) * (0.17 + r() * 0.012));
      }
    for (let k = 0; k < 7; k++) flower(X + e * r() * 0.5, 0, z + (r() - 0.5) * 0.9, 0.5 + r() * 0.4);
    diya(X, 0, z);
    if (i % 2) candle(X - e * 0.04, 0, z + 0.27, 0.02 + r() * 0.05);
    // broken glass bangles
    else for (let k = 0; k < 4; k++) put('wet', k % 2 ? 0x0c5a2c : 0x8a0d12, new THREE.TorusGeometry(0.028, 0.0022, 4, 9, 1 + r() * 3), X + e * (0.1 + r() * 0.15), 0.006, z + r() * 0.3 - 0.1, 0, PI / 2);
  });
  // between the children's stones: six old lamps, burnt out. The seventh is new. A needle waits in it, and somebody's white fur
  for (let i = 0; i < 7; i++) {
    const a = i * 0.9,
      x = sin(a) * 0.62,
      z = -63 + cos(a) * 0.62;
    diya(x, 0.004, z, i ? 0x4a2a1a : 0xa8502a);
    if (i) for (let k = 0; k < 5; k++) flower(x * 1.25 + (r() - 0.5) * 0.12, 0, -63 + (z + 63) * 1.25 + (r() - 0.5) * 0.12, 0.8);
    else {
      line('metal', 0xaaa9a4, [[x - 0.05, 0.03, z], [x + 0.05, 0.02, z + 0.02]], 0.0018, 1);
      line('dull', 0x8a0f10, [[x - 0.05, 0.03, z], [x - 0.09, 0.008, z + 0.05], [x - 0.02, 0.008, z + 0.12], [x, 0.008, z + 0.24]], 0.0016, 16);
      for (let k = 0; k < 16; k++) line('dull', 0xc9c4b8, [[x, 0.018, z], [x + (r() - 0.5) * 0.03, 0.035, z + (r() - 0.5) * 0.03], [x + (r() - 0.5) * 0.08, 0.03, z + (r() - 0.5) * 0.08]], 0.0007, 3, 3);
    }
  }

  flush();
  /* the well */
  const wx = 2.4,
    wz = -92,
    on = (a, R, y) => [wx + sin(a) * R, y, wz + cos(a) * R];
  // four nails, again and again, all the way up the inside. They end at the rim
  for (let i = 0; i < 11; i++) {
    const a = i * 0.571 + r() * 0.3,
      t0 = 0.12 + r() * 0.35,
      l = 0.2 + r() * 0.3;
    for (let k = 0; k < 4; k++) {
      const P = [0, 0.5, 1].map((q) => {
        const t = t0 + q * l + abs(k - 1.4) * 0.03;
        return on(a + (k - 1.5) * 0.042 * (1 + q * 0.25) + 0.05 * q * sin(i), 0.697 - 0.36 * t, 0.452 - 0.438 * t);
      });
      line('dull', 0xa59c8c, P, 0.0019 + r() * 0.0012, 4, 3);
      if (k < 3) line('wet', 0x2c0705, [P[0], P[1]], 0.0026, 2, 3);
    }
  }
  // the rim, worn by the rope; its fibres hang in the grooves. Beside them, hair that did climb out
  for (let i = 0; i < 3; i++) {
    const a = -1.02 + i * 0.07;
    line('dull', 0x0d0b09, [on(a, 0.71, 0.74), on(a, 0.74, 0.766), on(a, 0.9, 0.766), on(a, 0.935, 0.74)], 0.009, 8, 5);
    for (let k = 0; k < 9; k++) line('dull', 0x8a744a, [on(a, 0.88, 0.77), on(a + (r() - 0.5) * 0.08, 0.95, 0.76), on(a + (r() - 0.5) * 0.12, 0.96 + r() * 0.03, 0.7 - r() * 0.08)], 0.0009, 4, 3);
  }
  for (let i = 0; i < 60; i++) {
    const c = [-0.35, 0.25, -1.5][i % 3],
      a = c + (r() - 0.5) * 0.16,
      b = c + (r() - 0.5) * 0.05;
    line('wet', 0x07070a, [on(b, 0.62, 0.36), on(a, 0.705, 0.6), on(a, 0.73, 0.77), on(a + 0.03, 0.88, 0.772), on(b, 0.945, 0.72), on(b, 0.965, 0.6 - r() * 0.32)], 0.0012, 12, 3);
  }
  candle(...on(0.7, 0.82, 0.765), 0.05);
  // small wet feet: out of the well, to the door of the hut
  for (let i = 0; i < 15; i++) {
    const t = i / 14,
      e = i % 2 ? 1 : -1,
      d = Math.atan2(-2.5, -7) + (i === 14 ? PI : (r() - 0.5) * 0.25),
      x = 1.15 - 2.5 * t,
      z = -93.35 - 7 * t,
      spot = (u, v, a, b) =>
        put('wet', 0x07090b, new THREE.CircleGeometry(1, 9).scale(a, b, 1), x + (e * 0.055 + u * e) * cos(d) + v * sin(d), 0.009, z - (e * 0.055 + u * e) * sin(d) + v * cos(d), d, -PI / 2);
    spot(0, -0.03, 0.019, 0.041);
    spot(0, 0.03, 0.027, 0.024);
    for (let k = 0; k < 5; k++) spot(-0.021 + k * 0.0105, 0.066 - k * k * 0.0011, 0.0075 - k * 0.0008, 0.008 - k * 0.0008);
  }

  flush();
  /* the hut: he sews here */
  const bx = -5.2,
    bz = -105.8,
    by = 0.32,
    red = 0x8a0f10;
  // shears, a sickle, an awl, needles in a row, thread
  for (const e of [-1, 1]) {
    box('metal', 0x4a4844, 0.018, 0.004, 0.15, bx + 0.2 + e * 0.012, by + 0.004, bz + 0.12, e * 0.16);
    put('metal', 0x2a2826, new THREE.TorusGeometry(0.024, 0.005, 5, 12), bx + 0.2 - e * 0.034, by + 0.006, bz + 0.01, 0, PI / 2);
  }
  for (let i = 0; i < 6; i++) line('metal', 0xb5b3ac, [[bx - 0.06 + i * 0.025, by + 0.003, bz + 0.14], [bx - 0.057 + i * 0.025, by + 0.003, bz + 0.21]], 0.0014, 1);
  for (let k = 0; k < 7; k++) put('dull', red, new THREE.TorusGeometry(0.018, 0.006, 4, 10), bx + 0.02, by + 0.006 + k * 0.008, bz - 0.1, 0, PI / 2);
  line('dull', red, [[bx + 0.04, by + 0.02, bz - 0.08], [bx + 0.46, by, bz + 0.1], [bx + 0.5, 0.012, bz + 0.12], [bx + 0.9, 0.012, bz + 0.3], [-3.5, 0.02, -106.1]], 0.0018, 40);
  // six dolls with sewn mouths against the wall; the seventh is a dog of white wool, and it is not finished
  const dolls = [0x5a2020, 0x24383c, 0x5c4a20, 0x33203a, 0x28381f, 0x5a3a28];
  dolls.forEach((c, i) => {
    const x = -3.3 + i * 0.27,
      z = -106.16,
      t = (r() - 0.5) * 0.2;
    put('dull', c, new THREE.CylinderGeometry(0.022, 0.058, 0.13, 9), x, 0.07, z, 0, -0.12, t);
    ball('dull', 0x8a7a60, 0.036, x - t * 0.1, 0.165, z - 0.005, 1, 1.1, 0.9, 10);
    ball('dull', 0x0a0808, 0.037, x - t * 0.1, 0.176, z - 0.012, 1.04, 1, 0.9, 10);
    for (const e of [-1, 1]) {
      line('dull', 0x8a7a60, [[x + e * 0.02, 0.12, z], [x + e * 0.07, 0.07, z + 0.03]], 0.009, 2, 5);
      line('dull', 0x8a7a60, [[x + e * 0.025, 0.014, z + 0.03], [x + e * 0.035, 0.014, z + 0.13]], 0.012, 2, 5);
      box('dull', 0x050404, 0.007, 0.007, 0.004, x - t * 0.1 + e * 0.013, 0.17, z + 0.0275);
    }
    box('dull', red, 0.03, 0.0025, 0.004, x - t * 0.1, 0.149, z + 0.0265);
    for (let k = 0; k < 5; k++) box('dull', red, 0.002, 0.012, 0.004, x - t * 0.1 - 0.012 + k * 0.006, 0.149, z + 0.028, 0, 0, 0.3);
  });
  {
    const x = -3.62,
      z = -105.98,
      c = 0xb9b3a4;
    ball('dull', c, 0.05, x, 0.075, z, 1.5, 0.95, 0.9, 9);
    ball('dull', c, 0.036, x + 0.08, 0.13, z + 0.02, 1.1, 1, 1, 9);
    ball('dull', c, 0.018, x + 0.112, 0.121, z + 0.03, 1.3, 0.8, 0.9);
    for (const e of [-1, 1]) {
      put('dull', c, new THREE.ConeGeometry(0.014, 0.034, 5), x + 0.07, 0.172, z + 0.02 + e * 0.02);
      line('dull', c, [[x + 0.05, 0.06, z + e * 0.025], [x + 0.055, 0.006, z + e * 0.03]], 0.011, 1, 5);
    }
    line('dull', c, [[x - 0.05, 0.06, z + 0.025], [x - 0.055, 0.006, z + 0.03]], 0.011, 1, 5); // it has only three legs yet
    line('metal', 0xc8c6be, [[x + 0.13, 0.12, z + 0.02], [x + 0.17, 0.155, z + 0.07]], 0.0016, 1);
    line('dull', red, [[x + 0.17, 0.155, z + 0.07], [x + 0.2, 0.08, z + 0.1], [x + 0.1, 0.01, z + 0.18]], 0.0014, 12);
  }
  // a coil of the rope
  for (let k = 0; k < 5; k++) put('dull', 0x7a6440, new THREE.TorusGeometry(0.14 - k * 0.006, 0.013, 5, 20), -1.0, 0.02 + k * 0.021, -105.9, 0, PI / 2);
  // a piece of a mirror leans on the wall
  const tilt = new THREE.Group();
  {
    const sh = new THREE.Shape([[-0.13, 0], [0.12, 0.01], [0.15, 0.2], [0.05, 0.36], [-0.06, 0.31], [-0.15, 0.13]].map((p) => new THREE.Vector2(...p))),
      o = new THREE.Mesh(new THREE.ShapeGeometry(sh), new THREE.MeshStandardMaterial({ color: 0x8a9296, roughness: 0.08, metalness: 1, side: 2 })),
      f = new THREE.Mesh(new THREE.CircleGeometry(0.085, 24).scale(1, 0.8, 1), new THREE.MeshStandardMaterial({ color: 0xaeb6b8, roughness: 1, transparent: true, opacity: 0, depthWrite: false })),
      a = f.geometry.attributes.position,
      c = new Float32Array(a.count * 4).fill(1);
    for (let i = 1; i < a.count; i++) c[i * 4 + 3] = 0;
    f.geometry.setAttribute('color', new THREE.BufferAttribute(c, 4));
    f.material.vertexColors = true;
    f.position.set(0.01, 0.19, 0.003);
    tilt.add(o, f);
    tilt.fog = f.material;
    tilt.position.set(WX - 0.62, 0.01, -104.9);
    tilt.rotation.set(-0.2, -PI / 2 + 0.25, 0, 'YXZ');
    scene.add(tilt);
  }
  flush();
  /* what moves: needles on their threads, dead flowers on the black water, a drop from the wheel */
  const thr = new THREE.MeshStandardMaterial({ color: red, roughness: 0.9 }),
    ndl = new THREE.MeshStandardMaterial({ color: 0xd8d6ce, roughness: 0.2, metalness: 0.9 }),
    hang = [[-4.45, -105.7, 1.62], [-4.2, -105.95, 1.75], [-2.0, -105.8, 1.55], [-1.5, -105.4, 1.8]].map(([x, z, l]) => {
      const g = new THREE.Group(),
        n = new THREE.Mesh(new THREE.CylinderGeometry(0.002, 0.0006, 0.085, 5).translate(0, -l - 0.04, 0), ndl);
      g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.0012, 0.0012, l, 3).translate(0, -l / 2, 0), thr), n);
      g.position.set(x + WX, 2.28, z);
      scene.add(g);
      return g;
    }),
    float = [0.1, 2.3, 3.9].map((a, i) => {
      const o = new THREE.Mesh(new THREE.IcosahedronGeometry(0.021, 0).scale(1, 0.45, 1), new THREE.MeshStandardMaterial({ color: [0x8a4a0c, 0x5a3008, 0x6e400c][i], roughness: 0.5, flatShading: true }));
      o.userData.a = a;
      scene.add(o);
      return o;
    }),
    drop = new THREE.Mesh(new THREE.SphereGeometry(0.006, 6, 5).scale(1, 1.6, 1), new THREE.MeshStandardMaterial({ color: 0x9fb0bc, roughness: 0.05 }));
  scene.add(drop);
  let T = 0;
  return (dt) => {
    T += dt;
    hang.forEach((g, i) => g.rotation.set(0.022 * sin(T * 1.5 + i * 2), 0, 0.03 * sin(T * 1.1 + i)));
    float.forEach((o, i) => {
      const a = o.userData.a + T * 0.03,
        R = 0.25 + 0.05 * sin(T * 0.2 + i);
      o.position.set(WX + wx + sin(a) * R, 0.066 + 0.002 * sin(T * 1.7 + i), wz + cos(a) * R);
      o.rotation.y = a * 2;
    });
    const t = T % 3.1,
      y = 2.05 - 4.9 * t * t;
    drop.visible = y > 0.06;
    drop.position.set(WX + wx - 0.13, y, wz + 0.02);
    // breath on the glass, in and out. Nobody stands before it
    const b = (T % 4.6) / 4.6;
    tilt.fog.opacity = b < 0.3 ? b * 2.4 : 0.72 * (1 - (b - 0.3) / 0.7) ** 1.6;
  };
}

/* ---------- a drowned hand ---------- */
// the real hand with fingers, bent over an edge: its end lies near the origin, the fingers point to +z, the back is up; the tips reach z = len
export function drowned(len, side = 1) {
  const part = lib.fist.parts.find((p) => p.n === 'f'),
    F = frame(lib.fist.meta.J.f),
    A = POSES.claw.map((v, k) => v * (k % 4 ? (0.62 - 0.1 * (k % 4)) + 0.12 * sin(k * 2.7 + side) : 1.15)),
    g = part.g.clone(),
    P = g.attributes.position,
    N = g.attributes.normal,
    J = g.attributes.skinIndex,
    W = g.attributes.skinWeight,
    root = new THREE.Object3D(),
    mats = [new THREE.Matrix4()];
  F.forEach((f, i) => {
    let up = root,
      u = V();
    f.forEach((j, n) => {
      const b = new THREE.Object3D();
      b.position.copy(j.p).sub(u);
      turn(b.quaternion, F, A, i, n, 1);
      up.add(b);
      mats.push(b);
      [up, u] = [b, j.p];
    });
  });
  root.updateMatrixWorld(true);
  F.flat().forEach((j, i) => (mats[i + 1] = mats[i + 1].matrixWorld.clone().multiply(new THREE.Matrix4().makeTranslation(-j.p.x, -j.p.y, -j.p.z))));
  g.setAttribute('aB', P.clone());
  const nor = new Float32Array(P.count * 3),
    v = V(),
    q = V(),
    e = V();
  for (let i = 0; i < P.count; i++) {
    const p = V(),
      n = V();
    for (let k = 0; k < 4; k++) {
      const w = W.getComponent(i, k),
        m = mats[J.getComponent(i, k)] || mats[0];
      if (!w) continue;
      p.addScaledVector(q.fromBufferAttribute(P, i).applyMatrix4(m), w);
      n.addScaledVector(e.fromBufferAttribute(N, i).transformDirection(m), w);
    }
    v.copy(p);
    P.setXYZ(i, v.z * side, -v.x, -v.y);
    n.normalize();
    nor.set([n.z * side, -n.x, -n.y], i * 3);
  }
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.deleteAttribute('skinIndex');
  g.deleteAttribute('skinWeight');
  if (side < 0) {
    const a = g.index.array;
    for (let i = 0; i < a.length; i += 3) [a[i], a[i + 1]] = [a[i + 1], a[i]];
  }
  g.computeBoundingBox();
  g.translate(0, 0, len - g.boundingBox.max.z);
  g.computeBoundingSphere();
  const m = part.m.clone(),
    // where the nails sit: tip, along the finger, out of its back
    tip = F.map((f) => f[2].end),
    dir = F.map((f) => f[2].end.clone().sub(f[2].p).normalize()),
    back = F.map((f, i) => dir[i].clone().cross(f[2].ax).normalize());
  m.side = 2;
  m.color.setHex(0xb9b4aa);
  m.envMapIntensity = 0.7;
  // veins and tendons on the back, dirt, wrinkled tips, and nails torn off, each in its own way
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uT: { value: tip }, uD: { value: dir }, uK: { value: back } });
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 aB;varying vec3 vB;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvB=aB;');
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
varying vec3 vB;uniform vec3 uT[5],uD[5],uK[5];float hB,hN,hD,hV;
float n1(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
#define H(a) fract(sin(dot(i+a,vec3(12.7,78.2,37.7)))*4375.5)
return mix(mix(mix(H(vec3(0)),H(vec3(1,0,0)),f.x),mix(H(vec3(0,1,0)),H(vec3(1,1,0)),f.x),f.y),mix(mix(H(vec3(0,0,1)),H(vec3(1,0,1)),f.x),mix(H(vec3(0,1,1)),H(vec3(1)),f.x),f.y),f.z);}`,
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
{ float a=n1(vB*70.),b=n1(vB*260.),c=n1(vB*900.),top=smoothstep(.002,-.006,vB.x),far=smoothstep(-.09,-.15,vB.y);
  float w=vB.z*92.+1.1*sin(vB.y*62.+1.)+1.5*a; w=abs(fract(w)-.5);
  hV=top*smoothstep(-.125,-.08,vB.y)*smoothstep(.17,.03,w);
  float ten=top*smoothstep(-.1,-.07,vB.y)*smoothstep(-.02,-.05,vB.y)*(.5+.5*cos(vB.z*330.+.4));
  float wr=sin(vB.y*1500.+a*16.)*(.35+.65*far)*smoothstep(.3,.6,b);
  hD=smoothstep(.46,.75,.5*a+.5*b+.22*far); hN=0.; float cut=0.;
  for(int i=0;i<5;i++){ vec3 q=vB-uT[i]; float l=dot(q,uD[i]),k=dot(q,uK[i]),s=dot(q,cross(uD[i],uK[i])); if(k<.0005||abs(s)>.009||l<-.02)continue;
    float e=-.0015*float(i*3-i*i)+.0035*n1(vec3(s*900.,float(i)*7.,2.))-.004*step(.0015,s*(i==2||i==4?-1.:1.));
    float in1=smoothstep(.0060,.0052,abs(s))*smoothstep(-.0145,-.0135,l-s*s*70.);
    hN=max(hN,in1*smoothstep(e+.0006,e-.0006,l)); cut=max(cut,in1*smoothstep(e-.0012,e,l)); cut=max(cut,.8*smoothstep(.0072,.0062,abs(s))*smoothstep(-.0158,-.0148,l-s*s*70.)*(1.-in1)*step(l,.002)); }
  vec3 k=diffuseColor.rgb; float g=dot(k,vec3(.33)); k=mix(k,vec3(g)*vec3(.93,1.,1.02),.72);
  k*=mix(vec3(1.),vec3(.62,.66,.74),smoothstep(.35,.8,a)*.7); k=mix(k,k*vec3(.42,.47,.62),hV*.75);
  k=mix(k,vec3(.045,.032,.02),hD*(.5+.3*c)); k*=1.-.22*max(0.,wr);
  k=mix(k,mix(vec3(.21,.18,.12),vec3(.07,.05,.035),smoothstep(.3,.8,b)),hN); k=mix(k,vec3(.028,.006,.004),cut*.92);
  diffuseColor.rgb=k; hB=.0009*hV+.0009*ten+.00022*wr+.0007*hN-.0009*cut+.0003*b+.00012*c; }`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        '#include <roughnessmap_fragment>\nroughnessFactor=mix(mix(.2,.42,n1(vB*150.)),.75,hD*.7); roughnessFactor=mix(roughnessFactor,.16,hN);',
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
{ vec3 X=dFdx(-vViewPosition),Y=dFdy(-vViewPosition),a=cross(Y,normal),b=cross(normal,X); float d=dot(X,a)*faceDirection;
  normal=normalize(abs(d)*normal-sign(d)*(dFdx(hB)*a+dFdy(hB)*b)); }`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=vec3(.07,.10,.14)*pow(1.-max(dot(normal,normalize(vViewPosition)),0.),3.);',
      );
  };
  m.customProgramCacheKey = () => 'drowned';
  const o = new THREE.Group();
  o.add(new THREE.Mesh(g, m));
  o.visible = false;
  return o;
}
