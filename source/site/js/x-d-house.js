// Traces of the people and the dog who lived on the ground floor. Nothing here is solid and nothing is announced.
// When the current fails (st.power false) a few of them have changed, and nobody saw it happen.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Bench, mats } from './containers.js';
import { paper } from './textures.js';
const { sin, cos, PI, hypot, abs, min, max, random, exp, atan2 } = Math,
  std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.95, ...o });

// eight drawings side by side, all white; each place gives its own colour
const atlas = () =>
  paper(
    (c, W) => {
      const S = W / 4;
      c.lineCap = 'round';
      const cell = (i, f) => {
          c.save();
          c.translate(((i % 4) + 0.5) * S, ((i >> 2) + 0.5) * S);
          c.beginPath();
          c.rect(-S / 2 + 2, -S / 2 + 2, S - 4, S - 4);
          c.clip();
          c.fillStyle = c.strokeStyle = '#fff';
          f();
          c.restore();
        },
        dot = (x, y, r, a = 1, b = r) => {
          c.globalAlpha = a;
          c.beginPath();
          c.ellipse(x, y, r, b, 0, 0, 7);
          c.fill();
        },
        path = (w, a, ...p) => {
          c.lineWidth = w;
          c.globalAlpha = a;
          c.beginPath();
          c.moveTo(p[0], p[1]);
          p.length > 4 ? c.quadraticCurveTo(...p.slice(2)) : c.lineTo(p[2], p[3]);
          c.stroke();
        },
        wear = (n, r) => {
          c.globalCompositeOperation = 'destination-out';
          for (let i = 0; i < n; i++) dot((random() - 0.5) * S, (random() - 0.5) * S, random() * r, random() * 0.6);
        },
        rangoli = () => {
          for (let i = 0; i < 8; i++) {
            c.rotate(PI / 4);
            path(3, 0.95, 0, -26, 46, -70, 0, -108);
            path(3, 0.95, 0, -26, -46, -70, 0, -108);
            path(2.4, 0.8, -40, -96, 0, -128, 40, -96);
            dot(0, -72, 6);
            dot(46, -104, 4);
          }
          wear(150, 15);
        };
      cell(0, rangoli);
      cell(1, () => {
        rangoli(); // two heels were dragged through it
        for (const x of [-22, 26]) path(24, 0.95, x - 14, -130, x + 12, 0, x, 130);
        c.globalCompositeOperation = 'source-over';
        for (const x of [-22, 26]) for (const q of [-13, 13]) path(3, 0.55, x + q - 14, -120, x + q + 12, 0, x + q, 125);
      });
      cell(2, () => {
        const g = c.createRadialGradient(0, 0, 8, 0, 0, S / 2);
        g.addColorStop(0, 'rgba(255,255,255,.8)');
        g.addColorStop(1, 'rgba(255,255,255,0)');
        c.fillStyle = g;
        c.fillRect(-S / 2, -S / 2, S, S);
      });
      cell(3, () => {
        for (let k = 0; k < 3; k++)
          for (let i = 0; i < 4; i++) {
            const x = -84 + k * 44 + i * 17;
            path(5 - i * 0.5, 0.95, x, -100 + k * 22 + i * 7, x + 12, 0, x + 6 + k * 6, 84 - k * 16 - i * 9);
          }
      });
      cell(4, () => {
        dot(0, 34, 50, 1, 40);
        for (const [x, y] of [[-68, -14], [-26, -62], [26, -62], [68, -14]]) dot(x, y, 22, 1, 31); // prettier-ignore
      });
      cell(5, () => {
        dot(0, 46, 43, 0.95, 48);
        for (const [x, y, l] of [[-34, 8, 68], [-12, 0, 96], [12, 0, 90], [34, 10, 66]]) path(19, 0.95, x, y, x * 1.45, y - l); // prettier-ignore
        path(20, 0.95, 32, 50, 82, 10);
        wear(90, 10);
      });
      cell(6, () => {
        for (let i = 0; i < 900; i++) dot((random() - random()) * 118, (random() - random()) * 55, 1 + random() * 3, 0.35);
        for (let i = 0; i < 60; i++) {
          const x = (random() - random()) * 90,
            y = (random() - random()) * 36;
          path(1, 0.7, x, y, x + 30, y + random() * 30 - 15, x + random() * 40, y + 12);
        }
      });
      cell(7, () => {
        path(9, 0.95, -112, 2, 0, -5, 112, 3);
        wear(120, 5);
      });
    },
    1024,
    512,
  );

