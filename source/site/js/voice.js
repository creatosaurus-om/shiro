// The recorded voices. voices/import.cjs cuts and treats them (site/voice/<id>.mp3, listed in clips.js); here they get their place
// in the room, their left and right, and the mouths that move with them.
// A line without a recording is only written. Genzo and the child then leave a breath or a whisper, never a machine's voice.
import { CLIPS } from './clips.js';
import { LINES } from './lines.js';
const { min, max, sin, cos, atan2, hypot, abs, random, floor } = Math;

// how far each mouth is open right now, 0 to 1. -1: no recording is playing, the actor mumbles by himself
export const lips = { H: -1, G: -1, S: -1 };

// seconds until its last word is out (the echo may go on), or 0 while there is no recording
export const lineLength = (id) => (CLIPS[id] ? CLIPS[id][2] : 0);

// real sounds from the library that may stand where a voice is missing: [names, loudness, longest seconds]
const AIR = {
    G: [['breath_out'], 0.55, 3],
    C: [['whisper1', 'whisper2', 'whisper3'], 0.3, 1.8],
    K: [['phone_static'], 0.2, 3],
  },
  SPECIAL = {
    G06: [['hum_mouth'], 0.7, 4.4],
    G27: [['choke1'], 0.35, 2.5], // the scream itself is snd.burn()
    G28: [['breath'], 0.6, 6.5],
    G29: [['scream1'], 0.8, 3],
    G30: [['groan3'], 0.35, 2.2],
    G24: [['scream3'], 0.6, 2.4],
    G26: [['choke2'], 0.6, 1.8],
    C13: [['child_laugh1', 'child_laugh2', 'child_laugh3'], 0.5, 2.6],
    C14: [['child_hum'], 0.4, 5],
  };
// who is heard from a fixed side of Shiro: [angle from straight ahead, distance]
const SIDE = { C09: [1.45, 1.5], C10: [-1.45, 1.5], C11: [Math.PI, 1.4], F03: [2.8, 1.2], C05: [2.6, 0.8] };
const PHONE = /^(K0[1-5]|F04)$/; // out of a receiver: no room, no side
// whispers: a little closer to the ear, and the music steps further back
const SOFT = /^(H(24|25|72|73|74|77|78|79|80|89|92|96|99|10[2-4]|110|120)|G0[13]|G12|G26|F03)$/;
export const LOUD = /^(G19|G2[0-5]|G27|G29|H58|H60|H62|H81|H8[678])$/;

