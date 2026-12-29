// Hands with fingers. One pair of meshes for everybody (made by /home/user/assets/hands.py), hung on the hand bones in place of the mittens
// the bodies came with. Whatever hangs in a hand and says userData.hold = 'knife' | 'glass' | ... is really held: the fingers close around it.
// The angles were found by tools/grasp.mjs: it closes every joint until the skin touches the thing.
import { tr, onLang } from './words.js';
import * as THREE from 'three';
import { mix, smooth, clamp } from './sdf.js';
import { GRASP } from './grasps.js';
const { sin, cos, max, min, abs, PI, exp } = Math;
const V = (...a) => new THREE.Vector3(...a),
  Y = V(0, 1, 0),
  X = V(1, 0, 0);
// 5 fingers (thumb first) x [across, knuckle, middle joint, last joint]
export const POSES = {
  open: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  rest: [
    0.25, 0.1, 0.2, 0.2, 0.06, 0.22, 0.35, 0.2, 0, 0.32, 0.42, 0.25, -0.05, 0.4, 0.48, 0.28, -0.12, 0.45, 0.5,
    0.3,
  ],
  claw: [
    -0.1, -0.15, 0.1, 0.7, -0.14, -0.2, 0.75, 0.6, -0.02, -0.18, 0.8, 0.62, 0.08, -0.12, 0.82, 0.62, 0.2,
    -0.05, 0.8, 0.6,
  ],
  fist: [
    0.95, 0.35, 0.75, 0.75, 0.08, 1.3, 1.65, 0.95, 0.02, 1.35, 1.65, 0.95, -0.04, 1.4, 1.65, 0.95, -0.1, 1.45,
    1.6, 0.95,
  ],
};
// joints of one hand (as made: the right one): where they are, and what they turn about
const joints = new Map();
export function frame(J) {
  if (joints.has(J)) return joints.get(J);
  const r = J.map((f, i) => {
    const p = f.map((q) => V(...q));
    return [0, 1, 2].map((j) => {
      const d = p[j + 1].clone().sub(p[j]).normalize();
      let ax;
      if (i)
        ax = V(0, 0, 1).addScaledVector(d, -d.z).normalize(); // toward the palm
      else {
        const l = p[3].clone().sub(p[2]).normalize(),
          back = V(-0.1, 0.12, 1).addScaledVector(l, -V(-0.1, 0.12, 1).dot(l));
        ax = d.clone().cross(back.negate()).normalize();
      }
      return { p: p[j], end: p[j + 1], ax };
    });
  });
  joints.set(J, r);
  return r;
}
const q1 = new THREE.Quaternion(),
  q2 = new THREE.Quaternion();
