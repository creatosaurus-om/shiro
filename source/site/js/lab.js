// The room that isn't there: a maze of haveli walls and barred shutters that is built again every time a knot is bitten loose.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { walls, solids } from './house.js';
import { clamp, mix, smooth } from './sdf.js';
import { paper, fbm } from './textures.js';
import { mats, Bench, makeDiya } from './containers.js';
import { bell, garland, weld } from './keepsakes.js';
import { furnish, ROOMS, FIXED, KNOTS } from './labroom.js';
import { doubleDoor } from './haveli.js';
import { puppet } from './home.js';
import { wrongs } from './x-maze.js';
import { makeClimb } from './climb.js';
const { sin, cos, atan2, hypot, PI, max, min, abs, random, floor } = Math;
export const LX = 700,
  N = 9,
  S = 2.5;
export function buildLab(k) {
  // floor, ceiling and lanterns; the walls belong to makeLab
  const { box, plane, lamp, H } = k,
    L = N * S,
    c = LX + L / 2;
  plane('stone', LX - 0.2, LX + L + 0.2, -0.2, L + 0.2);
  box('timber', L + 0.4, 0.06, L + 0.4, c, H + 0.02, L / 2);
  for (let i = 0; i < L; i++) box('dark', 0.07, 0.08, L, LX + 0.5 + i, H - 0.04, L / 2);
  for (const [i, j] of [
    [1, 1],
    [8, 1],
    [1, 8],
    [8, 8],
    [5, 4],
    [4, 7],
    [3, 2],
    [7, 5],
    [0, 5],
    [6, 7],
  ])
    lamp(LX + i * S + 0.26, j * S + 0.26, 2.1, 6);
  for (let i = k.solids.length - 1; i >= 0; i--)
    if (k.solids[i][0] > LX - 1 && k.solids[i][0] < LX + 30) k.solids.splice(i, 1);
}
export function makeLab(h, A) {
  const { X, st, D, C, man, H2, snd, house } = h,
    { scene } = X,
    { shot, move, wait, begin, end, talk, dogAt, face, show, at, after, task } = { ...h, ...A },
    { setDoor } = A,
    sl = h.sl, // the passage between two places
    far = (a, b) => hypot(a.x - b.x, a.z - b.z),
    say = (w, t, s = 3) => X.say(w, t, s, true),
    t3 = (t) => task('A room that isn’t there', t),
    MT = house.mats,
    HH = 2.45;
  const pan = (q) => clamp(-sin(atan2(q.x - D.x, q.z - D.z) - C.yaw) * 0.95, -0.95, 0.95),
    ang = (q) => abs(((((atan2(q.x - D.x, q.z - D.z) - C.yaw + PI) % (2 * PI)) + 2 * PI) % (2 * PI)) - PI);
  const lamps = house.maze.lamps.filter((l) => l.x > LX - 1 && l.x < LX + 30),
    root = new THREE.Group();
  root.visible = false;
  scene.add(root);
  /* ---------- wall panels ---------- */
  const uv = (g, s = 1.8) => {
      const p = g.attributes.position,
        u = g.attributes.uv,
        n = g.attributes.normal;
      for (let i = 0; i < p.count; i++)
        u.setXY(i, (abs(n.getX(i)) > 0.5 ? p.getZ(i) : p.getX(i)) / s, p.getY(i) / s);
      return g;
    },
    bx = (w, hh, d, x, y, z) => {
      const g = uv(new THREE.BoxGeometry(w, hh, d));
      g.translate(x, y, z);
      return g.toNonIndexed();
    };
  const MAXN = 2 * N * (N + 1),
    inst = (g, m) => {
      const I = new THREE.InstancedMesh(g, m, MAXN);
      I.castShadow = I.receiveShadow = true;
      I.frustumCulled = false;
      root.add(I);
      return I;
    };
  const plG = bx(S, HH, 0.07, 0, HH / 2, 0),
    frG = mergeGeometries([
      bx(0.14, HH, 0.14, -S / 2, HH / 2, 0),
      bx(0.14, HH, 0.14, S / 2, HH / 2, 0),
      bx(S, 0.14, 0.12, 0, 0.07, 0),
    ]),
    shG = new THREE.PlaneGeometry(S - 0.12, 1.82).translate(0, 1.0, 0),
    // a window: a pointed arch in the stone, iron bars in it, a stone sill
    arG = (() => {
      const o = new THREE.Shape(),
        q = new THREE.Path(),
        w = 0.86;
      o.moveTo(-S / 2, 0)
        .lineTo(S / 2, 0)
        .lineTo(S / 2, HH)
        .lineTo(-S / 2, HH)
        .lineTo(-S / 2, 0);
      q.moveTo(-w, 0.5).lineTo(-w, 1.3);
      // cusped, the way the masons of the hills cut it
      for (const [x, y, a, b] of [
        [-0.62, 1.62, -0.88, 1.6],
        [-0.3, 1.82, -0.5, 1.84],
        [0, 2.02, -0.12, 1.86],
        [0.3, 1.82, 0.12, 1.86],
        [0.62, 1.62, 0.5, 1.84],
        [w, 1.3, 0.88, 1.6],
      ])
        q.quadraticCurveTo(a, b, x, y);
      q.lineTo(w, 0.5).lineTo(-w, 0.5);
      o.holes.push(q);
      const g = new THREE.ExtrudeGeometry(o, {
        depth: 0.16,
        bevelEnabled: false,
        curveSegments: 5,
      }).translate(0, 0, -0.08);
      return mergeGeometries([uv(g), bx(1.86, 0.07, 0.24, 0, 0.47, 0)]);
    })(),
    laG = mergeGeometries([
      ...[...Array(8)].map((_, i) =>
        new THREE.CylinderGeometry(0.013, 0.013, 1.6, 7).translate((i - 3.5) * 0.21, 1.25, 0).toNonIndexed(),
      ),
      ...[0.85, 1.35].map((y) => bx(1.72, 0.045, 0.014, 0, y, 0)),
    ]),
    // aipan: white rice paste on a band of red earth, along the foot of every wall
    aiG = mergeGeometries(
      [0, PI].map((a) => new THREE.PlaneGeometry(S - 0.14, 0.4).translate(0, 0.34, 0.086).rotateY(a)),
    );
  // old lime wash: damp stains, and patches where it has fallen off the stones
  const wallT = paper(
    (c, w, h) => {
      const d = c.createImageData(w, h);
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
          const u = x / w,
            v = y / h,
            damp = fbm(u, v, 3, 3, 5),
            gone = fbm((u + 0.37) % 1, (v + 0.61) % 1, 4, 4, 5),
            g = fbm(u, v, 24, 24, 3),
            k = 0.72 + damp * 0.5 + (g - 0.5) * 0.25;
          let col = [150 * k, 148 * k, 134 * k];
          if (gone > 0.6) {
            const row = Math.floor(v * 14),
              joint = (v * 14) % 1 < 0.14 || (u * 7 + (row % 2) * 0.5) % 1 < 0.07,
              t = joint ? 0.5 : 0.8 + g * 0.5;
            col = [112 * t, 74 * t, 54 * t];
          } else if (gone > 0.585) col = [70, 62, 52];
          d.data.set([...col, 255], (y * w + x) * 4);
        }
      c.putImageData(d, 0, 0);
    },
    512,
    512,
  );
  wallT.wrapS = wallT.wrapT = THREE.RepeatWrapping;
  const limeM = new THREE.MeshStandardMaterial({
    map: wallT,
    bumpMap: wallT,
    bumpScale: 1.5,
    roughness: 0.95,
  });
  // moonlight on the dirty glass behind the bars
  const dimM = new THREE.MeshStandardMaterial({
    map: wallT,
    color: 0x59616c,
    emissiveMap: wallT,
    emissive: 0x6f8fc4,
    emissiveIntensity: 0.075,
    roughness: 1,
    side: 2,
  });
  const aipan = (w, h, f) => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const x = c.getContext('2d'),
      D8 = (a, b, r) => {
        x.beginPath();
        x.arc(a, b, r, 0, 7);
        x.fill();
      };
    x.fillStyle = x.strokeStyle = '#d9d2c0';
    x.lineCap = 'round';
    f(x, D8);
    // drawn with the fingers, long ago: it is worn away in places
    x.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 260; i++) {
      x.globalAlpha = 0.25 + (i % 5) * 0.12;
      D8((i * 97.3) % w, (i * 61.7) % h, 1 + (i % 7) * 0.9);
    }
    x.globalCompositeOperation = 'destination-over';
    x.globalAlpha = 1;
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = 'srgb';
    t.anisotropy = 4;
    return [t, x];
  };
  const bandT = (() => {
    const [t, x] = aipan(1024, 176, (x, dot) => {
      x.lineWidth = 6;
      for (const y of [12, 26, 150, 164]) {
        x.beginPath();
        x.moveTo(0, y);
        x.lineTo(1024, y);
        x.stroke();
      }
      x.lineWidth = 5;
      for (let i = 0; i < 16; i++) {
        const a = i * 64;
        // the steps of the goddess's hill: triangle in triangle, and a dot
        for (const k of [0, 16]) {
          x.beginPath();
          x.moveTo(a + 4 + k, 140 - k * 0.4);
          x.lineTo(a + 32, 46 + k * 1.7);
          x.lineTo(a + 60 - k, 140 - k * 0.4);
          x.closePath();
          x.stroke();
        }
        dot(a + 32, 118, 6);
        for (const k of [-10, 0, 10]) dot(a + 64 + k, 44 + abs(k), 4);
      }
    });
    x.fillStyle = '#5e2015';
    x.fillRect(0, 0, 1024, 176);
    return t;
  })();
  const pl = inst(plG, limeM),
    ar = inst(arG, limeM),
    ai = inst(aiG, new THREE.MeshStandardMaterial({ map: bandT, roughness: 0.95 })),
    fr = inst(frG, MT.dark),
    sh = inst(shG, dimM),
    la = inst(laG, MT.dark);
  sh.castShadow = ai.castShadow = false;
  // every quarter of the room has its own old paint: lime, indigo, red earth, turmeric
  const PAINT = [
      [1, 1, 0.95],
      [0.42, 0.62, 1.15],
      [1.25, 0.55, 0.4],
      [1.3, 1.02, 0.42],
    ].map((c) => new THREE.Color(...c)),
    paint = (I, n, w) =>
      I.setColorAt(n, PAINT[(w.x > LX + (N * S) / 2 ? 1 : 0) + (w.z > (N * S) / 2 ? 2 : 0)]);
  // a shape behind the paper
  const shM = () =>
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: 2,
      uniforms: { k: { value: 0 }, t: { value: 0 }, kind: { value: 0 } },
      vertexShader:
        'varying vec2 u;void main(){u=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec2 u;uniform float k,t,kind;float cap(vec2 p,vec2 a,vec2 b,float r){vec2 q=b-a;float f=clamp(dot(p-a,q)/dot(q,q),0.,1.);return length(p-a-q*f)-r;}float el(vec2 p,vec2 c,vec2 r){return (length((p-c)/r)-1.)*min(r.x,r.y);}void main(){vec2 p=u;p.x+=sin(t*.7)*.015;float d=9.;if(kind<.5){d=min(el(p,vec2(0.,1.62),vec2(.115,.15)),el(p,vec2(0.,.75),vec2(.27,.74)));d=min(d,cap(p,vec2(.25,1.2),vec2(.36,.72),.055));}else if(kind<1.5){d=min(el(p,vec2(0.,1.02),vec2(.12,.14)),el(p,vec2(0.,.45),vec2(.2,.46)));d=min(d,el(p,vec2(0.,.95),vec2(.16,.24)));}else{for(int i=0;i<2;i++){float s=float(i)*2.-1.;vec2 c=vec2(s*.42,1.05+s*.08);d=min(d,el(p,c,vec2(.075,.085)));for(int j=0;j<4;j++){float f=float(j)-1.5;d=min(d,cap(p,c+vec2(f*.036,.06),c+vec2(f*.075,.24-abs(f)*.02),.016));}d=min(d,cap(p,c+vec2(-s*.06,-.01),c+vec2(-s*.15,.07),.018));}}float a=1.-smoothstep(-.03,.035,d);gl_FragColor=vec4(0.,0.,.004,a*.93*k);}`,
    });
  const shades = [0, 1, 2, 3].map(() => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(S - 0.14, 1.8).translate(0, 1, 0), shM());
    m.visible = false;
    m.renderOrder = 3;
    root.add(m);
    return { m, u: m.material.uniforms, w: null, s: 0, t: 0 };
  });
  // photographs that change when you are not looking, holes to look through, seals to tear
  const PH = ['a', 'b', 'c', 'd', 'e'],
    tex = {};
  for (const n of PH) {
    const t = new THREE.Texture();
    t.colorSpace = 'srgb';
    const i = new Image();
    i.onload = () => {
      t.image = i;
      t.needsUpdate = true;
    };
    i.src = globalThis.TEX?.['family-' + n] || 'tex/family-' + n + '.webp';
    tex[n] = t;
  }
  const photos = [0, 1, 2, 3, 4].map(() => {
    const g = new THREE.Group(),
      p = new THREE.Mesh(
        new THREE.PlaneGeometry(0.82, 0.6),
        new THREE.MeshStandardMaterial({
          map: tex.a,
          emissiveMap: tex.a,
          emissive: 0xffffff,
          emissiveIntensity: 0.22,
          roughness: 0.5,
        }),
      ),
      f = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.7, 0.03), mats.woodDark);
    f.position.z = -0.018;
    g.add(p, f, garland(0.84, 0.66));
    root.add(g);
    return { g, p, n: 0, seen: 0 };
  });
  const holes = [0, 1, 2].map(() => {
    const g = new THREE.Group(),
      a = new THREE.Mesh(
        new THREE.CircleGeometry(0.05, 20),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.0, 0.5) }),
      ),
      b = new THREE.Mesh(new THREE.RingGeometry(0.05, 0.085, 20), MT.lacquer);
    g.add(a, b);
    root.add(g);
    return { g };
  });
  // turmeric hand on the wall, three iron nails, and red and yellow thread wound round them
  const handT = (() => {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 160;
    const x = c.getContext('2d'),
      e = (a, b, r, q, w) => {
        x.beginPath();
        x.ellipse(a, b, r, q, w, 0, 7);
        x.fill();
      };
    x.fillStyle = '#e0a020';
    e(64, 112, 29, 31, 0);
    e(29, 100, 10, 27, -0.7);
    [
      [42, 66, 9, 34, -0.15],
      [57, 58, 9, 40, -0.04],
      [74, 61, 9, 37, 0.07],
      [89, 76, 8, 30, 0.2],
    ].forEach((q) => e(...q));
    for (const k of [38, 57, 76]) x.fillRect(k - 1, 140, 4, 6 + (k % 7) * 2); // it ran
    x.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 150; i++) {
      x.globalAlpha = 0.5;
      e((i * 97.3) % 128, (i * 61.7) % 160, 1 + (i % 4), 1 + (i % 3), 0);
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = 'srgb';
    return t;
  })();
  const yellow = new THREE.MeshStandardMaterial({ color: 0xc08a18, roughness: 0.9 });
  const seals = KNOTS.map((k, n) => {
    const g = new THREE.Group(),
      b = new Bench(),
      h = new THREE.Mesh(
        new THREE.PlaneGeometry(0.42, 0.52),
        new THREE.MeshStandardMaterial({
          map: handT,
          emissiveMap: handT,
          emissive: 0xffb050,
          emissiveIntensity: 0.4,
          transparent: true,
          depthWrite: false,
        }),
      ),
      nail = [
        [-0.17, 0.03],
        [0.17, 0.05],
        [0, -0.2],
      ];
    for (const [x, y] of nail) {
      b.cyl(mats.iron, 0.011, 0.006, 0.15, x, y, 0.06, { rx: PI / 2 - 0.12, s: 8 });
      b.cyl(mats.iron, 0.024, 0.024, 0.012, x, y + 0.008, 0.136, { rx: PI / 2 - 0.12, s: 9 });
    }
    for (let k = 0; k < 8; k++) {
      const z = 0.03 + k * 0.012,
        o = 0.012 + k * 0.001;
      const p = nail.map(([x, y]) => [x * (1 + o * 5), y + (y < 0 ? -o : o), z]);
      for (let i = 0; i < 3; i++)
        b.tube(k % 2 ? yellow : mats.thread, [p[i], [mix(p[i][0], p[(i + 1) % 3][0], 0.5), mix(p[i][1], p[(i + 1) % 3][1], 0.5) - 0.012, z + 0.004 * sin(k * 3 + i)], p[(i + 1) % 3]], 0.0065, 8, 5); // prettier-ignore
    }
    // the knot, and its two ends
    b.add(new THREE.SphereGeometry(0.036, 12, 9).scale(1.2, 0.9, 0.8), mats.thread, 0, 0.045, 0.085);
    for (const s of [-1, 1])
      b.tube(s > 0 ? yellow : mats.thread, [[0, 0.04, 0.1], [s * 0.05, -0.03, 0.115], [s * 0.035, -0.16, 0.1], [s * 0.06, -0.3, 0.085]], 0.008, 14, 5); // prettier-ignore
    h.position.set(0, 0, 0.012);
    g.add(h, b.done());
    root.add(g);
    return { g, k, n, done: false };
  });
  // what stays where it is when the walls move: one thing for every hall, so that he can tell them apart
  {
    const at0 = (i, j, o, y = 0, ry = 0) => {
        o.position.set(LX + (i + 0.5) * S, y, (j + 0.5) * S);
        o.rotation.y += ry;
        root.add(o);
        return o;
      },
      top = 2.42;
    // the great pattern on the floor, with lamps round it
    const [t] = aipan(512, 512, (x, dot) => {
      x.translate(256, 256);
      for (const [r, w] of [
        [244, 6],
        [228, 4],
        [150, 5],
        [70, 5],
      ]) {
        x.lineWidth = w;
        x.beginPath();
        x.arc(0, 0, r, 0, 7);
        x.stroke();
      }
      x.lineWidth = 5;
      for (let i = 0; i < 24; i++) {
        x.save();
        x.rotate((i * PI) / 12);
        x.beginPath();
        x.moveTo(-18, -154);
        x.quadraticCurveTo(-22, -196, 0, -222);
        x.quadraticCurveTo(22, -196, 18, -154);
        x.stroke();
        dot(0, -182, 5);
        if (i % 3 === 0) {
          x.beginPath();
          x.moveTo(0, -72);
          x.quadraticCurveTo(34, -108, 0, -146);
          x.quadraticCurveTo(-34, -108, 0, -72);
          x.stroke();
          dot(0, -108, 7);
        }
        x.restore();
      }
      for (const a of [0, PI / 4]) {
        x.beginPath();
        for (let i = 0; i < 5; i++) x.lineTo(sin((i * PI) / 2 + a) * 60, -cos((i * PI) / 2 + a) * 60);
        x.stroke();
      }
      dot(0, 0, 9);
    });
    const fl = new THREE.Mesh(
      new THREE.PlaneGeometry(2.15, 2.15).rotateX(-PI / 2),
      new THREE.MeshStandardMaterial({ map: t, transparent: true, depthWrite: false, roughness: 0.95, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: 0.05 }), // prettier-ignore
    );
    at0(4, 6, fl, 0.012);
    const ring = new THREE.Group(),
      flame = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.8, 1.0, 0.4) });
    for (let i = 0; i < 6; i++) {
      const d = makeDiya(flame);
      d.position.set(sin(i * 1.047) * 0.98, 0, cos(i * 1.047) * 0.98);
      ring.add(d);
    }
    at0(4, 6, ring);
    // one bell, much too big
    at0(7, 5, bell(0.34, 0.5), top);
    // the roots of the banyan have come through, with the threads people tied to it
    const rb = new Bench();
    for (let i = 0; i < 17; i++) {
      const x = sin(i * 2.4) * (0.2 + (i % 6) * 0.17),
        z = cos(i * 2.4) * (0.2 + (i % 6) * 0.17),
        l = 0.9 + ((i * 0.37) % 1) * 1.25,
        r = 0.012 + (i % 4) * 0.009;
      rb.tube(mats.woodDark, [[x, 0, z], [x + sin(i * 5) * 0.09, -l * 0.4, z + cos(i * 3) * 0.08], [x + sin(i * 3) * 0.12, -l * 0.75, z], [x + sin(i) * 0.16, -l, z + 0.05]], r, 14, 6); // prettier-ignore
      if (i % 2) for (let k = 0; k < 4; k++) rb.ring(mats.thread, r * 1.15, 0.005, x + sin(i * 5) * 0.09, -l * 0.4 - k * 0.011, z + cos(i * 3) * 0.08, { s: 12, q: 5 }); // prettier-ignore
    }
    at0(2, 2, rb.done(), top + 0.03);
  }
  const kit = furnish(root, LX, tex),
    exit = new THREE.Group();
  {
    const b = new THREE.Mesh(
      new THREE.PlaneGeometry(1.2, 1.9),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 1.1, 0.6) }),
    );
    // eyes made for the dark would see nothing but white
    b.onBeforeRender = () => {
      const k = 1 - 0.86 * (X.vision?.k || 0);
      b.material.color.setRGB(1.5 * k, 1.1 * k, 0.6 * k);
    };
    b.position.set(0, 0.97, 0.06);
    exit.add(b);
    // the carved doors of a lit room, standing ajar
    const d = doubleDoor(MT, 1.2, 1.9);
    d.userData.open(0.55, 1, 1.4);
    d.position.set(0, 0.97, 0.09);
    exit.add(d);
    for (const [w, hh, x, y] of [
      [0.14, 2.05, -0.68, 1.02],
      [0.14, 2.05, 0.68, 1.02],
      [1.5, 0.14, 0, 1.99],
    ]) {
      const q = new THREE.Mesh(new THREE.BoxGeometry(w, hh, 0.16), MT.dark);
      q.position.set(x, y, 0.08);
      exit.add(q);
    }
    exit.visible = false;
    root.add(exit);
  }
  const paws = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const x = c.getContext('2d');
    x.fillStyle = '#fff';
    const e = (a, b, r, q) => {
      x.beginPath();
      x.ellipse(a, b, r, q, 0, 0, 7);
      x.fill();
    };
    e(32, 42, 13, 10);
    e(14, 27, 5, 7);
    e(25, 17, 5, 8);
    e(39, 17, 5, 8);
    e(50, 27, 5, 7);
    const t = new THREE.CanvasTexture(c),
      mk = (w, l, tx, col, n) => {
        const I = new THREE.InstancedMesh(
          new THREE.PlaneGeometry(w, l).rotateX(-PI / 2),
          new THREE.MeshStandardMaterial({
            color: col,
            roughness: 0.05,
            transparent: true,
            alphaMap: tx,
            depthWrite: false,
            polygonOffset: true,
            polygonOffsetFactor: -4,
          }),
          n,
        );
        I.frustumCulled = false;
        I.count = 0;
        I.renderOrder = 2;
        root.add(I);
        return { I, n: 0, max: n };
      };
    const c2 = document.createElement('canvas');
    c2.width = 64;
    c2.height = 128;
    const y = c2.getContext('2d');
    y.fillStyle = '#fff';
    const f = (a, b, r, q) => {
      y.beginPath();
      y.ellipse(a, b, r, q, 0, 0, 7);
      y.fill();
    };
    f(33, 102, 11, 16);
    f(37, 74, 7, 22);
    f(31, 46, 14, 18);
    f(20, 20, 6, 8);
    f(30, 15, 4, 7);
    f(38, 16, 4, 6);
    f(45, 21, 3, 5);
    return {
      dog: mk(0.07, 0.075, t, 0x0a0506, 420),
      man: mk(0.15, 0.31, new THREE.CanvasTexture(c2), 0x1c0305, 260),
    };
  })();
  const q4 = new THREE.Matrix4(),
    e4 = new THREE.Euler(),
    print = (P, x, z, a, s) => {
      e4.set(0, a + PI, 0);
      q4.makeRotationFromEuler(e4);
      q4.setPosition(x + cos(a) * s, 0.009, z - sin(a) * s);
      P.I.setMatrixAt(P.n % P.max, q4);
      P.n++;
      P.I.count = min(P.n, P.max);
      P.I.instanceMatrix.needsUpdate = true;
    };

  /* ---------- the maze itself ---------- */
  const cell = (p) => [clamp(floor((p.x - LX) / S), 0, N - 1), clamp(floor(p.z / S), 0, N - 1)],
    mid = (i, j) => ({ x: LX + (i + 0.5) * S, z: (j + 0.5) * S }),
    DIR = [
      [1, 0],
      [0, 1],
      [-1, 0],
      [0, -1],
    ];
  let V = [],
    Hh = [],
    mine = []; // V[i][j]: wall on the left of cell i,j; Hh[i][j]: wall above it
  const open = (i, j, d) => {
    const [a, b] = DIR[d],
      x = i + a,
      z = j + b;
    if (x < 0 || z < 0 || x >= N || z >= N) return false;
    return !(d === 0 ? V[x][j] : d === 2 ? V[i][j] : d === 1 ? Hh[i][z] : Hh[i][j]);
  };
  function clearWalls() {
    mine.forEach((w) => {
      const i = walls.indexOf(w);
      if (i >= 0) walls.splice(i, 1);
    });
    mine = [];
  }
  // the rooms are always open inside; what leans on a wall keeps that wall
  const key = (v, i, j) => v + ',' + i + ',' + j,
    keep = new Set(FIXED.map((w) => key(...w))),
    leans = new Set([...FIXED, ...KNOTS.map((q) => q.w)].map((w) => key(...w))),
    inside = new Set(),
    roomAt = (i, j) => ROOMS.find((r) => i >= r.i && i < r.i + 2 && j >= r.j && j < r.j + 2);
  for (const r of ROOMS)
    for (const k of [0, 1]) {
      inside.add(key(1, r.i + 1, r.j + k));
      inside.add(key(0, r.i + k, r.j + 1));
    }
  // furniture against the outer wall: no door there
  for (const q of kit.spots)
    for (const d of DIR) {
      const [i, j] = cell({ x: q.x, z: q.z });
      if (sin(q.yaw) * d[0] + cos(q.yaw) * d[1] < -0.7)
        leans.add(key(...(d[0] ? [1, i + (d[0] > 0 ? 1 : 0), j] : [0, i, j + (d[1] > 0 ? 1 : 0)])));
    }
  const side = (i, j, d) =>
      d === 0 ? [1, i + 1, j] : d === 2 ? [1, i, j] : d === 1 ? [0, i, j + 1] : [0, i, j],
    get = (v, i, j) => (v ? V[i][j] : Hh[i][j]),
    set = (v, i, j, k) => {
      if (v) V[i][j] = k;
      else Hh[i][j] = k;
    },
    on = (i, j) => i >= 0 && j >= 0 && i < N && j < N,
    exits = (i, j) => [0, 1, 2, 3].filter((d) => open(i, j, d));
  function carve() {
    V = [...Array(N + 1)].map(() => Array(N).fill(true));
    Hh = [...Array(N)].map(() => Array(N + 1).fill(true));
    const seen = [...Array(N)].map(() => Array(N).fill(false)),
      S0 = [],
      visit = (i, j) => {
        const r = roomAt(i, j);
        for (const [a, b] of r
          ? [
              [r.i, r.j],
              [r.i + 1, r.j],
              [r.i, r.j + 1],
              [r.i + 1, r.j + 1],
            ]
          : [[i, j]]) {
          // prettier-ignore
          seen[a][b] = true;
          S0.push([a, b]);
        }
        S0.push([i, j]);
      };
    for (const k of inside) set(...k.split(',').map(Number), false);
    // from the door a straight way leads to the washing: the first thing he shows you is how far you can see
    for (const j of [8, 7, 6, 5]) Hh[4][j] = false;
    visit(4, 4);
    for (const j of [5, 6, 7, 8]) visit(4, j);
    while (S0.length) {
      const [i, j] = S0[S0.length - 1],
        o = [0, 1, 2, 3].filter((d) => {
          const x = i + DIR[d][0],
            z = j + DIR[d][1];
          return on(x, z) && !seen[x][z] && !keep.has(key(...side(i, j, d)));
        });
      if (!o.length) {
        S0.pop();
        continue;
      }
      const d = o[(random() * o.length) | 0];
      set(...side(i, j, d), false);
      visit(i + DIR[d][0], j + DIR[d][1]);
    }
    // no dead ends: every cell can be left on two sides, every room by two doors
    const free = (i, j) =>
        [0, 1, 2, 3].filter(
          (d) => on(i + DIR[d][0], j + DIR[d][1]) && !open(i, j, d) && !keep.has(key(...side(i, j, d))),
        ),
      more = (C) => {
        const L = C.flatMap(([i, j]) => free(i, j).map((d) => side(i, j, d)));
        if (L.length) set(...L[(random() * L.length) | 0], false);
      };
    for (const r of ROOMS) {
      const C = [0, 1, 2, 3].map((k) => [r.i + (k & 1), r.j + (k >> 1)]),
        n = C.reduce((n, [i, j]) => n + exits(i, j).length, 0) - 8;
      if (n < 2) more(C);
    }
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) if (exits(i, j).length < 2) more([[i, j]]);
  }
  // ways to t; toll(x, z): what a cell costs on top (99: nobody goes through)
  function flow(t, toll) {
    const g = [...Array(N)].map(() => Array(N).fill(99)),
      [a, b] = cell(t),
      Q = [[a, b]];
    g[a][b] = 0;
    while (Q.length) {
      const [i, j] = Q.shift();
      for (let d = 0; d < 4; d++)
        if (open(i, j, d)) {
          const x = i + DIR[d][0],
            z = j + DIR[d][1];
          const v = g[i][j] + 1 + (toll?.(x, z) || 0);
          if (g[x][z] > v) {
            g[x][z] = v;
            Q.push([x, z]);
          }
        }
    }
    return g;
  }
  const step = (p, t, toll) => {
    const g = flow(t, toll),
      [i, j] = cell(p);
    if (g[i][j] === 0) return t;
    let bd = null,
      bv = 99;
    for (let d = 0; d < 4; d++)
      if (open(i, j, d)) {
        const x = i + DIR[d][0],
          z = j + DIR[d][1];
        if (g[x][z] < bv) {
          bv = g[x][z];
          bd = [x, z];
        }
      }
    return bd ? mid(...bd) : t;
  };
  let W = []; // every standing wall: {x, z, ry, paper}
  const inward = (w, p) => {
    const n = w.ry ? [1, 0] : [0, 1],
      s = (p.x - w.x) * n[0] + (p.z - w.z) * n[1] > 0 ? 1 : -1;
    return { nx: n[0] * s, nz: n[1] * s, a: atan2(n[0] * s, n[1] * s) };
  };
  const hang = (g, w, p, y, off = 0.055, side = 0) => {
    const q = inward(w, p);
    g.position.set(w.x + q.nx * off + (w.ry ? 0 : side), y, w.z + q.nz * off + (w.ry ? side : 0));
    g.rotation.set(0, q.a, 0);
    g.visible = true;
    g.userData.y0 = y;
  };
  const setPh = (p, n) => {
    p.n = n;
    p.p.material.map = p.p.material.emissiveMap = tex[PH[n]];
  };
  function build(from) {
    // new walls everywhere, and new places for everything that hangs on them
    carve();
    for (const k in edges) edges[k].y = edges[k].to = 0;
    redraw((w) => !w.edge && !leans.has(key(w.v, w.i, w.j)) && random() < 0.42);
    const g = flow(from),
      used = new Set(),
      solidW = W.filter((w) => !w.paper).sort(() => random() - 0.5),
      pick = (f) => {
        const w = solidW.find((w) => !used.has(w) && f(w));
        if (w) used.add(w);
        return w;
      },
      inC = (w) => w.cells.filter(([i, j]) => i >= 0 && j >= 0 && i < N && j < N),
      room = (w, lo, hi) => inC(w).find(([i, j]) => g[i][j] >= lo && g[i][j] <= hi);
    for (const w of W) if (leans.has(key(w.v, w.i, w.j))) used.add(w);
    for (const s of seals) {
      s.g.visible = !s.done;
      const w = edge(...s.k.w),
        r = ROOMS[s.k.room],
        m = { x: LX + (r.i + 1) * S, z: (r.j + 1) * S },
        q = inward(w, m);
      hang(s.g, w, m, 1.02, 0.04);
      s.g.visible = !s.done;
      s.x = w.x + q.nx * 0.5;
      s.z = w.z + q.nz * 0.5;
    }
    const dead = (i, j) => [0, 1, 2, 3].filter((d) => open(i, j, d)).length === 1;
    photos.forEach((p, i) => {
      p.g.visible = false;
      const w =
        pick((w) => (i > 1 ? inC(w).some(([a, b]) => dead(a, b) && g[a][b] < 12) : room(w, i ? 1 : 0, 5))) ||
        pick((w) => room(w, 1, 9));
      if (!w) return;
      const m = mid(...(inC(w).find(([a, b]) => dead(a, b)) || inC(w)[0]));
      used.add(w);
      hang(p.g, w, m, 1.12, 0.06);
      setPh(p, lab.ph);
      p.x = p.g.position.x;
      p.z = p.g.position.z;
      p.nx = inward(w, m);
      p.seen = 0;
    });
    holes.forEach((p, i) => {
      p.g.visible = false;
      p.off = true;
      const w = solidW.find((w) => !used.has(w) && !w.edge && room(w, 1 + i * 2, 5 + i * 3));
      if (!w || i < lab.peeps) return;
      used.add(w);
      const m = mid(...room(w, 1 + i * 2, 5 + i * 3));
      hang(p.g, w, m, 0.66);
      const q = inward(w, m);
      p.off = false;
      p.w = w;
      p.x = w.x + q.nx * 0.55;
      p.z = w.z + q.nz * 0.55;
      p.q = q;
    });
    shades.forEach((s) => {
      s.m.visible = false;
      s.s = 0;
      s.w = null;
    });
    odd.build(
      W.filter((w) => !w.paper && !used.has(w)),
      W,
      inward,
      mid,
    );
  }
  function redraw(paper) {
    clearWalls();
    W = [];
    for (let i = 0; i <= N; i++)
      for (let j = 0; j < N; j++) if (V[i][j] && edge(1, i, j) !== lab.gap) W.push(edge(1, i, j));
    for (let i = 0; i < N; i++)
      for (let j = 0; j <= N; j++) if (Hh[i][j] && edge(0, i, j) !== lab.gap) W.push(edge(0, i, j));
    for (const w of W) {
      if (paper) w.paper = paper(w);
      const r = w.ry
        ? [w.x - 0.05, w.x + 0.05, w.z - S / 2, w.z + S / 2]
        : [w.x - S / 2, w.x + S / 2, w.z - 0.05, w.z + 0.05];
      mine.push(r);
      walls.push(r);
    }
    raise((w) => w.y || 0);
  }
  // put every standing wall where it is; y(w) = how deep it has sunk
  function raise(y) {
    let a = 0,
      b = 0;
    W.forEach((w, i) => {
      q4.makeRotationY(w.ry ? PI / 2 : 0);
      q4.setPosition(w.x, y(w), w.z);
      fr.setMatrixAt(i, q4);
      ai.setMatrixAt(i, q4);
      if (w.paper) {
        sh.setMatrixAt(b, q4);
        la.setMatrixAt(b, q4);
        paint(ar, b, w);
        ar.setMatrixAt(b++, q4);
      } else {
        paint(pl, a, w);
        pl.setMatrixAt(a++, q4);
      }
    });
    fr.count = ai.count = W.length;
    pl.count = a;
    sh.count = la.count = ar.count = b;
    for (const I of [fr, pl, sh, la, ai, ar]) I.instanceMatrix.needsUpdate = true;
    for (const I of [pl, ar]) if (I.instanceColor) I.instanceColor.needsUpdate = true;
    odd.raise(W, y);
  }
  // one wall comes up out of the floor, or goes down into it, while he runs
  let moving = [];
  const slam = (w) => {
      if (get(w.v, w.i, w.j)) return;
      set(w.v, w.i, w.j, true);
      w.paper = false;
      w.y = -2.6;
      w.to = 0;
      moving.push(w);
      redraw();
      X.shake(0.5);
      snd.slam();
    },
    sink = (w) => {
      if (!get(w.v, w.i, w.j)) return;
      w.y = 0;
      w.to = -2.6;
      moving.push(w);
      snd.scrape(pan(w), 1.2);
    };
  function shift(dt) {
    if (!moving.length) return;
    for (const w of moving) {
      const d = w.to - w.y;
      w.y += clamp(d, -dt * 7, dt * 9);
      if (abs(w.to - w.y) < 0.001 && w.to < 0) {
        set(w.v, w.i, w.j, false);
        w.y = w.to = 0;
        w.gone = 1;
      }
    }
    const G0 = moving.some((w) => w.gone);
    moving = moving.filter((w) => {
      const go = w.gone || w.y === w.to;
      w.gone = 0;
      return !go;
    });
    G0 ? redraw() : raise((w) => w.y || 0);
    X.fresh();
  }
  const edges = {},
    edge = (v, i, j) =>
      (edges[v + ',' + i + ',' + j] ||= v
        ? {
            v,
            i,
            j,
            x: LX + i * S,
            z: (j + 0.5) * S,
            ry: 1,
            edge: i === 0 || i === N,
            cells: [
              [i - 1, j],
              [i, j],
            ],
          }
        : {
            v,
            i,
            j,
            x: LX + (i + 0.5) * S,
            z: j * S,
            ry: 0,
            edge: j === 0 || j === N,
            cells: [
              [i, j - 1],
              [i, j],
            ],
          });
  function morph(goal) {
    // close the way you came, open another, only where you are not looking
    const hung = [
        ...seals.map((q) => q.g),
        ...photos.map((q) => q.g),
        ...holes.map((q) => q.g),
        ...shades.map((q) => q.m),
        exit,
      ].filter((q) => q.visible),
      busy = (w) =>
        hung.some(
          (q) =>
            abs(q.position.x - w.x) < 1.2 &&
            abs(q.position.z - w.z) < 1.2 &&
            (w.ry ? abs(q.position.x - w.x) < 0.2 : abs(q.position.z - w.z) < 0.2),
        ),
      hidden = (w) => {
        const d = far(w, D);
        return d > 1.9 && (ang(w) > 1.35 || !X.clear(D, w, 0));
      },
      get1 = (w) => get(w.v, w.i, w.j),
      set1 = (w, k) => set(w.v, w.i, w.j, k),
      all = [];
    for (let i = 1; i < N; i++)
      for (let j = 0; j < N; j++)
        for (const w of [edge(1, i, j), edge(0, j, i)])
          if (!inside.has(key(w.v, w.i, w.j)) && !leans.has(key(w.v, w.i, w.j))) all.push(w);
    const near = all.filter((w) => far(w, D) < 7 && hidden(w)).sort(() => random() - 0.5),
      sh1 = near.filter((w) => !get1(w)).sort((a, b) => far(a, D) - far(b, D)),
      op = near.filter((w) => get1(w) && !busy(w));
    if (!sh1.length || !op.length) return false;
    for (const c of sh1.slice(0, 4))
      for (const o of op.slice(0, 5)) {
        set1(c, true);
        set1(o, false);
        const f = flow(D),
          [a, b] = cell(goal),
          [e, g] = cell(man);
        if (f[a][b] < 90 && (!G.on || f[e][g] < 90) && exits(...cell(D)).length > 1) {
          c.paper = random() < 0.4;
          redraw();
          snd.slide(0.45);
          return true;
        }
        set1(c, false);
        set1(o, true);
      }
    return false;
  }
  const lab = { peeps: 0, stage: 0, on: false, wt: 8, kn: 5, kept: 0 };
  function reset() {
    st.trail = null;
    lab.gap = null;
    if (lab.on) {
      lab.on = false;
      clearWalls();
      root.visible = false;
      seals.forEach((s) => {
        s.done = false;
      });
      setUp(false);
      exit.visible = false;
      dolls.forEach((d) => {
        d.visible = false;
      });
    }
    st.lab = null;
  }
  const dolls = [];
  const doll = () => {
    const d = weld(puppet(3, 0.8).g);
    d.scale.setScalar(2.6);
    d.visible = false;
    scene.add(d);
    dolls.push(d);
    return d;
  };

  /* ---------- what the room does to you ---------- */
  function amb(dt) {
    odd.tick(dt);
    // shapes stand behind the paper; look straight at them and nobody is there
    if ((lab.wt -= dt) < 0 && !st.cine) {
      lab.wt = 5 + random() * 8;
      const s = shades.find((s) => !s.m.visible),
        L = W.filter(
          (w) =>
            w.paper &&
            far(w, D) < 6.5 &&
            far(w, D) > 1.15 &&
            X.clear(D, { x: mix(w.x, D.x, 0.12), z: mix(w.z, D.z, 0.12) }, 0),
        );
      const w = L[(random() * L.length) | 0];
      if (s && w) {
        hang(s.m, w, D, 0, 0.02, (random() - 0.5) * 0.7);
        s.w = w;
        s.s = 1;
        s.t = 0;
        s.look = 0;
        s.u.kind.value = (random() * 3) | 0;
        s.u.k.value = 0;
        if (random() < 0.5) snd.creak(pan(w));
      }
    }
    for (const s of shades) {
      if (!s.m.visible) continue;
      s.t += dt;
      s.u.t.value = s.t;
      const a = ang(s.w),
        d = far(s.w, D);
      s.u.k.value = mix(s.u.k.value, s.s, min(1, dt * (s.s ? 1.6 : 14)));
      if (s.s && a < 0.55) {
        s.look += dt;
        if (s.look > 1.5 || d < 1.0) {
          s.s = 0;
          if (s.u.kind.value > 1.5) {
            snd.heavy(pan(s.w), 1.3);
            X.shake(0.4);
          } else if (random() < 0.4) snd.boom();
        }
      }
      if (s.s && s.t > 12) s.s = 0;
      if (!s.s && s.u.k.value < 0.03) s.m.visible = false;
    }
    {
      let q = 0;
      for (const s of shades) if (s.m.visible) q = max(q, s.u.k.value);
      dimM.emissiveIntensity = mix(dimM.emissiveIntensity, 0.075 + q * 0.2, min(1, dt * 3));
    }
    // the people in the photographs move while your back is turned
    for (const p of photos) {
      if (!p.g.visible) continue;
      const v =
        ang(p) < 0.75 && far(p, D) < 5 && X.clear(D, { x: p.x + p.nx.nx * 0.15, z: p.z + p.nx.nz * 0.15 }, 0);
      if (v) {
        p.seen += dt;
        if (p.new && p.seen > 0.2) {
          p.new = 0;
          if (p.n >= 3) photos.forEach((q) => (q.new = 0)); // once is enough
          p.n >= 3 ? snd.sting() : snd.boom();
          X.shake(p.n >= 3 ? 0.8 : 0.2);
        }
      } else if (p.seen > 0.5) {
        p.seen = 0;
        const top = lab.stage > 3 ? 4 : lab.stage > 1 ? 3 : 2;
        if (lab.ph < top) {
          lab.ph++;
          photos.forEach((q) => {
            setPh(q, lab.ph);
            q.new = 1;
            q.seen = 0;
          });
        }
      }
    }
    if ((lab.kn -= dt) < 0) {
      lab.kn = 11 + random() * 12;
      const k = random();
      k < 0.35
        ? snd.whisper(random() * 1.6 - 0.8)
        : k < 0.6
          ? snd.above(random() - 0.5)
          : k < 0.8
            ? snd.child((random() * 6) | 0)
            : snd.slide(0.7);
    }
    if (st.lab?.t && !st.hid && !moving.length && G.s !== 'chase' && (lab.mt -= dt) < 0)
      lab.mt = morph(st.lab.t) ? 16 + random() * 14 : 2;
    if (st.hid || (G.on && flow(man)[cell(D)[0]][cell(D)[1]] < 6)) lab.idle = lab.dead = 0;
    // stand still, and it comes to you
    if (D.v < 0.2 && !st.cine) {
      if ((lab.idle += dt) > 5) {
        lab.idle = -4 - random() * 4;
        const L = W.filter((w) => w.paper && far(w, D) < 4 && ang(w) > 0.8),
          w = L.sort((a, b) => far(a, D) - far(b, D))[0],
          s = shades.find((s) => !s.m.visible);
        snd.breath(w ? pan(w) : 0, 2.2);
        if (w && s) {
          hang(s.m, w, D, 0, 0.02, 0);
          s.w = w;
          s.s = 1;
          s.t = 0;
          s.look = 0;
          s.u.kind.value = 2;
          s.u.k.value = 0.4;
          after(1.1, () => snd.heavy(pan(w), 0.8));
        } else snd.heavy(0, 0.6);
      }
    } else {
      lab.idle = min(lab.idle + dt, 0);
      lab.dead = 0;
    }
    if (D.v < 0.2 && !st.cine) {
      lab.dead = (lab.dead || 0) + dt;
      if (lab.dead > 17 && lab.dead - dt <= 17) {
        say('', 'Something is coming through the wall.', 2.6);
        snd.crack();
        X.shake(0.4);
      }
      if (lab.dead > 17 && random() < dt * 2) snd.scrape(random() - 0.5, 0.6);
      if (lab.dead > 22) {
        lab.dead = 0;
        lab.pull = 1;
      }
    }
    // Shiro's wet paws show where he has been; later there is a second trail
    lab.pd = (lab.pd || 0) + D.v * dt;
    if (lab.pd > 0.24) {
      lab.pd = 0;
      lab.ps = -(lab.ps || 1);
      print(paws.dog, D.x, D.z, D.a, lab.ps * 0.055);
      (lab.path ||= []).push([D.x, D.z, D.a]);
      if (lab.path.length > 400) lab.path.shift();
    }
    if (!G.on && lab.path?.length > 26) {
      lab.fd = (lab.fd || 0) + dt;
      if (lab.fd > 0.62 && lab.fi < lab.path.length - 14) {
        lab.fd = 0;
        const [x, z, a] = lab.path[(lab.fi = Math.max(lab.fi || 0, lab.path.length - 120))];
        lab.fi += 2;
        lab.fs = -(lab.fs || 1);
        if (!G.on) {
          print(paws.man, x, z, a, lab.fs * 0.11);
          snd.heavy(pan({ x, z }), 0.5 / (1 + hypot(x - D.x, z - D.z) * 0.25));
        }
      }
    }
  }
  const PEEP = [
    function* (p) {
      // you see a dog looking through a hole, and what is behind him
      const q = p.q;
      dogAt(p.x, p.z, q.a + PI);
      D.up = 0.2;
      man.place(p.x + q.nx * 0.95, p.z + q.nz * 0.95, q.a + PI);
      man.pose = { L: [-0.12, 0.06, -0.15], lean: 0.25 };
      show(1, 1);
      const c = { x: p.x + q.nx * 2.1, z: p.z + q.nz * 2.1 };
      const b = X.clear(p, c, 0.1) ? 2.1 : 1.15;
      X.headlight(p.x + q.nx * b * 0.8, 1.7, p.z + q.nz * b * 0.8, 1.3, 0xffc890);
      const pos = [p.x + q.nx * (b - 0.15) + q.nz * 0.3, 1.35, p.z + q.nz * (b - 0.15) - q.nx * 0.3];
      if (b < 2) {
        man.place(p.x + q.nx * 0.35 + q.nz * 0.55, p.z + q.nz * 0.35 - q.nx * 0.55, q.a + PI);
      }
      yield* shot(2.6, () => ({ pos, look: [p.x - q.nx * 0.3, 0.55, p.z - q.nz * 0.3], fov: 58 }));
      say('', 'A dog, looking through a hole in a wall.', 2.4);
      yield* shot(2.6, () => ({ pos, look: [p.x - q.nx * 0.3, 0.7, p.z - q.nz * 0.3], fov: 54 }));
      say('', 'There is someone behind him.', 2);
      yield* shot(
        2,
        () => ({ pos, look: [p.x - q.nx * 0.1, 1.1, p.z - q.nz * 0.1], fov: 48 }),
        null,
        (t) => {
          man.look = smooth(0.2, 1.6, t) * 2.4;
        },
      );
      man.look = 0;
      show(0, 1);
      D.up = 0;
    },
    function* (p) {
      // each time you blink, it is closer
      const q = p.q,
        d = dolls[0] || doll(),
        o = { x: p.x - q.nx * 0.75, z: p.z - q.nz * 0.75 },
        dir = [0, 0.5, -0.5, 0.9, -0.9].map((a) => [
          -q.nx * cos(a) + q.nz * sin(a),
          -q.nz * cos(a) - q.nx * sin(a),
        ]);
      let L = 1.4,
        v = dir[0];
      for (const w of dir)
        for (let l = 1.2; l < 4.4; l += 0.3) {
          if (!X.clear(o, { x: o.x + w[0] * l, z: o.z + w[1] * l }, 0.1)) break;
          if (l > L) {
            L = l;
            v = w;
          }
        }
      st.hideDog = true;
      for (const k of [1, 0.62, 0.32, 0.13]) {
        d.position.set(o.x + v[0] * L * k, k < 0.2 ? 0.12 : 0, o.z + v[1] * L * k);
        d.rotation.set(0, atan2(-v[0], -v[1]), 0);
        d.visible = true;
        X.headlight(o.x + v[0] * L * k * 0.5, 1.3, o.z + v[1] * L * k * 0.5, 0.4, 0xffd0a0);
        yield* shot(k === 1 ? 2.4 : 1.2, () => ({
          pos: [o.x, 0.66, o.z],
          look: [o.x + v[0], 0.62, o.z + v[1]],
          fov: 54,
        }));
        X.black(0.28);
        snd.clack();
        yield* wait(0.3);
      }
      d.visible = false;
      snd.child(9);
    },
    function* (p) {
      // something is already looking through from the other side
      const q = p.q;
      st.hideDog = true;
      X.black(0.2);
      const o = { x: p.x - q.nx * 0.7, z: p.z - q.nz * 0.7 };
      yield* wait(0.25);
      say('', 'It’s dark on the other side. Something wet is shining.', 2.4);
      X.black(2.7);
      yield* wait(1.3);
      snd.brace(1.4);
      yield* wait(1.4);
      X.clearSub();
      man.place(o.x - q.nx * 0.5, o.z - q.nz * 0.5, q.a);
      man.pose = { L: [-0.1, 0.05, -0.1], lean: 0.1 };
      st.manY = -0.98;
      X.headlight(o.x - q.nx * 0.15, 0.95, o.z - q.nz * 0.15, 0.12, 0xcfe0ff);
      show(1, 1);
      snd.sting();
      X.shake(1.5);
      yield* shot(1.0, () => ({
        pos: [o.x + q.nx * 0.02, 0.7, o.z + q.nz * 0.02],
        look: [o.x - q.nx * 0.5, 0.7, o.z - q.nz * 0.5],
        fov: 40,
        hand: 4,
      }));
      show(0, 1);
      st.manY = 0;
    },
  ];
  function* peep(p) {
    lab.peeps++;
    p.off = true;
    p.g.visible = false;
    const at0 = [D.x, D.z, D.a, C.yaw];
    begin();
    st.noskip = true;
    X.noskip(true);
    X.black(0.25);
    snd.breath(0, 0.7);
    X.veil('peep');
    yield* PEEP[(lab.peeps - 1) % 3](p);
    X.black(0.12);
    X.veil('');
    st.hideDog = false;
    X.headlight(0, 0, 0, 0);
    X.noskip(false);
    st.noskip = false;
    dogAt(at0[0], at0[1], at0[2]);
    C.yaw = at0[3];
    X.ease(0.5);
    end();
    snd.presence(0);
    if (lab.peeps === 1) {
      let t = 0;
      while (t < 0.5) {
        t += h.dt;
        yield;
      }
      say('', 'There is nobody behind you.', 2);
    }
  }
  /* ---------- Genzo hunts here from the first minute on ----------
     G.s: walk (from room to room, listening) · search (to a noise, or to where he lost you) · wait (round a corner, without
     a breath) · chase · visit (at your hiding place, one of his plays from prowl.js) · leave (far away, for a while) */
  const { pr, pw } = A,
    G = { on: false, s: 'walk' },
    home = lamps.map((l) => l.I),
    hides = kit.spots,
    front = (q, d = 0.75) => ({ x: q.x + sin(q.yaw) * d, z: q.z + cos(q.yaw) * d }),
    dist = (a, b) => {
      const [i, j] = cell(b);
      return flow(a)[i][j];
    },
    turnTo = (a, b) =>
      abs(((((atan2(b.x - a.x, b.z - a.z) - a.a + PI) % (2 * PI)) + 2 * PI) % (2 * PI)) - PI),
    bold = () => lab.stage,
    climb = makeClimb(h),
    odd = wrongs({ root, LX, S, tex, handT, seals, lab, D, man, G, snd, ang, clear: X.clear, pan });
  function setUp(v) {
    // the hiding places and the furniture count only while he is in here
    for (const [l, L] of [
      [house.spots, kit.spots],
      [solids, kit.solids],
    ])
      for (const q of L) {
        const i = l.indexOf(q);
        if (v && i < 0) l.push(q);
        if (!v && i >= 0) l.splice(i, 1);
      }
    if (v) {
      kit.reset();
      odd.reset();
    }
    lamps.forEach((l, i) => {
      l.I = home[i];
      delete l.E;
      l.out = 0; // the lamp the bed broke hangs there again
    });
    moving = [];
    climb.off();
    st.climb = v ? climb.late : null;
    Object.assign(G, { fin: 0, up: 0, upT: 0, grace: 0, away: null, on: false, s: 'walk', t: null, q: null, sc: null, run: null, stun: 0, see: 0, seenT: 9, calm: 0, step: 0, vt: 3, w: 0, lost: 0 }); // prettier-ignore
    G.bite = 0;
    pr.own = v ? hid : null;
    pr.nook = v ? nook : null;
    pr.sc = null;
    st.canHide = !!v;
    D.thrift = 1;
  }
  // he goes into hiding: did he see it?
  const hid = () => {
    if (!G.on) return 0;
    if (G.s === 'chase' && G.seenT < 0.35 && far(man, D) < 5) return 1;
    if (G.fin) {
      // unseen: he goes by, somewhere else
      G.away = pickCell(7, 14) || farCell();
      return 0;
    }
    const n = dist(man, D);
    G.run = null;
    if (G.s === 'chase' || G.s === 'search' || (G.s !== 'leave' && n < 6)) G.s = 'visit';
    G.sc = null;
    return 0;
  };
  // the hiding place that glows: near by the way he has to run, and not past the dead man
  const nook = (was) => {
    const f = flow(D),
      m = G.on ? flow(man) : null,
      v = (q) => {
        const [i, j] = cell(front(q));
        let k = f[i][j] * S + far(front(q), D) * 0.2 - (q === was ? 3 : 0);
        if (m) {
          k += max(0, 4 - m[i][j]) * 2.2;
          const n = step(D, front(q));
          if (dist(man, n) < dist(man, D) && dist(man, D) < 5) k += 8;
        }
        return k;
      };
    if (G.run) return G.run.q;
    return hides.map((q) => [v(q), q]).sort((a, b) => a[0] - b[0])[0][1];
  };
  const pickCell = (lo, hi, dark = true) => {
    const g = flow(D),
      m = flow(man),
      L = [];
    for (let i = 0; i < N; i++)
      for (let j = 0; j < N; j++)
        if (g[i][j] >= lo && g[i][j] <= hi && m[i][j] < 90 && !(dark && X.clear(mid(i, j), D, 0)))
          L.push(mid(i, j));
    return L.length ? L[(random() * L.length) | 0] : null;
  };
  // away from you, and out of your sight
  const away = (lo = 6) => pickCell(lo, 60) || pickCell(4, 60) || farCell();
  const leaveYou = (sec) => {
    G.s = 'leave';
    G.calm = sec ?? 24 + random() * 9 - bold() * 1.6;
    G.t = away();
    G.sc = pr.sc = null;
    G.see = 0;
    st.foe = man;
  };
  // a noise: he comes to look
  const heard = (p, pace = 1.75) => {
    if (!G.on || G.s === 'chase' || G.run) return;
    if (st.hid) {
      if (dist(man, D) < 7) {
        pr.found = 1;
        spotted();
      }
      return;
    }
    if (G.sc) pw.stop();
    G.sc = null;
    G.s = 'search';
    G.t = { x: p.x, z: p.z };
    G.pace = pace + bold() * 0.07;
    G.left = 2;
    G.calm = 0;
  };
  function spotted() {
    if (G.s === 'chase') return;
    if (G.sc) pw.stop();
    G.sc = pr.sc = null;
    G.s = 'chase';
    G.lost = 0;
    G.seenT = 0;
    man.look = 0;
    if (!man.root.visible) show(1);
    G.stun = max(G.stun, 0.8);
    G.four = (G.nCh = (G.nCh || 0) + 1) % 3 === 0;
    man.mode = undefined;
    if (h.T > (G.stT || -99) + 9) {
      G.stT = h.T;
      snd.sting();
      snd.after(0.55, () => snd.roar(0.9));
      X.shake(0.8);
    } else snd.breath(pan(man), 2);
  }
  // where he goes next, when nobody has told him anything
  function next() {
    const n = bold();
    G.pace = 1.15 + n * 0.09;
    if (G.calm > 0) {
      G.t = away();
      return;
    }
    if (n > 0 && !st.hid && random() < 0.22 + n * 0.05 && st.lab?.t && h.T > (G.waT || 0) + 40) {
      // ahead of you, round a corner, on the way to the next knot
      let p = { x: D.x, z: D.z };
      for (let i = 0; i < 4; i++) p = step(p, st.lab.t);
      if (dist(D, p) > 2 && !X.clear(p, D, 0) && dist(man, p) < 12) {
        G.waT = h.T;
        G.s = 'wait';
        G.t = p;
        G.w = 0;
        G.pace = 1.9;
        return;
      }
    }
    // each time a little nearer to you
    G.t = pickCell(n > 2 ? 1 : 2, max(3, 6 - n)) || mid((random() * N) | 0, (random() * N) | 0);
  }
  const REST = { L: [-0.3, 0.1, -0.5] };
  function walkTo(dt, t, sp) {
    const d = far(man, t);
    if (d < 0.3) {
      man.v = 0;
      return true;
    }
    const n = d < 6 && X.clear(man, t, 0.22) ? t : step(man, t);
    man.go(dt, n.x, n.z, sp);
    return false;
  }
  // lamps die as he comes near, and breathe again when he has gone
  function wicks(dt) {
    lamps.forEach((l, i) => {
      const k = G.on && !st.cine ? 0.03 + 0.97 * smooth(2.2, 6.2, far(man, l)) : (G.wick ?? 1);
      G.k ||= [];
      G.k[i] = mix(G.k[i] ?? 1, l.out ? 0 : k, min(1, dt * 3));
      // something passes between the lamp and the floor
      const sh = climb.high && far(man, l) < 1.7 ? 0.25 + 0.25 * sin(h.T * 19) : 1;
      l.I = home[i] * G.k[i] * sh;
      l.E = 1.7 * G.k[i] + 0.001;
    });
  }
  // true: he has him
  function hunt(dt) {
    shift(dt);
    wicks(dt);
    if (lab.pull) {
      lab.pull = 0;
      G.wall = 1;
      return true;
    }
    if (!G.on || st.cine) {
      if (!st.cine) warnOff();
      return false;
    }
    const d = far(man, D),
      los = d < 13 && X.clear(man, D, 0),
      w = turnTo(man, D),
      n = d < 14 ? dist(man, D) : 20,
      p = pan(man);
    st.foe = d < 14 ? man : null;
    G.stun = max(0, G.stun - dt);
    G.calm = max(0, G.calm - dt);
    if (st.barked) {
      st.barked = false;
      if (st.hid || d > 3.2 || !los) heard(D, 2);
      else {
        G.stun = 2.2;
        G.back = 0.7;
        snd.hurt();
        X.shake(0.5);
        if (G.s !== 'chase') spotted();
      }
    }
    if (D.run && D.v > 2.6 && n < 4 && G.s !== 'chase' && !st.hid && random() < dt * 1.6) heard(D, 1.7);
    // a bark drives him back a step or two
    if ((G.back = max(0, (G.back || 0) - dt)) > 0) {
      const a = atan2(man.x - D.x, man.z - D.z),
        q = { x: man.x + sin(a) * 0.5, z: man.z + cos(a) * 0.5 };
      if (X.clear(man, q, 0.2)) {
        man.x += sin(a) * dt * 1.8;
        man.z += cos(a) * dt * 1.8;
      }
    }
    const reach = st.vision ? 10.5 : D.run ? 9 : D.v < 0.3 ? 6 : 7.5,
      vis = !st.hid && los && d < reach && (w < 1.05 || d < 1.6);
    G.seenT = vis ? 0 : G.seenT + dt;
    G.see = h.T < G.grace ? 0 : clamp(G.see + dt * (vis ? 2.4 / (1 + d * 0.3) : -0.45));
    overhead(d, p);
    // what you hear of him: a held breath when he waits
    const mute = G.s === 'wait' && man.v < 0.05;
    snd.presence(mute ? 0.05 : clamp(1.12 / (1 + d * 0.22)), p, G.s === 'chase');
    if ((G.step += man.v * dt) > (G.s === 'chase' ? 0.95 : 0.68) && !climb.high) {
      G.step = 0;
      snd.heavy(p, (los ? 1.15 : 0.9) / (1 + d * 0.17));
      if (d < 3) X.shake(0.08);
    }
    if (!G.sc && !mute && (G.vt -= dt) < 0) {
      G.vt = 4.5 + random() * 5;
      snd.breath(p, 1.5 / (1 + d * 0.25));
      if (G.s === 'search' && d < 8 && h.T > (G.lnT || 0) + 25) {
        G.lnT = h.T;
        G.ln = ((G.ln || 0) + 1) % 5;
        say('Genzo', ['G04', 'G03', 'G05', 'G08', 'G30'][G.ln], 2.4);
      }
    }
    st.lab.near = d < 3.2 && los && G.stun <= 0;
    const near =
      G.s === 'chase' || G.s === 'visit' || (n < 5 && G.s !== 'leave') || (n < 3 && los && G.s === 'leave');
    st.lab.threat = near && !mute;
    st.lab.chase = G.s === 'chase';
    if (near && !mute) {
      A.warn(
        G.sc ? '' : st.hid ? (pr.found ? 'He saw where you hid.' : 'Stay still.') : G.fin ? 'RUN. Look up too.' : G.s === 'chase' ? 'RUN. Then hide in the light.' : climb.high ? 'HIDE. He is above you.' : 'HIDE. Go to the light.', // prettier-ignore
        G.s === 'chase' ? 1 : clamp(1 - n / 7) + G.see * 0.4,
      );
      if (!st.hid && !G.run && !G.fin) st.lab.safe = step(D, front(nook(), 0.62));
    } else warnOff();
    man.watch = (d < 5 && G.s === 'chase') || (climb.high && d < 10);
    man.twitch = G.stun > 0 && G.s === 'chase' ? 0.9 : 0;

    if (G.s === 'chase') {
      const run = G.run;
      man.mode = G.stun > 0.4 ? undefined : run || G.four ? 'crawl' : 'hunt';
      if (G.up) man.mode = 'crawl';
      man.pose = man.mode === 'crawl' ? {} : { L: [-2.2 + sin(h.T * 9) * 0.15, 0.1, -0.6] };
      if (G.fin && st.hid && !pr.found) {
        walkTo(dt, (G.away ||= farCell()), 2.8);
        return false;
      }
      if (pr.found && st.hid) {
        walkTo(dt, front(st.hid, 0.7), 3);
        return far(man, st.hid) < 1.05;
      }
      if (vis) {
        G.last = { x: D.x, z: D.z };
        G.lost = 0;
      } else G.lost += dt;
      // the last chase: faster than a walk, slower than a sprint (3.65), and he never loses you
      const sp = G.fin
        ? G.slow && d < 10 ? 2.2 : d > 11 ? 3.9 : d > 6 ? 3.4 : d < 2.5 ? 2.6 : 3.05 // prettier-ignore
        : run ? (d > 7 ? 3.7 : d < 2.4 ? 2.7 : 3.15) : 2.5 + bold() * 0.1 + (d > 7 ? 0.4 : 0); // prettier-ignore
      const to = vis || G.lost < 0.6 || run || G.fin ? D : G.last || D;
      const got = walkTo(dt, to, G.stun > 0 ? 0.05 : sp);
      if (!st.hid && los && d < 0.82 && G.stun <= 0 && !climb.high) return true;
      if (!run && !G.fin && (st.hid || (G.lost > 1.6 && got) || G.lost > 7)) {
        G.s = st.hid ? 'visit' : 'search';
        G.left = 3;
        G.pace = 1.7;
        G.t = G.last;
      }
      return false;
    }
    if (G.see >= 1 || (!st.hid && los && d < 1.1 && !(h.T < G.grace))) {
      spotted();
      return false;
    }
    man.mode = G.up ? 'crawl' : undefined;
    // nobody sits in the dark for nothing: if he is not on his way out, he comes by
    G.hT = st.hid ? (G.hT || 0) + dt : 0;
    if (st.hid && G.calm <= 0 && G.hT > 3 && (G.s === 'walk' || G.s === 'search' || G.s === 'wait')) {
      G.s = 'visit';
      G.w = 0;
      man.look = 0;
    }
    if (G.s === 'visit') {
      const q = st.hid;
      if (!q) {
        // out too early: he is still there
        if (G.sc) {
          pw.stop();
          G.sc = null;
          if (!man.root.visible) show(1, 1);
          if (los && d < 4) {
            spotted();
            G.stun = 0.5;
            return false;
          }
        }
        G.s = 'search';
        G.t = { x: D.x, z: D.z };
        G.left = 1;
        return false;
      }
      if (G.sc) {
        if (G.sc.next().done) {
          pw.stop();
          G.sc = null;
          if (!man.root.visible) {
            const c = pickCell(5, 8) || away(4);
            man.place(c.x, c.z, 0);
            show(1, 1);
          }
          st.lab.visits = (st.lab.visits || 0) + 1;
          leaveYou();
        }
        return false;
      }
      man.pose = REST;
      G.vT = (G.vT || 0) + dt;
      const c = { ...pw.room(q, 1.3) };
      if (walkTo(dt, c, !los ? 2.9 : d > 3 ? 1.8 : 1.05) || G.vT > 14) {
        G.vT = 0;
        man.a = atan2(q.x - man.x, q.z - man.z);
        G.sc = pr.sc = pw.peek() ? pw.choose(q) : pw.quiet(q);
      }
      return false;
    }
    man.pose = G.up ? {} : REST;
    if (G.s === 'wait') {
      if (walkTo(dt, G.t, G.pace)) {
        G.w += dt;
        man.mode = 'still';
        if (G.w - dt <= 0) snd.scrape(p, 0.35);
        man.a = atan2(D.x - man.x, D.z - man.z);
        if (los && d < 3 && !st.hid) {
          spotted();
          G.stun = 1;
        } else if (G.w > 14 || dist(D, man) > 6) {
          G.s = 'walk';
          G.t = null;
        }
      }
      return false;
    }
    if (G.w > 0) {
      // he stops, and turns his head: listening
      G.w -= dt;
      man.v = 0;
      man.look = sin(G.w * 2.4) * 1.1;
      if (G.w <= 0) {
        man.look = 0;
        if (G.s === 'search' && G.left-- > 0)
          G.t = G.left === 1 ? front(nook(), 0.9) : pickCell(0, 3, false) || G.t;
        else {
          if (G.s === 'search') leaveYou(7 + random() * 6);
          else if (G.s === 'leave' && G.calm <= 0) G.s = 'walk';
          next();
        }
      }
      return false;
    }
    if (!G.t) next();
    // while nobody sees him he wastes no time in getting away
    const sp = G.s === 'leave' ? (los ? 1.35 : 2.4) : G.s === 'search' ? G.pace || 1.7 : G.pace || 1.2;
    if (walkTo(dt, G.t, sp)) G.w = G.s === 'leave' ? 0.4 : 0.9 + random() * 1.4;
    return false;
  }
  // the wall beside him, if there is one along the way he goes
  const beside = () => {
    const [i, j] = cell(man),
      along = abs(sin(man.a)) > abs(cos(man.a)),
      d = (along ? [1, 3] : [0, 2]).find((d) => !open(i, j, d));
    if (d === undefined) return null;
    const [a, b] = DIR[d],
      off = a ? (LX + (i + (a > 0)) * S - man.x) * a : ((j + (b > 0)) * S - man.z) * b;
    return { nx: -a, nz: -b, d: off - 0.09 };
  };
  // sometimes he does not use the floor. He comes down when he is near, or tired of it
  function overhead(d, p) {
    const hunting = G.s === 'walk' || G.s === 'search' || G.s === 'leave' || (G.fin && G.s === 'chase');
    if (!G.up) {
      if (hunting && !st.hid && !G.run && lab.stage > 0 && d > 4.5 && h.T > G.upT && h.T > G.grace) {
        G.up = h.T + 8 + random() * 7;
        G.wallUp = random() < 0.4;
        snd.creak(p);
      }
      return;
    }
    if (!hunting || h.T > G.up || (!st.hid && d < 3.2 && h.T > (G.hold || 0))) land();
    else {
      climb.on((G.wallUp && beside()) || 'top');
      if (d < 7 && !st.hid && !lab.told) {
        lab.told = 1;
        say('', 'Something is above you.', 2.6);
        X.hint(X.touch ? 'Look up: drag upwards.' : 'Look up: move the mouse up.');
      }
    }
  }
  function land() {
    if (!G.up) return;
    G.up = 0;
    G.upT = h.T + (G.fin ? 7 : 14 + random() * 14);
    if (climb.drop()) G.stun = max(G.stun, 0.9);
  }
  const warnOff = () => {
    X.danger('');
    A.dim();
  };

  /* ---------- the first time ---------- */
  // the longest straight way he can look down from here
  const line = () => {
    const [i, j] = cell(D);
    let b = null;
    for (let d = 0; d < 4; d++) {
      let x = i,
        z = j,
        n = 0;
      while (n < 3 && open(x, z, d)) {
        x += DIR[d][0];
        z += DIR[d][1];
        n++;
      }
      const v = n - 0.6 * abs(DIR[d][0] * sin(C.yaw) + DIR[d][1] * cos(C.yaw) - 1);
      if (n > 1 && (!b || v > b.v)) b = { v, n, dir: DIR[d], p: mid(x, z), c: mid(i, j) };
    }
    return b;
  };
  function* first() {
    const L = line(),
      [dx, dz] = L.dir,
      a = atan2(dx, dz);
    begin();
    dogAt(mix(D.x, L.c.x, 0.6), mix(D.z, L.c.z, 0.6), a);
    D.v = 0;
    D.dread = 1;
    G.wick = 1;
    const c0 = { x: D.x, z: D.z },
      at0 = { x: L.p.x, z: L.p.z },
      // low, behind him and to one side; then, closer, only what he sees
      sight = (f, y, b = 1.05, r = 0.5) => ({
        pos: [c0.x - dx * b + dz * r, 0.6, c0.z - dz * b - dx * r],
        look: [at0.x, y, at0.z],
        fov: f,
        hand: 1.4,
      });
    man.place(at0.x, at0.z, a);
    man.pose = {};
    show(0, 1);
    const lamp = (I) =>
      X.headlight(at0.x - dx * 0.9 + dz * 0.5, 1.95, at0.z - dz * 0.9 - dx * 0.5, I, 0xffb070);
    lamp(1.4);
    snd.brace(2.3);
    // nobody. The light goes; and comes back
    yield* shot(1.5, () => sight(46, 0.85));
    lamp(0);
    G.wick = 0;
    X.black(0.45);
    snd.clack();
    yield* wait(0.75);
    show(1, 1);
    man.mode = 'still';
    lamp(3);
    snd.hit('seen');
    X.shake(0.25);
    yield* shot(1.7, (k) => sight(44 - 5 * k, 0.9));
    // his back. Only the head comes round
    man.watch = true;
    snd.crack();
    st.hideDog = true;
    yield* shot(2.1, (k) => sight(25 - 7 * k, 1.38, -1.2 - k * 0.8, 0.25));
    st.hideDog = false;
    lamp(0);
    X.black(0.4);
    snd.clack();
    yield* wait(0.4);
    man.watch = false;
    man.mode = undefined;
    man.a = a + PI;
    D.dread = 0;
    G.wick = 1;
    yield* h.settle(a, 0.5);
    end();
    Object.assign(G, {
      on: true,
      s: 'search',
      t: { x: D.x, z: D.z },
      pace: 1.2,
      left: 1,
      see: 0,
      stun: 0,
      // he stands and listens: time to read where to hide, and to get there
      w: 4.5,
      grace: h.T + 5,
      calm: 0,
    });
    X.hint(
      X.touch
        ? 'Hide: under the charpai, in an almirah, in a big matka. Tap the button.'
        : 'Hide: under the charpai, in an almirah, in a big matka. Press E.',
    );
  }

  /* ---------- the knots: each one costs something ---------- */
  const COST = [
    // the lids of her pots begin to rattle, one after the other, and then all of them stop
    function* () {
      let t = 0;
      snd.brace(0.5);
      yield* secs(0.5);
      while (t < 1.7) {
        t += h.dt;
        kit.pots.forEach((b, i) => t > i * 0.3 && b.open(max(0, sin(t * 31 + i * 2)) * 0.16));
        if ((t * 7) % 1 < h.dt * 7) snd.matka(((t * 3) % 1) - 0.5);
        yield;
      }
      kit.pots.forEach((b) => b.open(0));
      yield* secs(0.8);
      kit.pots[0].open(1);
      snd.child(9);
    },
    // the bed comes down from the ceiling
    function* () {
      snd.creak(0.2);
      yield* secs(0.7);
      snd.brace(0.9);
      yield* secs(0.9);
      let v = 0;
      while (kit.bed.position.y > 0.42) {
        v += 11 * h.dt;
        kit.bed.position.y = max(0.42, kit.bed.position.y - v * h.dt);
        yield;
      }
      kit.bed.rotation.set(0.12, 0.7, 0.2);
      snd.crash(pan(kit.bed.position), 1.3);
      snd.sting();
      X.shake(1.6);
      lamps[1].out = 1;
      yield* secs(0.7);
    },
    // they were looking at each other
    function* () {
      snd.brace(1.1);
      yield* secs(1.1);
      X.black(0.2);
      snd.clack();
      yield* secs(0.1);
      kit.inward.visible = false;
      kit.outward.visible = true;
      yield* secs(0.25);
      snd.hit('seen');
      yield* secs(0.9);
    },
    // the glass over the dead breaks, and there is somebody else in the pictures
    function* () {
      snd.whisper(-0.5);
      yield* secs(0.6);
      snd.brace(0.8);
      yield* secs(0.8);
      kit.change(tex.e);
      snd.glass();
      snd.boom();
      X.shake(0.8);
      yield* secs(0.7);
    },
    // a wind that is not there goes through the washing
    function* () {
      let t = 0;
      snd.scrape(-0.6, 0.5);
      while (t < 1.8) {
        t += h.dt;
        const k = smooth(0, 0.5, t) * smooth(1.8, 1.2, t);
        kit.wash.forEach((q, i) => (q.rotation.x = k * (0.7 + 0.25 * sin(t * 9 + i * 2))));
        if (t > 1.2 && t - h.dt <= 1.2) snd.breath(0.7, 2);
        yield;
      }
    },
  ];
  function* secs(t) {
    while (t > 0) {
      t -= h.dt;
      yield;
    }
  }
  // he holds the thread in his teeth and pulls. It can be heard everywhere. False: he was caught at it
  function* gnaw(s) {
    let t = 0,
      n = 0;
    st.root = true;
    D.a = atan2(s.g.position.x - D.x, s.g.position.z - D.z);
    snd.bite?.();
    if (!G.run) heard(s, 1.9);
    while (t < 1.9) {
      t += h.dt;
      if (t > n * 0.42) {
        n++;
        snd.tear(n % 2 ? 1 : 0, 0.8);
        X.shake(0.18);
      }
      s.g.rotation.z = sin(t * 26) * 0.05 * min(1, t);
      D.v = 0;
      amb(h.dt);
      if (hunt(h.dt)) {
        st.root = false;
        s.g.rotation.z = 0;
        return false;
      }
      yield;
    }
    s.g.rotation.z = 0;
    st.root = false;
    return true;
  }

  /* ---------- after the third knot he does not search any more ---------- */
  function* bolt() {
    // the longest way to a hiding place, but not too long for one breath
    const f = flow(D),
      far1 = hides
        .map((q) => {
          const [i, j] = cell(front(q));
          return [f[i][j], q];
        })
        .filter((q) => q[0] < 90)
        .sort((a, b) => abs(a[0] - 11) - abs(b[0] - 11))[0],
      q = far1[1],
      P = [cell(D)];
    for (let p = { x: D.x, z: D.z }, i = 0; i < 40 && P.length <= far1[0]; i++) {
      p = step(p, front(q));
      P.push(cell(p));
    }
    const same = (a, b) => a && b && a[0] === b[0] && a[1] === b[1],
      doorOf = (a, b) =>
        edge(
          ...side(
            a[0],
            a[1],
            DIR.findIndex((d) => a[0] + d[0] === b[0] && a[1] + d[1] === b[1]),
          ),
        );
    // he breaks in through a wall of this room that is not the way out
    const r = roomAt(...P[0]) || { i: P[0][0], j: P[0][1] },
      size = roomAt(...P[0]) ? 2 : 1,
      out = P.findIndex((c) => !(c[0] >= r.i && c[0] < r.i + size && c[1] >= r.j && c[1] < r.j + size)),
      gate = doorOf(P[out - 1], P[out]),
      B = [];
    for (let a = 0; a < size; a++)
      for (let b = 0; b < size; b++)
        for (let d = 0; d < 4; d++) {
          const c = [r.i + a, r.j + b],
            e = [c[0] + DIR[d][0], c[1] + DIR[d][1]],
            w = edge(...side(...c, d));
          if (!on(...e) || inside.has(key(w.v, w.i, w.j)) || leans.has(key(w.v, w.i, w.j)) || w === gate)
            continue;
          if (P.some((p) => same(p, e))) continue;
          B.push({ w, e, v: far(w, gate) + (far(w, D) > 1.6 ? 2 : 0) + (far(w, D) < 5 ? 0.5 : 0) });
        }
    B.sort((a, b) => b.v - a.v);
    if (!B.length || P.length < 5) return;
    const b = B[0],
      m = mid(...b.e),
      way = mid(...P[1]);
    G.on = true;
    G.s = 'chase';
    G.run = { q, P, k: 0, shut: new Set() };
    climb.off();
    G.up = 0;
    begin();
    D.dread = 1;
    man.place(m.x, m.z, atan2(b.w.x - m.x, b.w.z - m.z));
    man.pose = {};
    man.mode = 'crawl';
    show(0, 1);
    const e = { x: mix(D.x, b.w.x, -0.12), z: mix(D.z, b.w.z, -0.12) },
      I = (k) => X.headlight(mix(b.w.x, D.x, 0.22), 1.5, mix(b.w.z, D.z, 0.22), k, 0xffa060);
    st.hideDog = true; // through his own eyes
    snd.brace(1.35);
    yield* shot(1.35, () => ({ pos: [e.x, 0.62, e.z], look: [b.w.x, 0.8, b.w.z], fov: 56, hand: 1 }));
    show(1, 1);
    man.mode = 'crawl'; // show(0) takes every gait back
    I(2.6);
    snd.crash(0, 1.5);
    snd.sting();
    snd.after(0.5, () => snd.roar(1));
    X.shake(1.8);
    if (get(b.w.v, b.w.i, b.w.j)) sink(b.w);
    for (let i = 0; i < 4; i++)
      A.fall(
        ['pot', 'frame', 'book', 'pot'][i],
        b.w.x + (random() - 0.5) * 1.4,
        b.w.z + (random() - 0.5) * 1.4,
        1.5 + i * 0.15,
      );
    let t = 0;
    while (t < 1.5) {
      t += h.dt;
      shift(h.dt);
      if (t > 0.5) man.go(h.dt, b.w.x, b.w.z, 0.9);
      h.cut([e.x, 0.62, e.z], [mix(b.w.x, man.x, 0.6), 0.75, mix(b.w.z, man.z, 0.6)], 46 - t * 8, 5);
      yield;
    }
    X.headlight(0, 0, 0, 0);
    st.hideDog = false;
    D.dread = 0;
    yield* h.settle(atan2(way.x - D.x, way.z - D.z), 0.35);
    end();
    D.nose = 100;
    D.spent = false;
    D.thrift = 0.45;
    G.stun = 0.35;
    st.barked = false;
    X.hint('');
  }
  // while he runs: the side ways shut before him, things come down behind him, and at the end a wall between them
  function flight(dt) {
    const R = G.run,
      P = R.P,
      [i, j] = cell(D),
      k = P.findIndex((c) => c[0] === i && c[1] === j);
    if (k > R.k) {
      R.k = k;
      const c = mid(...P[max(0, k - 1)]);
      if (k % 2) A.fall(['pot', 'frame', 'jar', 'book'][(k >> 1) % 4], c.x + 0.5, c.z - 0.4, 1.9);
      if (k > 1 && k % 3 === 0) snd.crash(random() - 0.5, 0.7);
    }
    for (let a = max(1, R.k); a <= min(P.length - 2, R.k + 2); a++) {
      if (R.shut.has(a)) continue;
      R.shut.add(a);
      for (let d = 0; d < 4; d++) {
        const c = P[a],
          e = [c[0] + DIR[d][0], c[1] + DIR[d][1]],
          w = edge(...side(...c, d));
        if (!open(...c, d) || inside.has(key(w.v, w.i, w.j))) continue;
        if (P.some((p) => p[0] === e[0] && p[1] === e[1])) continue;
        if (dist(man, mid(...c)) < 2) continue;
        slam(w);
        (R.new ||= []).push(w);
      }
    }
    st.lab.next = st.lab.safe = step(D, front(R.q, 0.62));
    if (R.k < P.length - 1 || far(D, mid(...P[P.length - 1])) > 1.1) return;
    // through! The last wall comes up in his face
    const n = P.length - 1,
      last = edge(
        ...side(
          ...P[n],
          DIR.findIndex((d) => P[n][0] + d[0] === P[n - 1][0] && P[n][1] + d[1] === P[n - 1][1]),
        ),
      ),
      ways = (R.new || []).filter((w) => w !== last);
    const [a, b] = cell(man);
    if (!inside.has(key(last.v, last.i, last.j)) && !(a === P[n][0] && b === P[n][1])) {
      slam(last);
      for (const t of [0.5, 0.95, 1.3]) A.after(t, () => st.lab && (snd.knockDoor(pan(last)), X.shake(0.4)));
    }
    A.after(2.2, () => {
      if (!st.lab || (G.s === 'chase' && G.run)) return;
      ways.forEach((w) => set(w.v, w.i, w.j, false));
      redraw();
      if (dist(man, D) > 90) set(last.v, last.i, last.j, false);
      redraw();
      snd.slide(0.6);
    });
    G.run = null;
    D.thrift = 1;
    G.s = 'search';
    G.t = { x: man.x, z: man.z };
    G.w = 3.2;
    G.left = 2;
    G.see = 0;
    G.seenT = 9;
    man.mode = undefined;
    G.calm = 0;
    G.after = 1;
  }

  const farCell = () => {
    const g = flow(D);
    let b = [0, 0],
      v = -1;
    g.forEach((r, i) =>
      r.forEach((q, j) => {
        if (q < 90 && q > v) {
          v = q;
          b = [i, j];
        }
      }),
    );
    return mid(...b);
  };

  const lead = (t) => {
    st.gold = { x: 0, z: -90 };
    const bad = G.on && far(man, D) < 6 && sin(h.T * 1.3) > -0.2;
    if (D.smell < 0.3 || bad) {
      st.trail = null;
      if (bad && D.smell > 0.6 && !lab.sp) {
        lab.sp = 1;
        say('', 'His smell covers everything.', 2.4);
      }
      return;
    }
    const P = [];
    let q = { x: D.x, z: D.z };
    for (let i = 0; i < 4; i++) {
      const n = step(q, t);
      P.push(n);
      if (n === t) break;
      q = n;
    }
    st.trail = P;
  };
  /* ---------- the scene ---------- */
  function* run(live) {
    h.save(34);
    if (!live) {
      yield* h.setup('up', X.U - 0.6, 0, PI / 2, 0.55);
    }
    A.stop();
    D.drain = 1.7;
    X.rain(true);
    X.dark(0.6);
    st.diary = 1;
    X.diary(true);
    st.follow = false;
    H2.hide();
    st.lives = 3;
    const kept = live ? 0 : lab.kept;
    lab.kept = 0;
    Object.assign(lab, {
      ph: 0,
      idle: 0,
      mt: 9,
      peeps: 0,
      stage: 0,
      on: true,
      wt: 6,
      kn: 4,
      told: 0,
      path: [],
      fi: 0,
      pd: 0,
      final: 0,
    });
    seals.forEach((s) => {
      s.done = false;
    });
    setUp(true);
    exit.visible = false;
    paws.dog.n = paws.dog.I.count = paws.man.n = paws.man.I.count = 0;
    photos.forEach((p) => {
      setPh(p, 0);
      p.new = 0;
    });
    let c = 0;
    if (live) say('Hana', 'H67', 3.9);
    // her door, and behind it, instead of her room, a passage. He opens it and simply walks on
    const kd = house.doors.find((q) => q.name === 'kiku'),
      G0 = edge(0, 4, N);
    while (!(sl.on && kd.open && sl.along(D) > 0.4)) {
      const by = X.worldName() === 'up' && D.z > -0.8 && abs(D.x - kd.x) < 5;
      if (!sl.on) {
        if (kd.open && !(D.z < -0.6 && abs(D.x - kd.x) < 3) && far(D, kd) > 1.4) setDoor(kd, false);
        if (by && !kd.open && kd.k < 0.02) sl.dock(kd.x, kd.z, PI, kd);
      } else if (!by && !kd.open) sl.undock();
      st.target = { x: kd.x, z: kd.open ? -1.8 : -0.25 };
      t3('Someone is moving in Kiku’s room. Go and look.');
      if ((c -= h.dt) < 0) {
        c = 3.5;
        random() < 0.5 ? snd.slide(0.6) : snd.creak(0);
      }
      if (st.mark) {
        st.mark.visible = X.worldName() === 'up' && !kd.open;
        st.mark.position.set(kd.x, 0.02, -0.45);
        st.mark.material.opacity = 0.4 + 0.25 * sin(h.T * 4);
      }
      yield;
    }
    st.target = null;
    if (st.mark) st.mark.visible = false;
    yield* sl.pass({
      to: { x: G0.x, z: G0.z, a: PI, w: 'maze', tight: true },
      mood: { dark: 0.4, tint: 0.1, wind: 0 },
      shut: () => {
        snd.slide(1.6);
        root.visible = true;
        lab.gap = G0;
        [4, 2, 3, 0, 1].slice(0, kept).forEach((i) => (seals[i].done = true));
        lab.stage = kept;
        build({ x: G0.x, z: G0.z - S / 2 });
      },
      carry: () => {
        X.rain(false);
        st.showLives = true;
        st.still = 0.7;
      },
    });
    // when he is not looking, that door is gone too
    sl.gone = () => {
      if (far(G0, D) < 1.6 || (ang(G0) < 1.25 && far(G0, D) < 9 && X.clear(D, { x: G0.x, z: G0.z - 0.2 }, 0)))
        return false;
      lab.gap = null;
      redraw();
      return true;
    };
    say('', 'This isn’t Kiku’s room.', 2.6);
    let n = kept,
      t1 = 0,
      cur = null;
    st.barked = false;
    st.lab = { s: 'seals' };
    while (true) {
      amb(h.dt);
      const L = seals.filter((s) => !s.done);
      if (!L.length) break;
      // the nearest one smells strongest, until another is clearly nearer
      {
        const f = flow(D),
          k = (s) => f[cell(s)[0]][cell(s)[1]] - (s === cur ? 2 : 0);
        if (!G.run || !cur) cur = L.sort((a, b) => k(a) - k(b))[0];
      }
      const s = cur;
      st.lab.t = s;
      st.lab.next = step(D, s);
      st.lab.n = n;
      t1 += h.dt;
      t3(
        G.run
          ? 'RUN! Hold Shift.'
          : (X.touch ? 'Tap Smell to find the red knots. ' : 'Hold Q to find the red knots. ') + n + ' of 5',
      );
      if (G.run) {
        if (X.touch) t3('RUN!');
        flight(h.dt);
      } else if (!st.hid) lead(s);
      if (hunt(h.dt)) {
        yield* hit();
        continue;
      }
      // he shows himself: down the long way from the door, or wherever there is something to look down
      if (
        !G.on &&
        !st.hid && // never while he sits in an almirah
        t1 > 3 &&
        (t1 > 10 || n > kept || dist(D, s) < 4) &&
        far(D, G0) > 1.6 &&
        (line()?.n > 2 || (t1 > 26 && line()))
      ) {
        yield* first();
        continue;
      }
      if (G.run || st.hid) {
        yield;
        continue;
      }
      const p = !st.lab.threat && holes.find((p) => !p.off && far(p, D) < 0.75);
      if (p) {
        let go = 0;
        st.label = 'Look through the hole';
        st.act = () => {
          go = 1;
        };
        st.lab.hole = 1;
        yield;
        if (go) {
          st.label = '';
          st.act = null;
          const m = [man.x, man.z, man.a];
          climb.off();
          G.up = 0;
          yield* peep(p);
          man.place(...m);
          if (G.on) {
            show(1, 1);
            leaveYou(10);
          }
        }
        continue;
      }
      st.lab.hole = 0;
      const b = L.find((s) => far(s, D) < 0.85);
      if (b) {
        let go = 0;
        st.label = 'Bite the knot loose';
        st.act = () => {
          go = 1;
        };
        yield;
        if (!go) continue;
        st.label = '';
        st.act = null;
        if (!(yield* gnaw(b))) {
          yield* hit();
          continue;
        }
        n++;
        b.done = true;
        b.g.visible = false;
        cur = null;
        snd.crack();
        D.bark = 0.5;
        lab.stage = n;
        yield* during(COST[b.n]());
        X.danger('');
        snd.scrape(-0.7, 1.2);
        snd.scrape(0.7, 1.2);
        X.shake(1.2);
        X.mood({ tint: n * 0.16, dark: 0.9 }, 0.4);
        if (n === 5) break;
        // the walls go down into the floor all around him, and others come up
        yield* rise(1);
        build(D);
        X.mood({ dark: 0.4 + n * 0.06 }, 0.9);
        yield* rise(0);
        if (n === 1) lab.wt = 2.5;
        if (G.on) {
          // the new walls never set him down beside you
          if (dist(man, D) < 5 || X.clear(man, D, 0)) {
            const q = pickCell(5, 9) || away(5);
            man.place(q.x, q.z, 0);
          }
          G.s = 'walk';
          G.w = 0;
          heard(D, 1.55);
        }
        if (n === 2) {
          say('Genzo', 'G15', 2.6);
          A.after(24, () => st.lab && (st.lab.dark = 1));
        }
        if (n === 3) {
          if (st.hid) A.leave(); // the wall bursts: he is out before it starts
          yield* bolt();
        }
        continue;
      }
      yield;
    }
    yield* finale();
    st.trail = null;
    st.gold = null;
    const out = {
      to: { x: kd.x, z: kd.z, a: 0, w: 'up', door: kd, tight: true },
      mood: { dark: 0.55, tint: 0, wind: 0 },
      tick: () => hunt(h.dt),
      shut: () => {
        show(0, 1);
        st.foe = null;
        snd.presence(0);
        warnOff(); // the glow on the last hiding place, too
        for (const t of [0.3, 0.75, 1.0]) after(t, () => snd.heavy(0, 1.2));
      },
      carry: () => {
        reset();
        D.drain = 1;
        X.rain(true);
        st.showLives = false;
        st.lives = 3; // as if he had started here
        st.still = 0.3;
        H2.stand(X.U + 1.75, 0.2, atan2(-1.25, -1));
        H2.opt = { down: 0.3 };
      },
    };
    while (!(yield* sl.pass(out))) yield* hit();
    t3('');
    const LN = [
      [0.1, 'H68'],
      [6.3, 'H69'],
    ];
    let q2 = 0;
    while (q2 < 10.9) {
      q2 += h.dt;
      if (LN.length && q2 > LN[0][0]) {
        const l = LN.shift();
        talk(null, 'Hana', l[1], LN.length ? 6.1 : 4.5);
        H2.opt = { down: LN.length ? 0.35 : 0.55 };
      }
      face(H2, D.x, D.z, 3);
      yield;
    }
    H2.opt = {};
  }
  /* ---------- the last chase: the knots are out, and the door will not stay where it is ---------- */
  const GONE = ['', 'The door is not there any more.', 'It has moved again.', 'Not that one either.'];
  function* finale() {
    lab.final = 1;
    st.lab = { s: 'exit', t: { x: D.x, z: D.z } };
    yield* rise(1);
    build(D);
    sl.undock();
    lab.gap = null;
    redraw();
    yield* rise(0);
    snd.bigbell(0.5);
    X.wind(0.35);
    D.nose = 100;
    D.spent = false;
    st.barked = false;
    again: for (;;) {
      D.thrift = 0.35; // a catch puts it back to 1
      lamps.forEach((l) => (l.out = 0));
      for (let leg = 0; leg < 4; leg++) {
        const real = leg === 3,
          f = flow(D),
          inCell = (w) => w.cells.find(([a, b]) => a >= 0 && b >= 0 && a < N && b < N),
          at = (w) => f[inCell(w)[0]][inCell(w)[1]],
          // one of the three stretches of outer wall that are farthest to walk to
          w = W.filter((w) => w.edge && !leans.has(key(w.v, w.i, w.j)) && at(w) < 90).sort(
            (a, b) => at(b) - at(a),
          )[(leg % 2 ? 0 : 3) + ((random() * 3) | 0)],
          m = mid(...inCell(w)),
          q = inward(w, m),
          E = { x: w.x + q.nx * 0.55, z: w.z + q.nz * 0.55 },
          shut = w.ry
            ? [w.x - 0.05, w.x + 0.05, w.z - 0.7, w.z + 0.7]
            : [w.x - 0.7, w.x + 0.7, w.z - 0.05, w.z + 0.05];
        for (const p of [...photos, ...holes])
          if (hypot(p.g.position.x - w.x, p.g.position.z - w.z) < 0.9) {
            p.g.visible = false;
            p.off = true;
          }
        if (real) {
          lab.gap = w;
          redraw();
          mine.push(shut);
          walls.push(shut);
          sl.dock(w.x, w.z, q.a + PI);
          say('', 'Somewhere in here, there is a door again.', 2.8);
        }
        hang(exit, w, m, 0, 0.03);
        const e0 = exit.position.clone();
        lamps[(leg * 3) % lamps.length].out = lamps[(leg * 3 + 1) % lamps.length].out = 1;
        comeFrom(leg, E);
        st.lab = { s: 'exit', t: E, fin: leg + 1 };
        let ok = 0,
          last = '',
          gone = 0;
        while (real ? sl.along(D) < 0.4 : !(far(D, E) < 2.2 && X.clear(D, E, 0))) {
          amb(h.dt);
          // the way to the door that goes round him, if there is one
          const m = flow(man);
          st.lab.next = st.lab.safe = step(D, E, (x, z) => max(0, 4 - m[x][z]) * 4);
          // when he is between you and the door he takes his time: there is room to go round him
          G.slow = dist(man, E) < dist(D, E);
          t3('RUN to the door. Keep looking up.');
          if (!st.hid) lead(E);
          const here = cell(D).join();
          if (here !== last && !st.hid) {
            if (++gone % 3 === 0) {
              A.fall(
                ['pot', 'frame', 'jar', 'book'][gone % 4],
                D.x + random() - 0.5,
                D.z + random() - 0.5,
                2.2,
              );
              snd.crash(random() - 0.5, 0.7);
            }
            if (gone % 4 === 2 && last) behind(...last.split(',').map(Number), E);
            last = here;
          }
          if (real) {
            if (!ok && far(D, E) < 1.15) {
              ok = 0.001;
              for (const l of [walls, mine]) l.includes(shut) && l.splice(l.indexOf(shut), 1);
              snd.slide(1.2);
            }
            if (ok) {
              ok = min(1, ok + h.dt * 3.5);
              const k = smooth(0, 1, ok) * 1.24;
              exit.position.set(e0.x + (w.ry ? 0 : k), 0, e0.z + (w.ry ? k : 0));
              if (far(D, E) < 1.3 && X.clear(D, E, 0)) sl.aim();
            }
          }
          if (hunt(h.dt)) {
            // caught: a heart, and the last chase from its beginning
            climb.off();
            G.fin = G.up = 0;
            yield* hit();
            exit.visible = false;
            if (real) {
              sl.undock();
              lab.gap = null;
              if (walls.includes(shut)) walls.splice(walls.indexOf(shut), 1);
              redraw();
            }
            D.nose = 100;
            continue again;
          }
          yield;
        }
        if (real) return;
        exit.visible = false;
        X.black(0.3);
        snd.slam();
        X.shake(1);
        say('', GONE[leg + 1], 2.4);
      }
    }
  }
  // each time he comes another way: behind, in front, from far off (there is time to hide), in front again
  function comeFrom(leg, E) {
    const P = [];
    for (let p = D, i = 0; i < 20; i++) {
      p = step(p, E);
      if (p === E) break;
      P.push(p);
    }
    let c = null;
    if (leg % 2 && P.length > 5) {
      // never in front of you unless there is another way round
      const k = cell(P[min(5, P.length - 2)]),
        [i, j] = cell(D);
      if (flow(E, (x, z) => (x === k[0] && z === k[1] ? 99 : 0))[i][j] < 90) c = mid(...k);
    }
    const ahead = c,
      on = (p) => P.some((o) => far(o, p) < 1);
    for (let i = 0; !c && i < 12; i++) {
      const p = leg === 2 ? pickCell(9, 14) || farCell() : pickCell(5, 8) || away(4);
      // behind: farther from the door than you are
      if ((!on(p) && dist(p, E) >= dist(D, E)) || i === 11) c = p;
    }
    climb.off();
    man.place(c.x, c.z, atan2(D.x - c.x, D.z - c.z));
    man.pose = {};
    show(1, 1);
    man.mode = 'crawl';
    // under the ceiling, watching you
    climb.on('top', true);
    Object.assign(G, { on: true, s: 'chase', fin: 1, run: null, t: null, w: 0, see: 0, seenT: 9, lost: 0, away: null, sc: null, up: h.T + (ahead ? 4 : 7), hold: h.T + 2.5 }); // prettier-ignore
    G.stun = [1.8, 2.4, 4.5, 2.4][leg];
    snd.creak(pan(c));
    snd.after(0.5, () => snd.roar(0.9));
    X.shake(0.7);
    if (ahead) {
      snd.sting();
      say('', 'He is in front of you. Turn back!', 2.6);
    } else if (leg === 2) say('', 'He has lost you. Hide, or run.', 2.8);
  }
  // a wall slams where he has just been, and sinks again: never across the way to the door
  function behind(i, j, E) {
    for (let d = 0; d < 4; d++) {
      const w = edge(...side(i, j, d));
      if (!open(i, j, d) || inside.has(key(w.v, w.i, w.j)) || far(w, D) < 1.6) continue;
      set(w.v, w.i, w.j, true);
      const g = flow(D),
        ok = [E, man].every((p) => g[cell(p)[0]][cell(p)[1]] < 90);
      set(w.v, w.i, w.j, false);
      if (!ok) continue;
      slam(w);
      after(3.5, () => st.lab && sink(w));
      return;
    }
  }
  // the inner walls sink into the floor (1) or come up out of it (0), the nearest first; the outer ones stay
  function* rise(v) {
    const T0 = 0.85,
      hung = [...photos, ...holes]
        .map((q) => q.g)
        .concat(
          shades.map((q) => q.m),
          exit,
        )
        .filter((g) => g.visible);
    let t = 0;
    do {
      t += h.dt;
      const down = (w) => {
        const d = min(0.4, far(w, D) * 0.05),
          k = smooth(d, d + 0.45, t);
        return -2.6 * (v ? k : 1 - k);
      };
      raise((w) => (w.edge || leans.has(key(w.v, w.i, w.j)) ? 0 : down(w)));
      hung.forEach((g) => {
        g.position.y = g.userData.y0 + down({ x: g.position.x, z: g.position.z });
      });
      X.fresh();
      X.shake(0.5);
      yield;
    } while (t < T0);
  }
  // something happens by itself, and he goes on hunting meanwhile
  function* during(g) {
    while (!g.next().done) {
      shift(h.dt);
      wicks(h.dt);
      odd.tick(h.dt);
      if (G.on && !st.cine && !G.run && far(man, D) > 3) walkTo(h.dt, D, 1.2);
      yield;
    }
  }
  function* hit() {
    const wall = G.wall;
    G.wall = 0;
    climb.off();
    G.up = G.fin = 0;
    st.lives--;
    st.foe = null;
    snd.presence(0);
    X.danger('');
    if (st.hid) A.leave();
    pw.stop();
    if (G.run) {
      (G.run.new || []).forEach((w) => set(w.v, w.i, w.j, false));
      moving.forEach((w) => (w.y = w.to = 0)); // or it stands there half sunk, and still solid
      moving = [];
      redraw((w) => w.paper);
    }
    G.run = null;
    D.thrift = 1;
    man.mode = undefined;
    man.watch = man.twitch = 0;
    if (wall) yield* h.armsCatch();
    else yield* h.nightmare(['above', 'dark', 'lift']);
    if (st.lives <= 0) {
      lab.kept = lab.final ? 5 : min(4, lab.stage);
      show(0, 1);
      h.fail(
        'He knows this room better than you',
        'Hide before he sees you, and stay there until his steps are gone. Bark when he is close.',
        'still',
      );
      while (true) yield;
    }
    const p = farCell();
    man.place(p.x, p.z, 0);
    pr.found = 0;
    if (G.on) {
      show(1, 1);
      leaveYou(14);
    }
    D.nose = max(D.nose, 70);
    X.fade(1);
    say(
      '',
      st.lives === 2
        ? wall
          ? 'The wall closes again, as if nothing had happened.'
          : 'His fingers slip off your collar.'
        : 'Next time, he won’t let go.',
      2.6,
    );
  }
  // for tests: stand in front of a shadow (0, 1) or a photograph (2, 3)
  const dbg = (i) => {
    if (i < 2) {
      const w = W.filter((w) => w.paper).find((w) =>
          w.cells.some(([a, b]) => {
            const m = mid(a, b);
            return X.clear(m, { x: mix(w.x, m.x, 0.2), z: mix(w.z, m.z, 0.2) }, 0);
          }),
        ),
        m = mid(...w.cells[1]),
        s = shades[i];
      hang(s.m, w, m, 0, 0.02, 0);
      s.w = w;
      s.s = 1;
      s.t = 0;
      s.look = -9;
      s.u.kind.value = i * 2;
      s.u.k.value = 1;
      return { x: m.x, z: m.z, a: atan2(w.x - m.x, w.z - m.z) };
    }
    const p = photos.filter((p) => p.g.visible)[i - 2];
    if (!p) return null;
    setPh(p, i + 1);
    return { x: p.x + p.nx.nx * 0.8, z: p.z + p.nx.nz * 0.8, a: p.nx.a + PI };
  };
  return { run, reset, lab, dbg, G, pickCell, dist, spots: kit.spots };
}
