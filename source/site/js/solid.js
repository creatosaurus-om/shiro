// What is solid, and how Shiro moves against it. Two lists: walls (they also stop the eye and the camera) and solids.
// An entry is a box [x0, x1, z0, z1]; ring() makes a round one; .of = the object whose picture it belongs to; .wood = a trunk or a rock out in the woods.
import * as THREE from 'three';
export const walls = [],
  solids = [];
// threads across an open gate: seen exactly as long as it is shut
const ties = [];
// w: the entry of the list, or a function that says when it is seen
export const tie = (g, w, list = walls) => (ties.push({ g, w, list }), g);
// something that moves: a round thing that goes where its picture goes, and is gone when that is hidden
const movers = [];
export const follow = (g, r) => {
  const w = Object.assign(ring(9e3, 0, r), { of: g });
  movers.push(w);
  solids.push(w);
};
export const tieUp = () => {
  for (const w of movers) {
    const r = w.c[2],
      x = w.of.visible ? w.of.position.x : 9e3, // hidden: far away, also for whoever only reads the numbers
      z = w.of.position.z;
    w[0] = x - r;
    w[1] = x + r;
    w[2] = z - r;
    w[3] = z + r;
    w.c[0] = w.c[3] = x;
    w.c[1] = w.c[4] = z;
  }
  for (const t of ties) t.g.visible = t.w.call ? !!t.w() : t.list.includes(t.w);
};
// something round: a trunk, a pot; with a second point a lying log. It is a box to whoever only knows boxes, and .c is its true shape
export const ring = (x, z, r, x2 = x, z2 = z) =>
  Object.assign([Math.min(x, x2) - r, Math.max(x, x2) + r, Math.min(z, z2) - r, Math.max(z, z2) + r], {
    c: [x, z, r, x2, z2],
  });
// how far a point is from the middle line of a round thing
const toLine = (x, z, a, b, a2, b2) => {
  const X = a2 - a,
    Z = b2 - b,
    k = X || Z ? Math.max(0, Math.min(1, ((x - a) * X + (z - b) * Z) / (X * X + Z * Z))) : 0;
  return [x - a - X * k, z - b - Z * k];
};
// is there anything of w between a and b? A thing whose picture (.of) is gone is not there
export const segHit = (ax, az, bx, bz, w, pad = 0.12) => {
  if (w.of && !w.of.visible) return false;
  const x0 = w[0] - pad,
    x1 = w[1] + pad,
    z0 = w[2] - pad,
    z1 = w[3] + pad;
  // nearly everything is somewhere else altogether
  if ((ax < x0 && bx < x0) || (ax > x1 && bx > x1) || (az < z0 && bz < z0) || (az > z1 && bz > z1)) return false;
  let t0 = 0,
    t1 = 1;
  for (let i = 0; i < 2; i++) {
    const p = i ? az : ax,
      d = i ? bz - az : bx - ax,
      lo = i ? z0 : x0,
      hi = i ? z1 : x1;
    if (Math.abs(d) < 1e-6) {
      if (p < lo || p > hi) return false;
    } else {
      const a = (lo - p) / d,
        b = (hi - p) / d;
      t0 = Math.max(t0, Math.min(a, b));
      t1 = Math.min(t1, Math.max(a, b));
      if (t0 > t1) return false;
    }
  }
  if (w.c) {
    const [x, z, r, x2, z2] = w.c,
      R = r + pad,
      near = (...q) => Math.hypot(...toLine(...q)) < R,
      side = (px, pz, qx, qz, sx, sz) => (qx - px) * (sz - pz) - (qz - pz) * (sx - px);
    return (
      near(x, z, ax, az, bx, bz) ||
      ((x !== x2 || z !== z2) &&
        (near(x2, z2, ax, az, bx, bz) ||
          near(ax, az, x, z, x2, z2) ||
          near(bx, bz, x, z, x2, z2) ||
          (side(ax, az, bx, bz, x, z) * side(ax, az, bx, bz, x2, z2) < 0 &&
            side(x, z, x2, z2, ax, az) * side(x, z, x2, z2, bx, bz) < 0)))
    );
  }
  return true;
};

/* ---------- colliders made from what one sees ---------- */
const v3 = new THREE.Vector3(),
  M4 = new THREE.Matrix4(),
  ID = new THREE.Matrix4();
// where a shape stands between LO and HI above the floor (as high as a dog): its points, seen from above
const LO = 0.12,
  HI = 0.45;
