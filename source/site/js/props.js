// Things that are seen from very near: they get real shapes, folds and labels instead of boxes and cones.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { noise, paper } from './textures.js';
const { sin, cos, abs, min, max, PI, exp, sqrt, floor } = Math,
  V2 = (x, y) => new THREE.Vector2(x, y),
  std = (color, roughness = 0.8, o = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...o }),
  cast = (g) => (g.traverse((o) => o.isMesh && (o.castShadow = o.receiveShadow = true)), g),
  rep = (t, x, y) => ((t.wrapS = t.wrapT = THREE.RepeatWrapping), t.repeat.set(x, y), t);

/* a turned profile without corners: the points become a curve */
export function smoothProfile(pts, k = 5) {
  const c = new THREE.CatmullRomCurve3(
    pts.map(([x, y]) => new THREE.Vector3(x, y, 0)),
    false,
    'centripetal',
  );
  const n = (pts.length - 1) * k;
  return [...Array(n + 1)].map((_, i) => {
    const p = c.getPoint(i / n);
    return [max(0, p.x), p.y];
  });
}

/* cloth: a woven texture with a pattern printed on it. kind: 'plain', 'buta' (paisley), 'buti' (small flowers) */
export function cloth(base, mark, kind = 'plain') {
  const t = paper(
    (c, w, h) => {
      c.fillStyle = base;
      c.fillRect(0, 0, w, h);
      c.strokeStyle = c.fillStyle = mark;
      // printed with wooden blocks: never quite in line
      if (kind === 'buta')
        for (let x = 0; x < 4; x++)
          for (let y = 0; y < 4; y++) {
            const s = w / 4;
            c.save();
            c.translate((x + 0.5) * s, (y + 0.5) * s + sin(x * 5 + y * 3) * 1.5);
            c.rotate((y % 2 ? -1 : 1) * 0.25);
            c.scale((y % 2 ? -1 : 1) * s * 0.0135, s * 0.0135);
            for (const [k, a] of [
              [1, 0.6],
              [0.62, 0.9],
            ]) {
              c.globalAlpha = a * 0.7;
              c.lineWidth = 2.6;
              c.beginPath();
              c.moveTo(4 * k, -28 * k);
              c.bezierCurveTo(-26 * k, -20 * k, -24 * k, 22 * k, 0, 24 * k);
              c.bezierCurveTo(24 * k, 24 * k, 22 * k, -4 * k, 2 * k, -8 * k);
              c.bezierCurveTo(-6 * k, -12 * k, -2 * k, -22 * k, 4 * k, -28 * k);
              k === 1 ? c.stroke() : c.fill();
            }
            c.restore();
          }
      if (kind === 'buti')
        for (let y = 0; y < 8; y++)
          for (let x = 0; x < 8; x++) {
            const X = (x + (y % 2) * 0.5 + 0.25) * (w / 8),
              Y = (y + 0.5) * (h / 8);
            c.globalAlpha = 0.5;
            for (let i = 0; i < 6; i++) {
              c.beginPath();
              c.ellipse(X + cos(i * 1.047) * 4.6, Y + sin(i * 1.047) * 4.6, 3, 1.6, i * 1.047, 0, 7);
              c.fill();
            }
            c.fillRect(X + w / 16 - 1, Y - 1, 2, 2);
          }
      // the threads, and the years
      const d = c.getImageData(0, 0, w, h);
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
          const i = (y * w + x) * 4,
            k =
              (0.9 + ((x ^ y) & 1 ? 0.05 : -0.05) + (((x * 7919 + y * 104729) % 17) / 17 - 0.5) * 0.12) *
              (0.86 + 0.3 * noise((x / w) * 6, (y / h) * 6, 6, 6));
          for (let q = 0; q < 3; q++) d.data[i + q] *= k;
        }
      c.putImageData(d, 0, 0);
    },
    256,
    256,
  );
  return rep(t, 1, 1);
}

