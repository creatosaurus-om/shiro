import * as THREE from 'three';
import { makeBatcher } from './batch.js';
import { makeGfx, makeEnv, makeParticles, pU, mirrorU, coarse, calm, LOW } from './gfx.js';
import { walls, solids, slide, stride, roundIt, tie, tieUp, segHit } from './solid.js';
import { makeHouse, route, clear, floorY, treadY, boardX, yardAt, nodes, STX, STY, STZ } from './house.js';
import { nightTick } from './x-d-hana.js';
import { makeDog, makeWoman, makeGroom, furU, loadCast } from './real.js';
import { POSES } from './limp.js';
import { clamp, mix, smooth } from './sdf.js';
import { LINES, MUTE } from './lines.js';
import { put, tr, spoken, getLang, setLang, onLang } from './words.js';
import { paper, loadSurface } from './textures.js';
import { makeScore } from './score.js';
import { snd } from './sound.js';
import { makeVoices, lineLength, LOUD } from './voice.js';
import { makeStreet, X0 } from './street.js';
import { makeStory } from './story.js';
import { buildWoods } from './woods.js';
import { buildRite } from './rite/place.js';
import { makeVision } from './vision.js';
import { makeDogLife } from './x-d-shiro.js';
import { LINKS, across, past, guestLamps } from './join.js';
const $ = (i) => document.getElementById(i),
  { sin, cos, hypot, atan2, PI, max, min, abs } = Math;
const tick = (p, t) => {
  if (p) window.__progress(p, t);
  return new Promise((r) => setTimeout(r));
};
// canvases draw their Hindi with the bundled font, so it has to be there before anything is painted
await document.fonts.load('32px "Tiro Devanagari Hindi"', 'क A').catch(() => {});
const SPEAKER = { Kiku: 'Grandmother Kiku' };
await tick(12, 'Lighting the lamps');
await loadCast((k) => tick(12 + k * 14, 'Calling them in'));
// the ground of the later places is decoded on other threads while the house is being built
['asphalt', 'plaster', 'peel', 'drystone', 'slate', 'cedar', 'moss'].forEach(loadSurface);
const G = makeGfx($('c')),
  { scene, cam, R } = G;
let env = makeEnv(R);
scene.environment = env;
scene.environmentIntensity = 0.9;
scene.background = new THREE.Color(0x0b1322);
scene.fog = new THREE.FogExp2(0x0b1322, 0.05);
let pc = 26; // the four places take it to 61
const houseRoot = new THREE.Group(),
  streetRoot = new THREE.Group(),
  upRoot = new THREE.Group(),
  mazeRoot = new THREE.Group(),
  woodsRoot = new THREE.Group(),
  riteRoot = new THREE.Group();
scene.add(houseRoot, streetRoot, upRoot, mazeRoot, woodsRoot, riteRoot);
const H = await makeHouse(houseRoot, G.floors, () => tick((pc += 1.6), 'Building the house'), upRoot, mazeRoot);
H.root = houseRoot;
const ST = await makeStreet(streetRoot, G.floors, () => tick((pc += 3), 'Paving the village lane'));
const WD = await buildWoods(woodsRoot, G.floors, H.mats, () => tick((pc += 3), 'Growing the deodar forest'));
const RT = await buildRite(riteRoot, G.floors, H.mats, () => tick((pc += 1.4), 'Waking the stones'));
for (const k of ['road', 'yard', 'tile']) {
  ST.mats[k].envMap = env;
  ST.mats[k].envMapIntensity = k === 'tile' ? 0.3 : 0.06;
}
// the bare earth of the garden and forest: the little lit room must not shine in its puddles, they look like holes
H.mats.ground.envMap = env;
H.mats.ground.envMapIntensity = 0.12;
const moon = new THREE.DirectionalLight(0x9dbcf2, 2.1);
moon.position.set(6, 9.5, 19);
moon.target.position.set(-1, 0, 2);
moon.castShadow = true;
moon.shadow.mapSize.setScalar(LOW ? 512 : 1024);
Object.assign(moon.shadow.camera, { left: -13, right: 13, top: 11, bottom: -9, near: 1, far: 40 });
moon.shadow.bias = -0.0006;
moon.shadow.normalBias = 0.02;
moon.shadow.radius = 3;
scene.add(moon, moon.target);
const key = new THREE.PointLight(0xff9a4a, 0, 7, 2);
key.castShadow = true;
key.shadow.mapSize.setScalar(LOW ? 256 : 512);
key.shadow.bias = -0.002;
key.shadow.normalBias = 0.02;
key.shadow.radius = 5;
scene.add(key);
G.shadows.push(moon, key);
// a few real lights follow whichever lanterns matter most to where you are
const pool = [...Array(LOW ? 2 : 4)].map(() => {
  const l = new THREE.PointLight(0xffffff, 0, 6, 2);
  l.userData = { s: null, w: 0 };
  scene.add(l);
  return l;
});
const worlds = {
  house: { lamps: H.lamps },
  street: { lamps: ST.lamps },
  up: { lamps: H.up.lamps },
  maze: { lamps: H.maze.lamps },
  woods: { lamps: WD.lamps },
  rite: { lamps: RT.lamps },
};
for (const k in worlds) worlds[k].sources = worlds[k].lamps.map((l) => l.l);
let W = worlds.house;
const roots = {
  house: houseRoot,
  street: streetRoot,
  up: upRoot,
  maze: mazeRoot,
  woods: woodsRoot,
  rite: riteRoot,
};
// a place that is not shown does not work out where its things are; it does when it is shown again
for (const k in roots)
  roots[k].updateMatrixWorld = function (f) {
    if (this.visible) THREE.Object3D.prototype.updateMatrixWorld.call(this, f);
  };
// the front door as it stands when you are inside (the street has the one that slides)
H.front = ST.door.clone();
H.front.position.set(-6.14, 0, -1.07);
houseRoot.add(H.front);
LINKS.front.hide = [H.garden, H.front, ST.blind];
LINKS.torii.hide = [H.hedge];
tie(RT.shut, () => !houseRoot.visible);
// here the bamboo and the ground behind the gate make way, but the gate keeps its beams
LINKS.four.hide = H.hedge.children.filter((o) => new THREE.Box3().setFromObject(o).max.z > 13.95);
let J = null; // the open link
const cold = new THREE.PointLight(0xcfe4ff, 0, 2.5, 2);
scene.add(cold);
const fx = makeParticles();
scene.add(fx);
await tick(62, 'Waking Shiro');
const dog = makeDog();
scene.add(dog.root);
await tick(68, 'Putting Hana to bed');
const hana = makeWoman();
scene.add(hana.root);
await tick(74, 'Something is at the door');
const groom = makeGroom();
scene.add(groom.root);
groom.root.visible = false;
groom.veil.visible = false;
// the key that has always hung on Shiro's collar
{
  const k = new THREE.Group(),
    m = new THREE.MeshStandardMaterial({ color: 0xc9a45a, metalness: 1, roughness: 0.3 }),
    a = new THREE.Mesh(new THREE.TorusGeometry(0.011, 0.003, 8, 20), m),
    b = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, 0.038, 8), m);
  b.position.y = -0.029;
  for (const y of [-0.04, -0.046]) {
    const t = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.003, 0.003), m);
    t.position.set(0.006, y, 0);
    k.add(t);
  }
  k.add(a, b);
  k.position.set(0.024, -0.106, 0.128);
  k.rotation.set(-0.2, 0.3, 0.15);
  dog.neck.add(k);
}
// wet prints: his feet, and at the very end, paws
const footG = new THREE.PlaneGeometry(0.17, 0.33).rotateX(-PI / 2);
const footT = paper((c, w, h) => {
  c.clearRect(0, 0, w, h);
  c.fillStyle = '#fff';
  c.filter = 'blur(2px)';
  const e = (x, y, a, b) => {
    c.beginPath();
    c.ellipse(x * w, y * h, a * w, b * h, 0, 0, 7);
    c.fill();
  };
  e(0.52, 0.8, 0.13, 0.12);
  e(0.58, 0.6, 0.09, 0.17);
  e(0.48, 0.38, 0.19, 0.13);
  [
    [0.3, 0.17, 0.07, 0.07],
    [0.44, 0.13, 0.05, 0.055],
    [0.55, 0.14, 0.045, 0.05],
    [0.64, 0.18, 0.04, 0.045],
    [0.72, 0.24, 0.035, 0.04],
  ].forEach((a) => e(...a));
});
const pawT = paper((c, w, h) => {
  c.clearRect(0, 0, w, h);
  c.fillStyle = '#fff';
  c.filter = 'blur(2px)';
  const e = (x, y, a, b) => {
    c.beginPath();
    c.ellipse(x * w, y * h, a * w, b * h, 0, 0, 7);
    c.fill();
  };
  e(0.5, 0.66, 0.2, 0.15);
  e(0.22, 0.42, 0.085, 0.11);
  e(0.4, 0.27, 0.085, 0.12);
  e(0.6, 0.27, 0.085, 0.12);
  e(0.78, 0.42, 0.085, 0.11);
});

/* ---------- state ---------- */
const D = {
    x: -2.7,
    z: -2.75,
    a: PI / 2,
    v: 0,
    y: 0,
    slope: 0,
    smell: 0,
    bark: 0,
    cd: 0,
    step: 0,
    lie: 0,
    sleep: 0,
    tilt: 0,
    up: 0,
    dread: 0,
    wet: 0,
    pose: null,
    nose: 100,
    voice: 3,
  },
  C = { yaw: PI / 2, pitch: 0.16, free: 0, shake: 0, d: 2 };
const CAM = { on: false, pos: new THREE.Vector3(), look: new THREE.Vector3(), fov: 40, hand: 1 },
  HL = { x: 0, y: 0, z: 0, I: 0, c: 0xffe9c4 },
  CS = { on: 0, x: 0, y: 1, z: 0 },
  EZ = { t: 0, d: 1, p: new THREE.Vector3(), q: new THREE.Quaternion(), f: 60 },
  MD = { t: 0, to: null };
let ghost = null; // a lamp of the last place that is still fading out
let mode = 'load',
  fade = 0,
  fadeTo = 1,
  dark = 0,
  T = 0,
  subs = [],
  speechT = 0, // seconds until the recorded line that is heard now is out
  subT = 0,
  paused = false,
  black = 0,
  scare = 0,
  scareF = null,
  jumps = !calm, // the menu can change it
  flash = 0,
  tint = 0,
  reading = null,
  puzzle = null,
  wind = 0;
const goal = (t) => {
    put($('goal'), t);
  },
  say = (who, text, s = 3.6, now) => {
    const L = LINES[text];
    // the same words never twice in a row: not while they are on screen, not while they wait their turn
    if (subs.some((q) => q[1] === text) || (subT > 0.3 && subNow?.[1] === text)) return;
    // nobody takes the word out of a mouth: a recorded line waits until the one before it is out, unless it is a scream
    if (now && speechT > 0.12 && !(L && LOUD.test(text)))
      ((subs = subs.filter((q) => q[3]).slice(0, 2)), (subT = min(subT, speechT + 0.12)));
    else if (now) {
      subs = [];
      subT = 0;
    }
    const n = L && voices ? lineLength(text) : 0; // a recorded line stays exactly as long as it is spoken
    subs.push([who, text, n ? n + 0.35 : s, L && text, s, T, X.from]);
    X.from = null;
  };
const store = {
  get: () => {
    try {
      return JSON.parse(localStorage.getItem('shiro.save3')) || {};
    } catch {
      return {};
    }
  },
  set: (o) => {
    try {
      localStorage.setItem('shiro.save3', JSON.stringify({ ...store.get(), ...o }));
    } catch {}
  },
};
let rushKind = 'face',
  hold = 0, // the picture has stopped and it is dark: how long until he is there
  holdD = 1,
  fatal = false; // the catch that is running ends the try: no other scare may take its place
// a catch. First everything stops: the light goes, no sound at all, for a time that is never the same. Then picture and
// sound together in one frame
function rush(f, kind = 'face', last = false) {
  if (scare > 0 && fatal && !last) return;
  fatal = last;
  rushKind = kind;
  X.hush(); // nobody goes on talking while he has you
  if (jumps && kind !== 'still') {
    hold = holdD = kind === 'drag' ? 0.8 + Math.random() * 0.35 : 0.85 + Math.random() ** 2 * 1.1;
    snd.brace(hold, 7);
    scare = 9;
    scareF = f;
  } else land(f, kind);
}
function land(f, kind) {
  if (kind === 'drag') {
    snd.thunk();
    snd.yelp();
    snd.scrape(0, 1.2);
  } else if (kind === 'still') {
    snd.thunk();
  } else snd.hit('face');
  if (!jumps) {
    f?.();
    return;
  }
  scare = kind === 'drag' ? 1.25 : kind === 'still' ? 1.4 : 0.85;
  scareF = f;
  try {
    navigator.vibrate?.([80, 30, 260]);
  } catch {}
}
const worldName = () => Object.keys(worlds).find((k) => worlds[k] === W);
function world(p, keepLight) {
  const moved = W !== worlds[p] || !keepLight;
  W = worlds[p];
  houseRoot.visible = p === 'house';
  streetRoot.visible = p === 'street';
  upRoot.visible = p === 'up';
  mazeRoot.visible = p === 'maze';
  woodsRoot.visible = p === 'woods';
  riteRoot.visible = p === 'rite';
  fx.children
    .slice(0, 4)
    .forEach((o) => (o.visible = p === 'house' && (rainOn || rainK > 0.01 || o === fx.children[2])));
  if (J && p !== J.a && p !== J.b) unjoin();
  if (J) guest();
  if (!keepLight) {
    lampK = 0;
    lampW = 0;
    MD.t = 0;
    scene.environmentRotation.y = 0;
  }
  if (moved)
    pool.forEach((l) => {
      l.userData.s = null;
      l.userData.w = 0;
    });
  if (p !== 'street' && p !== 'woods' && p !== 'rite') {
    const o = p === 'up' ? -100 : 0;
    moon.position.set(o + 6, 9.5, 19);
    moon.target.position.set(o - 1, 0, 2);
  }
}
/* ---------- places that are open to each other ---------- */
const meA = () => W === worlds[J.a],
  lampList = () => (J ? J.lamps : W.lamps),
  lampOf = (l) => l && (l.o || l);
