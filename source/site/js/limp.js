// Shiro's body when he is not walking: more joints than a walk needs, a wet coat, and ways to lie, hang and be carried.
import * as THREE from 'three';
const { min, max, sin, PI } = Math;
const clamp = (v, a = 0, b = 1) => min(b, max(a, v)),
  smooth = (a, b, x) => ((x = clamp((x - a) / (b - a))), x * x * (3 - 2 * x)),
  mix = (a, b, k) => a + (b - a) * k;

// The body of the file is one stiff piece with two joints in every leg. Here it gets a back that bends (chest, loin, rump),
// elbows, knees and paws. Standing still, nothing changes: only the weights are shared out again.
export function joints(L) {
  const { meta } = L;
  if (meta.jointed) return;
  meta.jointed = 1;
  const old = meta.bones,
    by = Object.fromEntries(old.map((b) => [b.n, b])),
    list = [],
    add = (n, p, o) => list.push({ n, p, o, a: 0 }),
    keep = (n, p) => list.push({ ...by[n], p });
  keep('body', null);
  add('chest', 'body', [0, 0.36, 0.05]);
  add('loin', 'body', [0, 0.38, -0.03]);
  add('rump', 'loin', [0, 0.38, -0.14]);
  keep('neck', 'chest');
  keep('head', 'neck');
  keep('tail', 'rump');
  for (const [s, t] of [
    [-1, 'R'],
    [1, 'L'],
  ]) {
    const x = s * 0.072;
    keep('f' + t, 'chest');
    add('fe' + t, 'f' + t, [x, 0.265, 0.108]);
    keep('fk' + t, 'fe' + t);
    add('fp' + t, 'fk' + t, [x, 0.062, 0.132]);
    keep('h' + t, 'rump');
    add('he' + t, 'h' + t, [x, 0.275, -0.16]);
    keep('hk' + t, 'he' + t);
    add('hp' + t, 'hk' + t, [x, 0.055, -0.306]);
  }
  const at = Object.fromEntries(list.map((b, i) => [b.n, i]));
  meta.bones = list;
  const g = L.parts[0].g,
    P = g.attributes.position,
    J = g.attributes.skinIndex,
    W = g.attributes.skinWeight;
  for (let i = 0; i < P.count; i++) {
    const y = P.getY(i),
      z = P.getZ(i),
      m = new Map(),
      put = (n, w) => w > 0 && m.set(at[n], (m.get(at[n]) || 0) + w),
      // w of bone a, of which the share k belongs to the next one
      part = (a, b, w, k) => (put(a, w * (1 - k)), put(b, w * k));
    for (let k = 0; k < 4; k++) {
      const w = W.array[i * 4 + k] / 255;
      if (!w) continue;
      const n = old[J.array[i * 4 + k]].n,
        t = n.slice(-1);
      if (n === 'body') {
        const c = smooth(-0.02, 0.13, z),
          l = 1 - smooth(-0.11, 0.03, z),
          r = 1 - smooth(-0.22, -0.08, z);
        put('chest', w * c);
        put('body', w * max(0, 1 - c - l));
        part('loin', 'rump', w * min(l, 1 - c), r);
      } else if (n === 'f' + t) part(n, 'fe' + t, w, 1 - smooth(0.23, 0.3, y));
      else if (n === 'fk' + t) part(n, 'fp' + t, w, 1 - smooth(0.04, 0.085, y));
      else if (n === 'h' + t) part(n, 'he' + t, w, 1 - smooth(0.235, 0.315, y + (z + 0.17) * 0.4));
      else if (n === 'hk' + t) part(n, 'hp' + t, w, 1 - smooth(0.035, 0.08, y));
      else put(n, w);
    }
    const e = [...m].sort((a, b) => b[1] - a[1]).slice(0, 4),
      s = e.reduce((q, v) => q + v[1], 0);
    let left = 255;
    for (let k = 3; k >= 0; k--) {
      const v = e[k] ? (k ? Math.round((e[k][1] / s) * 255) : left) : 0;
      left -= v;
      J.array[i * 4 + k] = e[k] ? e[k][0] : 0;
      W.array[i * 4 + k] = v;
    }
  }
}

