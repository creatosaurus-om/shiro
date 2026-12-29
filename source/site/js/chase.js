// The chase. The house stretches, moves its doors and drops everything it owns. Shiro follows Hana's scent through it.
import * as THREE from 'three';
import { M, C0, DOOR, PER, ROOMX, STAIR, SL, HALL, HIDE } from './maze.js';
import { walls, solids } from './house.js';
import { makeArm, cloneBody } from './real.js';
import { bamboo } from './bamboo.js';
import { clamp, mix, smooth } from './sdf.js';
import { makeHaunts } from './haunts.js';
import { sari, portrait, garland, weld } from './keepsakes.js';
import { doubleDoor } from './haveli.js';
import { makeCorridor } from './x-corridor.js';
const { sin, cos, atan2, hypot, PI, max, min, abs, random, floor, sign } = Math;
export function makeChase(h, A) {
  const { X, st, D, C, house, man, H2, snd } = h,
    { scene } = X,
    { shot, move, wait, begin, end, talk, dogAt, face, show, task, fall, after, hint, setDoor } = {
      ...h,
      ...A,
      hint: X.hint,
    },
    NL = String.fromCharCode(8203),
    say = (w, t, s = 3) => X.say(w, t, s, true),
    mz = house.maze,
    sl = h.sl, // the passage between two places
    byName = (n) => mz.doors.find((d) => d.name === n),
    far = (a, b) => hypot(a.x - b.x, a.z - b.z);
  const t4 = (t) => task('Find Hana', t),
    wood = new THREE.MeshStandardMaterial({ color: 0x3a2417, roughness: 0.6 }),
    dk = new THREE.MeshStandardMaterial({ color: 0x24160e, roughness: 0.6 });
  // carved almirahs that come out of the walls
  const almirah = (() => {
    const g = new THREE.Group(),
      box = (w, hh, d, y, z, mm) => {
        const o = new THREE.Mesh(new THREE.BoxGeometry(w, hh, d), mm);
        o.position.set(0, y, z);
        g.add(o);
      },
      doors = doubleDoor(house.mats, 0.72, 1.6);
    box(0.8, 1.8, 0.36, 0.98, 0.18, dk);
    box(0.88, 0.09, 0.45, 1.92, 0.21, wood);
    box(0.62, 0.09, 0.4, 2.0, 0.2, wood);
    box(0.86, 0.1, 0.43, 0.05, 0.2, wood);
    doors.position.set(0, 0.96, 0.39);
    g.add(doors);
    return weld(g);
  })();
  const cups = [...Array(7)].map(() => {
    const g = almirah.clone(true);
    g.children.forEach((c) => (c.castShadow = true));
    g.visible = false;
    scene.add(g);
    return { g, t: -1, w: null };
  });
  const arms = [...Array(12)].map(() => {
    const a = makeArm();
    scene.add(a);
    return { a, t: 0, s: 1, on: false };
  });
  const drop = (l) => {
      const i = solids.indexOf(l);
      if (i >= 0) solids.splice(i, 1);
    },
    dropW = (l) => {
      const i = walls.indexOf(l);
      if (i >= 0) walls.splice(i, 1);
    };
  const gh = h.makeGhost();
  gh.root.visible = false;
  scene.add(gh.root);
  const ht = makeHaunts(
    h,
    {
      // a hand comes out of the wall
      hand: (x, s) =>
        arms
          .filter((a) => !a.on)
          .slice(0, 2)
          .forEach((a, i) => {
            a.on = true;
            a.t = -0.02;
            a.s = s;
            a.a.position.set(x + i * 0.3, 1.15 - i * 0.55, s * 1.5);
            a.a.rotation.set(0.2, s > 0 ? PI : 0, 0);
            a.a.visible = true;
          }),
    },
    gh,
  );
  // the last corridor: the forest has grown into the house
  const bam = new THREE.Group();
  {
    const BB = bamboo(),
      g = BB.stemG(5, 0.54, 1, 10).translate(0, -1.35, 0),
      M1 = BB.mat,
      P = [];
    for (let i = 0; i < 34; i++) {
      const s = i % 2 ? 1 : -1;
      P.push([
        ((i * 0.618) % 1) * PER,
        s * (0.82 + ((i * 0.37) % 1) * 0.42),
        (((i * 0.77) % 1) - 0.5) * 0.22,
        (((i * 0.53) % 1) - 0.5) * 0.2,
      ]);
    }
    for (let i = 0; i < 7; i++)
      P.push([((i * 0.41) % 1) * PER, 0, 0, PI / 2 - 0.12 + (i % 3) * 0.12, 1.95 + (i % 2) * 0.22]);
    const n = 6, // from the door at the beginning to the door at the end, and not a leaf beyond
      B0 = M - 42,
      o = new THREE.Object3D(),
      parts = {};
    // in pieces of five metres: only those in sight (and in the lamplight) are drawn
    for (let k = 0; k < n; k++)
      for (const [x, z, a, b, y] of P) {
        o.position.set(B0 + k * PER + x, y ?? 1.25, z);
        if (!(o.position.x > C0 + 0.6 && o.position.x < DOOR - 0.6)) continue;
        o.rotation.set(y ? PI / 2 - 0.1 + a : a, 0, y ? 0 : b);
        o.updateMatrix();
        (parts[floor(o.position.x / 5)] ??= []).push(o.matrix.clone());
      }
    for (const q of Object.values(parts)) {
      const I = new THREE.InstancedMesh(g, M1, q.length);
      q.forEach((m, i) => I.setMatrixAt(i, m));
      I.castShadow = true;
      bam.add(I);
    }
    let c = 0;
    const L = new THREE.InstancedMesh(BB.leafG.clone().scale(0.6, 0.6, 0.6), BB.leaf, 150 * n);
    for (let k = 0; k < n; k++)
      for (let i = 0; i < 150; i++) {
        const s = i % 2 ? 1 : -1;
        o.position.set(
          B0 + k * PER + ((i * 0.618) % 1) * PER,
          i % 3 ? 1.5 + ((i * 0.29) % 1) * 0.85 : 0.01,
          s * (i % 3 ? 0.55 + ((i * 0.41) % 1) * 0.7 : ((i * 0.41) % 1) * 1.2),
        );
        o.scale.setScalar(o.position.x > C0 + 0.6 && o.position.x < DOOR - 0.6 ? 1 : 0.0001);
        o.rotation.set(i % 3 ? sin(i) * 0.9 : -PI / 2, i * 2.1, cos(i * 3) * 0.8);
        o.updateMatrix();
        L.setMatrixAt(c++, o.matrix);
      }
    L.frustumCulled = false;
    bam.add(L);
    bam.visible = false;
    scene.add(bam);
  }
  const LM = (() => {
    const g = (n) => {
        const q = new THREE.Group();
        q.name = n;
        q.visible = false;
        scene.add(q);
        return q;
      },
      ph = g('photos'),
      cl = g('cloths'),
      fg = g('figures');
    const fam = new THREE.TextureLoader().load(globalThis.TEX?.['family-d'] || 'tex/family-d.webp');
    fam.colorSpace = 'srgb';
    const pm = new THREE.MeshStandardMaterial({ roughness: 0.8, color: 0x9a917c, side: 2, map: fam });
    for (const s of [-1, 1])
      for (let i = 0; i < 3; i++) {
        const m = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 1.83), pm);
        m.position.set(i * 2.7, 1.12, s * 1.19);
        m.rotation.y = s > 0 ? PI : 0;
        ph.add(m);
        const f = portrait(null, 0.01, 0.01, false); // only the carved frame and the flowers
        f.clear();
        for (const [w, hh, x, y] of [
          [2.66, 0.09, 0, 0.95],
          [2.66, 0.09, 0, -0.95],
          [0.09, 1.83, 1.29, 0],
          [0.09, 1.83, -1.29, 0],
        ]) {
          const b = new THREE.Mesh(new THREE.BoxGeometry(w, hh, 0.05), dk);
          b.position.set(x, y, 0);
          f.add(b);
        }
        f.add(garland(2.5, 1.9));
        f.position.copy(m.position);
        f.rotation.copy(m.rotation);
        ph.add(f);
      }
    ph.userData.pm = pm;
    for (let i = 0; i < 9; i++) {
      const m = sari(i, 0.7, 1.5);
      const line = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.008, 2.6), dk);
      m.position.set(i * 0.8, 2.18, (i % 2 ? 1 : -1) * (0.98 + (i % 3) * 0.05));
      m.rotation.set(0, PI / 2, 0, 'YXZ'); // x swings it along the corridor, z across
      m.userData.s = i;
      m.userData.z = m.position.z;
      line.position.set(i * 0.8, 2.19, 0);
      cl.add(m);
      cl.add(line);
      line.userData.s = i;
    }
    for (let i = 0; i < 6; i++) {
      const c = cloneBody(gh.root),
        s = i % 2 ? 1 : -1;
      c.visible = true;
      // six at once: the blanket alone throws the shadow and stands in the wet floor
      c.traverse((q) => q.isMesh && !/hood|dhoti/.test(q.name) && ((q.castShadow = false), q.layers.set(1)));
      c.position.set(i * 1.5, 0, s * 1.0);
      c.rotation.y = i === 5 ? -PI / 2 : s > 0 ? 0 : PI;
      fg.add(c);
    }
    return { photos: ph, cloths: cl, figures: fg };
  })();
  const co = makeCorridor(h); // dust, plaster, pictures, lanterns, things at the side
  const mask = (v) => h.mask?.(v); // his face on her head (nights.js)
  let extraW = [];
  // everything the last place left lying about; the doors stay as they are
  function clean() {
    cups.forEach((c) => {
      c.g.visible = false;
      c.t = -1;
      if (c.w) drop(c.w);
      c.w = null;
    });
    arms.forEach((a) => {
      a.a.visible = false;
      a.on = false;
    });
    extraW.forEach(dropW);
    extraW = [];
    mz.piles.forEach((p) => {
      p.g.visible = false;
    });
    mz.boards.forEach((b) => {
      b.g.visible = false;
    });
    mz.themes.forEach((t) => {
      t.visible = false;
    });
    gh.root.visible = false;
    co.stop();
    bam.visible = false;
    mask(false);
    H2.t0 = 0;
    for (const k in LM) LM[k].visible = false;
  }
  function clearAll() {
    sl.undock();
    clean();
    mz.doors.forEach((d) => {
      d.locked = false;
      setDoor(d, false, true);
    });
    ht.stop();
    st.gold = null;
    st.canHide = false;
    st.lampsOut = false;
    st.root = false;
  }
  function reset() {
    clearAll();
    D.thrift = 1;
    st.ch = null;
  }
  const pan = (q) => clamp(-sin(atan2(q.x - D.x, q.z - D.z) - C.yaw) * 0.95, -0.95, 0.95);
  function enterMaze(x, z, a) {
    if (st.hid) A.leave();
    X.world('maze');
    clearAll();
    dogAt(x, z, a);
    C.yaw = a;
    H2.hide();
    X.rain(false);
    rules();
    show(0, 1);
    A.stop();
  }
  const rules = () => {
      st.still = 0.8;
      st.showLives = true;
      D.free = false;
      D.thrift = 0.2;
      D.voice = 3;
      st.barked = false;
      st.foe = null;
    },
    setMood = (o) => {
      X.dark(o.dark);
      X.tint(o.tint);
      X.wind(o.wind);
    },
    // he is on the other side of the door
    bang = () => {
      for (const [t, v] of [
        [0.35, 1.3],
        [0.8, 1.1],
        [1.15, 1.4],
      ])
        after(t, () => {
          snd.heavy(0, v);
          X.shake(0.35);
        });
      after(1.7, () => snd.breath(0, 1.2));
    };
  // the walls themselves take hold of him
  function* armsCatch() {
    begin();
    st.noskip = true;
    X.noskip(true);
    const a = C.yaw,
      f = [sin(a), cos(a)];
    X.black(0.9);
    snd.brace(0.88);
    yield* h.wait(0.88);
    st.hideDog = true;
    arms.forEach((q, i) => {
      const w = (i / arms.length) * PI * 2;
      q.on = false;
      q.a.visible = true;
      q.a.userData.w = w;
    });
    snd.thunk();
    let t = 0;
    const c = [D.x, 0.95, D.z];
    X.headlight(c[0] + f[0] * 0.25, 1.05, c[2] + f[1] * 0.25, 0.3, 0xffb090);
    while (t < 1.7) {
      t += h.dt;
      arms.forEach((q, i) => {
        const w = q.a.userData.w,
          r = mix(2, 1.16, smooth(i * 0.05, 0.4 + i * 0.05, t)),
          x = cos(w) * r,
          y = sin(w) * r * 0.9;
        q.a.position.set(c[0] + f[0] * 0.55 + f[1] * x, c[1] + y, c[2] + f[1] * 0.55 - f[0] * x);
        q.a.lookAt(c[0] + f[0] * 0.55, c[1], c[2] + f[1] * 0.55);
        q.a.rotateZ(sin(h.T * 11 + i) * 0.2);
      });
      h.cut(
        [c[0] - f[0] * 0.1 * smooth(0.5, 1.6, t), c[1] - 0.3 * smooth(0.8, 1.6, t), c[2]],
        [c[0] + f[0], c[1] - 0.2 * smooth(0.8, 1.6, t), c[2] + f[1]],
        62,
        4,
      );
      if (t > 0.5 && t - h.dt <= 0.5) {
        snd.yelp();
        X.shake(1.3);
        snd.whisper(0);
      }
      if (t > 1.2 && t - h.dt <= 1.2) snd.crack();
      yield;
    }
    X.black(0.8);
    arms.forEach((q) => {
      q.a.visible = false;
    });
    X.headlight(0, 0, 0, 0);
    st.hideDog = false;
    st.noskip = false;
    X.noskip(false);
    end();
    C.yaw = a;
  }
  h.armsCatch = armsCatch;
  // caught: three lives, then the sector starts again
  function* hit(why) {
    X.headlight(0, 0, 0, 0);
    st.lives--;
    snd.presence(0);
    X.danger('');
    st.label = '';
    st.act = null;
    st.foe = null;
    const hid = st.hid;
    if (st.hid) A.leave();
    ht.stop();
    man.four = 0;
    const him = st.byHim,
      c = st.ch || {};
    st.byHim = 0;
    if (c.arms && !him) yield* armsCatch();
    else
      yield* h.nightmare(
        c.arms
          ? ['lift', 'dark', 'leg']
          : {
              corridor: ['leg', 'dark', 'lift'],
              rooms: man.root.visible ? ['dark', 'lift'] : ['hana'],
              stairs: ['fall'],
              stuck: hid ? ['slit'] : ['lift', 'dark'],
              halls: ['rubble', 'leg'],
            }[c.s] || ['dark'],
        hid,
      );
    if (st.lives <= 0) {
      h.fail('He caught you', why, 'still');
      while (true) yield;
    }
    show(0, 1);
    D.nose = max(D.nose, 70);
    X.fade(1);
    say(
      '',
      st.lives === 2
        ? st.ch?.arms && !him
          ? 'Too many hands. You bite until they let go. RUN!'
          : 'His fingers slip off your collar. RUN!'
        : 'Next time, he won’t let go.',
      3,
    );
    return false;
  }
  // live: he walked in here through the last door, so nothing he can see may be touched
  function* sector(cp, body, live) {
    h.save(cp);
    st.lives = max(st.lives || 3, 1);
    if (live) rules();
    while (!(yield* body(live))) live = false;
  }

  /* ---------- the corridor that will not end ---------- */
  // It has a door at each end and "turns" times 18 m in between: when he is far from both, he is set back 18 m, and the wood,
  // the lanterns and everything that chases him with him. So the way he has run and the way still to go are always true.
  function* corridor(o, live) {
    const need = DOOR - C0 + PER * o.turns,
      g0 = live ? 0 : o.g0 || 0;
    let laps = clamp(floor((C0 + g0 - M - 3) / PER), 0, o.turns);
    const Z0 = o.zones[min(o.zones.length - 1, floor((g0 / need) * o.zones.length))],
      now = [...Z0]; // the light as it is: it slides from one stretch into the next
    if (!live) {
      enterMaze(C0 + g0 - laps * PER + (g0 ? 0 : 0.9), 0, PI / 2);
      setMood({ tint: Z0[0], dark: Z0[1], wind: Z0[2] });
      X.fade(1);
    }
    bam.visible = !!o.bam;
    let lm = 0,
      grace = g0 ? 20 : 9,
      armH = 0,
      stuckT = 0,
      zi = -1,
      ap = g0 > need * 0.42 ? 2 : 0,
      gone = g0,
      dip = 0,
      burst = g0 > 0,
      gap = g0 ? 10 : o.gap || 7,
      px = D.x,
      next = g0 + 15,
      fishAt = g0 + 20,
      side = 1,
      armAt = g0 + (o.bam ? 14 : 12),
      calls = o.calls.filter((c) => c[0] * need > g0),
      qs = o.quiet && g0 < need * o.quiet - 6 ? 0 : -1, // the silence: 0 still to come, more than 0 while it lasts
      absent = 0, // he is not there at all before this metre
      vt = 2,
      step = 0,
      big = g0 > need * 0.6 ? 2 : g0 > need * 0.3 ? 1 : 0,
      k = 0,
      cool = 0,
      slow = 0;
    st.ch = { s: 'corridor', arms: o.bam };
    let tm = 0,
      cn = 0,
      cT = 0,
      froz = 0;
    ht.start(o.shows, g0 / need);
    co.start(o.side, g0 / need);
    const last = () => need - gone < 14;
    const dyn = [];
    const shift = (dx) => {
      X.jump(dx);
      px += dx;
      cups.forEach((c) => {
        c.g.position.x += dx;
        if (c.w) {
          c.w[0] += dx;
          c.w[1] += dx;
        }
      });
      arms.forEach((a) => {
        a.a.position.x += dx;
      });
      A.shift(dx);
      ht.shift(dx);
      co.shift(dx);
      man.x += dx;
      for (const k in LM) LM[k].position.x += dx;
      if (gh.root.visible) gh.place(gh.x + dx, gh.z, gh.a);
      if (H2.root.visible) H2.stand(H2.x + dx, H2.z, H2.a ?? PI / 2);
    };
    const endDoor = byName('end'),
      first = byName('start');
    endDoor.locked = first.locked = true;
    let seen0 = false; // he is on the ceiling, and the wind holds its breath
    while (true) {
      const vx = (D.x - px) / max(h.dt, 0.001);
      px = D.x;
      if (laps < o.turns && D.x > M + 21) {
        laps++;
        shift(-PER);
      }
      gone = D.x - C0 + laps * PER;
      // the end only exists once it is the real one
      endDoor.g.visible = endDoor.open || laps === o.turns;
      if (last()) {
        if (o.next) {
          if (!sl.on) sl.dock(DOOR, 0, PI / 2, endDoor);
        } else if (!three[3].open) {
          theme(0);
          setDoor(three[3], true, true);
        }
        if (D.x > DOOR - 2.6 && !endDoor.open) {
          setDoor(endDoor, true);
          snd.slide(1);
        }
      }
      st.ch.left = need - gone;
      {
        const q = gone / need;
        t4(last() ? o.near : gone < g0 + 30 ? o.say : ''); // three different corridors in one
        const Z = o.zones,
          z = Z[min(Z.length - 1, floor(q * Z.length))];
        // the lanterns gutter and come back changed; he never stops seeing where he runs
        dip = max(0, dip - h.dt / 0.9);
        for (let i = 0; i < 4; i++) now[i] = mix(now[i], z[i] || 0, min(1, h.dt * (dip > 0.4 ? 5 : 2)));
        X.tint(now[0]);
        X.dark(mix(now[1], 0.99, smooth(0, 0.35, dip) * (0.72 + 0.28 * sin(h.T * 47))));
        X.wind(seen0 ? 0 : now[2]);
        X.roll(last() ? 0 : now[3]);
        if (z !== Z[zi]) {
          if (zi >= 0) {
            dip = 1;
            snd.clack();
          }
          zi = Z.indexOf(z);
        }
      }
      // a dog who runs straight into a cupboard breaks through it
      grace = max(0, grace - h.dt);
      armH = max(0, armH - h.dt);
      if (grace > 0) gap = max(gap, 2.2);
      {
        const c = cups.find(
          (c) => c.w && D.x < c.w[0] + 0.1 && c.w[0] - D.x < 0.62 && D.z > c.w[2] - 0.3 && D.z < c.w[3] + 0.3,
        );
        stuckT = c && vx < 1 ? stuckT + h.dt : 0;
        if (stuckT > 0.32) {
          stuckT = 0;
          drop(c.w);
          c.w = null;
          c.done = 1;
          snd.crash(0, 0.8);
          snd.yelp();
          X.shake(1);
          D.nose = max(0, D.nose - 6);
          gap = max(1, gap - 2.2);
        }
      }
      co.tick({ vx, gap: burst ? gap : 9, dark: now[1], still: qs > 0 || seen0, share: gone / need, turn: !o.bam, busy: last() || ht.on() || ap === 1 }); // prettier-ignore
      // look back: he is walking
      st.ch.near = gap < 2.8;
      if (o.bam) D.z = clamp(D.z, -0.55, 0.55);
      const seen = ht.tick({
        gone,
        need,
        gap,
        vx,
        narrow: o.bam,
        busy:
          ap === 1 ||
          qs > 0 ||
          gone < absent ||
          !burst ||
          last() ||
          froz > 0 ||
          cups.some((c) => c.t >= 0 && c.g.position.x > D.x - 0.5 && c.g.position.x < D.x + 3),
      });
      // the great silence. The lanterns die, he stops being heard, and then he is right behind Shiro and does nothing at all
      if (qs === 0 && gone > need * o.quiet - 11) next = armAt = max(next, gone + 13);
      if (
        qs === 0 &&
        gone > need * o.quiet &&
        burst &&
        !ht.on() &&
        !last() &&
        !cups.some((c) => c.t >= 0 && c.g.position.x > D.x - 0.4)
      ) {
        qs = 6.4;
        snd.brace(6.3, 3);
        snd.presence(0);
        X.clearSub();
        X.danger('');
        X.headlight(0, 0, 0, 0);
        st.lampsOut = 'hush';
        st.foe = null;
        man.pose = {};
      }
      if (qs > 0) {
        const was = qs;
        qs -= h.dt;
        const once = (t) => was > t && qs <= t;
        next = armAt = max(next, gone + 9);
        gap = 9;
        X.wind(0);
        X.dark(0.985);
        if (once(5.2)) {
          man.walk();
          show(1, 1);
        }
        if (qs < 5.2) {
          man.mode = 'glide';
          man.watch = true;
          man.x = D.x - 0.85 - 0.5 * smooth(3.4, 5.2, qs);
          man.z = mix(man.z, D.z, min(1, h.dt * 6));
          man.a = PI / 2;
          // whoever turns round now sees him: he only stands there
          X.headlight(man.x + 0.7, 1.35, man.z + 0.3, cos(C.yaw - PI / 2) < 0 ? 0.16 : 0, 0xb8c8e8);
        }
        if (once(4.7)) snd.breath(pan(man), 1.9);
        if (once(3.9)) say('', 'Cold iron. Old blood. Right behind you.', 2.6);
        if (once(1.9)) snd.breath(pan(man) * 0.5, 1.2);
        if (qs <= 0) {
          qs = -1;
          st.lampsOut = false;
          X.headlight(0, 0, 0, 0);
          man.watch = false;
          show(0, 1);
          man.walk();
          absent = gone + 11;
          next = armAt = gone + 14;
        }
        yield;
        continue;
      }
      if (gone < absent) gap = 7;
      if (seen.clear) {
        next = max(next, gone + seen.clear);
        armAt = max(armAt, gone + seen.clear);
      }
      seen0 = !!seen.own;
      if (seen.gap) gap = max(gap, seen.gap);
      if (seen.set) gap = seen.set;
      // the house shows what it remembers, once each
      while (lm < o.marks.length && gone > need * o.marks[lm][0]) {
        const [q, n] = o.marks[lm++];
        if (gone > need * q + 6) continue;
        const G = LM[n];
        if (n === 'photos' && X.photo2 && !G.userData.own) {
          G.userData.own = true;
          const t = new THREE.Texture(X.photo2);
          t.colorSpace = 'srgb';
          t.needsUpdate = true;
          G.userData.pm.map = t;
          G.userData.pm.needsUpdate = true;
        }
        G.position.set(D.x + 17, 0, 0); // out of the dark, not out of nothing
        G.visible = true;
        next = max(next, gone + (n === 'photos' ? 16 : 24));
        armAt = max(armAt, gone + 26);
        if (n === 'figures') {
          h.see(1);
          X.wind(0);
          snd.presence(0);
        } else snd.whisper(0);
      }
      for (const k in LM) {
        const G = LM[k];
        if (!G.visible) continue;
        if (G.position.x < D.x - 14) G.visible = false;
        if (k === 'cloths')
          G.children.forEach((c) => {
            if (!c.isGroup) return;
            // never a cloth over the whole picture: it is blown flat against the wall before the camera is there
            const u = c.userData,
              e = G.position.x + c.position.x - X.cam.position.x,
              d = abs(G.position.x + c.position.x - D.x),
              w = burst && qs <= 0 ? smooth(8, 2, gap) : 0,
              f = smooth(0.3, 1.5, abs(e));
            c.scale.x = mix(0.3, 1, f);
            c.position.z = mix(sign(u.z) * 1.17, u.z, f);
            c.rotation.z = sin(h.T * 1.7 + u.s) * 0.07 * f;
            // he drags the air after him, and the cloth with it; Shiro pushes it the way he runs
            u.r = mix(
              u.r || 0,
              d < 0.7 && abs(u.z - D.z) < 0.7
                ? -0.6 * (1 - d / 0.7)
                : w * (0.3 + 0.13 * sin(h.T * 7.3 + u.s * 1.9)) + 0.04 * sin(h.T * 2.1 + u.s),
              min(1, h.dt * 7),
            );
            c.rotation.x = u.r;
          });
      }
      // someone is already standing ahead of you
      if (o.who && ap === 0 && gone > need * 0.42 && !last()) {
        ap = 1;
        A.freeze?.();
        H2.stand(D.x + 16, 0, PI / 2);
        H2.opt = {};
        say('Hana', 'F10', 2.6);
        snd.presence(0);
        next = gone + 20;
        armAt = gone + 22;
      }
      if (ap === 1) {
        const q = H2;
        if (q.x - D.x < 4.4) {
          mask(true);
          q.a = mix(q.a, -PI / 2, min(1, h.dt * 7));
          if (!q.t0) {
            q.t0 = 1;
            snd.presence(0);
            snd.brace(1.2);
            snd.crack();
          }
        }
        if (q.x - D.x < 1.5) {
          q.t0 = 0;
          mask(false);
          H2.hide();
          ap = 2;
          gap = max(gap, 7);
          X.black(0.1);
          snd.sting();
          X.shake(1.4);
        }
      }
      // Genzo keeps coming, a little faster when you are far ahead
      slow = max(0, slow - h.dt);
      cool = max(0, cool - h.dt);
      const gs = slow > 0 ? 1.4 : gap > 8 ? 4.4 : gap > 4.5 ? 3.58 : gap > 2.4 ? 3.3 : 2.85;
      if (vx < 0.4 && burst && froz <= 0) gap -= h.dt * 1.4;
      gap = clamp(gap + (vx - (froz > 0 ? 0 : gs)) * h.dt, 0, 13);
      tm += h.dt;
      if (seen.own || gone < absent) step = 0;
      else if (burst || (!sl.left && gone > 7.5) || (!sl.on && tm > 5 && D.x > C0 + 2.4)) {
        if (!burst) {
          // he comes through the door you came through
          burst = true;
          gap = D.x - C0 + 0.9;
          setDoor(first, true);
          snd.crash(0, 1.1);
          X.shake(0.9);
          for (let i = 0; i < 3; i++) fall('frame', C0 + 1 + i * 0.6, (i - 1) * 0.8, 1.8, 0, 0, i * 0.1);
        }
        if (!man.root.visible) {
          show(1);
          if (!absent) snd.after(0.4, () => snd.roar(1.1));
        }
        man.x = D.x - (seen.show || gap);
        man.z = mix(man.z, D.z * 0.7, min(1, h.dt * 3));
        man.a = PI / 2;
        man.v = froz > 0 ? 0 : gs;
        man.mode = (man.four = max(0, (man.four || 0) - h.dt)) > 0 ? 'crawl' : 'hunt';
        man.twitch = slow > 0 ? 1 : 0;
        if (!seen.show) man.pose = man.four ? {} : { L: [-2.3 + sin(h.T * 9) * 0.15, 0.1, -0.5] };
        st.foe = man;
        snd.presence(clamp(1.1 / (1 + gap * 0.2)), pan(man), 1);
        if ((step += (froz > 0 ? 0 : gs) * h.dt) > 1.05) {
          step = 0;
          snd.heavy(pan(man), 1.1 / (1 + gap * 0.16));
          if (gap < 4) X.shake(0.12);
        }
        if (gap < 0.75) {
          o.g0 = clamp(gone - (o.bam ? 12 : 6), 6, need - 24);
          X.roll(0);
          st.byHim = 1;
          return yield* hit('Don’t stop. Watch for the furniture, and eat roti for energy.');
        }
        X.danger(gap < 2.8 ? NL : '', 1 - gap / 4);
      }
      if (st.barked) {
        st.barked = false;
        if (gap < 5 && cool <= 0) {
          slow = 1.3;
          cool = 5;
          snd.hurt();
          X.shake(0.4);
        }
      }
      // things fall in the way: always leave one side open
      if (gone > next && !last()) {
        next = gone + (o.dense || 15) + random() * 8;
        k++;
        const x = D.x + 9.6,
          r = random();
        if (r < 0.62) {
          const c = cups.find((q) => q.t < 0) || cups[0];
          if (c.w) drop(c.w);
          side = random() < 0.7 ? -side : side;
          c.g.position.set(x, 0, side * 1.74);
          c.g.rotation.set(0, side > 0 ? PI : 0, 0, 'YXZ');
          c.g.position.y = 0;
          c.done = 0;
          c.g.visible = true;
          c.t = 0;
          c.s = side;
          c.w = null;
          snd.creak(pan({ x, z: side }));
        } else
          for (let i = 0; i < 4; i++)
            fall(
              ['pot', 'frame', 'book', 'lamp'][(k + i) % 4],
              x + i * 0.5 - 1,
              (random() - 0.5) * 1.8,
              2.2,
              0,
              0,
              i * 0.1,
            );
      }
      if (gone > armAt && !last()) {
        armAt = gone + 17 + random() * 14;
        const s = random() < 0.5 ? 1 : -1;
        arms
          .filter((a) => !a.on)
          .slice(0, 4)
          .forEach((a, i) => {
            a.on = true;
            a.t = -0.8 - i * 0.1;
            a.s = s;
            a.a.position.set(D.x + 7.5 + i * 0.55, 0.35 + random() * 0.9, s * 1.5);
            a.a.rotation.set(random() * 0.4 - 0.2, s > 0 ? PI : 0, 0);
            a.a.visible = true;
          });
        snd.crack();
        snd.whisper(s * 0.5);
      }
      if (gone > fishAt) {
        fishAt = gone + (o.fish || 44);
        A.plate(D.x + 13, (random() - 0.5) * 1.2);
      }
      if (gone > need * 0.3 && big === 0) {
        big = 1;
        dip = 1;
        say('Genzo', o.line, 2.2);
      }
      if (gone > need * 0.62 && big === 1) {
        big = 2;
        X.wind(o.wind + 0.4);
        if (o.bam) {
          X.flash(1.3);
          snd.thunder(1.2);
        }
      }
      // no number says how far she is: her voice, or the small bell in her hand, is nearer every time
      if (calls.length && gone > need * calls[0][0] && !snd.hushed() && ap !== 1) {
        const id = calls.shift()[1],
          from = { x: D.x + clamp((need - gone) * 0.18, 2.5, 22), z: 0 };
        if (id === 'bell') snd.at('bell_small', { ...from, gain: 0.9 });
        else {
          X.from = from;
          say('Hana', id, 2.4);
        }
      }
      if ((vt -= h.dt) < 0 && !snd.hushed()) {
        vt = 11 + random() * 8;
        random() < 0.5 ? snd.voice(pan(man), 0.9) : snd.breath(pan(man), 1.4);
      }
      cups.forEach((c) => {
        if (c.t < 0) return;
        if (c.t < 1.2) {
          c.t += h.dt;
          const q = clamp((c.t - 0.45) / 0.6);
          c.g.rotation.x = q * q * 1.5 + (c.t < 0.45 ? abs(sin(c.t * 40)) * 0.05 : 0);
          if (c.t >= 0.98 && !c.w && !c.done) {
            c.w = [
              c.g.position.x - 0.42,
              c.g.position.x + 0.42,
              c.s < 0 ? -1.3 : -0.42,
              c.s < 0 ? 0.42 : 1.3,
            ];
            solids.push(c.w);
            snd.crash(pan(c.g.position), 1);
            X.shake(0.6);
            for (const q of [-0.4, 0, 0.4]) co.puff(c.g.position.x + q, -c.s * 0.35, 12);
          }
        }
        // it comes out of the wall, and it breaks down: neither in a single frame
        c.g.position.z = c.s * (1.28 + 0.46 * smooth(0.4, 0, c.t));
        if (c.done) c.g.position.y = max(-0.3, c.g.position.y - h.dt * 2.2);
        if (c.g.position.x < D.x - 7) {
          c.g.visible = false;
          c.t = -1;
          if (c.w) drop(c.w);
          c.w = null;
        }
      });
      arms.forEach((a) => {
        if (!a.on) return;
        {
          const was = a.t;
          a.t += h.dt;
          if (was < 0 && a.t >= 0) snd.scrape(pan(a.a.position), 0.7);
        }
        const e =
          a.t < 0
            ? 0.3 + 0.08 * sin(h.T * 31 + a.a.position.x * 9)
            : 0.3 + 0.7 * smooth(0, 0.2, a.t) - smooth(2.4, 3, a.t);
        a.a.position.z = a.s * (1.55 - e * 0.62);
        a.a.rotation.x = sin(h.T * 7 + a.a.position.x) * 0.25;
        if (a.t > 3 || a.a.position.x < D.x - 6) {
          a.on = false;
          a.a.visible = false;
        }
        if (
          e > 0.8 &&
          abs(a.a.position.x - D.x) < 0.35 &&
          abs(a.a.position.z - a.s * 0.5 - D.z) < 0.42 &&
          armH <= 0 &&
          a.t > 0
        ) {
          armH = 3;
          D.v *= 0.6;
          D.nose = max(0, D.nose - 4);
          X.shake(0.7);
          snd.yelp();
        }
      });
      if (last() && endDoor.open && D.x > DOOR + 0.5) {
        X.roll(0);
        o.g0 = 0;
        if (!o.next) return true;
        const got = yield* o.next(() => {
          man.x = min(man.x + 3.2 * h.dt, D.x - 0.7);
          man.z = mix(man.z, D.z * 0.7, min(1, h.dt * 3));
          return D.x - man.x < 0.75;
        });
        if (got) return true;
        o.g0 = need - 24;
        return yield* hit('Don’t stop at the door. Run straight through.');
      }
      yield;
    }
  }
  /* ---------- three doors ---------- */
  const three = mz.doors.filter((d) => d.name === 'three'),
    OUT = [
      [0, -1],
      [1, 0],
      [0, 1],
      [-1, 0],
    ],
    WAY = [PI, PI / 2, 0, -PI / 2]; // the way he runs through each of them
  let roomAt = 0, // caught in one room: he starts again in the same one
    glow = 0; // the pale light over the middle of the room
  const SEQ = [0, 3, 5], // puppets, bells, the family
    theme = (round) =>
      mz.themes.forEach((t, i) => {
        t.visible = i === SEQ.indexOf(round);
      }),
    // the puppets turn their heads to him, but only those he is not looking at
    turnDolls = () => {
      if (!mz.themes[0].visible) return;
      const c = X.cam.position,
        near = (a) => ((((a + PI) % (2 * PI)) + 2 * PI) % (2 * PI)) - PI;
      let n = 0;
      for (const d of mz.dolls) {
        if (abs(near(atan2(d.x - c.x, d.z - c.z) - C.yaw)) < 0.95) continue;
        const q = clamp(near(atan2(D.x - d.x, D.z - d.z) - d.a), -2.5, 2.5);
        if (abs(q - d.head.rotation.y) > 0.3) {
          d.head.rotation.y = q;
          n++;
        }
      }
      if (n && random() < 0.3) snd.creak((random() - 0.5) * 1.4);
    },
    roomMood = (round) => ({
      dark: round === 4 ? 0.6 : 0.15 + round * 0.05,
      tint: [0.8, 0.3, 0.9, 0.1, 1, 0.6][round],
      wind: 0.15,
    }),
    roomLight = (round, v) => {
      glow = v > glow ? min(v, glow + h.dt * 1.2) : max(v, glow - h.dt * 3);
      X.headlight(ROOMX, 2.1, 0, glow * 1.3, round === 4 ? 0xff5a40 : 0x9fb8e8);
    };
  function* rooms(live) {
    const md = three;
    let round = roomAt;
    if (!live) {
      enterMaze(ROOMX - 3.1, 0, PI / 2);
      setMood(roomMood(round));
      X.fade(1);
      theme(round);
      glow = 0;
    } else {
      // straight out of the corridor; the doors shut between them
      X.mood(roomMood(0), 1.6);
      let end = 0;
      const e = byName('end');
      while (D.x < ROOMX - 2.4 || X.cam.position.x < ROOMX - 3.7) {
        st.pass = { x: ROOMX - 1.5, z: 0 };
        roomLight(0, D.x > ROOMX - 6 ? 0.7 : 0);
        man.x = min(man.x + 3.2 * h.dt, D.x - 1.1);
        if (!end && X.cam.position.x > DOOR + 0.4) {
          end = 1;
          setDoor(e, false);
          snd.slam();
          X.shake(0.8);
          show(0, 1);
          clean();
          bang();
        }
        yield;
      }
      st.pass = null;
      setDoor(md[3], false);
      snd.slam();
      if (!end) {
        setDoor(e, false, true);
        show(0, 1);
        clean();
      }
      bam.visible = false;
    }
    st.foe = null;
    X.danger('');
    snd.presence(0);
    if (!round) say('', 'Three doors. Hana’s scent comes from only one.', 3.2);
    const TL = [22, 19, 17, 16, 15, 20];
    while (round < 6) {
      roomAt = round;
      const nr = SEQ.indexOf(round) + 1;
      const good = round === 5 ? 3 : (random() * 3) | 0,
        bad = [0, 1, 2].filter((i) => i !== good)[(random() * 2) | 0],
        q = (i) => ({ x: md[i].x + OUT[i][0] * 0.7, z: md[i].z + OUT[i][1] * 0.7 });
      if (round === 3) A.plate(ROOMX + 1.4, 1.6);
      st.gold = q(good);
      let t = TL[round],
        on = false,
        vt = 4,
        through = false;
      st.ch = { s: 'rooms', good, round };
      if (round === 5) {
        say('', 'None of these doors smells of her. None of the three.', 3.4);
        after(5, () => roomAt === 5 && !st.cine && say('Genzo', 'G11', 3));
      }
      const come = () => {
        if (!on) return false;
        X.danger('CHOOSE!');
        snd.presence(clamp(1 / (1 + far(man, D) * 0.2)), pan(man), 1);
        man.pose = { L: [-2.3, 0.1, -0.5] };
        man.mode = 'hunt';
        man.go(h.dt, D.x, D.z, 2.3);
        return far(man, D) < 0.8;
      };
      while (true) {
        t -= h.dt;
        roomLight(round, 1);
        turnDolls();
        if (!sl.on) sl.dock(md[good].x, md[good].z, WAY[good], md[good]);
        md.forEach((d, i) => {
          d.locked = i === good ? sl.qa !== d : i === 3 && !on;
        });
        t4(
          X.touch
            ? 'Smell for Hana, choose a door. ' + nr + ' of 3'
            : 'Hold Q to smell for Hana, then choose a door. ' + nr + ' of 3',
        );
        st.foe = on ? man : q(bad);
        if (!on) {
          snd.presence(clamp(0.2 + 0.5 * (1 - t / TL[round])), pan(md[round === 5 ? bad : 3]));
          if (t < 5) X.danger('He’s almost here!');
          if (t <= 0) {
            on = true;
            const i = round === 5 ? bad : 3;
            md[i].locked = false;
            setDoor(md[i], true);
            snd.slam();
            man.place(ROOMX + OUT[i][0] * 4.8, OUT[i][1] * 4.8, WAY[i] + PI);
            show(1);
            snd.after(0.4, () => snd.roar(0.9));
          }
        } else if (come()) return yield* hit('Smell before you choose. The right door carries Hana’s scent.');
        if ((vt -= h.dt) < 0 && round > 2) {
          vt = 6;
          say('Hana?', round === 5 ? 'F09' : 'F08', 2.4);
        }
        let took = -1;
        md.forEach((d, i) => {
          const dx = (D.x - d.x) * OUT[i][0] + (D.z - d.z) * OUT[i][1];
          if (d.open && dx > (i === good ? 0.4 : 0.9)) took = i;
        });
        if (took === good && sl.qa === md[good]) {
          const nx = SEQ[nr] ?? 6,
            out = nx > 5;
          st.gold = null;
          through = yield* sl.pass({
            to: out
              ? { x: STAIR - 6, z: 0, a: PI / 2, door: byName('stair') }
              : { x: md[3].x, z: 0, a: PI / 2, door: md[3] },
            mood: out ? stairMood : roomMood(nx),
            tick: () => {
              roomLight(round, 0);
              return come();
            },
            shut: () => {
              if (on) bang();
              on = false;
              show(0, 1);
              st.foe = null;
              X.danger('');
              snd.presence(0);
              glow = 0;
              X.headlight(0, 0, 0, 0);
              D.nose = min(100, D.nose + 22);
              say('', nx === 3 ? 'Her scent, and wet wood. Then another door.' : '', 2);
            },
            carry: () => {
              md.forEach((d) => {
                if (d !== md[3] || out) setDoor(d, false, true);
              });
              if (!out) theme(nx);
            },
          });
          if (!through) return yield* hit('Smell before you choose. The right door carries Hana’s scent.');
          round = nx;
          break;
        }
        if (took >= 0 && took !== good)
          return yield* hit('He was waiting behind that door. Smell before you choose.');
        yield;
      }
    }
    md.forEach((d) => {
      d.locked = false;
    });
    return true;
  }
  /* ---------- the stairs that only go down ---------- */
  const stairMood = { dark: 0.55, tint: 0.35, wind: 0.1 };
  function* spiral(live) {
    if (!live) {
      enterMaze(STAIR - 1.6, 0, PI / 2);
      setMood(stairMood);
      X.fade(1);
    }
    let loops = 0,
      s = 0,
      told = 0,
      turned = 0;
    const up = byName('stair');
    st.ch = { s: 'stairs' };
    // nothing in here but his own nails on the wood, and one more pair of feet that stops half a second after he does
    st.still = 1;
    snd.presence(0);
    say('', 'Hana’s scent goes down. Follow it.', 2.8);
    st.gold = { x: STAIR + 14, z: 0 };
    let hu = 0,
      went = 0;
    while (true) {
      if (D.x > STAIR + 24) {
        X.jump(-12, 12 * SL);
        A.shift(-12);
        loops++;
        st.ch.loops = loops;
      }
      const back = cos(C.yaw - PI / 2) < 0;
      st.gold = loops < 1 ? { x: D.x + 5, z: 0 } : { x: STAIR - 5.4, z: 0 };
      t4(
        loops < 1
          ? 'Go down.'
          : loops < 3
            ? 'The stairs never end.'
            : 'The stairs never end. Smell for the way out.',
      );
      if ((hu -= h.dt) < 0) {
        hu = 0.6;
        snd.hush(1, 2.5, 0.96);
      }
      if (loops === 1 && told < 1) {
        told = 1;
        say('', 'You passed that lantern before.', 2.6);
      }
      if (loops === 3 && told < 2) {
        told = 2;
        say('Genzo', 'G12', 2.6);
      }
      if (loops === 5 && told < 3) {
        told = 3;
        say('', 'Someone walks when you walk. But he has no smell.', 3.6);
      }
      // he has to see what he runs down: the picture leans with the stairs
      if (D.v > 0.5 && D.x > STAIR - 1) C.pitch = mix(C.pitch, back ? 0.1 : 0.42, min(1, h.dt * 1.5));
      went = D.v > 0.5 ? 0.62 : went - h.dt;
      turned = back ? turned + h.dt : 0;
      if (went > 0 && D.x > STAIR + 1.5 && told < 9 && (s += h.dt) > (D.v > 2.6 ? 0.34 : 0.5)) {
        s = 0;
        snd.heavy(0, 0.62);
      }
      if (turned > 0.9 && told < 9 && loops >= 1) {
        told = 9;
        say('', 'There is no one there. There never was.', 3);
      }
      if (loops > 9) return yield* hit('He wants you to keep running down. Turn around.');
      // the door he came in by leads somewhere else now, and it opens before he is there
      up.locked = true;
      if (loops >= 1 && !sl.on && D.x < STAIR + 7) sl.dock(up.x, up.z, -PI / 2, up);
      if (sl.qa === up) {
        if (back) sl.auto(up, 8);
        if (up.open && sl.along(D) > 0.4) {
          st.gold = null;
          st.still = 0.8;
          yield* sl.pass({
            to: { x: HIDE - 3.5, z: 0, a: PI / 2, door: byName('stuckin') },
            mood: hideMood,
            shut: () => snd.breath(0, 0.8),
          });
          return true;
        }
      }
      yield;
    }
  }
  /* ---------- a stuck door ---------- */
  const hideMood = { dark: 0.6, tint: 0.25, wind: 0 };
  function* stuck(live) {
    if (!live) {
      enterMaze(HIDE - 2.6, 0, PI / 2);
      setMood(hideMood);
      X.fade(1);
      snd.slam();
    }
    const [out, inn] = ['stuck', 'stuckin'].map(byName);
    out.locked = inn.locked = true;
    st.ch = { s: 'stuck' };
    st.canHide = true;
    let t = 8.5;
    say('', 'The next door is jammed. He’s coming. There is no way out.', 3.4);
    const here = () => house.spots.filter((q) => q.x > HIDE - 5 && q.x < HIDE + 5);
    while (t > 0) {
      if (!sl.on) t -= h.dt;
      t4(st.hid ? 'Stay still.' : 'Hide!');
      X.danger(st.hid ? 'Stay still.' : 'HIDE!');
      snd.presence(0.25 + 0.5 * (1 - t / 8.5), pan(inn));
      yield;
    }
    setDoor(inn, true);
    snd.crash(-0.5, 0.8);
    man.place(HIDE - 4, 0, PI / 2);
    show(1);
    let L = here()
      .map((q) => [random(), q])
      .sort((a, b) => a[0] - b[0])
      .map((q) => q[1]);
    L = [{ x: HIDE - 0.6, z: 0.6 }, ...L.slice(0, 2)];
    if (st.hid && !L.includes(st.hid)) L.push(st.hid);
    let i = 0,
      w = 0,
      fs = 0;
    st.barked = false;
    X.moving();
    while (i < L.length) {
      st.foe = man;
      const q = L[i],
        tx = q.yaw === undefined ? q.x : q.x + sin(q.yaw) * 1.0,
        tz = q.yaw === undefined ? q.z : q.z + cos(q.yaw) * 1.0;
      snd.presence(clamp(1.1 / (1 + far(man, D) * 0.22)), pan(man));
      t4(st.hid ? 'Stay still.' : 'Hide!');
      X.danger(st.hid ? 'Don’t bark. Don’t come out.' : '');
      // enough light on him to be a man and not a noise
      if (st.hid) X.headlight(mix(man.x, D.x, 0.4), 1.5, mix(man.z, D.z, 0.4), 0.3, 0x9fb4dc);
      if (!st.hid || st.barked) {
        return yield* hit('Get into a cupboard, a jar or under the table, and stay there until he leaves.');
      }
      if (w > 0) {
        w -= h.dt;
        man.v = 0;
        face(man, q.x, q.z, 5);
        man.pose = { lean: q.yaw !== undefined ? 0.3 * smooth(0, 0.5, w) : 0, L: [-0.3, 0.1, -0.5] };
        if (w <= 0) i++;
      } else if (man.go(h.dt, tx, tz, 1.25)) {
        w = q.yaw === undefined ? 1.2 : 2.1 + random() * 1.4;
        snd.breath(pan(man), 1.6);
        if (q === st.hid) {
          snd.crack();
          say('Genzo', 'G13', 2.4);
        }
      }
      if ((fs += man.v * h.dt) > 0.62) {
        fs = 0;
        snd.heavy(pan(man), 0.9);
        X.shake(0.06);
      }
      yield;
    }
    show(0);
    X.headlight(0, 0, 0, 0);
    snd.puff();
    st.foe = null;
    snd.presence(0);
    X.danger('');
    sl.dock(out.x, out.z, PI / 2, out);
    after(1, () => {
      snd.crack();
      setDoor(out, true);
    });
    while (!out.open || sl.along(D) < 0.4) {
      t4(st.hid ? 'He’s gone. Come out. GO!' : 'The door is open. GO!');
      st.gold = { x: HIDE + 3.8, z: 0 };
      yield;
    }
    st.canHide = false;
    st.gold = null;
    yield* sl.pass({
      to: { x: HALL - 2, z: 0, a: PI / 2, door: byName('hallin') },
      mood: hallMood,
      carry: hallSet,
    });
    return true;
  }
  /* ---------- halls that fall shut ---------- */
  const hallMood = { dark: 0.45, tint: 0.9, wind: 0.5 };
  let good = [];
  // which side is open is decided before the door to the hall is
  const hallSet = () => {
    good = [0, 1, 2].map(() => (random() < 0.5 ? -1 : 1));
    mz.boards.forEach((b) => {
      if (b.s !== good[b.i]) {
        b.g.visible = true;
        extraW.push(b.w);
        walls.push(b.w);
      }
    });
    A.plate(HALL + 14 + 7, 2.4);
    A.plate(HALL + 28 + 1.5, 0.5);
  };
  // his way round each fallen stretch: the open side, never the boarded one
  const around = (p) => {
    const n = clamp(floor((p.x - HALL) / 14), 0, 2),
      x = HALL + n * 14,
      k = p.x - x,
      g = good[n];
    if (p.x < HALL) return { x: HALL + 1, z: 0 };
    if (abs(p.z) < 1.32) {
      if (k > 9) return k < 11.4 && abs(p.z) > 0.5 ? { x: x + 10.8, z: 0 } : { x: x + 17.2, z: 0 };
      return k < 2.95 && abs(p.z) < 0.9 ? { x: x + 3.2, z: 0 } : { x: x + 3.2, z: g * 2.5 };
    }
    if (k < 10.5) return abs(p.z) < 2.2 && k < 9 ? { x: x + 3.2, z: g * 2.5 } : { x: x + 10.8, z: g * 2.5 };
    return { x: x + 10.8, z: 0 };
  };
  function* halls(live) {
    if (!live) {
      enterMaze(HALL - 0.6, 0, PI / 2);
      setMood(hallMood);
      X.fade(1);
      hallSet();
    }
    const out = byName('hallout'),
      inn = byName('hallin'),
      P = 14,
      near = () => {
        const d = far(man, D);
        return on && d < 0.8;
      };
    out.locked = inn.locked = true;
    let on = false,
      step = 0,
      slow = 0,
      n0 = 0,
      t = 0;
    st.ch = { s: 'halls' };
    co.start();
    say('', 'The hall is coming down. Smell for the way around.', 3);
    while (sl.qa !== out || !out.open || sl.along(D) < 0.4) {
      if (n0 > 1 && !sl.on) sl.dock(out.x, out.z, PI / 2, out);
      if (sl.qa === out) sl.auto(out, 1.9);
      t += h.dt;
      const n = clamp(floor((D.x - HALL) / P), 0, 2),
        x = HALL + n * P;
      n0 = n;
      st.ch.good = good[n];
      co.tick({ vx: D.v, gap: on ? far(man, D) : 9, dark: hallMood.dark, hall: 1 });
      st.ch.n = n;
      const p = mz.piles[n];
      if (!p.g.visible && D.x > x + 1.2) {
        p.g.visible = true;
        p.g.position.y = 2.2;
        p.v = 0;
        const w = [x + 6.2, x + 7.8, -1.3, 1.3];
        walls.push(w);
        extraW.push(w);
        snd.creak(0);
        snd.scrape(0, 0.8);
        const from = { x: x + 17 - n * 5, z: good[n] };
        after(2.6, () => {
          if (st.cine) return;
          if (n === 1) snd.at('bell_small', { ...from, gain: 1 });
          else {
            X.from = from;
            say('Hana', n ? 'H60' : 'H61', 2.2);
          }
        });
      }
      mz.piles.forEach((q) => {
        if (q.g.visible && q.g.position.y > 0) {
          q.v += 14 * h.dt;
          q.g.position.y = max(0, q.g.position.y - q.v * h.dt);
          if (q.g.position.y === 0) {
            X.flash(0.7);
            // heard when it lands, not when it lets go
            snd.crash(0, 1.5);
            X.shake(1.5);
            for (let i = 0; i < 5; i++) co.puff(q.x + (i - 2) * 0.45, (i % 3) - 1, 16, 0.2);
            for (const i of [-1.4, 0, 1.3]) co.leak(q.x + i);
          }
        }
      });
      t4('The way is blocked. Go around, through a side room. Smell for Hana.');
      // the sky comes in through the hole in the roof: it falls on what is lying there
      X.headlight(x + 5.2, 2.15, 0, p.g.visible && D.x < x + 9 ? 0.85 : 0, 0xa8c0f0);
      st.gold =
        D.x < x + 4.6 && abs(D.z) < 1.3
          ? { x: x + 3.2, z: good[n] * 1.9 }
          : { x: x + 10.8, z: good[n] * (abs(D.z) > 1.3 ? 1.6 : 1) };
      if (!on && t > 4.5 && !sl.on && D.x > HALL + 1.4) {
        on = true;
        setDoor(inn, true);
        snd.crash(0, 0.9);
        man.place(HALL - 2.6, 0, PI / 2);
        show(1);
        snd.after(0.4, () => snd.roar(1));
      }
      if (on) {
        st.foe = man;
        slow = max(0, slow - h.dt);
        const d = far(man, D);
        if (st.barked) {
          st.barked = false;
          if (d < 4.5 && slow <= 0) {
            slow = 1.6;
            snd.hurt();
            X.shake(0.4);
          }
        }
        const w = X.clear(man, D, 0.2) ? D : around(man);
        man.go(h.dt, w.x, w.z, slow > 0 ? 0.5 : d > 9 ? 3.6 : d > 5 ? 2.7 : 2.25);
        // the second hall he comes through on hands and feet
        man.mode = n === 1 ? 'crawl' : 'hunt';
        man.twitch = slow > 0 ? 1 : 0;
        man.pose = n === 1 ? {} : { L: [-2.3, 0.1, -0.5] };
        snd.presence(clamp(1.1 / (1 + d * 0.2)), pan(man), 1);
        if ((step += man.v * h.dt) > 0.95) {
          step = 0;
          snd.heavy(pan(man), 1 / (1 + d * 0.16));
        }
        st.ch.near = d < 2.8;
        X.danger(d < 2.8 ? NL : '', 1 - d / 4);
        if (d < 0.8 && X.clear(man, D, 0)) return yield* hit('One side is a dead end. Smell for Hana before you open a door.');
      }
      yield;
    }
    st.gold = null;
    X.headlight(0, 0, 0, 0);
    const why = 'One side is a dead end. Smell for Hana before you open a door.';
    const done = yield* sl.pass({
      to: { x: C0, z: 0, a: PI / 2, door: byName('start') },
      mood: { dark: O2.zones[0][1], tint: O2.zones[0][0], wind: O2.zones[0][2] },
      tick: () => {
        man.go(h.dt, D.x, D.z, 2.6);
        snd.presence(clamp(1.1 / (1 + far(man, D) * 0.2)), pan(man), 1);
        return near();
      },
      shut: () => {
        show(0, 1);
        st.foe = null;
        snd.presence(0);
        X.danger('');
        bang();
      },
      carry: () => {
        clean();
        bam.visible = true;
      },
    });
    if (!done) return yield* hit(why);
    return true;
  }
  /* ---------- all of it, in order ---------- */
  // 24 is the family's corridor and has the silence, 29 is the bamboo's. Nothing happens in both of them
  const O1 = {
      turns: 4,
      quiet: 0.45,
      get say() {
        return X.touch
          ? 'RUN! Hold Sprint. Keep away from the walls.'
          : 'RUN! Hold Shift. Keep away from the walls.';
      },
      near: 'A door! Open it!',
      dark: 0.35,
      tint: 0.8,
      wind: 0.4,
      marks: [
        [0.08, 'cloths'],
        [0.31, 'photos'],
      ],
      side: [
        [0.13, 'hands'],
        [0.25, 'ball'],
        [0.6, 'rats'],
      ],
      shows: [
        [0.18, 'shadow'],
        [0.68, 'ceiling'],
        [0.84, 'walls'],
      ],
      line: 'G05',
      calls: [
        [0.05, 'H61'],
        [0.4, 'bell'],
        [0.8, 'H60'],
      ],
      zones: [
        [0.8, 0.35, 0.4, 0],
        [0.05, 0.84, 0.05, 0.05],
        [0.45, 0.2, 0.7, -0.1],
      ],
    },
    O2 = {
      bam: 1,
      turns: 1,
      next: (tick) => sl.pass(A.home(tick)),
      say: 'RUN TO HANA!',
      near: 'THE SHELF ROOM! GO!',
      dark: 0.6,
      tint: 1,
      wind: 0.8,
      who: 'hana',
      marks: [[0.1, 'figures']],
      side: [[0.32, 'eyes']],
      shows: [[0.68, 'back']],
      line: 'G14',
      calls: [
        [0.04, 'bell'],
        [0.64, 'H62'],
      ],
      zones: [
        [0, 0.9, 0.3, 0.04],
        [0.15, 0.72, 0.9, -0.05],
        [1, 0.55, 1.3, 0.06],
      ],
      dense: 9,
      fish: 42,
      gap: 6,
    };
  function* run(from = 0, live = false) {
    if (live) {
      X.wind(0.3);
      bam.visible = false;
      st.lives = 3; // whatever the box puzzle has cost him
    }
    O1.g0 = O2.g0 = roomAt = 0;
    const S = [
      [24, (l) => corridor(O1, l)],
      [25, rooms],
      [26, spiral],
      [27, stuck],
      [28, halls],
      [29, (l) => corridor(O2, l)],
    ];
    for (let i = from; i < S.length; i++) yield* sector(...S[i], live || i > from);
    st.showLives = false;
    st.ch = null;
    D.thrift = 1;
  }
  return {
    run,
    reset,
    clearAll,
    clean,
    mood1: { dark: O1.zones[0][1], tint: O1.zones[0][0], wind: O1.zones[0][2] },
  };
}
