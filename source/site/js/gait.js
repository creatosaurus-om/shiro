// How Shiro walks. A paw that is down stays down: it keeps its place on the floor of the world while his body goes over it, and the
// leg is bent to reach it. The steps come from the ground he really covers, whoever moves him: the player, a scene, a push, a wall.
import * as THREE from 'three';
const { min, max, sin, cos, abs, sqrt, exp, hypot, atan2, acos, PI } = Math,
  TAU = PI * 2;
const clamp = (v, a = 0, b = 1) => min(b, max(a, v)),
  smooth = (a, b, x) => ((x = clamp((x - a) / (b - a))), x * x * (3 - 2 * x)),
  mix = (a, b, k) => a + (b - a) * k,
  turn = (a) => atan2(sin(a), cos(a));

// steps per second at a speed; how long each step is follows from that
const V = [0, 1.2, 1.5, 2, 2.7, 3.65, 7],
  F = [0.95, 2.15, 2.3, 2.45, 2.65, 3.0, 4.3];
const rate = (v) => {
  let i = 1;
  while (i < V.length - 1 && v > V[i]) i++;
  return mix(F[i - 1], F[i], clamp((v - V[i - 1]) / (V[i] - V[i - 1])));
};
const REACH = 0.335, // how far his body goes over one paw
  LEGS = ['hL', 'fL', 'hR', 'fR'],
  // when each paw comes down, as a part of the round: walking one after the other, trotting in pairs, bounding hind and fore
  WALK = [0, 0.25, 0.5, 0.75],
  TROT = [0, 0.5, 0.5, 1],
  RUN = [0, 0.5, 0.13, 0.62];