function print(g, m) {
  const p = g.attributes.position,
    ix = g.index?.array,
    n = ix ? ix.length : p.count,
    P = new Float32Array(p.count * 3),
    out = [];
  for (let i = 0; i < p.count; i++) {
    v3.fromBufferAttribute(p, i).applyMatrix4(m);
    P[i * 3] = v3.x;
    P[i * 3 + 1] = v3.y;
    P[i * 3 + 2] = v3.z;
    if (v3.y >= LO && v3.y <= HI) out.push([v3.x, v3.z]);
  }
  for (let i = 0; i < n; i += 3)
    for (let k = 0; k < 3; k++) {
      const a = 3 * (ix ? ix[i + k] : i + k),
        b = 3 * (ix ? ix[i + ((k + 1) % 3)] : i + ((k + 1) % 3));
      if (P[a + 1] < P[b + 1])
        for (const y of [LO, HI])
          if (P[a + 1] < y && P[b + 1] > y) {
            const t = (y - P[a + 1]) / (P[b + 1] - P[a + 1]);
            out.push([P[a] + (P[b] - P[a]) * t, P[a + 2] + (P[b + 2] - P[a + 2]) * t]);
          }
    }
  return out;
}
// the round shape that fits a print best: a circle, or a longer thing with round ends
function round(P, k) {
  let best = null;
  for (let i = 0; i < 12; i++) {
    const s = Math.sin((i * Math.PI) / 24),
      c = Math.cos((i * Math.PI) / 24);
    let a0 = 1e9,
      a1 = -1e9,
      b0 = 1e9,
      b1 = -1e9;
    for (const [x, z] of P) {
      const a = x * c + z * s,
        b = z * c - x * s;
      a0 = Math.min(a0, a);
      a1 = Math.max(a1, a);
      b0 = Math.min(b0, b);
      b1 = Math.max(b1, b);
    }
    const q = (a1 - a0) * (b1 - b0);
    if (!best || q < best.q - 1e-6) best = { q, s, c, a0, a1, b0, b1 };
  }
  const { s, c, a0, a1, b0, b1 } = best,
    A = a1 - a0,
    B = b1 - b0,
    a = (a0 + a1) / 2,
    b = (b0 + b1) / 2,
    at = (u, w) => [u * c - w * s, u * s + w * c];
  if (Math.max(A, B) < Math.min(A, B) * 1.25 + 0.03) return ring(...at(a, b), ((A + B) / 4) * k);
  const r = (Math.min(A, B) / 2) * k,
    h = (Math.max(A, B) / 2) * k - r,
    [p, q] = A > B ? [at(a - h, b), at(a + h, b)] : [at(a, b - h), at(a, b + h)];
  return ring(...p, r, ...q);
}
// t: a mesh, an InstancedMesh (every one of it) or a geometry that is already in its place.
// o.k makes it a little thinner or thicker, o.min leaves out what is smaller, o.lobes = a trunk with roots like buttresses
export function stand(t, o = {}) {
  const g = t.isBufferGeometry ? t : t.geometry,
    out = [];
  if (t.isObject3D) t.updateWorldMatrix(true, false);
  for (let i = 0; i < (t.isInstancedMesh ? t.count : 1); i++) {
    let m = t.isObject3D ? t.matrixWorld : ID;
    if (t.isInstancedMesh) {
      t.getMatrixAt(i, M4);
      m = M4.premultiply(t.matrixWorld);
    }
    const P = print(g, m);
    if (P.length < 3) continue;
    if (o.lobes) out.push(...lobes(P));
    else {
      const w = round(P, o.k || 1);
      if (Math.max(w[1] - w[0], w[3] - w[2]) >= (o.min || 0)) out.push(w);
    }
  }
  for (const w of out) solids.push(Object.assign(w, o.wood && { wood: 1 }, o.of && { of: o.of }));
  return out;
}
function lobes(P) {
  let x = 0,
    z = 0;
  for (const q of P) ((x += q[0] / P.length), (z += q[1] / P.length));
  const N = 24,
    R = new Array(N).fill(0);
  for (const q of P) {
    const i = Math.floor((Math.atan2(q[0] - x, q[1] - z) / Math.PI / 2 + 1) * N) % N;
    R[i] = Math.max(R[i], Math.hypot(q[0] - x, q[1] - z));
  }
  const has = R.filter((r) => r),
    in_ = Math.min(...has),
    out = [ring(x, z, in_)];
  R.forEach((r, i) => {
    if (r < in_ + 0.05 || r < R[(i + 1) % N] || r <= R[(i + N - 1) % N]) return;
    const a = ((i + 0.5) / N) * Math.PI * 2,
      e = Math.min(0.13, in_ / 2);
    out.push(ring(x, z, e, x + Math.sin(a) * (r - e), z + Math.cos(a) * (r - e)));
  });
  return out;
}

