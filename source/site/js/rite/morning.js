// Checkpoint 20: the ending. Shiro lives. The clearing, the way home, one warm evening, and 4:44.
import { layDown, blend, POSES } from '../limp.js';
import * as THREE from 'three';
import { clamp, mix, smooth } from '../sdf.js';
import { woodsPath } from '../woods.js';
import { RX } from './place.js';
import { makeVillage, VILLAGE } from './village.js';
const { sin, cos, atan2, hypot, PI, max, min, acos, random, exp } = Math;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z),
  ease = (k) => k * k * (3 - 2 * k),
  P0 = { x: RX - 0.85, z: -1.35, a: 1.42 }; // where Shiro fell

export function makeMorning(h, R) {
  const { X, st, D, C, man, H2, snd, shot, move, talk, dogAt, show } = h,
    { place } = R,
    { scene, dog } = X,
    fur = makeScar(dog.fur.material),
    ash = makeAsh(scene),
    light = makeLight(scene),
    kit = makeEvening(scene),
    village = makeVillage(scene),
    collar = makeCollar();
  collar.visible = false;
  dog.neck.add(collar);
  const old = dog.neck.children.filter((o) => !o.isBone && o !== collar); // the red one, its bell and the key
  const pulse = (t, k) => t >= k && t - h.dt < k;

  /* ---------- Hana's body: knees, back and hands go where the scene wants them ---------- */
  const arm = (m, to, pole, q) => {
    // two bones and a point: the elbow finds its own place
    const b = m.parent,
      A = m.position,
      l1 = m.k.position.length(),
      l2 = m.h.position.length(),
      p = b.worldToLocal(to.clone()),
      d = p.clone().sub(A),
      L = clamp(d.length(), 0.08, l1 + l2 - 0.003),
      n = d.normalize(),
      c = (l1 * l1 + L * L - l2 * l2) / (2 * l1 * L),
      side = pole.clone().addScaledVector(n, -pole.dot(n)).normalize(),
      e = n
        .clone()
        .multiplyScalar(l1 * c)
        .addScaledVector(side, l1 * Math.sqrt(max(0, 1 - c * c))),
      u = e.clone().normalize(),
      v = n.clone().multiplyScalar(L).sub(e).normalize(),
      hinge = V().crossVectors(v, u).normalize(),
      base = (a, s) => {
        const z = V().crossVectors(a, s).normalize();
        return new THREE.Matrix4().makeBasis(a, V().crossVectors(z, a), z);
      },
      turn = (r, w) =>
        new THREE.Quaternion().setFromRotationMatrix(
          base(w, hinge).multiply(base(r.clone().normalize(), V(1, 0, 0)).transpose()),
        ),
      q1 = turn(m.k.position, u),
      q2 = turn(m.h.position, v);
    m.quaternion.copy(q1);
    m.k.quaternion.copy(q1.clone().invert().multiply(q2));
    if (q) {
      const w = b.getWorldQuaternion(new THREE.Quaternion()).multiply(q2);
      m.h.quaternion.copy(w.invert().multiply(q));
    }
  };
  // where the fingers point and where the palm looks
  const palm = (i, f, n) => {
    f = f.clone().normalize();
    n = n.clone().addScaledVector(f, -n.dot(f)).normalize();
    const s = i ? -1 : 1, // at rest the fingers hang down and the palms look at the legs
      W = new THREE.Matrix4().makeBasis(f, n, V().crossVectors(f, n)),
      r = new THREE.Matrix4().makeBasis(V(0, -1, 0), V(s, 0, 0), V().crossVectors(V(0, -1, 0), V(s, 0, 0)));
    return new THREE.Quaternion().setFromRotationMatrix(W.multiply(r.transpose()));
  };
  // B.on 1: hips at height H, back bent by p. hands: [right, left] = { at: V, f, n, pole } in the world
  const B = { on: 0, H: 0.17, p: 0, tw: 0, hx: null, hy: 0, hz: 0, hands: [null, null], step: null };
  const hands = [
    { k: 0, at: V(), q: new THREE.Quaternion() },
    { k: 0, at: V(), q: new THREE.Quaternion() },
  ];
  let before = null; // what her arms do in the walk (walk.js)
  const bodily = (dt, t) => {
    const w = H2.m,
      b = w.body,
      r = H2.root;
    if (B.on) {
      const p = B.p,
        hip = V(0, B.H, 0),
        o = V(0, 0.819, -0.01).applyEuler(new THREE.Euler(p, B.tw, 0));
      r.position.set(H2.x, X.floorY(H2.x), H2.z);
      r.rotation.y = H2.a;
      b.rotation.set(p, B.tw, 0);
      b.position.copy(hip.sub(o));
      const th = -acos(clamp((B.H - 0.05) / 0.36));
      w.legs.forEach((l, i) => {
        const s = B.step ? B.step(i) : 0,
          q = (B.sit ? -1.5 : th) + s;
        l.u.rotation.x = q - p;
        l.k.rotation.x = (B.sit ? -0.06 : 1.5 - max(0, s) * 0.3) - q;
        l.f.rotation.x = B.sit ? 0.05 : 0.15;
      });
    }
    if (B.hx !== null) w.head.rotation.set(B.hx, B.hy, B.hz);
    r.updateMatrixWorld(true);
    B.hands.forEach((o, i) => {
      const g = hands[i];
      g.k += ((o ? 1 : 0) - g.k) * (1 - exp(-dt * 6));
      if (o) {
        const to = o.on ? o.on.localToWorld(o.at.clone()) : o.at,
          q = palm(i, o.f, o.n);
        if (g.k < 0.05 || o.now) {
          g.at.copy(to);
          g.q.copy(q);
          if (o.now) g.k = 1;
        } else {
          g.at.lerp(to, 1 - exp(-dt * (o.sp || 9)));
          g.q.slerp(q, 1 - exp(-dt * 9));
        }
      }
      if (g.k > 0.02) {
        const m = w.arms[i],
          a = [m.quaternion.clone(), m.k.quaternion.clone(), m.h.quaternion.clone()];
        arm(m, g.at, o?.pole || g.pole || V(i ? 0.6 : -0.6, -0.4, -1), g.q);
        if (o) g.pole = o.pole;
        if (g.k < 0.98) {
          m.quaternion.slerpQuaternions(a[0], m.quaternion.clone(), g.k);
          m.k.quaternion.slerpQuaternions(a[1], m.k.quaternion.clone(), g.k);
          m.h.quaternion.slerpQuaternions(a[2], m.h.quaternion.clone(), g.k);
        }
      }
    });
  };
  const free = () => {
    Object.assign(B, { on: 0, sit: 0, hx: null, hy: 0, hz: 0, tw: 0, hands: [null, null], step: null });
    hands.forEach((g) => (g.k = 0));
    const p = H2.m.body.position;
    p.x = p.z = 0;
    H2.m.body.rotation.y = 0;
  };

  /* ---------- Shiro's body: on his side, in her arms, curled up ---------- */
  // up: the head comes off the ground. thump: the tail
  const S = { how: '', up: 0, thump: 0, air: 0, look: 0, tip: 0, lap: 0, ear: 0 };
  const hang = old.slice(1).map((o) => ({ o, p: o.position.clone(), q: o.quaternion.clone() })),
    axis = V(0, cos(0.62), -sin(0.62)),
    mid = V(0, -0.027, 0.049);
  const swing = (a) => {
    const q = new THREE.Quaternion().setFromAxisAngle(axis, a);
    hang.forEach((g) => {
      g.o.position.copy(g.p).sub(mid).applyQuaternion(q).add(mid);
      g.o.quaternion.copy(q).multiply(g.q);
    });
  };
  // up 0: on his left side, all of him let go. up 1: the face lifted to her
  const lying = () => {
    const u = S.up,
      b = dog.body,
      br = S.air * (0.5 + 0.5 * sin(h.T * 3.1)) * 0.035;
    layDown(dog, 1, blend(S.lap ? POSES.lap : POSES.limp, POSES.risen, u), mix(-PI / 2 + 0.06, -1.2, u));
    b.scale.set(1 + br, 1, 1);
    dog.tail.rotation.y += -S.thump * 0.8;
    dog.U.uEar.value.y += S.ear;
  };
  // folded together against her chest, his chin on her left shoulder: he looks at what is behind them
  const carried = () => {
    const a = H2.a,
      F = -0.12,
      o = 0.03,
      b = dog.body,
      bob = H2.m.body.position.y + sin(h.T * 1.6) * 0.003,
      P = blend(
        POSES.carried,
        { ...POSES.carried, neck: [0.3, 0.3 * S.look, 0], head: [0.3, 0.2, 0.05] },
        S.up,
      ),
      sw = sin(h.T * 4.6) * 0.05;
    dog.root.position.set(H2.x + sin(a) * F + cos(a) * o, 0.86 + bob, H2.z + cos(a) * F - sin(a) * o);
    dog.root.rotation.set(0, a + PI + 0.15, 0.3); // hips on her right arm, head at her left shoulder
    b.rotation.set(-1.1, 0, 0);
    b.position.set(0, 0, 0);
    b.scale.set(1 + 0.02 * sin(h.T * 2.6), 1, 1);
    P.hpL = [0.7 + sw * 2, 0, 0];
    P.hkR = [-1.1 + sw, 0, 0];
    dog.rig.set(P);
    dog.tail.rotation.y += 0.25 * sin(h.T * 5) * S.thump;
  };
  const curled = () => {
    dog.rig.set({ ...POSES.down, ...dog.rig.head() });
    // asleep on his belly, a little rolled to one hip, chin on the floor
    const b = dog.body,
      u = S.up;
    b.rotation.set(0.02 - u * 0.05, 0, 0.2);
    b.position.set(-0.07, -0.235, 0);
    const br = 1 + sin(h.T * (u > 0.5 ? 2.2 : 1.7)) * 0.02;
    b.scale.set(br, br, 1);
    dog.neck.rotation.set(mix(0.72, -0.02, u), mix(-0.3, 0.45 * S.look, u), 0);
    dog.head.rotation.set(mix(-0.28, 0.02, u), mix(-0.22, 0.6 * S.look, u), mix(0.1, S.tip, u));
    dog.tail.rotation.set(-0.4, 0.4 + S.thump * 0.3 * sin(h.T * 8), 0);
  };
  const lay = (how) => {
    Object.assign(S, { how, up: 0, thump: 0, look: 0, tip: 0, lap: 0, ear: 0 });
    D.lie = D.sleep = D.tilt = D.up = D.lift = D.rear = 0;
    swing(how === 'lying' ? 1.15 : 0);
    dog.body.scale.set(1, 1, 1);
    D.pose = how ? { lying, carried, curled }[how] : null;
  };

  /* ---------- the light of the morning ---------- */
  const mixC = (a, b, k) => new THREE.Color(a).lerp(new THREE.Color(b), k).getHex(),
    dawn = (k, dir = [13, 5.5, 3], I = 1.8) => {
      // 0 night, 0.5 blue hour, 1 the sun is up
      const u = min(1, k * 2),
        v = max(0, k * 2 - 1);
      X.dawn(mix(0.05, 0.55, k), {
        sky: mixC(mixC(0x0b1322, 0x232d3b, u), 0x55504f, v),
        sun: mixC(mixC(0x9dbcf2, 0x9fb2cc, u), 0xffb070, v),
        dir,
        I: mix(mix(0.6, 0.5, u), I, v),
      });
      light.k = v;
    };
  // the dog of 1961 has turned his head. He was looking at them all night
  const bent = place.statues[3].g.children.filter((o) => o.isMesh),
    tall = place.statues[3].body.geometry,
    bends =
      (tall.computeBoundingBox(),
      bent.map((o) => bendStone(o, tall.boundingBox.max.y, tall.boundingBox.max.z * 0.45))),
    turned = (k) => bends.forEach((f) => f(k));
  const fires = (v) => place.dim(v);

  function* run(live) {
    h.save(20);
    if (!live) R.begin(false, 4);
    R.begin(live, 4);
    show(0, 1);
    h.begin();
    R.wounds(0);
    fur.value = 2;
    X.rain(false);
    X.tint(0);
    X.dark(0.15);
    X.wind(0);
    X.headlight(0, 0, 0, 0);
    place.wind(0.05);
    st.follow = false;
    st.showLives = false;
    st.still = 0;
    st.air = 'ash';
    st.clock = '4:44 am';
    snd.hush(7, 6);
    dawn(0.12);
    st.place = 'rite';
    ash.on(RX, 0, 1);
    dogAt(P0.x, P0.z, P0.a);
    lay('lying');
    D.wet = 1;
    dog.U.uWet.value = 1;
    old.forEach((o) => (o.visible = false));
    D.dead = 1;
    D.sleep = 1;
    S.air = 0;
    fires(0.6);
    if (H2.after !== bodily) before = H2.after;
    H2.after = bodily;
    H2.stand(RX + 0.85, -3.1, -0.9);
    H2.opt = { kneel: 1, down: 0.3, shake: 1, grief: 0.7 };
    free();
    Object.assign(B, { on: 1, H: 0.17, p: 0.2 });

    /* 1. silence. Over the stone shoulder of the dog, who watches them */
    yield* shot(
      7.2,
      move(
        [RX - 12.35, 2.35, 1.75],
        [RX - 12.2, 2.3, 1.65],
        [RX - 4, 1.05, -1.3],
        [RX - 4, 1.0, -1.3],
        42,
        40,
        0.5,
      ),
      null,
      (t) => {
        fires(mix(0.6, 0, ease(clamp((t - 2) / 3.6))));
        if (pulse(t, 3.6)) place.statues.forEach((_, i) => place.light(i, 0));
      },
    );

    /* 2. she crawls to him */
    const hx = P0.x + 0.1,
      hz = P0.z - 0.56,
      sx = H2.x,
      sz = H2.z;
    X.headlight(P0.x + 0.5, 1.2, P0.z + 1.1, 0.55, 0xc8d4ea);
    let q = 0;
    const paws = [V(), V()],
      crawl = (t, dur) => {
        const k = clamp(t / dur),
          w = atan2(hx - sx, hz - sz);
        q = k * 4.2 * PI;
        H2.x = mix(sx, hx - 0.18 * sin(w), k);
        H2.z = mix(sz, hz - 0.22 * cos(w), k);
        H2.a = w + 0.05 * sin(q);
        B.on = 1;
        B.H = 0.4 + 0.015 * sin(q * 2);
        B.p = 1.32 + 0.04 * sin(q * 2);
        B.tw = 0.09 * sin(q);
        B.hx = -0.75;
        B.hy = 0;
        B.step = (i) => 0.34 * sin(q + i * PI);
        [0, 1].forEach((i) => {
          const s = i ? 1 : -1,
            p = q + (i ? 0 : PI),
            r = 0.5 + 0.13 * sin(p);
          paws[i].set(
            H2.x + sin(H2.a) * r + cos(H2.a) * s * 0.17,
            0.075 + max(0, cos(p)) * 0.07,
            H2.z + cos(H2.a) * r - sin(H2.a) * s * 0.17,
          );
          B.hands[i] = {
            at: paws[i],
            f: V(sin(H2.a), -0.15, cos(H2.a)),
            n: V(0, -1, 0),
            pole: V(s * 0.7, 0.2, -0.6),
            now: 1,
          };
        });
      };
    let knees = 0;
    yield* shot(
      5.6,
      move(
        [P0.x - 0.55, 0.2, P0.z + 1.15],
        [P0.x - 0.42, 0.23, P0.z + 1.05],
        [P0.x + 0.55, 0.3, P0.z - 0.9],
        [P0.x + 0.22, 0.32, P0.z - 0.5],
        44,
        40,
        1.2,
      ),
      null,
      (t) => {
        crawl(t, 5.4);
        if (pulse(t, 0.9)) talk(null, 'Hana', 'H89', 4);
        if (((q / PI) | 0) !== knees) {
          knees = (q / PI) | 0;
          snd.play('foot_drag', { g: 0.22, x: 0.3 - t * 0.05 });
          snd.play('step_gravel', { g: 0.5, x: 0.3 - t * 0.05 });
        }
      },
    );

    /* 3. her hand on him. Nothing */
    const at = (x, y, z) => V(P0.x + x, y, P0.z + z);
    const kneelBy = (dx = 0) => {
      H2.place(P0.x + 0.14 + dx, P0.z - 0.68, 0.02);
      B.step = null;
      Object.assign(B, { on: 1, H: 0.26, p: 0.86, tw: 0, hx: 0.2, hy: 0.1, hz: 0 });
    };
    kneelBy();
    const touch = (i, x, y, z, f = V(0, -0.35, 1), o = {}) =>
      (B.hands[i] = {
        at: at(x, y, z),
        f,
        n: V(0, -1, 0.1),
        pole: V(i ? 0.55 : -0.55, -0.1, -0.8),
        ...o,
      });
    touch(0, -0.05, 0.42, -0.25, undefined, { now: 1 });
    touch(1, 0.3, 0.45, -0.25, undefined, { now: 1 });
    X.headlight(P0.x + 0.9, 0.9, P0.z + 0.8, 0.5, 0xc8d4ea);
    yield* shot(
      3.8,
      move(
        [P0.x + 0.5, 0.62, P0.z + 1.3],
        [P0.x + 0.46, 0.6, P0.z + 1.2],
        [P0.x + 0.08, 0.3, P0.z - 0.2],
        [P0.x + 0.1, 0.28, P0.z - 0.2],
        44,
        41,
        1,
      ),
      null,
      (t) => {
        if (t > 0.5) touch(1, 0.24, 0.32, -0.1, V(0.2, -0.75, 1), { sp: 3 });
        if (t > 0.9) touch(0, 0.0, 0.31, -0.1, V(0.1, -0.7, 1), { sp: 3 });
        if (t > 1.9 && t < 3.1) {
          // she shakes him, very gently
          const s = 0.012 * sin((t - 1.9) * 10);
          D.x = P0.x + s;
          H2.x = P0.x + 0.14 + s;
        } else D.x = P0.x;
        if (pulse(t, 1.9)) snd.play('step_leaves', { g: 0.3 });
        if (pulse(t, 2.6)) talk(null, 'Hana', 'H90', 3.8);
      },
    );
    D.x = P0.x;

    /* 4. his head in her lap, her face over his. We wait. Then one ear */
    S.lap = 1;
    const lap = () => {
      // she sits where his head is
      H2.place(P0.x + 0.5, P0.z - 0.27, -0.62);
      B.step = null;
      Object.assign(B, { on: 1, H: 0.17, p: 0.5, tw: 0, hx: 0.5, hy: 0, hz: 0 });
    };
    // a hand on him: n, the joint it lies on, and where
    const on = (i, n, x, y, z, f, o = {}) =>
      (B.hands[i] = {
        on: dog.rig.N[n],
        at: V(x, y, z),
        f,
        n: V(0, -1, 0.1),
        pole: V(i ? 0.6 : -0.6, 0.1, -0.7),
        ...o,
      });
    lap();
    on(0, 'chest', -0.12, 0.02, 0.0, V(-0.8, -0.2, 0.5), { now: 1 });
    on(1, 'head', -0.075, 0.06, 0.0, V(-0.5, -0.3, 0.8), { now: 1 });
    st.cry = true;
    H2.opt = { kneel: 1, down: 1, shake: 1, grief: 1 };
    X.headlight(P0.x - 0.2, 0.9, P0.z + 1.0, 0.42, 0xc8d4ea);
    let sob = 0;
    yield* shot(
      6.8,
      move(
        [P0.x + 0.06, 0.5, P0.z + 1.2],
        [P0.x + 0.14, 0.47, P0.z + 1.02],
        [P0.x + 0.26, 0.33, P0.z - 0.12],
        [P0.x + 0.3, 0.31, P0.z - 0.1],
        42,
        38,
        0.6,
      ),
      null,
      (t) => {
        const k = ease(smooth(0.2, 2.2, t)),
          up = ease(smooth(5.9, 6.6, t)),
          s = k * (1 - up);
        B.p = 0.5 + 0.18 * s + 0.012 * sin(t * 9) * smooth(5, 1, t);
        B.hx = mix(0.35, 0.42, s) - 0.05 * up;
        B.hy = -0.15 * s;
        // her hand strokes his head, the way it always did, and stops
        const g = 0.5 - 0.5 * Math.cos(min(t, 3.6) * 1.75);
        on(1, 'head', -0.07, 0.07 - 0.02 * g, 0.03 - 0.1 * g, V(-0.6, -0.3, 0.6));
        if (t < 3 && t > 0.8 && t > sob) {
          sob = t + 1.3;
          snd.sob?.(0.1);
        }
        // one ear. Was that something? A breath. Then the tail
        const beat = (a, d, n) => (t > a && t < a + d ? max(0, sin(((t - a) / d) * n * PI)) : 0);
        S.ear = 0.7 * beat(4.35, 0.16, 1) - 0.4 * beat(4.55, 0.2, 1);
        S.air = beat(5.0, 1.0, 1) * 1.4 + smooth(6, 6.8, t);
        S.thump = 0.6 * beat(5.95, 0.3, 1) + 0.9 * beat(6.4, 0.35, 1);
        if (pulse(t, 5.05)) snd.play('step_leaves', { g: 0.16, x: -0.2 });
        for (const q of [6.2, 6.68]) if (pulse(t, q)) snd.play('body_fall', { g: 0.13, r: 1.7, x: -0.2 });
      },
    );
    S.ear = 0;
    D.dead = 0;

    /* 5. he is alive */
    lap();
    D.sleep = 0;
    S.air = 1;
    H2.opt = { kneel: 1, down: 0.4, grief: 0.25 };
    X.headlight(P0.x - 0.3, 1.0, P0.z + 1.1, 0.75, 0xffdcb8);
    yield* shot(
      6.6,
      move(
        [P0.x + 0.62, 0.6, P0.z + 1.08],
        [P0.x + 0.6, 0.58, P0.z + 0.95],
        [P0.x + 0.3, 0.34, P0.z - 0.12],
        [P0.x + 0.32, 0.37, P0.z - 0.12],
        42,
        37,
        0.8,
      ),
      null,
      (t) => {
        dawn(mix(0.3, 0.55, t / 6.6));
        S.up = ease(smooth(0.5, 1.9, t)) * 0.9;
        S.look = 0.1 * sin(t * 1.3);
        S.thump = max(0, sin(t * 7)) * 0.8 * smooth(1.4, 2.2, t);
        const s = ease(smooth(2.6, 4, t));
        B.p = 0.42 + 0.2 * s;
        B.hx = 0.42 + 0.1 * s;
        B.hy = -0.1;
        on(1, 'neck', -0.08, 0.06, 0.0, V(-0.5, -0.3, 0.8));
        on(0, 'chest', -0.12, 0.02, 0.0, V(-0.8, -0.2, 0.5));
        if (pulse(t, 0.8)) talk(null, 'Hana', 'H91', 3.9);
        if (pulse(t, 1.2)) snd.play('whimper', { g: 0.6 });
      },
    );

    /* 6. first light comes through the bamboo */
    st.air = 'morning';
    light.at(RX, 0, 0);
    X.headlight(0, 0, 0, 0);
    yield* shot(
      9.5,
      move(
        [P0.x - 3.5, 0.62, P0.z + 0.62],
        [P0.x - 3.0, 0.7, P0.z + 0.5],
        [P0.x + 3, 1.02, P0.z],
        [P0.x + 3, 0.98, P0.z],
        42,
        40,
        0.5,
      ),
      null,
      (t) => {
        dawn(mix(0.5, 1, ease(smooth(0, 7.5, t))));
        S.up = 0.85;
        S.thump = max(0, sin(t * 5)) * 0.35;
        B.hx = 0.45 - 0.75 * ease(smooth(5.2, 7.5, t));
        B.hy = 0.25 + 0.55 * ease(smooth(5.2, 7.5, t));
        if (pulse(t, 0.7)) talk(null, 'Hana', 'H92', 5.6);
        if (pulse(t, 7.2)) talk(null, 'Grandmother', 'K14', 3);
      },
    );

    /* 7. four stones */
    ash.off();
    fires(0);
    const eye = (i, r, y, s = 0) => {
      const q = place.statues[i],
        f = [sin(q.a), cos(q.a)];
      return [q.x + f[0] * r - f[1] * s, y, q.z + f[1] * r + f[0] * s];
    };
    const still = (i, y, r = 3, s = 0.7) =>
      move(eye(i, r, y - 0.35, s), eye(i, r - 0.15, y - 0.33, s), eye(i, 0, y), undefined, 36);
    H2.hide();
    st.hideDog = true;
    const fill = (i, I) => {
      const e = eye(i, 2.1, 2.1, i === 1 ? -1.3 : 1.3);
      X.headlight(...e, I, 0xffc9a0);
    };
    fill(0, 0.7);
    yield* shot(2.1, still(0, 1.75));
    fill(1, 1.6);
    yield* shot(1.9, still(1, 1.65, 3, -0.8));
    fill(2, 1.6);
    yield* shot(1.9, still(2, 1.75));
    // the same picture as the first one of the morning
    turned(1);
    X.headlight(0, 0, 0, 0);
    yield* shot(
      4.6,
      move(
        [RX - 12.35, 2.35, 1.75],
        [RX - 12.25, 2.32, 1.68],
        [RX - 4, 1.05, -1.3],
        [RX - 4, 1.05, -1.3],
        42,
        40,
        0.3,
      ),
      null,
      (t) => {
        if (pulse(t, 1.8)) snd.play('bell_small', { g: 0.18, x: 0.3 });
      },
    );
    st.hideDog = false;

    /* 8. home, through the forest */
    X.world('woods');
    st.place = 'woods';
    X.rain(false);
    const walk = (s, dt) => {
      const p = woodsPath.along(s);
      H2.x = p.x;
      H2.z = p.z;
      const w = p.a + PI;
      H2.a = dt ? H2.a + atan2(sin(w - H2.a), cos(w - H2.a)) * min(1, dt * 3) : w;
      H2.v = 0.95;
      D.x = H2.x;
      D.z = H2.z;
      return p;
    };
    let s0 = 66;
    H2.stand(WX0(s0).x, WX0(s0).z, 0);
    H2.opt = { down: 0.15, grief: 0.1 };
    st.cry = false;
    walk(s0, 0);
    free();
    lay('carried');
    D.wet = 0.55;
    D.sleep = 1;
    const hold = () => {
      const a = H2.a,
        w = (l, y, f) =>
          V(H2.x + cos(a) * l + sin(a) * f, y + H2.m.body.position.y, H2.z - sin(a) * l + cos(a) * f),
        F = (l, y, f) => V(cos(a) * l + sin(a) * f, y, -sin(a) * l + cos(a) * f);
      B.hands[0] = {
        at: w(0.02, 0.79, 0.27),
        f: F(0.9, 0, 0.25),
        n: F(0, 1, -0.2),
        pole: V(-0.7, -0.6, -0.5),
        now: 1,
      };
      B.hands[1] = {
        at: w(0.04, 1.1, 0.33),
        f: F(-0.9, 0.2, 0.1),
        n: F(0, 0, -1),
        pole: V(0.7, -0.6, -0.3),
        now: 1,
      };
    };
    dawn(1, [13, 7, -4], 1.1);
    light.at(H2.x, H2.z + 6, 1);
    let foot = 0;
    const go = (s, t, env) => {
      walk(s - t * 0.95, h.dt);
      hold();
      scene.environmentRotation.y = env; // the bright side of the sky is where the sun is, not in the puddles
      if (((t * 1.55) | 0) !== foot) {
        foot = (t * 1.55) | 0;
        snd.play('step_leaves', { g: 0.45, x: foot % 2 ? 0.06 : -0.06 });
      }
    };
    // near her: r metres away, w to the side of straight ahead
    const near = (r, w, y, ly, lx) => {
      const a = H2.a;
      return {
        pos: [H2.x + sin(a + w) * r, y, H2.z + cos(a + w) * r],
        look: [H2.x + cos(a) * lx, ly, H2.z - sin(a) * lx],
      };
    };
    yield* shot(
      4.4,
      (k) => {
        const p = WX0(s0 - 1.2);
        return {
          pos: [p.x + 0.55, 0.75 + k * 0.1, p.z - 1.9],
          look: [p.x - 0.05, 1.05, p.z + 6],
          fov: 40,
          hand: 0.8,
        };
      },
      null,
      (t) => {
        go(s0 - 1.6, t, PI);
        if (pulse(t, 0.8)) talk(null, 'Hana', 'H93', 3.7);
      },
    );
    s0 -= 9;
    walk(s0, 0);
    light.at(H2.x, H2.z, 1);
    H2.opt = { look: 0.3, down: 0.05, grief: 0.1 };
    yield* shot(
      3.8,
      (k) => ({ ...near(1.42 - k * 0.1, -0.2, 1.4, 1.22, 0.07), fov: 36, hand: 1 }),
      null,
      (t) => {
        go(s0, t, 0);
        S.up = 0.75; // cheek to cheek
      },
    );
    // and over her shoulder he looks back
    S.up = 0;
    H2.opt = { down: 0.1 };
    yield* shot(
      5.2,
      (k) => ({ ...near(1.25 + k * 0.22, PI - 0.3, 1.38, 1.27, 0.1), fov: 34, hand: 0.8 }),
      null,
      (t) => {
        go(s0 - 3.6, t, PI);
        D.sleep = t > 1.5 ? 0 : 1;
        S.up = ease(smooth(1.7, 2.9, t));
      },
    );

    /* 9. the village below, awake */
    village.show(true);
    st.hideDog = true;
    H2.hide();
    const v = (x, y, z) => [VILLAGE.x + x, VILLAGE.y + y, VILLAGE.z + z];
    let rung = 0;
    yield* shot(
      7,
      move(v(-1.7, 4.7, -2.6), v(-0.6, 4.3, -1.4), v(-1.2, -0.3, 14), v(-0.3, -0.5, 14), 48, 43, 0.3),
      null,
      (t) => {
        if (t > 0.3 && t > rung) {
          rung = t + 1.9;
          snd.play('bell_small', { g: 0.07, r: 0.6 });
          snd.birds();
        }
      },
    );
    village.show(false);
    st.hideDog = false;

    /* 10. weeks later */
    X.black(3.4);
    X.chapterTitle('Some weeks later');
    h.begin(); // one press on skip skips the clearing, not the whole ending
    yield* evening();
    h.done();
    X.chapterTitle(''); // a skipped evening must not leave it over the card
    X.finish();
    while (true) yield;
  }
  const WX0 = (s) => woodsPath.along(s);

  function* evening() {
    st.air = 'evening';
    X.dawn(0);
    light.at(0, 0, 0);
    place.reset();
    X.world('house');
    st.place = 'house';
    X.rain(false);
    X.dark(1);
    X.headlight(0, 0, 0, 0);
    st.clock = '9:40 pm';
    R.heal();
    D.wet = 0;
    dog.U.uWet.value = 0;
    fur.value = 1;
    old.forEach((o) => (o.visible = false));
    collar.visible = true;
    free();
    const L = kit.L;
    kit.show(true);
    // the clock goes forwards, the tea steams upwards, a moth is at the lamp
    const W = h.wrong;
    W.true();
    W.moth = { x: L.x, y: 0.5, z: L.z, k: 1 };
    X.house.lamps.push(kit.lamp);
    X.fresh?.();
    // she sits on a cane stool by the bed, he sleeps across her feet
    H2.stand(kit.stool.x, kit.stool.z, kit.a);
    H2.opt = { down: 0.5, grief: 0 };
    dogAt(kit.dog.x, kit.dog.z, kit.dog.a);
    lay('curled');
    D.sleep = 1;
    const pet = (t) => {
      const g = 0.5 + 0.5 * sin(t * 1.5 - 1.2);
      B.hands[0] = {
        at: V(D.x - 0.02 + g * 0.1, 0.36 - 0.02 * g, D.z + 0.02),
        f: V(0.6, -0.3, 0.4),
        n: V(0, -1, 0),
        pole: V(-0.8, 0.2, -0.3),
        sp: 6,
      };
      B.hands[1] = {
        at: V(H2.x + 0.16, 0.56, H2.z + 0.3),
        f: V(-0.3, -0.1, 1),
        n: V(0, -1, 0),
        pole: V(1, 0, -0.3),
      };
      Object.assign(B, { on: 1, sit: 1, H: 0.46, p: 0.55, hx: 0.35, hy: -0.12 });
    };
    let t0 = 0;
    yield* shot(0.9, move([0, 1, 0], [0, 1, 0], [-4, 0.5, -3]), null, () => pet((t0 += h.dt)));
    yield* shot(
      7,
      move([-1.55, 1.25, -1.35], [-1.85, 1.12, -1.5], [-3.8, 0.42, -2.75], undefined, 44, 40, 0.5),
      null,
      (t) => {
        pet((t0 += h.dt));
        if (pulse(t, 2.6)) X.chapterTitle('');
      },
    );
    yield* shot(
      5,
      () => ({ pos: [D.x + 0.98, 0.33, D.z + 0.42], look: [D.x + 0.16, 0.19, D.z], fov: 36, hand: 0.5 }),
      null,
      (t) => {
        pet((t0 += h.dt));
        S.thump = 0.5 * smooth(2, 2.6, t) * smooth(4, 3.2, t);
        if (pulse(t, 2.3)) snd.play('bell_small', { g: 0.1 });
      },
    );
    // the lamp
    yield* shot(
      5,
      move([-2.35, 0.95, -1.3], [-2.42, 0.93, -1.42], [-3.3, 0.62, -3.05], undefined, 44, 42, 0.4),
      null,
      (t) => {
        const k = ease(smooth(1.2, 2.3, t));
        pet(t0);
        B.p = mix(0.55, 0.52, k);
        B.tw = -0.25 * k;
        B.hands[1] = {
          at: V(L.x - 0.12, 0.47, L.z + 0.09),
          f: V(1, -0.1, 0.1),
          n: V(0, 0, -1),
          pole: V(0.8, -0.3, -0.4),
          sp: 4,
        };
        if (pulse(t, 0.5)) talk(null, 'Hana', 'H94', 2.2);
        kit.k = W.moth.k = 1 - smooth(2.6, 3.7, t);
        if (pulse(t, 2.6)) snd.play('latch', { g: 0.12, r: 1.4 });
      },
    );
    kit.k = 0;
    W.moth = null;
    W.ticks = 0;
    W.set(284);
    st.clock = '4:44 am';
    X.black(2.6);
    let nt = 0;
    H2.opt = {};
    free();
    yield* shot(2.6, move([-1.6, 0.5, -1.6], [-1.6, 0.5, -1.6], [-4, 0.3, -3]), null, (t) => {
      if (pulse(t, 0.7)) X.chapterTitle('', '4:44 am');
      if (pulse(t, 2.3)) X.chapterTitle('');
      if (pulse(t, 0.2)) night((nt = 1));
    });
    if (!nt) {
      // skipped: the night comes all the same, and the last thing is seen
      night();
      X.black(0.7);
    }
    X.chapterTitle('');
    h.begin();
    /* 11. he lifts his head */
    yield* shot(
      5.4,
      () => ({ pos: [D.x + 0.92, 0.36, D.z - 0.36], look: [D.x + 0.1, 0.3, D.z - 0.08], fov: 36, hand: 0.4 }),
      null,
      (t) => {
        if (pulse(t, 1.2)) snd.hush(8, 4);
        if (t > 1.9) D.sleep = 0;
        S.up = ease(smooth(2.2, 3, t));
        S.look = ease(smooth(3.7, 4.7, t));
        if (pulse(t, 2.25)) snd.play('bell_small', { g: 0.14 });
      },
    );
    const hd = V();
    yield* shot(
      6.4,
      (k) => ({ pos: [-2.86, 1.0, -1.4 - k * 0.1], look: [-3.8, 0.2, -3.5], fov: 42 - k * 4, hand: 0.4 }),
      null,
      (t) => {
        S.up = 1;
        S.look = 1;
        st.sniff = t > 0.9 ? 1 : 0;
        H2.m.head.getWorldPosition(hd);
        if (t > 3.4) st.trace = { x: hd.x, z: hd.z };
        if (pulse(t, 3.2)) snd.play('hum_mouth', { g: 0.35, x: -0.1 });
        if (pulse(t, 4.6)) talk(null, 'Hana', 'H95', 3.1);
      },
    );
    st.sniff = 0;
    st.trace = null;
    /* 12. the clock on the wall. It stops. Then it goes back one minute */
    X.headlight(-4.7, 1.75, -3.1, 0.5, 0x9db8ff);
    W.ticks = 0.16;
    yield* shot(
      6.2,
      move([-4.62, 1.2, -3.2], [-4.9, 1.3, -3.42], [-5.85, 1.42, -3.72], undefined, 40, 32, 0.3),
      null,
      (t) => {
        if (t > 2.45) W.ticks = W.swing = 0;
        if (pulse(t, 1.6)) snd.hush(5, 0.8);
        W.set(284 - smooth(4.3, 4.42, t));
        if (pulse(t, 4.3)) snd.tock();
      },
    );
    X.black(60);
    snd.play('hum_mouth', { g: 0.3, r: 0.86 });
    yield* shot(2.2, move([-1.6, 0.5, -1.6], [-1.6, 0.5, -1.6], [-4, 0.3, -3]));
  }
  // she is in bed, he is on the floor beside it
  const night = () => {
    if (H2.after === bodily) H2.after = before;
    H2.lay();
    H2.root.visible = true;
    dogAt(-3.35, -2.4, 2.45);
    kit.night();
    lay('curled');
    D.sleep = 1;
    X.headlight(-3.6, 0.95, -4.35, 0.8, 0x9db8ff);
  };

  function reset() {
    D.pose = null;
    D.dead = 0;
    if (H2.after === bodily) H2.after = before;
    free();
    st.air = null;
    st.sniff = 0;
    st.trace = null;
    fur.value = 0;
    collar.visible = false;
    old.forEach((o) => (o.visible = true));
    kit.show(false);
    village.show(false);
    const i = X.house.lamps.indexOf(kit.lamp);
    if (i >= 0) {
      X.house.lamps.splice(i, 1);
    }
    if (light.k || light.v || ash.v) {
      X.dawn(0);
      st.clock = null;
    }
    ash.off();
    light.at(0, 0, 0);
    turned(0);
  }
  return {
    run,
    reset,
    update(dt) {
      ash.tick(dt, h.T);
      light.tick(dt, h.T);
      kit.tick(dt, h.T);
      village.tick(h.T);
    },
    T: { evening, B, S },
  };
}