/* a floor cushion: soft, sat on for sixty years */
export function cushion(w, map, dent = 0.35) {
  const g = new THREE.BoxGeometry(w, 0.1, w, 30, 6, 30),
    p = g.attributes.position,
    u = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const x = (p.getX(i) / w) * 2,
      z = (p.getZ(i) / w) * 2,
      y = p.getY(i) / 0.05,
      e = sqrt(max(0, 1 - x ** 6)) * sqrt(max(0, 1 - z ** 6)),
      r = 1 - 0.07 * (1 - abs(x) ** 2) * abs(z) ** 6,
      r2 = 1 - 0.07 * (1 - abs(z) ** 2) * abs(x) ** 6,
      sag = dent * exp(-(x * x + z * z) * 2.6) + 0.1 * exp(-(x * x + z * z) * 160),
      fold = 0.12 * sin(x * 9 + z * 4) * (abs(x) + abs(z)) * 0.35 * e;
    p.setXYZ(
      i,
      (x * w * r2) / 2,
      0.052 + (y > 0 ? y * 0.05 * (0.1 + 0.9 * e) * (1 - sag + fold) : y * 0.05 * (0.1 + 0.9 * e)),
      (z * w * r) / 2,
    );
    u.setXY(i, x * 0.9, z * 0.9);
  }
  g.computeVertexNormals();
  return new THREE.Mesh(g, std(0xffffff, 0.95, { map: rep(map, 1, 1) }));
}

