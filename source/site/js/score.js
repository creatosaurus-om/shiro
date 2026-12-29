// The score. No tune, nothing to hold on to: held bows, throats and skins (site/snd/score_*, made by tools/snd/score.py) that are
// mixed live by how much there is to be afraid of. It rises slowly and never falls gently: when snd.brace() or snd.hush() is
// called it is simply gone, and it has to climb back from the floor.
// A scene may name the mood itself: score.mood('grief', 20) for 20 s, score.mood(null) back to automatic.
const { min, max, abs, sin, hypot, random } = Math,
  clamp = (v, a = 0, b = 1) => min(b, max(a, v)),
  ramp = (a, b, v) => clamp((v - a) / (b - a)),
  pick = (a) => a[(random() * a.length) | 0];

// what the story is about at a checkpoint when nobody is after him: [mood, how uneasy]
const PLACE = {
  0: ['calm', 0.12],
  1: ['calm', 0.3],
  2: ['calm', 0.34],
  3: ['calm', 0.42],
  4: ['calm', 0.3],
  5: ['calm', 0.5],
  9: ['calm', 0.6],
  10: ['calm', 0.7],
  12: ['calm', 0.6],
  16: ['calm', 0.7],
  18: ['still', 0.6],
  20: ['dawn', 0.1],
  34: ['calm', 0.65],
  35: ['still', 0.4],
  36: ['calm', 0.55],
};
// groups of quavers. Never the same bar twice, so nobody can tap along
const BARS = [
  [3, 3, 2],
  [3, 2, 2],
  [2, 3, 3],
  [3, 3, 3],
  [2, 2, 3],
  [3, 2, 3, 2],
  [2, 2, 2, 1],
];
const LAYERS = ['low', 'high', 'dig', 'panic', 'monk', 'strings', 'choir', 'grief', 'dawn', 'chase'];

