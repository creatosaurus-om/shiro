// All sound. Real recordings (site/snd, described in index.json), layered and slightly different every time.
// Scenes only say what happens (snd.heavy, snd.creak, snd.hit ...); this file decides which recording that is, on which floor,
// in which room, how far away and behind which wall. Synthesis is kept for what a microphone cannot give: sub drops,
// a ringing ear, telephone tones. Nothing here may ever throw: without audio every call simply does nothing.
import { PATH, RX } from './rite/place.js';

const rnd = Math.random, // kept: the test bot replaces Math.random
  { min, max, abs, sin, PI, hypot, exp } = Math,
  clamp = (v, a = 0, b = 1) => min(b, max(a, v)),
  ramp = (a, b, v) => clamp((v - a) / (b - a)),
  pick = (a) => a[(rnd() * a.length) | 0],
  vary = (k) => 1 + (rnd() * 2 - 1) * k,
  fin = (v, d = 0) => (Number.isFinite(v) ? v : d);

let A = null, // the audio context
  live = true, // false while a test renders into an OfflineAudioContext
  muted = false,
  IDX = null,
  noiseB,
  L = null, // what main.js lends: { X, st, cam, mode }
  bus = {},
  wd = {}, // the room we are in
  ticked = 0;

/* ---------- the recordings ---------- */
const buf = {}, // name > AudioBuffer
  busy = {}, // name > promise
  lastV = {}, // the variant that was used last
  queue = [];
let running = 0;
const inBundle = () => typeof window !== 'undefined' && window.SND && Object.keys(window.SND).length > 0;
const indexed = (async () => {
  try {
    if (window.SNDX && Object.keys(window.SNDX).length) return window.SNDX;
    return await (await fetch('snd/index.json')).json();
  } catch {
    return {};
  }
})().then((j) => (IDX = j || {}));
// a recording that nobody described yet still plays: name.mp3 is simply called 'name'
const info = (n) =>
  (IDX && Object.hasOwn(IDX, n) && IDX[n]) ||
  (inBundle() && window.SND[n] ? { gain: 0.6, files: [n] } : null);
async function bytes(f) {
  if (!inBundle()) return (await fetch('snd/' + f + '.mp3')).arrayBuffer();
  const s = atob(window.SND[f]),
    b = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i);
  return b.buffer;
}
const decode = async (f) => {
  try {
    const d = await bytes(f);
    buf[f] = await new Promise((ok, no) => A.decodeAudioData(d, ok, no)?.catch?.(no));
  } catch {
    buf[f] = null; // missing or broken: stay silent
  }
};
// decoding happens beside the page's own thread; a few at a time, so that what is needed now can jump the queue
function pump() {
  while (running < 4 && queue.length) {
    const q = queue.shift();
    running++;
    decode(q.f).then(() => {
      running--;
      q.ok();
      pump();
    });
  }
}
function need(f, now) {
  if (busy[f]) {
    const i = now ? queue.findIndex((q) => q.f === f) : -1;
    if (i > 0) queue.unshift(...queue.splice(i, 1));
    return busy[f];
  }
  busy[f] = new Promise((ok) => queue[now ? 'unshift' : 'push']({ f, ok }));
  pump();
  return busy[f];
}
// what the first minutes need comes first
const FIRST =
  'rain_roof room drone_low rain_out crickets wind_low claw_wood step_wetstone latch sniff bark growl sting hit_sub heart breath_sewn breath floor_creak boot_wood phone_static cat_scream hum_mouth drone_train slam scream glass boot_tatami'.split(
    ' ',
  );
async function loadAll() {
  await indexed;
  const names = [...new Set([...FIRST, ...Object.keys(IDX)])];
  return Promise.all(names.flatMap((n) => (IDX[n]?.files || []).map((f) => need(f))));
}

/* ---------- the desk ---------- */
const G = (v, to) => {
  const g = A.createGain();
  g.gain.value = v;
  if (to) g.connect(to);
  return g;
};
const F = (type, f, q, to) => {
  const b = A.createBiquadFilter();
  b.type = type;
  b.frequency.value = f;
  b.Q.value = q;
  if (to) b.connect(to);
  return b;
};
const shaper = (fn, over, to) => {
  const w = A.createWaveShaper(),
    c = new Float32Array(2049);
  for (let i = 0; i < 2049; i++) c[i] = fn(i / 1024 - 1);
  w.curve = c;
  w.oversample = over;
  w.connect(to);
  return w;
};
// rooms: echo length, how fast the echo goes dull, first echoes, wet level
const ROOMS = {
  room: { t: 0.42, lp: 3200, pre: 0.004, e: [7, 0.03], wet: 0.5 }, // small, cloth and mud walls
  shop: { t: 0.55, lp: 5200, pre: 0.006, e: [8, 0.035], wet: 0.5 },
  hall: { t: 1.0, lp: 3000, pre: 0.008, e: [9, 0.05], wet: 0.7 },
  corridor: { t: 1.9, lp: 2600, pre: 0.012, e: [14, 0.16], wet: 0.9 }, // it answers
  stair: { t: 1.3, lp: 3800, pre: 0.006, e: [12, 0.07], wet: 0.85 },
  lab: { t: 1.5, lp: 1900, pre: 0.01, e: [10, 0.12], wet: 0.8 },
  cupboard: { t: 0.11, lp: 1500, pre: 0.001, e: [5, 0.008], wet: 0.9 }, // wood right at your ears
  street: { t: 0.8, lp: 2400, pre: 0.03, e: [4, 0.14], wet: 0.28 },
  yard: { t: 0.7, lp: 2200, pre: 0.02, e: [4, 0.09], wet: 0.25 },
  forest: { t: 2.2, lp: 1500, pre: 0.045, e: [9, 0.3], wet: 0.4, slow: 1 }, // trunks give it back late
  clearing: { t: 3.0, lp: 1300, pre: 0.07, e: [6, 0.34], wet: 0.5, slow: 1 },
};
const irs = {};
function impulse(name) {
  if (irs[name]) return irs[name];
  const r = ROOMS[name],
    R = A.sampleRate,
    n = Math.ceil((r.pre + r.t * 1.15) * R),
    b = A.createBuffer(2, n, R),
    p = (r.pre * R) | 0;
  for (let c = 0; c < 2; c++) {
    const d = b.getChannelData(c);
    let y = 0,
      z = 0;
    for (let i = p; i < n; i++) {
      const s = (i - p) / R,
        k = 1 - exp((-2 * PI * r.lp * exp((-1.6 * s) / r.t)) / R), // the tail grows duller as it dies
        a = exp((-6.9 * s) / r.t) * (r.slow ? min(1, s / 0.12 + 0.12) : 1);
      y += k * ((rnd() * 2 - 1) * a - y);
      z += k * (y - z);
      d[i] = z * 2;
    }
    let pk = 0;
    for (let i = p; i < n; i++) pk = max(pk, abs(d[i]));
    for (let j = 0; j < r.e[0]; j++) {
      const at = (p + (rnd() * 0.75 + 0.25 * (j / r.e[0])) * r.e[1] * R) | 0,
        a = pk * (1.9 - (1.3 * j) / r.e[0]) * (rnd() < 0.5 ? -1 : 1) * (0.6 + rnd() * 0.4);
      for (let q = 0; q < 14 && at + q < n; q++) d[at + q] += a * exp(-q / 4) * 0.5;
    }
  }
  return (irs[name] = b);
}
const V = { slot: 0, s: [], name: '' };
function place(name) {
  if (V.name === name || !ROOMS[name]) return;
  V.name = name;
  const t = A.currentTime,
    s = V.s[(V.slot ^= 1)];
  s.c.buffer = impulse(name);
  s.o.gain.cancelScheduledValues(t);
  s.o.gain.setTargetAtTime(ROOMS[name].wet, t, 0.02);
  s.i.gain.setTargetAtTime(1, t, 0.1);
  V.s[V.slot ^ 1].i.gain.setTargetAtTime(0, t, 0.1); // the old room rings out by itself
}
function desk() {
  // out: volume switch > the ceiling. The ceiling is a curve, not a compressor: it cannot pump
  const knee = 0.72,
    top = 0.97;
  const ceil = shaper(
    (x) => {
      const v = abs(x) * 4,
        y = v < knee ? v : knee + (top - knee) * Math.tanh((v - knee) / (top - knee));
      return Math.sign(x) * y;
    },
    '2x',
    A.destination,
  );
  bus.master = G(muted ? 0 : 1, G(0.25, ceil));
  snd.master = bus.master;
  bus.dull = F('lowpass', 20000, 0.5, F('highpass', 30, 0.6, bus.master)); // the pause menu
  bus.gate = G(1, bus.dull); // shut for a tenth of a second right before a hit, see gasp()
  // only loud events go through the compressor, so the rain never dips under a hit by accident
  const mk = G(0.8, bus.gate),
    c = A.createDynamicsCompressor();
  c.threshold.value = -10;
  c.knee.value = 8;
  c.ratio.value = 5;
  c.attack.value = 0.002;
  c.release.value = 0.16;
  c.connect(mk);
  bus.sum = c;
  bus.sfx = G(1, c);
  bus.warm = shaper((x) => Math.tanh(x * 2.6) * 0.62, '2x', c); // low hits get overtones: a laptop can hear them too
  bus.warm.channelCount = 2;
  bus.self = G(1, bus.gate); // inside his own head: heart, panting
  bus.speech = G(1.15, bus.dull);
  bus.music = G(1, bus.dull);
  bus.score = G(1, bus.gate); // score.js; it cuts itself
  // ambience: everything here can be taken away in one move
  bus.hush = G(1, bus.dull);
  bus.near = G(1, bus.hush);
  bus.wall = F('lowpass', 18000, 0.4, bus.near); // inside a cupboard the world is behind wood
  bus.beds = G(1, bus.wall);
  bus.dread = G(1, bus.hush);
  bus.rev = G(1);
  bus.tail = G(1, bus.gate); // brace() takes the echoes away as well
  for (let i = 0; i < 2; i++) {
    const v = A.createConvolver(),
      o = G(0.5, bus.tail),
      n = G(0, v);
    v.connect(o);
    bus.rev.connect(n);
    V.s.push({ c: v, o, i: n });
  }
  V.slot = 0;
  V.name = '';
  bus.speech.connect(G(0.16, bus.rev));
  // a telephone line: narrow, hard, a little broken
  const e = shaper((x) => Math.tanh(x * 3) * 0.5, 'none', G(1, bus.sfx)),
    lo = F('lowpass', 3100, 0.9, e);
  bus.phone = F('highpass', 420, 0.9, F('peaking', 1500, 1, lo));
  noiseB = A.createBuffer(1, A.sampleRate * 2, A.sampleRate);
  const d = noiseB.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = rnd() * 2 - 1;
}

