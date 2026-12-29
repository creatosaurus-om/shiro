// Chapter 2 and 3: what hiding looks like from the inside, what he does when he finds your hiding place,
// and the director that decides which small wrong thing happens next.
import * as THREE from 'three';
import { clamp, mix, smooth } from './sdf.js';
const { sin, cos, atan2, hypot, PI, max, min, abs, random } = Math,
  far = (a, b) => hypot(a.x - b.x, a.z - b.z),
  wrap = (a) => ((((a + PI) % (2 * PI)) + 2 * PI) % (2 * PI)) - PI;

export function makeProwl(h, k0) {
  const { X, st, D, C, house, man, H2, snd } = h,
    { scene } = X,
    { pr, say, after, setDoor, face, pan } = k0,
    V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

  /* ================= inside the cupboard: a real slatted door in front of the eyes ================= */
  const box = new THREE.Group(),
    tex = (o) => {
      const m = house.mats.timber.clone();
      m.color.set(o);
      return m;
    },
    dark = tex(0x6a4a34),
    edge = tex(0xa07a58);
  {
    const b = (w, hh, d, x, y, z, m = dark, rx = 0) => {
      const g = new THREE.BoxGeometry(w, hh, d),
        u = g.attributes.uv,
        s = random();
      for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * max(w, d) + s, u.getY(i) * hh + s);
      const o = new THREE.Mesh(g, m);
      o.position.set(x, y, z);
      o.rotation.x = rx;
      o.receiveShadow = true;
      box.add(o);
    };
    for (const s of [-1, 1]) b(0.03, 1.4, 0.76, s * 0.44, 0.65, 0.15);
    // a wide door on the left, a narrow one on the right, and the crack between them
    for (const [x0, x1] of [
      [-0.42, 0.155],
      [0.172, 0.42],
    ]) {
      for (const x of [x0 + 0.022, x1 - 0.022]) b(0.044, 1.3, 0.03, x, 0.65, 0.5, edge);
      for (let i = -5; i < 7; i++) b(x1 - x0, 0.052, 0.012, (x0 + x1) / 2, 0.61 + i * 0.106, 0.5, edge, 0.5);
    }
    b(0.92, 0.04, 0.76, 0, 0.02, 0.15);
    b(0.92, 0.04, 0.76, 0, 1.29, 0.15);
  }
  // breath on the wood, and dust in the light that comes through
  const glow = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const x = c.getContext('2d'),
      g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, '#ffff');
    g.addColorStop(0.45, '#fff6');
    g.addColorStop(1, '#fff0');
    x.fillStyle = g;
    x.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  })();
  const fog = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({
        map: glow,
        color: 0x8d9cb4,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        fog: false,
      }),
    ),
    N = 70,
    dustP = new Float32Array(N * 3),
    dustV = [...Array(N)].map(() => [random() * 6.3, 0.3 + random(), random() * 6.3]),
    dust = new THREE.Points(
      new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(dustP, 3)),
      new THREE.PointsMaterial({
        map: glow,
        size: 0.0055,
        color: 0xb9a78c,
        transparent: true,
        opacity: 0.35,
        depthWrite: false,
        fog: false,
      }),
    );
  dust.frustumCulled = false;
  // one soft light in the air: over a hiding place, or before him when he walks away
  const air = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glow,
      transparent: true,
      depthWrite: false,
      fog: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  air.visible = false;
  air.renderOrder = 5;
  scene.add(air);
  const halo = (x, y, z, size, o, c, solid = true) => {
    air.visible = x !== undefined;
    if (!air.visible) return;
    air.position.set(x, y, z);
    air.scale.setScalar(size);
    air.material.opacity = o;
    air.material.color.set(c);
    air.material.depthTest = solid;
  };
  const hideG = new THREE.Group();
  hideG.add(fog, dust);
  box.visible = hideG.visible = false;
  scene.add(box, hideG);
  let hidT = 0,
    out = 0;
  // where the eyes are, and how far they can turn
  const eyes = (q) => {
    const f = [sin(q.yaw), cos(q.yaw)];
    return q.kind === 'cupboard' ? [q.x + f[0] * 0.26, 0.56, q.z + f[1] * 0.26] : q.cam;
  };
  function inside(q) {
    hidT = 0;
    out = 0.4;
    box.visible = q.kind === 'cupboard';
    box.position.set(q.x, X.floorY(q.x), q.z);
    box.rotation.y = q.yaw;
    X.veil(q.kind === 'cupboard' ? 'close' : q.kind);
    hideG.visible = true;
    for (let i = 0; i < N; i++) {
      dustP[i * 3] = (random() - 0.5) * 0.7;
      dustP[i * 3 + 1] = (random() - 0.5) * 0.5;
      dustP[i * 3 + 2] = 0.16 + random() * 0.5;
    }
    hideG.position.set(...eyes(q));
    hideG.rotation.y = q.yaw;
  }
  function outside() {
    box.visible = hideG.visible = false;
    X.veil('');
    X.headlight(0, 0, 0, 0);
  }
  function hiding(dt, fear) {
    hidT += dt;
    // one breath every three seconds; held when he is right in front
    const hold = pr.sc ? 1 : 0;
    out = (out + dt * (0.31 + fear * 0.25) * (hold ? 0.35 : 1)) % 1;
    const e = smooth(0.0, 0.3, out) * smooth(1, 0.35, out);
    fog.material.opacity = e * (hold ? 0.05 : 0.15);
    const s = 0.16 + 0.2 * smooth(0, 0.7, out);
    fog.scale.set(s * 1.3, s, 1);
    fog.position.set(0.01, -0.12 - 0.02 * out, 0.225);
    const a = dust.geometry.attributes.position;
    for (let i = 0; i < N; i++) {
      const v = dustV[i];
      a.array[i * 3] += sin(hidT * 0.31 * v[1] + v[0]) * dt * 0.012;
      a.array[i * 3 + 1] += (cos(hidT * 0.23 + v[2]) * 0.006 - 0.004) * dt * 2 + e * dt * 0.012 * (i % 3);
      a.array[i * 3 + 2] += sin(hidT * 0.19 + v[2]) * dt * 0.008;
      if (a.array[i * 3 + 1] < -0.28) a.array[i * 3 + 1] = 0.26;
    }
    a.needsUpdate = true;
  }

  /* ================= his body: kneeling, a hand laid on something, his eye brought to a place ================= */
  // low 0..1 knees; hand = world point for his free hand; eye = world point for his right eye; roll of the head
  const P = { low: 0, hand: null, hk: 0, eye: null, ek: 0, roll: 0, rk: 0, nod: 0, still: 0 };
  const calmBody = () => Object.assign(P, { low: 0, hand: null, eye: null, roll: 0, nod: 0 });
  const q0 = new THREE.Quaternion(),
    a0 = V3(),
    b0 = V3(),
    t0 = V3();
  let low = 0;
  // when the head comes up from between the knees you could see through his collar
  const throat = new THREE.Mesh(
    new THREE.SphereGeometry(1, 16, 12),
    new THREE.MeshStandardMaterial({ color: 0x14100f, roughness: 1 }),
  );
  throat.scale.set(0.072, 0.1, 0.06);
  throat.position.set(0, -0.045, 0.0);
  throat.visible = false;
  man.head.add(throat);
  const reach = (arm, p, k) => {
    const { u, k: fo, h: ha } = arm;
    man.root.updateMatrixWorld(true);
    const t = u.parent.worldToLocal(t0.copy(p)).sub(u.position),
      l1 = fo.position.length(),
      l2 = ha.position.length() + 0.09,
      d = clamp(t.length(), 0.12, l1 + l2 - 0.005),
      flex = PI - Math.acos(clamp((l1 * l1 + l2 * l2 - d * d) / (2 * l1 * l2), -1, 1));
    const fq = fo.quaternion.clone(),
      uq = u.quaternion.clone(),
      hq = ha.quaternion.clone();
    fo.rotation.set(-flex, 0, 0);
    a0.copy(ha.position).setLength(l2).applyQuaternion(fo.quaternion).add(fo.position).normalize();
    u.quaternion.setFromUnitVectors(a0, b0.copy(t).normalize());
    // the elbow hangs down and out
    q0.setFromAxisAngle(b0, arm.s * 0.5);
    u.quaternion.premultiply(q0);
    ha.rotation.set(-0.5, 0, 0);
    u.quaternion.copy(uq.slerp(u.quaternion, k));
    fo.quaternion.copy(fq.slerp(fo.quaternion, k));
    ha.quaternion.copy(hq.slerp(ha.quaternion, k));
  };
  // runs after everybody has moved for this frame
  function late(dt) {
    if (!man.root.visible) {
      low = P.nk = P.hk = P.ek = P.rk = 0;
      return;
    }
    const e = 1 - Math.exp(-dt * 3.2);
    low = mix(low, P.low, e);
    P.rk = mix(P.rk, P.roll, e);
    P.hk = mix(P.hk, P.hand ? 1 : 0, 1 - Math.exp(-dt * 4));
    P.ek = mix(P.ek, P.eye ? 1 : 0, 1 - Math.exp(-dt * 2.6));
    if (low > 0.004) {
      man.legs.forEach((l, i) => {
        const a = low;
        l.u.rotation.x = mix(l.u.rotation.x, i ? -1.75 : -0.35, a);
        l.k.rotation.x = mix(l.k.rotation.x, i ? 1.95 : 1.9, a);
        l.f.rotation.x = mix(l.f.rotation.x, i ? -0.15 : 0.5, a);
      });
      const back = low * clamp(man.body.rotation.x) * (P.back || 0);
      man.root.position.x -= sin(man.a) * back;
      man.root.position.z -= cos(man.a) * back;
      man.root.position.y -= low * 0.46;
    }
    man.head.rotation.z += P.rk;
    // an absolute angle: the walk eases from whatever it finds here
    P.nk = mix(P.nk || 0, P.nod ? 1 : 0, e);
    throat.visible = P.nk > 0.15;
    if (P.nod) P.nodL = P.nod;
    if (P.nk > 0.01) man.head.rotation.x = mix(man.head.rotation.x, P.nodL, P.nk);
    if (P.eye) P.eyeL = P.eye;
    if (P.ek > 0.01 && P.eyeL) {
      man.root.updateMatrixWorld(true);
      man.eyes[P.which || 0].getWorldPosition(a0);
      const d = b0.copy(P.eyeL).sub(a0).multiplyScalar(P.ek);
      man.root.position.add(d);
    }
    if (P.hand) P.handL = P.hand;
    if (P.hk > 0.01 && P.handL) reach(man.arms[0], P.handL, P.hk);
  }
  /* ================= what he does when he stands in front of your hiding place =================
     Each one is a small play. He picks the one you have seen least. If you come out in the middle of it, he is there. */
  const at = (q, f, y, r = 0) => {
      const a = sin(q.yaw),
        b = cos(q.yaw);
      return V3(q.x + a * f + b * r, X.floorY(q.x) + y, q.z + b * f - a * r);
    },
    // the furthest he can stand in front of it, up to f
    room = (q, f, r = 0) => {
      for (; f > 0.8; f -= 0.08) if (X.clear(at(q, 0.75, 0, 0), at(q, f + 0.12, 0, r), 0.16)) break;
      const p = at(q, f, 0, r);
      return { x: p.x, z: p.z };
    },
    lit = (q, f, y, r, I, c = 0xbfd4ff) => {
      const p = at(q, f, y, r);
      X.headlight(p.x, p.y, p.z, I, c);
    },
    // Shiro cannot look away: the head follows him, gently, and the player can still pull against it
    draw = (q, k = 1.4) => {
      C.yaw += clamp(wrap(atan2(man.x - q.x, man.z - q.z) - C.yaw), -0.6, 0.6) * h.dt * k;
    };
  function* secs(t, f) {
    let q = 0;
    while (q < t) {
      f?.(q, q / t);
      q += h.dt;
      yield;
    }
  }
  function* walkTo(p, sp, r = 0.12, t = 9) {
    while ((t -= h.dt) > 0 && hypot(man.x - p.x, man.z - p.z) > r) {
      man.go(h.dt, p.x, p.z, sp);
      yield;
    }
    man.v = 0;
  }
  const REST = { L: [-0.22, 0.08, -0.35], R: [-0.05, 0.06, -0.15] };
  // a little moon on the floor and on his boots, never on his face
  const shin = (q, I) => lit(q, 0.66, q.kind === 'jar' ? 0.8 : 0.24, 0.34, I * (q.kind === 'jar' ? 0.5 : 1));
  // her voice, a hand from one ear. It is not her
  const ear = (x) => {
    snd.play('shiro_ear', { x, g: 1.25, v: 0.03, on: 'self' });
    X.say('Hana?', 'Shiro...', 1.4, true);
  };
  // out of the picture to one side; the steps go on without him, and then they stop
  function* off(q, side) {
    man.pose = REST;
    const p = at(q, 1.0, 0, side * 1.7),
      wide = X.clear(at(q, 0.95, 0, 0), p, 0.2);
    yield* walkTo(wide ? p : room(q, 1.05, side * 1.05), 1.35, 0.2, 2.2);
    X.headlight(0, 0, 0, 0);
    if (!wide) X.black(0.2);
    h.show(0, 1);
    for (let i = 0; i < 4; i++) {
      snd.heavy(side * (0.35 + i * 0.12), 0.7 - i * 0.17);
      yield* secs(0.5);
    }
  }
  // his face, from above, sideways, into the gap. It looks past you first
  function* comeDown(q, side, line) {
    const box = q.kind === 'cupboard',
      y1 = box ? 0.557 : q.cam[1] + 0.02,
      f = box ? 0.66 : 0.52,
      p = room(q, 1.0, 0.1 * side),
      eye = (up, k = 0) => at(q, f - 0.1 * k * (box ? 0 : 1), y1 + up, 0.03 * side),
      l = (I) => lit(q, f - 0.2, y1 - 0.13, -0.2 * side, I, 0xcfdcf2);
    man.place(p.x, p.z, atan2(q.x - p.x, q.z - p.z));
    man.pose = { L: [-0.5, 0.25, -0.9], lean: 0.95 };
    Object.assign(P, {
      back: 0.5,
      low: 1,
      nod: -0.9,
      roll: 0.9 * side,
      which: 0,
    });
    P.eye = eye(0.52);
    low = P.nk = P.ek = 1;
    P.rk = P.roll;
    h.show(1, 1);
    const n = 1.5 + random() * 0.7;
    yield* secs(n, (t, k) => {
      P.eye = eye(mix(0.5, 0.14, smooth(0, 1, k)));
      man.look = 0.8 * side;
      l(0.085 * smooth(0.1, 0.8, k));
    });
    yield* secs(0.9, () => l(0.085)); // half a face, and it is looking at the wrong corner
    snd.boom();
    man.look = 0;
    yield* secs(0.22, (t, k) => {
      P.eye = eye(mix(0.14, 0, k), k);
      l(0.085);
    });
    X.shake(0.35);
    yield* secs(1.5, (t) => {
      P.eye = eye(0, 1);
      P.roll = side * (0.9 + 0.35 * smooth(0, 1.4, t));
      draw(q, 2.5);
      l(0.085);
    });
    if (line || random() < 0.6) say('Genzo', gzFree('G05') ? 'G05' : gzFree('G02') ? 'G02' : 'G30', 2.4);
    yield* secs(1.3, (t) => l(0.085 * (0.8 + 0.2 * sin(t * 23))));
    // no getting up, no going: the next moment there is nobody
    X.black(0.24);
    snd.clack();
    h.show(0, 1);
    calmBody();
    low = P.nk = P.ek = P.rk = 0;
    man.look = 0;
    man.pose = REST;
    X.headlight(0, 0, 0, 0);
  }
  const scenes = {
    // the boots stop. No breath. They walk off, and it stays quiet for so long that you believe it. Then his face comes down
    gone: {
      for: /table|desk|bed|cupboard|sari/,
      *run(q) {
        const side = random() < 0.5 ? 1 : -1;
        yield* walkTo(room(q, 0.95, 0.1 * side), 1.15);
        man.pose = REST;
        shin(q, 0.05);
        yield* secs(0.9, () => draw(q, 0.8));
        snd.hush(1.9, 1.2);
        man.mode = 'still';
        yield* secs(1.9, () => shin(q, 0.05));
        man.mode = undefined;
        yield* off(q, side);
        snd.hush(4.2, 4);
        yield* secs(1.5 + random() * 0.9);
        const near = random() < 0.6;
        if (near) {
          ear(-side * 0.95);
          yield* secs(1.5);
        }
        yield* comeDown(q, side, near ? 1 : 0);
        yield* secs(0.7);
      },
    },
    // no steps at all. A moment of black, and the boots are there; then fingers feel along the edge
    blink: {
      for: /table|desk|bed/,
      *run(q) {
        const side = random() < 0.5 ? 1 : -1;
        yield* walkTo(room(q, 1.0, -0.3 * side), 1.2, 0.15, 3);
        man.pose = REST;
        yield* secs(0.7, () => {
          draw(q, 1.2);
          shin(q, 0.055);
        });
        yield* off(q, side);
        snd.hush(3.2, 2);
        yield* secs(1.3);
        ear(side * 0.95);
        yield* secs(1.7);
        const p = room(q, 0.8, 0.02);
        X.black(0.22);
        yield* secs(0.12);
        man.place(p.x, p.z, atan2(q.x - p.x, q.z - p.z));
        man.pose = REST;
        man.mode = 'still';
        h.show(1, 1);
        snd.boom();
        yield* secs(1.8, () => {
          draw(q, 1);
          shin(q, 0.055);
        });
        man.mode = undefined;
        const top = q.cam[1] + 0.34,
          a = at(q, 0.56, top + 0.2, 0.3 * side),
          b = at(q, 0.55, top - 0.1, 0.02);
        P.back = 0;
        P.low = 0.3;
        man.pose = { L: [-0.1, 0.1, -0.3], lean: 0.45 };
        snd.scrape(side * 0.3, 0.35);
        yield* secs(2.4, (t, k) => {
          P.hand = a.clone().lerp(b, smooth(0, 0.8, k));
          draw(q, 1.4);
          lit(q, 0.42, top - 0.25, -0.16 * side, 0.06 * smooth(0, 0.6, t), 0xd2dcf0);
          if (t > 1.2 && t - h.dt <= 1.2) snd.creak(0);
        });
        P.hand = null;
        P.low = 0;
        man.pose = REST;
        yield* secs(0.8, (t) => lit(q, 0.42, top - 0.25, -0.16 * side, 0.06 * (1 - t / 0.8), 0xd2dcf0));
        X.headlight(0, 0, 0, 0);
        yield* off(q, side);
        // and he says it from where he is not
        X.from = -side * 0.8;
        say('Genzo', gzFree('G02') ? 'G02' : 'G30', 2.4);
        yield* secs(1.6);
      },
    },
    // table, desk, blanket: the boots stop, then a hand comes down to the floor, then his face
    under: {
      for: /table|desk|bed/,
      *run(q) {
        yield* walkTo(room(q, 1.2, 0.12), 0.9);
        man.pose = REST;
        yield* secs(1.8, () => {
          face(man, q.x, q.z, 3);
          shin(q, 0.05);
          draw(q, 0.8);
        });
        snd.creak(0.1);
        P.back = 0.62;
        P.low = 0.55;
        P.hand = at(q, 0.66, 0.035, 0.26);
        man.pose = { L: [-0.5, 0.25, -0.9], lean: 0.5 };
        yield* secs(1.5, () => draw(q));
        snd.thunk();
        snd.hush(2.8);
        P.low = 1;
        man.pose = { L: [-0.5, 0.25, -0.9], lean: 0.95 };
        P.nod = -0.9;
        P.roll = 0.35;
        P.which = 0;
        P.eye = V3(q.cam[0], q.cam[1] + 0.03, q.cam[2]).add(
          V3(sin(q.yaw), 0, cos(q.yaw)).multiplyScalar(0.72),
        );
        yield* secs(1.5, (t) => {
          draw(q, 2);
          man.look = 0.9;
          lit(q, 0.54, 0.2, -0.27, 0.075 * smooth(0.5, 1.4, t));
        });
        // he looks at the wrong corner first. Then not
        yield* secs(1.3, () => lit(q, 0.54, 0.2, -0.27, 0.075));
        man.look = 0;
        P.roll = 0.8;
        P.eye = at(q, 0.6, q.cam[1] + 0.02, -0.02);
        yield* secs(0.5, () => lit(q, 0.5, 0.2, -0.27, 0.075));
        snd.boom();
        yield* secs(2.1, (t) => {
          draw(q, 2.5);
          lit(q, 0.4, 0.16, -0.13, 0.035);
        });
        say('Genzo', st.told ? 'G02' : 'G05', 2.6);
        st.told = 1;
        yield* secs(2.2, (t) => lit(q, 0.4, 0.16, -0.13, 0.035 * smooth(2.2, 0.6, t)));
        X.headlight(0, 0, 0, 0);
        calmBody();
        man.pose = REST;
        snd.creak(-0.1);
        yield* secs(1.4);
      },
    },
    // cupboard: the light goes out behind the slats, his hand is on the door, his eye is at the crack
    eye: {
      for: /cupboard/,
      *run(q) {
        // past, close enough to brush the wood
        yield* walkTo(at(q, 0.95, 0, -1), 0.95, 0.2, 5);
        man.pose = REST;
        yield* secs(1.6);
        yield* walkTo(room(q, 1.02), 0.7, 0.08, 4);
        yield* secs(1.7, () => {
          face(man, q.x, q.z, 4);
          draw(q, 1);
        });
        P.hand = at(q, 0.55, 0.77, 0.13);
        yield* secs(0.9, () => draw(q));
        snd.heavy(0, 0.7);
        snd.creak(0.1);
        X.shake(0.25);
        snd.hush(3);
        yield* secs(1.5);
        P.back = 0;
        P.low = 0.95;
        P.which = 0;
        P.roll = 0.16;
        man.pose = { L: [-0.4, 0.2, -0.7], lean: 0.32 };
        P.eye = at(q, 0.69, 0.557, -0.02);
        yield* secs(1.9, (t) => {
          draw(q, 2);
          lit(q, 0.6, 0.53, 0.25, 0.1 * smooth(0.9, 1.9, t));
        });
        snd.boom();
        yield* secs(2.6, (t) => {
          draw(q, 2.2);
          man.look = 0.25 * sin(t * 1.7);
          lit(q, 0.6, 0.53, 0.25, 0.1);
        });
        say('Genzo', gzFree('G02') ? 'G02' : 'G30', 2.4);
        // the door moves, a finger wide. He is only trying it
        yield* secs(2, (t) => {
          box.rotation.y = q.yaw + 0.02 * sin(t * 31) * smooth(0.2, 0.5, t) * smooth(1.2, 0.8, t);
          if (t > 0.3 && t - h.dt <= 0.3) snd.rattle(0);
          lit(q, 0.6, 0.53, 0.25, 0.1 * smooth(2, 1.3, t));
        });
        box.rotation.y = q.yaw;
        X.headlight(0, 0, 0, 0);
        calmBody();
        man.pose = REST;
        yield* secs(1.3);
      },
    },
    // he leans over the jar and listens to it
    over: {
      for: /jar/,
      *run(q) {
        // he goes by. Quiet. A whisper, and then he is standing over it
        yield* off(q, 1);
        snd.hush(2.6, 2);
        yield* secs(1.5);
        ear(-0.95);
        yield* secs(1.5);
        man.place(at(q, 1.5, 0, 0.9).x, at(q, 1.5, 0, 0.9).z, q.yaw + PI);
        h.show(1);
        yield* walkTo(at(q, 0.95, 0, 0.1), 0.85, 0.12, 3);
        man.pose = REST;
        yield* secs(2.2, () => {
          face(man, q.x, q.z, 4);
          draw(q);
        });
        P.back = 0;
        P.low = 0.35;
        man.pose = { L: [-0.4, 0.2, -0.7], lean: 0.55 };
        P.nod = -0.5;
        P.hand = at(q, 0.27, 0.75, 0.16);
        P.which = 0;
        P.eye = at(q, 0.66, 0.9, -0.04);
        yield* secs(2, (t) => {
          draw(q, 2);
          lit(q, 0.5, 0.76, 0.3, 0.13 * smooth(0.8, 1.8, t));
        });
        P.roll = -0.7; // an ear to the rim
        snd.breath(0, 2.2);
        yield* secs(2.6, () => lit(q, 0.5, 0.76, 0.3, 0.13));
        P.roll = 0.1;
        snd.boom();
        yield* secs(1.7, (t) => lit(q, 0.5, 0.76, 0.3, 0.13 * smooth(1.7, 1, t)));
        X.headlight(0, 0, 0, 0);
        calmBody();
        man.pose = REST;
        yield* secs(1.2);
      },
    },
    // his back, and his song. Then the head alone turns round
    back: {
      for: /./,
      *run(q) {
        yield* walkTo(room(q, 1.15, 0.05), 0.95);
        yield* secs(1, () => face(man, man.x * 2 - q.x, man.z * 2 - q.z, 3));
        man.pose = REST;
        say('Genzo', 'G06', 3.9);
        yield* secs(3.9, (t) => {
          face(man, man.x * 2 - q.x, man.z * 2 - q.z, 3);
          draw(q, 1);
        });
        snd.hush(1.8);
        yield* secs(1.4); // the song stops
        yield* secs(2.2, (t) => {
          man.look = -smooth(0, 1.6, t) * 1.2;
          P.roll = -0.18 * smooth(0, 1.6, t);
          if (t > 1.5 && t - h.dt <= 1.5) snd.boom();
        });
        man.look = 0;
        P.roll = 0;
        yield* secs(0.8);
      },
    },
  };
  // boots walk away. They stop just round the corner, and Hana calls you. It smells of iron
  function* feign(q) {
    const f = [sin(q.yaw), cos(q.yaw)];
    let side = random() < 0.5 ? 1 : -1;
    for (let i = 0; i < 2; i++, side = -side)
      if (X.clear(at(q, 0.95, 0, 0), at(q, 1.0, 0, side * 1.9), 0.22)) break;
    pr.trick = 1;
    const wide = X.clear(at(q, 0.95, 0, 0), at(q, 0.95, 0, side * 1.95), 0.2);
    yield* walkTo(room(q, 0.95, side * (wide ? 1.75 : 1.3)), 1.2, 0.2, 5);
    for (let i = 0; i < 4; i++) {
      snd.heavy(side * 0.5, 0.75 - i * 0.17); // the steps go on without him
      yield* secs(0.62);
    }
    yield* secs(2.4, () => face(man, q.x + f[0] * 0.9, q.z + f[1] * 0.9, 2));
    X.from = { x: man.x, z: man.z };
    say('Hana?', gzFree('F04') ? 'F04' : 'F06', 2.8);
    yield* secs(3.4, () => face(man, q.x + f[0] * 0.9, q.z + f[1] * 0.9, 2));
    say('Genzo', gzFree('G30') ? 'G30' : 'G28', 1.6);
    yield* secs(1.4);
    yield* walkTo(at(q, 1.05, 0, -side * 1.3), 1.05, 0.25, 5); // and past you once more
    pr.trick = 0;
  }
  // most visits have no face: he stops near you, you cannot tell what he knows, and then he goes
  let mood = (random() * 3) | 0;
  function* quiet(q) {
    const side = random() < 0.5 ? 1 : -1,
      f = [sin(q.yaw), cos(q.yaw)],
      k = mood++ % 3,
      p = at(q, 1.05, 0, side * [1.3, 0.1, 0.7][k]),
      wall = () => face(man, man.x + f[1] * side, man.z - f[0] * side, 3); // never turned to you
    pr.play = 'quiet' + k;
    yield* walkTo(X.clear(at(q, 0.95, 0, 0), p, 0.2) ? p : room(q, 1.05, 0.1 * side), 1, 0.2, 5);
    man.pose = REST;
    man.look = 0;
    snd.hush(3, 2);
    if (k === 2) {
      P.roll = 0.5 * side; // an ear, not an eye
      man.pose = { ...REST, lean: 0.14 };
    }
    yield* secs(2 + random() * 1.4, () => {
      wall();
      if (k) shin(q, 0.05);
    });
    if (k) snd.breath(pan(man), 1.6);
    else snd.creak(side * 0.6); // a door
    yield* secs(2 + random() * 1.4, () => {
      wall();
      if (k) shin(q, 0.05);
    });
    P.roll = 0;
    man.pose = REST;
    X.headlight(0, 0, 0, 0);
    if (k === 1) snd.scrape(side * 0.4, 0.35);
    else snd.breath(pan(man), 1.2);
    yield* secs(1.2);
    yield* walkTo(room(q, 1.05, -side * 0.8), 0.8, 0.2, 3); // a step away. And he stops again
    snd.creak(-side * 0.3);
    yield* secs(1 + random());
  }
  // a look into your hiding place is rare, or it frightens nobody: about one visit in eight,
  // never two running, four at most in a chapter. `must` is the first one, which teaches the danger
  let lookLast = false,
    looks = 0;
  const newChapter = () => {
      lookLast = false;
      looks = 0;
    },
    peek = (must) => {
      const y = !!must || (!lookLast && looks < 4 && random() < 0.135);
      lookLast = y;
      looks += y;
      return y;
    };
  const usedLines = {},
    gzFree = (id) => !(usedLines[id] > h.T - 260) && (usedLines[id] = h.T),
    seen = {};
  // the play for this hiding place; `want` may name one
  function choose(q, want) {
    const L = Object.keys(scenes)
      .filter((k) => scenes[k].for.test(q.kind))
      .sort((a, b) => (seen[a] || 0) - (seen[b] || 0) || (a === 'back') - (b === 'back') || random() - 0.5);
    const k = want && scenes[want].for.test(q.kind) ? want : L[0];
    seen[k] = (seen[k] || 0) + 1;
    pr.play = k;
    return scenes[k].run(q);
  }
  function stop() {
    calmBody();
    P.back = 0;
    man.look = 0;
    pr.sc = null;
    pr.trick = 0;
    if (st.hid) box.rotation.y = st.hid.yaw;
    X.headlight(0, 0, 0, 0);
  }

  /* ================= he searches: listening at a door, looking under things ================= */
  function* listen(d) {
    man.pose = REST;
    man.look = 0;
    yield* secs(0.7, () => face(man, d.x, d.z, 4));
    P.roll = 0.5;
    man.pose = { ...REST, lean: 0.14 };
    yield* secs(2.2 + random() * 1.4, () => face(man, d.x, d.z, 4));
    P.roll = 0;
    snd.breath(pan(man), 1.4 / (1 + far(man, D) * 0.3));
    yield* secs(0.6);
  }
  function* stoop(q) {
    man.pose = REST;
    yield* secs(0.8, () => face(man, q.x, q.z, 4));
    P.back = 0.4;
    P.low = 1;
    P.nod = -0.6;
    man.pose = { lean: 0.8, L: [-0.5, 0.2, -0.9] };
    P.hand = at(q, 0.75, 0.05, 0.25);
    yield* secs(2.6 + random(), (t) => {
      man.look = sin(t * 1.9) * 0.7;
    });
    stop();
    man.pose = REST;
    snd.breath(pan(man), 1.2 / (1 + far(man, D) * 0.3));
    yield* secs(1.2);
  }

  /* ================= after he has had you: he throws you down and walks off. He is in no hurry ================= */
  const heading = (q) => {
    const to = k0.rooms().sort((a, b) => far(b, q) - far(a, q))[0],
      way = X.route(q, to).find((p) => far(p, q) > 0.9) || to;
    return { to, a: atan2(way.x - q.x, way.z - q.z) };
  };
  // somewhere far off, with room behind you for the eye to see it from
  const dropAt = () => {
    const L = k0.rooms().sort((a, b) => far(b, D) - far(a, D));
    return (
      L.find((q) => {
        const { a } = heading(q),
          e = { x: q.x - sin(a) * 1.9, z: q.z - cos(a) * 1.9 };
        return (
          far(q, D) > 2.5 &&
          X.clear(q, e, 0.15) &&
          !house.spots.some((s) => far(s, e) < 1 && !/table|bed/.test(s.kind)) &&
          !house.up.dolls.some((d) => far(d.g.position, e) < 1)
        );
      }) || L[0]
    );
  };
  // the end of the nightmare: you lie where he dropped you, and his back walks out, slowly
  function* leaves(q, text) {
    const { to, a } = heading(q),
      f = [sin(a), cos(a)],
      g = X.floorY(q.x),
      lids = k0.nights().lids,
      her = H2.root.visible;
    h.begin();
    H2.root.visible = false;
    h.dogAt(q.x, q.z, a - 1.25);
    D.lie = 1;
    D.v = 0;
    st.hideDog = false;
    st.still = 0.6;
    man.walk();
    man.place(q.x + f[0] * 0.95, q.z + f[1] * 0.95, a);
    man.pose = REST;
    h.show(1, 1);
    let len = 1.7;
    while (len > 0.7 && !X.clear(q, { x: q.x - f[0] * len, z: q.z - f[1] * len }, 0.12)) len -= 0.1;
    const e = [q.x - f[0] * len + f[1] * 0.42, g + 0.34, q.z - f[1] * len - f[0] * 0.42],
      P0 = [[man.x, man.z]];
    lids('h', 0, 0.55);
    X.roll(0.16);
    let t = 0,
      stop = 0,
      step = 0,
      said = 0;
    while (t < 8.4 && !h.skipping()) {
      t += h.dt;
      // two tries to open the eyes
      lids(
        'h',
        t < 1.5 ? 0.42 * smooth(0.25, 0.8, t) * smooth(1.35, 1.0, t) : 1.25 * smooth(1.6, 2.6, t),
        0.55,
      );
      const d = far(man, q),
        seen = X.clear(man, { x: e[0], z: e[2] }, 0);
      if (!stop && t > 1.2 && (d > 3.1 || (!seen && d > 1.6) || t > 4.6)) stop = t;
      const held = stop && t < stop + 1.7;
      if (t > 0.9 && !held && d < 9) {
        h.guide(man, to, 0.95);
        if ((step += man.v * h.dt) > 0.62) {
          step = 0;
          snd.heavy(pan(man), 0.95 / (1 + d * 0.2));
          P0.push([man.x, man.z]);
        }
      } else man.v = 0;
      // he stops once, and only the head comes round
      man.look = held ? 1.15 * smooth(0.1, 0.9, t - stop) * smooth(1.7, 1.3, t - stop) : 0;
      if (stop && !said) {
        said = 1;
        snd.hush(1.3, 2);
        X.say('', text, 3.8, true);
      }
      // he has a light in front of him; from behind he is only the hole in it
      const F = sin(t * 37) > -0.93 ? 1 : 0.5,
        w = [sin(man.a), cos(man.a)],
        on = smooth(0.2, 1, t);
      X.headlight(
        man.x + w[0] * 0.8 - w[1] * 0.2,
        g + 1.1,
        man.z + w[1] * 0.8 + w[0] * 0.2,
        0.75 * on * F,
        0xffb070,
      );
      halo(man.x + w[0] * 0.55, g + 1.15, man.z + w[1] * 0.55, 2.9, 0.5 * on * F, 0xc9824a);
      h.cut(e, [mix(q.x, man.x, 0.93), g + 0.8, mix(q.z, man.z, 0.93)], mix(52, 40, smooth(1.6, 6, t)), 1.6);
      yield;
    }
    // his boots stay on the floor behind him, red
    if (P0.length > 1) X.prints(P0, 0, 0x3a0505);
    lids();
    halo();
    X.roll(0);
    X.black(0.3);
    X.headlight(0, 0, 0, 0);
    man.look = 0;
    D.lie = 0;
    h.show(0, 1);
    H2.root.visible = her;
    h.dogAt(q.x, q.z, a);
    C.yaw = a;
    C.pitch = 0.05;
    st.still = 0;
    h.end();
  }

  // the way he can stand in front of you: where you look, or beside it if there is a wall
  const open = (a, d) => {
    for (const w of [0, 0.5, -0.5, 1, -1, 1.6, -1.6, 2.3, -2.3, PI])
      if (X.clear(D, { x: D.x + sin(a + w) * d, z: D.z + cos(a + w) * d }, 0.04)) return a + w;
    return a;
  };
  /* ================= he has you: on the floor, his own face a hand's breadth away ================= */
  function* seize(then) {
    h.begin();
    st.noskip = true;
    X.noskip(true);
    X.black(0.14);
    snd.thunk();
    snd.yelp();
    snd.hit('face', { in: 0.85 });
    const a = open(C.yaw, 1),
      f = [sin(a), cos(a)],
      g = X.floorY(D.x),
      e = V3(D.x - f[0] * 0.25, g + 0.3, D.z - f[1] * 0.25),
      to = (d, y, r) => V3(e.x + f[0] * d + f[1] * r, g + y, e.z + f[1] * d - f[0] * r);
    st.hideDog = true;
    man.place(D.x + f[0] * 0.8, D.z + f[1] * 0.8, a + PI);
    h.show(1, 1);
    Object.assign(P, { back: 0.3, low: 1, nod: -1.05, roll: 0.25, which: 0 });
    man.pose = { L: [-0.6, 0.3, -0.9], lean: 0.95 };
    P.eye = to(0.62, 0.36, 0.03);
    P.hand = to(0.16, 0.1, 0.2);
    let t = 0,
      hit = 0;
    while (t < 1.75) {
      t += h.dt;
      if (t < 0.12) low = P.nk = P.hk = P.ek = 1; // he is already down there when the light comes back
      const k = smooth(0.75, 1.15, t);
      P.eye = to(mix(0.62, 0.36, k), 0.35, 0.03);
      P.roll = 0.25 + 0.5 * smooth(0.2, 0.8, t);
      man.gape = smooth(0.85, 1.05, t) * 1.4;
      const l = to(mix(0.4, 0.2, k), 0.2, -0.16);
      X.headlight(l.x, l.y, l.z, mix(0.06, 0.03, k), 0xd8e2ff);
      h.cut(
        [e.x + (random() - 0.5) * 0.012 * k, e.y, e.z],
        [e.x + f[0], g + 0.34 + 0.01 * sin(h.T * 30) * k, e.z + f[1]],
        56 - 8 * k,
        2,
      );
      if (!hit && t > 0.85) {
        hit = 1;
        X.shake(1.3);
      }
      yield;
    }
    X.black(0.6);
    man.gape = 0;
    st.hideDog = false;
    st.noskip = false;
    X.noskip(false);
    stop();
    h.show(0, 1);
    h.end();
    then?.();
  }

  /* ================= small wrong things =================
     One at a time, the one seen least first, each only where it can work. They fill the 40 to 90 seconds
     between two real visits, and come quicker as the next visit gets closer. */
  const view = (p) => abs(wrap(atan2(p.x - D.x, p.z - D.z) - C.yaw)),
    up = () => D.x < -80,
    openDoors = (o) =>
      house.doors.filter((q) => q.x < 60 && q.x < -80 === up() && !!q.open === o && !q.locked);
  let act = null,
    signT = 16,
    last = '',
    darkV = 0.6;
  const count = {},
    doll = { on: null, home: null, n: 0 };
  const putDoll = (x, z, a, tilt = 0) => {
    if (!doll.on) {
      const L = house.up.dolls;
      doll.on = L[2] || L[0];
      doll.home = [doll.on.g.position.clone(), doll.on.g.rotation.y, doll.on.g.parent];
    }
    const g = doll.on.g;
    (up() ? doll.home[2] : house.root).add(g);
    g.position.set(x, X.floorY(x), z);
    g.rotation.y = a;
    doll.on.head.rotation.set(0, 0, tilt);
  };
  const dollHome = () => {
    if (!doll.on) return;
    const g = doll.on.g;
    doll.home[2].add(g);
    g.position.copy(doll.home[0]);
    g.rotation.y = doll.home[1];
    doll.on.head.rotation.z = 0;
    doll.on = null;
  };
  const behind = (d0, d1) => {
    for (let i = 0; i < 14; i++) {
      const a = C.yaw + PI + (random() - 0.5) * 1.1,
        r = d0 + random() * (d1 - d0),
        p = { x: D.x + sin(a) * r, z: D.z + cos(a) * r };
      if (X.clear(D, p, 0.2)) return p;
    }
  };
  const signs = {
    // a door you came through is shut when you look back
    *shut() {
      const q = openDoors(true).filter((q) => far(q, D) > 1.6 && far(q, D) < 9 && view(q) > 1.5)[0];
      if (!q) return false;
      setDoor(q, false);
      yield* secs(3);
    },
    // and one that was shut is open
    *open() {
      const q = openDoors(false).filter((q) => far(q, D) > 2 && far(q, D) < 9 && view(q) > 1.4)[0];
      if (!q) return false;
      setDoor(q, true);
      yield* secs(3);
    },
    // feet overhead that walk when you walk. When you stop, there is one step too many
    *copy() {
      let n = 0,
        w = 0,
        t = 0,
        was = 0;
      while (t < 12) {
        t += h.dt;
        if (D.v > 0.6) {
          was = 1;
          if ((w -= h.dt) < 0) {
            w = D.run ? 0.36 : 0.56;
            n++;
            snd.above(sin(t) * 0.3, 0.55 + n * 0.03);
          }
        } else if (was && n > 2) {
          yield* secs(0.75);
          snd.above(0.1, 1.15);
          return;
        }
        yield;
      }
    },
    // one doll less on the steps, one doll more behind you
    *doll() {
      const p = behind(2, 3.6);
      if (!p || doll.on) return false;
      putDoll(p.x, p.z, atan2(D.x - p.x, D.z - p.z));
      let s = 0,
        t = 0;
      while (t < 26) {
        t += h.dt;
        const v = view(p) < 0.7 && X.clear(D, p, 0);
        if (v) {
          if (!s) snd.boom();
          s += h.dt;
        } else if (s > 0.5) break;
        doll.on.g.rotation.y = atan2(D.x - p.x, D.z - p.z);
        yield;
      }
      dollHome();
      if (s) snd.child?.(0);
    },
    // he crosses the far end of what you are looking at, and does not look at you
    *cross() {
      const L = k0
        .rooms()
        .filter((q) => far(q, D) > 4.5 && far(q, D) < 10 && view(q) < 0.55 && X.clear(D, q, 0));
      if (!L.length || man.root.visible) return false;
      const q = L[0],
        w = atan2(q.x - D.x, q.z - D.z) + PI / 2,
        ends = [1, -1].map((s) => {
          let r = 0.4;
          while (r < 3.4 && X.clear(q, { x: q.x + sin(w) * s * r, z: q.z + cos(w) * s * r }, 0.15)) r += 0.2;
          return { r, x: q.x + sin(w) * s * (r - 0.2), z: q.z + cos(w) * s * (r - 0.2) };
        });
      if (ends[0].r + ends[1].r < 1.8) return false;
      if (random() < 0.5) ends.reverse();
      yield* crossing(ends[0], ends[1]);
    },
    // wet boots, from the dark to a place just behind you
    *prints() {
      const p = behind(3, 5.5);
      if (!p) return false;
      const a = atan2(D.x - p.x, D.z - p.z);
      X.prints([
        [p.x, p.z],
        [D.x - sin(a) * 0.75, D.z - cos(a) * 0.75],
      ]);
      snd.drip?.();
      yield* secs(16);
      X.prints(null);
    },
    *slam() {
      const q = openDoors(true).filter((q) => far(q, D) < 9 && far(q, D) > 1.4)[0];
      if (!q) return false;
      setDoor(q, false);
      snd.slam();
      X.shake(0.5);
    },
    *knock() {
      const s = random() * 1.4 - 0.7;
      for (let i = 0; i < 3; i++) {
        snd.knock ? snd.knock(s) : snd.heavy(s, 1.2);
        yield* secs(0.7);
      }
    },
    *frame() {
      if (D.v > 2.6) return false;
      const k = ['frame', 'book', 'pot'][(count.frame || 0) % 3],
        w = C.yaw + (random() < 0.5 ? 0.5 : -0.5);
      if (!X.clear(D, { x: D.x + sin(w) * 1.7, z: D.z + cos(w) * 1.7 }, 0.1)) return false;
      k0.fall(k, D.x + sin(w) * 1.7, D.z + cos(w) * 1.7, 1.9);
      yield* secs(1);
    },
    *whisper() {
      const s = random() < 0.5 ? -0.85 : 0.85;
      if (gzFree('F03')) ((X.from = s), X.say('Hana?', 'F03', 2.2));
      else snd.whisper(s);
      yield* secs(1);
    },
    // the lamps go out one breath at a time
    *dark() {
      const v = (darkV = X.getDark());
      if (!st.power) {
        // no lamp is left to go out: now the moon goes too
        X.blackout(5.5);
        yield* secs(2.4);
        snd.breath(random() - 0.5, 1.3);
        yield* secs(3);
        return;
      }
      for (let i = 1; i < 4; i++) {
        X.dark(mix(v, 0.97, i / 3));
        snd.clack();
        yield* secs(0.8);
      }
      snd.breath(random() - 0.5, 1.3);
      yield* secs(2.6);
      X.dark(v);
      snd.clack();
    },
    // she is beside you, and she calls you from another room
    *twin() {
      if (count.twin || !H2.root.visible || H2.lie || far(H2, D) > 6) return false;
      say('Hana', 'H26', 2);
      yield* secs(3.2);
      if (st.cine) return;
      X.say('Hana?', 'F01', 2.8, true);
      snd.creak(0.5);
      yield* secs(2);
    },
    *breath() {
      snd.breath(random() < 0.5 ? -0.9 : 0.9, 1.8);
      yield* secs(1);
    },
  };
  // he walks from a to b and the dark takes him. Used by the story too
  function* crossing(a, b, sp = 1.25, lamp = 0) {
    man.place(a.x, a.z, atan2(b.x - a.x, b.z - a.z));
    man.pose = REST;
    h.show(1, 1);
    let t = 0,
      f = 0;
    while (t < 7 && hypot(man.x - b.x, man.z - b.z) > 0.15) {
      if (pr.on && pr.s !== 'away') return;
      t += h.dt;
      man.go(h.dt, b.x, b.z, sp);
      if (lamp) X.headlight(a.x - 0.9, 1.5, 0.1, 0.9 * smooth(0, 0.3, t), lamp);
      if ((f -= h.dt) < 0) {
        f = 0.62;
        snd.heavy(pan(man), 0.35 / (1 + far(man, D) * 0.1));
      }
      yield;
    }
    h.show(0, !!lamp);
    if (lamp) X.headlight(0, 0, 0, 0);
  }
  // the light under a shut door, and what stands in it
  const sill = new THREE.Mesh(
    new THREE.PlaneGeometry(1.02, 0.07),
    new THREE.ShaderMaterial({
      uniforms: { k: { value: 0 }, f: { value: 0 }, x: { value: 0 } },
      transparent: true,
      depthWrite: false,
      vertexShader:
        'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:
        'varying vec2 u;uniform float k,f,x;float b(float c){return smoothstep(.135,.09,abs(u.x-c-x));}void main(){float s=max(b(.36),b(.62))*f;float e=smoothstep(0.,.35,u.y)*smoothstep(1.,.5,u.y)*smoothstep(0.,.05,u.x)*smoothstep(1.,.95,u.x);gl_FragColor=vec4(vec3(1.,.55,.24)*.8,k*e*(1.-s*.97));}',
    }),
  );
  sill.visible = false;
  scene.add(sill);
  // a tall shape on the paper of the front door
  const shade = new THREE.Mesh(
    new THREE.PlaneGeometry(1.56, 2.1),
    new THREE.ShaderMaterial({
      uniforms: { k: { value: 1 }, x: { value: 0 }, r: { value: 0 } },
      transparent: true,
      depthWrite: false,
      vertexShader:
        'varying vec2 u;void main(){u=vec2((uv.x-.5)*1.56,uv.y*2.1);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:
        'varying vec2 u;uniform float k,x,r;void main(){vec2 p=u-vec2(x,0.);float h=(length((p-vec2(r,1.66))/vec2(.125,.2))-1.)*.12;float n=(length((p-vec2(r*.4,1.42))/vec2(.17,.2))-1.)*.15;vec2 q=abs(p-vec2(0.,.62))-vec2(.2+.05*smoothstep(1.4,.9,p.y),.68);float b=length(max(q,0.))+min(max(q.x,q.y),0.)-.09;float d=min(min(h,n),b);gl_FragColor=vec4(.004,.005,.01,k*.95*(1.-smoothstep(-.012,.03,d)));}',
    }),
  );
  shade.visible = false;
  scene.add(shade);
  const busy = () => st.cine || st.hid || pr.s !== 'away' || st.hunt || st.ch || st.lab || st.wd;
  function direct(dt) {
    if (act) {
      if (st.cine || st.ch || st.lab || st.wd) {
        endSign();
        return;
      }
      if (act.next().done) act = null;
      return;
    }
    if (!st.amb || busy() || (signT -= dt) > 0) return;
    // closer to the next visit: closer together
    signT = 9 + random() * 9 + clamp(pr.on ? pr.t / 60 : 0.6) * 12;
    const L = Object.keys(signs)
      .filter((k) => k !== last && !(st.noSign && st.noSign.includes(k)))
      .map((k) => [(count[k] || 0) + random() * 0.9, k])
      .sort((a, b) => a[0] - b[0]);
    for (const [, k] of L) {
      const g = signs[k](),
        r = g.next();
      if (r.done && r.value === false) continue;
      count[k] = (count[k] || 0) + 1;
      last = k;
      act = r.done ? null : g;
      return;
    }
  }
  function endSign() {
    if (!act) return;
    act = null;
    dollHome();
    X.prints(null);
    if (last === 'dark' && st.power) X.dark(darkV); // later the scene has its own light
    if (last === 'cross' && pr.s === 'away') h.show(0, 1);
  }
  const reset = () => {
    endSign();
    dollHome();
    stop();
    signT = 16;
    newChapter();
    sill.visible = shade.visible = false;
    halo();
    outside();
  };
  return {
    show: h.show,
    box,
    P,
    calmBody,
    late,
    eyes,
    inside,
    outside,
    hiding,
    choose,
    peek,
    quiet,
    newChapter,
    feign,
    stop,
    listen,
    stoop,
    leaves,
    halo,
    dropAt,
    seize,
    open,
    crossing,
    secs,
    walkTo,
    at,
    room,
    lit,
    direct,
    endSign,
    reset,
    putDoll,
    sill,
    shade,
    view: (p) => view(p),
    dollHome,
    scenes,
    signs,
    seen,
    count,
    REST,
  };
}