export function makeTraces({ st, D, house, X }) {
  const root = new THREE.Group(),
    before = new THREE.Group(),
    after = new THREE.Group(),
    ink = std(0xffffff, { map: atlas(), vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 }); // prettier-ignore
  root.add(before, after);
  house.root.add(root);
  let L = [];
  // face: undefined = floor, 0 = a wall that looks south (+z), PI = one that looks north
  const mark = (i, color, x, y, z, w, h = w, turn = 0, face) => {
      const g = new THREE.PlaneGeometry(w, h).toNonIndexed(),
        u = g.attributes.uv,
        k = new THREE.Color(color);
      for (let n = 0; n < 6; n++) u.setXY(n, ((i % 4) + u.getX(n)) / 4, (1 - (i >> 2) + u.getY(n)) / 2);
      g.setAttribute('color', new THREE.Float32BufferAttribute([...Array(6)].flatMap(() => k.toArray()), 3));
      g.rotateZ(turn);
      face === undefined ? g.rotateX(-PI / 2) : g.rotateY(face);
      L.push(g.translate(x, y, z));
    },
    marks = (to) => {
      const o = new THREE.Mesh(mergeGeometries(L), ink);
      o.receiveShadow = true;
      to.add(o);
      L = [];
    },
    // the prints of a dog, from a to b
    trail = (color, a, b, y = 0.007) => {
      const n = (hypot(b[0] - a[0], b[1] - a[1]) / 0.17) | 0,
        t = atan2(b[0] - a[0], b[1] - a[1]);
      for (let i = 0; i <= n; i++) {
        const s = i % 2 ? 0.045 : -0.045,
          k = i / n;
        mark(4, color, a[0] + (b[0] - a[0]) * k + cos(t) * s, y, a[1] + (b[1] - a[1]) * k - sin(t) * s, 0.052, 0.058, t + PI);
      }
    },
    N = -0.957, // the two long walls of the hallway
    S = 0.657,
    chalk = 0xe6dfcc,
    coal = 0x050404,
    geru = 0xa8481c;

  for (const [x, z] of [[-2.2, -1], [1, -1], [5, -1], [-2, 0.7], [4.4, 0.7]]) mark(2, 0xb59a78, x, 0.005, z, 1.1, 0.62); // prettier-ignore
  for (const [x, z, w] of [[-3.6, -0.84, 0.9], [2, 0.56, 1.1], [3.9, -0.84, 0.8], [6.7, 0.5, 0.7], [-4, 0.56, 0.9], [0.3, 0.57, 0.7]]) mark(6, 0x8d8779, x, 0.006, z, w, 0.3, random() * 0.2); // prettier-ignore
  // she waited at these two doors
  mark(3, chalk, -5.45, 0.3, S, 0.4, 0.42, 0, PI);
  mark(3, 0x1a100a, -5.44, 0.3, S + 0.001, 0.4, 0.42, 0, PI);
  mark(3, chalk, -3.05, 0.28, N, 0.34, 0.38, 0.1, 0);
  // dried into the mud of the shelf room when it was last wet, long ago
  trail(0x1d130c, [0.75, -1.3], [-0.2, -2.5]);
  trail(0x1d130c, [-0.2, -2.5], [-0.3, -3.7]);
  // two children were measured here. One of them stops. And the dog had a line of her own
  for (const y of [0.78, 0.86, 0.93, 1, 1.06, 1.11, 1.17, 1.22, 1.29, 1.36]) mark(7, chalk, -0.58, y, S, 0.17, 0.09, random() * 0.08, PI);
  for (const y of [0.62, 0.71, 0.8]) mark(7, chalk, -0.83, y, S, 0.17, 0.09, random() * 0.08, PI);
  mark(7, chalk, -0.7, 0.42, S, 0.3, 0.09, 0, PI);
  mark(4, chalk, -0.7, 0.48, S, 0.075, 0.075, 0, PI);
  // hands in red earth beside the kitchen, big ones and a small one
  mark(5, geru, 3.98, 1.02, N, 0.2, 0.22, 0.1, 0);
  mark(5, geru, 3.8, 0.98, N, 0.2, 0.22, -0.12, 0);
  mark(5, geru, 3.92, 0.6, N, 0.12, 0.13, 0.05, 0);
  marks(root);
  mark(0, 0xd8cbb2, 1, 0.007, -0.5, 0.72);
  mark(0, 0xb8a78c, -5.3, 0.007, -0.15, 0.62);
  marks(before);
  mark(1, 0xd8cbb2, 1, 0.007, -0.5, 0.72);
  mark(1, 0xb8a78c, -5.3, 0.007, -0.15, 0.62, 0.62, PI / 2);
  // someone much too tall has been measured, too. And the dog's line is struck out
  mark(7, coal, -0.7, 2.02, S, 0.55, 0.2, 0.03, PI);
  mark(7, coal, -0.7, 0.44, S, 0.34, 0.2, 0.5, PI);
  mark(5, coal, 4.06, 0.42, N, 0.2, 0.4, PI - 0.15, 0); // a hand that reached down from above
  // the other dog has gone from the shelf room to Hana's door, and there she stands
  trail(chalk, [0.7, -0.72], [-1.45, -0.62]);
  trail(chalk, [-1.45, -0.62], [-2.1, -0.8]);
  marks(after);

  /* slippers */
  const b = new Bench(),
    hide = std(0x55321d),
    worn = std(0x2a1a12),
    outline = new THREE.Shape();
  outline.moveTo(-0.028, -0.115);
  outline.bezierCurveTo(-0.03, -0.145, 0.03, -0.145, 0.029, -0.11);
  outline.bezierCurveTo(0.026, -0.02, 0.046, 0.03, 0.043, 0.075);
  outline.bezierCurveTo(0.04, 0.135, -0.04, 0.14, -0.044, 0.07);
  outline.bezierCurveTo(-0.044, 0.02, -0.026, -0.02, -0.028, -0.115);
  const slipper = (x, z, a, s = 1, m = hide) => {
      const place = (g, k) => b.add(g.scale(s, s, s), k, x, 0.004, z, 0, a, 0);
      place(new THREE.ExtrudeGeometry(outline, { depth: 0.014, bevelEnabled: false, curveSegments: 8 }).rotateX(PI / 2).translate(0, 0.014, 0), m); // prettier-ignore
      for (const q of [-1, 1])
        place(
          new THREE.TubeGeometry(
            new THREE.QuadraticBezierCurve3(
              new THREE.Vector3(0, 0.014, 0.085),
              new THREE.Vector3(q * 0.022, 0.058, 0.035),
              new THREE.Vector3(q * 0.041, 0.012, -0.005),
            ),
            9,
            0.0055,
            6,
          ),
          mats.thread,
        );
    },
    pair = (x, z, a, s, m, gap = 0.055) => {
      for (const q of [-1, 1]) slipper(x + cos(a) * q * gap, z - sin(a) * q * gap, a + q * 0.05, s, m);
    };
  slipper(4.2, 2.9, 0.1);
  slipper(4.35, 2.88, -0.15);
  slipper(5.3, 1.6, 0.9);
  pair(6.34, 2.9, -PI / 2, 0.7, worn); // a child's
  b.done(root);
  pair(0.12, -0.78, PI, 0.92, worn, 0.06); // hers, left outside the room of the dead
  b.done(before);
  pair(-1.38, -0.82, 0, 0.92, worn, 0.05); // now they stand beside Hana's door, with the back to the wall
  b.done(after);

  /* red thread round the door posts. After the cut every one of them leans towards Hana's room */
  const threads = [[-1.545, -0.888], [0.345, -0.888], [4.345, -0.888], [-1.095, 0.588], [3.545, 0.588]].map(([x, z], i) => { // prettier-ignore
    const q = z < 0 ? 1 : -1;
    for (let k = 0; k < 4; k++) b.box(mats.thread, 0.118, 0.006, 0.012, x, 0.6 + k * 0.009, z - q * 0.004, { rz: (k - 1.5) * 0.03 });
    b.done(root);
    for (const s of [-1, 1])
      b.tube(mats.thread, [[0, 0, 0], [s * 0.012, -0.08, q * 0.008], [s * 0.004, -0.17, q * 0.004], [s * 0.02, -0.24 - s * 0.03, q * 0.01]], 0.0028, 12, 5); // prettier-ignore
    b.add(new THREE.SphereGeometry(0.009, 8, 6), mats.thread, 0, 0, q * 0.004);
    const g = b.done();
    g.position.set(x, 0.6, z + q * 0.004);
    root.add(g);
    return { g, x, z, q, i, a: 0, v: 0 };
  });

  /* her towel on a peg. In the dark it breathes */
  const tw = new THREE.PlaneGeometry(0.34, 0.62, 12, 14),
    T0 = tw.attributes.position.array.slice(),
    towel = new THREE.Mesh(tw, new THREE.MeshStandardMaterial({ color: 0xb9a98c, roughness: 1, side: 2, map: mats.cloth(1).map })); // prettier-ignore
  towel.castShadow = towel.receiveShadow = true;
  towel.rotation.y = PI;
  towel.position.set(3.12, 0.74, 0.63);
  root.add(towel);
  b.cyl(mats.woodDark, 0.012, 0.016, 0.09, 3.12, 1.05, 0.62, { rx: PI / 2 - 0.2, s: 10 });
  b.done(root);

  /* the house lizard, on the wall across from the shelf room */
  const skin = std(0xa8916c, { roughness: 0.6 }),
    tailG = () => new THREE.ConeGeometry(0.0085, 0.085, 8, 6).translate(0, 0.0425, 0),
    liz = new THREE.Group(),
    tail = new THREE.Mesh(tailG().rotateZ(PI), skin),
    lost = new THREE.Mesh(tailG().rotateX(PI / 2), skin); // all that is left of it later
  b.add(new THREE.SphereGeometry(1, 14, 10).scale(0.014, 0.036, 0.009), skin, 0, 0, 0.01);
  b.add(new THREE.SphereGeometry(1, 12, 10).scale(0.011, 0.018, 0.0085), skin, 0, 0.044, 0.011);
  for (const s of [-1, 1]) {
    b.add(new THREE.SphereGeometry(0.0035, 8, 6), mats.dark, s * 0.009, 0.05, 0.016);
    for (const y of [0.022, -0.024]) b.tube(skin, [[s * 0.008, y, 0.009], [s * 0.028, y + 0.006, 0.012], [s * 0.034, y + (y > 0 ? 0.022 : -0.016), 0.002]], 0.0032, 6, 5); // prettier-ignore
  }
  b.done(liz);
  tail.position.set(0, -0.03, 0.009);
  liz.add(tail);
  liz.scale.setScalar(1.25);
  liz.position.set(1.8, 0.6, S);
  before.add(liz);
  lost.position.set(1.75, 0.01, 0.2);
  lost.scale.setScalar(1.25);
  after.add(lost);
  const z = { x: 1.8, y: 0.6, a: 0, wait: 2, run: 0 };

  /* marigold petals from her garland: they scatter before his paws */
  const P = [...Array(54)].map(() => ({ vx: 0, vz: 0, y: 0, r: random() * 7, s: 0.7 + random() * 0.7 })),
    petals = new THREE.InstancedMesh(new THREE.CircleGeometry(0.014, 6).scale(0.6, 1, 1).rotateX(-PI / 2 + 0.2), std(0xb8640f, { side: 2 }), P.length), // prettier-ignore
    o = new THREE.Object3D();
  petals.frustumCulled = false;
  petals.receiveShadow = true;
  root.add(petals);
  const pose = (p, i) => {
    o.position.set(p.x, 0.009 + p.y, p.z);
    o.rotation.set(p.y * 9, p.r, p.y * 5);
    o.scale.setScalar(p.s);
    o.updateMatrix();
    petals.setMatrixAt(i, o.matrix);
    petals.instanceMatrix.needsUpdate = true;
  };
  const change = (dark) => {
    before.visible = !dark;
    after.visible = dark;
    P.forEach((p, i) => {
      p.vx = p.vz = p.y = 0;
      if (dark) {
        // somebody has laid them in a line, from her photo's door to the stairs
        p.x = 1.5 + i * 0.095;
        p.z = 0.32 + sin(i * 0.4) * 0.03;
        p.r = -PI / 2;
      } else {
        p.x = 1 + (random() + random() - 1) * (i % 3 ? 0.8 : 4);
        p.z = i % 5 ? -0.8 + random() * random() * 1.3 : -1.6 - random() * 1.6;
      }
      pose(p, i);
    });
  };
  let dark, t = 0; // prettier-ignore
  return (dt) => {
    if (dark !== !st.power) change((dark = !st.power));
    if (X.worldName() !== 'house' || dt <= 0) return;
    t += dt;
    const quick = min(2, D.v || 0);
    for (const q of threads) {
      const d = hypot(q.x - D.x, q.z - D.z),
        lean = dark && q.i ? (q.x > -2.2 ? -1 : 1) * 0.42 : 0;
      q.v += ((lean - q.a) * 38 - q.v * 2.2) * dt + (d < 0.8 ? quick * sin(D.a) * dt * 5 : 0);
      q.a += q.v * dt;
      q.g.rotation.z = q.a + (dark ? (q.i ? sin(t * 23 + q.i) * 0.012 : 0) : sin(t * 1.1 + q.i * 2) * 0.035);
    }
    if (hypot(3.12 - D.x, 0.6 - D.z) < 6) {
      const p = tw.attributes.position,
        near = exp(-((3.12 - D.x) ** 2 + (0.5 - D.z) ** 2) * 2) * quick,
        br = dark ? max(0, sin(t * 1.25)) ** 0.7 : 0;
      for (let i = 0; i < p.count; i++) {
        const x = T0[i * 3],
          y = T0[i * 3 + 1],
          k = max(0, 0.31 - y) / 0.62;
        p.setX(i, x * (0.35 + 0.65 * min(1, k * 2.2) ** 0.6));
        p.setZ(i, 0.03 + 0.014 * sin(x * 48 + k) * (1.2 - k * 0.5) + k * k * (0.012 * sin(t * 1.3 + x * 5) + 0.05 * near * (1 + sin(t * 11 + k * 5))) + br * 0.055 * exp(-((x / 0.11) ** 2) - ((k - 0.55) / 0.24) ** 2)); // prettier-ignore
      }
      p.needsUpdate = true;
      tw.computeVertexNormals();
    }
    if (dark) {
      const k = max(0, sin(t * 0.9) - 0.35) * 1.4; // it does not know yet
      lost.rotation.set(0, 0.7 + sin(t * 31) * k * 0.5, 0);
    } else {
      const d = hypot(z.x - D.x, S - D.z),
        flee = d < 0.95 && z.y < 1.3;
      if (z.run <= 0 && ((z.wait -= dt) < 0 || flee)) {
        const tx = flee ? z.x + random() * 0.3 - 0.15 : 1.45 + random() * 0.7,
          ty = flee ? 1.5 + random() * 0.4 : d > 2 && random() < 0.75 ? 0.25 + random() * 0.6 : 0.5 + random();
        z.a = atan2(tx - z.x, ty - z.y);
        z.run = min(flee ? 2 : 0.35, hypot(tx - z.x, ty - z.y));
        z.wait = 0.5 + random() * random() * 7;
      }
      const go = z.run > 0 ? min(z.run, dt * 0.85) : 0;
      z.run -= go;
      z.x += sin(z.a) * go;
      z.y += cos(z.a) * go;
      liz.position.set(z.x, z.y, S);
      liz.rotation.set(0, PI, z.a + (go ? sin(t * 45) * 0.16 : 0));
      tail.rotation.z = go ? sin(t * 45 + 2) * 0.5 : 0.25 * sin(t * 0.7) + (z.wait < 0.6 ? sin(t * 16) * 0.2 : 0);
    }
    P.forEach((p, i) => {
      const dx = p.x - D.x,
        dz = p.z - D.z,
        d = hypot(dx, dz) + 0.01;
      if (d < 0.32 && quick > 0.4) {
        p.vx += ((dx / d) * 2 + sin(D.a) * 2) * quick * dt * (0.5 + p.s);
        p.vz += ((dz / d) * 2 + cos(D.a) * 2) * quick * dt * (0.5 + p.s);
      }
      const v = hypot(p.vx, p.vz);
      if (v < 0.01) {
        if (p.y) pose(p, i, (p.y = 0));
        return;
      }
      const f = exp(-dt * 3.5);
      p.vx *= f;
      p.vz *= f;
      p.x += p.vx * dt;
      if (p.z < -1.2 || (p.z + p.vz * dt > -0.88 && p.z + p.vz * dt < 0.6)) p.z += p.vz * dt;
      p.y = min(0.05, v * 0.06);
      p.r += v * dt * 6;
      pose(p, i);
    });
  };
}
