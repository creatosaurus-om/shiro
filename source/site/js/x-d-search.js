// The search, small things: what a family leaves in its furniture, what runs out when it opens, dust, and Shiro's nose.
import * as THREE from 'three';
import { Bench, mats } from './containers.js';
import { paper } from './textures.js';
import { clamp, mix, smooth } from './sdf.js';
const { sin, cos, PI, hypot, abs, min, max, random, exp } = Math,
  std = (color, roughness = 0.8, o = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...o });
// for every box of PLACES: what lies in it, and what comes out of it
const IN = { 0: 'shoe', 5: 'teeth', 7: 'plait', 12: 'photo', 21: 'shoe' },
  OUT = { 0: 'moth', 3: 'roach', 4: 'top', 6: 'marble', 8: 'roach', 9: 'marble', 10: 'gecko', 11: 'mouse', 13: 'gecko', 14: 'moth', 15: 'roach', 16: 'mouse', 18: 'marble', 19: 'mouse', 20: 'roach', 21: 'moth', 22: 'moth', 23: 'top', 24: 'gecko', 25: 'moth', 26: 'marble' }, // prettier-ignore
  SAY = {
    teeth: 'Milk teeth. One of them is not a child’s.',
    plait: 'Hair, cut off and tied with red thread.',
    photo: 'Someone has scratched out the boy’s face.',
  };
// a stuck hinge: it gives nothing at first, and then it gives way
export const heft = (v) => (v < 0.45 ? 0.45 * (v / 0.45) ** 1.8 : v);

