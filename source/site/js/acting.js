// How people behave: what a face, a head, shoulders and hands do with every spoken line, and what they do when nobody speaks.
// real.js asks actor.tick() for the picture of this moment and lays it over the walk and the poses of the scene.
const { sin, max, min, exp, abs, random } = Math;
const clamp = (v, a = 0, b = 1) => min(b, max(a, v)),
  soft = (a, b, k) => a + (b - a) * (1 - exp(-k));

/* f fear, g grief, m brows down (scolding, effort), s smile, a one brow up; l head to her left (+) or right, n chin down,
   t head to the shoulder, h shoulders up, b trunk forward, R/L what a free hand does. All 0 to 1 except l, n, t, b (radians) */
const KEYS = ['f', 'g', 'm', 's', 'a', 'l', 'n', 't', 'h', 'b'];
// free hands: [lift, out, elbow, in]
export const HANDS = {
  chest: [-0.62, 0.02, -1.95, 0.72], // on her heart
  mouth: [-1.05, 0.04, -2.22, 0.55], // over her mouth
  hush: [-1.0, 0.06, -2.2, 0.42], // a finger to the lips
  palm: [-0.7, 0.16, -0.95, 0.12], // calm down
  open: [-0.42, 0.22, -0.95, -0.12], // what do you want from me
  arm: [-0.5, 0.0, -1.5, 0.95], // rubs the other arm
  low: [-0.25, 0.06, -0.55, 0.2],
  ear: [-0.95, 0.42, -2.2, 0.2],
};
// one line = steps [from which part of the line, what]. What a step does not name goes back to rest.
const TIRED = { g: 0.18, s: 0.3 },
  AFRAID = { f: 0.8, g: 0.35, h: 0.6 },
  PANIC = { f: 1, g: 0.3, h: 0.9, b: 0.08 };
