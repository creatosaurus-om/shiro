// How the dead man moves. haunt(w) takes a walker (real.js) and gives it ways of moving that any scene can choose:
//   w.mode   'walk'  heavy; the right leg drags, the head hangs to one side (this is also what an unset mode means)
//            'hunt'  too fast; the trunk does not move at all while the legs stride, and he jerks
//            'crawl' on hands and feet, knees and elbows above his back, the head turned upside down
//            'still' a corpse on its feet: no breath. With w.watch only the head comes round, further than a neck goes
//            'glide' he does not step. The toes trail and the cloth drags behind him
//   w.twitch 0..1    on top of any of them
//   w.watch  true    his head follows w.eye ({x, z, y}: Shiro, unless a scene sets something else)
//   w.turned         on all fours: how far round the head is (radians); without it it goes round by itself
//   w.down           0..1: how far down he is, when a scene wants to lead it by hand (getting up slowly)
//   w.ahead          on all fours: metres his whole body lies further in front of the place where he is
//   w.walk()         takes all of this back
//   w.steps          counts the feet that have come down; w.foot is the one that did (0 = right, the one that drags)
// Everything blends by itself. The feet stand on the floor: they follow the ground he really covers, in any direction,
// so a scene may move him with go(), place() or by setting x and z. Backwards works too.
import * as THREE from 'three';
import { mix, smooth, clamp } from './sdf.js';
const { sin, cos, atan2, asin, acos, hypot, max, min, abs, sign, PI, random, sqrt, exp } = Math,
  wrap = (a) => ((((a + PI) % (2 * PI)) + 2 * PI) % (2 * PI)) - PI,
  V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z),
  Q = () => new THREE.Quaternion();

/* ---------- the ways he stands on two feet, as numbers. They are mixed, so there is always a way from one to the other ----------
   len: metres of one full cycle at walking pace, grow: how much longer it gets with speed, duty: share of the cycle a foot is down
   (right, left), lift: of the foot (right, left), low: how deep he sinks into his knees, bob/roll/lurch: what the trunk does,
   lean, tilt: of the head, sway: arms, neck: how far the head may turn, quick: how fast, air: breath and small life, hang: cloth */
const WAY = {
  walk: {
    len: 1.02,
    grow: 0.26,
    dutyR: 0.5,
    dutyL: 0.7,
    liftR: 0.012,
    liftL: 0.075,
    back: -0.1,
    out: 0.55,
    low: 0.028,
    bob: 0.042,
    roll: 0.075,
    lurch: 0.05,
    lean: 0.1,
    tilt: 0.24,
    drop: 0.1,
    sway: 0.3,
    neck: 1.75,
    quick: 3.4,
    air: 1,
    hang: 1,
    jerk: 0.12,
  },
  hunt: {
    len: 1.12,
    grow: 0.2,
    dutyR: 0.44,
    dutyL: 0.46,
    liftR: 0.17,
    liftL: 0.17,
    back: -0.05,
    out: 0.12,
    low: 0.055,
    bob: 0,
    roll: 0,
    lurch: 0,
    lean: 0.13,
    tilt: 0.1,
    drop: 0.02,
    sway: 0,
    neck: 1.5,
    quick: 16,
    air: 0,
    hang: 1.1,
    jerk: 1,
  },
  glide: {
    len: 0.5,
    grow: 0.2,
    dutyR: 0.5,
    dutyL: 0.5,
    liftR: 0,
    liftL: 0,
    back: -0.03,
    out: 0.05,
    low: 0.0,
    bob: 0,
    roll: 0,
    lurch: 0,
    lean: -0.03,
    tilt: 0.08,
    drop: 0.28,
    sway: 0,
    neck: 1.6,
    quick: 1.6,
    air: 0.25,
    hang: 1.9,
    jerk: 0,
    float: 1,
  },
  still: {
    len: 1.1,
    grow: 0.3,
    dutyR: 0.6,
    dutyL: 0.6,
    liftR: 0.03,
    liftL: 0.05,
    back: 0,
    out: 0.2,
    low: 0.01,
    bob: 0.01,
    roll: 0.01,
    lurch: 0,
    lean: 0.02,
    tilt: 0.16,
    drop: 0.16,
    sway: 0,
    neck: 2.75,
    quick: 1.15,
    air: 0,
    hang: 1,
    jerk: 0,
  },
};
const KEYS = [...new Set(Object.values(WAY).flatMap(Object.keys))];
const NAMES = Object.keys(WAY);