/* ---------- a scar that has been sewn: the coat is short there, the skin is pink, the thread is black ---------- */
function makeScar(m) {
  const u = { value: 0 },
    old = m.onBeforeCompile;
  m.onBeforeCompile = (s, r) => {
    old.call(m, s, r);
    s.uniforms.uScar = u;
    s.fragmentShader = s.fragmentShader
      .replace('varying vec3 vB;', 'varying vec3 vB;\nuniform float uScar;')
      .replace(
        '#include <specularmap_fragment>',
        `if(uScar>.5&&vB.x<-.03){ vec2 p=vB.zy-vec2(.045,.40); float x=p.x*.87+p.y*.5,y=p.y*.87-p.x*.5+.012*sin(x*26.);
          if(uScar>1.5){ // the night it happened: a cut, and the coat round it stuck together and dark
            float w=.5+.5*sin(vB.z*150.+sin(vB.y*90.)*2.), n=.5+.5*sin(vB.z*61.+vB.y*47.)*sin(vB.y*83.-vB.z*29.);
            float stain=smoothstep(.075+.03*n,.02,abs(y)+max(0.,abs(x)-.06))*(.55+.45*w), run=smoothstep(.55,.9,w)*smoothstep(-.14,0.,p.y)*step(p.y,0.)*smoothstep(.09,.06,abs(p.x));
            float cutl=smoothstep(.007,.003,abs(y))*step(abs(x),.075);
            diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.20,.035,.028),max(stain,run*.6)*.8); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.05,.004,.004),cutl); }
          else {
          float bald=smoothstep(1.05,.5,length(vec2(x/.12,y/.05))+.12*sin(x*90.)*sin(y*110.)); if(vS>1.-bald*.82)discard;
          float ln=smoothstep(.0045,.002,abs(y))*step(abs(x),.085), k=fract(x/.021)-.5, st=smoothstep(.11,.06,abs(k))*step(abs(y),.013)*step(abs(x),.082);
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.62,.46,.42),bald*.6); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.22,.05,.05),ln*bald); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.012),st*bald); } }
#include <specularmap_fragment>`,
      );
  };
  m.needsUpdate = true;
  return u;
}