function guest() {
  const inA = meA(),
    o = roots[inA ? J.b : J.a],
    m = across(J, !inA),
    q = m.at(0, 0);
  roots[inA ? J.a : J.b].position.set(0, 0, 0);
  roots[inA ? J.a : J.b].rotation.y = 0;
  o.position.set(q.x, 0, q.z);
  o.rotation.y = m.r;
  o.visible = true;
  J.lamps = W.lamps.concat(guestLamps(worlds[inA ? J.b : J.a].lamps, m, J, inA));
}
function unjoin() {
  if (!J) return;
  for (const k of [J.a, J.b]) {
    roots[k].position.set(0, 0, 0);
    roots[k].rotation.y = 0;
    roots[k].visible = W === worlds[k];
  }
  J.hide?.forEach((o) => (o.visible = true));
  const l = lampOf(lampList()[lampK]),
    i = W.lamps.indexOf(l);
  lampK = max(0, i);
  if (i < 0) lampW = 0;
  pool.forEach((p) => {
    if (p.userData.s?.o) p.userData.s = null;
  });
  J = null;
}
function join(n) {
  const L = n ? LINKS[n] : null;
  if (L === J) return;
  unjoin();
  if (!L || (W !== worlds[L.a] && W !== worlds[L.b])) return;
  J = L;
  J.hide?.forEach((o) => (o.visible = false));
  guest();
}
// how much of what is around you belongs to the other place: 0.5 exactly on the line, from both sides
function nearK() {
  if (!J) return 0;
  const inA = meA(),
    k = smooth(-J.mix, J.mix, past(J, inA, D.x, D.z).s);
  return inA ? k : 1 - k;
}
// over the line: the world turns around you, you do not move
function through() {
  const inA = meA(),
    m = across(J, inA),
    turn = (o) => {
      const q = m.at(o.x, o.z);
      o.x = q.x;
      o.z = q.z;
    },
    lamp = lampOf(lampList()[lampK]),
    held = pool.map((p) => ({ s: p.userData.s?.o || p.userData.s, w: p.userData.w })),
    lw = lampW;
  for (const o of [D, cam.position, CS, CAM.pos, CAM.look, HL, ...pool.map((p) => p.position), ...src])
    turn(o);
  for (const p of [story.H2, story.hana, story.man, story.sato])
    if (p.root.visible) {
      turn(p);
      p.a += m.r;
      p.root.position.x = p.x;
      p.root.position.z = p.z;
      p.root.rotation.y += m.r;
    }
  for (const o of [story.cat.root, ...trail]) {
    if (!o.visible) continue;
    turn(o.position);
    o.rotation.y += m.r;
  }
  ({ x: NX, z: NZ } = m.at(NX, NZ));
  D.a += m.r;
  C.yaw += m.r;
  if (HO) {
    turn(HO.p);
    HO.q.premultiply(q4.setFromAxisAngle(UP, m.r));
  }
  world(inA ? J.b : J.a, true);
  const L = lampList();
  lampK = max(
    0,
    L.findIndex((l) => lampOf(l) === lamp),
  );
  lampW = lw;
  held.forEach((h, i) => {
    const l = h.s && L.find((q) => (q.l.o || q.l) === h.s);
    if (l) Object.assign(pool[i].userData, { s: l.l, w: h.w });
  });
  G.fresh = true;
  X.crossed = { n: (X.crossed?.n || 0) + 1, m };
}
const q4 = new THREE.Quaternion(),
  UP = new THREE.Vector3(0, 1, 0);
let HO = null, // the hand-over from a cutscene's camera to yours
  shotEnd = null,
  rainK = 0,
  rainS = 0;
let dangerT = '',
  dangerE = -9;
const dangerN = {};
let whineT = 0,
  clockT0 = 0,
  clockC = -1,
  glance = 0,
  glanceLow = 0,
  glanceS = 0;
let near = 0,
  tight = 0, // he has just had no room to turn round
  stuckT = 0,
  floorSide = 1,
  NX = 0,
  NZ = 0;
let zoomN = 1,
  zoomV = 1,
  wetR = null,
  photoM = null;
let roll = 0,
  rollN = 0,
  clockV = -1,
  clockN = 0;
let rainOn = false,
  dawnV = 0,
  sunO = null,
  dangerK = 0;
function layHana(up) {
  hana.root.rotation.set(up ? 0 : -PI / 2, 0, 0);
  if (!up) hana.root.position.set(-4.3, 0.215, -2.93);
}
// Every spoken line has an id (lines.js, made from voices/script.json). say('Hana', 'H01', 2) shows it and asks X.voice for its sound.
// X.voice(id, who, at) plays the recording (voice.js); at: -1 to 1 or {x, z} when nobody stands where the voice comes from.
// X.from = the same, for the next line that is said
let voices = true,
  slow = 1,
  slowT = 0;
const speak = (id, who, slot, at) => {
  slowT = 0;
  if (!voices || !id) return;
  X.voice(id, who, at);
  // a scene waits for its actors: if the line is longer than its place in the scene, the scene runs a little slower
  const n = (speechT = lineLength(id));
  if (story.cine && n > slot - 0.1) {
    slow = clamp((slot - 0.1) / n, 0.7, 1);
    slowT = n;
  }
};
const vox = makeVoices(snd, {
  ear: () => ({ x: D.x, z: D.z, yaw: C.yaw, cine: story.cine || mode !== 'play' }),
  body(k) {
    const p = k === 'H' ? (story.H2.root.visible ? story.H2 : story.hana) : k === 'G' ? story.man : null;
    return p?.root.visible ? { x: p.root.position.x, z: p.root.position.z } : null;
  },
  room() {
    const n = worldName();
    return story.ch
      ? 'long'
      : n === 'maze' || n === 'lab'
        ? 'maze'
        : n === 'woods' || n === 'rite'
          ? 'woods'
          : n === 'street'
            ? 'open'
            : 'house';
  },
});
// closing the diary stops the reading; the paragraph that is being read stands out
let readId = '';
function hearing(dt) {
  vox.tick(dt);
  if (vox.reading !== readId) {
    readId = vox.reading;
    for (const p of $('ptext').children) p.classList.toggle('read', !!readId && p.dataset.id === readId);
  }
}
let releasing = false,
  releaseT = 0;
const unlock = () => {
  try {
    if (document.pointerLockElement) {
      releasing = true;
      // if the browser never answers, the next Esc must still open the menu
      clearTimeout(releaseT);
      releaseT = setTimeout(() => {
        releasing = false;
      }, 300);
      document.exitPointerLock();
    }
  } catch {}
};
const trail = [...Array(40)].map(() => {
  const m = new THREE.Mesh(
    footG,
    new THREE.MeshStandardMaterial({
      color: 0x0b0607,
      roughness: 0.04,
      metalness: 0.2,
      transparent: true,
      alphaMap: footT,
      opacity: 0.92,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -4,
    }),
  );
  m.visible = false;
  m.renderOrder = 2;
  scene.add(m);
  return m;
});
let smellHeld = false;
function smellOn(v) {
  if (v && D.nose < 6) {
    if (mode === 'play' && T > whineT) {
      whineT = T + 2.5;
      snd.whine();
      hint(story.wd?.s === 'rite' ? 'No energy to smell. Stop running.' : 'Too tired to smell. ' + food());
    }
    v = false;
  }
  if (v && !smellHeld) snd.sniff();
  smellHeld = v;
  $('smell').setAttribute('aria-pressed', v);
}
let hintT = 0,
  noseWas = 0;
// where the nearest roti lies, seen from where the player looks
const food = () => {
  const p = story.acts.roti?.();
  if (!p) return 'Stand still to get it back.';
  const w = atan2(p.x - D.x, p.z - D.z) - C.yaw,
    a = atan2(sin(w), cos(w)),
    side = abs(a) < 0.7 ? 'ahead' : abs(a) > 2.4 ? 'behind you' : a > 0 ? 'to your left' : 'to your right';
  return `Stand still, or eat the roti: ${max(1, Math.round(hypot(p.x - D.x, p.z - D.z)))} m ${side}.`;
};
const hint = (t) => {
  if (t && $('hint').en === t && hintT > 0.4) return;
  if (t) put($('hint'), t);
  $('hint').style.opacity = t ? 1 : 0;
  $('hint').classList.toggle('on', !!t);
  hintT = t ? clamp(2.4 + t.length / 40, 3, 4.4) : 0;
};
// what is on the screen now, so it can change its language at once
let subNow = null,
  pageNow = null;