// how far the blood has gone into the razai, 0..1. It follows the threads and collects in the seams
export const soak = { value: 0 };
const soaked = (m) => {
  m.onBeforeCompile = (s) => {
    s.uniforms.uSoak = soak;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vQ,vQn;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvQ=position;vQn=normal;');
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
varying vec3 vQ,vQn;uniform float uSoak;float bW;
float bh(vec2 p){return fract(sin(dot(p,vec2(12.98,78.23)))*43758.5);}
float bn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(bh(i),bh(i+vec2(1,0)),f.x),mix(bh(i+vec2(0,1)),bh(i+1.),f.x),f.y);}`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
{ vec2 p=vQ.xz-vec2(.17,.33);
  float seam=1.-abs(sin(vQ.x/.24*3.1416))*abs(sin(vQ.z/.27*3.1416)),
    n=bn(p*7.+3.)*.6+bn(p*17.)*.28+bn(p*vec2(160.,40.))*.07+bn(p*vec2(40.,160.))*.07,
    d=length(p*vec2(1.12,.86))+(n-.5)*.24-.045*seam*smoothstep(0.,.5,uSoak),
    R=.05+.17*uSoak,
    w=step(.001,uSoak)*(1.-smoothstep(R-.02,R+.012,d)),
    rim=w*smoothstep(R-.075,R-.005,d);
  bW=step(.001,uSoak)*(1.-smoothstep(R*.25,R*.72,d+.05*(n-.5)));
  float steep=1.-smoothstep(.55,.98,normalize(vQn).y);
  vec3 old=diffuseColor.rgb,wet=old*vec3(.6,.10,.09)+vec3(.15,.003,.004);
  wet=mix(wet,old*vec3(.45,.2,.13)+vec3(.02,.004,.002),rim*.8);
  wet=mix(wet,old*.12+vec3(.075,.001,.002),bW*.75);
  wet*=1.-.55*seam-.3*steep;
  diffuseColor.rgb=mix(old,wet,w*.96); }`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.36+.4*bn(vQ.xz*60.),bW*bW);',
      );
  };
  return m;
};
/* the bedding on the charpai: a mattress of cotton wool, a sheet, a pillow, and a razai thrown back at one corner, lying over whoever sleeps there */
export function futon() {
  const G = new THREE.Group(),
    N = noise,
    sheet = std(0xb4aea2, 0.95),
    pad = new THREE.BoxGeometry(1.16, 0.12, 2.12, 24, 4, 40),
    p = pad.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) / 0.58,
      z = p.getZ(i) / 1.06,
      e = sqrt(max(0, 1 - x ** 8)) * sqrt(max(0, 1 - z ** 8));
    p.setY(
      i,
      0.06 + p.getY(i) * (0.35 + 0.65 * e) + (p.getY(i) > 0 ? (N(x * 5 + 9, z * 9 + 9) - 0.5) * 0.014 : 0),
    );
  }
  pad.computeVertexNormals();
  G.add(new THREE.Mesh(pad, sheet));
  // pillow, with the hollow of a head
  {
    const g = new THREE.SphereGeometry(1, 40, 28),
      q = g.attributes.position;
    for (let i = 0; i < q.count; i++) {
      let x = q.getX(i),
        y = q.getY(i),
        z = q.getZ(i);
      x = Math.sign(x) * abs(x) ** 0.55 * 0.25;
      z = Math.sign(z) * abs(z) ** 0.6 * 0.15;
      y =
        y * 0.062 * (1 - 0.35 * exp(-((x / 0.1) ** 2) - (z / 0.09) ** 2) * (y > 0)) +
        0.012 * sin(x * 34) * sin(z * 30 + 1) * abs(y);
      q.setXYZ(i, x, y, z);
    }
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, std(0xc9c3b6, 0.95));
    m.position.set(0, 0.165, -0.83);
    m.rotation.y = 0.05;
    G.add(m);
  }
  // quilt
  {
    const W = 1.56,
      L = 1.84,
      a = 72,
      b = 80,
      th = 0.02,
      P = [],
      U = [],
      I = [],
      at = (i, j) => {
        const x = (i / a - 0.5) * W,
          z = (j / b) * L - 0.56,
          body =
            exp(-((x / (0.2 + 0.05 * sin(z * 4))) ** 2)) * (0.17 - 0.03 * z) * min(1, (1.02 - z) * 3.2) +
            0.1 * exp(-((x / 0.21) ** 4) - ((z - 0.66) / 0.15) ** 2), // her feet stand up under it
          ex = max(0, abs(x) - 0.592),
          ez = max(0, z - 1.085),
          fall = min(0.168, max(ex, ez) * 1.35),
          stitch =
            0.007 * max(abs(sin((x / 0.24) * PI)) ** 0.4, 0) * max(abs(sin((z / 0.27) * PI)) ** 0.4, 0),
          wr =
            (N(x * 6 + 20, z * 4 + 20) - 0.5) * 0.034 +
            0.012 * sin(x * 17 + z * 9 + N(z * 3 + 5, x * 3 + 5) * 5) * (0.4 + body * 4);
        // the top edge is folded back over itself
        const f = max(0, -0.42 - z);
        return [
          x * (1 - f * 0.1) - ex * 0.62 * Math.sign(x),
          max(0.012, 0.17 + body - fall + stitch + wr * (1 - min(1, fall * 6) * 0.6)) +
            0.018 * sin(min(1, f / 0.14) * PI),
          z - ez * 0.62,
        ];
      };
    for (const s of [1, 0])
      for (let j = 0; j <= b; j++)
        for (let i = 0; i <= a; i++) {
          const [x, y, z] = at(i, j),
            r = min(1, min(i, a - i, j, b - j) / 3);
          P.push(x, y + (s ? th * r : -0.002), z);
          U.push((i / a) * 3, (j / b) * 3.4);
        }
    const n = (a + 1) * (b + 1);
    for (const s of [0, 1])
      for (let j = 0; j < b; j++)
        for (let i = 0; i < a; i++) {
          const k = s * n + j * (a + 1) + i;
          s
            ? I.push(k, k + 1, k + a + 1, k + 1, k + a + 2, k + a + 1)
            : I.push(k, k + a + 1, k + 1, k + 1, k + a + 1, k + a + 2);
        }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
    g.setIndex(I);
    g.computeVertexNormals();
    G.add(
      new THREE.Mesh(
        g,
        soaked(std(0xffffff, 0.95, { map: rep(cloth('#5a1a22', '#c08a4e', 'buta'), 1, 1), side: 2 })),
      ),
    );
    // the pale lining shows where it is turned down
    const lip = new THREE.CapsuleGeometry(0.02, 1.32, 6, 12);
    lip.rotateZ(PI / 2);
    lip.scale(1, 0.8, 2.4);
    const l = new THREE.Mesh(lip, std(0xbdb6a8, 0.95));
    l.position.set(0, 0.2, -0.55);
    G.add(l);
  }
  return cast(G);
}

