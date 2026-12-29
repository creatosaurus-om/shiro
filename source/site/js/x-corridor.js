// What the corridors do while he runs through them: dust from the beams, plaster off the walls, lanterns that rock on their feet,
// family pictures that swing, look after him and turn upside down, and things at the side that are gone after half a second.
import * as THREE from 'three';
import { C0, DOOR } from './maze.js';
import { portrait, weld } from './keepsakes.js';
import { mats } from './containers.js';
import { ragBall } from './relics.js';
import { pU } from './gfx.js';
import { clamp, mix, smooth } from './sdf.js';
const { sin, cos, atan2, hypot, PI, max, min, abs, random, floor, round } = Math,
  rnd = (a, b) => a + random() * (b - a),
  STEP = 4.5, // from one picture to the next; everything repeats after four
  QA = 3.4; // from here on he can see it well
export function makeCorridor(h) {
  const { X, D, man, house, snd } = h,
    { scene } = X,
    mz = house.maze,
    o3 = new THREE.Object3D();
  o3.rotation.order = 'YXZ';

  /* ---------- dust ---------- */
  const N = 420,
    P = new Float32Array(N * 3),
    K = new Float32Array(N * 3), // brightness, share of its life, size
    V = [...Array(N)].map(() => ({ x: 0, y: 0, z: 0, t: 0, L: 1, b: 0 })),
    U = { uPx: pU.uPx, k: { value: 0.5 } },
    dg = new THREE.BufferGeometry()
      .setAttribute('position', new THREE.BufferAttribute(P, 3))
      .setAttribute('s', new THREE.BufferAttribute(K, 3)),
    dust = new THREE.Points(
      dg,
      new THREE.ShaderMaterial({
        uniforms: U,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        vertexShader:
          'attribute vec3 s;uniform float uPx,k;varying float a;void main(){vec4 v=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*v;gl_PointSize=clamp(s.z*uPx/-v.z,1.,60.);a=k*s.x*sin(3.14*clamp(s.y,0.,1.))*smoothstep(.35,1.1,-v.z)*smoothstep(15.,8.,-v.z);if(a<.003)gl_Position=vec4(9.);}',
        fragmentShader:
          'varying float a;void main(){gl_FragColor=vec4(vec3(1.,.86,.66)*a*smoothstep(.5,.0,length(gl_PointCoord-.5)),1.);}',
      }),
    );
  K.fill(9);
  dust.frustumCulled = false;
  dust.layers.set(1);
  dust.visible = false;
  let at = 0,
    lit = 1;
  const light = (x, z) =>
      0.16 + 0.84 * max(0, ...mz.lamps.map((l) => (abs(l.x - x) < 4 ? 1 - hypot(l.x - x, l.z - z) / 4 : 0))),
    mote = (x, y, z, vx, vy, vz, L, size, b) => {
      const i = (at = (at + 1) % N);
      P.set([x, y, z], i * 3);
      K.set([size > 0.045 ? b * 0.2 : b * 1.5, 0, size], i * 3); // big ones are only a haze
      Object.assign(V[i], { x: vx, y: vy, z: vz, t: 0, L });
    },
    puff = (x, z, n = 14, y = 0.03) => {
      const b = light(x, z);
      while (n--) {
        const a = random() * 6.3,
          v = rnd(0.2, 1);
        mote(x + sin(a) * 0.05, y, z + cos(a) * 0.05, sin(a) * v, rnd(0.1, 0.5), cos(a) * v, rnd(0.8, 2), rnd(0.02, 0.09), b * 0.5); // prettier-ignore
      }
    };
  let leaks = [];
  const leak = (x, z = rnd(-1, 1), t = rnd(0.6, 1.5)) => leaks.push({ x: floor(x) + 0.5 + rnd(-0.03, 0.03), z, t, b: light(x, z) }); // prettier-ignore

  /* ---------- plaster ---------- */
  const NC = 26,
    chips = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.05, 0.042, 0.014, 5), house.mats.plaster, NC),
    C = [...Array(NC)].map((_, i) => ({ x: 0, y: -9, z: 0, a: i, r: 0, v: 0, w: 0, wait: 0, s: 0.5 + ((i * 0.37) % 1) * 1.1, on: false })); // prettier-ignore
  chips.castShadow = chips.receiveShadow = true;
  chips.frustumCulled = false;
  chips.visible = false;
  let ci = 0;
  const crumble = (x, z, n = 4) => {
    for (let i = 0; i < n; i++)
      Object.assign(C[(ci = (ci + 1) % NC)], { x: x + rnd(-0.3, 0.3), z: z + rnd(-0.06, 0.06), y: rnd(2.1, 2.4), v: 0, r: rnd(0, 6), w: rnd(-9, 9), wait: i * 0.09, on: true, n: 0, first: !i }); // prettier-ignore
  };

  /* ---------- pictures: one mesh for all frames, one for each photograph ---------- */
  const pics = mz.pics,
    inst = [];
  {
    const add = (src, L) =>
      src.children.forEach((c) => {
        if (!c.isMesh) return;
        const I = new THREE.InstancedMesh(c.geometry, c.material, L.length);
        I.castShadow = c.castShadow;
        I.receiveShadow = true;
        scene.add(I);
        inst.push([I, L]);
      });
    for (let f = 0; f < 3; f++)
      for (const w of [true, false]) {
        const L = pics.filter((p) => p.f === f && p.w === w);
        if (L.length) add(weld(portrait(mz.fam[f], 0.34, 0.26, w)), L);
      }
  }
  const hang = () => {
    for (const [I, L] of inst) {
      L.forEach((p, i) => {
        o3.position.set(p.x, 1.45, p.s * (1.215 - abs(sin(p.y)) * 0.24));
        o3.rotation.set(0, (p.s > 0 ? PI : 0) + p.y, p.r + p.a);
        o3.updateMatrix();
        I.setMatrixAt(i, o3.matrix);
      });
      I.instanceMatrix.needsUpdate = true;
    }
  };
  const calm = (p) => Object.assign(p, { y: 0, a: 0, v: 0, up: 0 });
  pics.forEach(calm);
  hang();

  /* ---------- lanterns ---------- */
  const lan = mz.lamps.filter((l) => l.g && l.x > C0 && l.x < DOOR + 2).map((l) => ({ l, a: 0, v: 0, y: l.l.position.y, z: l.l.position.z })); // prettier-ignore
  const stand = (q) => {
    q.l.g.rotation.order = 'XYZ';
    q.l.g.rotation.x = q.a;
    q.l.g.position.y = abs(sin(q.a)) * 0.09;
    q.l.l.position.z = q.z + q.a * 0.6;
  };

  /* ---------- at the side ---------- */
  const skin = new THREE.MeshStandardMaterial({ color: 0x8f877c, roughness: 0.7, emissive: 0x14120f }),
    black = new THREE.MeshStandardMaterial({ color: 0x0c0a09, roughness: 0.9 }),
    side = {},
    G = (n, f) => {
      const g = (side[n] = new THREE.Group());
      g.name = 'side-' + n;
      f((geo, m, x, y, z, rx = 0, rz = 0) => {
        const o = new THREE.Mesh(geo, m);
        o.position.set(x, y, z);
        o.rotation.set(rx, 0, rz);
        g.add(o);
      });
      g.visible = false;
      scene.add(g);
    },
    ball = (x, y, z) => new THREE.SphereGeometry(1, 12, 9).scale(x, y, z);
  // two long hands round the bars of a window, and what stands behind them. It looks along +z
  G('hands', (add) => {
    for (const s of [-1, 1])
      for (let i = 0; i < 4; i++)
        add(new THREE.CapsuleGeometry(0.0115, 0.085 - abs(i - 1.4) * 0.014, 3, 7), skin, s * 0.125, 1.13 + i * 0.031 + (s > 0 ? 0.07 : 0), 0.022, 0, PI / 2 + s * 0.16); // prettier-ignore
    add(ball(0.095, 0.15, 0.028), skin, 0.015, 1.4, -0.012);
    for (const s of [-1, 1]) add(ball(0.022, 0.017, 0.01), black, 0.015 + s * 0.038, 1.43, 0.012);
    add(ball(0.026, 0.05, 0.01), black, 0.015, 1.325, 0.01);
  });
  weld(side.hands);
  // eyes low between the stems
  const eyeM = new THREE.MeshBasicMaterial({ color: 0xbfae70 });
  G('eyes', (add) => {
    for (let i = 0; i < 7; i++)
      for (const s of [-1, 1])
        add(ball(0.011, 0.0085, 0.011), eyeM, (i % 2 ? 1 : -1) * (0.98 + (i % 3) * 0.09) + s * 0.028, 0.24 + ((i * 0.37) % 1) * 0.3, i * 0.42); // prettier-ignore
  });
  weld(side.eyes);
  // rats run from him, too
  const rats = [0, 1, 2].map((i) => {
    G('rat' + i, (add) => {
      add(ball(0.038, 0.036, 0.085), black, 0, 0.042, 0);
      add(ball(0.022, 0.022, 0.045), black, 0, 0.042, 0.095);
      for (const s of [-1, 1]) add(ball(0.013, 0.015, 0.004), black, s * 0.018, 0.066, 0.08);
      add(new THREE.CylinderGeometry(0.006, 0.002, 0.18, 5), skin, 0, 0.03, -0.16, PI / 2);
    });
    weld(side['rat' + i]);
    side['rat' + i].rotation.y = PI / 2;
    return side['rat' + i];
  });
  const rag = ragBall(0.075);
  rag.visible = false;
  scene.add(rag);
  let ev = null,
    todo = [],
    T0 = 0,
    nd = 0,
    nc = 0,
    foot = 0,
    air = 0,
    on = false;
  const act = {
    hands(e) {
      if (e.t === 0) {
        // the window he is running up to
        const n = Math.ceil((D.x + 4.6 - C0 - 2) / STEP);
        e.x = C0 + 2 + n * STEP;
        e.s = random() < 0.5 ? 1 : -1;
        e.w = 0;
      }
      const g = side.hands,
        near = e.x - D.x < QA;
      if (near) e.w += h.dt;
      const k = smooth(0.62, 0.5, e.w);
      g.visible = k > 0.02;
      g.position.set(e.x, (k - 1) * 0.12, e.s * (1.212 + (1 - k) * 0.09));
      g.rotation.y = e.s > 0 ? PI : 0;
      if (e.w > 0.5 && !e.c) {
        e.c = 1;
        snd.creak(e.s * 0.6);
      }
      return e.w > 0.7 || D.x > e.x;
    },
    eyes(e) {
      if (e.t === 0) e.x = D.x + 5;
      const g = side.eyes;
      g.visible = true;
      g.position.set(e.x, 0, 0);
      g.rotation.y = PI / 2;
      eyeM.color.setHex(0xbfae70).multiplyScalar(smooth(0, 0.12, e.t) * smooth(0.75, 0.6, e.t));
      return e.t > 0.75;
    },
    rats(e) {
      if (e.t === 0) {
        e.s = random() < 0.5 ? 1 : -1;
        rats.forEach((r, i) => r.position.set(D.x - 2.7 - i * 0.55, 0, (i === 2 ? -1 : 1) * e.s * (1.08 - i * 0.07)));
      }
      rats.forEach((r, i) => {
        r.visible = true;
        r.position.x += h.dt * (6.6 + i * 0.4);
        r.position.y = abs(sin(e.t * 21 + i)) * 0.022;
        r.rotation.y = PI / 2 + sin(e.t * 9 + i * 2) * 0.12;
      });
      return e.t > 5 || rats[2].position.x > min(D.x + 15, DOOR - 0.4);
    },
    // her ball comes out of the dark at the wall and rolls along with him for a while
    ball(e) {
      if (e.t === 0) {
        e.s = random() < 0.5 ? 1 : -1;
        e.v = 3.1;
        rag.position.set(D.x + 6.5, 0.075, e.s * 1.12);
      }
      e.v = max(0, e.v - h.dt * 0.75);
      const z = e.s * mix(1.12, -0.95, smooth(0, 3.4, e.t));
      rag.visible = true;
      rag.position.x += e.v * h.dt;
      rag.position.z = z;
      rag.position.y = 0.075 + abs(sin(e.t * 7)) * 0.16 * max(0, 1 - e.t * 0.7);
      rag.rotation.z -= (e.v * h.dt) / 0.075;
      if ((e.b = (e.b || 0) + h.dt) > 0.45 && e.t < 1.6) {
        e.b = 0;
        snd.bounce(0.5 - e.t * 0.25, z * 0.5);
      }
      return rag.position.x < D.x - 4;
    },
  };
  const hide = () => {
    for (const k in side) side[k].visible = false;
    rag.visible = false;
    ev = null;
  };

  /* ---------- it moves by itself, so nothing hangs in the air when the corridor ends ---------- */
  dust.onBeforeRender = () => {
    const dt = clamp(h.T - T0, 0, 0.05);
    T0 = h.T;
    if (!dt) return;
    for (const l of leaks) {
      l.t -= dt;
      for (let i = random() < 0.5 ? 1 : 2; i--; )
        mote(l.x + rnd(-0.03, 0.03), 2.36, l.z + rnd(-0.12, 0.12), air * 0.3, rnd(-1.5, -0.3), rnd(-0.06, 0.06), rnd(1.3, 2.3), random() < 0.25 ? rnd(0.06, 0.13) : rnd(0.012, 0.03), l.b); // prettier-ignore
    }
    leaks = leaks.filter((l) => l.t > 0);
    for (let i = 0; i < N; i++) {
      const v = V[i],
        k = i * 3;
      if ((v.t += dt) > v.L) {
        K[k + 1] = 1;
        continue;
      }
      K[k + 1] = v.t / v.L;
      const f = 1 - dt * 1.1;
      v.x = v.x * f + sin(v.t * 5 + i) * dt * 0.12;
      v.z *= f;
      v.y = v.y > 0 ? v.y - dt * 0.6 : v.y;
      P[k] += v.x * dt;
      P[k + 1] = max(0.015, P[k + 1] + v.y * dt);
      P[k + 2] = clamp(P[k + 2] + v.z * dt, -5.7, 5.7);
    }
    dg.attributes.position.needsUpdate = dg.attributes.s.needsUpdate = true;
    C.forEach((c, i) => {
      if (c.on && (c.wait -= dt) < 0) {
        c.v -= 9.8 * dt;
        c.y += c.v * dt;
        c.r += c.w * dt;
        if (c.y < 0.012) {
          c.y = 0.012;
          if (!c.n++) {
            c.v *= -0.24;
            c.w *= 0.5;
            puff(c.x, c.z, c.first ? 9 : 3);
            if (c.first) snd.tock();
          } else {
            c.on = false;
            c.r = round(c.r / PI) * PI;
          }
        }
      }
      o3.position.set(c.x, c.wait > 0 ? -9 : c.y, c.z);
      o3.rotation.set(c.r, c.a, 0);
      const e = X.cam.position;
      // never a stone over the whole picture
      o3.scale.set(c.s, 0.8, c.s * (0.6 + (i % 3) * 0.25)).multiplyScalar(smooth(0.35, 0.8, hypot(e.x - c.x, e.y - c.y, e.z - c.z)) + 0.001);
      o3.updateMatrix();
      chips.setMatrixAt(i, o3.matrix);
    });
    o3.scale.setScalar(1);
    chips.instanceMatrix.needsUpdate = true;
  };
  scene.add(dust, chips);

  return {
    puff,
    leak,
    crumble,
    // list: [[share of the way, name], ...]
    start(list, from = 0) {
      hide();
      todo = (list || []).filter((q) => q[0] > from + 0.02);
      pics.forEach(calm);
      hang();
      on = dust.visible = chips.visible = true;
      nd = nc = 0;
    },
    stop() {
      hide();
      on = dust.visible = chips.visible = false;
      leaks = [];
      K.fill(9);
      V.forEach((v) => (v.t = 9));
      C.forEach((c) => Object.assign(c, { on: false, y: -9 }));
      lan.forEach((q) => stand(Object.assign(q, { a: 0, v: 0 })));
    },
    // the whole corridor has been set back: everything keeps the state it had
    shift(dx) {
      const n = round(-dx / STEP);
      for (let i = 0; i < N; i++) P[i * 3] += dx;
      dg.attributes.position.needsUpdate = true;
      leaks.forEach((l) => (l.x += dx));
      C.forEach((c) => (c.x += dx));
      for (const k in side) side[k].position.x += dx;
      rag.position.x += dx;
      if (ev?.x !== undefined) ev.x += dx;
      pics.forEach((p) => {
        const q = pics.find((q) => q.s === p.s && q.n === p.n + n);
        q ? Object.assign(p, { y: q.y, a: q.a, v: q.v, up: q.up }) : calm(p);
      });
      hang();
      lan.forEach((p) => {
        const q = lan.find((q) => abs(q.l.x + dx - p.l.x) < 0.1);
        Object.assign(p, q ? { a: q.a, v: q.v } : { a: 0, v: 0 });
        stand(p);
      });
    },
    // q: vx how fast he runs, gap how near Genzo is, dark, still (nothing may stir), hall (no pictures), share of the way
    tick(q) {
      if (!on) return;
      const dt = h.dt,
        near = q.still ? 0 : smooth(7, 1.5, q.gap),
        run = q.still ? 0 : clamp(q.vx / 3.4);
      lit = mix(lit, q.still ? 0.1 : 1 - q.dark * 0.75, min(1, dt * 3));
      U.k.value = 0.6 * lit;
      air = run + near * 1.5;
      if (!q.still && abs(D.z) < 1.3) {
        // every stride shakes the house, and his shake it more
        if ((nd -= dt * run * 3.4) < 0) {
          nd = rnd(1.4, 3.4) - near;
          leak(D.x + rnd(2.5, 7));
          if (near > 0.4) leak(D.x + rnd(1, 4));
        }
        if ((nc -= dt * run * 3.4) < 0) {
          nc = rnd(6, 13) - near * 3;
          crumble(D.x + rnd(3, 6), (random() < 0.5 ? 1 : -1) * rnd(0.72, 1.1), 3 + floor(random() * 4));
        }
        // the wind of the chase drives the dust along the boards past him
        if (random() < dt * 26 * near * run) {
          const x = D.x - rnd(0.2, 1.4),
            z = rnd(-1.1, 1.1);
          mote(x, rnd(0.03, 0.5), z, rnd(4, 7), 0.12, 0, rnd(0.5, 1.1), rnd(0.015, 0.05), light(x, z) * 0.8);
        }
      }
      if (q.hall) return;
      let blow = 0;
      if (!q.still && man.root.visible && (foot += man.v * dt) > 1.05) {
        foot = 0;
        blow = 1;
      }
      for (const l of lan) {
        const d = abs(l.l.x - D.x),
          s = l.z > 0 ? 1 : -1;
        if (d < 0.35 && run > 0.5 && !l.p) {
          l.p = 1;
          l.v += s * 1.5;
        } else if (d > 1) l.p = 0;
        if (blow && abs(l.l.x - man.x) < 3) l.v -= s * rnd(0.5, 1.3);
        if (!l.a && !l.v) continue;
        l.v += (-l.a * 95 - l.v * 1.7) * dt;
        l.a = clamp(l.a + l.v * dt, -0.2, 0.2);
        if (abs(l.a) + abs(l.v) < 0.004) l.a = l.v = 0;
        stand(l);
      }
      let moved = 0;
      for (const p of pics) {
        const d = p.x - D.x;
        if (abs(d) > 9) continue;
        if (abs(d) < 0.3 && run > 0.5 && !p.p) {
          p.p = 1;
          p.v += p.s * rnd(1, 2.2);
        } else if (abs(d) > 1) p.p = 0;
        if (blow && abs(p.x - man.x) < 3) p.v += rnd(-1.5, 1.5);
        // first they only swing on their nails; then the faces follow him; at last they hang themselves the wrong way up
        const b = atan2(-d, D.z - p.s * 1.2) - (p.s > 0 ? PI : 0),
          to = q.share > 0.34 && !q.still ? clamp(atan2(sin(b), cos(b)), -0.62, 0.62) : 0;
        p.y = mix(p.y, to, min(1, dt * 3.5));
        if (q.turn && q.share > 0.6 && p.w && !p.up && d > 0 && d < 5 && !q.still) {
          p.up = p.n % 2 ? PI : -PI;
          snd.creak(p.s * 0.6);
        }
        p.v += ((p.up - p.a) * 38 - p.v * (abs(p.up - p.a) > 0.5 ? 6 : 1.8)) * dt;
        p.a += p.v * dt;
        moved = 1;
      }
      if (moved) hang();
      if (ev) {
        if (act[ev.n](ev)) hide();
        else ev.t += dt;
      } else if (todo.length && q.share > todo[0][0] && !q.still && !q.busy && run > 0.5) {
        ev = { n: todo.shift()[1], t: 0 };
      }
    },
  };
}