function showSub(w, t) {
  subNow = [w, t];
  const e = $('sub');
  e.textContent = '';
  e.className = /^(Grand|Dadi)/.test(w)
    ? 'kind'
    : /^(Genzo|\?+)$/.test(w)
      ? 'dead'
      : /\?$/.test(w)
        ? 'mimic'
        : /^A child$/i.test(w)
          ? 'child'
          : '';
  if (w) {
    const b = document.createElement('b');
    b.textContent = tr(SPEAKER[w] || w);
    e.append(b);
  }
  e.append(spoken(t));
}
const talkNow = (w, s, id = '') => {
  const t = max(0, lineLength(id) || min(s - 0.5, 4));
  if (id[0] === 'S') (story.sato.actor.say(id, s), (story.sato.talk = t));
  else if (id[0] === 'H') for (const p of [story.H2.m, story.hana]) p.actor.say(id, max(t, s - 0.3));
  if (id[0] === 'F' && story.wd?.s === 'twins') return; // the other one says it, and the real one's lips stay shut
  if (/^A?hana$/i.test(w)) {
    story.H2.talk = t;
    story.hana.talk = t;
  } else if (id[0] === 'G' && !MUTE.has(id)) story.man.talk = t;
};
const X = {
  woods: WD,
  rite: RT,
  // walk through a doorway into another place without a cut: everything keeps its place relative to the door.
  // carry(dx, dz, world, dy) moves Shiro, the camera and whoever follows by the same amount, in the same frame
  carry(dx, dz, w, dy = 0) {
    X.turn({ x: D.x, z: D.z }, { x: D.x + dx, z: D.z + dz }, 0, w, dy);
  },
  // the same through a door that faces another way: the place around p, turned by a, becomes the place around q.
  // Shiro, his heading, the camera, its heading and the lights that shine on him all turn together, so the picture does not change
  turn(p, q, a, w, dy = 0) {
    const c = cos(a),
      s = sin(a),
      go = (o) => {
        const x = o.x - p.x,
          z = o.z - p.z;
        o.x = q.x + x * c + z * s;
        o.z = q.z + z * c - x * s;
        if ('y' in o) o.y += dy;
      };
    dog.gait.carry(p.x, p.z, q.x, q.z, a, dy);
    go(D);
    go(cam.position);
    D.a += a;
    C.yaw += a;
    scene.environmentRotation.y += a; // the faint light from all around turns too, and slowly turns back once he is through
    if (CS.on) go(CS);
    if (CAM.on) {
      go(CAM.pos);
      go(CAM.look);
    }
    if (EZ.t > 0) {
      go(EZ.p);
      EZ.q.premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), a));
    }
    if (HO) {
      go(HO.p);
      HO.q.premultiply(q4.setFromAxisAngle(UP, a));
    }
    if (HL.I) go(HL);
    if (story.follow && story.H2.root.visible) {
      go(story.H2);
      story.H2.a += a;
    }
    // the lights that are burning now come along, and fade into those of the new place
    const old = W.lamps[lampK] || ghost,
      held = pool.map((l) => ({ s: l.userData.s, w: l.userData.w, I: l.intensity }));
    if (w) world(w, true);
    lampK = W.lamps.indexOf(old);
    if (lampK < 0) {
      if (old !== ghost) ghost = { ...old, l: { ...old.l, position: old.l.position.clone() } };
      go(ghost.l.position);
      ghost.x = ghost.l.position.x;
      ghost.z = ghost.l.position.z;
    }
    pool.forEach((l, i) => {
      const { s: o, w: k, I } = held[i];
      if (!o) return;
      l.userData.w = k;
      if (W.sources.includes(o) && o.moves) {
        l.userData.s = o;
        l.position.copy(o.position);
      } else {
        go(l.position);
        l.userData.s = {
          position: l.position.clone(),
          distance: l.distance,
          color: l.color,
          intensity: k ? I / k : 0,
        };
      }
    });
    G.fresh = true;
  },
  // shadows are redrawn in this very frame (they normally take turns)
  fresh: () => {
    G.fresh = true;
  },
  // the next cut of the camera (into a scene, or back to the player) becomes a move that takes s seconds
  ease(s = 0.6) {
    if (calm) return;
    EZ.t = EZ.d = s;
    EZ.p.copy(cam.position);
    EZ.q.copy(cam.quaternion);
    EZ.f = cam.fov;
  },
  // let the light, the wind and the red change over s seconds instead of in one frame
  mood(o, s = 1) {
    MD.t = s;
    MD.to = o;
  },
  // open a doorway between two places (see join.js). Then just walk; X.join() closes it again
  join,
  joined: () => (J ? Object.keys(LINKS).find((k) => LINKS[k] === J) : ''),
  // a point of a place, in the coordinates that hold right now
  pt: (w, x, z) => {
    if (!J || W === worlds[w] || (w !== J.a && w !== J.b)) return { x, z };
    return across(J, w === J.a).at(x, z);
  },
  ptA: (w, a) => (!J || W === worlds[w] ? a : a + across(J, w === J.a).r),
  // where the camera would be if you were playing now, looking along yaw
  playPose: (yaw) => {
    const p = playView(yaw, C.pitch, null);
    return {
      pos: [p.x, p.y, p.z],
      look: [D.x + sin(yaw) * 0.9, p.ly, D.z + cos(yaw) * 0.9],
      fov: G.portrait ? (2 * Math.atan(Math.tan((G.fov * PI) / 360) / 1.5) * 180) / PI : G.fov,
    };
  },
  U: -100,
  zoom: (v) => {
    zoomV = v;
  },
  // a sound came from there: Shiro's ears turn to it for s seconds
  hear: (x, z, s = 1.6) => Object.assign(HR, { x, z, t: T + s }),
  wetRing: () => {
    wetR ||= (() => {
      const m = new THREE.Mesh(
        new THREE.RingGeometry(0.12, 0.5, 48).rotateX(-PI / 2),
        new THREE.MeshBasicMaterial({ color: 0x7fc4ff, transparent: true, opacity: 0.4, depthWrite: false }),
      );
      scene.add(m);
      return m;
    })();
    wetR.visible = false;
    return wetR;
  },
  photoMesh: () => {
    photoM ||= (() => {
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(0.3, 0.22),
        new THREE.MeshStandardMaterial({ map: story.acts.photoMap, roughness: 0.5, side: 2 }),
      );
      scene.add(m);
      return m;
    })();
    photoM.visible = false;
    photoM.rotation.set(0, 0, 0);
    return photoM;
  },
  scene,
  cam,
  D,
  C,
  CAM,
  H,
  snd,
  goal,
  dog,
  hana,
  street: ST,
  house: H,
  touch: coarse,
  world,
  worldName,
  say,
  hint,
  hinting: () => hintT > 0,
  // the bark held down (Space, or the finger on its button)
  barkHeld: () => !!(K.Space || barkBtn),
  route,
  clear,
  nodes,
  floorY,
  treadY,
  STX,
  STY,
  STZ,
  save: (c) => store.set({ cp: max(c, 1), best: max(c, store.get().best || 0) }),
  jumps: () => jumps,
  bed: (v) => {
    layHana(false);
    hana.root.visible = v;
  },
  stand: () => {
    layHana(true);
    hana.root.visible = true;
  },
  dark: (v) => {
    if (MD.to) delete MD.to.dark;
    dark = v;
  },
  getDark: () => dark,
  dawning: () => dawnV > 0 || !!sunO,
  blackout: (s, quiet) => VI.blackout(s, quiet),
  // rain(on, seconds): starts or dies down over that time
  rain: (v, s = 0) => {
    rainOn = v;
    rainS = s;
    if (!s) rainK = v ? 1 : 0;
    world(worldName(), true);
  },
  bars: (v) => {
    $('hud').classList.toggle('cine', v);
    if (v) smellOn(false);
  },
  fade: (v) => {
    if (v) fade = 0;
    fadeTo = v;
  },
  chapterTitle: (a, b = '') => {
    put($('chap').children[0], a);
    put($('chap').children[1], b);
    $('chap').style.opacity = a ? 1 : 0;
    $('hud').classList.toggle('titled', !!a);
  },
  woof: () => {
    D.bark = 1;
    snd.bark();
  },
  shake: (v) => {
    C.shake = calm ? 0 : v;
  },
  // streaks around a point of the picture (0..1): only what is near it stays sharp
  rush: (x, y, k) => G.grade.rush.value.set(x, y, calm ? 0 : k),
  camDir: () => cam.getWorldDirection(new THREE.Vector3()),
  camPos: () => cam.position.clone(),
  headlight: (x, y, z, I, c = 0xffe9c4) => Object.assign(HL, { x, y, z, I, c }),
  headlightNow: () => ({ ...HL }),
  hush: () => {
    subs = [];
    subT = min(subT, 0.2);
    slowT = speechT = 0;
    vox.hush();
  },
  // seconds until everything recorded that was said or is waiting is out
  speech: () => (voices ? subs.reduce((s, q) => s + (q[3] ? lineLength(q[3]) + 0.12 : 0), speechT) : 0),
  voice: (id, who, at) => vox.say(id, who, at),
  from: null,
  clearSub: () => {
    subs = [];
    speechT = 0; // the scene has changed: what comes now does not wait
    subT = 0;
    $('sub').style.opacity = 0;
    $('sub').textContent = '';
    subNow = null;
  },
  photo2: null,
  lungeFast: () => {
    if (jumps) black = 0.12;
    rush(() => {});
  },
  lunge: (f, kind) => {
    if (jumps) black = kind === 'drag' ? 0.06 : 0.15;
    rush(f, kind);
  },
  task: (t) => {
    put($('task'), t);
  },
  black: (v) => {
    if (jumps || !v) black = v;
  },
  noskip: (v) => {
    $('skip').hidden = v;
  },
  showGoal: (v) => {
    $('hud').classList.toggle('tense', v);
  },
  flash: (v) => {
    if (jumps) flash = v;
  },
  tint: (v) => {
    if (MD.to) delete MD.to.tint;
    tint = v;
  },
  wind: (v) => {
    if (MD.to) delete MD.to.wind;
    wind = v;
  },
  moving: () =>
    ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyE', 'KeyQ'].some(
      (k) => K[k],
    ) || hypot(S.x, S.y) > 0.15,
  holding: () => !!(K.KeyE || K.Space || holdBtn),
  // which way the player leans: -1 left, 1 right
  steer: () => clamp((K.KeyD || K.ArrowRight ? 1 : 0) - (K.KeyA || K.ArrowLeft ? 1 : 0) + S.x, -1, 1),
  showPrint: (i) => {
    if (trail[i]) trail[i].visible = true;
  },
  prints: (P, paw, col = 0x0b0607) => {
    trail.forEach((m) => (m.visible = false));
    if (!P) return 0;
    let n = 0,
      left = 0;
    for (let i = 0; i < P.length - 1 && n < 40; i++) {
      const [ax, az] = P[i],
        [bx, bz] = P[i + 1],
        L = hypot(bx - ax, bz - az),
        w = atan2(bx - ax, bz - az),
        st = paw ? 0.2 : 0.46;
      let d = left;
      for (; d < L && n < 40; d += st) {
        const s = n % 2 ? 1 : -1,
          m = trail[n++],
          o = paw ? 0.055 : 0.1;
        m.position.set(
          ax + ((bx - ax) * d) / L + cos(w) * s * o,
          0.006,
          az + ((bz - az) * d) / L - sin(w) * s * o,
        );
        m.rotation.set(0, w + PI, 0);
        m.scale.set(paw ? 0.52 : s, 1, paw ? 0.28 : 1);
        m.material.alphaMap = paw ? pawT : footT;
        m.material.color.set(paw ? 0x3a3226 : col);
        m.material.roughness = col === 0x0b0607 ? 0.04 : 0.6;
      }
      left = d - L;
    }
    return n;
  },
  page: (title, html, btn = 'Close') => {
    $('page').hidden = false;
    $('page').scrollTop = 0;
    put($('page').querySelector('h2'), title);
    const ids = html.filter((t) => LINES[t]);
    pageNow = () => {
      $('ptext').textContent = '';
      if (/diary/i.test(title)) {
        const stamp = document.createElement('div');
        stamp.className = 'stamp';
        put(stamp, 'Kalidhar · 1961');
        $('ptext').append(stamp);
      }
      for (const t of html) {
        const p = document.createElement('p');
        if (t[0] === '*') p.className = 'riddle';
        p.dataset.id = LINES[t] ? t : '';
        p.textContent = spoken(t).replace(/^\*/, '');
        $('ptext').append(p);
      }
    };
    pageNow();
    X.pageLines = ids; // read aloud, one after the other, while the page is open
    if (voices) vox.read(ids);
    put($('pbtn'), coarse ? btn : btn + ' (E)');
    reading = 1;
    unlock();
    snd.creak(0.1);
  },
  reading: () => reading,
  tiles: (p) => {
    puzzle = p;
    $('photo').hidden = !p;
    if (p) {
      unlock();
      clearKeys();
      $('tiles').replaceChildren(...p.cells);
    } else lockMouse();
  },
  dials: (p) => {
    puzzle = p;
    $('dials').hidden = !p;
    if (p) {
      unlock();
      clearKeys();
    } else lockMouse();
  },
  clues: (L) => {
    const b = $('clues');
    b.textContent = '';
    for (const [t, c] of L) {
      const d = document.createElement('div');
      d.append(c, tr(t));
      b.append(d);
    }
    b.hidden = !L.length;
  },
  diary: (v) => {
    $('diary').hidden = !v;
  },
  // stay: the words stand still in the picture as long as they are true
  danger: (t, k = 0, stay = false) => {
    const e = $('danger');
    if (t && dangerT !== t) {
      dangerT = t;
      const n = (dangerN[t] = (dangerN[t] || 0) + 1);
      put(e, t);
      dangerE = n <= 2 && T > dangerE + 1.5 ? T + 2.6 : 0;
    }
    if (t && stay) dangerE = T + 0.3;
    if (!t) dangerT = '';
    e.hidden = !t && T > dangerE;
    e.style.opacity = t && T < dangerE ? 1 : 0;
    dangerK = t ? k : 0;
  },
  veil: (k) => {
    $('veil').className = k;
  },
  portrait: () => G.portrait,
  // look back over the shoulder for s seconds; low: from the floor, with him filling the picture;
  // side: metres to the right of Shiro, for someone who is still some way behind
  glance: (s, low = 0, side = 0) => {
    if (!calm) glance = s;
    glanceLow = low;
    glanceS = side;
  },
  glancing: () => glance > 0,
  // o: { sky, sun (colours), dir: where the sun stands seen from Shiro, I: how strong it is }
  dawn: (v, o) => {
    dawnV = v;
    sunO = o || null;
    const c = o ? o.sky : v > 1 ? 0xb4c3d4 : v ? 0x8a7a78 : 0x0b1322;
    moon.color.set(o ? o.sun : v > 1 ? 0xeaf2ff : v ? 0xffc48a : 0x9dbcf2);
    scene.background.set(c);
    scene.fog.color.set(c);
  },
  roll: (v) => {
    roll = v;
  },
  fakeCatch: () => {
    rush(() => {});
  },
  finish: () => {
    store.set({ cp: 0, done: 1 });
    card(
      'The End',
      'Shiro lived. Hana never tells him to be quiet any more. And every night, at 4:44, he gets up and smells her hands. So far, it has always been her.',
      'Play again',
      () => begin(0),
    );
    fadeTo = 0.25;
  },
  fail: (h, t, cp, kind) => {
    let once = 0;
    if (jumps) black = 0.2;
    rush(() => {
      if (once++) return;
      card(h, t, 'Try again', () => begin(cp));
      fade = 0.3;
      fadeTo = 0.3;
    }, kind, true);
  },
};
const story = makeStory(X);
snd.link({ X, st: story, cam, mode: () => mode });
const score = makeScore(snd);
for (const l of H.maze.lamps) l.maze = 1;
const VI = (X.vision = makeVision({
  X,
  st: story,
  D,
  C,
  scene,
  grade: G.grade,
  coarse,
  worlds,
  snd,
  man: story.man,
  button: $('see'),
}));
X.score = score;
const LF = (X.dogLife = makeDogLife({ X, st: story, D, dog, scene, snd, pawT, people: () => [hana, story.H2] }));
const CLOCK = [
  '11:40 pm',
  '11:52 pm',
  '11:58 pm',
  '12:06 am',
  '12:15 am',
  '2:14 am',
  '2:16 am',
  '2:27 am',
  '2:35 am',
  '2:41 am',
  '2:49 am',
  '2:58 am',
  '3:10 am',
  '3:24 am',
  '3:31 am',
  '3:52 am',
  '4:21 am',
  '4:39 am',
  '4:42 am',
  '4:44 am',
  '5:58 am',
  '3:14 am',
  '3:17 am',
  '3:20 am',
  '4:21 am',
  '4:25 am',
  '4:29 am',
  '4:32 am',
  '4:34 am',
  '4:37 am',
  '3:15 am',
  '3:15 am',
  '3:16 am',
  '3:16 am',
  '3:30 am',
  '4:38 am',
  '3:02 am',
];
const CAPM = {
  30: 0,
  31: 0,
  32: 0,
  33: 0,
  34: 0,
  0: 11,
  1: 5,
  2: 7,
  3: 8,
  5: 1,
  6: 10,
  7: 7,
  8: 5,
  9: 7,
  10: 8,
  11: 3,
  36: 7,
  12: 3,
  21: 1,
  22: 2,
  23: 3,
  13: 5,
  14: 9,
  15: 28,
  16: 0,
  17: 2,
  18: 1,
  19: 0,
  24: 3,
  25: 3,
  26: 2,
  27: 1,
  28: 2,
  29: 1,
  35: 1,
};
function begin(c = 0) {
  snd.start();
  snd.clear();
  paused = false;
  vox.pause(false);
  fatal = false;
  scareF = null;
  groom.face.scale.y = 1;
  story.tiles = null;
  mode = 'play';
  fade = 0;
  fadeTo = 1;
  settings(false);
  for (const i of ['lang', 'title', 'card', 'page', 'dials', 'photo', 'panel', 'how']) $(i).hidden = true;
  $('veil').className = '';
  if (photoM) photoM.visible = false;
  if (wetR) wetR.visible = false;
  $('hud').hidden = false;
  story.stop();
  story.checkpoint = c;
  X.bars(false);
  X.chapterTitle('');
  HL.I = 0;
  subs = [];
  subT = slowT = speechT = 0;
  $('sub').style.opacity = 0;
  $('sub').textContent = '';
  hint('');
  slowT = 0;
  X.from = null;
  vox.hush();
  clockT0 = T;
  clockC = -1;
  clockV = -1;
  D.drain = 1;
  stuckT = 0;
  zoomN = zoomV = 1;
  roll = rollN = 0;
  glance = 0;
  black = scare = hold = flash = tint = wind = 0;
  $('hud').style.opacity = 1;
  MD.t = EZ.t = 0;
  MD.to = null;
  reading = puzzle = null;
  rainOn = false;
  rainK = 0;
  HO = shotEnd = null;
  unjoin();
  dark = 0;
  smellOn(false);
  Object.assign(D, {
    v: 0,
    y: 0,
    smell: 0,
    bark: 0,
    cd: 0,
    lie: 0,
    sleep: 0,
    tilt: 0,
    up: 0,
    dread: 0,
    wet: 0,
    pose: null,
    nose: 100,
    voice: 3,
    spent: false,
    free: false,
    thrift: 1,
    pace: 1,
  });
  Object.assign(C, { pitch: 0.14, free: 0, shake: 0 });
  groom.root.visible = false;
  hana.root.visible = false;
  goal('');
  VI.begin(c);
  story.begin(c);
  lastX = 0;
  lockMouse();
  awake();
}
function card(h, p, b, f) {
  mode = 'card';
  vox.hush(0.5);
  unlock();
  $('hud').hidden = true;
  const c = $('card');
  c.hidden = false;
  put(c.children[0], h);
  put(c.children[1], p);
  const k = c.querySelector('button');
  put(k, b);
  k.onclick = f;
  k.focus();
  smellOn(false);
}