export function makeScore(snd) {
  let A = null,
    lay = {}, // name > { h: handle, v: level, q: seconds unused }
    fear = 0,
    chase = 0,
    tension = 0,
    asked = null, // [mood, until, checkpoint]
    mood = '',
    now = 'calm',
    out = 1,
    back = 4,
    cuts = 0,
    beatT = 0,
    beatI = 0,
    bar = [],
    barN = 0,
    drop = 0,
    lull = 40,
    sawT = 0,
    seen = false,
    foeX = 0,
    foeZ = 0,
    foeV = 0,
    lastN = 0,
    talk = 1,
    endT = 0,
    ck = -1;
  const log = (t, s) => S.log?.push([+t.toFixed(3), 'score', s]);
  function reset() {
    lay = {};
    fear = chase = tension = 0;
    out = 1;
    beatT = beatI = barN = drop = 0;
    lull = 40 + random() * 40;
    asked = null;
    snd.scored = false;
  }
  // one stroke. All strokes go through the score's own bus, so a cut takes them too
  const hit = (n, t, g, o) => snd.play('score_' + n, { on: 'score', w: t - A.currentTime, g, v: 0.22, ...o });

  /* ---------- pulses, written a moment ahead ---------- */
  const PULSE = {
    // a heart under the ground. k how far
    heart(t, k) {
      const len = 60 / (44 + k * 46),
        g = 0.28 + k * 0.6;
      hit('drum', t, g, { b: k > 0.6 ? 2 : 1, r: 0.86, dr: 0.02 });
      hit('drum', t + 0.2 + 0.07 * (1 - k), g * 0.62, { b: 0, r: 0.98, dr: 0.02 });
      if (++beatI % 16 === 0 && k > 0.35) hit('horn', t, 0.24 + 0.3 * k, { dr: 0.02, v: 0.6 });
      return len;
    },
    // hunted: single strokes that come too late or too early
    hunt(t, k) {
      hit('drum', t, 0.3 + k * 0.5, { b: random() < 0.3 ? 2 : 1, r: 0.78, v: 0.4 });
      if (random() < 0.25 + k * 0.3)
        hit('tick', t + pick([0.31, 0.47, 0.9]), 0.1 + k * 0.2, { x: random() - 0.5, v: 0.6 });
      if (k > 0.45 && random() < 0.5) hit('bow', t + 0.02, 0.2 + k * 0.4, { b: pick([0, 1, 2]) });
      return (3.1 - k * 1.7) * (0.8 + random() * 0.45);
    },
    chase(t, k) {
      const q = 60 / (152 + k * 26) / 2;
      if (!bar.length) {
        barN++;
        bar = pick(BARS).flatMap((n) => Array.from({ length: n }, (_, i) => (i ? 0 : 1)));
        // once in a while the ground is missing for a bar: only running feet are left
        if (--drop < 0 && barN > 5) {
          drop = 6 + random() * 6;
          const s = bar.length * q;
          bar = [];
          hit('drum', t, 0.6, { b: 3, r: 0.8, v: 0.4 });
          return s;
        }
        if (barN % 4 === 1) hit('drum', t, 0.4 + k * 0.15, { b: 3, r: 0.95 });
      }
      const a = bar.shift();
      if (a) {
        hit('drum', t, 0.3 + k * 0.16, { b: 4, r: 1.05 });
        hit('bow', t, 0.34 + k * 0.26, { b: barN % 3 === 2 ? 2 + (beatI & 1) : beatI & 1, x: -0.2 });
      } else hit('drum', t, 0.15 + random() * 0.1, { b: pick([0, 1]), r: 1.25, x: 0.2 });
      if (random() < 0.3) hit('tick', t, 0.18 + 0.2 * k * random(), { x: 0.4 });
      beatI++;
      return q;
    },
    // the clearing at 4:44: something very large walks
    duel(t, k) {
      const i = beatI++ % 8;
      if (i === 0) hit('horn', t, 0.62, { dr: 0.01, v: 0.7 });
      if (i === 0 || i === 3 || i === 6) hit('drum', t, 0.75, { b: 3, r: 0.74, v: 0.45 });
      else hit('drum', t, 0.3, { b: 1, r: 0.9 });
      if ((i === 3 || i === 7) && k > 0.4) hit('bow', t, 0.5, { b: 2 });
      return 60 / (74 + k * 24) / (i === 7 ? 2 : 1); // one quaver short: it stumbles
    },
  };

  const S = {
    log: null,
    get state() {
      return {
        mood: now,
        fear,
        chase,
        tension,
        out,
        layers: Object.fromEntries(LAYERS.map((n) => [n, lay[n]?.v || 0])),
      };
    },
    mood(m, sec = 1e9) {
      asked = m ? [m, (A?.currentTime || 0) + sec, null] : null;
    },
    /* q: { mode, st, X, fear (how near he is, from the camera's own measure), still, dark } */
    tick(dt, q) {
      const c = snd.ctx();
      if (!c) return;
      if (c !== A) {
        A = c;
        reset();
      }
      const bus = snd.bus('score');
      if (!bus || !(dt > 0)) return;
      const t = A.currentTime,
        { st, X, mode } = q,
        D = X.D,
        N = snd.him(),
        cp = st.checkpoint;
      if (cp !== ck) {
        ck = cp;
        if (asked && asked[2] !== null) asked = null;
        fear *= 0.6;
      }
      if (asked) {
        if (asked[2] === null) asked[2] = cp;
        if (t > asked[1] || asked[2] !== cp) asked = null;
      }
      const base = PLACE[cp] || ['calm', 0.5];

      /* ---------- how bad is it ---------- */
      const foe = mode === 'play' ? st.foe : null;
      let d = 99;
      if (foe) {
        d = hypot(foe.x - D.x, foe.z - D.z);
        const v = hypot(foe.x - foeX, foe.z - foeZ) / dt;
        foeV += (min(v, 9) - foeV) * min(1, dt * 3);
        if ((sawT -= dt) < 0) {
          sawT = 0.2;
          try {
            seen = X.clear(D, foe, 0);
          } catch {
            seen = false;
          }
        }
        [foeX, foeZ] = [foe.x, foe.z];
      } else {
        foeV *= 1 - min(1, dt * 2);
        seen = false;
      }
      const near = max(ramp(11, 1.6, d) * (seen ? 1 : 0.62), N.k, N.n, q.fear || 0),
        hunted = N.mad && max(N.k, N.n) > 0.08,
        run = foe && !st.hid && !st.cine && D.v > 2.2 && foeV > 1.7 && d < 11,
        rite = cp === 17 && X.worldName() === 'rite' && st.rite,
        lit = rite ? st.rite.n || 0 : 0,
        want = clamp(max(base[1] * 0.5 + (q.dark || 0) * 0.16, near));
      // fear climbs over seconds and hardly wants to leave
      fear += (want - fear) * min(1, dt * (want > fear ? 0.3 + near * 0.9 : !foe && N.k < 0.05 && N.n < 0.05 ? 0.55 : 0.09));
      const c1 = mode === 'play' && (run || (hunted && !st.hid)) ? 1 : 0;
      if (mode === 'card') chase = 0; // the next try does not begin in the last chase
      chase += (c1 - chase) * min(1, dt * (c1 ? 1.6 : 0.45));

      /* ---------- which of them plays ---------- */
      if (asked) now = asked[0];
      else if (mode === 'title') now = 'title';
      else if (mode !== 'play') now = cp === 20 ? 'dawn' : 'none';
      else if (st.duel) now = ['duel', 'chase', 'end'][st.duel.ph] || 'duel';
      else if (rite) now = 'rite';
      else if (X.reading?.()) now = 'grief';
      else if (chase > 0.42 && !st.cine) now = 'chase';
      else if (near > 0.12 || (foe && d < 14)) now = 'hunt';
      else now = base[0];
      if (now !== mood) {
        log(t, now);
        // it is over: a short light phrase, so that he knows he may breathe
        if ((mood === 'hunt' || mood === 'chase') && (now === 'calm' || now === 'still') && !st.cine) {
          snd.play('score_dawn', { on: 'score', g: 0.14, d: 2.6, fade: 0.3, out: 1.2, lp: 1800, v: 0.4, flat: 1 });
          log(t, 'clear');
        }
        // the chase does not fade in. It is there
        if (now === 'chase') {
          beatT = t;
          bar = [];
          barN = 0;
          drop = 8;
        } else if (mood === 'chase' || now === 'duel') beatT = t + 0.6;
        mood = now;
      }

      /* ---------- the layers ---------- */
      const L = {},
        w = 0.5 + 0.5 * sin(t * 0.13), // slow weather in the sound
        hid = st.hid ? 1 : 0,
        still = q.still || 0;
      let up = 0.22,
        down = (now === 'calm' || now === 'still') && !foe && N.k < 0.05 && N.n < 0.05 ? 1.1 : 0.3,
        beat = null,
        bk = fear;
      if (now === 'title') {
        L.low = 0.55;
        L.high = 0.16 * w;
      } else if (now === 'calm' || now === 'still') {
        const u = base[1];
        L.low = (0.18 + u * 0.75) * (0.65 + 0.35 * w);
        L.high = max(0, fear * 1.5 - 0.22) * (1 - w * 0.6) + (q.dark || 0) * u * 0.22;
        if (cp === 18) L.monk = 0.14;
        up = 0.12;
      } else if (now === 'hunt') {
        // seen: the high strings. Not seen: only the floor under him. Hiding: next to nothing, you both listen
        const k = ramp(0.15, 0.9, max(fear, near * 0.85));
        L.low = 0.5 * (1 - hid * 0.45);
        L.high = (0.25 + 0.9 * k) * (seen ? 1.15 : 0.75) * (1 - hid * 0.35);
        L.dig = k * 0.88 * (1 - hid * 0.45);
        up = 0.55;
        if (still < 0.6 && cp !== 35) beat = 'hunt'; // on the walk only feet are heard
        bk = k;
      } else if (now === 'chase') {
        const k = max(ramp(9, 2, d), N.k, 0.35);
        // one recording with its own drum (0.75 s a beat); the pulse below keeps quiet while it plays
        L.chase = 0.5 + 0.45 * k;
        L.dig = 0.12;
        L.low = 0.15;
        up = 1.8;
        beat = 'chase';
        bk = k;
      } else if (now === 'rite') {
        // every stone that wakes adds a voice: skin, throats, bows, breath
        const B = st.wd?.B,
          p = st.wd?.s === 'rite' ? clamp(B?.p || 0) : 0,
          i = lit + (p > 0.02 ? 1 : 0), // the one that is being prayed for already stirs
          s = (n) => (lit >= n ? 1 : i >= n ? 0.25 + 0.75 * p : 0);
        L.low = 0.42;
        L.monk = 0.8 * s(2) * (0.75 + 0.25 * p);
        L.strings = 0.72 * s(3) * (0.55 + 0.45 * p);
        L.choir = 0.85 * s(4);
        L.high = near * 0.7;
        L.dig = chase * 0.5 + ramp(0.5, 1, near) * 0.3;
        up = 0.3;
        bk = clamp(0.1 + lit * 0.14 + p * 0.3 + chase * 0.25);
        if (lit || p > 0.02) beat = 'heart';
        if (lit > lastN) log(t, 'stone ' + lit);
      } else if (now === 'duel' && st.cine) {
        // four bells, a rope of light on each arm. The bells have the word
        L.monk = 0.5;
        L.low = 0.4;
        up = 0.5;
      } else if (now === 'duel') {
        endT = 0;
        L.monk = 0.7;
        L.strings = 0.35 + 0.35 * near;
        L.dig = 0.4 + 0.5 * chase;
        L.panic = chase * 0.45;
        L.choir = 0.3 * w;
        up = 0.9;
        beat = 'duel';
        bk = max(chase, near);
      } else if (now === 'end') {
        // teeth in his arm, and the clock. Everything grows until it is cut
        const k = max(clamp((st.hold || 0) / 100), clamp((endT += dt) / 40));
        L.choir = 0.45 + 0.4 * k;
        L.monk = 0.5 + 0.5 * k;
        L.panic = k * 0.6;
        up = 0.5;
        beat = 'heart';
        bk = 0.35 + 0.65 * k;
      } else if (now === 'grief') {
        L.grief = 0.85;
        up = 0.16;
      } else if (now === 'dawn') {
        L.dawn = 0.7;
        up = 0.08;
        down = 0.15;
      }
      lastN = lit;

      /* ---------- silence ---------- */
      // now and then it stops for no reason at all, and nothing comes. After that no silence can be trusted
      if (mode === 'play' && !foe && (now === 'calm' || now === 'hunt') && !st.cine && near < 0.25 && !snd.spoken())
        lull -= dt;
      if (lull < 0) {
        lull = 55 + random() * 80;
        snd.hush(2.6 + random() * 3, 7, 0.75);
        log(t, 'false silence');
      }
      const hush = snd.hushed();
      if (hush > 0.6 && out > 0.02) {
        out = 0;
        back = 0;
        bus.gain.cancelScheduledValues(t);
        bus.gain.setTargetAtTime(0, t, 0.018);
        for (const n in lay) lay[n].v *= 0.25;
        fear *= 0.75;
        log(t, 'cut');
      } else if (!hush && out < 1) {
        // like lifting your head out of water. A chase comes back at once
        back += dt;
        out = min(1, out + dt * (now === 'chase' ? 1.6 : 0.24));
        bus.gain.setTargetAtTime(out * out, t, 0.06);
        if (back === dt) log(t, 'back');
      }
      talk += ((snd.ducked ? 1 - snd.ducked * 0.75 : snd.spoken() ? 0.55 : 1) - talk) * min(1, dt * 5);

      /* ---------- hands on the faders ---------- */
      let sum = 0;
      for (const n of LAYERS) {
        const a = L[n] || 0,
          o = (lay[n] ||= { h: null, v: 0, q: 0 });
        o.v += (a - o.v) * min(1, dt * (a > o.v ? up : max(down, now === 'chase' ? 0.8 : 0)));
        if (o.v < 0.004 && a > 0.01) o.v = 0.004;
        sum += o.v;
        if (o.h?.dead) o.h = null;
        if (a > 0.01 || o.v > 0.01) {
          o.q = 0;
          if (!o.h) {
            const h = snd.play('score_' + n, {
              on: 'score',
              loop: 1,
              track: 1,
              flat: 1,
              g: 1,
              off: n === 'chase' ? 0.12 : random() * 6, // it begins on a beat
              lp: 12000,
              v: n === 'choir' || n === 'monk' ? 0.35 : 0.12,
            });
            if (h?.g) {
              h.g.gain.cancelScheduledValues(t);
              h.g.gain.setValueAtTime(0, t);
              o.h = h;
              if (n === 'chase') o.v = a;
            }
          }
        } else if (o.h && (o.q += dt) > (n === 'dig' || n === 'chase' || n === 'panic' ? 1.5 : 4)) {
          o.h.stop(0.5);
          o.h = null;
          o.v = 0;
        }
        if (o.h) {
          // the same bow speaks darker when he is far and opens up when he comes
          const cut =
            n === 'high' || n === 'dawn' || n === 'choir'
              ? 9000
              : n === 'low'
                ? 500 + fear * 900
                : 700 + o.v ** 1.5 * 6500;
          o.h.set(
            o.v * talk,
            n === 'high' ? sin(t * 0.17) * 0.5 : n === 'choir' ? sin(t * 0.11) * 0.3 : 0,
            cut,
          );
          if (n === 'panic')
            o.h.s?.playbackRate.setTargetAtTime(1 + chase * 0.05 + sin(t * 0.9) * 0.012, t, 0.3);
        }
      }
      tension = sum;
      snd.scored = true;
      snd.beat = beat && (now === 'rite' || now === 'end' || now === 'chase' || now === 'duel') ? 1 : 0;

      /* ---------- the pulse ---------- */
      if (beat && !hush && out > 0.05) {
        if (beatT < t) beatT = t + 0.02;
        for (let i = 0; i < 6 && beatT < t + 0.14; i++) beatT += (beat === 'chase' && lay.chase?.h ? 0.75 : PULSE[beat](beatT, clamp(bk))) || 1;
      } else beatT = max(beatT, t + 0.4);
    },
  };
  return S;
}
