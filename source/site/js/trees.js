// The forest of Kumaon: deodar, chir pine, banj oak under moss and ferns, buransh in flower, and what grows below them.
// Every tree is two instanced shapes (wood and leaves), so a few hundred of them cost little.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { stand, ring, solids } from './solid.js';
const { sin, cos, PI, floor, min, max, abs, atan2, hypot } = Math;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const seeded = (n) => () => (n = (n * 16807) % 2147483647) / 2147483647;
const tex = (w, h, f, rep) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  f(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = 'srgb';
  t.anisotropy = 4;
  if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
};

/* ---------- cloth: a red chunri with a gold edge, and mauli thread ---------- */
let CH = null,
  MA = null;
export const chunri = () =>
  (CH ||= new THREE.MeshStandardMaterial({
    side: 2,
    roughness: 0.62,
    alphaTest: 0.5,
    map: tex(128, 256, (x, w, h) => {
      const r = seeded(19);
      x.fillStyle = '#9c1218';
      x.fillRect(0, 0, w, h);
      for (let i = 0; i < 400; i++) {
        x.fillStyle = r() < 0.5 ? 'rgba(50,0,6,.16)' : 'rgba(230,60,40,.1)';
        x.fillRect(r() * w, r() * h, 1, 20 + r() * 60);
      }
      x.fillStyle = '#d9a63a';
      for (let j = 0; j < 9; j++)
        for (let i = 0; i < 4; i++) {
          x.beginPath();
          x.arc(26 + i * 25 + (j % 2) * 9, 18 + j * 25, 3.2, 0, 7);
          x.fill();
        }
      // gota: woven gold along both sides and the end
      const g = (X, Y, W, H) => {
        x.fillStyle = '#c08a24';
        x.fillRect(X, Y, W, H);
        x.fillStyle = '#f2d27a';
        for (let i = 0; i < (W > H ? W : H); i += 7)
          W > H ? x.fillRect(X + i, Y + 2, 3, H - 4) : x.fillRect(X + 2, Y + i, W - 4, 3);
      };
      g(0, 0, 13, h);
      g(w - 13, 0, 13, h);
      g(0, h - 20, w, 14);
      // the fringe
      for (let i = 0; i < w; i += 6) x.clearRect(i, h - 6, 3, 6);
    }),
  }));
export const mauli = () =>
  (MA ||= new THREE.MeshStandardMaterial({
    roughness: 0.95,
    map: tex(
      32,
      64,
      (x, w, h) => {
        for (let i = 0; i < h; i += 4) {
          x.fillStyle = ['#a3141a', '#8a0f14', '#c98f1e', '#a3141a'][(i / 4) % 4];
          x.fillRect(0, i, w, 4);
          x.fillStyle = 'rgba(0,0,0,.4)';
          x.fillRect(0, i, w, 1);
        }
      },
      1,
    ),
  }));
// a cloth tied at (x, y, z): gathered in the knot, wide and folded below
export function scarf(w, l, x, y, z, ry, k = 0) {
  const g = new THREE.PlaneGeometry(1, 1, 6, 7),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i),
      v = 0.5 - p.getY(i),
      q = w * (0.22 + 0.78 * min(1, v * 2.2) ** 0.7),
      f = sin(u * 13 + k) * 0.028 * min(1, v * 3) + sin(v * 5 + k) * 0.03 * v;
    p.setXYZ(i, u * q + sin(k) * 0.12 * v * v * l, -v * l * (1 - 0.13 * u * sin(k * 3)), f);
  }
  g.computeVertexNormals();
  return g.rotateY(ry).translate(x, y, z);
}