/* ---------- cloth: the long coat and the hood come after him ---------- */
export const CLOTH = { body: 0, hood: 1, dhoti: 2 }; // the parts of him that are cloth
const cloth = new WeakMap(); // material -> its uniforms. Copies get their own
const HEAD = `
#ifndef HAUNT_CLOTH
#define HAUNT_CLOTH 0
#endif
uniform vec3 uHem,uHood; uniform vec4 uRag;
vec3 ragged(vec3 p,vec3 n){
  float wave=sin(p.x*13.+p.z*9.-p.y*7.+uRag.x*5.3)+.6*sin(p.z*21.-p.x*8.+p.y*5.+uRag.x*8.1),swing=0.,k=0.;
  vec3 o=vec3(0.);
  // the body holds back the half of the cloth that is blown against it
  float held=1.-.8*smoothstep(-.02,.06,uHem.z<0.?p.z:-.08-p.z);
#if HAUNT_CLOTH==1
  // the hood, and the blanket below it
  swing=smoothstep(1.62,1.92,p.y)*smoothstep(.10,-.14,p.z)+.35*smoothstep(1.52,1.34,p.y)*smoothstep(1.1,1.34,p.y);
  o=uHood*swing;
  // room for the arms that hang under it
  o.x+=sign(p.x)*.045*smoothstep(.17,.26,abs(p.x))*smoothstep(.55,.72,p.y)*smoothstep(1.32,1.05,p.y);
  k=smoothstep(1.38,.54,p.y); k*=k*.95;
#elif HAUNT_CLOTH==2
  k=.4*smoothstep(.8,.28,p.y);
#else
  // his legs stay where they are: only what is far enough out is cloth
  k=smoothstep(1.05,.36,p.y); k*=k; k*=smoothstep(.092,.135,length(vec2(abs(p.x)-.113,p.z+.052)))*smoothstep(.30,.40,p.y);
#endif
  return o+uHem*vec3(1.,1.,held)*k*(1.+.16*wave)+vec3(n.x,0.,n.z)*wave*uRag.y*(k+swing*.2);
}`;
export function drape(m, kind) {
  const old = m.onBeforeCompile,
    key = m.customProgramCacheKey();
  m.defines = { ...m.defines, HAUNT_CLOTH: kind };
  m.customProgramCacheKey = () => key + 'drape';
  m.onBeforeCompile = function (s, r) {
    old?.call(this, s, r);
    Object.assign(s.uniforms, cloth.get(this) || cloth.get(m));
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\n#ifndef HAUNT_CLOTH\n#define HAUNT_CLOTH ${kind}\n#endif` + HEAD)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed+=ragged(position,normal);');
  };
}
const rags = () => ({
  uHem: { value: V() },
  uHood: { value: V() },
  uRag: { value: new THREE.Vector4() },
});

/* ---------- limbs ---------- */
// where two bones must point so that the end of the second comes to P. pole: the side the joint goes to. All in the parent's space
const t1 = V(),
  t2 = V(),
  t3 = V(),
  t4 = V(),
  m4 = new THREE.Matrix4(),
  q1 = Q(),
  q2 = Q(),
  q3 = Q(),
  Yn = V(0, -1, 0);
const aim = (out, dir, pole) => {
  // the limb runs along -y; its hinge (x) stands across the plane of dir and pole
  t2.copy(dir).negate().normalize();
  t3.crossVectors(pole, t2).normalize();
  t4.crossVectors(t3, t2);
  return out.setFromRotationMatrix(m4.makeBasis(t3, t2, t4));
};
function reach(l, P, pole, qu, qk) {
  // l: {p: root of the limb, a, b: lengths}
  t1.copy(P).sub(l.p);
  const d = clamp(t1.length(), abs(l.a - l.b) + 0.01, (l.a + l.b) * 0.998);
  t1.normalize();
  const c = clamp((l.a * l.a + d * d - l.b * l.b) / (2 * l.a * d), -1, 1),
    side = t4.copy(pole).addScaledVector(t1, -pole.dot(t1)).normalize().clone(),
    knee = t1
      .clone()
      .multiplyScalar(c * l.a)
      .addScaledVector(side, sqrt(1 - c * c) * l.a),
    end = t1.clone().multiplyScalar(d).sub(knee);
  aim(qu, knee, side);
  aim(q3, end, side);
  qk.copy(qu).invert().multiply(q3);
  return knee;
}