/* ---------- playing one recording ---------- */
let voices = 0;
const ringing = new Set(); // everything of the scene that still sounds, so that brace() can take it away
const lastT = {};
// how many of one recording may sound together (6 if not named): the oldest makes room
const MANY = {},
  same = {}; // name|bus > what sounds of it, oldest first
'sting hit_throat hit_sub strings_creep swell cat_scream burn_scream breath_sewn child_hum owl phone_ring phone_static power'
  .split(' ')
  .forEach((n) => (MANY[n] = 1));
'scream groan growl hum_mouth whimper whine dog_fight slam slide_open creak_door metal_groan thunder child_laugh whisper stone_grind bell_rin'
  .split(' ')
  .forEach((n) => (MANY[n] = 2));
// false when the same thing was asked for a moment ago
const gap = (k, s) => {
  if (!A) return false;
  const t = A.currentTime;
  if (t < (lastT[k] ?? -1)) return false;
  lastT[k] = t + s;
  return true;
};
const NONE = { stop() {}, set() {}, dead: true };
let cuts = 0, // brace() and clear() count: a recording that was still being decoded then is not played any more
  dimming = null, // the timer and the listener of a live context, so that a new one does not leave the old running
  onHidden = null;
/* o: g gain, x left/right, r pitch, w after how many seconds, off start in the recording, d length, lp/hp filters,
   v reverb share, on bus, fade in, out fade at the end, him: from Genzo's place (walls count), b: which variant */
function play(name, o = {}) {
  if (!A || !IDX) return NONE;
  const q = info(name);
  if (!q || !q.files?.length || voices > 56) return NONE;
  const n = q.files.length;
  let i = o.b ?? (rnd() * n) | 0;
  if (o.b === undefined && n > 1 && i === lastV[name]) i = (i + 1 + ((rnd() * (n - 1)) | 0)) % n;
  i %= n;
  lastV[name] = i;
  const f = q.files[i],
    t = A.currentTime + max(0, fin(o.w));
  if (buf[f] === null) return NONE;
  // a recording that starts with a breath of air before the blow: a hit has to be there at once
  if (q.head?.[i] && o.off === undefined) o = { ...o, off: q.head[i], fade: o.fade || 0.004 };
  if (!buf[f]) {
    if (o.loop) {
      need(f, true);
      return NONE;
    }
    // not decoded yet: it may come a little late, but never much too late
    const h = { stop: () => (h.dead = true), set() {} };
    const at = cuts;
    need(f, true).then(() => {
      if (at === cuts && !h.dead && buf[f] && A && A.currentTime < t + 0.22) Object.assign(h, sound(buf[f], q, o, A.currentTime, name));
    });
    return h;
  }
  return sound(buf[f], q, o, t, name);
}
function sound(b, q, o, t, name) {
  const s = A.createBufferSource(),
    him = o.him ? N.occ : 0,
    g = A.createGain(),
    p = A.createStereoPanner(),
    lp = min(o.lp || 20000, 20000 * (1 - him) ** 3 + 650 * him ** 0.5 + 200),
    v = (q.gain ?? 0.6) * fin(o.g ?? 1) * (1 - him * 0.35) * (o.flat ? 1 : vary(0.1)),
    r = fin(o.r ?? 1, 1) * (o.flat ? 1 : vary(o.dr ?? 0.045)),
    off = min(o.off || 0, b.duration * 0.9),
    d = o.loop ? 1e9 : min(o.d || 1e9, (b.duration - off) / r),
    a = o.fade || (o.off ? 0.012 : 0.001),
    z = min(o.out ?? (o.d ? 0.12 : 0.02), d * 0.6);
  s.buffer = b;
  s.playbackRate.value = r;
  if (o.loop) {
    s.loop = true;
    s.loopStart = q.loopStart ?? 0;
    s.loopEnd = q.loopEnd ?? b.duration;
  }
  let node = s,
    lpf = null;
  if (lp < 16000 || o.track) node = node.connect((lpf = F('lowpass', lp, 0.5)));
  if (o.hp) node = node.connect(F('highpass', o.hp, 0.6));
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(v, t + a);
  if (!o.loop) {
    g.gain.setValueAtTime(v, max(t + a, t + d - z));
    g.gain.linearRampToValueAtTime(0, t + d);
  }
  p.pan.value = clamp(fin(o.x), -1, 1);
  node.connect(g).connect(p);
  p.connect(bus[o.on] || bus.sfx);
  const wet = o.v ?? 0.3 + him * 0.25;
  if (wet > 0) p.connect(G(wet, bus.rev));
  s.start(t, off);
  if (!o.loop) s.stop(t + d + 0.03);
  voices++;
  const h = { t, g, p, s, lpf, v };
  if (!o.loop && (!o.on || o.on === 'sfx' || o.on === 'warm')) ringing.add(h);
  // the score counts its own bars, and other loops end where they began
  const kin = o.on !== 'score' && (!o.loop || o.on === 'phone') && (same[name + '|' + o.on] ||= []);
  if (kin) {
    kin.push(h);
    while (kin.length > (MANY[name] || 6)) kin.shift().stop(0.2);
  }
  s.onended = () => {
    voices--;
    if (kin && kin.includes(h)) kin.splice(kin.indexOf(h), 1);
    h.dead = true;
    ringing.delete(h);
    p.disconnect();
  };
  h.stop = (sec = 0.08) => {
    if (h.dead) return;
    const n = A.currentTime;
    g.gain.cancelScheduledValues(n);
    g.gain.setTargetAtTime(0, n, sec / 3);
    try {
      s.stop(n + sec * 1.6);
    } catch {}
  };
  // follows something that moves
  h.set = (k, x, cut) => {
    if (h.dead) return;
    const n = A.currentTime;
    if (k !== undefined) g.gain.setTargetAtTime(v * k, n, 0.09);
    if (x !== undefined) p.pan.setTargetAtTime(clamp(x, -1, 1), n, 0.09);
    if (cut !== undefined) lpf?.frequency.setTargetAtTime(cut, n, 0.12);
  };
  return h;
}

/* ---------- what a microphone cannot give ---------- */
function env(g, t, a, p, d) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(max(p, 0.0002), t + a);
  g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
}
const out = (x, on, wet) => {
  const p = A.createStereoPanner();
  p.pan.value = clamp(fin(x), -1, 1);
  p.connect(bus[on] || bus.sfx);
  if (wet) p.connect(G(wet, bus.rev));
  return p;
};
function tone(type, f0, f1, t, a, p, d, x, on, wet = 0) {
  const o = A.createOscillator(),
    g = A.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  o.frequency.exponentialRampToValueAtTime(f1, t + a + d);
  env(g, t, a, p, d);
  o.connect(g).connect(out(x, on, wet));
  o.start(t);
  o.stop(t + a + d + 0.05);
  return o;
}
function nz(f, q, type, t, a, p, d, x, on, wet = 0) {
  const s = A.createBufferSource(),
    b = F(type, f, q),
    g = A.createGain();
  s.buffer = noiseB;
  s.loop = true;
  env(g, t, a, p, d);
  s.connect(b)
    .connect(g)
    .connect(out(x, on, wet));
  s.start(t, rnd());
  s.stop(t + a + d + 0.05);
  return b;
}
const sub = (g = 0.6, f = 78, d = 1.5, w = 0) =>
  tone('sine', f, 27, A.currentTime + w, 0.008, g, d, 0, 'warm');

// you see it, everything stops, even the echoes, and only then you hear it. Returns when the hit may land
// If the silence was already there (snd.brace, snd.hush), the hit lands on the very frame of the picture
function gasp(sec = 0.06) {
  if (A.currentTime < hushT && hushN > 0.9) return 0.002;
  const t = A.currentTime,
    g = bus.gate.gain;
  g.cancelScheduledValues(t);
  g.setTargetAtTime(0, t, 0.006);
  g.setValueAtTime(1, t + sec);
  return sec + 0.004;
}