/* ---------- materials ---------- */
let M = null;
function mats(moss) {
  if (M) return M;
  let r = seeded(23);
  const L = (map, o) =>
    new THREE.MeshStandardMaterial({ map, alphaTest: 0.42, side: 2, roughness: 0.82, ...o });
  const leafShape = (x, X, Y, a, l, b, c, rib) => {
    x.save();
    x.translate(X, Y);
    x.rotate(a);
    x.fillStyle = c;
    x.beginPath();
    x.moveTo(0, 0);
    x.bezierCurveTo(l * 0.25, -b, l * 0.7, -b, l, 0);
    x.bezierCurveTo(l * 0.7, b, l * 0.25, b, 0, 0);
    x.fill();
    if (rib) {
      x.strokeStyle = rib;
      x.lineWidth = 1;
      x.beginPath();
      x.moveTo(0, 0);
      x.lineTo(l * 0.92, 0);
      x.stroke();
    }
    x.restore();
  };
  const twigs = (x, w, h, n, leaf) => {
    // one bough that divides, the tip to the right
    const go = (X, Y, a, l, d) => {
      const ex = X + cos(a) * l,
        ey = Y + sin(a) * l;
      x.strokeStyle = '#2e261b';
      x.lineWidth = 1.4 + d * 2;
      x.beginPath();
      x.moveTo(X, Y);
      x.quadraticCurveTo((X + ex) / 2 + (r() - 0.5) * 20, (Y + ey) / 2 + (r() - 0.5) * 20, ex, ey);
      x.stroke();
      if (d)
        for (let i = 1; i <= n; i++)
          go(
            X + ((ex - X) * i) / n,
            Y + ((ey - Y) * i) / n,
            a + (i % 2 ? 1 : -1) * (0.4 + r() * 0.5),
            l * (0.5 - (i / n) * 0.16),
            d - 1,
          );
      else leaf(X, Y, ex, ey, a);
    };
    go(0, h * 0.5, 0, w * 0.74, 2);
  };
  const oak = tex(384, 256, (x, w, h) =>
    twigs(x, w, h, 5, (X, Y, ex, ey, a) => {
      for (let i = 0; i < 7; i++) {
        const k = 0.15 + i / 7,
          pale = r() < 0.17; // the underside of a banj leaf is silver
        leafShape(
          x,
          X + (ex - X) * k,
          Y + (ey - Y) * k,
          a + (i % 2 ? 1 : -1) * (0.5 + r() * 0.6),
          15 + r() * 11,
          4 + r() * 2.6,
          pale ? '#7f8a78' : `hsl(${86 + r() * 26},${20 + r() * 14}%,${13 + r() * 13}%)`,
          'rgba(170,180,130,.3)',
        );
      }
    }),
  );
  const rhodo = tex(384, 256, (x, w, h) => {
    const at = [];
    twigs(x, w, h, 4, (X, Y, ex, ey, a) => {
      at.push([ex, ey]);
      for (let i = 0; i < 9; i++) {
        const q = (i / 9) * PI * 2 + r() * 0.3;
        leafShape(
          x,
          ex,
          ey,
          q,
          24 + r() * 13,
          5 + r() * 2,
          `hsl(${92 + r() * 24},${22 + r() * 10}%,${13 + r() * 11}%)`,
          'rgba(180,170,120,.4)',
        );
      }
    });
    at.forEach(([X, Y], i) => {
      if (i % 3) return;
      for (let k = 0; k < 15; k++) {
        x.fillStyle = `hsl(${352 + r() * 8},${68 + r() * 14}%,${24 + r() * 20}%)`;
        x.beginPath();
        x.ellipse(X + (r() - 0.5) * 24, Y + (r() - 0.5) * 22, 5 + r() * 2, 4 + r() * 2, r() * 3, 0, 7);
        x.fill();
      }
    });
  });
  const pine = tex(256, 256, (x, w, h) => {
    // long needles in a fountain
    for (let i = 0; i < 420; i++) {
      const a = (r() - 0.5) * 3.7,
        l = w * (0.55 + r() * 0.38),
        X = r() * 46;
      x.strokeStyle = `hsl(${78 + r() * 30},${20 + r() * 16}%,${13 + r() * 17}%)`;
      x.lineWidth = 1.5;
      x.beginPath();
      x.moveTo(X, h * 0.5);
      x.quadraticCurveTo(
        X + cos(a) * l * 0.6,
        h * 0.5 + sin(a) * l * 0.42,
        X + cos(a) * l * 0.86,
        h * 0.5 + sin(a) * l * 0.45 + l * 0.17,
      );
      x.stroke();
    }
  });
  const bough = tex(512, 256, (x, w, h) => {
    x.lineCap = 'round';
    const go = (X, Y, a, l, d) => {
      const ex = X + cos(a) * l,
        ey = Y + sin(a) * l;
      x.strokeStyle = '#2c2416';
      x.lineWidth = d * 1.7 + 0.8;
      x.beginPath();
      x.moveTo(X, Y);
      x.lineTo(ex, ey);
      x.stroke();
      for (let i = 0; i < l / 3; i++) {
        const k = (i * 3) / l,
          q = a + (i % 2 ? 1 : -1) * (0.7 + r() * 0.4),
          m = 7 + r() * 8;
        x.strokeStyle = `hsl(${100 + r() * 44},${15 + r() * 12}%,${13 + r() * 15}%)`;
        x.lineWidth = 2.3;
        x.beginPath();
        x.moveTo(X + (ex - X) * k, Y + (ey - Y) * k);
        x.lineTo(X + (ex - X) * k + cos(q) * m, Y + (ey - Y) * k + sin(q) * m);
        x.stroke();
      }
      if (d)
        for (let i = 1; i < 11; i++)
          go(
            X + ((ex - X) * i) / 11,
            Y + ((ey - Y) * i) / 11,
            a + (i % 2 ? 1 : -1) * (0.6 + r() * 0.35),
            l * (0.34 - (i / 11) * 0.17) * (0.8 + r() * 0.4),
            d - 1,
          );
    };
    go(4, h / 2, 0, w * 0.9, 2);
  });
  const fern = tex(256, 96, (x, w, h) => {
    x.strokeStyle = '#4a4a26';
    x.lineWidth = 2.5;
    x.beginPath();
    x.moveTo(0, h / 2);
    x.lineTo(w - 6, h / 2);
    x.stroke();
    for (let i = 0; i < 44; i++) {
      const k = i / 44,
        l = 45 * sin(min(1, k * 3 + 0.25) * PI * 0.5) * (1 - k) ** 0.75 + 3;
      for (const s of [-1, 1])
        leafShape(
          x,
          6 + k * (w - 12),
          h / 2,
          s * (1.25 - k * 0.3),
          l,
          3.1,
          `hsl(${76 + r() * 24},${26 + r() * 14}%,${18 + r() * 13}%)`,
        );
    }
  });
  // plates of pine bark, red-brown, black between them
  const bark = (base, plate, n, tall) =>
    tex(
      256,
      512,
      (x, w, h) => {
        x.fillStyle = base;
        x.fillRect(0, 0, w, h);
        for (let i = 0; i < n; i++) {
          const X = r() * w,
            Y = r() * h,
            a = 7 + r() * 17,
            b = a * tall * (0.7 + r()),
            c = plate();
          for (const dx of [-w, 0, w])
            for (const dy of [-h, 0, h]) {
              x.fillStyle = c;
              x.beginPath();
              for (let k = 0; k < 8; k++) {
                const q = (k / 8) * PI * 2,
                  z = 0.75 + 0.3 * abs(sin(k * 37.7 + i));
                x.lineTo(X + dx + cos(q) * a * z, Y + dy + sin(q) * b * z);
              }
              x.fill();
              x.strokeStyle = 'rgba(8,5,4,.55)';
              x.lineWidth = 2;
              x.stroke();
            }
        }
      },
      1,
    );
  const pb = bark('#150e0b', () => `hsl(${12 + r() * 14},${24 + r() * 18}%,${21 + r() * 17}%)`, 330, 1.7),
    gb = bark('#14120f', () => `hsl(${26 + r() * 40},${6 + r() * 9}%,${20 + r() * 17}%)`, 620, 3.2);
  const W = (map, o) =>
    new THREE.MeshStandardMaterial({
      map,
      bumpMap: map,
      bumpScale: 5,
      roughness: 0.93,
      vertexColors: true,
      ...o,
    });
  return (M = {
    oak: L(oak),
    rhodo: L(rhodo),
    pine: L(pine),
    bough: L(bough),
    fern: L(fern, { roughness: 0.7 }),
    pineW: W(pb),
    greyW: W(gb),
    mossW: W(gb, moss ? { map: moss.map, normalMap: moss.normalMap, bumpMap: null } : {}),
  });
}

