// Checkpoint 17: four statues. Hana kneels and prays; shapes come out of the trees. Most of them are lies, one is Genzo.
// The lies have no scent and make no footsteps. He has both. Smell to find him, bark to stagger him, bite to end him.
import * as THREE from 'three';
import { makePerson } from '../real.js';
import { ghostly, bloody } from '../people.js';
import { clamp, mix, smooth } from '../sdf.js';
import { slide } from '../solid.js';
import { RX } from './place.js';
const { sin, cos, atan2, hypot, PI, max, min, abs, random, floor } = Math,
  far = (a, b) => hypot(a.x - b.x, a.z - b.z),
  wrap = (a) => ((((a + PI) % (2 * PI)) + 2 * PI) % (2 * PI)) - PI,
  pick = (l) => l[(random() * l.length) | 0];

/* ================= how hard it is =================
   need: seconds of prayer. n: shapes in one round (one of them is him). shade, him: metres per second.
   burn: how much of her flame a lie puts out; at nothing the prayer breaks.
   rush: how much faster they get for the last metres. gap: seconds between rounds. down: how long he is gone
   after a bite. tear: seconds of prayer a lie steals. feint: chance that he slips round to another side when seen.
   hunt: chance that he goes for Shiro first. toss: he throws the lies at her.
   raid: seconds between lies that go to drink a lit statue. raids: how many of them at once. */
const WAVES = [
  {
    who: 'Mother',
    burn: 0.34,
    need: 33,
    n: 2,
    shade: 1.3,
    him: 1.6,
    rush: 1.7,
    gap: 9.5,
    down: 4.6,
    tear: 5,
    feint: 0,
  },
  {
    who: 'Father',
    burn: 0.3,
    need: 38,
    n: 2,
    raid: 13,
    raids: 1,
    shade: 1.4,
    him: 1.9,
    rush: 1.7,
    gap: 11,
    down: 3.8,
    tear: 4,
    feint: 1,
  },
  {
    who: 'Brother',
    burn: 0.3,
    need: 37,
    n: 2,
    raid: 11,
    raids: 1,
    shade: 1.45,
    him: 2.05,
    rush: 1.7,
    gap: 11,
    down: 3.4,
    tear: 4,
    feint: 0,
    dark: 1,
  },
  {
    who: 'Yuki',
    burn: 0.13,
    need: 40,
    n: 3,
    raid: 11,
    raids: 2,
    shade: 1.15,
    him: 2.4,
    rush: 1.7,
    gap: 13,
    down: 3.2,
    tear: 2.5,
    feint: 0.35,
    hunt: 0.55,
    toss: 1,
  },
];
const EASE = 0.9, // after two failures on one statue everything gets this much slower, each time
  KNIFE = 2, // seconds between his arm going up and the blade coming down
  STAGGER = 0.9,
  BARK = 3.3, // how far a bark reaches
  BITE = 1.45,
  FROM = 12.5, // how far away they appear
  SEAT = 1.9, // how far from the stone she kneels
  POOL = 2.8, // radius of a safe light
  VERSES = 5, // the prayer has five verses; what is finished cannot be torn away
  SHADES = 6,
  DRAIN = 9, // seconds a lie needs to drink a lit statue dry
  HOWL = 6, // how far a howl reaches
  HOWL_WAIT = 16;
const DARK = 'The lies put out her flame. One bite ends a lie.',
  LOST = [
    'Only he leaves a red trail. Smell before you run.',
    'The lies make no sound. Listen for his heavy steps.',
    'It is too dark to look. Turn where the child tells you.',
    'He wants you first. When he is close, bark, then bite.',
  ];
// what is said, with the ids of voices/script.txt
const LINES = {
  H75: ['Hana', 4.6],
  H76: ['Hana', 5],
  H77: ['Hana', 5],
  H78: ['Hana', 5.2],
  H79: ['Hana', 5.2],
  H80: ['Hana', 3],
  H81: ['Hana', 1.4],
  H82: ['Hana', 2.2],
  H83: ['Hana', 2],
  H84: ['Hana', 2.6],
  G16: ['Genzo', 4.6],
  G17: ['Genzo', 1.4],
  G18: ['Genzo', 1.4],
  G19: ['Genzo', 1.6],
  G20: ['Genzo', 2.6],
  G21: ['Genzo', 3.2],
  K13: ['Grandmother Kiku', 3],
  C09: ['A child', 1.9],
  C10: ['A child', 1.8],
  C11: ['A child', 1.8],
  C12: ['A child', 2.4],
};