/* ---------- floors ---------- */
const pathD = (x, z) => {
  let d = 99;
  for (let i = 1; i < PATH.length; i++) {
    const [a, b] = PATH[i - 1],
      X = PATH[i][0] - a,
      Z = PATH[i][1] - b,
      k = clamp(((x - a) * X + (z - b) * Z) / (X * X + Z * Z));
    d = min(d, hypot(x - a - X * k, z - b - Z * k));
  }
  return d;
};
// soft: rugs and mud floor, wood, stone: dry slabs, wet: wet stone, gravel, leaves, stair
function floorAt(x, z, w = wd.w) {
  if (w === 'house') {
    if (z > 4.7) return 'gravel';
    if (x > 7) return 'stair';
    if (z > 0.7) return x > 1.5 ? 'stone' : 'soft';
    if (z > -1) return 'wood';
    return x > 3 ? 'wood' : 'soft';
  }
  if (w === 'up') {
    const u = x + 100;
    if (u < -7) return 'stair';
    if (z > -0.8 && z < 1.1) return 'wood';
    if (z <= -0.8) return u > 3 ? 'stone' : 'soft';
    return u > -1.5 ? 'soft' : 'wood';
  }
  if (w === 'maze') return x > 695 && x < 730 ? 'soft' : 'wood';
  if (w === 'street') return x - 100 > 6.4 ? 'stone' : 'wet';
  if (w === 'rite') {
    const X = x - RX;
    return hypot(X, z) < 4.4 ? 'wet' : pathD(X, z) < 1.15 ? 'gravel' : 'leaves';
  }
  return 'leaves';
}
const PAW = {
  wood: [['claw_wood', 1, 1]],
  stair: [
    ['claw_wood', 1.1, 0.92],
    ['claw_tatami', 0.5, 0.8],
  ],
  soft: [['claw_tatami', 1, 1.05]],
  stone: [
    ['claw_wood', 0.6, 0.86],
    ['claw_tatami', 0.5, 1.2],
  ],
  wet: [
    ['step_wetstone', 0.62, 1.35],
    ['claw_wood', 0.3, 0.84],
  ],
  gravel: [['step_gravel', 0.6, 1.3]],
  leaves: [['step_leaves', 0.62, 1.35]],
};
// Hana: bare feet inside, shoes outside
const HER = {
  wood: [['boot_tatami', 0.3, 1.45]],
  stair: [['boot_stair', 0.28, 1.25]],
  soft: [
    ['boot_tatami', 0.2, 1.6],
    ['claw_tatami', 0.35, 0.7],
  ],
  stone: [['boot_tatami', 0.22, 1.7]],
  wet: [['step_wetstone', 1.5, 0.95]],
  gravel: [['step_gravel', 1.5, 0.95]],
  leaves: [['step_leaves', 1.5, 0.95]],
};
const BOOT = {
  wood: [['boot_wood', 1, 0.94]],
  stair: [['boot_stair', 1.05, 0.92]],
  soft: [['boot_tatami', 1.1, 0.92]],
  stone: [
    ['boot_wood', 0.85, 1.08],
    ['step_wetstone', 0.9, 0.75],
  ],
  wet: [
    ['boot_gravel', 0.65, 0.78],
    ['step_wetstone', 1.9, 0.72],
  ],
  gravel: [['boot_gravel', 1.1, 0.9]],
  leaves: [['boot_leaves', 1.05, 0.95]],
};
const RUN = { wood: [['boot_run', 1, 0.97]], stair: [['boot_run', 1, 0.92]] }; // he runs: every step hits
const tread = (set, floor, g, x, o = {}) => {
  for (const [n, k, r] of set[floor] || set.wood) play(n, { g: g * k, x, r, dr: 0.07, ...o });
};

/* ---------- ambience beds ---------- */
const beds = {}; // name > { g node, want, own (asked for by a scene), src }
const LOW = /^drone/;
function bedGo(n, v, sec) {
  let b = beds[n];
  if (!b) {
    if (v < 0.002) return;
    b = beds[n] = { v: 0, idle: 0, src: null, g: G(0, LOW.test(n) ? bus.dread : bus.beds) };
  }
  if (v > 0.002 && !b.src) {
    const q = info(n);
    if (!q) return;
    if (!buf[q.files[0]]) {
      need(q.files[0], true);
      return;
    }
    // two copies, never in step, one on each side: the loop cannot be heard and the place becomes wide
    b.src = [-1, 1].map((s) => {
      const c = A.createBufferSource(),
        p = A.createStereoPanner(),
        B = buf[q.files[0]];
      c.buffer = B;
      c.loop = true;
      c.loopStart = q.loopStart ?? 0;
      c.loopEnd = q.loopEnd ?? B.duration;
      c.playbackRate.value = n.startsWith('score_') ? (s < 0 ? 1 : 0.996) : s < 0 ? 0.985 : 0.91; // tuned things stay in tune
      p.pan.value = s * (LOW.test(n) ? 0.25 : 0.7);
      c.connect(p).connect(b.g);
      c.start(A.currentTime, c.loopStart + rnd() * (c.loopEnd - c.loopStart) * 0.98);
      return c;
    });
  }
  if (abs(v - b.v) > max(0.004, b.v * 0.03) || (!v && b.v)) {
    b.v = v;
    b.g.gain.setTargetAtTime(
      v * (info(n)?.gain ?? 0.4) * (LOW.test(n) ? 0.7 : 1.35),
      A.currentTime,
      max(0.03, sec / 3),
    );
  }
  if (!v && b.src) {
    if (!b.idle) b.idle = A.currentTime + sec * 2 + 1;
    else if (A.currentTime > b.idle) {
      b.src.forEach((c) => c.stop());
      b.src = null;
      b.idle = 0;
    }
  } else b.idle = 0;
}
// what a place sounds like when nothing happens. Rain is multiplied by how much it rains
const AIR = {
  house: { rain_roof: 1.15, room: 1, wind_howl: 0.3, drone_low: 0.2, score_monk: 0.07 },
  up: { rain_roof: 1.05, room: 0.6, wind_howl: 0.5, drone_low: 0.34 },
  street: { rain_out: 1.25, wind_low: 0.5, crickets: 0.45, drone_train: 0.2 },
  yard: { rain_out: 1.2, wind_low: 0.7, crickets: 0.3, drone_low: 0.25 },
  shop: { rain_roof: 0.8, room: 2.2 },
  maze: { room: 1.2, drone_train: 0.75, wind_howl: 0.35 },
  lab: { room: 1.1, drone_metal: 0.8, drone_low: 0.3 },
  woods: { night_forest: 0.95, wind_low: 0.3, wind_bamboo: 0.3, rain_out: 0.8, drone_low: 0.22 },
  grove: { night_forest: 0.4, wind_low: 0.35, wind_bamboo: 1.05, rain_out: 0.7, drone_low: 0.26 },
  rite: {
    night_forest: 0.75,
    wind_low: 0.35,
    wind_bamboo: 0.5,
    rain_out: 0.8,
    drone_metal: 0.5,
    drone_low: 0.18,
  },
  ash: { wind_low: 0.12 }, // the silence after him
  evening: { room: 0.8, crickets: 0.5, wind_low: 0.12 },
  morning: { morning: 1, wind_low: 0.1 }, // nothing hunts here any more
};
// small things that happen by themselves: name, times a minute, gain, low-pass, start, length
const LIFE = {
  house: [
    ['floor_creak', 2.2, 0.28, 1500],
    ['drip', 2.5, 0.5, 3500],
    ['metal_groan', 0.35, 0.16, 600],
    ['ghungroo', 0.12, 0.2, 2600],
  ],
  up: [
    ['floor_creak', 3.5, 0.34, 1800],
    ['drip', 3, 0.6, 4000],
    ['ghungroo', 0.18, 0.24, 3200],
  ],
  maze: [
    ['metal_groan', 1.2, 0.25, 700],
    ['floor_creak', 1.6, 0.3, 1200],
    ['drip', 1.5, 0.5, 3000],
  ],
  lab: [
    ['floor_creak', 3, 0.3, 1000],
    ['metal_groan', 1, 0.22, 600],
  ],
  street: [
    ['owl', 0.8, 0.5, 2500],
    ['drip', 5, 0.5, 5000],
  ],
  yard: [
    ['owl', 0.6, 0.5, 2500],
    ['bamboo_knock', 1.5, 0.3, 1800],
  ],
  woods: [
    ['drip', 2, 0.35, 4000],
    ['score_horn', 0.14, 0.09, 900],
  ],
  grove: [],
  rite: [
    ['owl', 0.4, 0.4, 2000],
    ['bamboo_knock', 1.2, 0.3, 1600],
    ['ghungroo', 0.2, 0.3, 3000],
    ['score_horn', 0.15, 0.1, 1000],
  ],
  shop: [],
  ash: [],
  evening: [],
  morning: [['drip', 4, 0.4, 6000]],
};
function where() {
  const q = { w: 'house', air: 'house', room: 'room' };
  if (!L) return q;
  const { X, st, cam } = L,
    D = X.D,
    x = fin(D.x),
    z = fin(D.z);
  q.w = X.worldName() || 'house';
  q.air = q.w;
  if (q.w === 'house') {
    if (z > 4.7) [q.air, q.room] = ['yard', 'yard'];
    else q.room = x > 7 ? 'stair' : z > -1 && z < 0.7 ? 'hall' : 'room';
  } else if (q.w === 'up') q.room = x < -107 ? 'stair' : z > -0.8 && z < 1.1 ? 'hall' : 'room';
  else if (q.w === 'maze') [q.air, q.room] = x > 695 && x < 730 ? ['lab', 'lab'] : ['maze', 'corridor'];
  else if (q.w === 'street') [q.air, q.room] = x > 106.4 ? ['shop', 'shop'] : ['street', 'street'];
  else if (q.w === 'woods') {
    q.room = 'forest';
    if (z > -34) q.air = 'grove';
  } else q.room = 'clearing';
  if (st.checkpoint === 20) q.air = st.air || 'morning';
  q.hid = !!st.hid;
  if (q.hid) q.room = 'cupboard';
  return q;
}
// left/right, loudness, dullness of something at x, z for the camera
function ear(o, ref = 2.6) {
  if (!L) return { x: 0, k: 1, lp: 20000, d: 0 };
  const c = L.cam,
    q = c.quaternion,
    dx = o.x - c.position.x,
    dz = o.z - c.position.z,
    d = hypot(dx, dz, (o.y ?? c.position.y) - c.position.y),
    rx = 1 - 2 * (q.y * q.y + q.z * q.z),
    rz = 2 * (q.x * q.z - q.w * q.y),
    fx = -2 * (q.x * q.z + q.w * q.y),
    fz = -(1 - 2 * (q.x * q.x + q.y * q.y)),
    h = max(hypot(dx, dz), 0.4),
    side = (dx * rx + dz * rz) / h,
    front = (dx * fx + dz * fz) / h;
  let wall = 0;
  try {
    wall = L.X.clear(o, L.X.D, 0) ? 0 : 1;
  } catch {}
  return {
    x: clamp(side * 0.92 * min(1, d / 0.8), -0.95, 0.95),
    k: (1 / (1 + (d / ref) ** 1.5)) * (wall ? 0.6 : 1),
    lp: max(350, (18000 / (1 + d * 0.16)) * (front < 0 ? 0.62 : 1) * (wall ? 0.09 : 1)),
    d,
  };
}