/* ---------- his body against the things in the room ---------- */
// from a thing to a point: [distance (below 0 inside), direction x, z]
const gapTo = (w, x, z, near) => {
  if (w.c) {
    const [dx, dz] = toLine(x, z, w.c[0], w.c[1], w.c[3], w.c[4]),
      d = Math.hypot(dx, dz);
    return d > 1e-5 ? [d - w.c[2], dx / d, dz / d] : [-w.c[2], 1, 0];
  }
  const dx = x - Math.max(w[0], Math.min(x, w[1])),
    dz = z - Math.max(w[2], Math.min(z, w[3])),
    d = Math.hypot(dx, dz);
  if (d > 1e-5) return [d, dx / d, dz / d];
  // inside: out by the nearest side that does not lead into something else
  const e = [
    [w[0] - x, -1, 0],
    [x - w[1], 1, 0],
    [w[2] - z, 0, -1],
    [z - w[3], 0, 1],
  ].sort((a, b) => b[0] - a[0]);
  return (
    e.find(([q, X, Z]) => {
      const px = x - X * (q - 0.05),
        pz = z - Z * (q - 0.05);
      return !near.some((o) => o !== w && px > o[0] && px < o[1] && pz > o[2] && pz < o[3]);
    }) || e[0]
  );
};
const around = (p, R) => {
  const o = [];
  for (const s of [walls, solids])
    for (const w of s)
      if (w[0] < p.x + R && w[1] > p.x - R && w[2] < p.z + R && w[3] > p.z - R && (!w.of || w.of.visible))
        o.push(w);
  return o;
};
export function slide(p, r) {
  const near = around(p, r);
  for (let n = 0; n < 4; n++) {
    let m = 0;
    for (const w of near) {
      const [d, x, z] = gapTo(w, p.x, p.z, near);
      if (d >= r) continue;
      p.x += x * (r - d);
      p.z += z * (r - d);
      m = Math.max(m, r - d);
    }
    if (m < 1e-3) break;
  }
}
// Shiro: five circles from the nose to the rump, the middle one first, so that he is always pushed back to his own side
export const BODY = { r: 0.13, at: [0, 0.12, -0.12, 0.24, -0.22] };
function fit(p, a, near) {
  const s = Math.sin(a),
    c = Math.cos(a);
  let hit = null,
    m = 1;
  for (let n = 0; n < 8 && m > 1e-3; n++) {
    m = 0;
    for (const o of BODY.at)
      for (const w of near) {
        const [d, x, z] = gapTo(w, p.x + s * o, p.z + c * o, near);
        if (d >= BODY.r) continue;
        p.x += x * (BODY.r - d);
        p.z += z * (BODY.r - d);
        m = Math.max(m, BODY.r - d);
        hit = w;
      }
  }
  return { hit, tight: m > 0.004 };
}
// how far he is inside of things, all together
const deep = (x, z, a, near) => {
  let q = 0;
  for (const o of BODY.at)
    for (const w of near)
      q += Math.max(0, BODY.r - gapTo(w, x + Math.sin(a) * o, z + Math.cos(a) * o, near)[0]);
  return q;
};
// one step (dx, dz) with his heading a (a0 = the heading before). Returns what he touches and the heading that fits
export function stride(p, dx, dz, a, a0, dt) {
  const near = around(p, 1),
    x0 = p.x,
    z0 = p.z,
    L = Math.hypot(dx, dz),
    n = Math.max(1, Math.ceil(L / 0.07));
  let r;
  for (let i = 0; i < n; i++) {
    const x1 = p.x,
      z1 = p.z;
    p.x += dx / n;
    p.z += dz / n;
    const x = p.x,
      z = p.z;
    r = fit(p, a, near);
    if (r.tight) {
      // no room to turn round here: he backs out as he stands
      p.x = x;
      p.z = z;
      a = a0;
      r = fit(p, a, near);
      if (r.tight) {
        // wedged between two things: every way that leads out is free, every way further in is shut
        const out = deep(x, z, a, near) <= deep(x1, z1, a, near) + 1e-4;
        p.x = out ? x : x1;
        p.z = out ? z : z1;
      }
    }
  }
  // whoever stands inside something (a scene put him there) is led out, not thrown
  const q = Math.hypot(p.x - x0, p.z - z0),
    most = L + dt * 2.5;
  if (q > most) {
    p.x = x0 + ((p.x - x0) * most) / q;
    p.z = z0 + ((p.z - z0) * most) / q;
  }
  return { hit: r.hit, a };
}
// he walks against something small, straight on: which way round is shorter? -1, 1, or 0 when it is a wall
export function roundIt(p, w, a) {
  const c = Math.cos(a),
    s = Math.sin(a),
    P = w.c
      ? [
          [w.c[0], w.c[1]],
          [w.c[3], w.c[4]],
        ]
      : [
          [w[0], w[2]],
          [w[1], w[2]],
          [w[0], w[3]],
          [w[1], w[3]],
        ],
    q = P.map(([x, z]) => (x - p.x) * c - (z - p.z) * s),
    r = (w.c ? w.c[2] : 0) + BODY.r,
    R = Math.max(...q) + r,
    l = r - Math.min(...q);
  return Math.min(R, l) > 0.5 ? 0 : R < l ? 1 : -1;
}