// the turn of one joint; s = -1 for the left hand
export function turn(out, F, a, i, j, s) {
  const o = i * 4,
    f = F[i][j];
  out.setFromAxisAngle(f.ax, a[o + 1 + j]);
  if (!j) out.premultiply(q1.setFromAxisAngle(i ? X : Y, a[o]));
  if (s < 0) out.set(out.x, -out.y, -out.z, out.w); // the mirror image
  return out;
}
let pairs = {}; // sex > geometry of both hands
function geometry(p) {
  const g0 = p.g,
    n = g0.attributes.position.count,
    g = new THREE.BufferGeometry();
  for (const k of ['position', 'normal', 'uv', 'skinIndex', 'skinWeight']) {
    const a = g0.attributes[k],
      r = new a.array.constructor(a.array.length * 2);
    r.set(a.array);
    r.set(a.array, a.array.length);
    for (let i = n; i < 2 * n; i++) {
      if (k === 'position' || k === 'normal') r[i * a.itemSize] *= -1;
      if (k === 'skinIndex') for (let c = 0; c < 4; c++) r[i * 4 + c] += 17;
    }
    g.setAttribute(k, new THREE.BufferAttribute(r, a.itemSize, a.normalized));
  }
  const ix = g0.index.array,
    I = new Uint16Array(ix.length * 2);
  I.set(ix);
  for (let i = 0; i < ix.length; i += 3) {
    I[ix.length + i] = ix[i] + n;
    I[ix.length + i + 1] = ix[i + 2] + n;
    I[ix.length + i + 2] = ix[i + 1] + n;
  }
  g.setIndex(new THREE.BufferAttribute(I, 1));
  return g;
}
// Takes the old hand off a body, where the sleeve ends, and closes the sleeve with a dark lining.
// cut: { y, k } a plane at y + k * z in the space of the hand bone; x, z: how far the old hand reaches (x toward the body)
const bare = new WeakSet();
function amputate(part, meta, cut) {
  const g = part.g;
  if (bare.has(g)) return;
  bare.add(g);
  const P = g.attributes.position,
    J = g.attributes.skinIndex,
    W = g.attributes.skinWeight,
    n = P.count,
    side = new Int8Array(n), // 1, 2: beyond the cut on this side
    low = new Uint8Array(n), // cloth that hangs beside the hand
    arm = new Uint8Array(n), // and the sleeve
    [x0, x1] = cut.x || [-0.05, 0.044],
    [z0, z1] = cut.z || [-0.08, 0.09],
    sides = ['R', 'L'].map((s, q) => {
      const k = meta.bones.findIndex((b) => b.n === 'hand' + s),
        b = meta.bones[k],
        f = meta.bones.findIndex((b) => b.n === 'fore' + s),
        c = cos(b.a),
        m = sin(b.a),
        sg = q ? -1 : 1,
        lift = new Float32Array(n);
      for (let i = 0; i < n; i++) {
        let w = 0,
          h = 0;
        for (let e = 0; e < 4; e++) {
          const o = J.getComponent(i, e),
            v = W.getComponent(i, e);
          if (o === k) h += v;
          if (o === k || o === f) w += v;
        }
        const X = P.getX(i) - b.o[0],
          Y = P.getY(i) - b.o[1],
          z = P.getZ(i) - b.o[2],
          x = (X * c + Y * m) * sg,
          y = -X * m + Y * c,
          d = cut.y + (cut.k || 0) * z - y;
        if (d > 0 && h > 0.05 && x > x0 && x < x1 && z > z0 && z < z1) {
          side[i] = q + 1;
          lift[i] = d;
        } else if (d > -0.05 && x > 0 && x < 0.25 && abs(z) < 0.2) {
          if (cut.sleeve) continue; // wide sleeves hang there themselves
          if (w < 0.3 || (d > 0 && x >= x1)) low[i] = 1;
          else if (w > 0.5) arm[i] = 1;
          if (!low[i] || w < 0.004) continue;
          // the skirt of the coat hung on the hand and went wherever it went
          for (let e = 0; e < 4; e++) {
            const o = J.getComponent(i, e);
            if (o === k || o === f) J.setComponent(i, e, 0);
          }
        }
      }
      return { k, b, c, m, lift, rim: [] };
    });
  const I = g.index.array,
    keep = [],
    holes = [],
    rims = new Set();
  for (let i = 0; i < I.length; i += 3) {
    const t = [I[i], I[i + 1], I[i + 2]],
      out = t.filter((v) => side[v]);
    if (out.length === 3) continue;
    const S = out.length && sides[side[out[0]] - 1];
    const beside = t.some((v) => low[v]);
    if ((S && (beside || out.some((v) => S.lift[v] > 0.032))) || (beside && t.some((v) => arm[v]))) {
      // hand and sleeve were grown into the coat here and there: cut them loose. That leaves a hole
      for (let e = 0; e < 3; e++) if (low[t[e]] && low[t[(e + 1) % 3]]) holes.push([t[e], t[(e + 1) % 3]]);
      continue;
    }
    keep.push(...t);
    if (!S) continue;
    out.forEach((v) => rims.add(v));
    if (out.length === 2)
      for (let e = 0; e < 3; e++) if (side[t[e]] && side[t[(e + 1) % 3]]) S.rim.push([t[e], t[(e + 1) % 3]]);
  }
  // the last row of the cloth is drawn up to a clean hem
  for (const v of rims) {
    const S = sides[side[v] - 1],
      d = S.lift[v];
    P.setXYZ(v, P.getX(v) - S.m * d, P.getY(v) + S.c * d, P.getZ(v));
  }
  // lining: from the hem up into the sleeve
  const add = { position: [], normal: [], uv: [], skinIndex: [], skinWeight: [] };
  let at = n;
  for (const S of sides) {
    if (!S.rim.length) continue;
    const mid = V();
    for (const [a] of S.rim) mid.add(V().fromBufferAttribute(P, a));
    mid.multiplyScalar(1 / S.rim.length);
    const deep = mid.clone().add(V(-S.m * 0.05, S.c * 0.05, -0.012));
    for (const [a, b] of S.rim) {
      for (const v of [a, b]) {
        const p = V().fromBufferAttribute(P, v),
          m = mid.clone().sub(p).normalize();
        for (const [k, l] of Object.entries(add)) {
          const A = g.attributes[k];
          for (let e = 0; e < A.itemSize; e++)
            l.push(k === 'normal' ? (e < 3 ? m.getComponent(e) * 127 : 0) : A.array[v * A.itemSize + e]);
        }
        const q = add.position.length - 3;
        add.position[q] = mix(p.x, mid.x, 0.03);
        add.position[q + 1] = p.y + 0.0004;
        add.position[q + 2] = mix(p.z, mid.z, 0.03);
      }
      const o = at;
      for (const v of [a, b]) {
        for (const [k, l] of Object.entries(add)) {
          const A = g.attributes[k];
          for (let e = 0; e < A.itemSize; e++)
            l.push(k === 'normal' ? (e === 1 ? -127 : 0) : A.array[v * A.itemSize + e]);
        }
        const q = add.position.length - 3,
          p = V().fromBufferAttribute(P, v).lerp(mid, 0.45).add(deep).sub(mid);
        add.position[q] = p.x;
        add.position[q + 1] = p.y;
        add.position[q + 2] = p.z;
      }
      at += 4;
      keep.push(o, o + 2, o + 1, o + 1, o + 2, o + 3);
    }
  }
  // the holes are darned: every ring of loose edges gets a patch
  const ring = new Map(),
    root = (v) => {
      while (ring.get(v) !== v) v = ring.get(v);
      return v;
    };
  for (const e of holes) for (const v of e) ring.has(v) || ring.set(v, v);
  for (const [a, b] of holes) ring.set(root(a), root(b));
  const lots = new Map();
  for (const e of holes) {
    const r = root(e[0]);
    lots.has(r) ? lots.get(r).push(e) : lots.set(r, [e]);
  }
  for (const es of lots.values()) {
    if (es.length < 3) continue;
    const mid = V(),
      nor = V();
    for (const [a] of es) {
      mid.add(V().fromBufferAttribute(P, a));
      nor.add(V().fromBufferAttribute(g.attributes.normal, a));
    }
    mid.multiplyScalar(1 / es.length);
    nor.normalize();
    const v = es[0][0];
    for (const [k, l] of Object.entries(add)) {
      const A = g.attributes[k];
      for (let e = 0; e < A.itemSize; e++)
        l.push(
          k === 'position'
            ? mid.getComponent(e)
            : k === 'normal'
              ? e < 3
                ? nor.getComponent(e) * 127
                : 0
              : A.array[v * A.itemSize + e],
        );
    }
    for (const [a, b] of es) keep.push(a, b, at);
    at++;
  }
  for (const [k, l] of Object.entries(add)) {
    const A = g.attributes[k],
      r = new A.array.constructor(A.array.length + l.length);
    r.set(A.array);
    r.set(l, A.array.length);
    g.setAttribute(k, new THREE.BufferAttribute(r, A.itemSize, A.normalized));
  }
  g.setIndex(new THREE.BufferAttribute(new (at > 65535 ? Uint32Array : Uint16Array)(keep), 1));
}
// r: a body with bones; o: sex 'm' | 'f', size, at [x, y, z] of the wrist in the cuff, cut, tint
export function makeHands(r, part, meta, fist, o) {
  amputate(part, meta, o.cut);
  r.M.body.material.side = 2; // one can look up the sleeve
  const p = fist.parts.find((q) => q.n === o.sex),
    J = fist.meta.J[o.sex],
    F = frame(J),
    m = new THREE.SkinnedMesh(
      (pairs[o.sex] ||= geometry(p)),
      (o.skin ? fist.parts.find((q) => q.n === o.skin) : p).m.clone(),
    ),
    bones = [],
    inv = [],
    at = o.at || [0, 0, 0],
    tr = (v, s) => new THREE.Matrix4().makeTranslation(-v.x * s, -v.y, -v.z);
  if (o.tint) m.material.color.set(o.tint);
  r.root.updateMatrixWorld(true);
  const sides = ['R', 'L'].map((t, k) => {
    const s = k ? -1 : 1, // the right hand is as made
      hand = r.B['hand' + t],
      g = new THREE.Bone(),
      B = [];
    g.name = 'grip' + t;
    g.userData.sex = o.sex;
    g.position.set(at[0] * s, at[1], at[2]);
    g.rotation.set(o.tilt || 0, 0, 0);
    g.scale.setScalar(o.size || 1);
    hand.add(g);
    g.updateMatrixWorld(true);
    bones.push(g);
    inv.push(new THREE.Matrix4());
    F.forEach((f, i) => {
      let up = g,
        u = V();
      f.forEach((j, n) => {
        const b = new THREE.Bone();
        b.name = 'f' + t + i + n;
        b.position.set((j.p.x - u.x) * s, j.p.y - u.y, j.p.z - u.z);
        up.add(b);
        up = b;
        u = j.p;
        bones.push(b);
        inv.push(tr(j.p, s));
        B.push(b);
      });
    });
    const fore = r.B['fore' + t];
    bones.push(fore);
    inv.push(fore.matrixWorld.clone().invert().multiply(g.matrixWorld));
    return { s, hand, g, B, F, now: [...POSES.rest], want: null, k: 0, seed: k * 3.1 };
  });
  m.name = 'hands';
  m.castShadow = m.receiveShadow = true;
  if (r.cull) r.cull(m);
  else m.frustumCulled = false;
  r.root.add(m);
  m.bind(new THREE.Skeleton(bones, inv), new THREE.Matrix4());
  r.M.hands = m;
  const goal = [];
  return {
    mesh: m,
    sides,
    held: (i) => sides[i].hand.children.find((c) => c.visible && c.userData.hold),
    // grip: [right, left], 0..1 of a closed fist, for a hand that holds nothing; lift: how far each arm is raised
    update(dt, t, grip, lift) {
      sides.forEach((q, i) => {
        const h = this.held(i);
        if (h?.userData.hold === 'bag') {
          // a bag hangs straight down, whatever the arm does
          q.hand.getWorldQuaternion(q1).invert();
          const e = r.root.rotation.y;
          h.quaternion.copy(q1).multiply(q2.setFromAxisAngle(Y, e + (r.root.parent?.rotation.y || 0)));
        }
        const G = h && GRASP[h.userData.hold],
          a = G ? G[o.sex].a : null,
          fe = this.fear || 0,
          f = max(clamp(grip[i] || 0), 0.4 * smooth(0.4, 1, fe)), // afraid, the fingers close on nothing
          c = o.claw ? smooth(0.7, 1.5, -lift[i]) : 0;
        for (let k = 0; k < 20; k++) {
          const j = k % 4;
          goal[k] = a
            ? a[k]
            : mix(mix(POSES.rest[k], POSES.claw[k], c), POSES.fist[k], f) +
              // never quite still
              (j ? 1 : 0.4) *
                (0.035 + c * 0.05) *
                sin(t * (0.9 + c * 1.7) + q.seed + (k >> 2) * 0.9 + j * 0.35) +
              // and one finger of the dead man wants something for itself
              (o.claw && j && k >> 2 === 1 + (((t / 5.3 + i * 2) | 0) % 4)
                ? smooth(0.955, 0.985, sin(t * 1.186 + i * 2)) * (0.3 + 0.16 * sin(t * 34))
                : 0) +
              // and fear shakes hers
              max(0, fe - 0.45) * 0.07 * sin(t * (27 + (k >> 2)) + q.seed + k);
        }
        const e = !dt || (a && q.last !== h) ? 1 : 1 - exp(-dt * (a ? 20 : 7));
        q.last = h;
        for (let k = 0; k < 20; k++) q.now[k] = mix(q.now[k], goal[k], e);
        q.B.forEach((b, k) => turn(b.quaternion, F, q.now, (k / 3) | 0, k % 3, q.s));
      });
    },
  };
}
// puts a thing into a hand, so that the fist fits it. hand: person.arms[i].h
export function giveTo(hand, thing, kind = thing.userData.hold) {
  thing.userData.hold = kind;
  const t = hand.name.slice(-1),
    s = t === 'L' ? -1 : 1,
    g = hand.children.find((c) => c.name === 'grip' + t),
    G = GRASP[kind][g?.userData.sex || 'm'],
    p = V(G.p[0] * s, G.p[1], G.p[2]),
    q = new THREE.Quaternion(G.q[0], G.q[1] * s, G.q[2] * s, G.q[3]);
  if (s < 0) q.multiply(q1.setFromAxisAngle(Y, PI)); // in the other hand the edge still looks away from the palm
  hand.add(thing);
  thing.scale.setScalar(1);
  if (g) {
    p.multiply(g.scale).applyQuaternion(g.quaternion).add(g.position);
    q.premultiply(g.quaternion);
  }
  thing.position.copy(p);
  thing.quaternion.copy(q);
}