export function makeFinds({ h, B, S, root, keep, pan }) {
  const { X, st, D, snd } = h,
    red = std(0x6e1512, 0.9),
    ivory = std(0xb9a878, 0.4),
    hair = std(0x0a0807, 0.35),
    fur = std(0x4a4038, 0.95),
    skin = std(0x5d6040, 0.5),
    shell = std(0x2a120a, 0.3),
    wing = std(0x8f7f62, 0.95, { side: 2 }),
    glass = std(0x2c6a58, 0.08, { metalness: 0.2 }),
    ball = (b, m, x, y, z, rx, ry = rx, rz = rx) =>
      b.add(new THREE.SphereGeometry(1, 12, 8).scale(rx, ry, rz), m, x, y, z),
    sheet = (map, w, d) => {
      const o = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-PI / 2), std(0xffffff, 0.6, { map }));
      o.receiveShadow = true;
      o.position.y = 0.012;
      return o;
    };

  /* what lies in it */
  const make = {
    // one small shoe. The other one is upstairs
    shoe(b) {
      ball(b, red, 0, 0.018, 0.035, 0.026, 0.02, 0.036);
      b.box(mats.woodDark, 0.05, 0.007, 0.125, 0, 0.004, 0.005);
      b.box(red, 0.046, 0.034, 0.045, 0, 0.023, -0.034, { r: 0.012 });
      b.box(mats.dark, 0.032, 0.004, 0.06, 0, 0.0395, -0.022);
      b.tube(red, [[-0.024, 0.03, -0.005], [0, 0.052, 0], [0.024, 0.03, -0.005]], 0.004, 12, 5); // prettier-ignore
      b.add(new THREE.SphereGeometry(0.006, 8, 6), mats.brass, 0.022, 0.034, -0.004);
    },
    teeth(b) {
      b.box(red, 0.13, 0.003, 0.12, 0, 0.004, 0, { ry: 0.3 });
      for (let i = 0; i < 9; i++) {
        const a = i * 0.7 + 0.2,
          k = i ? 1 : 1.9,
          r = i ? 0.028 + (i % 3) * 0.008 : 0;
        ball(b, ivory, sin(a) * r, 0.008 + k * 0.002, cos(a) * r, 0.0048 * k, 0.0042 * k, 0.0056 * k);
        if (!i) for (const s of [-1, 1]) b.cyl(ivory, 0.0035, 0.001, 0.022, s * 0.004, 0.011, 0.014, { rx: PI / 2, s: 7 }); // prettier-ignore
      }
    },
    // a comb, and what it combed
    plait(b) {
      for (let k = 0; k < 3; k++)
        b.tube(hair, [...Array(16)].map((_, i) => {
            const t = i / 15, a = i * 1.25 + k * 2.1, w = 0.009 * (1 - t * 0.55); // prettier-ignore
            return [-0.13 + t * 0.26, 0.014 + sin(a * 2) * 0.004, sin(a) * w + 0.03 * sin(t * 3)];
          }), 0.0062, 60, 6); // prettier-ignore
      for (const x of [-0.128, 0.126])
        for (let i = 0; i < 3; i++) b.ring(mats.thread, 0.012, 0.002, x + i * 0.004, 0.013, 0.003, { rx: 0, ry: PI / 2, s: 12, q: 5 }); // prettier-ignore
      b.box(mats.woodPale, 0.1, 0.006, 0.018, 0, 0.006, -0.045);
      for (let i = 0; i < 17; i++) b.box(mats.woodPale, 0.0028, 0.004, 0.026, -0.046 + i * 0.0057, 0.006, -0.026, { r: 0 }); // prettier-ignore
    },
    // the family, and one small face that somebody could not bear
    photo(b, g) {
      const m = paper((c, w, d) => {
          c.fillStyle = '#a89a78';
          c.fillRect(0, 0, w, d);
        }, 360, 264); // prettier-ignore
      g.add(sheet(m, 0.21, 0.154));
      g.userData.draw = () => {
        const i = X.fam?.c,
          c = m.image?.getContext?.('2d');
        if (!i || !c) return;
        g.userData.draw = null;
        c.drawImage(i, 0, 0, 360, 264);
        for (let k = 0; k < 46; k++) {
          const a = random() * 7,
            r = 8 + random() * 15;
          c.strokeStyle = k % 4 ? '#e9dfc6' : '#2a1c12';
          c.lineWidth = 0.8 + random() * 1.4;
          c.beginPath();
          c.moveTo(204 + cos(a) * r, 129 + sin(a) * r);
          c.lineTo(204 - cos(a + 0.4) * r, 129 - sin(a + 0.4) * r);
          c.stroke();
        }
        m.needsUpdate = true;
      };
    },
  };
  for (const i in IN) {
    const b = new Bench(),
      g = new THREE.Group(),
      q = B[i],
      w = q.b.size.w > 0.6 || q.kind === 'drawers';
    make[IN[i]](b, g);
    b.done(g);
    q.b.put(g);
    q.b.held.pop();
    q.b.inn.add(g); // drawn with the rest of what is in there
    g.visible = true;
    g.position.x -= w ? 0.15 : 0.1;
    g.position.z += 0.01;
    g.rotation.y = 0.35 - (i % 3) * 0.3;
    g.scale.setScalar(1.25);
    q.find = g;
  }

  /* what comes out. Built when it is needed, gone when it is out of sight */
  const body = {
    mouse(b) {
      ball(b, fur, 0, 0.02, 0, 0.018, 0.017, 0.034);
      ball(b, fur, 0, 0.02, 0.037, 0.011, 0.011, 0.018);
      for (const s of [-1, 1]) ball(b, fur, s * 0.011, 0.033, 0.03, 0.008, 0.009, 0.003);
      b.tube(ivory, [[0, 0.014, -0.03], [0.008, 0.006, -0.06], [-0.006, 0.006, -0.09], [0.006, 0.008, -0.115]], 0.0016, 14, 5); // prettier-ignore
    },
    roach(b) {
      ball(b, shell, 0, 0.005, 0, 0.0085, 0.004, 0.017);
      for (const s of [-1, 1]) {
        b.tube(shell, [[s * 0.002, 0.005, 0.015], [s * 0.01, 0.009, 0.028], [s * 0.016, 0.004, 0.04]], 0.0006, 6, 3); // prettier-ignore
        for (const z of [-0.008, 0, 0.008]) b.box(shell, 0.013, 0.001, 0.001, s * 0.011, 0.003, z, { r: 0, ry: s * z * 60 }); // prettier-ignore
      }
    },
    // flat on the wall, its head toward +z
    gecko(b) {
      ball(b, skin, 0, 0.007, 0, 0.012, 0.007, 0.03);
      ball(b, skin, 0, 0.007, 0.036, 0.011, 0.007, 0.014);
      b.tube(skin, [[0, 0.006, -0.025], [0.008, 0.005, -0.055], [-0.006, 0.004, -0.09]], 0.004, 14, 5);
      for (const s of [-1, 1])
        for (const z of [-0.018, 0.02]) b.box(skin, 0.03, 0.004, 0.005, s * 0.02, 0.004, z, { ry: s * z * 22 });
    },
    marble: (b) => ball(b, glass, 0, 0, 0, 0.013),
    top(b) {
      b.turn(red, [[0, -0.032], [0.006, -0.026], [0.024, 0], [0.026, 0.01], [0.012, 0.022], [0.005, 0.03], [0, 0.036]], 0, 0, 0, { k: 3, s: 18 }); // prettier-ignore
      b.ring(mats.brass, 0.0245, 0.002, 0, 0.002, 0, { s: 18, q: 5 });
    },
  };
  const run = [],
    build = (k) => {
      const g = new THREE.Group(),
        b = new Bench();
      if (k === 'moth')
        for (const s of [-1, 1]) {
          const w = new THREE.Mesh(new THREE.CircleGeometry(0.024, 7, s > 0 ? -1.2 : PI - 1.2, 2.4).rotateX(-PI / 2), wing); // prettier-ignore
          g.add(w);
        }
      else (body[k](b), b.done(g));
      root.add(g);
      return g;
    },
    // the longest free way along the wall, never straight at the dog
    way = (q, a0) => {
      let best = 0.3,
        w = q.a + PI / 2;
      for (const s of [-1, 1])
        for (const e of a0) {
          const a = q.a + s * e;
          let l = 0.2;
          while (l < 3.4 && X.clear(q.front, { x: q.front.x + sin(a) * l, z: q.front.z + cos(a) * l }, 0.05)) l += 0.2;
          if (l > best + 0.1) ((best = l), (w = a));
        }
      return { a: w, l: best };
    };
  function out(q, k) {
    const s = q.b.size,
      y0 = X.floorY(q.x),
      hi = min(s.h, max(0.12, q.b.slot.y)) + y0,
      f = q.f,
      [ox, oz] = [q.x + f[0] * (s.d / 2 + 0.03), q.z + f[1] * (s.d / 2 + 0.03)],
      sound = (n, o, x = ox, z = oz) => snd.at(n, { x, z, ...o });
    X.hear(q.front.x, q.front.z, 1.5);
    if (k === 'gecko') {
      const g = build(k),
        e = s.d / 2 + 0.012,
        x = q.x - f[0] * e,
        z = q.z - f[1] * e,
        side = random() < 0.5 ? -1 : 1;
      sound('claw_wood', { gain: 0.25, r: 2 });
      run.push({ g, f: (t) => {
          // up the wall in three short runs, and then it only watches
          const p = min(3, t * 1.5), c = Math.floor(p) + smooth(0, 0.45, p % 1), b = side * 0.13 * c; // prettier-ignore
          g.position.set(x + f[1] * b, y0 + s.h * 0.8 + 0.24 * c, z - f[0] * b);
          g.quaternion.setFromAxisAngle(new THREE.Vector3(0, 1, 0), q.a).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(PI / 2, PI, 0))); // prettier-ignore
          g.rotateY(-side * 0.45 + (p < 3 ? sin(t * 40) * 0.18 : 0));
          return false;
        } }); // prettier-ignore
      return;
    }
    if (k === 'moth') {
      for (let i = 0; i < 2; i++) {
        const g = build(k), a = random() * 7; // prettier-ignore
        run.push({ g, f: (t) => {
            t -= i * 0.25;
            const r = 0.1 + t * 0.12, w = a + t * 3.2 + sin(t * 7) * 0.5; // prettier-ignore
            g.position.set(ox + sin(w) * r + f[0] * t * 0.1, hi + max(0, t) * 0.42 + sin(t * 9) * 0.04, oz + cos(w) * r + f[1] * t * 0.1); // prettier-ignore
            g.rotation.y = w + 1.5;
            g.children.forEach((c, j) => (c.rotation.z = (j ? 1 : -1) * (0.2 + sin(t * 55) * 0.9)));
            g.visible = t > 0;
            return t > 4.5;
          } }); // prettier-ignore
      }
      return;
    }
    const n = k === 'roach' ? 6 : 1,
      still = /marble|top/.test(k);
    if (k === 'mouse') sound('claw_tatami', { gain: 0.6, r: 1.9 });
    for (let i = 0; i < n; i++) {
      const g = build(k),
        w = way(q, n > 1 ? [0.7 + random() * 1.1] : still ? [0.5, 0.9, 1.2] : [1, 1.3, 1.6]),
        sp = { mouse: 2.1, roach: 0.7 + random() * 0.6 }[k] || 0.9,
        L = still ? min(w.l - 0.12, 1.5) : w.l,
        R = { marble: 0.013, top: 0.022, }[k] || 0,
        lag = i * 0.05,
        T = L / sp;
      let hit = 0;
      run.push({ g, f: (t) => {
          t = max(0, t - lag);
          const fall = 0.12 + Math.sqrt((hi - y0) / 5), e = min(1, t / fall); // prettier-ignore
          let u = max(0, t - fall),
            l = min(L, u * sp),
            y = y0 + R + (hi - y0) * (1 - e * e);
          if (still) {
            const v = clamp(u / (T * 2)); // it slows down by itself
            l = L * (1 - (1 - v) ** 2);
            y += abs(sin(u * 11)) * 0.05 * exp(-u * 5);
          }
          if (still && u > 0 && !hit) {
            hit = 1;
            k === 'marble' ? snd.bounce(0.3, pan(q)) : sound('claw_wood', { gain: 0.35, r: 1.6 });
          }
          const x = mix(ox, q.front.x, e), z = mix(oz, q.front.z, e), wig = still ? 0 : sin(l * 14 + i * 2) * 0.035; // prettier-ignore
          g.position.set(x + sin(w.a) * l + cos(w.a) * wig, y, z + cos(w.a) * l - sin(w.a) * wig);
          g.rotation.set(0, w.a, 0);
          if (k === 'marble') g.rotation.x = l / R;
          else if (still) g.rotation.set(PI / 2, w.a + PI / 2, 0, 'YXZ'), g.rotateY(-l / R); // prettier-ignore
          if (!still && l < L) X.hear(g.position.x, g.position.z, 0.7);
          // into the crack it came for
          if (!still && l >= L) g.scale.multiplyScalar(0.8);
          return still ? false : g.scale.x < 0.1;
        } }); // prettier-ignore
    }
  }

  /* dust */
  const N = 44,
    P = new Float32Array(N * 3),
    U = [...Array(N)].map(() => [0, 0, 0]),
    geo = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(P, 3)),
    soft = paper((c, w) => {
      c.clearRect(0, 0, w, w);
      const g = c.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
      g.addColorStop(0, 'rgba(255,255,255,1)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = g;
      c.fillRect(0, 0, w, w);
    }, 32, 32), // prettier-ignore
    dustM = new THREE.PointsMaterial({ map: soft, color: 0x6b6254, size: 0.11, transparent: true, opacity: 0, depthWrite: false }), // prettier-ignore
    dust = new THREE.Points(geo, dustM);
  dust.frustumCulled = false;
  dust.visible = false;
  root.add(dust);
  let dT = 9,
    dK = 0;
  const puff = (q, k) => {
    const s = q.b.size,
      y = X.floorY(q.x) + min(s.h * 0.8, q.b.slot.y + 0.05);
    for (let i = 0; i < N; i++) {
      const a = (random() - 0.5) * s.w * 0.8,
        d = s.d * (0.1 + random() * 0.45);
      P.set([q.x + q.f[0] * d + q.f[1] * a, y + random() * 0.08, q.z + q.f[1] * d - q.f[0] * a], i * 3);
      U[i] = [q.f[0] * random() * 0.5 + (random() - 0.5) * 0.35, 0.1 + random() * 0.4, q.f[1] * random() * 0.5 + (random() - 0.5) * 0.35]; // prettier-ignore
    }
    dT = 0;
    dK = k;
    dust.visible = true;
  };

  /* what Shiro makes of it: 'sneeze', 'tilt' or 'low' */
  let R = null;
  const react = (k) => (R = { k, t: -0.35, w: 0 });
  function shiro(dt) {
    if (!R) return;
    if (st.cine || st.hid || D.v > 2.6) {
      D.tilt = D.up = 0;
      R = null;
      return;
    }
    // while his head is in the box nobody would see it
    if (R.t < 0 && st.hideDog && (R.w += dt) < 4) return;
    const a = R.t,
      t = (R.t += dt);
    if (t < 0) return;
    if (R.k === 'sneeze') {
      if (a < 0) snd.play('sniff', { g: 0.6, r: 1.35 });
      if (a < 0.5 && t >= 0.5) {
        snd.play('sniff', { g: 0.9, r: 2.1 });
        snd.play('breath_out', { g: 0.9, r: 2.3, d: 0.35, w: 0.04 });
        D.bark = 0.9;
        X.shake(0.12);
      }
      // the head goes back, then down hard, then he shakes it out of his ears
      D.up = t < 0.5 ? 0.5 * smooth(0, 0.48, t) : -0.6 * exp(-(t - 0.5) * 6);
      D.tilt = t > 0.85 ? sin((t - 0.85) * 38) * 0.4 * exp(-(t - 0.85) * 4.5) : 0;
      if (t > 0.85 && a <= 0.85) snd.play('claw_tatami', { g: 0.5, r: 1.8 });
    } else if (R.k === 'tilt') D.tilt = 0.32 * smooth(0, 0.2, t) * (1 - smooth(1.3, 1.6, t));
    else {
      if (a < 0) snd.whine();
      D.up = -0.45 * smooth(0, 0.5, t) * (1 - smooth(1.4, 1.8, t));
    }
    if (t > 1.9) {
      D.tilt = D.up = 0;
      R = null;
    }
  }

  let sag = 0,
    cur = null;
  return {
    clear() {
      run.splice(0).forEach((r) => r.g.removeFromParent());
      dust.visible = false;
      if (R) D.tilt = D.up = 0;
      R = cur = null;
      for (const q of B) q.ran = q.bang = q.back = 0;
    },
    // it has just come fully open. got: one of the six lies in it. bad: one of the great frights does
    opened(q, got, bad) {
      if (/creak|clack|slide/.test(q.b.sound)) q.bang = 0.001;
      puff(q, q.o.out ? 0.25 : 1);
      q.back = 0;
      if (got || bad) return;
      const find = IN[q.i],
        first = !q.ran;
      if (first && OUT[q.i]) out(q, OUT[q.i]);
      q.ran = 1;
      if (SAY[find]) {
        q.back = 3.4;
        react('low');
        if (!S.seen[find]) {
          S.seen[find] = 1;
          keep();
          X.say('', SAY[find], 3, true);
          snd.hush?.(0.6);
        }
        return;
      }
      q.back = find ? 2.2 : 1.1;
      react(/mouse|gecko|marble|top/.test(OUT[q.i]) ? 'tilt' : 'sneeze');
    },
    update(dt) {
      B[12].find.userData.draw?.();
      for (let i = run.length; i--; ) {
        const r = run[i];
        if (r.f((r.t = (r.t || 0) + dt))) (r.g.removeFromParent(), run.splice(i, 1));
      }
      if (dT < 2.6) {
        dT += dt;
        const e = exp(-dt * 1.5);
        for (let i = 0; i < N; i++)
          for (let j = 0; j < 3; j++) {
            P[i * 3 + j] += U[i][j] * dt;
            U[i][j] *= e;
          }
        geo.attributes.position.needsUpdate = true;
        dustM.opacity = 0.2 * dK * smooth(0, 0.15, dT) * (1 - smooth(0.5, 2.5, dT));
        dust.visible = dT < 2.6;
      }
      shiro(dt);
      if (st.cine || st.force) return;
      // the leaf or the lid meets its stop and comes back a little
      for (const q of B)
        if (q.bang) {
          q.bang += dt;
          q.b.open(1 - 0.07 * abs(sin(q.bang * 9)) * exp(-q.bang * 5));
          if (q.bang > 0.9) ((q.bang = 0), q.b.open(q.v));
        }
      // let go, and its own weight pulls it back
      const c = S.cur;
      if (c !== cur) ((cur = c), (sag = 0));
      if (c && !c.shown && c.v > 0.02 && !S.call && !c.o.who?.startsWith('h')) {
        const p = sag;
        sag = mix(sag, X.holding() ? 0 : 1, min(1, dt * (X.holding() ? 14 : 3)));
        if (abs(p - sag) > 1e-4) c.b.open(heft(c.v) * (1 - 0.22 * sag));
      }
    },
    give: (q) => puff(q, 0.35),
  };
}
