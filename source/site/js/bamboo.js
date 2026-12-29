// Real bamboo: hollow segments with swollen nodes, a waxy bloom under every ring, and drooping sprays of narrow leaves
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { chunri, scarf, sindoor, mauli } from './trees.js';
const { sin, cos, PI, floor, random, abs, min, max } = Math;
let C = null;
const cv = (w, h, f) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  f(c.getContext('2d'), w, h);
  return c;
};
export function bamboo() {
  if (C) return C;
  let s = 11;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const stem = new THREE.CanvasTexture(
    cv(256, 512, (x, w, h) => {
      // one segment; v = 0 at the bottom, the node near the top
      x.fillStyle = '#7d8f56';
      x.fillRect(0, 0, w, h);
      for (let i = 0; i < 620; i++) {
        const a = r();
        x.fillStyle =
          a < 0.5 ? `rgba(40,58,22,${0.05 + r() * 0.13})` : `rgba(188,190,120,${0.04 + r() * 0.1})`;
        x.fillRect(r() * w, r() * h - 60, 0.6 + r() * 2.2, 60 + r() * 420);
      }
      for (let i = 0; i < 46; i++) {
        const X = r() * w,
          Y = r() * h,
          q = 3 + r() * 20,
          g = x.createRadialGradient(X, Y, 0, X, Y, q);
        g.addColorStop(0, r() < 0.5 ? 'rgba(40,34,20,.5)' : 'rgba(196,200,170,.32)');
        g.addColorStop(1, 'rgba(0,0,0,0)');
        x.fillStyle = g;
        x.fillRect(X - q, Y - q, q * 2, q * 2);
      }
      const Y = (v) => h * (1 - v),
        band = (a, b, c0, c1) => {
          const g = x.createLinearGradient(0, Y(b), 0, Y(a));
          g.addColorStop(0, c0);
          g.addColorStop(1, c1);
          x.fillStyle = g;
          x.fillRect(0, Y(b), w, Y(a) - Y(b));
        };
      band(0.72, 0.925, 'rgba(226,230,214,.85)', 'rgba(226,230,214,0)');
      band(0.925, 0.945, 'rgba(38,30,16,.95)', 'rgba(60,48,26,.9)');
      band(0.945, 0.965, 'rgba(150,140,92,.9)', 'rgba(108,96,58,.9)');
      band(0.965, 0.985, 'rgba(44,36,20,.9)', 'rgba(80,70,40,.6)');
      band(0, 0.12, 'rgba(60,66,34,0)', 'rgba(60,62,34,.6)');
    }),
  );
  stem.colorSpace = 'srgb';
  stem.wrapS = stem.wrapT = THREE.RepeatWrapping;
  stem.anisotropy = 4;
  const bump = new THREE.CanvasTexture(
    cv(128, 512, (x, w, h) => {
      x.fillStyle = '#808080';
      x.fillRect(0, 0, w, h);
      for (let i = 0; i < 260; i++) {
        x.fillStyle = r() < 0.5 ? 'rgba(0,0,0,.12)' : 'rgba(255,255,255,.12)';
        x.fillRect(r() * w, 0, 1 + r() * 1.5, h);
      }
      const b = (v, c, t) => {
        x.fillStyle = c;
        x.fillRect(0, h * (1 - v), w, t);
      };
      b(0.945, '#fff', 7);
      b(0.93, '#222', 6);
      b(0.985, '#eee', 6);
      b(0.965, '#333', 5);
    }),
  );
  bump.wrapS = bump.wrapT = THREE.RepeatWrapping;
  const mat = new THREE.MeshStandardMaterial({
    map: stem,
    bumpMap: bump,
    bumpScale: 2.5,
    roughness: 0.42,
    envMapIntensity: 0.7,
  });
  const leafT = new THREE.CanvasTexture(
    cv(512, 256, (x, w, h) => {
      x.clearRect(0, 0, w, h);
      x.strokeStyle = '#4c4a28';
      x.lineWidth = 3;
      x.beginPath();
      x.moveTo(4, 60);
      x.quadraticCurveTo(w * 0.5, 50, w * 0.86, 128);
      x.stroke();
      const leaf = (X, Y, a, l, b) => {
        x.save();
        x.translate(X, Y);
        x.rotate(a);
        const g = x.createLinearGradient(0, 0, l, 0),
          k = r();
        g.addColorStop(0, k < 0.16 ? '#7b7340' : '#33482a');
        g.addColorStop(0.6, k < 0.16 ? '#8d8350' : '#4a6338');
        g.addColorStop(1, k < 0.3 ? '#8a7c4a' : '#55703c');
        x.fillStyle = g;
        x.beginPath();
        x.moveTo(0, 0);
        x.bezierCurveTo(l * 0.2, -b, l * 0.55, -b * 0.9, l, 0);
        x.bezierCurveTo(l * 0.55, b * 0.8, l * 0.2, b, 0, 0);
        x.fill();
        x.strokeStyle = 'rgba(190,200,140,.35)';
        x.lineWidth = 1;
        x.beginPath();
        x.moveTo(0, 0);
        x.lineTo(l * 0.95, 0);
        x.stroke();
        x.restore();
      };
      for (let i = 0; i < 21; i++) {
        const k = 0.1 + (i / 21) * 0.84,
          X = w * k * 0.92,
          Y = 58 + k * k * 66,
          d = i % 2 ? 1 : -1;
        leaf(X, Y, 0.25 + d * (0.5 + r() * 0.4) + 0.35 * k, 95 + r() * 75, 8 + r() * 4.5);
      }
    }),
  );
  leafT.colorSpace = 'srgb';
  leafT.anisotropy = 4;
  const leaf = new THREE.MeshStandardMaterial({ map: leafT, alphaTest: 0.45, side: 2, roughness: 0.75 }),
    leafG = new THREE.PlaneGeometry(1.05, 0.52, 3, 1);
  {
    const p = leafG.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i) + 0.5;
      p.setY(i, p.getY(i) - x * x * 0.28);
      p.setZ(i, sin(x * 3) * 0.06);
      p.setX(i, x);
    }
    leafG.computeVertexNormals();
  }
  const stemG = (segs, L = 0.95, rad = 1, n = 9) => {
    const pos = [],
      uv = [],
      ix = [],
      P = [
        [0, 0.047],
        [0.845, 0.0452],
        [0.935, 0.0535],
        [0.962, 0.048],
      ];
    let row = 0;
    const put = (y, q, v) => {
      for (let i = 0; i <= n; i++) {
        const a = (i / n) * PI * 2;
        pos.push(cos(a) * q * rad, y, sin(a) * q * rad);
        uv.push(i / n, v);
      }
      row++;
    };
    for (let k = 0; k < segs; k++)
      for (const [v, q] of P) put((k + v) * L, q * (1 - (k / segs) * 0.25), k + v);
    put(segs * L, 0.036, segs);
    for (let j = 0; j < row - 1; j++)
      for (let i = 0; i < n; i++) {
        const a = j * (n + 1) + i,
          b = a + n + 1;
        ix.push(a, b, a + 1, b, b + 1, a + 1);
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(ix);
    g.computeVertexNormals();
    return g;
  };
  return (C = { mat, leaf, leafG, stemG });
}
// thousands of instances, cut into blocks so that what is behind you costs nothing
export function blocks(scene, g, m, L, size, set, shadow) {
  const B = {};
  L.forEach((p, i) => (B[floor(p[1] / size)] ||= []).push(i));
  const o = new THREE.Object3D(),
    c = new THREE.Color();
  for (const k in B) {
    const I = new THREE.InstancedMesh(g, m, B[k].length);
    B[k].forEach((i, n) => {
      set(o, L[i], i, c);
      o.updateMatrix();
      I.setMatrixAt(n, o.matrix);
      I.setColorAt(n, c);
    });
    I.castShadow = false;
    I.receiveShadow = true;
    if (shadow === 2) I.layers.set(1);
    I.computeBoundingSphere();
    scene.add(I);
  }
}