export function makeBattle(h, R, next) {
  const { st, X, D, C, H2, man, snd } = h,
    P = R.place,
    { scene } = X,
    S = (n, ...a) => snd[n]?.(...a),
    pan = (q) => clamp(-sin(atan2(q.x - D.x, q.z - D.z) - C.yaw) * 0.95, -0.95, 0.95),
    near = (q, r = 9) => clamp(1.15 - far(q, D) / r, 0.12, 1),
    key = (d, t) => (X.touch ? t : d),
    speak = (id) => LINES[id] && X.say(LINES[id][0], id, LINES[id][1], true);

  /* ================= the shapes ================= */
  let L = null, // the lies
    on = false;
  const him = { w: man, real: true, on: false, u: null, H: [], jit: 0 };
  // on all fours or upright; the ones that are fast hunt, the others do not seem to walk at all (haunt.js)
  const low = (w) => {
    w.eye = H2;
    w.mode = w.low ? 'crawl' : w.v > 2.1 ? 'hunt' : 'glide';
    if (w.tiltZ) w.head.rotation.z += w.tiltZ;
  };
  {
    const base = man.animate;
    man.animate = function (dt, t) {
      base.call(this, dt, t);
      if (on) low(this);
    };
  }
  const nonBone = (b) => b.children.filter((c) => !c.isBone && !c.isSkinnedMesh);
  function build() {
    if (L) return;
    const own = {};
    man.root.traverse((o) => o.isBone && (own[o.name] = nonBone(o)));
    L = [...Array(SHADES)].map(() => {
      const w = makePerson({ hair: 'hood', grip: 2, size: 1.1 });
      // whatever has been put on him elsewhere (the knife, new wounds) must be on them too, or it gives him away
      w.root.traverse((o) => {
        if (!o.isBone || !own[o.name]) return;
        const have = nonBone(o).length;
        own[o.name].slice(have).forEach((c) => o.userData.add || (o.userData.more ||= []).push(c));
      });
      w.root.traverse((o) => {
        const m = o.userData.more;
        if (m) {
          delete o.userData.more;
          m.forEach((c) => c.type !== 'PointLight' && o.add(c.clone()));
        }
      });
      if (w.blood) bloody(w.blood).value = 0.75;
      const u = ghostly(w);
      w.root.traverse((o) => {
        if (!o.isSkinnedMesh) return;
        o.layers.set(1); // the puddles do not show them. Only he has a reflection
        o.frustumCulled = true;
        o.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 1.7);
      });
      w.root.visible = false;
      scene.add(w.root);
      return { w, on: false, u, v: 0, H: [], jit: random() * 6 };
    });
  }
  const all = () => (him.on ? [him] : []).concat(L ? L.filter((q) => q.on) : []),
    alive = () => all().filter((q) => q.s !== 'die');

  /* ================= what the nose sees: a red line along the ground, everywhere he has walked ================= */
  const RN = 150,
    rg = new THREE.BufferGeometry(),
    rp = new Float32Array(RN * 6),
    rc = new Float32Array(RN * 8);
  rg.setAttribute('position', new THREE.BufferAttribute(rp, 3));
  rg.setAttribute('color', new THREE.BufferAttribute(rc, 4));
  {
    const ix = [];
    for (let i = 0; i < RN - 1; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    rg.setIndex(ix);
  }
  const ribbon = new THREE.Mesh(
    rg,
    new THREE.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      side: 2,
      blending: THREE.AdditiveBlending,
      polygonOffset: true,
      polygonOffsetFactor: -6,
      fog: false,
    }),
  );
  ribbon.frustumCulled = false;
  ribbon.visible = false;
  ribbon.renderOrder = 8;
  scene.add(ribbon);
  let scentK = 0;
  function drawTrail(dt) {
    scentK = max(D.smell, scentK - dt / 1.1); // it stays in the nose for a moment
    const H = him.H,
      a = him.on ? 1 : (him.fade = max(0, (him.fade || 0) - dt));
    if (him.on) him.fade = 1;
    ribbon.visible = scentK > 0.03 && H.length > 1 && a > 0;
    if (!ribbon.visible) return;
    const n = min(RN, H.length);
    let j = 0;
    for (let i = 0; i < RN; i++) {
      const k = max(0, H.length - 1 - min(i, n - 1)),
        p = H[k],
        q = H[max(0, k - 1)],
        r = H[min(H.length - 1, k + 1)],
        dx = r[0] - q[0],
        dz = r[1] - q[1],
        l = hypot(dx, dz) || 1,
        wv = 0.05 * sin(k * 0.9 + h.T * 2.1),
        wd = (0.09 + 0.05 * sin(k * 1.7 + h.T * 3)) * (1 + scentK * 0.6),
        f = i < n ? a * scentK * (1 - i / RN) * (0.62 + 0.38 * sin(k * 0.21 - h.T * 3) ** 2) : 0;
      for (const s of [-1, 1]) {
        rp[j * 3] = p[0] + (-dz / l) * (s * wd + wv);
        rp[j * 3 + 1] = 0.085;
        rp[j * 3 + 2] = p[1] + (dx / l) * (s * wd + wv);
        rc[j * 4] = 1.15 * f;
        rc[j * 4 + 1] = 0.035 * f;
        rc[j * 4 + 2] = 0.03 * f;
        rc[j * 4 + 3] = 1;
        j++;
      }
    }
    rg.attributes.position.needsUpdate = rg.attributes.color.needsUpdate = true;
  }
  const mark = (q) => {
    const e = q.H[q.H.length - 1];
    if (!e || hypot(e[0] - q.w.x, e[1] - q.w.z) > 0.22) q.H.push([q.w.x, q.w.z]);
    if (q.H.length > RN) q.H.shift();
  };

  /* ================= ash: what they turn into ================= */
  const AN = 420,
    ag = new THREE.BufferGeometry(),
    ap = new Float32Array(AN * 3).fill(-50),
    ac = new Float32Array(AN * 4),
    AS = [...Array(AN)].map(() => ({ t: 0, d: 1, v: [0, 0, 0], c: [0, 0, 0] }));
  ag.setAttribute('position', new THREE.BufferAttribute(ap, 3));
  ag.setAttribute('color', new THREE.BufferAttribute(ac, 4));
  const flake = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 32;
    const x = c.getContext('2d');
    // a torn scrap of burnt paper, out of focus
    x.filter = 'blur(1.6px)';
    x.fillStyle = '#fff';
    x.beginPath();
    for (let i = 0; i < 9; i++)
      x.lineTo(16 + sin(i * 0.7) * (5 + ((i * 37) % 7)), 16 + cos(i * 0.7) * (4 + ((i * 23) % 9)));
    x.fill();
    return new THREE.CanvasTexture(c);
  })();
  const ash = new THREE.Points(
    ag,
    new THREE.PointsMaterial({
      size: 0.05,
      map: flake,
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      sizeAttenuation: true,
    }),
  );
  ash.frustumCulled = false;
  ash.visible = false;
  ash.layers.set(1);
  scene.add(ash);
  // the cold that comes with them: a breath of pale mist, so that a black shape can be seen against the night
  const mistT = (() => {
      const c = document.createElement('canvas');
      c.width = c.height = 64;
      const x = c.getContext('2d'),
        g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
      g.addColorStop(0, 'rgba(255,255,255,1)');
      for (let i = 1; i <= 8; i++)
        g.addColorStop(
          i / 8,
          `rgba(255,255,255,${(Math.exp(-((i / 8) ** 2) * 4.2) * (1 - (i / 8) ** 6)).toFixed(3)})`,
        );
      x.fillStyle = g;
      x.fillRect(0, 0, 64, 64);
      return new THREE.CanvasTexture(c);
    })(),
    mists = [...Array(SHADES + 1)].map(() => {
      const m = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: mistT,
          color: 0x7f9dc4,
          transparent: true,
          depthWrite: false,
          opacity: 0,
        }),
      );
      m.visible = false;
      m.layers.set(1);
      scene.add(m);
      return m;
    });
  function mist(m, q, dt) {
    const o = q && q.s !== 'die' && q.s !== 'arc' && !st.cine ? 1 : 0;
    m.k = mix(m.k || 0, o, min(1, dt * 3));
    m.visible = m.k > 0.02;
    if (!q || !m.visible) return;
    const c = X.cam.position,
      a = atan2(q.w.x - c.x, q.w.z - c.z),
      d = hypot(q.w.x - c.x, q.w.z - c.z);
    m.position.set(q.w.x + sin(a) * 0.9, q.w.low ? 0.45 : 1.05, q.w.z + cos(a) * 0.9);
    m.scale.set(6.4 + 0.5 * sin(h.T + q.jit), q.w.low ? 2.4 : 4.2, 1);
    m.material.opacity = m.k * 0.13 * smooth(1.5, 5, d) * (1 - dimK * 0.8);
  }
  let ai = 0;
  const burst = (x, z, n, col, o = {}) => {
    for (let i = 0; i < n; i++) {
      const s = AS[(ai = (ai + 1) % AN)],
        a = random() * 7,
        r = random() * (o.r ?? 0.3);
      s.t = 0;
      s.d = (o.d ?? 1.1) * (0.6 + random() * 0.9);
      s.v = [
        sin(a) * (o.v ?? 0.9) * random(),
        (o.up ?? 0.9) * (0.2 + random()),
        cos(a) * (o.v ?? 0.9) * random(),
      ];
      s.c = random() < (o.hot ?? 0.12) ? [1.5, 0.5, 0.14] : col;
      s.g = o.g ?? 0.5;
      const k = ai * 3;
      ap[k] = x + sin(a) * r;
      ap[k + 1] = (o.y ?? 0) + random() * (o.h ?? 1.75);
      ap[k + 2] = z + cos(a) * r;
    }
  };
  function ashes(dt) {
    AS.forEach((s, i) => {
      if (s.t >= s.d) return (ac[i * 4 + 3] = 0);
      s.t += dt;
      for (let k = 0; k < 3; k++) {
        s.v[k] *= 1 - dt * 1.6;
        ap[i * 3 + k] += s.v[k] * dt + (k !== 1 ? sin(h.T * 3 + i + k) * 0.12 * dt : 0);
        ac[i * 4 + k] = s.c[k];
      }
      s.v[1] -= s.g * dt;
      ac[i * 4 + 3] = 1 - smooth(0.45, 1, s.t / s.d);
    });
    ag.attributes.position.needsUpdate = ag.attributes.color.needsUpdate = true;
  }
  // the light that runs over the ground when a statue wakes
  const wave = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2).rotateX(-PI / 2),
    new THREE.ShaderMaterial({
      uniforms: { k: { value: 0 }, t: { value: 0 }, c: { value: new THREE.Vector3(1, 0.55, 0.2) }, p: { value: 7 } },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader:
        'varying vec2 u; void main(){u=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec2 u; uniform float k,t,p; uniform vec3 c; void main(){ float a=atan(u.y,u.x), r=length(u)+.02*sin(a*9.+t*2.)+.014*sin(a*23.-t*3.);
        float e=smoothstep(1.,.93,r)*pow(clamp(r,0.,1.),p); gl_FragColor=vec4(c*e*k,1.); }`,
    }),
  );
  wave.visible = false;
  wave.position.y = 0.05;
  scene.add(wave);
  const ring = new THREE.Mesh(wave.geometry, wave.material.clone());
  ring.material.uniforms.c.value.set(0.55, 0.75, 1);
  ring.material.uniforms.p.value = 26;
  ring.visible = false;
  ring.position.y = 0.09;
  scene.add(ring);

  /* ================= the edge of the eye ================= */
  const edge = document.createElement('div');
  edge.style.cssText = 'position:absolute;inset:0;overflow:hidden;opacity:0;transition:opacity .4s';
  const cues = [...Array(SHADES + 1)].map(() => {
    const e = document.createElement('div');
    e.style.cssText =
      'position:absolute;width:76vmin;height:76vmin;margin:-38vmin;opacity:0;background:radial-gradient(closest-side,rgba(196,214,236,.5),rgba(160,184,214,.22) 40%,rgba(150,175,205,.06) 70%,transparent)';
    edge.append(e);
    return e;
  });
  document.getElementById('hud').prepend(edge);
  // where a statue is being drunk, or has gone out: an arrow at the edge of the picture, and what is left of its light
  const marks = [0, 1, 2].map(() => {
    const e = document.createElement('div');
    e.style.cssText =
      'position:absolute;width:44px;margin:-22px;opacity:0;text-align:center;font-size:24px;line-height:26px;text-shadow:0 0 8px #000';
    e.innerHTML = '<div>▲</div><div style="height:5px;background:#000c"><i style="display:block;height:100%"></i></div>';
    document.getElementById('hud').append(e);
    return e;
  });
  const raider = (k) => alive().find((q) => q.tgt === k);
  function pointer(e, k) {
    const q = on && !st.cine && st.wd?.s === 'rite' && k < B.i && (B.out[k] ? 1 : raider(k));
    e.style.opacity = q ? (q.drink ? 0.75 + 0.25 * sin(h.T * 9) : 0.6) : 0;
    if (!q) return;
    const s = P.statues[k],
      a = wrap(atan2(s.x - D.x, s.z - D.z) - C.yaw),
      v = B.out[k] ? 0 : 1 - clamp((B.blow[k] || 0) / DRAIN),
      col = B.out[k] ? '#9aa6b8' : q.drink ? '#ff6a2a' : '#ffc060';
    e.style.left = 50 - 40 * sin(a) + '%';
    e.style.top = 51 - 23 * cos(a) + '%';
    e.style.color = col;
    e.firstChild.style.transform = 'rotate(' + -a + 'rad)';
    const bar = e.lastChild.firstChild;
    bar.style.width = v * 100 + '%';
    bar.style.background = col;
  }
  function cue(q, e, dt) {
    let o = 0;
    if (q && q.s !== 'die') {
      const a = wrap(atan2(q.w.x - D.x, q.w.z - D.z) - C.yaw),
        side = smooth(0.5, 0.75, abs(a)),
        d = far(q.w, H2),
        k = q.s === 'kill' ? 1 : smooth(13, 2.5, d);
      o =
        side *
        (0.16 + 0.6 * k) *
        (q.s === 'kill' ? 0.75 + 0.25 * sin(h.T * 9) : 0.85 + 0.15 * sin(h.T * 3 + d));
      e.style.left = clamp(50 - 74 * sin(a), -9, 109) + '%';
      e.style.top = clamp(52 - 74 * cos(a), 18, 112) + '%';
    }
    e._o = mix(e._o || 0, o, min(1, dt * 6));
    e.style.opacity = e._o.toFixed(3);
  }

  /* ================= one fight ================= */
  const B = { p: 0, i: 0, W: WAVES[0], ease: 1, out: {}, blow: {} }; // the state of this statue
  let night = null,
    moon = null,
    dim = 0,
    dimK = 0,
    bolt = 99,
    dimmed = false,
    free = 0,
    stun = 0,
    biteT = 0,
    howlT = 99, // seconds since the last howl
    holdT = 0,
    kick = null,
    told = {};
  const tell = (k, t, n = 1) => {
    if ((told[k] = (told[k] || 0) + 1) <= n) X.hint(t);
  };
  const seat = (i) => {
    const s = P.statues[i],
      a = atan2(s.x - P.center.x, s.z - P.center.z);
    return { x: s.x - sin(a) * SEAT, z: s.z - cos(a) * SEAT, a, s };
  };
  const spot = (a, d) => {
    // somewhere at the edge of the trees, d metres from her, looking from her in direction a
    let x, z;
    for (; d > 6; d -= 0.4) {
      x = H2.x + sin(a) * d;
      z = H2.z + cos(a) * d;
      if (hypot(x - P.center.x, z - P.center.z) < (P.edge ?? 14.5) + 1.8) break;
    }
    return [x, z];
  };
  const POSES = [
    {},
    { L: [-0.5, 0.06, -0.75] },
    { L: [-0.15, 0.1, -0.35], R: [-0.15, 0.12, -0.3] },
    { L: [-1.05, 0.08, -0.6], R: [-0.1, 0.1, -0.3] },
  ];
  function spawn(q, a, o = {}) {
    const [x, z] = o.at || spot(a, o.d ?? FROM + random() * 1.2),
      w = q.w;
    Object.assign(q, {
      on: true,
      s: 'wait',
      t: 0,
      wait: o.wait ?? 0.5 + random() * 1.1,
      sp: 0,
      fe: 0,
      hum: random() * 2,
      st: 0,
      tgt: null,
    });
    q.H = [];
    w.place(x, z, atan2(H2.x - x, H2.z - z));
    w.pose = o.pose || pick(POSES);
    w.low = !!o.low;
    w.look = 0;
    w.nod = 0;
    w.tiltZ = random() < 0.4 ? (random() - 0.5) * 0.9 : 0;
    q.jit = random() * 6;
    if (q.real) {
      st.manY = 0;
      h.show(0, 1);
      h.show(1);
      mark(q);
    } else {
      q.v = 0;
      q.u.value = 0;
      q.vis = 1;
      w.root.visible = true;
    }
    if (o.quiet) return q;
    q.real ? S('grass', pan(w), 0.9) : S('whisper', pan(w) * 1);
    return q;
  }
  const newShade = () => L.find((q) => !q.on);
  function drop(q) {
    q.on = false;
    q.w.low = false;
    q.w.tiltZ = 0;
    if (q.real) {
      h.show(0);
    } else q.w.root.visible = false;
  }
  function die(q, bitten) {
    if (q.s === 'die') return;
    q.s = 'die';
    q.t = 0;
    const { x, z } = q.w,
      y = q.w.low ? 0.7 : 1.75;
    X.hint('');
    if (q.real) {
      h.see(0);
      B.kills++;
      B.down = B.W.down * (0.85 + random() * 0.4);
      burst(x, z, 110, [0.03, 0.02, 0.02], { v: 1.7, up: 1.5, h: y, hot: 0.4, d: 1.5 });
      S('hurt');
      S('roar', 0.8);
      X.shake(1);
      st.trace = null;
    } else {
      q.vis = 0;
      burst(x, z, 60, [0.035, 0.036, 0.042], { v: 1.1, up: 0.5, h: y, hot: 0, d: 1.3 });
      S('kill', pan(q.w));
      X.shake(0.25);
    }
  }
  const lit = (k) => k < B.i && !B.out[k],
    inPool = () => [0, 1, 2, 3].some((k) => lit(k) && far(D, seat(k)) < POOL);

  function stagger(q) {
    q.s = 'stag';
    q.t = 0;
    q.w.v = 0;
    q.w.pose = { R: [-1.9, -0.2, -1.2], L: [-1.2, 0.2, -0.9], lean: -0.3 };
    q.w.low = false;
    S('hurt');
    X.shake(0.7);
    burst(q.w.x, q.w.z, 14, [0.03, 0.02, 0.02], { y: 1.2, h: 0.5, hot: 0.6 });
    tell('bite', key('NOW! Bite him! (E)', 'NOW! Bite him!'), 4);
  }
  // Space: a wall of sound in front of Shiro
  function onBark() {
    if (D.voice < 1 && free > 0) {
      free--;
      D.voice += 1;
      S('little');
      burst(D.x, D.z, 26, [1.6, 0.85, 0.3], { h: 0.5, v: 0.7, up: 0.8, hot: 0 });
      tell('free', 'The statue gave you its breath. Bark again.');
    }
    const inFront = alive()
      .map((q) => ({ q, d: far(q.w, D), a: abs(wrap(atan2(q.w.x - D.x, q.w.z - D.z) - C.yaw)) }))
      .filter((e) => e.q.s !== 'arc' && e.q.s !== 'fly' && (e.d < 1.3 || (e.d < BARK && e.a < 0.75)))
      .sort((a, b) => a.d - b.d);
    const t = inFront.find((e) => e.q.real),
      s = inFront.find((e) => !e.q.real);
    if (t && t.q.s !== 'stag') stagger(t.q);
    if (s) die(s.q);
    const f = t || s;
    if (f) D.a = atan2(f.q.w.x - D.x, f.q.w.z - D.z);
  }
  // the bark held: a long howl, and every shadow near him comes apart
  function howl() {
    howlT = 0;
    st.howled = 1;
    X.hint('');
    S('howl');
    X.shake(0.7);
    ring.position.x = D.x;
    ring.position.z = D.z;
    burst(D.x, D.z, 60, [0.5, 0.7, 1.3], { r: 0.4, v: 4.5, up: 0.4, h: 0.3, hot: 0, d: 0.9, g: 0 });
    for (const q of alive()) {
      if (q.s === 'arc' || far(q.w, D) > HOWL) continue;
      if (!q.real) die(q);
      else {
        stagger(q);
        q.t = -1.3; // and he stays bent a good while longer
      }
    }
  }
  function howling(dt) {
    const can = B.i > 0;
    howlT += dt;
    holdT = can && X.barkHeld() ? holdT + dt : 0;
    if (holdT > 0.55 && howlT > HOWL_WAIT && stun <= 0) howl();
    st.howlK = can ? clamp(howlT / HOWL_WAIT) : null;
    // the ring runs out over the ground, and his head is up as long as the sound is
    ring.visible = howlT < 1.3;
    const r = 0.4 + (HOWL + 0.5 - 0.4) * smooth(0, 0.7, howlT);
    ring.scale.set(r, 1, r);
    ring.material.uniforms.k.value = 0.8 * max(0, 1 - howlT / 1.3);
    ring.material.uniforms.t.value = h.T;
    if (howlT < 3.4) {
      D.up = 0.9 * smooth(0, 0.3, howlT) * (1 - smooth(2.6, 3.3, howlT));
      D.bark = max(D.bark, D.up * 0.55);
    }
  }
  function bite(q) {
    if (biteT > 0 || stun > 0) return;
    biteT = 0.5;
    D.a = atan2(q.w.x - D.x, q.w.z - D.z);
    D.bark = 1.3;
    const d = far(q.w, D),
      k = min(1, max(0, (d - 0.45) / (d || 1)));
    kick = { x: (q.w.x - D.x) * k, z: (q.w.z - D.z) * k, t: 0.13, d: 0.13 };
    S('slap', 0);
    S('bite');
    if (!q.real) return die(q, true);
    if (q.s === 'stag') return die(q, true);
    // he was ready for it
    hurl(q);
    tell('early', 'He threw you off. Bark first, then bite.', 3);
  }
  function hurl(q) {
    const a = atan2(D.x - q.w.x, D.z - q.w.z);
    stun = 1.25;
    kick = { x: sin(a) * 1.9, z: cos(a) * 1.9, t: 0.35, d: 0.35 };
    D.nose = max(0, D.nose - 14);
    q.w.pose = { R: [-1.3, 0.7, -0.2], L: [-2.2, 0.3, -0.6], lean: 0.15 };
    q.hit = 0.6;
    S('thunk');
    snd.yT = 0;
    S('yelp');
    X.shake(1.4);
  }

  const goalAt = (q) => (q.tgt === 'dog' ? D : q.tgt !== null && q.tgt !== undefined ? seat(q.tgt) : H2);
  function step(q, dt) {
    const w = q.w,
      W = B.W;
    q.t += dt;
    if (q.hit > 0 && (q.hit -= dt) <= 0) w.pose = pick(POSES);
    if (q.s === 'die') {
      w.v = 0;
      if (q.t > 0.85) drop(q);
      return;
    }
    if (q.s === 'stag') {
      w.v = 0;
      const a = atan2(w.x - D.x, w.z - D.z);
      w.x += sin(a) * dt * 0.8 * max(0, 1 - q.t * 2);
      w.z += cos(a) * dt * 0.8 * max(0, 1 - q.t * 2);
      if (q.t > STAGGER) {
        q.s = 'walk';
        q.t = 0;
        w.pose = { L: [-1.05, 0.08, -0.6] };
        w.low = q.crawl;
        S('growlMan');
        S('roar', 0.35);
      }
      return;
    }
    if (q.s === 'fly') {
      // thrown by him: it folds in the air and lands on its feet
      const k = min(1, q.t / q.fly.d);
      w.x = mix(q.fly.a[0], q.fly.b[0], k);
      w.z = mix(q.fly.a[1], q.fly.b[1], k);
      w.v = 0;
      w.root.position.y = 4 * 1.9 * k * (1 - k) + 0.5 * (1 - k);
      w.pose = { R: [-2.9, 0.5, -0.1], L: [-2.7, 0.6, -0.1], lean: 0.9 * (1 - k) };
      if (k >= 1) {
        q.s = 'walk';
        q.t = 0;
        w.root.position.y = 0;
        w.pose = {};
        S('heavy', pan(w), 1.3);
        X.shake(0.35);
        burst(w.x, w.z, 16, [0.05, 0.045, 0.04], { h: 0.1, v: 1.6, up: 0.5, hot: 0 });
      }
      return;
    }
    if (q.s === 'wait') {
      w.v = 0;
      if (q.t > q.wait) {
        q.s = 'walk';
        q.t = 0;
      }
      return;
    }
    if (q.s === 'arc') {
      // he goes round through the trees: only the nose and the ears can follow him
      const k = q.t / q.arc.d;
      const a = q.arc.a + (q.arc.b - q.arc.a) * smooth(0, 1, k),
        r = mix(q.arc.r, q.arc.r1, k);
      w.x = H2.x + sin(a) * r;
      w.z = H2.z + cos(a) * r;
      w.v = 3;
      mark(q);
      if ((q.st -= dt) < 0) {
        q.st = 0.24;
        S('heavy', pan(w), 1.1);
        S('grass', pan(w), 0.35);
      }
      if (k >= 1) {
        q.s = 'walk';
        q.t = 0;
        w.a = atan2(H2.x - w.x, H2.z - w.z);
        h.see(1);
        S('breath', pan(w), 1.6);
      }
      return;
    }
    // walking in
    const g = goalAt(q),
      d = far(w, g),
      dog = q.tgt === 'dog',
      e = B.ease,
      sp = (q.real ? W.him : W.shade) * e;
    if (q.real) {
      mark(q);
      q.st -= dt * (0.8 + w.v);
      if (q.st < 0) {
        q.st = 1.15;
        S('heavy', pan(w), 0.45 + near(w) * 1.1);
      }
    } else if ((q.hum -= dt) < 0) {
      q.hum = 2.6 + random() * 2.4;
      if (L.filter((e) => e.on && far(e.w, H2) < 7).length > 2) S('shades', 0.9);
      else if (far(w, H2) < 7) S('whisper', pan(w));
    }
    if (q.s === 'walk') {
      const fast = !dog && d < 3.6 && typeof q.tgt !== 'number';
      q.drink = 0;
      if (fast && !q.fast) {
        q.fast = 1;
        w.pose = { L: [-1.7, 0.15, -0.5], R: [-1.5, 0.15, -0.4], lean: 0.12 };
        q.real ? S('roar', 0.45) : S('whisper', pan(w));
      }
      if (!fast) q.fast = 0;
      // they do not walk evenly: they stop, and then they are nearer
      const j = B.i > 0 && !fast && !w.low ? (sin(h.T * 1.7 + q.jit) > 0.72 ? 0.12 : 1.22) : 1;
      const pace = typeof q.tgt === 'number' ? 1.25 * e : sp;
      w.go(dt, g.x, g.z, pace * j * (fast ? W.rush : 1) * (q.hit > 0 ? 0.1 : 1) * (dog ? 1.12 : 1));
      if (q.real) {
        const dd = far(w, D);
        // seen: he is not there any more
        if (q.fe && d > 4.6 && dd < 6.2 && dd > 2.6 && abs(wrap(atan2(w.x - D.x, w.z - D.z) - C.yaw)) < 0.5) {
          q.fe = 0;
          q.s = 'arc';
          q.t = 0;
          const a = atan2(w.x - H2.x, w.z - H2.z),
            s = random() < 0.5 ? -1 : 1,
            o = B.seat.a,
            b = [a + s * 1.7, a - s * 1.7].find((v) => abs(wrap(v - o)) > 0.7) ?? a + s * 1.4;
          q.arc = { a, b, r: d, r1: max(6.5, d), d: 1.9 };
          h.see(0);
          S('puff');
          S('laugh', pan(w));
          burst(w.x, w.z, 40, [0.03, 0.03, 0.035], { hot: 0.05, v: 0.8 });
          tell('feint', 'He slipped away. Listen, or smell: which side now?', 2);
          return;
        }
        if (dog) {
          if ((q.hu -= dt) < 0 || inPool()) {
            q.tgt = null;
            if (inPool()) tell('pool', 'He won’t follow you into the light.');
          } else if (d < 0.95 && stun <= 0) {
            hurl(q);
            q.tgt = null;
            q.hit = 0.9;
            tell('hunted', 'He hunts you now. Bark before he jumps.', 2);
          }
          return;
        }
        // he takes one of his lies and throws it at her
        if (W.toss && d > 5.5 && (q.to -= dt) < 0 && B.p > 5) {
          const s = newShade();
          if (s) {
            q.to = 7 + random() * 3;
            q.hit = 0.7;
            w.pose = { R: [-2.6, 0.2, -0.3], L: [-2.6, 0.2, -0.3], lean: 0.25 };
            const a = atan2(w.x - H2.x, w.z - H2.z) + (random() - 0.5) * 1.1;
            spawn(s, 0, { at: [w.x, w.z], quiet: 1 });
            s.s = 'fly';
            s.t = 0;
            s.u.value = 1;
            s.fly = { a: [w.x, w.z], b: [H2.x + sin(a) * 3.6, H2.z + cos(a) * 3.6], d: 1.05 };
            S('roar', 0.6);
            S('gust', pan(w), 1.4);
          }
        }
        if (d < 0.95) {
          q.s = 'kill';
          q.t = 0;
          w.v = 0;
          w.low = false;
          if (B.i && !B.cry) {
            B.cry = 1;
            speak('H81');
          }
          S('scrape', pan(w), 1.7);
          S('boom');
          X.shake(0.8);
          // he stands behind her
          const o = B.seat.a;
          q.to2 = { x: H2.x - sin(o) * 0.62 + cos(o) * 0.16, z: H2.z - cos(o) * 0.62 - sin(o) * 0.16 };
          H2.opt.shake = 1;
        }
      } else if (typeof q.tgt === 'number') {
        const k = q.tgt;
        if (B.out[k]) {
          q.vis = 0;
          q.s = 'die';
          q.t = 0;
        } else if (d < 1.0) {
          w.v = 0;
          q.drink = 1;
          w.pose = { R: [-1.4, 0.3, -0.9], L: [-1.4, 0.3, -0.9], lean: 0.35 };
          B.blow[k] = (B.blow[k] || 0) + dt;
          if ((q.bl = (q.bl || 0) - dt) < 0) {
            q.bl = 1.6;
            S('gust', pan(w), 1.2);
            S('whisper', pan(w));
            S('bell');
          }
          if (B.blow[k] > DRAIN) {
            B.out[k] = 1;
            S('puff');
            S('boom');
            X.hint(key('A light went out. Her prayer slows. Run to it: E', 'A light went out. Her prayer slows. Run to it and wake it.'));
          }
        }
      } else if (d < 0.8) {
        // a lie touches her: seconds are gone
        // a verse that is finished stays finished
        B.p = max(floor(B.p / (W.need / VERSES)) * (W.need / VERSES), B.p - W.tear);
        B.hit = 1;
        B.flame -= W.burn;
        if (B.flame <= 0) B.broken = 'flame';
        else if (B.flame < 0.35) tell('low', 'Her flame is almost out. Nothing more may touch her.', 2);
        q.vis = 0;
        q.s = 'die';
        q.t = 0;
        burst(H2.x, H2.z, 50, [0.035, 0.036, 0.042], { h: 1.2, v: 1.3, up: 0.3 });
        S('kill', pan(H2) * 0.5);
        S('sob', pan(H2));
        X.shake(0.5);
        tell('tear', 'The lies tear words out of her prayer.', 2);
      }
      return;
    }
    if (q.s === 'kill') {
      w.v = mix(w.v, 0, 0.3);
      w.x = mix(w.x, q.to2.x, min(1, dt * 6));
      w.z = mix(w.z, q.to2.z, min(1, dt * 6));
      w.turn(dt, atan2(H2.x - w.x, H2.z - w.z), 9);
      // with statues to guard he may be far from her: time to run back
      const knife = B.i ? 3.8 : KNIFE,
        k = smooth(0, knife * 0.8, q.t);
      w.pose = {
        L: [-1.2 - k * 1.75 + sin(h.T * 23) * 0.03 * k, 0.12, -0.35 - k * 0.5],
        R: [-0.9, 0.05, -1.0],
        lean: 0.08 + k * 0.08,
      };
      if (q.t > knife) B.broken = 'knife';
    }
  }

  // he comes himself. On his hands he hunts Shiro; on his feet he slips from side to side, or throws what he has
  function come(dir) {
    const W = B.W,
      crawl = W.hunt && !inPool() && random() < W.hunt;
    spawn(him, dir, { low: crawl });
    him.crawl = crawl;
    him.fe = !crawl && random() < W.feint ? 1 : 0;
    him.to = 1.2 + random() * 1.5;
    him.fade = 1;
    if (crawl) {
      him.tgt = 'dog';
      him.hu = 7.5;
    }
    B.says = W.dark ? 0.7 : 0;
  }
  // one round: shapes on several sides at once
  function round() {
    const W = B.W,
      o = B.seat.a + PI, // from her towards the middle
      flank = B.i === 3 ? [0.2, -0.95, 0.95, -1.75, 1.75, 2.5, -2.5] : [0.15, -1.15, 1.15, -1.75, 1.75];
    // it begins with fewer, and the last verses bring one more
    let n = W.n + (B.p > W.need * 0.62 ? 1 : 0) - (W.n > 3 ? (B.p < W.need * 0.3 ? 2 : 1) : 0);
    const real = B.down <= 0 && !him.on;
    // sides as far from each other as they can be
    const A = [];
    let first = pick(flank);
    if (B.lastA !== undefined && random() < 0.7)
      first = flank.sort((a, b) => abs(wrap(b - B.lastA)) - abs(wrap(a - B.lastA)))[0];
    A.push(first);
    while (A.length < n) {
      const c = flank
        .filter((f) => !A.includes(f))
        .sort((a, b) => min(...A.map((v) => abs(wrap(b - v)))) - min(...A.map((v) => abs(wrap(a - v)))));
      if (!c.length) break;
      A.push(random() < 0.75 ? c[0] : pick(c));
    }
    const him_ = real ? floor(random() * A.length) : -1;
    B.sent++;
    A.forEach((a, i) => {
      const dir = o + a + (random() - 0.5) * 0.35;
      if (i === him_) {
        B.lastA = a;
        come(dir);
      } else {
        const s = newShade();
        if (!s) return;
        spawn(s, dir, { low: W.hunt ? random() < 0.3 : 0 });
      }
    });
  }
  // a lie that leaves her alone and goes to drink a statue that is already awake
  function raid() {
    const W = B.W,
      open = [0, 1, 2].filter((k) => k < B.i && !B.out[k] && !raider(k)),
      s = open.length && alive().filter((q) => typeof q.tgt === 'number').length < W.raids && newShade();
    if (!s) return false;
    const k = pick(open),
      st_ = P.statues[k],
      a = atan2(st_.x - P.center.x, st_.z - P.center.z) + (random() < 0.5 ? -0.6 : 0.6);
    spawn(s, 0, { at: [P.center.x + sin(a) * 12.8, P.center.z + cos(a) * 12.8] });
    s.tgt = k;
    S('bell');
    if (!told.raid) X.hint('One goes to drink a lit statue! Follow the arrow and drive it away.');
    told.raid = 1;
    return true;
  }
  // in the dark, the boy who once hid here tells Shiro where to look
  function child() {
    if (!him.on || him.s === 'die') return;
    const a = wrap(atan2(man.x - D.x, man.z - D.z) - C.yaw);
    S('child', 9);
    speak(abs(a) > 2.2 ? 'C11' : a > 0 ? 'C10' : 'C09');
  }

  function control(dt) {
    howling(dt);
    biteT = max(0, biteT - dt);
    if (kick) {
      const k = min(dt, kick.t) / kick.d;
      D.x += kick.x * k;
      D.z += kick.z * k;
      // never through a stone, never out between the trees: there is no way back in from there
      slide(D, 0.24);
      const r = hypot(D.x - RX, D.z);
      if (r > 13.4) {
        D.x = RX + ((D.x - RX) / r) * 13.4;
        D.z = (D.z / r) * 13.4;
      }
      if ((kick.t -= dt) <= 0) kick = null;
    }
    if (stun > 0) {
      stun -= dt;
      st.root = true;
      D.lie = mix(D.lie, 0.9, min(1, dt * 12));
      if (stun <= 0) {
        st.root = false;
      }
    } else D.lie = max(0, D.lie - dt * 4);
    if (st.barked) {
      st.barked = false;
      if (stun <= 0) onBark();
    }
    // E: the nearest thing that can be bitten, or a dead light
    const q = alive()
      .filter((q) => q.s !== 'arc' && q.s !== 'fly')
      .map((q) => ({ q, d: far(q.w, D) - (q.s === 'stag' ? 0.7 : 0) }))
      .sort((a, b) => a.d - b.d)[0];
    if (q && q.d < BITE && stun <= 0) {
      st.label = 'Bite';
      st.act = () => bite(q.q);
    } else {
      const k = [0, 1, 2].find((v) => B.out[v] && far(seat(v), D) < 1.5);
      if (k !== undefined && v0(k)) {
        st.label = 'Wake the light';
        st.act = () => {
          B.out[k] = 0;
          B.blow[k] = 0;
          X.woof();
          S('bigbell', 0.4);
          burst(P.statues[k].x, P.statues[k].z, 30, [1.6, 0.85, 0.3], { v: 1, h: 1.6, hot: 0 });
        };
      }
    }
    // breath comes back while he is not using it, quickly inside a light
    if (D.smell < 0.3 && !D.run) D.nose = min(100, D.nose + dt * (inPool() ? 16 : 5));
    if (inPool()) {
      D.voice = min(5, D.voice + dt * 0.7);
      if (D.nose < 60) tell('rest', 'The light gives you strength. Rest here.');
    }
  }
  const v0 = () => stun <= 0;

  // what is always true while they are out there
  function world(dt) {
    const t = him.on && him.s !== 'die' ? him : null,
      dH = t ? far(man, H2) : 99;
    st.trace = t ? man : null;
    snd.presence(
      t && t.s !== 'arc' ? clamp(1 - far(man, D) / 7) * 0.55 : 0,
      t ? pan(man) : 0,
      t && t.s === 'kill' ? 1 : 0,
    );
    if (t && t.s === 'kill') X.danger('He is behind her!', 1);
    else if (t && dH < 4) X.danger(' ', 0.7);
    else if (t && far(man, D) < 3) X.danger(' ', 0.5);
    else X.danger('');
    // thunder light: in the dark it is the only time you can see them
    if (B.W.dark && on) {
      if ((bolt -= dt) < 0) {
        bolt = 3.6 + random() * 3.2;
        X.flash(1);
        B.fl = 0.5;
        S('thunder', 0.55 + random() * 0.5);
      }
    }
    B.fl = max(0, (B.fl || 0) - dt);
  }

  /* ================= her prayer ================= */
  function* pray(i) {
    const W = WAVES[i],
      sd = seat(i),
      f = st.rite.f || 0;
    Object.assign(B, {
      i,
      W,
      seat: sd,
      p: 0,
      down: 0,
      sent: 0,
      kills: 0,
      hit: 0,
      broken: false,
      flame: 1,
      out: {},
      blow: {},
      raidT: 7,
      seats: [0, 1, 2, 3].map(seat),
      says: 0,
      cry: 0,
      talk: 0,
      lastA: undefined,
      ease: f >= 2 ? Math.pow(EASE, f - 1) : 1,
    });
    free = i;
    stun = 0;
    kick = null;
    st.root = false;
    st.barked = false;
    D.voice = st.barkMax = 5;
    howlT = 99;
    D.nose = max(D.nose, 90);
    D.drain = 1.5;
    on = true;
    dim = W.dark ? 1 : 0;
    bolt = 2.2;
    H2.opt = { pray: 1, kneel: 1 };
    st.holdName = 'The prayer for ' + ['Mother', 'Father', 'her little brother', 'Yuki'][i];
    st.wd = { s: 'rite', H: H2, all: alive, B };
    let pt = 0,
      t = 0,
      clear = 0,
      since = 99;
    const teach = i === 0 && !st.rite.taught;
    // the first one comes alone, from where Shiro is looking: nothing to learn but teeth
    if (teach) {
      B.stage = 0;
      B.smelt = 0;
      const s = newShade(),
        a = wrap(C.yaw - (sd.a + PI));
      spawn(s, sd.a + PI + clamp(a, -1.2, 1.2), { d: 9, wait: 1.6 });
      X.hint('Hana needs time. Nothing may touch her.');
    } else B.stage = 9;
    while (B.p < W.need) {
      const dt = h.dt;
      t += dt;
      since += dt;
      B.down -= dt;
      B.hit = max(0, B.hit - dt * 0.7);
      B.flame = min(1, B.flame + dt * 0.01);
      const holding = him.on && him.s === 'kill',
        outs = [0, 1, 2].filter((k) => B.out[k]).length;
      H2.opt.shake = holding || B.hit > 0.4 ? 1 : 0;
      if (!holding && B.hit < 0.5) B.p += dt * (1 - outs * 0.2);
      if (!holding && (pt -= dt) < 0) {
        pt = 2.1;
        S('pray', pan(H2));
      }
      control(dt);
      world(dt);
      all().forEach((q) => step(q, dt));
      if (B.says && him.on && him.s !== 'wait' && him.t > B.says) {
        B.says = 0;
        child();
      }
      const n = alive().filter((q) => typeof q.tgt !== 'number').length;
      if (i && (B.raidT -= dt) < 0 && B.p < W.need - 5) B.raidT = raid() ? W.raid / B.ease : 2;
      if (i && !st.howled && t > 2.5 && !told.howl) {
        told.howl = 1;
        X.hint(key('Shiro can howl now. Hold Space: every shadow near him burns away.', 'Shiro can howl now. Hold Bark: every shadow near him burns away.'));
      }
      if (B.stage === 0) {
        const s = alive()[0];
        if (s && far(s.w, D) < 5) X.hint(key('Bite it: E', 'Bite it'));
        if (!s && t > 2) {
          B.stage = 1;
          since = 99;
          clear = 0;
          X.hint('That was only a lie. The next one may be real.');
        }
      } else {
        clear = n ? 0 : clear + dt;
        if (B.stage === 1 && B.sent && him.on) {
          // one thing at a time, and each stays until he has done it: smell, follow, bark, bite
          const d = far(man, D);
          if (him.s === 'stag') X.hint(key('Now bite him: E', 'Now bite him'));
          else if (d < BARK && B.smelt) X.hint(key('That is him. Bark: Space', 'That is him. Bark'));
          else if (B.smelt) X.hint('Run along the red trail. It is his.');
          else if (him.t > 0.4) X.hint(key('Which one is real? Hold Q', 'Which one is real? Hold Smell'));
          if (D.smell > 0.6) B.smelt = 1;
        }
        if (B.kills) {
          B.stage = 9;
          st.rite.taught = 1;
        }
        // the next round comes on time, or early if the ground is empty. Never in the last breath of the prayer
        const late = B.W.need - B.p < 4 && n;
        if (!late && ((since > W.gap / B.ease && n < W.n + 1) || clear > (B.stage < 9 ? 3 : i ? 3.5 : 1.5))) {
          since = 0;
          clear = 0;
          round();
        } else if (!him.on && B.down < -1 && n && n < W.n && since > 3 && B.stage === 9) {
          // he never leaves her alone for long
          const k = B.seat.a + PI + (random() - 0.5) * 3.4;
          come(k);
        }
      }
      // the statue wakes slowly while she speaks
      const fl = clamp(B.p / W.need);
      P.light(i, (0.04 + 0.4 * fl * fl) * (1 - B.hit * 0.8) * (holding ? 0.15 + 0.1 * sin(h.T * 30) : 1));
      for (let k = 0; k < i; k++) {
        const b = clamp((B.blow[k] || 0) / DRAIN);
        if (b > 0 && !B.out[k] && !raider(k)?.drink) B.blow[k] = max(0, B.blow[k] - dt * 0.6);
        P.light(k, B.out[k] ? 0 : (1 - b * 0.85) * (b > 0 ? 0.85 + 0.15 * sin(h.T * 17) : 1));
      }
      candle((1 - B.hit * 0.75) * (0.3 + 0.7 * B.flame), holding);
      st.hold = max(1.5, fl * 100);
      // her words, and his
      const line = (at, id) => B.talk < at && t > at && ((B.talk = at), speak(id));
      if (!(st.rite.f > 0)) {
        line(0.6, 'H' + (76 + i));
        if (i === 1) line(8, 'G21');
        if (i === 2) line(7.5, 'H80');
        if (i === 3) line(13, 'G20');
      }
      X.goal(!teach && t < 9 ? (i ? 'Guard Hana and the lit statues.' : 'Keep them away from Hana.') : '');
      if (B.broken) return false;
      yield;
    }
    return true;
  }
  // the small flame in front of her: the only warm thing in the clearing until a statue wakes
  function candle(k, red) {
    const o = B.seat.a;
    X.headlight(
      H2.x + sin(o) * 0.55,
      0.75,
      H2.z + cos(o) * 0.55,
      (B.W.dark ? 1.5 : 2.6) * k * (0.92 + 0.08 * sin(h.T * 11)),
      red ? 0xff5a30 : 0xffa050,
    );
  }
  const quiet = () => {
    snd.presence(0);
    X.danger('');
    st.trace = null;
    st.label = '';
    st.act = null;
    st.root = false;
    stun = 0;
    D.lie = 0;
    D.up = 0;
    howlT = 99;
    ring.visible = false;
  };

  /* ================= when he reaches her ================= */
  function* broken(i) {
    quiet();
    st.hold = 0;
    h.begin();
    X.noskip(true);
    const o = B.seat.a,
      f = [sin(o), cos(o)], // towards the statue
      s = [cos(o), -sin(o)],
      at = (a, b, y) => [H2.x + f[0] * a + s[0] * b, y, H2.z + f[1] * a + s[1] * b];
    st.hideDog = true;
    L.forEach((q) => q.on && drop(q));
    h.show(1, 1);
    him.on = true;
    him.s = 'pose';
    man.low = false;
    man.tiltZ = 0.35;
    const m = at(-0.62, -0.12, 0);
    man.place(m[0], m[2], o);
    man.v = 0;
    man.pose = { L: [-2.95, 0.12, -0.75], R: [-0.95, -0.12, -1.15], lean: 0.12 };
    for (let k = 0; k < 20; k++) man.animate(0.05, h.T);
    // 1. from low beside the stone: her words stop. She has heard him, and her head begins to turn. He stands over her, out of focus of the flame
    H2.opt = { kneel: 1, pray: 0, shake: 1, down: -0.1, fear: 1, grief: 0 };
    X.headlight(...at(0.95, -1.0, 1.45), 2, 0xd8d4e6);
    snd.presence(0);
    snd.brace(1.05, 6);
    S('breath', 0, 1.8);
    document.getElementById('hold').style.display = 'none';
    X.clearSub();
    yield* h.shot(
      0.95,
      h.move(
        at(1.15, -0.95, 0.66),
        at(1.02, -0.86, 0.62),
        at(-0.25, -0.02, 0.98),
        at(-0.3, -0.04, 1.12),
        58,
        62,
        3,
      ),
      null,
      (t) => (H2.opt.look = -1.1 * smooth(0.15, 0.7, t)),
    );
    // 2. the lightning: every one of them, shoulder to shoulder, his arm in every arm
    X.headlight(0, 0, 0, 0);
    H2.opt.down = 0;
    L.forEach((q, k) => {
      const a = ((k % 3) + 1) * 0.42 * (k < 3 ? 1 : -1),
        p = at(-0.5 - (k % 3) * 0.16 - ((k * 7) % 5) * 0.05, a * 1.2, 0);
      q.on = true;
      q.s = 'pose';
      q.u.value = q.vis = 1;
      const w = q.w;
      w.low = false;
      w.root.visible = true;
      w.place(p[0], p[2], o - a * 0.25);
      w.pose = { L: [-2.95 + k * 0.07, 0.12, -0.75], R: [-0.95, -0.12, -1.15], lean: 0.12 };
      w.tiltZ = 0.35;
      for (let j = 0; j < 20; j++) w.animate(0.05, h.T);
    });
    X.flash(1);
    X.headlight(...at(1.1, -0.7, 1.6), 2, 0xbfd6ff);
    S('sting');
    snd.after(0.75, () => S('thunder', 1)); // in the dark that follows
    X.shake(1);
    yield* h.shot(
      0.7,
      h.move(at(1.55, -0.5, 0.7), at(1.45, -0.46, 0.7), at(-0.4, 0.02, 1.12), undefined, 66, 60, 2),
      null,
      (t) => {
        // all the heads fall to the other side at once
        const z = t > 0.28 ? -0.5 : 0.35;
        man.tiltZ = z;
        L.forEach((q) => (q.w.tiltZ = z));
      },
    );
    // 3. nothing. only the wick
    X.black(0.75);
    X.headlight(0, 0, 0, 0);
    S('puff');
    L.forEach((q) => drop(q));
    drop(him);
    h.show(0, 1);
    man.tiltZ = 0;
    yield* h.wait(0.5);
    X.noskip(false);
    document.getElementById('hold').style.display = '';
    st.hideDog = false;
  }

  /* ================= the statue wakes ================= */
  function* wake(i) {
    quiet();
    st.wd = { s: 'ritewalk', H: H2 };
    B.out = {};
    st.hold = 0;
    dim = 0;
    H2.opt = { kneel: 1 };
    X.goal('');
    X.headlight(0, 0, 0, 0);
    // the last word is said. They all stand still and nothing makes a sound. Then the stone wakes
    snd.brace(0.95, 3);
    yield* h.wait(0.95);
    X.flash(0.7);
    snd.hit('stone');
    P.light(i, 1);
    const s = P.statues[i];
    wave.position.set(s.x, 0.1, s.z);
    wave.visible = true;
    burst(s.x, s.z, 90, [1.7, 0.9, 0.32], { r: 0.5, v: 2.2, up: 1.6, h: 2, hot: 0, d: 2, g: 0.15 });
    if (i === 2) {
      // the lanterns come back one after the other, and somebody small is glad
      snd.after(1, () => S('laughKid'));
    }
    if (i === 3) {
      X.woof();
      snd.after(0.9, () => S('howl'));
    }
    let t = 0,
      said = 0;
    const say = (at, id) => said < at && t > at && ((said = at), speak(id));
    while (t < [6.4, 4.4, 5.2, 2.8][i]) {
      if (i === 0) (say(0.8, 'H82'), say(5.15, 'G17'));
      if (i === 1) say(1.6, 'G18');
      if (i === 2) (say(0.8, 'C12'), say(4, 'G19'));
      t += h.dt;
      const r = 0.5 + t * 8.5;
      wave.scale.set(r, 1, r);
      wave.material.uniforms.k.value = 0.4 * max(0, 1 - t / 2.6) ** 1.5;
      wave.material.uniforms.t.value = h.T;
      for (let k = 0; k < i; k++) P.light(k, 1);
      for (const q of alive()) {
        q.w.v = 0;
        if (far(q.w, s) < r) die(q);
      }
      all().forEach((q) => q.s === 'die' && step(q, h.dt));
      yield;
    }
    wave.visible = false;
  }

  /* ================= between the statues: fifteen seconds that are not a rest ================= */
  const WALK = ['H75', 'H83', '', 'H84'];
  function* walkTo(i, quick) {
    const sd = seat(i),
      far0 = far(H2, sd);
    H2.opt = {};
    st.wd = { s: 'ritewalk', H: H2, to: sd };
    st.hold = 0;
    on = true;
    X.goal(quick ? '' : 'Stay with Hana.');
    let t = 0,
      e = {},
      sp = quick ? 1.7 : clamp(far0 / 13, 0.85, 1.9),
      extra = null;
    him.tx = null;
    const once = (k, c, f) => c && !e[k] && ((e[k] = 1), f());
    while (true) {
      const dt = h.dt;
      t += dt;
      const k = 1 - far(H2, sd) / far0;
      control(dt);
      all().forEach((q) => q.s === 'die' && step(q, dt));
      if (him.on && him.s === 'stag' && (him.t += dt) > STAGGER) {
        // barked at on the way: he does not stay there like a post, he goes on with what he was doing
        him.s = him.tx ? 'cross' : 'stare';
        man.low = !!him.tx;
        man.pose = him.tx ? {} : POSES[2];
      }
      let go = sp;
      if (!quick) {
        once('say', t > 1.2, () => speak(WALK[i]));
        if (i === 1) {
          // one pair of feet too many: hers stop, the others take one more step
          if (k > 0.3 && k < 0.98 && !e.go) {
            e.s = (e.s || 0) - dt;
            if (k > 0.38 && !e.a) ((e.a = 1), (extra = 2.2));
            if (k > 0.72 && !e.b) ((e.b = 1), (extra = 2.8));
          }
          if (extra !== null) {
            const was = extra;
            extra -= dt;
            go = 0;
            const cross = (v) => was > v && extra <= v,
              T0 = e.b ? 2.8 : 2.2;
            if (cross(T0 - 0.55)) S('heavy', pan({ x: H2.x - sin(H2.a) * 2, z: H2.z - cos(H2.a) * 2 }), 1.2);
            if (e.b && cross(T0 - 1.05))
              S('heavy', pan({ x: H2.x - sin(H2.a) * 1.2, z: H2.z - cos(H2.a) * 1.2 }), 1.6);
            if (e.b && cross(T0 - 1.5)) S('breath', pan(H2), 1.4);
            H2.opt.look = smooth(T0 - 0.7, T0 - 1.4, extra) * (e.b ? -0.9 : 0.8);
            if (extra <= 0) {
              extra = null;
              H2.opt.look = 0;
            }
          } else if ((e.f = (e.f || 0) + dt) > 0.56) {
            e.f = 0;
            S('walk', 0.7, pan(H2));
          }
        } else if (i === 2) {
          // they stand between the trees in a row and only watch. One of them is not a lie
          once('row', t > 2.2, () => {
            const b = atan2(sd.x - H2.x, sd.z - H2.z),
              side = wrap(atan2(P.center.x - H2.x, P.center.z - H2.z) - b) > 0 ? -1 : 1;
            for (let j = 0; j < 5; j++) {
              const q = j === 3 ? him : newShade(),
                m = seat(2),
                g = 3 + j * 1.7,
                x = mix(H2.x, m.x, 0.25 + j * 0.14) + sin(b + (side * PI) / 2) * (4.9 + (j % 2) * 0.8),
                z = mix(H2.z, m.z, 0.25 + j * 0.14) + cos(b + (side * PI) / 2) * (4.9 + (j % 2) * 0.8);
              if (!q) continue;
              spawn(q, 0, { at: [x, z], quiet: 1, pose: POSES[2], g });
              q.s = 'stare';
              q.w.tiltZ = 0;
            }
            S('gust', -0.4, 1.2);
          });
          if (e.row)
            all().forEach((q) => {
              if (q.s !== 'stare') return;
              const w = q.w;
              w.turn(dt, atan2(D.x - w.x, D.z - w.z), 1.6);
              w.v = 0;
              if (q.real) mark(q);
              w.tiltZ = mix(w.tiltZ, smooth(5, 9, t) * 0.6, dt * 1.5);
              st.trace = him.on && him.s === 'stare' ? man : null;
              if (far(w, D) < 3.2 || k > 0.8) {
                q.vis = 0;
                q.s = 'die';
                q.t = 0;
                if (q.real) h.see(0);
                S('whisper', pan(w));
              }
            });
        } else if (i === 3) {
          // something crosses the path on its hands
          once('kid', t > 5.4, () => {
            S('gust', 0.6, 1.3);
          });
          once('cr', k > 0.5, () => {
            const a = atan2(sd.x - H2.x, sd.z - H2.z),
              x = H2.x + sin(a) * 4.4,
              z = H2.z + cos(a) * 4.4;
            spawn(him, 0, { at: [x + cos(a) * 9, z - sin(a) * 9], quiet: 1, low: 1 });
            him.s = 'cross';
            him.tx = [x - cos(a) * 11, z + sin(a) * 11];
            h.show(1, 1);
          });
          if (him.on && him.s === 'cross') {
            mark(him);
            st.trace = man;
            go = 0.0;
            him.st -= dt;
            if (him.st < 0) {
              him.st = 0.17;
              S('grass', pan(man), 0.5 * near(man));
            }
            if (man.go(dt, ...him.tx, 5.4) || far(man, D) > 17) {
              drop(him);
              h.show(0, 1);
              st.trace = null;
            }
          }
        } else if (i === 0) {
          once('w', k > 0.6 && t > 6.5, () => {
            speak('G16');
            S('gust', 0.5, 1.4);
            X.wind(0.35);
          });
        }
      }
      if (go > 0) {
        if (H2.go(dt, sd.x, sd.z, go)) break;
      } else H2.v = mix(H2.v, 0, min(1, dt * 9));
      if (t > 40) break;
      yield;
    }
    all().forEach((q) => drop(q));
    if (!man.root.visible) st.trace = null;
    // she kneels
    H2.v = 0;
    t = 0;
    while (t < (quick ? 0.7 : 1.5)) {
      t += h.dt;
      H2.x = mix(H2.x, sd.x, 0.1);
      H2.z = mix(H2.z, sd.z, 0.1);
      H2.turn(h.dt, sd.a, 7);
      if (t > 0.35) H2.opt = { kneel: 1, pray: 1 };
      B.seat = sd;
      B.W = WAVES[i];
      candle(smooth(0.3, 0.7, t));
      control(h.dt);
      all().forEach((q) => q.s === 'die' && step(q, h.dt));
      yield;
    }
    H2.a = sd.a;
  }

  /* ================= the night ================= */
  const keepN = (n) => {
    st.rite = { ...st.rite, n };
    try {
      localStorage.setItem('shiro.rite', n);
    } catch {}
  };
  function* run(live) {
    h.save(17);
    build();
    if (!st.rite) {
      let n = 0;
      try {
        n = +localStorage.getItem('shiro.rite') || 0;
      } catch {}
      st.rite = { n: [1, 2, 3].includes(n) ? n : 0 };
    }
    if (live || st.rite.n > 3) st.rite = { n: 0, taught: st.rite.taught };
    const i0 = st.rite.n;
    R.begin(live, i0);
    st.barkMax = D.voice = 5;
    st.showLives = true;
    st.lives = 3;
    st.follow = false;
    st.cry = false;
    moon ||= scene.children.find((o) => o.isDirectionalLight);
    document.querySelector('#hold i').style.background = 'var(--gold)';
    let quick = !live && (st.rite.f || 0) > 0;
    if (!live) {
      const s = seat(i0),
        d = quick ? 2.2 : i0 ? 8 : 6;
      H2.stand(s.x - sin(s.a) * d, s.z - cos(s.a) * d, s.a);
      h.dogAt(H2.x - cos(s.a) * 0.9, H2.z + sin(s.a) * 0.9, s.a);
      C.yaw = s.a;
    }
    for (let i = i0; i < 4; i++) {
      keepN(i);
      while (true) {
        yield* walkTo(i, quick);
        if (yield* pray(i)) break;
        // he had her
        st.lives--;
        st.rite.f = (st.rite.f || 0) + 1;
        yield* broken(i);
        P.light(i, 0);
        on = false;
        dim = 0;
        if (st.lives <= 0) {
          h.fail(
            B.broken === 'flame' ? 'Her flame went out' : 'Her prayer broke',
            B.broken === 'flame' ? DARK : LOST[i],
            'still',
          );
          while (true) yield;
        }
        const s = seat(i);
        H2.opt = {};
        H2.stand(s.x - sin(s.a) * 1.5, s.z - cos(s.a) * 1.5, s.a);
        h.dogAt(H2.x - cos(s.a) * 0.9, H2.z + sin(s.a) * 0.9, s.a + PI);
        C.yaw = s.a + PI;
        X.fade(1);
        h.end();
        X.hint(B.broken === 'flame' ? DARK : LOST[i]);
        if (st.lives === 1) speak('K13');
        quick = true;
      }
      quick = false;
      st.rite.f = 0;
      st.lives = 3;
      keepN(i + 1);
      yield* wake(i);
      X.wind(0.15 + i * 0.1);
      P.wind?.(0.3 + i * 0.2);
    }
    // all four are awake. Shiro's bark carries Yuki's with it from here on
    st.barkK = 2;
    st.barkMax = 0;
    st.howlK = null;
    st.wd = null;
    H2.opt = {};
    all().forEach(drop);
    on = false;
    quiet();
    D.drain = 1;
    st.holdName = '';
    document.querySelector('#hold i').style.background = '';
    X.headlight(0, 0, 0, 0);
    yield* next(true);
  }

  return {
    run,
    reset() {
      if (st.wd && /^rite/.test(st.wd.s)) st.wd = null;
      if (L) L.forEach(drop);
      if (on) h.show(0, 1);
      him.on = false;
      man.low = false;
      man.tiltZ = 0;
      man.eye = D;
      man.walk();
      on = false;
      dim = 0;
      stun = 0;
      kick = null;
      him.H = [];
      ribbon.visible = wave.visible = false;
      AS.forEach((s) => (s.t = s.d));
      edge.style.opacity = 0;
      mists.forEach((m) => ((m.visible = false), (m.k = 0)));
      document.querySelector('#hold i').style.background = '';
      document.getElementById('hold').style.display = '';
      st.barkK = 1;
      st.barkMax = 0;
      st.howlK = null;
      ring.visible = false;
      marks.forEach((e) => (e.style.opacity = 0));
      st.trace = null;
      man.eyes.forEach((e) => e.scale.setScalar(1));
      if (moon && night) {
        moon.color.copy(night);
        night = null;
      }
      dimK = 0;
      if (dimmed) {
        dimmed = false;
        P.lanterns?.forEach((l) => (l.on = 1));
      }
    },
    update(dt) {
      const go = on || AS.some((s) => s.t < s.d);
      ash.visible = go;
      if (!go && dimK < 0.01) return;
      ashes(dt);
      if (L)
        for (const q of L)
          if (q.on) {
            const y = q.s === 'fly' ? q.w.root.position.y : 0;
            q.u.value += clamp((q.vis ?? 1) - q.u.value, -dt * 3.2, dt * 1.5);
            q.w.animate(dt, h.T + q.jit * 3);
            low(q.w);
            q.w.root.position.y = y;
            const n = st.cine || far(q.w, D) < 6;
            for (const m of q.w.root.children) if (m.isSkinnedMesh) m.castShadow = n;
          }
      drawTrail(dt);
      const A = all();
      edge.style.opacity = st.cine || st.wd?.s !== 'rite' ? 0 : 1;
      cues.forEach((e, i) => cue(A[i], e, dt));
      marks.forEach(pointer);
      [him, ...(L || [])].forEach((q, i) => mist(mists[i], q.on ? q : null, dt));
      // the night goes out, and comes back in the lightning
      dimK = mix(dimK, dim, min(1, dt * 1.2));
      if (moon && dimK > 0.005) {
        night ||= moon.color.clone();
        const k = B.fl > 0 && !st.cine ? 1.5 : 1 - dimK * 0.9;
        moon.color.copy(night).multiplyScalar(st.cine ? 1 : k);
      } else if (night) {
        moon.color.copy(night);
        night = null;
      }
      if (dimK > 0.005 || dimmed) {
        // the lanterns go out, every one of them
        dimmed = dimK > 0.005;
        const k = dimmed && !st.cine ? 1 - dimK * 0.97 : 1;
        P.dim?.(k);
        P.lanterns?.forEach((l) => (l.on = k));
        X.dark(0.1 + dimK * 0.9);
      }
      const es = 1 + dimK * 1.6;
      for (const q of [him, ...(L || [])]) q.w.eyes.forEach((e) => e.scale.setScalar(es));
    },
  };
}