/* ---------- Genzo when he is near ---------- */
// k how near 0..1, x side, mad: hunting; occ: a wall between us; n, pace: asked for with snd.near
const N = {
  k: 0,
  x: 0,
  mad: 0,
  occ: 0,
  occT: 0,
  n: 0,
  nx: 0,
  pace: 0,
  stepT: 0,
  sayT: 0,
  br: null,
  drag: 0,
  at: 0,
};
function haunt(t, dt) {
  const mute = snd.hushed() > 0.9, // he holds his breath too
    k = mute ? 0 : max(N.k, N.n),
    x = N.n > N.k ? N.nx : N.x;
  // behind sewn lips he breathes through the nose; hunting, he pants
  const way = N.mad ? 'breath' : 'breath_sewn';
  if (N.br && N.br.way !== way) {
    N.br.stop(0.5);
    N.br = null;
  }
  if (k > 0.02 && !N.br) {
    if (N.sayT < t) N.sayT = t + 1 + rnd() * 2;
    const h = play(way, { loop: 1, g: 1, r: N.mad ? 1.1 : 0.94, v: 0.25, track: 1, flat: 1, lp: 900 });
    if (h.g) {
      h.g.gain.cancelScheduledValues(t);
      h.g.gain.setValueAtTime(0, t);
      h.way = way;
      N.br = h;
    }
  }
  if (N.br) {
    if (N.br.dead) N.br = null;
    else {
      N.br.set(k < 0.02 ? 0 : 0.12 + k ** 1.7 * 2.6, x, (500 + k * k * 6500) * (1 - N.occ * 0.82));
      N.br.s.playbackRate.setTargetAtTime(N.mad ? 1.12 : 0.96 - k * 0.06, t, 0.4);
      if (k < 0.02) {
        N.br.stop(mute ? 0.1 : 0.7);
        N.br = null;
      }
    }
  }
  if (k > 0.06 && t > N.sayT) {
    const o = { him: 1, x, v: 0.4, lp: 700 + k * k * 7000 };
    if (N.mad) {
      N.sayT = t + 2.6 + rnd() * 3;
      play(pick(['groan', 'breath_in', 'groan']), { ...o, g: 0.3 + k * 0.55, r: 0.82, d: 2.2, out: 0.9 });
    } else {
      N.sayT = t + 5.5 + rnd() * 5;
      if (k > 0.55 && rnd() < 0.5) sewn({ ...o, g: 0.4 + k * 0.8 });
      else play('hum_mouth', { ...o, g: 0.25 + k * 0.85, r: pick([0.75, 0.84, 0.84, 0.94]) });
    }
  }
  if (N.n > 0 && N.pace > 0 && t > N.stepT) {
    N.stepT = t + N.pace * vary(0.06);
    snd.heavy(N.nx, 0.3 + N.n);
  }
  if ((N.occT -= dt) < 0 && L) {
    N.occT = 0.17;
    const m = L.st.man,
      D = L.X.D;
    let wall = 0;
    try {
      wall = m && m.root.visible && hypot(m.x - D.x, m.z - D.z) < 40 && !L.X.clear(D, m, 0) ? 1 : 0;
    } catch {}
    N.occ += (max(wall, L.st.hid ? 0.55 : 0) - N.occ) * 0.45;
    if (N.occ < 0.02) N.occ = 0;
  }
}

// one long breath in and out through the nose, cut out of the loop
const sewn = (o) => play('breath_sewn', { r: 0.95, off: pick([0.6, 6.3]), d: 4.4, fade: 0.05, out: 0.6, ...o });

/* ---------- silence ---------- */
const held = () => !A || A.currentTime < braceT; // nothing may happen by itself now
let braceT = 0,
  hushT = 0, // until then nothing of the world is heard
  hushN = 0, // 0 .. 1 how silent
  hushR = 2.5,
  loud = 0,
  chaseK = 0,
  heartT = 0,
  heartB = 0,
  tkT = 0,
  roomT = 0,
  pant = null,
  loops = [];
const her = { x: 0, z: 0, d: 0 };
const later = (w, f) => (w > 0 ? jobs.push([A.currentTime + w, f]) : f());
const jobs = []; // run by tick, so they follow the clock of the sound itself

// a test starts again with a fresh context; the decoded recordings stay
function reset() {
  if (dimming) (clearInterval(dimming), (dimming = null));
  if (onHidden) (document.removeEventListener('visibilitychange', onHidden), (onHidden = null));
  A = null;
  bus = {};
  for (const o of [beds, irs, lastT, same]) for (const k in o) delete o[k];
  V.s = [];
  jobs.length = loops.length = 0;
  ringing.clear();
  snd.beat = 0;
  N.br = pant = null;
  hushT =
    braceT =
    tkT =
    heartT =
    heartB =
    roomT =
    N.sayT =
    N.stepT =
    N.at =
    N.k =
    N.n =
    snd.talk =
    snd.yT =
    voices =
      0;
  quietV = 1;
  snd.own = {};
}