/* ---------- the hill things of the forest ---------- */
const seeded = (n) => () => (n = (n * 16807) % 2147483647) / 2147483647;
// a weathered stone texture, made here so that the gate needs no loading
let SM = null;
export function hillStone() {
  if (SM) return SM;
  const r = seeded(41),
    t = new THREE.CanvasTexture(
      cv(256, 256, (x, w, h) => {
        x.fillStyle = '#77756c';
        x.fillRect(0, 0, w, h);
        for (let i = 0; i < 2600; i++) {
          const a = r();
          x.fillStyle = a < 0.45 ? `rgba(30,30,24,${r() * 0.22})` : a < 0.85 ? `rgba(196,192,176,${r() * 0.18})` : `rgba(64,80,40,${r() * 0.3})`;
          x.beginPath();
          x.ellipse(r() * w, r() * h, 0.5 + r() ** 3 * 9, 0.5 + r() ** 3 * 6, r() * 3, 0, 7);
          x.fill();
        }
      }),
    );
  t.colorSpace = 'srgb';
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return (SM = new THREE.MeshStandardMaterial({ map: t, bumpMap: t, bumpScale: 1.6, roughness: 0.93 }));
}
const brassMat = () => new THREE.MeshStandardMaterial({ color: 0x9a7a38, metalness: 0.82, roughness: 0.4, side: 2 });
const strip = (w, l, x, y, z, ry, k) => scarf(w * 1.5, l, x, y, z, ry, k);
// red thread wound across the open gate from pillar to pillar, with rags and small bells: nobody goes through
export function gateThreads(x, z) {
  const G = new THREE.Group(),
    L = [],
    C = [];
  for (const [a, b, sag] of [
    [0.16, 0.34, 0.05],
    [0.42, 0.24, 0.06],
    [0.5, 0.72, 0.09],
    [0.86, 0.6, 0.08],
    [0.95, 1.2, 0.12],
    [1.34, 1.02, 0.1],
  ]) {
    const at = (t) =>
        new THREE.Vector3(x - 1.36 + 2.72 * t, a + (b - a) * t - sag * 4 * t * (1 - t), z + 0.03 * sin(a * 40 + t * 6)),
      P = [0, 0.2, 0.4, 0.6, 0.8, 1].map(at);
    L.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P), 16, 0.011, 5));
    for (const t of [0.14 + a * 0.2, 0.47 + b * 0.2, 0.8 - a * 0.1]) {
      const p = at(t);
      C.push(scarf(0.07, 0.17 + a * 0.12, p.x, p.y, p.z, t * 9, t * 20));
    }
  }
  G.add(new THREE.Mesh(mergeGeometries(L), mauli()), new THREE.Mesh(mergeGeometries(C), chunri()));
  return G;
}
/* the gateway of a hill shrine: two stone pillars and a stone beam, hung with brass bells and red cloth.
   It fills the place of the old one: pillars at x -1.5 and +1.5. Returns {posts, top}. */
