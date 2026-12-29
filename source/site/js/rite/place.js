// The clearing of the four: where the last night is settled. Everything sits around x = 1400.
// Four carved people wait on their plinths. light(i, v) wakes one: fire climbs, runs down the channel to the middle, the stone cracks and looks at you.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { nodes, links } from '../house.js';
import { solids, ring, stand } from '../solid.js';
import { bamboo, blocks } from '../bamboo.js';
import { bank, chunri, grove, mauli, shrine, wishTree } from '../trees.js';
import { loadSurface } from '../textures.js';
import { bell, diya, dress, garland, hurricane, memorial, tie } from './indian.js';
import { U, beams, breath, carved, flames, fog, sky, stoneMat } from './stone.js';
const { sin, cos, atan2, hypot, PI, max, min, abs, floor } = Math;
export const RX = 1400,
  RR = 11; // centre x, distance of the statues from the middle
export const EDGE = 14; // where the trees begin
// order of the ritual: Mother (north), Father (east), little brother (south), Yuki the dog (west)
export const SEATS = [
  [0, -RR, 0],
  [RR, 0, -PI / 2],
  [0, RR, PI],
  [-RR, 0, PI / 2],
];
// the way in, from the garden gate to the stone gateway and on to the middle (x is relative to RX)
export const PATH = [
  [0, 27],
  [0, 24],
  [1.2, 21.4],
  [5.6, 18.8],
  [9.8, 16.2],
  [10.6, 12.6],
  [9.2, 9.2],
  [5, 5],
];
export const TORII = { x: RX + 9.55, z: 9.95, a: -2.36 };
const pathD = (x, z) => {
  let d = 1e9;
  for (let i = 1; i < PATH.length; i++) {
    const [a, b] = PATH[i - 1],
      X = PATH[i][0] - a,
      Z = PATH[i][1] - b,
      k = max(0, min(1, ((x - a) * X + (z - b) * Z) / (X * X + Z * Z)));
    d = min(d, hypot(x - a - X * k, z - b - Z * k));
  }
  return d;
};
// how the four stand: file, scale, height and size of the plinth, radius and direction of the eyes
const WHO = [
  {
    n: 'rite_mother',
    s: 1.13,
    ph: 0.62,
    w: 0.92,
    d: 0.92,
    off: -0.06,
    er: 0.0175,
    dir: [
      [1, 0.1, 0.1],
      [1, -0.1, -0.1],
    ],
  },
  {
    n: 'rite_father',
    s: 1.12,
    ph: 0.52,
    w: 1,
    d: 1.06,
    off: -0.1,
    er: 0.017,
    dir: [
      [1, 0, 0],
      [1, 0, 0],
    ],
  },
  {
    n: 'rite_boy',
    s: 1.12,
    ph: 1.0,
    w: 0.82,
    d: 0.86,
    off: -0.03,
    er: 0.0165,
    dir: [
      [1, 0, 0],
      [1, 0, 0],
    ],
  },
  {
    n: 'rite_yuki',
    s: 1.08,
    ph: 0.74,
    w: 0.98,
    d: 1.66,
    off: -0.05,
    er: 0.041,
    dir: [
      [0.8, -0.12, 0.6],
      [0.8, 0.12, -0.6],
    ],
  },
];
export async function buildRite(scene, floors, mats, tick) {
  const rnd = (
      (i) => () =>
        (i = (i * 16807) % 2147483647) / 2147483647
    )(4441),
    std = (color, roughness = 0.85, o = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...o }),
    V3 = (...a) => new THREE.Vector3(...a);
  const [[ce, mo], ...cast] = await Promise.all([
    Promise.all(['cedar', 'moss'].map(loadSurface)),
    ...WHO.map((w) => carved(w.n)),
  ]);
  U.uMo.value = mo.map;
  U.uMn.value = mo.normalMap;
  const root = new THREE.Group();
  scene.add(root);
  const put = (o, shadow = 3) => {
    o.castShadow = !!(shadow & 1);
    o.receiveShadow = !!(shadow & 2);
    root.add(o);
    return o;
  };
  const shutG = new THREE.Group();
  scene.add(shutG);
  const solid = (x0, x1, z0, z1) => solids.push(Object.assign([x0 + RX, x1 + RX, z0, z1], { wood: 1 }));
  const M = {
    world: stoneMat('world'),
    disc: stoneMat('disc', { color: 0x7d817d }),
    bark: std(0x8a8078, 0.95, { map: ce.map, normalMap: ce.normalMap }),
    wood: mats.timber,
    cloth: std(0x7c1218, 0.92, { side: 2 }),
    brass: std(0x8a6a2c, 0.42, { metalness: 0.85 }),
    tin: std(0x34302b, 0.5, { metalness: 0.7 }),
    marigold: std(0xa8560c, 0.95, { emissive: 0x140700 }),
    clay: std(0x6e3520, 0.95),
  };

  // the little lit room of the house must not shine in the puddles out here
  let top = scene;
  while (top.parent) top = top.parent;
  const soil = mats.ground.clone();
  soil.onBeforeCompile = mats.ground.onBeforeCompile;
  soil.envMap = top.environment;
  soil.envMapIntensity = 0.1;
  const outside = (m, k) => ((m.envMap = top.environment), (m.envMapIntensity = k), m);
  outside(M.world, 0.4);
  outside(M.disc, 0.22);

  /* ---------- stones: boxes whose edges have been walked on for four hundred years ---------- */
  const bag = { world: [], flat: [], disc: [] };
  const add = (k, g) => {
    g = g.index ? g.toNonIndexed() : g;
    if (!g.attributes.ao) {
      const p = g.attributes.position,
        a = new Float32Array(p.count);
      for (let i = 0; i < p.count; i++) a[i] = 0.55 + 0.45 * min(1, max(0, p.getY(i)) / 0.25 + 0.15);
      g.setAttribute('ao', new THREE.BufferAttribute(a, 1));
    }
    for (const a of Object.keys(g.attributes))
      if (!['position', 'normal', 'uv', 'ao'].includes(a)) g.deleteAttribute(a);
    bag[k].push(g);
    return g;
  };
  const wob = (x, y, z) =>
    sin(x * 7.3 + z * 3.1) * sin(y * 6.1 + x * 2.2) * 0.5 + sin(z * 11.7 + y * 4.3) * sin(x * 13.1) * 0.35;
  const slab = (k, w, h, d, x, y, z, o = {}) => {
    const n = o.n || 4,
      b = o.b ?? 0.05,
      g = new THREE.BoxGeometry(
        w,
        h,
        d,
        max(2, min(n, floor(w / 0.12))),
        o.ny || 2,
        max(2, min(n, floor(d / 0.12))),
      ),
      p = g.attributes.position,
      q = o.rough ?? 0.02,
      s = rnd() * 99,
      v = V3(),
      c = V3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      c.set(
        max(-w / 2 + b, min(w / 2 - b, v.x)),
        max(-h / 2 + b, min(h / 2 - b, v.y)),
        max(-d / 2 + b, min(d / 2 - b, v.z)),
      );
      v.sub(c);
      if (v.lengthSq() > 0) v.setLength(min(b, v.length()));
      v.add(c);
      const r = wob(v.x + s, v.y, v.z + s * 0.7) * q;
      p.setXYZ(
        i,
        v.x * (1 + r / w),
        v.y + (o.flat && v.y > 0 ? r * 0.25 : r * 0.5),
        v.z * (1 + r / d) + r * 0.3,
      );
    }
    const u = new THREE.BufferGeometry();
    if (o.tilt) g.rotateX(o.tilt).rotateZ(o.tilt * 0.7);
    if (o.ry) g.rotateY(o.ry);
    g.translate(x + RX, y, z);
    g.computeVertexNormals();
    return add(k, g);
  };
  const lathe = (k, pts, x, y, z, s = 20, ry = 0) => {
    const g = new THREE.LatheGeometry(
      pts.map((p) => new THREE.Vector2(...p)),
      s,
    );
    if (ry) g.rotateY(ry);
    g.translate(x + RX, y, z);
    return add(k, g);
  };

  /* ---------- the ground, the carved floor and the four roads of stone ---------- */
  {
    const g = new THREE.PlaneGeometry(96, 96).rotateX(-PI / 2),
      u = g.attributes.uv,
      p = g.attributes.position;
    for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i) / 2.6, p.getZ(i) / 2.6);
    const o = put(new THREE.Mesh(g, soil), 2);
    o.position.set(RX, 0, 0);
    floors.push(o);
    const c = new THREE.CylinderGeometry(3.86, 3.98, 0.05, 72, 1).translate(RX, 0, 0);
    add('disc', c);
    // broken kerb around it
    for (let i = 0; i < 34; i++) {
      const a = ((i + 0.5) / 34) * PI * 2,
        q = abs(((a + PI / 4) % (PI / 2)) - PI / 4);
      if (q < 0.1 || rnd() < 0.09) continue;
      slab('flat', 0.7, 0.13, 0.24, sin(a) * 4.13, 0.0 + rnd() * 0.012, cos(a) * 4.13, {
        ry: a,
        b: 0.03,
        flat: 1,
        tilt: (rnd() - 0.5) * 0.05,
      });
    }
    for (const [sx, sz] of SEATS.map((s) => [s[0] / RR, s[1] / RR])) {
      const X = (r, s) => sx * r - sz * s,
        Z = (r, s) => sz * r + sx * s,
        ry = atan2(sx, sz);
      for (let r = 4.02; r < 10; r += 1.02)
        slab('disc', 0.46, 0.09, 0.985, X(r + 0.5, 0), -0.018, Z(r + 0.5, 0), {
          ry,
          b: 0.012,
          rough: 0.004,
          flat: 1,
        });
      for (const s of [-1, 1])
        for (let r = 4.4; r < 9.9;) {
          const l = 0.45 + rnd() * 0.5,
            w = 0.42 + rnd() * 0.3;
          if (rnd() > 0.06)
            slab(
              'flat',
              w,
              0.13,
              l,
              X(r + l / 2, s * (0.28 + w / 2 + rnd() * 0.04)),
              -0.032 + rnd() * 0.012,
              Z(r + l / 2, s * (0.28 + w / 2)),
              { ry: ry + (rnd() - 0.5) * 0.09, b: 0.035, flat: 1, tilt: (rnd() - 0.5) * 0.035 },
            );
          if (rnd() < 0.62) {
            const w2 = 0.3 + rnd() * 0.32;
            slab(
              'flat',
              w2,
              0.12,
              l * 0.9,
              X(r + l / 2, s * (0.36 + w + w2 / 2 + rnd() * 0.1)),
              -0.036 + rnd() * 0.01,
              Z(r + l / 2, s * (0.36 + w + w2 / 2)),
              { ry: ry + (rnd() - 0.5) * 0.3, b: 0.035, flat: 1, tilt: (rnd() - 0.5) * 0.05 },
            );
          }
          r += l + 0.03 + rnd() * 0.04;
        }
    }
    // stepping stones of the way in
    let left = 0;
    for (let i = 1; i < PATH.length; i++) {
      const a = PATH[i - 1],
        b = PATH[i],
        L = hypot(b[0] - a[0], b[1] - a[1]);
      for (; left < L; left += 0.74 + rnd() * 0.12) {
        const k = left / L,
          x = a[0] + (b[0] - a[0]) * k,
          z = a[1] + (b[1] - a[1]) * k;
        if (hypot(x, z) > 4.6 && z < 24.2)
          slab(
            'flat',
            0.72 + rnd() * 0.35,
            0.12,
            0.5 + rnd() * 0.16,
            x + (rnd() - 0.5) * 0.22,
            -0.03,
            z + (rnd() - 0.5) * 0.12,
            {
              ry: atan2(b[0] - a[0], b[1] - a[1]) + (rnd() - 0.5) * 0.4,
              b: 0.04,
              flat: 1,
              tilt: (rnd() - 0.5) * 0.04,
              rough: 0.07,
            },
          );
      }
      left -= L;
    }
  }
  await tick?.();

  /* ---------- the four ---------- */
  const lamps = [],
    fires = [],
    coal = [],
    breathe = [];
  const lampOf = (x, y, z, o) => {
    const L = {
      l: { position: V3(RX + x, y, z), distance: o.d || 9, intensity: 0, color: o.c ?? 0xffa050 },
      mat: o.mat || std(0, 1, { emissive: 0xff8a34, emissiveIntensity: 0 }),
      I: o.I,
      x: RX + x,
      z,
      on: o.on ?? 1,
      seed: lamps.length * 1.7,
      E: o.E ?? 2.4,
    };
    lamps.push(L);
    return L;
  };
  const diyas = []; // [x, y, z] in the clearing's own frame
  const statues = SEATS.map(([x, z, a], i) => {
    const w = WHO[i],
      c = cast[i],
      g = new THREE.Group(),
      fx = sin(a),
      fz = cos(a),
      at = (r, s) => [x + fx * r + fz * s, z + fz * r - fx * s];
    const mat = stoneMat('statue', {
      relief: c.relief,
      crack: c.crack,
      eyes: c.eyes.map((e) => V3(...e)),
      dir: w.dir.map((d) => V3(...d)),
      er: w.er,
      h: c.parts[0].boundingBox || (c.parts[0].computeBoundingBox(), c.parts[0].boundingBox.max.y),
      color: 0x9a9d97,
      env: 0.8,
    });
    outside(mat, 0.4);
    const worn = dress(w.n, c.parts[0], c.eyes),
      body = new THREE.Mesh(worn.geo, mat);
    body.scale.setScalar(w.s);
    body.position.set(0, w.ph - 0.01, w.off);
    g.add(body);
    // carved like the rest of them; then a garland somebody still brings
    [worn.extra, i === 2 && c.parts[2], c.parts[1] && garland(c.parts[1], i === 3 ? 0.024 : 0.016)].forEach(
      (q, k) => {
        if (!q) return;
        if (!q.attributes.ao)
          q.setAttribute(
            'ao',
            new THREE.BufferAttribute(new Float32Array(q.attributes.position.count).fill(0.9), 1),
          );
        const b = new THREE.Mesh(q, k === 2 ? M.marigold : mat);
        b.scale.copy(body.scale);
        b.position.copy(body.position);
        g.add(b);
      },
    );
    g.traverse((o) => (o.castShadow = o.receiveShadow = true));
    g.position.set(RX + x, 0, z);
    g.rotation.y = a;
    root.add(g);
    // plinth: field stones, a block, a worn cap
    const along = abs(fx) > 0.5,
      B = (W, h, D, y, o) => slab('world', along ? D : W, h, along ? W : D, x, y, z, { n: 10, ny: 4, ...o });
    B(w.w + 0.52, 0.26, w.d + 0.5, 0.06, { b: 0.07, rough: 0.09 });
    B(w.w + 0.16, w.ph - 0.24, w.d + 0.14, 0.12 + (w.ph - 0.2) / 2, { b: 0.035, rough: 0.035 });
    B(w.w + 0.3, 0.13, w.d + 0.28, w.ph - 0.075, { b: 0.045, rough: 0.03 });
    {
      const hw = (along ? w.d : w.w) + 0.34,
        hd = (along ? w.w : w.d) + 0.32,
        band = put(new THREE.Mesh(new THREE.BoxGeometry(hw, 0.05, hd), M.cloth));
      band.position.set(RX + x, w.ph - 0.085, z);
      for (let k = 0; k < 5; k++) {
        const [q, u] = at(w.d / 2 + 0.17, (k - 2) * w.w * 0.27 + (rnd() - 0.5) * 0.08),
          end = put(new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.12 + rnd() * 0.2, 0.008), M.cloth), 2);
        end.position.set(RX + q, w.ph - 0.18, u);
        end.rotation.set(0, a, (rnd() - 0.5) * 0.4);
      }
      for (const s of [-1, 1]) {
        const [q, u] = at(w.d / 2 + 0.34, s * (w.w / 2 + 0.3));
        diyas.push([q, 0.02, u]);
        fires.push([RX + q, 0.065, u, 0.11, i, -0.2, 0]);
      }
    }
    for (let k = 0; k < 9; k++) {
      const t = rnd() * 6.3,
        s = 0.16 + rnd() * 0.2;
      const f = slab(
        'world',
        s * 1.4,
        s,
        s * 1.2,
        x + sin(t) * (w.w * 0.62 + 0.42) * (along ? 1.25 : 1),
        0.03,
        z + cos(t) * (w.w * 0.62 + 0.42) * (along ? 1 : 1.2),
        { ry: rnd() * 6, b: s * 0.4, rough: 0.12 },
      );
      stand(f, { min: 0.12, k: 1.12 });
    }
    // the lamp in front of it: a stone bowl on a short post, where the channel begins
    const r0 = w.d / 2 + 0.42,
      [lx, lz] = at(r0, 0),
      y0 = min(0.56, w.ph * 0.9);
    lathe(
      'world',
      [
        [0, 0],
        [0.2, 0],
        [0.17, 0.08],
        [0.085, 0.13],
        [0.075, y0 - 0.16],
        [0.13, y0 - 0.09],
        [0.25, y0 + 0.01],
        [0.265, y0 + 0.05],
        [0.235, y0 + 0.055],
        [0.19, y0 + 0.0],
        [0, y0 - 0.03],
      ],
      lx,
      0,
      lz,
      22,
    );
    const cm = std(0x0a0706, 1, { emissive: 0xff6a1e, emissiveIntensity: 0 }),
      cg = new THREE.Mesh(new THREE.CircleGeometry(0.2, 18).rotateX(-PI / 2), cm);
    cg.position.set(RX + lx, y0 + 0.012, lz);
    root.add(cg);
    const L = lampOf(...[at(r0 + 0.12, 0)].flatMap(([q, v]) => [q, y0 + 0.62, v]), {
      I: 5,
      d: 12,
      on: 0,
      mat: cm,
      c: 0xff9440,
      E: 2.2,
    });
    fires.push(
      [RX + lx, y0 + 0.02, lz, 0.62, i, 0.0, 0],
      [RX + lx + 0.05, y0 + 0.02, lz + 0.04, 0.42, i, 0.03, 0],
    );
    // the fire climbs: over the plinth, up the sides of the figure
    const H = c.parts[0].boundingBox.max.y * w.s;
    for (let k = 0; k < 30; k++) {
      const v = k / 30,
        t = k * 2.4,
        wd = v < 0.3 ? w.w * 0.62 : w.w * (0.42 - v * 0.2),
        [q, u] = at(cos(t) * wd * (i === 3 ? 1.5 : 1) * (v < 0.3 ? w.d / w.w : 0.8), sin(t) * wd);
      fires.push([
        RX + q,
        v < 0.3 ? 0.18 + v * w.ph * 2.6 : w.ph + (v - 0.3) * 1.3 * H,
        u,
        0.34 + rnd() * 0.3 + (v > 0.3 ? 0.08 : 0),
        i,
        0.08 + v * 0.42,
        1,
      ]);
    }
    for (const s of [-1, 1]) {
      const [q, u] = at(w.d / 2 + 0.02, s * (w.w / 2 + 0.02));
      lathe(
        'world',
        [
          [0, 0],
          [0.07, 0.01],
          [0.09, 0.05],
          [0.075, 0.05],
          [0.06, 0.03],
          [0, 0.03],
        ],
        q,
        w.ph - 0.015,
        u,
        12,
      );
      fires.push([RX + q, w.ph + 0.012, u, 0.24, i, 0.22, 0]);
    }
    breathe.push([RX + x, z, w.ph + H * 0.75]);
    const hx = (along ? w.d + 0.46 : w.w + 0.48) / 2,
      hz = (along ? w.w + 0.48 : w.d + 0.46) / 2;
    solid(x - hx, x + hx, z - hz, z + hz);
    solids.push(Object.assign(ring(lx + RX, lz, 0.19), { wood: 1 }));
    return {
      g,
      lamp: L,
      x: RX + x,
      z,
      a,
      k: 0,
      body,
      mat,
      shown: 0,
      plinth: [w.w, w.ph, w.d],
      head: V3(RX + x + fx * 0.3, w.ph + H * 0.86, z + fz * 0.3),
      front: { x: RX + at(1.9, 0)[0], z: at(1.9, 0)[1] },
    };
  });
  /* what they hold */
  let wheel;
  {
    const prop = stoneMat('world', { color: 0x9a9d97, env: 0.8 }),
      own = (i, geo, m = prop) => {
        if (!geo.attributes.ao)
          geo.setAttribute(
            'ao',
            new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count).fill(0.85), 1),
          );
        const o = new THREE.Mesh(geo, m);
        o.castShadow = o.receiveShadow = true;
        statues[i].body.add(o);
        return o;
      };
    // Mother: a bundle wrapped tight. The place for the face is only a hollow.
    const b = new THREE.SphereGeometry(1, 44, 30),
      p = b.attributes.position;
    for (let i = 0; i < p.count; i++) {
      let x = p.getX(i),
        y = p.getY(i),
        z = p.getZ(i);
      const along = x,
        r = 1 - 0.16 * along - 0.05 * along * along,
        wrap =
          0.045 * abs(sin(along * 7 + atan2(z, y) * 1)) ** 0.6 + 0.02 * sin(along * 15 - atan2(z, y) * 2),
        h = max(0, 1 - hypot((x + 0.62) / 0.34, (y - 0.42) / 0.46) ** 2) * (z > 0 ? 1 : 0);
      p.setXYZ(
        i,
        x * 0.215 * (1 - h * 0.1),
        (y * r + wrap * y) * 0.098,
        (z * r + wrap * z) * 0.1 - h * 0.055,
      );
    }
    b.computeVertexNormals();
    const B = own(0, b);
    B.position.set(0.015, 1.142, 0.205);
    B.rotation.set(-0.28, 0.12, -0.2);
    const f = new THREE.SphereGeometry(1, 20, 14);
    f.scale(0.045, 0.052, 0.03);
    const F = own(0, f);
    F.position.set(-0.128, 0.042, 0.052);
    B.add(F);
    // Father: a pilgrim's staff under both hands
    const st = new THREE.LatheGeometry(
      [
        [0, 0],
        [0.017, 0],
        [0.0165, 0.5],
        [0.019, 0.9],
        [0.021, 1.0],
        [0.036, 1.02],
        [0.04, 1.045],
        [0.03, 1.07],
        [0, 1.078],
      ].map((q) => new THREE.Vector2(...q)),
      14,
    );
    own(1, st).position.set(0.008, 0, 0.335);
    // little brother: a pinwheel from the fair, tied to the stone hand. It is the only thing here that still moves.
    const pivot = new THREE.Group();
    pivot.position.set(-0.098, 0.86, 0.275);
    pivot.rotation.set(0.1, -0.1, 0.06);
    statues[2].body.add(pivot);
    const stick = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0045, 0.0045, 0.42, 6).translate(0, 0.08, 0),
        M.wood,
      ),
      cord = new THREE.Mesh(new THREE.TorusGeometry(0.02, 0.009, 7, 16).rotateX(PI / 2), M.cloth);
    stick.castShadow = true;
    cord.scale.set(1.25, 2.4, 1.25);
    pivot.add(stick, cord);
    wheel = new THREE.Mesh(vanes(0.115), vaneMat());
    wheel.position.set(0, 0.275, 0.022);
    wheel.castShadow = true;
    pivot.add(wheel);
  }
  // offerings: a dog's bowl, a ball, dead flowers
  {
    lathe(
      'world',
      [
        [0, 0.02],
        [0.1, 0],
        [0.13, 0.075],
        [0.115, 0.08],
        [0.09, 0.03],
        [0, 0.028],
      ],
      -9.55,
      0.0,
      0.62,
      20,
    );
    const ball = put(new THREE.Mesh(new THREE.SphereGeometry(0.085, 20, 14), M.cloth));
    ball.position.set(RX - 0.66, 0.085, 9.75);
  }
  await tick?.();

  /* ---------- the crowd at the edge: old memorial stones of children, red cloth, red flags ---------- */
  {
    const P = [],
      cand = [];
    let n = 0;
    while (P.length < 230 && n++ < 9000) {
      const a = rnd() * PI * 2,
        r = 13.05 + rnd() ** 1.7 * 5.2,
        x = sin(a) * r,
        z = cos(a) * r;
      if (pathD(x, z) < 1.75 || hypot(x - TORII.x + RX, z - TORII.z) < 2.3) continue;
      if (P.some((q) => hypot(q[2] - x, q[3] - z) < 0.4)) continue;
      const i = abs(x) > abs(z) ? (x > 0 ? 1 : 3) : z > 0 ? 2 : 0,
        s = SEATS[i],
        d = hypot(x - s[0], z - s[1]);
      P.push([
        0,
        floor((atan2(x, z) / PI / 2 + 0.5) * 9.99),
        x,
        z,
        0.34 + rnd() * 0.46,
        i,
        0.5 + min(0.46, d * 0.045),
      ]);
    }
    const by = {};
    P.forEach((p) => (by[p[1]] ||= []).push(p));
    const lm = stoneMat('world', { lit: 1, env: 0.55 }),
      o = new THREE.Object3D(),
      little = memorial(),
      knot = tie();
    outside(lm, 0.35).color.set(0x60635c);
    for (const k in by) {
      const L = by[k],
        I = new THREE.InstancedMesh(little.clone(), lm, L.length),
        R = L.filter(() => rnd() < 0.2),
        J = new THREE.InstancedMesh(knot, chunri(), max(1, R.length)),
        lit = new Float32Array(L.length * 2);
      const pose = ([, , x, z, s]) => {
        const q = (x * 91.7 + z * 37.3) % 1;
        o.position.set(RX + x, -0.05, z);
        o.rotation.set((q - 0.5) * 0.3, atan2(-x, -z) + q * 0.6, ((q * 7) % 1) * 0.2 - 0.06);
        o.scale.set(s, s * (0.8 + abs(q) * 0.5), s);
        o.updateMatrix();
        return o.matrix;
      };
      L.forEach((p, i) => {
        I.setMatrixAt(i, pose(p));
        lit.set([p[5], p[6]], i * 2);
        if (rnd() < 0.62) {
          const d = 0.62 * p[4],
            a = atan2(-p[2], -p[3]) + ((p[2] * 91.7 + p[3] * 37.3) % 1) * 0.5;
          cand.push([RX + p[2] + sin(a) * d, p[3] + cos(a) * d, p[5], p[6]]);
        }
      });
      if (!R.length) J.visible = false;
      R.forEach((p, i) => J.setMatrixAt(i, pose(p)));
      I.geometry.setAttribute('lit', new THREE.InstancedBufferAttribute(lit, 2));
      for (const q of [I, J]) {
        q.computeBoundingSphere();
        put(q, 2);
      }
      stand(I, { wood: 1 });
    }
    for (const [x, z, i, t] of cand) {
      diyas.push([x - RX, 0, z - 0.05]);
      fires.push([x, 0.045, z, 0.12, i, t, 0]);
    }
    // thin poles with red flags, faded, leaning
    const pole = new THREE.CylinderGeometry(0.014, 0.022, 1, 5).translate(0, 0.5, 0),
      flag = new THREE.BufferGeometry();
    flag.setAttribute(
      'position',
      new THREE.Float32BufferAttribute([0, 0.99, 0, 0.3, 0.86, 0.03, 0.02, 0.76, 0], 3),
    );
    flag.computeVertexNormals();
    const FL = [],
      fm = std(0x6a1016, 0.95, { side: 2 });
    n = 0;
    while (FL.length < 60 && n++ < 3000) {
      const a = rnd() * PI * 2,
        r = 14.2 + rnd() * 3,
        x = sin(a) * r,
        z = cos(a) * r;
      if (pathD(x, z) < 1.9 || hypot(x - TORII.x + RX, z - TORII.z) < 2.4) continue;
      FL.push([x, z, 1.3 + rnd() * 1.4, rnd() * 6.3, (rnd() - 0.5) * 0.22, (rnd() - 0.5) * 0.22]);
    }
    for (const [geo, m] of [
      [pole, M.wood],
      [flag, fm],
    ]) {
      const I = new THREE.InstancedMesh(geo, m, FL.length);
      FL.forEach(([x, z, h, ry, rx, rz], i) => {
        o.position.set(RX + x, -0.05, z);
        o.rotation.set(rx, ry, rz);
        o.scale.set(geo === pole ? 1 : 1.4, h, 1);
        o.updateMatrix();
        I.setMatrixAt(i, o.matrix);
      });
      I.frustumCulled = false;
      put(I, 2);
    }
  }
  await tick?.();

  /* ---------- trees ---------- */
  const free = (x, z) => hypot(x, z) < EDGE + 0.15 || pathD(x, z) < 2.25;
  const trees = [];
  {
    const gap = (a, w = 0.26) => abs(((a - MOON + PI * 3) % (PI * 2)) - PI) < w,
      L = [],
      moss = { map: mo.map, normalMap: mo.normalMap },
      // the one bamboo thicket of this forest: both sides of the last bend, right before the stone gateway
      thicket = (x, z) => hypot(x - 10.4, z - 14.6) < 4.3 && hypot(x, z) > 14.6,
      sow = (n, space, near, pick, r0, r1) => {
        const own = [];
        for (let t = 0; own.length < n && t < 9000; t++) {
          const a = rnd() * PI * 2,
            r = r0 + rnd() ** 1.3 * (r1 - r0);
          let x = sin(a) * r,
            z = cos(a) * r;
          if (t % 3 === 0) {
            x = -5 + rnd() * 20;
            z = 13 + rnd() * 10.5;
            if (pathD(x, z) > 5) continue;
          }
          if (hypot(x, z) < EDGE + near || pathD(x, z) < 1.95 + near * 0.6 || thicket(x, z)) continue;
          if (gap(a, 0.2) && rnd() < 0.75) continue;
          if (own.some((q) => hypot(q.x - x, q.z - z) < space)) continue;
          const [k, s] = pick(x, z, rnd());
          own.push({ k, x, z, s });
        }
        L.push(...own);
      };
    // each side of the clearing has its own trees: deodar behind the mother, chir pine behind the father, old oak
    // behind the boy, red buransh behind the dog
    sow(
      130,
      1.5,
      0.75,
      (x, z, q) => {
        const i = pathD(x, z) < 5 ? 2 : abs(x) > abs(z) ? (x > 0 ? 1 : 3) : z > 0 ? 2 : 0,
          k = [
            ['deodar', 'deodar', 'young', 'deodar'],
            ['pine', 'pine', 'pine', 'oak'],
            ['oak', 'oak', 'oak', 'deodar'],
            ['buransh', 'buransh', 'oak', 'buransh'],
          ][i][floor(q * 4)];
        return [k, 0.85 + rnd() * 0.5];
      },
      14.6,
      23,
    );
    sow(
      150,
      1.0,
      1.5,
      (x, z, q) => (q < 0.55 ? ['young', 0.75 + rnd() * 0.6] : ['bush', 1.2 + rnd() * 0.9]),
      15.5,
      21,
    );
    sow(330, 0.45, 0.25, () => ['fern', 0.6 + rnd() * 0.8], 14.2, 18.5);
    // the clearing and the way in are closed by a bank of mossy stones; follow the edge of the open ground once round
    {
      const inside = (x, z) => hypot(x, z) < EDGE + 0.45 || pathD(x, z) < 2.15,
        P = [[-2.2, 23.7]];
      let a = PI;
      for (let i = 0; i < 400; i++) {
        const [x, z] = P[P.length - 1];
        let q = a + 2; // the first way that stays outside, coming from the inner side
        while (inside(x + sin(q) * 0.4, z + cos(q) * 0.4) && q > a - 2.6) q -= 0.05;
        P.push([x + sin(q) * 0.4, z + cos(q) * 0.4]);
        a = q;
        if (i > 40 && P.at(-1)[1] > 23.6) break;
      }
      const mat = std(0x586c5e, 0.95, moss);
      bank(root, [P], L, { X: RX, mat, ferns: 0.6, seed: 11 });
      // once the garden is gone behind them, the way back is full of stones
      bank(shutG, [[[-2.2, 24.1], [2.2, 24.1]]], L, { X: RX, mat, ferns: 0, seed: 3, size: 1.2, of: shutG }); // prettier-ignore
    }
    grove(root, L, { X: RX, moss, bright: 0.85, key: (p) => floor((atan2(p.x, p.z) / PI / 2 + 0.5) * 9.99) });
    {
      const BB = bamboo(),
        S = [];
      for (let n = 0; S.length < 150 && n < 9000; n++) {
        const x = 5.5 + rnd() * 9.5,
          z = 10 + rnd() * 9.5;
        // stems stand in clumps, thin and leaning, not like a wall
        if (!thicket(x, z) || pathD(x, z) < 2.05 || sin(x * 2.6) * sin(z * 2.9) < -0.05) continue;
        S.push([0, 0, x, z]);
      }
      blocks(root, BB.stemG(8, 0.72, 0.6, 6), BB.mat, S, 1, (o, [, , x, z], i, c) => {
        const out = atan2(x - 10.4, z - 14.6);
        o.position.set(x + RX, -0.05, z);
        o.rotation.set(
          cos(out) * 0.1 + (rnd() - 0.5) * 0.2,
          rnd() * 6,
          -sin(out) * 0.1 + (rnd() - 0.5) * 0.2,
        );
        o.scale.setScalar(0.7 + rnd() * 0.45);
        c.setHSL(0.13 + rnd() * 0.06, 0.14, 0.3 + rnd() * 0.25);
      });
      for (const [, , x, z] of S) solids.push(Object.assign(ring(x + RX, z, 0.05), { wood: 1 }));
      blocks(
        root,
        BB.leafG,
        BB.leaf,
        Array.from({ length: 620 }, (_, i) => S[i % S.length]),
        1,
        (o, [, , x, z], i, c) => {
          o.position.set(x + RX, 1.3 + rnd() * 4, z);
          o.rotation.set((rnd() - 0.5) * 0.7, rnd() * 6.3, -0.1 - rnd() * 0.5);
          o.scale.setScalar(0.6 + rnd() * 0.6);
          c.setHSL(0.24, 0.1, 0.42 + rnd() * 0.36);
        },
        2,
      );
    }
    // beside the gateway the tree of wishes, across the clearing the little shrine: two things to steer by
    for (const [x, z, s, v, a] of [
      [7.3, 13.2, 1.15, 2, 0.4],
      [-11.3, -9.9, 1.35, 1, 2],
    ]) {
      const t = wishTree(moss, M.brass, s, v);
      t.position.set(RX + x, 0, z);
      t.rotation.y = a;
      root.add(t);
      stand(t.children[0], { wood: 1, lobes: 1 });
    }
    {
      const s = shrine(
          std(0x8f918a, 0.95, { map: mo.map, normalMap: mo.normalMap }),
          M.brass,
          new THREE.MeshBasicMaterial({ color: 0xffb050 }),
        ),
        a = 2.35;
      s.position.set(RX + sin(a) * 14.9, 0, cos(a) * 14.9);
      s.rotation.y = a + PI;
      s.scale.setScalar(1.35);
      root.add(s);
      const c = [RX + sin(a) * 14.9, cos(a) * 14.9];
      solids.push(ring(...c, 0.98));
      for (let i = 0; i < 4; i++) solids.push(ring(c[0] + sin(a + (i + 0.5) * PI * 0.5) * 1.15, c[1] + cos(a + (i + 0.5) * PI * 0.5) * 1.15, 0.24)); // prettier-ignore
    }
    // fallen leaves
    const F = new THREE.InstancedMesh(
        new THREE.PlaneGeometry(0.1, 0.04),
        std(0x573a22, 0.9, { side: 2, polygonOffset: true, polygonOffsetFactor: -2 }),
        2600,
      ),
      o = new THREE.Object3D();
    for (let i = 0; i < 2600; i++) {
      const a = rnd() * 6.3,
        r = i < 700 ? rnd() * 5 + 9 : 6 + rnd() ** 0.6 * 12;
      o.position.set(RX + sin(a) * r, 0.01 + rnd() * 0.02, cos(a) * r);
      o.rotation.set(-PI / 2 + (rnd() - 0.5) * 0.3, 0, rnd() * 6.3);
      o.scale.setScalar(0.7 + rnd());
      o.updateMatrix();
      F.setMatrixAt(i, o.matrix);
    }
    F.frustumCulled = false;
    put(F, 2).layers.set(1);
    // cedars: a few giants that stand in the ring, many more behind, going out in the fog
    const G = [0, 1, 2].map((s) => {
      const g = new THREE.CylinderGeometry(0.42, 1, 25, 22, 18),
        p = g.attributes.position,
        u = g.attributes.uv;
      for (let i = 0; i < p.count; i++) {
        const y = p.getY(i) + 12.5,
          a = atan2(p.getZ(i), p.getX(i)),
          f = Math.exp(-y * 1.5),
          k =
            1 +
            0.07 * sin(a * 9 + s + y * 0.3) +
            0.04 * sin(a * 17 + s) +
            f * (0.55 + 0.5 * sin(a * 5 + s * 2) ** 3);
        p.setXYZ(i, p.getX(i) * k, y - 0.1, p.getZ(i) * k);
        u.setXY(i, u.getX(i) * 3, y / 1.7);
      }
      g.computeVertexNormals();
      return g;
    });
    const big = [
        [-0.62, 15.1, 0.62],
        [0.36, 14.95, 0.55],
        [1.18, 15.2, 0.7],
        [1.98, 15.0, 0.6],
        [2.62, 15.3, 0.58],
        [-2.72, 15.1, 0.66],
        [-2.2, 14.9, 0.52],
        [-1.1, 15.4, 0.56],
      ],
      T = big.map(([a, r, s]) => [sin(a) * r, cos(a) * r, s]).filter(([x, z]) => pathD(x, z) > 1.9);
    trees.push(...T);
    for (let n = 0; T.length < 66 && n < 900; n++) {
      const a = rnd() * 6.3,
        r = 17.5 + rnd() * 15,
        x = sin(a) * r,
        z = cos(a) * r,
        s = 0.3 + rnd() * 0.4;
      if (
        pathD(x, z) > 2.3 &&
        !(gap(a) && r < 26) &&
        !(z > 22 && abs(x) < 6) &&
        T.every((q) => hypot(q[0] - x, q[1] - z) > 1.7)
      )
        T.push([x, z, s]);
    }
    G.forEach((g, k) => {
      const Q = T.filter((_, i) => i % 3 === k),
        I = new THREE.InstancedMesh(g, M.bark, Q.length);
      Q.forEach(([x, z, s], i) => {
        o.position.set(RX + x, 0, z);
        o.rotation.set((rnd() - 0.5) * 0.05, rnd() * 6, (rnd() - 0.5) * 0.05);
        o.scale.set(s, 1, s);
        o.updateMatrix();
        I.setMatrixAt(i, o.matrix);
      });
      I.frustumCulled = false;
      put(I, 3);
      stand(I, { wood: 1, lobes: 1 });
    });
    // boughs
    const bt = new THREE.CanvasTexture(
      (() => {
        const c = document.createElement('canvas');
        c.width = 512;
        c.height = 256;
        const x = c.getContext('2d');
        x.lineCap = 'round';
        const twig = (X, Y, a, l, d) => {
          const ex = X + cos(a) * l,
            ey = Y + sin(a) * l;
          x.strokeStyle = '#2c2416';
          x.lineWidth = d * 1.6 + 0.6;
          x.beginPath();
          x.moveTo(X, Y);
          x.lineTo(ex, ey);
          x.stroke();
          const n = l / 3.2;
          for (let i = 0; i < n; i++) {
            const k = i / n,
              s = i % 2 ? 1 : -1;
            x.strokeStyle = `hsl(${88 + rnd() * 34},${18 + rnd() * 14}%,${11 + rnd() * 14}%)`;
            x.lineWidth = 2.2;
            x.beginPath();
            const px = X + (ex - X) * k,
              py = Y + (ey - Y) * k,
              q = a + s * (0.7 + rnd() * 0.4),
              m = 7 + rnd() * 9;
            x.moveTo(px, py);
            x.lineTo(px + cos(q) * m, py + sin(q) * m + 2);
            x.stroke();
          }
          if (d > 0)
            for (let i = 1; i < 9; i++) {
              const k = i / 9;
              twig(
                X + (ex - X) * k,
                Y + (ey - Y) * k,
                a + (i % 2 ? 1 : -1) * (0.55 + rnd() * 0.4) + 0.2,
                l * (0.36 - k * 0.14) * (0.8 + rnd() * 0.5),
                d - 1,
              );
            }
        };
        twig(6, 90, 0.12, 480, 2);
        return c;
      })(),
    );
    bt.colorSpace = 'srgb';
    bt.anisotropy = 4;
    const fm = std(0x9aa08e, 0.9, { map: bt, alphaTest: 0.35, side: 2 }),
      fg = new THREE.PlaneGeometry(3.4, 1.7, 4, 1),
      fp = fg.attributes.position,
      N = [];
    for (let i = 0; i < fp.count; i++) {
      const x = fp.getX(i) + 1.7;
      fp.setXYZ(i, x, fp.getY(i) - x * x * 0.09, sin(x * 1.4) * 0.12);
    }
    fg.computeVertexNormals();
    T.forEach(([x, z, s], i) => {
      for (let k = 0; k < (i < trees.length ? 26 : 11); k++)
        N.push([0, floor((atan2(x, z) / PI / 2 + 0.5) * 7.99), x, z, s, i < trees.length]);
    });
    blocks(
      root,
      fg,
      fm,
      N,
      1,
      (o, [, , x, z, s, b], i, c) => {
        const a = rnd() * 6.3,
          y = (b || pathD(x, z) < 4.5 ? 6.2 : 4.4) + rnd() * 9;
        o.position.set(RX + x + cos(a) * s * 0.5, y, z - sin(a) * s * 0.5);
        o.rotation.set((rnd() - 0.5) * 0.8, a, 0.12 - rnd() * 0.4);
        o.scale.setScalar((b ? 1.35 : 1) * (1.25 - (y - 5) * 0.045) * (0.8 + rnd() * 0.5));
        c.setHSL(0.26, 0.12, 0.34 + rnd() * 0.3);
      },
      2,
    );
    // what the moon has to come through: these only throw shadows
    const C = new THREE.InstancedMesh(
      fg,
      new THREE.MeshStandardMaterial({
        map: bt,
        alphaTest: 0.35,
        side: 2,
        colorWrite: false,
        depthWrite: false,
      }),
      110,
    );
    for (let i = 0; i < 110; i++) {
      const a = rnd() * 6.3,
        r = 3 + rnd() ** 0.7 * 12;
      o.position.set(RX - 7 + sin(a) * r, 7.4 + rnd() * 2, cos(a) * r);
      o.rotation.set(-1.3 + rnd() * 0.5, rnd() * 6.3, rnd() * 6.3);
      o.scale.setScalar(0.9 + rnd() * 0.8);
      o.updateMatrix();
      C.setMatrixAt(i, o.matrix);
    }
    C.frustumCulled = false;
    put(C, 1).layers.set(1);
  }
  await tick?.();

  /* ---------- the gateway of bells, thread and red cloth ---------- */
  const shide = [], // [x, y, z, phase, turn, length] of every strip of cloth
    bells = []; // [x, y, z, size]
  {
    const g = new THREE.Group(),
      R = [];
    const block = (w, h, d, x, y, m = M.tin, up = 0) => {
      const q = new THREE.BoxGeometry(w, h, d, 14, 2, 2),
        p = q.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const k = p.getX(i) / (w / 2),
          r = sin(p.getX(i) * 9 + y * 7) * sin(p.getY(i) * 13 + p.getZ(i) * 11);
        p.setXYZ(
          i,
          p.getX(i) + x + r * 0.008,
          p.getY(i) + y + up * abs(k) ** 2.6,
          p.getZ(i) * (1 + r * 0.07),
        );
      }
      q.computeVertexNormals();
      const o = new THREE.Mesh(q, m);
      g.add(o);
      return o;
    };
    const stone = std(0x9a9a8c, 0.96, { map: ce.map, normalMap: mo.normalMap });
    outside(stone, 0.6);
    for (const s of [-1, 1]) {
      block(0.62, 0.36, 0.62, s * 1.5, 0.18, stone);
      block(0.4, 2.6, 0.4, s * 1.5, 1.65, stone);
      block(0.52, 0.14, 0.52, s * 1.5, 1.0, stone);
      block(0.56, 0.2, 0.52, s * 1.5, 3.05, stone);
      // red cloth knotted round each pillar
      for (const [y, h] of [
        [1.45, 0.05],
        [1.53, 0.035],
        [2.45, 0.05],
      ]) {
        block(0.43, h, 0.43, s * 1.5, y, mauli());
        const tail = block(0.13, 0.5, 0.012, s * 1.5 + s * 0.08, y - 0.28, chunri());
        tail.position.z = 0.225;
      }
      const q = [s * 1.5 * cos(TORII.a), -s * 1.5 * sin(TORII.a)];
      solids.push(Object.assign(ring(TORII.x + q[0], TORII.z + q[1], 0.37), { wood: 1 }));
    }
    // a heavy lintel and three stepped courses of stone, a brass pot on the top
    block(3.56, 0.34, 0.46, 0, 3.32, stone);
    block(2.5, 0.2, 0.4, 0, 3.59, stone);
    block(1.5, 0.2, 0.36, 0, 3.79, stone);
    block(0.6, 0.18, 0.32, 0, 3.98, stone);
    const pot = new THREE.Mesh(new THREE.SphereGeometry(0.13, 14, 10), M.brass);
    pot.position.set(0, 4.17, 0);
    g.add(pot);
    for (const s of [-1, 1]) block(0.24, 0.2, 0.26, s * 1.62, 3.59, stone);
    g.position.set(TORII.x, 0, TORII.z);
    g.rotation.y = TORII.a;
    g.traverse((o) => (o.castShadow = o.receiveShadow = true));
    root.add(g);
    // bells: a thick curtain under the lintel, strings of them down the pillars
    {
      g.updateMatrixWorld(true);
      const hang = (x, y, z, s) => {
        const v = g.localToWorld(V3(x, y, z));
        bells.push([v.x, v.y, v.z, s]);
      };
      for (let row = 0; row < 3; row++)
        for (let x = -1.3; x <= 1.3; x += 0.085)
          hang(
            x + (rnd() - 0.5) * 0.04,
            3.19 - rnd() * (row === 1 ? 0.3 : 0.14) - 0.06 * row,
            (row - 1) * 0.11,
            0.6 + rnd() * 0.8,
          );
      for (const s of [-1, 1])
        for (let y = 0.7; y < 3.0; y += 0.11)
          for (const z of [-0.23, 0.23])
            if (rnd() < 0.7) hang(s * (1.5 + (rnd() - 0.5) * 0.34), y, z, 0.5 + rnd() * 0.5);
    }
    g.updateMatrixWorld(true);
    // cords, sagging: a thick one here, thin ones from deodar to deodar all around, hung with bells and cloth
    const rm = std(0x5c2420, 0.95),
      rope = (a, b, sag, r, m) => {
        const n = Math.ceil(a.distanceTo(b) / 0.07),
          S = 9,
          pos = [],
          ix = [],
          d = b.clone().sub(a),
          t = d.clone().normalize(),
          up = V3(0, 1, 0),
          sd = V3().crossVectors(t, up).normalize();
        for (let i = 0; i <= n; i++) {
          const k = i / n,
            q = a.clone().addScaledVector(d, k);
          q.y -= sag * 4 * k * (1 - k);
          const fat = r * (0.55 + 0.9 * (m ? sin(k * PI) ** 0.8 : 0.5));
          for (let j = 0; j <= S; j++) {
            const h = (j / S) * PI * 2,
              w = fat * (0.78 + 0.22 * abs(cos(1.5 * h + i * 0.42 * (0.035 / r) ** 0.5)));
            pos.push(q.x + cos(h) * sd.x * w, q.y + sin(h) * w, q.z + cos(h) * sd.z * w);
          }
        }
        for (let i = 0; i < n; i++)
          for (let j = 0; j < S; j++) {
            const q = i * (S + 1) + j;
            ix.push(q, q + 1, q + S + 1, q + 1, q + S + 2, q + S + 1);
          }
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        g.setIndex(ix);
        g.computeVertexNormals();
        R.push(g);
        const c = max(3, Math.round(a.distanceTo(b) / 0.95));
        for (let i = 0; i < c; i++) {
          const k = (i + 0.5 + (rnd() - 0.5) * 0.3) / c;
          if (rnd() < 0.45) continue;
          const q = a.clone().addScaledVector(d, k);
          q.y -= sag * 4 * k * (1 - k) + r * 0.5;
          shide.push([
            q.x - RX,
            q.y,
            q.z,
            rnd(),
            atan2(t.x, t.z) + PI / 2 + (rnd() - 0.5) * 0.4,
            (m ? 0.46 : 0.36) * (0.75 + rnd() * 0.5),
          ]);
          if (rnd() < 0.8) {
            const k2 = k + 0.35 / c,
              v = a.clone().addScaledVector(d, min(1, k2));
            v.y -= sag * 4 * k2 * (1 - k2) + r * 0.6;
            bells.push([v.x, v.y, v.z, 0.55 + rnd() * 0.6]);
          }
        }
      };

    const A = trees.map(([x, z, s]) => [atan2(x, z), x, z, s]).sort((a, b) => a[0] - b[0]);
    A.forEach((q, i) => {
      const w = A[(i + 1) % A.length],
        da = (w[0] - q[0] + PI * 4) % (PI * 2);
      if (da > 1.35) return;
      const u = (q, y) => {
          const l = hypot(q[1], q[2]);
          return V3(RX + q[1] * (1 - q[3] / l), y, q[2] * (1 - q[3] / l));
        },
        a = u(q, 1.95 + rnd() * 0.3),
        b = u(w, 1.95 + rnd() * 0.3),
        m = a.clone().add(b).multiplyScalar(0.5);
      if (pathD(m.x - RX, m.z) < 1.8) return;
      rope(a, b, 0.34 + rnd() * 0.3, 0.011, 0);
    });
    put(new THREE.Mesh(mergeGeometries(R), rm), 3);
    // strips of red cloth, tied there with a wish, never quite still
    const pg = new THREE.InstancedBufferGeometry(),
      P = [],
      UV = [],
      X = [];
    for (let i = 0; i <= 5; i++) {
      const w = [0.05, 0.13, 0.17, 0.19, 0.2, 0.2][i],
        x = 0.02 * sin(i * 1.9);
      P.push(x - w / 2, -i * 0.17, 0.012 * (i % 2), x + w / 2, -i * 0.17 - (i === 5 ? 0.09 : 0), 0);
      UV.push(0, 1 - i / 5, 1, 1 - i / 5);
      if (i < 5) X.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3);
    }
    pg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    pg.setAttribute(
      'normal',
      new THREE.Float32BufferAttribute(
        P.map((_, i) => (i % 3 === 2 ? 1 : 0)),
        3,
      ),
    );
    pg.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2));
    pg.setIndex(X);
    pg.setAttribute(
      'a',
      new THREE.InstancedBufferAttribute(new Float32Array(shide.flatMap((s) => s.slice(0, 4))), 4),
    );
    pg.setAttribute(
      'b',
      new THREE.InstancedBufferAttribute(new Float32Array(shide.flatMap((s) => s.slice(4))), 2),
    );
    pg.instanceCount = shide.length;
    const pm = std(0xd8c8c0, 0.85, { side: 2, map: chunri().map, alphaTest: 0.5 });
    pm.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, { uT: U.uT, uWind: U.uWind });
      s.vertexShader = s.vertexShader
        .replace(
          '#include <common>',
          '#include <common>\nattribute vec4 a; attribute vec2 b; uniform float uT,uWind; vec3 tw(vec3 p){float c=cos(b.x),n=sin(b.x);return vec3(p.x*c+p.z*n,p.y,p.z*c-p.x*n);}',
        )
        .replace('#include <beginnormal_vertex>', 'vec3 objectNormal=tw(normalize(vec3(.2,.25,1.)));')
        .replace(
          '#include <begin_vertex>',
          'float sw=-position.y; float g=.5+.5*sin(uT*.37+a.x*.3)*sin(uT*.23+a.z*.2); vec3 q=position*b.y; q.x+=sin(uT*(1.7+a.w)+a.w*30.+sw*2.)*.10*sw*(.25+uWind*1.6*g)*b.y*2.; q.z+=(sin(uT*(2.3+a.w)+a.w*50.-sw*3.)*.16+uWind*g*.35)*sw*sw*(.25+uWind*1.6)*b.y*2.; vec3 transformed=tw(q)+a.xyz;',
        );
    };
    const pp = put(new THREE.Mesh(pg, pm), 2);
    pp.position.x = RX;
    pp.frustumCulled = false;
    const bi = new THREE.InstancedMesh(bell(), M.brass, bells.length),
      o = new THREE.Object3D();
    outside(M.brass, 0.5);
    bells.forEach(([x, y, z, s], i) => {
      o.position.set(x, y, z);
      o.rotation.set((rnd() - 0.5) * 0.12, rnd() * 6, (rnd() - 0.5) * 0.12);
      o.scale.setScalar(s);
      o.updateMatrix();
      bi.setMatrixAt(i, o.matrix);
    });
    bi.computeBoundingSphere();
    put(bi, 2);
  }

  /* ---------- hurricane lanterns that are always lit: two at the gateway, three far apart ---------- */
  const lanterns = [];
  {
    const HL = hurricane();
    const q = (s) => [TORII.x - RX + s * 1.98 * cos(TORII.a), TORII.z - s * 1.98 * sin(TORII.a)],
      wm = () => std(0x120a05, 1, { emissive: 0xffa552, emissiveIntensity: 2.2 });
    for (const [x, z, I, d] of [
      [...q(1), 8, 8.5],
      [...q(-1), 8, 8.5],
      [-9.1, -9.2, 7, 8.5],
      [9.3, -9.0, 7, 8.5],
      [-9.2, 9.0, 7, 8.5],
    ]) {
      const a = atan2(-x, -z);
      // a crooked stick with the lantern hanging from it, as herdsmen leave them
      // on the far side of the way: rammed into the ground, bent over at the top
      const e = [-sin(a), -cos(a)],
        wood = new THREE.TubeGeometry(
          new THREE.CatmullRomCurve3(
            [
              [0.3, -0.1],
              [0.26, 0.5],
              [0.32, 1.1],
              [0.22, 1.55],
              [0.07, 1.63],
              [-0.05, 1.56],
            ].map(([o, y]) => V3(x + RX + e[0] * o, y, z + e[1] * o)),
          ),
          14,
          0.023,
          6,
        ),
        wire = new THREE.CylinderGeometry(0.004, 0.004, 0.32, 4).translate(x + RX, 1.44, z);
      for (const g of [wood, wire]) put(new THREE.Mesh(g, M.wood));
      for (let i = 0; i < 6; i++)
        slab(
          'world',
          0.16,
          0.13,
          0.15,
          x + e[0] * 0.29 + sin(i * 1.05) * 0.14,
          0.05,
          z + e[1] * 0.29 + cos(i * 1.05) * 0.14,
          { ry: i, b: 0.035 },
        );
      const m = wm(),
        b = new THREE.Mesh(HL.glass, m),
        t = new THREE.Mesh(HL.metal, M.tin);
      for (const q of [b, t]) {
        q.position.set(x + RX, 0.94, z);
        q.rotation.y = a;
        root.add(q);
      }
      solids.push(ring(x + RX + e[0] * 0.28, z + e[1] * 0.28, 0.12)); // its foot, not the lantern in the air
      const L = lampOf(x - sin(-a) * 0.0 + sin(a) * 0.36, 1.12, z + cos(a) * 0.36, {
        I,
        d,
        mat: m,
        c: 0xffa050,
        E: 2.2,
      });
      lanterns.push(L);
    }
  }
  // the middle has its own light, once the fire gets there
  const heart = lampOf(0, 1.0, 0, { I: 8, d: 11, on: 0, c: 0xffa045 });
  // clay lamps along the way in
  for (let i = 2; i < PATH.length - 1; i++) {
    const [a, b] = [PATH[i - 1], PATH[i]],
      x = (a[0] + b[0]) / 2 + (i % 2 ? 0.95 : -0.95),
      z = (a[1] + b[1]) / 2;
    diyas.push([x, 0, z]);
    fires.push([RX + x, 0.045, z + 0.02, 0.1, 0, -0.2, 0]);
  }
  {
    const I = new THREE.InstancedMesh(diya(), M.clay, diyas.length),
      o = new THREE.Object3D();
    diyas.forEach(([x, y, z], i) => {
      o.position.set(RX + x, y, z - 0.02);
      o.rotation.y = i * 2.4;
      o.updateMatrix();
      I.setMatrixAt(i, o.matrix);
    });
    I.computeBoundingSphere();
    put(I, 2);
  }
  for (const k in bag) {
    const o = put(new THREE.Mesh(mergeGeometries(bag[k]), M[k] || M.world), k === 'world' ? 3 : 2);
    if (k === 'disc') floors.push(o);
  }

  /* ---------- air ---------- */
  const dome = sky(MOON);
  dome.position.set(RX, 0, 0);
  root.add(dome);
  const F = [];
  for (let i = 0; i < 30; i++) {
    const a = rnd() * 6.3,
      r = 3 + rnd() * 11;
    F.push([RX + sin(a) * r, 0.34 + rnd() * 0.15, cos(a) * r, 5 + rnd() * 4, 1.0 + rnd() * 0.5, 0.2]);
  }
  for (let i = 0; i < 34; i++) {
    const a = (i / 34) * PI * 2,
      r = 14.4 + rnd() * 2.6;
    F.push([RX + sin(a) * r, 0.9 + rnd() * 0.6, cos(a) * r, 6.5, 2.4 + rnd() * 1.6, 0.34]);
  }
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * PI * 2,
      r = 19 + rnd() * 4;
    F.push([RX + sin(a) * r, 2.4 + rnd() * 1.2, cos(a) * r, 12, 6.5, 0.42]);
  }
  // moonlit mist behind each of the four, so that their shapes can be read from far away
  for (const [x, z] of SEATS)
    for (let k = 0; k < 3; k++)
      F.push([RX + x * (1.16 + k * 0.05), 1.5 + k * 0.4, z * (1.16 + k * 0.05), 5.5 + k * 2, 3.6 + k, 0.36]);
  root.add(fog(F), flames(fires), ...breath(breathe), beams());

  /* ---------- where one can walk ---------- */
  PATH.slice(1, -1).forEach(([x, z], i) => {
    nodes['rp' + i] = [RX + x, z];
    if (i) links.push(['rp' + (i - 1), 'rp' + i]);
  });
  for (let i = 0; i < 8; i++) {
    const a = (i * PI) / 4;
    nodes['rr' + i] = [RX + sin(a) * 7.4, cos(a) * 7.4];
    links.push(['rr' + i, 'rr' + ((i + 1) % 8)], ['rr' + i, 'rc']);
  }
  nodes.rc = [RX, 0];
  links.push(['rp' + (PATH.length - 3), 'rr1']);

  const k4 = U.uK4.value,
    bg = dome.material.uniforms;
  let quiet = 1,
    wind = 0.25,
    windK = 0.25,
    spin = 0;
  const api = {
    lamps,
    statues,
    lanterns,
    heart,
    root,
    center: { x: RX, z: 0 },
    gate: { x: RX, z: 24 },
    torii: TORII,
    path: PATH.map(([x, z]) => ({ x: x + RX, z })),
    edge: EDGE,
    shut: shutG,
    // v from 0 to 1. A jump to 1 still plays the whole waking (about 3 s), except right after reset()
    light(i, v) {
      const s = statues[i];
      s.k = v;
      if (quiet) {
        s.shown = v;
        if (statues.every((q) => q.shown > 0.98)) U.uC.value = 1;
      }
      if (v < s.shown - 0.3) s.shown = v;
    },
    // 0 = dead calm, 1 = storm: paper, flames, pinwheels
    wind(v) {
      wind = v;
    },
    // all fire down to v (0..1), for a scare
    dim(v) {
      U.uDim.value = v;
    },
    reset() {
      quiet = 1;
      wind = 0.25;
      U.uDim.value = 1;
      U.uC.value = 0;
      for (let i = 0; i < 4; i++) this.light(i, 0);
    },
    update(dt, t) {
      quiet = 0;
      U.uT.value = t % 3000;
      windK += (wind - windK) * min(1, dt * 1.2);
      U.uWind.value = windK;
      let sum = 0;
      statues.forEach((s, i) => {
        const d = s.k - s.shown;
        s.shown += d > 0 ? min(d, dt * 0.34) : max(d, -dt * 1.5);
        k4.setComponent(i, s.shown);
        s.mat.userData.u.uK.value = s.shown;
        const surge = Math.exp(-(((s.shown - 0.55) / 0.22) ** 2));
        s.lamp.on = min(1, s.shown * 5) * (0.42 + 0.58 * s.shown + surge * 0.6) * U.uDim.value;
        s.lamp.l.position.y = 1.0 + surge * 0.6;
        sum += max(0, min(1, (s.shown - 0.7) / 0.28));
      });
      const c = (sum / 4) ** 1.3;
      U.uC.value += (c - U.uC.value) * min(1, dt * 2);
      heart.on = min(1, sum * 0.12 + U.uC.value * 0.8) * U.uDim.value;
      spin += dt * (0.5 + windK * 13) * (0.75 + 0.25 * sin(t * 0.7));
      wheel.rotation.z = -spin;
      vaneU.value = spin;
      let sc = root;
      while (sc.parent) sc = sc.parent;
      if (sc.background?.isColor) {
        bg.uBg.value.copy(sc.background);
        U.uMoonK.value = 0.2 + 0.8 * (bg.uMoon.value = max(0, 1 - sc.background.g * 6 + 0.06));
      }
    },
  };
  return api;
}
const MOON = -PI / 2 - 0.3; // low in the west, over the dog's shoulder
const vaneU = { value: 0 };
// a paper pinwheel: four folded sails
function vanes(r) {
  const P = [],
    C = [],
    X = [];
  for (let i = 0; i < 4; i++) {
    const a = (i * PI) / 2,
      c = cos(a),
      s = sin(a),
      v = (x, y, z, k) => {
        P.push((x * c - y * s) * r, (x * s + y * c) * r, z * r);
        C.push(...(k ? [0.62, 0.05, 0.06] : [0.72, 0.69, 0.6]));
      },
      o = P.length / 3;
    v(0, 0, 0.02, i % 2);
    v(1, 0, 0.0, i % 2);
    v(1, 0.62, 0.02, i % 2);
    v(0.55, 0.5, 0.2, i % 2);
    v(0.1, 0.12, 0.22, i % 2);
    X.push(o, o + 1, o + 3, o + 1, o + 2, o + 3, o, o + 3, o + 4);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((P.length / 3) * 2), 2));
  g.setIndex(X);
  g.computeVertexNormals();
  return g;
}
function vaneMat(many) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: 2 });
  if (many) {
    m.customProgramCacheKey = () => 'vanes';
    m.onBeforeCompile = (s) => {
      s.uniforms.uS = vaneU;
      s.vertexShader = s.vertexShader
        .replace(
          '#include <common>',
          '#include <common>\nattribute vec4 w; uniform float uS; vec3 sp(vec3 p){float a=uS*(.6+w.w*.8)+w.w*50.,c=cos(a),n=sin(a);p=vec3(p.x*c-p.y*n,p.x*n+p.y*c,p.z);float b=atan(-w.x,-w.z)+(w.w-.5)*.9;c=cos(b);n=sin(b);return vec3(p.x*c+p.z*n,p.y,p.z*c-p.x*n);}',
        )
        .replace('#include <beginnormal_vertex>', 'vec3 objectNormal=sp(normal);')
        .replace('#include <begin_vertex>', 'vec3 transformed=sp(position+vec3(0.,0.,.03))+w.xyz;');
    };
  }
  return m;
}
