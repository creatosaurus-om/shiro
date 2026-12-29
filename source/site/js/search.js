// The search (checkpoint 36): six things for the ritual, hidden in the furniture of both floors and the garden.
// Shiro opens what he can with his paws, carries one thing at a time to the shelf room, and he is not alone in the house.
import { put as word } from './words.js';
import * as THREE from 'three';
import { nodes } from './house.js';
import { walls, solids, ring } from './solid.js';
import { makeBox, makeItem } from './containers.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, mix, smooth } from './sdf.js';
import { makeFinds, heft } from './x-d-search.js';
const { sin, cos, atan2, hypot, PI, max, min, random, floor } = Math,
  far = (a, b) => hypot(a.x - b.x, a.z - b.z),
  up = (q) => q.x < -80,
  KEY = 'shiro.search',
  W = PI / 2,
  E = -PI / 2,
  N = 0,
  S_ = PI;
export const THINGS = {
  salt: ['Salt', 'the salt'],
  mustard: ['Mustard seeds', 'the mustard seeds'],
  thread: ['Red thread', 'the red thread'],
  ghee: ['Ghee', 'the ghee'],
  matches: ['Matches', 'the matches'],
  diya: ['Four diyas', 'the four diyas'],
};
const IDS = Object.keys(THINGS),
  nameOf = (k) => (k === 'key' ? 'the iron key' : THINGS[k][1]);
// kind, the point of the wall it stands against, the way it looks, options
const PLACES = [
  ['trunk', -0.35, -4.94, N, {}], // 0 shelf room
  ['almirah', -5.94, -1.75, W, { who: 'face' }], // 1 bedroom
  ['chest', -1.06, -1.8, E, { who: 'hana' }], // 2 bedroom, too heavy for a dog
  ['basket', -5.94, -4.55, W, {}],
  ['cupboard', -5.94, 2.1, W, {}], // 4 living room
  ['drawers', -2.5, 4.64, S_, { drawer: 0 }],
  ['basket', -0.4, 4.64, S_, {}],
  ['trunk', -0.1, 0.76, N, { red: true }],
  ['tins', 3.06, -2.55, W, {}], // 8 kitchen
  ['cupboard', 6.94, -3.3, E, {}],
  ['matka', 3.06, -1.45, W, {}],
  ['sack', 6.94, -2.2, E, {}],
  ['trunk', 2.35, 4.64, S_, {}], // 12 entrance
  ['matka', 0.6, 4.8, N, { water: true, out: 1 }], // 13 garden
  ['chest', 8.6, 4.8, N, { out: 1 }],
  ['basket', -9.85, 10.6, W, { out: 1 }],
  ['sack', 10.85, 8.6, E, { out: 1 }],
  ['almirah', -106.94, -2.4, W, { who: 'locked', mirror: true }], // 17 upstairs
  ['drawers', -97.06, -2.6, E, { drawer: 1 }],
  ['sack', -100, -4.94, N, {}],
  ['tins', -96.94, -2.7, W, {}],
  ['chest', -102.75, 0.86, N, {}],
  ['basket', -105.7, 0.86, N, {}],
  ['cupboard', -97.4, 0.86, N, {}],
  ['matka', -101.44, 1.3, W, {}],
  ['trunk', -93.06, 0, E, {}],
  ['drawers', -98.3, 4.64, S_, { drawer: 2 }],
];
// the checkpoints in the house that come after the search
const AFTER = [12, 21, 22, 23, 13, 14, 15];
const MAT = { x: 0.15, z: -3.7 },
  HOME = { x: 1, z: -3.5 };

