// The road home: he does not come at them. His pieces do. Two hands on their fingers, two legs that run by themselves and his head,
// rolling, wrapped in its own hair so that there is never a face. And the neck he has left while the head is off.
import * as THREE from 'three';
import { makePerson } from './real.js';
import { mix, smooth, clamp } from './sdf.js';
const { sin, cos, abs, max, min, atan2, hypot, random, PI } = Math,
  V = (...a) => new THREE.Vector3(...a),
  mat = (color, roughness) => new THREE.MeshStandardMaterial({ color, roughness, side: 2 });

// blotches, veins and dirt, painted once: what keeps a plain shape from looking like a toy
function blotch(base, spots) {
  const c = document.createElement('canvas'),
    x = c.getContext('2d');
  c.width = c.height = 256;
  x.fillStyle = base;
  x.fillRect(0, 0, 256, 256);
  let r = 5;
  const R = () => (r = (r * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 1400; i++) {
    x.fillStyle = x.strokeStyle = spots[(R() * spots.length) | 0];
    x.globalAlpha = 0.12 + R() * 0.3;
    x.beginPath();
    let px = R() * 256,
      py = R() * 256;
    if (i % 9) x.ellipse(px, py, 1 + R() ** 3 * 16, 1 + R() ** 3 * 26, R() * 3, 0, 7);
    else {
      x.moveTo(px, py);
      for (let k = 0; k < 6; k++) x.lineTo((px += R() * 16 - 8), (py += R() * 22));
      x.stroke();
    }
    x.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

let hide = null; // the skin of a torn end
// torn flesh round a broken bone, standing along +y from 0: r wide, len high
export function stump(r, len) {
  const g = new THREE.Group(),
    add = (geo, m, y) => {
      const o = new THREE.Mesh(geo, m);
      o.position.y = y;
      g.add(o);
      return o;
    },
    meat = mat(0x3c0507, 0.2),
    skinM = mat(0x8a857c, 0.38),
    tube = new THREE.CylinderGeometry(r * 0.82, r, len, 22, 3, true),
    P = tube.attributes.position;
  for (let i = 0; i < P.count; i++)
    if (P.getY(i) > len * 0.4) {
      const a = atan2(P.getZ(i), P.getX(i));
      P.setY(i, P.getY(i) + len * (0.14 * sin(a * 7) + 0.12 * sin(a * 3 + 1)));
    }
  skinM.map = hide ||= blotch('#4d463b', ['#1d1612', '#3a2430', '#5a0d0d', '#6d6655']);
  add(tube, skinM, len / 2);
  add(new THREE.SphereGeometry(r * 0.83, 18, 8), meat, len * 0.84).scale.y = 0.34;
  add(
    new THREE.CylinderGeometry(r * 0.17, r * 0.25, len * 0.6, 8),
    mat(0x8d7c5a, 0.4),
    len * 1.08,
  ).rotation.z = 0.25;
  for (let i = 0; i < 7; i++) {
    const a = i * 2.4,
      o = add(new THREE.ConeGeometry(r * 0.13, len * (0.4 + (i % 3) * 0.25), 4), meat, len * 1.02);
    o.position.x = cos(a) * r * 0.62;
    o.position.z = sin(a) * r * 0.62;
    o.rotation.set(sin(a) * 0.5, 0, -cos(a) * 0.5);
  }
  return g;
}

export function makeParts(scene, X0) {
  const root = new THREE.Group();
  root.visible = false;
  scene.add(root);
  const piece = () => {
    const out = new THREE.Group(),
      g = new THREE.Group();
    g.scale.setScalar(1.25);
    out.add(g);
    root.add(out);
    return { out, g };
  };
  const shoe = makePerson({ hair: 'hood', size: 1.1 });
  // the sole is cut from his boot; the rest is what was under the dhoti, and rags of the dhoti still round the thigh
  // dead skin: grey, wet, nothing pink left in it
  const flesh = mat(0x9c988c, 0.55),
    rag = mat(0x8c8476, 0.95),
    leather = mat(0x1c140d, 0.45),
    lathe = (g, m, len, radii) => {
      const o = new THREE.Mesh(
        new THREE.LatheGeometry(
          radii.map((r, i) => new THREE.Vector2(r, -len + (i / (radii.length - 1)) * len)),
          14,
        ),
        m,
      );
      g.add(o);
      return o;
    };
  flesh.map = blotch('#77705f', ['#2c2a30', '#4a3b46', '#1d140d', '#8d8a78', '#3a0a0a']);
  rag.map = blotch('#6d6352', ['#2a2118', '#1a130c', '#8b8270', '#3d0606', '#42382a']);
  // a hand that walks on its own fingertips. Every finger is three bones, stepped one after another, and a
  // tip that is down stays where it was put on the road until it is lifted again
  const UP = V(0, 1, 0),
    P0 = V(),
    P1 = V(),
    P2 = V(),
    P3 = V(),
    E = V(),
    N = V(),
    S = V(),
    O = new THREE.Matrix4(),
    R = new THREE.Quaternion(),
    bone = new THREE.CylinderGeometry(0.78, 1, 1, 9, 1, true).translate(0, 0.5, 0),
    ballG = new THREE.SphereGeometry(1, 10, 8),
    dead = mat(0xc2beb2, 0.62), // the same dead skin, pale enough to be seen walking
    horn = mat(0x1d1512, 0.25),
    many = (g, geo, m, n) => {
      const o = new THREE.InstancedMesh(geo, m, n);
      o.frustumCulled = false;
      g.add(o);
      return o;
    },
    // little, ring, middle, first, thumb: knuckle x z, where the tip stands x z, the three bones
    FINGERS = [
      [-0.09, 0.05, -0.23, 0.27, 0.17, 0.13, 0.095],
      [-0.035, 0.08, -0.09, 0.37, 0.2, 0.15, 0.105],
      [0.03, 0.09, 0.05, 0.4, 0.22, 0.16, 0.11],
      [0.09, 0.07, 0.19, 0.34, 0.2, 0.15, 0.1],
      [0.09, -0.07, 0.36, 0.05, 0.16, 0.13, 0.095],
    ];
  dead.map = flesh.map;
  const hand = (s, big) => {
    const p = piece(),
      mx = s ? -1 : 1, // the thumb is on the inner side
      wrist = new THREE.Group(),
      pos = [0, 0, 0, 0, 0].map(() => ({ x: 0, z: 0, fx: 0, fz: 0, down: true }));
    p.g.scale.setScalar(big);
    p.g.add(wrist);
    const palm = new THREE.Mesh(ballG, dead);
    palm.scale.set(0.125, 0.055, 0.13);
    wrist.add(palm);
    const arm = new THREE.Mesh(bone, dead);
    arm.position.set(0, 0, -0.07);
    arm.rotation.x = -1.05;
    arm.scale.set(0.074, 0.13, 0.058);
    wrist.add(arm);
    const end = stump(0.058, 0.055);
    end.position.set(0, 0.06, -0.17);
    end.rotation.x = -1.05;
    wrist.add(end);
    const bones = many(p.g, bone, dead, 20),
      knots = many(p.g, ballG, dead, 20),
      nails = many(p.g, ballG, horn, 5);
    const lay = (i, a, b, r) => {
      E.subVectors(b, a);
      const len = E.length();
      R.setFromUnitVectors(UP, E.divideScalar(len || 1));
      bones.setMatrixAt(i, O.compose(a, R, S.set(r, len, r)));
    };
    const knot = (i, at, r) => knots.setMatrixAt(i, O.compose(at, R.identity(), S.set(r, r, r)));
    let ph = 0;
    // x, z: where the path has it; a: heading; d: metres since the last frame
    p.go = (x, z, a, d, dt, t, first) => {
      const v = d / max(dt, 0.001),
        L = clamp(0.28 + v * 0.07, 0.3, 0.56), // metres for one round of the fingers
        still = v < 0.25,
        c = cos(a),
        n = sin(a),
        k = 1.25 * big;
      p.out.position.set(x, 0, z);
      p.out.rotation.y = a;
      if (first) ph = 0;
      else ph += max(d / L, dt * 0.9); // standing, they go on picking at the road
      const beat = ph * PI * 2;
      wrist.position.set(0, 0.2 + 0.022 * sin(beat * 2) + (still ? 0.006 * sin(t * 23) : 0), 0);
      wrist.rotation.set(0.1 * sin(beat * 2 + 1), 0, 0.14 * sin(beat));
      wrist.updateMatrix();
      for (let i = 0; i < 5; i++) {
        const [bx, bz, tx, tz, l1, l2, l3] = FINGERS[i],
          q = pos[i],
          u = (ph + i * 0.2) % 1, // half the round on the road, half in the air: two or three are always down
          down = u < 0.5,
          ahead = (still ? 0 : L * 0.2) / k,
          hx = mx * tx,
          hz = tz + ahead - 0.02,
          wx = x + (hx * c + hz * n) * k,
          wz = z + (-hx * n + hz * c) * k;
        if (first) ((q.x = wx), (q.z = wz));
        else if (down && !q.down) ((q.x = q.lx), (q.z = q.lz));
        else if (!down && q.down) ((q.fx = q.x), (q.fz = q.z));
        q.down = down;
        let X = q.x,
          Z = q.z,
          y = 0.016;
        if (!down) {
          const w = (u - 0.5) * 2,
            e = smooth(0, 1, w);
          X = mix(q.fx, wx, e);
          Z = mix(q.fz, wz, e);
          y += sin(w * PI) * (still ? 0.06 : 0.15);
        } else if (still) y += max(0, sin(t * 13 + i * 2.3) - 0.7) * 0.25; // a twitch
        q.lx = X;
        q.lz = Z;
        // the tip in the hand's own space
        const dx = (X - x) / k,
          dz = (Z - z) / k;
        P3.set(dx * c - dz * n, y, dx * n + dz * c);
        P0.set(mx * bx, -0.005, bz).applyMatrix4(wrist.matrix);
        // the last bone comes down steeply on its tip; the other two bend with the joint upward
        E.set(P3.x - P0.x, 0, P3.z - P0.z).normalize();
        P2.copy(P3).addScaledVector(E, -l3 * 0.34);
        P2.y += l3 * 0.94;
        E.subVectors(P2, P0);
        const far = E.length(),
          r = clamp(far, l1 - l2 + 0.01, l1 + l2 - 0.002),
          cs = (l1 * l1 + r * r - l2 * l2) / (2 * l1 * r);
        E.divideScalar(far);
        N.copy(UP).addScaledVector(E, -E.y).normalize();
        P1.copy(P0)
          .addScaledVector(E, l1 * cs)
          .addScaledVector(N, l1 * Math.sqrt(max(0, 1 - cs * cs)));
        E.subVectors(P2, P1).normalize();
        P2.copy(P1).addScaledVector(E, l2);
        E.subVectors(P3, P2).normalize();
        P3.copy(P2).addScaledVector(E, l3);
        const fat = i === 4 ? 1.2 : i === 0 ? 0.88 : 1,
          j = i * 4;
        N.set(mx * bx * 0.3, 0, -0.07).applyMatrix4(wrist.matrix); // the long bones in the back of the hand
        lay(j, N, P0, 0.046 * fat);
        lay(j + 1, P0, P1, 0.034 * fat);
        lay(j + 2, P1, P2, 0.028 * fat);
        lay(j + 3, P2, P3, 0.022 * fat);
        knot(j, P0, 0.039 * fat);
        knot(j + 1, P1, 0.0295 * fat);
        knot(j + 2, P2, 0.0235 * fat);
        knot(j + 3, P3, 0.017 * fat);
        // the nail, on the back of the last joint
        E.subVectors(P3, P2).normalize();
        N.set(E.x, 0, E.z).normalize();
        S.copy(P3)
          .addScaledVector(E, -0.022)
          .addScaledVector(N, 0.015 * fat);
        S.y += 0.007;
        R.setFromUnitVectors(UP, E);
        nails.setMatrixAt(i, O.compose(S, R, N.set(0.015 * fat, 0.034, 0.015 * fat)));
      }
      bones.instanceMatrix.needsUpdate =
        knots.instanceMatrix.needsUpdate =
        nails.instanceMatrix.needsUpdate =
          true;
    };
    return p;
  };
  // one hop: [when, hip, knee, foot against the road]; it leaves the ground at OFF
  const OFF = 0.42,
    HOP = [
      [0, -0.7, 0.15, -0.45],
      [0.08, -0.4, 0.95, 0],
      [0.18, -0.3, 0.6, 0],
      [0.34, -0.55, 1.55, 0.05],
      [0.45, 0.35, 0.25, 0.7],
      [0.72, -0.45, 0.85, 0.2],
      [1, -0.7, 0.15, -0.45],
    ];
  const leg = (s) => {
    const p = piece(),
      hip = new THREE.Group(),
      knee = new THREE.Group(),
      foot = new THREE.Group(),
      t = 'RL'[s],
      body = shoe.mesh.body,
      k = body.skeleton.bones.findIndex((b) => b.name === 'foot' + t),
      geo = body.geometry,
      J = geo.attributes.skinIndex,
      W = geo.attributes.skinWeight,
      I = geo.index.array,
      keep = [],
      has = (v) => [0, 1, 2, 3].some((e) => J.getComponent(v, e) === k && W.getComponent(v, e) > 0.4),
      boot = new THREE.BufferGeometry();
    for (let i = 0; i < I.length; i += 3)
      if (has(I[i]) && has(I[i + 1]) && has(I[i + 2])) keep.push(I[i], I[i + 1], I[i + 2]);
    boot.setAttribute('position', geo.attributes.position);
    boot.setAttribute('normal', geo.attributes.normal);
    boot.setIndex(keep);
    const b = new THREE.Mesh(boot, leather);
    b.position.set(s ? -0.12 : 0.12, -0.12, 0.06);
    b.frustumCulled = false;
    foot.add(b);
    lathe(foot, flesh, -0.14, [0.052, 0.042, 0.047]).position.y = -0.14;
    lathe(hip, flesh, 0.42, [0.05, 0.056, 0.07, 0.088, 0.095]);
    lathe(knee, flesh, 0.4, [0.042, 0.047, 0.068, 0.062, 0.046, 0.058]);
    // the rags: a torn sleeve of cloth, longer on one side than the other
    const cloth = lathe(hip, rag, 0.2, [0.138, 0.112, 0.096, 0.094]),
      P = cloth.geometry.attributes.position;
    for (let i = 0; i < P.count; i += 4) P.setY(i, P.getY(i) - 0.01 - 0.2 * abs(sin(i * 1.7 + s)) ** 2);
    cloth.geometry.computeVertexNormals();
    hip.add(stump(0.09, 0.1));
    knee.position.y = -0.42;
    foot.position.y = -0.38;
    hip.add(knee);
    knee.add(foot);
    p.g.add(hip);
    // it goes by hops: down on the heel, the knee gives, gathers, throws it, and straightens in the air
    let u = 0,
      n = 0,
      vx = 0,
      vz = 0,
      px = 0,
      pz = 0,
      fx = 0,
      fz = 0,
      wx = 0,
      wz = 0,
      face = 0;
    p.go = (x, z, a, d, dt, t, first) => {
      let land = false;
      if (first) {
        u = n = vx = vz = 0;
        px = fx = wx = x;
        pz = fz = wz = z;
        face = a;
      }
      const w = min(1, dt * 9),
        step = max(dt, 0.001);
      vx = mix(vx, (x - wx) / step, w);
      vz = mix(vz, (z - wz) / step, w);
      wx = x;
      wz = z;
      const v = hypot(vx, vz),
        T = clamp(0.62 - v * 0.05, 0.42, 0.62),
        trip = n % 4 === 2; // and sometimes it nearly goes over
      u += (dt / T) * (trip && u < OFF ? 0.6 : 1);
      if (u >= 1) {
        u -= 1;
        n++;
        fx = px;
        fz = pz;
        land = true;
      }
      const air = u > OFF,
        k = air ? (u - OFF) / (1 - OFF) : 0;
      if (air) {
        const left = (1 - u) * T,
          e = mix(k, smooth(0, 1, k), 0.5);
        px = mix(fx, x + vx * left, e);
        pz = mix(fz, z + vz * left, e);
        face += atan2(sin(a - face), cos(a - face)) * w;
      } else ((px = fx), (pz = fz));
      let i = 1;
      while (i < HOP.length - 1 && u > HOP[i][0]) i++;
      const A = HOP[i - 1],
        B = HOP[i],
        m = smooth(0, 1, (u - A[0]) / (B[0] - A[0])),
        give = n % 4 === 3 && !air ? max(0, 1 - u / OFF) : 0, // the stumble: the knee buckles
        h = mix(A[1], B[1], m) - 0.5 * give,
        g = mix(A[2], B[2], m) + 0.9 * give,
        pitch = mix(A[3], B[3], m),
        high = air ? sin(k * PI) * min(0.42, 0.1 + v * 0.1) : 0;
      hip.rotation.set(h, 0, (s ? 1 : -1) * (0.16 * give + 0.08 * sin(k * PI)));
      knee.rotation.x = g;
      foot.rotation.x = pitch - h - g; // pitch is against the road: heel first, then flat, then off the toe
      // the foot is what stands still: the rest of the leg moves over it
      p.g.position.set(
        0,
        0.13 + 1.25 * (0.42 * cos(h) + 0.38 * cos(h + g)) + 0.1 * abs(sin(pitch)) + high,
        1.25 * (0.42 * sin(h) + 0.38 * sin(h + g)),
      );
      // the rags lift behind it in the air and slap down when it lands
      const slap = air ? 0 : max(0, 1 - u / 0.2);
      cloth.rotation.x = air ? 0.55 * sin(k * PI) : -0.3 * slap * sin(u * 60);
      cloth.scale.set(1 + 0.3 * slap, 1 - 0.2 * high, 1 + 0.3 * slap);
      p.out.position.set(px, 0, pz);
      p.out.rotation.y = face + (s ? 0.6 : -0.6); // never square on: the crook of the knee shows
      return land;
    };
    return p;
  };
  // the head: a lump of dead skin that its own hair has grown round. One grey ear, and the torn neck
  const head = () => {
    const p = piece(),
      ball = new THREE.Group(),
      geo = new THREE.SphereGeometry(0.105, 28, 20),
      P = geo.attributes.position;
    for (let i = 0; i < P.count; i++) {
      const v = V().fromBufferAttribute(P, i);
      v.multiplyScalar(1 + 0.07 * sin(v.x * 70) * sin(v.y * 55 + 2) * sin(v.z * 64));
      P.setXYZ(i, v.x * 0.95, v.y * 1.16, v.z);
    }
    geo.computeVertexNormals();
    const skinM = mat(0x55524a, 0.35);
    ball.add(new THREE.Mesh(geo, skinM));
    const ear = new THREE.Mesh(new THREE.TorusGeometry(0.02, 0.009, 8, 16, 5), skinM);
    ear.position.set(0.112, -0.015, 0);
    ear.scale.y = 1.4;
    ear.rotation.y = PI / 2;
    ball.add(ear);
    const neck = stump(0.062, 0.085);
    neck.rotation.x = PI;
    neck.position.y = -0.085;
    ball.add(neck);
    // hair: from the crown down over every side, longest over where a face would be
    const H = [],
      I = [];
    let r = 7;
    const R = () => (r = (r * 16807) % 2147483647) / 2147483647;
    for (let n = 0; n < 650; n++) {
      const az = R() * PI * 2,
        front = max(0, cos(az)),
        end = 1.5 + R() * 0.8 + front * 0.75 - (abs(sin(az)) > 0.93 && sin(az) > 0 ? 0.7 : 0),
        w = 0.0018 + R() * 0.0032,
        lift = 1.02 + R() * 0.11,
        o = H.length / 3;
      for (let k = 0; k <= 8; k++) {
        const u = (k / 8) * end,
          a = az + sin(k * 1.3 + n) * 0.06,
          th = min(u, 2.55),
          hang = max(0, u - 2.55) * 0.12,
          out = lift + (n % 23 ? 0 : (k / 8) ** 2 * 0.45) + 0.03 * sin(k * 2.1 + n * 3), // and some stand away from it
          x = sin(th) * sin(a) * 0.105 * out,
          y = cos(th) * 0.123 * out - hang,
          z = sin(th) * cos(a) * 0.107 * out + hang * front * 0.5,
          t = w * (1 - k / 10);
        H.push(x - cos(a) * t, y, z + sin(a) * t, x + cos(a) * t, y, z - sin(a) * t);
        if (k < 8)
          I.push(o + 2 * k, o + 2 * k + 1, o + 2 * k + 2, o + 2 * k + 1, o + 2 * k + 3, o + 2 * k + 2);
      }
    }
    const hg = new THREE.BufferGeometry();
    hg.setAttribute('position', new THREE.Float32BufferAttribute(H, 3));
    hg.setIndex(I);
    hg.computeVertexNormals();
    const locks = new THREE.MeshBasicMaterial({ color: 0x040303, side: 2 });
    ball.add(new THREE.Mesh(hg, locks));
    ball.scale.setScalar(1.8);
    p.g.add(ball);
    // and what has come loose drags on the road behind it
    const T = [],
      J = [];
    for (let n = 0; n < 70; n++) {
      const x = (R() - 0.5) * 0.26,
        end = 0.25 + R() * 0.4,
        o = T.length / 3;
      for (let k = 0; k <= 5; k++) {
        const u = k / 5,
          at = x * (1 + u) + sin(u * 7 + n) * 0.025,
          y = max(-0.215, -0.02 - u * 0.45 + R() * 0.02),
          w = 0.004 * (1 - u * 0.8);
        T.push(at - w, y, -0.1 - u * end, at + w, y, -0.1 - u * end);
        if (k < 5)
          J.push(o + 2 * k, o + 2 * k + 1, o + 2 * k + 2, o + 2 * k + 1, o + 2 * k + 3, o + 2 * k + 2);
      }
    }
    const tail = new THREE.BufferGeometry();
    tail.setAttribute('position', new THREE.Float32BufferAttribute(T, 3));
    tail.setIndex(J);
    p.g.add(new THREE.Mesh(tail, locks));
    p.step = (ph) => {
      ball.rotation.set(ph, 0, 0.35 * sin(ph * 0.5));
      p.g.position.y = 0.23 + 0.045 * abs(sin(ph * 1.5));
    };
    return p;
  };
  // way: points [seconds, x from the lane, z from the dog at the start]. per: radians of gait for each metre
  const ALL = [
    { p: head(), per: 6.5, s: 'flesh_wet', g: 0.9, way: [[0, 0.4, -7], [2.4, 1.3, -3.2], [3.8, 1, -1.7], [5.2, 1, -1.7], [6.4, 1.7, -0.4], [9.4, -2.4, 3]] }, // prettier-ignore
    { p: hand(0, 1.3), per: 15, s: 'claw_wood', g: 1.5, way: [[0.5, -0.2, -9], [1.9, 1.5, -4], [2.6, 1.5, -4], [3.6, 0.3, -2.2], [4.2, 1.75, -0.1], [4.9, 3.4, 0.8], [6.8, 4.6, 3.5]] }, // prettier-ignore
    { p: leg(0), leg: true, per: 5, s: 'step_wetstone', g: 1.6, way: [[1.4, -0.8, -11], [3.6, 1.4, -5], [5.4, 0.8, -1.5], [7.6, 1.2, 6]] }, // prettier-ignore
    { p: hand(1, 1.25), per: 15, s: 'claw_wood', g: 1.5, way: [[2.6, 3.8, -7], [4, 0, -3.2], [4.9, 0, -3.2], [6, 1.5, -1.5], [7, 0.4, -0.3], [8.8, -2.4, 2.5]] }, // prettier-ignore
    { p: leg(1), leg: true, per: 5, s: 'step_wetstone', g: 1.6, way: [[2.3, 4, -12], [4.5, 1.7, -6], [5.8, 3.8, -2.4], [6.9, 1.4, -1.4], [8.4, 0.2, 6]] }, // prettier-ignore
  ];
  root.traverse((o) => {
    o.castShadow = false;
    o.receiveShadow = !!o.isMesh;
  });
  return {
    root,
    long: 9.4,
    all: ALL,
    // t: seconds since they set out; z0: where the dog stood then. Calls step(x, z, sound, loudness, first) for every footfall
    tick(t, dt, z0, dog, step) {
      root.visible = true;
      for (const q of ALL) {
        const W = q.way,
          last = W[W.length - 1];
        q.p.out.visible = t >= W[0][0] && t <= last[0];
        if (!q.p.out.visible) continue;
        let i = 1;
        while (i < W.length - 1 && t > W[i][0]) i++;
        const [t0, x0, a] = W[i - 1],
          [t1, x1, b] = W[i],
          k = clamp((t - t0) / (t1 - t0)),
          // it starts and stops like a thing that is not used to going
          e = mix(k, smooth(0, 1, k), 0.6) + 0.035 * sin(k * PI * 6),
          x = X0 + mix(x0, x1, e),
          z = z0 + mix(a, b, e),
          first = q.ph === undefined,
          d = first ? 0 : hypot(x - q.x, z - q.z);
        if (first) q.ph = 0;
        if (d > 0.002) q.a = atan2(x - q.x, z - q.z);
        q.x = x;
        q.z = z;
        const was = (q.ph / PI) | 0;
        q.ph += d * q.per;
        let fall = first || ((q.ph / PI) | 0) !== was,
          at = q.p.out.position;
        if (q.p.go) {
          const land = q.p.go(x, z, q.a ?? 0, d, dt, t, first);
          if (q.leg) fall = first || land;
        } else {
          at.x = x;
          at.z = z;
          q.p.out.rotation.y = q.a ?? 0;
          q.p.step(q.ph + (d < 0.004 ? 0.22 * sin(t * 9 + i) : 0)); // stopped, it cannot keep still
        }
        if (!fall) continue;
        const near = hypot(at.x - dog.x, at.z - dog.z);
        step(at.x, at.z, q.s, q.g, first, near);
        if (q.leg && !first) step(at.x, at.z, 'flesh_wet', 0.35, false, near); // and the slap of it
      }
    },
    end() {
      root.visible = false;
      for (const q of ALL) q.ph = undefined;
    },
  };
}
