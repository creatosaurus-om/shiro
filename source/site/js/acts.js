// Chapters 2 to 4. Everything here works through the direction helpers that story.js passes in.
import * as THREE from 'three';
import { U, walls } from './house.js';
import { makeKnife } from './people.js';
import { cloneBody } from './real.js';
import { makeRite } from './rite/index.js';
import { paper } from './textures.js';
import { soak } from './props.js';
import { clamp, mix, smooth } from './sdf.js';
import { makeChase } from './chase.js';
import { makeWoods } from './woods.js';
import { makeLab } from './lab.js';
import { makeProwl } from './prowl.js';
import { makeShadow } from './haunts.js';
import { makeNights } from './nights.js';
import { makeSleeve } from './sleeve.js';
import {
  things,
  thali,
  ragBall,
  clockCase,
  NUM,
  wheelBox,
  shrineBell,
  stoneLion,
  saltRing,
} from './relics.js';
import { makeTouches } from './touches.js';
import { makeUpper } from './x-d-upper.js';
import { makeBox, makeDiya } from './containers.js';
import { makeSearch } from './search.js';
import { makeWrong } from './x-d-morning.js';
import { mirrorU } from './gfx.js';
import { gardenBits } from './x-d-garden.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
const { sin, cos, atan2, hypot, PI, max, min, abs, random, floor } = Math,
  far = (a, b) => hypot(a.x - b.x, a.z - b.z),
  u = (x) => x + U;
const std = (color, roughness = 0.6, o = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...o });

