// Every way he can take hold of Shiro in chapter 3 and in the house that will not end. Each one is its own short nightmare:
// another place for the camera, another light, another sound, another thing he does. h.night(name) plays one,
// h.nightmare([names]) plays the first one of the list that this player has not seen yet.
import * as THREE from 'three';
import { makeArm } from './real.js';
import { clamp, mix, smooth } from './sdf.js';
const { sin, cos, atan2, hypot, PI, max, min, abs, random } = Math;
const V = (...a) => new THREE.Vector3(...a);

export function makeNights(h, A) {
  const { X, st, D, C, man, H2, snd, house, begin, end, show, cut, wait } = h,
    canvas = document.getElementById('c'),
    seen = {};
  /* ---------- eyelids: two black halves over the picture, upright (a gap in a door) or lying (a gap under a beam) ---------- */
  const lidE = [0, 1].map(() => {
    const e = document.createElement('div');
    e.style.cssText =
      'position:fixed;background:#000;pointer-events:none;display:none;box-shadow:0 0 3vmin 2vmin #000';
    canvas.after(e);
    return e;
  });
  // open 0..1 is the part of the picture that is left, at is where its middle is
  const lids = (way, open = 1, at = 0.5) =>
    lidE.forEach((e, i) => {
      e.style.display = way ? 'block' : 'none';
      if (!way) return;
      const p = max(0, (i ? 1 - at - open / 2 : at - open / 2) * 100);
      Object.assign(e.style, { inset: 'auto', left: '', right: '', top: '', bottom: '' });
      if (way === 'v')
        Object.assign(e.style, { top: '-5%', bottom: '-5%', width: p + '%', [i ? 'right' : 'left']: 0 });
      else
        Object.assign(e.style, {
          left: '-5%',
          right: '-5%',
          height: p + '%',
          width: '',
          [i ? 'bottom' : 'top']: 0,
        });
      if (way === 'v') e.style.height = '';
    });
  const film = (v) => {
    canvas.style.filter = v || '';
  };
  // the white edge of a photograph, seen from inside it
  const edge = document.createElement('div');
  edge.style.cssText =
    'position:fixed;inset:0;pointer-events:none;display:none;border:3.2vmin solid #cfc09a;box-shadow:inset 0 0 14vmin #1d120cd0,inset 0 0 0 .5vmin #7d6d4a';
  canvas.after(edge);
  const frame = (v) => {
    edge.style.display = v ? 'block' : 'none';
  };
  // his face on her head
  let mk = null;
  const mask = (v) => {
    if (!mk && v && man.face) {
      mk = man.face.clone(true);
      mk.visible = true;
      mk.position.set(0, 0.098, 0.012);
      mk.scale.setScalar(1.02);
      H2.m.head.add(mk);
    }
    if (mk) mk.visible = v;
    if (H2.m.mesh?.head) H2.m.mesh.head.visible = !v;
  };
  /* ---------- hands without a body ---------- */
  const hands = [...Array(6)].map(() => {
    const a = makeArm();
    h.X.scene.add(a);
    return a;
  });
  const noHands = () => hands.forEach((a) => (a.visible = false));
  // a hand that reaches from a to b (the arm behind it follows)
  const reach = (a, from, to, roll = 0) => {
    a.visible = true;
    a.position.set(...from);
    a.lookAt(...to);
    a.rotateZ(roll);
  };
  /* ---------- him, in any position: standing, lying, hanging ---------- */
  function put(x, z, a, o = {}) {
    man.walk();
    man.place(x, z, a);
    man.root.rotation.order = 'YXZ';
    man.root.rotation.x = o.rx || 0;
    man.root.rotation.z = o.rz || 0;
    st.manY = o.y || 0;
    man.pose = o.pose || {};
    man.look = o.look || 0;
    man.nod = o.nod || 0;
    man.gape = o.gape || 0;
    show(1, 1);
    for (let i = 0; i < 22; i++) man.animate(0.05, h.T + i * 0.05);
    man.root.position.y = X.floorY(x) + st.manY;
    man.root.updateMatrixWorld(true);
  }
  const face = () => man.head.localToWorld(V(0, 0.1, 0.09)),
    loose = () => {
      man.root.rotation.x = man.root.rotation.z = 0;
      man.gape = man.nod = man.look = 0;
      man.pose = {};
      st.manY = 0;
      show(0, 1);
    },
    free = (x, z, dx, dz, m) => {
      // how far you can go from x, z in that direction, at most m
      let l = 0.2;
      while (l < m && X.clear({ x, z }, { x: x + dx * (l + 0.1), z: z + dz * (l + 0.1) }, 0.12)) l += 0.1;
      return l;
    };
  let tk = 0;
  const every = (t, s) => {
    // true once every s seconds
    const n = Math.floor(t / s);
    if (n === tk) return false;
    tk = n;
    return true;
  };
  function reset() {
    lids();
    film();
    frame(false);
    mask(false);
    noHands();
    man.root.rotation.x = man.root.rotation.z = 0;
    man.nod = man.gape = man.look = 0;
  }

  // his hind leg is not his any more: pulled out straight behind him, the claws of the other three on the floor
  const seized = () => {
    const t = h.T,
      b = X.dog.body,
      P = {
        chest: [-0.12, 0.1 * sin(t * 17), 0],
        loin: [0.1, -0.14 * sin(t * 17), 0],
        rump: [0.12, -0.16 * sin(t * 17 + 0.6), 0],
        neck: [0.6, 0.25 * sin(t * 13), 0],
        head: [-0.75, 0.3 * sin(t * 13 + 0.5), 0.15 * sin(t * 9)],
        tail: [-2.3, 0, 0],
        hR: [1.1, 0, 0],
        heR: [-0.5, 0, 0],
        hkR: [0.35, 0, 0],
        hpR: [0.6, 0, 0],
      },
      k = sin(t * 21);
    P.hL = [-0.55 - 0.75 * k, 0, 0.25];
    P.heL = [0.8 + 0.5 * k, 0, 0];
    P.hkL = [-0.9 - 0.4 * k, 0, 0];
    for (const [n, i] of [
      ['L', 0],
      ['R', 1],
    ]) {
      const q = sin(t * 18 + i * PI);
      P['f' + n] = [-1.1 + 0.4 * q, 0, (i ? -1 : 1) * 0.24];
      P['fe' + n] = [-0.45 + 0.4 * q, 0, 0];
      P['fp' + n] = [0.5 - 0.4 * q, 0, 0];
    }
    b.position.y -= 0.2;
    b.rotation.x += 0.3;
    b.rotation.z = 0.12 * sin(t * 15);
    X.dog.rig.set(P);
  };
  const N = {
    /* he has your hind leg. You are looking at yourself, and at the dark behind you, and then you are going into it */
    *leg(f, r) {
      const back = free(D.x, D.z, -f[0], -f[1], 5),
        ahead = free(D.x, D.z, f[0], f[1], 1.5) - 0.1,
        x0 = D.x,
        z0 = D.z,
        y = X.floorY(D.x);
      D.a = atan2(f[0], f[1]);
      put(x0 - f[0] * 0.95, z0 - f[1] * 0.95, D.a, {
        pose: { L: [-1.15, 0.05, -0.2], R: [-0.95, 0.05, -0.35], lean: 0.95 },
      });
      const cp = [x0 + f[0] * ahead + r[0] * 0.22, y + 0.27, z0 + f[1] * ahead + r[1] * 0.22];
      X.headlight(x0 + f[0] * 0.5 - r[0] * 0.5, y + 1.0, z0 + f[1] * 0.5 - r[1] * 0.5, 0.42, 0xffa070);
      let t = 0,
        s = 0,
        v = 0;
      t = -0.35; // he looks, and does not know it yet
      snd.brace(0.95);
      while (t < 2) {
        t += h.dt;
        if (t > 0.62) {
          v = min(7, v + h.dt * (t < 1.05 ? 1.5 : 13));
          s = min(back - 0.6, s + v * h.dt);
        }
        D.x = x0 - f[0] * s;
        D.z = z0 - f[1] * s;
        D.v = t > 0.62 ? 2.4 : 0;
        man.x = D.x - f[0] * 0.95;
        man.z = D.z - f[1] * 0.95;
        cut(cp, [mix(x0, D.x, 0.5), y + 0.5, mix(z0, D.z, 0.5)], 50 - 10 * smooth(0.9, 2, t), 2);
        if (t > 0.6 && t - h.dt <= 0.6) {
          D.pose = seized;
          snd.thunk();
          snd.yelp();
          X.shake(1.2);
        }
        if (t > 0.9 && every(t, 0.16) && t < 1.7) snd.scrape((random() - 0.5) * 0.6, 0.5);
        // the lamp goes with him to the last: no picture of nothing but a little fur in the dark
        X.headlight(D.x + f[0] * 0.95 - r[0] * 0.3, y + 0.5, D.z + f[1] * 0.95 - r[1] * 0.3, 0.36, 0xffa070);
        if (t > 1.6 && t - h.dt <= 1.6) snd.clack();
        if (t > 1.75 && t - h.dt <= 1.75) {
          X.black(0.8);
          snd.slam();
        }
        yield;
      }
    },
    /* the lamp goes out. Three times it comes back for a moment */
    *dark(f) {
      const L = free(D.x, D.z, f[0], f[1], 3.7),
        y = X.floorY(D.x);
      st.hideDog = true;
      snd.brace(0.95);
      snd.clack();
      X.black(9);
      st.lampsOut = true;
      yield* wait(0.95);
      let n = 0;
      for (const [k, off, len] of [
        [1, 0.75, 0.2],
        [0.55, 0.7, 0.24],
        [0, 0.5, 0.95],
      ]) {
        const d = max(0.62, L * k),
          low = k === 0;
        put(D.x + f[0] * d, D.z + f[1] * d, atan2(-f[0], -f[1]), {
          y: low ? -0.86 : 0,
          pose: low
            ? { L: [-1.5, 0.35, -0.5], R: [-1.5, 0.35, -0.5], lean: 0.12 }
            : { L: [-0.1, 0.08, -0.1], R: [-0.1, 0.08, -0.1], lean: n ? 0.25 : 0 },
          look: n ? 0 : 0.7,
        });
        const q = face();
        X.black(0);
        snd.clack();
        let t = 0;
        while (t < len) {
          t += h.dt;
          man.gape = low ? smooth(0.35, 0.7, t) * 1.6 : 0;
          const dd = low ? 0.66 - 0.3 * smooth(0.3, 0.9, t) : 0,
            c = low ? [q.x - f[0] * dd, q.y - 0.03, q.z - f[1] * dd] : [D.x, y + 0.62, D.z];
          X.headlight(
            c[0] + f[0] * (low ? 0.22 : d * 0.55) - f[1] * 0.14,
            low ? q.y - 0.2 : y + 1.25,
            c[2] + f[1] * (low ? 0.22 : d * 0.55) + f[0] * 0.14,
            (low ? 0.1 : n ? 0.7 : 0.95) * (sin(t * 90) > -0.6 ? 1 : 0.25),
            0xffc890,
          );
          cut(c, low ? [q.x, q.y, q.z] : [q.x, mix(q.y, 0.9, 0.4), q.z], low ? 48 : 52, low ? 3 : 0.5);
          if (low && t > 0.42 && t - h.dt <= 0.42) {
            snd.sting();
            X.shake(1.4);
          }
          yield;
        }
        if (low) break;
        X.black(9);
        snd.clack();
        if (n === 1) {
          // twice he walked. Now there are no steps
          snd.brace(1.75, 7);
          yield* wait(1.3);
          n++;
          continue;
        }
        yield* wait(off * 0.35);
        for (let i = 0; i < 2 + n; i++) A.after(i * 0.13, () => snd.heavy(0, 0.7 + n * 0.5));
        yield* wait(off * 0.65);
        n++;
      }
    },
    /* he lifts you up by the collar, slowly, to have a look at you */
    *lift(f, r) {
      const y = X.floorY(D.x),
        L = max(0.62, min(0.8, free(D.x, D.z, f[0], f[1], 1)));
      st.hideDog = true;
      put(D.x + f[0] * L, D.z + f[1] * L, atan2(-f[0], -f[1]), {
        pose: { L: [-1.25, 0.12, -0.35], R: [-0.1, 0.06, -0.2], lean: 0.06 },
      });
      const q = face();
      snd.presence(0);
      st.still = 1;
      let t = 0;
      X.black(0.9);
      snd.brace(0.88);
      yield* wait(0.88);
      snd.thunk();
      while (t < 3.5) {
        t += h.dt;
        const up = smooth(0.35, 1.5, t),
          near = smooth(1.9, 3.3, t),
          sw = sin(t * 3.1) * 0.05 * up * (1 - near * 0.7),
          d = mix(L, 0.62, up) - 0.36 * near,
          hy = mix(y + 0.3, q.y - 0.03, up);
        man.root.rotation.z = 0.12 * smooth(1.5, 2.3, t);
        man.gape = smooth(3.0, 3.3, t);
        const p = [q.x - f[0] * d + r[0] * sw, hy, q.z - f[1] * d + r[1] * sw],
          k = face();
        X.headlight(
          p[0] + f[0] * d * 0.4 + r[0] * 0.2,
          hy - 0.16,
          p[2] + f[1] * d * 0.4 + r[1] * 0.2,
          0.09,
          0xffd8b0,
        );
        cut(
          p,
          [mix(q.x, k.x, up), mix(y + 0.42, k.y, smooth(0.5, 1.6, t)), mix(q.z, k.z, up)],
          mix(58, 42, near),
          1,
        );
        if (t > 0.38 && t - h.dt <= 0.38) snd.yelp();
        if (t > 1.3 && t - h.dt <= 1.3) snd.breath(0, 2.2);
        if (t > 2.35 && t - h.dt <= 2.35) snd.brace(0.7);
        if (t > 3.05 && t - h.dt <= 3.05) {
          snd.tear(1, 1.1);
          snd.tear(0, 0.9);
          X.shake(1);
        }
        yield;
      }
    },
    /* he comes down out of the ceiling behind you, and you do not look up in time */
    *above() {
      // the longest clear side to look from
      let b = C.yaw,
        bl = 0;
      for (const a of [0, PI / 2, -PI / 2, PI]) {
        const l = free(D.x, D.z, sin(C.yaw + a), cos(C.yaw + a), 1.9);
        if (l > bl + 0.15) {
          bl = l;
          b = C.yaw + a;
        }
      }
      const f = [sin(b), cos(b)],
        y = X.floorY(D.x),
        d = max(0.8, bl - 0.1);
      D.a = b;
      D.v = 0;
      D.up = 0;
      const mx = D.x - f[0] * 0.12 + f[1] * 0.3,
        mz = D.z - f[1] * 0.12 - f[0] * 0.3;
      put(mx, mz, b, { rz: PI, y: 4.3, pose: { L: [-2.7, 0.15, -0.1], R: [-2.5, 0.15, -0.3] } });
      const c = [D.x + f[0] * d, y + 0.5, D.z + f[1] * d];
      X.headlight(D.x + f[0] * 0.75 - f[1] * 0.35, y + 0.95, D.z + f[1] * 0.75 + f[0] * 0.35, 0.42, 0xdfe4ff);
      st.still = 1;
      let t = 0,
        up = 0;
      while (t < 3.6) {
        t += h.dt;
        const k = smooth(0.3, 2.1, t);
        if (t < 2.25) st.manY = mix(4.25, 2.42, k);
        else {
          up = min(3, up + h.dt * 11);
          st.manY = 2.42 + up;
          D.lift = up;
        }
        if (t < 1.2 && every(t, 0.45)) snd.creak(0);
        if (t > 1.25 && t - h.dt <= 1.25) snd.brace(1);
        D.up = 0.5 * smooth(1.95, 2.15, t);
        D.tilt = 0.25 * smooth(1.0, 1.4, t) * (1 - smooth(1.9, 2.1, t));
        cut(
          c,
          [D.x + f[1] * 0.12, y + mix(0.5, 0.74, k), D.z - f[0] * 0.12],
          mix(56, 40, k) + 14 * smooth(2.25, 2.4, t),
          0.6,
        );
        if (t > 2.25 && t - h.dt <= 2.25) {
          snd.yelp();
          snd.sting();
          X.shake(1.4);
        }
        if (t > 2.6 && t - h.dt <= 2.6) snd.above(0, 1.4);
        if (t > 3.1 && t - h.dt <= 3.1) snd.crack();
        yield;
      }
      D.lift = 0;
      D.up = D.tilt = 0;
    },
    /* an endless staircase. You fall down it, and at the bottom of every staircase there are feet */
    *fall() {
      st.hideDog = true;
      const x0 = D.x,
        run = min(4.6, 428 - x0) || 4.6;
      let t = 0;
      snd.yelp();
      while (t < 1.25) {
        t += h.dt;
        const k = t / 1.25,
          e = k * (0.5 + 0.5 * k),
          x = x0 + run * e,
          y = X.floorY(x) + 0.34 + abs(sin(k * PI * 3)) * 0.3 * (1 - k),
          w = -k * PI * 4 - 0.4;
        if (every(t, 0.27)) {
          snd.heavy(0, 1.4);
          X.shake(1.1);
        }
        cut([x, y, D.z * (1 - k)], [x + cos(w), y + sin(w), D.z * (1 - k) + 0.1], 66, 1);
        yield;
      }
      X.black(0.22);
      snd.thunk();
      const x = x0 + run,
        y = X.floorY(x),
        mx = x + 1.15;
      put(mx, 0.08, -PI / 2, { pose: { L: [-0.1, 0.06, -0.1], R: [-0.1, 0.06, -0.1] } });
      X.headlight(x + 0.35, y + 0.5, -0.45, 0.3, 0xffb080);
      t = 0;
      const fy = X.floorY(mx);
      while (t < 2.9) {
        t += h.dt;
        const k = smooth(0.75, 1.9, t),
          l = smooth(1.5, 2.5, t);
        man.pose.lean = l * 0.42;
        st.manY = -0.62 * l;
        man.nod = l * 0.3;
        man.gape = smooth(2.45, 2.75, t) * 1.4;
        const q = face();
        X.headlight(
          mix(x + 0.35, q.x - 0.35, l),
          mix(y + 0.5, q.y - 0.25, l),
          -0.3,
          mix(0.3, 0.14, l),
          0xffb080,
        );
        cut([x - 0.05, y + 0.26, 0], [mx, mix(fy + 0.12, q.y, k), mix(0.06, q.z, k)], mix(56, 46, l), 1);
        if (t > 0.45 && t - h.dt <= 0.45) snd.heavy(0, 0.8);
        if (t > 0.9 && t - h.dt <= 0.9) snd.breath(0, 2);
        if (t > 1.65 && t - h.dt <= 1.65) snd.brace(0.85);
        if (t > 2.5 && t - h.dt <= 2.5) {
          snd.sting();
          X.shake(1.5);
        }
        yield;
      }
    },
    /* the gap in the door you are hiding behind. First there is light in it. Then there is not */
    *slit(f, r, q) {
      const o0 = q || { x: D.x, z: D.z, yaw: C.yaw },
        w = [sin(o0.yaw), cos(o0.yaw)],
        // from just in front of the furniture: the dark round the gap hides that
        o = { x: o0.x + w[0] * 0.62, z: o0.z + w[1] * 0.62 },
        s = [w[1], -w[0]],
        y = X.floorY(o.x);
      st.hideDog = true;
      put(o.x + w[0] * 1.55, o.z + w[1] * 1.55, atan2(-w[0], -w[1]), {
        pose: { L: [-0.1, 0.06, -0.1], R: [-0.1, 0.06, -0.1] },
      });
      const eye = [o.x + w[0] * 0.18, y + 0.72, o.z + w[1] * 0.18];
      st.still = 1;
      let t = 0;
      lids('v', 0.07);
      while (t < 1.7) {
        // he goes past the gap. He stops. He comes back
        t += h.dt;
        const k = t < 0.7 ? mix(-0.75, 0.75, t / 0.7) : mix(0.75, 0, smooth(0.95, 1.6, t));
        man.x = o.x + w[0] * 1.2 + s[0] * k;
        man.z = o.z + w[1] * 1.2 + s[1] * k;
        X.headlight(o.x + w[0] * 1.9, y + 1.7, o.z + w[1] * 1.9, 0.55, 0xffc890);
        cut(eye, [o.x + w[0] * 2, y + 0.95, o.z + w[1] * 2], 48, 0.4);
        if (t > 0.86 && t - h.dt <= 0.86) snd.creak(0.3);
        yield;
      }
      put(o.x + w[0] * 0.92, o.z + w[1] * 0.92, atan2(-w[0], -w[1]), {
        y: -0.62,
        pose: { L: [-0.2, 0.3, -0.3], R: [-0.2, 0.3, -0.3], lean: 0.18 },
      });
      const p = face();
      t = 0;
      snd.breath(0, 2.2);
      while (t < 2.6) {
        t += h.dt;
        const op = smooth(1.55, 1.85, t);
        lids('v', mix(0.1, 1.3, op));
        man.look = 0.25 * sin(t * 2.2) * (1 - op);
        man.gape = op * 1.5;
        const d = mix(0.6, 0.36, smooth(1.6, 2.2, t));
        X.headlight(p.x - w[0] * 0.3 + s[0] * 0.18, p.y + 0.1, p.z - w[1] * 0.3 + s[1] * 0.18, 0.1, 0xffd0a0);
        {
          const e = (1 - op) * 0.036 * smooth(-0.1, 0.8, t);
          cut(
            [p.x - w[0] * d + s[0] * e, p.y + 0.03 * (1 - op), p.z - w[1] * d + s[1] * e],
            [p.x + s[0] * e, p.y + 0.045 * (1 - op), p.z + s[1] * e],
            44 - 8 * (1 - op),
            op > 0 ? 3 : 0.4,
          );
        }
        if (t > 0.72 && t - h.dt <= 0.72) snd.brace(0.83); // he holds his breath
        if (t > 1.55 && t - h.dt <= 1.55) {
          snd.slam();
          snd.sting();
          X.shake(1.5);
        }
        yield;
      }
    },
    /* you are lying under the beams. There is a gap a hand high. His boots walk into it, and then the rest of him comes down */
    *rubble(f, r) {
      const y = X.floorY(D.x),
        L = max(0.9, free(D.x, D.z, f[0], f[1], 3.4));
      st.hideDog = true;
      snd.crash(0, 1.3);
      snd.yelp();
      X.shake(1.6);
      X.black(0.5);
      yield* wait(0.4);
      lids('h', 0.6, 0.55);
      put(D.x + f[0] * L, D.z + f[1] * L, atan2(-f[0], -f[1]), { pose: { L: [-0.1, 0.06, -0.1] } });
      const eye = [D.x, y + 0.14, D.z],
        aim = [D.x + f[0] * 2, y + 0.2, D.z + f[1] * 2];
      let t = 0,
        st0 = 0;
      while (t < 5) {
        t += h.dt;
        const gone = man.go(h.dt, D.x + f[0] * 0.75, D.z + f[1] * 0.75, 1.25);
        X.headlight(D.x + f[0] * 1.3 + r[0] * 0.4, y + 0.75, D.z + f[1] * 1.3 + r[1] * 0.4, 0.4, 0xffc090);
        if ((st0 += man.v * h.dt) > 0.6) {
          st0 = 0;
          snd.heavy(0, 1.1);
          X.shake(0.25);
        }
        cut(eye, aim, 46, 0.5);
        if (gone) break;
        yield;
      }
      yield* wait(0.7);
      snd.creak(0);
      X.black(0.13);
      // he has lain down on the floor to look at you
      const g = 0.72,
        s = 1.62;
      put(D.x + f[0] * g - r[0] * s, D.z + f[1] * g - r[1] * s, atan2(-f[0], -f[1]), {
        rz: -PI / 2,
        y: 0.16,
        pose: { L: [-0.5, 0.05, -0.8], R: [-0.3, 0.05, -0.5] },
      });
      let q = face();
      if (hypot(q.x - (D.x + f[0] * g), q.z - (D.z + f[1] * g)) > 0.6) {
        put(D.x + f[0] * g + r[0] * s, D.z + f[1] * g + r[1] * s, atan2(-f[0], -f[1]), {
          rz: -PI / 2,
          y: 0.16,
          pose: { L: [-0.5, 0.05, -0.8], R: [-0.3, 0.05, -0.5] },
        });
        q = face();
      }
      t = 0;
      while (t < 2.1) {
        t += h.dt;
        const k = smooth(0.9, 1.9, t),
          e = 1 - 0.55 * k;
        q = face();
        man.gape = smooth(1.45, 1.7, t) * 1.4;
        X.headlight(D.x + f[0] * 0.3, y + 0.34, D.z + f[1] * 0.3, 0.1, 0xffc090);
        cut(
          [q.x - f[0] * g * e, mix(eye[1], q.y, 0.7), q.z - f[1] * g * e],
          [q.x, mix(q.y, y + 0.2, 0.2), q.z],
          44,
          k > 0.5 ? 3 : 0.4,
        );
        if (t > 0.1 && t - h.dt <= 0.1) snd.breath(0, 2.2);
        if (t > 0.7 && t - h.dt <= 0.7) snd.brace(0.8);
        if (t > 1.5 && t - h.dt <= 1.5) {
          snd.sting();
          X.shake(1.4);
        }
        yield;
      }
    },
    /* behind the wrong door Hana is waiting, with her back to you. Her head turns. The rest of her does not */
    *hana(f, r) {
      const L = free(D.x, D.z, f[0], f[1], 1.5),
        y = X.floorY(D.x),
        a = atan2(f[0], f[1]);
      D.a = a;
      D.v = 0;
      H2.stand(D.x + f[0] * L, D.z + f[1] * L, a);
      H2.opt = {};
      H2.root.visible = true;
      show(0, 1);
      snd.slam();
      st.still = 1;
      let t = 0;
      const hd = H2.m.head;
      mask(false);
      while (t < 3.3) {
        t += h.dt;
        const k = smooth(0.2, 1.9, t),
          tw = smooth(1.15, 2.3, t);
        // her neck goes on turning after a neck would stop
        H2.opt.look = 0;
        hd.rotation.y = tw * PI * 0.97;
        if (t > 2.5 && t - h.dt <= 2.5) {
          X.black(0.11);
          mask(true);
          // his face is only drawn while he is there
          show(1, 1);
          man.root.visible = false;
        }
        const q = hd.localToWorld(V(0, 0.09, 0)),
          b = mix(1.55, 0.5, k);
        X.headlight(
          q.x - f[0] * 0.55 + r[0] * 0.3,
          q.y + 0.12,
          q.z - f[1] * 0.55 + r[1] * 0.3,
          0.2,
          0xbfd0ff,
        );
        cut(
          [
            q.x - f[0] * b + r[0] * 0.12 * (1 - k),
            mix(y + 0.75, q.y - 0.02, k),
            q.z - f[1] * b + r[1] * 0.12 * (1 - k),
          ],
          [q.x, mix(y + 1.15, q.y, k), q.z],
          mix(54, 40, k),
          t > 2.6 ? 3 : 0.6,
        );
        if (t > 1.2 && t < 1.7 && every(t, 0.22)) snd.crack();
        if (t > 1.72 && t - h.dt <= 1.72) snd.brace(0.89);
        if (t > 2.61 && t - h.dt <= 2.61) {
          snd.sting();
          X.shake(1.3);
        }
        yield;
      }
      mask(false);
      hd.rotation.y = 0;
      H2.hide();
    },
    /* he has you in his lap, and he rocks you, and he hums */
    *lap(f, r) {
      st.hideDog = true;
      const y = X.floorY(D.x);
      X.black(0.5);
      yield* wait(0.35);
      put(D.x + f[0] * 0.3, D.z + f[1] * 0.3, atan2(-f[0], -f[1]), {
        y: -0.7,
        pose: { L: [-0.95, -0.12, -0.95], R: [-0.95, -0.12, -0.95], lean: 0.5 },
        nod: 0.45,
      });
      const q0 = face();
      let t = 0,
        n = 0;
      const S = [440, 523.25, 587.33, 523.25, 440, 392];
      while (t < 5.4) {
        t += h.dt;
        // your eyes close by themselves. When they open again he has stopped
        const calm = 1 - smooth(3.0, 3.5, t),
          w = sin(t * 1.9) * calm,
          shut = max(
            0.5 * smooth(1.5, 1.9, t) * (1 - smooth(2.0, 2.3, t)),
            smooth(2.6, 3.5, t) * (1 - smooth(4.2, 4.3, t)),
          ),
          end = t > 3.9 ? 1 : 0;
        lids('h', 1.25 * (1 - shut), 0.5);
        man.root.rotation.z = w * 0.09;
        man.gape = smooth(4.45, 4.75, t) * 1.8;
        const q = face(),
          d = end ? 0.3 - 0.05 * smooth(4.4, 5.2, t) : 0.52,
          p = [q0.x - f[0] * 0.17 + r[0] * w * 0.05, q.y - d, q0.z - f[1] * 0.17 + r[1] * w * 0.05];
        X.headlight(
          p[0] - f[0] * 0.1 + r[0] * 0.22,
          p[1] + 0.12,
          p[2] - f[1] * 0.1 + r[1] * 0.22,
          end ? 0.07 : 0.13,
          0xffb878,
        );
        cut(p, [q.x + r[0] * w * 0.05, q.y, q.z + r[1] * w * 0.05], 52, t > 4.5 ? 3 : 0.4);
        if (n < S.length && t > 0.35 + n * 0.52) {
          if (snd.hum) snd.hum(S[n] / 4, 0.6);
          else snd.note(S[n] / 2);
          n++;
        }
        if (t > 3.35 && t - h.dt <= 3.35) snd.brace(1.15);
        if (t > 4.5 && t - h.dt <= 4.5) {
          snd.sting();
          X.shake(1.2);
        }
        yield;
      }
    },
    /* you are in the photograph. Hana is out there. He is behind her, and he can see you */
    *glass(f, r, o) {
      st.hideDog = true;
      const c = o || { x: -3.7, z: 2.75, y: 0.62 };
      film('sepia(1) contrast(1.2) brightness(1.05)');
      X.black(0.25);
      snd.clack();
      H2.opt = { down: 0.75 };
      const w = atan2(c.x - H2.x, c.z - H2.z);
      H2.a = w;
      put(H2.x - sin(w) * 0.75 + cos(w) * 0.42, H2.z - cos(w) * 0.75 - sin(w) * 0.42, w, {
        pose: { L: [-0.1, 0.06, -0.1], R: [-0.1, 0.06, -0.1] },
      });
      const e = [c.x, c.y, c.z],
        d = [sin(w), cos(w)];
      st.still = 1;
      let t = 0;
      frame(true);
      while (t < 5) {
        t += h.dt;
        const k = smooth(1.3, 3.0, t),
          m = smooth(3.0, 4.3, t),
          q = face();
        man.pose = {
          L: [mix(-0.1, -1.2, k) - 0.35 * m, 0.1, mix(-0.1, -0.5, k)],
          R: [-0.1, 0.06, -0.1],
          lean: 0.85 * m,
        };
        man.look = 0;
        man.nod = 0.3 * m;
        const hy = 1.4;
        {
          // the light goes to his face as he bends down
          const l = [mix(q.x, c.x, 0.55), mix(q.y, c.y, 0.45) + 0.12, mix(q.z, c.z, 0.55)];
          X.headlight(
            mix(c.x + d[1] * 0.4, l[0], m),
            mix(1.15, l[1], m),
            mix(c.z - d[0] * 0.4, l[2], m),
            mix(0.3, 0.13, m),
            0xffe0b0,
          );
        }
        cut(
          e,
          [mix(H2.x, q.x, 0.25 + 0.75 * m), mix(hy, q.y, m), mix(H2.z, q.z, 0.25 + 0.75 * m)],
          mix(52, 34, m),
          0.3,
        );
        if (t > 0.7 && t - h.dt <= 0.7) snd.whine();
        if (t > 1.6 && t - h.dt <= 1.6) snd.breath(0, 1.6);
        if (t > 3.2 && t - h.dt <= 3.2) snd.crack();
        if (t > 3.8 && t - h.dt <= 3.8) snd.brace(0.95);
        if (t > 4.75 && t - h.dt <= 4.75) {
          // and he turns the picture on its face
          X.black(1.1);
          snd.slam();
          X.shake(1);
        }
        yield;
      }
      frame(false);
      film();
      H2.opt = { down: 0.5 };
    },
  };
  function* night(name, arg) {
    st.foe = null;
    snd.presence(0);
    X.danger('');
    X.clearSub();
    X.veil('');
    seen[name] = (seen[name] || 0) + 1;
    h.last = name;
    const a = C.yaw,
      f = [sin(a), cos(a)],
      was = {
        hide: st.hideDog,
        out: st.lampsOut,
        x: D.x,
        z: D.z,
        a: D.a,
        still: st.still,
        H: H2.root.visible,
      };
    begin();
    D.dread = 1; // mouth shut, ears flat, hair up
    st.noskip = true;
    X.noskip(true);
    X.roll(0);
    tk = 0;
    if (name !== 'hana' && name !== 'glass') H2.root.visible = false;
    yield* N[name](f, [f[1], -f[0]], arg);
    X.black(0.7);
    reset();
    loose();
    X.headlight(0, 0, 0, 0);
    st.lampsOut = was.out || false;
    st.hideDog = was.hide || false;
    st.still = was.still;
    if (name !== 'hana') H2.root.visible = was.H;
    h.dogAt(was.x, was.z, was.a);
    D.dread = 0;
    D.pose = null;
    st.noskip = false;
    X.noskip(false);
    end();
    C.yaw = a;
  }
  // the one you have seen least; the order of the list decides between equals
  h.night = night;
  h.nightmare = (L, arg) =>
    night(L.map((n, i) => [(seen[n] || 0) * 10 + i, n]).sort((p, q) => p[0] - q[0])[0][1], arg);
  h.mask = mask;
  return { night, reset, hands, noHands, reach, put, face, loose, lids, film, names: Object.keys(N), seen };
}