export function makeGait(B, root, rig) {
  const v3 = () => new THREE.Vector3(),
    P = v3(),
    legs = LEGS.map((n, i) => {
      const f = n[0] === 'f',
        N = (k) => rig.N[n[0] + k + n[1]],
        u = N(''),
        e = N('e'),
        k = N('k'),
        p = N('p');
      return {
        f,
        s: n[1] === 'L' ? 1 : -1,
        i,
        u,
        e,
        k,
        p,
        rest: u.position.clone(),
        // the bones, seen from the side: [up, ahead]
        U: [e.position.y, e.position.z],
        K: [k.position.y, k.position.z],
        M: [p.position.y, p.position.z],
        jy: f ? 0.062 : 0.055, // the paw's joint
        jz: f ? 0.132 : -0.306,
        toe: f ? 0.18 : -0.268,
        hx: 0.072, // where the paw stands when he stands
        hz: f ? 0.15 : -0.3,
        x: 0,
        y: 0,
        z: 0,
        down: true,
        q: 0, // how far through the air it is
        done: false,
        fast: false,
        x0: 0,
        y0: 0,
        z0: 0,
        th: 0, // the paw's pitch, + = heel up
        th0: 0,
        a: 0, // which way the paw points
        a0: 0,
        len: 0,
      };
    });
  // the hind leg bends in three places at once; how long it is for a bend of the knee
  const HK = -1.12,
    LN = 48,
    E0 = -0.9,
    E1 = 1.95,
    hind = legs[0],
    bent = [0, 0],
    bend = (L, e, k) => {
      // from the first joint to the paw's, with the second turned by e and the third by k
      const c = cos(k),
        s = sin(k),
        y = L.K[0] + L.M[0] * c - L.M[1] * s,
        z = L.K[1] + L.M[0] * s + L.M[1] * c,
        C = cos(e),
        S = sin(e);
      bent[0] = L.U[0] + y * C - z * S;
      bent[1] = L.U[1] + y * S + z * C;
      return hypot(bent[0], bent[1]);
    },
    LUT = Array.from({ length: LN + 1 }, (_, i) => {
      const e = mix(E0, E1, i / LN);
      return bend(hind, e, e * HK);
    }),
    far = max(...LUT),
    knee = (d) => {
      let i = LUT.indexOf(far);
      if (d >= LUT[i]) return mix(E0, E1, i / LN);
      while (i < LN - 1 && LUT[i + 1] > d) i++;
      return mix(E0, E1, (i + clamp((LUT[i] - d) / (LUT[i] - LUT[i + 1]))) / LN);
    };
  const O = {
    v: 0, // metres a second, as he really goes
    w: 0,
    trot: 0,
    run: 0,
    amp: 0,
    y: 0,
    x: 0,
    pitch: 0,
    roll: 0,
    nod: 0,
    late: 0, // his weight, a moment later: for tail and ears
    lag: 0,
    landed: 0, // counts the paws that come down
    legs,
  };
  let bx = 0,
    bz = 0,
    ba = 0,
    fresh = true,
    ph = 0,
    vx = 0,
    vz = 0,
    ve = 0,
    slowV = 0,
    sp = 0,
    spv = 0,
    idle = 9,
    since = 9,
    floorAt = () => 0;
  const home = (L) => {
    const s = sin(ba),
      c = cos(ba);
    L.x = bx + L.s * L.hx * c + L.hz * s;
    L.z = bz - L.s * L.hx * s + L.hz * c;
    L.y = floorAt(L.x);
    L.down = true;
    L.q = L.th = L.len = 0;
    L.a = ba;
    L.fast = false;
  };
  const lift = (L, fast) => {
    L.down = false;
    L.fast = fast;
    L.q = 0;
    L.x0 = L.x;
    L.y0 = L.y;
    L.z0 = L.z;
    L.th0 = L.th;
    L.a0 = L.a;
  };
  O.replant = () => (fresh = true);
  // the world around him was exchanged for the same one elsewhere: around p, turned, becomes around q
  O.carry = (px, pz, qx, qz, a = 0, dy = 0) => {
    const c = cos(a),
      s = sin(a),
      go = (o, x, z) => {
        const X = o[x] - px,
          Z = o[z] - pz;
        o[x] = qx + X * c + Z * s;
        o[z] = qz + Z * c - X * s;
      },
      b = { x: bx, z: bz },
      v = { x: px + vx, z: pz + vz };
    go(b, 'x', 'z');
    go(v, 'x', 'z');
    bx = b.x;
    bz = b.z;
    vx = v.x - qx;
    vz = v.z - qz;
    ba += a;
    for (const L of legs) {
      go(L, 'x', 'z');
      go(L, 'x0', 'z0');
      L.a += a;
      L.a0 += a;
      L.y += dy;
      L.y0 += dy;
    }
  };
  // where every paw is, after he has moved to root.position and turned to a
  O.move = (dt, a, ground, air = 0, board) => {
    floorAt = ground || floorAt;
    const x = root.position.x,
      z = root.position.z,
      dx = x - bx,
      dz = z - bz,
      da = turn(a - ba),
      dist = hypot(dx, dz);
    bx = x;
    bz = z;
    ba = a;
    if (fresh || dist > 0.6 || abs(da) > 1.3) {
      fresh = false;
      legs.forEach(home);
      vx = vz = ve = slowV = O.w = O.v = O.amp = spv = sp = O.late = 0;
      idle = 9;
      return;
    }
    if (dt <= 0) {
      if (dist + abs(da) > 1e-6) (O.carry(x - dx, z - dz, x, z, da), ((bx = x), (bz = z), (ba = a)));
      return;
    }
    const s = sin(a),
      c = cos(a),
      e = 1 - exp(-dt * 22);
    vx = mix(vx, dx / dt, e);
    vz = mix(vz, dz / dt, e);
    O.w = mix(O.w, clamp(da / dt, -12, 12), e);
    const v = (O.v = hypot(vx, vz)),
      w = O.w,
      go = dist + abs(da) * 0.35; // turning on the spot is walking too
    ve = max(v, 0.35 * abs(w));
    const moving = ve > 0.12;
    O.trot = mix(O.trot, smooth(1.25, 1.55, ve), 1 - exp(-dt * 14));
    O.run = mix(O.run, smooth(2.75, 3.15, v), 1 - exp(-dt * 10));
    O.amp = mix(O.amp, smooth(0.1, 0.8, ve), 1 - exp(-dt * 11));
    const f = rate(ve),
      stride = max(0.2, ve / f),
      duty = clamp(REACH / stride, 0.24, 0.66);
    if (moving) {
      if (idle > 0.12) ph = duty - 0.02; // the first step comes at once
      idle = 0;
    } else idle += dt;
    since += dt;
    const dph = min(0.45, go / stride);
    ph = (ph + dph) % 1;
    const ux = v > 0.05 ? vx / v : 0,
      uz = v > 0.05 ? vz / v : 0;
    let airborne = 0;
    for (const L of legs) if (!L.down) airborne++;
    let worst = null,
      bad = 0.028;
    for (const L of legs) {
      const i = L.i,
        off = mix(mix(WALK[i], TROT[i], O.trot), RUN[i], O.run),
        p = (ph - off + 2) % 1,
        wide = L.hx - 0.014 * O.amp - 0.01 * O.run;
      // from where it should be, in his own directions
      const rx = L.x - bx,
        rz = L.z - bz,
        ex = rx * c - rz * s - L.s * wide,
        ez = rx * s + rz * c - L.hz,
        err = hypot(ex, ez);
      if (p < duty) L.done = false;
      if (L.down) {
        if (moving && p > duty && p < 0.9 && !L.done) {
          lift(L, false);
          L.done = true;
        } else if (err > 0.215 || abs(ex) > 0.13 || abs(turn(L.a - a)) > 0.62 || L.len > 1.004) {
          lift(L, true);
          L.done = p > duty;
        } else if (!moving && idle > 0.05 && err > bad) {
          bad = err;
          worst = L;
        }
      }
      if (!L.down) {
        const left = 1 - L.q,
          rem = p < duty ? 0.02 : 1 - p,
          slow = L.fast ? 0.12 : 0.26,
          a1 = L.fast || !moving ? 0 : (left * dph) / max(rem + dph, 0.02),
          q = (L.q = min(1, L.q + clamp(max(a1, dt / slow), 0, dt / 0.07))),
          // when it lands, he will be there
          T = min(L.fast || !moving ? (1 - q) * slow : (rem * stride) / max(ve, 0.1), (1 - q) * slow * 1.2),
          half = (0.5 * duty) / f,
          lead = min(v * half, REACH * 0.5) - 0.02 * O.trot + (L.f ? -0.028 - 0.005 * O.run : 0.03 * O.run),
          wa = clamp(w * (T + half * 0.7), -0.7, 0.7),
          wb = clamp(w * (T + half) * 0.5, -0.5, 0.5),
          cs = cos(wb),
          sn = sin(wb),
          dirx = ux * cs + uz * sn,
          dirz = uz * cs - ux * sn,
          run = v * T + max(0, lead) * smooth(0.05, 0.4, v),
          S = sin(a + wa),
          C = cos(a + wa),
          tx0 = bx + dirx * run + L.s * wide * C + L.hz * S,
          tx = board ? board(tx0, 0.02 + 0.04 * abs(S)) : tx0, // all of the paw on one board of the stairs
          tz = bz + dirz * run - L.s * wide * S + L.hz * C,
          ty = floorAt(tx),
          k = q * q * (3 - 2 * q);
        const up = ty - L.y0,
          high = mix(mix(0.035, 0.05, O.trot), L.f ? 0.075 : 0.06, O.run) * (0.55 + 0.45 * O.amp);
        L.x = mix(L.x0, tx, k);
        L.z = mix(L.z0, tz, k);
        L.y =
          L.y0 + up * (up > 0 ? smooth(0, 0.8, q) : smooth(0, 0.9, q)) + high * 6.75 * q * (1 - q) * (1 - q);
        L.a = L.a0 + turn(a + wa - L.a0) * k;
        L.th =
          L.th0 * (1 - smooth(0, 0.35, q)) +
          (L.f ? 0.95 : 0.75) *
            (up < -0.08 ? 0.4 : 1) *
            (0.5 + 0.5 * O.amp) *
            smooth(0, 0.3, q) *
            (1 - smooth(0.38, 0.8, q)) -
          0.16 * smooth(0.6, 0.85, q) * (1 - smooth(0.88, 1, q));
        if (q >= 1) {
          L.down = true;
          L.y = ty;
          L.th = 0;
          if (since > 0.05 && (L.f || O.run > 0.5) && O.amp > 0.2) {
            O.landed++;
            since = 0;
          }
        }
      } else {
        // the heel comes up when the paw is left behind
        const back = moving
          ? smooth(0.03, 0.19, -(ez * (ux * s + uz * c) + ex * (ux * c - uz * s))) * 0.6
          : 0;
        L.th = mix(L.th, back, 1 - exp(-dt * 40));
      }
    }
    // he stands again: small steps until no leg is left behind
    if (worst && (airborne === 0 || (airborne === 1 && bad > 0.1))) lift(worst, false);
    if (air > 0.5) legs.forEach(home);

    // his weight
    const A = O.amp,
      wk = (1 - O.trot) * A,
      tr = O.trot * (1 - O.run) * A,
      ru = O.run * A,
      h = ph * TAU;
    // lowest when the paws under him carry most
    O.y =
      -(0.01 * wk + 0.016 * tr + 0.026 * ru) -
      cos(2 * h - duty * TAU) * (0.004 * wk + 0.0095 * tr) -
      cos(h - 0.62 * TAU) * 0.016 * ru;
    O.x = -sin(h - duty * PI) * 0.007 * wk;
    const ahead = vx * s + vz * c;
    slowV = mix(slowV, ahead, 1 - exp(-dt * 6));
    // getting faster lifts the chest, stopping dips it
    for (let k = 0; k < 3; k++) {
      spv += ((-(ahead - slowV) * 0.05 - sp) * 190 - spv * 17) * (dt / 3);
      sp += spv * (dt / 3);
    }
    sp = clamp(sp, -0.09, 0.09);
    O.pitch = sp + cos(h - 0.6 * TAU) * 0.075 * ru + sin(2 * h) * 0.008 * tr;
    O.roll = -sin(h - duty * PI) * 0.012 * (wk + tr) - clamp(v * w * 0.011, -0.09, 0.09);
    O.nod = cos(2 * h - (0.5 + duty) * TAU) * (0.035 * wk + 0.014 * tr) - O.pitch * 0.55;
    O.late = mix(O.late, O.y + O.pitch * 0.2, 1 - exp(-dt * 9));
    O.lag = mix(O.lag, clamp(w * 0.09, -0.5, 0.5), 1 - exp(-dt * 6));
    // hips and shoulders go with their legs, the back bends into a turn, and folds and stretches in a run
    const N = rig.N,
      bendY = clamp(w * 0.035, -0.17, 0.17),
      fold = cos(h - 0.92 * TAU) * ru,
      hipY = cos(h) * (0.07 * wk + 0.045 * tr),
      shY = cos(h - mix(0.25, 0.5, O.trot) * TAU) * (0.055 * wk + 0.04 * tr),
      hipZ = sin(h - duty * PI) * (0.045 * wk + 0.02 * tr),
      shZ = sin(h - mix(0.25, 0.5, O.trot) * TAU - duty * PI) * (0.035 * wk + 0.018 * tr);
    N.chest.rotation.set(fold * 0.1, bendY - shY, shZ);
    N.loin.rotation.set(-fold * 0.13, -bendY * 0.6 - hipY * 0.5, hipZ * 0.4);
    N.rump.rotation.set(-fold * 0.17, -bendY * 0.6 - hipY * 0.5, hipZ * 0.6);
  };

  const inv = [new THREE.Matrix4(), new THREE.Matrix4()],
    turned = [new THREE.Quaternion(), new THREE.Quaternion()],
    Q = new THREE.Quaternion(),
    Q1 = new THREE.Quaternion(),
    UP = new THREE.Vector3(0, 1, 0),
    SIDE = new THREE.Vector3(1, 0, 0),
    AHEAD = new THREE.Vector3(0, 0, 1),
    chain = [B.body, B.chest, B.loin, B.rump];
  // where the joint of the paw has to be, seen from the leg's first joint
  const want = (L, th) => {
    const s = sin(L.a),
      c = cos(L.a),
      y = L.jy,
      z = L.jz - L.toe,
      ty = y * cos(th) - z * sin(th),
      tz = L.toe - L.hz + y * sin(th) + z * cos(th);
    P.set(L.x + s * tz, L.y + ty, L.z + c * tz).applyMatrix4(inv[L.f ? 0 : 1]);
    return P.sub(L.u.position).length();
  };
  // now bend the legs to the paws. air 0..1: his feet have left the ground
  O.plant = (air = 0) => {
    root.updateWorldMatrix(true, false);
    for (const b of chain) {
      b.updateMatrix();
      b.matrixWorld.multiplyMatrices(b.parent.matrixWorld, b.matrix);
    }
    inv[0].copy(B.chest.matrixWorld).invert();
    inv[1].copy(B.rump.matrixWorld).invert();
    turned[0].copy(root.quaternion).multiply(B.body.quaternion);
    turned[1].copy(turned[0]).multiply(B.loin.quaternion).multiply(B.rump.quaternion);
    turned[0].multiply(B.chest.quaternion);
    const s = sin(ba),
      c = cos(ba);
    for (const L of legs) {
      const ez = (L.x - bx) * s + (L.z - bz) * c - L.hz,
        fold = L.down ? 0 : sin(PI * min(1, L.q * 1.3)) * (0.35 + 0.65 * O.amp),
        kf = fold * (0.6 + 0.3 * O.run);
      // the shoulder blade glides over the ribs
      L.u.position.copy(L.rest);
      if (L.f) {
        L.u.position.z += clamp(ez * 0.26, -0.038, 0.045) * (1 - air);
        L.u.position.y += fold * 0.008;
      }
      const top = L.f ? bend(L, elbow(L, 9, kf), kf) * 0.998 : far * 0.985;
      let th = L.th,
        d = want(L, th);
      if (d > top) {
        // too far behind: he goes up on his toes
        let a = th,
          b = th + 1;
        for (let i = 0; i < 8; i++) {
          const m = (a + b) / 2;
          if (want(L, m) > top) a = m;
          else b = m;
        }
        d = want(L, (th = b));
      }
      L.len = d / top;
      d = clamp(d, 0.09, top);
      let e, k;
      if (L.f) {
        k = kf;
        e = elbow(L, d, k);
      } else {
        e = knee(d);
        k = e * HK;
      }
      bend(L, e, k);
      // swung forward or back in its own plane, and the plane leans out to the paw
      const h = hypot(P.x, P.y),
        side = atan2(P.x, -P.y),
        r = turn(atan2(P.z, -h) - atan2(bent[1], bent[0])),
        q = 1 - air;
      L.u.quaternion
        .setFromAxisAngle(AHEAD, side * q)
        .multiply(Q1.setFromAxisAngle(SIDE, mix(L.f ? -0.55 : 0.5, r, q)));
      L.e.rotation.set(mix(L.f ? -0.55 : 0.1, e, q), 0, 0);
      L.k.rotation.set(mix(L.f ? 0.35 : -0.25, k, q), 0, 0);
      if (air > 0.5) L.p.rotation.set(0.6 * air, 0, 0);
      else {
        // the paw lies flat on the floor and points where it was put, whatever the leg above it does
        Q.copy(L.f ? turned[0] : turned[1])
          .multiply(L.u.quaternion)
          .multiply(L.e.quaternion)
          .multiply(L.k.quaternion)
          .invert();
        L.p.quaternion.copy(Q.multiply(Q1.setFromAxisAngle(UP, L.a)).multiply(Q1.setFromAxisAngle(SIDE, th)));
      }
    }
  };
  // the elbow for a foreleg of length d whose wrist is folded by k
  function elbow(L, d, k) {
    const ck = cos(k),
      sk = sin(k),
      y = L.K[0] + L.M[0] * ck - L.M[1] * sk,
      z = L.K[1] + L.M[0] * sk + L.M[1] * ck,
      u = hypot(L.U[0], L.U[1]),
      f = sqrt(y * y + z * z),
      r0 = atan2(z, y) - atan2(L.U[1], L.U[0]);
    return -acos(clamp((d * d - u * u - f * f) / (2 * u * f), -1, 1)) - turn(r0);
  }
  return O;
}