/* ---------- Shiro's actions ---------- */
let holdBtn = 0, // the finger (its id) that holds a button down
  runBtn = 0,
  barkBtn = 0;
function bark() {
  if (mode !== 'play' || paused || reading || puzzle || D.cd > 0 || scare > 0) return;
  if (story.cine) {
    if (story.noskip) {
      story.barked = true;
      X.woof();
      D.cd = 0.7;
    }
    return;
  }
  if (fade < 0.5) return;
  if (D.voice < 1) {
    D.cd = 0.5;
    snd.whine();
    hint('Out of breath. Wait, then bark.');
    return;
  }
  D.voice -= 1;
  D.cd = 0.65;
  X.woof();
  C.shake = calm ? 0 : 0.5;
  story.barked = true;
  story.onBark?.();
}
function act() {
  if (mode !== 'play' || paused) return;
  if (reading) {
    reading = null;
    vox.hush(0.3);
    $('page').hidden = true;
    lockMouse();
    return;
  }
  if (puzzle) {
    puzzle.try();
    return;
  }
  story.act?.();
}
const c3 = new THREE.Vector3();
// Genzo throws himself at the camera
let rushV = 2,
  rushed = false;
function lunge(dt) {
  if (scare <= 0) {
    if (HL.I > VI.shine * 0.5 || !VI.shine) {
      cold.position.set(HL.x, HL.y, HL.z);
      cold.intensity = HL.I;
      cold.color.set(HL.c);
      cold.distance = HL.I > 1 ? 16 : 3.5;
      cold.decay = 2;
    } else {
      cold.position.set(D.x + sin(C.yaw) * VI.fore, D.y + 1.3, D.z + cos(C.yaw) * VI.fore);
      cold.intensity = VI.shine;
      cold.color.set(0xbfd8ff);
      cold.distance = 9;
      cold.decay = 1.1; // softer than a lamp: what is close must not burn out
    }
    dog.root.visible =
      !story.hideDog && (CAM.on || mode !== 'play' || C.d > 0.4 || glance > 0 || (D.x > 690 && D.x < 730));
    return;
  }
  if (hold > 0) {
    $('hud').style.opacity = 0;
    if ((hold -= dt) > 0) return;
    hold = 0;
    land(scareF, rushKind);
  }
  if (rushKind === 'drag' || rushKind === 'still') {
    const k = 1 - (scare -= dt) / (rushKind === 'drag' ? 1.25 : 1.4),
      dx = sin(C.yaw),
      dz = cos(C.yaw);
    $('hud').style.opacity = 0;
    dog.root.visible = false;
    if (rushKind === 'still') black = 0.1;
    else {
      cam.position.set(D.x - dx * k * k * 2.6, D.y + 0.2 + 0.05 * sin(T * 40) * k, D.z - dz * k * k * 2.6);
      cam.lookAt(cam.position.x + dx, D.y + 0.32, cam.position.z + dz);
      cam.rotateZ(1.25 * smooth(0, 0.22, k) + sin(T * 23) * 0.05);
      cold.position.set(cam.position.x + dx * 0.4, D.y + 0.5, cam.position.z + dz * 0.4);
      cold.color.set(0xff6a50);
      cold.distance = 5;
      cold.intensity = 0.5 * (1 - k);
      if (k > 0.72) black = 0.1;
    }
    if (scare <= 0) {
      fatal = false;
      scare = 0;
      $('hud').style.opacity = 1;
      black = 0.6;
      const f = scareF;
      scareF = null;
      f?.();
    }
    return;
  }
  scare -= dt;
  const k = 1 - scare / 0.85,
    dir = c3.set(sin(C.yaw), 0, cos(C.yaw)),
    d = mix(0.76, 0.56, smooth(0, 0.22, k)) - 0.06 * smooth(0.3, 0.9, k),
    j = 0.02 * (1 - k * 0.4);
  if (CAM.on) {
    cam.getWorldDirection(dir);
    dir.y = 0;
    dir.normalize();
    C.yaw = atan2(dir.x, dir.z);
  }
  groom.head.position.y = 1.56;
  $('hud').style.opacity = 0;
  dog.root.visible = false;
  groom.root.visible = true;
  // sewn shut when he arrives; then the thread gives
  groom.tear = 1.5 * smooth(0.14, 0.42, k);
  groom.animate(dt, T, 1);
  cam.lookAt(cam.position.x + dir.x, cam.position.y, cam.position.z + dir.z);
  cam.rotateZ(sin(T * 21) * 0.06);
  groom.root.position.set(
    cam.position.x + dir.x * d + (Math.random() - 0.5) * j,
    cam.position.y - 2.01 - 0.03 * sin(T * 1.1),
    cam.position.z + dir.z * d + (Math.random() - 0.5) * j,
  );
  groom.root.rotation.y = C.yaw + PI;
  const V = rushKind === 'eyes' ? 1 : rushKind === 'tilt' ? 2 : 0;
  groom.head.rotation.set(
    -0.05 + (V === 2 ? 0.25 - k * 0.35 : 0),
    sin(T * 26) * 0.12,
    sin(T * 19) * 0.16 + (V === 2 ? 0.5 : 0),
  );
  groom.face.scale.y = 1 + smooth(0.1, 0.7, k) * (V === 2 ? 0.5 : 0.28);
  cold.color.set(0xcfe4ff);
  cold.distance = 2.5;
  cold.position.set(cam.position.x + dir.x * 0.05, cam.position.y - 0.28, cam.position.z + dir.z * 0.05);
  cold.intensity = V === 1 && k < 0.5 ? 0.0015 : 0.2;
  if (V === 1) groom.head.rotation.z = k < 0.5 ? 0 : 0.5;
  if (scare <= 0) {
    fatal = false;
    rushed = false;
    scare = 0;
    $('hud').style.opacity = 1;
    groom.face.scale.y = 1;
    black = 0.5;
    const f = scareF;
    scareF = null;
    groom.root.visible = false;
    f?.();
  }
}
/* ---------- input ---------- */
const K = {},
  S = { x: 0, y: 0, id: null, ox: 0, oy: 0 },
  L = { id: null };
// any lost focus releases every key, so Shiro can never keep walking on his own
const clearKeys = () => {
  for (const k in K) K[k] = 0;
  Object.assign(S, { id: null, x: 0, y: 0 });
  L.id = null;
  $('stick').hidden = true;
  if (!coarse) smellOn(false);
};
addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.altKey || e.metaKey) return;
  // in the menu and on a page these keys scroll and press as usual
  if (/^(Arrow|Space)/.test(e.code) && mode === 'play' && !paused && !reading) e.preventDefault();
  // a key that is still held from the scene before must not press the button of a card; and Enter closes a page only once
  if (e.code === 'Enter' && (e.repeat || (reading && !paused))) e.preventDefault();
  K[e.code] = 1;
  if (e.repeat) return;
  if (mode === 'title' && e.code === 'Escape') settings(false);
  if (mode !== 'play') return;
  // with the menu open over a puzzle, the keys belong to the menu
  if (puzzle && !paused) {
    e.preventDefault();
    puzzle.key(e.code);
    return;
  }
  if (paused || (e.code === 'Escape' && reading)) {
    if (e.code === 'Escape') paused ? pause(false) : act();
    return;
  }
  if (e.code === 'Space') bark();
  if (e.code === 'KeyQ') smellOn(true);
  if (e.code === 'KeyE') act();
  if (e.code === 'KeyF') VI.toggle();
  if (e.code === 'Enter') reading ? act() : paused || story.skip();
  if (e.code === 'Escape') pause(true);
});
addEventListener('keyup', (e) => {
  K[e.code] = 0;
  if (e.code === 'KeyQ') smellOn(false);
});
let blurT = 0;
addEventListener('blur', () => {
  clearKeys();
  // the player is somewhere else (another window, or the page around the game): Genzo waits
  clearTimeout(blurT);
  blurT = setTimeout(() => {
    if (mode === 'play' && !story.cine && !document.hasFocus() && !document.pointerLockElement) pause(true);
  }, 150);
});
addEventListener('focus', () => clearTimeout(blurT));
addEventListener('contextmenu', (e) => {
  e.preventDefault();
  if (!coarse) clearKeys(); // on a phone this is only a finger that rests
});
// mouse look: the pointer is captured while you play; Esc gives it back
let locked = false,
  lastX = 0;
function lockMouse() {
  if (coarse) return;
  try {
    const p = $('c').requestPointerLock();
    p?.catch?.(() => {});
  } catch {}
}
document.addEventListener('pointerlockchange', () => {
  const on = document.pointerLockElement === $('c');
  // the browser answers late: a page, a puzzle or a card may have opened meanwhile, and they need the pointer
  if (on && (mode !== 'play' || paused || reading || puzzle)) {
    locked = false;
    unlock();
    return;
  }
  if (locked && !on && mode === 'play' && !paused && !reading && !puzzle && !releasing) pause(true);
  if (!on) {
    releasing = false;
    clearTimeout(releaseT);
  }
  locked = on;
  if (!on) clearKeys();
});
const turn = (x, y) => {
  C.yaw -= x * 0.0026;
  // in the room that is not there he can be overhead: Shiro may look up
  C.pitch = clamp(C.pitch + y * 0.0019, story.lab ? -0.8 : -0.2, 0.75);
};
addEventListener('mousemove', (e) => {
  if (coarse || mode !== 'play' || paused || reading || puzzle) return;
  const x = e.movementX,
    y = e.movementY;
  if (abs(x) > 260 || abs(y) > 260) return;
  lastX = e.target.closest?.('button') ? 0.5 : e.clientX / innerWidth; // on its way to a button he does not turn
  turn(x, y);
});
document.addEventListener('mouseleave', () => {
  lastX = 0.5;
});
$('c').addEventListener('pointerdown', (e) => {
  if (mode !== 'play' || paused) return;
  window.focus();
  if (e.pointerType === 'mouse') {
    if (!locked && e.button === 0 && !reading && !puzzle) lockMouse();
    return;
  }
  try {
    $('c').setPointerCapture(e.pointerId);
  } catch {}
  if (e.clientX < innerWidth * 0.5 && S.id === null) {
    Object.assign(S, { id: e.pointerId, ox: e.clientX, oy: e.clientY, x: 0, y: 0 });
    $('stick').hidden = false;
    $('stick').style.left = e.clientX + 'px';
    $('stick').style.top = e.clientY + 'px';
    $('stick').firstChild.style.transform = '';
  } else if (L.id === null) Object.assign(L, { id: e.pointerId, x: e.clientX, y: e.clientY });
});
$('c').addEventListener('pointermove', (e) => {
  if (e.pointerType === 'mouse') return;
  if (e.pointerId === S.id) {
    let x = e.clientX - S.ox,
      y = e.clientY - S.oy;
    const l = hypot(x, y),
      m = min(l, 48) / (l || 1);
    S.x = (x * m) / 48;
    S.y = (y * m) / 48;
    $('stick').firstChild.style.transform = `translate(${x * m}px,${y * m}px)`;
  }
  if (e.pointerId === L.id) {
    turn((e.clientX - L.x) * 2.4, (e.clientY - L.y) * 2.1);
    L.x = e.clientX;
    L.y = e.clientY;
    C.free = 1.6;
  }
});
const up = (e) => {
  if (e.pointerId === S.id) {
    Object.assign(S, { id: null, x: 0, y: 0 });
    $('stick').hidden = true;
  }
  if (e.pointerId === L.id) L.id = null;
};
for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) $('c').addEventListener(n, up);
const noKey = (b, f) => {
  b.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    f(e);
  });
  b.addEventListener('keydown', (e) => {
    if (e.code === 'Enter') {
      e.stopPropagation();
      f();
    }
  });
};
const finger = (e) => (e ? e.pointerId + 1 : 0);
noKey($('bark'), (e) => {
  holdBtn = barkBtn = finger(e);
  bark();
});
noKey($('act'), (e) => {
  holdBtn = finger(e);
  act();
});
noKey($('smell'), () => smellOn(!smellHeld));
noKey($('see'), () => VI.toggle());
for (const n of ['pointerup', 'pointercancel', 'blur'])
  addEventListener(n, (e) => {
    // another finger that lets go (the stick, the look) does not end the sprint
    if (n === 'blur' || holdBtn === finger(e)) holdBtn = 0;
    if (n === 'blur' || runBtn === finger(e)) runBtn = 0;
    if (n === 'blur' || barkBtn === finger(e)) barkBtn = 0;
  });