/* an old television: rounded wooden case, a curved dead screen that still shows you the room, two knobs, an aerial */
export function television() {
  const G = new THREE.Group(),
    wood = std(0x2c1a10, 0.42),
    dark = std(0x0b0b0c, 0.5),
    s = new THREE.Shape(),
    rr = (S, x0, y0, x1, y1, r) => {
      S.moveTo(x0 + r, y0);
      S.lineTo(x1 - r, y0);
      S.quadraticCurveTo(x1, y0, x1, y0 + r);
      S.lineTo(x1, y1 - r);
      S.quadraticCurveTo(x1, y1, x1 - r, y1);
      S.lineTo(x0 + r, y1);
      S.quadraticCurveTo(x0, y1, x0, y1 - r);
      S.lineTo(x0, y0 + r);
      S.quadraticCurveTo(x0, y0, x0 + r, y0);
    };
  rr(s, -0.33, 0, 0.33, 0.48, 0.05);
  const hole = new THREE.Path();
  rr(hole, -0.29, 0.06, 0.17, 0.43, 0.06);
  s.holes.push(hole);
  const f = new THREE.Mesh(
    new THREE.ExtrudeGeometry(s, {
      depth: 0.05,
      bevelSize: 0.012,
      bevelThickness: 0.012,
      bevelSegments: 3,
      curveSegments: 10,
    }),
    wood,
  );
  f.position.z = 0.17;
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.63, 0.45, 0.34), wood);
  back.position.set(0, 0.24, 0.0);
  const hump = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.2, 0.16, 24), dark);
  hump.rotation.x = -PI / 2;
  hump.position.set(-0.05, 0.25, -0.24);
  const glass = new THREE.SphereGeometry(0.62, 40, 26, 0, 7, 0, 0.55);
  glass.rotateX(PI / 2);
  glass.scale(0.74, 0.62, 0.55);
  glass.translate(-0.06, 0.245, -0.135);
  const scr = new THREE.Mesh(
    glass,
    new THREE.MeshPhysicalMaterial({ color: 0x0c1210, roughness: 0.06, clearcoat: 1, envMapIntensity: 1.4 }),
  );
  G.add(f, back, hump, scr);
  for (const [y, r] of [
    [0.36, 0.034],
    [0.265, 0.026],
  ]) {
    const k = new THREE.Mesh(
      new THREE.CylinderGeometry(r * 0.8, r, 0.03, 24),
      std(0xa9a08a, 0.35, { metalness: 0.6 }),
    );
    k.rotation.x = PI / 2;
    k.position.set(0.25, y, 0.245);
    const t = new THREE.Mesh(new THREE.BoxGeometry(0.007, r * 1.5, 0.012), dark);
    t.position.set(0.25, y, 0.262);
    t.rotation.z = r * 30;
    G.add(k, t);
  }
  for (let i = 0; i < 6; i++) {
    const l = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.006, 0.01), dark);
    l.position.set(0.25, 0.09 + i * 0.018, 0.232);
    G.add(l);
  }
  for (const q of [-1, 1]) {
    const a = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0022, 0.004, 0.52, 8),
      std(0x9a9c9e, 0.3, { metalness: 0.9 }),
    );
    a.position.set(q * 0.13, 0.7, 0);
    a.rotation.z = -q * 0.5;
    G.add(a);
  }
  const foot = new THREE.Mesh(new THREE.SphereGeometry(0.045, 20, 12, 0, 7, 0, PI / 2), dark);
  foot.position.set(0, 0.485, 0);
  G.add(foot);
  return cast(G);
}