export const snd = {
  // called from the first click; a test may hand in its own context
  start(ctx) {
    try {
      if (ctx) reset();
      if (A) {
        if (live && A.state !== 'running') A.resume?.().catch?.(() => {});
        return;
      }
      const C = window.AudioContext || window.webkitAudioContext;
      if (!ctx && !C) return;
      A = ctx || new C({ latencyHint: 'interactive' });
      live = !ctx;
      desk();
      place('room');
      snd.ready = loadAll();
      if (live) {
        ticked = performance.now();
        // menu open or game stopped: the world is heard through a wall
        if (dimming) clearInterval(dimming);
        dimming = setInterval(() => {
          if (!A || !bus.dull) return;
          const off = performance.now() - ticked > 450;
          if (off === !!bus.off) return;
          bus.off = off;
          bus.dull.frequency.setTargetAtTime(off ? 320 : 20000, A.currentTime, 0.12);
          snd.volume();
        }, 200);
        if (onHidden) document.removeEventListener('visibilitychange', onHidden);
        onHidden = () => {
          if (A) document.hidden ? A.suspend().catch(() => {}) : A.resume().catch(() => {});
        };
        document.addEventListener('visibilitychange', onHidden);
      }
    } catch {
      A = null;
    }
  },
  ready: Promise.resolve(),
  volume() {
    if (A) bus.master.gain.setTargetAtTime(muted ? 0 : bus.off ? 0.45 : 1, A.currentTime, 0.06);
  },
  link(o) {
    L = o;
  },
  // for voices and music: connect to snd.bus('speech' | 'music' | 'phone'); null until the first click
  ctx: () => A,
  bus: (n) => (A && bus[n]) || null,
  // somebody speaks for s seconds: the world makes room
  talking(s = 2) {
    if (A) snd.talk = A.currentTime + s;
  },
  mute(v) {
    muted = !!v;
    snd.volume();
  },
  /* ---------- new calls ---------- */
  // any recording by name, see play() above for the options
  play: (n, o) => play(n, o),
  // snd.bed('flies', 0.8, 2): this place now has flies. gain null gives the bed back to the automatic
  bed(name, gain = 1, fadeSec = 2) {
    const o = (snd.own ||= {});
    if (gain === null) delete o[name];
    else o[name] = [gain, fadeSec, L?.X.worldName(), L?.st.checkpoint];
  },
  // the world stops for s seconds. The most important tool in here: call it before the scare
  hush(s = 1.2, back = 2.5, k = 1) {
    if (!A) return;
    hushT = max(hushT, A.currentTime + s);
    hushN = k;
    hushR = back;
    quiet(0.05);
  },
  // the same, but nothing may ring on either: footsteps, echoes and music stop dead. s seconds before a scare.
  // What a scene plays after this call is heard, alone
  brace(s = 1, back = 4) {
    if (!A) return;
    cuts++;
    snd.hush(s + 0.1, back, 0.97); // a trace of the room stays: silence, not a broken loudspeaker
    const t = A.currentTime,
      e = bus.tail.gain;
    // a roar that was still on its way would come out in the middle of the silence
    for (let i = jobs.length; i--; ) if (jobs[i][2] && jobs[i][0] < t + s) jobs.splice(i, 1);
    braceT = t + s - 0.03;
    e.cancelScheduledValues(t);
    e.setTargetAtTime(0, t, 0.045);
    e.setValueAtTime(1, t + s);
    for (const h of ringing) h.stop(h.t > A.currentTime ? 0.001 : 0.09);
    ringing.clear();
    snd.cuts = (snd.cuts || 0) + 1;
  },
  // the next h.shot() ends in a scare: the last s seconds of it are silent. more: and so many seconds after it
  before(s = 1, more = 0) {
    snd.ahead = [s, more];
  },
  // in s seconds, by the clock of the sound
  after(s, f) {
    if (A && typeof f === 'function') s > 0 ? jobs.push([A.currentTime + s, f, 1]) : f();
  },
  // a scene is over (skipped, or begun again): nothing of it rings on, nothing of it is still to come
  clear() {
    if (!A) return;
    cuts++;
    const t = A.currentTime,
      e = bus.tail.gain;
    jobs.length = 0;
    for (const h of ringing) h.stop(0.25);
    ringing.clear();
    // the sounds that belong to a place (radio, fire, drip) go on: only what the skipped moment started ends
    if (pant) (pant.stop(0.1), (pant = null));
    if (N.br) (N.br.stop(0.1), (N.br = null));
    for (const k in same) {
      for (const h of same[k]) h.stop(0.1);
      same[k].length = 0;
    }
    hushT = min(hushT, t);
    braceT = 0;
    e.cancelScheduledValues(t);
    e.setTargetAtTime(1, t, 0.1);
    N.k = N.n = 0;
    snd.ahead = null;
  },
  // for score.js: how silent it has to be now, who is near
  hushed: () => (A && A.currentTime < hushT ? hushN : 0),
  him: () => N,
  spoken: () => !!A && snd.talk > A.currentTime,
  // voice.js: how much of the music has to go while somebody really speaks (0 to 1)
  duck(v) {
    snd.ducked = clamp(fin(v));
  },
  /* one built scare. o.in: seconds until it lands. A riser climbs, stops, then the last 0.9 s are silent.
     face: he is in your face. seen: a shape where nothing was. door, dark (the light fails), stab, stone (a statue wakes),
     drop (only the floor falls away), ear (ringing), whisper (at your ear) */
  hit(kind = 'seen', o = {}) {
    if (!A) return;
    const w = max(0, o.in || 0),
      g = o.g ?? 1,
      x = o.x || 0,
      P = (n, q) => play(n, q);
    if (w > 1.6 && o.rise !== false) {
      P('swell', {
        g: 0.75 * g,
        d: min(3.4, w - 0.9),
        off: max(0, 3.4 - (w - 0.9)),
        fade: 0.3,
        out: 0.03,
        flat: 1,
      });
    }
    if (w > 0.25 && !o.soft) later(max(0, w - 0.9), () => snd.brace(min(w, 0.9) + 0.3, 5));
    later(w, () => {
      if (kind === 'face') {
        snd.hush(2.4, 7);
        for (const h of ringing) h.stop(0.05); // this one alone
        const w = gasp();
        // two ways to die, so that nobody learns the sound: his throat, or the strings with his scream
        if ((snd.faces = !snd.faces)) P('hit_throat', { g: 1.05 * g, dr: 0.03, v: 0.3, w });
        else {
          P('sting', { g: g, dr: 0.04, v: 0.35, w });
          P('scream', { g: 0.8 * g, r: 0.86, off: 0.08, v: 0.35, w });
        }
        P('hit_sub', { g: 0.5 * g, on: 'warm', v: 0.15, w });
        P('stitches', { g: 0.75 * g, b: 2, off: 1.72, w: w + 0.1, v: 0.2 }); // the thread gives as the mouth opens
        P('knife_swing', { g: 0.7 * g, x: pick([-0.5, 0.5]), w });
        snd.hit('ear', { g: 0.7, in: 0.9, rise: false, soft: 1 });
      } else if (kind === 'seen') {
        snd.hush(1.6, 6, 0.92);
        P('hit_sub', { g: 0.5 * g, r: 0.8, on: 'warm', v: 0.5 });
        P('strings_creep', { g: 1.2 * g, off: 2.6, fade: 0.5, d: 3.2, out: 1.4, x: x * 0.4, v: 0.5 });
        P('breath_in', { g: 0.55 * g, x, r: 0.9, w: 0.12 });
      } else if (kind === 'door') {
        snd.hush(0.8, 3, 0.8);
        P('slam', { g: 1.05 * g, x, v: 0.6 });
        sub(0.4 * g, 70, 0.7, 0.09);
      } else if (kind === 'dark') {
        snd.hush(3, 9, 0.97);
        P('power', { g: 1.1 * g, x, v: 0.45, flat: 1 });
        P('hit_sub', { g: 0.35 * g, r: 0.7, on: 'warm', v: 0.6 });
      } else if (kind === 'stab') {
        P('stab', { g: 1.1 * g, x });
        P('flesh_wet', { g: 0.8 * g, x, w: 0.14, b: 2 });
        P('knife_draw', { g: 0.35 * g, x, off: 0.5, d: 0.5 });
        sub(0.35 * g, 90, 0.5);
      } else if (kind === 'stone') {
        P('stone_fire', { g: g, x, v: 0.45 });
        P('bell_temple', { g: 0.9 * g, x, w: 0.12, v: 0.7 });
        P('stone_grind', { g: 0.75 * g, x, w: 0.45, d: 3.2, out: 1, v: 0.5 });
        sub(0.45 * g, 60, 2.2, 0.1);
      } else if (kind === 'ear') {
        if (!o.soft) snd.hush(2.5, 5);
        for (const f of [5870, 5923])
          tone('sine', f, f, A.currentTime, 0.12, 0.012 * g, 3.4, f > 5900 ? 0.4 : -0.4, 'self');
      } else if (kind === 'whisper') {
        snd.hush(2, 4, 0.9);
        P('whisper', { g: 1.3 * g, x: x || pick([-0.9, 0.9]), d: 2.6, v: 0.08 });
        P('breath_out', { g: 0.5 * g, x: x || 0, w: 0.8, v: 0.05 });
      } else sub(0.8 * g, 82, 1.9);
    });
  },
  // a recording that comes from a spot in the world. o: x, z, y, gain, loop, and everything play() knows
  at(name, o = {}) {
    if (!A) return NONE;
    const e = ear(o, o.ref),
      h = play(name, {
        ...o,
        g: (o.gain ?? 1) * (o.loop ? 1 : e.k),
        x: e.x,
        lp: e.lp,
        track: o.loop,
        v: o.v ?? clamp(0.18 + e.d * 0.035, 0, 0.75),
      });
    if (o.loop && !h.dead) {
      h.at = { ...o };
      loops.push(h);
    }
    return h;
  },
  // he is close: breathing in the nose, and boots if pace (seconds per step) is given. near(0) ends it
  near(k = 0, x = 0, pace = 0) {
    N.n = clamp(fin(k));
    N.nx = fin(x);
    N.pace = pace;
  },
  /* ---------- every frame ---------- */
  tick(fear, outside, still = 0, rain = 1) {
    if (!A) return;
    ticked = live ? performance.now() : 0;
    const t = A.currentTime,
      dt = clamp(t - tkT, 0, 0.25);
    tkT = t;
    fear = clamp(fin(fear));
    still = clamp(fin(still));
    for (let i = jobs.length - 1; i >= 0; i--) if (t >= jobs[i]?.[0]) jobs.splice(i, 1)[0][1]();
    const mode = L?.mode() || 'play';
    if ((roomT -= dt) < 0) {
      roomT = 0.2;
      wd = where();
      place(wd.room);
      bus.wall.frequency.setTargetAtTime(wd.hid ? 620 : 18000, t, 0.12);
    }
    if (mode !== 'play') N.k = N.n = 0;
    haunt(t, dt);
    const close = max(N.k, N.n),
      hush = t < hushT ? hushN : 0;
    // the nearer he is, the less the world dares to say. Falls fast, comes back slowly
    const q = (1 - still * 0.93) * (1 - ramp(0.25, 0.95, close) * 0.8) * (1 - hush);
    quiet(q, hush);
    bus.speechK = snd.talk > t ? 0.55 : 1;
    // beds
    chaseK += ((N.mad && close > 0.2 ? 1 : 0) - chaseK) * min(1, dt * 1.5);
    const dread = 0.55 + fear * 1.7 + chaseK * 1.3,
      air =
        mode === 'title' ? { rain_roof: 0.9, drone_low: 0.25, score_monk: 0.55 } : AIR[wd.air] || AIR.house,
      own = snd.own || {};
    for (const n in { ...beds, ...air, ...own }) {
      let v = air[n] || 0,
        s = 2.4;
      if (/^rain/.test(n)) v *= rain;
      if (n === 'wind_bamboo' && wd.air === 'grove') v *= 0.8 + 0.35 * sin(t * 0.21) + 0.2 * sin(t * 0.57);
      if (n === 'crickets') v *= 1 - rain * 0.7;
      if (LOW.test(n)) v *= dread * (snd.scored ? 0.4 : 1);
      const o = own[n];
      if (o) {
        // a scene's own bed ends with the scene
        if (o[2] !== L?.X.worldName() || o[3] !== L?.st.checkpoint) delete own[n];
        else [v, s] = o;
      }
      bedGo(n, v * (LOW.test(n) ? 1 : bus.speechK), s);
    }
    // small life around you
    if (mode === 'play' && still < 0.3 && close < 0.2 && !hush)
      for (const [n, m, g, lp] of LIFE[wd.air] || [])
        if (rnd() < (dt * m) / 60)
          play(n, { g: g * (0.5 + rnd() * 0.6), x: rnd() * 1.8 - 0.9, lp, r: 0.92, dr: 0.12, v: 0.55 });
    if (wd.air === 'morning' && mode === 'play' && rnd() < dt * 0.06) snd.birds();
    if (mode === 'play' && rain > 0.5 && still < 0.5 && rnd() < dt / 55)
      play('thunder_far', {
        g: 0.35 + rnd() * 0.4,
        x: rnd() - 0.5,
        r: 0.85,
        dr: 0.12,
        lp: outside ? 4000 : 420,
        v: 0.3,
      });
    // his heart
    if (heartB) {
      if (t > heartB) {
        play('heart', { g: 0.75 * heartK(fear), r: 0.92, b: 1, d: 0.3, on: 'warm', v: 0 });
        heartB = 0;
      }
    } else if (fear > 0.34 && t > heartT && mode === 'play' && !snd.beat && hush < 0.9) {
      heartT = t + 1.12 - fear * 0.55;
      heartB = t + 0.2 - fear * 0.05;
      play('heart', { g: heartK(fear), b: 0, d: 0.3, on: 'warm', v: 0 });
    }
    // panting after a run; he holds his breath when he hides
    const D = L?.X.D,
      tired =
        D && mode === 'play' && !wd.hid && still < 0.4
          ? (ramp(45, 8, D.nose) * 0.9 + (D.v > 3 ? 0.25 : 0)) * (hush > 0.9 ? 0 : 1)
          : 0;
    if (tired > 0.05 && !pant) {
      const h = play('pant', { loop: 1, g: 1, v: 0.05, on: 'self', flat: 1, track: 1, lp: 5000 });
      if (h.g) {
        h.g.gain.cancelScheduledValues(t);
        h.g.gain.setValueAtTime(0, t);
        pant = h;
      }
    } else if (pant) {
      pant.set(tired);
      if (tired < 0.02) {
        pant.stop(0.6);
        pant = null;
      }
    }
    // Hana's feet
    const H = L?.st.H2;
    if (H?.root?.visible && mode === 'play') {
      const d = hypot(H.x - her.x, H.z - her.z);
      her.x = H.x;
      her.z = H.z;
      if (d < 0.6 && !H.lie) her.d += d;
      if (her.d > (H.v > 2.4 ? 0.95 : 0.6)) {
        her.d = 0;
        const e = ear(H);
        tread(HER, floorAt(H.x, H.z), e.k * (H.v > 2.4 ? 1.5 : 1), e.x, { lp: e.lp, v: 0.2 });
      }
    }
    loops = loops.filter((h) => {
      if (h.dead) return false;
      const e = ear(h.at, h.at.ref);
      h.set(e.k, e.x, e.lp);
      return true;
    });
  },
  // k how near he is (0 to 1), x left or right, mad when he is hunting. Breath, a hum behind sewn lips
  presence(k, x = 0, mad = 0) {
    N.k = clamp(fin(k));
    N.x = fin(x);
    N.mad = mad ? 1 : 0;
  },
  /* ---------- the road home ---------- */
  crickets() {}, // a bed now
  car() {
    if (!A) return null;
    const a = play('drone_train', { loop: 1, r: 1.55, track: 1, lp: 300, flat: 1, v: 0.15 }),
      b = play('rain_out', { loop: 1, r: 1.25, track: 1, lp: 600, hp: 500, flat: 1, v: 0.1 }); // tyres on a wet road
    for (const h of [a, b]) h.g?.gain.cancelScheduledValues(A.currentTime);
    a.g?.gain.setValueAtTime(0, A.currentTime);
    b.g?.gain.setValueAtTime(0, A.currentTime);
    return {
      set(d, x) {
        const k = 1 / (1 + d * d * 0.03);
        a.set(k * 4.5, x, 240 + k * 2200);
        b.set(k * k * 3.4, x, 500 + k * 7000);
      },
      stop() {
        a.stop(0.8);
        b.stop(0.8);
      },
    };
  },
  // walk(k): the dog on stairs. walk(k, x): somebody else's feet
  walk(k = 1, x) {
    if (!A) return;
    const D = L?.X.D;
    if (x === undefined) return tread(PAW, 'stair', k * vary(0.2), 0, { v: 0.3 });
    tread(HER, D ? floorAt(D.x, D.z) : 'wet', k * 0.8, x, { v: 0.25 });
  },
  step() {
    if (!A) return;
    const D = L?.X.D,
      f = D ? floorAt(D.x, D.z) : 'wood',
      v = clamp((D?.v || 1.5) / 3.6, 0.25, 1),
      g = (0.45 + v * 0.65) * (wd.hid ? 0.5 : 1) * (held() ? 0.4 : 1);
    // called for every bit of ground; a gallop is tik-tik .. tik-tik, not a machine gun
    if (!gap('step', v > 0.75 ? 0.25 : 0.14)) return;
    tread(PAW, f, g, -0.06, { v: 0.16 });
    // the other pair of paws
    tread(PAW, f, g * 0.65, 0.08, { w: 0.12 - v * 0.05 + rnd() * 0.015, v: 0.16 });
  },
  bell() {
    play('bell_small', { b: 1, g: 0.05, r: 1.5, dr: 0.1, d: 0.25, v: 0.05 });
  }, // the tag on his collar
  sniff() {
    if (gap('sniff', 0.95)) play('sniff', { g: 1, v: 0.05, dr: 0.08 });
  },
  // big: with the strength of the other dog
  bark(big) {
    if (!A) return;
    play('bark', { g: 1.05, v: 0.6, dr: 0.06 });
    if (big) play('bark_big', { g: 0.8, v: 0.7 });
    if (wd.room === 'corridor') play('bark', { g: 0.16, w: 0.31, lp: 1300, v: 0.9, r: 0.97 }); // the far end answers
  },
  growl() {
    if (gap('growl', 0.8)) play('growl', { g: 1.05, v: 0.12 });
  },
  whine() {
    if (gap('whine', 0.7)) play('whimper', { g: 1, v: 0.15 });
  },
  yelp() {
    if (!A || A.currentTime < (this.yT || 0)) return;
    this.yT = A.currentTime + 1.3;
    play('yelp', { g: 0.95, v: 0.3 });
    play('whimper', { g: 0.8, w: 0.6, v: 0.2 }); // and what comes after it
  },
  bite() {
    play('dog_fight', { g: 1.1, v: 0.15 });
    play('stab', { g: 0.6, r: 1.15 });
    play('flesh_wet', { g: 0.8, b: 2, w: 0.08, d: 0.7 });
  },
  // teeth in cloth, and he does not let go
  fight() {
    if (gap('fight', 1.2)) play('dog_fight', { g: 0.85, v: 0.2 });
  },
  howl() {
    if (!A) return;
    const t = A.currentTime;
    for (const [m, p] of [
      [1, 0.09],
      [2, 0.035],
      [3, 0.014],
    ]) {
      const o = tone('sine', 330 * m, 300 * m, t, 0.35, p, 3.1, 0.1, 'sfx', 1);
      o.frequency.cancelScheduledValues(t);
      o.frequency.setValueAtTime(330 * m, t);
      o.frequency.linearRampToValueAtTime(520 * m, t + 0.7);
      o.frequency.linearRampToValueAtTime(505 * m, t + 2);
      o.frequency.linearRampToValueAtTime(350 * m, t + 3.3);
    }
    play('whine', { r: 0.6, g: 0.9, v: 1, lp: 1600 });
  },
  eat() {
    if (!A) return;
    for (let i = 0; i < 3; i++)
      play('step_leaves', { g: 0.4, r: 1.9, w: i * 0.15 + rnd() * 0.03, d: 0.1, off: 0.02, v: 0.05 });
    play('flesh_wet', { b: 2, g: 0.18, r: 1.5, d: 0.4, off: 0.1, v: 0.05 });
  },
  dig() {
    if (!A) return;
    for (let i = 0; i < 3; i++)
      play(floorAt(L?.X.D.x || 0, L?.X.D.z || 0) === 'leaves' ? 'step_leaves' : 'claw_tatami', {
        g: 1.7,
        r: 0.95,
        w: i * 0.1,
        x: i % 2 ? 0.25 : -0.25,
      });
  },
  /* ---------- Genzo ---------- */
  heavy(x = 0, k = 1) {
    if (held() || !gap('heavy', 0.13)) return; // while the world holds its breath nobody hears him walk
    const m = L?.st.man,
      D = L?.X.D,
      p = m?.root.visible && D && hypot(m.x - D.x, m.z - D.z) < 14 ? m : D,
      f = p ? floorAt(p.x, p.z) : 'wood',
      t = A.currentTime,
      slow = t - (N.at || 0) > 0.42;
    k = clamp(fin(k, 1), 0, 1.6);
    N.at = t;
    const o = { him: 1, lp: 700 + k * k * 9000, v: 0.5 - min(k, 1) * 0.22, on: k > 0.85 ? 'warm' : 'sfx' };
    if (!slow) Object.assign(o, { d: 0.26, out: 0.16 }); // running: short, hard
    tread(!slow && RUN[f] ? RUN : BOOT, f, 0.05 + k ** 1.35 * 0.8, x, o);
    if (k > 0.7) sub(0.2 * k, 66, 0.16);
    // one leg drags: that is how you know it is him
    if (slow && (N.drag ^= 1))
      play(f === 'leaves' ? 'drag_leaves' : f === 'gravel' ? 'step_gravel' : 'foot_drag', {
        him: 1,
        x,
        g: 0.55 * k,
        w: 0.2,
        d: 0.6,
        off: 0.03,
        fade: 0.08,
        r: 0.85,
        lp: 600 + k * 4000,
      });
    if ((f === 'wood' || f === 'stair') && rnd() < 0.22)
      play('floor_creak', { him: 1, x, g: 0.5 * k, r: 0.85, w: 0.06, lp: 2500 });
  },
  // somebody walks on the floor above
  above(x = 0, k = 1) {
    if (held()) return;
    play('boot_wood', { x, g: 1.5 * k, r: 0.85, lp: 330, v: 0.35, on: 'warm' });
    if (rnd() < 0.6) play('floor_creak', { x, g: 0.55 * k, r: 0.8, lp: 900, w: 0.08, v: 0.4 });
    if (rnd() < 0.3) play('step_gravel', { x: x * 0.6, g: 0.12 * k, r: 2, hp: 3000, w: 0.3, v: 0.05 }); // dust comes down
  },
  breath(x = 0, k = 1) {
    if (!gap('breath', 0.5)) return;
    const near = ramp(0.7, 1.9, k),
      o = { him: near < 0.4, x, lp: 1200 + near * 9000, v: 0.35 - near * 0.28 };
    if (near > 0.5) {
      // right at your ear: in and out through the nose, it whistles
      sewn({ ...o, g: 1.3 });
    } else sewn({ ...o, g: 0.35 + k * 0.7, r: 0.9 });
  },
  // he tries to say her name through sewn lips
  voice(x = 0, k = 1) {
    if (snd.spoken() || !gap('voice', 1.5)) return; // never under a real line
    const o = { him: 1, x, v: 0.45, lp: 900 + 5000 * min(1, k) };
    play('hum_mouth', { ...o, g: 1.1 * k, r: 0.86 });
    play('groan', { ...o, g: 0.4 * k, r: 0.7, w: 0.25, b: 0, lp: 1100 });
    if (rnd() < 0.4) play('stitches', { ...o, g: 0.16 * k, w: 0.5, d: 0.9 });
  },
  growlMan() {
    if (!gap('growlMan', 0.8)) return;
    play('groan', { him: 1, g: 1, r: 0.62, v: 0.35 });
    play('growl', { him: 1, g: 0.6, r: 0.55, b: 2 });
  },
  roar(k = 1) {
    if (!gap(k < 0.6 ? 'moan' : 'roar', 1.2)) return;
    if (k < 0.6) {
      play('groan', { him: 1, g: 0.5 + k, r: 0.78, d: 2, out: 0.8, v: 0.5 });
      play('breath_in', { him: 1, g: 0.6 * k + 0.2, r: 0.7 });
      return;
    }
    play('scream', { him: 1, g: 0.8 * k, r: 0.88, v: 0.55, dr: 0.08, d: 1.1 + k * 0.9, out: 0.7 });
    play('scream', { him: 1, g: 0.34 * k, r: 0.5, d: 1.8, out: 0.9, lp: 1500, on: 'warm', w: 0.05 });
    sub(0.3 * k, 70, 1.2);
  },
  hurt() {
    if (!gap('hurt', 0.5)) return;
    play('groan', { him: 1, g: 1.15, r: 1.02, off: 0.15, d: 1.2, out: 0.6, v: 0.5 });
    play('scream', { him: 1, g: 0.4, r: 1.05, d: 0.8, out: 0.5, v: 0.6 });
    play('stitches', { him: 1, g: 0.45, w: 0.08, d: 1 });
  },
  laugh(x = 0) {
    play('child_laugh', { x, g: 0.9, r: 0.72, v: 0.8, lp: 3500 });
  },
  laughKid() {
    play('child_laugh', { b: 0, g: 1.1, r: 0.98, v: 0.6 });
  },
  scrape(x = 0, d = 1.6) {
    if (!gap('scrape', 0.3)) return;
    const f = L ? floorAt(L.X.D.x, L.X.D.z) : 'wood',
      stone = f === 'wet' || f === 'stone' || f === 'gravel' || f === 'leaves';
    play(stone ? 'knife_stone' : 'knife_wood', {
      x,
      g: 1.1,
      d,
      dr: 0.09,
      out: 0.25,
      v: 0.45,
      b: d > 1.2 ? 0 : undefined,
    });
    if (!stone) {
      // the blade catches, stops, and comes on
      for (let w = 1.25, x1 = x; w < d - 0.5; w += 1.3)
        play('knife_wood', { x: (x1 = clamp(x1 + 0.4, -1, 0.9)), g: 1.1, w, d: d - w, dr: 0.05, out: 0.2, v: 0.4 });
    } else if (d > 1.4) play('knife_stone', { x: x * 0.7, g: 0.7, w: 0.7, d: d - 0.5, r: 0.92, v: 0.5 });
  },
  // stone turns on stone
  grind(x = 0, d = 1.5, g = 1) {
    if (gap('grind', 0.25)) play('stone_grind', { x, g, d, out: min(0.6, d * 0.2), dr: 0.08, v: 0.4 });
  },
  // the lies close in: voices that walk round you
  shades(g = 1) {
    if (gap('shades', 11)) play('shades', { g, flat: 1, v: 0.25 });
  },
  // a lie comes apart
  kill(x = 0) {
    if (gap('kill', 0.12)) play('kill', { x, g: 0.95, dr: 0.09, v: 0.35 });
  },
  // the thread. i: 0 it tears along, 1 one stitch, 2 one after the other, faster and faster
  tear(i = 0, g = 1) {
    play('stitches', { b: i, g, dr: 0.12, v: 0.2 });
  },
  // his end: the scream, and after s seconds the fire
  burn(s = 4.7) {
    if (!A) return;
    play('burn_scream', { g: 1, flat: 1, v: 0.45, d: s + 0.1, out: 0.2 });
    later(s, () => {
      play('burn_end', { g: 0.95, flat: 1, v: 0.4 });
      sub(0.35, 60, 1.6);
    });
  },
  well() {
    play('well', { g: 1, flat: 1, v: 0.4 });
  },
  whisper(x = 0) {
    if (gap('whisper', 0.4))
      play('whisper', {
        x,
        g: 1.1,
        d: 2.3,
        off: pick([0, 0.2, 0.4, 1.2]),
        fade: 0.15,
        out: 0.6,
        v: 0.3,
        dr: 0.1,
      });
  },
  /* ---------- hits ---------- */
  sting() {
    if (!gap('sting', 1)) return;
    snd.hush(1.4, 5, 0.95);
    const w = gasp();
    play('sting', { g: 0.95, dr: 0.08, v: 0.4, w });
    play('hit_sub', { g: 0.7, on: 'warm', v: 0.2, w });
    if (rnd() < 0.5) play('metal_groan', { g: 0.5, w: w + 0.2, r: 0.8, v: 0.6 });
    snd.hit('ear', { g: 0.45, in: 0.8, rise: false, soft: 1 });
  },
  boom() {
    if (!gap('boom', 0.5)) return;
    play('hit_sub', { g: 0.75, dr: 0.12, on: 'warm', v: 0.45 });
    sub(0.35, 72, 1.6);
  },
  crash(x = 0, k = 1) {
    if (!gap('crash', 0.12)) return;
    play('slam', { x, g: 0.8 * k, r: 0.9, v: 0.5 });
    play('pot', { x, g: 0.75 * k, r: 0.9, w: 0.04, v: 0.45 });
    play('body_fall', { x, g: 0.55 * k, r: 0.9, w: 0.02 });
    if (rnd() < 0.5) play('bones', { x, g: 0.6 * k, r: 0.7, w: 0.1, v: 0.4 });
  },
  crack() {
    if (!A) return;
    // called in a row while a neck turns: then only single snaps
    if (gap('crack', 0.7)) play('bones', { g: 0.95, d: 1.1, out: 0.4, v: 0.3, dr: 0.1 });
    else if (gap('crack2', 0.09))
      play('bones', { g: 0.75, b: 3, off: 0.08 + rnd() * 0.3, d: 0.13, out: 0.05, dr: 0.18, v: 0.25 });
  },
  thunk() {
    if (!gap('thunk', 0.1)) return;
    play('body_fall', { g: 0.85, r: 1.12, on: 'warm', v: 0.25 });
    play('stab', { g: 0.5, r: 0.85 });
  },
  slap(x = 0) {
    play('stab', { x, g: 0.8, r: 1.25, v: 0.2 });
    play('claw_tatami', { x, g: 1.6, r: 0.8 });
  },
  slam() {
    if (!gap('slam', 0.15)) return;
    play('slam', { g: 0.95, v: 0.6 });
    sub(0.3, 74, 0.5, 0.08);
  },
  thunder(k = 1) {
    if (!gap('thunder', 0.4)) return;
    const inside = !/street|yard|woods|grove|rite|morning/.test(wd.air || '');
    play('thunder', {
      g: 0.95 * k,
      off: k > 0.9 ? 0.25 : 0,
      x: rnd() * 0.6 - 0.3,
      dr: 0.1,
      lp: inside ? 1500 : 12000,
      v: 0.3,
    });
    if (k > 0.9) sub(0.4 * (k - 0.4), 60, 2, 0.15);
  },
  glass() {
    play('glass', { g: 1, v: 0.35 });
    play('glass', { g: 0.5, w: 0.09, r: 1.2, x: 0.4 });
  },
  /* ---------- doors, house ---------- */
  creak(x = 0) {
    if (!gap('creak', 0.25)) return;
    rnd() < 0.7
      ? play('floor_creak', { x, g: 0.95, dr: 0.12, v: 0.4 })
      : play('creak_door', { x, g: 0.75, d: 1.5, out: 0.5, off: 0.1, dr: 0.12, v: 0.4 });
  },
  // a heavy double door on old hinges swings for d seconds
  slide(d = 1.2) {
    if (!gap('slide', 0.3)) return;
    d = clamp(d * 1.25, 0.8, 4);
    play('latch', { g: 0.8, r: 0.85, v: 0.4 });
    play('slide_open', { g: 0.85, w: 0.06, d: max(d, 0.8) + 0.5, out: 0.4, dr: 0.1, v: 0.45 });
  },
  lock() {
    if (!gap('lock', 0.12)) return;
    play('lock', { g: 1.05, v: 0.4 });
    play('chain', { b: 1, g: 0.6, w: 0.08, v: 0.4 });
  },
  rattle(x = 0) {
    play('door_rattle', { x, g: 1, v: 0.45 });
    play('chain', { x, g: 0.8, w: 0.12, v: 0.45 });
  },
  knockDoor(x = 0) {
    play('knock', { x, g: 1, r: 0.88, v: 0.5 });
  },
  // a switch, a bulb that dies
  clack() {
    if (!gap('clack', 0.06)) return;
    play('latch', { b: 0, g: 1.15, r: 0.9, dr: 0.1, v: 0.5 });
    tone('sine', 160, 60, A.currentTime, 0.002, 0.16, 0.09, 0, 'warm');
  },
  tock() {
    play('bamboo_knock', { g: 0.5, r: 2.1, d: 0.12, v: 0.35 });
    play('latch', { b: 0, g: 0.45, r: 1.35 });
  },
  buzz() {
    if (!A) return;
    const t = A.currentTime;
    for (let i = 0; i < 5; i++) {
      const w = i * 0.12 + rnd() * 0.05;
      tone('sawtooth', 100, 100, t + w, 0.003, 0.05, 0.04 + rnd() * 0.08, 0.1, 'sfx', 0.3);
      nz(3800, 2, 'bandpass', t + w, 0.002, 0.06, 0.03, 0.1);
    }
  },
  keys() {
    for (let i = 0; i < 6; i++)
      play('knife_ting', { g: 0.16, r: 1.5 + rnd(), w: i * 0.1 + rnd() * 0.06, d: 0.16, off: 0.15, v: 0.2 });
    play('lock', { g: 0.25, r: 1.5, w: 0.3 });
  },
  clatter() {
    if (!gap('clatter', 0.2)) return;
    play('door_rattle', { x: 0.4, g: 0.7, r: 1.3, v: 0.3 });
    play('metal_groan', { b: 2, x: 0.4, g: 0.7, r: 1.9, d: 0.8, v: 0.4 });
    play('pot', { x: 0.4, g: 0.35, r: 0.7, w: 0.12, v: 0.4 });
  },
  puff() {
    play('candle', { g: 1.3, off: 0.38, d: 0.8 });
    play('breath_out', { g: 0.45, off: 0.9, d: 0.7, r: 1.2, v: 0.15 });
  },
  match() {
    play('match', { g: 1 });
  },
  drip() {
    play('drip', { g: 0.9, x: rnd() * 0.5 - 0.25, dr: 0.12, v: 0.7 });
  },
  bounce(k = 1, x = 0) {
    if (!A) return;
    play('boot_tatami', { x, g: 0.4 * k, r: 1.9, d: 0.2, v: 0.6 });
    tone('sine', 235, 110, A.currentTime, 0.003, 0.2 * k, 0.1, x, 'sfx', 0.6);
    tone('sine', 2900, 2800, A.currentTime, 0.002, 0.012 * k, 0.22, x, 'sfx', 0.6); // the little bell inside
  },
  // the whole fright: the scream and the blow under it. No strings on top, it is only a cat
  cat() {
    if (!A) return;
    snd.hush(1.3, 6);
    play('cat_scream', { g: 1.1, v: 0.3 }); // it screams and is gone
    play('hit_sub', { g: 0.55, r: 1.1, on: 'warm', v: 0.2 });
  },
  grass(x = 0, k = 1) {
    if (held() || !gap('grass', 0.12)) return;
    const f = L ? floorAt(L.X.D.x, L.X.D.z) : 'leaves',
      n = f === 'leaves' ? 'step_leaves' : 'step_grass';
    play('step_grass', { x, g: 2.4 * k, r: 0.85, v: 0.3 });
    play(n, { x, g: 1.7 * k, r: 0.8, w: 0.05, v: 0.3 });
  },
  gust(x = 0, k = 1) {
    if (held()) return;
    play('wind_bamboo', { x, g: 1.2 * k, off: rnd() * 4, d: 4.4, fade: 1.6, out: 2.4, dr: 0.1 });
    play('wind_howl', { x: -x * 0.6, g: 0.9 * k, off: rnd() * 6, d: 5, fade: 1.8, out: 2.6, dr: 0.12 });
  },
  knock(x = 0) {
    if (held()) return;
    const n = 1 + ((rnd() * 3) | 0);
    for (let i = 0; i < n; i++)
      play('bamboo_knock', {
        x,
        g: 0.75 - i * 0.18,
        w: i * (0.17 + rnd() * 0.12),
        dr: 0.1,
        lp: 4000,
        v: 0.65,
      });
  },
  owl(x = 0) {
    if (!held() && gap('owl', 9)) play('owl', { x, g: 1, v: 0.9, lp: 3000 });
  },
  birds() {
    if (!A) return;
    for (let j = 0; j < 3 + rnd() * 3; j++) {
      const t = A.currentTime + j * 0.14 + rnd() * 0.05,
        f = 2500 + rnd() * 1600,
        o = tone('sine', f, f * 0.9, t, 0.015, 0.022, 0.09, rnd() * 1.6 - 0.8, 'sfx', 0.6);
      o.frequency.linearRampToValueAtTime(f * 1.35, t + 0.05);
    }
  },
  /* ---------- telephones ---------- */
  // her mobile
  ring() {
    if (!A) return;
    const t = A.currentTime;
    for (let r = 0; r < 2; r++)
      for (let i = 0; i < 4; i++)
        for (const f of [1318, 1661])
          tone(
            'square',
            f * (i % 2 ? 1.12 : 1),
            f * (i % 2 ? 1.12 : 1),
            t + r * 0.75 + i * 0.11,
            0.005,
            0.03,
            0.09,
            0,
            'phone',
          );
  },
  // the dead one in the hallway
  phone(x = 0) {
    if (gap('phone', 2)) play('phone_ring', { x, g: 1.1, d: 3.3, flat: 1, v: 0.6 });
  },
  static(d = 1, k = 1) {
    if (!A) return;
    const h = play('phone_static', {
      loop: d > 4,
      g: 3 * k,
      d,
      off: rnd() * (d > 4 ? 0 : 0.4),
      fade: 0.05,
      out: 0.2,
      on: 'phone',
      v: 0.03,
    });
    if (d > 4) later(d, () => h.stop(0.2)); // a loop does not end by itself
  },
  // a broken throat on the line, under the words
  rasp(d = 1.4) {
    play('hum_mouth', { on: 'phone', g: 1.5, r: 0.7, d, out: 0.3, v: 0.03 });
    play('choke', { on: 'phone', g: 0.6, r: 0.75, b: 0, d, out: 0.3, v: 0.03, w: 0.1 });
    play('whisper', { on: 'phone', g: 1.6, d, w: 0.05, v: 0.03 });
  },
  beep() {
    if (A)
      for (let i = 0; i < 3; i++)
        tone('sine', 425, 425, A.currentTime + i * 0.5, 0.01, 0.09, 0.24, 0, 'phone');
  },
  /* ---------- things that open: snd.almirah(), snd.matka(x) ... one name for every kind of container ---------- */
  ...Object.fromEntries(
    'almirah cupboard trunk drawers matka basket tins sack chest'.split(' ').map((n) => [
      n,
      (x = 0, k = 1) => {
        if (gap(n, 0.7)) play(n, { x, g: k, dr: 0.09, v: 0.3 });
      },
    ]),
  ),
  chain(x = 0, k = 1) {
    if (gap('chain', 0.3)) play('chain', { x, g: k, v: 0.45 });
  },
  // ankle bells that walk by themselves
  ghungroo(x = 0, k = 1) {
    if (!held() && gap('ghungroo', 2)) play('ghungroo', { x, g: k, v: 0.6 });
  },
  // a cracked reed, far up the hill
  cry(x = 0, k = 1) {
    if (!held() && gap('cry', 6)) play('score_horn', { x, g: 0.5 * k, lp: 2200, v: 0.8 });
  },
  /* ---------- bells, songs, children ---------- */
  little() {
    play('bell_small', { b: 0, g: 0.9, v: 0.55 });
  },
  bigbell(k = 1) {
    play('bell_temple', { g: 0.95 * k, v: 0.6, dr: 0.02 });
    play('bell_rin', { g: 0.4 * k, r: 0.75, v: 0.5 });
  },
  chime() {
    play('bell_rin', { g: 0.7, r: 1.5, v: 0.5 });
    play('bell_small', { b: 0, g: 0.35, w: 0.35, v: 0.6 });
  },
  // a tuned note for the puzzles: has to be exact, so it is made here
  note(f = 440) {
    if (!A) return;
    const t = A.currentTime;
    for (const [m, p, d] of [
      [1, 0.2, 2.2],
      [2.01, 0.07, 1.6],
      [3.02, 0.035, 1],
      [5.4, 0.015, 0.5],
    ])
      tone('sine', f * m, f * m * 0.999, t, 0.003, p, d, 0, 'sfx', 0.6);
  },
  // the same, but hummed by a throat
  hum(f = 110, d = 0.6) {
    if (!A) return;
    const t = A.currentTime,
      o = A.createOscillator(),
      g = A.createGain();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(f * 0.96, t);
    o.frequency.linearRampToValueAtTime(f, t + 0.09);
    env(g, t, 0.07, 0.2, d + 0.2);
    for (const [q, a] of [
      [300, 1],
      [900, 0.16],
      [2300, 0.05],
    ])
      o.connect(F('bandpass', q, 5)).connect(G(a, g));
    g.connect(out(0, 'sfx', 0.45));
    o.start(t);
    o.stop(t + d + 0.4);
    nz(420, 2, 'bandpass', t, 0.06, 0.02, d);
  },
  // he stands outside your hiding place and hums her lullaby, an octave too low
  song() {
    if (gap('song', 5))
      play('child_hum', { him: 1, r: 0.52, g: 2.6, d: 6.2, out: 1.2, lp: 1300, v: 0.35, dr: 0.01 });
  },
  // i 0..8: the counting song, one piece at a time. 9: it stops, and turns round
  child(i = 0) {
    if (!A) return;
    if (i === 9) {
      if (!gap('child9', 0.5)) return;
      play('child_laugh', { g: 1.2, r: 0.9, b: 0, d: 0.7, out: 0.1, v: 0.6 });
      play('breath_in', { g: 0.4, r: 1.3, w: 0.62, v: 0.3 });
      return;
    }
    play('child_hum', {
      g: 2.3,
      off: 0.45 + (i % 9) * 0.62,
      d: 0.66,
      fade: 0.05,
      out: 0.2,
      flat: 1,
      x: 0.1,
      v: 0.75,
    });
  },
  sob(x = 0) {
    if (!A) return;
    for (let i = 0; i < 3; i++)
      play('breath_in', {
        x,
        g: 0.42 - i * 0.09,
        r: 1.5 - i * 0.06,
        w: i * 0.36,
        d: 0.42,
        v: 0.6,
        b: 1,
        hp: 350,
      });
    play('whine', { x, g: 0.3, r: 0.82, w: 0.9, v: 0.7, lp: 1800 });
  },
  // Hana under her breath
  pray(x = 0) {
    if (gap('pray', 1.2))
      play('whisper', { x, g: 0.55, r: 0.92, d: 1.8, off: 0.4, fade: 0.2, out: 0.5, v: 0.2, lp: 4500 });
  },
};
// whatever goes wrong in here, the game goes on. A skipped scene runs to its end in one frame: all its sounds at once
const LAST =
  /^(tick|start|volume|link|ctx|bus|talking|mute|bed|clear|before|hushed|him|spoken|duck|near|presence|car|crickets)$/;