const LINES = {
  // the road
  S01: [
    [0, { f: 0.75, s: 0.1, n: -0.06, h: 0.4 }],
    [0.45, { f: 0.5, g: 0.7, n: 0.02, t: 0.07, h: 0.2 }],
  ],
  // he leans in; the whisper; his eyes go past her, to the road; then back to her
  S02: [
    [0, { g: 0.75, f: 0.15, n: 0.08, b: 0.16, R: 'palm' }],
    [0.31, { f: 0.95, g: 0.5, l: 0.42, n: -0.05, b: 0.13, h: 0.7, R: 'palm' }],
    [0.7, { f: 0.9, g: 0.9, n: 0.1, b: 0.2, h: 0.75 }],
    [0.88, { f: 1, g: 0.75, l: 0.45, n: -0.02, b: 0.18, h: 0.8 }],
  ],
  H01: [
    [0, { ...TIRED, s: 0.75, n: 0.06, t: 0.06 }],
    [0.6, { g: 0.4, s: 0.15, n: 0.16, l: 0.2 }],
  ],
  H02: [
    [0, { s: 0.8, a: 0.6, l: 0.25, t: 0.05 }],
    [0.55, { s: 0.35, g: 0.35, l: -0.5, n: 0.3 }],
  ],
  H03: [[0, { f: 0.9, h: 0.7, n: 0.15 }]],
  H04: [
    [0, { f: 0.45, g: 0.3, l: 0.3 }],
    [0.4, { s: 0.45, g: 0.3, n: 0.22, l: -0.25 }],
  ],
  H05: [[0, { f: 0.5, g: 0.4, n: 0.15, b: 0.06, R: 'open' }]],
  H06: [
    [0, { a: 1, m: 0.3, n: 0.28 }],
    [0.6, { a: 0.5, f: 0.35, n: 0.2, l: 0.3 }],
  ],
  H07: [[0, { a: 0.6, g: 0.25 }]],
  H08: [[0, { f: 0.7, m: 0.25, l: 0.35, h: 0.4 }]],
  H09: [
    [0, { f: 0.65, g: 0.3, h: 0.5 }],
    [0.35, { f: 0.3, s: 0.6, n: 0.1 }],
    [0.75, { f: 0.7, g: 0.5, l: 0.55, h: 0.4 }],
  ],
  H10: [
    [0, { s: 0.85, n: 0.05 }],
    [0.42, { f: 0.65, g: 0.3, m: 0.2, l: 0.45, h: 0.35 }],
  ],
  H11: [[0, { g: 0.7, f: 0.35, h: 1, n: 0.12, t: 0.05, R: 'arm' }]],
  H12: [[0, { a: 0.7, f: 0.4, n: 0.2, t: 0.08 }]],
  H13: [[0, { s: 0.8, g: 0.2, n: -0.06 }]],
  H14: [
    [0, { m: 1, n: 0.22, b: 0.08, R: 'hush' }],
    [0.55, { m: 0.85, a: 0.5, l: 0.3, R: 'open' }],
  ],
  H15: [
    [0, { a: 0.7, s: 0.35, n: 0.1, l: 0.15 }],
    [0.45, { s: 0.95, n: 0.25, t: 0.1 }],
  ],
  H16: [[0, { s: 0.9, n: 0.15, t: -0.08 }]],
  H17: [
    [0, { m: 0.8, n: 0.2, l: -0.3 }],
    [0.5, { m: 0.35, s: 0.75, a: 0.6, n: 0.26, t: 0.08 }],
  ],
  H18: [[0, { s: 0.9, n: 0.2, t: 0.07 }]],
  H19: [
    [0, { s: 0.55, n: 0.15 }],
    [0.5, { g: 0.25, n: -0.1, t: 0.08, R: 'mouth' }],
  ],
  H20: [[0, { s: 0.6 }]],
  // the first night
  H22: [
    [0, { g: 0.35, m: 0.35, n: 0.1 }],
    [0.5, { a: 0.7, f: 0.25, l: 0.35 }],
  ],
  H23: [
    [0, { a: 0.4, m: 0.4, n: 0.25 }],
    [0.4, { f: 0.95, g: 0.4, h: 0.7, n: 0.2 }],
  ],
  H24: [
    [0, { f: 0.8, l: 0.5, h: 0.5, R: 'chest' }],
    [0.4, { f: 0.9, l: -0.4, R: 'chest' }],
    [0.68, { g: 1, f: 0.4, n: 0.2, R: 'chest' }],
  ],
  H25: [
    [0, { f: 0.6, g: 0.5 }],
    [0.4, { m: 0.45, f: 0.35, n: 0.1, l: -0.35 }],
    [0.75, { m: 0.6, f: 0.3, n: -0.05 }],
  ],
  H26: [[0, { ...AFRAID, n: 0.2, l: 0.2 }]],
  H27: [[0, { f: 1, g: 0.8, h: 1 }]],
  H28: [[0, { g: 0.9, f: 0.5, h: 1, n: 0.15, R: 'arm' }]],
  H29: [[0, { ...PANIC, R: 'palm' }]],
  H30: [[0, { f: 0.35, g: 0.45, s: 0.2, n: 0.05 }]],
  H31: [
    [0, { m: 0.55, n: 0.25 }],
    [0.6, { g: 0.8, a: 0.5, n: 0.1 }],
  ],
  H32: [
    [0, { f: 0.75, g: 0.4 }],
    [0.42, { f: 0.8, l: 0.5, h: 0.5 }],
    [0.75, { m: 0.5, g: 0.3, n: 0.22 }],
  ],
  H33: [
    [0, { a: 0.7, n: -0.2 }],
    [0.5, { s: 1, n: 0.15 }],
  ],
  H34: [
    [0, { ...PANIC, R: 'chest' }],
    [0.5, { f: 0.9, g: 0.6, l: 0.7, h: 0.9, R: 'chest' }],
  ],
  H35: [[0, { f: 1, g: 0.45, h: 0.7, R: 'mouth' }]],
  H36: [[0, { m: 0.65, n: 0.2 }]],
  H37: [[0, { s: 0.45, g: 0.45, n: 0.25 }]],
  H38: [
    [0, { m: 0.9, n: 0.3 }],
    [0.55, { m: 0.3, f: 0.75, n: 0.2, h: 0.4 }],
  ],
  H39: [[0, { f: 1, g: 0.4, h: 0.9, n: 0.05, b: -0.07, R: 'chest' }]],
  H40: [[0, { f: 0.6, a: 0.5, n: -0.03 }]],
  H41: [[0, { s: 0.7, g: 0.4, t: 0.08, n: 0.12 }]],
  H42: [[0, { f: 0.7, m: 0.35, n: 0.12, h: 0.4 }]],
  H43: [
    [0, { m: 0.8, f: 0.35 }],
    [0.6, { g: 0.9, f: 0.4, n: 0.18 }],
  ],
  H44: [
    [0, { g: 0.8, n: 0.25 }],
    [0.6, { g: 0.4, s: 0.9, n: 0.2, t: 0.08 }],
  ],
  H45: [[0, { m: 1, g: 0.35, h: 0.8 }]],
  H46: [[0, { m: 0.6, a: 0.4, n: 0.25 }]],
  H47: [[0, { a: 0.9, m: 0.15, n: -0.05, t: 0.09, R: 'hush' }]],
  H48: [[0, { m: 0.7, a: 0.8, t: 0.09 }]],
  H49: [[0, { ...PANIC, l: 0.4 }]],
  H50: [[0, { ...AFRAID, l: 0.45 }]],
  H51: [
    [0, { s: 0.9, f: 0.4, a: 0.3 }],
    [0.6, { m: 0.4, a: 0.6, n: 0.15 }],
  ],
  H52: [[0, { g: 0.65, s: 0.7, n: 0.3, t: 0.09 }]],
  H53: [[0, { m: 0.9, n: 0.18 }]],
  H54: [
    [0, { g: 0.4, n: 0.25 }],
    [0.45, { s: 0.6, g: 0.4, n: 0.2 }],
    [0.72, { m: 0.7, n: -0.04 }],
  ],
  H57: [
    [0, { g: 0.7, f: 0.5, n: 0.2, h: 0.3 }],
    [0.55, { a: 0.6, f: 0.7, n: 0.12 }],
  ],
  H58: [[0, { ...PANIC, m: 0.4, R: 'open' }]],
  H63: [
    [0, { f: 0.65, a: 0.6, h: 0.4 }],
    [0.5, { g: 0.6, f: 0.5, n: 0.12, R: 'arm' }],
  ],
  H64: [
    [0, { m: 0.75, f: 0.35, n: 0.22, b: 0.08 }],
    [0.6, { g: 0.5, f: 0.4, n: 0.2, R: 'palm' }],
  ],
  H65: [[0, { s: 1, g: 0.55, n: 0.2 }]],
  H66: [
    [0, { g: 0.85, n: 0.22 }],
    [0.6, { f: 1, g: 0.2, l: 0.55, h: 0.7, R: 'chest' }],
  ],
  H67: [[0, { m: 0.35, n: 0.1 }]],
  H68: [[0, { a: 0.9, m: 0.3, n: 0.15, t: 0.08 }]],
  H69: [[0, { f: 0.9, g: 0.35, n: 0.25, h: 0.5 }]],
  H70: [
    [0, { g: 1, s: 0.4, n: 0.2 }],
    [0.55, { m: 0.6, f: 0.5, l: 0.45 }],
  ],
  H71: [[0, { m: 0.85, n: 0.05 }]],
  H72: [[0, { ...AFRAID, m: 0.4, n: 0.15 }]],
  H73: [[0, { f: 1, h: 0.6, n: -0.04 }]],
  H74: [
    [0, { ...PANIC }],
    [0.62, { g: 0.6, f: 0.45, n: 0.1 }],
  ],
  H75: [[0, { g: 0.7, m: 0.5, f: 0.4 }]],
  H76: [[0, { g: 0.4 }]],
  H77: [[0, { m: 0.6, g: 0.3 }]],
  H78: [[0, { g: 1 }]],
  H79: [[0, { g: 1, s: 0.45 }]],
  H80: [[0, { f: 1, g: 0.5, l: 0.6, h: 0.8 }]],
  H81: [[0, { ...PANIC }]],
  H82: [[0, { s: 0.8, f: 0.6, g: 0.3 }]],
  H83: [[0, { ...PANIC, g: 0.6 }]],
  H84: [[0, { g: 1, m: 0.3, h: 0.5 }]],
  H85: [[0, { f: 1, h: 0.8, b: -0.06 }]],
  H86: [[0, { m: 1, g: 0.5, b: 0.12 }]],
  H87: [[0, { m: 0.6, f: 0.7, b: 0.1 }]],
  H88: [[0, { m: 1, g: 0.55, n: 0.1 }]],
  H89: [[0, { g: 0.8, f: 0.6, n: 0.2 }]],
  H90: [[0, { g: 1, m: 0.25, n: 0.15 }]],
  H91: [[0, { g: 0.85, s: 1 }]],
  H92: [
    [0, { g: 0.6, s: 0.6, n: 0.15 }],
    [0.5, { g: 1, s: 0.1, n: 0.22 }],
  ],
  H93: [[0, { s: 0.75, g: 0.35, n: 0.1 }]],
  H94: [[0, { s: 0.85, t: 0.05 }]],
  H95: [[0, { f: 0.85, a: 0.3, n: 0.05 }]],
  // the ritual things, and the dark
  H96: [[0, { ...AFRAID, l: 0.5 }]],
  H97: [
    [0, { f: 0.8, g: 0.6, h: 0.5 }],
    [0.55, { g: 0.5, s: 0.35, n: 0.25 }],
  ],
  H98: [[0, { m: 0.6, n: 0.28 }]],
  H99: [
    [0, { f: 0.5, l: 0.45, R: 'hush' }],
    [0.45, { a: 0.4, f: 0.4, l: -0.45 }],
  ],
  H100: [[0, { s: 1, n: 0.2 }]],
  H101: [[0, { f: 0.9, m: 0.4, h: 0.6, R: 'hush' }]],
  H102: [[0, { s: 0.6, f: 0.35, n: 0.15 }]],
  H103: [[0, { s: 0.85, g: 0.35, n: 0.08 }]],
  H104: [[0, { f: 1, h: 0.9, l: 0.4 }]],
  // two of her: the living one begs, cries and cannot stand still
  H110: [[0, { g: 0.8, f: 0.6, s: 0.25, b: 0.12, h: 0.4 }]],
  H111: [
    [0, { m: 0.6, f: 0.8, g: 0.6, b: 0.1, h: 0.6 }],
    [0.5, { g: 1, f: 0.4, n: 0.1 }],
  ],
  H112: [[0, { g: 0.75, s: 0.55, n: 0.2, t: 0.09 }]],
  H113: [[0, { m: 0.6, f: 0.5, n: 0.2 }]],
  H114: [[0, { ...PANIC, m: 0.5 }]],
  H115: [[0, { m: 1, g: 1 }]],
  // him in her shape: the mouth is right, the rest does not take part
  H55: [[0, { s: 1, dead: 1 }]],
  H56: [[0, { s: 1, t: 0.16, dead: 1 }]],
};

