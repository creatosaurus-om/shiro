// The small wrong things in the room that is not there (checkpoint 34). Nothing here is solid, and nothing stops the hunt.
import * as THREE from 'three';
import { Bench, mats, makeDiya } from './containers.js';
import { sari, portrait } from './keepsakes.js';
import { pot } from './home.js';
import { smooth, mix, clamp } from './sdf.js';
import { ROOMS, KNOTS } from './labroom.js';
const { sin, cos, PI, min, max, exp, hypot, atan2, random } = Math;
const std = (color, roughness, o) => new THREE.MeshStandardMaterial({ color, roughness, ...o });

// k: root, LX, S, tex, handT, seals, lab, D, man, G, snd, ang, clear, pan
export function wrongs(k) {
  const { root, LX, S, tex, seals, lab, D, snd } = k,
    put = (o, x, y, z, ry = 0) => {
      o.position.set(LX + x, y, z);
      o.rotation.y = ry;
      root.add(o);
      return o;
    },
    ball = (r, a = 1, b = 1, c = 1, n = 12) => new THREE.SphereGeometry(r, n, (n * 0.75) | 0).scale(a, b, c),
    far = (o) => hypot(o.position.x - D.x, o.position.z - D.z),
    P = (o) => ({ x: o.position.x, z: o.position.z }),
    seen = (o) => k.ang(P(o)) < 1.15 && far(o) < 9 && k.clear(D, P(o), 0),
    face = (o) => atan2(D.x - o.position.x, D.z - o.position.z),
    q = new THREE.Object3D(),
    many = (g, m, n) => {
      const I = new THREE.InstancedMesh(g, m, n);
      I.frustumCulled = false;
      root.add(I);
      return I;
    },
    lay = (I, i, x, y, z, s = 1) => {
      q.position.set(x, y, z);
      q.scale.setScalar(s);
      q.updateMatrix();
      I.setMatrixAt(i, q.matrix);
      I.instanceMatrix.needsUpdate = true;
    };
  let T = 0;

  /* 0: somebody cooks on the ceiling, and what is spilt here falls up to her */
  const fire = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.8, 1, 0.4) });
  {
    const b = new Bench(),
      g = new THREE.Group();
    pot(b, 'gagar', mats.brass, -0.55, 0, 0.1, 1);
    pot(b, 'gagar', mats.clay, -0.15, 0, -0.35, 0.8);
    b.cyl(mats.brass, 0.17, 0.15, 0.02, 0.3, 0.01, 0.1);
    for (let i = 0; i < 3; i++) b.cyl(mats.brass, 0.04, 0.03, 0.035, 0.22 + i * 0.08, 0.035, 0.05 + (i % 2) * 0.09);
    const d = makeDiya(fire);
    d.position.set(0.05, 0, 0.35);
    g.add(b.done(), d);
    put(g, 2.5, 2.42, 1.25).rotation.x = PI;
  }
  const wet = std(0x140806, 0.04),
    pool = new THREE.CircleGeometry(0.2, 20).rotateX(-PI / 2).scale(1, 1, 0.7);
  put(new THREE.Mesh(pool, wet), 2.35, 0.012, 1.5);
  put(new THREE.Mesh(pool, wet), 2.35, 2.41, 1.5).rotation.x = PI;
  const drops = many(ball(0.011, 1, 1.6, 1, 6), std(0x9fb2c4, 0.05, { emissive: 0x54606c }), 9);

  /* 1: a small sleeper under a quilt. When you come near, it holds its breath. Its slippers know where you are */
  const quilt = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 1.3, 18, 30).rotateX(-PI / 2), mats.cloth(3)),
    q0 = quilt.geometry.attributes.position.array.slice();
  put(quilt, 18.02, 0.008, 0.85);
  const slip = [-1, 1].map((s) => {
    const b = new Bench();
    b.add(ball(0.05, 0.75, 0.16, 1.5), mats.woodDark, 0, 0.01, 0);
    b.add(new THREE.TorusGeometry(0.031, 0.006, 6, 14, PI), mats.thread, 0, 0.012, 0.022);
    return put(b.done(), 18.35 + s * 0.05, 0, 1.85 + s * 0.02);
  });

  /* 2: in the ring of puppets there is a small white dog. After every knot it stands a little better */
  const pup = new THREE.Group(),
    head = new THREE.Group(),
    lines = new THREE.Group();
  {
    const b = new Bench(),
      h = new Bench(),
      l = new Bench(),
      w = mats.cotton;
    b.add(new THREE.CapsuleGeometry(0.06, 0.14, 6, 14).rotateX(PI / 2), w, 0, 0.17, 0);
    for (const x of [-0.035, 0.035])
      for (const z of [-0.08, 0.09]) b.cyl(w, 0.018, 0.014, 0.14, x, 0.07, z, { s: 9 });
    b.tube(w, [[0, 0.19, -0.12], [0, 0.26, -0.16], [0, 0.28, -0.11]], 0.013, 10, 7);
    b.ring(mats.thread, 0.047, 0.008, 0, 0.215, 0.115, { rx: 0.9, s: 18 });
    h.add(ball(0.056), w, 0, 0.03, 0.02);
    h.add(ball(0.03, 0.9, 0.8, 1.4), w, 0, 0.015, 0.07);
    h.add(ball(0.011), mats.dark, 0, 0.022, 0.11);
    for (const s of [-1, 1]) {
      h.add(new THREE.ConeGeometry(0.02, 0.05, 8), w, s * 0.035, 0.09, 0.01, 0, 0, -s * 0.25);
      h.add(ball(0.01), mats.iron, s * 0.024, 0.045, 0.067);
    }
    for (const [x, z] of [[0, 0.15], [0, -0.08], [0.03, 0.09]]) l.cyl(mats.jute, 0.0018, 0.0018, 2.4, x, 1.4, z, { s: 4 }); // prettier-ignore
    head.add(h.done());
    head.position.set(0, 0.235, 0.14);
    pup.add(b.done(), head);
    lines.add(l.done());
    put(lines, 2.5, 0, 20);
    put(pup, 2.5, 0, 20);
  }
  const stand = () => {
    const n = min(4, lab.stage);
    pup.rotation.set(0, pup.rotation.y, [1.45, 1.1, 0.45, 0, 0][n]);
    pup.position.y = [0, 0, 0, 0, 0.2][n] + (n < 3 ? 0.055 * sin(pup.rotation.z) : 0);
    lines.position.y = pup.position.y - [0.12, 0.08, 0.02, 0, 0][n];
    head.rotation.z = [0.2, -0.5, -0.3, 0, 0.35][n];
  };

  /* 3: pictures taken down and leaned on the wall: he comes nearer in them. The petals fall for nobody */
  const small = [[20.25, 22.37, PI], [22.37, 20.75, -PI / 2]].map(([x, z, a], i) => { // prettier-ignore
    const g = new THREE.Group(),
      p = portrait(tex.a, 0.36, 0.28, false);
    p.rotation.x = -0.2;
    g.add(p);
    g.traverse((o) => {
      if (o.material?.map === tex.a) g.pic = o.material;
    });
    put(g, x, 0.19, z, a);
    return Object.assign(g, { p, n: i, t: 0 });
  });
  const petals = many(ball(0.014, 1, 0.22, 0.7, 6), std(0xb8620c, 0.95), 16);

  /* 4: one of the saris breathes, and somebody's feet stand under it */
  const veil = new THREE.Group(),
    cloth = sari(4, 0.86, 2.02),
    fall = cloth.children[1],
    f0 = fall.geometry.attributes.position.array.slice(),
    feet = new THREE.Group();
  {
    const b = new Bench(),
      skin = std(0x76786c, 0.6),
      nail = std(0x1a0f0c, 0.4);
    for (const s of [-1, 1]) {
      b.add(ball(0.05, 0.75, 0.6, 1.9), skin, s * 0.075, 0.025, 0);
      for (let i = 0; i < 5; i++) {
        const x = s * (0.045 + i * 0.0155),
          z = 0.098 - i * i * 0.0022,
          r = i ? 0.0095 : 0.014;
        b.add(ball(r, 1, 0.9, 1.7), skin, x, 0.012, z);
        b.add(ball(r * 0.6, 1, 0.5, 1), nail, x, 0.012 + r * 0.7, z + r);
      }
    }
    b.done(feet);
    cloth.position.y = 2.1;
    const r = new Bench();
    r.cyl(mats.jute, 0.005, 0.005, 1.3, 0, 2.105, 0, { rz: PI / 2, s: 5 });
    veil.add(cloth, feet, r.done());
    put(veil, 10.48, 0, 7.98, PI / 4);
  }
  let body = 1,
    hold = 0;

  /* the passages: hands on the walls. First a child's; after every knot there are more, and they have grown */
  const HN = 64,
    hands = many(
      new THREE.PlaneGeometry(0.3, 0.38),
      std(0x8c1a10, 0.35, { map: k.handT, transparent: true, depthWrite: false }),
      HN,
    );
  hands.renderOrder = 1;
  let marks = [];
  const raise = (W, y) => {
    const up = new Set(W);
    marks.forEach((m, i) => {
      q.rotation.set(0, m.a, m.r, 'YXZ');
      lay(hands, i, m.x, m.y + y(m.w), m.z, up.has(m.w) && !m.w.paper ? m.s : 0);
    });
    q.rotation.set(0, 0, 0);
    hands.count = marks.length;
  };

  /* a red thread runs from every knot across its room. It hangs loose; with each knot the others are pulled tighter,
     and it trembles when he walks near */
  const threads = KNOTS.map(({ w: [v, i, j], room }, n) => {
    const r = ROOMS[room],
      c = [(r.i + 1) * S, (r.j + 1) * S],
      a = v ? [i * S, (j + 0.5) * S] : [(i + 0.5) * S, j * S],
      d = [c[0] - a[0], c[1] - a[1]],
      A = [a[0] + d[0] * 0.035, a[1] + d[1] * 0.035],
      L = hypot(...d) * 1.9,
      g = new THREE.TubeGeometry(new THREE.LineCurve3(new THREE.Vector3(), new THREE.Vector3(L, 0, 0)), 40, 0.0065, 5), // prettier-ignore
      m = new THREE.Mesh(g, mats.thread);
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(L / 2, 1.2, 0), L / 2 + 1.5);
    put(m, A[0], 0, A[1], atan2(-d[1], d[0]));
    return { m, L, n, y0: g.attributes.position.array.slice(), sag: 1, a: 1 };
  });

  function tick(dt) {
    T += dt;
    const x = D.x - LX,
      z = D.z,
      n = lab.stage;
    for (const t of threads) {
      const cut = seals[t.n].done,
        near = k.G.on ? clamp(1 - hypot(k.man.x - D.x, k.man.z - D.z) / 9) * min(1, k.man.v) : 0;
      t.sag = mix(t.sag, cut ? 3 : 0.95 - min(4, n) * 0.23, min(1, dt * (cut ? 3 : 1.2)));
      t.a = mix(t.a, cut ? 0 : 1, min(1, dt * 6));
      if (hypot(t.m.position.x - D.x, t.m.position.z - z) > 9) continue;
      const p = t.m.geometry.attributes.position,
        am = cut ? 0 : 0.003 + near * 0.022;
      for (let i = 0; i < p.count; i++) {
        const u = p.getX(i) / t.L,
          e = 4 * u * (1 - u);
        p.setY(i, t.y0[i * 3 + 1] + max(0.012, mix(1.06 * t.a, 2.41, u) - t.sag * e + am * e * sin(T * 47 + u * 19)));
      }
      p.needsUpdate = true;
    }
    drops.visible = x < 9 && z < 9;
    petals.visible = x > 13 && z > 13;
    if (drops.visible) {
      for (let i = 0; i < 9; i++) {
        const t = (T * 0.23 + i * 0.37) % 1,
          a = i * 2.4;
        lay(drops, i, LX + 2.35 + sin(a) * 0.11, 0.015 + 2.39 * smooth(0.25, 1, t) ** 2, 1.5 + cos(a) * 0.07, 0.4 + min(1, t * 4) * 0.6); // prettier-ignore
      }
    }
    if (x > 13 && z < 9) {
      // it was a child; later it is as long as the bed
      const big = 0.72 + min(4, n) * 0.09;
      quilt.hold = mix(quilt.hold || 0, far(quilt) < 1.7 ? 1 : 0, min(1, dt * 5));
      quilt.t = (quilt.t || 0) + dt * (1 - quilt.hold);
      const p = quilt.geometry.attributes.position,
        b = 0.5 + 0.5 * sin(quilt.t * 1.9);
      for (let i = 0; i < p.count; i++) {
        const u = q0[i * 3],
          w = (q0[i * 3 + 2] + 0.52) / big,
          e = 1 - smooth(0.25, 0.36, Math.abs(u));
        p.setY(
          i,
          e * (0.12 * exp(-(u * u) / 0.014 - (w * w) / 0.012) + (0.12 + 0.035 * b) * exp(-(u * u) / 0.022 - (w - 0.36) ** 2 / 0.035) + 0.09 * exp(-(u * u) / 0.012 - (w - 0.75) ** 2 / 0.05)) + 0.005 * sin(u * 34 + w * 9) + 0.006, // prettier-ignore
        );
      }
      p.needsUpdate = true;
      quilt.geometry.computeVertexNormals();
      if (!seen(slip[0])) slip.forEach((o) => (o.rotation.y = face(o)));
    }
    if (x < 9 && z > 13 && !seen(pup)) {
      pup.rotation.y = face(pup);
      stand();
    }
    if (petals.visible) {
      for (const g of small) {
        if (seen(g) && far(g) < 4.5) g.t += dt;
        else if (g.t > 0.6) {
          g.t = 0;
          g.n++;
          g.pic.map = tex['abcde'[min(g.n >> 1, n + 1, 4)]];
          g.p.rotation.z = g.n % 2 ? PI : 0;
        }
      }
      // when the glass has broken they stop in the air
      if (!seals[3].done) petals.t = (petals.t || 0) + dt;
      for (let i = 0; i < 16; i++) {
        const t = ((petals.t || 0) * 0.07 + i * 0.283) % 1,
          a = i * 2.4 + t * 5;
        q.rotation.set(a * 2, a, 0);
        lay(petals, i, LX + 20 + ((i * 0.37) % 1.9) - 0.95 + sin(a) * 0.09, 0.012 + 1.85 * (1 - t), 19.6 + ((i * 0.61) % 2) - 1 + cos(a) * 0.09); // prettier-ignore
      }
      q.rotation.set(0, 0, 0);
    }
    if (hypot(x - 10.5, z - 8) < 9) {
      // come close, and there is only cloth
      const d = far(veil);
      if (d < 1.75 && !hold) {
        hold = 1;
        snd.breath(k.pan(P(veil)), 0.9);
      } else if (hold && d > 3.5 && !seen(veil)) hold = 0;
      body = mix(body, hold ? 0 : 1, min(1, dt * 4));
      feet.position.z = mix(-0.35, 0.1, body);
      feet.visible = body > 0.04;
      const p = fall.geometry.attributes.position,
        b = body * (0.62 + 0.38 * sin(T * 1.5));
      for (let i = 0; i < p.count; i++) {
        const u = f0[i * 3],
          y = f0[i * 3 + 1] + 2.1;
        p.setZ(i, f0[i * 3 + 2] + b * 0.13 * (exp(-(u * u) / 0.012 - (y - 1.42) ** 2 / 0.018) + exp(-(u * u) / 0.045 - (y - 0.95) ** 2 / 0.09))); // prettier-ignore
      }
      p.needsUpdate = true;
      fall.geometry.computeVertexNormals();
    }
  }
  for (const o of [quilt, fall, feet, pup]) o.traverse((m) => (m.castShadow = false));
  return {
    tick,
    raise,
    reset() {
      body = 1;
      hold = 0;
      for (const t of threads) t.sag = t.a = 1;
      small.forEach((g, i) => {
        g.n = i;
        g.t = 0;
        g.pic.map = tex.a;
        g.p.rotation.z = 0;
      });
      stand();
    },
    // new walls: new hands on them. W = walls without anything of their own; mid = the middle of a cell
    build(W, all, inward, mid) {
      const n = lab.stage,
        L = W.slice().sort(() => random() - 0.5);
      marks = [];
      for (const w of L) {
        const c = w.cells.filter(([a, b]) => a >= 0 && b >= 0 && a < 9 && b < 9),
          m = c[(random() * c.length) | 0],
          f = inward(w, mid(...m)),
          s0 = random() * 1.1 - 0.75;
        for (let i = 0; i < 2 + n && marks.length < min(HN, 26 + n * 10); i++) {
          // left, right, left: something climbs
          const t = s0 + (i % 2) * 0.24 + i * 0.05;
          marks.push({
            w,
            x: w.x + f.nx * 0.041 + (w.ry ? 0 : t),
            z: w.z + f.nz * 0.041 + (w.ry ? t : 0),
            y: 0.66 + i * (0.17 + n * 0.025),
            a: f.a,
            r: (random() - 0.5) * 0.7,
            s: (0.38 + n * 0.19) * (0.92 + random() * 0.16),
          });
        }
      }
      raise(all, (w) => w.y || 0);
    },
  };
}