/* ---------- the whole man ---------- */
// w: {root, body, head, arms: [{u, k, h, s}], legs: [{u, k, f}], base?(dt, t)}. base lays out arms, hands and jaw first
export function haunt(w, meshes, o = {}) {
  const { root, body: b, head, arms, legs } = w,
    U = rags(),
    base = w.animate,
    P = { ...WAY.walk, float: 0 },
    W = { walk: 1, hunt: 0, glide: 0, still: 0 };
  for (const k of KEYS) P[k] ??= 0;
  for (const [m, kind] of meshes) {
    if (!cloth.has(m)) {
      if (!o.copy) drape(m, kind);
      cloth.set(m, U);
    }
  }
  head.rotation.order = 'YXZ';
  const L = legs.map((l, i) => ({
      hip: l.u.position.clone(),
      a: hypot(l.k.position.y, l.k.position.z),
      b: hypot(l.f.position.y, l.f.position.z),
      ra: atan2(l.k.position.z, -l.k.position.y), // the bones are not quite straight in the mesh
      rb: atan2(l.f.position.z, -l.f.position.y),
      x: l.u.position.x + l.k.position.x + l.f.position.x,
      s: i ? 1 : -1,
      y: l.u.position.y + l.k.position.y + l.f.position.y,
    })),
    limb = (u, k, e) => ({ p: u.position.clone(), a: k.position.length(), b: e.position.length() }),
    CL = legs.map((l) => limb(l.u, l.k, l.f)),
    CA = arms.map((m) => limb(m.u, m.k, m.h));
  let ph = random(),
    cp = random(),
    lx = NaN,
    lz = 0,
    la = 0,
    go = 0, // how much he is walking at all
    step = 0, // turning on the spot
    crawl = 0,
    hy = 0,
    hx = 0,
    hz = 0,
    roll = 0,
    rollTo = 0,
    rollIn = 0,
    tick = 0,
    tT = 0,
    jIn = 0.6,
    jT = 0,
    down = [1, 1],
    T = 0,
    sees = 0;
  const eye = V(),
    vel = V(), // over the ground, in his own directions
    hem = V(),
    hemV = V(),
    hd = V(),
    hdV = V(),
    J = [0, 0, 0, 0, 0, 0], // the jerk: body yaw, body roll, head yaw, head roll, arm, back
    dang = [
      [0, 0],
      [0, 0],
    ],
    snap = (n) => (random() - 0.5) * 2 * n;
  Object.assign(w, {
    mode: undefined,
    watch: false,
    twitch: 0,
    eye: w.eye || null,
    steps: 0,
    foot: 1,
    ahead: 0,
  });
  w.walk = () =>
    Object.assign(w, {
      mode: undefined,
      watch: false,
      twitch: 0,
      turned: undefined,
      down: undefined,
      ahead: 0,
    }); // back to the way he always goes

  w.animate = function (dt, t) {
    T += dt;
    const md = this.mode,
      crawling = md === 'crawl',
      way = WAY[md] ? md : md === 'twitch' ? 'still' : 'walk',
      tw = clamp(max(this.twitch || 0, md === 'twitch' ? 0.8 : 0)),
      S = root.scale.y || 1;
    /* what he did since the last picture */
    const first = !(lx === lx);
    let dx = first ? 0 : (this.x - lx) / S,
      dz = first ? 0 : (this.z - lz) / S,
      da = first ? 0 : wrap(this.a - la);
    if (hypot(dx, dz) > 1.1) dx = dz = da = 0;
    lx = this.x;
    lz = this.z;
    la = this.a;
    const sa = sin(this.a),
      ca = cos(this.a),
      e1 = 1 - exp(-dt * 14),
      id = 1 / max(dt, 0.004);
    vel.x += (clamp((dx * ca - dz * sa) * id, -7, 7) - vel.x) * e1;
    vel.z += (clamp((dx * sa + dz * ca) * id, -7, 7) - vel.z) * e1;
    const sp = hypot(vel.x, vel.z);
    // everything that belongs to the living walk is asked to stand; the rest (arms, fingers, jaw) stays its business
    const v = this.v;
    this.v = 0;
    base.call(this, dt, t);
    this.v = v;
    const lean0 = this.pose.lean || 0;

    /* ---- which way ---- */
    const kb = 1 - exp(-dt * (way === 'hunt' ? 9 : 4.5));
    for (const n of NAMES) W[n] += ((n === way ? 1 : 0) - W[n]) * kb;
    for (const k of KEYS) {
      let q = 0;
      for (const n of NAMES) q += W[n] * (WAY[n][k] || 0);
      P[k] = q;
    }
    crawl += clamp((crawling ? 1 : 0) - crawl, -dt * 2.2, dt * 2.8);
    if (o.snap && dt > 0.04) crawl = crawling ? 1 : 0;
    if (this.down !== undefined) crawl = this.down;
    const K = crawl * crawl * (3 - 2 * crawl);

    /* ---- jerks: two or three pictures long, then as if nothing had been ---- */
    const jk = max(P.jerk * smooth(0.4, 2, sp) * (1 - K * 0.4), tw, K * 0.5 * smooth(0.3, 1.5, sp));
    if (jT > 0) {
      if ((jT -= dt) <= 0) {
        J.fill(0);
        if (tw > 0.3 && random() < tw * 0.7) jIn = 0.03 + random() * 0.09; // they come in bursts
      }
    } else if (jk > 0.02 && (jIn -= dt * (0.3 + jk)) <= 0) {
      jIn = 0.35 + random() * (tw > 0.5 ? 0.7 : 1.3);
      jT = 0.035 + random() * 0.035;
      const a = 0.35 + 0.65 * jk;
      J[0] = snap(0.2) * a;
      J[1] = snap(0.11) * a;
      J[2] = snap(0.75) * a;
      J[3] = (random() < 0.5 ? -1 : 1) * (0.25 + random() * 0.45) * a;
      J[4] = snap(0.42) * a;
      J[5] = sp > 1 ? random() * 0.16 : 0; // he hangs in the air a moment, and is where he should be again
    }
    const tr = tw * 0.02;

    /* ---- feet ---- */
    const turning = min(1, abs(da) * id * 0.5) * (P.float > 0.5 ? 0 : 1);
    step += (turning * (1 - smooth(0.1, 0.4, sp)) - step) * (1 - exp(-dt * 8));
    go += (smooth(0.06, 0.4, sp) - go) * (1 - exp(-dt * 10));
    const len = P.len + P.grow * max(0, sp - 1),
      ph0 = ph;
    ph += dt * (sp / len + step * 0.9);
    if (ph0 !== ph) ph %= 1;
    const mv = max(go, step * 0.6),
      A2 = PI * 2,
      // the bad leg takes his weight for a moment only, and he falls off it onto the good one
      wave = sin((ph - 0.12) * A2),
      dip = sin((ph + 0.02) * A2);
    b.position.set(
      -wave * P.roll * 0.42 * mv,
      -P.low * (0.45 + 0.55 * mv) -
        0.035 * smooth(2.4, 4.2, sp) * (1 - P.float) -
        P.bob * mv * max(0, dip) +
        (P.float ? P.float * (0.085 + 0.012 * sin(T * 0.7)) * (0.3 + 0.7 * go) : 0),
      P.lurch * mv * sin((ph + 0.3) * A2),
    );
    b.rotation.set(
      lean0 +
        0.05 +
        P.lean * (0.35 + 0.65 * go) +
        P.lurch * 1.1 * mv * max(0, sin((ph + 0.24) * A2)) -
        clamp(-vel.z * 0.09, 0, 0.16),
      J[0] + P.roll * 1.5 * mv * sin((ph + 0.1) * A2),
      J[1] + wave * P.roll * mv + clamp(-vel.x * 0.05, -0.1, 0.1) + snap(tr) * 0.4,
    );
    b.updateMatrix();
    const inv = m4.copy(b.matrix).invert().clone(),
      bp = b.rotation.x;
    legs.forEach((l, i) => {
      const g = L[i],
        duty = i ? P.dutyL : P.dutyR,
        lift = i ? P.liftL : P.liftR,
        bad = i ? 0 : (P.dutyL - P.dutyR) * 5,
        p = (ph + (i ? 0 : 0.5)) % 1,
        tr0 = duty * len * go,
        mid = P.back * (i ? 0.15 : 1) * go;
      let z, up, pt;
      if (p < duty) {
        const q = p / duty;
        z = mid + tr0 * (0.5 - q);
        const e = smooth(0.68, 1, q) * go * (1 - P.float);
        up = e * 0.055;
        pt = e * 0.5 - (1 - smooth(0, 0.16, q)) * 0.22 * go * (1 - P.float) * (1 - bad);
        if (!down[i] && (go > 0.4 || step > 0.4)) {
          this.steps++;
          this.foot = i;
        }
        down[i] = 1;
      } else {
        const q = (p - duty) / (1 - duty),
          e = bad > 0.5 ? smooth(0.12, 1, q) : q * q * (3 - 2 * q);
        z = mid + tr0 * (-0.5 + e);
        up =
          sin(PI * min(1, q * 1.08)) * lift * max(go, step) +
          (1 - smooth(0, 0.3, q)) * 0.055 * go * (1 - P.float) * (1 - bad * 0.6);
        pt =
          mix(0.5, -0.24, smooth(0.1, 0.85, q)) * go * (1 - bad) + bad * 0.55 * go * (1 - smooth(0.8, 1, q));
        up += bad * 0.05 * go * (1 - smooth(0.8, 1, q));
        down[i] = 0;
      }
      // the way of the step is the way over the ground, not the way he faces
      const kx = sp > 0.05 ? vel.x / max(sp, 0.3) : 0,
        kz = sp > 0.05 ? vel.z / max(sp, 0.3) : 1,
        hang = P.float * (0.3 + 0.7 * go);
      t1.set(
        g.x * (1 + 0.12 * (1 - go)) + kx * z,
        g.y + up + hang * 0.09,
        g.hip.z + kz * z - 0.02 + (i ? 0.03 : -0.05) * (1 - go) * (1 - P.float) - hang * 0.05,
      );
      pt = mix(pt, 0.75, hang);
      t1.applyMatrix4(inv).sub(g.hip);
      const d = min(t1.length(), (g.a + g.b) * 0.998),
        al = acos(clamp((g.a * g.a + d * d - g.b * g.b) / (2 * g.a * d), -1, 1)),
        be = acos(clamp((g.b * g.b + d * d - g.a * g.a) / (2 * g.b * d), -1, 1)),
        a = atan2(-t1.z, -t1.y);
      l.u.rotation.set(a - al + g.ra, 0, asin(clamp((t1.x - (g.x - g.hip.x)) / d, -1, 1)));
      l.k.rotation.set(al + be + g.rb - g.ra, 0, 0);
      l.f.rotation.set(pt - (bp + a + be + g.rb), g.s * P.out * (i ? 0.45 : 1), 0);
    });

    /* ---- arms that nobody has given a pose hang from him like things tied on ---- */
    arms.forEach((m, i) => {
      if (this.pose[i ? 'L' : 'R']) {
        m.u.rotation.x += (i ? J[4] : -J[4]) * 0.35;
        return;
      }
      const D = dang[i],
        want =
          -bp * 0.9 +
          P.sway * go * 0.5 * sin((ph + (i ? 0.5 : 0) + 0.06) * A2) * (i ? 1 : 0.35) +
          W.hunt * go * -0.2 -
          W.glide * 0.14;
      D[1] += ((want - D[0]) * 46 - D[1] * 5.5) * min(dt, 0.04);
      D[0] = clamp(D[0] + D[1] * min(dt, 0.04), -1.2, 1.2);
      m.u.rotation.x += D[0] + (i ? J[4] : -J[4]);
      m.k.rotation.x = mix(m.k.rotation.x, -0.1 - max(0, -D[0]) * 0.4, 0.8);
      m.u.rotation.z += m.s * (0.012 + W.hunt * go * 0.1);
    });

    /* ---- head ---- */
    const e = this.eye;
    let ty = clamp(this.look, -2.4, 2.4),
      tx = this.nod + P.drop * (this.look || this.nod || this.gape ? 0.25 : 1),
      tz = P.tilt * (0.45 + 0.55 * go) * (1 - 0.8 * smooth(0, 0.3, abs(this.nod)));
    const eyeOn = (this.watch || (way === 'hunt' && !this.look)) && e;
    sees = eyeOn ? sees + dt : 0;
    let dist = 3;
    if (eyeOn) {
      // as he sees it himself: he may be lying on a wall
      eye.set(e.x, e.y === undefined ? root.position.y + 0.4 : e.y + 0.42, e.z);
      m4.makeRotationFromEuler(root.rotation).setPosition(this.x, root.position.y, this.z);
      eye.applyMatrix4(m4.invert()).divideScalar(S);
    }
    if (eyeOn) {
      dist = hypot(eye.x, eye.z);
      ty = clamp(atan2(eye.x, eye.z), -P.neck, P.neck);
      tx = this.nod + clamp(atan2(1.66 - eye.y, max(dist, 0.4)), -0.2, 0.62);
      if (abs(ty) > 1.2) tz += sign(ty) * 0.16 * (abs(ty) - 1.2); // past the shoulder it goes on, with a crick in it
    }
    if (W.still > 0.6 && eyeOn) {
      // slowly, by notches: turn, stop, turn
      if ((tT -= dt) < 0) {
        const left = ty - hy;
        tick = abs(left) < 0.03 ? 0 : sign(left) * min(abs(left), 0.16 + random() * 0.4);
        tT = sees < 0.4 ? 0.4 : 0.16 + random() * 0.42;
      }
      const s = clamp(tick, -dt * 3.4, dt * 3.4);
      hy += s;
      tick -= s;
    } else
      hy +=
        (ty - b.rotation.y * (eyeOn ? 1 : 0.7) - hy) * (1 - exp(-dt * (eyeOn ? P.quick : max(P.quick, 5))));
    hx += (tx - bp * (eyeOn ? 0.9 : 0) - 0.03 - hx) * (1 - exp(-dt * (eyeOn ? max(3, P.quick) : 6)));
    hz += (tz - hz) * (1 - exp(-dt * 5));
    const tk = this.talk > 0 ? 1 : 0;
    head.rotation.set(
      hx + tk * sin(t * 6.3) * 0.045 + sin(t * 0.9) * 0.015 * P.air - (this.gape || 0) * 0.15 + snap(tr),
      hy + J[2] + snap(tr) * 1.5,
      // the head is late: it falls over when the good leg lands
      hz + tk * sin(t * 2.7) * 0.04 + J[3] - wave * P.roll * 1.1 * mv + 0.03 * P.air * sin(t * 0.5),
    );

    /* ---- on all fours ---- */
    if (K > 0.001) {
      const f = sp > 0.08 ? 1 : 0,
        cl = 0.62 + 0.13 * sp; // metres of one round
      cp += dt * (sp / cl + step * 0.7);
      cp %= 1;
      const g2 = max(go, step),
        sw = sin(cp * A2),
        hipY = 0.43 + 0.025 * sin(cp * 2 * A2) * g2,
        pit = 1.63 + 0.05 * sin(cp * 2 * A2 + 1) * g2 - 0.12 * (1 - g2);
      // the hips stay where his feet were, and the trunk goes out in front
      q1.setFromEuler(new THREE.Euler(pit, sw * 0.16 * g2 + J[0] * 0.6, sw * 0.1 * g2 + J[1], 'YXZ'));
      t1.set(0, 0.9, -0.03).applyQuaternion(q1);
      const B1 = V(-t1.x, hipY - t1.y, -0.06 - t1.z + this.ahead);
      b.position.lerp(B1, K);
      // standing, he folds up forwards and down
      b.position.y += sin(PI * K) * -0.02;
      b.quaternion.slerp(q1, K);
      b.updateMatrix();
      const iv = m4.copy(b.matrix).invert().clone(),
        iq = b.quaternion.clone().invert();
      const kx = sp > 0.05 ? vel.x / max(sp, 0.3) : 0,
        kz = sp > 0.05 ? vel.z / max(sp, 0.3) : 1,
        place = (off, duty) => {
          const p = (cp + off) % 1;
          if (p < duty) return [duty * cl * (0.5 - p / duty) * f, 0];
          const q = (p - duty) / (1 - duty),
            e = smooth(0.15, 0.8, q);
          return [duty * cl * (e - 0.5) * f, sin(PI * smooth(0.05, 0.95, q)) * 0.13 * g2];
        };
      legs.forEach((l, i) => {
        const s = i ? 1 : -1,
          [z, up] = place(i ? 0.52 : 0.04, 0.6),
          P3 = V(
            s * (0.4 + up * 0.5) + kx * z,
            0.1 + up,
            -0.16 + this.ahead + kz * z + (i ? 0.05 : -0.07),
          ).applyMatrix4(iv),
          pole = V(s * 0.85, 1, -0.25).applyQuaternion(iq);
        reach(CL[i], P3, pole, q1, q2);
        l.u.quaternion.slerp(q1, K);
        l.k.quaternion.slerp(q2, K);
        // toes on the floor, heel up, turned out
        q3.copy(b.quaternion).multiply(q1).multiply(q2).invert();
        q1.setFromEuler(new THREE.Euler(0.75 - up * 2, s * 0.7, 0, 'YXZ'));
        l.f.quaternion.slerp(q3.multiply(q1), K);
      });
      arms.forEach((m, i) => {
        const s = i ? 1 : -1,
          [z, up] = place(i ? 0 : 0.48, 0.56),
          P3 = V(
            s * (0.4 + up * 0.4) + kx * z,
            0.075 + up,
            0.66 + this.ahead + kz * z + (i ? -0.04 : 0.05),
          ).applyMatrix4(iv),
          pole = V(s * 0.7, 1, -0.35).applyQuaternion(iq);
        reach(CA[i], P3, pole, q1, q2);
        m.u.quaternion.slerp(q1, K);
        m.k.quaternion.slerp(q2, K);
        // the palm goes flat, fingers forward and out
        q3.copy(b.quaternion).multiply(q1).multiply(q2).invert();
        q1.setFromEuler(new THREE.Euler(-1.35 + up * 2.2, s * 0.35, 0, 'YXZ'));
        m.h.quaternion.slerp(q3.multiply(q1), K);
      });
      // the head: it goes round like an owl's, by notches, until the chin is up
      if ((rollIn -= dt) < 0) {
        rollIn = 0.5 + random() * 1.5;
        rollTo = this.turned ?? (random() < 0.72 ? 2.5 + random() * 0.75 : 1.15 + random() * 0.8);
      }
      roll += clamp(rollTo - roll, -dt * 7, dt * 7);
      const hw = eyeOn ? clamp(atan2(eye.x, max(0.05, eye.z - 0.7 - this.ahead)), -1.5, 1.5) : this.look || 0,
        hp = eyeOn
          ? clamp(atan2(0.42 - eye.y, max(0.4, dist - 0.7 - this.ahead)), -0.6, 0.5)
          : 0.02 + this.nod;
      q1.setFromEuler(new THREE.Euler(hp, hw * 0.9 + J[2] * 0.5, roll + J[3], 'YXZ'));
      q1.premultiply(iq);
      head.quaternion.slerp(q1, smooth(0.25, 1, K));
    } else roll = rollTo = rollIn = 0;

    /* ---- where he is ---- */
    const back = J[5];
    root.position.x = this.x - sa * back * sign(vel.z || 1);
    root.position.z = this.z - ca * back * sign(vel.z || 1);
    root.rotation.y = this.a;

    /* ---- cloth ---- */
    q1.copy(b.quaternion).invert();
    t1.copy(Yn).applyQuaternion(q2.setFromEuler(root.rotation).invert()).applyQuaternion(q1); // down, for the coat
    t2.copy(vel).applyQuaternion(q1);
    const drag = 0.085 * P.hang * (1 + 0.6 * P.float),
      cx = clamp(-t2.x * drag, -0.2, 0.2) + clamp(da * id * -0.02, -0.08, 0.08),
      cz = clamp(-t2.z * drag, -0.34, 0.2) - 0.05 * P.float;
    const want = t3.set(cx + t1.x * 0.3, 0, cz * (1 - K) + t1.z * mix(0.45, 0.3, K));
    const h0 = min(dt, 0.033);
    for (let n = dt > 0.034 ? 2 : 1; n--;) {
      hemV.addScaledVector(t4.copy(want).sub(hem), 60 * h0).multiplyScalar(exp(-h0 * 5.5));
      hem.addScaledVector(hemV, h0);
    }
    hem.clampLength(0, 0.4);
    U.uHem.value.copy(hem);
    U.uRag.value.set(
      T,
      clamp(0.004 + sp * 0.006 + P.float * 0.01 + tw * 0.004, 0, 0.026) *
        (W.still > 0.8 && sp < 0.1 ? 0.1 : 1),
      0,
      0,
    );
    // the hood swings after the head
    const hvY = clamp((head.rotation.y - hd.y) * id, -9, 9),
      hvX = clamp((head.rotation.x - hd.x) * id, -9, 9);
    hd.set(head.rotation.x, head.rotation.y, 0);
    t3.set(-hvY * 0.012, 0, clamp(-vel.z * 0.009, -0.035, 0.02) + hvX * 0.008);
    hdV.addScaledVector(t3.sub(U.uHood.value), 90 * h0).multiplyScalar(exp(-h0 * 7));
    U.uHood.value.addScaledVector(hdV, h0).clampLength(0, 0.05);
    this.lowK = K;
  };
  return w;
}

