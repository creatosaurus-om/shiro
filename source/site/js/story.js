// Chapter 1, "The Road Home": scenes written in the order they play. Later chapters are in acts.js.
// Each cinematic is a list of shots; the player takes over between them.
import * as THREE from 'three';
import { X0 } from './street.js';
import { jeep } from './hill.js';
import { makeKnife, ghostly, bloody } from './people.js';
import { makePerson, makeCat, cloneBody, giveTo } from './real.js';
import { shell } from './haunt.js';
import { makeGlass, makePhone } from './grip.js';
import { clamp, mix, smooth } from './sdf.js';
import { makeActs } from './acts.js';
import { thali } from './relics.js';
import { walls } from './house.js';
import { wetWay } from './x-genzo.js';
import { makeParts, stump } from './parts.js';
const { sin, cos, atan2, hypot, PI, max, min, abs, floor } = Math,
  ease = (t) => t * t * (3 - 2 * t);
const lerp3 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)],
  S = (x, y, z) => [x + X0, y, z];

export function makeStory(X) {
  // X: what main.js shares (camera, dog, dialogue, sound…)
  const { scene, D, C, CAM, say, snd, goal, street, house, dog } = X;
  const hana = makePerson({
      coat: 0xb89a72,
      pants: 0x27303f,
      skin: 0xd9ab90,
      hair: 'long',
      long: true,
      scarf: 0xa3121c,
      shoe: 0x3a2318,
    }),
    sato = makePerson({
      coat: 0x6b7a72,
      pants: 0x34332f,
      skin: 0xc79a7c,
      hair: 'crop',
      hairC: 0x8d8d8c,
      apron: 0x1f3557,
      size: 1.0,
    });
  const man = makePerson({
    coat: 0x050507,
    pants: 0x040405,
    skin: 0x8d8f92,
    hair: 'hood',
    grip: 2,
    size: 1.1,
  });
  const cat = makeCat(),
    car = jeep(street.signs, street.mats.mud.map);
  const folk = [hana, sato, man];
  for (const p of folk) {
    scene.add(p.root);
    p.root.visible = false;
  }
  scene.add(cat.root, car.root);
  cat.root.visible = false;
  // groceries, phone, glass, blood
  const std = (color, roughness, o = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...o });
  const bag = new THREE.Group();
  {
    const pr = [
        [0.018, -0.1],
        [0.03, -0.125],
        [0.062, -0.165],
        [0.088, -0.215],
        [0.1, -0.29],
        [0.106, -0.36],
        [0.098, -0.41],
        [0.07, -0.435],
        [0, -0.44],
      ],
      g = new THREE.LatheGeometry(
        new THREE.SplineCurve(pr.map((p) => new THREE.Vector2(...p))).getPoints(30),
        44,
      ),
      p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i),
        a = atan2(p.getZ(i), p.getX(i)),
        k = clamp((y + 0.44) / 0.34), // folds run down from the knot and die out over the groceries
        f =
          1 +
          k * (0.13 * sin(a * 7 + y * 9) + 0.08 * sin(a * 12 + 2 - y * 16)) +
          (1 - k) * (0.1 * max(0, sin(a * 2 + 0.6)) + 0.04 * sin(a * 5 + y * 31)) +
          0.018 * sin(a * 17 + y * 60);
      p.setXYZ(i, p.getX(i) * f * 0.74, y, p.getZ(i) * f * 1.22);
    }
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, std(0xa9aeaa, 0.42, { transparent: true, opacity: 0.94, side: 2 }));
    m.castShadow = true;
    bag.add(m);
    m.position.y = 0.055;
    // two loops, drawn flat by the weight where the fingers go through: that place is the middle of the group
    for (const s of [-1, 1]) {
      const g = new THREE.TubeGeometry(
        new THREE.CatmullRomCurve3(
          [
            [0.016, -0.075, -0.02],
            [0.009, -0.03, -0.043],
            [0.0035, 0, -0.036],
            [0.003, 0.001, 0],
            [0.0035, 0, 0.036],
            [0.009, -0.03, 0.043],
            [0.016, -0.075, 0.02],
          ].map(([x, y, z]) => new THREE.Vector3(s * x, y, z)),
        ),
        36,
        0.0036,
        7,
      );
      bag.add(new THREE.Mesh(g, m.material));
    }
    bag.userData.hold = 'bag';
  }
  const phone = makePhone();
  giveTo(hana.arms[1].h, bag);
  giveTo(hana.arms[0].h, phone);
  phone.visible = false;
  const glass = makeGlass();
  giveTo(man.arms[0].h, glass);
  const blood = new THREE.MeshPhysicalMaterial({ color: 0x4a0206, roughness: 0.07, clearcoat: 1 }),
    wet = bloody(man.blood);
  const knife = makeKnife();
  giveTo(man.arms[1].h, knife);
  // on the road home he has no head: it is elsewhere (parts.js)
  const neck = stump(0.066, 0.14);
  neck.position.set(0, 1.52, -0.02);
  neck.visible = false;
  man.body.add(neck);
  const gU = ghostly(man);
  let parts = null;
  const wayOf = wetWay(X.scene, man);
  let wayAt = -1;
  man.eye = D; // what his head turns to, when it may (man.watch)
  let gv = 0;
  // a piece of a broken tumbler: a jagged bit of the curved wall, with its thickness
  const splinter = () => {
    const P = [
        [-0.019, -0.006],
        [-0.006, -0.0125],
        [0.012, -0.009],
        [0.021, 0.003],
        [0.004, 0.0065],
        [-0.009, 0.0125],
      ],
      sh = new THREE.Shape(P.map((p) => new THREE.Vector2(...p))),
      g = new THREE.ExtrudeGeometry(sh, { depth: 0.0026, bevelEnabled: false, curveSegments: 1 }).rotateX(
        -PI / 2,
      ),
      p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + 0.0035 - p.getX(i) * p.getX(i) * 9);
    g.computeVertexNormals();
    return g;
  };
  const shards = new THREE.InstancedMesh(
      splinter(),
      new THREE.MeshPhysicalMaterial({
        color: 0x5f7a80,
        roughness: 0.06,
        clearcoat: 1,
        transparent: true,
        opacity: 0.5,
        side: 2,
      }),
      34,
    ),
    SH = [];
  shards.frustumCulled = false;
  shards.visible = false;
  scene.add(shards);
  const drops = [...Array(9)].map((_, i) => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.0085, 10, 10), blood);
    m.scale.y = 1.7;
    m.visible = false;
    scene.add(m);
    return m;
  });
  const pg = new THREE.CircleGeometry(0.34, 56),
    pp = pg.attributes.position;
  for (let i = 1; i < pp.count; i++) {
    const a = atan2(pp.getY(i), pp.getX(i)),
      k = 0.7 + 0.2 * sin(a * 3 + 1) + 0.13 * sin(a * 7);
    pp.setXY(i, pp.getX(i) * k, pp.getY(i) * k);
  }
  pg.rotateX(-PI / 2);
  const pool = new THREE.Mesh(pg, blood.clone());
  Object.assign(pool.material, { roughness: 0.3, envMapIntensity: 0.15, clearcoat: 0 });
  pool.material.color.set(0x2a0103);
  pool.material.polygonOffset = true;
  pool.material.polygonOffsetFactor = -4;
  pool.visible = false;
  scene.add(pool);
  // pale fingers for the window
  const fingers = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    const a = new THREE.Mesh(new THREE.CapsuleGeometry(0.0085, 0.085, 6, 12), std(0x8f948f, 0.5));
    a.rotation.z = PI / 2 - 0.25;
    a.position.set(0.035, -i * 0.026, 0);
    const b = new THREE.Mesh(new THREE.CapsuleGeometry(0.007, 0.06, 6, 12), a.material);
    b.position.set(0.082, -i * 0.026 - 0.03, 0);
    b.rotation.z = 0.12;
    fingers.add(a, b);
  }
  fingers.visible = false;
  scene.add(fingers);
  const grab = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    const a = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.0095, 0.1 + (i % 3 ? 0.02 : 0), 6, 12),
      fingers.children[0].material,
    );
    a.position.set(i * 0.03, -0.055, 0);
    a.rotation.set(-0.25, 0, (i - 1.5) * 0.07);
    grab.add(a);
  }
  grab.visible = false;
  scene.add(grab);
  const bagHome = bag.clone();
  bagHome.position.set(6.2, 1.225, -4.62);
  bagHome.quaternion.identity();
  bagHome.visible = false;
  house.root.add(bagHome);

  let dt = 0,
    T = 0,
    skip = false,
    gen = null,
    blood0 = 0,
    dripT = 0,
    catP = null,
    carS = null,
    foot = 0,
    lampF = 0,
    carHide = null;
  const st = {
    cine: false,
    act: null,
    label: '',
    target: null,
    foe: null,
    hold: 0,
    still: 0,
    place: 'street',
    night: 1,
    checkpoint: 0,
  };
  /* --- direction helpers --- */
  const V = (p) => new THREE.Vector3(...p);
  // Genzo appears and burns away; see() only changes how solid he looks
  const show = (v, now) => {
      if (v > 0 && !man.root.visible) gU.value = 0;
      gv = v;
      if (now) gU.value = v;
      if (v <= 0 && now && !man.keep) man.walk(); // whatever he was doing, he is not doing it when he comes back
      man.root.visible = v > 0 || !now;
    },
    see = (v) => {
      gv = v;
    };
  const cut = (pos, look, fov = 40, hand = 1) => {
    CAM.on = true;
    CAM.pos.set(...pos);
    CAM.look.set(...look);
    CAM.fov = fov;
    CAM.hand = hand;
  };
  function* shot(d, from, to, tick) {
    let t = 0,
      hush = snd.ahead; // snd.before(): the end of this shot is silent
    snd.ahead = null;
    while (t < d && !skip) {
      if (hush && t >= d - hush[0]) {
        snd.brace(hush[0] + hush[1]);
        hush = null;
      }
      const k = clamp(t / d),
        a = from(k, t),
        b = to ? to(k, t) : a;
      cut(a.pos, a.look, a.fov, a.hand);
      tick?.(t, k);
      t += dt;
      yield;
    }
  }
  const move =
    (p0, p1, l0, l1 = l0, f0 = 40, f1 = f0, hand = 1) =>
    (k) => {
      const e = ease(k);
      return { pos: lerp3(p0, p1, e), look: lerp3(l0, l1, e), fov: mix(f0, f1, e), hand };
    };
  // close on somebody who moves: the picture follows the head. side and away in metres from the face, in how far it comes nearer
  const cl = new THREE.Vector3();
  const close = (p, side, away, inn = 0, hand = 0.8, rise = 0.07) => {
    let q = null;
    return (k) => {
      (p.head || p.m.head).getWorldPosition(cl);
      cl.y += 0.03; // the face stands high in the frame, above the words
      if (q && hypot(q[0] - cl.x, q[2] - cl.z) > 0.6) q = null; // she was only just put here
      q = q ? [mix(q[0], cl.x, 0.12), mix(q[1], cl.y, 0.12), mix(q[2], cl.z, 0.12)] : [cl.x, cl.y, cl.z];
      const d = away - inn * ease(k),
        s = sin(p.a),
        c = cos(p.a);
      return {
        pos: [q[0] + s * d + c * side, q[1] + rise, q[2] + c * d - s * side],
        look: [q[0], q[1], q[2]],
        fov: 30,
        hand,
      };
    };
  };
  // a spoken line on the face of the one who says it, with a little light from the side so that it can be read in the dark
  function* faceShot(
    p,
    sec,
    side = 0.3,
    { away = 0.95, inn = 0.14, rise = 0.02, I = 0.34, c = 0xffd9b0, tick } = {},
  ) {
    const old = X.headlightNow(),
      f = close(p, side, away, inn, 0.8, rise),
      w = p.a;
    yield* shot(sec, f, null, (t, k) => {
      if (I)
        X.headlight(
          cl.x + sin(w) * 0.75 + cos(w) * side * 2.2,
          cl.y + 0.35,
          cl.z + cos(w) * 0.75 - sin(w) * side * 2.2,
          I,
          c,
        );
      tick?.(t, k);
    });
    X.headlight(old.x, old.y, old.z, old.I, old.c);
  }
  // Hana indoors, in her sleeping robe
  const H2 = {
    root: X.hana.root,
    m: X.hana,
    x: 0,
    z: 0,
    a: 0,
    v: 0,
    lie: false,
    opt: {},
    place(x, z, a) {
      this.x = x;
      this.z = z;
      if (a !== undefined) this.a = a;
      this.v = 0;
    },
    stand(x, z, a) {
      X.stand();
      this.m.turned = 0;
      this.m.jerk = 0;
      Object.assign(this.m.actor, { still: false, base: st.checkpoint > 6 ? { f: 0.22, g: 0.2 } : null });
      this.lie = false;
      this.place(x, z, a);
    },
    lay() {
      X.bed(true);
      this.lie = true;
      this.x = -4.3;
      this.z = -4.1;
      this.opt = {};
    },
    hide() {
      this.root.visible = false;
    },
    go: hana.go,
    turn: hana.turn,
    animate(d, t) {
      this.m.animate(d, t, this.lie ? 0 : this.v, {
        sleep: this.lie,
        talk: (this.talk = Math.max(0, (this.talk || 0) - d)),
        ...this.opt,
      });
      if (!this.lie) {
        // she goes down at the pace of her knees
        this.kn = mix(this.kn || 0, this.opt.kneel ? 1 : 0, 0.2);
        this.root.position.set(this.x, X.floorY(this.x) - 0.5 * this.kn, this.z);
        this.root.rotation.y = this.a;
      }
      this.after?.(d, t);
    },
  };
  const tears = [-1, 1].map((q) => {
    const m = new THREE.Mesh(
      new THREE.SphereGeometry(0.0042, 12, 10),
      new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        roughness: 0.02,
        clearcoat: 1,
        transparent: true,
        opacity: 0.75,
        emissive: 0xffd9b0,
        emissiveIntensity: 0.25,
      }),
    );
    m.visible = false;
    X.hana.head.add(m);
    return { m, q, t: q * 0.8 };
  });
  st.cry = false;
  const weep = (d) =>
    tears.forEach((w) => {
      w.m.visible = st.cry && H2.root.visible;
      if (!st.cry) return;
      w.t += d * 0.32;
      const k = (w.t % 1.4) / 1.4;
      w.m.position.set(w.q * (0.03 + k * 0.004), 0.107 - k * 0.052, 0.076 + 0.006 * sin(k * 3) - k * 0.004);
      w.m.scale.set(1, 1.6 + k, 0.7);
    });
  const un = (x) => (x < -80 ? x - X.STX : x),
    near = (a, b) => hypot(un(a.x) - un(b.x), a.z - b.z);
  // The last picture of a cutscene when the one before looks somewhere else: Shiro turns to where the way
  // goes on, and the camera is already standing where it will be when you play. Call it just before end().
  const turnTo = (a, w) => ((((w - a + PI) % (2 * PI)) + 2 * PI) % (2 * PI)) - PI;
  function* settle(yaw, sec = 0.8, tick) {
    const a = D.a,
      w = turnTo(a, yaw);
    D.v = 0;
    C.yaw = yaw;
    yield* shot(
      sec,
      (k) => {
        const p = X.playPose(yaw),
          e = 1 - ease(k);
        return {
          pos: [p.pos[0] + sin(yaw) * 0.18 * e, p.pos[1] + 0.05 * e, p.pos[2] + cos(yaw) * 0.18 * e],
          look: p.look,
          fov: p.fov - 4 * e,
          hand: 0.3,
        };
      },
      null,
      (t, k) => {
        D.a = a + w * ease(min(1, k * 1.4));
        tick?.(t, k);
      },
    );
    D.a = a + w;
  }
  function* linger(sec) {
    let t = 0;
    while (t < sec) {
      t += dt;
      yield;
    }
  }
  // walk anyone anywhere, stairs included
  const guide = (q, t, sp) => {
    const uq = q.x < -80,
      ut = t.x < -80,
      path = X.route(q, uq === ut ? t : uq ? { x: -112.6, z: 0 } : { x: 12.4, z: -0.15 });
    q.go(dt, path[0].x, path[0].z, sp);
    X.warp(q);
  };
  const task = (n, text) => {
    X.task(n || '');
    if (text !== undefined) goal(text);
  };
  const burst = (x, y, z) => {
    shards.visible = true;
    SH.length = 0;
    for (let i = 0; i < 34; i++)
      SH.push({
        p: new THREE.Vector3(x, y, z),
        v: new THREE.Vector3((Math.random() - 0.5) * 2.4, Math.random() * 1.8, (Math.random() - 0.5) * 2.4),
        r: Math.random() * 6,
        f: y - 0.04,
      });
  };
  function* setup(p, x, z, a, dk = 0.6) {
    begin();
    place(p);
    for (const q of folk) {
      q.root.visible = false;
      q.pose = {};
      q.look = q.nod = 0;
    }
    man.body.rotation.set(0, 0, 0);
    glass.visible = false;
    st.wound = 1;
    st.peek = null;
    bagHome.visible = true;
    X.dark(dk);
    fingers.visible = false;
    house.winU.s.value = -9;
    house.sash[1].position.z = -2.4;
    for (const c of house.up.closet) c.rotation.y = 0;
    dogAt(x, z, a);
    C.yaw = a;
    X.fade(1);
    end();
  }
  // wait until Shiro reaches a place, and acts there if it has a label
  function* at(x, z, rad, label, tick, trail = true, bad = false) {
    let done = false,
      t = 0;
    while (!done) {
      t += dt;
      const nr = hypot(D.x - x, D.z - z) < rad;
      st.target = trail ? { x, z, bad } : null;
      st.label = nr ? label : '';
      st.act =
        nr && label
          ? () => {
              done = true;
            }
          : null;
      if (tick?.(t, nr)) {
        done = nr && !label ? true : done;
        break;
      }
      yield;
    }
    st.label = '';
    st.act = null;
    st.target = null;
    return done;
  }
  function* wait(d, tick) {
    let t = 0;
    while (t < d && !skip) {
      tick?.(t);
      t += dt;
      yield;
    }
  }
  const talk = (who, name, text, s) => {
    if (skip) return;
    if (who && !(X.speech() > 0.12)) who.talk = s - 0.4; // else she is still waiting for her turn
    say(name, text, s, true);
  };
  const begin = () => {
      st.cine = true;
      skip = false;
      X.bars(true);
      goal('');
      st.label = '';
      st.act = null;
      D.v = 0;
    },
    end = () => {
      skip = false;
      st.cine = false;
      CAM.on = false;
      X.bars(false);
      C.free = 0;
    };
  const place = (p) => {
    st.place = p;
    X.world(p);
  };
  const dogAt = (x, z, a) => {
      D.x = x;
      D.z = z;
      D.a = a;
      D.v = 0;
    },
    dogGo = (x, z, sp) => {
      const dx = x - D.x,
        dz = z - D.z,
        d = hypot(dx, dz);
      if (d < 0.05) {
        D.v = mix(D.v, 0, min(1, dt * 8));
        return true;
      }
      const w = atan2(dx, dz),
        q = ((((w - D.a + PI) % (2 * PI)) + 2 * PI) % (2 * PI)) - PI;
      D.a += q * (1 - Math.exp(-dt * 7));
      D.v = mix(D.v, sp, min(1, dt * 6));
      const s = min(d, D.v * dt);
      D.x += (dx / d) * s;
      D.z += (dz / d) * s;
      return false;
    };
  const face = (p, x, z, k) => p.turn(dt, atan2(x - p.x, z - p.z), k),
    dHana = () => hypot(D.x - hana.x, D.z - hana.z);
  const lamp = (f) => {
    for (const l of street.lamps) if (!l.steady) l.on = f(l);
  };
  function drive(z0, z1, x, sp, onNear) {
    const dir = z1 < z0 ? -1 : 1;
    car.root.visible = true;
    car.root.position.set(x + X0, 0, z0);
    car.root.rotation.y = dir < 0 ? PI : 0;
    carS?.stop();
    carS = snd.car();
    st.car = { z: z0, z1, x: x + X0, dir, sp, onNear };
  }
  function runCar() {
    const c = st.car;
    if (!c) return;
    c.z += c.dir * c.sp * dt;
    car.root.position.z = c.z;
    for (const w of car.wheels) w.rotation.x += (c.sp * dt) / 0.36;
    const d = c.z - D.z;
    carS?.set(abs(d), clamp((c.x - D.x) * -cos(C.yaw) * 0.2 + -sin(C.yaw) * d * 0.05, -1, 1));
    if (abs(d) < 4 && D.x < X0 + 2.0) D.x = mix(D.x, X0 + 2.1, min(1, dt * 9));
    c.onNear?.(c, d);
    X.headlight(c.x, 0.85, c.z + c.dir * 5.5, 24 * smooth(60, 30, abs(d)), 0xffd9a0);
    if ((c.z - c.z1) * c.dir > 0) {
      car.root.visible = false;
      carS?.stop();
      carS = null;
      st.car = null;
      X.headlight(0, 0, 0, 0);
    }
  }
  const flick = (r = 3) => (sin(T * r * 6.28) + sin(T * r * 2.7 + 1) > 0.55 ? 0.12 : 1); // slow enough to stay clear of strobing
  const steps = (p, k = 1) => {
    foot += p.v * dt;
    if (foot > 0.72) {
      foot = 0;
      snd.walk(k * 0.7, clamp((p.x - D.x) * 0.2, -0.8, 0.8));
    }
  };
  function squeeze() {
    snd.glass();
    X.shake(0.5);
    glass.visible = false;
    man.grip.R = 1; // the fist goes on closing, through the glass
    shards.visible = true;
    SH.length = 0;
    const p = man.arms[0].h.getWorldPosition(new THREE.Vector3());
    p.y -= 0.07;
    for (let i = 0; i < 34; i++)
      SH.push({
        p: p.clone(),
        v: new THREE.Vector3((Math.random() - 0.5) * 1.5, Math.random() * 1.3, (Math.random() - 0.5) * 1.5),
        r: Math.random() * 6,
      });
    blood0 = 0.01;
  }
  const q4 = new THREE.Matrix4(),
    e4 = new THREE.Euler(),
    h3 = new THREE.Vector3();
  function gore() {
    wet.value = mix(
      wet.value,
      blood0 > 0 ? 0.55 + blood0 * 0.4 : st.wound ? 0.75 * st.wound : 0,
      min(1, dt * 1.6),
    );
    if (shards.visible) {
      SH.forEach((s, i) => {
        if (s.p.y > (s.f ?? 0.006)) {
          s.v.y -= 9.8 * dt;
          s.p.addScaledVector(s.v, dt);
          s.r += dt * 9;
          if (s.p.y < (s.f ?? 0.006)) {
            s.p.y = s.f ?? 0.006;
          }
        }
        // in the air they tumble; on the ground they lie flat, each its own way round
        const down = s.p.y <= (s.f ?? 0.006) + 1e-4,
          big = 0.4 + ((i * 0.618) % 1) * 0.9;
        q4.makeRotationFromEuler(
          down ? e4.set(sin(i * 7) * 0.12, i * 2.4, i % 3 ? 0 : PI) : e4.set(s.r, s.r * 1.3, 0),
        );
        q4.scale(h3.set(big, 1, big * (0.7 + ((i * 0.37) % 1) * 0.6)));
        q4.setPosition(s.p.x, s.p.y - (down ? 0.0035 : 0), s.p.z);
        shards.setMatrixAt(i, q4);
      });
      shards.instanceMatrix.needsUpdate = true;
    }
    if (blood0 > 0) {
      man.arms[0].h.getWorldPosition(h3);
      h3.y -= 0.15;
      if (man.v < 0.2) {
        blood0 = min(1, blood0 + dt * 0.13);
        pool.visible = true;
        pool.position.set(h3.x, 0.004, h3.z);
        pool.scale.setScalar(0.12 + blood0 * 0.95);
      }
      drops.forEach((d, i) => {
        const u = d.userData;
        u.t = (u.t ?? i * 0.17) + dt;
        const f = (u.t % 1.5) - 0.3;
        d.visible = f > 0 && f < 0.52 && man.root.visible && man.v < 0.3;
        if (d.visible)
          d.position.set(h3.x + sin(i * 5) * 0.02, max(0.01, h3.y - 4.9 * f * f), h3.z + cos(i * 5) * 0.02);
      });
      if ((dripT -= dt) < 0 && man.v < 0.2 && man.root.visible) {
        dripT = 0.42 + Math.random() * 0.3;
        if (st.close) snd.drip();
      }
    }
  }
  // how he moves: 'still', 'glide', 'twitch', 'hunt', 'crawl' (haunt.js); nothing for his ordinary walk
  const mode = (m) => {
    man.walk();
    man.mode = m;
    man.keep = !!m;
  };
  // grave clay, still wet
  const CLAY = 0x756a58;
  const printsUpTo = (n) => {
    for (let i = 0; i < n; i++) X.showPrint(i);
  };
  const clearGore = () => {
    st.wound = 0;
    shards.visible = false;
    blood0 = 0;
    pool.visible = false;
    drops.forEach((d) => (d.visible = false));
    wet.value = 0;
    man.grip.R = 0;
    glass.visible = true;
  };

  /* ================= SCENES ================= */
  function* shop() {
    begin();
    place('street');
    clearGore();
    lamp(() => 1);
    for (const p of folk) {
      p.root.visible = false;
      p.pose = {};
      p.look = p.nod = 0;
    }
    show(0, 1);
    house.root.visible = false;
    hana.root.visible = sato.root.visible = true;
    phone.visible = false;
    bag.visible = false;
    hana.place(X0 - 7.3, 5.05, 0.06);
    sato.place(X0 - 7.55, 7.0, PI);
    dogAt(X0 - 6.35, 4.95, -0.45);
    hana.pose = { L: [-0.95, 0.12, -0.75] };
    sato.pose = { R: [-0.55, 0.12, -0.75], L: [-0.5, 0.15, -0.8] };
    X.fade(1);
    X.chapterTitle(
      'Chapter 1',
      'The Road Home. Kalidhar, Kumaon, 11:40 pm. Thirteen days after Grandma Kiku died',
    );
    yield* shot(
      3.2,
      move(S(3.6, 1.25, -5.4), S(1.7, 1.5, -0.6), S(-3, 1.7, 4.2), S(-3.4, 1.7, 4.6), 46, 40),
      null,
      (t) => {
        if (abs(t - 2) < 0.02) snd.creak(0.2);
      },
    );
    X.chapterTitle('');
    talk(sato, 'Mr. Sato', 'S01', 3.2);
    yield* shot(
      4.1,
      move(S(-6.75, 1.53, 4.75), S(-6.85, 1.53, 4.95), S(-7.55, 1.47, 7.0), undefined, 32),
      null,
      () => {
        sato.look = 0.15;
      },
    );
    bag.visible = true;
    hana.pose = { L: [-0.12, 0.1, -0.2] };
    talk(hana, 'Hana', 'H01', 1.9);
    yield* shot(1.8, move(S(-7.95, 1.5, 6.45), S(-7.9, 1.5, 6.4), S(-7.25, 1.48, 5.0), undefined, 30));
    talk(sato, 'Mr. Sato', 'S02', 6.5);
    sato.look = -0.12;
    yield* shot(1.5, close(sato, 0.36, 1.12, 0.28));
    // what she hears, with the black lane behind her
    hana.actor.set({ f: 0.35, a: 0.5, g: 0.3 });
    yield* shot(2, close(hana, -0.4, 1.15, 0.1), null, (t) => {
      if (t > 0.8) hana.actor.set({ f: 0.8, g: 0.4, h: 0.5, l: 0.5 }); // she nearly looks round
    });
    snd.before(0.5);
    yield* shot(1.9, close(sato, 0.12, 0.92, 0.12, 0.5));
    hana.actor.set({ f: 0.95, g: 0.5, h: 0.7, l: -0.1 });
    yield* shot(1.2, close(hana, -0.3, 0.9, 0.05));
    hana.actor.set(null);
    sato.look = 0;
    // out of the light, onto the road
    hana.place(X0 - 4.6, 2.5, PI / 2);
    dogAt(X0 - 5.2, 2.2, PI / 2);
    face(sato, X0 - 3, 2.4, 99);
    snd.creak(0.3);
    // the player has him from here: out to the road at her side
    const OUT = [
      [-1.4, 2.4],
      [1.6, 1.1],
      [3.35, -2.2],
      [3.35, -9],
    ];
    yield* settle(PI / 2, 0.6);
    end();
    let leg = 0,
      nag = 8;
    while (hana.z > -2.4 || dHana() > 4) {
      if (leg < 4 && dHana() < 4.5) {
        if (hana.go(dt, X0 + OUT[leg][0], OUT[leg][1], D.v > 2.4 ? 2.9 : 1.6)) leg++;
        steps(hana);
      } else {
        hana.v = mix(hana.v, 0, min(1, dt * 8));
        face(hana, D.x, D.z, 3);
        if (dHana() > 4.5 && (nag -= dt) < 0) {
          nag = 9;
          say('Hana', 'H05', 2, true);
        }
      }
      goal(
        X.touch
          ? 'Walk home with Hana. Drag on the left to move.'
          : 'Walk home with Hana. W A S D to move, mouse to look.',
      );
      st.target = { x: hana.x, z: hana.z };
      yield;
    }
    st.target = null;
    begin();
    yield* figure();
  }
  function* figure() {
    st.checkpoint = 1;
    X.save(1);
    sato.root.visible = false;
    bag.visible = true;
    hana.root.visible = true;
    hana.pose = { L: [-0.1, 0.1, -0.12] };
    hana.place(X0 + 3.35, -3, PI);
    dogAt(X0 + 2.75, -2.7, PI);
    show(1, 1);
    // between the two farthest lamps, where no light falls. Nobody points at it
    const dead = () => lamp((l) => (l.street === 0 ? 0 : 1));
    dead();
    man.place(X0 + 3.5, 12.2, PI);
    man.pose = { R: [-0.03, 0.04, -0.06], L: [-0.03, 0.04, -0.06] };
    mode('still');
    st.close = 0;
    const walkOn = () => {
      hana.go(dt, X0 + 3.35, -40, 1.15);
      dogGo(X0 + 2.75, -40, 1.15);
      steps(hana);
    };
    yield* shot(
      6.4,
      (k, t) => ({
        pos: [X0 + 2.0 - k * 0.2, 1.05, hana.z - 3.3],
        look: [X0 + 2.75 - k * 0.1, 1.12, hana.z + 1.6],
        fov: 38,
      }),
      null,
      (t) => {
        walkOn();
        if (t < 0.1) talk(hana, 'Hana', 'H02', 4);
      },
    );
    // Shiro senses it first
    yield* shot(
      2.2,
      () => ({ pos: [D.x - 0.75, 0.4, D.z - 0.75], look: [D.x, 0.5, D.z + 0.1], fov: 34 }),
      null,
      (t) => {
        hana.go(dt, X0 + 3.35, -40, 1.15);
        D.v = mix(D.v, 0, 0.2);
        D.a += (6.28 - 0.1 - D.a) * min(1, dt * 3.5);
        if (t > 0.9 && t - dt <= 0.9) snd.growl();
      },
    );
    D.a = -0.1;
    hana.v = 0;
    st.still = 1;
    const far = (k) => ({
      pos: [D.x - 0.25, 0.72, D.z + 0.5],
      look: [X0 + 3.0, 1.1, 12.2],
      fov: mix(27, 15, ease(k)),
      hand: 0.6,
    });
    yield* shot(4, far); // is that a man, or the dark between two lamps?
    talk(hana, 'Hana', 'H03', 2.2);
    X.woof();
    yield* shot(
      2.4,
      () => ({ pos: [D.x - 0.5, 0.42, D.z + 1.25], look: [D.x + 0.18, 0.62, D.z], fov: 42, hand: 1.6 }),
      null,
      () => {
        show(0, 1);
        face(hana, X0 + 2.4, 20, 5);
      },
    );
    yield* shot(2.2, () => far(1)); // the same picture, and nothing in it
    // nearer, under the lamp they have just walked through: a hand
    const L1 = street.lamps.find((l) => l.street === 1);
    man.place(X0 + 1.7, L1.z + 0.3, PI);
    man.pose = { R: [-1.15, 0.05, -0.85], L: [-0.15, 0.1, -0.35] };
    show(1, 1);
    const hp = () => {
      const v = man.arms[0].h.getWorldPosition(h3);
      return [v.x, v.y - 0.07, v.z];
    };
    let done = false;
    st.close = 1;
    for (let i = 0; i < 8; i++) man.animate(0.2, T);
    man.root.updateMatrixWorld(true);
    yield* shot(
      4,
      (k, t) => {
        const h = hp();
        return {
          pos: [h[0] - 0.34 + k * 0.06, h[1] + 0.1, h[2] - 0.42],
          look: [h[0], h[1] + 0.05, h[2]],
          fov: 34,
          hand: t > 1.5 && t < 2 ? 5 : 0.6,
        };
      },
      null,
      (t) => {
        if (t < 1.55) glass.scale.x = 1 - smooth(0.9, 1.55, t) * 0.16;
        if (t > 1.55 && !done) {
          done = true;
          squeeze();
        }
        if (done) man.pose = { R: [-0.75, 0.05, -0.7], L: [-0.15, 0.1, -0.35] };
      },
    );
    glass.scale.x = 1;
    if (!done) squeeze();
    if (skip && !pool.visible) {
      // skipped before the first drop fell: the blood and the prints still have to be where he stood
      const h = hp();
      pool.position.set(h[0], 0.004, h[2]);
      pool.scale.setScalar(0.5);
      pool.visible = true;
    }
    man.pose = { R: [-0.16, 0.12, -0.15], L: [-0.15, 0.1, -0.35] };
    man.grip.R = 0.3;
    st.wound = 1;
    // one picture that does not move: the lamp dies, and when it is back the boots are gone
    let lit = 1;
    blood0 = max(blood0, 0.3);
    yield* shot(
      6.2,
      (k) => {
        const p = pool.position;
        return { pos: [p.x - 0.5, 0.17, p.z - 0.85], look: [p.x + 0.02, 0.15, p.z], fov: 40, hand: 0.4 };
      },
      null,
      (t) => {
        const on = t < 2.7 || t > 3.5 ? 1 : 0;
        if (on !== lit) {
          lit = on;
          snd.clack();
          if (on) {
            show(0, 1);
            printsUpTo(40);
            if (blood0 > 0) pool.visible = true;
          } else {
            const q = pool.position;
            X.prints(
              [
                [q.x + 0.05, q.z - 0.12],
                [X0 + 1.55, -2],
                [X0 + 1.85, -16.2],
              ],
              0,
              CLAY,
            );
          }
        }
        lamp((l) => (l.street === 1 ? lit : l.street === 0 ? 0 : 1));
        X.black(lit ? 0 : 0.08);
      },
    );
    X.black(0);
    show(0, 1);
    mode();
    dead();
    if (!lit || skip) {
      X.prints(
        [
          [pool.position.x + 0.05, pool.position.z - 0.12],
          [X0 + 1.55, -2],
          [X0 + 1.85, -16.2],
        ],
        0,
        CLAY,
      );
      printsUpTo(40);
    }
    blood0 = 0;
    drops.forEach((d) => {
      d.visible = false;
    });
    st.close = 0;
    // she looks, and she looks past the prints that go by her feet
    yield* shot(
      1.9,
      (k) => ({
        pos: [X0 + 1.25, 1.15, hana.z - 2.7],
        look: [X0 + 2.55, 0.95, hana.z + 0.8],
        fov: mix(46, 43, k),
      }),
      null,
      (t) => {
        if (t > 0.4 && t - dt <= 0.4) talk(hana, 'Hana', 'H04', 3.9);
      },
    );
    yield* faceShot(hana, 2.5, -0.35, { away: 1.05 });
    st.still = 0;
    yield* settle(PI, 1.2, () => {
      face(hana, X0 + 3.35, -60, 5);
    });
    end();
    yield* road(-9.5);
  }
  /* --- the walk: you control Shiro, Hana walks when you stay close --- */
  function* follow(z, x = 3.35, sp = 1.55) {
    let nag = 5;
    while (hana.z > z) {
      const d = dHana(),
        ok = d < 8;
      if (ok) {
        hana.go(dt, X0 + x, z - 0.1, D.v > 2.4 ? sp * 1.9 : sp * 1.12);
        steps(hana);
        hana.look = 0;
        goal(st.hint || 'Walk home with Hana.');
        roadBeat();
      } else {
        hana.v = mix(hana.v, 0, 0.2);
        face(hana, D.x, D.z, 4);
        goal('Stay close to Hana. She won’t go on without you.');
        if ((nag -= dt) < 0) {
          nag = 9;
          say('Hana', 'H05', 2, true);
        }
      }
      yield;
    }
    hana.v = 0;
  }
  // small wrong things between the big ones. The prints that passed them stop in the middle of the road;
  // later the lamps they have walked under go out, one by one, coming nearer
  const rb = { n: 0, t: 0 };
  // anklets on the dark slope below the road. They walk when he walks, and stop one step after him
  const ank = { on: false, t: 0, late: 0, dz: -3 };
  function anklets() {
    if (!ank.on) return;
    ank.late = D.v > 0.5 ? 0.75 : ank.late - dt;
    if ((ank.t -= dt) > 0 || ank.late < 0) return;
    ank.t = 0.58 + Math.random() * 0.06;
    ank.dz = mix(ank.dz, 1.5, 0.05);
    const at = { x: X0 - 8.5, z: D.z + ank.dz };
    snd.at('ghungroo', { ...at, gain: 0.85, off: Math.random() * 3, d: 0.42, out: 0.2, lp: 3600, v: 0.6 });
    X.hear(at.x, at.z, 0.9);
  }
  // somebody down there knows her name
  function* called() {
    ank.on = false;
    snd.hush(1.6, 5, 0.9);
    let t = 0;
    const cue = (a) => t > a && t - dt <= a,
      from = { x: X0 - 13, z: hana.z - 5 };
    while (t < 8.2) {
      t += dt;
      hana.v = mix(hana.v, 0, min(1, dt * 7));
      if (cue(1.2)) {
        X.from = from;
        say('', 'K20', 2.6, true);
        X.hear(from.x, from.z, 3);
      }
      if (t > 2.6 && t < 6.8) face(hana, X0 - 7, hana.z - 3, 2.4);
      if (cue(3.9)) say('Hana', 'H120', 4, true);
      if (cue(4.4)) snd.growl();
      if (t > 6.8) face(hana, hana.x, hana.z - 9, 3);
      st.still = 0.75 * smooth(0, 1.4, t) * (1 - smooth(7, 8.2, t));
      yield;
    }
    st.still = 0;
  }
  function roadBeat() {
    anklets();
    if (rb.n === 0 && min(hana.z, D.z) < -14.6) {
      rb.n = 1;
      snd.growl();
      snd.breath(0, 0.8);
    }
    if (rb.n === 3 && min(hana.z, D.z) < -68.5) {
      rb.n = 4;
      snd.growl();
    }
    if (rb.n === 1 && hana.z < -36) {
      rb.n = 2;
      street.lamps
        .filter((l) => l.street !== undefined && l.z > hana.z + 3)
        .sort((a, b) => b.z - a.z)
        .slice(-3)
        .forEach((l, i) =>
          acts.after(0.2 + i * 1.15, () => {
            l.on = 0;
            snd.clack();
          }),
        );
    }
  }
  // someone who is only in the mirror. He stands behind Shiro, and the road there is empty
  street.mirror.before = () => {
    if (!st.mir) return;
    const m = st.mir;
    m.v = [man.root.visible, gU.value, man.x, man.z, man.a];
    man.place(m.x ?? D.x + 0.55, m.z ?? D.z + 2.3, PI);
    man.root.visible = true;
    gU.value = 1;
    man.animate(0.02, T);
    man.root.position.y = 0;
    dog.fur.visible = false;
  };
  street.mirror.after = () => {
    const m = st.mir;
    if (!m || !m.v) return;
    man.root.visible = m.v[0];
    gU.value = m.v[1];
    man.place(m.v[2], m.v[3], m.v[4]);
    dog.fur.visible = true;
    m.v = null;
  };
  function* road(z, mir) {
    parts?.end();
    if (mir) st.mir = mir;
    rb.n = z < -40 ? 2 : z < -20 ? 1 : 0;
    ank.on = false;
    st.target = null;
    hana.root.visible = true;
    bag.visible = true;
    hana.pose = { L: [-0.1, 0.1, -0.12] };
    st.hint = X.touch
      ? 'Walk home with Hana. Drag on the left to move.'
      : 'Walk home with Hana. W A S D to move, mouse to look.';
    if (z > -10) {
      yield* follow(-11.5);
      ank.on = true;
      ank.dz = -4;
      yield* follow(-17.6);
      st.hint = '';
      yield* called();
      yield* follow(-22.5);
    }
    st.hint = '';
    if (z > -26) yield* call();
    yield* follow(-31.4);
    st.mir = 0;
    pool.visible = shards.visible = false;
    yield* follow(-33);
    drive(hana.z + 46, -98, -1.55, 13, (c, d) => {
      // his shape in the headlights, only for as long as they pass
      if (!c.m && c.z < hana.z + 5) {
        c.m = 1;
        man.place(X0 - 0.15, hana.z - 9.5, 0.15);
        man.pose = {};
        mode('still');
        show(1, 1);
      }
      if (c.m === 1 && c.z < man.z + 0.6) {
        c.m = 2;
        show(0, 1);
        mode();
        snd.breath(-0.4, 1);
      }
    });
    yield* follow(-41.5);
    yield* leap();
    yield* follow(-50);
    yield* passer();
    yield* last();
    yield* gate();
  }
  // wet prints again. They begin in the middle of the road, and they turn in at her gate
  function* last() {
    X.prints(
      [
        [X0 + 1.7, -70.2],
        [X0 + 2.1, -80],
        [X0 + 3.4, -83.7],
        [X0 + 7.8, -84.05],
      ],
      0,
      CLAY,
    );
    printsUpTo(40);
    rb.n = 3;
    ank.on = true;
    ank.dz = -7;
    yield* follow(-74.5);
    ank.on = false;
    yield* follow(-79);
  }
  function* call() {
    begin();
    snd.ring();
    X.prints(null);
    const hx = hana.x,
      hz = hana.z;
    if (dHana() > 2) dogAt(hx - 0.7, hz - 0.5, 0);
    yield* shot(
      2.2,
      move([hx - 1.5, 1.35, hz - 1.7], [hx - 1.3, 1.38, hz - 1.5], [hx, 1.3, hz], undefined, 40, 36),
      null,
      (t) => {
        hana.v = 0;
        if (t > 0.7) {
          phone.visible = true;
          hana.pose = { L: [-0.1, 0.1, -0.12], R: [-0.44, 0.38, -1.56, 0.53, -0.19, 1.31, -0.08] };
          hana.nod = 0.3;
        }
        if (t > 1.5 && t - dt <= 1.5) snd.ring();
      },
    );
    talk(hana, 'Hana', 'H06', 3.2);
    // over her shoulder, well clear of the scarf: the lit phone, the dark road
    yield* shot(
      2.4,
      move(
        [hx + 0.5, 1.74, hz + 0.78],
        [hx + 0.44, 1.72, hz + 0.72],
        [hx - 0.12, 1.24, hz - 0.5],
        undefined,
        38,
        34,
      ),
    );
    hana.pose = { L: [-0.1, 0.1, -0.12], R: [-1.23, 0.39, -2.49, 0.13, 0.9, 0.58, -0.06] }; // at her ear, over the hair
    hana.nod = 0;
    st.still = 1;
    X.headlight(hx - 0.2, 1.55, hz - 0.3, 0.25, 0x9fc4ff);
    talk(hana, 'Hana', 'H07', 1.6);
    // one long look at her face while the line fills with noise
    let q = 0;
    const cue = (t, at, f) => {
      if (t > at && t - dt <= at) f();
    };
    yield* shot(
      5.8,
      move(
        [hx - 0.75, 1.55, hz - 0.85],
        [hx - 0.52, 1.54, hz - 0.62],
        [hx, 1.5, hz],
        [hx - 0.02, 1.52, hz],
        34,
        27,
      ),
      null,
      (t) => {
        cue(t, 0.5, () => snd.static(4));
        cue(t, 0.6, () => snd.rasp(1.1)); // a throat, before the words, not over them
        cue(t, 1.7, () => {
          talk(null, 'Unknown caller', 'K01', 2.7);
        });
        cue(t, 4.5, () => talk(hana, 'Hana', 'H08', 1.6));
      },
    );
    // the empty road behind her. Empty, and it stays empty
    man.pose = { R: [-0.03, 0.04, -0.06], L: [-0.03, 0.04, -0.06] };
    show(0, 1);
    snd.static(3);
    snd.after(1.8, () => st.cine && snd.rasp(1.2));
    talk(null, 'Unknown caller', 'K02', 2.6);
    yield* shot(
      3,
      move(
        [hx - 0.85, 1.5, hz - 1.35],
        [hx - 0.72, 1.5, hz - 1.25],
        [hx - 0.35, 1.42, hz + 2],
        undefined,
        36,
        32,
      ),
    );
    hana.pose = { L: [-0.1, 0.1, -0.12], R: [-0.5, 0.05, -1] };
    X.headlight(0, 0, 0, 0);
    mode('still');
    st.mir = { x: hx - 1.05, z: hz + 1.75 };
    yield* shot(
      2.2,
      move([hx - 0.4, 1.52, hz - 1.6], [hx - 0.5, 1.5, hz - 1.5], [hx - 0.5, 1.25, hz + 5], undefined, 44),
      null,
      () => face(hana, hx - 0.6, hz + 9, 6),
    ); // she turns: nothing
    // and above the road, the mirror, where she is not alone
    const M = street.mirror.pos,
      m = [M.x, M.y, M.z];
    snd.static(2.6, 0.5);
    talk(null, 'Unknown caller', 'K03', 3.8);
    yield* shot(
      5,
      move(
        [hx - 0.5, 1.55, hz - 1.4],
        [hx - 0.35, 1.85, hz - 2.5],
        [m[0] - 0.25, m[1] - 0.35, m[2]],
        [m[0], m[1] - 0.02, m[2]],
        38,
        9,
        0.6,
      ),
      null,
      (t) => cue(t, 2.7, () => snd.breath(0, 1.5)),
    );
    snd.beep();
    talk(hana, 'Hana', 'H09', 4.6);
    yield* shot(
      3.6,
      move([hx - 1.6, 1.3, hz - 1.6], [hx - 1.7, 1.3, hz - 1.7], [hx - 0.1, 1.25, hz], undefined, 38),
      null,
      (t) => {
        if (t > 1) {
          face(hana, hx, hz - 9, 4);
          phone.visible = false;
          hana.pose = { L: [-0.1, 0.1, -0.12] };
        }
      },
    );
    show(0, 1);
    phone.visible = false;
    hana.pose = { L: [-0.1, 0.1, -0.12] };
    hana.nod = 0;
    hana.place(hx, hz, PI);
    st.still = 0;
    X.headlight(0, 0, 0, 0);
    // from here he follows in the mirror for as long as you can see it
    st.mir = {};
    yield* settle(PI, 1);
    X.save(2);
    st.checkpoint = 2;
    end();
  }
  function* leap() {
    // the smell stops him. Something is in the bins. That is where everybody looks
    goal('');
    hana.v = 0;
    st.root = true;
    snd.whine();
    let t = 0;
    while (t < 1.5 || (st.car && st.car.z > D.z - 34)) {
      t += dt;
      if (t > 0.3) D.smell = mix(D.smell, 0.9, min(1, dt * 5));
      hana.v = mix(hana.v, 0, 0.2);
      st.still = min(1, t);
      yield;
    }
    st.root = false;
    begin();
    st.still = 1;
    X.noskip(true);
    const lid = street.lids[0],
      b = lid.position,
      wall = [X0 - 3.1, clamp(D.z - 4.4, -49.2, -44.4)],
      p = cat.root.position,
      rock = (q) => {
        const k = q < 0 ? 0 : Math.exp(-q * 2.6);
        lid.rotation.set(sin(q * 21) * 0.08 * k, 0, abs(sin(q * 17)) * 0.13 * k);
      };
    lid.position.set(X0 + 4.35, 0.9, -47.4);
    lid.rotation.set(0, 0, 0);
    face(hana, b.x, b.z, 99);
    const c0 = [D.x - 0.25, 0.74, D.z + 0.25],
      c1 = [D.x + 0.25, 0.66, D.z - 1.35],
      L = [b.x, 0.84, b.z];
    snd.clatter();
    snd.before(1.3);
    yield* shot(3.9, move(c0, c1, [b.x - 0.6, 0.86, b.z], L, 40, 27, 0.7), null, (q) => {
      D.a += turnTo(D.a, atan2(b.x - D.x, b.z - D.z)) * min(1, dt * 3);
      rock(q < 1.7 ? q : q - 1.7);
      if (q > 1.7 && q - dt <= 1.7) snd.clatter();
    });
    {
      // off the drum, over the lens, gone: a whole cat, and no time to look at it
      const from = [b.x - 0.12, 0.86, b.z + 0.15],
        to = [c1[0] - 0.12, 0.86, c1[2] + 0.7],
        way = atan2(to[0] - from[0], to[2] - from[2]),
        far = hypot(to[0] - from[0], to[2] - from[2]),
        fly = (q) => {
          const u = clamp(q / 0.38);
          lid.rotation.set(-0.5 * smooth(0, 0.3, u), 0, 0.35 * smooth(0, 0.4, u));
          lid.position.y = 0.9 + 0.12 * sin(PI * u);
          p.set(mix(from[0], to[0], u), mix(0.9, 0.12, u * u) + 0.5 * u * (1 - u), mix(from[2], to[2], u));
          cat.root.rotation.set(mix(0.4, 0.62, u), way, 0.22 * sin(u * 5), 'YXZ');
          cat.animate(T, 1);
          cat.root.visible = u < 1;
          // the lens follows its face: what is not near its face is torn into streaks
          const o = cat.B.head.getWorldPosition(new THREE.Vector3()).project(X.cam);
          X.rush(o.x * 0.5 + 0.5, o.y * 0.5 + 0.5, u < 1 ? smooth(0.3, 0.8, u) * 0.3 : 0);
          X.headlight(p.x + 0.4, 1.15, p.z + 0.7, 0.5 + far * 0.1, 0xdfe6ff);
        };
      fly(0);
      snd.cat();
      X.shake(X.jumps() ? 2.2 : 0.6);
      cat.maw.visible = true;
      yield* shot(
        0.46,
        (k, q) => ({ pos: c1, look: [L[0], L[1] + 0.12 * smooth(0, 0.4, q), L[2]], fov: mix(34, 58, smooth(0, 0.3, q)), hand: 3 }), // prettier-ignore
        null,
        fly,
      );
      X.rush(0.5, 0.5, 0);
      cat.maw.visible = false;
      X.headlight(0, 0, 0, 0);
      cat.root.rotation.set(0, 0, 0);
      lid.position.set(X0 + 4.24, 0.89, b.z);
      lid.rotation.set(0.04, 0, -0.13);
    }
    const run = (k) => {
      p.set(mix(D.x - 0.3, X0 + 1.2, smooth(0, 1, k)), abs(sin(k * 22)) * 0.06, mix(D.z - 0.2, D.z + 9, k));
      cat.root.rotation.y = atan2(X0 + 1.5 - D.x, 9.2);
      cat.animate(T, 0);
    };
    yield* shot(
      0.85,
      () => ({ pos: [D.x - 0.9, 0.5, D.z - 1.5], look: [p.x, 0.25, p.z], fov: 48, hand: 3 }),
      null,
      (q) => ((cat.root.visible = true), run(q / 1.1)),
    );
    cat.root.visible = false;
    // Shiro does not look after the cat. He looks at the place it ran from
    talk(hana, 'Hana', 'H10', 3.8);
    yield* faceShot(hana, 2.3, 0.35, { away: 1.05 });
    yield* shot(
      2.4,
      (k) => ({
        pos: [D.x + 1.0, 0.5, D.z - 1.05],
        look: [mix(D.x + 0.1, D.x, k), 0.58, D.z],
        fov: mix(42, 37, k),
        hand: 0.6,
      }),
      null,
      (q) => {
        D.a += turnTo(D.a, atan2(wall[0] - D.x, wall[1] - D.z)) * min(1, dt * 2);
        D.up = smooth(0.5, 1.4, q) * 0.22;
        if (q > 0.7 && q - dt <= 0.7) snd.growl();
      },
    );
    // on top of the wall, at his full height, looking down
    man.place(wall[0] - 0.02, wall[1], 0);
    man.a = atan2(D.x - man.x, D.z - man.z);
    man.pose = { R: [-0.02, 0.03, -0.04], L: [-0.02, 0.03, -0.04] };
    mode('still');
    st.manY = 1.765;
    st.gaze = { x: D.x, y: -0.4, z: D.z, max: 0.6, k: 0 };
    show(1, 1);
    X.headlight(wall[0] + 2.1, 2.2, wall[1] + 1.9, 9, 0xa9bfe6);
    const g = [D.x - 0.5, 0.62, D.z - 0.5];
    yield* shot(
      5,
      (k, q) => {
        const e = smooth(0.7, 3.4, q);
        return {
          pos: g,
          look: [wall[0], mix(0.95, 3.15, e), wall[1]],
          fov: mix(36, 24, e),
          hand: 0.7,
        };
      },
      null,
      (q) => {
        D.smell = 0.5;
        if (q > 3 && q - dt <= 3) snd.breath(-0.4, 2);
      },
    );
    X.black(0.35);
    snd.clack();
    show(0, 1);
    st.gaze = null;
    mode();
    yield* shot(1.6, () => ({ pos: g, look: [wall[0], 3.15, wall[1]], fov: 24, hand: 0.7 })); // only the sky
    X.headlight(0, 0, 0, 0);
    st.manY = 0;
    D.up = 0;
    X.noskip(false);
    yield* settle(PI, 0.9);
    end();
    st.still = 0;
    t = 0;
    while (t < 0.8) {
      t += dt;
      D.smell = mix(D.smell, 0, min(1, dt * 3));
      yield;
    }
  }
  function* passer() {
    // A lamp goes out, and he is under the next one: all of him but the head. Then not even that much holds together
    let t = 0;
    goal('');
    snd.buzz();
    st.root = true;
    while (t < 1.2) {
      t += dt;
      st.still = min(1, t);
      hana.v = mix(hana.v, 0, 0.2);
      yield;
    }
    st.root = false;
    begin();
    st.still = 1;
    st.parts = parts ||= makeParts(X.scene, X0); // st: for the picture tools
    const hz = hana.z,
      N = street.lamps.filter((l) => l.street !== undefined && l.z < hz - 1).sort((a, b) => b.z - a.z),
      cue = (q, at, f) => {
        if (q > at && q - dt <= at) f();
      },
      out = [1, 1, 1],
      set = () => lamp((l) => (N.indexOf(l) < 0 ? (l.z > hz + 6 ? 0 : 1) : (out[N.indexOf(l)] ?? 0)));
    hana.place(X0 + 2.95, hz, PI);
    dogAt(X0 + 2.1, hz + 0.1, PI);
    man.pose = { R: [-0.03, 0.04, -0.06], L: [-0.03, 0.04, -0.06] };
    mode('still');
    const stand = (l) => {
      man.place(l.x - 0.15, l.z + 0.2, 0);
      show(1, 1);
    };
    stand(N[1]);
    talk(hana, 'Hana', 'H11', 3);
    yield* shot(
      8,
      (k) => ({
        pos: [X0 + 1.75, 0.8, hz + 2.5],
        look: [X0 + 2.55, mix(1.25, 1.55, k), hz - 14],
        fov: mix(33, 24, smooth(0.3, 0.8, k)),
        hand: 0.5,
      }),
      null,
      (q) => {
        cue(q, 3.2, () => {
          out[1] = 0;
          show(0, 1);
          snd.clack();
        });
        // and the nearest lamp: there he is, close enough to see where it ends
        cue(q, 4.1, () => {
          stand(N[0]);
          snd.presence(0.1, 0);
        });
        cue(q, 6.6, () => {
          out[0] = 0;
          show(0, 1);
          snd.clack();
          snd.hush(1.4);
        });
        cue(q, 7.2, () => snd.play('bones', { g: 1 }));
        cue(q, 7.6, () => snd.thunk());
        set();
      },
    );
    out[0] = out[1] = out[2] = 1;
    set();
    snd.clack();
    snd.presence(0);
    mode();
    yield* settle(PI, 0.5);
    end();
    C.pitch = max(C.pitch, 0.3); // the road is where to look
    // Shiro is the player's own again while they come at him. Hana sees none of it: only the dog
    const z0 = D.z;
    let brushed = 0,
      cry = 0;
    t = 0;
    while (t < parts.long) {
      t += dt;
      st.still = 0;
      hana.v = 0;
      parts.tick(t, dt, z0, D, (x, z, name, g, first, near) => {
        snd.at(name, { x, z, gain: first ? g * 1.4 : g });
        if (near < 0.7 && !brushed) {
          brushed = 1;
          cry = t;
          snd.slap();
          snd.play('whimper', { g: 1.2 });
          X.shake(X.jumps() ? 0.9 : 0.3);
        }
      });
      // eyes wide, mouth shut
      D.dread = t > 1 && t < parts.long - 1 ? 0.7 : 0;
      if (cry && t - cry > 1.2 && t - cry - dt <= 1.2) snd.growl();
      X.headlight(D.x - 1.3, 1.3, D.z - 1.4, 2.6, 0xb9c8e8);
      if (t > parts.long - 2.4) face(hana, D.x, D.z, 4);
      yield;
    }
    D.dread = 0;
    parts.end();
    X.headlight(0, 0, 0, 0);
    lamp(() => 1);
    say('Hana', 'H12', 2.6, true);
    t = 0;
    while (t < 2.2) {
      t += dt;
      face(hana, D.x, D.z, 4);
      yield;
    }
    X.save(3);
    st.checkpoint = 3;
    // from here the prints go before them, and they turn in at the gate
  }
  // Hana walks a line and waits for you when you fall behind. Points are [place, x, z]
  function* lead(P, text, target, done) {
    let i = 0,
      nag = 7;
    while (true) {
      const d = dHana(),
        q = i < P.length && X.pt(...P[i]),
        e = X.pt(...P[P.length - 1]);
      // she only waits when you are behind her
      if (q && (d < 6 || hypot(D.x - e.x, D.z - e.z) < hypot(hana.x - e.x, hana.z - e.z))) {
        if (hana.go(dt, q.x, q.z, D.v > 2.4 && d > 1.5 ? 2 : 1.45)) i++;
        steps(hana);
      } else {
        hana.v = mix(hana.v, 0, min(1, dt * 8));
        if (i < P.length || d > 2) face(hana, D.x, D.z, 3);
        if (d > 5 && (nag -= dt) < 0) {
          nag = 9;
          say('Hana', 'H05', 2, true);
        }
      }
      goal(text);
      const g =
        X.worldName() === 'street' && D.x < X0 + 5
          ? { x: X0 + (D.z > -82.9 ? 3.4 : 5.4), z: D.z > -82.9 ? -84 : -84.1 }
          : target && X.pt(...target);
      st.target = g ? { x: g.x, z: g.z } : { x: hana.x - 0.5, z: hana.z };
      if (done(i >= P.length)) break;
      yield;
    }
    st.target = null;
    hana.v = 0;
  }
  const doorOpen = (v) => {
    for (const w of [street.doorW, house.frontW]) {
      const i = walls.indexOf(w);
      if (v && i >= 0) walls.splice(i, 1);
      if (!v && i < 0) walls.push(w);
    }
  };
  // the road, the gate, the yard, the hallway, the kitchen: one walk, and he walks it himself
  function* gate() {
    show(0, 1);
    street.door.position.z = -85.02;
    bagHome.visible = false;
    H2.hide();
    house.winU.s.value = -9;
    X.join('front');
    say('Hana', 'H13', 2.2, true);
    yield* lead(
      [
        ['street', X0 + 3.4, -84.1],
        ['street', X0 + 6.6, -84.1],
        ['street', X0 + 10.75, -84.1],
      ],
      'Home. Go in through the gate.',
      ['street', X0 + 9.4, -83.6],
      (there) => there && D.x > X0 + 6.4 && dHana() < 4.4,
    );
    begin();
    hana.place(X0 + 10.75, -84.1, PI / 2);
    hana.pose = { L: [-0.1, 0.1, -0.12], R: [-0.75, 0.05, -0.9] };
    hana.nod = 0.25;
    snd.keys();
    yield* shot(
      2.2,
      move(S(10.1, 1.35, -82.9), S(10.2, 1.32, -83.0), S(10.9, 1.28, -84.15), undefined, 44),
      null,
      (t) => {
        dogGo(X0 + 9.9, -83.5, 2.4);
        if (t > 1.5 && t - dt <= 1.5) snd.lock();
      },
    );
    // Shiro turns to the fence
    show(1, 1);
    man.place(X0 + 8.0, -90.86, 0.2);
    man.pose = { R: [0, 0.05, -0.1], L: [0, 0.05, -0.1] };
    mode('still');
    man.body.position.y = 0;
    st.still = 1;
    st.peek = 0.05;
    st.wound = 0.4;
    man.pose = { R: [-1.95, 0.16, -1.5], L: [-1.95, 0.16, -1.5] };
    knife.visible = glass.visible = false;
    // he hears it before there is anything to hear: his ears go flat, and the night holds its breath
    X.headlight(D.x - 0.9, 0.95, D.z - 1.1, 0.55, 0xa9bfe6);
    yield* shot(
      3.7,
      (k) => ({ pos: [D.x - 0.5, 0.5, D.z - 1.0], look: [D.x, 0.56, D.z], fov: mix(35, 28, k), hand: 0.3 }),
      null,
      (t) => {
        D.a += turnTo(D.a, atan2(-1.9, -7.2)) * min(1, dt * 4);
        if (t > 0.5 && t - dt <= 0.5) snd.growl();
        if (t > 1.5 && t - dt <= 1.5) snd.brace(3.3, 5);
        D.afraid = 0.95 * smooth(1.4, 1.9, t);
      },
    );
    // hands first. Then the rest of him, slowly, until he is taller than a man can be behind that fence
    const hook = (k) => {
      const i = min(1, k),
        j = max(0, k - 1),
        p = [mix(mix(-1.95, -0.6, i), -0.5, j), 0.16, mix(mix(-1.5, -2, i), -1, j)];
      man.pose = { R: p, L: p };
    };
    hook(0);
    X.headlight(X0 + 9.2, 2.3, -87.6, 7, 0xa9bfe6);
    yield* shot(
      6.4,
      move(S(9.5, 0.78, -84.9), S(8.7, 1.05, -87.2), S(8.0, 1.42, -90.6), S(8.0, 1.56, -90.6), 32, 20, 0.6),
      null,
      (t) => {
        if (t > 1.3 && t - dt <= 1.3) snd.creak(-0.2);
        if (t > 2.4 && t - dt <= 2.4) snd.creak(0.1);
        st.peek = mix(0.05, 0.62, smooth(0.9, 2.3, t)) + 0.66 * smooth(3.1, 5.9, t);
        hook(smooth(3.1, 5.9, t));
      },
    );
    snd.breath(-0.3, 1.8);
    yield* shot(
      3.6,
      move(S(8.35, 1.6, -89.0), S(8.22, 1.62, -89.45), S(8.0, 1.6, -90.8), S(8.0, 1.93, -90.8), 30, 24, 0.5),
      null,
      (t) => {
        st.peek = mix(1.28, 1.85, smooth(0.5, 3.4, t));
        hook(1 + smooth(0.5, 3.4, t));
      },
    );
    let n = 0;
    yield* shot(
      1.9,
      () => ({ pos: [D.x - 0.9, 0.4, D.z - 0.95], look: [D.x - 0.05, 0.5, D.z], fov: 40, hand: 2 }),
      null,
      (t) => {
        if (t > 0.1 + n * 0.55 && n < 3) {
          n++;
          X.woof();
        }
      },
    );
    X.headlight(0, 0, 0, 0);
    st.peek = 0;
    man.pose = {};
    mode();
    knife.visible = true;
    st.wound = 1;
    D.afraid = 0;
    // Hana looks, and there is only a fence
    show(0, 1);
    hana.pose = { L: [-0.1, 0.1, -0.12] };
    hana.nod = 0;
    st.still = 0;
    talk(hana, 'Hana', 'H14', 2.6);
    yield* shot(
      2.7,
      move(S(9.5, 1.42, -85.6), S(9.6, 1.42, -85.5), S(10.75, 1.42, -84.1), undefined, 36),
      null,
      () => face(hana, X0 + 8, -90.7, 5),
    );
    yield* shot(2.2, move(S(9.9, 1.3, -84.6), S(9.6, 1.3, -85), S(8.0, 1.25, -90.6), undefined, 40, 34)); // an empty fence
    talk(hana, 'Hana', 'H15', 3.8);
    yield* shot(
      3.9,
      move(S(9.2, 0.75, -83.0), S(9.35, 0.72, -83.1), S(10.4, 0.95, -83.9), undefined, 46),
      null,
      () => {
        face(hana, D.x, D.z, 4);
        hana.nod = 0.4;
        D.a += (PI / 2 - 0.3 - D.a) * min(1, dt * 3);
      },
    );
    hana.nod = 0;
    talk(hana, 'Hana', 'H16', 1.8);
    snd.slide(0.9);
    doorOpen(true);
    yield* shot(
      2.9,
      move(S(6.4, 1.15, -87.6), S(6.5, 1.2, -87.4), S(10.6, 1.05, -84.6), undefined, 46, 42),
      null,
      (t) => {
        street.door.position.z = -85.02 - smooth(0, 0.9, t) * 1.5;
        D.v = mix(D.v, 0, 0.2);
        if (t > 0.8) hana.go(dt, X0 + 12.9, -84.4, 1.5);
      },
    );
    street.door.position.z = -86.52; // open, also when the scene was skipped
    // the head comes back up behind you. It sinks when you look
    show(1, 1);
    man.place(X0 + 8.0, -90.72, 0.32);
    st.peek = 1;
    st.still = 0.5;
    yield* settle(PI / 2);
    end();
    let seen = 0;
    yield* lead([['house', -3.7, -0.62]], 'Go inside.', ['house', -2.6, -0.1], () => {
      if (X.worldName() === 'street') {
        const w = atan2(man.x - D.x, man.z - D.z) - C.yaw,
          q = abs(((((w + PI) % (2 * PI)) + 2 * PI) % (2 * PI)) - PI);
        if (q < 0.5) seen += dt;
        if (seen > 0.7 && seen < 9) {
          seen = 9;
          snd.breath(0.3, 1.4);
        }
        if (seen > 1) st.peek = max(0, st.peek - dt * 2.4);
      } else {
        st.peek = null;
        show(0, 1);
      }
      return X.worldName() === 'house' && D.x > -3.5;
    });
    // Hana slides the door shut. While it closes, he is standing in the yard
    begin();
    snd.presence(0);
    st.peek = null;
    {
      const m = X.pt('street', X0 + 8.1, -83.98);
      man.place(m.x, m.z, X.ptA('street', PI / 2));
      man.pose = { L: [-0.1, 0.06, -0.15] };
    }
    man.root.position.y = 0;
    show(1, 1);
    X.headlight(-8.5, 2.3, 1.2, 0.6, 0xbfd0f0);
    hana.place(-5.1, -0.62, -PI / 2); // clear of the leaf that swings past her
    hana.pose = { L: [-0.1, 0.1, -0.12], R: [-1.0, 0.1, -0.5] };
    let sl = 0;
    const dz = D.z,
      dx = D.x;
    yield* shot(
      3.6,
      move([dx + 1.4, 1.0, -0.12], [dx + 1.0, 1.02, -0.1], [-6, 1.12, -0.12], [-6.4, 1.22, -0.08], 44, 30),
      null,
      (t) => {
        const w = -PI / 2,
          q = ((((w - D.a + PI) % (2 * PI)) + 2 * PI) % (2 * PI)) - PI;
        D.a += q * min(1, dt * 4);
        if (t > 0.9 && t - dt <= 0.9) snd.growl();
        if (t > 1.1 && t - dt <= 1.1) snd.slide(1.6);
        street.door.position.z = mix(-86.52, -85.02, smooth(1.1, 3.0, t));
        if (!sl && t > 3) {
          sl = 1;
          snd.lock();
        }
      },
    );
    D.x = dx;
    D.z = dz;
    street.door.position.z = -85.02;
    doorOpen(false);
    X.headlight(0, 0, 0, 0);
    show(0, 1);
    X.join();
    X.prints(null); // they lie on the road, and the road is gone
    X.save(4);
    st.checkpoint = 4;
    st.still = 0;
    hana.pose = { L: [-0.1, 0.1, -0.12] };
    talk(hana, 'Hana', 'H12', 2.6);
    hana.place(-4.3, -0.66, PI / 2);
    yield* settle(PI / 2, 0.8, () => hana.go(dt, -2.2, -0.5, 1.5));
    end();
    yield* lead(
      [
        ['house', -2.2, -0.35],
        ['house', 4.7, -0.3],
        ['house', 5, -1.6],
        ['house', 5.9, -3.95],
      ],
      'Follow Hana to the kitchen.',
      ['house', 5, -1.5],
      (there) => there && D.x > 3.3 && D.z < -0.9,
    );
    yield* kitchen(true);
  }
  function* kitchen(live) {
    begin();
    X.save(4);
    st.checkpoint = 4;
    if (!live) place('house');
    hana.root.visible = true;
    show(0, 1);
    bagHome.visible = true;
    bag.visible = false;
    st.ate = 0;
    H2.hide();
    house.sash[1].position.z = -2.1;
    fingers.visible = false;
    house.winU.s.value = -9;
    hana.place(5.9, -3.95, PI);
    hana.pose = { R: [-0.7, 0.1, -0.7], L: [-0.7, 0.1, -0.7] };
    if (!live) {
      dogAt(4.7, -2.0, -2.6);
      X.fade(1);
    }
    talk(hana, 'Hana', 'H17', 4);
    yield* shot(
      1.9,
      move([6.75, 1.35, -1.35], [6.6, 1.35, -1.6], [5.7, 1.0, -3.9], undefined, 52, 48),
      null,
      () => {
        hana.nod = 0.2;
        dogGo(4.75, -1.9, 1.2);
      },
    );
    // over her shoulder at the culprit, half cross and half in love with him
    hana.nod = 0;
    hana.a = -2.35;
    yield* faceShot(hana, 2.3, 0.2, { away: 1.05 });
    hana.a = PI;
    talk(hana, 'Hana', 'H18', 3.8);
    dogAt(5.3, -1.85, 1.85);
    yield* shot(
      4.2,
      move([3.75, 0.8, -1.3], [3.95, 0.72, -1.35], [6.0, 0.75, -2.4], [6.0, 0.5, -2.15], 50, 46),
      null,
      (t) => {
        hana.nod = 0.3;
        if (hana.go(dt, 6.05, -2.8, 1.2)) {
          face(hana, 6.1, -2.1);
          hana.pose = { R: [-0.5, 0, -0.2], L: [-0.1, 0.1, -0.2], lean: 0.5 };
        }
        if (t > 2.6 && t - dt <= 2.6) snd.eat();
      },
    );
    hana.pose = {};
    hana.nod = 0;
    hana.place(6.05, -2.8, 0);
    C.yaw = 1.85;
    end();
    yield* dinner();
  }
  // his thali on the kitchen floor, and his head in it. n: what he has eaten so far
  const meal = thali().g;
  meal.position.set(6.1, 0.002, -2.1);
  meal.scale.set(1.35, 1, 1.35);
  {
    // rotis in the bowl that stands on it
    const f = thali().m[0];
    f.position.y = 0.03;
    f.scale.set(0.76, 1, 0.76);
    meal.add(f);
  }
  meal.visible = false;
  X.scene.add(meal);
  function* eating(n) {
    begin();
    goal('');
    st.label = '';
    st.act = null;
    const a = n ? 2.35 : 1.75,
      c = [6.1 + sin(a) * 0.62, 6.1 + sin(a + (n ? 0.9 : -0.8)) * 0.72];
    dogAt(6.1 - sin(a) * 0.43, -2.1 - cos(a) * 0.43, a);
    D.v = 0;
    let k = -1;
    X.headlight(6.1 + sin(a + 1.2) * 0.75, 0.75, -2.1 + cos(a + 1.2) * 0.75, 0.55, 0xffc48a);
    yield* shot(
      n ? 2.6 : 3.4,
      (q) => ({
        pos: [c[1], mix(0.3, 0.24, q), -2.1 + cos(a + (n ? 0.9 : -0.8)) * 0.72],
        look: [6.1 - sin(a) * 0.08, 0.13, -2.1 - cos(a) * 0.08],
        fov: mix(44, 38, q),
        hand: 0.5,
      }),
      null,
      (t) => {
        D.smell = 0;
        D.rear = -0.3 * smooth(0, 0.35, t);
        D.lift = -0.05 * smooth(0, 0.35, t);
        D.eat = smooth(0, 0.35, t) * (0.9 + 0.1 * sin(t * 13));
        const i = floor(t / 0.75);
        if (i !== k) {
          k = i;
          snd.eat();
        }
      },
    );
    D.eat = D.rear = D.lift = 0;
    X.headlight(0, 0, 0, 0);
    end();
  }
  function* dinner() {
    let t = 0,
      bite = false;
    meal.visible = true;
    st.target = { x: 6.1, z: -2.1 };
    while (st.ate < 4) {
      goal(st.ate ? 'Finish your dinner.' : 'Dinner! Go to your bowl.');
      const near = hypot(D.x - 6.1, D.z + 2.1) < 0.75;
      st.label = near ? 'Eat' : '';
      st.act = near
        ? () => {
            if (st.chew > 0) return;
            bite = true;
          }
        : null;
      if (bite) {
        bite = false;
        yield* eating(st.ate);
        st.ate += 2;
      }
      face(hana, D.x, D.z, 3);
      hana.nod = 0.35;
      yield;
    }
    st.label = '';
    st.act = null;
    st.target = null;
    meal.visible = false;
    say('Hana', 'H19', 3.8, true);
    goal('');
    hana.nod = 0;
    const P = [
      [5.75, -2.4],
      [5, -1.6],
      [5, -0.3],
      [-2.2, -0.2],
      [-2.2, -1.6],
      [-3.0, -2.0],
    ];
    let i = 0;
    let sh = 0;
    const noShade = () => {
      if (acts.pw.shade.visible) st.still = 0;
      acts.pw.shade.visible = false;
    };
    while (i < P.length) {
      if (hana.go(dt, P[i][0], P[i][1], 1.5)) i++;
      if (i === 3 && !sh) {
        // she crosses in front of the open entrance. When she has passed, someone is standing on the other side of the door
        sh = 1;
        const S = acts.pw.shade,
          SK = S.material.uniforms;
        S.position.set(4.4, 1.05, 4.64);
        S.rotation.y = PI;
        begin();
        dogAt(4.75, -0.75, 0.05);
        hana.place(5.15, -0.1, -PI / 2);
        yield* shot(
          5.2,
          move([4.62, 0.62, -1.75], [4.55, 0.68, -1.55], [4.4, 0.95, 4.7], undefined, 40, 31),
          null,
          (t) => {
            if (t > 0.7) hana.go(dt, 2.2, -0.1, 1.15);
            steps(hana, 0.7);
            if (hana.x < 4.5 && !S.visible) {
              S.visible = true;
              st.still = 0.7;
            }
            SK.x.value = 0.02;
            SK.r.value = -0.05 * smooth(3.4, 4.6, t); // the head tilts
            if (t < dt) snd.hush(3);
            if (t > 3.3 && t - dt <= 3.3) snd.rattle(0.1);
          },
        );
        S.visible = true;
        i = 3;
        C.yaw = -PI / 2;
        dogAt(4.3, -0.3, -PI / 2);
        end();
      }
      if (sh && D.x < 2.4) noShade();
      steps(hana, 0.7);
      t += dt;
      if (t > 2) goal('Follow Hana to bed.');
      st.target = { x: -3.1, z: -2.9 };
      yield;
    }
    // she shuts the paper door to change; if you are already in the room, she puts out the lamp
    hana.v = 0;
    const bd = house.doors.find((q) => q.name === 'bedroom');
    if (D.z > -0.8 && hypot(D.x - bd.x, D.z - bd.z) > 1.15) {
      acts.setDoor(bd, false);
      goal('');
      yield* linger(1.1);
    } else {
      snd.clack();
      X.black(0.8);
      X.dark(0.95);
      yield* linger(0.7);
    }
    H2.lay();
    hana.root.visible = false;
    X.dark(0.6);
    goal('Lie down beside Hana.');
    while (!st.lie) {
      const near = hypot(D.x + 3.1, D.z + 3.1) < 1.3;
      if (D.x < 2.4) noShade();
      st.label = near ? 'Lie down' : '';
      st.act = near
        ? () => {
            st.lie = 1;
          }
        : null;
      yield;
    }
    st.lie = 0;
    st.label = '';
    st.act = null;
    st.target = null;
    begin();
    say('Hana', 'H20', 2, true);
    X.fade(0);
    yield* wait(1.4);
    yield* night();
  }
  function* night() {
    begin();
    X.save(5);
    st.checkpoint = 5;
    place('house');
    H2.lay();
    hana.root.visible = false;
    bagHome.visible = true;
    X.dark(1);
    house.sash[1].position.z = -2.1;
    fingers.visible = false;
    dogAt(-3.1, -2.9, -1.1);
    D.lie = 1;
    X.fade(1);
    X.chapterTitle('Chapter 2', 'He’s Inside, 2:14 am');
    X.rain(true);
    st.still = 1;
    let n = 0,
      w = 0;
    const stepAt = (x, k) => {
      snd.grass(x, k);
    };
    yield* shot(
      3.4,
      move([-1.45, 1.5, -1.25], [-1.6, 1.35, -1.4], [-3.7, 0.3, -3.2], undefined, 56, 48),
      null,
      (t) => {
        D.sleep = 1;
      },
    );
    X.chapterTitle('');
    yield* shot(
      3.4,
      move([-1.9, 0.5, -1.5], [-2.0, 0.46, -1.7], [-3.3, 0.3, -2.9], [-4.6, 0.7, -2.6], 44, 38),
      null,
      (t) => {
        if ((w -= dt) < 0 && t > 0.3) {
          w = 0.95;
          stepAt(0.7 - n * 0.12, 0.45 + n * 0.05);
          n++;
        }
        if (t > 1) D.sleep = 0;
        if (t > 1.9) {
          D.lie = max(0, 1 - (t - 1.9) * 1.4);
          D.a = mix(-1.1, -PI / 2, smooth(2.1, 3.2, t));
          D.z = mix(-2.9, -2.6, smooth(2.3, 3.2, t));
        }
      },
    );
    D.sleep = 0;
    D.lie = 0;
    dogAt(-3.1, -2.6, -PI / 2);
    C.yaw = -PI / 2;
    C.pitch = 0.05;
    end();
    // it circles the house; he has two things to do about it while it does. Neither can hold the night up
    let t = 0,
      steps1 = 0;
    w = 0;
    const circling = () => {
      steps1 += dt;
      if ((w -= dt) < 0) {
        w = 0.88;
        stepAt(clamp(sin(2.6 - steps1 * 0.5) * 0.9, -0.9, 0.9), 0.65 + min(0.5, steps1 * 0.03));
      }
    };
    goal('Something is walking outside. Sniff at the bedroom door.');
    if (
      yield* at(-2.2, -1.55, 0.7, 'Sniff', () => {
        circling();
        return (t += dt) > 8;
      })
    ) {
      snd.sniff();
      X.hint('Wet mud and rain. Somebody has been standing outside.');
      D.smell = 0.8;
      yield* wait(1.2, circling);
      D.smell = 0;
    }
    t = 0;
    goal('Hana is asleep. Nudge her.');
    if (
      yield* at(-3.55, -3.4, 0.75, 'Nudge her', () => {
        circling();
        return (t += dt) > 8;
      })
    ) {
      snd.whine();
      X.hint('She only turns over. You are the only one awake.');
      yield* wait(1.4, circling);
    }
    goal('It’s going around the house. Watch the window.');
    st.target = { x: -4.6, z: -2.5 };
    t = 0;
    w = 0;
    while (t < 7.6) {
      t += dt;
      if (t > 3.9 && !st.cine) {
        begin();
        // the next pictures are taken beside him: he has to stand in the room, clear of its walls
        if (D.x < -5 || D.x > -1.6 || D.z > -1.4 || D.z < -3.2) dogAt(-3.1, -2.6, -PI / 2);
      }
      if (skip) break;
      if (st.cine) {
        const k = smooth(3.9, 7.6, t);
        cut(
          [mix(-4.35, -4.95, k), mix(1.0, 1.18, k), mix(-2.45, -2.75, k)],
          [-6, mix(1.3, 1.24, k), -2.86],
          40,
          0.8,
        );
      }
      const p = t < 3.2 ? mix(-4.2, -2.5, t / 3.2) : -2.5;
      house.winU.s.value = p + sin(T * 1.1) * 0.008;
      if (t < 3.2 && (w -= dt) < 0) {
        w = 0.85;
        stepAt(-0.3, 1.15);
      }
      if (t > 3.4 && t - dt <= 3.4) {
        st.target = null;
        snd.breath(-0.3, 1.8);
        goal('');
      }
      // it feels for the glass, presses, and slides down
      house.winU.hd.value = smooth(4.0, 4.9, t) + smooth(5.4, 7.3, t);
      if (t > 5.4 && t - dt <= 5.4) snd.scrape(-0.35, 0.3);
      if (t > 4.6 && t - dt <= 4.6) snd.creak(-0.4);
      yield;
    }
    // the window opens a little, and the shadow is gone
    const hurry = skip;
    begin();
    skip = hurry; // one scene for the player: skipping the first half skips it all
    goal('');
    st.still = 1;
    const s = house.sash[1];
    snd.slide(3.4);
    let g1 = 0;
    yield* shot(
      5.4,
      move([-3.6, 0.6, -2.5], [-4.5, 0.95, -2.5], [-6, 1.2, -2.5], [-6, 1.28, -2.45], 46, 34),
      null,
      (t) => {
        s.position.z = -2.1 - smooth(0.3, 3.4, t) * 0.3;
        if (t > 1 && t < 3.6 && t - dt <= 1) X.woof();
        if (t < 3.7) house.winU.s.value = -2.62;
        else if (!g1) {
          g1 = 1;
          house.winU.s.value = -9;
          house.winU.hd.value = 0;
          snd.clack();
          st.still = 1;
        }
      },
    );
    house.winU.s.value = -9;
    house.winU.hd.value = 0;
    s.position.z = -2.4;
    yield* shot(
      3,
      move([-4.6, 1.05, -2.35], [-5.55, 1.3, -1.98], [-6.2, 1.3, -1.9], [-6.6, 1.32, -1.85], 40, 34),
    ); // through the gap: nobody
    talk(null, '', 'Nobody. Only the rain, starting.', 3);
    snd.breath(0.8, 0.7);
    yield* shot(
      2.2,
      () => ({ pos: [D.x - 0.8, 0.42, D.z + 0.5], look: [D.x, 0.5, D.z], fov: 36 }),
      null,
      (t) => {
        D.a += (1.2 - D.a) * min(1, dt * 1.6);
        D.tilt = smooth(0.6, 1.1, t) * 0.25;
      },
    );
    D.tilt = 0;
    st.wound = 1;
    glass.visible = false;
    yield* settle(atan2(-5.9 - D.x, -2.3 - D.z));
    end();
    yield* acts.search();
  }

  const acts = makeActs({
    skipping: () => skip,
    // a copy of Genzo as he is now. It moves like him (see haunt.js): place, go, turn, animate, mode, watch, eye, twitch, pose.
    // {cheap: true}: for several at once. see(0..1) lets it burn in and out by itself; no shadow, no loose face
    makeGhost: ({ cheap } = {}) => {
      const r = cloneBody(man.root);
      const drop = [];
      r.traverse((o) => {
        if (!o.isBone && !o.isSkinnedMesh && o.parent === r) drop.push(o); // the loose face
      });
      if (cheap) drop.forEach((o) => o.removeFromParent());
      const u = ghostly({ root: r }),
        g = shell(r, u, cheap);
      g.eye = D;
      g.solid = u;
      r.visible = true;
      return g;
    },
    X,
    st,
    D,
    C,
    house,
    man,
    knife,
    close,
    faceShot,
    H2,
    cat,
    hana,
    snd,
    shot,
    move,
    wait,
    cut,
    begin,
    end,
    talk,
    dogAt,
    dogGo,
    face,
    at,
    show,
    see,
    task,
    burst,
    guide,
    near,
    grab,
    setup,
    settle,
    save: (n) => {
      X.save(n);
      st.checkpoint = n;
      D.nose = Math.max(D.nose, 85);
    },
    bleed: (v) => {
      st.wound = 1;
      blood0 = v ? 0.35 : 0;
      if (!v) {
        pool.visible = false;
        drops.forEach((d) => {
          d.visible = false;
        });
      }
    },
    fail: (a, b, k) => {
      st.cine = false;
      st.label = '';
      st.act = null;
      X.showGoal(false);
      X.noskip(false);
      X.dials(null);
      X.fail(a, b, st.checkpoint, k);
    },
    done: () => {
      gen = null;
    },
    get dt() {
      return dt;
    },
    get T() {
      return T;
    },
  });
  const entry = [
    shop,
    figure,
    () => resume(-10, 2),
    () => resume(-56, 3),
    kitchen,
    night,
    ...acts.entries.slice(6),
  ];
  function* resume(z, c) {
    begin();
    place('street');
    st.checkpoint = c;
    for (const p of folk) {
      p.root.visible = false;
      p.pose = {};
      p.look = p.nod = 0;
    }
    lamp(() => 1);
    clearGore();
    glass.visible = false;
    st.wound = 1;
    X.fade(1);
    const hz = c === 2 ? -26.5 : -52;
    hana.place(X0 + 3.35, hz, PI);
    dogAt(X0 + 2.6, hz + 0.9, PI);
    C.yaw = PI;
    end();
    hana.root.visible = true;
    bag.visible = true;
    hana.pose = { L: [-0.1, 0.1, -0.12] };
    if (c === 2) {
      // as after the call: he follows in the mirror
      mode('still');
      yield* road(-30, {});
    } else {
      yield* last();
      yield* gate();
    }
  }
  snd.skips = () => skip;
  return Object.assign(st, {
    hana,
    man,
    sato,
    cat,
    car,
    folk,
    H2,
    acts,
    seen(v) {
      gU.value = gv = v;
      man.root.visible = true;
    },
    begin(c = 0) {
      Object.assign(st, {
        hint: '',
        foe: null,
        target: null,
        still: 0,
        peek: null,
        lie: 0,
        ate: 0,
        car: null,
        act: null,
        label: '',
        barked: false,
        barkMax: 0,
        howlK: null,
        noskip: false,
        gaze: null,
        close: 0,
        mir: 0,
        frz: 0,
        cry: false,
        gold: null,
        root: false,
        manY: 0,
        hold: 0,
        wound: c > 1 ? 1 : 0,
        warned: 0,
        cine: false,
        force: null,
        hideDog: false,
        follow: false,
        showLives: false,
        lampsOut: false,
      });
      acts.reset();
      mode();
      street.lids.forEach((l) => (l.rotation.set(0, 0, 0), l.position.set(X0 + 4.35, 0.9, -47.4)));
      meal.visible = phone.visible = pool.visible = false;
      Object.assign(D, { afraid: 0, eat: 0 });
      car.root.visible = cat.root.visible = false;
      carS?.stop();
      carS = null;
      for (const p of folk) {
        p.root.visible = false;
        p.pose = {};
        p.look = p.nod = 0;
      }
      H2.opt = {};
      house.winU.hd.value = 0;
      H2.hide();
      glass.visible = c < 2;
      X.dark(0);
      X.task('');
      X.prints(null);
      X.noskip(false);
      X.showGoal(false);
      house.sash[1].position.z = -2.1;
      skip = false;
      T = 0;
      gen = entry[c]();
      if (c === 1) {
        place('street');
        st.cine = true;
        X.bars(true);
        X.fade(1);
        lamp(() => 1);
        clearGore();
      }
    },
    stop() {
      gen = null;
      st.force = null;
      for (const p of folk) p.root.visible = false;
      car.root.visible = cat.root.visible = false;
      carS?.stop();
      carS = null;
      bagHome.visible = false;
      st.car = null;
      st.cine = false;
      st.foe = null;
      CAM.on = false;
      shards.visible = false;
    },
    skip() {
      if (st.cine && !st.noskip) {
        skip = true;
        snd.clear();
        X.hush();
      }
    },
    // the title screen: he stands in the doorway
    pose(d, t) {
      H2.lay();
      H2.animate(d, t);
      show(1, 1);
      man.place(0.35, -3.2, -PI / 2 - 0.1);
      man.pose = { L: [-0.35, 0.1, -0.55], R: [-0.12, 0.12, -0.2] };
      st.wound = 1;
      glass.visible = false;
      man.animate(d, t);
      man.root.position.y = 0;
      gore();
    },
    update(d, t) {
      dt = d;
      T = t;
      if (!st.cine) {
        st.label = '';
        st.act = null;
      }
      if (st.force) {
        if (st.force.next().done) st.force = null;
      } else {
        const cutOff = skip && st.checkpoint < 6;
        gen?.next();
        // everything a skipped scene would have played, all at once: not one of it is heard
        if (cutOff) (snd.brace(0.2, 1), X.shake(0));
      }
      for (const q of house.sash) q.children[0].material.uniforms.z.value = q.position.z;
      neck.visible = st.checkpoint < 4;
      man.head.scale.setScalar(neck.visible ? 0.001 : 1);
      runCar();
      street.tiny(d, D, hana, ank.on ? D.z + ank.dz : 99);
      acts.update(d, t);
      if (st.follow && !st.hanaHid && !st.cine && H2.root.visible && !H2.lie) {
        const n = near(H2, D);
        if (st.hold < 4 && n > 1.75) guide(H2, D, n > 4 ? 3.1 : n > 2.6 ? 2.1 : 1.5);
        else {
          H2.v = mix(H2.v, 0, min(1, d * 8));
          if (n < 3) face(H2, D.x, D.z, 2);
        }
      }
      if (st.dollLook && X.worldName() === 'up')
        for (const q of house.up.dolls) {
          const w = clamp(atan2(D.x - q.g.position.x, D.z - q.g.position.z), -1.3, 1.3);
          q.head.rotation.y = mix(q.head.rotation.y, w, min(1, d * (st.dollLook > 5 ? 14 : 1.2)));
        }
      const g = gv - gU.value;
      gU.value += clamp(g, -d * (gv <= 0 ? 0.85 : 1.25), d * 1.6);
      if (gv <= 0 && gU.value < 0.02) {
        if (man.root.visible && !man.keep) man.walk();
        man.root.visible = false;
      }
      gore();
      for (const p of folk) if (p.root.visible) p.animate(d, t);
      // his head may follow you further than a neck can turn
      if (st.gaze) {
        const g = st.gaze,
          dx = g.x - man.x,
          dz = g.z - man.z,
          w = clamp(turnTo(man.a, atan2(dx, dz)), -g.max, g.max);
        g.k = mix(g.k ?? 0, w, 1 - Math.exp(-d * (g.sp || 1.6)));
        man.head.rotation.y = g.k;
        man.head.rotation.x = clamp(atan2(1.62 - (g.y ?? 1.6), hypot(dx, dz)), -0.3, 0.75) * (g.dip ?? 1);
      }
      if (H2.root.visible) {
        H2.animate(d, t);
        weep(d);
      }
      st.dear =
        (st.cine && st.place === 'street') || st.root
          ? null
          : st.gold || (hana.root.visible ? hana : H2.root.visible ? H2 : null);
      if (st.peek !== null && st.peek !== undefined && man.root.visible) {
        man.root.position.y = -0.62 + st.peek * 0.56 - 0.16;
        man.head.rotation.z = 0.22;
        man.eyes[0].visible = false;
        man.eyes[1].visible = true;
      } else {
        man.root.position.y = X.floorY(man.x) + (st.manY || 0);
        man.eyes.forEach((e) => (e.visible = true));
      }
      {
        // his boots are full of water. Not among the lies of the last night (it would give him away), not in the forest (the ground is not flat there)
        const c = st.checkpoint,
          y = X.floorY(man.x),
          wet =
            man.root.visible &&
            gU.value > 0.5 &&
            !(c > 16 && c < 20) &&
            !(c > 29 && c < 34) &&
            abs(man.root.position.y - y) < 0.02 &&
            abs(X.floorY(man.x + 0.25) - y) + abs(X.floorY(man.x - 0.25) - y) < 0.02;
        wayOf(d, wet ? y : null, c !== wayAt);
        wayAt = c;
      }
      acts.late(d, t);
    },
  });
}