/* ---------- ash: what is left of him comes down like snow ---------- */
function makeAsh(scene) {
  const N = 900,
    g = new THREE.BufferGeometry(),
    a = new Float32Array(N * 4).map(() => random());
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
  g.setAttribute('s', new THREE.BufferAttribute(a, 4));
  const u = { uT: { value: 0 }, uK: { value: 0 }, uC: { value: V() }, uPx: { value: 900 } },
    o = new THREE.Points(
      g,
      new THREE.ShaderMaterial({
        uniforms: u,
        transparent: true,
        depthWrite: false,
        vertexShader:
          'attribute vec4 s;uniform float uT,uK,uPx;uniform vec3 uC;varying float r,l,k;void main(){float v=.16+s.w*.2,f=fract(s.y-uT*v/6.5);float ph=s.x*40.;vec3 p=uC+vec3((s.x-.5)*17.+sin(uT*.6+ph)*.35,f*6.5,(s.z-.5)*17.+cos(uT*.5+ph*1.7)*.35);r=uT*(s.w-.5)*2.4+ph;l=.07+.24*fract(s.w*7.3);k=uK*smoothstep(0.,.03,f);vec4 q=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*q;gl_PointSize=clamp((.016+.045*s.w*s.w)*uPx/max(.3,-q.z),1.,26.);if(k<.01||-q.z<.35)gl_Position=vec4(9.);}',
        fragmentShader:
          'varying float r,l,k;void main(){vec2 p=gl_PointCoord-.5;float c=cos(r),n=sin(r);p=vec2(p.x*c-p.y*n,(p.x*n+p.y*c)*(1.35+.9*sin(r*1.7)));float e=length(p)+.10*sin(atan(p.y,p.x)*3.+r)+.05*sin(atan(p.y,p.x)*7.);gl_FragColor=vec4(vec3(l*.95,l,l*1.06),k*smoothstep(.40,.28,e)*.9);}',
      }),
    );
  o.frustumCulled = false;
  o.layers.set(1);
  o.renderOrder = 6;
  o.visible = false;
  scene.add(o);
  const api = {
    v: 0,
    want: 0,
    on(x, z, now) {
      u.uC.value.set(x, 0, z);
      api.want = 1;
      if (now) api.v = 1;
    },
    off() {
      api.want = api.v = 0;
    },
    tick(dt, t) {
      api.v += (api.want - api.v) * min(1, dt * 1.5);
      o.visible = api.v > 0.01;
      u.uK.value = api.v;
      u.uT.value = t % 3000;
      u.uPx.value = innerHeight * 1.3;
    },
  };
  return api;
}