export function makeActs(h) {
  const { X, st, D, C, house, man, H2, cat, snd } = h,
    { scene } = X,
    gz = { t: -99, used: {} },
    say = (w, t, s = 3.4) => {
      if (w === 'Genzo') {
        if (h.skipping()) return;
        if (gz.used[t] > h.T - 240) return;
        gz.used[t] = h.T;
        gz.t = h.T;
      }
      X.say(w, t, s, true);
    },
    HUNT = ['G02', 'G04', 'G05', 'G28', 'G30'],
    { shot, move, wait, cut, begin, end, talk, dogAt, dogGo, face, at, show, task } = h;
  h.blackout = X.blackout;

  /* ================= falling things ================= */
  const lathe = (p, m) =>
      new THREE.Mesh(
        new THREE.LatheGeometry(
          p.map((q) => new THREE.Vector2(...q)),
          20,
        ),
        m,
      ),
    wood = std(0x3a2417, 0.6),
    red = std(0x8c1820, 0.7);
  const make = {
    ...things,
    book: () =>
      new THREE.Mesh(
        new THREE.BoxGeometry(0.17, 0.035, 0.23),
        std([0x5a2a22, 0x2c3f58, 0x4a4a32][(random() * 3) | 0], 0.9),
      ),
  };
  let props = [],
    later = [];
  const after = (t, f) => later.push([t, f]);
  function fall(kind, x, z, y = 1.6, vx = 0, vz = 0, wait = 0) {
    after(wait, () => {
      const m = typeof kind === 'string' ? make[kind]() : kind;
      if (typeof kind === 'string') {
        scene.add(m);
        m.position.set(x, y + X.floorY(x), z);
      }
      m.castShadow = true;
      props.push({
        m,
        v: new THREE.Vector3(vx, 0.3, vz),
        w: new THREE.Vector3(random() * 9 - 4, random() * 6 - 3, random() * 9 - 4),
        brittle: kind === 'pot' || kind === 'jar',
        own: typeof kind === 'string',
        b: 0,
      });
    });
  }
  function physics(dt) {
    // what is asked for from inside one of these (after in after) goes into the new list, and is not lost
    const due = later;
    later = [];
    for (const l of due) (l[0] -= dt) > 0 ? later.push(l) : l[1]();
    for (const p of props) {
      if (p.done) continue;
      p.v.y -= 9.8 * dt;
      p.m.position.addScaledVector(p.v, dt);
      p.m.rotation.x += p.w.x * dt;
      p.m.rotation.y += p.w.y * dt;
      p.m.rotation.z += p.w.z * dt;
      const g = X.floorY(p.m.position.x) + 0.03;
      if (p.m.position.y < g) {
        p.m.position.y = g;
        const pan = clamp((p.m.position.x - D.x) * 0.3, -0.8, 0.8),
          k = 1 / (1 + far(p.m.position, D) * 0.2);
        if (p.brittle) {
          p.done = 1;
          p.m.visible = false;
          h.burst(p.m.position.x, g + 0.05, p.m.position.z);
          snd.glass();
          if (k > 0.6) X.shake(0.25);
        } else if (p.v.y < -0.9 && p.b++ < 3) {
          p.v.y *= -0.32;
          p.v.x *= 0.5;
          p.v.z *= 0.5;
          p.w.multiplyScalar(0.45);
          snd.heavy(pan, k * (p.b > 1 ? 0.4 : 1.2));
          if (p.b === 1 && k > 0.5) X.shake(0.3);
        } else {
          p.done = 1;
          p.m.rotation.x = (Math.round(p.m.rotation.x / (PI / 2)) * PI) / 2;
          p.m.rotation.z = (Math.round(p.m.rotation.z / (PI / 2)) * PI) / 2;
        }
      }
    }
  }
  // steel almirahs that come down across the way
  const cup = [0, 1].map(() => {
    const g = new THREE.Group(),
      { g: m, size } = makeBox('almirah', { seed: 31, bare: true });
    m.scale.set(0.84 / size.w, 1.9 / size.h, 0.42 / size.d);
    m.position.z = 0.21;
    g.add(m);
    g.visible = false;
    scene.add(g);
    return { g, t: -1 };
  });
  const topple = (i, x, z, ry) => {
    const c = cup[i];
    c.g.position.set(x, 0, z);
    c.g.rotation.set(0, ry, 0, 'YXZ');
    c.g.visible = true;
    c.t = 0;
    snd.creak(0);
  };
  // Shiro's food
  const fish = [...Array(12)].map(() => {
    const { g, m } = thali();
    g.visible = false;
    scene.add(g);
    return { g, m };
  });
  function food(L) {
    fish.forEach((f, i) => {
      const p = L?.[i];
      f.g.visible = !!p;
      f.on = !!p;
      f.m.forEach((m) => (m.visible = true));
      if (p) f.g.position.set(p[0], 0, p[1]);
    });
  }
  const plate = (x, z) => {
      const f =
        fish.find((q) => !q.g.visible) || fish.slice().sort((a, b) => a.g.position.x - b.g.position.x)[0];
      f.g.visible = f.on = true;
      f.m.forEach((m) => (m.visible = true));
      f.g.position.set(x, X.floorY(x), z);
    },
    shift = (dx) => {
      props.forEach((q) => {
        if (q.m.position.x > 200) q.m.position.x += dx;
      });
      fish.forEach((f) => {
        if (f.g.position.x > 200) f.g.position.x += dx;
      });
    };
  const eatNear = () => {
    for (const f of fish)
      if (f.on && f.g.visible && far(f.g.position, D) < (D.x > 200 ? 0.7 : 0.42) && D.nose < 96) {
        f.on = false;
        f.m.forEach((m) => (m.visible = false));
        D.nose = min(100, D.nose + 55);
        snd.eat();
        after(0.35, () => snd.eat());
        X.hint('Roti with ghee. Your nose clears.');
      }
  };
  // a rag ball, sewn by somebody's mother
  const ball = ragBall();
  ball.visible = false;
  scene.add(ball);

  /* ================= Genzo hunts ================= */
  // hunt = { sp speed, need barks, gap [min,max] seconds, who }
  const hn = { on: false, t: 9, hits: 0, stun: 0, step: 0, vt: 0 };
  function quiet() {
    hn.on = false;
    hn.t = 1e9;
    st.hunt = null;
    st.foe = null;
    pr.on = false;
    pr.s = 'away';
    dim();
    pw.stop();
    X.danger('');
    snd.presence(0);
  }
  function hunt(o) {
    st.hunt = o;
    hn.on = false;
    hn.t = o.first ?? 9;
    hn.hits = 0;
  }
  function strike(x, z) {
    hn.on = true;
    hn.hits = 0;
    hn.stun = 0.9;
    man.place(x, z, atan2(D.x - x, D.z - z));
    show(1);
    man.pose = { L: [-0.2, 0.1, -0.5] };
    snd.breath(clamp(-sin(atan2(x - D.x, z - D.z) - C.yaw), -0.9, 0.9), 1.8);
    snd.boom();
    if (random() < 0.5) snd.voice(0, 0.7);
  }
  function spawn() {
    const me = X.worldName() === 'up',
      t = target(),
      L = Object.keys(X.nodes)
        .filter((k) => (k[0] === 'u') === me && !/stair|yard|hole|Stair|Shut|genIn|gate|grave/.test(k))
        .map((k) => X.nodes[k])
        .filter((n) => {
          const d = hypot(n[0] - t.x, n[1] - t.z);
          return d > 3.2 && d < 9 && hypot(n[0] - D.x, n[1] - D.z) > 2.4;
        });
    if (!L.length) {
      hn.t = 2;
      return;
    }
    const n = L[(random() * L.length) | 0];
    strike(n[0], n[1]);
    if (!st.warned) {
      st.warned = 1;
      X.hint('He is near. Bark at him when you can see him.');
    }
  }
  /* Genzo prowls. You hear him before he comes; if he sees you he runs; hide and he passes.
     away -> coming (seconds to hide) -> patrol -> away,  or  patrol -> chase -> search -> away */
  const pr = {
      on: false,
      s: 'away',
      t: 12,
      L: [],
      i: 0,
      wait: 0,
      see: 0,
      lost: 0,
      step: 0,
      stepT: 0.62,
      kind: '',
      gz: 0,
      last: null,
      seenT: 9,
      look: 0,
      gap: [15, 26],
      visits: 0,
      vt: 3,
    },
    PN = 'bed hallW hallM hallE altar kitchen living genkan uM uW uE uDoll uKiku uBath uStor uStudy'.split(
      ' ',
    );
  const pan = (q) => clamp(-sin(atan2(q.x - D.x, q.z - D.z) - C.yaw) * 0.95, -0.95, 0.95),
    rooms = () =>
      PN.filter((k) => (k[0] === 'u') === D.x < -80).map((k) => ({ x: X.nodes[k][0], z: X.nodes[k][1] })),
    inside = (q) => X.clear(q, D, 0) && far(q, D) < 9;
  // 40 to 90 seconds between two visits; the small signs fill the time between
  const lull = () => (42 + random() * 46) * (1 - 0.5 * (st.bold || 0)),
    prowl = (o = {}) => {
      Object.assign(pr, {
        on: true,
        s: 'away',
        t: o.first ? o.first * (0.7 + random() * 1.1) : lull(),
        visits: 0,
      });
      st.hunt = null;
    };
  const home = () => {
      if (st.hanaHid) {
        st.hanaHid = 0;
        H2.root.visible = true;
        H2.opt = {};
      }
    },
    rest = (t) => {
      show(0);
      pw.stop();
      pr.s = 'away';
      pr.exit = pr.want = null;
      pr.feint = pr.roll = undefined;
      pr.t = t ?? (/visit|silent/.test(pr.kind) ? lull() : 30 + random() * 30);
      st.foe = null;
      snd.presence(0);
      X.danger('');
      dim();
      home();
    };
  // the nearest hiding place glows, one and the same until another is clearly nearer
  let lamp = null;
  const cost = (q) => {
    const p = { x: q.x + sin(q.yaw) * 0.6, z: q.z + cos(q.yaw) * 0.6 };
    return (
      far(p, D) +
      (X.clear(p, D, 0) ? 0 : 3) +
      (man.root.visible ? max(0, 3.2 - far(p, man)) * 1.5 : 0) -
      (q === lamp ? 1.6 : 0)
    );
  };
  function refuge() {
    if (st.hid) {
      if (lamp) dim();
      return null;
    }
    lamp = pr.nook
      ? pr.nook(lamp)
      : house.spots
          .filter((q) => q.x < 60 && q.x < -80 === D.x < -80)
          .map((q) => [cost(q), q])
          .sort((a, b) => a[0] - b[0])[0]?.[1];
    if (!lamp) return null;
    const f = [sin(lamp.yaw), cos(lamp.yaw)],
      k = 0.5 + 0.5 * sin(h.T * 2.4);
    mark.visible = true;
    mark.position.set(lamp.x + f[0] * 0.55, X.floorY(lamp.x) + 0.02, lamp.z + f[1] * 0.55);
    mark.material.opacity = 0.5 + 0.25 * k;
    const low = /table|desk|bed/.test(lamp.kind);
    // seen through walls too: there is only one, and it says where
    pw.halo(
      lamp.x + f[0] * 0.35,
      X.floorY(lamp.x) + (low ? 0.3 : 0.75),
      lamp.z + f[1] * 0.35,
      // a small light when it is close: never a ball over the picture
      (low ? 1.2 : 1.7) * clamp(hypot(X.cam.position.x - lamp.x, X.cam.position.z - lamp.z) / 5, 0.35, 1),
      (st.vision ? 0.1 : 0.34) * (1 + 0.5 * k),
      0xffb45a,
      false,
    );
    X.headlight(
      lamp.x + f[0] * 0.6,
      X.floorY(lamp.x) + (low ? 0.3 : 0.8),
      lamp.z + f[1] * 0.6,
      (0.42 + 0.12 * k) * (pr.nook ? clamp(far(D, lamp) / 3.5, 0.25, 1) : 1),
      0xffc87a,
    );
    return lamp;
  }
  const dim = () => {
    if (!lamp) return;
    lamp = null;
    mark.visible = false;
    pw.halo();
    X.headlight(0, 0, 0, 0);
  };
  const pw = makeProwl(h, {
    pr,
    say,
    after,
    setDoor: (...a) => setDoor(...a),
    face,
    pan,
    rooms,
    fall,
    nights: () => nights,
  });
  // what he does next is what he has done least
  const done = {};
  function event() {
    const L = ['visit', 'silent', 'pass', 'fake', 'watch']
        .filter((q) => q !== pr.kind)
        .map((q) => [(done[q] || 0) + random() * 1.1 - (q === 'visit' ? 0.7 : 0), q])
        .sort((a, b) => a[0] - b[0]),
      k = L[0][1];
    done[k] = (done[k] || 0) + 1;
    pw.endSign();
    k === 'watch' ? watch() : coming(4 + random() * 4, null, k);
  }
  function watch() {
    const L = rooms()
      .concat([{ x: D.x + sin(C.yaw) * -5, z: D.z }])
      .filter((q) => far(q, D) > 4 && far(q, D) < 11 && X.clear(q, D, 0));
    if (!L.length) {
      pr.t = 5;
      return;
    }
    const q = L[(random() * L.length) | 0];
    pr.kind = 'watch';
    pr.s = 'watch';
    pr.t = 6 + random() * 9;
    pr.gz = 0;
    man.place(q.x, q.z, atan2(D.x - q.x, D.z - q.z));
    man.pose = { L: [-0.1, 0.08, -0.2] };
    show(1, 1);
    // with his back to you. Only the head comes round, when you have seen him
    man.mode = 'still';
    man.a += PI - (random() < 0.5 ? 0.5 : -0.5);
  }
  function calm(t = 12) {
    show(0, 1);
    hn.on = false;
    if (pr.on) {
      pr.s = 'away';
      pr.t = max(pr.t, t);
    }
    pw.stop();
    pw.endSign();
    pr.see = 0;
    st.foe = null;
    X.danger('');
    dim();
    snd.presence(0);
    if (st.hid) leave();
    if (st.hanaHid) {
      st.hanaHid = 0;
      H2.root.visible = true;
      H2.opt = {};
    }
  }
  function coming(sec = 6, from, kind = 'visit') {
    pr.kind = kind;
    pr.roll = undefined;
    pw.endSign();
    const hush = kind === 'silent';
    const L = rooms()
        .map((q) => [far(q, D), q])
        .sort((a, b) => a[0] - b[0]),
      away = L.filter((q) => q[0] > 6 && !inside(q[1])),
      mid = L.filter((q) => q[0] > 4 && !inside(q[1]));
    if (!away.length) away.push(...mid);
    pr.from = from || (away.length ? away[(random() * min(2, away.length)) | 0] : L[L.length - 1])[1];
    pr.s = 'coming';
    pr.t = pr.t0 = sec;
    pr.on = true;
    snd.creak(pan(pr.from));
    if (!hush) snd.scrape(pan(pr.from), 1);
    if (H2.root.visible && !H2.lie && !hush) {
      st.hanaHid = 1;
      if (random() < 0.7) say('Hana', 'H29', 2);
    }
    if (!st.warned) {
      st.warned = 1;
      X.hint(
        X.touch
          ? 'Hide: under the charpai, in an almirah, in a big matka. Tap the button.'
          : 'Hide: under the charpai, in an almirah, in a big matka. Press E.',
      );
    }
  }
  // the last thing he does is walk away, to a room you cannot see from here
  const exitTo = () => {
    const L = rooms().sort((a, b) => far(b, D) - far(a, D)),
      q = pr.exit || L.find((q) => !X.clear(q, D, 0)) || L[0];
    return { x: q.x, z: q.z, out: 1 };
  };
  function plan() {
    const R = [];
    if (st.hid) {
      const g = st.hid,
        f = [sin(g.yaw), cos(g.yaw)],
        c = { x: g.x + f[0] * 0.9, z: g.z + f[1] * 0.9 },
        k = random() < 0.5 ? 1 : -1,
        P = (v) => ({ x: g.x + f[0] * 1.3 + f[1] * v, z: g.z + f[1] * 1.3 - f[0] * v, cross: 1 }),
        a = P(k * 1.15),
        b = P(-k * 1.15),
        ok = (q) => X.clear(c, q, 0.2),
        look = pr.kind !== 'pass' && (pr.roll ??= pw.peek(pr.found0));
      if (ok(a)) R.push(a);
      if (!look && pr.kind === 'pass' && ok(b)) R.push(b);
      if (!R.length) R.push({ ...c, x: g.x + f[0] * 1.2, z: g.z + f[1] * 1.2, cross: 1 });
      // once played it is not played again in this visit
      if (look)
        R.push({ ...pw.room(g, 1.3), play: () => ((pr.roll = false), pw.choose(g, pr.want)) });
      else if (pr.kind !== 'pass')
        R.push({ ...pw.room(g, 1.3), play: () => ((pr.feint ?? random() < 0.1) ? pw.feign(g) : pw.quiet(g)) });
    } else {
      // through the rooms, stopping to listen at a shut door or to look under something
      const L = rooms(),
        near1 = L.slice().sort((a, b) => far(a, D) - far(b, D)),
        mix1 = L.slice().sort(() => random() - 0.5),
        n = pr.kind === 'pass' ? 2 : 2 + ((random() * 3) | 0);
      if (pr.kind !== 'pass' && random() < 0.45) R.push(near1[0]);
      for (const q of mix1) if (R.length < n && !R.includes(q)) R.push(q);
      const here = (q) => q.x < 60 && q.x < -80 === D.x < -80,
        d = house.doors.filter((q) => here(q) && !q.open && !q.locked)[0],
        u = house.spots.filter((q) => here(q) && !/bed/.test(q.kind)).sort(() => random() - 0.5)[0];
      if (pr.kind !== 'pass') {
        if (u)
          R.splice(1, 0, { x: u.x + sin(u.yaw) * 1.15, z: u.z + cos(u.yaw) * 1.15, play: () => pw.stoop(u) });
        if (d) {
          const s = d.ax ? [man.x < d.x ? -0.75 : 0.75, 0] : [0, man.z < d.z ? -0.75 : 0.75];
          R.splice(random() < 0.5 ? 0 : 1, 0, {
            x: d.x + s[0] * 1.6,
            z: d.z + s[1] * 1.6,
            play: () => pw.listen(d),
          });
        }
      }
    }
    R.push(exitTo());
    if (pr.sc) pw.stop();
    pr.look = man.look = 0;
    pr.L = R;
    pr.i = 0;
    pr.wait = 0;
    pr.sp = 1.05 + random() * 0.5 + 0.3 * (st.bold || 0);
  }
  const chase = () => {
    if (pr.s === 'chase') return;
    pr.s = 'chase';
    pr.lost = pr.foundT = 0;
    pr.four = (pr.nCh = (pr.nCh || 0) + 1) % 3 === 0; // every third time he comes on hands and feet
    pr.stun = 1.1;
    pr.look = 0;
    pw.stop();
    if (!man.root.visible) show(1); // out of the picture in one of his plays: you must see who runs after you
    snd.sting();
    snd.after(0.55, () => snd.roar(0.9));
    X.shake(0.8);
    X.hint('He saw you! RUN!');
  };
  // it is lost: the story stands still until he tries again
  function* over() {
    while (true) yield;
  }
  function catchDog() {
    if (st.hid) leave();
    X.danger('');
    snd.presence(0);
    pw.stop();
    st.lives--;
    pr.s = 'away';
    pr.t = 40;
    st.foe = null;
    show(0, 1);
    st.label = '';
    st.act = null;
    if (st.lives <= 0) {
      pr.on = false;
      const end = (k) =>
        h.fail(
          'He caught you',
          'Hide before he sees you. Under a charpai or a table, in an almirah or a big matka, you are safe if he isn’t watching.',
          k,
        );
      if (X.jumps() && !st.force)
        st.force = (function* () {
          yield* pw.seize(() => end('still'));
          yield* over();
        })();
      else {
        end('drag');
        st.force = over();
      }
      return;
    }
    st.nCatch = (st.nCatch || 0) + 1;
    if (st.force) return void X.lunge(() => calm(24), 'drag');
    st.force = nightmare(pw.dropAt());
  }
  // one of several short nightmares, then his back, walking out. Something is gone afterwards
  function* nightmare(q) {
    X.hush();
    if (X.jumps() && st.nCatch % 2) yield* pw.seize();
    else if (X.jumps()) yield* h.nightmare(['lift', 'leg', 'dark', 'above']);
    X.black(0.5);
    snd.presence(0);
    calm(24);
    D.nose = min(D.nose, 35);
    const lost = sr.robbed();
    if (H2.root.visible && !H2.lie) H2.place(q.x + 0.5, q.z + 0.3, 0);
    yield* pw.leaves(
      q,
      lost
        ? `He took ${lost} with him, and hid it somewhere else.`
        : st.lives === 2
          ? 'He is not in a hurry. He has all night.'
          : 'Next time, he won’t let go.',
    );
    if (pr.on) rest(26);
  }
  function enter(q) {
    st.hid = q;
    st.hideDog = true;
    D.v = 0;
    C.yaw = q.yaw;
    C.pitch = 0.05;
    snd.creak(0);
    pw.inside(q);
    if (pr.own) pr.found = pr.own(q);
    else if (pr.s === 'chase' && pr.seenT < 0.35 && far(man, D) < 5) pr.found = 1;
    else {
      pr.found = 0;
      if (pr.s === 'chase') {
        pr.s = 'search';
        plan();
      } else if (pr.s === 'patrol') plan();
    }
  }
  function leave() {
    const q = st.hid;
    if (!q) return;
    st.hid = null;
    st.hideDog = false;
    X.CAM.on = false;
    pw.outside();
    D.x = q.x + sin(q.yaw) * 0.62;
    D.z = q.z + cos(q.yaw) * 0.62;
    D.a = C.yaw = q.yaw;
    snd.creak(0);
  }
  const noise = (r, k = 0.25) => {
    if (!pr.on) return;
    if (pr.s === 'guard') return sr.heard(r);
    if (pr.s === 'away') {
      if (r > 8) {
        pr.t = min(pr.t, 1.5 + random() * 3);
        pr.kind = 'watch';
      } else pr.t -= k;
    } else if ((pr.s === 'patrol' || pr.s === 'search') && far(man, D) < r) {
      if (st.hid) {
        pr.found = 1;
        chase();
      } else {
        pw.stop();
        // one place to look at, however long you run: the newest
        pr.L.splice(pr.i, pr.L[pr.i]?.ear ? 1 : 0, { x: D.x, z: D.z, ear: 1 });
        pr.wait = 0;
      }
    }
  };
  // one order at a time, and it stays until it is done
  const warn = (t, k) => {
    X.danger(t, k, !st.hid);
    refuge();
  };
  function prowling(dt) {
    if (st.cine) {
      if (lamp) dim();
      if (pr.on) {
        X.danger('');
        snd.presence(0);
      }
      return;
    }
    if (!pr.on && !st.canHide && !st.hid) return;
    // Hana slips out of sight, and comes back when it is quiet
    if (st.hanaHid === 1) {
      const q = house.spots
        .filter((k) => k.x < -80 === H2.x < -80 && k !== st.hid)
        .sort((a, b) => far(a, H2) - far(b, H2))[0];
      if (q) {
        h.guide(H2, q, 2.7);
        if (far(H2, q) < 0.75 || pr.s === 'patrol') {
          H2.root.visible = false;
          st.hanaHid = 2;
        }
      }
    }
    if (st.hid) {
      const q = st.hid,
        d = ((((C.yaw - q.yaw + PI) % (2 * PI)) + 2 * PI) % (2 * PI)) - PI;
      C.yaw = q.yaw + clamp(d, -1.25, 1.25);
      const e = pw.eyes(q);
      cut(e, [e[0] + sin(C.yaw), e[1] + 0.12 - C.pitch * 0.6, e[2] + cos(C.yaw)], 64, 1);
      pw.hiding(dt, st.foe ? clamp(1.3 - far(man, D) * 0.2) : 0);
      if (!pr.found) {
        st.label = 'Come out';
        st.act = leave;
      } else {
        st.label = '';
        st.act = null;
      }
    } else {
      const q = house.spots.map((k) => [hypot(k.x - D.x, k.z - D.z), k]).sort((a, b) => a[0] - b[0])[0];
      if (st.label && (pr.s === 'chase' || (pr.s !== 'away' && q[0] < 1.05))) {
        st.label = '';
        st.act = null;
      }
      if (!st.label && q[0] < (q[1].kind === 'table' ? 1.05 : 0.82)) {
        st.label = q[1].name;
        st.act = () => enter(q[1]);
      }
      if (D.run && D.v > 2.6) noise(5.5, dt * 15);
    }
    if (!pr.on) return;
    if (pr.s === 'away') {
      st.foe = null;
      snd.presence(0);
      if ((pr.t -= dt) < 0) event();
      X.danger('');
      return;
    }
    if (pr.s === 'guard') return sr.guard(dt);
    if (pr.s === 'watch') {
      man.watch = pr.gz > 0.35;
      pr.t -= dt;
      const w = abs(((((atan2(man.x - D.x, man.z - D.z) - C.yaw + PI) % (2 * PI)) + 2 * PI) % (2 * PI)) - PI),
        d = far(man, D);
      if (w < 0.45 && X.clear(man, D, 0)) {
        if (!pr.gz) {
          snd.boom();
          X.shake(0.2);
        }
        pr.gz += dt;
      }
      if ((d < 2.3 && X.clear(man, D, 0)) || (pr.gz > 2.4 && random() < dt * 0.4)) {
        pr.last = { x: D.x, z: D.z };
        chase();
        return;
      }
      if (pr.gz > 3 || pr.t < 0) {
        X.black(0.16);
        snd.clack();
        show(0, 1);
        rest(12 + random() * 40);
      }
      return;
    }
    if (pr.s === 'coming') {
      pr.t -= dt;
      const k = 1 - pr.t / pr.t0,
        q = pr.kind === 'silent' ? 0.3 : 1;
      snd.presence((0.2 + 0.44 * k) * q, pan(pr.from), 0);
      if ((pr.step += dt) > pr.stepT) {
        pr.step = 0;
        pr.stepT = 0.5 + random() * 0.35;
        if (q === 1) snd.heavy(pan(pr.from), 0.25 + k * 0.5);
      }
      warn(q < 1 ? '' : st.hid ? 'Stay still.' : 'HIDE. Go to the light.', k);
      if (st.hid) pr.t = min(pr.t, 2.4); // nobody waits in the dark for nothing
      if (pr.t > 0) return;
      if (pr.kind === 'fake') {
        rest(6 + random() * 45);
        if (st.hid) X.hint('Nothing. The sound just stops.');
        return;
      }
      // you have run to the very place he comes from: then he comes from another one
      if (!st.hid && far(pr.from, D) < 3)
        pr.from =
          rooms()
            .filter((q) => far(q, D) > 4)
            .sort((a, b) => inside(a) - inside(b) || far(a, D) - far(b, D))[0] || pr.from;
      man.place(pr.from.x, pr.from.z, atan2(D.x - pr.from.x, D.z - pr.from.z));
      show(1);
      man.pose = { L: [-0.3, 0.1, -0.5] };
      pr.s = 'patrol';
      pr.see = 0;
      pr.seenT = 9;
      if (H2.root.visible && !H2.lie && !st.hanaHid) st.hanaHid = 1;
      plan();
      pr.cap = 0;
      pr.hT = 0;
      pr.pT = 0;
      if (random() < 0.4 && !st.hid) pr.force = 14;
      return;
    }
    // he is in the house
    st.foe = man;
    const d = h.near(man, D),
      same = man.x < -80 === D.x < -80,
      los = same && X.clear(man, D, 0),
      w = ((((atan2(D.x - man.x, D.z - man.z) - man.a - pr.look + PI) % (2 * PI)) + 2 * PI) % (2 * PI)) - PI;
    // his play has ended and he is gone from the picture: nobody unseen may catch you
    if (!st.hid && !pr.sc && pr.s !== 'chase' && !man.root.visible) {
      pr.visits++;
      rest();
      return;
    }
    snd.presence(clamp(1.12 / (1 + d * 0.24)), same ? pan(man) : 0, pr.s === 'chase');
    if ((pr.step += man.v * dt) > (pr.s === 'chase' ? 0.95 : 0.7)) {
      pr.step = 0;
      snd.heavy(pan(man), 1.1 / (1 + d * 0.2));
      if (d < 3) X.shake(0.08);
    }
    if (!pr.sc && (pr.vt -= dt) < 0) {
      pr.vt = pr.s === 'chase' ? 2.6 : 5 + random() * 3;
      if (d < 9) {
        random() < 0.5 ? snd.breath(pan(man), 1.6 / (1 + d * 0.3)) : snd.voice(pan(man), 0.9 / (1 + d * 0.3));
        if (pr.s !== 'chase' && h.T > gz.t + 18 && random() < 0.55) {
          const L = HUNT.filter((q) => !gz.used[q]);
          say('Genzo', (L.length ? L : HUNT)[(random() * (L.length || HUNT.length)) | 0], 2.4);
        }
      }
    }
    const vis = !st.hid && los && d < (st.power ? 8.5 : st.vision ? 11 : 6.5) && (abs(w) < 1.05 || d < 1.5);
    pr.seenT = vis ? 0 : pr.seenT + dt;
    pr.see = clamp(pr.see + dt * (vis ? 2.6 / (1 + d * 0.28) : -0.5), 0, 1);
    if (pr.s === 'chase') {
      warn(pr.found ? 'He saw where you hid.' : 'RUN. Then hide in the light.', 1);
      if (pr.found) {
        const q = st.hid;
        if (!q) pr.found = 0;
        else {
          h.guide(man, { x: q.x + sin(q.yaw) * 0.7, z: q.z + cos(q.yaw) * 0.7 }, 3);
          man.pose = { L: [-2.2, 0.1, -0.6] };
          // whatever stands in his way, he gets there
          if (hypot(man.x - q.x, man.z - q.z) < 1.0 || (pr.foundT += dt) > 9) catchDog();
          return;
        }
      }
      if (vis) {
        pr.last = { x: D.x, z: D.z };
        pr.lost = 0;
      } else pr.lost += dt;
      pr.stun = max(0, (pr.stun || 0) - dt);
      h.guide(man, vis || pr.lost < 0.5 ? D : pr.last || D, pr.stun > 0 ? 0.05 : 2.55 + 0.3 * (st.bold || 0));
      reel(D, dt, pr.stun - 1.1);
      man.pose = { L: [-2.2 + sin(h.T * 9) * 0.15, 0.1, -0.6] };
      if (!st.hid && los && d < 0.85 && pr.stun <= 0) {
        catchDog();
        return;
      }
      if (pr.lost > 3 && (!pr.last || far(man, pr.last) < 1 || pr.lost > 12)) {
        pr.s = 'search';
        plan();
        say('Genzo', 'G03', 1.8);
      }
      return;
    }
    if (pr.see >= 1) {
      pr.last = { x: D.x, z: D.z };
      chase();
      return;
    }
    if (!st.hid && los && d < 0.8) {
      catchDog();
      return;
    }
    if (pr.sc) {
      X.danger('');
      // you came out while he stood there: he only knows if he can see you
      const fwd = abs(((((atan2(D.x - man.x, D.z - man.z) - man.a + PI) % (2 * PI)) + 2 * PI) % (2 * PI)) - PI);
      if (pr.scHid && !st.hid && !(los && (d < 1.6 || (fwd < 1.4 && d < 4.5)))) {
        pr.scHid = false;
        pr.see = max(pr.see, 0.45); // he heard something: the eyes do the rest
      }
      if ((pr.scT = (pr.scT || 0) + dt) > 16 && st.hid) {
        // nobody stands at one hiding place for ever
        pw.stop();
        pr.i = pr.L.length;
        pr.scT = 0;
        man.pose = { L: [-0.3, 0.1, -0.5] };
        return;
      }
      if (pr.scHid && !st.hid) {
        pw.stop();
        pr.last = { x: D.x, z: D.z };
        man.a = atan2(D.x - man.x, D.z - man.z);
        chase();
        pr.stun = 0.45;
        return;
      }
      if (st.hid) fidget(dt);
      if (pr.sc?.next().done) {
        pw.stop();
        pr.i++;
        man.pose = { L: [-0.3, 0.1, -0.5] };
      }
      return;
    }
    warn(st.hid ? 'Stay still.' : 'HIDE. Go to the light.', 0.4 + pr.see * 0.6);
    if ((pr.pT = (pr.pT || 0) + dt) > (st.hid && !same ? 12 : st.hid && !los ? 26 : 65)) {
      pr.pT = 0;
      pr.visits++;
      rest();
      return;
    }
    if (st.hid) {
      pr.hT = (pr.hT || 0) + dt;
      // enough wandering, or a doorpost in the way: on to the next thing that matters
      if (pr.jam > 0.9) pr.hT += dt * 6;
      if (pr.hT > (pr.cap ||= 5 + random() * 2) && pr.L[pr.i] && !pr.L[pr.i].play && !pr.L[pr.i].out) {
        while (pr.L[pr.i] && !pr.L[pr.i].play && !pr.L[pr.i].out) pr.i++;
        pr.wait = 0;
      }
    } else pr.hT = 0;
    if (!st.hid && pr.force && (pr.force -= dt) > 0 && (pr.fT = (pr.fT || 0) - dt) < 0) {
      pr.fT = 1;
      pr.L = [{ x: D.x, z: D.z }];
      pr.i = 0;
      pr.wait = 0;
      pr.sp = 1.75;
    }
    let q = pr.L[pr.i];
    if (q?.out && st.hid && (d > 3.4 || (!los && d > 2.2))) q = null; // out of your sight he is gone: no empty waiting
    if (!q) {
      pr.visits++;
      rest();
      if (st.hid)
        after(9, () => {
          if (st.hid && pr.s === 'away') X.hint('Quiet. Really quiet, this time.');
        });
      return;
    }
    if (pr.wait > 0) {
      pr.wait -= dt;
      man.v = mix(man.v, 0, 0.2);
      {
        pr.look = sin(pr.wait * 2.6) * 1.0;
        man.look = pr.look;
        man.pose = { L: [-0.3, 0.1, -0.5] };
      }
      if (pr.wait <= 0) {
        pr.i++;
        pr.look = man.look = 0;
        man.pose = { L: [-0.3, 0.1, -0.5] };
      }
      return;
    }
    if (q.now) {
      begun(q);
      return;
    }
    // a doorpost can hold him up for a moment, never for long
    const x0 = man.x,
      z0 = man.z;
    if (pr.jam > 0.7) q.go = 1;
    if (q.go) man.go(dt, q.x, q.z, 1.1);
    // while you cannot see him he wastes no time
    else
      h.guide(
        man,
        q,
        (pr.s === 'search' ? 1.9 : pr.sp || 1.3) * (st.hid && !q.out ? (!los ? 2.4 : d > 3.2 ? 1.8 : 1) : 1),
      );
    pr.jam =
      hypot(man.x - x0, man.z - z0) < dt * 0.25 ? (pr.jam || 0) + dt : max(0, (pr.jam || 0) - dt * 0.7);
    if (h.near(man, q) < 0.35) {
      pr.jam = 0;
      if (q.play) begun(q);
      else if (q.out) pr.i = pr.L.length;
      else pr.wait = q.cross ? 0.05 : random() < 0.3 ? 0.2 : 0.8 + random() * 2.2;
    }
  }
  const begun = (q) => {
    pr.look = man.look = 0;
    pr.scHid = !!st.hid;
    pr.scT = 0;
    pr.fid = 0;
    pr.sc = q.play();
  };
  // scratching at the wood while he stands there: twice he only listens
  function fidget(dt) {
    pr.fidT = max(0, (pr.fidT || 0) - dt);
    const m = X.moving() && D.smell < 0.05;
    if (m && !pr.mv && pr.fidT <= 0) {
      pr.fidT = 1.2;
      pr.fid++;
      snd.walk(1.6);
      snd.creak(0);
      X.hint(pr.fid < 3 ? 'The wood creaks. Keep still.' : '');
      if (pr.fid > 2) {
        pw.stop();
        pr.found = 1;
        chase();
        pr.stun = 0;
      }
    }
    pr.mv = m;
  }
  st.makeGhost = h.makeGhost; // for the picture tools
  // how he moves in the house, from what he is up to
  function gait() {
    if (st.cine || !man.root.visible) return;
    if (st.hunt && hn.on) {
      man.twitch = hn.stun > 0 ? 1 : 0;
      man.watch = true;
    } else if (pr.on && pr.s === 'chase') {
      man.mode = pr.four && !pr.found && !(pr.stun > 0.5) ? 'crawl' : 'hunt';
      man.twitch = pr.stun > 0 ? 0.9 : 0;
      if (man.mode === 'crawl') man.pose = {};
    } else if (pr.on && (pr.s === 'patrol' || pr.s === 'search')) {
      man.mode = undefined;
      man.watch = man.twitch = 0;
    }
  }
  const target = () => (st.hunt?.who === 'dog' || !H2.root.visible ? D : H2);
  // a bark drives him back, step by step, as long as there is room behind him
  function reel(t, dt, k) {
    if (k <= 0) return;
    const w = atan2(man.x - t.x, man.z - t.z),
      q = { x: man.x + sin(w) * 0.5, z: man.z + cos(w) * 0.5 };
    if (!X.clear(man, q, 0.2)) return;
    man.x += sin(w) * dt * 1.5 * min(1, k * 2);
    man.z += cos(w) * dt * 1.5 * min(1, k * 2);
  }
  function stalk(dt) {
    const o = st.hunt;
    if (!o || st.cine) return;
    if (!hn.on) {
      st.foe = null;
      st.hold = max(0, st.hold - dt * 7);
      if ((hn.t -= dt) < 0) spawn();
      return;
    }
    st.foe = man;
    const t = target(),
      d = far(man, t),
      los = X.clear(man, t, 0);
    if (hn.stun > 0) {
      hn.stun -= dt;
      man.v = 0;
      face(man, t.x, t.z, 4);
      reel(t, dt, hn.stun - 0.6);
    } else if (d > 0.95 || !los) {
      h.guide(man, t, o.sp);
      man.pose = { L: [-0.35 - smooth(4, 1.2, d) * 1.5, 0.1, -0.6] };
    } else {
      man.v = 0;
      face(man, t.x, t.z, 6);
    }
    if ((hn.step += man.v * dt) > 0.66) {
      hn.step = 0;
      snd.heavy(
        clamp(-sin(atan2(man.x - D.x, man.z - D.z) - C.yaw), -0.9, 0.9),
        0.8 / (1 + far(man, D) * 0.22),
      );
    }
    if (d < 1.2 && los && hn.stun <= 0) {
      man.pose = { L: [-2.5 + sin(h.T * 3) * 0.1, 0.1, -0.5], R: [-1.1, 0.1, -0.3] };
      st.hold += dt * (o.kill || 17);
      if ((hn.vt -= dt) < 0) {
        hn.vt = 4;
        snd.voice(clamp((man.x - D.x) * 0.3, -1, 1));
        if (t === H2) say('Hana', ['H27', 'H28'][(random() * 2) | 0], 2);
      }
    } else st.hold = max(0, st.hold - dt * 4);
    if (st.hold >= 100) {
      st.hold = 0;
      quiet();
      h.fail(
        t === D ? 'He caught you' : 'He took her',
        t === D
          ? 'He looked at you too long. Get round a corner, then hide.'
          : 'Hana never saw what killed her. Only Shiro did.',
      );
      st.force = over();
    }
  }
  st.onBark = () => {
    if (pr.on && !st.hunt) {
      const d = far(man, D);
      if (pr.s === 'chase' && d < 2.3 && X.clear(D, man, 0) && !(pr.stun > 0) && D.voice < 2.2) {
        pr.stun = 1.7;
        D.voice = 0;
        snd.hurt();
        X.shake(0.6);
        X.hint('He flinched! Run!');
      } else noise(40);
      return;
    }
    if (!st.hunt || !hn.on) {
      if (st.hunt && hn.t > 4 && hn.t < 1e8) hn.t -= 3;
      return;
    }
    const d = far(man, D);
    if (d > 4.8 || !X.clear(D, man, 0)) return;
    hn.hits++;
    hn.stun = 1.5;
    snd.hurt();
    X.shake(0.4);
    const w = atan2(man.x - D.x, man.z - D.z);
    man.x += sin(w) * 0.1;
    man.z += cos(w) * 0.1;
    man.pose = { R: [-1.9, -0.2, -1.2], L: [-1.2, 0.2, -0.9], lean: -0.18 };
    if (hn.hits >= st.hunt.need) {
      vanish();
      hn.on = false;
      hn.t = st.hunt.gap[0] + random() * (st.hunt.gap[1] - st.hunt.gap[0]);
      st.hold = max(0, st.hold - 30);
    }
  };
  const sr = makeSearch(h, {
    pr,
    say,
    after,
    noise,
    prowl,
    quiet,
    chase,
    food: () => food(PLATES[3]),
    garden: (v) => openGate(v),
    nights: () => nights,
  });
  // he burns away in front of you
  function vanish() {
    if ((vanish.n = (vanish.n || 0) + 1) % 2 === 0) {
      X.black(0.14);
      show(0, 1);
      snd.clack();
      return;
    }
    show(0);
    snd.roar(0.55);
    snd.puff();
    X.shake(0.35);
  }
  // the cat, from anywhere
  function* catLeap(ax, ay, az, bx, bz) {
    begin();
    st.noskip = true;
    X.noskip(true);
    const c = X.camPos(),
      f = [sin(C.yaw), cos(C.yaw)],
      A = new THREE.Vector3(ax, ay, az),
      B = new THREE.Vector3(c.x + f[0] * 0.6, c.y - 0.4, c.z + f[1] * 0.6),
      E = new THREE.Vector3(bx, X.floorY(bx), bz),
      L = new THREE.Vector3(D.x + f[0] * 2, D.y + 0.6, D.z + f[1] * 2),
      pos = c.clone();
    cat.root.visible = true;
    let hit = 0;
    // first nothing happens, for a little too long
    cat.root.visible = false;
    const still = 0.9 + random() * 0.7;
    snd.brace(still);
    for (let t = 0; t < still; t += h.dt) {
      cut([pos.x, pos.y, pos.z], [L.x, L.y, L.z], 60, 0.4);
      yield;
    }
    cat.root.visible = true;
    cut([pos.x, pos.y, pos.z], [L.x, L.y, L.z], 60, 1);
    for (let t = 0; t < 1.3; t += h.dt) {
      const p = cat.root.position;
      if (t < 0.3) {
        const k = min(1, t / 0.12);
        p.lerpVectors(A, B, 0.72 + k * 0.28);
        cat.maw.visible = true;
        cat.root.rotation.y = atan2(c.x - p.x, c.z - p.z);
        cat.animate(h.T, 1);
        {
          const o = p.clone();
          p.set(0, 0, 0);
          cat.root.updateMatrixWorld(true);
          const hd = cat.B.head.localToWorld(new THREE.Vector3(0, 0.012, 0.05));
          p.set(c.x + (o.x - c.x) * 0.55 - hd.x, c.y - 0.02 - hd.y, c.z + (o.z - c.z) * 0.55 - hd.z);
        }
        if (!hit) {
          hit = 1;
          snd.cat();
          X.shake(1);
        }
      } else {
        cat.maw.visible = false;
        const k = min(1, (t - 0.3) / 0.8);
        p.lerpVectors(B, E, k);
        p.y = max(E.y, mix(B.y, E.y, min(1, k * 3))) + abs(sin(k * 18)) * 0.05;
        cat.root.rotation.y = atan2(E.x - B.x, E.z - B.z);
        cat.animate(h.T, k < 0.3);
      }
      L.lerp(p, min(1, h.dt * 12));
      X.CAM.look.copy(L);
      yield;
    }
    cat.root.visible = false;
    st.noskip = false;
    X.noskip(false);
    end();
  }

  /* ================= doors, things that happen by themselves, and digging by smell ================= */
  function setDoor(q, v, now) {
    // the leaves swing away from Shiro, if he is the one standing at them
    if (v && !now && !q.open && q.k < 0.1 && q.dir && hypot(q.x - D.x, q.z - D.z) < 2.5)
      q.dir = (q.ax ? q.x - D.x : q.z - D.z) < 0 ? -1 : 1;
    q.open = v;
    if (now) q.k = v ? 1 : 0;
    const i = walls.indexOf(q.wall);
    if (v && i >= 0) walls.splice(i, 1);
    if (!v && i < 0) walls.push(q.wall);
    if (!now) {
      snd.slide(0.5);
      const n = clamp((q.x - D.x) * 0.2, -0.8, 0.8);
      snd.heavy(n, 0.35);
    }
  }
  function doors(dt) {
    const who = [
      man.root.visible ? man : null,
      H2.root.visible && !H2.lie ? H2 : null,
      h.hana.root.visible ? h.hana : null,
    ];
    let best = null,
      bd = 1.05;
    for (const q of house.doors) {
      q.k = mix(q.k, q.open ? 1 : 0, min(1, dt * (q.stay && !q.open ? 20 : 7)));
      if (q.stay) q.g.visible = q.k < 0.99; // hinged leaves: house.js turns them by q.k and q.dir
      if (q.open || q.locked) continue;
      if (abs(q.x - D.x) > 12) {
        for (const w of who) if (w && hypot(w.x - q.x, w.z - q.z) < 1.1) setDoor(q, true);
        continue;
      }
      for (const w of who) if (w && hypot(w.x - q.x, w.z - q.z) < 1.1) setDoor(q, true);
      const d = hypot(q.x - D.x, q.z - D.z);
      if (d < bd) {
        bd = d;
        best = q;
      }
    }
    if (best && !st.cine && !st.hid && (!st.label || /^Hide/.test(st.label))) {
      st.label = 'Open the door';
      st.act = () => {
        setDoor(best, true);
        D.bark = 0.4;
        if (random() < 0.12 && st.amb)
          after(0.2, () => {
            // the hinge stops in the middle of its own sound
            snd.brace(0.95);
            after(0.95, () => {
              X.black(0.12);
              snd.sting();
              X.shake(0.8);
            });
          });
      };
    }
  }
  const sl = (h.sl = makeSleeve(h, { setDoor }));
  // the front door, seen from the hallway
  const porch = { x: -6, z: -0.15, ax: 1, k: 0, open: false, wall: house.frontW };
  // buried things: stand over the scent and keep smelling, and Shiro digs on his own
  let buried = [];
  const bury = (L) => {
    buried = L.map((q) => ({ t: 0, ...q }));
  };
  function sniffing(dt) {
    st.scent = st.trace || null; // the statues keep his own scent there
    if (st.cine || st.root || !buried.length || D.smell < 0.5) return;
    const w = X.worldName(),
      L = buried
        .filter((q) => !q.done && (q.x > 900 ? 'woods' : q.x < -80 ? 'up' : 'house') === w)
        .map((q) => [far(q, D), q])
        .sort((a, b) => a[0] - b[0])[0];
    if (!L || L[0] > 5) return;
    const [d, q] = L;
    st.scent = q;
    if (d < 1.6 && random() < dt * 1.5) snd.sniff();
    if (d < (q.r || 0.62)) {
      q.t += dt;
      X.hint(q.t < 0.5 ? 'It’s right here…' : 'Shiro starts to dig.');
      if (q.t > 1.1) {
        q.done = true;
        st.root = true;
        D.v = 0;
        for (let i = 0; i < 6; i++)
          after(i * 0.28, () => {
            snd.dig();
            D.bark = 0.45;
            X.shake(0.12);
          });
        after(1.75, () => {
          st.root = false;
          q.found?.(q);
        });
      }
    } else q.t = 0;
  }

  /* ================= symbols, clocks and the box ================= */
  const NAMES = ['hand', 'eye', 'bell', 'paw', 'moon', 'flower', 'knife', 'fish'];
  function sym(c, k, x, y, s, ink = '#1d120c') {
    c.save();
    c.translate(x, y);
    c.scale(s / 100, s / 100);
    c.fillStyle = c.strokeStyle = ink;
    c.lineWidth = 7;
    c.lineCap = c.lineJoin = 'round';
    const E = (a, b, r, q, w = 0) => {
        c.beginPath();
        c.ellipse(a, b, r, q, w, 0, 7);
        c.fill();
      },
      P = (...p) => {
        c.beginPath();
        p.forEach(([a, b], i) => (i ? c.lineTo(a, b) : c.moveTo(a, b)));
      };
    if (k === 0) {
      E(0, 16, 24, 24);
      [
        [-20, -14, -0.3],
        [-7, -26, -0.08],
        [8, -26, 0.08],
        [21, -14, 0.3],
      ].forEach(([a, b, w]) => E(a, b, 6, 20, w));
      E(-31, 12, 6, 17, -0.9);
    }
    if (k === 1) {
      c.beginPath();
      c.moveTo(-42, 0);
      c.quadraticCurveTo(0, -40, 42, 0);
      c.quadraticCurveTo(0, 40, -42, 0);
      c.stroke();
      E(0, 0, 14, 14);
      [-24, 0, 24].forEach((a) => {
        P([a, -26 - (a ? 0 : 6)], [a * 1.25, -40 - (a ? 0 : 4)]);
        c.stroke();
      });
    }
    if (k === 2) {
      c.beginPath();
      c.moveTo(-30, 22);
      c.quadraticCurveTo(-24, -36, 0, -36);
      c.quadraticCurveTo(24, -36, 30, 22);
      c.closePath();
      c.fill();
      P([-37, 24], [37, 24]);
      c.stroke();
      E(0, 36, 8, 8);
    }
    if (k === 3) {
      E(0, 16, 25, 20);
      [
        [-29, -9],
        [-11, -27],
        [11, -27],
        [29, -9],
      ].forEach(([a, b]) => E(a, b, 9, 13));
    }
    if (k === 4) {
      c.beginPath();
      c.arc(0, 0, 36, 0, 7);
      c.fill();
      c.globalCompositeOperation = 'source-atop';
      c.fillStyle = '#c9b68a';
      c.beginPath();
      c.arc(16, -8, 30, 0, 7);
      c.fill();
      c.globalCompositeOperation = 'source-over';
    }
    if (k === 5) {
      for (let i = 0; i < 5; i++) {
        const a = i * 1.2566 - 1.57;
        E(cos(a) * 23, sin(a) * 23, 14, 18, a + 1.57);
      }
      c.fillStyle = '#c9b68a';
      E(0, 0, 9, 9);
    }
    if (k === 6) {
      P([-6, -42], [12, -30], [10, 14], [-6, 14]);
      c.closePath();
      c.fill();
      P([-16, 17], [18, 17]);
      c.stroke();
      P([0, 20], [0, 42]);
      c.lineWidth = 12;
      c.stroke();
    }
    if (k === 7) {
      E(-5, 0, 30, 16);
      P([22, 0], [42, -18], [42, 18]);
      c.closePath();
      c.fill();
      c.fillStyle = '#c9b68a';
      E(-20, -4, 4, 4);
    }
    c.restore();
  }
  const chip = (k) => {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const x = c.getContext('2d');
    x.fillStyle = '#c9b68a';
    x.fillRect(0, 0, 128, 128);
    sym(x, k, 64, 64, 110);
    return c;
  };
  const symT = NAMES.map((_, k) => {
    const t = new THREE.CanvasTexture(chip(k));
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  });
  const PLACE = [
    [u(-6.55), -1.5, PI / 2, 'dolls'],
    [u(-2.0), 1.7, -PI / 2, 'cat'],
    [u(3.4), -4.6, 0.5, 'tub'],
    [-5.6, 1.25, 0.9, 'living'],
  ];
  const clocks = PLACE.map(([x, z, r]) => {
    const g = new THREE.Group(),
      b = clockCase();
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 420;
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    const f = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.49), std(0xffffff, 0.35, { map: t }));
    f.position.set(0, 0.285, 0.082);
    g.add(b, f);
    g.position.set(x, 0, z);
    g.rotation.set(-0.06, r, 0, 'YXZ');
    g.visible = false;
    scene.add(g);
    return { g, c, t, x, z, r };
  });
  const TIMES = [
    ['3:15', 3.25],
    ['3:50', 3.8333],
    ['4:44', 4.7333],
    ['5:20', 5.3333],
  ];
  let puz = null;
  const PK = 'shiro.lock';
  function setClocks() {
    try {
      puz ??= JSON.parse(localStorage.getItem(PK));
    } catch {}
    // four different clocks, four different signs, or it is dealt anew
    const four = (a, n) =>
      Array.isArray(a) &&
      new Set(a).size === 4 &&
      a.length === 4 &&
      a.every((i) => Number.isInteger(i) && i >= 0 && i < n);
    if (
      !four(puz?.ti, 4) ||
      !four(puz.sy, 8) ||
      !Array.isArray(puz.seen) ||
      !puz.seen.every((i) => clocks[i])
    )
      puz = null;
    const sh = (a) =>
        a
          .map((v) => [random(), v])
          .sort((p, q) => p[0] - q[0])
          .map((p) => p[1]),
      ti = puz?.ti || sh([0, 1, 2, 3]),
      sy = puz?.sy || sh([...Array(8).keys()]).slice(0, 4);
    puz ??= { ti, sy, seen: [] };
    clocks.forEach((k, i) => {
      Object.assign(k, { t0: ti[i], sy: sy[i], seen: puz.seen.includes(i), paid: puz.seen.includes(i) });
      const c = k.c.getContext('2d'),
        h0 = TIMES[ti[i]][1];
      c.clearRect(0, 0, 256, 420);
      c.fillStyle = '#24160d';
      c.fillRect(0, 0, 256, 420);
      c.fillStyle = '#d8caa2';
      c.beginPath();
      c.arc(128, 128, 112, 0, 7);
      c.fill();
      c.strokeStyle = '#7b5a2a';
      c.lineWidth = 8;
      c.stroke();
      c.fillStyle = '#20150e';
      c.font = '700 29px "Noto Sans Devanagari", "Nirmala UI", Mangal, serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      for (let n = 1; n < 13; n++)
        c.fillText(NUM[n], 128 + sin((n * PI) / 6) * 90, 128 - cos((n * PI) / 6) * 90);
      const hand = (a, l, w) => {
        c.strokeStyle = '#120b07';
        c.lineWidth = w;
        c.lineCap = 'round';
        c.beginPath();
        c.moveTo(128 - sin(a) * 14, 128 + cos(a) * 14);
        c.lineTo(128 + sin(a) * l, 128 - cos(a) * l);
        c.stroke();
      };
      hand((h0 / 12) * PI * 2, 50, 10);
      hand((h0 % 1) * PI * 2, 78, 6);
      c.fillStyle = '#c9b68a';
      c.fillRect(52, 262, 152, 140);
      sym(c, sy[i], 128, 332, 118);
      k.t.needsUpdate = true;
      k.g.visible = true;
    });
    st.code = [0, 1, 2].map((n) => clocks.find((k) => k.t0 === n).sy);
    st.seen = puz.seen.map((i) => clocks[i]);
    showClues();
    keepPuz();
  }
  const keepPuz = () => {
      try {
        localStorage.setItem(PK, JSON.stringify(puz));
      } catch {}
    },
    // told: Hana has said the order. The clocks stand in it now, and the liar is gone
    showClues = (told) =>
      X.clues(
        (told ? st.seen.filter((q) => q.t0 < 3).sort((a, b) => a.t0 - b.t0) : st.seen).map((q) => [
          TIMES[q.t0][0],
          chip(q.sy),
        ]),
      ),
    newPuz = () => {
      puz = null;
      try {
        localStorage.removeItem(PK);
      } catch {}
    };
  // the box: three wheels, one keyhole
  const { g: box, lid } = wheelBox(),
    brass = std(0xa8803a, 0.3, { metalness: 1 });
  lid.position.set(0, 0.26, 0.17);
  box.add(lid);
  const wheels = [-1, 0, 1].map((s) => {
    const w = new THREE.Group(),
      R = 0.068;
    NAMES.forEach((_, i) => {
      const g = new THREE.PlaneGeometry(0.115, 2 * R * Math.tan(PI / 8));
      g.rotateY(PI);
      g.translate(0, 0, -R);
      g.rotateX((i * PI) / 4);
      w.add(new THREE.Mesh(g, std(0xffffff, 0.5, { map: symT[i] })));
    });
    for (const e of [-1, 1]) {
      const c = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.01, 24), brass);
      c.rotation.z = PI / 2;
      c.position.x = e * 0.063;
      w.add(c);
    }
    w.position.set(-s * 0.17, 0.155, -0.125);
    box.add(w);
    return { w, k: 0, a: 0 };
  });
  box.position.set(u(5.8), 0.46, 4.0);
  scene.add(box);
  box.visible = false;
  const blade = makeKnife(true);
  scene.add(blade);
  blade.visible = false;
  const inBox = () => {
    blade.visible = true;
    scene.attach(blade);
    blade.position.set(u(5.8) - 0.12, 0.745, 3.98);
    blade.rotation.set(PI / 2, 0, -PI / 2);
  };
  // salt, photograph, collar
  const ph = new THREE.Mesh(
    new THREE.PlaneGeometry(0.3, 0.22),
    std(0xffffff, 0.5, {
      side: 2,
      map: paper(
        (c, w, hh) => {
          c.fillStyle = '#a89a78';
          c.fillRect(0, 0, w, hh);
          c.fillStyle = '#8b7d5e';
          c.fillRect(10, 10, w - 20, hh - 20);
          const P = (x, s, k) => {
            c.fillStyle = k;
            c.beginPath();
            c.arc(x, 150 - 78 * s, 15 * s, 0, 7);
            c.fill();
            c.beginPath();
            c.moveTo(x - 24 * s, 178);
            c.lineTo(x - 17 * s, 150 - 58 * s);
            c.lineTo(x + 17 * s, 150 - 58 * s);
            c.lineTo(x + 24 * s, 178);
            c.fill();
          };
          P(70, 1, '#3b3226');
          P(118, 0.92, '#4a4030');
          P(160, 0.62, '#5a4d39');
          c.fillStyle = '#e8dfc9';
          c.beginPath();
          c.ellipse(205, 158, 20, 11, 0, 0, 7);
          c.fill();
          c.beginPath();
          c.arc(224, 143, 9, 0, 7);
          c.fill();
          c.fillRect(190, 160, 5, 18);
          c.fillRect(213, 160, 5, 18);
          P(258, 1.28, '#0c0a08');
          c.strokeStyle = '#d7c9a4';
          c.lineWidth = 3;
          for (let i = 0; i < 9; i++) {
            c.beginPath();
            c.moveTo(243 + i * 3.4, 34);
            c.lineTo(251 + i * 2, 70);
            c.stroke();
          }
        },
        300,
        220,
      ),
    }),
  );
  ph.visible = false;
  scene.add(ph);
  {
    const get = (n, f) => {
      const i = new Image();
      i.onload = () => f(i);
      i.src = globalThis.TEX?.['family-' + n] || 'tex/family-' + n + '.webp';
    };
    get('a', (i) => {
      ph.material.map.image = i;
      ph.material.map.needsUpdate = true;
    });
    get('b', (i) => {
      X.photo2 = i;
    });
    X.fam = {};
    for (const n of ['c', 'd', 'e'])
      get(n, (i) => {
        X.fam[n] = i;
      });
  }
  const collar = (dim) => {
      const g = new THREE.Group(),
        t = new THREE.Mesh(
          new THREE.TorusGeometry(0.075, 0.011, 12, 40),
          std(dim ? 0x4a1a18 : 0xa3121c, 0.7),
        );
      t.rotation.x = PI / 2;
      const b = new THREE.Mesh(
        new THREE.SphereGeometry(0.016, 16, 12),
        std(dim ? 0x6d5a35 : 0xffc24a, 0.3, { metalness: 1 }),
      );
      b.position.set(0, -0.006, 0.088);
      // the brass name tag
      const tag = new THREE.Mesh(
        new THREE.CircleGeometry(0.024, 24),
        std(dim ? 0x9a8660 : 0xffe0a0, 0.45, {
          metalness: 0.6,
          side: 2,
          map: paper(
            (c, w) => {
              c.fillStyle = '#d9b25e';
              c.fillRect(0, 0, w, w);
              c.fillStyle = '#2a1a08';
              c.font = '46px "Tiro Devanagari Hindi", serif';
              c.textAlign = 'center';
              c.textBaseline = 'middle';
              c.fillText(dim ? 'यूकी' : 'शीरो', w / 2, w / 2);
            },
            128,
            128,
          ),
        }),
      );
      tag.rotation.x = -PI / 2;
      tag.position.set(0, 0.004, 0.12);
      g.add(t, b, tag);
      g.visible = false;
      scene.add(g);
      return g;
    },
    yuki = collar(1),
    shiroC = collar(0);
  const jar = make.jar();
  jar.visible = false;
  scene.add(jar);
  // salt, black mustard and rangoli round the place where she prays, and five diyas on it
  const ring = saltRing(1.05);
  ring.position.set(1, 0.022, -2.9);
  ring.visible = false;
  scene.add(ring);
  const flameM = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 0.82, 0.28) }),
    candles = [...Array(5)].map((_, i) => {
      const g = makeDiya(flameM),
        a = i * 1.2566 + 0.3;
      g.position.set(1 + sin(a) * 1.16, 0, -2.9 + cos(a) * 1.16);
      g.rotation.y = a;
      g.scale.setScalar(1.3);
      g.visible = false;
      scene.add(g);
      return { g, f: g.userData.flame, on: 1 };
    });
  const doorA = [
      [1, -1, 0, 1.2],
      [-1, -3, PI / 2, 1],
    ].map(([x, z, r, w]) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, 1.86, 0.05), std(0x2b1c13, 0.6));
      m.position.set(x, 0.94, z);
      m.rotation.y = r;
      m.visible = false;
      m.castShadow = true;
      scene.add(m);
      return m;
    }),
    doorW = [
      [0.4, 1.6, -1.06, -0.94],
      [-1.06, -0.94, -3.5, -2.5],
    ];
  const shutIn = (v) => {
    doorA.forEach((d) => (d.visible = v));
    doorW.forEach((w) => {
      const i = walls.indexOf(w);
      if (v && i < 0) walls.push(w);
      if (!v && i >= 0) walls.splice(i, 1);
    });
  };
  // the circle she drew for the night: the lamps burn, and he will not step over it
  const circle = (v) => {
    ring.visible = v;
    candles.forEach((c) => (c.g.visible = v));
  };
  let gateX = 4.8,
    gateS = 0;
  const openGate = (v, slow = 0) => {
      const w = house.doorW,
        i = walls.indexOf(w);
      if (v && i >= 0) walls.splice(i, 1);
      if (!v && i < 0) walls.push(w);
      gateX = v ? 3.95 : 4.8;
      gateS = slow;
      if (!slow) house.leaves[1].position.x = gateX;
      else snd.slide(0.7);
    },
    openShut = (v) => {
      const w = house.up.shutW,
        i = walls.indexOf(w);
      if (v && i >= 0) walls.splice(i, 1);
      if (!v && i < 0) walls.push(w);
      house.up.shut.position.x = u(v ? 6.75 : 5.8);
      house.up.shut.rotation.z = v ? 0.06 : 0;
    };
  // a cut that opens by itself along a wall
  const gash = new THREE.Mesh(new THREE.BoxGeometry(1, 0.022, 0.014, 40, 1, 1), std(0x120203, 0.3));
  {
    // cut by a blade: it runs to a point at both ends, and its edges are torn
    const P = gash.geometry.attributes.position;
    for (let i = 0; i < P.count; i++) {
      const x = P.getX(i),
        w = Math.pow(max(0, 1 - 4 * x * x), 0.6) * (0.75 + 0.35 * sin(x * 23 + P.getY(i) * 200));
      P.setY(i, P.getY(i) * w + 0.006 * sin(x * 5));
    }
  }
  gash.geometry.translate(0.5, 0, 0);
  gash.visible = false;
  scene.add(gash);

  const PLATES = {
    2: [
      [6.1, -2.1],
      [3.7, -1.6],
      [-4.9, 3.7],
      [6.2, 1.4],
      [u(-2.9), 3.4],
      [u(0.1), 3.9],
    ],
    3: [
      [2.4, -2.2],
      [6.3, -2.0],
      [-1, 4.1],
      [6.2, 1.4],
      [2.6, 7.6],
      [u(-2.9), 3.4],
      [u(0.1), 3.9],
      [u(4), -2.2],
      [u(2.5), -2.3],
    ],
    4: [[2.35, -2.1]],
  };
  const mark = new THREE.Mesh(
    new THREE.RingGeometry(0.3, 0.4, 40).rotateX(-PI / 2),
    new THREE.MeshBasicMaterial({ color: 0xffb04a, transparent: true, depthWrite: false }),
  );
  mark.visible = false;
  scene.add(mark);
  st.mark = mark;
  let mend = null; // puts the lamps of the village back, if he leaves in the middle of the power cut
  function reset() {
    st.force = lamp = null;
    mend?.();
    // what he did in the last try is not there in this one
    const wound = st.wound;
    h.bleed(0);
    st.wound = wound;
    st.close = 0;
    house.frames.forEach((f) => (f.visible = true));
    mark.visible = false;
    woods.reset();
    nights.reset();
    sr.reset();
    Object.assign(house.phone, { t: -1, still: 0, held: null });
    glassy(false);
    shade.visible = false;
    rite.reset();
    wrong.reset();
    lab.reset();
    touches.reset();
    upper.reset();
    st.lampsOut = false;
    document.getElementById('tiles').classList.remove('near');
    props.forEach((p) => {
      if (!p.own) return;
      scene.remove(p.m);
      p.m.traverse((o) => o.geometry?.dispose()); // each has shapes of its own (relics.js), the materials are shared
    });
    props = [];
    later = [];
    for (const d of house.up.dolls) {
      d.home ??= [d.g.position.clone(), d.g.rotation.clone()];
      d.g.position.copy(d.home[0]);
      d.g.rotation.copy(d.home[1]);
      d.g.visible = true;
      d.head.rotation.set(0, 0, 0);
    }
    cup.forEach((c) => {
      c.g.visible = false;
      c.t = -1;
    });
    food(null);
    quiet();
    st.hold = 0;
    st.root = false;
    st.hideDog = false;
    ball.visible =
      box.visible =
      ph.visible =
      yuki.visible =
      shiroC.visible =
      jar.visible =
      ring.visible =
      gash.visible =
      blade.visible =
        false;
    candles.forEach((c) => {
      c.g.visible = false;
      c.on = 1;
    });
    clocks.forEach((c) => (c.g.visible = false));
    soak.value = 0;
    shutIn(false);
    openGate(false);
    wayOut(false);
    openShut(false);
    lid.rotation.x = 0;
    st.candles = 1;
    st.follow = false;
    st.holdName = '';
    st.clock = '';
    st.diary = null;
    X.diary(false);
    X.clues([]);
    X.dials(null);
    X.dawn(0);
    st.dollLook = 0;
    Object.assign(D, { lift: 0, rear: 0, afraid: 0 });
    if (st.fake) st.fake.visible = false;
    sl.undock();
    house.front.visible = true;
    setDoor(porch, false, true);
    house.doors.forEach((q) => {
      q.locked = false;
      setDoor(q, !!q.stay, true);
    });
    buried = [];
    st.scent = null;
    st.amb = false;
    st.canHide = false;
    st.showLives = false;
    bellsG.visible = false;
    foxes.forEach((f) => {
      f.g.visible = false;
    });
    chase2.reset();
    pr.found0 = 0;
    pr.on = false;
    pr.s = 'away';
    pr.see = 0;
    pr.stun = 0;
    pr.found = 0;
    st.hid = null;
    st.hanaHid = 0;
    st.lives = 3;
    pw.reset();
    st.stay = 0;
    pr.exit = pr.want = null;
    pr.feint = undefined;
    X.danger('');
    snd.presence(0);
    h.grab.visible = false;
    D.free = false;
  }
  function update(dt, T) {
    physics(dt);
    house.phone.pose(dt);
    if (gateS) {
      const q = house.leaves[1].position;
      q.x += clamp(gateX - q.x, -dt * 1.5, dt * 1.5);
    }
    if (!st.cine && !st.hid) eatNear();
    stalk(dt);
    prowling(dt);
    gait();
    doors(dt);
    sr.update(dt);
    sl.update(dt, T);
    pw.direct(dt);
    woods.update(dt);
    rite.update(dt);
    sniffing(dt);
    touches.update(dt);
    wrong.update(dt);
    upper.update(dt);
    for (const c of cup)
      if (c.t >= 0 && c.t < 0.75) {
        c.t += dt;
        const k = clamp(c.t / 0.7);
        c.g.rotation.x = k * k * 1.5;
        if (c.t >= 0.75) {
          snd.crash(0, 1.3);
          X.shake(0.9);
        }
      }
    candles.forEach((c, i) => {
      c.f.visible = c.on > 0.5;
      c.f.scale.set(1, 1 + sin(T * 11 + i * 2) * 0.12 + sin(T * 5.3 + i) * 0.08, 1);
    });
    bells.forEach((b) => {
      b.s = max(0, b.s - dt * 0.9);
      b.g.rotation.x = sin(T * 13) * 0.35 * b.s;
      b.m.emissiveIntensity = b.s * 0.16;
    });
    foxes.forEach((f) => {
      f.a = mix(f.a, (f.q * PI) / 2, min(1, dt * 6));
      f.g.rotation.y = f.a;
    });
    wheels.forEach((w) => {
      w.a = mix(w.a, (-w.k * PI) / 4, min(1, dt * 9));
      w.w.rotation.x = w.a;
    });
  }
  // four bells that know his lullaby
  const bellsG = new THREE.Group(),
    NOTE = [392, 440, 523.25, 587.33],
    bells = NOTE.map((f, i) => {
      const { g, m } = shrineBell(i);
      g.position.set(u(-0.75) + i * 0.72, 0.98, 3.95);
      bellsG.add(g);
      return { g, m, x: u(-0.75) + i * 0.72, z: 3.95, s: 0, f };
    });
  {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(3, 0.06, 0.06), wood);
    bar.position.set(u(0.33), 1, 3.95);
    bellsG.add(bar);
    for (const s of [-1, 1]) {
      const q = new THREE.Mesh(new THREE.BoxGeometry(0.07, 1.02, 0.3), wood);
      q.position.set(u(0.33) + s * 1.45, 0.51, 3.95);
      bellsG.add(q);
    }
  }
  bellsG.visible = false;
  scene.add(bellsG);
  const shade = makeShadow(); // his shadow on the windows, seen from the garden
  scene.add(shade);
  const ringB = (i) => {
    const b = bells[i];
    b.s = 1;
    snd.note(b.f);
  };
  // the four stone lions of the courtyard. What they look at lies in the light of their eyes
  const gazeT = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const x = c.getContext('2d'),
      d = x.createImageData(128, 128);
    for (let j = 0; j < 128; j++)
      for (let i = 0; i < 128; i++) {
        const t = j / 127,
          w = 0.1 + t * 0.85,
          q = abs(i / 63.5 - 1) / w;
        d.data.set(
          [255, 255, 255, 255 * clamp(1 - q * q) * smooth(0, 0.06, t) * (1 - smooth(0.55, 1, t))],
          (j * 128 + i) * 4,
        );
      }
    x.putImageData(d, 0, 0);
    return new THREE.CanvasTexture(c);
  })();
  const foxes = [
    [-6.4, 6.6, 0],
    [-2.3, 10.2, 3],
    [-9.1, 10.5, 1],
    [-6.4, 13.1, 2],
  ].map(([x, z, need]) => {
    const { g, eyes } = stoneLion();
    g.position.set(x, 0, z);
    g.visible = false;
    scene.add(g);
    const gaze = new THREE.Mesh(
      new THREE.PlaneGeometry(1.7, 2.7).rotateX(-PI / 2).translate(0, 0.05, 1.7),
      new THREE.MeshBasicMaterial({
        map: gazeT,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        fog: false,
      }),
    );
    // his nose sees warm light far too bright
    gaze.onBeforeRender = () => (gaze.material.opacity = 1 - 0.96 * D.smell);
    g.add(gaze);
    return { g, x, z, need, q: 0, a: 0, eyes, gaze };
  });
  gardenBits(house, foxes, D);
  const chapterCard = (a, b) => {
    pw.newChapter();
    X.chapterTitle(a, b);
    after(4.2, () => X.chapterTitle(''));
  };

  /* =====================================================================
     CHAPTER 2: He's Inside
     ===================================================================== */
  const N2 = 6,
    t2 = (n, t) => task(n ? `Protect Hana: task ${n} of ${N2}` : '', t);
  // the current fails: the whole village, lamp after lamp, up the hill to this kitchen
  function* powerCut() {
    const L = X.street.lamps,
      far0 = L.filter((l) => l.z > -56).sort((a, b) => b.z - a.z),
      on = L.map((l) => l.on),
      own = L.map((l) => l.mat),
      G = X.street.glow.filter((m) => !own.includes(m) && 'emissiveIntensity' in m), // windows and signs
      gI = G.map((m) => m.emissiveIntensity),
      x0 = 102;
    begin();
    X.clearSub();
    st.amb = false;
    st.still = 1;
    snd.hum(100, 1.6);
    X.world('street', true);
    st.hideDog = true;
    for (const l of L) l.on = 1;
    mend = () => {
      L.forEach((l, i) => (l.on = on[i]));
      G.forEach((m, i) => (m.emissiveIntensity = gI[i]));
      mend = null;
    };
    let n = 0;
    yield* shot(5.2, move([x0, 2.3, -58], [x0, 2.2, -57], [x0, 2.0, -20], undefined, 40, 37), null, (t) => {
      while (n < far0.length && t > 1.3 + (n * 2.9) / far0.length) {
        far0[n++].on = 0;
        snd.clack();
      }
      if (t > 4.3) {
        for (const l of L) l.on = 0;
        for (const m of G) m.emissiveIntensity = 0;
      }
    });
    mend();
    st.hideDog = false;
    X.world('house', true);
    dogAt(5, -0.6, PI / 2);
    // the last one is over his head
    let dead = 0;
    yield* shot(
      3,
      move([6.7, 0.75, 0.25], [6.45, 0.7, 0.15], [5, 0.45, -0.6], undefined, 44, 40),
      null,
      (t) => {
        if (t > 0.9 && !dead) {
          dead = 1;
          st.power = false;
          snd.hit('dark');
        }
      },
    );
    st.power = false;
    C.yaw = PI / 2;
    end();
    X.from = { x: -4.3, z: -2.9 };
    say('Hana', 'H96', 3.2);
    t2(3, '');
    let t = 0; // first it is simply black
    while (t < 9 && !(X.vision.on && t > 3.4)) {
      if (t > 5 && t - h.dt <= 5 && !X.vision.on) X.vision.teach();
      t += h.dt;
      yield;
    }
    st.amb = true;
  }
  function* search() {
    h.save(6);
    st.still = 0.6;
    show(0, 1);
    food(PLATES[2]);
    X.dark(0.6);
    H2.lay();
    st.amb = true;
    st.power = true;
    t2(1, 'Someone was at the window. Smell the sill.');
    st.target = { x: -5.45, z: -2.35 };
    X.hint(X.touch ? 'Tap Smell. Your nose knows the way.' : 'Hold Q. Your nose knows the way.');
    yield* at(-5.45, -2.35, 0.75, 'Smell the sill');
    st.target = null;
    begin();
    snd.sniff();
    dogAt(-5.3, -2.3, -PI / 2);
    D.smell = 1;
    yield* shot(2.4, move([-5.1, 0.85, -1.5], [-5.25, 0.95, -1.65], [-5.75, 0.75, -2.4], undefined, 40));
    say('', 'Cold iron. Old blood. The man from the road.', 3.4);
    // an unseen knife cuts along the wall and out of the room
    gash.visible = true;
    gash.position.set(-5.9, 1.02, -1.06);
    gash.rotation.set(0, 0, 0);
    X.headlight(-5.2, 1.3, -1.7, 0.55, 0xcfe0ff);
    after(4, () => X.headlight(0, 0, 0, 0));
    snd.scrape(-0.6, 3.2);
    yield* shot(
      3.6,
      move([-5.4, 0.7, -2.6], [-4.6, 0.7, -2.5], [-5.6, 1, -1.05], [-3, 1, -1.05], 46),
      null,
      (t) => {
        gash.scale.x = max(0.001, smooth(0.3, 3.2, t) * 3.05);
        gash.scale.y = 1 + sin(t * 9) * 0.3;
      },
    );
    gash.scale.x = 3.05;
    snd.boom();
    C.yaw = D.a = PI / 2; // turned from the sill already: the bed's corner is in the way of a turn
    end();
    t2(
      2,
      X.touch
        ? 'He is in the house. Tap Smell to follow him. Smelling tires your nose.'
        : 'He is in the house. Hold Q to follow his scent. Smelling tires your nose.',
    );
    let cr = 5,
      far1 = null;
    yield* at(
      5,
      -1.9,
      1.1,
      '',
      (t, near) => {
        // at the end of the hall he goes into the kitchen, without a sound. He does not look round
        if (!far1 && D.x > -2.6 && D.z > -0.85 && pw.view({ x: 4.6, z: -0.1 }) < 0.7) {
          pw.endSign();
          far1 = pw.crossing({ x: 4.45, z: 0.62 }, { x: 4.8, z: -1.35 }, 1.25, 0xffb070);
        }
        if (far1?.next().done && far1) far1 = [].values();
        if ((cr -= h.dt) < 0) {
          cr = 5 + random() * 4;
          random() < 0.5 ? snd.scrape(random() - 0.5, 0.8) : snd.creak(random() - 0.5);
        }
        return near;
      },
      true,
      true,
    );
    // the kitchen comes off its shelves
    show(0, 1);
    X.headlight(0, 0, 0, 0);
    begin();
    st.still = 1;
    yield* shot(1.3, move([5.4, 0.5, -0.9], [5.35, 0.55, -1.2], [5.3, 1.2, -4.6], undefined, 50));
    for (let i = 0; i < 7; i++)
      fall('pot', 4 + i * 0.42, -4.6, 1.55, (random() - 0.5) * 0.6, 1 + random() * 1.4, i * 0.13);
    snd.crash(0, 1.2);
    X.shake(1);
    yield* shot(2, move([5.35, 0.55, -1.2], [5.3, 0.5, -1.0], [5.3, 0.8, -4.4], undefined, 54, 54, 4));
    C.yaw = PI;
    end();
    yield* catLeap(6.6, 0.9, -4.4, 4.9, 0.3);
    say('', 'Only the cat.', 2);
    C.yaw = 0;
    let q = 0;
    while (q < 2.6) {
      q += h.dt;
      yield;
    }
    yield* powerCut();
    // something comes down the stairs
    t2(3, 'A sound on the stairs. Go and look.');
    yield* at(6.2, -0.1, 1.5, '', (t, near) => near, true);
    begin();
    dogAt(5.5, -0.55, PI / 2);
    C.yaw = PI / 2;
    ball.visible = true;
    let bx = 11.9,
      vy = 0,
      by = X.floorY(bx) + 0.09,
      vx = -0.9,
      n = 0;
    ball.position.set(bx, by, 0.1);
    yield* shot(
      5.6,
      move([4.7, 0.5, 0.3], [5.05, 0.42, 0.32], [9.5, 1.5, 0], [6.7, 0.35, 0.1], 46, 40),
      null,
      () => {
        vy -= 7.5 * h.dt;
        by += vy * h.dt;
        bx = max(6.35, bx + vx * h.dt);
        if (bx <= 6.36) vx = 0;
        const g = X.floorY(bx) + 0.085;
        if (by < g) {
          by = g;
          if (vy < -0.5) snd.bounce(min(1, -vy * 0.4), 0.2);
          vy = bx > 7.3 ? 1.55 + random() * 0.3 : -vy * 0.5;
        }
        ball.position.set(bx, by, 0.1 + sin(bx * 2) * 0.12);
        ball.rotation.z -= vx * h.dt * -11;
        X.headlight(bx - 0.4, by + 0.45, 0.4, 0.6, 0xbfd0ff); // or nobody sees what came down
      },
    );
    ball.position.set(6.35, X.floorY(6.35) + 0.085, 0.1 + sin(12.7) * 0.12);
    say('', 'A rag ball. No child has lived here for sixty years.', 3.6);
    snd.above(0.3);
    after(0.8, () => snd.above(0.1));
    after(1.6, () => snd.above(-0.2));
    yield* shot(3, move([5.9, 0.35, -0.5], [6, 0.4, -0.45], [12, 2.9, -0.15], undefined, 44, 36));
    X.headlight(0, 0, 0, 0);
    end();
    t2(3, 'He is upstairs. Climb.');
    while (X.worldName() !== 'up' || D.x < u(-7.2)) {
      st.target = { x: u(-6.5), z: 0, bad: 1 };
      yield;
    }
    st.target = null;
    yield* closet(true);
  }
  function* closet(live) {
    h.save(8);
    if (!live) yield* h.setup('up', u(-6.4), 0, PI / 2, 0.6);
    food(PLATES[2]);
    H2.lay();
    st.still = 0.7;
    X.dark(0.62);
    st.dollLook = 1;
    const cx = u(2.2);
    let v = 1.2,
      sm = false,
      i = 0;
    st.barked = false;
    show(0, 1);
    fall('book', u(-4.5), -0.2, 2.1, 0, 0, 2.5);
    const LN = ['F01', 'F02', 'F02'];
    while (true) {
      const d = hypot(D.x - cx, D.z + 3.9);
      st.foe = { x: cx, z: -4.5 };
      st.target = sm ? null : { x: cx - 0.3, z: -3 };
      if ((v -= h.dt) < 0) {
        v = 8.5;
        say('Hana?', LN[min(2, i++)], 3.4);
        snd.whisper(0.3);
      }
      if (D.smell > 0.6 && d < 5.5) sm = true;
      t2(
        4,
        sm ? 'It smells of iron and old blood. That is not Hana. BARK!' : 'Someone is calling your name.',
      );
      if (st.barked) {
        st.barked = false;
        if (d < 3.6) break;
      }
      if (d < 1.0) {
        st.foe = st.target = null;
        h.fail('That wasn’t Hana', 'He can copy any voice he has heard. He can’t copy a smell.');
        while (true) yield;
      }
      yield;
    }
    st.foe = st.target = null;
    begin();
    X.hush(); // her voice does not talk over his face
    st.still = 1;
    yield* shot(1.8, move([cx - 1.4, 0.8, -2.3], [cx - 1.1, 0.85, -2.6], [cx, 1.1, -4.3], undefined, 46));
    const [A] = house.up.closet;
    snd.creak(0);
    man.place(cx - 0.36, -4.7, 0.1);
    show(1, 1);
    man.pose = { L: [-0.9, 0.1, -1.2] };
    yield* shot(
      3.8,
      move(
        [cx - 0.5, 1.0, -2.5],
        [cx - 0.32, 1.3, -3.2],
        [cx - 0.3, 1.3, -4.5],
        [cx - 0.36, 1.62, -4.6],
        44,
        32,
      ),
      null,
      (t) => {
        A.rotation.y = -1.05 * smooth(0.5, 3.1, t); // only a crack: one eye, and the stitches (less and the door hides him)
        X.headlight(cx - 0.25, 1.75, -3.9, 0.3 * smooth(1.2, 3.1, t), 0xbfd0ff);
        if (t > 1.5 && t - h.dt <= 1.5) snd.brace(1.2);
        if (t > 2.7 && t - h.dt <= 2.7) snd.boom();
      },
    );
    A.rotation.y = -1.75;
    X.headlight(0, 0, 0, 0);
    X.black(0.2);
    show(0, 1);
    snd.roar(0.8);
    yield* shot(
      1.1,
      move([cx - 0.32, 1.3, -3.2], [cx - 0.32, 1.3, -3.1], [cx - 0.36, 1.5, -4.6], undefined, 34, 38, 4),
    );
    dogAt(u(1.2), -2.3, PI / 2);
    C.yaw = 0;
    end();
    yield* hide(true);
  }
  function* hide(live) {
    h.save(9);
    if (!live) yield* h.setup('up', u(1.2), -2.0, 0, 0.8);
    H2.lay();
    food(PLATES[2]);
    st.still = 0.8;
    X.dark(0.75);
    st.warned = 1;
    const kd = house.doors.find((q) => q.name === 'kiku'),
      TOP = { x: u(-6.5), z: 0 };
    prowl({ first: 99 });
    // wait in a hiding place until he has been here `n` times
    function* lair(n, o, sec) {
      let turned = 0;
      const start = (s) => {
        Object.assign(pr, { want: o.want, feint: o.feint, exit: o.exit, found0: o.look });
        coming(s, o.from);
      };
      start(sec);
      while (pr.visits < n) {
        if (pr.s === 'patrol' && !st.hid) pr.force = 9;
        if (!st.hid && !turned) {
          const q = refuge();
          turned = 1;
          if (q) C.yaw = atan2(q.x - D.x, q.z - D.z);
        }
        t2(5, st.hid ? o.hid : o.goal);
        if (pr.s === 'away' && pr.visits < n && (pr.t = min(pr.t, 6)) < 0.3) start(6);
        yield;
      }
      mark.visible = false;
    }
    // 1. under the table
    st.stay = 1; // tells the test bot that a careful player does not come out the moment he leaves
    yield* lair(
      1,
      {
        from: TOP,
        exit: { x: u(0.5), z: -0.1 },
        want: 'gone',
        look: 1, // the first time he always looks: now you know he can
        feint: false,
        goal: 'HIDE. Under a table, in an almirah, in a big matka.',
        hid: 'Listen. Wait until he leaves.',
      },
      live ? 8 : 7,
    );
    quiet();
    t2(5, '');
    // he shuts the door behind him. There is light under it, and he is standing in the light
    const inRoom = D.x > u(-1.7) && D.x < u(3.2) && D.z < -0.8,
      SU = pw.sill.material.uniforms;
    while (man.root.visible) yield;
    if (kd && inRoom && hypot(D.x - kd.x, D.z - kd.z) > 0.8) {
      setDoor(kd, false);
      pw.sill.visible = true;
      pw.sill.position.set(kd.x, 0.028, kd.z + 0.035 - 0.07);
      pw.sill.rotation.y = PI;
      SU.f.value = 1;
      SU.x.value = 0;
      t2(5, 'The light under the door. Look.');
      let t = 0;
      while (t < 6.5 && !(t > 1 && kd.open)) {
        t += h.dt;
        st.foe = { x: kd.x, z: 0 };
        SU.k.value = smooth(0.2, 0.8, t) * (0.8 + 0.06 * sin(h.T * 9));
        if (t > 3 && t - h.dt <= 3) snd.breath(0, 1.5);
        yield;
      }
      for (let i = 0; i < 6; i++) after(i * 0.55, () => snd.heavy(-0.2 - i * 0.13, 0.9 - i * 0.12));
      for (t = 0; t < 0.9; t += h.dt) {
        SU.x.value = smooth(0, 0.7, t) * 0.9;
        SU.f.value = smooth(0.8, 0.3, t);
        yield;
      }
    }
    st.stay = 0;
    st.foe = null;
    let q = 0;
    while (st.hid) {
      q += h.dt;
      if (q > 3) t2(5, 'He went down the stairs. Come out.');
      yield;
    }
    // 2. the hall. Something small has been put there
    t2(5, 'Go down to Hana. Quietly.');
    pw.endSign();
    pw.putDoll(u(-4.9), 0.1, PI / 2);
    st.amb = false;
    let n = 0;
    q = 0;
    st.target = { ...TOP, bad: 1 };
    while (!(D.x < u(-2.3) && abs(D.z) < 0.8) && q < 40) {
      q += h.dt;
      if (kd?.open) SU.k.value = max(0, SU.k.value - h.dt * 3);
      if (!n && abs(D.z) < 0.62 && D.x < u(1.6) && D.x > u(-2)) {
        // at the end of the hall. The lamps blink. Not at the end of the hall
        n = 1;
        begin();
        const x = D.x,
          near = max(u(-4.2), x - 1.35);
        dogAt(x, 0.05, -PI / 2);
        st.hideDog = true;
        pw.putDoll(near - 2.6, 0.12, PI / 2);
        X.headlight(near - 2.1, 0.75, 0.3, 0.16, 0xffc890);
        yield* shot(
          2.3,
          move([x + 0.1, 0.5, 0.02], [x, 0.46, 0.04], [near - 2.6, 0.32, 0.12], undefined, 40, 34),
        );
        X.black(0.3);
        snd.clack();
        yield* wait(0.25);
        pw.putDoll(near, 0.06, PI / 2, 0.32);
        X.headlight(near + 0.35, 0.6, 0.3, 0.05, 0xffc890);
        snd.child(0);
        yield* shot(1.9, move([x, 0.46, 0.04], [x - 0.12, 0.44, 0.04], [near, 0.3, 0.06], undefined, 40, 36));
        X.headlight(0, 0, 0, 0);
        st.hideDog = false;
        C.yaw = -PI / 2;
        end();
        st.target = { ...TOP, bad: 1 };
      }
      yield;
    }
    pw.sill.visible = false;
    st.target = null;
    prowl({ first: 99 });
    st.amb = false;
    yield* lair(
      1,
      {
        from: TOP,
        exit: TOP,
        want: 'eye',
        feint: false,
        goal: 'He is coming back up. HIDE.',
        hid: 'He knows this floor. Do not move.',
      },
      6.5,
    );
    quiet();
    t2(5, '');
    // he is gone. The doll has come to see
    if (st.hid) {
      pw.putDoll(max(u(-5.2), st.hid.x - 1.7), 0.1, PI / 2, -0.3);
    }
    for (let j = 0; j < 5; j++) after(j * 0.5, () => snd.heavy(-0.5, 0.8 - j * 0.13));
    q = 0;
    while (st.hid) {
      q += h.dt;
      if (q > 4) t2(5, 'Come out.');
      yield;
    }
    st.amb = true;
    pr.found0 = 0;
    after(7, pw.dollHome);
    say('', 'The stairs creak. He’s going down. To Hana.', 3.4);
    yield* bedside(true);
  }
  function* bedside(live) {
    h.save(10);
    if (!live) yield* h.setup('up', u(0.5), -1.6, 0, 0.8);
    H2.lay();
    food(PLATES[2]);
    st.still = 1;
    X.dark(0.8);
    let hb = 0,
      fr = 0;
    show(0, 1);
    st.clockT = 0;
    D.free = true;
    let tm = 38;
    while (!(X.worldName() === 'house' && D.x < -1.2 && D.z < -1.12)) {
      tm -= h.dt;
      t2(6, tm > 14 ? 'RUN! Down the stairs, to Hana!' : 'FASTER! He is at her bed!');
      st.target = { x: -2.2, z: -1.6 };
      if ((hb -= h.dt) < 0) {
        hb = 0.75;
        snd.heavy(0.2, 0.3);
      }
      if (!fr && D.x < u(-9)) {
        fr = 1;
        house.frames.slice(4).forEach((f, i) => {
          f.visible = false;
          fall('frame', f.position.x, f.position.z - 0.1, 1.6, 0.2, -0.9, i * 0.22);
        });
      }
      if (tm < 0) {
        st.target = null;
        h.fail('Too late', 'It was quiet in the bedroom. Hold Sprint and go straight down the stairs.');
        while (true) yield;
      }
      yield;
    }
    D.free = false;
    st.target = null;
    // her bed is empty. Then the lamp comes back
    begin();
    X.dark(0.45);
    X.headlight(-3.0, 1.7, -2.2, 0.35, 0xcfdcf4);
    dogAt(-2.2, -1.75, -2.4);
    H2.root.visible = false;
    snd.creak(-0.2);
    yield* shot(1.9, move([-2.5, 1.25, -2.5], [-2.75, 1.2, -2.75], [-4.3, 0.2, -4.2], undefined, 50, 42));
    snd.brace(0.5);
    X.black(0.45);
    snd.clack();
    yield* wait(0.3);
    H2.lay();
    H2.root.visible = true;
    man.place(-3.3, -3.55, -PI / 2);
    show(1, 1);
    h.bleed(1);
    man.pose = { lean: 0.45, L: [-2.3, 0.1, -0.6], R: [-0.7, 0.1, -0.5] };
    X.headlight(-2.5, 1.7, -2.4, 0.8, 0xcfdcf4);
    snd.hit('seen');
    yield* shot(3.2, move([-1.55, 0.75, -1.35], [-1.75, 0.72, -1.5], [-3.6, 0.95, -3.6], undefined, 44, 38));
    const hp = man.arms[0].h.getWorldPosition(new THREE.Vector3());
    st.close = 1;
    X.headlight(-4.2, 1.5, -2.7, 0.8, 0xcfdcf4);
    // from the side of her pillow: his open hand, what drips from it, and her sleeping face under it
    yield* shot(
      2.2,
      move(
        [hp.x - 0.56, hp.y + 0.12, hp.z + 0.62],
        [hp.x - 0.48, hp.y + 0.09, hp.z + 0.52],
        [hp.x, hp.y - 0.15, hp.z],
        undefined,
        40,
      ),
    );
    st.close = 0;
    X.headlight(-2.5, 1.5, -2.5, 1.3, 0xcfdcf4);
    snd.crack();
    yield* shot(
      2.6,
      move([-1.8, 1.1, -2.1], [-2.0, 1.2, -2.3], [-3.42, 1.55, -3.55], [-3.32, 1.78, -3.55], 40, 30),
      null,
      (t) => {
        man.look = smooth(0.5, 1.7, t) * 1.2;
        man.pose = { lean: 0.45 - smooth(0.4, 2, t) * 0.45, L: [-1.2, 0.1, -1] };
        if (t > 1.2) face(man, D.x, D.z, 3);
      },
    );
    man.look = 0;
    C.yaw = -2.4;
    X.headlight(0, 0, 0, 0);
    end();
    let n = 0;
    tm = 8;
    st.barked = false;
    st.foe = man;
    D.voice = 3;
    while (n < 3) {
      tm -= h.dt;
      face(man, D.x, D.z, 5);
      t2(6, `BARK! Get him away from her! ${3 - n} more`);
      if (st.barked) {
        st.barked = false;
        // from another room, or from upstairs, he does not even turn round
        if (X.worldName() !== 'house' || far(man, D) > 4.6) continue;
        n++;
        tm = 7;
        snd.hurt();
        X.shake(0.5);
        const w = atan2(D.x - man.x, D.z - man.z);
        if (n < 3) {
          man.x += sin(w) * 0.3;
          man.z += cos(w) * 0.3;
          man.pose = { L: [-2.4, 0.1, -0.4], R: [-1.3, 0.1, -0.1] };
        }
      }
      if (tm < 0) {
        h.fail('He took her', 'He was right there. Only your bark could stop him.');
        while (true) yield;
      }
      yield;
    }
    // face to face, and then he is gone
    begin();
    st.foe = null;
    const w = atan2(D.x - man.x, D.z - man.z),
      fx = man.x + sin(w) * 0.95,
      fz = man.z + cos(w) * 0.95;
    X.headlight(fx + cos(w) * 0.5, 2.0, fz - sin(w) * 0.5, 0.45, 0xcfdcf4); // one side of his face
    yield* shot(
      1.7,
      move(
        [fx, 1.45, fz],
        [fx - sin(w) * 0.1, 1.55, fz - cos(w) * 0.1],
        [man.x, 1.76, man.z],
        undefined,
        40,
        34,
        3,
      ),
    );
    say('Genzo', 'G01', 1.8);
    yield* wait(1.3);
    vanish();
    yield* shot(
      1.9,
      move(
        [fx, 1.5, fz],
        [fx + sin(w) * 0.3, 1.4, fz + cos(w) * 0.3],
        [man.x, 1.5, man.z],
        undefined,
        40,
        46,
        2,
      ),
    );
    h.bleed(0);
    // a small dark spot. Then it is not small
    X.headlight(-3.75, 1.2, -2.9, 1.1, 0xdfe6f4);
    yield* shot(
      4.2,
      move([-3.5, 0.95, -2.7], [-3.68, 0.8, -2.86], [-4.12, 0.38, -3.27], undefined, 40, 34),
      null,
      (t) => {
        soak.value = 0.04 + 0.6 * smooth(0.5, 4.2, t);
      },
    );
    soak.value = 0.64;
    C.yaw = -2.4;
    end();
    for (let i = 0; i < 3; i++) {
      yield* at(
        -3.2,
        -2.75,
        0.95,
        'Pull the blanket',
        () => {
          t2(6, 'Wake Hana. Pull her blanket. ' + (3 - i) + ' more');
        },
        true,
      );
      snd.grass(-0.2, 0.4);
      D.bark = 0.7;
      X.shake(0.25);
      if (i === 1) say('Hana', 'H21', 1.8);
      let c = 0;
      while (c < 0.5) {
        c += h.dt;
        yield;
      }
      soak.value = min(1, soak.value + 0.1);
    }
    begin();
    task('', '');
    X.fade(0);
    yield* wait(1);
    H2.stand(-3.25, -2.6, atan2(1, 0.5));
    dogAt(-2.35, -2.15, atan2(-0.9, -0.45));
    X.dark(0.45);
    X.fade(1);
    st.still = 0.5;
    H2.opt = { down: 0.5 };
    talk(null, 'Hana', 'H22', 3);
    snd.before(0.8);
    yield* shot(3.2, move([-1.75, 0.95, -1.45], [-1.85, 1.0, -1.55], [-3.1, 1.05, -2.6], undefined, 48, 42));
    H2.opt = { down: 0.55, look: -0.9 };
    snd.boom();
    yield* shot(2.4, move([-3.4, 0.9, -2.55], [-3.6, 0.75, -2.8], [-4.12, 0.38, -3.25], undefined, 42, 32));
    talk(null, 'Hana', 'H23', 3.4);
    H2.opt = { down: 0.3 };
    yield* h.faceShot(H2, 3.7, 0.32, { rise: -0.06 });
    let k = 0;
    yield* shot(
      2,
      () => ({ pos: [D.x - 0.5, 0.4, D.z - 0.9], look: [D.x - 0.05, 0.5, D.z], fov: 42, hand: 2 }),
      null,
      (t) => {
        D.a += (0.3 - D.a) * min(1, h.dt * 4);
        if (t > 0.3 + k * 0.5 && k < 3) {
          k++;
          X.woof();
        }
      },
    );
    H2.opt = { down: 0.4 };
    talk(null, 'Hana', 'H24', 4.2);
    yield* shot(1.8, move([-1.9, 0.5, -1.6], [-1.93, 0.5, -1.65], [-2.7, 0.9, -2.4], undefined, 46));
    H2.opt = { down: 0.15 };
    yield* h.faceShot(H2, 2.6, -0.4, { away: 1.15 });
    talk(null, 'Hana', 'H25', 6.0);
    H2.opt = {};
    yield* h.faceShot(H2, 6.1, 0.3, { away: 1.15, inn: 0.35 });
    X.headlight(0, 0, 0, 0);
    yield* diary(true);
  }

  /* =====================================================================
     CHAPTER 3: Dadi's Diary
     ===================================================================== */
  const chase2 = makeChase(h, {
    fall,
    after,
    setDoor: (...a) => setDoor(...a),
    plate: (...a) => plate(...a),
    shift: (...a) => shift(...a),
    enter: (q) => enter(q),
    leave: () => leave(),
    stop: () => quiet(),
    // the last door of the last corridor opens into the real hallway, by the old back door
    home: (tick) => ({
      to: { x: -6, z: -0.15, a: PI / 2, w: 'house', door: porch },
      mood: { dark: 0.45, tint: 0, wind: 0 },
      tick,
      shut: () => {
        show(0, 1);
        st.foe = null;
        snd.presence(0);
        X.danger('');
        snd.roar(0.7);
        for (const t of [0.3, 0.7, 0.95]) after(t, () => snd.heavy(0, 1.3));
      },
      carry: () => {
        chase2.clean();
        X.rain(true);
        house.doors.forEach((q) => {
          if (q.name === 'altar') setDoor(q, true, true);
        });
        H2.stand(1, -3.2, PI);
        circle(true);
        H2.opt = { kneel: 1, down: 0.4 };
        st.follow = false;
        // the passage stands where the front door is; the front door comes back when he looks away
        house.front.visible = false;
        sl.gone = () => {
          const w = atan2(-6 - D.x, -0.15 - D.z) - C.yaw;
          if (cos(w) > 0.2 && X.clear(D, { x: -5.6, z: -0.15 }, 0)) return false;
          house.front.visible = true;
          return true;
        };
      },
    }),
  });
  // caught, up close: his own face, not the screaming one
  function* real(line) {
    st.foe = null;
    snd.presence(0);
    X.danger('');
    begin();
    st.noskip = true;
    X.noskip(true);
    // dark, then his face, and still not a sound. It comes when his mouth opens
    X.black(0.45);
    snd.brace(1.2, 7);
    yield* wait(0.43);
    const a0 = C.yaw,
      a = pw.open(a0, 1.05),
      f = [sin(a), cos(a)],
      c = [D.x - f[0] * 0.1, 1.18, D.z - f[1] * 0.1];
    st.hideDog = true;
    man.place(D.x + f[0] * 1.02, D.z + f[1] * 1.02, a + PI);
    man.pose = { L: [-1.35, 0.25, -0.5], R: [-1.35, 0.25, -0.5], lean: 0.42 };
    show(1, 1);
    for (let i = 0; i < 20; i++) man.animate(0.05, h.T + i * 0.05);
    man.root.position.set(man.x, X.floorY(man.x), man.z);
    man.root.updateMatrixWorld(true);
    const hp = man.head.localToWorld(new THREE.Vector3(0, 0.1, 0.09));
    X.headlight(
      hp.x - f[0] * 0.3 + f[1] * 0.16,
      hp.y - 0.16,
      hp.z - f[1] * 0.3 - f[0] * 0.16,
      0.11,
      0xd8e2ff,
    );
    let t = 0;
    while (t < 1.15) {
      t += h.dt;
      const k = smooth(0, 0.9, t),
        d = 0.74 - 0.41 * k;
      man.gape = smooth(0.5, 0.8, t) * 1.5;
      cut(
        [hp.x - f[0] * d + (random() - 0.5) * 0.01, hp.y - 0.02 - 0.03 * k, hp.z - f[1] * d],
        [hp.x, hp.y - 0.01 - 0.008 * k, hp.z],
        50 - 6 * k,
        3,
      );
      if (t > 0.75 && t - h.dt <= 0.75) {
        snd.sting();
        snd.tear(0, 0.7);
        X.shake(1.5);
      }
      yield;
    }
    X.black(0.7);
    man.gape = 0;
    show(0, 1);
    st.hideDog = false;
    X.headlight(0, 0, 0, 0);
    st.noskip = false;
    X.noskip(false);
    end();
    C.yaw = a0;
  }
  h.real = real;
  const shared = {
      fall,
      after,
      bury: (...a) => bury(...a),
      setDoor: (...a) => setDoor(...a),
      plate: (...a) => plate(...a),
      stop: () => quiet(),
      pr,
      pw,
      warn,
      dim,
      leave,
    },
    woods = makeWoods(h, shared),
    lab = makeLab(h, shared),
    nights = makeNights(h, shared),
    touches = makeTouches(h, { after, nights: () => nights, pr, hn }),
    upper = makeUpper(h);
  // ids are read aloud by Kiku and shown in both languages; the rest is only written
  const PAGES = [
      [
        'K06',
        'He was no stranger. He sewed our clothes and ate at our door, and Father let him stand in our photograph. When Father sent him away, he said: then nobody in this house will be family.',
      ],
      ['K07', 'K15'],
      ['K08', 'K09', 'K10'],
      ['K11', 'K12', 'You need salt, a candle for each stone, our photograph, Yuki’s collar, and the blade.'],
      [
        '*He tore up our photograph and buried it, like a dog. Only a dog will find it.',
        '*The candles are behind the wall where he hums. Play his song back to him.',
        '*The stone lions looked away that night. Make them look at Yuki’s grave.',
        '*The blade is in the shut room, in a box with three wheels, for the three times that matter. Earliest first. He died at 4:44. A clock that stopped later is lying.',
        '*The last key hangs where he will never dare to reach.',
      ],
    ],
    PAGE = [...PAGES.slice(3), ...PAGES.slice(0, 3)].flat();
  const book = () => X.page('Dadi’s diary', PAGE);
  st.reread = () => {
    if (st.diary) book();
  };
  const N3 = 9,
    TN = [
      '',
      'Salt',
      'The telephone',
      'The photograph',
      'The photograph',
      'Candles',
      'Yuki’s collar',
      'The shut room',
      'The four clocks',
      'The last key',
    ],
    t3 = (n, t) => task(n ? TN[n] : '', t);
  function* diary(live) {
    h.save(11);
    if (!live) yield* h.setup('house', 0.4, -2.6, PI, 0.45);
    begin();
    X.world('house');
    X.dark(0.45);
    show(0, 1);
    st.still = 0.3;
    H2.stand(1, -3.55, PI);
    H2.opt = { down: 0.3 };
    dogAt(1.7, -3.1, PI + 0.5);
    newPuz();
    circle(true);
    X.rain(true);
    X.fade(1);
    chapterCard('Chapter 3', 'Dadi’s Diary');
    yield* shot(4.4, move([2.4, 0.9, -1.6], [2.1, 1.0, -1.9], [1, 1.1, -4.3], undefined, 50, 44));
    talk(null, 'Hana', 'H30', 3.4);
    yield* shot(3.5, move([0.35, 1.35, -4.3], [0.42, 1.35, -4.2], [1, 1.35, -3.55], undefined, 38, 34));
    snd.thunder(0.7);
    X.flash(0.7);
    st.diary = 1;
    X.diary(true);
    // short pages the first time. The menu shows all of it at once
    for (const p of PAGES) {
      X.page('Dadi’s diary', p, p === PAGES.at(-1) ? 'Close' : 'Turn the page');
      while (X.reading()) yield;
    }
    talk(null, 'Hana', 'H31', 4.9);
    yield* h.faceShot(H2, 5, 0.3, { away: 1.1, inn: 0.25 });
    H2.opt = { down: 0.5 };
    talk(null, 'Hana', 'H32', 4.9);
    H2.opt = {};
    yield* h.faceShot(H2, 2.5, -0.3);
    H2.opt = { down: 0.4 };
    yield* shot(2.5, move([2.3, 0.5, -2.4], [2.2, 0.55, -2.5], [1.3, 0.95, -3.35], undefined, 46));
    H2.opt = {};
    C.yaw = PI / 2;
    end();
    yield* sr.run(true);
    yield* salt(true);
  }
  function* salt(live) {
    h.save(12);
    if (!live) {
      yield* h.setup('house', 1.4, -2.4, PI / 2, 0.5);
      H2.stand(0.8, -3, 0);
    }
    X.rain(true);
    X.dark(0.5);
    food(PLATES[3]);
    st.follow = true;
    st.diary = 1;
    X.diary(true);
    st.still = 0.4;
    st.barked = false;
    circle(true);
    st.amb = true;
    prowl({ first: 60 });
    H2.opt = {};
    after(1.2, () => st.cine || say('Hana', 'H97', 6)); // she walks behind his eyes now
    // 1 salt: point it out by barking
    let asked = 0;
    while (true) {
      t3(1, 'A handful of salt is not enough for a circle. Bark next to the big jar of salt in the kitchen.');
      st.target = { x: 5.7, z: -3.95 };
      const near = hypot(D.x - 5.7, D.z + 3.95) < 1.25;
      if (st.barked) {
        st.barked = false;
        if (near && far(D, H2) < 6) break;
      }
      yield;
    }
    st.target = null;
    begin();
    st.follow = false;
    calm(30);
    st.hunt = { sp: 0.8, need: 2, gap: [99, 99] };
    H2.stand(4.6, -3.0, PI);
    talk(null, 'Hana', 'H33', 3.3);
    yield* shot(
      3.4,
      move([3.6, 1.0, -1.7], [3.8, 1.1, -1.9], [5.4, 1.2, -4.4], undefined, 50, 44),
      null,
      () => {
        H2.go(h.dt, 5.7, -4.05, 1.5);
      },
    );
    H2.place(5.7, -4.05, PI);
    H2.opt = { pull: 1 };
    jar.visible = true;
    jar.position.set(5.7, 1.52, -4.75);
    snd.before(1.2);
    yield* shot(1.8, move([6.5, 1.3, -3.4], [6.4, 1.4, -3.6], [5.7, 1.5, -4.7], undefined, 40));
    man.place(5.2, -2.3, PI);
    show(1, 1);
    man.pose = { L: [-2.4, 0.1, -0.5] };
    snd.sting();
    for (let i = 0; i < 5; i++)
      fall('jar', 4.3 + i * 0.55, -4.6, 1.6, random() - 0.5, 1.2 + random(), i * 0.09);
    yield* shot(1.7, move([5.7, 1.5, -4.55], [5.72, 1.52, -4.5], [5.35, 1.55, -2.6], undefined, 52, 46, 3));
    jar.visible = false;
    H2.opt = {};
    // from here both of them are in the picture: her back, and him behind it
    dogAt(6.4, -1.7, -2.7);
    C.yaw = -2.7;
    D.nose = 100;
    end();
    hn.on = true;
    hn.hits = 0;
    hn.stun = 0.3;
    D.voice = max(D.voice, 2);
    X.hint('Behind her! Bark!');
    pr.on = false;
    while (hn.on) yield;
    prowl({ first: 80 });
    talk(null, 'Hana', 'H34', 3.7);
    X.hint('');
    st.follow = true;
    // the dead telephone
    let q = 0;
    while (q < 2.4) {
      q += h.dt;
      yield;
    }
    let rg = 0;
    yield* at(2.7, -0.28, 0.85, 'Knock the phone off', (t) => {
      t3(2, 'The dead telephone in the hallway is ringing.');
      if ((rg -= h.dt) < 0) {
        rg = 3.4;
        snd.phone(clamp((2.7 - D.x) * 0.15, -0.8, 0.8));
      }
    });
    calm(40);
    begin();
    snd.heavy(0, 1);
    Object.assign(house.phone, { t: 0, still: 0 });
    dogAt(2.7, -0.2, PI);
    H2.stand(1.9, -0.1, PI / 2);
    yield* shot(2, move([3.4, 0.8, 0.35], [3.3, 0.85, 0.3], [2.7, 0.7, -0.7], undefined, 40));
    snd.static(3);
    snd.rasp(0.8);
    snd.breath(0, 1.6);
    yield* wait(0.4);
    if (!h.skipping()) X.say('Hana?', 'F04', 3.6, true);
    yield* shot(3.7, move([2.6, 1.0, 0.4], [2.6, 1.0, 0.35], [1.9, 1.35, -0.1], undefined, 40, 32));
    talk(null, 'Hana', 'H35', 3);
    yield* shot(3.9, move([2.5, 1.45, 0.2], [2.45, 1.45, 0.15], [1.9, 1.42, -0.1], undefined, 32, 26));
    snd.static(1.5);
    talk(null, 'Grandmother Kiku', 'K04', 5.4);
    yield* wait(5.6);
    snd.static(0.6);
    talk(null, 'Grandmother Kiku', 'K05', 2);
    show(1, 1);
    man.pose = { L: [-0.2, 0.08, -0.2] };
    snd.presence(0);
    // the receiver swings. Somebody walks up behind her, and it hangs still
    man.place(-2.7, 0.3, PI / 2);
    st.hideDog = true;
    X.headlight(3.0, 0.75, -0.1, 0.16, 0xffc890);
    yield* shot(
      3.2,
      move([3.45, 0.3, 0.1], [3.36, 0.3, 0.06], [2.1, 0.42, -0.34], undefined, 44, 38),
      null,
      (t) => {
        if (t < 2.25) {
          man.go(h.dt, -0.45, 0.12, 1.15);
          if (floor(t / 0.52) !== floor((t - h.dt) / 0.52)) snd.heavy(-0.2, 0.55 + t * 0.2);
        } else man.v = 0;
        if (t > 2.25 && t - h.dt <= 2.25) {
          house.phone.still = 1;
          house.phone.w = 0.24;
          snd.crack();
        }
      },
    );
    X.headlight(0, 0, 0, 0);
    st.hideDog = false;
    man.place(-0.95, 0.12, PI / 2);
    yield* shot(
      4.2,
      move([2.75, 1.42, 0.12], [2.6, 1.42, 0.1], [1.7, 1.4, -0.12], undefined, 34, 30),
      null,
      (t) => {
        if (t > 1.3) {
          man.go(h.dt, -0.2, -0.1, 0.9);
          face(man, 2, -0.1, 3);
        }
      },
    );
    // and then he hangs up for her
    {
      const P = house.phone;
      H2.root.visible = false;
      st.hideDog = true;
      show(0, 1);
      X.headlight(2.3, 1.2, -0.1, 0.1, 0xffc088);
      P.t = 99;
      snd.before(0.7);
      yield* shot(
        1.9,
        move([2.42, 0.98, 0.12], [2.46, 0.96, 0.06], [2.7, 0.7, -0.7], undefined, 36),
        null,
        (t) => {
          const k = smooth(0.2, 1.15, t),
            y = mix(0.44, 0.775, k) + 0.09 * sin(k * PI),
            z = mix(-0.52, -0.76, smooth(0.5, 1.1, t));
          P.still = 1;
          P.w = mix(0.24, 0, k);
          if (k < 1) {
            P.held = [2.7, y, z, (1 - k) * 1.2];
            nights.reach(
              nights.hands[0],
              [2.05 - (t > 1.3 ? (t - 1.3) * 1.2 : 0), y + 0.42, z + 0.25],
              [2.68, y, z],
            );
          } else {
            P.held = null;
            P.t = -1;
            nights.reach(
              nights.hands[0],
              [2.05 - max(0, t - 1.3) * 1.2, 1.17 + max(0, t - 1.3) * 0.4, -0.5],
              [2.68, 0.775, -0.76],
            );
          }
          if (t > 1.15 && t - h.dt <= 1.15) snd.clack();
        },
      );
      nights.noHands();
      P.t = -1;
      P.held = null;
      X.headlight(0, 0, 0, 0);
      H2.root.visible = true;
      st.hideDog = false;
    }
    man.place(0.1, -0.15, PI / 2);
    show(1, 1);
    man.pose = { L: [-2.5, 0.1, -0.4] };
    C.yaw = -PI / 2;
    dogAt(2.6, -0.2, -PI / 2);
    snd.sting();
    end();
    hn.on = true;
    hn.hits = 0;
    hn.stun = 0.5;
    D.voice = 3;
    pr.on = false;
    st.hunt = { sp: 0.8, need: 2, gap: [99, 99] };
    X.hint('Behind her! Bark!');
    while (hn.on) yield;
    X.hint('');
    prowl({ first: 60 });
    quiet();
    yield* pieces(true);
  }
  // 3 the photograph: torn in three and buried. No button: only his nose
  function* pieces(live) {
    h.save(21);
    if (!live) {
      yield* h.setup('house', 1.5, -0.2, -PI / 2, 0.5);
      H2.stand(0.6, -0.2, -PI / 2);
      food(PLATES[3]);
    }
    X.rain(true);
    X.dark(0.5);
    st.diary = 1;
    X.diary(true);
    st.follow = true;
    st.amb = true;
    let got = 0,
      msg = null;
    prowl({ first: 45 });
    const dn = [
        [-5.2, 1.75],
        [-0.6, 3.6],
        [-5.3, -4.3],
        [2.2, -3.6],
      ]
        .map((v) => [random(), v])
        .sort((p, q) => p[0] - q[0])
        .map((p) => p[1]),
      J = [
        'A child’s milk teeth, in a knot of red cloth.',
        'A long black braid, still tied with its ribbon.',
      ];
    bury([
      {
        x: dn[0][0],
        z: dn[0][1],
        found: () => {
          got++;
          msg = 1;
        },
      },
      ...dn.slice(1, 3).map(([x, z], i) => ({
        x,
        z,
        found: () => {
          // his paws stop. Then he sees what it is
          snd.brace(0.9);
          after(0.9, () => {
            X.say('', J[i], 3, true);
            const g = h.grab;
            g.position.set(x, 0.13, z);
            g.visible = true;
            after(0.7, () => {
              g.visible = false;
            });
            snd.sting();
            X.shake(0.8);
          });
        },
      })),
    ]);
    while (got < 1) {
      t3(
        3,
        X.touch
          ? 'The family photograph is torn and buried. Tap Smell, find the scent, and stay over it.'
          : 'The family photograph is torn and buried. Hold Q, find the scent, and stay over it.',
      );
      if (msg) msg = null;
      yield;
    }
    buried = [];
    quiet();
    snd.little();
    st.amb = false;
    X.say('', 'One corner of the photograph. The other pieces are outside.', 3.8, true);
    let q = 0;
    while (q < 3.2) {
      q += h.dt;
      yield;
    }
    yield* at(4.4, 3.4, 1.3, '', (t, near) => {
      t3(3, 'The scent leads out of the house. Go to the front door.');
      st.target = { x: 4.4, z: 3.4 };
      return X.worldName() === 'house' && near;
    });
    // out of the door, down the garden and under the gate of bells: nobody takes the lead away from you
    openGate(true, 1);
    wayOut(true);
    say('Hana', 'H26', 2.4);
    let wet = 0,
      dry = 0;
    while (X.worldName() !== 'woods' || D.z > 1.1) {
      t3(3, 'Follow the scent. Through the garden, to the gate of bells.');
      st.target = { x: 1000, z: -2 };
      if (!dry && D.z > 5.7) {
        dry = 1;
        X.rain(false, 1.6);
      }
      if (!wet && D.z > 8.5 && D.x < 50) {
        wet = 1;
        say('', 'The rain stops.', 1.4);
      }
      yield;
    }
    st.target = null;
    yield* woods.grove(true);
    yield* homeward();
    yield* restore(true);
  }
  const wayOut = (v) => {
    const i = walls.indexOf(house.gateW);
    if (v && i >= 0) walls.splice(i, 1);
    if (!v && i < 0) walls.push(house.gateW);
    X.join(v ? 'torii' : null);
  };
  // back from the forest the way he went: Hana walks ahead, and shuts the door behind them both
  function* homeward() {
    buried = [];
    quiet();
    food(PLATES[3]);
    openGate(true);
    wayOut(true);
    st.follow = false;
    st.still = 0.3;
    let i = 0,
      shut = false,
      rain = false,
      t = 0;
    const P = [
      [3.5, 12.6],
      [3.6, 6.4],
      [4.5, 5.2],
      [4.4, 3.4],
      [4.4, 1.2],
      [4.2, -0.15],
      [-2, -0.15],
      [-2.1, 1.5],
      [-2.4, 3.4],
      [-3.7, 3.65],
    ];
    while (true) {
      const inside = X.worldName() === 'house' && D.z < 3.9;
      if (!rain && X.worldName() === 'house') {
        rain = true;
        X.rain(true, 5);
      }
      const w = X.pt('house', P[min(i, P.length - 1)][0], P[min(i, P.length - 1)][1]),
        e = X.pt('house', -3.7, 3.65),
        wait = (far(H2, D) > (i < 4 ? 5.5 : 4.5) && far(D, e) > far(H2, e)) || (i === 5 && !shut);
      if (i < P.length && !wait) {
        if (H2.go(h.dt, w.x, w.z, far(H2, D) < 2 ? 2.3 : 1.8)) i++;
      } else {
        H2.v = mix(H2.v, 0, min(1, h.dt * 8));
        if (i < P.length) face(H2, D.x, D.z, 3);
      }
      if (!shut && inside && i >= 5 && D.z < 3.6) {
        shut = true;
        openGate(false, 1);
        snd.slide(0.8);
        after(0.55, () => {
          snd.slam();
          snd.lock();
          wayOut(false);
        });
        h.save(22);
      }
      t3(3, shut ? 'Follow Hana. Put the photograph together.' : 'Back to the house. Stay with Hana.');
      st.target = shut ? { x: -2.6, z: 2.4 } : { x: 4.4, z: 2.6 };
      if (i >= P.length && far(D, { x: -2.6, z: 2.4 }) < 1.5) break;
      if ((t += h.dt) > 9 && !inside && far(H2, D) > 5) {
        t = 0;
        say('Hana', 'H05', 2);
      }
      yield;
    }
    st.target = null;
  }
  // 4 put it back together
  function* restore(live) {
    h.save(22);
    if (!live) {
      yield* h.setup('house', -2.2, 1.6, PI, 0.5);
      food(PLATES[3]);
    }
    X.world('house', true);
    X.rain(true);
    st.follow = false;
    st.diary = 1;
    X.diary(true);
    begin();
    X.noskip(true);
    st.noskip = true;
    H2.stand(-3.7, 3.65, PI);
    H2.opt = { down: 0.5 };
    dogAt(-2.6, 2.4, -1.2);
    yield* shot(2.4, move([-1.9, 1.1, 1.3], [-2.2, 1.0, 1.6], [-3.7, 0.5, 2.8], undefined, 46));
    talk(null, 'Hana', 'H36', 3.3);
    yield* wait(1.2);
    const src = ph.material.map.image,
      sw = src.width / 4,
      sh = src.height / 3,
      W = 4,
      H = 3,
      R = [],
      cells = [...Array(W * H)].map((_, i) => {
        const c = document.createElement('canvas');
        c.width = c.height = 150;
        c.getContext('2d').drawImage(src, (i % W) * sw, ((i / W) | 0) * sh, sw, sh, 0, 0, 150, 150);
        R[i] = 0;
        return c;
      });
    let sel = 0,
      solved = false,
      live2 = false; // the pieces answer
    const mark = () => cells.forEach((c, i) => c.classList.toggle('sel', live2 && i === sel)),
      spin = (i) => {
        cells[i].style.transform = `rotate(${R[i] * 90}deg)`;
      },
      right = () => R.filter((v) => v % 4 === 0).length,
      paint = (im) =>
        im?.width &&
        cells.forEach((c, k) =>
          c.getContext('2d').drawImage(im, (k % W) * sw, ((k / W) | 0) * sh, sw, sh, 0, 0, 150, 150),
        );
    let stage = 0,
      nt = 9,
      best = 0;
    const turn = (i) => {
      if (solved || !live2) return;
      sel = i;
      const was = R[i] % 4 === 0;
      R[i]++;
      spin(i);
      snd.tock();
      mark();
      if (was) {
        // a piece that was right: he likes that
        nt -= 2.5;
        snd.whisper(-0.4);
      } else if (R[i] % 4 === 0) {
        nt = min(nt + 1.6, 12);
        // every third piece holds him back
        if (right() > best) {
          best = right();
          if (best % 3 === 0 && stage > 1) step(-1);
        }
      }
      if (right() === W * H) solved = true;
    };
    st.tiles = { R: [], turn };
    const KEY = (c) => {
      if (/ArrowLeft|KeyA/.test(c)) sel = (sel + 11) % 12;
      if (/ArrowRight|KeyD/.test(c)) sel = (sel + 1) % 12;
      if (/ArrowUp|KeyW/.test(c)) sel = (sel + 8) % 12;
      if (/ArrowDown|KeyS/.test(c)) sel = (sel + 4) % 12;
      if (/KeyE|Space|Enter/.test(c)) turn(sel);
      mark();
    };
    const deck = () => X.tiles({ cells, turn, try: () => turn(sel), leave: () => {}, key: KEY }),
      box0 = document.getElementById('photo');
    // he walks out of the photograph, and then he is in the room. He only moves when the light fails
    const NP = [
      [-2.5, 4.3],
      [-2.8, 4.3],
      [-3.05, 4.25],
      [-3.2, 4.15],
      [-3.34, 4.08],
    ];
    function step(d) {
      stage = max(0, stage + d);
      X.black(0.17);
      const im = [src, X.photo2, X.fam?.c][min(stage, 2)] || src;
      paint(im);
      if (stage === 1) snd.crack();
      if (stage < 2) {
        show(0, 1);
        snd.presence(0);
        X.headlight(0, 0, 0, 0);
        return;
      }
      const k = min(stage - 2, NP.length - 1),
        [x, z] = NP[k];
      man.place(x, z, k < 2 ? atan2(-2.4 - x, 1.4 - z) : atan2(-3.7 - x, 3.65 - z + 0.001) + PI * 0.12);
      man.pose =
        k > 3
          ? { L: [-0.75, 0.1, -1.1], R: [-0.9, 0.1, -0.9], lean: 0.5 }
          : k > 2
            ? { L: [-1.25, 0.05, -0.35], R: [-0.1, 0.06, -0.2], lean: 0.12 }
            : { L: [-0.1, 0.08, -0.15], R: [-0.1, 0.08, -0.15] };
      show(1, 1);
      for (let i = 0; i < 16; i++) man.animate(0.05, h.T);
      st.still = 0.2 + k * 0.18;
      H2.opt = { down: 0.5, shake: k > 2 ? 1 : 0 };
      snd.heavy(-0.3, 0.6 + k * 0.2);
      if (k > 1) snd.breath(-0.4, 1 + k * 0.25);
      snd.presence(0.1 + k * 0.1, -0.35, 0);
      X.headlight(x + 0.45, 1.7, z - 0.85, 0.5 - k * 0.03, 0xd8dcf0);
      if (d > 0 && k === 0) X.say('', 'He isn’t in the photograph any more.', 2.4, true);
    }
    // whole for a moment, so that you know what you are looking for
    box0.classList.add('done');
    deck();
    let t = 0;
    while (t < 2.5) {
      t += h.dt;
      if (t > 1.6 && t - h.dt <= 1.6) snd.brace(0.95);
      cut([-2.5, 1.12, 1.35], [-4.75, 1.02, 3.75], 48, 0.5);
      yield;
    }
    snd.slam();
    X.black(0.2);
    X.shake(0.7);
    snd.puff();
    {
      let n = 0;
      t = 0;
      const L = cells.map((_, i) => i).sort(() => random() - 0.5);
      while (n < 12) {
        t += h.dt;
        cut([-2.5, 1.12, 1.35], [-4.75, 1.02, 3.75], 48, 0.5);
        while (n < 12 && t > n * 0.07) {
          const i = L[n++];
          R[i] = 1 + ((random() * 3) | 0);
          spin(i);
          snd.tock();
        }
        yield;
      }
    }
    box0.classList.remove('done');
    live2 = true;
    st.tiles = { R, turn };
    mark();
    let bk = 0,
      bt = 0;
    t = 0;
    while (!solved) {
      t += h.dt;
      if ((nt -= h.dt) < 0) {
        nt = 9.5 - min(stage, 4) * 0.6;
        if (stage >= NP.length + 1) {
          // he reaches over her shoulder, and takes the picture
          for (let q = 0; q < 12; q++) {
            R[q] += 2;
            spin(q);
            snd.tock();
            yield* wait(0.05);
          }
          X.tiles(null);
          yield* nights.night('glass');
          begin();
          X.noskip(true);
          st.noskip = true;
          H2.stand(-3.7, 3.65, PI);
          H2.opt = { down: 0.5 };
          dogAt(-2.6, 2.4, -1.2);
          R.forEach((v, i) => {
            R[i] += 2;
            spin(i);
          });
          for (let q = 0; q < 3; q++) {
            const i = (random() * 12) | 0;
            R[i] += 1;
            spin(i);
          }
          best = 0;
          deck();
          stage = 1;
          step(-1);
          mark();
          nt = 14;
        } else step(1);
      }
      cut([-2.5, 1.12, 1.35], [-4.75, 1.02, 3.75], 48, 0.6);
      if (bk < 2 && right() > (bk ? 9 : 5) && t > bt + 3) {
        bk++;
        bt = t;
        const L = R.map((v, i) => i).filter((i) => R[i] % 4 === 0 && i !== sel),
          i = L[(random() * L.length) | 0];
        if (i !== undefined) {
          X.shake(0.6);
          snd.crack();
          R[i] += 1;
          spin(i);
          X.say('', bk === 1 ? 'A piece turned by itself.' : 'Again.', 2, true);
        }
      }
      yield;
    }
    live2 = false;
    H2.opt = { down: 0.5 };
    if (stage) {
      // the picture takes him back
      X.black(0.2);
      snd.clack();
    }
    paint(src);
    show(0, 1);
    snd.presence(0);
    X.headlight(0, 0, 0, 0);
    sel = -1;
    mark();
    snd.little();
    box0.classList.add('done');
    talk(null, 'Hana', 'H37', 3.8);
    t = 0;
    while (t < 4.2) {
      t += h.dt;
      yield;
    }
    talk(null, 'Hana', 'H38', 3.4);
    t = 0;
    while (t < 2.2) {
      t += h.dt;
      yield;
    }
    // his face was scratched out. It isn't any more.
    {
      document.getElementById('tiles').classList.add('near');
      const im = X.photo2,
        d = im && im.width ? im : null;
      t = 0;
      let ck = 0;
      while (t < 5.4) {
        t += h.dt;
        const a = smooth(1.8, 4, t);
        if (d)
          cells.forEach((c, i) => {
            const x = c.getContext('2d');
            x.globalAlpha = 1;
            x.drawImage(src, (i % W) * sw, ((i / W) | 0) * sh, sw, sh, 0, 0, 150, 150);
            x.globalAlpha = a;
            x.drawImage(d, (i % W) * sw, ((i / W) | 0) * sh, sw, sh, 0, 0, 150, 150);
            x.globalAlpha = 1;
          });
        if (!ck && t > 4.2) {
          ck = 1;
          snd.crack();
        }
        if (t > 4.5 && t - h.dt <= 4.5) snd.brace(0.95);
        yield;
      }
    }
    document.getElementById('tiles').classList.remove('near');
    X.tiles(null);
    document.getElementById('photo').classList.remove('done');
    st.tiles = null;
    X.black(0.3);
    snd.glass();
    snd.boom();
    X.shake(1);
    yield* wait(0.5);
    X.noskip(false);
    st.noskip = false;
    talk(null, 'Hana', 'H39', 4.1);
    yield* h.faceShot(H2, 4.2, 0.3, { away: 1.1, inn: 0.2, c: 0xcfdcff });
    H2.opt = {};
    // who brought him in
    snd.hush(3.4, 2);
    say('', 'You carried him into the house. Piece by piece, in your own mouth.', 4);
    yield* shot(
      4,
      move(
        [D.x + sin(D.a + 0.25) * 1.15, 0.62, D.z + cos(D.a + 0.25) * 1.15],
        [D.x + sin(D.a + 0.2) * 0.95, 0.6, D.z + cos(D.a + 0.2) * 0.95],
        [D.x, 0.58, D.z],
        undefined,
        40,
      ),
    );
    C.yaw = 0;
    end();
    yield* lullaby(true);
  }
  // 5 answer the lullaby
  function* lullaby(live) {
    h.save(23);
    if (!live) {
      yield* h.setup('house', 1, -0.2, PI / 2, 0.55);
      H2.stand(0.2, -0.2, PI / 2);
      food(PLATES[3]);
    }
    X.rain(true);
    X.dark(0.55);
    st.diary = 1;
    X.diary(true);
    st.follow = true;
    st.amb = true;
    bellsG.visible = true;
    prowl({ first: 50 });
    while (!(X.worldName() === 'up' && D.x > u(-1.4) && D.x < u(4.5) && D.z > 1.0)) {
      t3(5, 'Someone is humming upstairs, in Hana’s old room. The candles are behind that wall.');
      st.target = { x: u(1.2), z: 2.2 };
      yield;
    }
    st.target = null;
    calm(60);
    begin();
    snd.presence(0.35, 0, 0);
    say('Genzo', 'G06', 3.9);
    yield* shot(4.0, move([u(1.9), 1.0, 1.6], [u(1.2), 0.85, 2.0], [u(0.33), 0.7, 3.95], undefined, 50, 44));
    snd.presence(0);
    C.yaw = 0;
    end();
    // Hana stays by the door: the view of the bells has to be free
    st.follow = false;
    H2.stand(u(3.5), 1.6, atan2(-3.2, 2.3));
    let round = 0,
      miss = 0;
    const LEN = [3, 4, 5];
    let seq = [];
    // he plays it for you: an arm through the bars of the window, one finger on the bell
    const tap = (i, n, k) => {
        const b = bells[n],
          s = i ? -1 : 1,
          e = 0.62 * (1 - k);
        nights.reach(
          nights.hands[i],
          [b.x + s * (0.34 + e * 0.3), 1.16 + e * 0.3, 4.66 + e],
          [b.x + s * 0.01, 0.66, 4.02],
          s * 0.5,
        );
        if (k <= 0.01) nights.hands[i].visible = false;
        else if (i !== tap.i || n !== tap.n) snd.scrape((b.x - D.x) * 0.4, 0.25);
        tap.i = i;
        tap.n = n;
      },
      // what of him stays in the room while it is your turn: nothing, then his fingers over the bar, then all of him behind it
      rest2 = () => {
        if (round < 1) return;
        nights.reach(nights.hands[2], [u(1.62), 1.36, 4.5], [u(1.36), 0.98, 3.93], 0.3);
        nights.reach(nights.hands[3], [u(-0.96), 1.36, 4.5], [u(-0.7), 0.98, 3.93], -0.3);
        if (round > 1) sit();
      },
      sit = () => {
        man.root.rotation.x = man.root.rotation.z = 0;
        man.place(u(0.33), 4.42, PI);
        st.manY = -0.66;
        man.pose = { L: [-0.6, 0.5, -0.6], R: [-0.6, 0.5, -0.6], lean: 0.12 };
        man.nod = 0.35;
        show(1, 1);
        X.headlight(u(0.33), 0.8, 3.4, 0.4, 0xffb070);
      },
      away = () => {
        nights.noHands();
        st.manY = 0;
        man.nod = man.look = 0;
        show(0, 1);
        X.headlight(0, 0, 0, 0);
      };
    const play = function* () {
      begin();
      X.noskip(true);
      st.noskip = true;
      dogAt(u(0.33), 2.5, 0);
      if (round > 1) sit();
      cut([u(0.33), 0.95, 2.05], [u(0.33), 0.66, 3.95], 56, 0.5);
      let t = 0;
      while (t < 0.7) {
        t += h.dt;
        yield;
      }
      for (let i = 0; i < seq.length; i++) {
        t = 0;
        let rang = 0;
        while (t < 0.84) {
          t += h.dt;
          tap(i % 2, seq[i], smooth(0, 0.26, t) * (1 - smooth(0.42, 0.8, t)));
          if (!rang && t > 0.26) {
            rang = 1;
            ringB(seq[i]);
          }
          yield;
        }
      }
      nights.noHands();
      rest2();
      X.noskip(false);
      st.noskip = false;
      C.yaw = 0;
      end();
    };
    while (round < 3) {
      X.dark(0.5 + round * 0.14);
      if (round) {
        for (let q = 0; q < 4; q++) after(q * 0.6, () => snd.heavy(-0.6 + q * 0.2, 0.5 + round * 0.25));
        after(2.6, () => snd.creak(0));
      }
      seq = [...Array(LEN[round])].map(() => (random() * 4) | 0);
      st.seq = seq;
      let ok = false;
      while (!ok) {
        yield* play();
        let i = 0;
        st.at = 0;
        while (i < seq.length) {
          st.at = i;
          t3(
            5,
            `Listen, then ring the bells in the same order. Song ${round + 1} of 3, note ${i + 1} of ${seq.length}`,
          );
          const n = bells
            .map((b, k) => [hypot(b.x - D.x, b.z - 0.45 - D.z), k])
            .sort((p, q) => p[0] - q[0])[0];
          let hit = -1;
          if (n[0] < 0.5 && pr.s === 'away') {
            st.label = 'Ring this bell';
            st.act = () => {
              hit = n[1];
            };
          }
          yield;
          if (hit >= 0) {
            st.label = '';
            st.act = null;
            ringB(hit);
            if (hit === seq[i]) {
              i++;
              if (round > 1) snd.breath(0, 0.7);
            } else {
              miss++;
              let t = 0;
              while (t < 0.5) {
                t += h.dt;
                yield;
              }
              snd.boom();
              X.shake(0.5);
              X.black(0.3);
              if (miss % 3 === 0) {
                away();
                yield* nights.night('lap');
                rest2();
                dogAt(u(0.33), 2.3, 0);
                C.yaw = 0;
                break;
              }
              {
                const w = C.yaw + PI,
                  p = { x: D.x + sin(w) * 1.6, z: D.z + cos(w) * 1.6 };
                if (X.clear(D, p, 0.1)) {
                  snd.breath(0, 1.8);
                  man.place(p.x, p.z, C.yaw);
                  man.pose = { L: [-0.1, 0.08, -0.2], lean: 0.25 };
                  show(1, 1);
                  X.glance(0.7);
                  after(0.75, () => {
                    X.black(0.15);
                    show(0, 1);
                  });
                }
              }
              // he is a patient teacher: he shows you the right one
              if (miss % 3 === 1) {
                away();
                const n = seq[i];
                begin();
                dogAt(u(0.33), 2.5, 0);
                cut([u(0.33), 0.95, 2.05], [bells[n].x, 0.7, 3.95], 44, 0.5);
                for (let q = 0; q < 2; q++) {
                  let t = 0,
                    r = 0;
                  while (t < 0.9) {
                    t += h.dt;
                    cut([u(0.33), 0.95, 2.05], [mix(u(0.33), bells[n].x, 0.7), 0.7, 3.95], 44, 0.5);
                    tap(0, n, smooth(0, 0.3, t) * (q ? 1 - smooth(0.5, 0.85, t) : 1));
                    if (!r && t > 0.3) {
                      r = 1;
                      ringB(n);
                      if (!q) say('Genzo', 'G08', 2);
                    }
                    yield;
                  }
                }
                end();
                C.yaw = 0;
              } else say('Genzo', 'G07', 2);
              if (miss % 3 === 2) {
                away();
                coming(7);
                while (pr.s !== 'away') {
                  t3(5, 'He heard the wrong note.');
                  yield;
                }
              }
              t = 0;
              while (t < 1.2) {
                t += h.dt;
                yield;
              }
              break;
            }
          }
        }
        ok = i >= seq.length;
      }
      round++;
      away();
      snd.little();
      let t = 0;
      while (t < 1) {
        t += h.dt;
        yield;
      }
    }
    calm(40);
    st.follow = true;
    begin();
    snd.lock();
    fall('book', u(2.6), 4.2, 1.6);
    talk(null, 'Hana', 'H40', 3.2);
    yield* shot(3.3, move([u(1.9), 1.2, 1.7], [u(1.7), 1.15, 2.0], [u(0.33), 0.7, 3.9], undefined, 46));
    // the drawing: she was five, and she drew a place she has never seen
    H2.stand(u(3.55), 3.12, PI / 2);
    H2.opt = {};
    X.headlight(u(3.7), 1.5, 2.6, 0.5, 0xffd9b0);
    talk(null, 'Hana', 'H41', 2.8);
    yield* shot(2.9, move([u(2.5), 1.3, 2.35], [u(2.75), 1.3, 2.5], [u(4.54), 1.1, 3], undefined, 44, 38));
    talk(null, 'Hana', 'H42', 4);
    st.still = 1;
    yield* shot(
      2.3,
      move([u(3.86), 1.08, 2.94], [u(4.16), 1.14, 3], [u(4.54), 1.03, 3], [u(4.54), 1.155, 3], 42, 32),
    );
    // "but I have never been there": she has turned away from it
    H2.a = -PI / 2;
    yield* h.faceShot(H2, 2.1, 0.3);
    H2.a = PI / 2;
    X.headlight(0, 0, 0, 0);
    st.still = 0;
    C.yaw = PI;
    end();
    quiet();
    yield* grave(true);
  }
  function* grave(live) {
    h.save(13);
    if (!live) {
      yield* h.setup('house', 3.8, 2.2, 0, 0.5);
      H2.stand(4.4, 1.6, 0);
      food(PLATES[3]);
    }
    X.rain(true);
    st.diary = 1;
    X.diary(true);
    st.follow = true;
    quiet();
    st.hunt = null;
    yield* at(4.4, 3.4, 1.3, '', (t, near) => {
      t3(6, 'Yuki’s collar is buried with her in the garden. Go to the front door.');
      st.target = { x: 4.4, z: 3.4 };
      return X.worldName() === 'house' && near && far(H2, D) < 3.2;
    });
    begin();
    st.follow = false;
    H2.stand(4.9, 4.0, 0);
    dogAt(4.1, 3.6, 0);
    openGate(true, 1);
    snd.thunder(0.8);
    X.flash(0.8);
    yield* shot(3.2, move([3.4, 0.7, 2.0], [3.6, 0.75, 2.4], [4.4, 0.9, 5.4], undefined, 50, 46));
    talk(null, 'Hana', 'H43', 3.4);
    H2.a = PI; // she turns her back to the storm and looks at him
    yield* h.faceShot(H2, 3.4, 0.3);
    H2.a = 0;
    yield* h.settle(0);
    end();
    let li = 6,
      seen = 0,
      told = 0,
      px = 0;
    st.holdName = 'He is coming for Hana';
    st.barked = false;
    // Hana holds the door. His shadow goes from window to window behind the cloth, then he is in the doorway behind her.
    // He never moves while you look at him
    const HW = [-5.6, -4.3, -3.0, -1.75, [4.62, 3.35], [4.8, 3.86]],
      spot = () => (typeof HW[px] === 'number' ? { x: HW[px], z: 4.8 } : { x: 4.7, z: 4.6 }),
      out = () => man.root.visible || shade.visible,
      sees = () => {
        const p = spot(),
          w = atan2(p.x - D.x, p.z - D.z) - C.yaw;
        return cos(w) > 0.76 && D.z > 4.9;
      },
      stand = (k) => {
        px = k;
        const p = HW[k],
          paperV = typeof p === 'number';
        shade.visible = paperV;
        show(paperV ? 0 : 1, 1);
        if (paperV) {
          const Q = shade.material.uniforms;
          Q.run.value = 0;
          Q.k.value = 1;
          Q.near.value = k * 0.12;
          shade.position.set(p, 0.05, 4.83);
          shade.scale.set(1, 1, 1);
          X.headlight(0, 0, 0, 0);
          return;
        }
        man.place(p[0], p[1], 0);
        man.pose =
          k > 4
            ? { L: [-1.0, -0.05, -0.5], R: [-0.1, 0.06, -0.1], lean: 0.1 }
            : { L: [-0.1, 0.06, -0.15], R: [-0.1, 0.06, -0.15] };
        X.headlight(4.35, 1.85, 5.1, 0.34, 0xffb878);
      };
    H2.stand(4.72, 4.5, 0);
    function* taken() {
      // it takes no time at all
      begin();
      X.noskip(true);
      st.noskip = true;
      st.hideDog = true;
      st.hold = 0;
      shade.visible = false;
      man.place(4.8, 3.86, 0);
      show(1, 1);
      man.pose = { L: [-1.0, -0.1, -0.5], R: [-0.1, 0.06, -0.1], lean: 0.1 };
      X.headlight(4.45, 1.7, 4.9, 0.4, 0xffc890);
      snd.presence(0);
      st.still = 1;
      yield* shot(
        2.6,
        move([4.35, 1.15, 8.6], [4.4, 1.2, 6.7], [4.8, 1.25, 3.9], [4.85, 1.38, 3.7], 36, 26),
        null,
        (t) => {
          man.look = 0.3 * smooth(1.4, 1.8, t);
          if (t > 1.3 && t - h.dt <= 1.3) snd.breath(0, 2);
        },
      );
      openGate(false, 1);
      yield* shot(0.95, () => ({ pos: [4.4, 1.2, 6.7], look: [4.7, 1.3, 3.8], fov: 27, hand: 0.5 }));
      snd.slam();
      snd.lock();
      X.shake(1);
      X.headlight(0, 0, 0, 0);
      yield* shot(1.5, move([4.4, 1.2, 6.7], [4.4, 1.1, 7.4], [4.5, 1.1, 4.7], undefined, 34, 40));
      st.noskip = false;
      X.noskip(false);
      h.fail(
        'He took her',
        'Look back at the doorway. He cannot move while you watch, and a bark drives him back.',
        'still',
      );
      while (true) yield;
    }
    const tickG = () => {
      const w = sees();
      st.hold = min(99.9, st.hold + h.dt * (w ? 0.12 : 0.66));
      const k = min(HW.length - 1, floor(st.hold / 16.7));
      if (st.hold > 8 && (!out() || (!w && k !== px))) {
        if (out() && k > px) snd.creak(clamp((spot().x - D.x) * 0.1, -0.7, 0.7));
        stand(k);
      }
      if (w && out() && !told && D.z > 5.5) {
        told = 1;
        snd.boom();
        X.hint('He is in the house. He cannot move while you watch. Bark at him.');
      }
      if (st.barked) {
        st.barked = false;
        if (w && out() && far(D, spot()) < 14) {
          st.hold = max(8.1, st.hold - 15);
          snd.hurt();
          X.black(0.12);
          stand(min(px, floor(st.hold / 16.7)));
        }
      }
      if ((li -= h.dt) < 0) {
        li = 8 + random() * 7;
        X.flash(1);
        seen++;
        after(0.6, () => snd.thunder(0.9));
      }
      return st.hold > 99;
    };
    foxes.forEach((f) => {
      f.g.visible = true;
      f.q = (f.need + 1 + ((random() * 3) | 0)) % 4;
      f.a = (f.q * PI) / 2;
    });
    let nf = 0;
    st.fox = foxes;
    while (nf < 4) {
      nf = foxes.filter((f) => f.q % 4 === f.need).length;
      foxes.forEach((f) => {
        const ok = f.q % 4 === f.need;
        f.eyes.forEach((e) => e.material.color.set(ok ? 0xffb050 : 0x7f9cd0));
        f.gaze.material.color.set(ok ? 0xc07828 : 0x30425f);
      });
      t3(6, `Turn the four stone lions, until all their eyes light Yuki’s grave. ${nf} of 4`);
      const n = foxes.map((f) => [far(f, D), f]).sort((p, q) => p[0] - q[0])[0];
      if (n[0] < 0.95) {
        st.label = 'Turn the lion';
        st.act = () => {
          n[1].q++;
          snd.scrape(0, 0.4);
          snd.heavy(0, 0.6);
        };
      } else {
        st.label = '';
        st.act = null;
      }
      if (tickG()) yield* taken();
      yield;
    }
    st.label = '';
    st.act = null;
    snd.thunder(1.2);
    X.flash(1.2);
    X.shake(0.8);
    snd.bigbell(0.5);
    say('', 'The ground over the grave goes soft.', 2.6);
    let dug = false;
    bury([
      {
        x: -6.4,
        z: 10.25,
        r: 1.2,
        found: () => {
          dug = true;
        },
      },
    ]);
    while (!dug) {
      t3(6, 'Smell for Yuki, and stay over her scent.');
      if (tickG()) yield* taken();
      yield;
    }
    X.headlight(0, 0, 0, 0);
    shade.visible = false;
    show(0, 1);
    buried = [];
    yuki.visible = true;
    yuki.position.set(-6.4, 0.06, 10.3);
    snd.little();
    yield* catLeap(-8.2, 1.2, 6.4, -2, 13);
    snd.brace(1.1); // the cat was the joke. This is not
    yield* wait(1.1);
    say('', 'Yuki’s collar, with a small bell. The bell from the forest.', 3.6);
    yuki.visible = false;
    man.place(5.0, 1.7, 0);
    show(1, 1);
    man.pose = { L: [-0.5, 0.1, -0.7] };
    begin();
    snd.hit('seen');
    yield* shot(2.8, move([4.3, 1.15, 10.5], [4.35, 1.2, 9], [4.75, 1.2, 3.4], undefined, 30, 17));
    yield* h.settle(atan2(4.4 - D.x, 4.7 - D.z), 0.6);
    end();
    st.foe = man;
    hunt({ sp: 0.3, need: 2, gap: [30, 40], first: 99, kill: 9 });
    hn.on = true;
    hn.hits = 0;
    hn.stun = 1;
    D.voice = 3;
    while (hn.on) {
      t3(6, 'He’s behind her! Run back and bark!');
      st.target = { x: 4.4, z: 4.2 };
      yield;
    }
    st.target = null;
    st.holdName = '';
    begin();
    openGate(false, 1);
    snd.slam();
    snd.lock();
    H2.stand(4.6, 3.2, PI);
    dogAt(4.1, 2.6, PI);
    talk(null, 'Hana', 'H44', 4.1);
    H2.opt = { down: 0.5 };
    yield* shot(1.6, move([5.4, 0.7, 1.6], [5.36, 0.72, 1.65], [4.4, 0.8, 3.0], undefined, 46));
    H2.opt = { down: 0.2 };
    yield* h.faceShot(H2, 2.6, 0.3, { rise: -0.06 });
    H2.opt = {};
    yield* h.settle(PI);
    end();
    yield* lab.run(true);
    yield* shutRoom(true);
  }
  function* shutRoom(live) {
    h.save(14);
    if (!live) {
      yield* h.setup('house', 4.2, 1.4, PI, 0.55);
      H2.stand(4.6, 2.4, PI);
      food(PLATES[3]);
    }
    X.rain(true);
    X.dark(0.6);
    st.diary = 1;
    X.diary(true);
    st.follow = true;
    box.visible = true;
    st.amb = true;
    prowl({ first: 60 });
    setClocks();
    glassy(true);
    wheels.forEach((w) => {
      w.k = (random() * 8) | 0;
      w.a = (-w.k * PI) / 4;
    });
    while (!(X.worldName() === 'up' && hypot(D.x - u(5.8), D.z) < 1.5 && H2.x < -80 && far(H2, D) < 3.4)) {
      t3(7, 'The blade is upstairs, in the shut room at the end of the hall.');
      st.target = { x: u(5.8), z: 0.1 };
      yield;
    }
    st.target = null;
    // nobody stops walking here: she tears the boards off, goes in, and he follows her
    calm();
    st.follow = false;
    const panel = house.up.shut,
      LN = [
        [0, 'H46', 4.2],
        [6.6, 'H47', 4.6],
      ];
    let t = 0,
      open = -1,
      inside = 0;
    say('Hana', 'H45', 3.3);
    while (inside < 9) {
      t += h.dt;
      t3(7, open < 0 ? 'Hana is breaking the boards.' : 'Follow Hana into the shut room.');
      if (open < 0) {
        if (far(H2, { x: u(5.45), z: 0.1 }) > 0.15) h.guide(H2, { x: u(5.45), z: 0.1 }, 1.6);
        else {
          H2.v = 0;
          face(H2, u(5.8), 0.9, 6);
          H2.opt = { pull: 1, shake: 0.4 };
          if (t > 1 && floor(t * 1.6) !== floor((t - h.dt) * 1.6)) {
            snd.crack();
            X.shake(0.15);
          }
        }
        if (t > 2.8) {
          open = 0;
          H2.opt = {};
          snd.crash(0, 1);
          snd.crack();
          X.shake(0.6);
          openShut(true);
        }
      }
      if (open >= 0 && open < 1) {
        open = min(1, open + h.dt * 2.6);
        panel.position.x = u(mix(5.8, 6.75, smooth(0, 1, open)));
        panel.rotation.z = 0.06 * open;
      }
      if (open >= 0) {
        if (far(H2, { x: u(5.15), z: 2.75 }) > 0.2) h.guide(H2, { x: u(5.15), z: 2.75 }, 1.7);
        else {
          H2.v = 0;
          face(H2, u(5.8), 4, 4);
          H2.opt = { down: 0.45 };
        }
        if (inside || (D.z > 1.5 && D.x > u(4.6))) {
          inside += h.dt;
          if (LN.length && inside > LN[0][0]) {
            const l = LN.shift();
            say('Hana', l[1], l[2]);
          }
        } else st.target = { x: u(5.9), z: 2.3 };
        if (inside) st.target = null;
      }
      yield;
    }
    H2.opt = {};
    st.follow = true;
    yield* clockHunt();
  }
  // the tall mirror in the storeroom. What stands behind him is only in there
  let mir = null;
  const MZ = 0.93,
    MX = u(-2.78);
  function glassy(v) {
    if (!mir) {
      if (!v) return;
      const g = new THREE.Group(),
        R = new Reflector(new THREE.PlaneGeometry(0.62, 1.42), {
          textureWidth: 512,
          textureHeight: 1024,
          color: 0x9aa3a6,
          clipBias: 0.002,
        }),
        pic = std(0x1d2224, 0.12, { metalness: 1 }),
        idle = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 1.42), pic);
      // the wet shine of the floor belongs to the other camera
      const draw = R.onBeforeRender;
      R.onBeforeRender = (...a) => {
        const k = mirrorU.uMirK.value;
        mirrorU.uMirK.value = 0;
        draw.apply(R, a);
        mirrorU.uMirK.value = k;
      };
      R.position.set(0, 0.86, 0);
      idle.position.set(0, 0.86, 0.001);
      g.add(R, idle);
      for (const s of [-1, 1]) {
        const q = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.62, 0.05), wood);
        q.position.set(s * 0.335, 0.84, -0.01);
        q.castShadow = true;
        g.add(q);
      }
      for (const y of [0.12, 1.6]) {
        const q = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.06, 0.05), wood);
        q.position.set(0, y, -0.01);
        g.add(q);
      }
      const bk = new THREE.Mesh(new THREE.BoxGeometry(0.66, 1.48, 0.02), wood);
      bk.position.set(0, 0.86, -0.02);
      g.add(bk);
      // the crack
      const c = document.createElement('canvas');
      c.width = 256;
      c.height = 586;
      const x = c.getContext('2d');
      x.lineCap = 'round';
      const ray = (px, py, a, n, w) => {
        for (let j = 0; j < n; j++) {
          const l = 14 + random() * 30,
            qx = px + cos(a) * l,
            qy = py + sin(a) * l;
          x.strokeStyle = `rgba(225,236,245,${0.35 + random() * 0.5})`;
          x.lineWidth = w * (1 - j / n) + 0.3;
          x.beginPath();
          x.moveTo(px, py);
          x.lineTo(qx, qy);
          x.stroke();
          if (random() < 0.3 && w > 0.7) ray(qx, qy, a + (random() < 0.5 ? 0.8 : -0.8), 4, w * 0.5);
          px = qx;
          py = qy;
          a += (random() - 0.5) * 0.7;
        }
      };
      for (let i = 0; i < 11; i++) ray(150, 170, i * 0.62 + random() * 0.45, 9 + random() * 8, 0.9);
      for (let i = 0; i < 26; i++) {
        const a = random() * 7,
          q = 10 + random() * 46;
        ray(150 + cos(a) * q, 170 + sin(a) * q, a + 1.57, 2, 0.5);
      }
      const ct = new THREE.CanvasTexture(c),
        ck = new THREE.Mesh(
          new THREE.PlaneGeometry(0.62, 1.42),
          new THREE.MeshBasicMaterial({ map: ct, transparent: true, depthWrite: false }),
        );
      ck.position.set(0, 0.86, 0.004);
      ck.visible = false;
      g.add(ck);
      g.position.set(MX, 0, MZ);
      scene.add(g);
      mir = { g, R, idle, ck };
    }
    mir.g.visible = v;
    mir.R.visible = false;
    mir.idle.visible = true;
    if (!v) mir.ck.visible = false;
  }
  function* looking() {
    glassy(true);
    begin();
    X.noskip(true);
    st.noskip = true;
    const { R, idle, ck } = mir,
      L = [];
    // he is on a layer of his own: only the camera inside the mirror sees it
    man.root.traverse((o) => L.push([o, o.layers.mask]));
    const only = (v) => L.forEach(([o, m]) => (v ? o.layers.set(7) : (o.layers.mask = m)));
    R.camera.layers.mask = X.cam.layers.mask | (1 << 7);
    R.visible = true;
    idle.visible = false;
    dogAt(MX + 0.06, MZ + 0.78, PI);
    show(0, 1);
    X.headlight(MX + 0.42, 1.3, MZ + 0.42, 0.62, 0xffdcb4);
    st.still = 1;
    snd.before(1, 1.2); // he is in the mirror for a while before anything tells you
    const from = [MX + 0.34, 0.98, MZ + 2.12],
      aim = [MX + 0.02, 0.9, MZ],
      far0 = [MX - 0.2, MZ + 2.95],
      near0 = [MX - 0.13, MZ + 1.25];
    yield* shot(2.2, move(from, [from[0], 0.9, from[2] - 0.08], aim, undefined, 42), null, (t) => {
      D.tilt = 0.28 * smooth(0.9, 1.3, t);
    });
    only(true);
    man.place(...far0, PI);
    man.pose = { L: [-0.1, 0.07, -0.12], R: [-0.1, 0.07, -0.12] };
    X.black(0.14);
    show(1, 1);
    yield* shot(
      1.6,
      move([from[0], 0.9, from[2] - 0.08], [from[0], 0.9, from[2] - 0.14], aim, undefined, 42, 40),
    );
    // nobody. He looks round, and there is nobody
    st.still = 0.8;
    yield* shot(
      1.9,
      move(
        [MX + 0.32, 0.5, MZ + 0.12],
        [MX + 0.3, 0.52, MZ + 0.14],
        [MX + 0.02, 0.62, MZ + 1.3],
        undefined,
        60,
        56,
      ),
      null,
      (t) => {
        D.tilt = 0;
        D.a = PI + 1.9 * smooth(0.2, 0.7, t) * (1 - smooth(1.2, 1.7, t));
      },
    );
    D.a = PI;
    man.place(...near0, PI);
    snd.breath(0, 1.8);
    st.still = 1;
    snd.before(1);
    yield* shot(
      3.1,
      (k, t) => ({
        pos: [from[0], 0.9, from[2] - 0.14 - 0.12 * k],
        look: [aim[0], mix(0.9, 1.06, smooth(0.4, 2.2, t)), aim[2]],
        fov: 41,
      }),
      null,
      (t) => {
        const k = smooth(0.5, 1.9, t);
        man.pose = { L: [-0.1 - 0.75 * k, 0.05, -0.12 - 0.3 * k], R: [-0.1, 0.07, -0.12], lean: 0.3 * k };
        // Shiro feels a hand that is not there
        D.tilt = -0.22 * smooth(1.7, 2, t);
        D.up = -0.35 * smooth(1.7, 2, t);
        man.nod = -0.32 * smooth(2.1, 2.5, t); // and now he looks at you
        if (t > 1.8 && t - h.dt <= 1.8) snd.whine();
      },
    );
    ck.visible = true;
    snd.glass();
    snd.sting();
    X.shake(1.5);
    yield* shot(0.55, () => ({
      pos: [from[0], 0.9, from[2] - 0.26],
      look: [aim[0], 1.02, aim[2]],
      fov: 34,
      hand: 4,
    }));
    X.black(0.55);
    snd.clack();
    show(0, 1);
    only(false);
    man.nod = 0;
    man.pose = {};
    D.tilt = D.up = 0;
    R.visible = false;
    idle.visible = true;
    X.headlight(0, 0, 0, 0);
    yield* wait(0.55);
    st.still = 0.3;
    st.noskip = false;
    X.noskip(false);
    C.yaw = 0;
    dogAt(MX + 0.06, MZ + 0.9, 0);
    end();
    after(1.2, () => say('Hana', 'H50', 2.4));
  }
  function* look(k) {
    // one clock: study it, then pay for it
    begin();
    calm();
    const f = [sin(k.r), cos(k.r)];
    X.ease(0.5);
    snd.tock();
    st.hideDog = true;
    X.headlight(k.x + f[0] * 0.9, 0.8, k.z + f[1] * 0.9, 0.35, 0xe8e2d0);
    yield* shot(
      3.8,
      move(
        [k.x + f[0] * 1.35, 0.55, k.z + f[1] * 1.35],
        [k.x + f[0] * 0.98, 0.36, k.z + f[1] * 0.98],
        [k.x, 0.27, k.z],
        undefined,
        44,
        42,
      ),
      null,
      (t) => {
        if (floor(t) !== floor(t - h.dt)) snd.tock();
      },
    );
    if (!k.seen) {
      k.seen = true;
      st.seen.push(k);
      puz.seen.push(clocks.indexOf(k));
      keepPuz();
      showClues();
      if (st.seen.length === 4) {
        // the hint about the lying clock: it waits for a scene to end, it is never lost
        const tell = () => st.checkpoint === 15 && (st.cine ? after(2, tell) : X.say('Hana', 'H48', 5.6));
        after(5, tell);
      }
    }
    st.hideDog = false;
    X.headlight(0, 0, 0, 0);
    X.ease(0.5);
    end();
    const kind = PLACE[clocks.indexOf(k)][3];
    if (k.paid) return;
    k.paid = 1;
    if (kind === 'dolls') {
      // they look at you. Then all of them look at something else
      const dl = house.up.dolls,
        q0 = { x: u(-2.62), z: -3.05 },
        at0 = (d, p, k) => {
          const w = clamp(atan2(p.x - d.g.position.x, p.z - d.g.position.z) - d.g.rotation.y, -1.55, 1.55);
          d.head.rotation.y = mix(d.head.rotation.y, w, k);
        };
      begin();
      X.noskip(true);
      st.noskip = true;
      st.dollLook = 0;
      st.hideDog = true;
      X.headlight(u(-4.5), 1.4, -2.3, 0.95, 0xffdcb0);
      const cam0 = { x: u(-4.6), z: -1.75 };
      yield* shot(
        1.5,
        move([cam0.x, 0.95, cam0.z], [cam0.x, 0.93, cam0.z - 0.25], [u(-4.6), 0.72, -4.2], undefined, 52),
      );
      X.black(0.22);
      snd.crack();
      dl.forEach((d) => at0(d, cam0, 1));
      yield* shot(
        1.5,
        move([cam0.x, 0.93, -2.15], [cam0.x, 0.92, -2.45], [u(-4.6), 0.75, -4.2], undefined, 46, 40),
      );
      // one after the other, along the row
      let n = -1;
      man.place(q0.x, q0.z, -PI / 2 - 0.5);
      man.pose = { L: [-0.1, 0.06, -0.1], R: [-0.1, 0.06, -0.1] };
      man.nod = 0.55;
      yield* shot(
        2.1,
        () => ({ pos: [cam0.x, 0.92, -2.45], look: [u(-4.6), 0.75, -4.2], fov: 40 }),
        null,
        (t) => {
          dl.forEach((d) => {
            const k = clamp((d.g.position.x - u(-6.3)) / 3.6);
            if (t > 0.25 + k * 0.9) at0(d, q0, min(1, h.dt * 16));
          });
          const m = floor((t - 0.25) / 0.11);
          if (m !== n && t > 0.25 && t < 1.35) {
            n = m;
            snd.tock();
          }
        },
      );
      show(1, 1);
      snd.presence(0.3, 0.6, 0);
      X.headlight(u(-3.3), 1.3, -2.55, 0.42, 0xdfe4ff);
      yield* shot(
        2.6,
        (k, t) => ({
          pos: [cam0.x, 0.92, -2.45],
          look: [
            mix(u(-4.6), q0.x, smooth(0, 1.1, t)),
            mix(0.75, 1.42, smooth(0.3, 1.2, t)),
            mix(-4.2, q0.z, smooth(0, 1.1, t)),
          ],
          fov: mix(40, 34, smooth(0.8, 2.4, t)),
        }),
        null,
        (t) => {
          man.nod = 0.55 * (1 - smooth(1.4, 2, t));
          man.look = 0.85 * smooth(1.35, 1.75, t);
          if (t > 1.5 && t - h.dt <= 1.5) snd.breath(0.4, 2);
        },
      );
      snd.presence(0);
      snd.brace(0.72);
      snd.clack();
      X.black(0.45);
      show(0, 1);
      man.nod = man.look = 0;
      X.headlight(u(-4.5), 1.4, -2.3, 0.95, 0xffdcb0);
      dl.forEach((d) => at0(d, cam0, 1));
      yield* wait(0.75);
      dl.forEach((d, i) => fall(d.g, 0, 0, 0, (random() - 0.5) * 1.5, 1 + random() * 1.8, i * 0.03));
      snd.sting();
      snd.crash(0, 1);
      yield* shot(
        1.8,
        move([cam0.x, 0.92, -2.3], [cam0.x, 0.6, -1.7], [u(-4.5), 0.4, -3.8], undefined, 52, 52, 4),
      );
      X.headlight(0, 0, 0, 0);
      st.hideDog = false;
      st.noskip = false;
      X.noskip(false);
      C.yaw = PI;
      end();
      // and every stopped clock in the house strikes once
      after(0.5, () => {
        snd.tock();
        snd.bigbell(0.35);
      });
      after(1.5, () => say('Hana', 'H49', 3.6));
    }
    if (kind === 'cat') yield* looking();
    if (kind === 'tub') {
      // the black water
      begin();
      const bx = u(5.9),
        bz = -4.1;
      man.place(bx, bz, -0.75);
      st.manY = -1.75;
      show(1, 1);
      man.pose = { L: [-0.6, 0.1, -0.9] };
      snd.drip();
      snd.before(1);
      yield* shot(
        2.2,
        move([u(4.4), 0.95, -2.6], [u(4.7), 0.95, -2.9], [bx, 0.6, bz], undefined, 46, 40),
        null,
        (t) => {
          if (floor(t * 2) !== floor((t - h.dt) * 2)) snd.drip();
        },
      );
      snd.sting();
      snd.crash(0, 0.7);
      X.shake(1);
      yield* shot(
        1.6,
        move([u(4.7), 0.95, -2.9], [u(4.75), 1.0, -2.95], [bx, 1.2, bz], [bx, 1.6, bz], 44, 40, 4),
        null,
        (t) => {
          st.manY = -1.75 + smooth(0, 0.35, t) * 1.75;
        },
      );
      st.manY = 0;
      man.place(u(4.6), -3.0, 0.5);
      C.yaw = -PI / 2 - 0.35; // clear of him: looking straight away put the camera inside his blanket
      D.nose = max(D.nose, 70);
      end();
      show(1, 1);
      pr.s = 'chase';
      pr.found = 0;
      pr.lost = 0;
      pr.stun = 2;
      pr.last = { x: D.x, z: D.z };
      X.hint('RUN!');
    }
    if (kind === 'living') {
      fall('frame', D.x + 0.5, D.z + 0.5, 1.9);
      fall('book', D.x - 0.5, D.z + 0.3, 2, 0, 0, 0.3);
      pr.t = max(pr.t, 40);
    }
  }
  function* clockHunt() {
    h.save(15);
    glassy(true);
    let tries = 0,
      missed = false,
      solved = false;
    while (!solved) {
      const n = st.seen.length;
      t3(
        8,
        n < 4
          ? `Find the stopped clocks. Each one hides a symbol. ${n} of 4 found`
          : tries < 2
            ? 'Set the three wheels on the box, earliest clock first. One clock is lying.'
            : 'Set the wheels: 3:15, then 3:50, then 4:44.',
      );
      const un = clocks.filter((k) => !k.seen).sort((a, b) => far(a, D) - far(b, D)),
        k = clocks.map((q) => [far(q, D), q]).sort((a, b) => a[0] - b[0])[0],
        nb = hypot(D.x - u(5.8), D.z - 3.4);
      st.target = un.length
        ? { x: un[0].x + sin(un[0].r) * 0.5, z: un[0].z + cos(un[0].r) * 0.5 }
        : { x: u(5.8), z: 3.3 };
      if (k[0] < 0.95) {
        st.label = 'Look at the clock';
        let go = 0;
        st.act = () => {
          go = 1;
        };
        yield;
        if (go) {
          st.label = '';
          st.act = null;
          yield* look(k[1]);
        }
        continue;
      }
      if (nb < 0.85) {
        st.label = 'Turn the wheels';
        let go = 0;
        st.act = () => {
          go = 1;
        };
        yield;
        if (!go) continue;
        st.label = '';
        st.act = null;
        // close on the box; the wheels answer to buttons or keys
        begin();
        X.noskip(true);
        st.noskip = true;
        calm();
        let act = '',
          sel = 0;
        X.ease(0.6);
        st.hideDog = true;
        X.headlight(u(5.8), 1.0, 3.25, 0.34, 0xffe2b8);
        X.dials({
          show: () => wheels.map((w) => chip(w.k)),
          sel: () => sel,
          turn: (i, d) => {
            wheels[i].k = (wheels[i].k + d + 8) % 8;
            sel = i;
            snd.tock();
          },
          try: () => {
            act = 'try';
          },
          leave: () => {
            act = 'leave';
          },
          key: (c) => {
            if (/KeyA|ArrowLeft/.test(c)) sel = (sel + 2) % 3;
            if (/KeyD|ArrowRight/.test(c)) sel = (sel + 1) % 3;
            if (/KeyW|ArrowUp/.test(c)) {
              wheels[sel].k = (wheels[sel].k + 1) % 8;
              snd.tock();
            }
            if (/KeyS|ArrowDown/.test(c)) {
              wheels[sel].k = (wheels[sel].k + 7) % 8;
              snd.tock();
            }
            if (/KeyE|Enter|Space/.test(c)) act = 'try';
            if (c === 'Escape' || c === 'KeyQ') act = 'leave';
          },
        });
        while (true) {
          wheels.forEach((w, i) => {
            w.w.position.z = mix(w.w.position.z, i === sel ? -0.14 : -0.125, 0.2);
          });
          X.portrait()
            ? cut([u(5.8), 0.85, 2.6], [u(5.8), 0.36, 3.9], 40, 0.4)
            : cut([u(5.8), 0.84, 3.2], [u(5.8), 0.43, 3.9], 42, 0.5);
          if (act === 'leave') break;
          if (act === 'try') {
            act = '';
            if (wheels.every((w, i) => w.k === st.code[i])) {
              solved = true;
              break;
            }
            tries++;
            missed = true;
            st.right = wheels.filter((w, i) => w.k === st.code[i]).length;
            snd.boom();
            snd.lock();
            X.shake(0.7);
            break;
          }
          yield;
        }
        X.dials(null);
        st.hideDog = false;
        X.headlight(0, 0, 0, 0);
        st.noskip = false;
        X.noskip(false);
        X.ease(0.6);
        end();
        if (solved) break;
        if (missed) {
          missed = false;
          const wh =
            ['None of the wheels caught.', 'One wheel caught.', 'Two wheels caught.'][st.right] || '';
          if (tries < 2) X.say('', wh + ' The earliest time goes on the left.', 4.2, true);
          else {
            // nobody has to be good at riddles while a dead man walks about
            showClues(true);
            say('Hana', 'H121', 6);
          }
          // the box is loud, but two mistakes are free, and after that he needs a while before he comes
          if (tries > 2)
            after(
              9,
              () => !solved && !st.cine && pr.s === 'away' && !st.hid && coming(9, { x: u(-3), z: 0 }),
            );
        }
        continue;
      }
      st.label = '';
      st.act = null;
      yield;
    }
    st.target = null;
    X.clues([]);
    quiet();
    show(0, 1);
    begin();
    snd.lock();
    snd.tock();
    H2.stand(u(5.0), 3.1, 0.9);
    talk(null, 'Hana', 'H51', 5.0);
    yield* shot(5.1, move([u(5.5), 0.85, 3.3], [u(5.6), 0.75, 3.4], [u(5.8), 0.5, 3.85], undefined, 38, 30));
    X.ease(0.6);
    end();
    yield* at(u(5.8), 3.35, 0.85, 'Press your collar to the lock', () => {
      t3(9, 'What hangs where Genzo would never dare to reach?');
    });
    begin();
    X.ease(0.6);
    D.up = -0.3;
    snd.little();
    yield* shot(
      2.6,
      move([u(6.4), 0.6, 3.35], [u(6.25), 0.58, 3.45], [u(5.8), 0.5, 3.8], undefined, 36, 30),
      null,
      () => {
        if (dogGo(u(5.8), 3.42, 0.9)) D.a = mix(D.a, 0, min(1, h.dt * 6));
      },
    );
    talk(null, 'Hana', 'H52', 3.6);
    snd.lock();
    D.up = 0;
    dogAt(u(6.35), 3.1, -0.6);
    inBox();
    st.hideDog = true;
    X.headlight(u(5.8), 1.25, 3.5, 0.35, 0xffc070);
    yield* shot(
      4,
      move([u(5.75), 1.15, 3.0], [u(5.8), 1.2, 3.35], [u(5.8), 0.7, 4], undefined, 44, 36),
      null,
      (t) => {
        lid.rotation.x = smooth(0.5, 2.6, t) * 1.9;
        if (t > 0.5 && t - h.dt <= 0.5) snd.creak(0);
        if (t > 2.4 && t - h.dt <= 2.4) snd.bigbell(0.6);
      },
    );
    talk(null, 'Hana', 'H53', 3);
    yield* shot(
      3.5,
      move([u(5.62), 1.3, 3.5], [u(5.75), 1.12, 3.68], [u(5.8), 0.73, 3.98], undefined, 40, 34),
    );
    st.hideDog = false;
    // Kiku's last warning: it points at the two Hanas
    say('', 'A scrap of paper falls out of the lid.', 2.8);
    yield* shot(3.2, () => ({
      pos: [D.x + 0.5, 0.5, D.z - 0.8],
      look: [D.x - 0.1, 0.25, D.z + 0.2],
      fov: 42,
    }));
    X.page(
      'A scrap of paper, in Dadi’s hand',
      ['When the fourth stone burns, he will come wearing the face of someone you love.', '*Trust the dog.'],
      'Look up at Hana',
    );
    while (X.reading()) yield;
    snd.puff();
    talk(null, 'Hana', 'H54', 4.6);
    yield* shot(4.7, move([u(6.7), 0.5, 2.5], [u(6.6), 0.55, 2.6], [u(5.4), 1.0, 3.2], undefined, 46));
    X.headlight(0, 0, 0, 0);
    blade.visible = false;
    yield* flee(true);
  }

  /* =====================================================================
     FINAL CHAPTER: 4:44
     ===================================================================== */
  const t4 = (t) => task('4:44', t);
  let morningSeen = false;
  function* flee(live) {
    h.save(16);
    st.follow = false; // she runs ahead now
    // whoever has been on the run once does not have to sit through the morning again
    let again = morningSeen;
    try {
      again ||= !!localStorage.getItem('shiro.morning');
    } catch {}
    again &&= !live;
    if (!live) {
      yield* h.setup('up', u(5.6), 2.4, PI, 0.7);
    }
    openShut(true);
    box.visible = true;
    lid.rotation.x = 1.9;
    X.rain(true);
    begin();
    H2.stand(u(5.2), 2.8, PI);
    dogAt(u(6), 2.3, PI);
    st.still = 1;
    X.dark(0.72);
    if (again) {
      X.world('up');
      X.fade(1);
    } else {
      // the night is over. It is not.
      st.noskip = true;
      X.noskip(true);
      X.fade(0);
      X.black(0.9);
      yield* wait(0.9);
      X.world('house');
      X.rain(false);
      st.still = 0;
      X.dark(0);
      X.dawn(2);
      X.tint(0);
      X.wind(0);
      st.clock = wrong.false();
      st.lampsOut = true;
      H2.stand(-4.75, -2.3, -PI / 2);
      H2.opt = {};
      // everything about her is right, except the feet. Whoever looks down sees it; nobody says it
      H2.m.turned = 1;
      H2.m.actor.still = true;
      dogAt(-2.6, -1.75, -1.9);
      X.headlight(-5.2, 1.5, -2.35, 1.5, 0xe6efff);
      X.fade(1);
      let bd = 0.3,
        t = 0,
        sm = 0,
        said = 0,
        idle = 0, // how long he has stood still
        gone = 0, // how far the clock has run back
        mute = 0, // he barked: the birds stop, all at the same moment
        step = 0;
      const birds = () => {
        if ((bd -= h.dt) < 0) {
          bd = 1 + random() * 1.6;
          snd.birds();
        }
      };
      yield* shot(
        4.6,
        move([-1.6, 1.3, -1.35], [-1.9, 1.25, -1.45], [-5.2, 0.78, -2.5], [-5.2, 0.86, -2.5], 52, 47),
        null,
        birds,
      );
      talk(null, 'Hana', 'H55', 3.2);
      yield* shot(
        4,
        move([-3.4, 1.35, -1.6], [-3.6, 1.38, -1.7], [-4.9, 1.35, -2.35], undefined, 40, 35),
        null,
        birds,
      );
      talk(null, 'Hana', 'H56', 2.6);
      yield* shot(
        3.2,
        () => ({ pos: [D.x - 0.95, 0.5, D.z - 0.35], look: [D.x, 0.45, D.z], fov: 42 }),
        null,
        birds,
      );
      C.yaw = -PI / 2 - 0.15;
      end();
      task('', '');
      st.canHide = false;
      const LN = [
        [3, 'F10'],
        [12.5, 'F02'],
        [24, 'F10'],
      ];
      while (true) {
        t += h.dt;
        const d = far(D, H2);
        if (D.smell > 0.45) {
          st.foe = H2;
          if (!sm) {
            sm = 1;
            snd.growl();
          }
          sm += h.dt;
        } else st.foe = null;
        H2.opt = {};
        gone += h.dt * (0.006 + min(1, idle / 11) * 0.022);
        st.clock = wrong.back(gone);
        if (st.barked) {
          st.barked = false;
          mute = 5;
          snd.hush(2.5);
        }
        mute -= h.dt;
        // the longer he waits, the less she is Hana
        if (D.v < 0.15) idle += h.dt;
        for (const [n, k, z] of [
          [0, 5, 0.16],
          [1, 7.2, 0.4],
          [2, 9, 0.78],
        ])
          if (step === n && idle > k) {
            step++;
            if (!n) wrong.drop();
            H2.m.jerk = z; // her neck gives way, notch by notch
            snd.crack();
            if (n === 1) snd.hush?.(1.6);
          }
        if (idle > 10.5) {
          // she comes to him without turning round: for those feet this way is forward
          const w = atan2(D.x - H2.x, D.z - H2.z);
          H2.v = mix(H2.v, 0.34, min(1, h.dt * 2));
          H2.x += sin(w) * H2.v * 0.62 * h.dt;
          H2.z += cos(w) * H2.v * 0.62 * h.dt;
          if ((bd += h.dt) > 0.95) {
            bd = 0;
            snd.heavy(0, 0.16);
          }
        } else H2.v = 0;
        if (said < LN.length && t > LN[said][0]) say('Hana', LN[said++][1], 2.4);
        if (idle < 5 && sm < 1.6 && d > 2 && mute < 0) birds();
        if (D.x > -1.5) D.x = -1.5;
        if (d < 1.35 || t > 37 || sm > 4) break;
        yield;
      }
      // she turns round
      H2.v = 0;
      st.foe = null;
      begin();
      snd.presence(0);
      D.a = atan2(H2.x - D.x, H2.z - D.z);
      D.v = 0;
      const w0 = atan2(D.x - H2.x, D.z - H2.z),
        px = H2.x,
        pz = H2.z;
      snd.before(1.05, 1.1);
      yield* shot(
        3.6,
        move(
          [px + sin(w0) * 1.25, 0.75, pz + cos(w0) * 1.25],
          [px + sin(w0) * 1.0, 0.95, pz + cos(w0) * 1.0],
          [px, 1.3, pz],
          [px, 1.42, pz],
          48,
          38,
        ),
        null,
        (k) => {
          st.clock = wrong.back(mix(gone, 1, smooth(0, 3.2, k)));
          wrong.drop();
          H2.opt = { look: smooth(0.9, 2.6, k) * 3.4, smile: smooth(2.3, 3.4, k) };
          H2.m.jerk = (H2.m.jerk || 0.1) * (1 - smooth(1.6, 2.6, k) * 0.7);
          if (k > 0.9 && k - h.dt <= 0.9) snd.crack();
          if (k > 2.2 && k - h.dt <= 2.2) snd.crack();
        },
      );
      X.black(0.16);
      snd.clack();
      wrong.reset();
      X.dawn(0);
      X.dark(0.97);
      H2.hide();
      H2.m.jerk = 0;
      X.headlight(px + sin(w0) * 0.75, 1.45, pz + cos(w0) * 0.75, 0.3, 0xb8ccff);
      man.place(px, pz, w0);
      man.pose = { L: [-0.1, 0.08, -0.2], lean: 0.12 };
      show(1, 1);
      st.clock = '4:21 am';
      yield* shot(
        1.5,
        move(
          [px + sin(w0) * 1.05, 1.25, pz + cos(w0) * 1.05],
          [px + sin(w0) * 1.0, 1.28, pz + cos(w0) * 1.0],
          [px, 1.62, pz],
          undefined,
          40,
        ),
      );
      talk(null, 'Genzo', 'G09', 4.2);
      snd.breath(0, 2.2);
      snd.before(0.8);
      yield* shot(
        5,
        move(
          [px + sin(w0) * 1.0, 1.28, pz + cos(w0) * 1.0],
          [px + sin(w0) * 0.62, 1.5, pz + cos(w0) * 0.62],
          [px, 1.66, pz],
          undefined,
          40,
          34,
          2,
        ),
      );
      snd.sting();
      X.black(5.2);
      show(0, 1);
      X.headlight(0, 0, 0, 0);
      yield* wait(0.8);
      chapterCard('Final chapter', '4:44');
      yield* wait(4);
      X.chapterTitle('');
      st.lampsOut = false;
      st.clock = '';
      X.world('up');
      X.rain(true);
      X.dark(0.72);
      st.still = 1;
      H2.stand(u(5.2), 2.8, 1.3);
      H2.opt = {};
      dogAt(u(6.35), 3.1, -1.9);
      talk(null, 'Hana', 'H57', 3.6);
      snd.before(0.8);
      yield* h.faceShot(H2, 2.4, 0.3);
      yield* shot(
        1.4,
        move([u(6.9), 1.0, 1.9], [u(6.86), 0.98, 1.95], [u(5.6), 0.95, 2.95], undefined, 46, 44),
      );
      H2.stand(u(5.2), 2.8, PI);
      dogAt(u(6), 2.3, PI);
      st.noskip = false;
      X.noskip(false);
    }
    snd.boom();
    snd.before(1);
    yield* shot(2.6, move([u(5.8), 1.2, 3.6], [u(5.8), 1.15, 3.3], [u(5.8), 0.9, 0], undefined, 50, 44));
    snd.roar(1.2);
    X.tint(0.85);
    X.wind(0.5);
    X.shake(1.4);
    for (let i = 0; i < 3; i++) fall('book', u(6.8 + i * 0.5), 0.7 + i * 0.3, 2.2, 0, 0, i * 0.1); // never between her face and the camera
    talk(null, 'Hana', 'H58', 2);
    man.place(u(6.5), -0.1, -PI / 2);
    show(1);
    man.pose = { L: [-2.4, 0.1, -0.5] };
    yield* h.faceShot(H2, 0.9, 0.2);
    X.headlight(u(5.6), 1.75, 0.45, 0.6, 0xffc890); // he must be seen
    yield* shot(1.6, move([u(3.6), 0.9, 0.1], [u(3.4), 0.9, 0.1], [u(6.4), 1.3, 0], undefined, 46, 40, 4));
    X.headlight(0, 0, 0, 0);
    H2.stand(u(3.4), 0.1, -PI / 2);
    dogAt(u(4.8), -0.2, -PI / 2);
    C.yaw = -PI / 2;
    X.ease(0.7);
    end();
    D.free = true;
    morningSeen = true;
    try {
      localStorage.setItem('shiro.morning', '1');
    } catch {}
    let hs = 0,
      k = 0;
    D.voice = 3;
    st.barked = false;
    let slow = 0,
      lag = 0, // seconds he has been gaining
      down = 0, // she has stumbled
      fell = false,
      call = 0;
    const goalX = { x: 1, z: -2.3 },
      holdAt = u(-1.5); // she holds there for him: the door comes down between him and her
    while (true) {
      t4('RUN! Get to the stairs!');
      st.foe = man;
      st.target = goalX;
      if (!fell && H2.x < u(1.8) && D.x > H2.x - 0.5) {
        fell = true;
        down = 1.8;
        snd.bounce(1, -0.2);
        say('Hana', 'H05', 2, true);
      }
      down = max(0, down - h.dt);
      const behind = D.x - H2.x,
        atDoor = H2.x < holdAt + 0.15;
      H2.opt = down > 0.3 ? { kneel: 1, down: 0.3 } : {};
      if (down > 0 || atDoor) {
        H2.v = 0;
        if (!down) {
          face(H2, D.x, D.z, 6);
          if ((call += h.dt) > 3) {
            call = 0;
            say('Hana', 'H05', 2, true);
          }
        }
      } else h.guide(H2, { x: holdAt, z: 0 }, behind < 1.3 ? max(2.75, D.v + 0.5) : 2.75);
      // a dog does not leave her on the floor, and he cannot get out past her: the door always has him on the right side
      const stop = down > 0 ? H2.x - 0.8 : u(-0.2),
        held = D.x < stop;
      if (held) {
        D.x = stop;
        D.v = 0;
      }
      // he gains on a dog who stands, dawdles or lets her go; running with her shakes him off
      const stays = held || (D.v > 1.2 ? behind < 2.2 : down > 0 && h.near(D, H2) < 1.6);
      lag = clamp(lag + h.dt * (stays ? -0.6 : 1), 0, 7);
      slow = max(0, slow - h.dt);
      if (st.barked) {
        st.barked = false;
        if (h.near(man, D) < 3) {
          slow = 1.4;
          lag = max(0, lag - 1);
          snd.hurt();
        }
      }
      // where he is: a long way back, then at Shiro's shoulder, then over him
      const gap = max(0.2, mix(2.8, 0.2, lag / 6) - (down > 0 ? 0.9 : 0)),
        want = max(D.x, H2.x + 0.6) + gap;
      if (man.x > want + 0.05) h.guide(man, { x: want, z: man.z }, slow > 0 ? 0.5 : 3);
      else man.v = 0;
      // at Shiro's side of the passage, never between him and the eye that watches
      man.z = mix(man.z, D.z > 0 ? -0.55 : 0.55, min(1, h.dt * 4));
      if ((hs += man.v * h.dt) > 0.9 || (hs += h.dt * 0.35) > 0.9) {
        hs = 0;
        snd.heavy(0, 0.5 + lag / 8);
      }
      const close = man.x - D.x < 1.7 || lag > 3;
      man.pose =
        slow > 0
          ? { R: [-1.9, -0.2, -1.2], L: [-1.2, 0.2, -0.9] }
          : {
              L: [-2.4, 0.1, -0.5],
              R: close ? [-1.5, 0.05, -0.15] : [-0.2, 0.1, -0.2],
              lean: close ? 0.35 : 0,
            };
      // and his hand comes into the picture, from behind the eye that watches
      if (lag > 1.5) {
        const c = X.cam.position,
          fx = D.x - c.x,
          fz = D.z - c.z,
          d = hypot(fx, fz) || 1,
          q = smooth(1.5, 6.5, lag),
          side = mix(0.6, 0.22, q),
          on = mix(0.2, 0.55, q);
        nights.reach(
          nights.hands[0],
          [
            c.x + (fx / d) * on - (fz / d) * side,
            c.y - 0.12 - 0.1 * q,
            c.z + (fz / d) * on + (fx / d) * side,
          ],
          [D.x, 0.4, D.z],
          -0.6,
        );
      } else nights.noHands();
      st.hold = (lag / 7) * 100;
      if (lag >= 7) {
        st.target = null;
        nights.noHands();
        h.fail('He caught her on the stairs', 'Don’t stop. Run with her, and bark when his hand is near.');
        while (true) yield;
      }
      // the house throws everything it has
      if (k === 0 && D.x < u(3)) {
        k = 1;
        for (let i = 0; i < 4; i++)
          fall('book', D.x - 0.9 - i * 0.4, ((i % 2) - 0.5) * 0.6, 2.1, 0, 0, i * 0.12);
      }
      // the house cuts them apart, right in front of his nose
      if (H2.x < u(-1.15) && D.x < u(1)) break;
      yield;
    }
    nights.noHands();
    H2.opt = {};
    st.target = null;
    st.foe = null;
    st.hold = 0;
    D.free = false;
    const gate = house.up.shutter,
      begins = house.maze.doors.find((q) => q.name === 'start');
    X.flash(1);
    gate.locked = true;
    setDoor(gate, false);
    snd.slam();
    snd.after(0.5, () => snd.thunder(1.2));
    X.shake(1.4);
    show(0);
    H2.hide();
    sl.dock(gate.x, 0, -PI / 2, gate);
    X.mood({ dark: 0.8, tint: 0.3, wind: 0.15 }, 0.8);
    say('Hana', 'H59', 3);
    for (const [t, v] of [
      [0.5, 1.2],
      [0.85, 1.1],
      [1.1, 1.2],
      [2.3, 0.5],
      [2.7, 0.3],
    ])
      after(t, () => snd.heavy(-0.1, v));
    after(3.1, () => {
      snd.scrape(0, 1.4);
      say('Hana', 'H60', 1.4);
    });
    let q = 0;
    while (!gate.open || sl.along(D) < 0.4) {
      q += h.dt;
      t4(q < 3.6 ? 'She is behind that door!' : 'The door is loose. GO!');
      if (q > 3.6) {
        sl.auto(gate, 1.7);
        sl.aim();
      }
      yield;
    }
    yield* sl.pass({
      to: { x: begins.x, z: 0, a: PI / 2, w: 'maze', door: begins },
      mood: chase2.mood1,
      shut: () => say('', 'She’s gone. But you can still smell her.', 2.8),
      carry: () => {
        gate.locked = false;
        setDoor(gate, true, true);
        X.rain(false);
      },
    });
    yield* chase2.run(0, true);
    yield* reunion(true);
  }
  const wrong = (h.wrong = makeWrong(h));
  // the food of the false morning
  touches.list.push({
    w: 'house',
    get at() {
      return wrong.at;
    },
    n: 0,
    cd: 0,
    r: 0.72,
    max: 2,
    ok: () => st.checkpoint === 16,
    label: 'Smell the food',
    do(n) {
      snd.sniff();
      snd.hush(1.6);
      X.hint(n > 1 ? 'The flies do not smell of anything either.' : 'Warm bread. It smells of nothing.');
    },
  });
  const rite = makeRite(h, X.rite);
  function* reunion(live) {
    if (!live) {
      yield* h.setup('house', -4.6, -0.15, PI / 2, 0.45);
      X.tint(0);
      X.rain(true);
      circle(true);
      H2.stand(1, -3.2, PI);
      H2.opt = { kneel: 1, down: 0.4 };
      house.doors.forEach((q) => {
        if (q.name === 'altar') setDoor(q, true, true);
      });
    }
    // the hallway, quiet, as it always was; one room has a light in it
    let g = 0;
    st.still = 0.4;
    while (!(D.z < -1.35 && far(D, H2) < 2.6)) {
      g = min(1, g + h.dt * 0.6);
      X.headlight(1, 0.9, -2.6, 0.5 * g, 0xffa050);
      t4('It is quiet. Her scent is very close.');
      st.target = { x: 1, z: -2.2 };
      yield;
    }
    st.target = null;
    X.ease(0.9);
    begin();
    D.a = atan2(H2.x - D.x, H2.z - D.z);
    H2.opt = {};
    H2.a = atan2(D.x - H2.x, D.z - H2.z);
    talk(null, 'Hana', 'H70', 6.1);
    // everything they have fought for lies on a cloth between them
    rite.walk.things.visible = true;
    dogAt(0.42, -1.78, 2.4);
    yield* shot(
      6.2,
      move([1.42, 0.52, -1.98], [1.72, 0.92, -1.75], [0.98, -0.12, -2.44], [1.02, 1.02, -3.1], 44, 44),
      null,
      () => X.headlight(1.45, 0.75, -2.35, 0.55, 0xffa050),
    );
    talk(null, 'Hana', 'H71', 4.8);
    yield* shot(4.9, move([0.2, 1.35, -2.0], [0.35, 1.38, -2.2], [1, 1.4, -3.2], undefined, 38, 32));
    yield* rite.walk.run(true);
  }
  return {
    rite,
    sl,
    T: { doll: () => house.up.dolls[1].g, real, arms: () => h.armsCatch() },
    after,
    photoMap: ph.material.map,
    nights,
    woods,
    lab,
    reset,
    update,
    physics,
    hn,
    pr,
    fish,
    // what the dog's eyes pick out: whatever can be opened, carried or eaten
    glow: () => [...sr.S.boxes.map((q) => q.b.g), ...Object.values(sr.things), ...fish.map((f) => f.g)],
    roti() {
      return fish
        .filter((f) => f.on && f.g.visible && far(f.g.position, D) < 30)
        .map((f) => f.g.position)
        .sort((a, b) => far(a, D) - far(b, D))[0];
    },
    bells,
    foxes,
    chase2,
    pw,
    touches,
    late: (d) => {
      pw.late(d);
      st.climb?.(d);
    },
    get buried() {
      return buried;
    },
    setDoor,
    openGate,
    coming,
    enter,
    leave,
    newPuz,
    TIMES,
    clocks,
    wheels,
    entries: [
      null,
      null,
      null,
      null,
      null,
      null,
      function* () {
        yield* h.setup('house', -3.1, -2.4, -PI / 2, 0.6);
        yield* search();
      },
      () => closet(false),
      () => closet(false),
      () => hide(false),
      () => bedside(false),
      () => diary(false),
      () => salt(false),
      () => grave(false),
      () => shutRoom(false),
      function* () {
        yield* h.setup('up', u(5.6), 2.4, PI, 0.6);
        H2.stand(u(5.1), 2.9, PI);
        openShut(true);
        box.visible = true;
        food(PLATES[3]);
        X.rain(true);
        st.diary = 1;
        X.diary(true);
        st.follow = true;
        st.amb = true;
        prowl({ first: 55 });
        setClocks();
        wheels.forEach((w) => {
          w.k = (random() * 8) | 0;
        });
        yield* clockHunt();
      },
      () => flee(false),
      () => rite.battle.run(false),
      () => rite.final.twins(false),
      () => rite.final.duel(false),
      () => rite.morning.run(false),
      () => pieces(false),
      () => restore(false),
      () => lullaby(false),
      ...[0, 1, 2, 3, 4, 5].map(
        (i) =>
          function* () {
            yield* chase2.run(i);
            yield* reunion(true);
          },
      ),
      ...['grove', 'graves', 'well', 'home'].map(
        (k) =>
          function* () {
            yield* woods[k](false);
            yield* homeward();
            yield* restore(true);
          },
      ),
      function* () {
        food(PLATES[3]);
        yield* lab.run(false);
        yield* shutRoom(true); // he is upstairs already, and Hana with him
      },
      () => rite.walk.run(false),
      function* () {
        yield* sr.run(false);
        yield* salt(true);
      },
    ],
    search,
  };
}
