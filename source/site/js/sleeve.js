// The way between two places. It is one short passage with a door at each end, and it travels with Shiro:
// he runs in, the door behind him slams, the whole passage (with him, the camera, the lantern and its light) is set down
// somewhere else in a single frame, and the door in front of him swings open there. Nothing he can see has changed.
import * as THREE from 'three';
import { walls, solids } from './house.js';
import { clamp } from './sdf.js';
import { doubleDoor, hurricane } from './haveli.js';
import { bell, portrait } from './keepsakes.js';
const { sin, cos, hypot, PI, max, min, abs } = Math;
export const L = 5.6; // from door to door
const HW = 0.7; // half the width inside

// built once, lying along +z with its first door at 0
export function buildSleeve(k) {
  const { box, plane, into, lamps, m, scene, walls, floors } = k,
    g = new THREE.Group(),
    n0 = walls.length;
  into(g, () => {
    plane('floor', -HW - 0.02, HW + 0.02, 0.06, L - 0.06);
    for (const s of [-1, 1]) {
      box('plaster', 0.06, 2.3, L - 0.16, s * (HW + 0.03), 1.15, L / 2);
      box('timber', 0.02, 0.62, L - 0.2, s * (HW - 0.005), 0.33, L / 2);
      box('dark', 0.045, 0.05, L - 0.2, s * (HW - 0.01), 0.66, L / 2);
      box('dark', 0.045, 0.1, L - 0.2, s * (HW - 0.01), 0.05, L / 2);
      box('dark', 0.05, 0.08, L - 0.2, s * (HW - 0.01), 1.96, L / 2);
      for (const z of [0.62, L - 0.62]) box('dark', 0.07, 2.3, 0.11, s * (HW - 0.012), 1.15, z);
      // a barred niche in the thick wall
      const n = s > 0 ? 1.9 : 3.5;
      box('dark', 0.012, 0.56, 0.5, s * (HW - 0.002), 1.38, n);
      for (let i = -2; i <= 2; i++) box('iron', 0.016, 0.56, 0.016, s * (HW - 0.016), 1.38, n + i * 0.1);
      for (const y of [1.08, 1.68]) box('timber', 0.06, 0.05, 0.58, s * (HW - 0.012), y, n);
    }
    box('timber', HW * 2 + 0.1, 0.05, L - 0.12, 0, 2.31, L / 2);
    for (let z = 0.62; z < L - 0.3; z += 1.09) box('dark', HW * 2, 0.09, 0.08, 0, 2.25, z);
    for (const z of [0.1, L - 0.1]) {
      for (const s of [-1, 1]) {
        box('timber', 0.78, 2.42, 0.05, s * 0.94, 1.21, z);
        box('dark', 0.05, 1.9, 0.09, s * 0.565, 0.95, z);
      }
      box('timber', 1.12, 0.56, 0.05, 0, 2.14, z);
      box('dark', 1.18, 0.07, 0.09, 0, 1.885, z);
    }
  });
  walls.length = n0;
  const fl = g.children.find((o) => floors.includes(o));
  fl.position.y = 0.012;
  // old dull boards: no shine that would change with the place
  fl.material = new THREE.MeshStandardMaterial({
    map: m.floor.map,
    normalMap: m.floor.normalMap,
    color: 0xb09a8a,
    roughness: 0.82,
    envMapIntensity: 0.35,
  });
  const leaf = () => {
    const o = new THREE.Group(),
      d = doubleDoor(m, 1.12, 1.88);
    d.position.y = 0.95;
    o.add(d);
    o.userData.open = d.userData.open;
    return o;
  };
  const A = leaf(),
    B = leaf();
  A.position.z = 0.16;
  B.position.z = L - 0.16;
  // a hurricane lantern on a wire
  const lan = new THREE.Group(),
    mat = lamps[0].mat.clone(),
    b = hurricane(m, mat),
    c = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, 0.25, 5), m.dark);
  b.position.y = -0.7;
  c.position.y = -0.12;
  lan.add(b, c);
  lan.position.set(0, 2.28, L * 0.72);
  // on the walls: two old pictures, and a bell that nobody rings
  const fam = new THREE.TextureLoader().load(globalThis.TEX?.['family-c'] || 'tex/family-c.webp');
  fam.colorSpace = 'srgb';
  for (const [s, z] of [
    [-1, 1.5],
    [1, 3.7],
  ]) {
    const p = portrait(fam, 0.36, 0.28, s < 0);
    p.position.set(s * (HW - 0.03), 1.38, z);
    p.rotation.set(0, (-s * PI) / 2, s * 0.035);
    g.add(p);
  }
  const hung = bell(0.055, 0.2);
  hung.position.set(-0.45, 2.27, L * 0.34);
  g.add(A, B, lan, hung);
  g.visible = false;
  const lamp = {
    l: { position: new THREE.Vector3(0, -60, 0), distance: 6, intensity: 0, color: 0xff8a3a, moves: true },
    mat,
    I: 1.5,
    x: 0,
    z: 9999,
    on: 1,
    seed: 3.3,
  };
  // blind passages: what lies behind every door that is not the right one
  const stub = into(new THREE.Group(), () => {
      plane('floor', -0.8, 0.8, 0.05, 3);
      for (const s of [-1, 1]) {
        box('plaster', 0.08, 2.45, 2.95, s * 0.84, 1.22, 1.52);
        box('dark', 0.05, 0.1, 2.95, s * 0.8, 0.05, 1.52);
        box('timber', 0.05, 0.08, 2.95, s * 0.8, 1.95, 1.52);
      }
      box('timber', 1.7, 0.05, 2.95, 0, 2.43, 1.52);
      box('lacquer', 1.7, 2.45, 0.06, 0, 1.22, 3.02);
    }),
    sf = stub.children.find((o) => floors.includes(o)),
    si = stub.children.indexOf(sf);
  const shut = doubleDoor(m, 1.56, 1.9);
  shut.position.set(0, 0.95, 2.92);
  stub.add(shut);
  floors.splice(floors.indexOf(sf), 1);
  const stubs = [
    [360, -4, PI],
    [364, 0, PI / 2],
    [360, 4, 0],
    [596.5, 0, -PI / 2],
    [498, 0, -PI / 2],
    [271, 0, -PI / 2],
  ].map(([x, z, a]) => {
    const o = stub.clone();
    o.position.set(x, 0, z);
    o.rotation.y = a;
    scene.add(o);
    floors.push(o.children[si]);
    walls.push(rect({ x, z, a }, -0.9, -0.8, 0.05, 3), rect({ x, z, a }, 0.8, 0.9, 0.05, 3));
    walls.push(rect({ x, z, a }, -0.8, 0.8, 2.98, 3.06));
    return { g: o, x: x + sin(a) * 1.5, z: z + cos(a) * 1.5 };
  });
  return { sleeve: { g, A, B, lan, lamp }, stubs };
}
// a box in the passage's own measures (x0..x1 across, z0..z1 along), as [x0, x1, z0, z1] in the world
function rect(p, x0, x1, z0, z1) {
  const s = sin(p.a),
    c = cos(p.a),
    P = [
      [x0, z0],
      [x1, z1],
    ].map(([x, z]) => [p.x + x * c + z * s, p.z + z * c - x * s]);
  return [min(P[0][0], P[1][0]), max(P[0][0], P[1][0]), min(P[0][1], P[1][1]), max(P[0][1], P[1][1])];
}