/* the body of a black dial telephone; the receiver lies on top and belongs to the house */
export function dialPhone(m) {
  const G = new THREE.Group(),
    prof = [
      [0.128, 0],
      [0.13, 0.016],
      [0.118, 0.03],
      [0.082, 0.062],
      [0.06, 0.086],
      [0.05, 0.096],
      [0, 0.099],
    ],
    g = new THREE.LatheGeometry(
      smoothProfile(prof, 4).map((p) => V2(...p)),
      72,
    ),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    // from a round body to a square one
    const x = p.getX(i),
      z = p.getZ(i),
      r = Math.hypot(x, z) || 1,
      a = Math.atan2(z, x),
      k = 1 / max(abs(cos(a)), abs(sin(a))) ** 0.72;
    p.setX(i, (x / r) * r * k * 0.86);
    p.setZ(i, (z / r) * r * k * 0.72);
  }
  g.computeVertexNormals();
  G.add(new THREE.Mesh(g, m));
  for (const s of [-1, 1])
    for (const z of [-0.018, 0.018]) {
      const c = new THREE.Mesh(new THREE.CapsuleGeometry(0.006, 0.026, 4, 10), m);
      c.position.set(s * 0.05, 0.105, z);
      G.add(c);
    }
  const face = paper((c, w) => {
    const h = w / 2;
    c.fillStyle = '#0a0a0b';
    c.fillRect(0, 0, w, w);
    c.fillStyle = '#cfc7b2';
    c.beginPath();
    c.arc(h, h, h * 0.96, 0, 7);
    c.fill();
    c.fillStyle = '#15151a';
    c.beginPath();
    c.arc(h, h, h * 0.9, 0, 7);
    c.fill();
    for (let i = 0; i < 10; i++) {
      const a = -0.9 - i * 0.5,
        x = h + cos(a) * h * 0.66,
        y = h + sin(a) * h * 0.66;
      c.fillStyle = '#d8d0ba';
      c.beginPath();
      c.arc(x, y, h * 0.145, 0, 7);
      c.fill();
      c.fillStyle = '#16120e';
      c.font = '700 24px serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText((i + 1) % 10, x, y + 1);
    }
    c.fillStyle = '#b9b09a';
    c.beginPath();
    c.arc(h, h, h * 0.36, 0, 7);
    c.fill();
    c.fillStyle = '#3a342a';
    c.font = '700 20px serif';
    c.fillText('24', h, h + 1);
  });
  const d = new THREE.Mesh(new THREE.CylinderGeometry(0.039, 0.043, 0.012, 40).rotateX(PI / 2), [
    m,
    std(0xffffff, 0.35, { map: face }),
    m,
  ]);
  d.position.set(0, 0.052, 0.077);
  d.rotation.x = -0.86;
  G.add(d);
  return cast(G);
}

/* rice paper for the lamps: fibres, a stain, the wooden frame's shadow, brightest where the flame is */
export const lampPaper = () =>
  paper((c, w, h) => {
    const g = c.createRadialGradient(w / 2, h * 0.66, 4, w / 2, h * 0.58, h * 0.66);
    g.addColorStop(0, '#fff0c4');
    g.addColorStop(0.18, '#ffd58e');
    g.addColorStop(0.5, '#f0903f');
    g.addColorStop(1, '#6d2a0c');
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 260; i++) {
      const x = (i * 97.3) % w,
        y = (i * 61.7) % h,
        a = i * 1.7,
        l = 6 + ((i * 13) % 20);
      c.strokeStyle = i % 3 ? '#6a2a0a22' : '#fff2cc2c';
      c.lineWidth = i % 5 ? 0.8 : 1.5;
      c.beginPath();
      c.moveTo(x, y);
      c.quadraticCurveTo(
        x + cos(a) * l,
        y + sin(a) * l,
        x + cos(a + 0.7) * l * 1.6,
        y + sin(a + 0.7) * l * 1.6,
      );
      c.stroke();
    }
    const s = c.createRadialGradient(w * 0.74, h * 0.2, 4, w * 0.74, h * 0.2, w * 0.24);
    s.addColorStop(0, '#5a240838');
    s.addColorStop(0.85, '#5a24082c');
    s.addColorStop(1, '#5a240800');
    c.fillStyle = s;
    c.fillRect(0, 0, w, h);
  });