/* ---------- shapes ---------- */
// a limb along points [x, y, z, radius]
function limb(P, n, col, knob = 0.1, U = 2) {
  const cu = new THREE.CatmullRomCurve3(P.map((q) => V(q[0], q[1], q[2]))),
    N = (P.length - 1) * 2,
    pos = [],
    uv = [],
    c = [],
    ix = [],
    L = cu.getLength();
  let nx = V(1, 0, 0.01);
  for (let i = 0; i <= N; i++) {
    const k = i / N,
      q = cu.getPoint(k),
      t = cu.getTangent(k),
      j = min(P.length - 2, floor(k * (P.length - 1))),
      f = k * (P.length - 1) - j,
      R = P[j][3] * (1 - f) + P[j + 1][3] * f,
      b = V().crossVectors(t, nx).normalize();
    nx = V().crossVectors(b, t).normalize();
    for (let s = 0; s <= n; s++) {
      const a = (s / n) * PI * 2,
        m = R * (1 + knob * sin(a * 3 + q.y * 2.3) + knob * 0.6 * sin(a * 5 - q.y * 5.1)),
        dx = nx.x * cos(a) + b.x * sin(a),
        dy = nx.y * cos(a) + b.y * sin(a),
        dz = nx.z * cos(a) + b.z * sin(a);
      pos.push(q.x + dx * m, q.y + dy * m, q.z + dz * m);
      uv.push((s / n) * max(1, Math.round(R * 6)), (k * L) / U);
      c.push(...col(q.y + dy * m, dy, a));
      if (i && s) {
        const e = i * (n + 1) + s;
        ix.push(e - n - 2, e - 1, e - n - 1, e - n - 1, e - 1, e);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  g.setIndex(ix);
  g.computeVertexNormals();
  return g;
}
// a flat spray of leaves that starts at its left edge and hangs a little
const spray = (w, h, sag, n = 3) => {
  const g = new THREE.PlaneGeometry(w, h, n, 1).rotateX(-PI / 2),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) + w / 2;
    p.setXYZ(i, x, -x * x * sag - abs(p.getZ(i)) * 0.25, p.getZ(i));
  }
  g.computeVertexNormals();
  return g;
};
const place = (g, x, y, z, ry, rz, rx, s) =>
  g
    .clone()
    .scale(s, s, s)
    .applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')))
    .translate(x, y, z);
const mossy = (y, up) => {
    const k = min(1, max(0, 0.45 + up * 0.9));
    return [0.62 + 0.1 * k, 0.6 + 0.4 * k, 0.5];
  },
  plain = (a) => (y) => {
    const k = 0.62 + 0.38 * min(1, max(0, y));
    return a.map((q) => q * k);
  };
const KIND = {
  // banj: short, thick, twisted; moss on every upper side, ferns sitting on the limbs
  oak(r) {
    const w = [],
      l = [],
      f = [],
      lean = r() * 6.3,
      bend = 0.35 + r() * 0.5,
      h = 2.1 + r() * 0.9,
      T = [];
    for (let i = 0; i <= 5; i++) {
      const k = i / 5;
      T.push([
        cos(lean + k * 3) * bend * k,
        -0.15 + h * k,
        sin(lean + k * 3) * bend * k,
        0.3 * (1 - 0.35 * k) + (i ? 0 : 0.16),
      ]);
    }
    w.push(limb(T, 9, mossy, 0.16, 1.5));
    const n = 5;
    for (let i = 0; i < n; i++) {
      const o = T[3 + (i % 3)],
        a = (i / n) * PI * 2 + r(),
        L = 1.5 + r() * 1.5,
        P = [[o[0], o[1], o[2], 0.15]];
      let x = o[0],
        y = o[1],
        z = o[2],
        q = a;
      for (let k = 1; k <= 4; k++) {
        q += (r() - 0.5) * 1.5;
        x += (cos(q) * L) / 4;
        z += (sin(q) * L) / 4;
        y += 0.12 + r() * 0.42 - (k === 2 ? 0.22 : 0);
        P.push([x, y, z, 0.14 - k * 0.028]);
        for (let j = 0; j < 4; j++)
          l.push(place(SP.oak, x, y, z, r() * 6.3, (r() - 0.3) * 0.9, (r() - 0.5) * 0.9, 0.85 + r() * 0.6));
        if (k < 4 && r() < 0.6)
          for (let j = 0; j < 4; j++)
            f.push(place(SP.fern, x, y + 0.07, z, j * 1.26 + r(), 0.75, 0, 0.4 + r() * 0.2));
      }
      w.push(limb(P, 6, mossy, 0.14, 1.2));
    }
    for (let j = 0; j < 16; j++)
      l.push(
        place(
          SP.oak,
          (r() - 0.5) * 3,
          h + 1 + r() * 1.6,
          (r() - 0.5) * 3,
          r() * 6.3,
          (r() - 0.4) * 0.8,
          (r() - 0.5) * 0.8,
          1.1 + r() * 0.5,
        ),
      );
    return [
      [w, 'mossW'],
      [l, 'oak'],
      [f, 'fern'],
    ];
  },
  // chir: a straight red mast, the needles far above
  pine(r) {
    const a = r() * 6.3,
      w = [
        limb(
          [
            [0, -0.15, 0, 0.36],
            [0.02, 0.5, 0, 0.25],
            [cos(a) * 0.12, 4, sin(a) * 0.12, 0.215],
            [cos(a) * 0.2, 8, sin(a) * 0.2, 0.17],
            [cos(a) * 0.1, 13, 0, 0.09],
          ],
          10,
          plain([1.25, 1.0, 0.86]),
          0.05,
          1.6,
        ),
      ],
      l = [];
    for (let i = 0; i < 9; i++) {
      const y = 3.6 + i * 0.95,
        q = i * 2.4 + r(),
        L = 1.9 - i * 0.12,
        ex = cos(q) * L,
        ez = sin(q) * L;
      w.push(
        limb(
          [
            [cos(a) * 0.12, y, sin(a) * 0.12, 0.05],
            [ex * 0.5, y + 0.08, ez * 0.5, 0.036],
            [ex, y + 0.5, ez, 0.018],
          ],
          4,
          plain([0.9, 0.75, 0.66]),
          0.05,
        ),
      );
      for (let j = 0; j < 6; j++) {
        const k = 0.5 + r() * 0.5;
        l.push(
          place(
            SP.pine,
            ex * k,
            y + 0.45 * k + r() * 0.2,
            ez * k,
            r() * 6.3,
            0.5 * r(),
            (r() - 0.5) * 2,
            0.8 + r() * 0.5,
          ),
        );
      }
    }
    // dead stubs low on the mast
    for (let i = 0; i < 5; i++) {
      const y = 1.1 + r() * 2.2,
        q = r() * 6.3;
      w.push(
        limb(
          [
            [0, y, 0, 0.03],
            [cos(q) * (0.3 + r() * 0.4), y + 0.1, sin(q) * (0.3 + r() * 0.4), 0.012],
          ],
          4,
          plain([0.7, 0.62, 0.58]),
          0,
        ),
      );
    }
    return [
      [w, 'pineW'],
      [l, 'pine'],
    ];
  },
  // deodar: grey, fluted, level boughs in tiers that hang at the tips
  deodar(r) {
    const w = [
        limb(
          [
            [0, -0.2, 0, 0.62],
            [0, 0.45, 0, 0.4],
            [0, 3, 0, 0.34],
            [0.03, 8, 0, 0.24],
            [0, 14, 0, 0.09],
          ],
          12,
          plain([1, 0.97, 0.9]),
          0.09,
          1.8,
        ),
      ],
      l = [];
    for (let i = 0; i < 40; i++) {
      const t = floor(i / 4),
        y = 2.5 + t * 0.95 + r() * 0.25;
      l.push(
        place(
          SP.bough,
          0,
          y,
          0,
          i * 1.62 + r() * 0.6,
          (r() - 0.35) * 0.22,
          (r() - 0.5) * 0.25,
          (1.3 - t * 0.07) * (0.8 + r() * 0.4),
        ),
      );
    }
    return [
      [w, 'greyW'],
      [l, 'bough'],
    ];
  },
  // a young deodar: boughs down to the ground
  young(r) {
    const h = 2.4 + r() * 1.4,
      w = [
        limb(
          [
            [0, -0.1, 0, 0.06],
            [0.03, h * 0.5, 0, 0.04],
            [0, h, 0, 0.008],
          ],
          5,
          plain([0.8, 0.72, 0.62]),
          0.05,
        ),
      ],
      l = [];
    for (let i = 0; i < 26; i++) {
      const k = i / 26;
      l.push(
        place(
          SP.bough,
          0,
          0.2 + k * (h - 0.35),
          0,
          i * 2.4 + r() * 0.4,
          0.12,
          (r() - 0.5) * 0.3,
          (1 - k * 0.8) * 0.5 * (0.8 + r() * 0.35),
        ),
      );
    }
    return [
      [w, 'greyW'],
      [l, 'bough'],
    ];
  },
  // buransh: several crooked red stems from one root, rosettes, blood-red flowers
  buransh(r) {
    const w = [],
      l = [];
    for (let s = 0; s < 3; s++) {
      let q = (s / 3) * 6.28 + r(),
        x = cos(q) * 0.08,
        z = sin(q) * 0.08,
        y = -0.1;
      const P = [[x, y, z, 0.13]];
      for (let k = 1; k <= 6; k++) {
        q += (r() - 0.5) * 1.8;
        x += cos(q) * 0.24;
        z += sin(q) * 0.24;
        y += 0.42 + r() * 0.2;
        P.push([x, y, z, 0.12 - k * 0.013]);
        if (k > 2)
          for (let j = 0; j < 4; j++)
            l.push(
              place(SP.rhodo, x, y, z, r() * 6.3, (r() - 0.2) * 0.9, (r() - 0.5) * 0.8, 0.6 + r() * 0.5),
            );
      }
      w.push(limb(P, 7, plain([1.08, 0.8, 0.7]), 0.13, 1.1));
    }
    return [
      [w, 'greyW'],
      [l, 'rhodo'],
    ];
  },
  bush(r) {
    const l = [];
    for (let i = 0; i < 15; i++) {
      const a = i * 2.4 + r();
      l.push(
        place(
          SP.oak,
          cos(a) * 0.1,
          0.05 + r() * 0.5,
          sin(a) * 0.1,
          a,
          0.25 + r() * 0.75,
          (r() - 0.5) * 1.2,
          0.55 + r() * 0.35,
        ),
      );
    }
    return [[l, 'oak']];
  },
  fern(r) {
    const l = [];
    for (let i = 0; i < 8; i++)
      l.push(
        place(SP.fern, 0, 0.02, 0, i * 0.7 + r() * 0.5, 0.7 + r() * 0.5, (r() - 0.5) * 0.4, 0.75 + r() * 0.5),
      );
    return [[l, 'fern']];
  },
};
let SP = null;
const SHAPE = {};
const VAR = { oak: 3, pine: 2, deodar: 2, young: 2, buransh: 2, bush: 2, fern: 2 };
export function treeParts(kind, v = 0, moss) {
  mats(moss);
  SP ||= {
    oak: spray(1.25, 0.95, 0.16, 2),
    rhodo: spray(1.15, 0.9, 0.12, 2),
    pine: spray(0.95, 0.85, 0.2, 2),
    bough: spray(2.7, 1.35, 0.13, 2),
    fern: spray(0.62, 0.24, 1.15, 3),
  };
  return (SHAPE[kind + v] ||= KIND[kind](seeded(101 + v * 77 + kind.length * 13 + kind.charCodeAt(1)))
    .filter((q) => q[0].length)
    .map(([L, m]) => ({ g: mergeGeometries(L), m: M[m], n: m })));
}
/* plants [{k, x, z, s, y?, a?}], cut into blocks by key(p); X is added to x. Every trunk is solid, as thick as it is */
export function grove(parent, L, { X = 0, key, moss, bright = 1, seed = 9 }) {
  const r = seeded(seed),
    B = {},
    o = new THREE.Object3D(),
    c = new THREE.Color();
  for (const p of L) {
    const v = floor(r() * VAR[p.k]);
    (B[p.k + '|' + v + '|' + key(p)] ||= []).push(p);
  }
  for (const id in B) {
    const [k, v] = id.split('|'),
      Q = B[id],
      sh = Q.map((p) => [p.a ?? r() * 6.3, 0.85 + r() * 0.3, (r() - 0.5) * 0.07, r()]);
    treeParts(k, +v, moss).forEach(({ g, m, n }) => {
      const I = new THREE.InstancedMesh(g, m, Q.length);
      Q.forEach((p, i) => {
        const [a, h, t, q] = sh[i];
        o.position.set(X + p.x, p.y || 0, p.z);
        o.rotation.set(t, a, t);
        o.scale.set(p.s, p.s * h, p.s);
        o.updateMatrix();
        I.setMatrixAt(i, o.matrix);
        I.setColorAt(i, c.setScalar((0.78 + q * 0.4) * bright));
      });
      I.receiveShadow = true;
      if (!n.endsWith('W')) I.layers.set(1); // leaves are not worth a reflection
      I.computeBoundingSphere();
      parent.add(I);
      if (n.endsWith('W')) stand(I, { wood: 1, min: 0.05, k: 1.06 });
      else if (k === 'bush') for (const p of Q) solids.push(ring(X + p.x, p.z, 0.16 * p.s));
    });
  }
}
/* where the forest closes: mossy boulders shoulder to shoulder along lines [[x, z], ...], ferns and seedlings between them.
   L gets the plants (for grove). The stones are solid */
export function bank(parent, lines, L, { X = 0, mat, seed = 5, size = 1, ferns = 1, of }) {
  const r = seeded(seed),
    B = {},
    o = new THREE.Object3D(),
    G = [1, 2, 3].map((e) => {
      let g = new THREE.IcosahedronGeometry(1, 2);
      g.deleteAttribute('uv');
      g.deleteAttribute('normal');
      g = mergeVertices(g);
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)],
          k =
            1 +
            0.15 * sin(x * 3 + e * 4) * sin(y * 4 + e) +
            0.08 * sin(z * 7 + e * 2) +
            0.05 * sin(x * 11 - z * 9);
        // worn flat on top, wide at the foot
        p.setXYZ(i, x * k, min(0.72, y * k), z * k);
      }
      g.computeVertexNormals();
      g = g.toNonIndexed();
      // the moss lies on every side as it would on a block: from above, from the front, from the side
      const q = g.attributes.position,
        n = g.attributes.normal,
        u = new Float32Array(q.count * 2);
      for (let i = 0; i < q.count; i += 3) {
        const [a, b, c] = ['getX', 'getY', 'getZ'].map((f) => abs(n[f](i) + n[f](i + 1) + n[f](i + 2)));
        for (let j = i; j < i + 3; j++) {
          u[j * 2] = (a > b && a > c ? q.getZ(j) : q.getX(j)) * 0.55 + e * 0.3;
          u[j * 2 + 1] = (b >= a && b >= c ? q.getZ(j) : q.getY(j)) * 0.55 + e * 0.2;
        }
      }
      g.setAttribute('uv', new THREE.BufferAttribute(u, 2));
      return g;
    });
  for (const l of lines) {
    const P = [...l, l.at(-1).map((q) => q + 0.01)]; // a stone right on the end
    let left = 0,
      n = 0;
    for (let i = 1; i < P.length; i++) {
      const [ax, az] = P[i - 1],
        [bx, bz] = P[i],
        l = hypot(bx - ax, bz - az);
      let t = i === P.length - 1 ? 0 : left;
      for (; t < l; n++) {
        const s = (0.34 + r() * 0.24) * size,
          w = (r() - 0.5) * 0.22,
          x = ax + ((bx - ax) * t) / l - ((bz - az) / l) * w,
          z = az + ((bz - az) * t) / l + ((bx - ax) / l) * w;
        t += s * 1.5;
        (B[floor(z / 13) + '|' + floor(x / 13) + '|' + (n % 3)] ||= []).push([x, z, s, 0.75 + r() * 0.75]);
        if (r() < 0.75 * ferns)
          L.push({
            k: 'fern',
            x: x + (r() - 0.5) * 0.7,
            z: z + (r() - 0.5) * 0.7,
            y: 0.02,
            s: 0.7 + r() * 0.6,
          });
        if (r() < 0.16 * ferns)
          L.push({
            k: r() < 0.6 ? 'bush' : 'young',
            x: x + (r() - 0.5) * 0.3,
            z,
            y: 0.1,
            s: 0.6 + r() * 0.5,
          });
      }
      left = t - l;
    }
  }
  for (const k in B) {
    const I = new THREE.InstancedMesh(G[+k.split('|')[2]], mat, B[k].length);
    B[k].forEach(([x, z, s, h], i) => {
      o.position.set(X + x, s * h * 0.25, z);
      o.rotation.set((r() - 0.5) * 0.3, r() * 6.3, (r() - 0.5) * 0.3);
      o.scale.set(s * 1.12, s * h, s);
      o.updateMatrix();
      I.setMatrixAt(i, o.matrix);
    });
    I.castShadow = false;
    I.receiveShadow = true;
    I.computeBoundingSphere();
    parent.add(I);
    stand(I, { wood: 1, k: 1.1, of });
  }
}