export function makeSleeve(h, A) {
  const { X, st, D, house, snd } = h,
    mz = house.maze,
    V = mz.sleeve,
    { setDoor } = A,
    scene = X.scene;
  scene.add(V.g);
  const a = { open: false, k: 0, m: V.A, w: null },
    b = { open: false, k: 0, m: V.B, w: null },
    S = { on: false, x: 0, z: 0, a: 0, L, qa: null, qb: null, left: 0 };
  let own = [],
    gone = [], // furniture that stands in the way
    away = []; // walls of the place that would stand inside the passage
  const has = (w, v) => {
    const i = walls.indexOf(w);
    if (v && i < 0) walls.push(w);
    if (!v && i >= 0) walls.splice(i, 1);
  };
  const back = () => {
    for (const [l, w] of away) if (!l.includes(w)) l.push(w);
    away = [];
    gone.forEach((o) => (o.visible = true));
    gone = [];
  };
  function pose(x, z, ang) {
    own.forEach((w) => has(w, false));
    back();
    Object.assign(S, { x, z, a: ang });
    V.g.position.set(x, 0, z);
    V.g.rotation.y = ang;
    V.lamp.x = x + sin(ang) * L * 0.72;
    V.lamp.z = z + cos(ang) * L * 0.72;
    V.lamp.l.position.set(V.lamp.x, 1.62, V.lamp.z);
    const [x0, x1, z0, z1] = rect(S, -0.6, 0.6, 0.35, L - 0.35);
    for (const l of [walls, solids])
      for (let i = l.length - 1; i >= 0; i--) {
        const w = l[i];
        if (w[0] < x1 && w[1] > x0 && w[2] < z1 && w[3] > z0) {
          l.splice(i, 1);
          away.push([l, w]);
        }
      }
    for (const o of house.up.root.children)
      if (o.isGroup && o.visible && o !== house.up.kikuBack && !house.doors.some((q) => q.g === o)) {
        const p = o.position;
        if (p.x > x0 - 0.45 && p.x < x1 + 0.45 && p.z > z0 - 0.45 && p.z < z1 + 0.45) {
          o.visible = false;
          gone.push(o);
        }
      }
    a.w = rect(S, -0.6, 0.6, 0.13, 0.19);
    b.w = rect(S, -0.6, 0.6, L - 0.19, L - 0.13);
    own = [a.w, b.w, rect(S, -0.8, -HW, 0.08, L - 0.08), rect(S, HW, 0.8, 0.08, L - 0.08)];
    for (const z of [0.1, L - 0.1])
      own.push(rect(S, -1.33, -0.55, z - 0.03, z + 0.03), rect(S, 0.55, 1.33, z - 0.03, z + 0.03));
    own.forEach((w) => has(w, true));
    has(a.w, !a.open);
    has(b.w, !b.open);
    mz.stubs.forEach((q) => {
      q.g.visible = !(q.x > x0 - 0.5 && q.x < x1 + 0.5 && q.z > z0 - 0.5 && q.z < z1 + 0.5);
    });
    mz.join.visible = !(x0 < 356 && x1 > 349 && z0 < 1 && z1 > -1);
    house.up.kikuBack.visible = !(x0 < -99 && x1 > -100 && z0 < -2);
  }
  const leaf = (d, v, now) => {
    d.open = v;
    if (now) d.k = v ? 1 : 0;
    has(d.w, !v);
  };
  const along = (p) => (p.x - S.x) * sin(S.a) + (p.z - S.z) * cos(S.a),
    across = (p) => (p.x - S.x) * cos(S.a) - (p.z - S.z) * sin(S.a);
  // put the passage behind a door: (x, z) is the middle of the doorway, a the way he will be running
  function dock(x, z, ang, door = null) {
    a.open = !!door?.open || !door;
    b.open = false;
    a.k = a.open ? 1 : 0;
    b.k = 0;
    S.on = true;
    S.qa = door;
    S.qb = null;
    S.left = 0;
    V.g.visible = true;
    pose(x, z, ang);
    draw(0);
  }
  function undock() {
    if (!S.on) return;
    S.on = false;
    S.qa = S.qb = S.gone = null;
    st.pass = null;
    own.forEach((w) => has(w, false));
    own = [];
    back();
    V.g.visible = false;
    V.lamp.z = 9999;
    V.lamp.l.position.set(0, -60, 9999);
    mz.stubs.forEach((q) => {
      q.g.visible = true;
    });
    mz.join.visible = house.up.kikuBack.visible = true;
  }
  function draw(T) {
    for (const d of [a, b]) {
      const k = clamp(d.k);
      // both swing back toward where he came from, so a leaf never sweeps through the camera
      d.m.userData.open(k, -1, 1.55);
    }
    V.lan.rotation.set(sin(T * 1.9) * 0.05, 0, sin(T * 1.4 + 1) * 0.07);
  }
  // where the test bot should run to
  const aim = (d = 4) => {
    st.pass = { x: S.x + sin(S.a) * (L + d), z: S.z + cos(S.a) * (L + d) };
  };
  const close = () => {
    leaf(b, false);
    if (S.qb) setDoor(S.qb, false);
    snd.slam();
    S.left = 1;
  };
  // o.to: { x, z, a, w: world, door } the doorway where he comes out, and the way he then runs.
  // o.shut() when the door behind him slams, o.carry() in the frame of the change, o.tick(s) every frame; true from tick stops everything
  function* pass(o) {
    let ph = 0,
      t = 0;
    while (true) {
      const s = along(D),
        c = along(X.cam.position);
      aim(ph > 1 && o.to.tight ? 1 : 4);
      if (ph === 0) {
        if (s > 1.2) t += h.dt;
        if (o.tick?.(s)) {
          st.pass = null;
          return false;
        }
        if ((s > 2.7 || t > 4) && s > 1.2 && c > 0.42) {
          leaf(a, false);
          if (S.qa) setDoor(S.qa, false);
          snd.slam();
          X.shake(0.5);
          if (o.mood) X.mood(o.mood, 0.7);
          o.shut?.();
          ph = 1;
        }
      } else if (ph === 1) {
        if (a.k <= 0) {
          const { to } = o,
            p = { x: S.x, z: S.z, a: S.a };
          S.log?.('before');
          pose(to.x - sin(to.a) * L, to.z - cos(to.a) * L, to.a);
          X.turn(p, S, to.a - p.a, to.w);
          S.qa = null;
          S.qb = to.door || null;
          o.carry?.();
          aim();
          ph = 2;
        }
      } else if (ph === 2) {
        if (s > L - 1.95) {
          leaf(b, true);
          if (S.qb) setDoor(S.qb, true);
          else snd.slide(0.6);
          ph = 3;
        }
      } else if (s > L + 1.4 && c > L + 0.3) {
        // he is out, and so is the camera: the door shuts by itself, and then there is only the room
        close();
        st.pass = null;
        return true;
      } else if (o.to.tight && s > L + 0.45) {
        // he steps out against a wall: the door waits until he has turned away and the camera is out too
        S.left = 2;
        st.pass = null;
        return true;
      }
      yield;
    }
  }
  function update(dt, T) {
    if (!S.on) return;
    if (S.qa && S.qa.open && !a.open) leaf(a, true);
    for (const d of [a, b]) {
      const k = d.k;
      d.k = d.open ? min(1, d.k + dt * 4.2) : max(0, d.k - dt * 8);
      if (k !== d.k) X.fresh();
    }
    draw(T);
    if (S.left === 2 && along(D) > L + 0.35 && along(X.cam.position) > L + 0.3) close();
    if (S.left !== 1) return;
    if (b.k <= 0 && (!S.qb || S.qb.k < 0.02) && (S.gone?.() ?? true)) {
      S.gone = null;
      undock();
    }
  }
  return Object.assign(S, {
    dock,
    undock,
    pass,
    aim,
    update,
    along,
    across,
    auto(q, r = 1.7) {
      if (!q.open && hypot(q.x - D.x, q.z - D.z) < r) setDoor(q, true);
    },
  });
}