/* ---------- copies of him that move: cheap enough for half a dozen at once ----------
   root: a clone of his body. see: what makes it more or less solid (0..1). Everything w has works here too: mode, watch, eye, twitch, pose */
export function shell(root, see, own) {
  const B = {},
    drop = [],
    mats = [];
  root.traverse((q) => {
    if (q.isBone) B[q.name] ??= q;
    else if (q.isSkinnedMesh) {
      if (q.name === 'thread' && q.bindMode === 'detached') return drop.push(q);
      if (own) {
        q.frustumCulled = true;
        q.boundingSphere = new THREE.Sphere(V(0, 1, 0), 1.9);
        q.castShadow = false;
      }
      if (CLOTH[q.name] !== undefined) mats.push([q.material, CLOTH[q.name]]);
    }
  });
  drop.forEach((q) => q.removeFromParent());
  const arms = ['R', 'L'].map((t, i) => ({
      u: B['arm' + t],
      k: B['fore' + t],
      h: B['hand' + t],
      s: i ? 1 : -1,
    })),
    legs = ['R', 'L'].map((t) => ({ u: B['leg' + t], k: B['shin' + t], f: B['foot' + t] })),
    J = arms.map(() => [0, 0.05, -0.2, 0]);
  const w = {
    root,
    B,
    body: B.body,
    head: B.head,
    jaw: B.jaw,
    arms,
    legs,
    x: 0,
    z: 0,
    a: 0,
    v: 0,
    pose: {},
    look: 0,
    nod: 0,
    talk: 0,
    gape: 0,
    place(x, z, a) {
      this.x = x;
      this.z = z;
      if (a !== undefined) this.a = a;
      this.v = 0;
      root.position.set(x, root.position.y, z);
      root.rotation.y = this.a;
    },
    turn(dt, to, k = 6) {
      this.a += wrap(to - this.a) * (1 - exp(-dt * k));
    },
    go(dt, x, z, sp) {
      const dx = x - this.x,
        dz = z - this.z,
        d = hypot(dx, dz);
      if (d < 0.06) {
        this.v = mix(this.v, 0, min(1, dt * 8));
        return true;
      }
      this.turn(dt, atan2(dx, dz));
      this.v = mix(this.v, sp, min(1, dt * 5));
      const s = min(d, this.v * dt);
      this.x += (dx / d) * s;
      this.z += (dz / d) * s;
      return false;
    },
    // 0: gone. 1: as solid as he is. It burns in and out by itself
    see(v, now) {
      this.want = v;
      if (now) see.value = v;
      if (v > 0) root.visible = true;
    },
    animate(dt, t) {
      arms.forEach((m, i) => {
        const q = this.pose[i ? 'L' : 'R'] || [-0.03, 0.05, -0.2, 0];
        for (let k = 0; k < 4; k++) J[i][k] = mix(J[i][k], q[k] || 0, 1 - exp(-dt * 6));
        m.u.rotation.set(J[i][0], 0, m.s * J[i][1]);
        m.k.rotation.set(J[i][2], 0, -m.s * J[i][3]);
        m.h.rotation.set(-0.08, 0, 0);
      });
    },
  };
  haunt(w, mats, { copy: 1 });
  const full = w.animate;
  let owe = 0,
    n = (random() * 3) | 0;
  w.animate = function (dt, t) {
    if (see && this.want !== undefined) {
      see.value += clamp(this.want - see.value, -dt * 1.25, dt * 1.6);
      if (this.want <= 0 && see.value < 0.02) root.visible = false;
    }
    owe += dt;
    // far away, or not there at all: every third picture is enough, but he never slides
    if (!root.visible && n++ % 6) return;
    if (this.far && n++ % 2) {
      root.position.x = this.x;
      root.position.z = this.z;
      return;
    }
    full.call(this, min(owe, 0.1), t);
    owe = 0;
  };
  return w;
}