/* ---------- the sun behind the bamboo: a warm sky and shafts in the mist ---------- */
function makeLight(scene) {
  const g = new THREE.Group(),
    uK = { value: 0 },
    uT = { value: 0 },
    mat = (
      fs,
      vs = 'varying vec2 u;varying vec3 w;void main(){u=uv;vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
    ) =>
      new THREE.ShaderMaterial({
        uniforms: { uK, uT },
        transparent: true,
        depthWrite: false,
        side: 2,
        blending: THREE.AdditiveBlending,
        vertexShader: vs,
        fragmentShader: 'varying vec2 u;varying vec3 w;uniform float uK,uT;' + fs,
      });
  const glow = new THREE.Mesh(
    new THREE.PlaneGeometry(64, 30),
    mat(
      'void main(){vec2 p=(u-vec2(.5,.36))*vec2(64.,30.);float d=length(p*vec2(1.,1.5));gl_FragColor=vec4((vec3(1.,.42,.15)*exp(-d*.13)*.5+vec3(1.,.72,.42)*exp(-d*.45)*.9)*uK,1.);}',
    ),
  );
  glow.position.set(33, 5, 6);
  glow.rotation.y = -PI / 2 - 0.18;
  g.add(glow);
  const pos = [],
    uv = [],
    ix = [],
    dir = V(-13, -4.6, -2.4).normalize();
  let sd = 5;
  const rnd = () => ((sd = (sd * 16807) % 2147483647), sd / 2147483647);
  for (let i = 0; i < 22; i++) {
    const a = V(15 + rnd() * 3, 5.2 + rnd() * 3.4, -11 + i * 1.02 + rnd() * 0.6),
      L = 15 + rnd() * 8,
      w = 0.16 + rnd() * rnd() * 0.75;
    for (const s of [
      V(0, 1, 0),
      V()
        .crossVectors(dir, V(0, 1, 0))
        .normalize(),
    ]) {
      const o = pos.length / 3,
        b = a.clone().addScaledVector(dir, L);
      for (const [p, v] of [
        [a, 0],
        [b, 1],
      ])
        for (const q of [-1, 1]) {
          pos.push(p.x + s.x * w * q * (1 + v), p.y + s.y * w * q * (1 + v), p.z + s.z * w * q * (1 + v));
          uv.push(q * 0.5 + 0.5, v);
        }
      ix.push(o, o + 1, o + 2, o + 1, o + 3, o + 2);
    }
  }
  const sg = new THREE.BufferGeometry();
  sg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  sg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  sg.setIndex(ix);
  g.add(
    new THREE.Mesh(
      sg,
      mat(
        'void main(){float a=pow(max(0.,1.-abs(u.x-.5)*2.),1.8)*smoothstep(0.,.12,u.y)*smoothstep(1.,.35,u.y);a*=.62+.38*sin(w.x*.7+w.z*1.9+uT*.12);a*=smoothstep(.6,3.5,distance(cameraPosition,w))*smoothstep(-.1,.7,w.y);gl_FragColor=vec4(vec3(1.,.62,.34)*a*.2*uK,1.);}',
      ),
    ),
  );
  g.traverse((o) => {
    o.frustumCulled = false;
    o.layers.set(1);
    o.renderOrder = 6;
  });
  glow.renderOrder = -5;
  g.visible = false;
  scene.add(g);
  const api = {
    k: 0,
    v: 0,
    at(x, z, k) {
      g.position.set(x, 0, z);
      api.k = api.v = k;
    },
    tick(dt, t) {
      api.v += (api.k - api.v) * min(1, dt * 2);
      uK.value = api.v;
      uT.value = t % 3000;
      g.visible = api.v > 0.005;
    },
  };
  return api;
}