/* ---------- Mr. Sato's shop ---------- */
// goods: [x, y, z, k]; every kind of thing is one instanced mesh, and each instance picks its own label
export function shopGoods(goods, X0, map) {
  const G = new THREE.Group(),
    lathe = (pts, s = 20) =>
      new THREE.LatheGeometry(
        pts.map((p) => V2(...p)),
        s,
      ),
    // v 0..1 of the lathe becomes the label only between a and b; the rest is bare metal, glass or cork
    kinds = {
      can: [
        lathe([
          [0, 0.001],
          [0.047, 0.001],
          [0.05, 0.004],
          [0.05, 0.009],
          [0.0475, 0.012],
          [0.0475, 0.098],
          [0.05, 0.101],
          [0.05, 0.106],
          [0.047, 0.108],
          [0.044, 0.103],
          [0, 0.103],
        ]),
        [0.012, 0.098],
        [0.62, 0.63, 0.65],
        0.32,
      ],
      bottle: [
        lathe(
          smoothProfile(
            [
              [0, 0.002],
              [0.034, 0.002],
              [0.038, 0.012],
              [0.038, 0.17],
              [0.033, 0.195],
              [0.0145, 0.225],
              [0.0125, 0.262],
              [0.0145, 0.265],
              [0.0145, 0.283],
              [0, 0.284],
            ],
            3,
          ),
        ),
        [0.045, 0.145],
        [0.09, 0.045, 0.02],
        0.12,
      ],
      box: [new THREE.BoxGeometry(0.118, 0.2, 0.09).translate(0, 0.1, 0), [0, 0.2], [0.7, 0.66, 0.58], 0.75],
      bag: [
        (() => {
          const g = new THREE.BoxGeometry(0.125, 0.19, 0.08, 10, 14, 6),
            p = g.attributes.position;
          for (let i = 0; i < p.count; i++) {
            const x = p.getX(i) / 0.0625,
              y = p.getY(i) / 0.095,
              z = p.getZ(i) / 0.04,
              t = max(0, y - 0.55) / 0.45,
              r = 1 - 0.12 * y * y;
            p.setXYZ(
              i,
              p.getX(i) * (r + 0.05 * sin(y * 9)) * (1 - t * 0.06),
              p.getY(i) + 0.095,
              z * 0.04 * (1 - t * 0.94) * (1 - 0.35 * x * x) + 0.004 * sin(y * 8 + x * 5),
            );
          }
          g.computeVertexNormals();
          return g;
        })(),
        [0.012, 0.16],
        [0.72, 0.68, 0.6],
        0.42,
      ],
    },
    names = ['can', 'box', 'bag', 'bottle'],
    sets = { can: [8, 9, 10, 11], box: [0, 3, 4, 5, 6, 2], bag: [0, 1, 2, 7], bottle: [12, 13, 14, 15] },
    of = (k) => names[floor((k * 0.618 * 7) % 4)];
  for (const n of names) {
    // rows of the same thing, as shops have them; a few places are empty
    const L = goods.filter((g) => of(floor(g[3] / 3)) === n && (g[3] * 7 + floor(g[0] * 91)) % 13),
      [g, [a, b], bare, ro] = kinds[n],
      p = g.attributes.position,
      u = g.attributes.uv,
      lab = new Float32Array(p.count);
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i),
        nz = g.attributes.normal.getZ(i),
        nx = g.attributes.normal.getX(i);
      lab[i] = y >= a - 1e-4 && y <= b + 1e-4 && abs(g.attributes.normal.getY(i)) < 0.75 ? 1 : 0;
      const across =
        n === 'can' || n === 'bottle'
          ? (u.getX(i) * 3) % 1.0001
          : n === 'box' && abs(nx) > 0.5
            ? 0.5 + p.getZ(i) / 0.12
            : 0.5 + p.getX(i) / 0.13;
      u.setXY(i, min(0.985, max(0.015, across)), min(0.985, max(0.015, (y - a) / (b - a))));
      void nz;
    }
    g.setAttribute('lab', new THREE.BufferAttribute(lab, 1));
    const cell = new Float32Array(L.length * 2),
      m = std(0xffffff, ro, { map, metalness: n === 'can' ? 0.25 : 0 });
    m.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader
        .replace(
          '#include <common>',
          '#include <common>\nattribute float lab;attribute vec2 cell;varying float vL;',
        )
        .replace(
          '#include <uv_vertex>',
          '#include <uv_vertex>\nvL=lab;vMapUv=(vec2(uv.x,uv.y)+cell)*vec2(.125,.5);',
        );
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying float vL;')
        .replace(
          '#include <map_fragment>',
          `#include <map_fragment>\ndiffuseColor.rgb=mix(vec3(${bare}),diffuseColor.rgb,step(.5,vL))*.62;`,
        );
    };
    m.customProgramCacheKey = () => 'goods' + n;
    const I = new THREE.InstancedMesh(g, m, L.length),
      q = new THREE.Matrix4();
    L.forEach(([x, y, z, k], i) => {
      const turn = Math.abs(x + 9.25) < 0.4 ? PI / 2 : z > 7.4 ? PI : 0,
        S = sets[n],
        id = S[floor(k / 3) % S.length];
      q.makeRotationY(turn + sin(k * 7 + x * 50) * (n === 'box' ? 0.1 : 0.3));
      q.setPosition(x + X0, y, z);
      I.setMatrixAt(i, q);
      cell.set([id % 8, 1 - floor(id / 8)], i * 2);
    });
    g.setAttribute('cell', new THREE.InstancedBufferAttribute(cell, 2));
    I.computeBoundingSphere();
    I.receiveShadow = true;
    G.add(I);
  }
  return G;
}

