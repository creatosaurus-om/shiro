// The dark and the dog's eyes.
// st.power: false once the village has lost its electricity. A lamp with `oil` (a flame) goes on burning low, all others are dead.
// X.blackout(sec) (h.blackout): suddenly nothing at all for sec seconds, st.blackout is true meanwhile.
// X.vision: { on, k (0..1 as it is drawn), set(v), ready }. st.vision is true while his eyes shine: Genzo notices them.
import * as THREE from 'three';
import { doorMats } from './haveli.js';
const { sin, hypot, min, max, exp } = Math;
const clamp = (v, a = 0, b = 1) => min(b, max(a, v)),
  mix = (a, b, k) => a + (b - a) * k,
  smooth = (a, b, v) => ((v = clamp((v - a) / (b - a))), v * v * (3 - 2 * v));

// flames that go on burning when the current is gone: [world, x, z]. A set may mark its own lamps with `oil` instead
const FLAMES = [
  ['house', -1.45, -4.5],
  ['house', -5.5, 4.2],
  ['up', -96.8, -0.45],
  ['up', -106.6, 4.3],
];
// moments when it goes dark without a warning: checkpoint, how long, when. Each happens once after every start
const calmly = (st) => !st.foe && !(st.acts.pr.on && st.acts.pr.s !== 'away') && !st.hid;
const SUDDEN = [
  [4, 2.4, (st) => st.ate === 2],
  [36, 7, (st, D, t) => t > 45 && calmly(st)],
  [36, 9, (st, D, t) => t > 150 && calmly(st)],
  [21, 7, (st, D, t) => t > 24 && calmly(st)],
  [13, 6, (st, D, t) => t > 14 && calmly(st)],
  [15, 8, (st, D, t) => st.seen?.length === 2 && calmly(st)],
  [26, 2.6, (st, D, t) => t > 7],
  [28, 2.6, (st, D, t) => t > 9],
  [31, 6, (st, D, t) => t > 22],
  [33, 5, (st, D, t) => t > 16],
  [34, 5, (st) => st.lab?.dark && !st.foe && !st.hid],
];