export function bellGate(x, z) {
  const r = seeded(7),
    posts = new THREE.Group(),
    top = new THREE.Group(),
    st = [[], []],
    br = [[], []],
    cl = [[], []],
    iron = [[], []];
  const block = (to, w, h, d, X, y, Z, ry = 0) => {
    const g = new THREE.BoxGeometry(w, h, d, 2, 2, 2),
      p = g.attributes.position,
      u = g.attributes.uv,
      o = r() * 9;
    for (let i = 0; i < p.count; i++) {
      // worn corners
      const a = p.getX(i),
        b = p.getY(i),
        c = p.getZ(i),
        q = 1 - 0.07 * sin(a * 31 + b * 17 + c * 23 + o) ** 2;
      p.setXYZ(i, a * q, b, c * q);
      u.setXY(i, u.getX(i) * max(w, d) + o, u.getY(i) * max(h, 0.2) + o);
    }
    g.computeVertexNormals();
    g.rotateY(ry);
    g.translate(X, y, Z);
    st[to].push(g);
  };
  // one bell: a crown, a waist and a flared lip
  const bellG = new THREE.LatheGeometry(
    [[0, 1], [0.22, 0.97], [0.42, 0.82], [0.46, 0.4], [0.58, 0.16], [0.78, 0]].map((p) => new THREE.Vector2(...p)),
    9,
  );
  const tongue = new THREE.SphereGeometry(0.14, 6, 4);
  const bell = (to, X, y, Z, s, cord) => {
    // y is where it hangs from
    const h = s * 1.15;
    br[to].push(bellG.clone().scale(s, h, s).rotateY(r() * 6).translate(X, y - cord - h, Z));
    br[to].push(tongue.clone().scale(s, s, s).translate(X, y - cord - h - s * 0.1, Z));
    if (cord > 0.01) iron[to].push(new THREE.CylinderGeometry(0.004, 0.004, cord, 4).translate(X, y - cord / 2, Z));
  };
  for (const s of [-1, 1]) {
    let y = 0;
    for (let i = 0; y < 2.9; i++) {
      const h = min(0.24 + r() * 0.16, 2.95 - y),
        w = 0.34 - (y / 3) * 0.07 + r() * 0.03;
      block(0, w, h - 0.008, w, x + s * 1.5, y + h / 2, z, (r() - 0.5) * 0.14);
      y += h;
    }
    // bells tied all the way up each pillar, on iron bands
    for (let k = 0; k < 6; k++) {
      const Y = 0.85 + k * 0.34;
      iron[0].push(new THREE.TorusGeometry(0.19, 0.008, 4, 4).rotateX(PI / 2).rotateY(PI / 4).translate(x + s * 1.5, Y, z));
      for (let i = 0; i < 11; i++) {
        const a = (i / 11) * PI * 2 + k + r() * 0.3;
        bell(0, x + s * 1.5 + cos(a) * 0.18, Y, z + sin(a) * 0.18, 0.03 + r() * 0.035, 0.01 + r() * 0.07);
      }
    }
    for (let k = 0; k < 5; k++)
      cl[0].push(strip(0.07 + r() * 0.1, 0.35 + r() * 0.7, x + s * (1.5 + (r() - 0.5) * 0.2), 1.5 + r() * 1.3, z + (k % 2 ? 0.215 : -0.215), 0, r() * 9));
  }
  block(1, 3.42, 0.24, 0.42, x, 3.06, z);
  [2.9, 2.3, 1.75, 1.25, 0.8].forEach((w, i) => block(1, w, 0.17, 0.4 - i * 0.03, x, 3.27 + i * 0.17, z));
  block(1, 0.42, 0.13, 0.4, x, 4.12, z);
  br[1].push(new THREE.LatheGeometry([[0, 0], [0.09, 0.03], [0.12, 0.1], [0.06, 0.17], [0.04, 0.2], [0.07, 0.22], [0, 0.34]].map((p) => new THREE.Vector2(...p)), 12).translate(x, 4.18, z));
  iron[1].push(new THREE.CylinderGeometry(0.012, 0.012, 3.0, 6).rotateZ(PI / 2).translate(x, 2.86, z));
  // hundreds of bells under the beam: long ropes of them at the sides, short in the middle, so a person walks under
  for (let i = 0; i < 230; i++) {
    const X = -1.33 + r() * 2.66,
      side = abs(X) / 1.33,
      cord = r() ** 2 * (0.12 + side ** 3 * 0.85);
    bell(1, x + X, 2.9 - r() * 0.04, z + (r() - 0.5) * 0.24, 0.028 + r() * r() * 0.055, cord);
  }
  bell(1, x, 2.86, z, 0.15, 0.1); // the big one
  for (let i = 0; i < 26; i++) {
    const X = -1.3 + (i / 25) * 2.6 + (r() - 0.5) * 0.08;
    cl[1].push(strip(0.06 + r() * 0.09, 0.2 + r() * 0.35 + (abs(X) > 0.95 ? r() * 0.6 : 0), x + X, 2.94, z + (i % 2 ? 0.16 : -0.16), (r() - 0.5) * 0.5, r() * 9));
  }
  const M = [hillStone(), brassMat(), chunri(), new THREE.MeshStandardMaterial({ color: 0x17130f, roughness: 0.55, metalness: 0.6 })];
  [posts, top].forEach((G, i) =>
    [st, br, cl, iron].forEach((L, k) => {
      const list = L[i].map((g) => (g.index ? g.toNonIndexed() : g));
      const o = new THREE.Mesh(mergeGeometries(list), M[k]);
      o.castShadow = k === 0;
      o.receiveShadow = true;
      G.add(o);
    }),
  );
  return { posts, top };
}
/* a child's memorial stone: an upright slab, a little carved figure, a red cloth round its shoulders.
   The head is its own thing (B.head), so it can turn. It faces +z, the head sits at y 0.7 */