/* the well: a roof of cedar shingles on two posts, a windlass, and real rope */
export function wellHead(dark, timber) {
  const G = new THREE.Group(),
    sh = [],
    b = (w, h, d, x, y, z, rz = 0, m = dark) => {
      const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
      o.position.set(x, y, z);
      o.rotation.z = rz;
      G.add(o);
      return o;
    };
  for (const s of [-1, 1]) {
    b(0.13, 2.3, 0.13, s * 0.98, 1.15, 0);
    for (const q of [-1, 1]) {
      const k = b(0.07, 0.07, 0.62, s * 0.98, 2.2, q * 0.24);
      k.rotation.x = q * 0.62;
    }
  }
  b(2.7, 0.12, 0.12, 0, 2.62, 0);
  for (const s of [-1, 1])
    for (let r = 0; r < 6; r++) {
      const n = 17;
      for (let i = 0; i < n; i++) {
        const k = r * 31 + i * 7 + (s > 0 ? 100 : 0),
          j = (q) => (((sin(k * q) * 43758.5) % 1) + 1) % 1;
        if (j(3.1) < 0.045) continue; // a few have fallen off
        const w = 0.165 + 0.02 * j(1.3),
          g = new THREE.BoxGeometry(w, 0.014, 0.27);
        g.rotateX(s * (0.6 + 0.05 * (j(5.7) - 0.5)));
        g.rotateY((j(2.9) - 0.5) * 0.09);
        const d = 0.1 + r * 0.158 + (j(7.7) - 0.5) * 0.03;
        g.translate(-1.36 + (i + (r % 2) * 0.5) * 0.166, 2.66 - d * 0.62 + r * 0.004, s * d * 0.83);
        const u = g.attributes.uv;
        for (let q = 0; q < u.count; q++) u.setXY(q, u.getX(q) * 0.12 + j(1.9), u.getY(q) * 0.14 + j(4.4));
        sh.push(g);
      }
    }
  for (const s of [-1, 1]) {
    const g = new THREE.BoxGeometry(2.86, 0.03, 0.2);
    g.rotateX(s * 0.62);
    g.translate(0, 2.69, s * 0.07);
    sh.push(g);
  }
  G.add(new THREE.Mesh(mergeGeometries(sh), timber));
  // windlass and crank
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 1.8, 20).rotateZ(PI / 2), timber);
  drum.position.y = 2.02;
  G.add(drum);
  const iron = std(0x1d1c1b, 0.55, { metalness: 0.7 });
  const c1 = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.3, 10), iron);
  c1.position.set(1.12, 1.9, 0);
  const c2 = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.16, 12).rotateZ(PI / 2), timber);
  c2.position.set(1.19, 1.76, 0);
  G.add(c1, c2);
  // the rope that is wound up
  const pts = [];
  for (let i = 0; i <= 130; i++) {
    const a = (i / 130) * PI * 2 * 7;
    pts.push(new THREE.Vector3(-0.12 + (i / 130) * 0.24, 2.02 + cos(a) * 0.089, sin(a) * 0.089));
  }
  G.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 260, 0.0165, 7), ropeMat()));
  return cast(G);
}
let ropeM = null;
const ropeMat = () =>
  (ropeM ||= (() => {
    const t = (k) =>
      rep(
        paper(
          (c, w, h) => {
            c.fillStyle = k ? '#777' : '#8a7550';
            c.fillRect(0, 0, w, h);
            for (let i = -4; i < 8; i++)
              for (let j = 0; j < 16; j++) {
                const v = sin((j / 15) * PI);
                c.strokeStyle = k
                  ? `hsl(0,0%,${20 + v * 70}%)`
                  : `hsl(${36 + (j % 3)},${26 + v * 8}%,${16 + v * 34}%)`;
                c.lineWidth = 3;
                c.beginPath();
                c.moveTo(-8, i * 32 + j * 2);
                c.lineTo(w + 8, i * 32 + j * 2 + 40);
                c.stroke();
              }
          },
          64,
          64,
        ),
        1,
        1,
      );
    const map = t(0),
      bumpMap = t(1);
    bumpMap.colorSpace = '';
    map.repeat.set(26, 2);
    bumpMap.repeat.set(26, 2);
    return std(0xffffff, 0.95, { map, bumpMap, bumpScale: 2 });
  })());