export function makeVision(c) {
  const { X, st, D, C, scene, grade, coarse, worlds, snd, man, button } = c;
  for (const [w, x, z] of FLAMES) {
    const L = worlds[w].lamps;
    if (L.some((l) => l.oil && !l.oilA)) continue;
    const q = L.map((l) => [hypot(l.x - x, l.z - z), l]).sort((a, b) => a[0] - b[0])[0];
    if (q && q[0] < 2.5) q[1].oil = q[1].oilA = 1;
  }
  let want = false, // the player's choice; it stays through a scene and a retry
    k = 0,
    b = 0,
    bT = 0,
    cineK = 0,
    cp = -1,
    cpT = 0,
    said = 0,
    lost = 0, // seconds he has stood in the dark
    told = 0,
    nagged = 0,
    back = 0;
  const night = new THREE.Color(0x0b1322),
    pitch = new THREE.Color(0x020409),
    tmp = new THREE.Color();
  const V = {
    // these multiply what main.js would do with each light
    env: 1,
    moon: 1,
    pane: 1,
    haze: 0,
    scent: 0,
    lift: 0,
    shine: 0,
    fore: 0.8,
    rest: 1,
    get on() {
      return want;
    },
    get k() {
      return k;
    },
    get ready() {
      return !st.power || cp > 6;
    },
    set(v) {
      v = !!v && V.ready;
      if (v === want) return;
      want = v;
      button.setAttribute('aria-pressed', v);
      if (v) {
        X.hint('');
        button.classList.remove('ask');
        snd.sniff();
        told = 9;
      }
    },
    toggle() {
      if (!st.cine && !X.dawning()) V.set(!want);
    },
    blackout(sec = 5, quiet) {
      if (!X.jumps() || sec <= 0) {
        bT = 0;
        return;
      }
      bT = sec;
      back = 0;
      st.blackout = true;
      if (!quiet) snd.hit('dark');
      if (V.ready && !want && told < 3) V.teach();
    },
    teach() {
      told++;
      button.classList.add('ask');
      X.hint(
        coarse
          ? 'Too dark? Tap See: your eyes work at night.'
          : 'Too dark? Press F: your eyes work at night.',
      );
    },
    begin(n) {
      st.power = n < 8 || n === 20;
      st.blackout = false;
      bT = b = said = 0;
      cp = -1;
      after = 0;
      for (const w of [worlds.house, worlds.up]) for (const l of w.lamps) l.pw = 1;
      if (st.power) want = false;
      else if (!told) {
        // straight into the dark from the menu: his eyes are already used to it
        want = true;
        after = 3;
      }
      button.setAttribute('aria-pressed', want);
      k = want ? 1 : 0;
    },
    // how much of a lamp is left. [what you see of it, what it gives]
    lamp(l) {
      const q = l.o || l,
        house = worlds.house.lamps.includes(q) || worlds.up.lamps.includes(q);
      let v = q.pw ?? 1,
        fill = 0;
      if (!st.power && house) {
        v = q.oil || q.E === 5 ? 0.42 : 0;
        if (!v) fill = 0.62 * cineK; // a little light for the film camera, from no lamp you can see
      } else if (!st.power && q.maze) v *= 0.7;
      v *= 1 - b;
      return [v, v + fill * (1 - b)];
    },
    tick(dt, mode) {
      const w = X.worldName(),
        play = mode === 'play' && !st.cine,
        house = w === 'house' || w === 'up',
        dead = !st.power && house;
      if (st.checkpoint === 20) st.power = true;
      if (st.checkpoint !== cp) {
        cp = st.checkpoint;
        cpT = 0;
        for (const s of SUDDEN) s.done = 0;
      }
      if (play && !X.reading()) {
        cpT += dt;
        for (const s of SUDDEN)
          if (s[0] === cp && !s.done && s[2](st, D, cpT)) {
            s.done = 1;
            V.blackout(s[1]);
          }
        if (after > 0 && want && !X.hinting() && !st.foe && !st.hunt && (after -= dt) <= 0)
          X.hint(coarse ? 'You see like a dog. Tap See to stop.' : 'You see like a dog. Press F to stop.');
      }
      // sudden, and slow to come back
      if (bT > 0 && ((bT -= dt) <= 0 || st.cine)) {
        bT = 0;
        st.blackout = false;
        back = st.power && house ? 0.5 : 0;
        snd.clack();
      }
      if (back > 0) {
        back -= dt;
        b = sin(back * 40) > 0.1 ? 0.85 : 0.1; // the bulb catches, fails, catches
      } else b = mix(b, bT > 0 ? 1 : 0, 1 - exp(-dt * (bT > 0 ? 30 : 2.5)));
      cineK = mix(cineK, st.cine || mode !== 'play' ? 1 : 0, 1 - exp(-dt * 7));

      const on = want && play && !X.dawning(); // by daylight they are ordinary eyes (the false morning)
      st.vision = on;
      k = mix(k, on ? 1 : 0, 1 - exp(-dt * (on ? 4 : 9)));
      if (k < 0.003) k = 0;
      // it costs a little, never the last of his strength; tired eyes see less, but they see
      V.rest = !on || st.ch || st.wd || st.lab || D.nose < 25 ? 1 : st.hid || D.v < 0.2 ? 0.7 : 0;
      if (on && V.rest === 0) D.nose = max(25, D.nose - dt * 1.1);
      const eye = k * mix(0.72, 1, smooth(4, 24, D.nose));

      const dark = dead
          ? mix(0.52, 0.95, cineK)
          : !st.power && w !== 'rite'
            ? mix(w === 'maze' ? 1.7 : 1.05, 1, cineK)
            : mix(1.35, 1, cineK),
        out = w === 'woods' || w === 'rite' || w === 'maze';
      V.env = mix(dark * (1 - b * 0.85), out ? 1.9 : 1.0, eye);
      V.lift = X.dawning() ? 0 : (1 - cineK) * (1 - b) * (1 - k) * (st.power ? 0.9 : out ? 0.45 : 1);
      // the shine of his own eyes: near things stand out, far things sink. In the plain dark only a breath of it
      V.shine = play
        ? mix(X.dawning() ? 0 : max(st.power ? 0 : 0.13 * (1 - b), D.smell * 0.45), out ? 0.7 : 1.15, eye)
        : 0;
      // it stands a step ahead of him and never inside a wall
      let f = 0.8;
      while (
        f > 0.1 &&
        !X.clear(D, { x: D.x + sin(C.yaw) * (f + 0.25), z: D.z + Math.cos(C.yaw) * (f + 0.25) }, 0)
      )
        f -= 0.1;
      V.fore = mix(V.fore, f, 1 - exp(-dt * 8));
      V.moon =
        (dead ? mix(0.6, 1, cineK) : 1) *
        (1 - b * 0.9) *
        mix(1, out ? 0.4 : 0.7, k) *
        (out ? 1.4 - cineK * 0.4 : 1);
      V.pane = (dead ? 0.5 : 1) * (1 - b * 0.8);
      V.haze = 0.1 * k;
      V.scent = 0.1 * k;
      const sky = scene.fog.color;
      if (!X.dawning()) {
        tmp.copy(night).lerp(pitch, max(dead ? 0.45 : 0, b, k * 0.35));
        sky.copy(tmp);
        scene.background.copy(tmp);
      }
      grade.vis.value = k;
      // he knows those eyes
      if (on && !said && !st.power && st.acts.pr.s === 'chase' && hypot(man.x - D.x, man.z - D.z) > 4) {
        said = 1;
        X.say('Genzo', 'G32', 3);
      }
      // standing in the dark and not knowing about his eyes: say it, once
      lost =
        play && !want && !nagged && V.ready && !st.power && D.v < 0.2 && !X.reading() && !X.dawning()
          ? lost + dt
          : 0;
      if (lost > 6) {
        nagged = 1;
        V.teach();
      }
      button.hidden = !V.ready || X.dawning();
      ghost();
    },
    // the picture of him comes a little late, in small steps; he is never quite where you see him
    before() {
      if (k < 0.5 || !man.root.visible || st.cine) {
        past.length = 0;
        return;
      }
      const p = man.root.position,
        now = performance.now() / 1000;
      past.push([now, p.x, p.y, p.z, man.root.rotation.y]);
      while (past.length > 2 && past[1][0] < now - 0.16) past.shift();
      if (now - shown.t > 0.09 || shown.t > now) {
        shown.t = now;
        shown.p = past[0];
      }
      const q = shown.p;
      if (!q || hypot(q[1] - p.x, q[3] - p.z) > 1) return;
      keep = [p.x, p.y, p.z, man.root.rotation.y];
      p.set(q[1], q[2], q[3]);
      man.root.rotation.y = q[4];
    },
    after() {
      if (!keep) return;
      man.root.position.set(keep[0], keep[1], keep[2]);
      man.root.rotation.y = keep[3];
      keep = null;
    },
  };
  let after = 0,
    keep = null,
    was = 0;
  const past = [],
    shown = { t: 0, p: null };
  // the dead give no warmth: his clothes are a hole in the picture, and his eyes throw all the light back
  const cloth = new Map();
  man.root.traverse((o) => {
    for (const m of o.isMesh ? [o.material].flat() : [])
      if (m.isMeshStandardMaterial && !m.defines?.GENZO_HEAD && m.map) cloth.set(m, m.color.clone());
  });
  const eyes = man.eyes.map((e) => {
    e.material.fog = false; // they show from farther than anything else
    return [e, e.material.color.clone()];
  });
  // what matters is a little brighter: people (Hana warm), doors, whatever can be opened, what he can carry or eat
  const lit = new Map(),
    tag = (o, r, g, b) =>
      o?.traverse((q) => {
        for (const m of q.isMesh ? [q.material].flat() : [])
          if (m.color && !m.isShaderMaterial && !cloth.has(m) && !lit.has(m) && !mine.has(m))
            lit.set(m, [m.color.clone(), r, g, b]);
      }),
    mine = new Set();
  man.root.traverse((o) => o.isMesh && [o.material].flat().forEach((m) => mine.add(m)));
  function find() {
    for (const p of [st.H2, st.hana]) tag(p.root, 2.3, 1.75, 1.25);
    for (const m of doorMats) if (!lit.has(m)) lit.set(m, [m.color.clone(), 1.9, 1.75, 1.5]);
    for (const q of st.acts.glow()) tag(q, 1.7, 1.6, 1.4);
  }
  function ghost() {
    // far off two lights; face to face only the wet of the eye
    const f = k * smooth(2, 7, hypot(man.x - D.x, man.z - D.z));
    for (const [e, q] of eyes) {
      e.scale.setScalar(1 + 4 * f);
      e.material.color.copy(q).lerp(tmp.setRGB(2.6, 2.45, 1.5), f);
    }
    if (k === was) return;
    if (!was) find();
    was = k;
    for (const [m, [q, r, g, b]] of lit)
      m.color.setRGB(q.r * mix(1, r, k), q.g * mix(1, g, k), q.b * mix(1, b, k));
    if (!k) lit.clear();
    for (const [m, q] of cloth) m.color.copy(q).multiplyScalar(1 - 0.45 * k);
  }
  return V;
}