/* ---------- a tree of wishes: an old banj, thread round its waist, chunris and small bells on every limb ---------- */
export function wishTree(moss, brass, s = 1.25, v = 1) {
  const G = new THREE.Group(),
    r = seeded(61 + v),
    P = treeParts('oak', v, moss);
  for (const { n, g, m } of P) {
    const o = new THREE.Mesh(g, m);
    o.castShadow = o.receiveShadow = true;
    if (n && !n.endsWith('W')) o.layers.set(1); // the puddles show the wood, not every leaf
    G.add(o);
  }
  // where the trunk really is at a height: read it from the shape
  const p = P[0].g.attributes.position,
    ring = (y) => {
      let x = 0,
        z = 0,
        n = 0,
        R = 0;
      const S = [];
      for (let i = 0; i < 11 * 10; i++) if (abs(p.getY(i) - y) < 0.2) S.push([p.getX(i), p.getZ(i)]);
      for (const q of S) ((x += q[0]), (z += q[1]), n++);
      x /= n || 1;
      z /= n || 1;
      for (const q of S) R += hypot(q[0] - x, q[1] - z) / n;
      return [x, z, R || 0.3];
    },
    th = [];
  for (let i = 0; i < 9; i++) {
    const y = 0.62 + i * 0.062 + r() * 0.03,
      [x, z, R] = ring(y);
    th.push(
      new THREE.TorusGeometry(R * 1.1, 0.019 + r() * 0.012, 5, 26)
        .rotateX(PI / 2 + (r() - 0.5) * 0.16)
        .translate(x, y, z),
    );
  }
  G.add(new THREE.Mesh(mergeGeometries(th), mauli()));
  const C = [],
    b = [],
    lim = [];
  for (let i = 110; i < p.count; i += 5) if (p.getY(i) > 1.25 && p.getY(i) < 3.1) lim.push(i);
  for (let i = 0; i < 26; i++) {
    const q = lim[floor(r() * lim.length)],
      y = p.getY(q);
    C.push(scarf(0.13 + r() * 0.12, 0.4 + r() * 0.65, p.getX(q), y, p.getZ(q), r() * 6.3, r() * 9));
    if (i % 2)
      b.push(
        new THREE.LatheGeometry(
          [
            [0, 1.1],
            [0.35, 1],
            [0.45, 0.4],
            [0.8, 0],
          ].map((e) => new THREE.Vector2(e[0] * 0.05, e[1] * 0.06)),
          8,
        ).translate(p.getX(q) + 0.05, y - 0.16, p.getZ(q)),
      );
  }
  for (let i = 0; i < 5; i++) {
    const [x, z, R] = ring(1.0),
      a = i * 1.26;
    C.push(scarf(0.17, 0.5 + r() * 0.3, x + sin(a) * R * 1.12, 1.12, z + cos(a) * R * 1.12, a, i * 2));
  }
  G.add(new THREE.Mesh(mergeGeometries(C), chunri()), new THREE.Mesh(mergeGeometries(b), brass));
  G.scale.setScalar(s);
  return G;
}