/* a straight piece of twisted rope, hanging down from its own middle */
export function rope(r, l) {
  const g = new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3(
      [0.5, 0.17, -0.17, -0.5].map(
        (q, i) => new THREE.Vector3(0.004 * sin(i * 3), q * l, 0.004 * cos(i * 2)),
      ),
    ),
    40,
    r,
    9,
  );
  return new THREE.Mesh(g, ropeMat());
}

/* packing boxes: brown card, tape, and Hana's handwriting */
export function carton(w, h, d, word) {
  const t = paper((c, W, H) => {
      c.fillStyle = '#8b6a44';
      c.fillRect(0, 0, W, H);
      for (let y = 0; y < H; y += 3) {
        c.fillStyle = y % 2 ? '#0000000d' : '#ffffff0a';
        c.fillRect(0, y, W, 1);
      }
      c.fillStyle = '#b89a6a66';
      c.fillRect(W * 0.44, 0, W * 0.12, H * 0.3);
      if (word) {
        c.fillStyle = '#17130f';
        c.font = '700 44px "Tiro Devanagari Hindi","Noto Sans Devanagari","Nirmala UI",serif';
        c.textAlign = 'center';
        c.save();
        c.translate(W * 0.5, H * 0.62);
        c.rotate(-0.05);
        c.fillText(word, 0, 0);
        c.restore();
      }
      const g = c.createLinearGradient(0, H * 0.6, 0, H);
      g.addColorStop(0, '#0000');
      g.addColorStop(1, '#1a0e0688');
      c.fillStyle = g;
      c.fillRect(0, 0, W, H);
    }),
    m = std(0xffffff, 0.92, { map: t }),
    G = new THREE.Group();
  const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  o.position.y = h / 2;
  G.add(o);
  for (const s of [-1, 1]) {
    const f = new THREE.Mesh(new THREE.BoxGeometry(w * 0.99, 0.004, d * 0.49), m);
    f.position.set(0, h + 0.004, (s * d) / 4);
    f.rotation.x = -s * 0.05;
    G.add(f);
  }
  return cast(G);
}