/* ---------- the stone dog can turn his head ---------- */
function bendStone(m, H, axis) {
  const g = m.geometry,
    p = g.attributes.position,
    n = g.attributes.normal,
    p0 = p.array.slice(),
    n0 = n.array.slice();
  let now = 0;
  return (k) => {
    if (k === now) return;
    now = k;
    p.array.set(p0);
    n.array.set(n0);
    if (k) {
      // the garland turns with the neck, about the same axis as the stone
      const zc = axis;
      for (let i = 0; i < p.count; i++) {
        const y = p0[i * 3 + 1] / H,
          a = -1.0 * smooth(0.6, 0.76, y),
          c = cos(a),
          s = sin(a),
          x = p0[i * 3],
          z = p0[i * 3 + 2] - zc,
          nx = n0[i * 3],
          nz = n0[i * 3 + 2];
        p.array[i * 3] = x * c + z * s;
        p.array[i * 3 + 2] = z * c - x * s + zc;
        n.array[i * 3] = nx * c + nz * s;
        n.array[i * 3 + 2] = nz * c - nx * s;
      }
    }
    p.needsUpdate = n.needsUpdate = true;
  };
}

/* ---------- a collar: thick brown leather, white stitches, a buckle, one small brass bell ---------- */
function makeCollar() {
  const g = new THREE.Group(),
    R = 0.134,
    W = 0.017,
    std = (color, roughness, o = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...o }),
    band = new THREE.Mesh(
      new THREE.LatheGeometry(
        [
          [R - 0.004, -W],
          [R + 0.001, -W],
          [R + 0.004, -W * 0.75],
          [R + 0.0045, 0],
          [R + 0.004, W * 0.75],
          [R + 0.001, W],
          [R - 0.004, W],
        ].map((p) => new THREE.Vector2(...p)),
        72,
      ),
      std(0x4a2512, 0.55),
    ),
    thread = std(0xb8a07a, 0.9),
    brass = std(0xb98a3c, 0.28, { metalness: 1 });
  g.add(band);
  const st = new THREE.InstancedMesh(
      new THREE.CapsuleGeometry(0.0009, 0.0055, 2, 5).rotateZ(PI / 2),
      thread,
      104,
    ),
    o = new THREE.Object3D();
  for (let i = 0; i < 104; i++) {
    const a = ((i >> 1) / 52) * PI * 2,
      r = R + 0.0046;
    o.position.set(sin(a) * r, (i % 2 ? 1 : -1) * W * 0.68, cos(a) * r);
    o.rotation.set(0, a, 0);
    o.updateMatrix();
    st.setMatrixAt(i, o.matrix);
  }
  g.add(st);
  const bell = new THREE.Group();
  bell.add(
    new THREE.Mesh(new THREE.SphereGeometry(0.0155, 24, 18), brass),
    new THREE.Mesh(new THREE.TorusGeometry(0.0157, 0.0013, 8, 30).rotateX(PI / 2), brass),
    new THREE.Mesh(new THREE.TorusGeometry(0.005, 0.0014, 8, 18), brass),
    new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.0022, 0.004), std(0x080503, 1)),
  );
  bell.children[2].position.y = 0.019;
  bell.children[3].position.set(0, -0.0125, 0.0085);
  bell.position.set(0, -0.034, R + 0.008);
  g.add(bell);
  g.position.set(0, -0.027, 0.049);
  g.rotation.x = -0.62;
  g.scale.set(1.0, 1, 1.15);
  g.traverse((q) => (q.castShadow = q.receiveShadow = true));
  return g;
}

