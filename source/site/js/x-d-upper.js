// Upstairs, small: chalk of Hana's childhood, what Kiku did against her fear, what is left in the shut room of Genzo and Yuki.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { U, STX, STY, STZ, treadY } from './house.js';
import { Bench, mats } from './containers.js';
import { paper } from './textures.js';
const { sin, cos, PI, min, max, hypot, random } = Math,
  u = (x) => x + U;

// everything drawn by hand is on one sheet, 4 x 4 fields
const sheet = () =>
  paper(
    (c, W) => {
      const S = W / 4,
        at = (i, f) => {
          c.save();
          c.translate((i % 4) * S, (i >> 2) * S);
          c.beginPath();
          c.rect(2, 2, S - 4, S - 4);
          c.clip();
          c.scale(S / 100, S / 100);
          c.lineCap = c.lineJoin = 'round';
          f();
          c.restore();
        },
        ink = (k, w) => ((c.strokeStyle = c.fillStyle = k), (c.lineWidth = w)),
        l = (...p) => {
          c.beginPath();
          for (let i = 0; i < p.length; i += 2) c.lineTo(p[i] + random() * 1.6, p[i + 1] + random() * 1.6);
          c.stroke();
        },
        o = (x, y, a, b = a, r = 0, fill = 1) => {
          c.beginPath();
          c.ellipse(x, y, a, b, r, 0, 7);
          fill ? c.fill() : c.stroke();
        },
        // chalk skips, paint wears off
        worn = (n, r) => {
          c.globalCompositeOperation = 'destination-out';
          c.fillStyle = 'rgba(0,0,0,.6)';
          for (let i = 0; i < n; i++) o(random() * 100, random() * 100, random() * r, random() * r);
        },
        hand = (k, w, len) => {
          ink(k, w);
          o(50, 66, w * 1.25, w * 1.45);
          for (let i = 0; i < 4; i++) l(43 + i * 5, 60, 32 + i * 12, 60 - len * (i % 3 ? 1 : 0.84));
          l(56, 72, 78, 58);
        };
      at(0, () => (hand('#cfc4a8', 9, 31), worn(260, 2.4))); // rice paste, a child
      at(1, () => (hand('#7d766a', 7, 52), worn(200, 2))); // ash, not a child
      at(2, () => {
        ink('#8a2c1a', 1);
        o(50, 64, 19, 15);
        for (let i = 0; i < 4; i++) o(26 + i * 16, i % 3 ? 27 : 40, 7, 10, (i - 1.5) * 0.25);
        worn(90, 3);
      });
      // how tall she was every year; the lowest one is a dog
      at(3, () => {
        ink('#ded3ba', 2.2);
        [94, 70, 56, 45, 33, 22, 12].forEach((y, i) => {
          l(22, y, i ? 58 : 44, y);
          o(68, y, 2.4);
          if (i > 1) for (let k = 0; k < i; k++) l(76 + k * 3.4, y - 3, 76 + k * 3.4, y + 3);
        });
        worn(200, 1.6);
      });
      at(4, () => {
        ink('#a89e8a', 1.3);
        for (let r = 0; r < 6; r++)
          for (let q = 0; q < 6; q++) {
            const x = 4 + q * 16,
              y = 4 + r * 16;
            for (let i = 0; i < 4; i++) l(x + i * 3, y, x + i * 3, y + 10);
            l(x - 2, y + 9, x + 11, y + 1);
          }
        worn(160, 2);
      });
      // half of a hopping game
      at(5, () => {
        ink('#cfc8b6', 2.4);
        l(4, 2, 96, 2, 96, 98, 4, 98, 4, 2);
        l(50, 2, 50, 98);
        worn(420, 3);
      });
      // blood that was scrubbed for sixty years, along x
      at(6, () => {
        for (let i = 0; i < 70; i++) {
          ink(`rgba(120,34,20,${0.05 + random() * 0.18})`, 1 + random() * 6);
          const y = 50 + (random() + random() - 1) * 34;
          l(random() * 30, y, 60 + random() * 40, y + random() * 8 - 4);
        }
      });
      at(7, () => {
        for (let i = 0; i < 2600; i++) {
          ink(`rgba(226,220,204,${0.4 + random() * 0.6})`);
          const x = random() * 100;
          if (x > 62 && x < 76 && random() < 0.93) continue; // here something wiped it away
          c.fillRect(x, 50 + (random() + random() + random() - 1.5) * 13, 0.7, 0.9);
        }
      });
      at(8, () => {
        ink('#0d0a08', 1.6);
        for (let i = 0; i < 9; i++) l(12 + i * 9, 6 + random() * 24, 8 + i * 9, 70 + random() * 26);
      });
      // the girl, and her dog
      at(9, () => {
        ink('#e0d8c4', 2.6);
        o(28, 24, 9, 10, 0, 0);
        l(28, 35, 14, 68, 42, 68, 28, 35);
        l(22, 68, 22, 88);
        l(34, 68, 34, 88);
        l(30, 44, 56, 58);
        worn(120, 1.6);
      });
      at(10, () => {
        ink('#e0d8c4', 2.8);
        o(56, 72, 16, 8, 0, 0);
        o(36, 60, 8, 7, 0, 0);
        l(32, 54, 30, 46, 37, 53);
        for (const x of [45, 51, 62, 68]) l(x, 78, x, 90);
        l(71, 68, 80, 54, 86, 56);
        worn(120, 1.6);
      });
      // the one who stands behind them: rubbed until the wall was hollow, and drawn again
      at(11, () => {
        ink('#080606', 5);
        for (let i = 0; i < 26; i++) l(39 + random() * 4, 28 + i * 2.7, 58 + random() * 4, 30 + i * 2.7);
        ink('#080606', 2.6);
        for (const s of [-1, 1]) l(50 + s * 9, 32, 50 + s * 21, 58, 50 + s * 17, 84);
        o(50, 15, 8, 11);
        ink('#b8ac96', 1.2);
        for (let i = 0; i < 5; i++) l(45 + i * 2.3, 17, 45 + i * 2.3, 22);
      });
      // two thin lines in the dust
      at(12, () => {
        ink('rgba(150,138,116,.6)', 3);
        l(0, 34, 30, 36, 70, 32, 100, 34);
        l(0, 66, 30, 68, 70, 64, 100, 66);
      });
    },
    1024,
    1024,
  );