// every joint of him by a short name; a pose is { name: [x, y, z] }, what it leaves out is straight
export function frame(B) {
  const N = {},
    zero = [0, 0, 0];
  for (const n of ['chest', 'loin', 'rump', 'neck', 'head', 'tail']) N[n] = B[n];
  for (const n of ['f', 'fe', 'fk', 'fp', 'h', 'he', 'hk', 'hp']) for (const t of 'LR') N[n + t] = B[n + t];
  const blade = { fL: N.fL.position.clone(), fR: N.fR.position.clone() }; // they glide when he walks, see gait.js
  const extra = ['chest', 'loin', 'rump', 'feL', 'feR', 'fpL', 'fpR', 'heL', 'heR', 'hpL', 'hpR'];
  return {
    N,
    // the head as it is now, for a pose that leaves the head alone
    head: () =>
      Object.fromEntries(['neck', 'head', 'tail'].map((n) => [n, N[n].rotation.toArray().slice(0, 3)])),
    rest: () => extra.forEach((n) => N[n].rotation.set(0, 0, 0)),
    // k: how much of the pose, 1 = all of it; the rest is what the walk had
    set(P, k = 1) {
      for (const n in N) {
        const r = N[n].rotation,
          p = P[n] || zero;
        r.set(mix(r.x, p[0], k), mix(r.y, p[1], k), mix(r.z, p[2], k));
      }
      for (const n in blade) N[n].position.lerp(blade[n], k);
    },
  };
}
// a pose between two poses
export const blend = (a, b, k) => {
  const o = {};
  for (const n of new Set([...Object.keys(a), ...Object.keys(b)]))
    o[n] = [0, 1, 2].map((i) => mix(a[n]?.[i] || 0, b[n]?.[i] || 0, k));
  return o;
};

const both = (n, x, y = 0, z = 0) => ({ [n + 'L']: [x, y, z], [n + 'R']: [x, -y, -z] });
export const POSES = {
  // on his chest, elbows under him, hind legs folded
  down: {
    ...both('f', 0.32),
    ...both('fe', -1.72),
    ...both('fp', 0.1),
    ...both('h', -0.72, 0, 0.16),
    ...both('he', 1.25),
    ...both('hk', -1.95),
    ...both('hp', 0.1),
  },
  // on his left side, let go of everything: the back round, no two legs the same, the paws hanging from the joints
  limp: {
    chest: [0.3, 0.05, 0.05],
    loin: [-0.3, 0.05, -0.05],
    rump: [-0.42, 0.05, 0],
    neck: [0.42, 0.06, 0.1],
    head: [0.1, 0.05, 0.12],
    tail: [-0.9, 0.15, 0],
    fL: [-0.5, 0, 0.02],
    feL: [-0.45, 0, 0],
    fkL: [0.5, 0, 0],
    fpL: [1.0, 0, 0],
    fR: [-0.1, 0, 0.16],
    feR: [-1.0, 0, 0],
    fkR: [0.75, 0, 0],
    fpR: [1.2, 0, 0],
    hL: [-0.35, 0, 0.02],
    heL: [0.45, 0, 0],
    hkL: [-0.6, 0, 0],
    hpL: [0.7, 0, 0],
    hR: [-0.75, 0, 0.14],
    heR: [0.85, 0, 0],
    hkR: [-0.85, 0, 0],
    hpR: [0.8, 0, 0],
  },
  // the same, with his head and shoulders in her lap
  lap: {},
  // he has heard her: only the neck and the face come up
  risen: {},
  // up against her: folded together, his chin on her shoulder
  carried: {
    chest: [0.28, 0, 0],
    loin: [-0.35, 0, 0],
    rump: [-0.6, 0, 0],
    neck: [0.45, 0, 0],
    head: [0.55, 0.35, 0.25],
    tail: [-1.9, 0.2, 0],
    fL: [-1.0, 0, 0.1],
    feL: [-0.5, 0, 0],
    fkL: [0.3, 0, 0],
    fpL: [0.9, 0, 0],
    fR: [-0.35, 0, -0.05],
    feR: [-1.5, 0, 0],
    fkR: [0.4, 0, 0],
    fpR: [0.8, 0, 0],
    ...both('h', -0.95, 0, 0.12),
    ...both('he', 1.0),
    ...both('hk', -1.2),
    ...both('hp', 0.5),
  },
};

Object.assign(POSES.lap, POSES.limp, {
  chest: [0.34, -0.24, 0.08],
  neck: [0.62, -0.26, 0.1],
  head: [0.42, 0.02, 0.15],
});
Object.assign(POSES.risen, POSES.limp, {
  chest: [0.2, -0.34, 0.1],
  neck: [0.35, -0.6, 0.2],
  head: [0.05, -0.55, 0.3],
  fL: [-0.7, 0, 0.02],
  feL: [-0.9, 0, 0],
});

// from his belly over onto his left side. k 0..1, P: what the joints do then, w: how far over he is
export function layDown(dog, k, P = POSES.limp, w = -PI / 2 + 0.06) {
  const b = dog.body,
    r = w * k;
  b.rotation.set(b.rotation.x * (1 - k), 0, r);
  b.position.set(0.35 * sin(r), 0.125 - 0.35 * Math.cos(r), 0);
  dog.rig.set(P, k);
}