/* ---------- one evening: a cane stool, a hurricane lamp on a small trunk ---------- */
function makeEvening(scene) {
  const g = new THREE.Group(),
    std = (color, roughness, o = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...o }),
    lathe = (P, m, n = 32) => {
      const o = new THREE.Mesh(
        new THREE.LatheGeometry(
          P.map((p) => new THREE.Vector2(...p)),
          n,
        ),
        m,
      );
      o.castShadow = o.receiveShadow = true;
      return o;
    },
    stool = { x: -3.42, z: -3.0 },
    L = { x: -3.02, z: -3.12 };
  const cane = std(0x8a5c30, 0.7, { side: 2 }),
    rope = std(0x5a2318, 0.9);
  // the stool: canes that cross, two rings, a woven seat
  const st = new THREE.Group();
  for (let i = 0; i < 36; i++)
    for (const s of [-1, 1]) {
      const a = (i / 36) * PI * 2,
        b = a + s * 1.1,
        r = 0.19,
        P = [
          V(sin(a) * r, 0.02, cos(a) * r),
          V(sin((a + b) / 2) * r * 0.62, 0.2, cos((a + b) / 2) * r * 0.62),
          V(sin(b) * r, 0.38, cos(b) * r),
        ],
        m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P), 8, 0.0055, 5), cane);
      m.castShadow = true;
      st.add(m);
    }
  for (const [y, r, m] of [
    [0.02, 0.19, rope],
    [0.2, 0.125, rope],
    [0.385, 0.19, rope],
  ]) {
    const q = new THREE.Mesh(new THREE.TorusGeometry(r, 0.014, 10, 40).rotateX(PI / 2), m);
    q.position.y = y;
    st.add(q);
  }
  const seat = lathe(
    [
      [0, 0.392],
      [0.12, 0.396],
      [0.185, 0.388],
      [0.19, 0.37],
    ],
    std(0x9a7038, 0.85),
  );
  st.add(seat);
  st.position.set(stool.x, 0, stool.z);
  g.add(st);
  // a tin trunk for the lamp
  const tin = std(0x1d3a3c, 0.45, { metalness: 0.5 }),
    box = (w, H, d, x, y, z, m) => {
      const o = new THREE.Mesh(new THREE.BoxGeometry(w, H, d), m);
      o.position.set(x, y, z);
      o.castShadow = o.receiveShadow = true;
      g.add(o);
    };
  box(0.46, 0.27, 0.3, L.x + 0.05, 0.135, L.z - 0.02, tin);
  box(0.48, 0.05, 0.32, L.x + 0.05, 0.285, L.z - 0.02, tin);
  const iron = std(0x20201f, 0.4, { metalness: 0.8 });
  box(0.05, 0.06, 0.012, L.x + 0.05, 0.26, L.z + 0.145, iron);
  // the lamp
  const lamp = new THREE.Group(),
    red = std(0x5c1410, 0.4, { metalness: 0.4 }),
    glass = new THREE.MeshPhysicalMaterial({
      color: 0xffe2b0,
      roughness: 0.08,
      transparent: true,
      opacity: 0.16,
      emissive: 0xff9a40,
      emissiveIntensity: 0.25,
      side: 2,
      depthWrite: false,
    }),
    flame = new THREE.MeshStandardMaterial({ color: 0, emissive: 0xffa040, emissiveIntensity: 9 });
  lamp.add(
    lathe(
      [
        [0, 0],
        [0.07, 0],
        [0.074, 0.012],
        [0.068, 0.045],
        [0.03, 0.058],
        [0.03, 0.075],
        [0.045, 0.082],
        [0, 0.085],
      ],
      red,
    ),
  );
  const gl = lathe(
    [
      [0.032, 0.083],
      [0.05, 0.115],
      [0.052, 0.14],
      [0.036, 0.185],
      [0.032, 0.2],
    ],
    glass,
  );
  gl.castShadow = false;
  lamp.add(gl);
  const cap = lathe(
    [
      [0.04, 0.198],
      [0.036, 0.215],
      [0.022, 0.222],
      [0.022, 0.25],
      [0.03, 0.255],
      [0, 0.27],
    ],
    red,
  );
  cap.castShadow = false;
  lamp.add(cap);
  for (const s of [-1, 1]) {
    const c = new THREE.CatmullRomCurve3([
      V(s * 0.066, 0.03, 0),
      V(s * 0.085, 0.09, 0),
      V(s * 0.078, 0.2, 0),
      V(s * 0.022, 0.24, 0),
    ]);
    lamp.add(new THREE.Mesh(new THREE.TubeGeometry(c, 14, 0.0045, 6), red));
  }
  const bail = new THREE.Mesh(new THREE.TorusGeometry(0.082, 0.0018, 6, 30, PI), iron);
  bail.position.y = 0.2;
  bail.rotation.x = 0.5;
  lamp.add(bail);
  const key = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.004, 14).rotateX(PI / 2), iron);
  key.position.set(-0.02, 0.066, 0.05);
  lamp.add(key);
  const fl = new THREE.Mesh(new THREE.SphereGeometry(0.012, 14, 12), flame);
  fl.scale.set(0.8, 2, 0.5);
  fl.position.y = 0.115;
  lamp.add(fl);
  lamp.position.set(L.x, 0.31, L.z);
  lamp.rotation.y = 0.3;
  g.add(lamp);
  g.visible = false;
  scene.add(g);
  const api = {
    k: 1,
    L,
    stool,
    a: 0.25,
    dog: { x: -3.5, z: -2.48, a: PI / 2 + 0.25 },
    lamp: {
      l: { position: V(L.x, 0.5, L.z + 0.05), distance: 6.5, intensity: 0, color: 0xffa04c },
      mat: flame,
      I: 2.4,
      x: L.x,
      z: L.z,
      on: 1,
      seed: 2,
      E: 5,
    },
    // the stool is put away for the night
    night() {
      st.position.set(-2.0, 0, -4.3);
    },
    show(v) {
      g.visible = v;
      st.position.set(stool.x, 0, stool.z);
      api.k = 1;
    },
    tick(dt, t) {
      if (!g.visible) return;
      const f = api.k * (0.96 + 0.04 * sin(t * 11) * sin(t * 4.3));
      api.lamp.I = 2.4 * f;
      glass.emissiveIntensity = 0.25 * f;
      fl.scale.set(0.8 * f, 2 * f, 0.5 * f);
      fl.visible = api.k > 0.02;
    },
  };
  return api;
}
