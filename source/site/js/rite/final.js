// Checkpoints 18 (two Hanas) and 19 (the knife). One of them is him; then he is dragged into the middle in flesh, and killed.
import * as THREE from 'three';
import { makeWoman, cloneBody, body, giveTo } from '../real.js';
import { ghostly, makeKnife } from '../people.js';
import { clamp, mix, smooth } from '../sdf.js';
import { RX } from './place.js';
import { makeHang, layDown } from '../limp.js';
// how long each spoken line stays (the words are in lines.js)
const SEC = {
  H85: 4.1,
  H86: 3.6,
  H87: 2.4,
  H88: 2.2,
  H110: 4.4,
  H111: 5,
  H112: 3.4,
  H113: 4.3,
  H114: 2.9,
  H115: 3.1,
  F11: 3,
  F12: 5.8,
  F13: 2.6,
  G22: 4.6,
  G23: 2.7,
  G24: 2.7,
  G25: 3,
  G26: 2.8,
  G27: 2.6,
};
const { sin, cos, atan2, hypot, PI, max, min, abs, floor, random, exp } = Math;
const wrap = (a) => ((((a + PI) % (2 * PI)) + 2 * PI) % (2 * PI)) - PI,
  far = (a, b) => hypot(a.x - b.x, a.z - b.z),
  V3 = () => new THREE.Vector3();