/* ---------- things to hold ---------- */
// a drinking glass: thick bottom, thin wall, ribs. The fingers know this shape as 'glass'
export function makeGlass() {
  const h = 0.15,
    out = (t) => 0.035 + 0.006 * t,
    P = [
      [0, -h / 2],
      [0.032, -h / 2],
      [out(0), -h / 2 + 0.003],
      [out(0.5), 0],
      [out(1), h / 2 - 0.001],
      [out(1) - 0.0012, h / 2],
      [out(1) - 0.0026, h / 2 - 0.001],
      [out(0.5) - 0.0028, 0],
      [out(0.12) - 0.003, -h / 2 + 0.014],
      [0.026, -h / 2 + 0.011],
      [0, -h / 2 + 0.0105],
    ],
    m = new THREE.Mesh(
      new THREE.LatheGeometry(
        P.map((p) => new THREE.Vector2(...p)),
        40,
      ),
      new THREE.MeshPhysicalMaterial({
        color: 0xcfe6e2,
        transparent: true,
        opacity: 0.22,
        roughness: 0.05,
        clearcoat: 1,
        side: 2,
        depthWrite: false,
      }),
    );
  m.userData.hold = 'glass';
  return m;
}
// a phone, its screen toward +x, its top toward +y
export function makePhone() {
  // somebody is calling
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 256;
  const x = c.getContext('2d'),
    sky = x.createLinearGradient(0, 0, 0, 256);
  sky.addColorStop(0, '#16324a');
  sky.addColorStop(1, '#0a121c');
  const paint = () => {
    x.fillStyle = sky;
    x.fillRect(0, 0, 128, 256);
    x.fillStyle = '#5f7f98';
    x.beginPath();
    x.arc(64, 98, 23, 0, 7);
    x.fill();
    x.fillStyle = '#16293a';
    x.beginPath();
    x.arc(64, 92, 8, 0, 7);
    x.ellipse(64, 113, 14, 9, 0, PI, 0);
    x.fill();
    x.fillStyle = '#e6f1fa';
    x.textAlign = 'center';
    x.font = '15px sans-serif';
    x.fillText(tr('Unknown number'), 64, 44);
    x.font = '10px sans-serif';
    x.fillText(tr('Incoming call'), 64, 60);
    for (const [px, f] of [
      [34, '#c2323a'],
      [94, '#2fa355'],
    ]) {
      x.fillStyle = f;
      x.beginPath();
      x.arc(px, 210, 14, 0, 7);
      x.fill();
    }
  };
  paint();
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  onLang(() => {
    paint();
    map.needsUpdate = true;
  });
  const screen = new THREE.MeshBasicMaterial({ map, color: new THREE.Color(1.15, 1.15, 1.15) });
  const g = new THREE.Group(),
    slab = (w, h, d, r, m) => {
      const s = new THREE.Shape(),
        x = w / 2,
        y = h / 2;
      s.moveTo(-x + r, -y);
      s.lineTo(x - r, -y);
      s.quadraticCurveTo(x, -y, x, -y + r);
      s.lineTo(x, y - r);
      s.quadraticCurveTo(x, y, x - r, y);
      s.lineTo(-x + r, y);
      s.quadraticCurveTo(-x, y, -x, y - r);
      s.lineTo(-x, -y + r);
      s.quadraticCurveTo(-x, -y, -x + r, -y);
      const e = new THREE.ExtrudeGeometry(s, {
        depth: d,
        bevelEnabled: d > 0.001,
        bevelSize: 0.0012,
        bevelThickness: 0.0012,
        bevelSegments: 2,
        curveSegments: 5,
      });
      e.translate(0, 0, -d / 2);
      e.rotateY(PI / 2);
      return new THREE.Mesh(e, m);
    },
    dark = new THREE.MeshStandardMaterial({ color: 0x0b0c0e, roughness: 0.3, metalness: 0.4 }),
    body = slab(0.0675, 0.1425, 0.0076, 0.009, dark),
    face = slab(0.064, 0.139, 0.0002, 0.007, screen),
    eye = slab(0.022, 0.026, 0.0012, 0.005, dark);
  {
    const p = face.geometry.attributes.position,
      u = face.geometry.attributes.uv;
    for (let i = 0; i < p.count; i++) u.setXY(i, 0.5 - p.getZ(i) / 0.064, 0.5 + p.getY(i) / 0.139);
  }
  face.position.x = 0.0052;
  eye.position.set(-0.0056, 0.052, 0.018);
  body.castShadow = true;
  g.add(body, face, eye);
  g.userData.hold = 'phone';
  return g;
}