export function makeActor(who = 'H') {
  const now = {},
    want = {},
    out = { R: null, L: null, sway: 0, dead: 0 };
  for (const k of KEYS) now[k] = want[k] = out[k] = 0;
  let line = null,
    t = 0,
    d = 1,
    after = 9,
    look = 0,
    lookT = 2 + random() * 3,
    lookK = 0,
    side = random() < 0.5 ? 1 : -1,
    shift = 0,
    shiftT = 3 + random() * 4,
    ph = random() * 9,
    hand = null,
    handT = 0;
  return {
    out,
    base: null, // what she feels when she says nothing: { f, g, ... }
    still: false, // a corpse that stands
    glance: 1, // how far she looks round when nothing happens; 0 = never
    away: 0, // where the road, the door, the danger is: which way she looks most
    say(id, sec) {
      if (!LINES[id]) return;
      line = LINES[id];
      t = 0;
      d = max(0.6, sec);
      after = 0;
    },
    set(o) {
      line = o ? [[0, o]] : null;
      t = 0;
      d = 1e9;
    },
    tick(dt, o = {}) {
      const base = this.base || {};
      let s = null;
      if (line) {
        t += dt;
        if (t < d) for (const [k, q] of line) if (t >= k * d) s = q;
        if (t >= d) ((after = 0), (want.last = line[line.length - 1][1]), (line = null));
      }
      after += dt;
      // the feeling outlives the line by some seconds, the gesture does not
      const rest = s ? 0 : after < 9 && want.last ? 0.6 * exp(-after * 0.45) : 0,
        L = s || want.last || base;
      for (const k of KEYS) {
        const b = base[k] || 0,
          v = s ? (L[k] ?? b * 0.5) : max(b, 'fgmsah'.includes(k) ? (L[k] || 0) * rest : 0);
        now[k] = soft(now[k], v, dt * (k === 'l' ? 5 : k === 'f' ? 9 : 5.5));
      }
      // nobody stands like a post: she looks round, she moves her weight from one leg to the other
      const idle = !this.still && !o.moving && !o.busy;
      if (idle && !s) {
        if ((lookT -= dt) < 0) {
          lookK = lookK ? 0 : 1;
          if (lookK) {
            side = this.away && random() < 0.7 ? this.away : -side;
            look = side * (0.35 + random() * 0.45);
          }
          lookT = lookK ? 0.7 + random() * 1.3 : 2.2 + random() * 4.5 * (1 - now.f * 0.6);
        }
      } else lookK = 0;
      if (idle && (shiftT -= dt) < 0) {
        shift = shift > 0 ? -0.6 - random() * 0.4 : 0.6 + random() * 0.4;
        shiftT = 3.5 + random() * 5;
      }
      ph += dt;
      const g = s && s[o.free === 'L' ? 'L' : 'R'];
      if (g !== hand && (handT -= dt) < 0) ((hand = g), (handT = 0.25));
      for (const k of KEYS) out[k] = this.still && k !== 's' && k !== 't' ? 0 : now[k];
      out.l += now.gl = soft(now.gl || 0, idle && lookK ? look * this.glance : 0, dt * 4.5);
      out.sway = soft(out.sway, idle ? shift : 0, dt * 1.6);
      out.tremble = max(0, out.f - 0.45) * 1.6 + max(0, out.g - 0.6) * 0.8;
      out.R = hand ? HANDS[hand] : null;
      out.dead = (s && s.dead) || this.still ? 1 : 0;
      out.quiver = sin(ph * 29) * out.tremble;
      return out;
    },
  };
}