$('run').addEventListener('pointerdown', (e) => {
  e.preventDefault();
  runBtn = finger(e);
});
$('pbtn').onclick = act;
$('tiles').addEventListener('click', (e) => {
  const i = [...$('tiles').children].indexOf(e.target.closest('canvas'));
  if (i >= 0) puzzle?.turn?.(i);
});
$('dials').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b || !puzzle) return;
  b.blur();
  const [k, i] = b.dataset.k.split(' ');
  k === 'up'
    ? puzzle.turn(+i, 1)
    : k === 'dn'
      ? puzzle.turn(+i, -1)
      : k === 'try'
        ? puzzle.try()
        : puzzle.leave();
});
function pause(v) {
  if (v === paused) return;
  paused = v;
  document.activeElement?.blur?.();
  vox.pause(v);
  $('panel').hidden = !v;
  if (v) {
    smellOn(false);
    clearKeys();
    unlock();
  } else if (!reading && !puzzle) lockMouse(); // a page or a puzzle under the menu needs the pointer
}
$('menu').onclick = () => pause(true);
$('close').onclick = () => (mode === 'title' ? settings(false) : pause(false));
$('setbtn').onclick = () => settings(true);
$('skip').onclick = () => story.skip();
for (const b of document.querySelectorAll('.lang button')) b.onclick = () => setLang(b.lang);
onLang(() => {
  if (subNow) showSub(...subNow);
  if (reading) pageNow?.();
});
$('voice').onchange = (e) => {
  voices = e.target.checked;
  if (!voices) (vox.hush(), (speechT = 0));
  store.set({ voice: voices });
};
$('home').onclick = $('totitle').onclick = () => location.reload();
// the same panel from the title screen: there it is the settings, and nothing is paused
const settings = (v) => {
  $('panel').hidden = !v;
  put($('panel').querySelector('h2'), v ? 'Settings' : 'Paused');
  put($('close'), v ? 'Close' : 'Resume');
  $('home').hidden = v;
};
// the graphics card can drop the page (a phone that changes apps). If it gives it back soon, the light that was only
// ever drawn on the card is drawn again; if not, the picture is gone: say so, and come back at the last checkpoint
let lostT = 0;
$('c').addEventListener('webglcontextlost', (e) => {
  e.preventDefault();
  clearTimeout(lostT);
  lostT = setTimeout(() => {
    paused = false;
    $('panel').hidden = true;
    card('The dark took the picture', 'This device ran out of memory. Your place is saved.', 'Reload', () =>
      location.reload(),
    );
  }, 1500);
});
$('c').addEventListener('webglcontextrestored', () => {
  clearTimeout(lostT);
  const old = env;
  env = makeEnv(R);
  if (scene.environment) scene.environment = env;
  scene.traverse((o) => {
    for (const m of [o.material].flat()) if (m?.envMap === old) m.envMap = env;
  });
  G.fresh = true;
});
$('diary').onclick = () => {
  pause(false);
  story.reread?.();
};
new ResizeObserver(() => $('hud').style.setProperty('--ah', $('acts').offsetHeight + 'px')).observe(
  $('acts'),
);
if (!coarse) {
  put($('bark'), 'Bark (Space)');
  put($('run'), 'Sprint (Shift)');
  put($('smell'), 'Smell (Q)');
  put($('see'), 'See (F)');
}
// what was switched off stays off the next time
{
  const s = store.get();
  jumps = s.jump ?? jumps;
  voices = $('voice').checked = s.voice ?? true;
  if (s.snd === false) snd.mute(!($('snd').checked = false));
}
$('jump').checked = jumps;
$('jump').onchange = (e) => {
  store.set({ jump: (jumps = e.target.checked) });
};
$('snd').onchange = (e) => {
  snd.mute(!e.target.checked);
  store.set({ snd: e.target.checked });
};
// a phone must not go dark in the middle of a scene
const awake = () => {
  if (coarse && mode !== 'load' && mode !== 'title') navigator.wakeLock?.request('screen').catch(() => {});
};
document.addEventListener('visibilitychange', () => {
  document.hidden ? mode === 'play' && pause(true) : awake();
});

/* ---------- the ten upgrades ---------- */
const allMats = () => {
    const s = new Set();
    scene.traverse((o) => o.material && s.add(o.material));
    return [...s];
  },
  std = () => allMats().filter((m) => m.isMeshStandardMaterial);
const keep = (n, v) =>
  std().forEach((m) => {
    const k = '_' + n;
    if (!(k in m.userData)) m.userData[k] = m[n];
    m[n] = v ? m.userData[k] : null;
    m.needsUpdate = true;
  });
const emis = { v: 1 };
let fogK = 1;
const opts = [
  [
    'High-poly models',
    (v) => {
      dog.fur.visible = v;
    },
  ],
  [
    'PBR textures',
    (v) => {
      keep('map', v);
      keep('normalMap', v);
    },
  ],
  [
    'Emissive maps',
    (v) => {
      emis.v = +v;
      H.tvM.uniforms.k.value = +v;
    },
  ],
  [
    'Image-based lighting',
    (v) => {
      scene.environment = v ? env : null;
      for (const m of [ST.mats.road, ST.mats.yard, ST.mats.tile, H.mats.ground]) {
        m.envMap = v ? env : null;
        m.needsUpdate = true;
      }
    },
  ],
  [
    'Soft shadows',
    (v) => {
      moon.castShadow = key.castShadow = v;
    },
  ],
  [
    'Planar reflection',
    (v) => {
      mirrorU.uMirK.value = +v;
    },
  ],
  ['Roughness map', (v) => keep('roughnessMap', v)],
  [
    'Atmospheric fog',
    (v) => {
      fogK = +v;
    },
  ],
  [
    'GPU particles',
    (v) => {
      pU.uOn.value = +v;
    },
  ],
  [
    'Bloom and ACES colour',
    (v) => {
      G.bloom.enabled = v;
      R.toneMapping = v ? THREE.ACESFilmicToneMapping : THREE.LinearToneMapping;
      G.grade.k.value = +v;
    },
  ],
];
// on a weak device the mirror floor and the bloom begin switched off
// a weak device starts without reflections (and without bloom, see gfx.js), but keeps the colour of the film
const off = store.get().off || (LOW ? [5] : []);
opts.forEach(([n, f], i) => {
  const l = document.createElement('label'),
    c = document.createElement('input');
  c.type = 'checkbox';
  c.id = 'opt' + i;
  c.checked = true;
  c.onchange = () => {
    f(c.checked);
    if (!G.auto) store.set({ off: opts.map((_, j) => j).filter((j) => !$('opt' + j).checked) });
  };
  if (off.includes(i)) f((c.checked = false));
  const w = document.createElement('span');
  put(w, n);
  l.append(c, w);
  $('opts').append(l);
});

// slow device: resolution is already at its floor, so switch off the costliest upgrades in turn
const drop = [5, 9, 4, 'fur'];
G.slow = () => {
  const i = drop.shift();
  if (i === 'fur') dog.fur.userData.thin = true;
  else if (i !== undefined && $('opt' + i).checked) {
    G.auto = true; // the game's own choice, only for now
    $('opt' + i).click();
    G.auto = false;
  }
};

/* ---------- frame ---------- */
let dialKey = '';
// what the bars show now: the page is only touched when it changes
const shown = { cd: -1, hold: -1, nose: -1, lives: -1, voice: '', howl: -1, clock: '' };
const fill = (id, v) => {
  if (v !== shown[id]) $(id).querySelector('i').style.transform = 'scaleX(' + (shown[id] = v) / 100 + ')';
};
let lampK = 0,
  lampW = 0,
  trailT = 0;