for (const k of Object.keys(snd))
  if (typeof snd[k] === 'function') {
    const f = snd[k];
    snd[k] = function (...a) {
      try {
        if (!LAST.test(k) && snd.skips?.()) return NONE;
        return f.apply(snd, a);
      } catch (e) {
        if (!snd.err) console.warn('sound', k, (snd.err = e));
      }
    };
  }
const heartK = (f) => 0.05 + max(0, f - 0.2) ** 1.4 * 0.75;
// how much of the world is left. Down in a blink, back like someone lifting his head
let quietV = 1;
function quiet(v, hush) {
  if (v !== quietV && (abs(v - quietV) > 0.015 || v === 1 || v < 0.06)) {
    const down = v < quietV,
      t = A.currentTime,
      s = down ? (hush ? 0.035 : 0.16) : hushR / 2.2;
    bus.hush.gain.cancelScheduledValues(t);
    bus.hush.gain.setTargetAtTime(v, t, s);
    quietV = v;
  }
  if (!hush && v > 0.9 && A.currentTime > hushT + 6) hushR = 2.5;
}
// the first touch anywhere starts the sound, so the title is not silent
if (typeof window !== 'undefined' && window.addEventListener)
  for (const e of ['pointerup', 'keydown', 'click'])
    window.addEventListener(e, () => window.game && snd.start(), { capture: true, once: true });