export function makeUpper(h) {
  const { X, st, D, C, house, snd } = h,
    up = house.up.root,
    mat = new THREE.MeshStandardMaterial({
      map: sheet(),
      transparent: true,
      depthWrite: false,
      roughness: 0.95,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4,
    });
  let L = [];
  // i = field, w x h metres, a = where a wall looks (0 = +z), tilt = turned in its own plane. fl: on the floor, a = yaw
  const dec = (i, x, y, z, w, t, a = 0, tilt = 0, fl) => {
      const g = new THREE.PlaneGeometry(w, t),
        v = g.attributes.uv;
      for (let k = 0; k < 4; k++) v.setXY(k, ((i % 4) + v.getX(k)) / 4, 1 - ((i >> 2) + 1 - v.getY(k)) / 4);
      if (tilt) g.rotateZ(tilt);
      if (fl) g.rotateX(-PI / 2);
      g.rotateY(a);
      L.push(g.translate(x, y, z));
    },
    floor = (i, x, z, w, t, a = 0) => dec(i, x, 0.004, z, w, t, a, 0, 1),
    flush = (root) => {
      const o = new THREE.Mesh(mergeGeometries(L), mat);
      o.receiveShadow = true;
      root.add(o);
      L = [];
    },
    put = (b, x, y, z, a = 0, root = up) => {
      const g = b.isObject3D ? b : b.done();
      g.position.set(x, y, z);
      g.rotation.y = a;
      root.add(g);
      return g;
    };

  /* the stairs: a child went up with rice paste on her hands. Something came after her */
  const climb = (ox, oz) => {
    for (let i = 0; i < 7; i++) {
      const x = 7.75 + i * 0.66,
        y = treadY(x + ox) + 0.43 + (i % 2) * 0.09;
      dec(0, x + ox, y, oz + 1.144, 0.15, 0.15, PI, 0.5 - (i % 3) * 0.2);
      if (i < 5) dec(1, x + ox - 0.24 + i * 0.07, y + 0.15, oz + 1.145, 0.33, 0.33, PI, 0.75 - i * 0.1);
    }
  };
  climb(0, -0.15);
  flush(house.root);
  climb(STX, 0);

  /* the hallway: the same picture four times, and every time he stands closer. In the last one she is gone */
  [
    [-3.55, 0.17, -2.93],
    [-2.72, 0.28, -2.36],
    [-1.35, 0.42, -1.12],
    [2.0, 0.5, 1.92],
  ].forEach(([m, t, x], i) => {
    if (i < 3) dec(9, u(x), 0.36, -0.753, 0.3, 0.3);
    dec(10, u(x + 0.24), 0.36, -0.753, 0.3, 0.3);
    dec(11, u(m), 0.225 + t / 2, -0.752, t, t);
  });
  dec(3, u(0.36), 0.66, 0.753, 0.3, 1.0, PI);

  /* Kiku's room: nights counted in chalk, salt on the threshold, nails, iron, lemon and chillies */
  for (let i = 0; i < 3; i++) dec(4, u(-1.952), 0.35 + i * 0.37, -1.42 + (i % 2) * 0.03, 0.42, 0.37, PI / 2);
  floor(7, u(0.5), -0.6, 1.06, 0.2);
  {
    const b = new Bench();
    for (let i = 0; i < 4; i++) b.cyl(mats.iron, 0.011, 0.005, 0.05, u(0.12 + i * 0.25), 0.018, -0.66, { s: 7, rz: i === 2 ? 1.4 : 0.08 }); // prettier-ignore
    // her sickle, where she could reach it from under the table
    b.ring(mats.iron, 0.12, 0.007, u(-0.32), 0.012, -1.98, { arc: 3.6, s: 22, q: 4 });
    b.cyl(mats.wood, 0.014, 0.017, 0.12, u(-0.2), 0.016, -1.92, { rx: PI / 2, s: 9 });
    b.done(up);
  }
  const std = (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.5 }),
    lemon = std(0x8a8222),
    chilli = std(0x1f4a16),
    charm = () => {
      const b = new Bench();
      b.cyl(mats.thread, 0.0025, 0.0025, 1.02, 0, -0.51, 0, { s: 4 });
      b.add(new THREE.SphereGeometry(0.026, 12, 9).scale(1, 1.2, 1), lemon, 0, -1.02, 0);
      for (let i = 0; i < 6; i++) b.cyl(chilli, 0.007, 0.002, 0.075, 0, -0.9 - i * 0.012, 0, { rz: 1.9, ry: i * 1.05, s: 6 }); // prettier-ignore
      return b;
    },
    hang = put(charm(), u(-0.24), 1.84, -0.655);

  /* the puppet room: a clay bull on wheels has come down from their stage by itself */
  for (let i = 0; i < 3; i++) floor(12, u(-5.62), -2.0 - i * 0.6, 0.6, 0.1, PI / 2);
  {
    const b = new Bench(),
      c = mats.clay;
    b.add(new THREE.SphereGeometry(0.045, 14, 10).scale(1.45, 0.85, 0.8), c, 0, 0.072, 0);
    b.add(new THREE.SphereGeometry(0.022, 10, 8), c, 0.03, 0.112, 0);
    b.add(new THREE.SphereGeometry(0.024, 12, 8).scale(1.4, 1, 1), c, 0.078, 0.092, 0);
    for (const s of [-1, 1]) {
      b.cyl(c, 0.002, 0.007, 0.034, 0.075, 0.122, s * 0.02, { rx: s * 0.5, s: 7 });
      for (const x of [-0.04, 0.045]) b.cyl(c, 0.027, 0.027, 0.012, x, 0.027, s * 0.048, { rx: PI / 2, s: 16 });
    }
    b.ring(mats.thread, 0.026, 0.0035, 0.055, 0.09, 0, { rx: 0, ry: PI / 2, s: 14, q: 5 });
    put(b, u(-5.62), 0, -1.68, -PI / 2);
  }
  // strings that were cut. They still swing
  const cut = [0, 1, 2].map((i) => {
    const b = new Bench();
    b.cyl(mats.cotton, 0.0022, 0.0022, 1.75 - i * 0.16, 0, -0.87 + i * 0.08, 0, { s: 4 });
    b.cyl(mats.wood, 0.009, 0.009, 0.05, 0, -1.76 + i * 0.16, 0, { rz: 1.4, s: 7 });
    return put(b, u(-2.55 - i * 0.12), 2.4, -3.4 - i * 0.18);
  });

  /* Hana's room: a hopping game in chalk. The stone lies one square further each time nobody looks */
  for (let i = 0; i < 2; i++) floor(5, u(-0.35), 1.95 + i * 0.62, 0.62, 0.62, i * PI);
  const hop = put(new Bench().add(new THREE.IcosahedronGeometry(0.03, 1).scale(1.2, 0.5, 0.9), mats.clay), 0, 0.012, 0), // prettier-ignore
    sq = [[-0.5, 1.95], [-0.2, 1.97], [-0.49, 2.55], [-0.2, 2.6]]; // prettier-ignore
  let at = 0,
    seen = false;

  /* the shut room: where he was held until he bled to death. She was dragged by him to the end, and did not let go */
  for (let i = 0; i < 4; i++) floor(6, u(5.86 + sin(i * 3) * 0.07), 1.5 + i * 0.6, 0.75, 0.5, PI / 2 + sin(i * 5) * 0.12);
  for (let i = 0; i < 10; i++) floor(2, u(5.42 + (i % 2) * 0.15 + sin(i) * 0.02), 3.45 - i * 0.22, 0.075, 0.075, PI + 0.1 * sin(i * 4)); // prettier-ignore
  dec(8, u(5.0), 0.3, 0.847, 0.24, 0.34);
  for (let i = 0; i < 3; i++) dec(0, u(6.953), 0.56 - i * 0.1, 2.3 + i * 0.13, 0.13, 0.15, -PI / 2, 0.5 + i * 0.3);
  {
    // Kiku came every year: a steel bowl for Yuki, flowers long dry, and the little brother's one shoe
    const b = new Bench();
    b.turn(mats.bare, [[0, 0.004], [0.045, 0.004], [0.066, 0.034], [0.07, 0.035], [0.05, 0], [0, 0]], 0, 0, 0, { k: 0, s: 26 }); // prettier-ignore
    const dry = std(0x5a3210);
    for (let i = 0; i < 9; i++) b.add(new THREE.IcosahedronGeometry(0.014, 1), dry, sin(i * 2.4) * 0.012 * i, i < 4 ? 0.014 : 0.01, cos(i * 2.4) * 0.012 * i); // prettier-ignore
    b.add(new THREE.SphereGeometry(0.035, 14, 8, 0, 7, 0, PI / 2).scale(0.85, 0.8, 1.15), mats.woodDark, 0.22, 0.004, 0.09, 0, 0.5, 0); // prettier-ignore
    b.box(mats.woodDark, 0.056, 0.009, 0.145, 0.2, 0.006, 0.05, { ry: 0.5, r: 0.003 });
    b.ring(mats.thread, 0.026, 0.003, 0.19, 0.02, 0.03, { rx: 1.2, ry: 0.5, arc: PI, s: 12, q: 5 });
    put(b, u(6.55), 0, 1.4);
  }
  flush(up);

  /* a glass marble at the head of the stairs. It goes down before him, step by step, once */
  const ball = new THREE.Mesh(
    new THREE.SphereGeometry(0.02, 14, 10),
    new THREE.MeshStandardMaterial({ color: 0x2c6a5c, roughness: 0.05, metalness: 0.3, emissive: 0x06201a }),
  );
  let t = -1,
    step = 0;
  /* a lizard on the wall of the hallway, near the end */
  const liz = (() => {
    const b = new Bench(),
      m = std(0x7d6f55);
    b.tube(m, [[0, 0.055, 0.008], [0, 0.02, 0.012], [0.004, -0.02, 0.01], [-0.012, -0.06, 0.006], [0.004, -0.095, 0.003]], 0.007, 14, 6); // prettier-ignore
    b.add(new THREE.SphereGeometry(0.011, 9, 7).scale(0.9, 1.4, 0.6), m, 0, 0.062, 0.009);
    for (const s of [-1, 1])
      for (const y of [0.034, -0.014]) b.cyl(m, 0.003, 0.002, 0.036, s * 0.02, y + 0.006, 0.005, { rz: s * (y > 0 ? -1 : 1.9), s: 5 }); // prettier-ignore
    return put(b, u(3.2), 0.4, -0.756);
  })();
  let ly = 0.4,
    lt = 0;

  return {
    reset() {
      t = -1;
      at = step = 0;
      ly = 0.4;
    },
    update(dt) {
      const w = X.worldName(),
        T = h.T;
      if (w !== 'up' && t < 0) return;
      hang.rotation.set(sin(T * 0.9) * 0.012, sin(T * 0.37) * 1.3, sin(T * 1.3) * 0.02);
      cut.forEach((g, i) => g.rotation.set(sin(T * 1.1 + i * 2) * 0.035, 0, cos(T * 0.8 + i) * 0.05));
      // the stone
      const [hx, hz] = sq[at],
        d = hypot(u(hx) - D.x, hz - D.z),
        see = d < 4 && cos(Math.atan2(u(hx) - D.x, hz - D.z) - C.yaw) > 0.1 && X.clear(D, { x: u(hx), z: hz }, 0);
      if (seen && !see && d > 0.8 && !st.cine) at = (at + 1) % 4;
      seen = see;
      hop.position.set(u(sq[at][0]), 0.012, sq[at][1]);
      // the lizard
      const n = hypot(liz.position.x - D.x, liz.position.z - D.z);
      if (n < 1.3) ly = 1.55;
      else if (n > 4) ly = 0.4;
      const go = max(-dt * 0.2, min(dt * 1.1, ly - liz.position.y));
      liz.position.y += go;
      lt += Math.abs(go) * 60;
      liz.rotation.z = sin(lt) * 0.22 * (ly > 1 ? 1 : 0.4) + (go < 0 ? PI : 0);
      // the marble
      if (t < 0 && w === 'up' && !st.cine && D.x < u(-4.9) && D.x > u(-6.7)) t = 0;
      const top = STX + 12.35,
        go2 = max(0, t);
      if (t >= 0) t += dt;
      const x = max(STX + 6.9, top + 0.35 - go2 * (0.35 + min(0.5, go2 * 0.12))),
        fx = (((x - STX - 7.37) % 0.3) + 0.3) % 0.3,
        s = treadY(x);
      if (step && s < step - 0.05) snd.at('knife_ting', { x: w === 'up' ? x : x - STX, z: 0.4, gain: 0.1, r: 2.1 });
      step = s;
      // it leaves the edge of a board and falls to the next
      const y = s + 0.02 + (t > 0 && x < top - 0.2 && x > STX + 7.4 ? 0.13 * max(0, (fx - 0.2) / 0.1) ** 2 : 0),
        q = w === 'up' ? [up, 0, 0, 0] : [house.root, STX, STY, STZ];
      if (ball.parent !== q[0]) q[0].add(ball);
      ball.position.set(x - q[1], y - q[2], 0.42 - q[3]);
    },
  };
}
