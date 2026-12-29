// The morning after: Kalidhar from the path above it. Slate roofs, terraces, deodar, chulha smoke, one ridge
// behind another. The set carries its own light (painted into the corners) and its own sky.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
const { sin, cos, max, min, abs, PI } = Math;
export const VILLAGE = { x: 1400, y: 300, z: 0 };

export function makeVillage(scene) {
  let sd = 71;
  const rnd = () => ((sd = (sd * 16807) % 2147483647), sd / 2147483647);
  const set = new THREE.Group(),
    sun = new THREE.Vector3(-0.75, 0.45, 0.35).normalize(),
    warm = new THREE.Color(1.5, 0.82, 0.42),
    shade = new THREE.Color(0.26, 0.32, 0.5),
    haze = new THREE.Color(0.066, 0.05, 0.07),
    parts = [],
    trees = [];
  // the ground falls away from the path into the valley and climbs again
  const land = (x, z) =>
    -0.25 * min(z, 24) + max(0, z - 26) * 0.2 + sin(x * 0.19 + 1) * 0.8 + sin(x * 0.07 - z * 0.11) * 1.1;
  const paint = (g, hex, o = {}) => {
    g = g.index ? g.toNonIndexed() : g;
    g.computeVertexNormals();
    const p = g.attributes.position,
      n = g.attributes.normal,
      c = new Float32Array(p.count * 3),
      base = new THREE.Color(hex),
      q = new THREE.Color(),
      l = new THREE.Color(),
      v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      const lit = max(0, v.fromBufferAttribute(n, i).dot(sun)),
        x = p.getX(i),
        y = p.getY(i),
        z = p.getZ(i),
        grain = 1 + (o.grain ?? 0.18) * sin(x * 7.1 + z * 3.7) * sin(y * 9.3 + z * 5.1),
        far = min(0.85, max(0, (Math.hypot(x, z) - 11) / 28)),
        mist = max(0, min(1, (-y - 3) / 5)) * 0.4;
      q.copy(o.steep !== undefined && n.getY(i) < 0.86 ? l.set(o.steep) : base)
        .multiply(l.copy(shade).lerp(warm, lit))
        .multiplyScalar(grain);
      q.multiplyScalar(0.55).lerp(haze, min(0.82, far + mist));
      c.set([q.r, q.g, q.b], i * 3);
    }
    for (const a of Object.keys(g.attributes)) if (a !== 'position' && !(o.leaf && a === 'uv')) g.deleteAttribute(a);
    g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    (o.leaf ? trees : parts).push(g);
  };
  const box = (w, h, d, x, y, z, ry, hex) =>
    paint(new THREE.BoxGeometry(w, h, d).rotateY(ry).translate(x, y, z), hex);
  // terraced fields
  {
    const g = new THREE.PlaneGeometry(80, 48, 240, 220).rotateX(-PI / 2).translate(0, 0, 21),
      p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const y = land(p.getX(i), p.getZ(i)),
        step = Math.floor(y / 0.55) * 0.55;
      p.setY(i, step + max(0, (y - step) / 0.55 - 0.55) * 1.22);
    }
    paint(g, 0x333d22, { grain: 0.2, steep: 0x4a4636 });
  }
  // houses: whitewashed stone, a dark door, two windows with blue shutters, a roof of slates
  const smoke = [],
    taken = [];
  for (let n = 0; taken.length < 38 && n < 1800; n++) {
    const z = 9 + rnd() * 19,
      x = (rnd() - 0.5) * (14 + z * 1.3);
    if (taken.some((q) => Math.hypot(q[0] - x, q[1] - z) < 2.3)) continue;
    taken.push([x, z]);
    const w = 1.3 + rnd(),
      d = 0.8 + rnd() * 0.3,
      H = 0.7 + rnd() * 0.4,
      y = land(x, z),
      a = (rnd() - 0.5) * 0.7,
      at = (u, v) => [x + cos(a) * u + sin(a) * v, z - sin(a) * u + cos(a) * v],
      wall = [0x8f8676, 0x776e61, 0x655a4d, 0x968b7a][(rnd() * 4) | 0];
    paint(new THREE.BoxGeometry(w, H + 1, d, 14, 14, 9).rotateY(a).translate(x, y + H / 2 - 0.5, z), wall, {
      grain: 0.28,
    });
    box(w + 0.1, 0.09, d + 0.1, x, y + H * 0.52, z, a, 0x3f2c1d);
    for (const [u, v, bw, bh, hex] of [
      [0, 0.22, 0.26, 0.45, 0x1c120c],
      [-0.32 * w, 0.72 * H, 0.22, 0.24, 0x1f3440],
      [0.32 * w, 0.72 * H, 0.22, 0.24, 0x1f3440],
    ]) {
      const [px, pz] = at(u, -d / 2 - 0.01);
      box(bw, bh, 0.04, px, y + v, pz, a, hex);
    }
    for (const s of [-1, 1]) {
      const g = new THREE.BoxGeometry(w + 0.34, 0.07, d * 0.72, 9, 1, 4)
        .rotateX(s * 0.55)
        .translate(0, 0.19, s * d * 0.3)
        .rotateY(a)
        .translate(x, y + H, z);
      paint(g, 0x474a4e, { grain: 0.55 });
    }
    for (const s of [-1, 1]) {
      const [px, pz] = at((s * w) / 2 - s * 0.03, 0);
      box(0.06, 0.2, d * 0.6, px, y + H + 0.08, pz, a, wall);
    }
    if (rnd() < 0.45) smoke.push([x + w * 0.25, y + H + 0.45, z]);
  }
  // the near roof: every slate by itself, a stone chimney, and the gable under it
  {
    const X = 1.9,
      Z = 4.4,
      W = 4.4,
      top = 1.9,
      y = land(X, Z);
    box(W - 0.3, top - 0.9 - y, 1.9, X, (top - 0.9 + y) / 2, Z, 0, 0x6c6256);
    for (const s of [-1, 1])
      for (let r = 0; r < 9; r++)
        for (let x = -W / 2, w; x < W / 2; x += w) {
          w = 0.2 + rnd() * 0.24;
          const g = new THREE.BoxGeometry(w - 0.025, 0.035, 0.24 + rnd() * 0.06)
            .rotateX(s * (0.52 + rnd() * 0.07))
            .rotateY((rnd() - 0.5) * 0.09)
            .translate(X + x + w / 2, top - r * 0.095 + rnd() * 0.02, Z + s * (0.06 + r * 0.163));
          paint(g, [0x494c4e, 0x52524f, 0x424648, 0x4d4b44, 0x464a41][(rnd() * 5) | 0], { grain: 0.3 });
        }
    for (let x = -W / 2; x < W / 2; x += 0.34)
      box(0.31, 0.09 + rnd() * 0.04, 0.17, X + x + 0.17, top + 0.04, Z, 0, 0x55534e);
    for (let r = 0; r < 6; r++)
      for (const s of [-1, 1])
        box(0.2 + rnd() * 0.05, 0.1, 0.36, X - 1.1 + s * 0.11, top - 0.18 + r * 0.105, Z, 0, r % 2 ? 0x6f665a : 0x847a69); // prettier-ignore
    box(0.56, 0.05, 0.48, X - 1.1, top + 0.47, Z, 0, 0x3b3d40);
    smoke.push([X - 1.1, top + 0.55, Z, 1.5]);
  }
  // deodar: flat sprays of needles drooping tier under tier, drawn once and stood crosswise
  const needles = document.createElement('canvas');
  needles.width = 256;
  needles.height = 512;
  const nc = needles.getContext('2d');
  nc.strokeStyle = nc.fillStyle = '#fff';
  nc.fillRect(124, 60, 8, 452);
  for (let j = 0; j < 46; j++) {
    const y = 12 + j * 10 + rnd() * 8;
    for (const s of [-1, 1]) {
      const L = (8 + j * 2.3) * (0.6 + rnd() * 0.55);
      for (let k = 0; k < L; k += 2.5) {
        const u = k / L,
          px = 128 + s * k,
          py = y - 9 * sin(u * PI) + 20 * u * u;
        nc.lineWidth = 2.2;
        nc.beginPath();
        nc.moveTo(px, py);
        nc.lineTo(px + s * (3 + rnd() * 6), py + rnd() * 15 - 4);
        nc.moveTo(px, py);
        nc.lineTo(px + s * rnd() * 7, py - rnd() * 5);
        nc.stroke();
      }
    }
  }
  const tree = (x, z, s) => {
    const y = land(x, z),
      a = rnd() * PI;
    for (let k = 0; k < 3; k++)
      paint(
        new THREE.PlaneGeometry(1.35 * s, 2.9 * s).rotateY(a + (k * PI) / 3).translate(x, y + 1.4 * s, z),
        0x1c3020,
        { leaf: 1, grain: 0.35 },
      );
  };
  for (let n = 0, m = 0; m < 190 && n < 2000; n++) {
    const z = 3 + rnd() * 36,
      x = (rnd() - 0.5) * 66;
    if (taken.some((q) => Math.hypot(q[0] - x, q[1] - z) < 1.9) || (abs(x) < 6.5 && z < 12)) continue;
    m++;
    tree(x, z, 0.6 + rnd() * 1.1);
  }
  // the two that frame it, close
  tree(-6.4, 6, 3.3);
  tree(7.4, 7.5, 3.5);
  tree(-7.6, 9.5, 2.6);
  const solid = new THREE.Mesh(
    mergeGeometries(parts),
    new THREE.MeshBasicMaterial({ vertexColors: true, side: 2, fog: false }),
  );
  const leaves = new THREE.CanvasTexture(needles);
  leaves.anisotropy = 4;
  set.add(
    solid,
    new THREE.Mesh(
      mergeGeometries(trees),
      new THREE.MeshBasicMaterial({ vertexColors: true, map: leaves, alphaTest: 0.35, side: 2, fog: false }),
    ),
  );
  // mist lying in the valley, one bank behind another
  const mc = document.createElement('canvas');
  mc.width = 512;
  mc.height = 128;
  const x3 = mc.getContext('2d');
  for (let i = 0; i < 90; i++) {
    const a = 50 + rnd() * 412,
      b = 50 + rnd() * 40,
      g = x3.createRadialGradient(a, b, 0, a, b, 40);
    g.addColorStop(0, 'rgba(255,255,255,.17)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    x3.fillStyle = g;
    x3.fillRect(0, 0, 512, 128);
  }
  const bank = new THREE.CanvasTexture(mc),
    banks = [
      [9, -3.6, 0.3],
      [15, -4.6, 0.4],
      [23, -4.6, 0.45],
      [31, -1.6, 0.55],
    ].map(([z, y, o], i) => {
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(46 + i * 8, 4.4),
        new THREE.MeshBasicMaterial({
          map: bank,
          color: new THREE.Color(0.2, 0.12, 0.11),
          transparent: true,
          opacity: o,
          depthWrite: false,
          side: 2,
          fog: false,
        }),
      );
      m.position.set(0, y, z);
      set.add(m);
      return m;
    });
  // sky, four ridges with mist lying between them, the snow far behind
  const u = { uT: { value: 0 } },
    dome = new THREE.Mesh(
      new THREE.SphereGeometry(44, 48, 32),
      new THREE.ShaderMaterial({
        side: 1,
        fog: false,
        depthWrite: false,
        uniforms: u,
        vertexShader:
          'varying vec3 d;void main(){d=position;gl_Position=(projectionMatrix*modelViewMatrix*vec4(position,1.)).xyww;gl_Position.z*=.99999;}',
        fragmentShader: `varying vec3 d;uniform float uT;
float h(float n){return fract(sin(n)*43758.5453);} float vn(float x){float i=floor(x),f=fract(x);return mix(h(i),h(i+1.),f*f*(3.-2.*f));}
float fb(float x){return vn(x)*.6+vn(x*2.7)*.27+vn(x*7.3)*.13;}
void main(){vec3 v=normalize(d);float a=atan(v.x,v.z),e=v.y;
 vec3 c=mix(vec3(.52,.26,.14),vec3(.045,.09,.21),smoothstep(-.02,.3,e));
 float s=max(0.,dot(v,normalize(vec3(-.75,.16,.66))));c+=vec3(1.,.5,.18)*(pow(s,40.)*.8+pow(s,6.)*.3);
 float pk=.075+.17*pow(fb(a*5.+3.),1.6);c=mix(c,mix(vec3(.2,.2,.3),vec3(.85,.42,.3),smoothstep(.09,.2,e+fb(a*40.)*.03)),smoothstep(pk+.004,pk-.004,e));
 for(int i=0;i<4;i++){float k=float(i);float t=.085-k*.055+.11*(fb(a*(3.+k*1.3)+k*17.)-.4)+.006*vn(a*220.+k);
  vec3 r=mix(vec3(.15,.15,.24),vec3(.018,.03,.035),k/3.);r=mix(r,vec3(.36,.22,.2),smoothstep(t-.01,t-.11,e)*.75);c=mix(c,r,smoothstep(t+.003,t-.003,e));}
 gl_FragColor=vec4(c*.62,1.);}`,
      }),
    );
  dome.renderOrder = -10;
  set.add(dome);
  // smoke from the hearths
  const pc = document.createElement('canvas');
  pc.width = pc.height = 64;
  const x2 = pc.getContext('2d'),
    gr = x2.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,.55)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  x2.fillStyle = gr;
  x2.fillRect(0, 0, 64, 64);
  const map = new THREE.CanvasTexture(pc),
    puffs = [];
  for (const [x, y, z, k = 0.7] of smoke)
    for (let i = 0; i < 14; i++) {
      const m = new THREE.Sprite(
        new THREE.SpriteMaterial({ map, color: 0xab9a94, transparent: true, depthWrite: false, fog: false }),
      );
      set.add(m);
      puffs.push({ m, x, y, z, k, f: i / 14 });
    }
  set.position.copy(VILLAGE);
  set.traverse((o) => (o.frustumCulled = false));
  set.visible = false;
  scene.add(set);
  return {
    show(v) {
      set.visible = v;
    },
    tick(t) {
      if (!set.visible) return;
      for (const p of puffs) {
        const f = (p.f + t * 0.09) % 1;
        p.m.position.set(p.x + (f * f * 0.8 + sin(t + p.f * 9) * 0.07) * p.k, p.y + f * 1.3 * p.k, p.z);
        p.m.scale.setScalar((0.16 + f * 0.6) * p.k);
        p.m.material.opacity = sin(f * PI) * 0.5;
      }
      banks.forEach((m, i) => (m.position.x = sin(t * 0.05 + i * 2) * (3 + i)));
    },
  };
}