export function makeSearch(h, k0) {
  const { X, st, D, C, house, man, H2, snd } = h,
    { scene } = X,
    { pr, say, after, noise, prowl, quiet, chase, shut, food, garden } = k0,
    { shot, move, wait, cut, begin, end, talk, show, task, face } = h,
    pan = (q) => clamp(-sin(atan2(q.x - D.x, q.z - D.z) - C.yaw) * 0.95, -0.95, 0.95),
    V = (...a) => new THREE.Vector3(...a);

  /* ================= the furniture ================= */
  const root = new THREE.Group();
  root.visible = false;
  scene.add(root);
  const roomOf = (p) => {
    let k = null,
      d = 1e9;
    for (const [n, [x, z]] of Object.entries(nodes)) {
      if (x > 60 || x < -80 !== up(p) || /stair|Stair|Door|gate|hole|grave|uShut/.test(n)) continue;
      const q = { x, z },
        e = far(p, q) + (X.clear(p, q, 0) ? 0 : 50);
      if (e < d) ((d = e), (k = q));
    }
    return k;
  };
  const B = PLACES.map(([kind, x, z, a, o], i) => {
    const b = makeBox(kind, { ...o, seed: i + 21 }),
      s = b.size,
      d = s.d / 2 + 0.015,
      f = [sin(a), cos(a)],
      p = { x: x + f[0] * d, z: z + f[1] * d },
      side = Math.abs(f[0]) > 0.5,
      w = side ? s.d : s.w,
      e = side ? s.w : s.d;
    b.g.position.set(p.x, 0, p.z);
    b.g.rotation.y = a;
    root.add(b.g);
    return {
      i,
      kind,
      b,
      a,
      f,
      o,
      ...p,
      n: b.noisy,
      front: { x: p.x + f[0] * (d + 0.36), z: p.z + f[1] * (d + 0.36) },
      solid: /matka|basket|sack/.test(kind)
        ? ring(p.x, p.z, ((w + e) / 4) * 1.04)
        : [p.x - w / 2, p.x + w / 2, p.z - e / 2, p.z + e / 2],
      v: 0,
      room: null,
    };
  });
  const stand = (v) => {
    root.visible = v;
    for (const q of B) {
      const i = solids.indexOf(q.solid);
      if (v && i < 0) solids.push(q.solid);
      if (!v && i >= 0) solids.splice(i, 1);
    }
  };

  /* ================= what is in it ================= */
  const things = {};
  for (const k of IDS) things[k] = makeItem(k);
  {
    // an old iron key on a scrap of red cloth
    const m = new THREE.MeshStandardMaterial({ color: 0x4a4038, roughness: 0.55, metalness: 0.8 }),
      g = new THREE.Group(),
      L = [new THREE.TorusGeometry(0.017, 0.0036, 8, 22).rotateX(PI / 2).translate(-0.045, 0, 0)];
    L.push(new THREE.CylinderGeometry(0.0036, 0.0036, 0.085, 10).rotateZ(PI / 2).translate(0.012, 0, 0));
    for (const x of [0.036, 0.05]) L.push(new THREE.BoxGeometry(0.006, 0.004, 0.02).translate(x, 0, 0.011));
    const k = new THREE.Mesh(mergeGeometries(L.map((q) => q.toNonIndexed())), m);
    k.position.y = 0.006;
    k.castShadow = true;
    g.add(k);
    g.scale.setScalar(1.5);
    things.key = g;
  }
  // hair in a pot: long, black, wet, and too much of it
  const hair = (() => {
    const L = [];
    for (let i = 0; i < 90; i++) {
      const a = random() * 6.28,
        r = 0.02 + random() * 0.085,
        t = a + 1.4 + random() * 2.2,
        over = i % 9 === 0 ? 1 : 0,
        P = [
          V(cos(a) * r, -0.05, sin(a) * r),
          V(cos((a + t) / 2) * r * 1.1, 0.02 + random() * 0.045, sin((a + t) / 2) * r * 1.1),
          V(cos(t) * r, random() * 0.03, sin(t) * r),
        ];
      if (over) {
        const q = 0.4 + (random() - 0.5) * 1.6;
        P.push(V(sin(q) * 0.1, 0.15, cos(q) * 0.1), V(sin(q) * 0.155, 0.13, cos(q) * 0.155));
        P.push(V(sin(q) * 0.2, -0.02 - random() * 0.1, cos(q) * 0.2));
      }
      L.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P), 14, 0.0016 + random() * 0.0022, 4));
    }
    const m = new THREE.Mesh(
      mergeGeometries(L),
      new THREE.MeshPhysicalMaterial({ color: 0x050404, roughness: 0.32, clearcoat: 0.6 }),
    );
    m.castShadow = true;
    const g = new THREE.Group();
    g.add(m);
    return g;
  })();
  // one of the puppets from upstairs. It should not be here
  const puppet = new THREE.Group();
  let pupHead = null;
  {
    const q = house.up.dolls[0];
    if (q) {
      const c = q.g.clone(true),
        path = [];
      for (let o = q.head; o && o !== q.g; o = o.parent) path.unshift(o.parent.children.indexOf(o));
      pupHead = path.reduce((o, i) => o?.children[i], c) || null;
      c.position.set(0, 0, 0);
      c.rotation.set(0, 0, 0);
      const bb = new THREE.Box3().setFromObject(c),
        s = 0.3 / max(0.1, bb.max.y - bb.min.y);
      c.scale.multiplyScalar(s);
      c.position.set(0, -bb.min.y * s, 0);
      puppet.add(c);
    }
  }
  const cloth = new THREE.Mesh(
    new THREE.PlaneGeometry(0.86, 0.56).rotateX(-PI / 2),
    new THREE.MeshStandardMaterial({ color: 0x5a1416, roughness: 0.96 }),
  );
  cloth.receiveShadow = true;
  cloth.position.set(MAT.x, 0.006, MAT.z);
  root.add(cloth);
  const spotOn = (k) => {
    const i = IDS.indexOf(k);
    return [MAT.x + ((i % 3) - 1) * 0.26, 0.008, MAT.z + (i < 3 ? -0.12 : 0.13)];
  };

  /* ================= the small list ================= */
  const el = document.createElement('div');
  el.id = 'need';
  el.hidden = true;
  el.style.cssText = 'transition:opacity 1.2s';
  document.getElementById('top').append(el); // under the goal, so it can never lie on it
  let listT = 0;
  const list = () => {
    el.replaceChildren(
      ...[...IDS, ...(S.asked && !S.unlocked ? ['key'] : [])].map((k) => {
        const d = document.createElement('div'),
          got = S.done.includes(k);
        word(d, k === 'key' ? 'A key' : THINGS[k][0]);
        if (got) d.style.cssText = 'text-decoration:line-through;opacity:.38';
        else if (S.held === k) d.style.color = '#ffce7a';
        return d;
      }),
    );
    listT = 6;
  };

  /* ================= state ================= */
  const S = {
    on: false,
    boxes: B,
    done: [],
    at: {},
    seen: {},
    held: null,
    drop: null,
    lost: [], // dropped earlier, and he took something else since then
    guard: null,
  };
  st.sr = S;
  const store = (v) => {
    try {
      if (v === undefined) return JSON.parse(localStorage.getItem(KEY));
      v ? localStorage.setItem(KEY, JSON.stringify(v)) : localStorage.removeItem(KEY);
    } catch {}
    return null;
  };
  const keep = () => store({ done: S.done, at: S.at, seen: S.seen, unlocked: S.unlocked, asked: S.asked });
  const finds = makeFinds({ h, B, S, root, keep, pan });
  const mixed = (L) =>
    L.map((v) => [random(), v])
      .sort((a, b) => a[0] - b[0])
      .map((v) => v[1]);
  const put = (k, i) => {
    B[i].b.put(things[k]);
    things[k].rotation.set(0, 0, 0);
    things[k].visible = B[i].v > 0.04;
  };
  function deal() {
    const free = mixed(B.filter((q) => !q.o.who).map((q) => q.i)),
      take = (f) => free.splice(max(0, free.findIndex(f)), 1)[0],
      T = mixed(IDS),
      at = {};
    // one behind the lock, most often one under the heavy lid, one in the garden, one upstairs, the rest anywhere
    at[T.pop()] = 17;
    if (random() < 0.75) at[T.pop()] = 2;
    at[T.pop()] = take((i) => B[i].o.out);
    at[T.pop()] = take((i) => up(B[i]));
    at.key = take((i) => !B[i].o.out);
    while (T.length) at[T.pop()] = take((i) => !B[i].o.out);
    S.at = at;
    S.hor = {};
    for (const [k, kinds] of [
      ['hands', /trunk|chest/],
      ['hair', /matka/],
      ['puppet', /cupboard|basket/],
      ['pots', /tins|drawers/],
    ]) {
      const i = free.findIndex((j) => kinds.test(B[j].kind) && ![5, 7, 12].includes(j)); // those three have a horror of their own
      if (i >= 0) S.hor[k] = free.splice(i, 1)[0];
    }
    at.hor = S.hor;
  }
  function fill() {
    finds.clear();
    for (const q of B) {
      q.b.held.slice().forEach((o) => q.b.take(o));
      q.v = q.ten = q.shown = 0;
      q.b.open(0);
      q.room = roomOf(q.front);
    }
    S.hor = S.at.hor || {};
    for (const k of IDS)
      if (S.done.includes(k)) lay(k);
      else put(k, S.at[k]);
    things.key.removeFromParent();
    if (!S.unlocked) put('key', S.at.key);
    if (S.hor.hair !== undefined && !S.seen.hair) B[S.hor.hair].b.put(hair);
    if (S.hor.puppet !== undefined && !S.seen.puppet) B[S.hor.puppet].b.put(puppet);
    if (pupHead) pupHead.rotation.y = 0;
  }
  const lay = (k) => {
    const o = things[k];
    o.removeFromParent();
    root.add(o);
    o.visible = true;
    o.position.set(...spotOn(k));
    o.rotation.set(0, IDS.indexOf(k) * 1.3, 0);
  };
  // between the teeth
  const bite = (k) => {
    const o = things[k];
    for (const q of B) if (q.b.held.includes(o)) q.b.take(o);
    o.removeFromParent();
    X.dog.mouth.add(o);
    o.visible = true;
    o.position.set(0, k === 'key' ? -0.016 : -0.055, -0.005);
    o.rotation.set(0, k === 'key' ? 0 : 0.3, 0);
    S.held = k;
    if (S.drop) S.lost.push(S.drop);
    S.drop = null;
    S.lost = S.lost.filter((q) => q.k !== k);
    S.dry = 0;
    snd.bite();
    D.bark = 0.4;
    list();
    if (k === 'key' && !S.seen.key && !st.force) st.force = S.force = keyShot();
  };
  // iron between his teeth, and the one door in the house that never opened
  function* keyShot() {
    S.seen.key = 1;
    keep();
    begin();
    peek = null;
    st.hideDog = false;
    st.still = 0.8;
    const w = X.worldName(),
      a = C.yaw,
      q = B[17];
    // he turns to where there is room, and the light falls on what he has
    let far0 = 0;
    for (let i = 0; i < 12; i++) {
      const w = (i * PI) / 6,
        at = (r, s) => ({ x: D.x + sin(w) * r + cos(w) * s, z: D.z + cos(w) * r - sin(w) * s });
      let l = 0.2;
      while (l < 1.4 && X.clear(D, at(l, 0), 0.12) && X.clear(D, at(l, l * 0.45), 0.12)) l += 0.1;
      if (l > far0 + 0.05) ((far0 = l), (D.a = w));
    }
    const f = [sin(D.a), cos(D.a)],
      g = X.floorY(D.x),
      m = [0, 0, 0];
    yield; // he has turned
    X.dog.mouth.getWorldPosition(new THREE.Vector3()).toArray(m);
    X.headlight(
      m[0] + f[0] * 0.35 - f[1] * 0.3,
      m[1] + 0.15,
      m[2] + f[1] * 0.35 + f[0] * 0.3,
      0.12,
      0xffdcae,
    );
    after(0.35, () => snd.play('chain', { g: 0.35 }));
    X.say('', 'An old iron key.', 2.4, true);
    yield* shot(
      2.6,
      move(
        [m[0] + f[0] * 0.4 + f[1] * 0.34, m[1] + 0.05, m[2] + f[1] * 0.4 - f[0] * 0.34],
        [m[0] + f[0] * 0.3 + f[1] * 0.26, m[1] + 0.03, m[2] + f[1] * 0.3 - f[0] * 0.26],
        [m[0], m[1] - 0.02, m[2]],
        undefined,
        36,
        30,
      ),
    );
    X.black(0.2);
    X.world('up');
    const u = [q.x + q.f[0] * 0.25, X.floorY(q.x) + 1.0, q.z + q.f[1] * 0.25];
    X.headlight(u[0] + q.f[0] * 0.8 + 0.1, u[1] + 0.5, u[2] + q.f[1] * 0.8 + 0.5, 0.42, 0xc9d8ff);
    after(1.1, () => snd.play('metal_groan', { g: 0.5 }));
    X.say('', 'Upstairs, one almirah is locked.', 2.8, true);
    yield* shot(
      3,
      move(
        [u[0] + q.f[0] * 1.7, u[1] + 0.05, u[2] + 0.35],
        [u[0] + q.f[0] * 1.25, u[1], u[2] + 0.2],
        u,
        undefined,
        46,
        40,
      ),
    );
    X.world(w);
    X.headlight(0, 0, 0, 0);
    st.still = 0;
    end();
    D.a = C.yaw = a;
    S.force = null;
  }
  function letGo(loud = 1) {
    const k = S.held;
    if (!k) return;
    const o = things[k];
    o.removeFromParent();
    root.add(o);
    S.drop = { k, x: D.x + sin(D.a) * 0.3, z: D.z + cos(D.a) * 0.3, t: 0 };
    // never behind a wall or under a cupboard
    if (
      !X.clear(D, S.drop, 0.08) ||
      solids.some(
        (w) =>
          S.drop.x > w[0] - 0.05 &&
          S.drop.x < w[1] + 0.05 &&
          S.drop.z > w[2] - 0.05 &&
          S.drop.z < w[3] + 0.05,
      )
    )
      // prettier-ignore
      Object.assign(S.drop, { x: D.x, z: D.z });
    S.held = null;
    if (loud) {
      after(0.22, () => {
        k === 'thread' ? snd.thunk() : snd.clatter();
        if (S.on) heardAt(9);
      });
      X.hint(`Shiro dropped ${nameOf(k)}.`);
      after(1.6, () => {
        if (S.on && pr.s !== 'chase') {
          X.from = pan(pr.from || man);
          say('Genzo', 'G33', 2.6);
        }
      });
    }
    list();
  }

  /* ================= noise, and the one who hears it ================= */
  function heardAt(r) {
    if (pr.s === 'guard') heard(r);
    else noise(r);
  }
  // he stands in front of the last one with his back to the room
  function heard(r) {
    const q = S.guard;
    if (!q || (far(man, D) > r && r < 12)) return;
    pr.s = 'patrol';
    pr.kind = 'visit';
    pr.L = [{ x: D.x, z: D.z }];
    pr.i = pr.wait = pr.see = pr.pT = pr.hT = pr.cap = 0;
    pr.seenT = 9;
    pr.sp = 1.7;
    const R = roomOf(D);
    if (R) pr.L.push(R);
    leaveIt();
    X.from = pan(man);
    say('Genzo', 'G33', 2.6);
  }
  const leaveIt = () => {
    S.guard = null;
    S.freeT = 80;
    st.gaze = null;
    man.pose = { L: [-0.3, 0.1, -0.5] };
  };
  function watchOver(dt) {
    const q = S.guard;
    if (!q || st.cine) return;
    const d = h.near(man, D),
      same = up(man) === up(D),
      los = same && !st.hid && X.clear(man, D, 0);
    st.foe = man;
    man.v = 0;
    // he never stands there for ever: after a while he goes by himself, and later he may come back to it
    if ((S.guardT = (S.guardT || 0) + dt) > (S.guards > 1 ? 22 : 32) && !(los && d < 4)) {
      S.guardT = 0;
      S.guards = (S.guards || 0) + 1;
      leaveIt();
      S.freeT = 45;
      pr.s = 'patrol';
      pr.kind = 'pass';
      pr.L = [roomOf(man) || { x: man.x, z: man.z }];
      pr.i = pr.wait = pr.see = pr.pT = pr.hT = pr.cap = 0;
      pr.seenT = 9;
      pr.sp = 1.2;
      snd.creak(pan(man));
      return;
    }
    // and the way to move him is said more than once
    if ((S.tipT = (S.tipT || 0) + dt) > 14 && S.saw) {
      S.tipT = 0;
      X.hint('Bark in another room. He goes to the sound.');
    }
    snd.presence(same ? clamp(0.8 / (1 + d * 0.3)) : 0.1, same ? pan(man) : 0, 0);
    X.danger('');
    // first only the head knows
    if (los && d < 5.2) {
      if (!st.gaze) st.gaze = { x: D.x, z: D.z, max: 2.5, sp: 0.8, k: 0 };
      Object.assign(st.gaze, { x: D.x, z: D.z });
      if (!S.saw) {
        S.saw = 1;
        X.hint('He is standing in front of it. Make him go somewhere else: bark in another room, then hide.');
      }
    } else if (d > 6.5) st.gaze = null;
    if (los && d < 2.5) {
      pr.last = { x: D.x, z: D.z };
      leaveIt();
      pr.s = 'patrol';
      pr.L = [];
      chase();
    }
  }
  function guarding(dt) {
    if (S.done.length < 5 || S.guard || pr.s !== 'away' || S.held || S.drop) return;
    const k = IDS.find((q) => !S.done.includes(q)),
      q = B[S.at[k]];
    if (q.v > 0.5 || (q.o.who === 'locked' && !S.unlocked)) return;
    if ((S.freeT -= dt) > 0 || H2.x < -80 === up(q) && S.call) return; // prettier-ignore
    if (up(D) === up(q) && (far(D, q) < 6 || X.clear(D, q.front, 0))) return;
    S.guard = q;
    S.guardT = S.tipT = 0;
    pr.s = 'guard';
    man.place(q.x + q.f[0] * (q.b.size.d / 2 + 0.42), q.z + q.f[1] * (q.b.size.d / 2 + 0.42), q.a + PI);
    man.pose = { L: [-0.12, 0.08, -0.2], R: [-0.12, 0.08, -0.2], lean: 0.05 };
    show(1, 1);
  }

  /* ================= opening things ================= */
  const VOICE = {
    creak: (k) => snd.creak(0),
    slide: () => snd.slide(0.4),
    clack: () => snd.scrape(0, 0.4),
    grass: () => snd.grass(0, 0.7),
    clatter: () => snd.scrape(0, 0.35),
  };
  const inside = (q) =>
    [...IDS, 'key'].find((k) => q.b.held.includes(things[k]) && !S.done.includes(k) && S.held !== k);
  function burstOut(q) {
    // a stack of steel plates that only the door held up
    snd.crash(0, 1);
    for (let i = 0; i < 4; i++) after(0.12 + i * 0.17, () => snd.clatter());
    X.shake(0.5);
    X.hint('That was loud.');
    heardAt(40);
  }
  // his face in the dark between her saris
  function* faceIn(q) {
    begin();
    peek = null;
    st.hideDog = true;
    st.noskip = true;
    X.noskip(true);
    const f = q.f,
      s = 1.0 + random() * 0.4,
      px = q.x + f[0] * 1.02,
      pz = q.z + f[1] * 1.02;
    let t = 0;
    snd.brace(s, 6);
    while (t < s) {
      const k = smooth(0, s, t);
      q.b.open(mix(q.v, 1, k));
      cut([px + f[1] * 0.08, 0.95 + 0.12 * k, pz + f[0] * 0.08], [q.x, 1.18, q.z], mix(56, 46, k), 1);
      t += h.dt;
      yield;
    }
    q.v = 1;
    man.place(q.x + f[0] * 0.03, q.z + f[1] * 0.03, q.a);
    man.pose = { L: [-0.9, 0.12, -1.3], R: [-0.9, 0.12, -1.3], lean: 0.3 };
    st.manY = -0.32;
    show(1, 1);
    for (let i = 0; i < 16; i++) man.animate(0.05, h.T + i * 0.05);
    man.root.position.set(man.x, X.floorY(man.x) + st.manY, man.z);
    man.root.updateMatrixWorld(true);
    const hp = man.head.localToWorld(V(0, 0.09, 0.09));
    X.headlight(
      hp.x + f[0] * 0.34 + f[1] * 0.2,
      hp.y - 0.12,
      hp.z + f[1] * 0.34 - f[0] * 0.2,
      0.12,
      0xc9d8ff,
    );
    snd.sting();
    X.shake(1.2);
    for (t = 0; t < 0.62; t += h.dt) {
      const j = (random() - 0.5) * 0.012,
        d = 0.62 - t * 0.2;
      cut([hp.x + f[0] * d + j, hp.y - 0.05, hp.z + f[1] * d], [hp.x, hp.y - 0.01, hp.z], 46, 3);
      yield;
    }
    X.black(0.55);
    show(0, 1);
    st.manY = 0;
    man.pose = {};
    X.headlight(0, 0, 0, 0);
    // and then only her clothes
    for (t = 0; t < 1.5; t += h.dt) {
      cut([px + f[1] * 0.08, 1.05, pz + f[0] * 0.08], [q.x, 1.15, q.z], 46, 1);
      yield;
    }
    st.noskip = false;
    X.noskip(false);
    end();
    st.hideDog = false;
    D.a = C.yaw = q.a + PI;
    pr.t = max(pr.t, 14);
    if (!inside(q)) q.shown = 1; // the doors stand open: nothing to pull at any more
  }
  // fingers come over the edge from the inside, and the lid goes down
  function* handsIn(q) {
    begin();
    peek = null;
    st.hideDog = true;
    st.noskip = true;
    X.noskip(true);
    const f = q.f,
      H = q.b.size.h,
      K = k0.nights(),
      d = q.b.size.d / 2,
      s = 0.9 + random() * 0.4,
      eye = [q.x + f[0] * (d + 0.62) + f[1] * 0.22, H + 0.36, q.z + f[1] * (d + 0.62) - f[0] * 0.22],
      look = [q.x + f[0] * d * 0.5, H - 0.08, q.z + f[1] * d * 0.5];
    let t = 0;
    snd.brace(s, 5);
    for (; t < s; t += h.dt) {
      q.b.open(mix(q.v, 0.62, smooth(0, s * 0.7, t)));
      cut(eye, look, 44, 1);
      yield;
    }
    snd.sting();
    X.shake(0.9);
    for (t = 0; t < 0.75; t += h.dt) {
      const k = smooth(0, 0.09, t);
      // two of them, one after the other
      for (const [n, side, lag] of [
        [0, -0.13, 0],
        [1, 0.1, 0.16],
      ]) {
        const e = smooth(lag, lag + 0.09, t),
          at = (o, y) => [q.x + f[0] * o + f[1] * side, y, q.z + f[1] * o - f[0] * side];
        if (t >= lag) K.reach(K.hands[n], at(-0.1, H - 1.12 + 0.34 * e), at(d * 0.7, H + 0.06 * e), side * 2);
      }
      cut(eye, look, 42, 2);
      yield;
    }
    snd.slam();
    K.noHands();
    for (t = 0; t < 1.1; t += h.dt) {
      q.b.open(0.62 * (1 - smooth(0, 0.09, t)));
      cut(eye, look, 42, 1.5);
      yield;
    }
    q.v = 0;
    st.noskip = false;
    X.noskip(false);
    end();
    st.hideDog = false;
    D.a = C.yaw = q.a + PI;
    heardAt(9);
  }
  const once = (k) => {
    S.seen[k] = 1;
    keep();
  };
  // true: this one is not opened the ordinary way any more
  function surprise(q) {
    if (pr.s !== 'away' || st.force || S.held) return false;
    if (q.o.who === 'face' && !S.seen.face) {
      once('face');
      q.v = q.b.v;
      st.force = S.force = faceIn(q);
      return true;
    }
    if (q.i === S.hor.hands && !S.seen.hands) {
      once('hands');
      st.force = S.force = handsIn(q);
      return true;
    }
    return false;
  }
  function opened(q) {
    q.shown = 1;
    q.v = 1;
    const k = inside(q);
    S.nOpen = (S.nOpen || 0) + 1;
    finds.opened(q, k, Object.entries(S.hor).some(([n, i]) => i === q.i && !S.seen[n]));
    if (k) {
      snd.sniff();
      return;
    }
    if (q.i === S.hor.pots && !S.seen.pots) {
      once('pots');
      burstOut(q);
    } else if (q.i === S.hor.hair && !S.seen.hair) {
      once('hair');
      after(0.5, () => snd.play('flies', { g: 0.35, d: 3 }));
      after(0.7, () => snd.growl());
    } else if (q.i === S.hor.puppet && !S.seen.puppet) {
      once('puppet');
      q.pup = 0.01;
    } else if (S.nOpen > 5 && !S.said31 && pr.s === 'away') {
      S.said31 = 1;
      after(1.4, () => {
        if (!S.on || st.cine) return;
        X.from = { x: D.x - sin(C.yaw) * 1.2, z: D.z - cos(C.yaw) * 1.2 };
        say('Genzo', 'G31', 3);
      });
    }
  }
  // Hana lifts what a dog cannot
  function calling(dt) {
    const c = S.call;
    if (!c) {
      if (S.on && !st.cine && H2.root.visible && !st.hanaHid && far(H2, HOME) > 0.3) h.guide(H2, HOME, 1.6);
      else if (S.on && !st.cine && H2.root.visible && !st.hanaHid) {
        H2.v = 0;
        if (far(H2, D) < 5) face(H2, D.x, D.z, 2);
      }
      return;
    }
    if (st.hanaHid || !H2.root.visible) return; // she waits until he has gone
    c.t += dt;
    if (far(H2, c.q.front) > 0.32 && c.k === 0) {
      h.guide(H2, c.q.front, 1.9);
      return;
    }
    H2.v = 0;
    face(H2, c.q.x, c.q.z, 6);
    H2.opt = { pull: 1, down: 0.4 };
    const k0 = c.k;
    c.k = min(1, c.k + dt / 3.2);
    c.q.b.open(c.k);
    if (floor(c.k * 4) !== floor(k0 * 4)) snd.creak(pan(c.q));
    if (c.k >= 1) {
      H2.opt = {};
      S.call = null;
      opened(c.q);
      heardAt(6);
    }
  }
  const lab = (t, f) => {
    st.label = t;
    st.act = f;
  };
  // he puts his head in: the eye goes past him, close to what is in there, and the room is behind you
  let peek = null;
  const look = (q) => {
      if (peek?.q === q) return;
      const p = X.camPos(),
        d = X.camDir(),
        s = q.b.size,
        low = s.h < 0.75,
        dr = q.kind === 'drawers',
        o = s.d / 2,
        g = q.b.slot;
      peek = {
        q,
        t: 0,
        p: [p.x, p.y, p.z],
        l: [p.x + d.x, p.y + d.y, p.z + d.z],
        // from above into a trunk or a pot, from the front into a cupboard
        P: dr
          ? [q.x + q.f[0] * (o + 0.62), g.y + 0.92, q.z + q.f[1] * (o + 0.62)]
          : low
            ? [q.x + q.f[0] * (o + 0.27) + q.f[1] * 0.1, s.h + 0.5, q.z + q.f[1] * (o + 0.27) - q.f[0] * 0.1]
            : [q.x + q.f[0] * (o + 0.92), min(1.05, s.h * 0.72), q.z + q.f[1] * (o + 0.92)],
        L: dr
          ? [q.x + q.f[0] * (o + 0.12), g.y, q.z + q.f[1] * (o + 0.12)]
          : low
            ? [q.x + q.f[0] * 0.04, max(0.1, g.y), q.z + q.f[1] * 0.04]
            : [q.x, clamp(g.y + 0.22, 0.3, s.h * 0.62), q.z],
      };
      const y = X.floorY(q.x);
      peek.P[1] += y;
      peek.L[1] += y;
      st.hideDog = true;
    },
    away = () => {
      if (!peek) return;
      const q = peek.q;
      peek = null;
      if (st.hid || st.cine) return;
      st.hideDog = false;
      X.CAM.on = false;
      D.a = C.yaw = q.a + PI;
      C.pitch = 0.05;
    };
  function peeking(dt) {
    if (!peek) return;
    const e = peek,
      c = S.cur === e.q;
    e.t += dt;
    if (
      st.cine ||
      st.hid ||
      st.force ||
      !c ||
      D.v > 0.35 ||
      pr.s === 'chase' ||
      (!e.q.shown && !X.holding() && (e.idle = (e.idle || 0) + dt) > 1.6)
    )
      // prettier-ignore
      return away();
    // he has seen it: his head comes out again
    if (e.q.shown && e.q.back > 0 && (e.q.back -= dt) <= 0) return away();
    if (X.holding()) e.idle = 0;
    const k = smooth(0, 0.55, e.t),
      m = (a, b) => a.map((v, i) => mix(v, b[i], k)),
      w = clamp(((((C.yaw - e.q.a - PI + PI) % (2 * PI)) + 2 * PI) % (2 * PI)) - PI, -0.5, 0.5);
    if (e.t < 0.1) C.yaw = e.q.a + PI;
    else C.yaw = e.q.a + PI + w;
    const f = e.q.f,
      s = sin(w) * 0.9;
    cut(
      m(e.p, e.P),
      m(e.l, [e.L[0] + f[1] * -s, e.L[1] - C.pitch * 0.3, e.L[2] + f[0] * s]),
      54,
      1 + e.q.ten * 2,
    );
  }
  let creakT = 0;
  function paws(dt) {
    S.cur = null;
    if (st.cine || st.hid || st.root || X.reading?.() || pr.s === 'chase') return;
    // while he walks about, a hiding place is more important than a box beside it
    const hunted = pr.s !== 'away' && pr.s !== 'guard';
    // what lies on the floor
    if (S.drop && !S.held)
      for (const q of S.lost)
        if (far(q, D) < min(0.75, far(S.drop, D))) {
          S.lost.splice(S.lost.indexOf(q), 1, S.drop);
          S.drop = q;
          break;
        }
    if (S.drop && !S.held && far(S.drop, D) < 0.75) {
      if (!st.label || (/^Hide/.test(st.label) && !hunted)) lab('Pick up ' + nameOf(S.drop.k), () => bite(S.drop.k));
      return;
    }
    if (S.held && S.held !== 'key' && !up(D) && far(D, MAT) < 1.25 && X.clear(D, MAT, 0)) {
      lab('Put down ' + nameOf(S.held), deliver);
      return;
    }
    if (hunted && /^Hide/.test(st.label || '')) return;
    let q = null,
      bd = 0.68;
    for (const b of B) {
      const d = far(D, b.front);
      if (d < bd && cos(atan2(b.x - D.x, b.z - D.z) - D.a) > 0.1) ((bd = d), (q = b));
    }
    if (!q || (st.label && !/^Hide/.test(st.label) && !(bd < 0.5 && /^Open the door/.test(st.label)))) return;
    if (pr.s === 'guard' && S.guard === q) return;
    S.cur = q;
    if (q.shown && q.v > 0.5) {
      const k = inside(q);
      if (k && !S.held) lab('Take ' + nameOf(k), () => bite(k));
      return;
    }
    if (q.shown) return;
    if (q.o.who === 'locked' && !S.unlocked) {
      if (S.held === 'key')
        lab('Turn the key', () => {
          S.unlocked = true;
          S.held = null;
          things.key.removeFromParent();
          snd.lock();
          heardAt(4);
          keep();
          list();
        });
      else
        lab('Try the door', () => {
          snd.rattle(0);
          heardAt(6);
          X.hint('Locked. There must be a key somewhere in the house.');
          if (!S.asked) {
            S.asked = true;
            keep();
            list();
          }
        });
      return;
    }
    if (q.o.who === 'hana') {
      if (S.call) return;
      lab('Too heavy. Call Hana', () => {
        if (pr.s !== 'away' || st.hanaHid) {
          X.hint('Not while he is here.');
          return;
        }
        snd.whine();
        D.bark = 0.4;
        S.call = { q, t: 0, k: q.v };
      });
      return;
    }
    lab('Hold to open', () => {}); // the key stands behind it
    const n = q.n,
      pull = X.holding();
    q.ten = max(0, q.ten + dt * (pull ? 0.3 + n * 0.62 : -1.5));
    if (!pull) return;
    look(q);
    const v0 = q.v;
    q.v = min(1, q.v + dt / (1 + n * 1.5));
    if (v0 < 0.4 && q.v >= 0.4) finds.give(q);
    if ((creakT -= dt) < 0) {
      creakT = mix(0.75, 0.3, min(1, q.ten));
      (snd[q.kind] || VOICE[q.b.sound])?.();
      D.bark = 0.2;
    }
    X.shake(max(C.shake, 0.03 + 0.12 * q.ten * n));
    if (q.ten >= 1) {
      q.ten = 0.2;
      snd.play(q.kind === 'almirah' || q.kind === 'tins' ? 'metal_groan' : 'creak_door', { g: 0.9 });
      X.shake(0.3);
      S.loud = (S.loud || 0) + 1;
      if (S.loud < 4) X.hint('It creaks. Let go for a moment, then pull again.');
      if (S.loud === 1 && far(H2, D) < 9) after(0.8, () => S.on && say('Hana', 'H101', 2.6));
      if (pr.s === 'away') pr.t -= 14 + 10 * S.done.length * 0.3;
      else heardAt(4 + n * 5);
    }
    if (q.v > 0.45 && surprise(q)) return;
    q.b.open(heft(q.v));
    if (q.v >= 1) opened(q);
  }
  function deliver() {
    const k = S.held;
    if (!k) return;
    S.held = null;
    S.done.push(k);
    lay(k);
    snd.thunk();
    S.dry = 0;
    keep();
    h.save(36);
    list();
    const n = S.done.length;
    if (n === 2) after(3.4, () => S.on && pr.s !== 'chase' && X.hint('Bark in a far room and he goes there. Then slip away.'));
    // praised for the first thing only: the same words for every thing sound like a fault
    if (H2.root.visible && (n === 1 || n === 5))
      after(0.4, () => S.on && say('Hana', n === 5 ? 'H102' : 'H100', n === 5 ? 3 : 2.6));
    // something in the next room wants to be opened too
    if (n === 3 && !S.seen.face && pr.s === 'away')
      after(4.2, () => {
        if (!S.on || pr.s !== 'away' || S.seen.face) return;
        snd.knockDoor(pan(B[1]));
        after(1.1, () => S.on && H2.root.visible && say('Hana', 'H104', 4));
      });
    S.freeT = 6;
    bold();
  }
  // every thing you bring back makes him surer of himself
  const bold = () => {
    st.bold = S.on ? S.done.length / 6 : 0;
    if (S.on && pr.s === 'away') pr.t = min(pr.t, 60 - S.done.length * 6);
  };
  const barkWas = st.onBark;
  st.onBark = () => {
    if (S.on && S.held) letGo();
    if (S.on && pr.s === 'guard') {
      heard(40);
      return;
    }
    barkWas?.();
  };

  /* ================= where his nose takes you ================= */
  function goal() {
    if (S.held === 'key') return B[17].front;
    if (S.held) return { ...MAT, sure: 1 };
    if (S.drop) return { ...S.drop, sure: 1 };
    let best = null,
      bd = 1e9;
    for (const k of IDS) {
      if (S.done.includes(k)) continue;
      const i = S.at[k],
        q = i === 17 && !S.unlocked ? B[S.at.key] : B[i],
        d = far(D, q) + (up(D) !== up(q) ? 14 : 0);
      if (d < bd) ((bd = d), (best = q));
    }
    return best && { q: best, ...best.front };
  }
  function nose(dt) {
    const g = goal();
    st.target = st.trace = null;
    if (!g) return;
    S.dry += dt;
    if (g.q && D.smell < 0.2 && S.dry < 150) return;
    if (!g.q) {
      st.target = { x: g.x, z: g.z };
      return;
    }
    const near = up(D) === up(g) && far(D, g) < 3 && X.clear(D, g, 0);
    if (near) {
      if (D.smell > 0.5) {
        st.trace = { x: g.q.x, z: g.q.z, sweet: 1 };
        if (random() < dt * 1.6) snd.sniff();
      }
    } else {
      const r = S.dry > 75 ? g : g.q.room || g;
      st.target = far(D, r) < 0.9 ? { x: g.x, z: g.z } : { x: r.x, z: r.z };
    }
  }

  /* ================= every frame ================= */
  function update(dt) {
    // the furniture belongs to the house from here on, wherever you come back in
    if (!root.visible) {
      if (AFTER.includes(st.checkpoint)) stand(true);
      else return;
    }
    puppetTurn(dt);
    finds.update(dt);
    // his eyes gather a little light over what lies open in front of him
    const c = S.cur;
    if (!st.cine && c && c.v > 0.3) {
      const y = max(0.5, c.b.size.h * (c.b.size.h > 0.8 ? 0.62 : 1.25));
      X.headlight(c.x + c.f[0] * 0.55, X.floorY(c.x) + y, c.z + c.f[1] * 0.55, 0.09 * c.v, 0xb9c8e6);
      S.lit = 1;
    } else if (S.lit) {
      S.lit = 0;
      if (!st.cine) X.headlight(0, 0, 0, 0);
    }
    if (!S.on) {
      el.hidden = true;
      return;
    }
    el.hidden = st.cine;
    listT = max(listT - dt, D.smell > 0.4 ? 1 : 0);
    el.style.opacity = listT > 0 ? 1 : 0.75;
    if (!S.drop && !S.held && S.lost.length) S.drop = S.lost.pop();
    for (const q of S.drop ? [S.drop, ...S.lost] : S.lost) {
      const o = things[q.k],
        y = X.floorY(q.x) + 0.01;
      q.t += dt;
      o.position.set(q.x, y + max(0, 0.3 - 4.5 * q.t * q.t), q.z);
      o.rotation.set(0, 0.7, 0);
    }
    if (st.lives !== S.lives) {
      if (st.lives < S.lives) letGo(0);
      S.lives = st.lives;
    }
    guarding(dt);
    calling(dt);
    paws(dt);
    peeking(dt);
    nose(dt);
  }
  function puppetTurn(dt) {
    const q = B[S.hor?.puppet];
    if (!q?.pup || !pupHead) return;
    q.pup += dt;
    if (q.pup > 1.6 && q.pup < 90) {
      const w = clamp(
        ((((atan2(D.x - q.x, D.z - q.z) - q.a + PI) % (2 * PI)) + 2 * PI) % (2 * PI)) - PI,
        -1.2,
        1.2,
      );
      if (!q.pupS) {
        q.pupS = 1;
        snd.creak(pan(q));
      }
      pupHead.rotation.y = mix(pupHead.rotation.y, w, min(1, dt * 1.3));
    }
    // you look away, and it has gone
    if (q.pup > 3 && (far(D, q) > 3.2 || !X.clear(D, q.front, 0))) {
      q.pup = 0;
      q.b.take(puppet);
      snd.laughKid();
    }
  }

  /* ================= the scene ================= */
  function* run(live) {
    h.save(36);
    if (!live) yield* h.setup('house', 1.2, -2.3, PI, 0.55);
    begin();
    let old = live ? null : store();
    // a kept search that is damaged, or from another version of the house, is dealt anew
    const box = (i) => Number.isInteger(i) && !!B[i];
    if (
      ![...IDS, 'key'].every((k) => box(old?.at?.[k])) ||
      old.at.key === 17 ||
      !Object.values(old.at.hor || {}).every(box) ||
      !Array.isArray(old.done) ||
      typeof old.seen !== 'object'
    )
      old = null;
    Object.assign(S, {
      done: IDS.filter((k) => old?.done.includes(k)),
      seen: old?.seen || {},
      unlocked: !!old?.unlocked,
      asked: !!old?.asked,
      held: null,
      drop: null,
      lost: [],
      guard: null,
      call: null,
      dry: 0,
      freeT: 6,
      saw: 0,
      nOpen: 0,
      lives: st.lives,
    });
    if (old) S.at = old.at;
    else deal();
    stand(true);
    fill();
    keep();
    X.rain(true);
    X.dark(0.55);
    food();
    garden(true);
    st.diary = 1;
    X.diary(true);
    st.follow = false;
    st.still = 0.4;
    show(0, 1);
    H2.stand(HOME.x, HOME.z, -0.6);
    H2.opt = {};
    if (!S.done.length) {
      h.dogAt(0.75, -2.5, PI + 0.3);
      H2.opt = { down: 0.35 };
      talk(null, 'Hana', 'H98', 5.9);
      yield* shot(3.4, move([-0.65, 0.95, -1.75], [-0.5, 0.92, -1.9], [0.7, 0.85, -3.7], undefined, 50, 45));
      yield* shot(2.7, move([0.1, 1.32, -2.55], [0.16, 1.34, -2.62], [1, 1.4, -3.5], undefined, 34, 30));
      talk(null, 'Hana', 'H99', 6.4);
      H2.opt = { down: 0.3 };
      H2.opt = {};
      yield* h.faceShot(H2, 3.3, 0.3);
      const q = B[1];
      yield* shot(
        2.8,
        move([q.x + 2.6, 0.9, q.z - 0.7], [q.x + 2.3, 0.95, q.z - 0.6], [q.x, 0.95, q.z], undefined, 42, 38),
      );
      H2.opt = {};
      D.a = C.yaw = 0.35; // out through the door, not into the wall
    }
    end();
    S.on = true;
    st.amb = true;
    prowl({ first: S.done.length ? 40 : 65 });
    bold();
    list();
    X.hint(
      X.touch
        ? 'Tap Smell when you do not know where to look.'
        : 'Hold Q when you do not know where to look.',
    );
    while (S.done.length < 6) {
      const n = S.done.length;
      task(
        `Things for the prayer: ${n} of 6 found`,
        S.held === 'key'
          ? 'Shiro has a key. It opens the locked almirah upstairs.'
          : S.held
            ? `Bring ${nameOf(S.held)} to Hana in the shelf room. If Shiro barks, he drops it.`
            : S.drop
              ? `Pick up ${nameOf(S.drop.k)}.`
              : n === 5
                ? 'One thing is left.'
                : 'Look in cupboards, trunks, pots and baskets, on both floors and in the garden.',
      );
      yield;
    }
    // all six on the red cloth
    S.on = false;
    el.hidden = true;
    st.target = st.trace = st.gaze = null;
    st.bold = 0;
    quiet();
    begin();
    H2.root.visible = true;
    st.hanaHid = 0;
    H2.stand(0.9, -3.5, -1.2);
    H2.opt = { kneel: 1, down: 0.4 };
    h.dogAt(0.2, -2.7, PI);
    yield* shot(3.2, move([-0.55, 0.5, -2.95], [-0.42, 0.46, -3.05], [0.2, 0.05, -3.75], undefined, 44, 38));
    talk(null, 'Hana', 'H103', 3.4);
    yield* shot(3.6, move([-0.2, 0.95, -2.75], [-0.12, 0.96, -2.82], [0.9, 0.95, -3.5], undefined, 36, 32));
    H2.opt = {};
    H2.stand(0.9, -3.4, 0);
    store(null);
    garden(false);
    S.done = [];
    C.yaw = 0;
    end();
  }
  function reset() {
    if (S.force && st.force === S.force) st.force = null;
    S.force = null;
    peek = null;
    S.on = false;
    S.held = S.drop = S.guard = S.call = S.cur = null;
    S.lost = [];
    st.trace = null;
    st.bold = 0;
    st.gaze = null;
    st.manY = 0;
    el.hidden = true;
    finds.clear();
    for (const k in things) things[k].removeFromParent();
    stand(false);
  }

  /* ================= for the test bot: a player who looks into everything that is near ================= */
  S.plan = () => {
    if (S.held || S.drop) {
      const g = goal();
      return { ...g, tap: true };
    }
    if (S.call) return { wait: true };
    const left = B.filter(
      (q) => (!q.shown || inside(q)) && (q.o.who !== 'locked' || S.unlocked) && q !== S.guard,
    );
    // the last one: far enough away to be safe, and then noise
    if (S.guard && pr.s === 'guard' && !left.some((q) => inside(q))) {
      const g = S.guard,
        L = B.map((q) => q.room)
          .filter((r) => r && up(r) === up(g) && far(r, g) > 5 && !X.clear(r, g.front, 0))
          .sort((a, b) => far(a, D) - far(b, D));
      return { ...(L[0] || g.room), lure: true };
    }
    const q = left.sort(
      (a, b) => far(a, D) + (up(a) !== up(D) ? 30 : 0) - far(b, D) - (up(b) !== up(D) ? 30 : 0),
    )[0];
    return q ? { ...q.front, q, take: q.shown, face: { x: q.x, z: q.z }, rest: q.ten > 0.8 } : { wait: true };
  };
  // he has had you: what you carried is his now, and it lies somewhere else. Returns its name
  function robbed() {
    const k = S.on && (S.held || S.drop?.k);
    if (!k) return '';
    S.held = S.drop = null;
    const free = mixed(
      B.filter((q) => !q.o.who && !q.o.out && !q.b.held.length && q !== S.guard && far(q, D) > 2.5),
    )[0];
    const q = free || B[S.at[k]];
    q.b.take(things[k]);
    things[k].removeFromParent();
    q.shown = q.v = q.ten = 0;
    q.b.open(0);
    S.at[k] = q.i;
    put(k, q.i);
    S.lives = st.lives;
    keep();
    list();
    return nameOf(k);
  }
  return { run, reset, update, guard: watchOver, heard, robbed, S, things };
}