/* He has something between his teeth and it holds all of him. The jaws stay exactly on that point; the rest is a weight on a
   string that lags behind, with hind legs that kick for a hold and a head that will not stop tearing.
   hang.on(point, a) every frame: where the teeth are, which way he faces. hang.off() lets go. */
export function makeHang(dog, D) {
  const at = new THREE.Vector3(),
    old = new THREE.Vector3(),
    J = new THREE.Vector3(),
    v = [0, 0],
    q = [0, 0],
    w = [0, 0];
  let t = 0,
    a = 0;
  const pose = (dt) => {
    dt = min(0.05, dt);
    t += dt;
    const c = Math.cos(a),
      s = Math.sin(a);
    if (dt > 0) {
      // the point moves, the body wants to stay where it was
      const dx = (at.x - old.x) / dt,
        dz = (at.z - old.z) / dt,
        n = [dx * c - dz * s, dx * s + dz * c];
      for (let i = 0; i < 2; i++) {
        const acc = clamp((n[i] - v[i]) / max(dt, 0.008), -30, 30);
        v[i] = n[i];
        for (let k = 0; k < 3; k++) {
          w[i] += ((-acc * 1.5 - 42 * q[i] - 3.2 * w[i]) * dt) / 3;
          q[i] = clamp(q[i] + (w[i] * dt) / 3, -0.85, 0.85);
        }
      }
      old.copy(at);
    }
    const b = dog.body,
      up = smooth(0.42, 0.95, at.y), // near the ground his hind feet find it
      tear = smooth(0.1, 0.5, sin(t * 3.7) + 0.35 * sin(t * 1.3)),
      sh = sin(t * 27) * tear,
      P = {};
    b.rotation.set(-(0.42 + 0.92 * up) + q[1] * 0.8 + 0.05 * sin(t * 5.3), 0, q[0] * 1.05);
    b.position.set(0, 0, 0);
    b.scale.set(1, 1 + 0.03 * sin(t * 15), 1);
    P.neck = [mix(0.0, 0.22, up) - 0.1 * tear, 0.3 * sh, -q[0] * 0.3];
    P.head = [mix(0.2, 0.75, up) - q[1] * 0.4, 0.34 * sh, -q[0] * 0.35 + 0.28 * sh];
    P.chest = [-0.12, -0.16 * sh, 0];
    P.loin = [0.08 + q[1] * 0.35, 0.22 * sh, q[0] * 0.5];
    P.rump = [-0.22 + q[1] * 0.4 - 0.1 * sin(t * 6), 0.2 * sh, q[0] * 0.55];
    P.tail = [-1.9, 0.3 * sh, 0];
    for (const [n, i] of [
      ['L', 0],
      ['R', 1],
    ]) {
      const p = t * 11.5 + i * PI + 0.5 * sin(t * 2.3),
        k = sin(p),
        l = max(0, Math.cos(p));
      P['h' + n] = [-0.5 - 0.55 * k, 0, (i ? -1 : 1) * 0.1];
      P['he' + n] = [0.35 + 0.75 * l, 0, 0];
      P['hk' + n] = [-0.35 - 0.7 * l + 0.25 * k, 0, 0];
      P['hp' + n] = [0.55 * l, 0, 0];
      // the forepaws push against the arm
      const g = 0.14 * sin(t * 8 + i * 1.9);
      P['f' + n] = [-0.12 + g * 1.5 - i * 0.25, 0, (i ? 1 : -1) * -0.08];
      P['fe' + n] = [-0.75 - g * 3, 0, 0];
      P['fk' + n] = [0.15 + g, 0, 0];
      P['fp' + n] = [0.5 + 0.3 * sin(t * 13 + i), 0, 0];
    }
    dog.rig.set(P);
    dog.root.position.set(0, 0, 0);
    dog.root.rotation.set(0, a, 0);
    dog.root.updateMatrixWorld(true);
    dog.head.localToWorld(J.set(0, -0.03, 0.118));
    dog.root.position.copy(at).sub(J);
    D.x = at.x - s * 0.24;
    D.z = at.z - c * 0.24;
  };
  return {
    on(p, yaw) {
      at.copy(p);
      a = yaw;
      D.a = yaw;
      D.lift = D.rear = D.tilt = D.up = D.lie = 0;
      D.dread = 1;
      if (D.pose !== pose) {
        D.pose = pose;
        old.copy(at);
        v[0] = v[1] = q[0] = q[1] = w[0] = 0;
        w[1] = -4;
      }
    },
    // gives back how high his feet were when he let go
    off() {
      if (D.pose !== pose) return 0;
      D.pose = null;
      D.dread = 0;
      dog.body.scale.set(1, 1, 1);
      return clamp(at.y - 0.6, 0, 0.8);
    },
  };
}
