// The four wake in small steps while Hana prays: dust, a bowed head, tears, a hand that is not where it was.
// Five clay lamps before each stone count the five verses. Offerings, his traces, and the ash of what was bitten.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { U, flames } from './rite/stone.js';
import { diya } from './rite/indian.js';
const { sin, cos, PI, min, max, abs, floor, random, hypot } = Math,
  ease = (v, to, k) => v + (to - v) * min(1, k);
// the hand that moves: where, how wide, where to. y of the neck below the eyes; bow and turn of the head
const MOVE = [
  { h: [0.02, 1.13, 0.22, 0.17], m: [0, 0.035, 0.02], n: 0.13, b: [0.2, 0.1] },
  { h: [0.0, 1.05, 0.33, 0.13], m: [0, 0.06, 0.03], n: 0.13, b: [0.17, -0.16] },
  { h: [-0.098, 0.86, 0.275, 0.12], m: [-0.03, 0.09, 0.03], n: 0.12, b: [0.12, 0.3] },
  { h: [0, 0, 9, 0.1], m: [0, 0, 0], n: 0.16, b: [0.13, 0.32] },
];
export function makeRitual(h, P) {
  const { X, st, snd } = h,
    root = P.root,
    G = (g, c, x, y, z, f) => {
      f?.(g);
      g = (g.index ? g.toNonIndexed() : g).translate(x, y, z);
      const n = g.attributes.position.count,
        q = new THREE.Color(c);
      g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: n * 3 }, (_, i) => q.toArray()[i % 3]), 3)); // prettier-ignore
      return g;
    },
    turn = (s, g) => g.rotateY(s.a).translate(s.x, 0, s.z),
    at = (s, r, q) => [s.x + sin(s.a) * r + cos(s.a) * q, s.z + cos(s.a) * r - sin(s.a) * q],
    lathe = (p, n = 16) => new THREE.LatheGeometry(p.map((v) => new THREE.Vector2(...v)), n),
    ball = (r, a = 1) => new THREE.SphereGeometry(r, 10, 7).scale(1, a, 1),
    ring = (r, t, a = PI * 2) => new THREE.TorusGeometry(r, t, 5, 18, a).rotateX(PI / 2),
    add = (o, l = 0) => ((o.receiveShadow = true), o.layers.set(l), root.add(o), o);

  /* ---------- what people still bring them, one kind for each ---------- */
  const T = [],
    R = P.statues.map((s) => s.plinth[2] / 2 + 0.8), // before the stones at its foot, in its own frame
    W = P.statues.map((s) => max(0.56, s.plinth[0] / 2 + 0.12)),
    Y = 0.035;
  const put = (i, ...g) => T.push(...g.map((q) => turn(P.statues[i], q)));
  {
    // Mother: a brass plate of rice, half a coconut, her red bangles; one is broken
    let r = R[0] + 0.12, w = W[0]; // prettier-ignore
    put(0, G(lathe([[0, 0], [0.13, 0], [0.155, 0.022], [0.148, 0.022], [0.125, 0.008], [0, 0.008]]), 0x8a6a2c, w, Y, r), G(ball(0.075, 0.45), 0xb8b09a, w - 0.03, Y + 0.008, r)); // prettier-ignore
    put(0, G(lathe([[0, 0], [0.04, 0.012], [0.056, 0.05], [0.05, 0.05], [0.034, 0.02], [0, 0.012]]), 0x4a3020, w + 0.07, Y + 0.012, r + 0.03), G(new THREE.CircleGeometry(0.05, 14).rotateX(-PI / 2), 0xb9b4a4, w + 0.07, Y + 0.045, r + 0.03)); // prettier-ignore
    for (let k = 0; k < 4; k++) put(0, G(ring(0.032, 0.0035, k ? PI * 2 : 2.4), k % 2 ? 0x8a1018 : 0x9a5a14, -w - 0.02 + k * 0.016, Y + 0.004 + k * 0.006, r + (k % 2) * 0.03)); // prettier-ignore
    // Father: his shoes, side by side, and a water pot that somebody kicked over
    r = R[1] + 0.12; w = W[1]; // prettier-ignore
    for (const k of [0, 1]) put(1, G(ball(0.05), 0x2e1c10, w + k * 0.12, Y, r, (g) => g.scale(0.85, 0.22, 2.3)), G(ring(0.036, 0.009, PI), 0x4a2c16, w + k * 0.12, Y + 0.006, r + 0.03, (g) => g.rotateX(-PI / 2))); // prettier-ignore
    put(1, G(lathe([[0, 0], [0.04, 0], [0.065, 0.045], [0.04, 0.095], [0.052, 0.11], [0.044, 0.11], [0.03, 0.09], [0, 0.02]]), 0x8a5a30, -w - 0.06, Y + 0.05, r, (g) => g.rotateZ(PI / 2 + 0.15).rotateY(0.7))); // prettier-ignore
    // little brother: marbles in a chalk ring, his wooden top
    r = R[2] + 0.14; w = W[2] + 0.04; // prettier-ignore
    for (let k = 0; k < 7; k++) put(2, G(ball(0.014 + (k === 3 ? 0.007 : 0)), [0x2c6a58, 0x8a2a1c, 0x2a4a86, 0xa8842a][k % 4], w + sin(k * 2.4) * 0.025 * k ** 0.7, Y + 0.013, r + cos(k * 2.4) * 0.025 * k ** 0.7)); // prettier-ignore
    put(2, G(ring(0.12, 0.003), 0x9a968a, w, Y - 0.001, r), G(lathe([[0, 0], [0.006, 0.02], [0.036, 0.06], [0.034, 0.075], [0.01, 0.085], [0, 0.1]]), 0x8a4a1c, -w, Y + 0.03, r, (g) => g.rotateZ(1.15))); // prettier-ignore
    // Yuki: bread with a bite out of it, a bone, a collar that nobody has worn since 1961
    r = R[3]; w = 0.58; // prettier-ignore
    for (let k = 0; k < 3; k++) put(3, G(new THREE.CylinderGeometry(0.075, 0.078, 0.007, 16, 1, false, k * 0.8, k === 2 ? 5 : 6.283), k % 2 ? 0x9a7a4c : 0x86653a, w + k * 0.012, Y + 0.004 + k * 0.008, r)); // prettier-ignore
    put(3, G(new THREE.CylinderGeometry(0.009, 0.009, 0.13, 7).rotateZ(PI / 2 - 0.3), 0xa9a18a, -w, Y + 0.012, r + 0.2));
    for (const [x, z] of [[-1, 1], [-1, -1], [1, 1], [1, -1]]) put(3, G(ball(0.015), 0xa9a18a, -w + x * 0.064, Y + 0.013, r + 0.2 + z * 0.01)); // prettier-ignore
    put(3, G(ring(0.07, 0.009), 0x5e1416, w + 0.18, Y + 0.008, r + 0.06), G(ball(0.014), 0x9a7a30, w + 0.18, Y + 0.014, r + 0.135));
  }
  add(new THREE.Mesh(mergeGeometries(T), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 })));

  /* ---------- soot: his hand on every plinth, three cuts of the knife; heaps of ash; the print of a shoe ---------- */
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  {
    const x = c.getContext('2d'),
      dot = (a, b, r, o = 1) => { x.globalAlpha = o; x.beginPath(); x.arc(a, b, r, 0, 7); x.fill(); }; // prettier-ignore
    x.fillStyle = x.strokeStyle = '#fff';
    x.filter = 'blur(1px)';
    x.lineCap = 'round';
    for (let i = 0; i < 420; i++) { const r = random() ** 0.8 * 54, a = random() * 7; dot(64 + sin(a) * r, 64 + cos(a) * r, 1 + (1 - r / 56) * 9 * random(), 0.5 - r / 130); } // prettier-ignore
    x.globalAlpha = 0.8;
    x.beginPath(); x.ellipse(192, 44, 19, 30, 0, 0, 7); x.ellipse(192, 100, 14, 17, 0, 0, 7); x.fill(); // prettier-ignore
    x.beginPath(); x.ellipse(322, 86, 21, 23, 0.2, 0, 7); x.fill(); // prettier-ignore
    [[-22, 78, -40, 50, 9], [-15, 62, -20, 22, 8], [-2, 60, -2, 12, 8], [10, 62, 15, 20, 8], [19, 70, 30, 36, 7]].forEach(([a, b, d, e, w]) => { x.lineWidth = w; x.beginPath(); x.moveTo(322 + a, b); x.lineTo(322 + d, e); x.stroke(); }); // prettier-ignore
    x.lineWidth = 3; // the palm slid down
    for (let i = 0; i < 5; i++) { x.globalAlpha = 0.35; x.beginPath(); x.moveTo(306 + i * 8, 96); x.lineTo(305 + i * 8, 112 + ((i * 7) % 13)); x.stroke(); } // prettier-ignore
    x.globalAlpha = 1;
    for (let i = 0; i < 3; i++) { x.lineWidth = 4 - i; x.beginPath(); x.moveTo(400 + i * 24, 20 + i * 6); x.lineTo(416 + i * 24, 104 - i * 9); x.stroke(); } // prettier-ignore
  }
  const map = new THREE.CanvasTexture(c),
    soot = (color, o) => new THREE.MeshStandardMaterial({ map, color, transparent: true, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -4, ...o }), // prettier-ignore
    cell = (k, w, d) => {
      const g = new THREE.PlaneGeometry(w, d),
        u = g.attributes.uv;
      for (let i = 0; i < 4; i++) u.setX(i, (k + 0.02 + u.getX(i) * 0.96) / 4);
      return g;
    },
    black = soot(0x050404),
    D = [];
  P.statues.forEach((s, i) => {
    const z = s.plinth[2] / 2 + 0.082,
      y = s.plinth[1] * 0.68;
    D.push(
      turn(s, cell(2, 0.25, 0.25).rotateZ([0.3, -0.5, 0.1, 0.4][i]).translate(i % 2 ? 0.24 : -0.24, y, z)),
      turn(s, cell(3, 0.22, 0.24).rotateZ(i).translate(i % 2 ? -0.26 : 0.27, y + 0.02, z)),
    );
    // he walked round each of them, and stood there
    for (let k = 0; k < 9; k++) {
      const a = -0.5 - k * 0.27, r = s.plinth[2] / 2 + 0.75, e = k % 2 ? 0.09 : -0.09; // prettier-ignore
      D.push(turn(s, cell(1, 0.28, 0.33).rotateX(-PI / 2).rotateY(a - PI / 2).translate(sin(a) * (r + e), 0.036, cos(a) * (r + e)))); // prettier-ignore
    }
  });
  add(new THREE.Mesh(mergeGeometries(D), black), 1);
  const heapG = cell(0, 1, 1).rotateX(-PI / 2),
    soleG = cell(1, 0.28, 0.33).rotateX(-PI / 2),
    grey = soot(0x5a5854),
    ember = soot(0x080606, { emissive: 0xff4a12, emissiveMap: map, emissiveIntensity: 0 }),
    marks = [...Array(18)].map(() => { const m = add(new THREE.Mesh(heapG, grey), 1); m.visible = false; return m; }); // prettier-ignore
  let mi = 0,
    glow = 0;
  const mark = (g, m, x, z, a, k) => {
    const o = marks[mi++ % marks.length];
    o.geometry = g;
    o.material = m;
    o.position.set(x, 0.034 + (mi % 9) * 0.0006, z);
    o.rotation.y = a;
    o.scale.setScalar(k);
    o.visible = true;
  };

  /* ---------- five verses, five lamps, and the flame she prays to ---------- */
  const N = 6,
    pos = [],
    cups = new THREE.InstancedMesh(diya(), new THREE.MeshStandardMaterial({ color: 0x6e3520, roughness: 0.95 }), 4 * N),
    o = new THREE.Object3D();
  P.statues.forEach((s, i) => {
    for (let k = 0; k < N; k++) {
      const [x, z] = k < 5 ? at(s, 1.42 - abs(k - 2) * 0.05 + (k === 2 ? 0.02 : 0), (k - 2) * 0.17) : at(s, 1.55, -0.3); // prettier-ignore
      pos.push([x, Y + 0.043, z + 0.059]);
      o.position.set(x, Y, z);
      o.scale.setScalar(k < 5 ? 1 : 1.5);
      if (k === 5) pos.at(-1)[1] += 0.022;
      o.updateMatrix();
      cups.setMatrixAt(i * N + k, o.matrix);
    }
  });
  cups.computeBoundingSphere();
  add(cups);
  const fl = flames(pos.map(([x, y, z], j) => [x, y, z, j % N === 5 ? 0.2 : 0.13, 0, 0, 0])),
    lv = fl.geometry.attributes.b,
    L = new Float32Array(4 * N);
  fl.material.vertexShader = fl.material.vertexShader.replace('float on=smoothstep(b.y,b.y+.10,k);', 'float on=b.y;');
  root.add(fl);

  /* ---------- dust that runs out of the cracks, drops from the eyes, smoke of a dead wick ---------- */
  const M = 90,
    A = [],
    B = [],
    v = new THREE.Vector3(),
    dustK = new THREE.Vector4();
  P.statues.forEach((s, i) => {
    s.g.updateMatrixWorld(true);
    const p = s.body.geometry.attributes.position,
      eyes = [s.mat.userData.u.uE0.value, s.mat.userData.u.uE1.value];
    for (let k = 0; k < M; k++) {
      const drop = k < 8;
      if (drop) v.copy(eyes[k % 2]).add({ x: 0, y: -0.13 * (i === 3 ? 1.6 : 1), z: 0.03 });
      else for (let q = 0; q < 9; q++) { v.fromBufferAttribute(p, (random() * p.count) | 0); if (v.y > 0.5 && v.z > -0.05) break; } // prettier-ignore
      s.body.localToWorld(v);
      A.push(v.x + (drop ? 0 : (random() - 0.5) * 0.06), v.y, v.z + (drop ? 0 : (random() - 0.5) * 0.06));
      B.push(i, random(), random(), drop ? 1 : 0);
    }
  });
  const smokeN = 24,
    SM = [...Array(smokeN)].map(() => ({ t: 9 }));
  for (let i = 0; i < smokeN; i++) { A.push(0, -9, 0); B.push(0, 9, random(), 2); } // prettier-ignore
  const pg = new THREE.BufferGeometry();
  pg.setAttribute('position', new THREE.Float32BufferAttribute(A, 3));
  pg.setAttribute('s', new THREE.Float32BufferAttribute(B, 4));
  const pts = new THREE.Points(
    pg,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { uT: U.uT, uK4: U.uK4, uD: { value: dustK }, uWind: U.uWind },
      vertexShader: `attribute vec4 s; uniform float uT,uWind; uniform vec4 uK4,uD; varying vec4 c; float g4(vec4 k,float i){return i<.5?k.x:i<1.5?k.y:i<2.5?k.z:k.w;}
void main(){ vec3 p=position; float a,z; float k=g4(uK4,s.x);
if(s.w>1.5){ float f=clamp(s.y,0.,1.); a=(1.-f)*f*1.6*step(s.y,1.); z=26.+60.*f; c=vec4(.30,.32,.36,a); }
else if(s.w>.5){ float f=fract(uT*.16+s.y)*4.; a=step(f,1.)*step(.2,k)*step(k,.96); p.y=max(p.y-f*f*1.2,.05); z=9.; c=vec4(.75,.85,1.,a*.8); }
else { float f=fract(uT*(.30+.2*s.z)+s.y); a=step(s.y*.97,g4(uD,s.x))*(1.-f)*smoothstep(0.,.08,f); p.y=max(p.y-f*f*(1.2+s.z),.04); p.x+=(uWind*.8+.12*sin(s.z*40.))*f*f*.5; p.z+=(uWind*.6+.12*sin(s.z*70.))*f*f*.5; z=(s.z>.8?14.:s.z>.4?7.:28.)*(1.+f*.6); c=vec4(vec3(.44,.42,.38),a*(s.z>.4?.9:.22)); }
vec4 q=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*q; gl_PointSize=clamp(z*1.5/-q.z,1.5,70.); if(a<.004)gl_Position=vec4(9.); }`,
      fragmentShader: 'varying vec4 c; void main(){ float d=length(gl_PointCoord-.5); gl_FragColor=vec4(c.rgb*.5,c.a*smoothstep(.5,.12,d)); }',
    }),
  );
  pts.frustumCulled = false;
  pts.renderOrder = 6;
  add(pts, 1);
  const base = 4 * M;
  const smoke = (j) => {
    for (let q = 0; q < 3; q++) {
      const e = SM.reduce((a, b, i) => (b.t > SM[a].t ? i : a), 0);
      SM[e].t = -q * 0.14;
      SM[e].p = pos[j];
    }
  };

  // a moth at every fire that burns
  const mg = new THREE.PlaneGeometry(0.03, 0.022).translate(0.015, 0, 0).rotateX(-PI / 2),
    mm = new THREE.MeshStandardMaterial({ color: 0xb0a088, side: 2 }),
    moths = P.statues.map(() => [1, -1].map((k) => { const m = add(new THREE.Mesh(mg, mm), 1); m.scale.x = k; m.visible = false; return m; })); // prettier-ignore

  /* ---------- the bar shows the verses too ---------- */
  const bar = document.querySelector('#hold .bar'),
    tick = document.createElement('div');
  tick.style.cssText =
    'height:6px;margin-top:-6px;position:relative;background:repeating-linear-gradient(90deg,transparent 0,transparent calc(20% - 2px),#ffe2b0b0 calc(20% - 2px),#ffe2b0b0 20%)';
  tick.hidden = true;
  bar.append(tick);

  /* ---------- the figures move only when nobody looks ---------- */
  const F = P.statues.map((s, i) => {
    const u = s.mat.userData.u,
      e = u.uE0.value.clone().add(u.uE1.value).multiplyScalar(0.5),
      m = MOVE[i];
    u.uBw.value.set(0, 0, e.y - m.n - 0.035, i === 3 ? e.z - 0.34 : -9);
    u.uNk.value.set(e.x, e.y - m.n, e.z - (i === 3 ? 0.2 : 0.085));
    u.uHa.value.set(...m.h);
    return { s, u, m, head: 0, hand: 0, held: s.body.children.map((q) => [q, q.position.clone()]) };
  });
  const dir = new THREE.Vector3();
  const seen = (s) => {
    X.cam.getWorldDirection(dir);
    v.copy(s.head).sub(X.cam.position).normalize();
    return v.dot(dir) > 0.35;
  };
  let first = true,
    was = [0, 0, 0, 0],
    verse = 0,
    hit = 0,
    dead = new Set(),
    all = null,
    lost = null,
    idx = -1;
  return {
    reset() {
      first = true;
      was = [0, 0, 0, 0];
      verse = hit = 0;
      all = lost = null;
      idx = -1;
      dead.clear();
      L.fill(0);
      dustK.set(0, 0, 0, 0);
      marks.forEach((m) => (m.visible = false));
      SM.forEach((q) => (q.t = 9));
      tick.hidden = true;
      bar.style.boxShadow = '';
    },
    update(dt) {
      const wd = st.wd?.s === 'rite' ? st.wd : null,
        b = wd?.B,
        T = h.T;
      P.statues.forEach((s, i) => {
        const k = s.shown,
          up = k > was[i] + 1e-5 && !first,
          f = F[i];
        // a slow trickle while it wakes, a fall when it breaks open, a cloud when she is torn out of her words
        const to = up ? (k > 0.45 ? 1 : 0.1 + k * 0.9) : was[i] - k > 0.003 ? 0.8 : 0;
        dustK.setComponent(i, ease(dustK.getComponent(i), to, dt * (to ? 4 : 0.8)));
        was[i] = k;
        const hd = k > 0.1 ? 1 : 0, ha = k > 0.27 ? 1 : 0; // prettier-ignore
        if ((f.head !== hd || f.hand !== ha) && (first || !seen(s))) {
          if (!first && b?.i === i && hd + ha > f.head + f.hand) dustK.setComponent(i, 1);
          f.head = hd;
          f.hand = ha;
          f.u.uBw.value.x = f.m.b[0] * hd;
          f.u.uBw.value.y = f.m.b[1] * hd;
          f.u.uHm.value.set(...f.m.m).multiplyScalar(ha);
          f.held.forEach(([q, p]) => q.position.copy(p).addScaledVector(f.u.uHm.value, i === 1 ? 0.5 : 1));
        }
        // the lamps of its verses
        const mine = b && b.i === i;
        for (let j = 0; j < N; j++) {
          const n = i * N + j;
          let to = k > 0.6 ? 1 : 0;
          if (mine) {
            const p = (b.p / b.W.need) * 5 - j;
            to = j < 5 ? (p >= 1 ? 1 : p > 0.08 ? (0.25 + 0.35 * p) * (1 - b.hit * 0.8) : 0) : (0.3 + 0.7 * b.flame) * (1 - b.hit * 0.75); // prettier-ignore
            if (b.broken) to = 0;
            else if (wd.all().some((q) => q.real && q.s === 'kill')) to *= 0.3 + 0.2 * sin(T * 31 + j * 2);
          }
          if (L[n] > 0.12 && to < 0.05) smoke(n);
          L[n] = first || to < 0.05 ? to : ease(L[n], to, dt * 7);
          lv.setY(n, L[n]);
        }
        const [m0, m1] = moths[i],
          a = T * (1.9 + i * 0.2) + i * 2,
          r = 0.2 + 0.09 * sin(T * 1.3 + i);
        m0.visible = m1.visible = k > 0.6;
        if (k > 0.6) {
          const l = s.lamp.l.position;
          for (const [m, q] of [[m0, 1], [m1, -1]]) { m.position.set(s.lamp.x + sin(a) * r, l.y - 0.3 + 0.12 * sin(T * 2.7 + i), s.lamp.z + cos(a * 1.1) * r); m.rotation.set(0, a + PI / 2, q * 0.9 * sin(T * 34)); } // prettier-ignore
        }
      });
      lv.needsUpdate = true;
      if (b) {
        if (idx !== b.i || b.p < 0.05) verse = floor((b.p / b.W.need) * 5);
        idx = b.i;
        all = wd.all;
        const n = floor((b.p / b.W.need) * 5 + 1e-4);
        // a verse is safe: its lamp stands up and a small bell answers
        if (n > verse && n < 5) snd.chime();
        verse = max(verse, n);
        if (b.broken && lost !== b.i) {
          // he stood behind her. The ash keeps the print of his shoes
          lost = b.i;
          const s = P.statues[b.i];
          for (const q of [-0.1, 0.1]) mark(soleG, black, ...at(s, 2.58 + q * 0.3, q), s.a + q, 1);
        } else if (!b.broken) lost = null;
      }
      hit = b ? max(b.hit, b.broken ? 1 : 0) : 0;
      tick.hidden = !b;
      bar.style.boxShadow = hit > 0.05 ? `0 0 ${(4 + hit * 12) | 0}px rgba(220,40,30,${hit.toFixed(2)})` : '';
      if (all && /^rite/.test(st.wd?.s || '')) {
        for (const q of all()) {
          if (q.s !== 'die') dead.delete(q);
          else if (!dead.has(q)) {
            dead.add(q);
            if (q.real) glow = 1;
            mark(heapG, q.real ? ember : grey, q.w.x, q.w.z, random() * 6, q.real ? 1.15 : 0.7 + random() * 0.25);
          }
        }
      }
      glow = max(0, glow - dt * 0.16);
      ember.emissiveIntensity = glow * (1.1 + 0.4 * sin(T * 9));
      const p = pg.attributes.position,
        q = pg.attributes.s;
      SM.forEach((e, i) => {
        if (e.t > 1.05) return;
        e.t += dt * 0.55;
        q.setY(base + i, e.t < 0 ? 9 : e.t);
        const w = U.uWind.value;
        p.setXYZ(base + i, e.p[0] + sin(T * 2 + i) * 0.03 * e.t + w * 0.3 * e.t, e.p[1] + 0.03 + e.t * 0.55, e.p[2] + w * 0.2 * e.t);
        p.needsUpdate = q.needsUpdate = true;
      });
      first = false;
    },
  };
}