const src = pU.uSrc.value;
function lights(dt) {
  const f = mode === 'title' ? { x: -2.2, z: -3.8 } : CAM.on ? CAM.look : D,
    WO = W === worlds.woods || W === worlds.rite,
    H_ = W !== worlds.street && !WO,
    foe = story.foe,
    LL = lampList(),
    gk = nearK(),
    other = J && worlds[meA() ? J.b : J.a],
    air = (w) => (w === worlds.woods || w === worlds.rite ? 0.062 : w === worlds.street ? 0.034 : 0.05);
  scene.fog.density = fogK * (J ? mix(air(W), air(other), gk) : air(W)) + VI.haze;
  // the light that comes from everywhere is not the same on all sides: it has to turn with the place
  if (J) scene.environmentRotation.y = -across(J, meA()).r * gk; // X.turn lets its own turn fade out below
  // the forest is thick: what the fog has swallowed is not drawn
  const see = (W === worlds.woods || J === LINKS.torii) && fogK ? 42 : 60;
  if (cam.far !== see) {
    cam.far = see;
    cam.updateProjectionMatrix();
  }
  let best = 0,
    bd = 1e9;
  LL.forEach((l, i) => {
    const d = hypot(l.x - f.x, l.z - f.z) + (clear(l, f, 0) ? 0 : 6);
    if (d < bd) {
      bd = d;
      best = i;
    }
  });
  if (best !== lampK) {
    lampW -= dt * 3;
    if (lampW <= 0) {
      lampK = best;
      lampW = 0;
    }
  } else lampW = min(1, lampW + dt * 3);
  if (lampW < 1 && lampK === best && fade < 0.1) lampW = 1;
  LL.forEach((l, i) => {
    const g = foe ? smooth(5, 0.8, hypot(l.x - foe.x, l.z - foe.z)) : 0,
      fl =
        0.93 +
        0.05 * sin(T * 9 + l.seed) +
        0.04 * sin(T * 23 + l.seed * 3) -
        g * (0.4 + 0.3 * (0.5 + 0.5 * sin(T * (jumps ? 12 : 3) + l.seed)));
    if (l.o ? other === worlds.house : H_)
      (l.o || l).on = story.lampsOut ? 0 : l.E === 5 ? 1 : 1 - dark * 0.93;
    const [pw, give] = VI.lamp(l);
    if (l.cone) l.cone.value = max(0, fl) * l.on * pw * emis.v;
    const v0 = max(0, fl) * l.on * (scare > 0 ? 0.06 : 1),
      v = v0 * pw;
    l.v = v0 * give;
    l.dead = !pw;
    l.mat.emissiveIntensity = (l.E || 1.7) * v * emis.v;
    l.l.intensity = l.I * l.v * (i === lampK ? 1 - lampW : 1);
  });
  const l = LL[lampK] || ghost;
  key.color.set(l.v > 0 && l.dead ? 0x7f98c8 : l.l.color).lerp(red, tint);
  key.position.copy(l.l.position);
  key.intensity = l.I * l.v * lampW;
  key.distance = l.l.distance;
  flash = max(0, flash - dt * 2.2);
  {
    // where the moon stands over each place; between two open places it is somewhere in between
    const q = Math.round,
      sky = (w, p) => {
        const o = w === worlds.up ? -100 : 0,
          out = w === worlds.street || w === worlds.woods || w === worlds.rite;
        return out
          ? { x: q(p.x), z: q(p.z), v: [-13, 14, 1], I: w === worlds.street ? 0.5 : 0.62 }
          : {
              // near the stairs its shadows have to reach the far end of the stairwell
              x:
                o -
                1 +
                (w === worlds.house ? 5 * smooth(4.5, 7.5, p.x) : o ? -5 * smooth(-104.5, -107.5, p.x) : 0),
              z: 2,
              v: [7, 9.5, 17],
              I: w === worlds.maze ? 0 : 2.1 + dawnV * 2.4,
            };
      },
      A = sky(W, f);
    if (J) {
      const m = across(J, !meA()),
        B = sky(other, across(J, meA()).at(f.x, f.z)),
        t = m.at(B.x, B.z),
        c = cos(m.r),
        s = sin(m.r);
      A.x = mix(A.x, t.x, gk);
      A.z = mix(A.z, t.z, gk);
      A.v = [
        mix(A.v[0], B.v[0] * c + B.v[2] * s, gk),
        mix(A.v[1], B.v[1], gk),
        mix(A.v[2], B.v[2] * c - B.v[0] * s, gk),
      ];
      A.I = mix(A.I, B.I, gk);
    }
    if (sunO?.dir) {
      A.v = sunO.dir;
      A.I = sunO.I;
    }
    moon.target.position.set(A.x, 0, A.z);
    moon.position.set(A.x + A.v[0], A.v[1], A.z + A.v[2]);
    moon.intensity = W === worlds.maze ? 0 : A.I * VI.moon * (1 - tint * 0.5) + flash * 9;
  }
  H.winU.lit.value = scare > 0 ? 0.1 : VI.pane + flash * 2 + (dawnV > 1 ? 1.1 : 0);
  H.shojiM.emissiveIntensity = (0.42 * VI.pane + flash * 1.6 + dawnV * 0.5) * emis.v;
  H.shojiM.emissive.set(dawnV > 1 ? 0xdfeaff : dawnV ? 0xffcf9a : 0x7fa0d8);
  H.tvM.uniforms.k.value = 0;
  H.flameM.emissiveIntensity = (6 + sin(T * 13)) * emis.v * (story.candles ?? 1);
  const vx = cam.position.x + sin(C.yaw) * 1.5,
    vz = cam.position.z + cos(C.yaw) * 1.5,
    rank = LL.map((q) => q.l)
      .filter((s) => s !== LL[lampK]?.l)
      .sort(
        (a, b) =>
          hypot(a.position.x - vx, a.position.z - vz) -
          a.distance * 0.3 -
          hypot(b.position.x - vx, b.position.z - vz) +
          b.distance * 0.3,
      )
      .slice(0, pool.length);
  for (const p of pool) {
    const u = p.userData;
    if (u.s && rank.includes(u.s)) u.w = min(1, u.w + dt * 2.5);
    else if ((u.w -= dt * 2.5) <= 0) {
      u.w = 0;
      u.s = rank.find((s) => !pool.some((q) => q.userData.s === s)) || null;
      if (u.s) {
        p.position.copy(u.s.position);
        p.distance = u.s.distance;
        p.color.set(u.s.color).lerp(red, tint);
      }
    }
    p.intensity = u.s ? u.s.intensity * u.w : 0;
  }
}
const red = new THREE.Color(0xff1a10);
function scents(dt) {
  // nobody smells anything: the way is not looked for
  if (!smellHeld && pU.uSmell.value < 0.002) return (trailT = 0);
  if ((trailT -= dt) > 0) return;
  trailT = 0.15;
  const at = (i, x, y, z, w) => src[i].set(x, y + floorY(x), z, w),
    h = story.dear,
    f = story.foe || story.scent;
  for (let i = 0; i < 5; i++)
    h
      ? at(
          i,
          h.x + (h.lie ? ((i % 2) - 0.5) * 0.3 : 0),
          h.lie ? 0.3 : i * 0.3,
          h.z + (h.lie ? i * 0.28 : 0),
          1,
        )
      : at(i, 0, -9, 0, 0);
  for (let i = 5; i < 11; i++) at(i, f?.x || 0, (i - 5) * 0.3, f?.z || 0, f ? (f.sweet && i > 6 ? 1 : 2) : 0);
  let n = 11;
  const t = story.trail ? D : story.target && X.nav(story.target);
  if (t) {
    const p = story.trail || route(D, t);
    let q = { x: D.x, z: D.z },
      left = 0.95;
    for (const w of p) {
      let d = hypot(q.x - w.x, q.z - w.z);
      while (d > left && n < 28) {
        q = { x: mix(q.x, w.x, left / d), z: mix(q.z, w.z, left / d) };
        at(n++, q.x, 0.1, q.z, story.target?.bad ? 3 : 1);
        d = hypot(q.x - w.x, q.z - w.z);
        left = 0.48;
      }
      left -= d;
      q = w;
    }
  }
  while (n < 28) at(n++, 0, -9, 0, 0);
}
// where to walk in this space to reach something in another: the stairs
X.nav = (t) => {
  const w =
      t.w ||
      (t.x < -80
        ? 'up'
        : t.x > 1200
          ? 'rite'
          : t.x > 900
            ? 'woods'
            : t.x > 200
              ? 'maze'
              : t.x > 80
                ? 'street'
                : 'house'),
    me = worldName();
  if (w !== me && J && (w === J.a || w === J.b)) {
    const inA = meA(),
      h = inA ? J.ah : J.bh,
      k = inA ? 0.7 : -0.7;
    return { x: (inA ? J.ax : J.bx) + sin(h) * k, z: (inA ? J.az : J.bz) + cos(h) * k };
  }
  return w === me ? t : w === 'up' ? { x: 12.4, z: -0.15 } : { x: -112.6, z: 0 };
};
// halfway up, the two identical staircases trade places
X.jump = (dx, dy = 0) => {
  dog.gait.carry(D.x, D.z, D.x + dx, D.z, 0, dy);
  D.x += dx;
  D.y += dy;
  CS.x += dx;
  CS.y += dy;
  cam.position.x += dx;
  cam.position.y += dy;
  G.fresh = true;
  const l = W.lamps[lampK] || ghost,
    i = W.lamps.findIndex((q) => abs(q.x - l.x - dx) < 0.4 && abs(q.z - l.z) < 0.4);
  if (i >= 0) lampK = i;
  else lampW = 1;
  pool.forEach((p) => {
    const s = p.userData.s;
    if (!s) return;
    const n = W.sources.find(
      (q) => abs(q.position.x - s.position.x - dx) < 0.4 && abs(q.position.z - s.position.z) < 0.4,
    );
    if (n) {
      p.userData.s = n;
      p.position.copy(n.position);
    }
  });
};
X.warp = (p) => {
  if (W === worlds.street || W === worlds.maze || p.x > 200 || p.z > 4) return 0; // z: the courtyard, not the stairs
  const go = (k) => p === D && dog.gait.carry(p.x, p.z, p.x + STX * k, p.z + STZ * k, 0, STY * k);
  if (p.x > 9.9 && p.x < 40) {
    go(1);
    p.x += STX;
    p.z += STZ;
    return 1;
  }
  if (p.x < STX + 9.6 && p.x > -125) {
    go(-1);
    p.x -= STX;
    p.z -= STZ;
    return -1;
  }
  return 0;
};
function player(dt) {
  const most = story.barkMax || 3; // the four statues give him five, and they come back twice as fast
  D.voice = min(most, D.voice + dt * (most > 3 ? 0.48 : 0.24));
  if (story.cine) {
    D.smell = mix(D.smell, story.sniff || 0, min(1, dt * (story.sniff ? 1.6 : 6)));
    return;
  }
  let x = (K.KeyD || K.ArrowRight ? 1 : 0) - (K.KeyA || K.ArrowLeft ? 1 : 0) + S.x,
    y = (K.KeyW || K.ArrowUp ? 1 : 0) - (K.KeyS || K.ArrowDown ? 1 : 0) - S.y;
  const l = hypot(x, y);
  if (l > 1) {
    x /= l;
    y /= l;
  }
  if (story.root || story.hid) x = y = 0;
  const m = min(1, hypot(x, y)),
    want = (K.ShiftLeft || K.ShiftRight || runBtn || (S.id !== null && m > 0.96)) && m > 0.1,
    run = (D.run = want && !D.spent && !smellHeld),
    sp =
      fade < 0.4
        ? 0
        : m * (D.pace || 1) * (run ? 3.65 : 1.95) * mix(1, 0.55, D.smell) * (1 - 0.22 * abs(D.slope));
  D.v = mix(D.v, sp, 1 - Math.exp(-dt * 9));
  if (m > 0.08) {
    const a = C.yaw - atan2(x, y);
    let d = ((((a - D.a + PI) % (2 * PI)) + 2 * PI) % (2 * PI)) - PI;
    {
      // he turns his body first and goes where it points: a sharp turn costs him a moment.
      // Where he touches something (near) he goes the pressed way at once, and backs out if he cannot turn.
      // His whole body goes against the room; straight against something small he walks round it by himself
      const a0 = D.a,
        turn = d * (1 - Math.exp(-dt * 9)),
        left = d - turn,
        free = near <= 0 || !tight, // at a wall he still turns first, unless there is no room to turn
        most = near > 0 ? 0.25 : 0.6,
        way = free ? a0 + turn + clamp(left, -most, most) : a,
        go = D.v * dt * (free ? (near > 0 ? 0.12 : 0.3) + (near > 0 ? 0.88 : 0.7) * max(0, cos(left)) : max(0.7, cos(left))),
        r = stride(D, sin(way) * go, cos(way) * go, a0 + turn, a0, dt);
      D.a = r.a;
      tight = abs(turn) > 0.004 && r.a === a0 ? 0.3 : max(0, tight - dt);
      near = r.hit ? 0.35 : near - dt;
      const got = (D.x - NX) * sin(way) + (D.z - NZ) * cos(way);
      if (r.hit && D.v > 0.3 && got < go * 0.4) {
        if (stuckT <= 0) floorSide = roundIt(D, r.hit, way);
        stuckT = 0.25;
        const k = floorSide * min(1.3, D.v * 0.7) * dt;
        if (k) stride(D, cos(way) * k, -sin(way) * k, D.a, D.a, dt);
      } else stuckT -= dt;
      NX = D.x;
      NZ = D.z;
    }
    if (coarse && C.free <= 0 && y > -0.3) {
      d = ((((D.a - C.yaw + PI) % (2 * PI)) + 2 * PI) % (2 * PI)) - PI;
      C.yaw += d * dt * 1.5;
    }
  }
  const wp = X.warp(D);
  if (wp) {
    G.fresh = true;
    const li = W.lamps[lampK] || ghost,
      y0 = li.l.position.y + STY * wp,
      x0 = li.x + STX * wp;
    CS.x += STX * wp;
    CS.z += STZ * wp;
    CS.y += STY * wp;
    D.y += STY * wp;
    cam.position.x += STX * wp;
    cam.position.y += STY * wp;
    const lw = lampW,
      held = pool.map((p) => ({ s: p.userData.s, w: p.userData.w }));
    cam.position.z += STZ * wp;
    world(wp > 0 ? 'up' : 'house', true);
    held.forEach((h, i) => {
      const l =
        h.s &&
        W.lamps.find(
          (q) =>
            hypot(
              q.l.position.x - h.s.position.x - STX * wp,
              q.l.position.y - h.s.position.y - STY * wp,
              q.l.position.z - h.s.position.z - STZ * wp,
            ) < 0.3,
        );
      if (!l) return;
      Object.assign(pool[i].userData, { s: l.l, w: h.w });
      pool[i].position.copy(l.l.position);
    });
    G.fresh = true;
    X.crossed = {
      n: (X.crossed?.n || 0) + 1,
      m: { r: 0, y: STY * wp, at: (x, z) => ({ x: x + STX * wp, z: z + STZ * wp }) },
    };
    lampK = max(
      0,
      W.lamps.findIndex((q) => abs(q.x - x0) < 0.3 && abs(q.l.position.y - y0) < 0.3),
    );
    lampW = lw;
    story.onWarp?.(wp);
  }
  if (J) {
    const q = past(J, meA(), D.x, D.z);
    if (meA() ? q.s > 0.02 && abs(q.side) < J.w : q.s < -0.02 && abs(q.side) < (J.back || J.w))
      if (abs(q.s) < 1.5) through();
    // far from the doorway the fog has it: stop drawing the other side
    roots[meA() ? J.b : J.a].visible = abs(past(J, meA(), D.x, D.z).s) < 30;
  }
  if (D.step !== dog.gait.landed) {
    // a paw has come down
    D.step = dog.gait.landed;
    abs(D.slope) > 0.1 ? snd.walk(0.8) : snd.step(D.z > 4.7 || (D.x > 50 && D.x < 200) || D.x > 900);
    if (abs(D.slope) > 0.1 && Math.random() < 0.22) snd.creak(Math.random() - 0.5);
    if (Math.random() < 0.3) snd.bell();
  }
  if (!coarse && !locked && lastX && (lastX < 0.08 || lastX > 0.92))
    C.yaw += (lastX < 0.5 ? 1 : -1) * dt * 1.6;
  D.cd = max(0, D.cd - dt);
  const cd = Math.round((D.cd / 0.65) * 100);
  if (cd !== shown.cd) $('bark').style.setProperty('--cd', (shown.cd = cd) / 100);
  C.free -= dt;
  if (smellHeld) {
    D.nose = max(0, D.nose - dt * 6.5 * (D.drain || 1));
    if (D.nose <= 0) smellOn(false);
  } else if (run && D.v > 2.2) {
    if (!D.free) D.nose = max(0, D.nose - dt * 9.5 * (D.thrift || 1));
    if (D.nose <= 0) {
      D.spent = true;
      if (!story.ch && !story.wd && !story.lab && story.checkpoint > 5) hint('Out of energy. ' + food());
      snd.whine();
    }
  } else if (D.nose < 85)
    D.nose += dt * VI.rest * (D.thrift < 1 ? 2.6 : 1) * (story.hid || D.v < 0.2 ? 10 : 3.6);
  if (D.nose > (D.thrift < 1 ? 5 : 14)) D.spent = false;
  D.smell = mix(D.smell, smellHeld ? 1 : 0, 1 - Math.exp(-dt * 6));
}
// Shiro's body follows the slope of the stairs; his paws find the treads themselves (gait.js)
// the treads of the house lie above the slope, those of the endless stairs around it; going up he carries himself higher
const rise = (x) => {
  const maze = x > 403 && x < 437;
  if (x < -106.9) x -= STX;
  const k = maze
    ? smooth(403.6, 404.6, x) * smooth(436.6, 436, x)
    : x > 7 && x < 13
      ? smooth(7.1, 7.6, x) * smooth(12.5, 12, x)
      : 0;
  return k * ((maze ? -0.04 : 0.04) + 0.02 * clamp(D.slope * 4, -1, 1));
};
function footing(dt) {
  tieUp();
  const y = floorY(D.x) + (yardAt(D) ? 0 : rise(D.x)),
    g = (floorY(D.x + sin(D.a) * 0.25) - floorY(D.x - sin(D.a) * 0.25)) / 0.5;
  D.slope = mix(D.slope, clamp(g, -0.6, 0.6), 1 - Math.exp(-dt * 8));
  D.y = abs(D.y - y) > 1 ? y : mix(D.y, y, 1 - Math.exp(-dt * 40));
}
function setFov(f) {
  if (abs(cam.fov - f) > 0.01) {
    cam.fov = f;
    cam.updateProjectionMatrix();
  }
}
function camera(dt) {
  if (mode === 'title') {
    const s = sin(T * 0.13) * 0.12,
      port = G.portrait;
    cam.position.set(port ? -4.15 : -3.95, 0.46 + s * 0.3, -2.35 + s);
    cam.lookAt(-1.4, port ? 0.1 : 0.62, port ? -3.05 : -3.95);
    return;
  }
  if (CAM.on) {
    C.shake *= Math.exp(-dt * 6);
    const h = calm ? 0 : CAM.hand * 0.006 + C.shake * 0.03;
    if (story.cine)
      for (const q of [
        story.H2.root.visible && !story.H2.lie ? story.H2 : 0,
        story.hana.root.visible ? story.hana : 0,
        story.man.root.visible ? story.man : 0,
        story.hideDog ? 0 : { x: D.x + sin(D.a) * 0.25, z: D.z + cos(D.a) * 0.25, dog: 1 },
      ]) {
        if (!q || (q.dog && CAM.pos.y > D.y + 0.95)) continue;
        const dx = CAM.pos.x - q.x,
          dz = CAM.pos.z - q.z,
          d = hypot(dx, dz),
          r = q.dog ? 0.62 : q === story.man ? 0.46 : 0.6;
        if (d < r && d > 0.001) {
          CAM.pos.x += (dx / d) * (r - d);
          CAM.pos.z += (dz / d) * (r - d);
        }
      }
    cam.position.set(
      CAM.pos.x + sin(T * 1.3) * h + (Math.random() - 0.5) * C.shake * 0.02,
      CAM.pos.y + sin(T * 1.7 + 1) * h,
      CAM.pos.z + cos(T * 1.1) * h,
    );
    cam.lookAt(CAM.look.x + sin(T * 0.9) * h, CAM.look.y + cos(T * 1.4) * h, CAM.look.z);
    setFov(G.portrait ? (2 * Math.atan(Math.tan((CAM.fov * PI) / 360) * 1.5) * 180) / PI : CAM.fov);
    C.d = 1.6;
    CS.on = 0;
    return;
  }
  if (glance > 0) {
    glance -= dt;
    const f = [sin(D.a), cos(D.a)],
      q = story.man;
    if (glanceS) {
      cam.position.set(D.x + f[0] * 1.9 - f[1] * glanceS, D.y + 0.5, D.z + f[1] * 1.9 + f[0] * glanceS);
      cam.lookAt(mix(D.x, q.x, 0.72), D.y + 0.85, mix(D.z, q.z, 0.72));
      setFov(G.portrait ? 50 : 36);
    } else if (glanceLow) {
      // past his shoulder: Shiro at the edge, and the rest of the picture is Genzo
      const w = 0.42 * glanceLow;
      cam.position.set(
        D.x + f[0] * 1.15 - f[1] * w,
        D.y + (glanceLow < 1 ? 0.86 : 0.3),
        D.z + f[1] * 1.15 + f[0] * w,
      );
      cam.lookAt(mix(D.x, q.x, 0.9) - f[1] * 0.1, D.y + 1.08, mix(D.z, q.z, 0.9) + f[0] * 0.1);
      setFov(50);
    } else {
      cam.position.set(D.x + f[0] * 1.5, D.y + 0.62, D.z + f[1] * 1.5);
      cam.lookAt(mix(D.x, q.x, 0.7), D.y + 1.05, mix(D.z, q.z, 0.7));
      setFov(46);
    }
    CS.on = 0;
    return;
  }
  zoomN = mix(zoomN, zoomV, 1 - Math.exp(-dt * 7));
  setFov(G.fov * zoomN + (D.run && D.v > 2.6 && !calm ? 6 : 0));
  C.shake *= Math.exp(-dt * 7);
  // the first frame after a cutscene never starts behind a wall
  if (!CS.on) C.d = min(C.d, playView(C.yaw, C.pitch, null).want);
  const sh = C.shake * 0.03,
    p = playView(C.yaw, C.pitch, dt),
    { tx, tz, dx, dz } = p,
    e = CS.on && hypot(CS.x - tx, CS.z - tz) < 1.5 ? 1 - Math.exp(-dt * 16) : 1,
    e2 = CS.on ? 1 - Math.exp(-dt * 11) : 1;
  CS.on = 1;
  CS.x = mix(CS.x, tx, e);
  CS.z = mix(CS.z, tz, e);
  CS.y = mix(CS.y, p.y, e2);
  cam.position.set(
    CS.x + dx * C.d + (Math.random() - 0.5) * sh,
    CS.y + (Math.random() - 0.5) * sh,
    CS.z + dz * C.d,
  );
  cam.lookAt(CS.x + sin(C.yaw) * 0.9, p.ly, CS.z + cos(C.yaw) * 0.9);
}
// the view behind Shiro. dt = null only asks where it would be, and changes nothing
function playView(yaw, pitch, dt) {
  const cp = cos(pitch),
    tx = D.x,
    tz = D.z,
    ty = D.y + 0.56 - D.smell * 0.1,
    LB = D.x > 690 && D.x < 730 && D.z < 17.4 && !story.pass,
    arm = (w) => (w === worlds.street || w === worlds.woods || w === worlds.rite ? 2.7 : LB ? 1.75 : 2.05),
    full = J ? mix(arm(W), arm(worlds[meA() ? J.b : J.a]), nearK()) : arm(W),
    dx = -sin(yaw) * cp,
    dz = -cos(yaw) * cp;
  // outdoors a trunk may stand between him and the camera, but the camera never stands in a trunk
  const trunks =
    tx > 900
      ? solids.filter((w) => w.wood && w[0] < tx + 3 && w[1] > tx - 3 && w[2] < tz + 3 && w[3] > tz - 3)
      : [];
  let want = mix(full, 1.5, D.smell);
  for (; want > 0.2; want -= 0.08) {
    const x = tx + dx * want,
      z = tz + dz * want;
    if (clear({ x: tx, z: tz }, { x, z }, 0.17) && !trunks.some((w) => segHit(x, z, x, z, w, 0.15))) break;
  }
  let d = want;
  if (dt !== null) {
    C.d =
      want < C.d
        ? max(C.d - dt * 8.5, mix(C.d, want, 1 - Math.exp(-dt * 22)))
        : mix(C.d, want, 1 - Math.exp(-dt * 3));
    if (LB) C.d = max(C.d, 0.34);
    d = C.d;
  }
  const px = tx + dx * d,
    g = floorY(px),
    top = g + (abs(D.slope) > 0.05 || (px > 7 && px < 20) || px < -107 ? 3 : 2.2),
    y = min(
      top,
      max(
        g + 0.22,
        ty + 0.2 + sin(pitch) * d + max(0, 2.05 - d) * (LB ? 0.62 : 0.42) + max(0, D.slope) * 0.5,
      ),
    );
  return {
    tx,
    tz,
    dx,
    dz,
    x: px,
    y,
    z: tz + dz * d,
    want,
    // with his back to a wall the camera stands over him: look out into the room, not down at the boards
    ly: ty + 0.1 + max(0, 1.5 - d) * (LB ? 0 : 0.55) - pitch * 0.25 + max(0, -0.2 - pitch) * 3 + D.slope * cos(yaw - D.a) * 0.55,
  };
}
// A cutscene ends where it ends: its last picture turns into yours, around Shiro, without a jump.
// If the last picture was far away or behind a wall it is a film cut, and the view then settles softly.
function handOver(dt) {
  if (mode !== 'play') {
    HO = shotEnd = null;
    return;
  }
  if (CAM.on || glance > 0) {
    HO = null;
    shotEnd = CAM.on ? { p: cam.position.clone(), q: cam.quaternion.clone(), f: cam.fov } : null;
    return;
  }
  if (EZ.t > 0) {
    HO = shotEnd = null; // X.ease is already moving it
    return;
  }
  if (shotEnd) {
    const o = shotEnd;
    shotEnd = null;
    if (black <= 0 && fade > 0.25 && scare <= 0) {
      const d = o.p.distanceTo(cam.position),
        a = o.q.angleTo(cam.quaternion);
      if (d > 4.6 || a > 1.8 || !clear(o.p, cam.position, 0.05) || !clear(o.p, D, 0)) {
        o.p.copy(cam.position);
        o.p.x -= sin(C.yaw) * 0.22;
        o.p.z -= cos(C.yaw) * 0.22;
        o.p.y += 0.07;
        o.q.copy(cam.quaternion);
        o.f = cam.fov + 5;
        o.T = 0.7;
      } else o.T = clamp(max(d * 0.3, a * 0.55), 0.4, 1.3);
      HO = { ...o, t: 0 };
      C.d = max(C.d, min(1.2, playView(C.yaw, C.pitch, null).want));
    }
  }
  if (!HO) return;
  HO.t += dt;
  const k = smooth(0, HO.T, HO.t),
    c = cam.position,
    r0 = hypot(HO.p.x - D.x, HO.p.z - D.z),
    r1 = hypot(c.x - D.x, c.z - D.z),
    a0 = atan2(HO.p.x - D.x, HO.p.z - D.z),
    a1 = atan2(c.x - D.x, c.z - D.z),
    da = ((((a1 - a0 + PI) % (2 * PI)) + 2 * PI) % (2 * PI)) - PI,
    r = mix(r0, r1, k),
    w = a0 + da * k;
  if (k >= 1) {
    HO = null;
    return;
  }
  cam.position.set(D.x + sin(w) * r, mix(HO.p.y, c.y, k), D.z + cos(w) * r);
  cam.quaternion.copy(q4.copy(HO.q).slerp(cam.quaternion, k));
  setFov(mix(HO.f, cam.fov, k));
}
// what his ears turn to: the last sound that came from somewhere (X.hear), or the dead man's steps
const HR = { x: 0, z: 0, t: -9 };
function heard() {
  const f = story.foe,
    q = T < HR.t ? HR : f && hypot(D.x - f.x, D.z - f.z) < 9 ? f : null;
  if (!q || (story.cine && q === f)) return null;
  const w = atan2(q.x - D.x, q.z - D.z) - D.a;
  return atan2(sin(w), cos(w));
}
function update(dt) {
  T += dt;
  const er = scene.environmentRotation;
  if (er.y && !story.pass) {
    er.y = atan2(sin(er.y), cos(er.y)) * Math.exp(-dt * 0.9);
    if (abs(er.y) < 0.002) er.y = 0;
  }
  if (MD.t > 0) {
    const k = min(1, dt / MD.t),
      o = MD.to;
    MD.t -= dt;
    if ('dark' in o) dark = mix(dark, o.dark, k);
    if ('tint' in o) tint = mix(tint, o.tint, k);
    if ('wind' in o) wind = mix(wind, o.wind, k);
    if (MD.t <= 0) MD.to = null;
  }
  black = max(0, black - dt);
  if (rainS) {
    rainK = clamp(rainK + ((rainOn ? 1 : -1) * dt) / rainS);
    if (!rainK) fx.children.slice(0, 2).forEach((o) => (o.visible = false));
  }
  pU.uRain.value = rainK;
  nightTick(dt, story.checkpoint, worldName(), rainK, story.hideDog ? null : D);
  if (mode === 'play' && scare <= 0 && !reading) {
    if (!puzzle) player(dt);
    if (slowT > 0) slowT -= dt;
    // the next line of a scene is waiting for the end of this one: so does the scene
    const late = story.cine && speechT > 0 && subs[0]?.[3];
    story.update(story.cine ? (late ? dt * 0.4 : slowT > 0 ? dt * slow : dt) : dt, T);
  }
  if (mode === 'title') story.pose(dt, T);
  footing(dt);
  const f = story.foe,
    fear =
      mode === 'play' && f
        ? max(smooth(6, 1.2, hypot(D.x - f.x, D.z - f.z)), dangerK * 0.45)
        : max(dangerK * 0.35, D.afraid || 0),
    still = mode === 'play' ? max(story.still, fear * 0.8) : 0;
  D.bark *= Math.exp(-dt * 7);
  let look = f && !story.cine ? atan2(f.x - D.x, f.z - D.z) - D.a : 0;
  look = clamp(((((look + PI) % (2 * PI)) + 2 * PI) % (2 * PI)) - PI, -1, 1);
  dog.root.position.set(D.x, D.y, D.z);
  dog.root.rotation.set(0, D.a, 0);
  // D.dead: nothing on him moves, not even an ear
  const air = D.lift ? smooth(0.05, 0.2, abs(D.lift)) : 0;
  dog.animate(D.dead ? 0 : dt, D.dead ? 0 : T, {
    floor: treadY,
    board: boardX,
    air,
    smell: D.smell,
    fear: max(fear, D.dread || 0),
    mute: D.dread > 0, // terror shuts his mouth
    bark: D.bark,
    look,
    ear: heard(),
    sleep: D.sleep > 0.5,
  });
  VI.tick(dt, scare > 0 ? 'scare' : mode);
  // when he is close there is nothing to read, only him
  $('hud').classList.toggle(
    'close',
    mode === 'play' && !story.cine && !story.wd && !story.ch && (!!story.hid || (!!f && hypot(D.x - f.x, D.z - f.z) < 5)),
  );
  dog.body.rotation.x -= Math.atan(D.slope) * 0.72; // the legs do the rest
  dog.body.position.y += abs(D.slope) * 0.02;
  // on a slope his chest stays over his forepaws, and across a staircase he leans into the hill
  dog.body.position.z += sin(Math.atan(D.slope)) * (D.slope > 0 ? 0.05 : 0.16);
  const across = ((floorY(D.x + 0.12) - floorY(D.x - 0.12)) / 0.24) * cos(D.a);
  if (abs(across) > 0.08 && abs(across) < 1 && !D.lift && !D.pose && !D.lie) {
    dog.body.rotation.z += across * 0.35;
    dog.body.position.y -= 0.02;
  }
  dog.root.position.y += D.lift || 0;
  dog.body.rotation.x -= D.rear || 0;
  // on a scent that matters his head goes from side to side
  dog.head.rotation.z += D.tilt + (D.smell > 0.25 && (story.foe || story.trace) ? 0.14 * sin(T * 2.2) : 0);
  dog.head.rotation.x -= D.up * 0.75;
  if (D.eat) {
    // his nose is in the plate
    dog.neck.rotation.x += D.eat * 0.24;
    dog.head.rotation.x += D.eat * 0.1;
  }
  dog.body.position.x += max(fear, D.dread > 0.5 ? 0.45 : 0) * sin(T * 47) * 0.003;
  LF.body(D.dead ? 0 : dt, max(fear, D.dread || 0), {
    play: mode === 'play',
    busy: !!(reading || puzzle),
    rain: rainK,
    dark,
    see: VI.k,
  });
  if (D.lie > 0.5) dog.body.scale.y = 1 + sin(T * 1.7) * 0.018 * (D.breath ?? 1);
  else dog.body.scale.y = 1;
  if (D.lie > 0) {
    const k = D.lie;
    dog.body.position.y -= 0.235 * k;
    dog.gait.plant(air);
    dog.rig.set({ ...POSES.down, ...dog.rig.head() }, k);
    dog.head.position.y -= 0.11 * D.sleep * k;
    dog.head.rotation.x += 0.25 * D.sleep * k;
  } else dog.gait.plant(air);
  LF.limbs();
  dog.U.uWet.value = mix(dog.U.uWet.value, LF.wet, min(1, dt * 2));
  D.pose?.(dt); // a scene may lay him down in its own way
  scene.environmentIntensity = scare > 0 ? 0.1 : mix(0.85, 0.5, dark) * VI.env + flash * 0.8 + dawnV * 0.45;
  furU.uAmb.value = min(scene.environmentIntensity, 0.9 - VI.k * 0.55);
  lights(dt);
  scents(dt);
  camera(dt);
  handOver(dt);
  if (EZ.t > 0) {
    EZ.t -= dt;
    const k = 1 - smooth(0, 1, EZ.t / EZ.d);
    cam.position.lerpVectors(EZ.p, cam.position.clone(), k);
    cam.quaternion.slerpQuaternions(EZ.q, cam.quaternion.clone(), k);
    setFov(mix(EZ.f, cam.fov, k));
  }
  rollN = mix(rollN, roll, min(1, dt * 1.4));
  if (!calm && mode === 'play')
    cam.rotateZ(rollN * (glance > 0 ? 0.3 : 1) + sin(T * 0.55) * (0.012 + fear * 0.05 + wind * 0.02));
  lunge(dt);
  snd.tick(
    mode === 'play' ? max(fear, still * 0.3, wind * 0.6) : 0,
    D.z > 4.7 && D.x < 50 && mode === 'play',
    still,
    rainK,
  );
  score.tick(dt, { mode: mode === 'play' && scare > 0 ? 'scare' : mode, st: story, X, fear, still, dark });
  if (
    mode === 'play' &&
    !still &&
    (W === worlds.street || J === LINKS.front) &&
    Math.random() < dt * 0.5 * (W === worlds.street ? 1 : nearK() * 2)
  )
    snd.crickets();
  const a = story.label;
  $('act').hidden = !a;
  if (a) put($('act'), coarse ? a : a + ' (E)');
  hearing(dt);
  speechT = max(0, speechT - dt);
  // what he mutters by the way is worth nothing seven seconds later
  while (subs[0]?.[3]?.[0] === 'G' && !story.cine && T - subs[0][5] > 7) subs.shift();
  // and nothing waits so long that it is said after its moment has gone
  while (subs.length && !story.cine && T - subs[0][5] > 12) subs.shift();
  if (subT > 0) {
    subT -= dt;
    if (subT <= 0.3) $('sub').style.opacity = 0;
  } else if (subs.length) {
    const [w, t, s, id, slot, , at] = subs.shift();
    speak(id, w, slot, at);
    showSub(w, t);
    $('sub').style.opacity = MUTE.has(id) ? 0 : 1;
    subT = s + 0.3;
    talkNow(w, s, id);
  }
  if (hintT > 0 && (hintT -= dt) <= 0.4) {
    $('hint').style.opacity = 0;
    if (hintT <= 0) $('hint').classList.remove('on');
  }
  const ho = story.hold || 0;
  $('hold').hidden = ho <= 1;
  fill('hold', Math.round(min(100, ho)));
  put($('hold').firstChild, story.holdName || 'Genzo’s hold on Hana');
  fill('nose', Math.round(D.nose));
  $('nose').classList.toggle('low', D.nose < 20);
  $('nose').classList.toggle('rest', D.nose < 84 && D.nose > noseWas && !story.cine);
  noseWas = D.nose;
  $('lives').hidden = !(story.acts.pr.on || story.showLives);
  if (story.lives !== shown.lives) {
    shown.lives = story.lives;
    for (let i = 0; i < 3; i++) $('lives').children[i].style.opacity = i < story.lives ? 1 : 0.18;
  }
  if (puzzle?.show) {
    const s = puzzle.show(),
      key = s.length + ':' + story.acts.wheels.map((w) => w.k) + puzzle.sel();
    if (key !== dialKey) {
      dialKey = key;
      [...document.querySelectorAll('#dials .now')].forEach((e, i) => {
        e.replaceChildren(s[i]);
        e.classList.toggle('sel', i === puzzle.sel());
      });
    }
  }
  {
    const bar = $('voicebar'),
      most = story.barkMax || 3;
    while (bar.children.length < most) bar.append(document.createElement('i'));
    const key = most + ':' + Math.round(D.voice * 50);
    if (key !== shown.voice) {
      shown.voice = key;
      [...bar.children].forEach((e, i) => {
        e.hidden = i >= most;
        e.style.setProperty('--v', clamp(D.voice - i));
      });
    }
    $('howl').hidden = story.howlK == null;
    if (story.howlK != null) fill('howl', Math.round(story.howlK * 100));
  }
  {
    const cp = story.checkpoint;
    if (cp !== clockC) {
      clockC = cp;
      clockT0 = T;
    }
    const mins = (s) => {
        const m = /(\d+):(\d+) (am|pm)/.exec(s || '');
        return m ? (m[1] % 12) * 60 + +m[2] + (m[3] === 'pm' ? 720 : 0) : 0;
      },
      base = mins(CLOCK[cp]),
      v = (base + min(CAPM[cp] ?? 9, ((T - clockT0) / 20) | 0)) % 1440,
      ahead = clockV < 0 ? 0 : (v - clockV + 1440) % 1440;
    if (clockV < 0) clockV = v;
    else if (ahead > 0 && ahead < 720 && T > clockN) {
      clockV = (clockV + 1) % 1440;
      clockN = T + 0.11;
    }
    const w = clockV,
      hh = Math.floor(w / 60) % 12 || 12,
      txt = story.clock || `${hh}:${String(w % 60).padStart(2, '0')} ${w < 720 ? 'am' : 'pm'}`;
    put($('clock'), txt);
    // the small hours turn the clock gold, and the last ones before 5:50 red
    const late = w >= 261 && w < 350 ? 'witch' : w >= 180 && w < 261 ? 'late' : '';
    if (late !== shown.clock) $('clock').className = shown.clock = late;
  }
  fade = fade < fadeTo ? min(fadeTo, fade + dt * 1.6) : max(fadeTo, fade - dt * 1.6);
  const g = G.grade;
  g.rush.value.z *= Math.exp(-dt * 14); // a scene sets it again every frame
  g.fade.value = hold > 0 ? fade * smooth(0.12, 0, holdD - hold) : black > 0 && scare <= 0 ? 0 : fade;
  g.t.value = calm ? 0 : T;
  g.smell.value = D.smell;
  g.lift.value = mode === 'play' && scare <= 0 ? VI.lift : 0;
  g.fear.value = calm ? 0 : max(fear * 0.8, wind * 0.35);
  pU.uDog.value = max(VI.k, g.lift.value * 0.7);
  pU.uT.value = T;
  pU.uSmell.value = max(D.smell, VI.scent);
  pU.uPx.value = R.domElement.height / (2 * Math.tan((cam.fov * PI) / 360));
}
function title() {
  mode = 'title';
  hana.root.visible = true;
  layHana(false);
  Object.assign(D, { x: -2.75, z: -2.78, a: PI / 2 + 0.12 });
  story.power = true;
  Object.assign(HL, { x: -0.5, y: 1.75, z: -2.75, I: 0.9, c: 0xb8ccff }); // enough to see who is standing there
  fadeTo = 1;
}
await tick(78);
title();
for (let i = 0; i < 40; i++) update(0.05);
await tick(82, 'Preparing the dark');
const BT = makeBatcher(Object.values(roots), G.floors);
await BT.build(scene, () => tick(82, 'Preparing the dark'));
BT.shadows(R);
G.placed = BT.sync;
// compile shaders in the background so the page stays responsive
world('house');
for (const k in roots) roots[k].visible = true;
groom.root.visible = true;
story.folk.forEach((p) => (p.root.visible = true));
R.setRenderTarget(G.mrt);
const wait = R.compileAsync(scene, cam);
R.setRenderTarget(null);
{
  let v = 82,
    done = false;
  wait
    .catch(() => {})
    .then(() => {
      done = true;
    });
  while (!done) {
    v += (90 - v) * 0.04; // slower and slower, but never standing still
    window.__progress(v, 'Preparing the dark');
    await new Promise((r) => setTimeout(r, 120));
  }
}
// then every picture and every shape goes to the graphics card now, a little at a time, so that nothing has to wait for it later
{
  const seen = new Set(),
    all = [];
  scene.traverse((o) => {
    for (const m of o.material ? [o.material].flat() : [])
      for (const t of Object.values(m))
        if (t?.isTexture && t.image && !seen.has(t)) (seen.add(t), all.push(t));
  });
  let t0 = performance.now();
  for (const [i, t] of all.entries()) {
    R.initTexture(t);
    if (performance.now() - t0 > 14) {
      await tick(90 + (i / all.length) * 4, 'Almost ready');
      t0 = performance.now();
    }
  }
}
groom.root.visible = false;
{
  const hidden = [],
    culled = [],
    show = (o) =>
      o.traverse((c) => {
        if (c.isLight) return;
        if (!c.visible) (hidden.push(c), (c.visible = true));
        if (c.frustumCulled) (culled.push(c), (c.frustumCulled = false));
      }),
    back = () => {
      hidden.splice(0).forEach((c) => (c.visible = false));
      culled.splice(0).forEach((c) => (c.frustumCulled = true));
    },
    places = Object.values(roots);
  G.small(true);
  let i = 0,
    slow = false;
  for (const [w, p, l] of [
    ['house', [2, 1, 0], [8, 1, 0]],
    ['street', [X0 + 3, 1.3, -6], [X0 - 2, 1.4, 4]],
    ['up', [-97, 1, 0], [-104, 1, 0]],
    ['maze', [302, 1, 0], [312, 1, 0]],
    ['woods', [1000, 1.2, -10], [1000, 1, -20]],
    ['rite', [1400, 1.2, 8], [1400, 1, 0]],
  ]) {
    await tick(94 + i, 'Almost ready');
    world(w);
    cam.position.set(...p);
    cam.lookAt(...l);
    lights(0.01);
    G.fresh = true;
    const t1 = performance.now();
    G.render(0.016);
    // everything there is in this place, once, seen or not; a machine that is slow at this gets it when it needs it
    if (slow) continue;
    const t = performance.now();
    if ((slow = t - t1 > 4000)) continue;
    show(roots[w]);
    if (!i++) scene.children.forEach((o) => places.includes(o) || show(o)); // what belongs to no place: people, props
    G.send();
    back();
    slow = performance.now() - t > 900;
  }
  G.small(false);
}
story.folk.forEach((p) => (p.root.visible = false));
title();
world('house');
update(0.02);
G.render(0.016);
await tick(100);
window.__ready = true;
$('wait').hidden = true;
$('play').hidden = false;
$('play').onclick = () => begin(0);
{
  const s = store.get();
  if (Number.isInteger(s.cp) && s.cp > 0 && CLOCK[s.cp]) {
    $('cont').hidden = false;
    $('cont').onclick = () => begin(s.cp);
  }
  // chapters are for somebody who has been here before
  $('chbtn').hidden = !(s.cp > 0 || s.done);
  $('chbtn').onclick = () => {
    $('chs').hidden = !$('chs').hidden;
    $('chbtn').setAttribute('aria-expanded', !$('chs').hidden);
  };
  if (!$('cont').hidden) $('play').className = '';
  $('setbtn').hidden = false;
  [...$('chs').children].forEach((b, i) => {
    b.onclick = () => begin([0, 5, 11, 16][i]);
  });
}
function draw(dt) {
  VI.before();
  G.render(dt);
  VI.after();
}
let last = performance.now(),
  idle = 0,
  sm = 1 / 60;
(function loop(n) {
  requestAnimationFrame(loop);
  const raw = max(0, (n - last) / 1000 || 0);
  last = n;
  sm = raw > 0.12 ? 1 / 60 : mix(sm, raw, 0.25);
  if (!paused && !window.__hold) update(clamp(sm, 0, 0.06));
  // behind the menu the picture stands still: a few times a second is enough
  if (!window.__hold && (!paused || ++idle % 6 === 0)) draw(min(raw, 0.2));
})(last);
// used for testing
window.game = {
  BT,
  vox,
  R,
  route,
  solids,
  walls,
  nodes,
  story,
  X,
  sl: story.acts.sl,
  CAM,
  begin,
  world,
  snd,
  cam,
  scene,
  dog,
  hana,
  groom,
  THREE,
  D,
  C,
  K,
  update,
  render: () => draw(0.016),
  see: (v) => VI.set(v),
  bark,
  act,
  smellOn,
  opts,
  get s() {
    return { mode, fade, dark, reading, puzzle: !!puzzle, scare, black, hold };
  },
};