/* ---------- sindoor: orange-red paste and oil, smeared by many hands ---------- */
export const sindoor = () => new THREE.Color(0x9c2408);

/* ---------- a hill shrine as high as a man's chest: a dark little cell under a tower of stone courses. Empty, but for
   one smeared stone and a lamp. It looks to +z ---------- */
export function shrine(rock, brass, flame) {
  const G = new THREE.Group(),
    r = seeded(83),
    S = [],
    b = (w, h, d, x, y, z, ry = 0) => {
      const g = new THREE.BoxGeometry(w, h, d, 2, 1, 2),
        p = g.attributes.position,
        u = g.attributes.uv,
        o = r() * 5;
      for (let i = 0; i < p.count; i++) {
        p.setX(i, p.getX(i) * (1 - 0.05 * r()));
        p.setZ(i, p.getZ(i) * (1 - 0.05 * r()));
        u.setXY(i, u.getX(i) * w * 0.7 + o, u.getY(i) * max(h, 0.12) * 0.7 + o);
      }
      g.computeVertexNormals();
      S.push(g.rotateY(ry).translate(x, y, z));
    };
  b(1.5, 0.16, 1.5, 0, 0.08, 0);
  b(1.24, 0.14, 1.24, 0, 0.23, 0);
  // the cell: back, sides, lintel
  b(0.92, 0.62, 0.14, 0, 0.61, -0.36);
  for (const s of [-1, 1]) {
    b(0.2, 0.62, 0.86, s * 0.36, 0.61, 0);
    b(0.1, 0.66, 0.1, s * 0.27, 0.6, 0.45);
  }
  b(1.04, 0.12, 1.0, 0, 0.96, 0.02);
  b(0.62, 0.14, 0.16, 0, 0.9, 0.46);
  // the tower: courses that lean inwards, a rib on every side
  let y = 1.02;
  for (let i = 0; i < 9; i++) {
    const k = i / 9,
      w = 0.9 * cos(k * 1.12) ** 0.8,
      h = 0.125 - k * 0.03;
    b(w, h - 0.012, w, 0, y + h / 2, 0, (r() - 0.5) * 0.03);
    b(w * 0.42, h - 0.02, w + 0.09, 0, y + h / 2, 0);
    b(w + 0.09, h - 0.02, w * 0.42, 0, y + h / 2, 0);
    y += h;
  }
  // the ribbed stone disc on the top
  const disc = new THREE.CylinderGeometry(0.21, 0.21, 0.12, 40, 2),
    p = disc.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const a = atan2(p.getZ(i), p.getX(i)),
      q = (1 + 0.07 * cos(a * 14)) * (abs(p.getY(i)) < 0.02 ? 1.15 : 0.94);
    p.setX(i, p.getX(i) * q);
    p.setZ(i, p.getZ(i) * q);
  }
  disc.computeVertexNormals();
  S.push(disc.translate(0, y + 0.08, 0));
  const st = new THREE.Mesh(mergeGeometries(S.map((g) => g.toNonIndexed())), rock);
  st.castShadow = st.receiveShadow = true;
  const pot = new THREE.Mesh(
    new THREE.LatheGeometry(
      [
        [0, 0],
        [0.06, 0.02],
        [0.085, 0.07],
        [0.05, 0.12],
        [0.03, 0.15],
        [0.05, 0.165],
        [0.012, 0.21],
        [0, 0.26],
      ].map((q) => new THREE.Vector2(...q)),
      14,
    ),
    brass,
  );
  pot.position.y = y + 0.13;
  // inside: dark, and a stone under sindoor
  const dark = new THREE.Mesh(
    new THREE.BoxGeometry(0.52, 0.6, 0.02),
    new THREE.MeshStandardMaterial({ color: 0x060505 }),
  );
  dark.position.set(0, 0.6, -0.27);
  const lump = new THREE.SphereGeometry(0.13, 16, 12),
    q = lump.attributes.position;
  for (let i = 0; i < q.count; i++)
    q.setXYZ(i, q.getX(i) * (1 + 0.15 * sin(q.getY(i) * 30)), q.getY(i) * 1.35, q.getZ(i) * 0.8);
  lump.computeVertexNormals();
  const idol = new THREE.Mesh(
    lump,
    new THREE.MeshStandardMaterial({ map: rock.map, color: 0xff4a18, roughness: 0.5 }),
  );
  idol.position.set(0, 0.43, 0.02);
  const C = [];
  for (const s of [-1, 1])
    for (let i = 0; i < 3; i++)
      C.push(
        scarf(
          0.12 + r() * 0.06,
          0.32 + r() * 0.3,
          s * (0.32 + i * 0.09),
          0.93,
          0.53 + i * 0.006,
          (r() - 0.5) * 0.3,
          i * 3 + s,
        ),
      );
  C.push(scarf(0.2, 0.42, 0, 0.56, 0.14, 0, 2));
  const B = [];
  for (let i = 0; i < 7; i++)
    B.push(
      new THREE.LatheGeometry(
        [
          [0, 1.1],
          [0.35, 1],
          [0.45, 0.4],
          [0.8, 0],
        ].map((e) => new THREE.Vector2(e[0] * 0.05, e[1] * 0.065)),
        9,
      ).translate(-0.21 + i * 0.07, 0.74 - (i % 2) * 0.04, 0.5),
    );
  G.add(
    st,
    pot,
    dark,
    idol,
    new THREE.Mesh(mergeGeometries(C), chunri()),
    new THREE.Mesh(mergeGeometries(B), brass),
  );
  if (flame) {
    const f = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 8).scale(1, 2, 1), flame);
    f.position.set(0.16, 0.36, 0.24);
    G.add(f);
  }
  return G;
}