export function makeFinal(h, R, next) {
  const { X, st, D, C, man, H2, snd, shot, move, cut, wait, dogAt, show } = h,
    { place } = R,
    { scene, dog } = X,
    seats = place.statues;
  const pan = (q) => clamp(-sin(atan2(q.x - D.x, q.z - D.z) - C.yaw), -0.95, 0.95);
  const bone = (r, n) => r.getObjectByName(n),
    at3 = (o, v = V3()) => o.getWorldPosition(v);

  /* ---------- one small particle system: breath, sparks, embers, ash, the four lights ---------- */
  const N = 900,
    pg = new THREE.BufferGeometry(),
    pPos = new Float32Array(N * 3),
    pCol = new Float32Array(N * 4),
    pSz = new Float32Array(N * 2),
    pool = [...Array(N)].map(() => ({ t: 1, L: 0 }));
  pg.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  pg.setAttribute('col', new THREE.BufferAttribute(pCol, 4));
  pg.setAttribute('sz', new THREE.BufferAttribute(pSz, 2));
  const pPx = { value: 400 },
    pts = new THREE.Points(
      pg,
      new THREE.ShaderMaterial({
        uniforms: { uPx: pPx },
        transparent: true,
        depthWrite: false,
        blending: THREE.CustomBlending,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneMinusSrcAlphaFactor,
        // sz.y: 0 = light (adds), 1 = matter (covers)
        vertexShader:
          'attribute vec4 col;attribute vec2 sz;uniform float uPx;varying vec4 c;varying float k;void main(){c=col;k=sz.y;vec4 v=viewMatrix*vec4(position,1.);gl_Position=projectionMatrix*v;gl_PointSize=clamp(sz.x*uPx/max(.05,-v.z),0.,140.);c.a*=smoothstep(.35,1.4,-v.z);if(col.a<.003)gl_Position=vec4(9.);}',
        fragmentShader:
          'varying vec4 c;varying float k;void main(){float d=length(gl_PointCoord-.5)*2.;float a=k>.6?smoothstep(1.,.55,d):pow(max(0.,1.-d),2.);a*=c.a;gl_FragColor=vec4(c.rgb*a,a*k);}',
      }),
    );
  pts.frustumCulled = false;
  pts.layers.set(1);
  pts.renderOrder = 6;
  pts.visible = false;
  scene.add(pts);
  let pi = 0;
  const emit = (x, y, z, o) => {
    const p = pool[(pi = (pi + 1) % N)];
    p.x = x;
    p.y = y;
    p.z = z;
    p.vx = p.vy = p.vz = p.g = p.drag = p.grow = p.k = p.swirl = 0;
    p.s = 0.05;
    p.a = 1;
    p.c = [1, 1, 1];
    p.t = 0;
    p.L = 1;
    p.r = random() * 6.3;
    return Object.assign(p, o);
  };
  const particles = (dt) => {
    let live = false;
    for (let i = 0; i < N; i++) {
      const p = pool[i];
      if (p.t >= p.L) {
        pCol[i * 4 + 3] = 0;
        continue;
      }
      live = true;
      p.t += dt;
      const k = min(1, p.t / p.L),
        q = exp(-p.drag * dt);
      p.vx *= q;
      p.vy = p.vy * q - p.g * dt;
      p.vz *= q;
      if (p.swirl) {
        p.vx += cos(p.t * 3 + p.r) * p.swirl * dt;
        p.vz += sin(p.t * 2.6 + p.r) * p.swirl * dt;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      if (p.y < 0.02 && p.g > 0) {
        p.y = 0.02;
        p.vx = p.vz = p.vy = 0;
      }
      pPos.set([p.x, p.y, p.z], i * 3);
      const f = p.k > 0.6 ? smooth(1, 0.7, k) : smooth(0, 0.12, k) * (1 - k);
      pCol.set([...p.c, p.a * f], i * 4);
      pSz.set([p.s * (1 + p.grow * k), p.k], i * 2);
    }
    pts.visible = live;
    if (live) for (const n in pg.attributes) pg.attributes[n].needsUpdate = true;
    pPx.value = X.gfxH?.() || (innerHeight * 0.9) / (2 * Math.tan((X.cam.fov * PI) / 360));
  };
  // warm breath in the cold: only the living have it
  const puff = (v, a, k = 1) => {
    for (let i = 0; i < 7; i++)
      emit(v.x + sin(a) * 0.1, v.y, v.z + cos(a) * 0.1, {
        vx: sin(a) * (0.34 + random() * 0.25) + (random() - 0.5) * 0.12,
        vz: cos(a) * (0.34 + random() * 0.25) + (random() - 0.5) * 0.12,
        vy: random() * 0.09,
        drag: 1.5,
        s: 0.05 * k,
        grow: 6,
        L: 1.3 + random() * 0.7,
        a: 0.04,
        c: [0.62, 0.7, 0.82],
        k: 0.35,
      });
  };
  const sparks = (x, y, z, n = 26) => {
    for (let i = 0; i < n; i++)
      emit(x, y, z, {
        vx: (random() - 0.5) * 5,
        vy: random() * 3.4,
        vz: (random() - 0.5) * 5,
        g: 8,
        L: 0.3 + random() * 0.5,
        s: 0.035,
        c: [5, 2.6, 0.9],
      });
  };
  const glint = (q) => {
    const v = at3(blade).add(
      V3().set(0, 0.2, 0).applyQuaternion(blade.getWorldQuaternion(new THREE.Quaternion())),
    );
    emit(v.x, v.y, v.z, { L: 0.3, s: q || 0.5, c: [2.2, 2.6, 3.2] });
    emit(v.x, v.y, v.z, { L: 0.22, s: 0.14, c: [6, 6, 6] });
  };
  const blood = (v, n = 5, k = 1, size = 1) => {
    for (let i = 0; i < n; i++)
      emit(v.x, v.y, v.z, {
        vx: (random() - 0.5) * 1.6 * k,
        vy: random() * 1.2 * k,
        vz: (random() - 0.5) * 1.6 * k,
        g: 7,
        L: 1.6,
        s: (0.022 + random() * 0.018) * size,
        c: [0.09, 0.003, 0.005],
        k: 1,
      });
  };

  /* ---------- the light of the four, gathered over the stone ---------- */
  const cK = { value: [...Array(4)].map(() => new THREE.Vector4()) }; // cracks of ember in him: where, how much
  const lamp = {
    l: { position: V3().set(RX, 4.1, 0), distance: 15, intensity: 0, color: 0xffc890 },
    mat: { emissiveIntensity: 0 },
    I: 80,
    x: 9999,
    z: 0,
    on: 0,
    seed: 3,
    E: 1,
  };
  const heart = place.lamps.find((l) => abs(l.x - RX) < 0.5 && abs(l.z) < 0.5); // the clearing’s own fire in the middle
  place.lamps.push(lamp);
  const centre = (on, y = 4.1, c = 0xffc890) => {
    lamp.x = on > 0 ? RX : 9999;
    if (heart) heart.x = on > 0 ? 9999 : RX; // one light at a time over the stone
    lamp.on = on;
    lamp.l.position.set(RX, y, 0);
    lamp.l.color = c;
  };
  const four = (v) => seats.forEach((s, i) => place.light(i, v));
  const orb = (x, y, z, k = 1, c = [2.4, 1.5, 0.7]) => {
    emit(x, y, z, { L: 0.12, s: 0.75 * k, c, a: 0.5 });
    emit(x, y, z, { L: 0.1, s: 0.2 * k, c: [5, 4, 2.6] });
    if (random() < 0.5)
      emit(x, y, z, {
        vx: random() - 0.5,
        vy: random() - 0.5,
        vz: random() - 0.5,
        L: 0.8,
        s: 0.05,
        c: [3, 1.7, 0.7],
      });
  };
  /* ---------- mauli: the red thread of the four, pulled tight round his wrists, ankles, chest and throat ----------
     a flat band per strand, turned to the camera, never thinner than a pixel. aS: along the strand, length, across, seed */
  const mauli = (() => {
    const S = 26, // points from the stone to him
      W = 34, // points wound round him
      Q = 14,
      n = S + W,
      P = new Float32Array(Q * n * 6),
      aS = new Float32Array(Q * n * 8),
      ix = [];
    for (let q = 0; q < Q; q++)
      for (let i = 0; i < n; i++)
        for (let k = 0; k < 2; k++) {
          const o = (q * n + i) * 2 + k;
          aS.set([i < S ? i / (S - 1) : 1 + (i - S + 1) / W, 0, k * 2 - 1, q * 1.37], o * 4);
          if (i < n - 1 && k) ix.push(o - 1, o, o + 1, o, o + 2, o + 1);
        }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(P, 3));
    g.setAttribute('aS', new THREE.BufferAttribute(aS, 4));
    g.setIndex(ix);
    const m = new THREE.ShaderMaterial({
      side: 2,
      uniforms: { uT: { value: 0 }, uK: { value: 0 }, uH: { value: 0 } },
      vertexShader:
        'attribute vec4 aS;varying vec4 s;varying float d;void main(){s=aS;vec4 v=viewMatrix*vec4(position,1.);d=-v.z;gl_Position=projectionMatrix*v;}',
      // red cotton with a yellow twist; a spark of ember eats its way along it now and then
      fragmentShader: `varying vec4 s;varying float d;uniform float uT,uK,uH;float h(float x){return fract(sin(x*91.7)*4375.5);}float n(float x){float i=floor(x),f=fract(x);return mix(h(i),h(i+1.),f*f*(3.-2.*f));}
void main(){float l=s.y;if(n(l*3.+s.w*7.)>uK*1.3+.0)discard;
float tw=.5+.5*sin(l*260.+s.z*1.6),y=smoothstep(.62,.8,n(l*9.+s.w*31.))*.8,e=smoothstep(.8,.94,n(l*2.3-uT*1.7+s.w*11.))*(.35+.65*n(uT*13.+l*5.+s.w))*uH;
float lit=(.5+.5*exp(-min(s.x,1.)*3.5)+.45*smoothstep(.7,1.,s.x))*(1.-.45*s.z*s.z)*mix(.62+.5*tw,.9,smoothstep(1.5,4.,d));
vec3 c=mix(vec3(.30,.012,.010),vec3(.30,.13,.02),y)*lit;gl_FragColor=vec4(c+vec3(.42,.075,.01)*e,1.);}`,
    });
    const o = new THREE.Mesh(g, m);
    o.frustumCulled = false;
    o.layers.set(1);
    o.visible = false;
    scene.add(o);
    const A = V3(),
      B = V3(),
      p = V3(),
      p0 = V3(),
      T = V3(),
      w = V3(),
      ax = V3(),
      e1 = V3(),
      e2 = V3(),
      mid = V3(),
      q4 = new THREE.Quaternion();
    // which bone, where on it (its own space), how wide, how many turns, from which stone
    const arm = (i) => [man.arms[i].k, man.arms[i].h],
      leg = (i) => [man.legs[i].k, man.legs[i].f];
    const BIND = [
      [0, () => arm(1), 0.93, 0.039, 4, 1.72],
      [0, () => arm(1), 0.5, 0.049, 2.4, 1.5],
      [0, () => [man.arms[1].u, man.arms[1].k], 0.6, 0.066, 1.6, 1.34],
      [1, () => arm(0), 0.93, 0.039, 4, 1.72],
      [1, () => arm(0), 0.55, 0.049, 2.4, 1.5],
      [1, () => [man.arms[0].u, man.arms[0].k], 0.6, 0.066, 1.6, 1.34],
      [2, () => leg(0), 0.72, 0.066, 3, 0.95],
      [2, () => leg(0), 0.3, 0.115, 2, 1.2],
      [3, () => leg(1), 0.72, 0.066, 3, 0.95],
      [3, () => leg(1), 0.3, 0.115, 2, 1.2],
      [0, null, 1.3, 0.285, 1.25, 1.62, 0.215],
      [1, null, 1.17, 0.3, 1.25, 1.62, 0.22],
      [2, null, 1.06, 0.3, 1.2, 1.3, 0.225],
      [3, null, 1.235, 0.29, 1.2, 1.3, 0.22],
    ];
    const spots = []; // where they cut in: smoke rises there
    return {
      m,
      spots,
      // k: how much of it is there. heat: how much ember runs in it. pull: how hard it shakes
      set(k, heat = 0.6, pull = 1) {
        o.visible = k > 0.01;
        if (!o.visible) return;
        m.uniforms.uK.value = k;
        m.uniforms.uH.value = heat;
        m.uniforms.uT.value = h.T % 500;
        man.root.updateMatrixWorld(true);
        const cam = X.cam,
          px = Math.tan((cam.fov * PI) / 360) / (innerHeight * 0.5);
        cam.updateMatrixWorld();
        BIND.forEach(([seat, limb, along, r, turns, y, rz], q) => {
          const s = seats[seat];
          A.set(s.x + sin(q * 2.4) * 0.16, y, s.z + cos(q * 3.1) * 0.16);
          let ry = r;
          if (limb) {
            const [u, v] = limb();
            u.getWorldPosition(mid);
            v.getWorldPosition(p);
            ax.copy(p).sub(mid);
            mid.addScaledVector(ax, along);
            ax.normalize();
          } else {
            man.body.localToWorld(mid.set(0, along, -0.015));
            man.body.getWorldQuaternion(q4);
            ax.set(0.1 * sin(q * 5), 1, 0.12 * cos(q * 3))
              .normalize()
              .applyQuaternion(q4);
            ry = rz;
          }
          // two directions across the limb; the first one looks to the stone
          e1.copy(A).sub(mid);
          e1.addScaledVector(ax, -e1.dot(ax)).normalize();
          if (!limb) e1.set(1, 0, 0).applyQuaternion(q4);
          e2.crossVectors(ax, e1).normalize();
          const a0 = limb ? PI / 2 : atan2(T.copy(A).sub(mid).dot(e2), T.dot(e1)) + 1.1,
            on = (a, up) =>
              p
                .copy(mid)
                .addScaledVector(e1, cos(a) * r)
                .addScaledVector(e2, sin(a) * ry)
                .addScaledVector(ax, up);
          B.copy(on(a0, 0));
          spots[q] = (spots[q] || V3()).copy(B);
          const len = A.distanceTo(B),
            j = pull * (0.006 + 0.006 * sin(h.T * 3 + q * 2)),
            sag = 0.05 + 0.03 * sin(q * 9);
          let L = 0;
          for (let i = 0; i < n; i++) {
            const t = i / (S - 1);
            if (i < S) {
              p.copy(A).lerp(B, t);
              p.y += -4 * t * (1 - t) * sag * (1 - 0.6 * pull) + sin(t * PI * 3) * sin(h.T * 61 + q) * j;
              p.x += sin(t * PI * 2) * cos(h.T * 53 + q * 3) * j;
            } else {
              const c = (i - S + 1) / W;
              on(a0 + c * turns * 2 * PI, (limb ? 0.013 : 0.02) * turns * c + 0.006 * sin(c * 23 + q));
            }
            if (i) L += p.distanceTo(p0);
            else {
              T.copy(B).sub(A);
              p0.copy(p);
            }
            if (i) T.copy(p).sub(p0);
            p0.copy(p);
            w.copy(cam.position).sub(p);
            const dist = w.length(),
              wd = max(0.0024 * min(1, dist / 1.5), dist * px * 0.7);
            w.cross(T).normalize();
            for (let e = 0; e < 2; e++) {
              const v = (q * n + i) * 2 + e,
                z = e ? wd : -wd;
              P[v * 3] = p.x + w.x * z;
              P[v * 3 + 1] = p.y + w.y * z;
              P[v * 3 + 2] = p.z + w.z * z;
              aS[v * 4 + 1] = L;
            }
          }
          // cloth and skin smoulder where it cuts
          if (random() < h.dt * 5 * k * heat)
            emit(B.x, B.y, B.z, {
              vx: (random() - 0.5) * 0.15,
              vy: 0.25 + random() * 0.3,
              vz: (random() - 0.5) * 0.15,
              swirl: 0.7,
              s: 0.07,
              grow: 5,
              L: 1.6 + random(),
              a: 0.11,
              c: [0.11, 0.1, 0.1],
              k: 0.55,
            });
          if (random() < h.dt * 0.9 * k * heat)
            emit(B.x, B.y, B.z, { vx: random() - 0.5, vy: 0.4 * random(), vz: random() - 0.5, g: 3, L: 0.7, s: 0.016, c: [1.6, 0.4, 0.08] }); // prettier-ignore
        });
        g.attributes.position.needsUpdate = g.attributes.aS.needsUpdate = true;
        // and the cracks in him glow where the four hold him
        [0, 3, 6, 10].forEach((q, i) => cK.value[i].set(spots[q].x, spots[q].y, spots[q].z, k * heat));
      },
      off() {
        o.visible = false;
        cK.value.forEach((v) => (v.w = 0));
      },
    };
  })();

  /* ---------- the blade: in the jaws, in a hand, on the stone ---------- */
  const blade = makeKnife(true);
  blade.visible = false;
  scene.add(blade);
  const hold = (p, x, y, z, a, b, c) => {
    p.add(blade);
    blade.scale.setScalar(1);
    blade.position.set(x, y, z);
    blade.rotation.set(a, b, c);
    blade.visible = true;
  };
  // the handle sits between the teeth, behind the fangs; the steel stands out to the side, edge down
  const inJaws = () => {
    hold(dog.mouth, -0.062, -0.022, -0.018, 0, 0.12, PI / 2);
    D.tilt = 0.05;
  };
  const inHand = () => {
    const k = h.knife;
    k.parent.add(blade);
    blade.position.copy(k.position);
    blade.quaternion.copy(k.quaternion);
    blade.scale.copy(k.scale);
    blade.userData.hold = 'knife';
    blade.visible = true;
    k.visible = false;
  };
  const inFist = (hand, kind) => {
    hold(hand, 0, 0, 0, 0, 0, 0);
    giveTo(hand, blade, kind);
  };
  const inHers = () => inFist(H2.m.arms[1].h, 'thrust'); // the point leads the fist
  const onGround = (x, z, a) => hold(scene, x, 0.035, z, PI / 2, 0, a);
  // which of his hands holds the knife
  const armed = () => (man.arms[1].h === h.knife.parent || man.arms[1].h.getObjectById(h.knife.id) ? 1 : 0),
    side = (k) => (k ? 'L' : 'R');

  /* ---------- the false Hana ---------- */
  const F = Object.assign(Object.create(null), {
    m: makeWoman(),
    x: 0,
    z: 0,
    a: 0,
    v: 0,
    talk: 0,
    opt: {},
    on: false,
    hist: [],
  });
  scene.add(F.m.root);
  F.m.root.visible = false;
  F.m.root.traverse((o) => {
    if (o.isMesh) o.castShadow = false; // the dead throw no shadow
  });
  const fU = ghostly(F.m),
    fHead = bone(F.m.root, 'head'),
    fJaw = bone(F.m.root, 'jaw'),
    jaw0 = fJaw.position.clone(),
    seam = new THREE.Group();
  fHead.add(seam);
  // black thread, where her face is sewn on: laid on the real skin of the head
  {
    const mesh = F.m.mesh.head,
      root = F.m.root;
    root.position.set(0, 0, 0);
    root.updateMatrixWorld(true);
    const ray = new THREE.Raycaster(),
      thread = new THREE.MeshStandardMaterial({ color: 0x0a0506, roughness: 0.6 }),
      wound = new THREE.MeshStandardMaterial({ color: 0x4a0d10, roughness: 0.35 }),
      hw = at3(fHead),
      inv = fHead.matrixWorld.clone().invert(),
      g = new THREE.CapsuleGeometry(0.0011, 0.013, 3, 6),
      g2 = new THREE.CapsuleGeometry(0.0009, 0.009, 3, 6);
    // from the temple, down in front of the ear, under the jaw
    for (const s of [-1, 1])
      for (let i = 0; i < 15; i++) {
        const k = i / 14,
          b = 1.16 - k * k * 0.62, // angle round the head, 0 = nose
          y = 0.185 - k * 0.178,
          dir = V3().set(sin(b) * s, 0, cos(b)),
          o = V3()
            .set(0, hw.y + y, hw.z + 0.015)
            .addScaledVector(dir, 0.35);
        ray.set(o, dir.clone().negate());
        const hit = ray.intersectObject(mesh, false)[0];
        if (!hit) continue;
        const p = hit.point.clone().addScaledVector(dir, 0.0004).applyMatrix4(inv);
        for (const [geo, mat, r] of [
          [g, thread, 1.25 + sin(i * 7) * 0.3],
          [g2, wound, 0.12],
        ]) {
          const m = new THREE.Mesh(geo, mat);
          m.position.copy(p);
          m.rotation.set(0, b * s, r * s, 'YXZ');
          seam.add(m);
        }
      }
  }
  st.F18 = F;
  F.m.turned = 1;
  F.m.actor.still = true;
  F.animate = (dt, t) => {
    F.talk = max(0, F.talk - dt);
    F.m.animate(dt, F.m.actor.still ? 1.93 : t + 1.93, F.v, { talk: F.talk, ...F.opt });
    if (F.maw) {
      fJaw.position.y = jaw0.y - F.maw * 0.034;
      fJaw.position.z = jaw0.z - F.maw * 0.006;
    }
    if (F.neck) fHead.rotation.z += F.neck;
    F.m.root.position.set(F.x, -(F.opt.kneel ? 0.5 : 0), F.z);
    F.m.root.rotation.y = F.a;
  };

  /* ---------- shades: what waits between the trees ---------- */
  const shadeM = new THREE.MeshBasicMaterial({ color: 0x010203 }),
    shadeE = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 1.7, 2) });
  const shades = [...Array(8)].map((_, i) => {
    const r = cloneBody(man.root),
      drop = [],
      B = {};
    r.traverse((o) => {
      if (o.isBone) B[o.name] = o;
      else if (o.isSkinnedMesh) {
        o.material = shadeM;
        o.castShadow = false;
      } else if (o.isMesh) drop.push(o);
    });
    drop.forEach((o) => o.removeFromParent());
    for (const s of [-1, 1]) {
      const e = new THREE.Mesh(new THREE.SphereGeometry(0.0038, 6, 5), shadeE);
      e.position.set(s * 0.034, 0.145, 0.135);
      B.head.add(e);
    }
    r.visible = false;
    r.scale.multiplyScalar(0.94 + (i % 3) * 0.07);
    scene.add(r);
    return { r, B, x: 0, z: 0, a: 0, i, up: 0, q: i * 0.785 + 0.3, ph: random() * 6 };
  });
  const shadeAt = (s, x, z, up = 0, dt = 0) => {
    s.x = x;
    s.z = z;
    s.a = atan2(D.x - x, D.z - z);
    s.up = dt ? mix(s.up, up, min(1, dt * 3)) : up;
    s.r.visible = true;
    s.r.position.set(x, 0, z);
    s.r.rotation.y = s.a;
    const w = h.T * 0.8 + s.ph;
    s.B.body.rotation.x = 0.06 + s.up * 0.16;
    s.B.head.rotation.set(0.1 - s.up * 0.25, 0, 0.28 * sin(s.ph) + 0.03 * sin(w));
    for (const [n, k] of [
      ['R', -1],
      ['L', 1],
    ]) {
      s.B['arm' + n].rotation.set(-0.06 - s.up * (1.35 + k * 0.12), 0, k * 0.06);
      s.B['fore' + n].rotation.set(-0.2 - s.up * 0.25, 0, 0);
    }
  };
  const noShades = () => shades.forEach((s) => (s.r.visible = false));

  /* ---------- Genzo: extra poses on top of his walk, and the fire that starts in the wound ---------- */
  let after = null; // called when his walk has been laid out, before the picture
  const walkOf = man.animate;
  man.animate = function (dt, t) {
    walkOf.call(this, dt, t);
    after?.(dt, t);
  };
  const wU = { value: new THREE.Vector4(0, 0, 0, 0) };
  {
    const seen = new Set();
    man.root.traverse((o) => {
      const m = o.material;
      if (!o.isMesh || !m || seen.has(m) || m.colorWrite === false) return;
      seen.add(m);
      const old = m.onBeforeCompile,
        key = m.customProgramCacheKey;
      m.customProgramCacheKey = function () {
        return key.call(this) + 'burn';
      };
      m.onBeforeCompile = (s, r) => {
        old.call(m, s, r);
        if (!s.fragmentShader.includes('gn3(')) return;
        s.uniforms.uW = wU;
        s.uniforms.uCk = cK;
        s.uniforms.uCt = mauli.m.uniforms.uT;
        s.fragmentShader = s.fragmentShader
          .replace('uniform float uD;', 'uniform float uD;uniform vec4 uW,uCk[4];uniform float uCt;float bW;')
          .replace(
            '#include <clipping_planes_fragment>',
            '#include <clipping_planes_fragment>\nbW=distance(vG,uW.xyz)-uW.w+(gn3(vG*8.)-.5)*.3+(gn3(vG*31.)-.5)*.07;if(uW.w>0.&&bW<0.)discard;',
          )
          .replace(
            '#include <dithering_fragment>',
            '#include <dithering_fragment>\nif(uW.w>0.){gl_FragColor.rgb*=smoothstep(.02,.34,bW);gl_FragColor.rgb+=vec3(7.,1.9,.3)*smoothstep(.045,0.,bW)+vec3(1.1,.16,.02)*smoothstep(.16,0.,bW)*gn3(vG*40.);}\nfor(int i=0;i<4;i++)if(uCk[i].w>0.){float q=distance(vG,uCk[i].xyz),z=abs(gn3(vG*17.)+.35*gn3(vG*43.)-.67);gl_FragColor.rgb+=vec3(.42,.07,.008)*uCk[i].w*smoothstep(.045,.0,z)*smoothstep(.20,.03,q)*(.25+.75*gn3(vec3(uCt*9.,float(i)*5.,q*7.)));}',
          );
      };
      m.needsUpdate = true;
    });
  }
  // on all fours
  const crawl = (k) => {
    man.down = k; // haunt.js does the rest
    man.ahead = 0.5;
    man.watch = true;
    man.pose = {};
    return null;
  };
  const kneel = (k, f) => (dt, t) => {
    st.manY = -0.43 * k;
    man.legs.forEach((l, i) => {
      l.u.rotation.x = 0.06 * k;
      l.k.rotation.x = (1.48 + i * 0.06) * k;
      l.f.rotation.x = 0.4 * k;
    });
    f?.(dt, t);
  };
  // his mouth: thread that can break
  const threads = [...Array(9)].map(() => {
    const m = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.0016, 0.022, 3, 6),
      new THREE.MeshStandardMaterial({ color: 0x080506, roughness: 0.7 }),
    );
    m.visible = false;
    scene.add(m);
    return { m, v: V3(), t: 0 };
  });
  const snap = (i) => {
    const q = threads[i % 9],
      b = man.head.localToWorld(V3().set((i % 5) * 0.012 - 0.024, 0.035, 0.125));
    q.m.position.copy(b);
    q.m.visible = true;
    q.v.set(
      sin(man.a) * 0.7 + (random() - 0.5) * 0.9,
      0.7 + random() * 0.7,
      cos(man.a) * 0.7 + (random() - 0.5) * 0.9,
    );
    q.t = 1.4;
    blood(b, 4, 0.6, 0.3);
    snd.tear(1, 0.7 + i * 0.04);
  };

  /* ---------- Yuki, made of light ---------- */
  const Y = (() => {
    const r = body('shiba'),
      m = new THREE.MeshStandardMaterial({
        color: 0,
        roughness: 1,
        envMapIntensity: 0,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
    m.onBeforeCompile = (s) => {
      s.fragmentShader = s.fragmentShader.replace(
        '#include <opaque_fragment>',
        'float fr=pow(max(0.,1.-abs(dot(normalize(vViewPosition),normal))),1.6);outgoingLight=vec3(.55,.75,1.1)*(.035+fr*.6);\n#include <opaque_fragment>',
      );
    };
    r.root.traverse((o) => {
      if (o.isMesh) {
        o.material = m;
        o.castShadow = o.receiveShadow = false;
        o.layers.set(1);
      }
    });
    // her outline first, so that nothing inside her shows
    const solid = new THREE.MeshBasicMaterial({ colorWrite: false });
    [...r.root.children].forEach((o) => {
      if (!o.isSkinnedMesh) return;
      const q = new THREE.SkinnedMesh(o.geometry, solid);
      q.frustumCulled = false;
      q.layers.set(1);
      q.renderOrder = 4;
      o.renderOrder = 5;
      r.root.add(q);
      q.bind(o.skeleton, o.bindMatrix);
    });
    r.root.visible = false;
    scene.add(r.root);
    const legs = ['fL', 'fR', 'hL', 'hR'].map((n) => ({
      u: r.B[n],
      k: r.B[n[0] + 'k' + n[1]],
      f: n[0] === 'f',
    }));
    let ph = 0;
    return {
      r: r.root,
      B: r.B,
      m,
      // leap: 0 running, 1 in the air or hanging on
      pose(dt, x, y, z, a, leap, rear = 0) {
        ph += dt * 17;
        r.root.visible = true;
        r.root.position.set(x, y, z);
        r.root.rotation.set(-rear, a, 0, 'YXZ');
        legs.forEach((l, i) => {
          const p = ph + (l.f ? 0 : 2.2) + i * 0.4;
          l.u.rotation.x = mix(-sin(p) * 0.85, l.f ? -1.2 : 0.8 + 0.2 * sin(h.T * 9 + i), leap);
          l.k.rotation.x = mix(max(0, cos(p)) * 0.8, 0.3, leap);
        });
        for (let i = 0; i < 2; i++)
          emit(x + (random() - 0.5) * 0.3, y + 0.2 + random() * 0.4, z + (random() - 0.5) * 0.3, {
            vy: 0.2,
            L: 0.7,
            s: 0.06,
            c: [1, 1.5, 2.4],
          });
      },
    };
  })();

  /* ---------- crows ---------- */
  const crowM = new THREE.MeshBasicMaterial({ color: 0x010102, side: 2, fog: false }),
    crows = (() => {
      const w = new THREE.Shape();
      w.moveTo(0, 0.05);
      w.quadraticCurveTo(0.12, 0.12, 0.24, 0.05);
      w.lineTo(0.42, -0.06);
      w.lineTo(0.31, -0.05);
      w.lineTo(0.29, -0.11);
      w.lineTo(0.2, -0.07);
      w.lineTo(0.16, -0.13);
      w.lineTo(0, -0.09);
      const wg = new THREE.ShapeGeometry(w, 4).rotateX(-PI / 2),
        bg = new THREE.SphereGeometry(0.045, 8, 6).scale(0.9, 0.8, 3.1);
      return [...Array(13)].map((_, i) => {
        const g = new THREE.Group(),
          a = new THREE.Mesh(wg, crowM),
          b = new THREE.Group();
        b.scale.x = -1;
        b.add(new THREE.Mesh(wg, crowM));
        g.add(new THREE.Mesh(bg, crowM), a, b);
        g.visible = false;
        g.scale.setScalar(0.8 + (i % 4) * 0.13);
        scene.add(g);
        return { g, a, b, v: V3(), t: 0, ph: random() * 6 };
      });
    })();
  const crow = (i, x, y, z) => {
    const c = crows[i],
      a = random() * 6.3;
    c.g.visible = true;
    c.g.position.set(x, y, z);
    c.v.set(sin(a) * 1.3, 2.2 + random() * 1.4, cos(a) * 1.3);
    c.t = 0;
  };

  /* ---------- what a knife leaves on a small white dog ---------- */
  // the coat itself turns red, and the red runs down
  const gash = { value: new THREE.Vector3() };
  {
    const m = dog.fur.material,
      old = m.onBeforeCompile;
    m.customProgramCacheKey = () => 'furblood';
    m.onBeforeCompile = (s, r) => {
      old.call(m, s, r);
      s.uniforms.uCut = gash;
      s.fragmentShader = s.fragmentShader
        .replace(
          'varying vec3 vB;',
          `varying vec3 vB;
uniform vec3 uCut;
float cut(vec3 c,float sd){vec3 p=vB-c;if(p.x*sd<-.09)return 0.;float w=.5+.5*sin(vB.z*95.+sin(vB.y*60.)*2.);float n=.012*sin(vB.z*130.+vB.y*90.)+.01*sin(vB.y*170.-vB.z*60.);float a=abs(p.y-p.z*.55)+n;float s=smoothstep(.034,.012,a)*smoothstep(.1,.06,abs(p.z));float d=max(0.,-p.y);s=max(s,smoothstep(.55,.95,w)*smoothstep(.17,.02,d)*step(p.y,.02)*smoothstep(.085,.04,abs(p.z)));return max(s,.35*smoothstep(.13,.03,length(p.yz*vec2(1.,.8))));}`,
        )
        .replace(
          '#include <specularmap_fragment>',
          `float cu=max(max(uCut.x*max(cut(vec3(.1,.41,.12),1.),cut(vec3(-.1,.4,.02),-1.)),uCut.y*max(cut(vec3(.1,.38,-.12),1.),cut(vec3(-.1,.42,.17),-1.))),uCut.z*cut(vec3(0.,.4,0.),0.));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.17,.006,.008),cu*.93);
#include <specularmap_fragment>`,
        );
    };
    m.needsUpdate = true;
  }
  let hurtN = 0,
    safe = 0,
    kx = 0,
    kz = 0,
    dripT = 0;
  const wounds = (n) => {
    hurtN = n;
    gash.value.set(n > 0 ? 1 : 0, n > 1 ? 1 : 0, n > 2 ? 1 : 0);
  };
  // returns true when it was one too many
  const hurt = (from, k = 1) => {
    if (safe > 0) return false;
    safe = 1.5;
    const a = atan2(D.x - from.x, D.z - from.z);
    kx = sin(a) * 6.5 * k;
    kz = cos(a) * 6.5 * k;
    snd.thunk();
    snd.yelp();
    X.shake(1.6);
    X.flash(0.25);
    blood({ x: D.x, y: 0.4, z: D.z }, 14, 1.4);
    wounds(hurtN + 1);
    return hurtN > 2;
  };
  // after the player has moved: knock-back, stone, edge of the clearing
  let px = 0,
    pz = 0;
  const footwork = (dt, k = 1) => {
    if (far(D, { x: px, z: pz }) < 1) {
      const q = k * (hurtN > 1 ? 0.93 : 1);
      D.x = px + (D.x - px) * q;
      D.z = pz + (D.z - pz) * q;
    }
    D.x += kx * dt;
    D.z += kz * dt;
    const e = exp(-dt * 7);
    kx *= e;
    kz *= e;
    for (const s of seats) push(D, s, 1.02);
    const r = hypot(D.x - RX, D.z);
    if (r > 12.8) {
      D.x = RX + ((D.x - RX) / r) * 12.8;
      D.z = (D.z / r) * 12.8;
    }
    px = D.x;
    pz = D.z;
    safe = max(0, safe - dt);
    if (hurtN && (dripT -= dt) < 0) {
      dripT = 0.75 / hurtN;
      blood({ x: D.x, y: 0.3, z: D.z }, 1, 0.3);
    }
    D.tilt = hurtN > 1 ? 0.05 + 0.05 * sin(h.T * 7) * min(1, D.v) : D.tilt;
  };
  const push = (p, s, r) => {
    const d = far(p, s);
    if (d < r && d > 0.001) {
      p.x = s.x + ((p.x - s.x) / d) * r;
      p.z = s.z + ((p.z - s.z) / d) * r;
      return true;
    }
  };

  /* ---------- shared state ---------- */
  let seen18 = false,
    seen19 = false,
    keep = 0, // the part of the fight already won
    mode = '',
    orbs = null,
    breathT = 0,
    beat = 0,
    who = null;
  const clean = () => {
    H2.m.actor.base = null;
    snd.presence(0);
    mode = '';
    after = null;
    man.walk();
    orbs = null;
    who = null;
    centre(0);
    F.on = F.m.root.visible = false;
    F.maw = F.neck = F.v = F.talk = 0;
    F.opt = {};
    fU.value = 1;
    seam.visible = true;
    fJaw.position.copy(jaw0);
    noShades();
    scene.add(blade);
    blade.visible = false;
    h.knife.visible = true;
    mauli.off();
    place.heart.I = 8;
    wU.value.w = 0;
    Y.r.visible = false;
    Y.m.opacity = 0;
    threads.forEach((q) => (q.m.visible = false));
    crows.forEach((c) => (c.g.visible = false));
    pool.forEach((p) => (p.t = p.L));
    wounds(0);
    kx = kz = safe = 0;
    st.manY = 0;
    st.root = false;
    st.wd = null;
    st.trace = null;
    man.gape = 0;
    man.look = man.nod = 0;
    D.lift = D.rear = D.tilt = D.up = 0;
    H2.v = 0;
    X.zoom(1);
  };
  // one spoken line; whoever says it moves the mouth
  const line = (id, by = H2) => {
    const d = SEC[id];
    who = by;
    if (by === F) F.talk = d - 0.4;
    X.say(id[0] === 'G' ? 'Genzo' : 'Hana', id, d, true);
    return d;
  };
  const goal = (t) => X.goal(t),
    key = (k, touch) => (X.touch ? touch : k);
  function* dead(title, why) {
    st.label = '';
    st.act = null;
    st.root = false;
    h.fail(title, why, 'still');
    while (true) yield;
  }
  // true once, when t passes k
  const pulse = (t, k) => t >= k && t - h.dt < k;

  /* ================= 18: TWO HANAS ================= */
  const spot = (q, r) => [RX + sin(q) * r, cos(q) * r];
  const put = (p, q, r) => {
    [p.x, p.z] = spot(q, r);
    p.a = atan2(D.x - p.x, D.z - p.z);
    p.v = 0;
  };
  // the living one begs: she reaches out, wipes her face, holds her chest, cannot keep her feet still
  let begN = 0,
    begT = 0;
  const REACH = [
    [-0.72, 0.16, -0.75, 0.05, 0.1],
    [-0.62, 0.02, -1.95, 0.72],
    [-0.95, 0.1, -0.5, 0.02, 0.15],
    [-1.05, 0.06, -2.2, 0.5],
  ];
  const begs = (dt) => {
    if ((begT -= dt) < 0 || !dt) {
      begN = dt ? (begN + 1 + floor(random() * 2)) % 4 : 0;
      begT = 1.7 + random() * 1.6;
    }
    H2.m.actor.base = { f: 0.7, g: 0.85, h: 0.45, b: begN % 2 ? 0.02 : 0.1, n: begN % 2 ? 0.12 : 0.02 };
    H2.opt = { pull: 1, reach: REACH[begN], shake: 0.4 };
  };
  // the other one stands like something hung on a nail. The smile comes late, and only the mouth takes part
  const copies = (t) => {
    F.opt = { smile: 0.95 * smooth(0, 2.2, t) };
  };
  function* twins(live) {
    h.save(18);
    R.begin(live, 4);
    clean();
    keep = 0;
    st.hold = 0;
    st.foe = null;
    st.follow = false;
    st.showLives = false;
    st.still = 0.7;
    show(0, 1);
    h.begin();
    X.fade(1);
    mode = 'twins';
    H2.stand(RX + 0.55, 0.2, -PI / 2);
    H2.opt = {};
    dogAt(RX - 0.35, 0.35, PI / 2 + 0.1);
    four(1);
    inJaws();
    if (!seen18 || live) {
      seen18 = true;
      line('H113');
      H2.opt = { kneel: 1, down: 0.25 };
      yield* shot(
        3.9,
        move([RX - 1.25, 0.62, 1.35], [RX - 1.05, 0.56, 1.2], [RX - 0.1, 0.52, 0.3], undefined, 40, 33),
      );
      H2.opt = {};
      // the four lights leave the statues
      orbs = seats.map((s, i) => ({ x: s.x, z: s.z, y: 1.8, i, k: 0 }));
      snd.before(0.8);
      yield* shot(
        4.6,
        move([RX - 2.6, 0.55, 5.6], [RX - 2.0, 0.42, 4.6], [RX, 1.5, 0], [RX, 2.5, 0], 58, 52, 1.6),
        null,
        (t) => {
          orbs.forEach((o, i) => {
            const k = smooth(0.35 + i * 0.5, 2.3 + i * 0.5, t),
              s = seats[i];
            if (pulse(t, 0.35 + i * 0.5)) {
              place.light(i, 0);
              snd.gust(clamp((s.x - RX) * 0.08, -0.8, 0.8), 1.6);
              snd.note(330 + i * 82);
            }
            const e = k * k * (3 - 2 * k),
              q = atan2(s.x - RX, s.z) + e * 3.4 + smooth(2.8, 4.4, t) * 4,
              r = mix(hypot(s.x - RX, s.z), 0.32, e);
            o.x = RX + sin(q) * r;
            o.z = cos(q) * r;
            o.y = mix(1.8, 3.6, e) + sin(t * 5 + i) * 0.05;
            o.k = 1 + e * 0.5;
          });
          centre(smooth(1.4, 3.6, t));
          D.up = smooth(1, 2, t);
          H2.opt = { down: -0.5 * smooth(1, 2, t) };
          if (pulse(t, 3.5)) snd.whisper(0.6);
          if (t > 3.9) lamp.on = random() < 0.4 ? 0.15 : 1;
        },
      );
      D.up = 0;
    }
    // out
    orbs = null;
    centre(0.001);
    four(0);
    snd.puff();
    snd.boom();
    X.black(1.5);
    X.dark(0.4);
    yield* wait(0.55);
    snd.breath(-0.7, 1.4);
    snd.voice(-0.7, 0.35);
    yield* wait(0.75);
    // a cold light comes back, and there are two of her
    let q0 = PI + (random() < 0.5 ? 1 : -1) * 0.85;
    dogAt(RX, 1.6, PI);
    put(H2, q0, 1.55);
    put(F, 2 * PI - q0, 1.55);
    F.on = true;
    H2.opt = F.opt = {};
    F.hist = [];
    C.yaw = PI;
    C.pitch = 0.1;
    let lit = 0;
    yield* shot(
      3.4,
      move([RX + 0.02, 0.62, 3.3], [RX, 0.78, 2.75], [RX, 1.05, -2], undefined, 58, 54, 1.4),
      null,
      (t) => {
        lit = smooth(0.3, 1.8, t);
        centre(lit * 0.62, 4.1, 0xbcd0ff);
        if (t < 0.1) begs(0);
        if (pulse(t, 1.9)) {
          begs(1);
          snd.presence(0);
        }
        copies(t - 2.6);
      },
    );
    h.end();
    D.nose = max(D.nose, 92);
    st.barkK = 2;
    st.trace = F;
    let t = 0, // the whole trial: about a minute
      rd = 0;
    const LIM = 64,
      LINES = [
        ['F11', 'H110', 'F12', 'H111'],
        ['F12', 'H112', 'F11', 'H110'],
        ['F11', 'F12', 'F11'], // in the last round only one of them still talks
      ];
    // the dark takes one step for every flicker
    let fl = 0,
      flN = 3.2,
      ring = 11.5,
      swap = null;
    const dim = (k) => centre(max(0.001, k) * mix(0.62, 0.42, t / LIM), mix(4.1, 3.4, rd / 2), 0xbcd0ff);
    while (rd < 3) {
      let pick = 0,
        rt = 0,
        ln = 0,
        lt = 3.4,
        got = 0;
      const liar = random() < 0.5 ? 0 : 1; // who speaks first
      if (rd === 0) X.hint(key('Hold Q. Smell them both.', 'Smell them both.'));
      if (rd === 1) X.hint('It is cold tonight. Watch their breath.');
      if (rd === 2) X.hint('Now he wears her smell. Look low.');
      F.sweet = rd === 2;
      F.hist = [];
      for (const s of shades) s.lag = random();
      while (!pick) {
        t += h.dt;
        rt += h.dt;
        footwork(h.dt);
        goal('Give the blade to the real Hana.');
        st.wd = { s: 'twins', x: H2.x, z: H2.z };
        // he sees what you did half a second ago
        F.hist.push([D.x, D.z, h.T]);
        while (F.hist.length > 2 && F.hist[1][2] < h.T - (rd === 2 ? 0.75 : 0.6)) F.hist.shift();
        const [lx, lz] = F.hist[0];
        H2.turn(h.dt, atan2(D.x - H2.x, D.z - H2.z), 7);
        F.a += wrap(atan2(lx - F.x, lz - F.z) - F.a) * (1 - exp(-h.dt * 7));
        if (rd === 1) {
          // round and round him
          q0 += h.dt * (0.34 + rt * 0.004);
          for (const [p, q] of [
            [H2, q0],
            [F, q0 + PI],
          ]) {
            const [x, z] = spot(q, 2.35);
            p.x = mix(p.x, x, min(1, h.dt * 3));
            p.z = mix(p.z, z, min(1, h.dt * 3));
            p.v = 0.75;
          }
        } else if (rd === 2) {
          for (const p of [H2, F]) {
            const d = far(p, D);
            if (d > 1.5) {
              p.x += ((D.x - p.x) / d) * h.dt * 0.6;
              p.z += ((D.z - p.z) / d) * h.dt * 0.6;
              p.v = 0.6;
            } else p.v = 0;
          }
          const d = far(H2, F);
          if (d < 1.7) {
            const k = ((1.7 - d) * h.dt * 2) / (d || 1);
            H2.x += (H2.x - F.x) * k;
            H2.z += (H2.z - F.z) * k;
            F.x -= (H2.x - F.x) * k;
            F.z -= (H2.z - F.z) * k;
          }
        }
        for (const p of [H2, F]) if (push(D, p, 0.5)) ((px = D.x), (pz = D.z));
        begs(h.dt);
        copies(rt - (rd === 0 ? 5 : 3.5));
        // voices
        if ((lt -= h.dt) < 0 && ln < LINES[rd].length) {
          const id = LINES[rd][rd < 2 ? ln ^ liar : ln];
          ln++;
          lt = line(id, id[0] === 'F' ? F : H2) + 1;
        }
        // flicker: they swap, and the ring closes
        if ((flN -= h.dt) < 0) {
          fl = rd === 0 ? 0.16 : 0.34;
          flN = (rd === 0 ? 4.4 : 3.6) + random() * 1.2;
          ring = mix(11.5, 2.9, t / LIM);
          swap = rd === 1 && random() < 0.6;
          snd.creak(random() - 0.5);
          if (ring < 8) snd.whisper(random() * 1.6 - 0.8);
        }
        if (fl > 0) {
          fl -= h.dt;
          // never while Shiro already stands before one of them: nobody could see that in time
          if (swap && fl < 0.17 && min(far(D, H2), far(D, F)) < 1.5) swap = null;
          if (swap && fl < 0.17) {
            swap = null;
            q0 += PI;
            [H2.x, F.x] = [F.x, H2.x];
            [H2.z, F.z] = [F.z, H2.z];
            [H2.a, F.a] = [F.a, H2.a];
          }
          shades.forEach((s) => {
            const [x, z] = spot(s.q + t * 0.01, ring + (s.i % 2) * 0.9 * (ring / 8));
            shadeAt(s, x, z, ring < 5 ? 1 : ring < 7 ? 0.4 : 0);
          });
        }
        dim(fl > 0 ? 0 : 1);
        X.wind(0.15 + (t / LIM) * 0.5);
        X.danger(ring < 6 ? 'They are coming.' : '', 0.4);
        if (floor(t * mix(1, 1.9, t / LIM)) !== floor((t - h.dt) * mix(1, 1.9, t / LIM)))
          snd.heavy(0, 0.35 + t * 0.008);
        const a = far(D, H2),
          b = far(D, F);
        st.label = min(a, b) < 1.12 ? 'Give her the blade' : '';
        st.act = st.label ? () => (got = a < b ? 1 : 2) : null;
        yield;
        if (got) pick = got;
        else if (t > LIM) pick = 3;
      }
      st.label = '';
      st.act = null;
      goal('');
      X.danger('');
      if (pick === 2) return yield* unmask(rd);
      if (pick === 3) {
        X.black(1.4);
        snd.roar(1.1);
        yield* wait(0.5);
        yield* dead(
          'You waited too long',
          'The dark walks closer every time the light blinks. Choose before it reaches you.',
        );
      }
      if (rd < 2) {
        // right. He does not let her have it
        h.begin();
        X.noskip(true);
        st.noskip = true;
        const w = atan2(D.x - H2.x, D.z - H2.z),
          R0 = [cos(w), -sin(w)];
        H2.a = w;
        H2.opt = { pull: 1, down: 0.4 };
        H2.v = 0;
        dim(1.15);
        X.hush();
        const hx = H2.x,
          hz = H2.z;
        snd.before(1); // he comes up behind her without a sound
        yield* shot(
          1.75,
          move(
            [D.x + R0[0] * 0.75 + sin(w) * 0.5, 0.85, D.z + R0[1] * 0.75 + cos(w) * 0.5],
            [D.x + R0[0] * 0.65 + sin(w) * 0.4, 0.95, D.z + R0[1] * 0.65 + cos(w) * 0.4],
            [hx, 1.12, hz],
            [hx, 1.3, hz],
            46,
            38,
            2,
          ),
          null,
          (t) => {
            // when the light blinks he is behind her
            if (t > 0.85) {
              F.x = hx - sin(w) * 0.42 + R0[0] * 0.12;
              F.z = hz - cos(w) * 0.42 + R0[1] * 0.12;
              F.a = w;
              F.opt = {};
              F.v = 0;
              F.neck = 0.55;
            }
            if (t > 0.8 && t < 0.95) dim(0);
            else dim(1.15);
            if (pulse(t, 0.98)) snd.presence(0);
          },
        );
        F.neck = 0;
        X.black(1);
        snd.sting();
        yield* wait(0.45);
        yield* wait(0.6);
        rd++;
        const s = random() < 0.5 ? 1 : -1;
        dogAt(RX, rd === 2 ? 0.2 : 0, D.a);
        px = D.x;
        pz = D.z;
        q0 = C.yaw + s * (rd === 2 ? 0.55 : PI / 2 - 0.5);
        put(H2, q0, rd === 2 ? 3.6 : 2.35);
        put(F, rd === 2 ? C.yaw - s * 0.55 : q0 + PI, rd === 2 ? 3.6 : 2.35);
        begs(0);
        F.opt = {};
        X.noskip(false);
        st.noskip = false;
        inJaws();
        h.end();
      } else rd++;
    }
    X.wind(0.3);
    st.trace = null;
    yield* duel(true);
  }
  // the wrong one: her face comes off, and he is under it
  function* unmask(rd) {
    h.begin();
    X.noskip(true);
    st.noskip = true;
    st.trace = null;
    const w = atan2(D.x - F.x, D.z - F.z),
      sx = sin(w),
      sz = cos(w),
      rx = cos(w),
      rz = -sin(w);
    F.a = w;
    F.v = 0;
    F.opt = { down: 0.35, pull: 1, smile: 1 };
    H2.hide();
    noShades();
    centre(0.16, 3.4, 0xbcd0ff);
    snd.presence(0);
    line('F13', F);
    yield* shot(
      2.1,
      move(
        [F.x + sx * 0.95 + rx * 0.25, 0.75, F.z + sz * 0.95 + rz * 0.25],
        [F.x + sx * 0.66 + rx * 0.16, 1.02, F.z + sz * 0.66 + rz * 0.16],
        [F.x, 1.3, F.z],
        [F.x, 1.3, F.z],
        44,
        36,
      ),
      null,
      (t) => {
        if (pulse(t, 0.7)) {
          inFist(F.m.arms[1].h, 'knife');
          F.opt = { down: 0.3, smile: 1 };
          snd.clack();
        }
        F.neck = smooth(1.3, 2.1, t) * 0.5;
      },
    );
    // stand him inside her
    man.place(F.x - sx * 0.02, F.z - sz * 0.02, w);
    man.pose = { L: [-0.15, 0.05, -0.3], R: [-0.15, 0.05, -0.3] };
    man.v = 0;
    show(1, 1);
    F.neck = 0;
    F.opt = {};
    for (let i = 0; i < 12; i++) {
      F.m.animate(0.05, h.T, 0, {});
      walkOf.call(man, 0.05, h.T);
    }
    F.m.root.updateMatrixWorld(true);
    man.root.updateMatrixWorld(true);
    st.manY = at3(fHead).y - at3(man.head).y + (man.root.position.y - 0) - 0.012;
    X.headlight(F.x + sx * 0.8 + rx * 0.5, 1.5, F.z + sz * 0.8 + rz * 0.5, 0.4, 0xcfdcff);
    let n = 0;
    snd.hurt();
    snd.before(0.9);
    yield* shot(
      3.3,
      move(
        [F.x + sx * 0.62 + rx * 0.1, 1.27, F.z + sz * 0.62 + rz * 0.1],
        [F.x + sx * 0.44 + rx * 0.02, 1.36, F.z + sz * 0.44 + rz * 0.02],
        [F.x, 1.45, F.z],
        [F.x, 1.45, F.z],
        38,
        36,
        2.4,
      ),
      null,
      (t) => {
        F.maw = smooth(0.1, 1.2, t) * 0.3;
        // he pushes out through her
        const ins = 0.17 * (1 - smooth(0.9, 2.6, t));
        man.x = F.x - sx * ins;
        man.z = F.z - sz * ins;
        F.neck = 0.12 * sin(t * 21) * smooth(0.3, 1, t);
        if (t > n * 0.16 && n < 7) {
          n++;
          snd.clack();
        }
        fU.value = 1 - smooth(0.6, 2.5, t) * 1.02;
        seam.visible = t < 0.9;
        if (pulse(t, 1)) snd.scrape(0, 1.2);
        if (pulse(t, 1.6)) snd.presence(0);
        if (t > 0.7 && random() < 0.4)
          emit(F.x + sx * 0.1 + (random() - 0.5) * 0.2, 1.35 + random() * 0.2, F.z + sz * 0.1, {
            vy: -0.1,
            vx: (random() - 0.5) * 0.3,
            g: 0.4,
            L: 1.6,
            s: 0.02,
            c: [0.02, 0.015, 0.015],
            k: 1,
          });
      },
    );
    F.on = F.m.root.visible = false;
    snd.roar(1.3);
    X.black(0.4);
    yield* wait(0.3);
    X.noskip(false);
    st.noskip = false;
    X.headlight(0, 0, 0, 0);
    st.manY = 0;
    yield* dead(
      'That was not Hana',
      [
        'She smelled of him. Hold Q and trust your nose, not your ears.',
        'Only the living breathe. Only the living have a shadow. She had neither.',
        'He put her smell on like a coat. His own was still there, low, close to the ground.',
      ][rd],
    );
  }

  /* ================= 19: THE KNIFE ================= */
  const G = { s: '', t: 0, cool: 0, dx: 0, dz: 1, i: -1, rage: 0, feint: 0, swing: 0 };
  function* duel(live) {
    h.save(19);
    D.wet = 0.7; // hours of rain
    if (live) keep = 0;
    if (st.duelFrom !== undefined) keep = st.duelFrom; // for testing
    R.begin(live, 4);
    clean();
    st.duel = { ph: keep };
    st.hold = 0;
    st.follow = false;
    st.showLives = false;
    st.still = 0.8;
    st.clock = '4:44 am';
    X.dark(0.2);
    X.wind(0.3);
    X.fade(1);
    mode = 'duel';
    show(1, 1);
    D.nose = max(D.nose, 90);
    D.voice = 3;
    st.barkK = 2; // two dogs in one bark
    D.thrift = 0.28;
    G.rage = 0;
    man.v = 0;
    if (keep === 0) {
      yield* drag(!seen19 || live);
      seen19 = true;
      yield* hunt();
      keep = 1;
    }
    st.duel.ph = 1;
    if (keep === 1) {
      yield* run();
      keep = 2;
    }
    st.duel.ph = 2;
    yield* kill();
    keep = 0;
    st.duel = null;
    st.clock = null;
    st.wd = null;
    D.thrift = 1;
    yield* next(true);
  }
  // the bell. The four pull him into the middle, and for the first time in sixty years he has a shadow
  function* drag(full) {
    h.begin();
    man.place(RX, 0, 0);
    man.pose = { L: [-0.5, 0.9, -0.2], R: [-0.5, 0.9, -0.2] };
    H2.stand(RX + 1.3, 0.9, -2.2);
    H2.opt = {};
    dogAt(RX + 0.9, 1.8, -2.7);
    inHers();
    h.knife.visible = false;
    centre(0.001);
    four(1);
    place.heart.I = 1.2; // the fire in the floor stays low: he is not to glow from below
    X.headlight(RX + 1.2, 2.2, 2.0, 13, 0xb4c4ea);
    if (full) {
      F.on = true;
      F.x = RX;
      F.z = 0;
      F.a = 0.5;
      F.opt = {};
      show(0, 1);
      snd.bigbell(1.3);
      X.chapterTitle('4:44', '');
      let on = false;
      after = kneel(1);
      yield* shot(
        5.6,
        move([RX + 0.5, 0.85, 3.4], [RX + 0.2, 0.7, 2.5], [RX, 1.05, 0], [RX, 1.32, 0], 46, 46, 2),
        null,
        (t) => {
          for (const k of [1.35, 2.7, 4.05]) if (pulse(t, k)) snd.bigbell(1.3);
          if (t > 3) X.chapterTitle('');
          // Hana's shape tears away from him
          F.neck = 0.2 * sin(t * 17) * smooth(0.4, 1.4, t);
          F.maw = smooth(0.6, 1.6, t);
          fU.value = 1 - smooth(1.1, 2.6, t) * 1.05;
          seam.visible = t < 1.2;
          if (t > 0.9 && !on) {
            on = true;
            show(1, 1);
            snd.hurt();
          }
          if (pulse(t, 2.7)) {
            snd.roar(1.1);
          }
          if (pulse(t, 3.1)) line('G22', man);
          man.nod = 0.4 - smooth(2.6, 3, t) * 0.9;
          after = kneel(1 - smooth(3.0, 4.2, t));
          st.manY = -0.43 * (1 - smooth(3, 4.2, t));
          man.pose = {
            L: [-0.6 - smooth(3, 4, t) * 1, 1.1, -0.1],
            R: [-0.6 - smooth(3, 4, t) * 1, 1.1, -0.1],
            lean: -0.1,
          };
          mauli.set(smooth(1.2, 2.0, t), smooth(1.6, 2.6, t), 1);
          if (t > 1.4) X.shake(0.5);
        },
      );
      // also when this was skipped: he is there, and the clock is gone from the picture
      show(1, 1);
      X.chapterTitle('');
      F.on = F.m.root.visible = false;
      after = null;
      st.manY = 0;
      // he looks at his own breath
      man.pose = { L: [-1.1, 0.2, -1.0], R: [-0.3, 0.15, -0.3], lean: 0.05 };
      man.nod = 0.35;
      snd.presence(0);
      X.headlight(RX - 0.9, 1.9, 1.1, 3.6, 0xbccbee);
      yield* shot(
        2.9,
        move([RX + 0.55, 1.5, 1.35], [RX + 0.42, 1.55, 1.1], [RX, 1.55, 0], undefined, 40, 34),
        null,
        (t) => {
          mauli.set(smooth(2.9, 1.7, t), 0.7 * smooth(2.4, 0.6, t), 0.5);
          if (pulse(t, 0.5) || pulse(t, 1.9)) {
            puff(man.head.localToWorld(V3().set(0, 0.05, 0.1)), 0.1, 0.7);
            snd.breath(0, 1.1);
          }
          if (t > 1.3) man.nod = -0.1;
        },
      );
      X.headlight(0, 0, 0, 0);
      line('H85');
      snd.before(0.5);
      yield* shot(
        4.4,
        move([RX + 0.25, 1.35, 0.7], [RX + 0.35, 1.38, 0.72], [H2.x, 1.4, H2.z], undefined, 40, 36, 1.5),
      );
      // he takes the blade out of her hand and throws her across the clearing
      snd.roar(1.2);
      man.a = atan2(H2.x - man.x, H2.z - man.z);
      let took = 0;
      yield* shot(
        1.5,
        move([RX - 1.6, 0.8, 2.6], [RX - 1.5, 0.7, 2.8], [RX + 0.9, 1.1, 0.6], [RX + 2, 0.7, 1.4], 50, 54, 4),
        null,
        (t) => {
          if (t < 0.3) man.go(h.dt, H2.x - 0.4, H2.z - 0.3, 5);
          man.pose = {
            [side(armed())]: [-1.5, 0.1, -0.2],
            [side(1 - armed())]: [-1.4 + t, 0.9 - t * 2, -0.3],
          };
          if (t > 0.35 && !took) {
            took = 1;
            snd.thunk();
            X.shake(2);
            inHand();
          }
          if (took) {
            H2.x += h.dt * 5 * exp(-t * 0.8);
            H2.z += h.dt * 3.6 * exp(-t * 0.8);
            H2.opt = { kneel: t > 0.6 ? 1 : 0, down: 0.5 };
          }
        },
      );
    }
    mauli.off();
    X.headlight(0, 0, 0, 0);
    place.heart.I = 8;
    inHand();
    man.nod = 0;
    after = null;
    st.manY = 0;
    man.pose = {};
    H2.opt = { kneel: 1, down: 0.25 };
    if (!full || far(H2, { x: RX, z: 0 }) < 4) {
      man.place(RX - 1.2, -2.6, 0.3);
      H2.stand(RX + 7.6, 7.4, -2.4);
      dogAt(RX + 0.6, 2.4, PI);
    }
    px = D.x;
    pz = D.z;
    C.yaw = atan2(man.x - D.x, man.z - D.z);
    X.fade(1);
    h.end();
    X.zoom(1.1);
  }
  // his knife hand, and where the wrist is
  const wrist = () => at3(man.arms[armed()].h);
  const pose = (knife, other, lean = 0) => {
    const k = armed();
    man.pose = { [side(k)]: knife, [side(1 - k)]: other, lean };
  };
  const set = (s) => {
    G.s = s;
    G.t = 0;
  };
  const inFront = (r, w) => far(man, D) < r && abs(wrap(atan2(D.x - man.x, D.z - man.z) - man.a)) < w;
  // a: he hunts, you dodge, the knife goes into the stone
  function* hunt() {
    set('rest');
    G.cool = 1.6;
    G.lock = G.bite = G.feint = 0; // nothing left over from the last try
    st.barked = false;
    G.stuck = 0;
    G.wins = 0;
    G.said = 0;
    const dark = [0, 0, 0, 0];
    centre(0.6, 4.6, 0xffb27a);
    line('H114');
    let clock = 0;
    while (true) {
      const dt = h.dt;
      clock += dt;
      G.t += dt;
      G.cool -= dt;
      footwork(dt);
      st.foe = man;
      man.mode = 'hunt';
      goal(G.s === 'stuck' ? 'His knife is stuck. Bite his wrist!' : 'Make him strike a statue.');
      const d = far(man, D),
        toD = atan2(D.x - man.x, D.z - man.z),
        k = armed();
      // Shiro's bark has two dogs in it now
      if (st.barked) {
        st.barked = false;
        if (d < 3.6 && G.s !== 'stuck' && G.s !== 'lunge') {
          for (let i = 0; i < 26; i++) {
            const a = D.a + (random() - 0.5) * 1.1;
            emit(D.x + sin(D.a) * 0.4, 0.5, D.z + cos(D.a) * 0.4, {
              vx: sin(a) * 7,
              vz: cos(a) * 7,
              vy: random() * 1.6,
              drag: 4,
              L: 0.5,
              s: 0.09,
              c: [1, 1.5, 2.4],
            });
          }
          snd.hurt();
          X.shake(0.7);
          set('reel');
        }
      }
      st.label = '';
      st.act = null;
      if (G.s === 'stalk') {
        pose([-0.5 + sin(h.T * 3) * 0.06, 0.25, -0.9], [-0.35, 0.2, -0.6], 0.12);
        man.go(dt, D.x, D.z, d > 6 ? 3.5 : 2.3 + G.rage * 0.35);
        if (d < 1.1) man.v = min(man.v, 0.4);
        if (G.cool < 0) {
          if (d < 1.75) {
            set('slashUp');
            snd.scrape(pan(man), 0.35);
          } else if (d < 4.3) {
            set('up');
            G.feint = G.rage && random() < 0.4 ? 0.4 : 0;
            snd.roar(0.55);
            if (G.said < 2) {
              G.said++;
              X.hint('He is going to jump. Get out of the way!');
            }
          }
        }
      } else if (G.s === 'up') {
        // both arms high, he leans back, the steel catches the light: then he comes
        const len = (G.rage ? 0.68 : 0.85) + G.feint;
        man.v = mix(man.v, 0, min(1, dt * 9));
        pose([-2.9 + 0.05 * sin(h.T * 40), 0.12, -0.7], [-1.35, 0.25, -0.2], -0.22);
        if (G.t < len - 0.2) man.turn(dt, toD, 10);
        else if (!G.lock) {
          G.lock = 1;
          glint();
          snd.clack();
          G.dx = sin(man.a);
          G.dz = cos(man.a);
          // is there a stone in his way?
          G.i = -1;
          G.len = 4.7;
          seats.forEach((s, i) => {
            const u = (s.x - man.x) * G.dx + (s.z - man.z) * G.dz,
              v = abs((s.x - man.x) * G.dz - (s.z - man.z) * G.dx);
            if (!dark[i] && u > 0.6 && u < 6.6 && v < 1.1) {
              G.i = i;
              G.len = max(0.05, u - 1.38);
              const a = atan2(s.x - man.x, s.z - man.z);
              G.dx = sin(a);
              G.dz = cos(a);
            }
          });
        }
        if (G.t > len) {
          G.lock = 0;
          G.go = 0;
          set('lunge');
          snd.gust(pan(man), 2.4);
        }
      } else if (G.s === 'lunge') {
        man.a = atan2(G.dx, G.dz);
        man.v = 4.5;
        pose([-1.5, 0, -0.05], [-1.0, 0.4, -0.5], 0.42);
        const s = min(11.5 * dt, G.len - G.go);
        G.go += s;
        man.x += G.dx * s;
        man.z += G.dz * s;
        const tip = { x: man.x + G.dx * 0.75, z: man.z + G.dz * 0.75 };
        if (min(far(tip, D), far(man, D)) < 0.6 && hurt(man)) {
          yield* struck('He told you with his arm. When it goes up and he roars, run to the side.');
        }
        if (G.go >= G.len - 0.01) {
          if (G.i >= 0) {
            const S = seats[G.i],
              v = wrist();
            set('stuck');
            snd.crash(pan(man), 0.7);
            snd.clack();
            X.shake(1.5);
            sparks(mix(v.x, S.x, 0.5), 1.15, mix(v.z, S.z, 0.5), 40);
            place.light(G.i, 0.4);
          } else {
            set('rest');
            snd.scrape(pan(man), 0.3);
          }
        }
      } else if (G.s === 'rest') {
        man.v = mix(man.v, 0, min(1, dt * 6));
        pose([-0.9, 0.1, -0.3], [-0.5, 0.3, -0.7], 0.5);
        if (G.t > (G.rage ? 0.75 : 1)) {
          G.cool = 0.7;
          set('stalk');
        }
      } else if (G.s === 'slashUp') {
        man.v = 0;
        pose([-1.15, 1.35, -0.5], [-0.6, 0.3, -0.9], -0.05);
        if (G.t < 0.42) man.turn(dt, toD, 8);
        if (pulse(G.t, 0.42)) glint(0.35);
        if (G.t > 0.62) {
          set('slash');
          snd.gust(pan(man), 1.6);
        }
      } else if (G.s === 'slash') {
        pose([-1.35, -0.6, -0.15], [-0.4, 0.4, -0.4], 0.2);
        if (G.t < 0.24 && inFront(1.75, 1.1) && hurt(man))
          yield* struck('He cuts when you stand close. Go in only when the knife is in the stone.');
        if (G.t > 0.6) {
          G.cool = 0.9;
          set('stalk');
        }
      } else if (G.s === 'reel') {
        man.v = 0;
        G.lock = 0;
        pose([-1.9, 0.5, -1.3], [-1.7, 0.4, -1.5], -0.25);
        if (G.t < 0.3) {
          man.x -= sin(toD) * dt * 3.4;
          man.z -= cos(toD) * dt * 3.4;
        }
        if (G.t > 1) {
          G.cool = 0.5;
          set('stalk');
        }
      } else if (G.s === 'stuck') {
        man.v = 0;
        const p = sin(h.T * 11) * smooth(0.5, 0.9, sin(h.T * 2.6) * 0.5 + 0.5);
        pose([-1.5, 0.02, -0.12 - p * 0.1], [-1.42, 0.1, -0.35], 0.22 - p * 0.13);
        if (floor(G.t * 1.6) !== floor((G.t - dt) * 1.6)) {
          snd.scrape(pan(man), 0.25);
          sparks(seats[G.i].x - G.dx * 0.4, 1.15, seats[G.i].z - G.dz * 0.4, 4);
        }
        const w = wrist();
        if (hypot(D.x - w.x, D.z - w.z) < 1.35 || d < 1.15) {
          st.label = 'Bite his wrist';
          st.act = () => (G.bite = 1);
        }
        if (G.bite) {
          G.bite = 0;
          st.label = '';
          st.act = null;
          const last = G.wins > 0,
            ok = yield* bite(last ? 4 : 2, last);
          if (ok) {
            G.wins++;
            dark[G.i] = 1;
            place.light(G.i, 0);
            if (last) return;
            G.rage = 1;
            D.nose = max(D.nose, 60);
            yield* thrown(true);
            line('G25', man);
          } else {
            safe = 0; // the bite kept him safe; losing it costs a wound
            const dead1 = hurt(man, 0.4);
            place.light(G.i, 1);
            if (dead1) yield* struck('Hold on, and lean the way he throws you.');
            yield* thrown(false);
          }
          set('rest');
        } else if (G.t > 4.4) {
          snd.crack();
          sparks(seats[G.i].x - G.dx * 0.4, 1.15, seats[G.i].z - G.dz * 0.4, 12);
          place.light(G.i, 1);
          G.cool = 1;
          set('stalk');
        }
      }
      // he goes round the statues, not through them
      if (G.s !== 'lunge' && G.s !== 'stuck') {
        for (const s of seats) push(man, s, 1.3);
        const r = hypot(man.x - RX, man.z);
        if (r > 12.6) {
          man.x = RX + ((man.x - RX) / r) * 12.6;
          man.z *= 12.6 / r;
        }
      }
      if (d < 0.45) push(D, man, 0.45);
      if (man.v > 0.4) steps(man, dt);
      snd.presence(smooth(10, 1.5, d) * 0.8, pan(man), G.s === 'up' || G.s === 'slashUp' ? 1 : G.rage * 0.4);
      // Hana drags herself out of the way
      if (far(H2, { x: RX + 7.6, z: 7.4 }) > 0.2 && clock < 9) H2.go(dt, RX + 7.6, 7.4, 0.9);
      else {
        H2.v = 0;
        H2.turn(dt, atan2(man.x - H2.x, man.z - H2.z), 3);
      }
      // Hana, and the dark behind her
      if (clock > 16 && clock - dt <= 16 && !G.wins) line('H114');
      st.wd = { s: 'duel', ph: 0, g: G, m: man, seats, dark, w: G.s === 'stuck' ? wrist() : null };
      yield;
    }
  }
  let stepD = 0;
  const steps = (p, dt) => {
    if ((stepD += p.v * dt) > 0.75) {
      stepD = 0;
      snd.heavy(pan(p), clamp(1.2 - far(p, D) * 0.08, 0.3, 1));
    }
  };
  // the last thing: the knife comes down
  function* struck(why, title = 'The knife was faster') {
    h.begin();
    X.noskip(true);
    st.noskip = true;
    st.wd = null;
    after = null;
    const a = atan2(D.x - man.x, D.z - man.z);
    man.a = a;
    D.a = a + PI;
    X.headlight(D.x + sin(a) * 0.9 - cos(a) * 0.5, 1.5, D.z + cos(a) * 0.9 + sin(a) * 0.5, 1.8, 0xc8d8ff);
    man.v = 0;
    man.x = D.x - sin(a) * 0.85;
    man.z = D.z - cos(a) * 0.85;
    D.lie = 0.8;
    D.lift = D.rear = 0;
    snd.whine();
    pose([-2.9, 0.1, -0.5], [-0.8, 0.2, -0.4], 0.35);
    yield* shot(
      1.5,
      move(
        [D.x + sin(a) * 1.25 + cos(a) * 0.85, 0.42, D.z + cos(a) * 1.25 - sin(a) * 0.85],
        [D.x + sin(a) * 1.05 + cos(a) * 0.75, 0.36, D.z + cos(a) * 1.05 - sin(a) * 0.75],
        [man.x, 1.0, man.z],
        [man.x, 1.2, man.z],
        62,
        56,
        2.5,
      ),
      null,
      (t) => {
        if (pulse(t, 0.8)) {
          glint(0.6);
          X.flash(1.3);
        }
        if (t > 1.3) pose([-0.8, 0.05, -0.1], [-0.8, 0.2, -0.4], 0.8);
      },
    );
    D.lie = 0;
    X.noskip(false);
    st.noskip = false;
    yield* dead(title, why);
  }
  // Shiro flies; the fight goes on
  function* thrown(won) {
    jaws.off();
    D.lift = max(0, D.lift);
    D.rear = 0;
    st.root = false;
    X.CAM.on = false;
    const a = atan2(RX - man.x, -man.z) + (random() - 0.5) * 0.8;
    kx = sin(a) * 9;
    kz = cos(a) * 9;
    px = D.x;
    pz = D.z;
    safe = max(safe, 1.6);
    C.yaw = a + PI;
    snd.roar(1);
    snd.yelp();
    X.shake(1.4);
    let t = 0;
    while (t < 0.45) {
      t += h.dt;
      D.lift = max(0, D.lift - h.dt * 3);
      footwork(h.dt);
      pose([-0.6, 1.2, -0.3], [-0.6, 0.8, -0.4], won ? -0.3 : 0);
      yield;
    }
    D.lift = 0;
    snd.heavy(0, 0.8);
  }
  /* bite and do not let go. He swings; lean the way he swings (left/right), or your teeth slip.
     Everything is in the picture: the arm draws back one way, then flies the other. */
  const jaws = makeHang(dog, D),
    forearm = (m) => at3(m.h).lerp(at3(m.h.parent), 0.42);
  function* bite(need, last, near = 0, tick) {
    st.root = true;
    st.wd = null;
    D.v = 0;
    goal('');
    X.hint('');
    snd.presence(0);
    snd.growl();
    snd.thunk();
    X.shake(1);
    const arm = man.arms[armed()],
      D0 = [-0.5, 0.4, -0.8];
    let mx = man.x,
      mz = man.z;
    const a0 = man.a;
    // watch from the side that looks into the clearing
    let sd = 1;
    {
      const p = [cos(a0), -sin(a0)];
      if ((mx + p[0] - RX) ** 2 + (mz + p[1]) ** 2 > (mx - p[0] - RX) ** 2 + (mz - p[1]) ** 2) sd = -1;
      if (near) sd = arm.s; // stay on Shiro’s side: someone else is coming for the other arm
    }
    // half from the side, half from the front
    const cx = cos(a0) * sd * 0.78 + sin(a0) * 0.62,
      cz = -sin(a0) * sd * 0.78 + cos(a0) * 0.62,
      yaw = atan2(-cx, -cz),
      rx = -cos(yaw),
      rz = sin(yaw); // to the right of the picture
    let good = 0,
      slip = 0,
      off = 0,
      ofT = 0,
      s = 0,
      t = 0,
      sh = -1.1,
      ok = 0,
      let0 = 0,
      grip = 1,
      cueN = 0,
      res = null;
    if (!near) {
      snd.scrape(0, 0.3);
      sparks(arm.h.getWorldPosition(V3()).x, 1.15, arm.h.getWorldPosition(V3()).z, 14);
    }
    const WIND = 0.68,
      SW = 0.36;
    while (res === null) {
      const dt = h.dt;
      t += dt;
      safe = max(safe, 0.2);
      const on = X.holding();
      let0 = on ? 0 : let0 + dt;
      grip = mix(grip, on ? 1 : 0, min(1, dt * 6));
      sh += dt;
      if (pulse(t, 1.7)) line(last && need < 9 ? 'H86' : 'G23', last && need < 9 ? H2 : man);
      if (sh >= 0 && !s) {
        s = random() < 0.5 ? -1 : 1;
        ok = 0;
        cueN++;
        snd.breath(-s * 0.4, 1.2);
      }
      const st0 = X.steer();
      ofT = 0;
      if (s) {
        if (sh < WIND) ofT = -s * 0.34;
        else if (sh < WIND + SW) {
          ofT = s * 0.62;
          if (sh - dt < WIND) {
            snd.gust(s * 0.6, 2);
            snd.roar(0.4);
            // the sky shows him
            if (cueN % 2 === 1) {
              X.flash(1.1);
              after2(0.5, () => snd.thunder(0.8));
            }
          }
        }
        if (sh > WIND - 0.28 && st0 * s > 0.3) ok += dt;
        if (st0 * s < -0.3 && sh > WIND) ok -= dt * 2;
        if (sh > WIND + SW) {
          if (ok > 0.1) {
            good++;
            blood(at3(arm.h), 12, 1.3);
            snd.growl();
            snd.crack();
            X.shake(0.8);
          } else {
            slip++;
            snd.yelp();
            snd.thunk();
            X.shake(1.8);
          }
          s = 0;
          sh = -(last ? 0.42 : 0.75) - random() * 0.35;
        }
      }
      // the knife comes out of the stone and he staggers back into the open, with a dog on his arm
      if (!near && t < 0.7) {
        const b = dt * 5.4 * (1 - t / 0.7);
        mx -= sin(a0) * b;
        mz -= cos(a0) * b;
      }
      off = mix(off, ofT, 1 - exp(-dt * (s && sh > WIND ? 13 : 5)));
      man.x = mx + rx * off;
      man.z = mz + rz * off;
      man.v = 0;
      man.a = a0 + off * 0.5 * sd;
      // the arm cannot hold a dog: it sinks, he heaves it up, it sinks again
      const load = 0.5 + 0.5 * sin(t * 2.6 + 1.2 * sin(t * 1.1)),
        sag = 0.42 * load * load - 0.18 * abs(off) + slip * 0.05;
      pose(
        [
          -1.2 + sag + 0.05 * sin(h.T * 13) - abs(off) * 0.4 + good * 0.04,
          0.12 + off * sd * 0.3,
          -0.5 + sag * 0.5 + 0.06 * sin(h.T * 9),
        ],
        D0,
        0.16 + sag * 0.55 + 0.05 * sin(h.T * 5) - off * 0.2,
      );
      // the fingers open a little with every win
      if (!near)
        blade.rotation.z =
          (blade.userData.z ??= blade.rotation.z) + (good / need) * 0.55 * sin(h.T * 19) * 0.3;
      // jaws on the wrist
      const hd = forearm(arm);
      // across the arm, his face to the side we watch from
      jaws.on(hd, a0 + sd * (PI / 2 + 0.2) + off * sd * 0.4);
      if (random() < dt * 1.4) snd.fight();
      if (random() < dt * 7) blood(hd, 1, 0.4);
      X.zoom(1);
      cut(
        // low and close: his teeth, the arm, and the face above them
        [hd.x + cx * 1.3 - rx * off * 0.55, 0.62 + 0.03 * sin(h.T), hd.z + cz * 1.3 - rz * off * 0.55],
        [
          mix(hd.x, man.x, 0.18) - rx * off * 0.4,
          mix(0.92, hd.y, 0.45),
          mix(hd.z, man.z, 0.18) - rz * off * 0.4,
        ],
        56 - min(good, 5) * 1.6,
        4.5 + abs(off) * 7,
      );
      if (near && wide) {
        // from the front: one dog on each arm
        const f = [sin(a0), cos(a0)];
        cut(
          [mx + f[0] * 2.9 - f[1] * 0.3, 1.25, mz + f[1] * 2.9 + f[0] * 0.3],
          [mx, 1.05, mz],
          54 - (wide += dt) * 2,
          3,
        );
      }
      X.headlight(hd.x + cx * 1.5, 2.0, hd.z + cz * 1.5, 1.7, 0xffd9c0);
      const L = key('A', '◀'),
        Q = key('D', '▶');
      goal(
        !on
          ? key('HOLD E', 'HOLD Bark')
          : s && (cueN < 3 || !last)
            ? s < 0
              ? 'He throws you left. Lean with it:  ' + L
              : 'He throws you right. Lean with it:  ' + Q
            : 'Don’t let go.',
      );
      st.wd = { s: 'duel', ph: 9, side: s };
      const r = tick?.(dt, good, slip, on);
      if (r !== undefined) res = r;
      else if (good >= need) res = true;
      else if (slip > 1 || let0 > 0.9) res = false;
      yield;
    }
    blade.userData.z = undefined;
    D.lift = jaws.off();
    D.tilt = D.up = 0;
    st.root = false;
    st.wd = null;
    X.CAM.on = false;
    X.headlight(0, 0, 0, 0);
    X.zoom(1.1);
    man.a = a0;
    goal('');
    return res;
  }

  // b: the blade in his jaws, Hana on the far side, the thing on the ground behind him
  function* run() {
    h.begin();
    const S = seats[G.i >= 0 && keep === 0 ? G.i : 0],
      ux = (S.x - RX) / 11,
      uz = S.z / 11, // from the middle to this statue
      vx = -uz,
      vz = ux,
      W = (u, v) => [RX + ux * u + vx * v, uz * u + vz * v];
    four(0.7);
    if (seats.indexOf(S) >= 0) place.light(seats.indexOf(S), 0);
    centre(0.6, 4.6, 0xffb27a);
    st.foe = null;
    D.lift = D.rear = 0;
    wounds(min(1, hurtN));
    let [mx, mz] = W(10.3, -0.5);
    man.place(mx, mz, atan2(-ux, -uz));
    dogAt(...W(7.6, 1.1), atan2(-ux, -uz));
    let [bx, bz] = W(7.4, 0.1);
    const [hx, hz] = W(-9.2, 0.6);
    H2.stand(hx, hz, atan2(ux, uz));
    H2.opt = { kneel: 1 };
    inHand();
    after = null;
    // his fingers open. Steel on stone
    pose([-0.95, 0.3, -0.9], [-1.0, 0.1, -1.1], 0.3);
    snd.hurt();
    let fell = 0;
    yield* shot(
      2.7,
      (k, t) => {
        const w = wrist();
        return t < 0.8
          ? {
              pos: [w.x - ux * 0.7 + vx * 0.4, w.y + 0.05, w.z - uz * 0.7 + vz * 0.4],
              look: [w.x, w.y - 0.06, w.z],
              fov: 38,
              hand: 3,
            }
          : {
              pos: [bx - ux * 1.5 + vx * 0.5, 0.34, bz - uz * 1.5 + vz * 0.5],
              look: [mix(bx, mx, 0.5), 0.3 + smooth(0.8, 1.6, t) * 0.12, mix(bz, mz, 0.5)],
              fov: 46,
              hand: 1.6,
            };
      },
      null,
      (t) => {
        if (t > 0.75 && !fell) {
          fell = 1;
          onGround(bx, bz, 0.7);
          snd.clack();
          snd.little();
          sparks(bx, 0.05, bz, 14);
          st.manY = 0;
        }
        if (t > 0.9) {
          // down on his knees, one hand flat on the stones, the face up in the cold light: a man, and hurt
          const k = smooth(0.9, 1.7, t);
          after = kneel(k);
          pose([-0.4 - 0.6 * k, 0.25, -1.3 * k], [-1.0 - 0.3 * k, 0.5 * k, -0.12], 0.3 + 0.6 * k);
          noBreath = k > 0.2;
          man.nod = -0.75 * k;
          X.headlight(mx - ux * 1.3 + vx * 1.1, 1.5, mz - uz * 1.3 + vz * 1.1, 3 * k, 0xc4d2f0);
          if (pulse(t, 1.75)) {
            snd.heavy(0, 1);
            X.shake(0.8);
          }
          if (pulse(t, 2.1)) snd.roar(0.6);
        }
      },
    );
    if (!fell) onGround(bx, bz, 0.7);
    noBreath = false;
    X.headlight(0, 0, 0, 0);
    after = null;
    st.manY = 0;
    man.nod = 0;
    crawl(1);
    C.yaw = atan2(-ux, -uz);
    C.pitch = 0.12;
    px = D.x;
    pz = D.z;
    h.end();
    X.zoom(1.1);
    D.nose = max(D.nose, 80);
    line('H87');
    let has = false,
      t = 0,
      bt = 0,
      cold = 0,
      leap = 0,
      ldx = 0,
      ldz = 0,
      cool = 2.4,
      gave = 0,
      rest = 0,
      called = 0;
    const rows = [
      [3.6, 3, 1, 2.7],
      [-0.4, 3, -1, 2.5],
      [-4.4, 2, 1.25, 2.9],
    ];
    man.v = 0;
    while (true) {
      const dt = h.dt;
      t += dt;
      footwork(dt, (has ? 0.8 : 1) * (cold > 0 ? 0.45 : 1));
      cold -= dt;
      cool -= dt;
      st.foe = man;
      st.barked &&= (has && X.hint('The blade is in your teeth. You can’t bark.'), false);
      goal(has ? 'Take the blade to Hana.' : 'Take the blade in your teeth.');
      if (!has && hypot(D.x - bx, D.z - bz) < 0.62) {
        has = true;
        inJaws();
        snd.clack();
        snd.growl();
      }
      // the crawl: rush, stop, listen, rush
      const hx1 = man.x + sin(man.a) * 1.35,
        hz1 = man.z + cos(man.a) * 1.35, // his head and hands are far in front of his feet
        d = hypot(D.x - hx1, D.z - hz1),
        w = atan2(D.x - man.x, D.z - man.z);
      if (leap > 0) {
        leap -= dt;
        if (leap > 0.34) {
          man.v = 0;
          man.turn(dt, w, 7);
          ldx = sin(man.a);
          ldz = cos(man.a);
          st.manY = mix(st.manY, -0.05, 0.2);
        } else {
          man.v = 6;
          man.x += ldx * dt * 10;
          man.z += ldz * dt * 10;
          st.manY = 0.25 * sin((leap / 0.34) * PI);
          if (d < 0.75 && hurt({ x: man.x, z: man.z }, 1.1))
            yield* struck(
              'He is slow only when he stops to listen. When he hisses, turn away from his line.',
              'He got to you first',
            );
        }
        if (leap <= 0) {
          st.manY = 0;
          cool = 3.4;
          bt = 0;
          rest = 0.9;
        }
      } else {
        bt += dt;
        const c = bt % 2,
          sp = t < 0.9 || (rest -= dt) > 0 ? 0 : c < 1.4 ? 2.95 : 0.15;
        man.turn(dt, w, 3.2);
        man.v = mix(man.v, sp, min(1, dt * 7));
        man.x += sin(man.a) * man.v * dt;
        man.z += cos(man.a) * man.v * dt;
        if (floor(bt * 6) !== floor((bt - dt) * 6) && man.v > 1) snd.slap(pan(man));
        if (c >= 1.4 && c - dt < 1.4) snd.breath(pan(man), 1);
        if (d < 0.55 && t > 1.2 && safe <= 0) {
          if (hurt({ x: hx1, z: hz1 }))
            yield* struck(
              'He crawls faster than you walk. Run, and do not run into the others.',
              'He got to you first',
            );
          rest = 1.6; // he stops and smells the blood
          bt = 0;
          cool = max(cool, 2.2);
        }
        if (cool < 0 && d < 3.4 && d > 1) {
          leap = 1.0;
          snd.roar(0.5);
          snd.scrape(pan(man), 0.4);
        }
      }
      for (const s of seats) push(man, s, 1.1);
      // three rows of them, sliding across the way
      let n = 0;
      for (const [u, m, dir, gap] of rows)
        for (let j = 0; j < m; j++) {
          const s = shades[n++],
            v =
              (((((j - (m - 1) / 2) * gap * 1.15 + dir * t * 0.85 + 60) % (m * gap * 1.15)) + 100) %
                (m * gap * 1.15)) -
              (m * gap * 1.15) / 2,
            [x, z] = W(u + 0.35 * sin(t * 0.7 + s.i), v),
            e = far({ x, z }, D);
          shadeAt(s, x, z, smooth(3, 1.4, e), dt);
          const edge = smooth((m * gap * 1.15) / 2, (m * gap * 1.15) / 2 - 0.5, abs(v));
          s.r.visible = edge > 0.02;
          s.r.position.y = -1.9 * (1 - edge); // they sink into the ground at one end and rise at the other
          if (edge > 0.6 && e < 0.7 && cold <= 0) {
            cold = 1.5;
            snd.whisper(pan(s));
            snd.whine();
            X.shake(0.7);
            for (let i = 0; i < 16; i++)
              emit(D.x, 0.35, D.z, {
                vx: (random() - 0.5) * 2,
                vy: random(),
                vz: (random() - 0.5) * 2,
                drag: 2,
                L: 1,
                s: 0.12,
                a: 0.3,
                c: [0.5, 0.7, 1],
              });
          }
        }
      if (n < 8) shades[7].r.visible = false;
      X.danger(cold > 0 ? 'So cold.' : '', 0.3);
      if (t > 7 && !called) {
        called = 1;
        line('H87');
      }
      H2.turn(dt, atan2(D.x - H2.x, D.z - H2.z), 4);
      const e = far(D, H2);
      if (e < 3) H2.opt = { kneel: 1, pull: 1 };
      st.label = has && e < 1.3 ? 'Give her the blade' : '';
      st.act = st.label ? () => (gave = 1) : null;
      st.wd = {
        s: 'duel',
        ph: 1,
        b: has ? null : { x: bx, z: bz },
        t: H2,
        shades,
        m: { x: hx1, z: hz1 },
        leap,
        ldx,
        ldz,
      };
      yield;
      if (gave) break;
      if (t > 48) {
        st.wd = null;
        X.black(1.2);
        snd.sob(0);
        yield* wait(0.4);
        yield* dead('Too late', 'They reached her first. Run between them, and do not stop.');
      }
    }
    st.label = '';
    st.act = null;
    st.foe = null;
    X.danger('');
    snd.little();
  }

  // c: together
  function* kill() {
    h.begin();
    st.wd = null;
    noShades();
    after = null;
    man.walk();
    st.manY = 0;
    D.lift = D.rear = D.tilt = 0;
    st.foe = null;
    four(0.8);
    centre(0.7, 4.4, 0xffb27a);
    wounds(max(1, min(2, hurtN)));
    H2.stand(RX, -3.4, 0);
    H2.opt = {};
    inHers();
    man.place(RX + 0.3, 3.1, PI);
    man.v = 0;
    dogAt(RX - 0.9, -2.3, 0.2);
    px = D.x;
    pz = D.z;
    h.knife.visible = false;
    // he gets up, one bone at a time
    H2.opt = { pull: 1 };
    X.headlight(RX - 1.1, 1.7, 1.3, 1.3, 0xc4d2f0);
    yield* shot(
      3,
      move(
        [RX - 0.75, 1.15, -4.7],
        [RX - 0.6, 1.2, -4.5],
        [RX + 0.1, 0.8, 2],
        [RX + 0.2, 1.15, 2],
        48,
        42,
        2,
      ),
      null,
      (t) => {
        const k = 1 - smooth(0.7, 2.3, t);
        crawl(k);
        man.pose = { L: [-0.2, 0.3, -0.5], R: [-0.2, 0.3, -0.5], lean: 0.1 * (1 - k) };
        for (const q of [0.8, 1.15, 1.6, 1.9]) if (pulse(t, q)) snd.crack();
        if (pulse(t, 2.3)) snd.roar(0.9);
      },
    );
    man.walk();
    X.headlight(0, 0, 0, 0);
    C.yaw = 0.15;
    C.pitch = 0.1;
    h.end();
    X.zoom(1.05);
    set('come');
    G.cool = 0.4;
    let got = 0,
      choke = 0,
      told = 0;
    while (!got) {
      const dt = h.dt;
      G.t += dt;
      G.cool -= dt;
      footwork(dt);
      st.foe = man;
      man.mode = 'hunt';
      goal('Stop him. Bite his arm!');
      const d = far(man, D),
        dh = far(man, H2);
      if (st.barked) {
        st.barked = false;
        if (d < 3.6 && G.s !== 'reel') {
          snd.hurt();
          set('reel');
          choke = max(0, choke - 0.6);
        }
      }
      if (G.s === 'come') {
        pose([-1.15, 0.12, -0.35], [-1.3, 0.12, -0.3], 0.12);
        if (dh > 0.95) man.go(dt, H2.x, H2.z, 1.55);
        else {
          man.v = 0;
          man.turn(dt, atan2(H2.x - man.x, H2.z - man.z), 8);
          pose([-1.45, -0.08, -0.12], [-1.45, -0.08, -0.12], 0.14);
          H2.opt = { shake: 1, down: -0.3 };
          if (choke === 0) {
            snd.sting();
            snd.whine();
          }
          choke += dt;
        }
        // he has a hand free for a dog in front of him
        if (d < 1.55 && G.cool < 0 && dh > 1.3 && inFront(1.6, 0.9)) {
          set('slashUp');
          snd.breath(pan(man), 1.6);
        }
      } else if (G.s === 'slashUp') {
        man.v = 0;
        pose([-1.0, 1.5, -0.4], [-1.2, 0.1, -0.5], -0.05);
        if (G.t < 0.4) man.turn(dt, atan2(D.x - man.x, D.z - man.z), 7);
        if (G.t > 0.6) {
          set('slash');
          snd.gust(pan(man), 1.6);
        }
      } else if (G.s === 'slash') {
        pose([-1.25, -0.7, -0.1], [-0.8, 0.3, -0.5], 0.2);
        if (G.t < 0.22 && inFront(1.7, 1.05) && hurt(man))
          yield* struck(
            'Do not stand in front of him. Come from the side, when his arms are busy.',
            'He got to you first',
          );
        if (G.t > 0.55) {
          G.cool = 2.2;
          set('come');
        }
      } else if (G.s === 'reel') {
        man.v = 0;
        pose([-1.9, 0.5, -1.3], [-1.7, 0.4, -1.5], -0.25);
        if (G.t < 0.3) man.z += dt * 2.4;
        if (G.t > 0.8) set('come');
      }
      if (man.v > 0.4) steps(man, dt);
      if (d < 0.45) push(D, man, 0.45);
      if (d < 1.4 && G.s !== 'slash') {
        st.label = 'Bite his arm';
        st.act = () => (got = 1);
        if (!told) told = 1;
      } else {
        st.label = '';
        st.act = null;
      }
      H2.turn(dt, atan2(man.x - H2.x, man.z - H2.z), 5);
      st.wd = { s: 'duel', ph: 2, m: man, g: G, h: H2 };
      yield;
      if (choke > 4.2) {
        st.label = '';
        st.act = null;
        h.begin();
        st.wd = null;
        X.black(1.3);
        snd.thunk();
        yield* wait(0.7);
        yield* dead('Hana is gone', 'His hands were on her. Get behind him and bite, fast.');
      }
    }
    st.label = '';
    st.act = null;
    st.foe = null;
    H2.opt = {};
    if (far(man, H2) < 1.7) {
      const w = atan2(H2.x - man.x, H2.z - man.z);
      H2.x = man.x + sin(w) * 1.75;
      H2.z = man.z + cos(w) * 1.75;
    }
    // his other hand closes round Shiro's neck. Then a second dog, that died here, comes out of the west
    lost = wide = 0;
    let yk = -1,
      from = V3(),
      yarm = null;
    const ok = yield* bite(99, true, 1, (dt, good, slip, on) => {
      const o = 1 - armed();
      if (slip > 2 || !on) {
        lost += on ? 0 : dt;
        if (slip > 2 || lost > 1.1) return false;
      } else lost = 0;
      if (good >= 2 && yk < 0) {
        yk = 0;
        from.set(seats[3].x, 0, seats[3].z);
        snd.little();
        X.tint(0.8);
      }
      if (yk >= 0) {
        yk += dt;
        yarm = man.arms[o];
        if (yk < 2) man.pose[side(o)] = [-1.35, -0.45, -0.75]; // round the neck
        Y.m.opacity = smooth(0.7, 1.3, yk);
        const v = at3(yarm.h),
          k = smooth(0.7, 2.05, yk),
          // she ends on the outside of that arm, so nobody hides anybody
          q = [cos(man.a) * yarm.s, -sin(man.a) * yarm.s],
          tx = v.x + q[0] * 0.5,
          tz = v.z + q[1] * 0.5,
          run = atan2(tx - from.x, tz - from.z),
          a = run + wrap(atan2(-q[0], -q[1]) - run) * smooth(1.6, 2.1, yk);
        if (yk > 0.7)
          Y.pose(
            dt,
            mix(from.x, tx, k),
            yk > 1.6 ? mix(0, max(0.1, v.y - 0.62), smooth(1.6, 2.05, yk)) : 0,
            mix(from.z, tz, k),
            a,
            smooth(1.6, 1.8, yk),
            0.5 * smooth(1.6, 2, yk),
          );
        if (pulse2(yk, dt, 0.7)) snd.little();
        if (pulse2(yk, dt, 1.45)) snd.bark();
        if (pulse2(yk, dt, 2.05)) {
          snd.thunk();
          snd.roar(1.2);
          X.flash(0.8);
          X.shake(2);
          X.tint(0);
          line('G24', man);
        }
        if (yk > 1.7) wide ||= 0.01;
        if (yk > 2.05)
          for (const [q, w] of [
            [o, 12],
            [1 - o, 10],
          ])
            man.pose[side(q)] = [-0.75 + 0.1 * sin(h.T * w), 0.95, -0.2];
        if (yk > 3.4) return true;
      }
    });
    if (!ok) {
      if (hurt(man, 0.4)) yield* struck('Hold on, and lean the way he throws you.', 'He got to you first');
      Y.r.visible = false;
      yield* thrown(false);
      yield* dead(
        'You let go',
        'Shiro’s teeth were the only thing between him and Hana. Hold on, and lean with him.',
      );
    }
    yield* finish();
  }
  let lost = 0,
    wide = 0; // the picture opens when Yuki comes
  const pulse2 = (t, dt, k) => t >= k && t - dt < k;

  /* ---------- the end of Genzo ---------- */
  function* finish() {
    h.begin();
    X.noskip(true);
    st.noskip = true;
    st.root = false;
    // in the middle, on his knees, a dog on each arm
    man.place(RX, 0, PI);
    man.v = 0;
    const kA = armed(),
      A = man.arms[kA],
      B = man.arms[1 - kA],
      spread = (j = 0) => {
        pose([-0.75 + j, 0.95, -0.25], [-0.75 - j, 0.95, -0.25], 0.16);
      };
    let hang = true, // Shiro still has the arm
      down = 0;
    const dogs = (dt) => {
      man.root.updateMatrixWorld(true);
      const p = at3(A.h),
        q = at3(B.h);
      if (hang) {
        jaws.on(forearm(A), PI + 0.35);
      }
      const b = atan2(q.x - RX, q.z) + PI;
      Y.pose(dt, q.x - sin(b) * 0.52, max(0, q.y - 0.62), q.z - cos(b) * 0.52, b, 1, 0.35);
    };
    Y.m.opacity = 1;
    H2.stand(RX, -2.9, 0);
    H2.opt = { pull: 1 };
    inHers();
    centre(0.9, 4.2, 0xffc890);
    X.headlight(RX - 1.2, 1.5, -1.6, 0.4, 0xffd9b0);
    snd.heavy(0, 1);
    X.shake(1.4);
    yield* shot(
      3,
      move([RX - 2.7, 1.55, -2.0], [RX - 2.15, 1.35, -1.25], [RX, 0.95, -0.7], [RX, 0.95, -0.45], 54, 46, 2),
      null,
      (t) => {
        down = smooth(0, 0.35, t);
        after = kneel(down);
        spread(0.05 * sin(h.T * 13));
        dogs(h.dt);
        if (pulse(t, 1.25)) line('H88');
        if (t > 0.7) H2.go(h.dt, RX, -0.98, 1.3);
        man.nod = -0.1;
      },
    );
    H2.place(RX, -0.98, 0);
    H2.v = 0;
    // the point is in the cloth. She is not strong enough alone
    snd.thunk();
    X.shake(0.6);
    H2.opt = { pull: 1, shake: 1 };
    line('H115');
    let t = 0,
      now = 0;
    h.end();
    st.root = true;
    while (!now) {
      const dt = h.dt;
      t += dt;
      after = kneel(1);
      spread(0.1 * sin(h.T * 15) * (1 + t * 0.4));
      dogs(dt);
      man.x = RX + 0.02 * sin(h.T * 17);
      H2.z = -0.98 - 0.05 * smooth(0, 3.4, t) - 0.012 * sin(h.T * 23);
      cut([RX - 1.75 + t * 0.05, 1.95, -1.75], [RX - 0.05, 0.86, -0.35], 50 - t * 1.6, 3);
      if (floor(t * 2.2) !== floor((t - dt) * 2.2)) snd.heavy(0, 0.9);
      goal('She is not strong enough alone.');
      st.label = 'Push with her!';
      st.act = () => (now = 1);
      st.wd = { s: 'duel', ph: 3 };
      if (st.barked && t > 0.4) now = 1;
      st.barked = false;
      if (t > 3.8 && !now) {
        goal('');
        st.root = false;
        h.begin();
        st.wd = null;
        after = null;
        st.manY = 0;
        snd.roar(1.3);
        X.black(1.2);
        yield* wait(0.5);
        yield* dead('Not alone', 'She could not push it in by herself. When she calls you, go to her.');
      }
      yield;
    }
    st.label = '';
    st.act = null;
    st.root = false;
    h.begin();
    X.noskip(true);
    st.noskip = true;
    st.wd = null;
    // Shiro lets go of the arm and throws himself against the hilt
    hang = false;
    D.lift = jaws.off();
    const sx = D.x,
      sz = D.z,
      sl = D.lift;
    let hit = 0;
    snd.brace(0.4);
    const wound = V3(),
      chest = () => man.body.localToWorld(V3().set(0, 1.24, 0.1));
    yield* shot(
      1.0,
      move([RX - 1.95, 1.4, -1.75], [RX - 1.7, 1.2, -1.5], [RX - 0.1, 0.75, -0.6], undefined, 50, 42, 3),
      null,
      (t) => {
        const k = smooth(0, 0.42, t);
        after = kneel(1);
        dogs(h.dt);
        D.x = mix(sx, RX - 0.4, k);
        D.z = mix(sz, -1.02, k);
        D.a += wrap(0.62 - D.a) * k;
        D.lift = mix(sl, 0.42, k) + sin(k * PI) * 0.3;
        D.rear = 0.7 * k;
        if (t > 0.4 && !hit) {
          hit = 1;
          H2.z = -0.9;
          snd.hit('stab');
          snd.thunk();
          X.shake(2.4);
          X.flash(0.5);
          blood(chest(), 26, 1);
          man.root.updateMatrixWorld(true);
          wound.copy(chest());
        }
        pose(
          hit ? [-1.2, 0.8, -0.9] : [-0.75, 0.95, -0.25],
          hit ? [-1.2, 0.8, -0.9] : [-0.75, 0.95, -0.25],
          hit ? 0.12 : 0.16,
        );
      },
    );
    wound.copy(chest());
    // everything stops
    X.wind(0);
    st.still = 1;
    snd.hush(3.4, 5);
    snd.bigbell(1.3);
    D.lift = D.rear = 0;
    dogAt(RX - 0.95, -1.5, 0.5);
    H2.place(RX + 0.3, -1.6, -0.2);
    H2.opt = { kneel: 1, down: -0.2 };
    H2.m.root.updateMatrixWorld(true);
    scene.attach(blade);
    blade.position.set(wound.x, wound.y, wound.z - 0.13);
    blade.rotation.set(PI / 2, 0, 0);
    Y.r.visible = false;
    for (let i = 0; i < 40; i++)
      emit(Y.r.position.x, 0.5 + random() * 0.4, Y.r.position.z, {
        vx: random() - 0.5,
        vy: random(),
        vz: random() - 0.5,
        drag: 1,
        L: 1.6,
        s: 0.08,
        c: [1, 1.5, 2.4],
      });
    X.headlight(RX - 0.5, 1.6, -1.25, 1.7, 0xffe6d0);
    centre(0.35, 4.2, 0xffc890);
    const mouth = () => man.head.localToWorld(V3().set(0, 0.06, 0.02));
    let n = 0;
    noBreath = true;
    man.root.rotation.z = 0;
    line('G26', man);
    snd.before(0.55);
    yield* shot(
      3.6,
      (k) => {
        const m = mouth();
        return {
          pos: [m.x - 0.32 + k * 0.12, m.y - 0.06, m.z - 0.78 + k * 0.2],
          look: [m.x, m.y - 0.045, m.z],
          fov: 36 - k * 4,
          hand: 1.6,
        };
      },
      null,
      (t) => {
        after = kneel(1);
        pose([-0.5, 0.5, -1.1], [-0.5, 0.5, -1.1], 0.08);
        man.nod = -0.12 - smooth(1.8, 3.4, t) * 0.3;
        // one stitch, then another, then all of them
        const L = [0.7, 1.35, 1.85, 2.2, 2.45, 2.65, 2.8, 2.92, 3.02];
        while (n < 9 && t > L[n]) snap(n++);
        man.gape = (n / 9) * 1.1;
        if (man.face) man.face.scale.y = 1 + (n / 9) * 0.2;
      },
    );
    noBreath = false;
    centre(0.9, 4.2, 0xffc890);
    // and he screams, for the first time, with his own voice
    line('G27', man);
    snd.burn(4.7);
    X.flash(1.2);
    X.wind(1);
    X.headlight(RX, 1.3, -0.5, 1.6, 0xff8a3a);
    shades.forEach((s) => {
      const [x, z] = spot(s.q, 6.4);
      shadeAt(s, x, z, 0);
    });
    let cr = 0;
    yield* shot(
      6.2,
      (k, t) => ({
        pos: [RX - 0.9 - k * 2.6, 1.0 + k * 0.7, -2.1 - k * 3.4],
        look: [RX, 0.95 + smooth(0.45, 1, k) * 2.4, 0],
        fov: 44 + k * 12,
        hand: 4 * (1 - k),
      }),
      null,
      (t) => {
        after = kneel(1);
        man.gape = 1.6;
        man.nod = -0.5;
        X.shake(1.6 * smooth(4, 0.5, t));
        const r = smooth(0.2, 1.2, t) * 0.13 + clamp((t - 1.2) / 3.5) ** 1.9 * 1.4,
          j = 0.12 * sin(h.T * 31) * smooth(3.6, 1, t);
        wU.value.set(wound.x, wound.y, wound.z, r);
        pose([-1.0 + j, 1.2, -0.3], [-1.0 - j, 1.2, -0.3], -0.12);
        // embers off the edge of the fire, then ash
        const m = t < 4.8 ? 8 : 0;
        for (let i = 0; i < m; i++) {
          const a = random() * 6.3,
            y = clamp(wound.y + (random() - 0.5) * 2 * r, 0.1, 1.5),
            q = 0.12 + random() * 0.18;
          emit(RX + sin(a) * q, y, cos(a) * q, {
            vx: sin(a) * 0.5,
            vy: 0.9 + random() * 1.8,
            vz: cos(a) * 0.5,
            swirl: 3.4,
            drag: 0.6,
            L: 1.4 + random() * 1.6,
            s: i % 3 ? 0.05 : 0.03,
            c: i % 3 ? [0.012, 0.01, 0.01] : [5, 1.5, 0.3],
            k: i % 3 ? 1 : 0,
          });
        }
        while (cr < 13 && t > 1.5 + cr * 0.19) {
          crow(cr++, RX + (random() - 0.5) * 0.4, 0.7 + random() * 0.8, (random() - 0.5) * 0.4);
          snd.slap(random() - 0.5);
        }
        X.headlight(RX, 1.3, -0.5, 1.8 * smooth(5.2, 3.6, t) + 0.05, 0xff8a3a);
        // the others go with him
        shades.forEach((s, i) => {
          if (s.r.visible && t > 1.6 + i * 0.22) {
            s.r.visible = false;
            for (let k = 0; k < 26; k++)
              emit(s.x + (random() - 0.5) * 0.4, random() * 1.8, s.z + (random() - 0.5) * 0.4, {
                vy: 0.4 + random(),
                swirl: 2,
                L: 1.8,
                s: 0.07,
                c: [0.01, 0.01, 0.013],
                k: 1,
              });
          }
        });
        if (t > 5) show(0, 1);
      },
    );
    show(0, 1);
    after = null;
    st.manY = 0;
    man.gape = 0;
    man.nod = 0;
    wU.value.w = 0;
    X.wind(0.05);
    st.still = 0.2;
    four(0.5);
    // the blade is all that is left
    X.score?.mood('grief', 12);
    onGround(RX + 0.05, 0.05, 0);
    let fy = 1.5,
      rang = 0;
    centre(0.5, 4.2, 0xffc890);
    X.headlight(RX - 1, 1, -1, 0.35, 0xffd9b0);
    yield* shot(
      2.6,
      move([RX - 0.75, 0.24, -0.95], [RX - 0.65, 0.26, -0.85], [RX, 0.16, 0], undefined, 40, 34),
      null,
      (t) => {
        fy = max(0.035, 1.05 - 4.9 * t * t);
        blade.position.y = fy;
        blade.rotation.x = PI / 2 + (fy > 0.04 ? t * 9 : 0);
        if (fy < 0.04 && !rang) {
          rang = 1;
          snd.clack();
          snd.little();
          sparks(RX, 0.05, 0, 6);
        }
        if (random() < 0.6)
          emit(RX + (random() - 0.5) * 2, 1.2 + random(), (random() - 0.5) * 2, {
            vy: -0.15,
            swirl: 0.5,
            L: 3,
            s: 0.028,
            c: [0.03, 0.028, 0.028],
            k: 1,
          });
      },
    );
    // Shiro is still standing. Then he is not
    dogAt(RX - 0.85, -1.35, 1.2);
    H2.stand(RX + 0.9, -2.3, -0.75);
    H2.opt = { kneel: 1, down: 0.3 };
    X.headlight(RX - 1.6, 1.5, -0.6, 0.8, 0xffd9b0);
    yield* shot(
      4.2,
      move(
        [RX - 0.1, 0.42, -0.3],
        [RX - 0.25, 0.3, -0.45],
        [RX - 0.75, 0.34, -1.35],
        [RX - 0.75, 0.2, -1.35],
        42,
        36,
      ),
      null,
      (t) => {
        D.tilt = 0.12 * sin(t * 2.2) * (1 - smooth(1.6, 2.4, t));
        D.lie = smooth(1.5, 2.3, t);
        D.sleep = t > 2.9 ? 1 : 0;
        const over = smooth(2.1, 2.75, t);
        if (t > 2.1) D.pose = () => layDown(dog, over);
        if (pulse(t, 0.6)) snd.whine();
        if (pulse(t, 2.1)) {
          snd.heavy(0, 0.7);
          noBreath = true;
        }
      },
    );
    noBreath = false;
    D.pose = null;
    X.noskip(false);
    st.noskip = false;
    X.headlight(0, 0, 0, 0);
    D.lift = D.rear = D.tilt = 0;
    // left as it is for the morning: Shiro lies in the middle with his wounds, Hana kneels, the blade is on the stone.
    // R.heal() cleans his coat for a scene that plays later
    st.still = 0;
    mode = '';
    centre(0);
  }
  let noBreath = false;
  R.wounds = wounds;
  R.heal = () => {
    wounds(0);
    blade.visible = false;
  };
  const later = [];
  const after2 = (t, f) => later.push([t, f]);

  return {
    twins,
    duel,
    reset() {
      clean();
      noBreath = false;
      later.length = 0;
      st.duel = null;
      if (st.clock === '4:44 am') st.clock = null;
    },
    update(dt) {
      if (st.place !== 'rite' && X.worldName() !== 'rite') return;
      for (let i = later.length; i--;) if ((later[i][0] -= dt) < 0) later.splice(i, 1)[0][1]();
      orbs?.forEach((o) => orb(o.x, o.y, o.z, o.k || 1));
      F.m.root.visible = F.on;
      if (F.on) F.animate(dt, h.T);
      if (who === F) H2.talk = 0; // only one mouth moves
      if (mode && !noBreath && (breathT -= dt) < 0) {
        breathT = mode === 'twins' ? 2.1 : 1.7;
        beat++;
        if (H2.root.visible)
          puff(
            H2.m.head.localToWorld(V3().set(0, 0.045, 0.08)),
            H2.a + H2.m.head.rotation.y,
            st.cine ? 0.6 : 1,
          );
        if (!st.hideDog && beat % 2) puff(at3(dog.mouth), D.a, 0.6);
        if (mode === 'duel' && man.root.visible && !F.on)
          puff(man.head.localToWorld(V3().set(0, 0.05, 0.1)), man.a, 1.25);
      }
      threads.forEach((q) => {
        if (!q.m.visible) return;
        q.v.y -= 6 * dt;
        q.m.position.addScaledVector(q.v, dt);
        q.m.rotation.x += dt * 11;
        q.m.rotation.z += dt * 7;
        if ((q.t -= dt) < 0) q.m.visible = false;
      });
      crows.forEach((c) => {
        if (!c.g.visible) return;
        c.t += dt;
        c.v.x *= 1 + dt * 0.5;
        c.v.z *= 1 + dt * 0.5;
        c.g.position.addScaledVector(c.v, dt);
        c.g.rotation.set(-0.45, atan2(c.v.x, c.v.z), 0, 'YXZ');
        const f = sin(c.t * 19 + c.ph) * 0.85;
        c.a.rotation.z = f;
        c.b.rotation.z = -f;
        if (c.t > 7) c.g.visible = false;
      });
      particles(dt);
    },
  };
}