export function makeVoices(snd, info) {
  let AC, out, send, tone, conv, room;
  let held = false; // the game is paused
  const live = [],
    bufs = new Map();
  const start = () => {
    if (!snd.master) return false;
    if (AC) return true;
    AC = snd.master.context;
    out = AC.createGain();
    out.gain.value = 1.15;
    // the sound engine's own speech bus has the room of the place in it. Without one, a small room of our own
    const bus = snd.bus?.('speech');
    out.connect(bus || snd.master); // past the compressor of the effects: a slammed door must not swallow a word
    if (bus) {
      out.gain.value = 1;
      return true;
    }
    send = AC.createGain();
    tone = AC.createBiquadFilter();
    tone.type = 'lowpass';
    conv = AC.createConvolver();
    send.connect(tone).connect(conv).connect(out);
    return true;
  };
  // [seconds, how dull, how much] for each kind of place
  const ROOMS = {
    house: [0.55, 2600, 0.1],
    long: [1.9, 1900, 0.24],
    maze: [1.5, 2200, 0.24],
    woods: [1.1, 1500, 0.09],
    open: [0.35, 1800, 0.04],
  };
  const setRoom = (n) => {
    if (!send || n === room || !ROOMS[n]) return;
    room = n;
    const [s, f, k] = ROOMS[n],
      N = floor(s * AC.sampleRate),
      b = AC.createBuffer(2, N, AC.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = b.getChannelData(c);
      let e = 0;
      for (let i = 0; i < N; i++) {
        // among trees the answer comes late and in pieces
        const q = i / N,
          g = n === 'woods' ? (q < 0.07 ? 0 : random() < 0.02 ? 4 : 0.35) : 1;
        d[i] = (random() * 2 - 1) * Math.exp(-6.9 * q) * g;
        e += d[i] * d[i];
      }
      for (let i = 0; i < N; i++) d[i] /= Math.sqrt(e);
    }
    conv.buffer = b;
    tone.frequency.value = f;
    send.gain.value = k;
  };
  const bytes = async (dir, bag, n) => {
    if (globalThis[bag]) {
      const t = atob(globalThis[bag][n]),
        a = new Uint8Array(t.length);
      for (let i = 0; i < t.length; i++) a[i] = t.charCodeAt(i);
      return a.buffer;
    }
    return (await fetch(dir + '/' + n + '.mp3')).arrayBuffer();
  };
  // the sound, and how loud it is 60 times a second, for the mouth
  const load = (dir, bag, n) => {
    const k = dir + n;
    let p = bufs.get(k);
    if (p) bufs.delete(k);
    else {
      p = bytes(dir, bag, n)
        .then((a) => AC.decodeAudioData(a))
        .then((b) => {
          const d = b.getChannelData(0),
            w = floor(b.sampleRate / 60),
            e = [];
          for (let i = 0; i + w <= d.length; i += w) {
            let s = 0;
            for (let j = i; j < i + w; j += 2) s += d[j] * d[j];
            e.push(Math.sqrt((2 * s) / w));
          }
          const top = [...e].sort((x, y) => x - y)[floor(e.length * 0.94)] || 1;
          return { b, e: e.map((v) => min(1, max(0, v / top - 0.08) ** 0.8)) };
        });
      p.catch(() => bufs.delete(k));
    }
    bufs.set(k, p);
    if (bufs.size > 24) bufs.delete(bufs.keys().next().value);
    return p;
  };
  const end = (v, s = 0.09) => {
    if (v.dead) return;
    v.dead = true;
    if (!v.g) return;
    v.g.gain.setTargetAtTime(0, AC.currentTime, s / 3);
    v.src.forEach((q) => {
      try {
        q.stop(AC.currentTime + s + 0.05);
      } catch {}
    });
  };
  // where the voice comes from, seen from the camera: [angle, distance], or null for "right here"
  const from = (v) => {
    const L = info.ear();
    if (v.side !== undefined) return typeof v.side === 'number' ? [v.side * 1.35, 2] : v.side;
    const p = v.pos || (L.cine ? null : info.body(v.k));
    if (!p) return null;
    const dx = p.x - L.x,
      dz = p.z - L.z;
    // the camera looks along (sin yaw, cos yaw), so his right hand is at smaller angles
    return [L.yaw - atan2(dx, dz), hypot(dx, dz)];
  };
  const aim = (v, now) => {
    const q = from(v),
      t = AC.currentTime,
      set = (p, x) => (now ? (p.value = x) : p.setTargetAtTime(x, t, 0.08)),
      d = q ? q[1] : 0,
      // the words must always arrive; distance only takes the edge off
      k = q ? max(v.k === 'G' ? 0.5 : 0.42, 1.12 - d * 0.055) : 1;
    set(v.near.gain, min(1, k));
    v.pan.forEach((p, i) => {
      const a = q ? q[0] : 0,
        w = v.round ? v.t * 1.3 + (i * 2 * Math.PI) / v.pan.length : a,
        // someone who stands on top of him is not left or right
        n = v.round ? 1 : q ? min(1, d / 1.2) : 0;
      set(p.positionX, sin(w) * n);
      set(p.positionZ, v.round || q ? -cos(w) * (n || 1) : -1);
    });
  };
  const fire = async (v, dir, bag, n, gain, longest) => {
    live.push(v);
    let s;
    try {
      s = await load(dir, bag, n);
    } catch {
      v.dead = true;
      return;
    }
    if (v.dead) return;
    setRoom(info.room());
    const t = AC.currentTime,
      g = (v.g = AC.createGain()),
      near = (v.near = AC.createGain());
    v.round = v.id === 'G21';
    v.e = s.e;
    v.t0 = t;
    v.dur = min(s.b.duration, longest || 99);
    g.gain.value = gain;
    if (longest && longest < s.b.duration) g.gain.setTargetAtTime(0, t + longest - 0.4, 0.12);
    g.connect(near);
    near.connect(out);
    if (send && !PHONE.test(v.id)) near.connect(send);
    v.pan = [];
    v.src = [];
    for (let i = 0; i < (v.round ? 3 : 1); i++) {
      const q = AC.createBufferSource(),
        p = AC.createPanner();
      p.panningModel = v.k === 'H' || v.k === 'S' ? 'equalpower' : 'HRTF';
      p.distanceModel = 'linear';
      p.rolloffFactor = 0;
      q.buffer = s.b;
      q.detune.value = v.round ? (i - 1) * 45 : 0;
      const c = AC.createGain();
      c.gain.value = v.round ? 0.62 : 1;
      q.connect(p).connect(c).connect(g);
      q.start(t + i * 0.17);
      v.pan.push(p);
      v.src.push(q);
    }
    v.t = 0;
    aim(v, true);
    if (held) (v.src.forEach((q) => (q.playbackRate.value = 0)), (v.held = t)); // it was still loading when the game stopped
  };
  const me = {
    on: true,
    // id: the line. who: the name that is shown. at: -1 to 1 (left to right) or {x, z} when nobody stands there
    say(id, who, at) {
      if (!me.on || !LINES[id] || !start()) return;
      const k = /^Hana$/.test(who || '') ? 'H' : id[0],
        clip = !!CLIPS[id],
        v = { id, k, clip, t: 0 };
      if (at !== undefined && at !== null) at.x === undefined ? (v.side = at) : (v.pos = at);
      else if (SIDE[id] && !info.ear().cine) v.side = SIDE[id];
      // one mouth, one line. Two people may speak over each other
      for (const o of live) if (o.k === k) end(o, 0.12);
      if (clip) fire(v, 'voice', 'VOX', id, LOUD.test(id) ? 1.1 : SOFT.test(id) ? 1.3 : 1);
      else {
        const a = SPECIAL[id] || (/^K(0[6-9]|1)/.test(id) ? null : AIR[k]);
        if (a) fire(v, 'snd', 'SND', a[0][floor(random() * a[0].length)], a[1], a[2]);
      }
    },
    hush(s = 0.12) {
      page = null;
      for (const v of live) end(v, s);
    },
    // the diary is read aloud, line after line, while it is open
    read(ids) {
      if (!start()) return;
      page = { ids: ids.filter((i) => CLIPS[i]), i: -1, wait: 0.7 };
    },
    get reading() {
      return page?.now || '';
    },
    speaking: () => live.some((v) => v.clip && !v.dead),
    pause(p) {
      held = p;
      if (!AC) return;
      const t = AC.currentTime;
      for (const v of live)
        if (v.src && !v.dead) {
          v.src.forEach((q) => (q.playbackRate.value = p ? 0 : 1));
          if (p) v.held = t;
          else if (v.held) ((v.t0 += t - v.held), (v.held = 0));
        }
    },
    tick(dt) {
      lips.H = lips.G = lips.S = -1;
      if (!AC) return;
      let duck = 0;
      for (let i = live.length - 1; i >= 0; i--) {
        const v = live[i];
        if (!held && v.src) {
          v.t = AC.currentTime - v.t0;
          if (v.t > v.dur + (v.round ? 0.4 : 0.05)) v.dead = true;
        }
        if (v.dead) {
          live.splice(i, 1);
          continue;
        }
        if (!v.src) continue;
        aim(v);
        if (!v.clip) continue;
        duck = max(duck, LOUD.test(v.id) ? 0.35 : SOFT.test(v.id) ? 0.8 : 0.6);
        // the lips are a touch early, as in life
        if (v.k in lips) lips[v.k] = v.e[min(v.e.length - 1, max(0, floor((v.t + 0.03) * 60)))] || 0;
      }
      snd.duck?.(duck);
      if (duck) snd.talking?.(0.25);
      if (page && !live.some((v) => !v.dead) && (page.wait -= dt) < 0) {
        const id = page.ids[++page.i];
        page.now = id || '';
        page.wait = 0.55;
        if (id) me.say(id, '', 0);
        else page = null;
      }
    },
    // for testing
    live,
  };
  let page = null;
  return me;
}