export function memorial(map, seed) {
  const r = seeded(seed * 97 + 13),
    root = new THREE.Group(),
    head = new THREE.Group(),
    M = {};
  for (const k of ['stone', 'bib'])
    M[k] = { material: new THREE.MeshStandardMaterial({ map: k === 'bib' ? chunri().map : map, bumpMap: k === 'bib' ? null : map, bumpScale: 2.2, roughness: 0.92, vertexColors: true, side: k === 'bib' ? 2 : 0 }) };
  const tint = (g, c) => {
    g = g.index ? g.toNonIndexed() : g;
    const C = new THREE.Color(c),
      p = g.attributes.position,
      a = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      // lichen and damp, darker low down
      const q = 0.82 + 0.3 * sin(p.getX(i) * 37 + seed) * sin(p.getY(i) * 23) * sin(p.getZ(i) * 41 + 1);
      a.set([C.r * q, C.g * q, C.b * q], i * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    return g;
  };
  const blob = (L, c, sx, sy, sz, x, y, z, n = 14) => L.push(tint(new THREE.SphereGeometry(1, n, 10).scale(sx, sy, sz).translate(x, y, z), c));
  const mesh = (L, k, to) => {
    const o = new THREE.Mesh(mergeGeometries(L), M[k].material);
    o.castShadow = o.receiveShadow = true;
    to.add(o);
  };
  const S = [],
    H = [],
    C = [];
  // the slab behind, rounded at the top
  {
    const sh = new THREE.Shape(),
      w = 0.19 + r() * 0.02,
      h = 0.66 + r() * 0.05;
    sh.moveTo(-w, 0);
    sh.lineTo(-w * 0.93, h);
    sh.quadraticCurveTo(-w * 0.6, h + w * 0.95, 0, h + w * 1.05);
    sh.quadraticCurveTo(w * 0.62, h + w * 0.9, w * 0.95, h - 0.02);
    sh.lineTo(w, 0);
    sh.closePath();
    const g = new THREE.ExtrudeGeometry(sh, { depth: 0.055, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 1, curveSegments: 8 });
    const u = g.attributes.uv;
    for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * 1.6, u.getY(i) * 1.6);
    g.translate(0, 0, -0.175);
    S.push(tint(g, 0x8c8d86));
  }
  S.push(tint(new THREE.BoxGeometry(0.44, 0.09, 0.32).translate(0, 0.045, -0.04), 0x777870));
  // the carved child: legs folded, a small body, hands joined
  blob(S, 0xa6a69c, 0.17, 0.085, 0.12, 0, 0.16, 0.0);
  S.push(tint(new THREE.CylinderGeometry(0.07, 0.125, 0.45, 14).scale(1, 1, 0.72).translate(0, 0.425, -0.04), 0xa6a69c));
  blob(S, 0xa6a69c, 0.13, 0.085, 0.085, 0, 0.6, -0.04);
  for (const s of [-1, 1]) {
    S.push(tint(new THREE.CylinderGeometry(0.03, 0.026, 0.24, 8).rotateZ(s * 0.22).translate(s * 0.125, 0.46, -0.01), 0xa0a096));
    S.push(tint(new THREE.CylinderGeometry(0.026, 0.022, 0.15, 8).rotateZ(s * 1.25).rotateY(-s * 0.55).translate(s * 0.068, 0.37, 0.045), 0xa0a096));
    blob(S, 0xaaaaa0, 0.022, 0.045, 0.02, s * 0.012, 0.395, 0.072, 8);
  }
  // the head
  const F = 0xbab8ac;
  {
    // one piece of carved stone: sunk sockets, a worn nose and brow, a thin mouth, cheeks fallen in
    const g = new THREE.SphereGeometry(1, 44, 34).scale(0.078, 0.097, 0.072).translate(0, 0.095, -0.012),
      p = g.attributes.position,
      dark = new Float32Array(p.count),
      bell = (dx, dy) => Math.exp(-dx * dx - dy * dy);
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        y = p.getY(i),
        z = p.getZ(i);
      if (z < 0) continue;
      const eye = bell((abs(x) - 0.038) / 0.017, (y - 0.115) / 0.012),
        nose = bell(x / (0.0065 + max(0, 0.1 - y) * 0.12), (y - 0.087) / 0.022),
        brow = bell((abs(x) - 0.034) / 0.03, (y - 0.137 + abs(x) * 0.08) / 0.0075),
        lip = bell(x / 0.022, (y - 0.049) / 0.0045) + bell(x / 0.018, (y - 0.036) / 0.0045),
        mouth = bell(x / 0.023, (y - 0.043) / 0.0024),
        cheek = bell((abs(x) - 0.043) / 0.018, (y - 0.062) / 0.022),
        worn = sin(x * 310 + seed) * sin(y * 270) * 0.0009;
      p.setZ(i, z - eye * 0.007 + nose * 0.012 + brow * 0.005 + lip * 0.0025 - mouth * 0.003 - cheek * 0.0035 + worn);
      dark[i] = min(0.8, eye * 0.45 + mouth * 0.7 + cheek * 0.2);
    }
    g.computeVertexNormals();
    const h = g.toNonIndexed(),
      from = g.index.array;
    tint(h, F);
    const c = tint(h, F).attributes.color;
    for (let i = 0; i < from.length; i++) {
      const q = 1 - dark[from[i]];
      c.setXYZ(i, c.getX(i) * q, c.getY(i) * q, c.getZ(i) * q);
    }
    H.push(h.index ? h.toNonIndexed() : h);
  }
  // the carved throat
  H.push(tint(new THREE.CylinderGeometry(0.035, 0.042, 0.06, 10).translate(0, 0.0, -0.022), F));
  for (const s of [-1, 1]) {
    blob(H, 0x97958b, 0.017, 0.0065, 0.008, s * 0.039, 0.115, 0.042, 12); // shut lids
    for (const up of [1, -1])
      H.push(tint(new THREE.TorusGeometry(0.017, 0.0028, 5, 14, PI).scale(1, 0.55, 1).rotateZ(up > 0 ? 0 : PI).translate(s * 0.039, 0.115, 0.051), 0x99978d));
    blob(H, F, 0.01, 0.022, 0.013, s * 0.078, 0.09, -0.012, 8); // ears
  }
  blob(H, 0x8d8b82, 0.081, 0.052, 0.075, 0, 0.158, -0.024); // hair
  // sindoor and oil, rubbed over brow, crown and breast by fifty years of thumbs
  {
    const red = sindoor(),
      smear = (g, f) => {
        const p = g.attributes.position,
          c = g.attributes.color;
        for (let i = 0; i < p.count; i++) {
          const x = p.getX(i),
            y = p.getY(i),
            q = min(1, max(0, f(x, y, p.getZ(i)) + 0.22 * sin(x * 90 + seed) * sin(y * 70)));
          c.setXYZ(i, c.getX(i) * (1 - q) + red.r * 1.5 * q, c.getY(i) * (1 - q) + red.g * 1.5 * q, c.getZ(i) * (1 - q) + red.b * q);
        }
      };
    H.forEach((g) => smear(g, (x, y, z) => (z > 0 ? 1.15 - Math.hypot(x * 38, (y - 0.152) * (y < 0.15 ? 14 : 24)) : (y - 0.17) * 9)));
    S.forEach((g) => smear(g, (x, y, z) => (z > -0.02 ? 1.05 - Math.hypot(x * 9, (y - 0.5) * 6) : (y - 0.7) * 5)));
  }
  // a chunri over one shoulder, and its other half over the top of the stone
  C.push(tint(strip(0.1, 0.44 + r() * 0.1, (seed % 2 ? 1 : -1) * 0.105, 0.665, 0.052, (seed % 2 ? 1 : -1) * 0.2, 0.4).rotateX(-0.02), 0xffffff));
  {
    const g = new THREE.CylinderGeometry(0.2, 0.2, 0.13, 18, 1, true, -PI / 2, PI).rotateX(PI / 2);
    g.rotateZ(PI / 2).scale(1, 0.95, 1).translate(0, 0.7, -0.15);
    C.push(tint(g, 0xffffff));
  }
  mesh(S, 'stone', root);
  mesh(C, 'bib', root);
  mesh(H, 'stone', head);
  head.position.set(0, 0.7, -0.03);
  root.add(head);
  return { root, B: { head }, M };
}
/* a painted board on a post. It faces +z */
export function signBoard(lines, w = 0.9, h = 0.42, y = 1.1) {
  const t = new THREE.CanvasTexture(
    cv(512, (512 * h) / w, (x, W, H) => {
      const r = seeded(3);
      x.fillStyle = '#b9ad8c';
      x.fillRect(0, 0, W, H);
      x.fillStyle = '#5e140f';
      x.textAlign = 'center';
      x.textBaseline = 'middle';
      lines.forEach((s, i) => {
        x.font = `700 ${i ? 38 : 62}px "Tiro Devanagari Hindi","Noto Serif Devanagari","Noto Sans Devanagari","Kohinoor Devanagari","Nirmala UI",Mangal,serif`;
        x.fillText(s, W / 2, (H * (i + 0.9)) / (lines.length + 0.8), W * 0.92);
      });
      for (let i = 0; i < 1400; i++) {
        x.fillStyle = `rgba(${r() < 0.6 ? '52,40,24' : '210,200,170'},${r() * 0.22})`;
        x.beginPath();
        x.ellipse(r() * W, r() ** 1.6 * H, r() ** 5 * 22, r() ** 5 * 40, r() - 0.5, 0, 7);
        x.fill();
      }
    }),
  );
  t.colorSpace = 'srgb';
  const G = new THREE.Group(),
    wood = new THREE.MeshStandardMaterial({ color: 0x241a10, roughness: 0.9 }),
    b = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.035), [wood, wood, wood, wood, new THREE.MeshStandardMaterial({ map: t, roughness: 0.8 }), wood]),
    post = new THREE.Mesh(new THREE.BoxGeometry(0.07, y, 0.06), wood);
  b.position.y = y;
  b.rotation.z = 0.025;
  post.position.set(0, y / 2, -0.04);
  G.add(b, post);
  return G;
}
