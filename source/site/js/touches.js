// Small things Shiro can nose, paw, push and pull on the way. The story never waits for them, they make no noise that Genzo
// hears, and most of them answer. Each entry: where it is, what the button says, and do(n): what happens the n-th time.
import * as THREE from 'three';
import { U } from './house.js';
import { solids, ring } from './solid.js';
import { Bench, mats, makeBox } from './containers.js';
import { things, ragBall } from './relics.js';
import { paper } from './textures.js';
import { makeTraces } from './x-d-house.js';
import { kitchen } from './x-d-kitchen.js';
import { clamp, mix, smooth } from './sdf.js';
const { sin, cos, PI, hypot, abs, min, max, random, exp } = Math,
  u = (x) => x + U,
  std = (color, roughness = 0.8, o = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...o });

export function makeTouches(h, { after, nights, pr, hn }) {
  const { X, st, D, house, snd } = h,
    L = [],
    run = []; // what still moves: f(t since it began) returns true when it is done
  const put = (o, x, y, z, ry = 0) => {
      (x < -80 ? house.up.root : house.root).add(o);
      o.position.set(x, y, z);
      o.rotation.y = ry;
      return o;
    },
    go = (f) => run.push({ t: 0, f }),
    solid = (x, z, w, d) => solids.push([x - w / 2, x + w / 2, z - d / 2, z + d / 2]),
    at = (n, x, z, gain = 1, o = {}) => snd.at(n, { x, z, gain, ...o }),
    say = (t) => X.hint(t),
    nose = () => {
      D.smell = max(D.smell, 0.9);
      snd.sniff();
    },
    paw = () => {
      D.bark = 0.4;
    },
    add = (o) => (L.push(Object.assign({ n: 0, cd: 0, r: 0.62, max: 99 }, o)), o),
    away = (o, d = 5) => hypot(o.x - D.x, o.z - D.z) > d;

  /* 1. a brass lota in the hallway: it rolls off. A little later it is heard rolling again, and comes back */
  {
    const g = put(things.lota(mats.brass, 1.05), -1.25, 0.07, 0.5),
      q = { x: -1.25, z: 0.5, a: 0 };
    g.rotation.set(0, 0, PI / 2 - 0.25);
    const roll = (dx, sec, then) => {
      const x0 = q.x;
      at('pot', q.x, q.z, 0.5, { r: 1.7 });
      go((t) => {
        const k = 1 - (1 - clamp(t / sec)) ** 2;
        q.x = x0 + dx * k;
        q.a += (dx * (1 - clamp(t / sec)) * h.dt * 2) / sec / 0.075;
        g.position.set(q.x, 0.075, q.z);
        g.rotation.set(-q.a * 0.2, q.a > 0 ? 0.2 : -0.2, PI / 2 - q.a, 'YXZ');
        if (random() < h.dt * 5 * (1 - k)) at('knife_ting', q.x, q.z, 0.12, { r: 0.7 });
        if (t >= sec) then?.();
        return t >= sec;
      });
    };
    add({
      w: 'house',
      at: q,
      label: 'Paw the brass pot',
      do(n) {
        paw();
        roll(q.x > -3 ? -2.4 : 1.8, 2.2, () => {
          if (n === 1 && st.amb) after(5, () => roll(2.0, 3.4, () => say('It rolled back.')));
        });
      },
    });
  }

  /* 2. his own old ball in the bedroom: it goes under the charpai, and is given back */
  {
    const g = put(ragBall(0.05), -1.5, 0.05, -2.35),
      q = { x: -1.5, z: -2.35 },
      A = [-1.5, -2.35],
      B = [-3.75, -3.3],
      roll = (a, b, sec) =>
        go((t) => {
          const k = 1 - (1 - clamp(t / sec)) ** 2;
          q.x = mix(a[0], b[0], k);
          q.z = mix(a[1], b[1], k);
          g.position.set(q.x, 0.05, q.z);
          g.rotation.x = (1 - k) * 14;
          g.rotation.z = (1 - k) * 9;
          return t >= sec;
        });
    let gone = 0;
    add({
      w: 'house',
      at: q,
      label: 'Push your ball',
      ok: () => !gone,
      do(n) {
        paw();
        gone = 1;
        snd.bounce(0.3, 0);
        roll(A, B, 1.3);
        after(1.3, () => snd.bounce(0.2, -0.2));
        if (n === 1) say('Under the bed.');
        after(n === 1 ? 5 : 3, () => {
          if (st.hid || st.cine) return (gone = 0);
          at('breath_nose', B[0], B[1], 0.7);
          after(0.9, () => {
            roll(B, A, 1.9);
            snd.bounce(0.25, -0.2);
            after(1.9, () => (gone = 0));
            if (n === 1) say('Somebody pushed it back.');
          });
        });
      },
      reset() {
        gone = 0;
        g.position.set((q.x = A[0]), 0.05, (q.z = A[1]));
      },
    });
  }

  /* 3. boots at the door to the courtyard. They are wet, and later they are not there */
  {
    const b = new Bench(),
      m = std(0x120e0b, 0.32),
      sole = std(0x070605, 0.9);
    for (const s of [-1, 1]) {
      const x = s * 0.085 + (s > 0 ? 0.02 : 0),
        z = s * 0.018;
      b.turn(m, [[0.05, 0.03], [0.056, 0.08], [0.05, 0.13], [0.058, 0.2], [0.062, 0.3], [0.067, 0.34], [0.058, 0.342], [0.05, 0.28], [0.045, 0.06]], x, 0, z, { k: 3, s: 24, f: (p) => { for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) * 1.18 + 0.012 * sin(p.getY(i) * 26 + s)); } }); // prettier-ignore
      const f = new THREE.SphereGeometry(1, 26, 18),
        p = f.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const y = p.getY(i),
          v = p.getZ(i);
        p.setXYZ(i, p.getX(i) * (0.052 - 0.008 * v), max(-0.6, y) * (0.052 - 0.012 * v), v * 0.13 + 0.055);
      }
      f.computeVertexNormals();
      b.add(f, m, x, 0.046, z, 0, s * 0.12, 0);
      b.box(sole, 0.092, 0.016, 0.27, x, 0.012, z + 0.055, { ry: s * 0.12, r: 0.005 });
    }
    const g = put(b.done(), 3.15, 0, 4.2, -2.2),
      wet = new THREE.Mesh(
        new THREE.CircleGeometry(0.3, 40),
        std(0x050505, 0.05, { transparent: true, opacity: 0.55, depthWrite: false }),
      );
    {
      const p = wet.geometry.attributes.position;
      for (let i = 1; i < p.count; i++) {
        const k = 0.8 + 0.16 * sin(i * 0.5) + 0.12 * sin(i * 1.13 + 2);
        p.setXY(i, p.getX(i) * k, p.getY(i) * k);
      }
      wet.rotation.x = -PI / 2;
      wet.position.y = 0.009;
      g.add(wet);
    }
    let left = 0;
    const o = { x: 3.15, z: 4.2 };
    add({
      w: 'house',
      at: o,
      label: () => (left > 1 ? 'Smell the wet floor' : 'Smell the boots'),
      r: 0.8,
      do(n) {
        nose();
        if (left < 2) {
          say(n === 1 ? 'Rain, iron, old blood. The boots are still warm.' : 'Still warm.');
          left = 1;
        } else {
          say('He has put them on.');
          at('boot_wood', D.x - sin(h.C.yaw) * 4, D.z - cos(h.C.yaw) * 4, 0.9);
        }
      },
      tick() {
        g.visible = st.amb || left > 0;
        if (left === 1 && away(o, 6)) {
          left = 2;
          g.children.forEach((c) => (c.visible = c === wet));
        }
      },
      reset() {
        left = 0;
        g.children.forEach((c) => (c.visible = true));
      },
    });
  }

  /* 4. a tin of biscuits in the kitchen */
  {
    const g = new THREE.Group(),
      b = new Bench(),
      l = new Bench(),
      lid = new THREE.Group();
    b.turn(mats.tinRed, [[0, 0.002], [0.085, 0.002], [0.085, 0.15], [0.08, 0.15], [0.08, 0.006], [0, 0.006]], 0, 0, 0, { k: 0, s: 34 }); // prettier-ignore
    l.turn(mats.tinRed, [[0, 0.016], [0.08, 0.016], [0.088, 0.012], [0.088, -0.014], [0.086, -0.014]], 0, 0, 0, { k: 0, s: 34 }); // prettier-ignore
    b.done(g);
    l.done(lid);
    lid.position.y = 0.15;
    g.add(lid);
    const crumb = new Bench(),
      m = std(0x9a6a34, 0.9);
    for (let i = 0; i < 16; i++)
      crumb.add(
        new THREE.CylinderGeometry(i < 4 ? 0.024 : 0.005, i < 4 ? 0.024 : 0.006, 0.006, i < 4 ? 16 : 5),
        m,
        0.14 + random() * 0.2,
        0.004 + (i < 4 ? i * 0.001 : 0),
        (random() - 0.5) * 0.24,
        i < 4 ? 0.08 : 0,
        random() * 3,
        0,
      );
    const cr = crumb.done();
    cr.visible = false;
    put(g, 3.5, 0, -1.55, 0.4);
    put(cr, 3.5, 0, -1.55, 0.4);
    solids.push(ring(3.5, -1.55, 0.12));
    add({
      w: 'house',
      at: { x: 3.55, z: -1.6 },
      label: (n) => (n ? 'Lick up the crumbs' : 'Knock over the tin'),
      max: 2,
      do(n) {
        if (n === 1) {
          paw();
          at('pot', 3.5, -1.55, 0.9, { r: 1.25 });
          go((t) => {
            const k = clamp(t / 0.35);
            g.rotation.set(0, 0.4, -k * k * 1.5, 'YXZ');
            g.position.y = 0.08 * k;
            lid.position.set(0.1 * k * 0 - 0, 0.15 + min(t, 0.9) * 0.32, 0);
            lid.rotation.x = t * 5 * (1 - clamp((t - 0.7) / 0.6));
            if (t > 0.35) cr.visible = true;
            return t > 1.2;
          });
        } else {
          snd.eat();
          cr.visible = false;
          D.nose = min(100, D.nose + 20);
          say('Biscuit crumbs. Your nose clears a little.');
        }
      },
      reset() {
        g.rotation.set(0, 0.4, 0);
        g.position.y = 0;
        lid.position.set(0, 0.15, 0);
        lid.rotation.x = 0;
        cr.visible = false;
      },
    });
  }

  kitchen(h, { add, put, at, say, nose });

  /* 5. the valve radio on its trunk: no power in the village, and it plays */
  {
    const T = makeBox('trunk', { seed: 44, bare: true }),
      s = 0.8,
      y = T.size.h * s;
    T.g.scale.setScalar(s);
    put(T.g, -0.55, 0, 4.36, PI);
    solid(-0.55, 4.36, T.size.w * s, T.size.d * s);
    const b = new Bench();
    b.box(mats.woodDark, 0.44, 0.26, 0.2, 0, 0.14, 0, { r: 0.016 });
    b.box(mats.jute, 0.235, 0.17, 0.006, -0.075, 0.155, 0.1, { r: 0 });
    for (let i = 0; i < 6; i++) b.box(mats.brass, 0.235, 0.004, 0.006, -0.075, 0.082 + i * 0.029, 0.104);
    for (const k of [0, 1]) {
      b.cyl(mats.brass, 0.021, 0.024, 0.02, 0.13, 0.075 + k * 0.058, 0.106, { rx: PI / 2, s: 22 });
      b.cyl(mats.dark, 0.014, 0.014, 0.006, 0.13, 0.075 + k * 0.058, 0.118, { rx: PI / 2, s: 18 });
    }
    b.tube(mats.iron, [[0.19, 0.26, -0.05], [0.2, 0.36, -0.07], [0.17, 0.52, -0.09]], 0.0022, 12, 5); // prettier-ignore
    const g = put(b.done(), -0.55, y, 4.34, PI),
      dial = new THREE.Mesh(
        new THREE.PlaneGeometry(0.1, 0.055),
        std(0x2a2212, 0.3, {
          emissive: 0xffa040,
          emissiveIntensity: 0,
          emissiveMap: paper(
            (c, w, q) => {
              c.fillStyle = '#c87a28';
              c.fillRect(0, 0, w, q);
              c.fillStyle = '#1b0d04';
              for (let i = 0; i < 30; i++) c.fillRect(8 + i * 8, i % 5 ? 40 : 28, 2, i % 5 ? 18 : 30);
              c.font = '22px serif';
              for (const [i, t] of [...'५६७८९'].entries()) c.fillText(t, 14 + i * 48, 96);
              c.fillRect(150, 10, 4, 100);
            },
            256,
            128,
          ),
        }),
      );
    dial.position.set(0.13, 0.215, 0.1015);
    g.add(dial);
    let on = 0,
      lp = null,
      seen = 0;
    const O = { x: -0.55, z: 3.85 },
      set = (v) => {
        on = v;
        lp?.stop?.(0.25);
        lp = v ? at('phone_static', O.x, 4.3, 0.55, { loop: true }) : null;
        at('latch', O.x, 4.3, 0.4, { r: 1.5 });
      };
    add({
      w: 'house',
      at: O,
      label: () => (on ? 'Turn the radio off' : 'Turn the radio on'),
      r: 0.75,
      do(n) {
        paw();
        set(!on);
        if (on && n === 1) {
          after(2.2, () => on && at('child_hum', O.x, 4.3, 0.7));
          after(5.5, () => {
            if (!on) return;
            at('hum_mouth', O.x, 4.3, 0.9, { r: 0.75 });
            say('It hums his song. The power has been out for hours.');
          });
        }
        if (!on && !seen && st.amb) seen = 1;
      },
      tick(dt) {
        dial.material.emissiveIntensity = mix(
          dial.material.emissiveIntensity,
          on ? 0.9 + 0.35 * sin(h.T * 23) * sin(h.T * 3.1) : 0,
          min(1, dt * 5),
        );
        // it switches itself on once more, for an empty room
        if (seen === 1 && away(O, 5.5) && !st.cine && pr.s === 'away') {
          seen = 2;
          after(4, () => !on && set(1));
          after(12, () => on && set(0));
        }
        if (on && X.worldName() !== 'house' && lp) set(0);
      },
      reset() {
        if (on) set(0);
        seen = 0;
      },
    });
  }

  /* 6. water in the living room corner */
  {
    const M = makeBox('matka', { seed: 12, water: true }),
      g = put(M.g, -5.55, 0, 4.2, 0.5);
    g.traverse((o) => (o.castShadow = true));
    solids.push(ring(-5.55, 4.2, 0.2));
    add({
      w: 'house',
      at: { x: -5.3, z: 3.95 },
      label: 'Drink from the matka',
      r: 0.7,
      do(n) {
        M.open(1);
        snd.drip();
        for (const t of [0.25, 0.5, 0.8]) after(t, () => snd.drip());
        D.nose = min(100, D.nose + 4);
        if (n === 1) say('Cold water. It tastes of clay.');
        if (n === 2) {
          snd.hush(1.2);
          after(1.3, () => {
            at('choke', -5.55, 4.2, 0.5, { r: 0.7 });
            say('Something in the water breathes out.');
          });
        }
        after(2.6, () => M.open(0));
      },
    });
  }

  /* 7. a rug in the shelf room, and what is under it */
  {
    const w = 0.92,
      d = 0.6,
      G = new THREE.PlaneGeometry(w, d, 30, 12).rotateX(-PI / 2),
      P0 = G.attributes.position.array.slice(),
      map = paper(
        (c, W, H) => {
          for (let i = 0; i < 24; i++) {
            c.fillStyle = ['#4e1f1a', '#20283a', '#8c7a58', '#5d3a1c', '#20283a', '#4e1f1a'][i % 6];
            c.fillRect(0, (i * H) / 24, W, H / 24 + 1);
          }
          for (let i = 0; i < 5000; i++) {
            c.fillStyle = `rgba(${random() < 0.5 ? '0,0,0' : '190,170,130'},.13)`;
            c.fillRect(random() * W, random() * H, 5, 1);
          }
        },
        256,
        256,
      ),
      rug = put(new THREE.Mesh(G, std(0xffffff, 1, { map, side: 2 })), -0.35, 0.012, -4.15, 0.12),
      marks = put(
        new THREE.Mesh(
          new THREE.PlaneGeometry(0.6, 0.42).rotateX(-PI / 2),
          std(0xffffff, 1, {
            transparent: true,
            depthWrite: false,
            polygonOffset: true,
            polygonOffsetFactor: -3,
            map: paper(
              (c, W, H) => {
                c.clearRect(0, 0, W, H);
                c.lineCap = 'round';
                const q = c.createRadialGradient(W * 0.6, H * 0.5, 6, W * 0.6, H * 0.5, H * 0.46);
                q.addColorStop(0, 'rgba(38,6,4,.85)');
                q.addColorStop(0.7, 'rgba(38,8,5,.5)');
                q.addColorStop(1, 'rgba(38,8,5,0)');
                c.fillStyle = q;
                c.fillRect(0, 0, W, H);
                for (let k = 0; k < 3; k++)
                  for (let i = 0; i < 4; i++) {
                    c.strokeStyle = i % 2 ? 'rgba(12,8,6,.95)' : 'rgba(24,14,9,.9)';
                    c.lineWidth = 5 - i * 0.6;
                    const y = H * (0.22 + k * 0.24) + i * 13;
                    c.beginPath();
                    c.moveTo(W * (0.12 + k * 0.05), y);
                    c.quadraticCurveTo(W * 0.5, y + 16 - k * 14, W * (0.82 + i * 0.03), y - 6 + k * 10);
                    c.stroke();
                  }
              },
              384,
              256,
            ),
          }),
        ),
        -0.35,
        0.01,
        -4.15,
        0.12,
      );
    rug.receiveShadow = true;
    let k = 0,
      open = 0;
    const O = { x: -0.35, z: -3.85 };
    add({
      w: 'house',
      at: O,
      label: () => (open ? 'Smell the scratches' : 'Pull the rug'),
      do(n) {
        if (!open) {
          paw();
          open = 1;
          at('claw_tatami', O.x, O.z, 1.2, { r: 0.6 });
          say('Deep scratches in the floor. A dog held on here.');
        } else {
          nose();
          snd.little();
          say('Yuki.');
        }
      },
      tick(dt) {
        // when nobody looks, it lies flat again
        if (open && away(O, 6)) open = 0;
        if (abs(k - open) < 0.002) return;
        k = mix(k, open, min(1, dt * 3.4));
        const p = G.attributes.position;
        for (let i = 0; i < p.count; i++) {
          const x = P0[i * 3],
            z = P0[i * 3 + 2],
            e = -w / 2 + k * w * 0.74, // it rolls up from the left
            q = e - x;
          if (q <= 0) p.setXYZ(i, x, 0, z);
          else {
            const R = 0.045 + 0.02 * k,
              a = min(q / R, 7.5);
            p.setXYZ(i, e + sin(a) * (R - a * 0.003), R - cos(a) * (R - a * 0.003), z + 0.02 * k);
          }
        }
        p.needsUpdate = true;
        G.computeVertexNormals();
      },
    });
  }

  /* 8. a small brass bell in the shelf room. The one upstairs answers */
  {
    const b = new Bench();
    b.turn(mats.brass, [[0, 0.075], [0.012, 0.074], [0.022, 0.062], [0.026, 0.035], [0.036, 0.004], [0.038, 0], [0.034, 0], [0.022, 0.034], [0, 0.064]], 0, 0, 0, { k: 3, s: 30 }); // prettier-ignore
    b.turn(mats.brass, [[0.005, 0.074], [0.008, 0.09], [0.005, 0.105], [0.01, 0.125], [0.005, 0.145], [0, 0.148]], 0, 0, 0, { k: 3, s: 18 }); // prettier-ignore
    solids.push(ring(2.05, -4.55, 0.06));
    const g = put(b.done(), 2.05, 0, -4.55);
    add({
      w: 'house',
      at: { x: 2.0, z: -4.3 },
      label: 'Nose the bell',
      do(n) {
        D.bark = 0.15;
        at('bell_small', 2.05, -4.5, 0.8, { r: 1.15 });
        go((t) => {
          g.rotation.z = sin(t * 26) * 0.2 * exp(-t * 4);
          return t > 1.3;
        });
        if (n < 3 && st.amb)
          after(3.4, () => {
            at('bell_small', 2.4, -3.2, 0.34, { r: 1.02 });
            if (n === 1) after(0.8, () => say('Another bell, upstairs.'));
          });
      },
    });
  }

  /* 9. the wall at the end of the hall upstairs: somebody is on the other side */
  add({
    w: 'up',
    at: { x: u(6.6), z: 0.35 },
    label: 'Scratch the wall',
    r: 0.7,
    do(n) {
      paw();
      at('claw_wood', u(6.9), 0.35, 1.2);
      after(0.25, () => at('claw_wood', u(6.9), 0.35, 1.2));
      if (n > 3) return;
      snd.hush(2);
      after(2.3, () => at('claw_wood', u(7.3), 0.35, 0.8, { r: 0.72 }));
      after(2.6, () => {
        at('claw_wood', u(7.3), 0.35, 0.8, { r: 0.68 });
        if (n === 1) say('Something scratches back.');
        if (n === 3) {
          after(1.2, () => {
            snd.knockDoor(0.2);
            X.shake(0.3);
          });
        }
      });
    },
  });

  /* 10. a cradle in the store room. It rocks, and then it is held */
  {
    const b = new Bench(),
      f = new Bench(),
      w = mats.woodDark,
      g = new THREE.Group(),
      c = new THREE.Group();
    for (const s of [-1, 1]) {
      f.box(w, 0.045, 0.78, 0.05, s * 0.43, 0.39, 0, { r: 0.008 });
      f.box(w, 0.05, 0.045, 0.5, s * 0.43, 0.025, 0, { r: 0.012 });
      b.box(w, 0.025, 0.3, 0.36, s * 0.35, -0.38, 0, { r: 0.006 });
      b.box(w, 0.7, 0.03, 0.03, 0, -0.24, s * 0.18, { r: 0.008 });
      b.box(w, 0.7, 0.03, 0.03, 0, -0.5, s * 0.15, { r: 0.008 });
      for (let i = 0; i < 9; i++)
        b.turn(w, [[0.006, 0], [0.011, 0.06], [0.006, 0.12], [0.011, 0.19], [0.006, 0.25]], -0.29 + i * 0.0725, -0.495, s * 0.165, { k: 2, s: 9 }); // prettier-ignore
      b.tube(
        mats.iron,
        [
          [s * 0.35, -0.23, 0],
          [s * 0.38, -0.1, 0],
          [s * 0.4, 0, 0],
        ],
        0.006,
        10,
        6,
      );
    }
    f.box(w, 0.9, 0.04, 0.04, 0, 0.76, 0, { r: 0.01 });
    b.box(w, 0.7, 0.02, 0.32, 0, -0.51, 0, { r: 0.004 });
    // an old quilt, and the hollow of a small head
    const q = new THREE.PlaneGeometry(0.66, 0.3, 30, 16).rotateX(-PI / 2),
      p = q.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        z = p.getZ(i);
      p.setY(i, 0.05 + 0.012 * sin(x * 30 + sin(z * 20) * 2) - 0.045 * exp(-((x - 0.2) ** 2 + z * z) / 0.006) - 0.2 * max(0, abs(z) - 0.12)); // prettier-ignore
    }
    q.computeVertexNormals();
    b.add(q, mats.cloth(0), 0, -0.5, 0);
    f.done(g);
    b.done(c);
    c.position.y = 0.74;
    g.add(c);
    const x = u(-3.35),
      z = 2.75;
    put(g, x, 0, z, 0.5);
    solids.push(ring(x - 0.26 * cos(0.5), z + 0.26 * sin(0.5), 0.17, x + 0.26 * cos(0.5), z - 0.26 * sin(0.5)));
    let A = 0,
      ph = 0,
      hold = 0;
    add({
      w: 'up',
      at: { x, z },
      label: 'Push the cradle',
      r: 1.0,
      do(n) {
        paw();
        A = 0.34;
        ph = 0;
        hold = n;
        snd.creak(0);
        if (n === 2)
          after(3.1, () => {
            // in the middle of a swing
            snd.brace(1.6);
            hold = -1;
            after(1.7, () => {
              at('child_hum', x, z, 0.8);
              say('It stopped. Nobody is holding it.');
            });
          });
      },
      tick(dt) {
        if (A < 0.004 || hold < 0) return;
        ph += dt * 2.6;
        A *= exp(-dt * 0.16);
        c.rotation.x = sin(ph) * A;
        if (sin(ph) * sin(ph - dt * 2.6) < 0 && A > 0.05) at('floor_creak', x, z, A * 1.3, { r: 1.3 });
      },
      reset() {
        A = hold = c.rotation.x = 0;
      },
    });
  }

  /* 11. the puppets: one string is pulled, and the others look who did it */
  {
    let t = -1;
    const O = { x: u(-3.3), z: -3.25 };
    add({
      w: 'up',
      at: O,
      label: 'Tug the string',
      r: 0.75,
      do(n) {
        paw();
        t = 0;
        house.up.dolls.forEach((q) => (q.r0 = q.head.rotation.y));
        for (let i = 0; i < 5; i++)
          after(i * 0.09, () => at('bamboo_knock', O.x - i * 0.4, -4, 0.35, { r: 2 }));
        after(1.7, () => {
          snd.crack();
          if (n === 1) say('All of them look at you.');
        });
        if (n > 1) after(3.4, () => at('child_laugh', u(-5.6), -4.4, 0.5));
      },
      tick(dt) {
        if (t < 0 || st.dollLook) return (t = st.dollLook ? -1 : t);
        t += dt;
        const front = house.up.dolls[4];
        house.up.dolls.forEach((q, i) => {
          if (q === front) q.g.rotation.z = sin(t * 9) * 0.22 * exp(-t * 1.1);
          const a = Math.atan2(D.x - q.g.position.x, D.z - q.g.position.z) - q.g.rotation.y;
          if (t > 1.6) q.head.rotation.y = mix(q.head.rotation.y, t < 14 ? clamp(a, -1.3, 1.3) : q.r0, min(1, dt * (t < 2.4 ? 20 : 3)));
        }); // prettier-ignore
        if (t > 17) t = -1;
      },
      reset() {
        t = -1;
      },
    });
  }

  /* 12. the mirror in Dadi's room: breath on the glass, from the other side */
  {
    const m = new THREE.MeshBasicMaterial({
        transparent: true,
        opacity: 0,
        depthWrite: false,
        map: paper(
          (c, W, H) => {
            c.clearRect(0, 0, W, H);
            const q = c.createRadialGradient(W / 2, H * 0.42, 4, W / 2, H * 0.42, W * 0.42);
            q.addColorStop(0, 'rgba(120,132,144,.62)');
            q.addColorStop(0.6, 'rgba(110,122,134,.34)');
            q.addColorStop(1, 'rgba(110,122,134,0)');
            c.fillStyle = q;
            c.fillRect(0, 0, W, H);
            // a small hand has been laid into it
            c.globalCompositeOperation = 'destination-out';
            c.filter = 'blur(2px)';
            c.fillStyle = 'rgba(0,0,0,.85)';
            const E = (x, y, a, b, r) => {
              c.beginPath();
              c.ellipse(x, y, a, b, r, 0, 7);
              c.fill();
            };
            const X0 = W * 0.52,
              Y0 = H * 0.5;
            E(X0, Y0, 19, 21, 0);
            E(X0 - 17, Y0 - 30, 5.5, 16, -0.28);
            E(X0 - 5, Y0 - 37, 5.5, 18, -0.07);
            E(X0 + 8, Y0 - 36, 5.5, 17, 0.1);
            E(X0 + 19, Y0 - 27, 5, 14, 0.32);
            E(X0 - 27, Y0 - 3, 6, 15, -0.95);
          },
          256,
          340,
        ),
      }),
      g = put(new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.56), m), u(-1.2), 0.98, -4.768);
    let t = -1;
    add({
      w: 'up',
      at: { x: u(-1.2), z: -4.1 },
      label: 'Look into the mirror',
      r: 0.7,
      do() {
        t = 0;
        snd.hush(1.5);
        after(1.5, () => at('breath_out', u(-1.2), -4.9, 0.8, { r: 0.9 }));
        after(3.2, () => say('The breath is on the inside of the glass.'));
      },
      tick(dt) {
        if (t < 0) return;
        t += dt;
        m.opacity = smooth(1.5, 2.6, t) * (1 - smooth(6, 10, t));
        g.visible = m.opacity > 0.01;
        if (t > 10) t = -1;
      },
      reset() {
        t = -1;
        m.opacity = 0;
      },
    });
  }

  /* 13. the tank of black water */
  {
    let t = -1;
    add({
      w: 'up',
      at: { x: u(4.85), z: -3.35 },
      label: 'Look into the water',
      r: 0.75,
      do(n) {
        snd.drip();
        if (n === 1) say('Black water. It moves, and there is no wind.');
        if (n === 2) {
          snd.brace(1.4);
          after(1.4, () => {
            t = 0;
            at('flesh_wet', u(5.5), -4, 0.9, { r: 0.8 });
          });
        }
        if (n > 2) say('Still now.');
      },
      tick(dt) {
        if (t < 0) return;
        t += dt;
        const k = smooth(0, 0.35, t) * (1 - smooth(1.6, 3.2, t)),
          H = nights().hands[5];
        // four fingers over the edge, and slowly back
        nights().reach(H, [u(5.5), 0.31 * k - 0.35, -3.98], [u(5.08), 0.46 * k + 0.28, -3.72], 0.2);
        if (t > 3.3 || st.cine) {
          H.visible = false;
          t = -1;
          snd.drip();
        }
      },
      reset() {
        t = -1;
      },
    });
  }

  /* 14. a lantern in Hana's old room: it lights at the touch of a nose, and somebody blows it out */
  {
    solids.push(ring(u(-1.05), 1.5, 0.1));
    const g = put(things.lamp(), u(-1.05), 0, 1.5, 0.4),
      f = new THREE.Mesh(
        new THREE.SphereGeometry(0.012, 10, 10),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 2.4, 0.6) }),
      ),
      glass = g.children.find((o) => o.material.transparent);
    glass.material = glass.material.clone();
    glass.material.emissive = new THREE.Color(0xff8a2a);
    glass.material.emissiveIntensity = 0;
    f.position.y = 0.115;
    f.visible = false;
    g.add(f);
    let t = -1;
    add({
      w: 'up',
      at: { x: u(-1.0), z: 1.6 },
      label: 'Nose the lantern',
      do(n) {
        snd.match();
        t = 0;
        if (n === 1) after(4.1, () => say('Somebody blew it out.'));
      },
      tick(dt) {
        if (t < 0) return;
        t += dt;
        const on = t > 0.4 && t < 3.2;
        f.visible = on;
        f.scale.set(1, 2.2 + sin(t * 17) * 0.3 - smooth(2.9, 3.2, t) * 1.6, 1);
        glass.material.emissiveIntensity = on ? 0.4 + 0.08 * sin(t * 13) : 0;
        if (t > 3 && t - dt <= 3) at('breath_out', u(-0.7), 1.9, 1, { r: 0.85 });
        if (t > 3.2) t = -1;
      },
      reset() {
        t = -1;
        f.visible = false;
        glass.material.emissiveIntensity = 0;
      },
    });
  }

  /* 15. a toy cart in the living room: it rolls by itself for a little too long */
  {
    const b = new Bench(),
      g = new THREE.Group(),
      W = [];
    b.box(mats.wood, 0.2, 0.022, 0.12, 0, 0.062, 0, { r: 0.005 });
    // a wooden horse, worn by hands
    b.box(mats.wood, 0.12, 0.05, 0.045, 0, 0.135, 0, { r: 0.018 });
    for (const x of [-0.045, 0.045])
      for (const z of [-0.014, 0.014]) b.cyl(mats.wood, 0.008, 0.0065, 0.055, x, 0.095, z, { s: 9 });
    b.box(mats.wood, 0.036, 0.075, 0.032, 0.062, 0.175, 0, { rz: -0.45, r: 0.011 });
    b.box(mats.wood, 0.062, 0.03, 0.028, 0.095, 0.203, 0, { rz: -0.35, r: 0.01 });
    b.ring(mats.thread, 0.021, 0.004, 0.06, 0.168, 0, { rx: PI / 2, rz: 0, s: 18, q: 6 });
    b.tube(mats.jute, [[0.1, 0.06, 0], [0.16, 0.02, 0.02], [0.24, 0.004, -0.02], [0.31, 0.004, 0.03]], 0.003, 16, 5); // prettier-ignore
    b.done(g);
    for (const x of [-0.065, 0.065])
      for (const z of [-0.07, 0.07]) {
        const q = new Bench();
        q.cyl(mats.woodDark, 0.036, 0.036, 0.014, 0, 0, 0, { rx: PI / 2, s: 20 });
        q.box(mats.wood, 0.058, 0.008, 0.017, 0, 0, 0, { r: 0 });
        const o = q.done();
        o.position.set(x, 0.036, z);
        g.add(o);
        W.push(o);
      }
    const O = { x: -1.6, z: 3.55 };
    put(g, O.x, 0, O.z, 0);
    solids.push(ring(O.x - 0.05, O.z, 0.05, O.x + 0.05, O.z));
    const pull = (dx, sec) => {
      const x0 = O.x;
      at('metal_groan', O.x, O.z, 0.16, { r: 2.6, d: 1.2 });
      go((t) => {
        const k = smooth(0, sec, t);
        W.forEach((o) => (o.rotation.z = -((x0 + dx * k) / 0.036)));
        O.x = x0 + dx * k;
        g.position.x = O.x;
        if (random() < dtt * 3) at('floor_creak', O.x, O.z, 0.25, { r: 2.2 });
        return t >= sec;
      });
    };
    let dtt = 0.016;
    add({
      w: 'house',
      at: O,
      label: 'Pull the toy horse',
      do(n) {
        paw();
        pull(O.x < -1.9 ? 1.1 : -1.1, 1.6);
        if (n === 2 && st.amb)
          after(3.2, () => {
            pull(O.x < -1.9 ? 0.8 : -0.8, 3.4);
            after(1.6, () => at('child_laugh', O.x, O.z + 1, 0.45, { r: 1.05 }));
            after(3, () => say('It is still rolling.'));
          });
      },
      tick(dt) {
        dtt = dt;
      },
    });
  }

  const traces = makeTraces(h);
  return {
    list: L,
    reset() {
      run.length = 0;
      for (const q of L) {
        q.n = q.cd = 0;
        q.reset?.();
      }
    },
    update(dt) {
      st.small = false;
      traces(dt);
      for (let i = run.length; i--;) if (run[i].f((run[i].t += dt))) run.splice(i, 1);
      const w = X.worldName();
      let best = null,
        bd = 9;
      for (const q of L) {
        q.tick?.(dt);
        q.cd -= dt;
        if (q.w !== w || q.cd > 0 || q.n >= q.max || (q.ok && !q.ok())) continue;
        const d = hypot(q.at.x - D.x, q.at.z - D.z);
        if (d < q.r && d < bd) {
          bd = d;
          best = q;
        }
      }
      // everything else is more important than this
      if (!best || st.cine || st.hid || st.label || st.act || st.root || hn.on || st.ch || pr.s !== 'away')
        return;
      st.small = true;
      st.label = typeof best.label === 'function' ? best.label(best.n) : best.label;
      st.act = () => {
        best.cd = 1.6;
        best.do(++best.n);
      };
    },
  };
}
