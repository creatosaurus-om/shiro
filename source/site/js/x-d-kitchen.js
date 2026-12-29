// The kitchen and the prayer shelf, seen from forty centimetres: flour with his own paws in it (and later a boot),
// embers that breathe, a thali nobody finished, ants, a mouse, a matka that drips, soot over the lamps, a petal that falls.
import * as THREE from 'three';
import { solids, ring } from './solid.js';
import { Bench, mats, makeBox } from './containers.js';
import { pot, mud } from './home.js';
import { thali } from './relics.js';
import { paper } from './textures.js';
const { sin, cos, PI, hypot, min, max, random, atan2 } = Math,
  P2 = PI / 2,
  std = (color, roughness = 0.9, o = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...o });

export function kitchen(h, { add, put, at, say, nose }) {
  const { X, D, st } = h,
    b = new Bench(),
    sheet = (w, d, map, x, z, o = {}) => {
      const g = put(new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-P2), std(0xffffff, 1, { map, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, ...o })), x, 0.006, z); // prettier-ignore
      g.receiveShadow = true;
      return g;
    },
    // powder that fell: thick in the middle, single grains at the edge. S pixels per metre
    powder = (w, d, S, rgb, n, more) =>
      paper((c, W, H) => {
        for (let i = 0; i < n; i++) {
          const a = random() * 7,
            r = random() ** 0.8 * (0.72 + 0.2 * sin(a * 3 + 1) + 0.08 * sin(a * 7)),
            s = (1 - r) ** 2 * 13 + 0.7;
          c.fillStyle = `rgba(${rgb},${0.1 + r * 0.35})`;
          c.beginPath();
          c.arc(W / 2 + (cos(a) * r * W) / 2, H / 2 + (sin(a) * r * H) / 2, s, 0, 7);
          c.fill();
        }
        more?.(c, S);
      }, w * S, d * S); // prettier-ignore

  /* flour from the table. He was told not to walk through it */
  const wipe = (c, f) => {
      c.globalCompositeOperation = 'destination-out';
      c.fillStyle = 'rgba(0,0,0,.86)';
      f();
      c.globalCompositeOperation = 'source-over';
    },
    dot = (c, x, y, a, b2, r = 0) => (c.beginPath(), c.ellipse(x, y, a, b2, r, 0, 7), c.fill());
  sheet(1.7, 1.1, powder(1.7, 1.1, 340, '226,217,198', 2600, (c, S) => {
    wipe(c, () => {
      for (let i = 0; i < 9; i++) {
        c.save();
        c.translate((0.24 + i * 0.145) * S, (0.62 - i * 0.03 + (i % 2) * 0.095) * S);
        c.rotate(1.4);
        c.scale(S / 1000, S / 1000);
        dot(c, 0, 8, 15, 12);
        for (const [x, y] of [[-17, -9], [-6, -20], [7, -20], [18, -9]]) dot(c, x, y, 6, 8); // prettier-ignore
        c.restore();
      }
    });
  }), 5.1, -2.3); // prettier-ignore
  // what stands on top of his prints when the light has gone
  const boot = sheet(0.15, 0.36, paper((c, W, H) => {
    c.fillStyle = 'rgba(22,15,10,.9)';
    dot(c, W / 2, H * 0.3, W * 0.36, H * 0.27);
    c.fillRect(W * 0.27, H * 0.3, W * 0.42, H * 0.34);
    dot(c, W / 2, H * 0.84, W * 0.29, H * 0.12);
    c.fillStyle = 'rgba(214,205,186,.75)';
    for (let i = 0; i < 9; i++) c.fillRect(W * 0.2, H * (0.1 + i * 0.058), W * 0.6, 3);
    c.fillRect(0, H * 0.66, W, H * 0.055);
  }, 96, 230), 5.2, -2.28, { polygonOffsetFactor: -5 }); // prettier-ignore
  boot.rotation.y = 0.35;
  boot.visible = false;

  /* under the stove: ash, charcoal, the pipe to blow through, and one coal that will not go out */
  sheet(0.8, 0.5, powder(0.8, 0.5, 300, '112,107,100', 900), 4.72, -4.14);
  const black = std(0x0b0908, 1);
  for (let i = 0; i < 11; i++)
    b.add(new THREE.DodecahedronGeometry(0.008 + random() * 0.012), black, 4.5 + random() * 0.45, 0.009, -4.28 + random() * 0.24, i, i); // prettier-ignore
  b.cyl(mats.iron, 0.011, 0.013, 0.42, 4.32, 0.014, -4.24, { rx: P2, rz: 1.25, s: 10 });
  const coal = std(0x120604, 1, { emissive: 0xff3a08, emissiveIntensity: 1 }),
    e = new Bench();
  for (let i = 0; i < 9; i++)
    e.add(new THREE.DodecahedronGeometry(0.011 + (i % 3) * 0.004), coal, 4.64 + i * 0.02, 0.892 + (i % 2) * 0.014, -4.45 + (i % 3) * 0.02, i, i); // prettier-ignore
  e.add(new THREE.DodecahedronGeometry(0.013), coal, 4.81, 0.011, -4.12);
  put(e.done(), 0, 0, 0);
  const spot = paper((c, w) => {
      const g = c.createRadialGradient(w / 2, w * 0.7, 2, w / 2, w * 0.55, w * 0.45);
      g.addColorStop(0, '#fff');
      g.addColorStop(0.5, '#777');
      g.addColorStop(1, '#000');
      c.fillStyle = g;
      c.fillRect(0, 0, w, w);
    }, 64, 64), // prettier-ignore
    heat = new THREE.MeshBasicMaterial({ map: spot, color: 0xff4a10, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }); // prettier-ignore
  put(new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.17), heat), 4.72, 0.935, -4.5);

  /* the box of spices, open on the floor */
  b.turn(mats.bare, [[0, 0.002], [0.1, 0.002], [0.1, 0.05], [0.097, 0.05], [0.097, 0.006], [0, 0.006]], 6.5, 0, -4.2, { k: 0, s: 36 }); // prettier-ignore
  b.turn(mats.bare, [[0, 0], [0.102, 0], [0.102, 0.014], [0, 0.012]], 6.27, 0.1, -4.315, { k: 0, s: 36, rx: 1.35 }); // prettier-ignore
  [0xc98a10, 0x8f1a08, 0x6b4a22, 0x6e2c10, 0x9a7a3c, 0xa8763a, 0x4a2a14].forEach((q, i) => {
    const a = i * 1.047,
      r = i < 6 ? 0.063 : 0,
      [x, z] = [6.5 + cos(a) * r, -4.2 + sin(a) * r];
    pot(b, 'katori', mats.bare, x, 0.005, z, 0.56, { s: 16 });
    b.turn(std(q, 1), [[0.026, 0], [0.014, 0.007], [0, 0.009 - (i % 3) * 0.004]], x, 0.024, z, { k: 0, s: 14 }); // prettier-ignore
    if (i < 2) b.turn(std(q, 1), [[0.03, 0], [0.012, 0.003], [0, 0.006]], 6.4 + i * 0.05, 0.001, -4.07, { k: 0, s: 9 }); // prettier-ignore
  });
  solids.push(ring(6.5, -4.2, 0.1));

  /* half a dinner by the wall. One bite out of the roti; then she was called away */
  const T = [3.36, -3.4],
    plate = put(thali().g, T[0], 0.001, T[1], 0.7);
  plate.children[1].visible = false;
  const roti = new THREE.Shape();
  roti.moveTo(0.078, 0);
  roti.absarc(0, 0, 0.078, 0, 4.9);
  roti.absarc(0.05, -0.066, 0.036, 2.9, 0.9, true);
  b.add(new THREE.ExtrudeGeometry(roti, { depth: 0.004, bevelEnabled: false, curveSegments: 20 }), std(0xa8804a), T[0] + 0.02, 0.008, T[1] + 0.03, -P2); // prettier-ignore
  pot(b, 'katori', mats.brass, T[0] - 0.05, 0.006, T[1] - 0.055, 0.7);
  b.turn(std(0x9a6a12, 0.35), [[0.026, 0], [0, 0.0005]], T[0] - 0.05, 0.022, T[1] - 0.055, { k: 0, s: 18 });
  for (let i = 0; i < 40; i++)
    b.add(new THREE.OctahedronGeometry(0.0032).scale(1, 1, 2.1), std.rice || (std.rice = std(0xd8cfb8)), T[0] + 0.07 + random() ** 2 * 0.13, i < 26 ? 0.009 : 0.004, T[1] - 0.07 + random() * 0.08, 0, i); // prettier-ignore
  pot(b, 'glass', mats.bare, T[0] + 0.21, 0.036, T[1] - 0.12, 1, { rx: P2, rz: 0.9, s: 20 });
  solids.push(ring(...T, 0.13));
  // ants, in a line from the crack in the wall to the rice
  const N = 34,
    ants = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.0035).scale(0.7, 0.7, 1.7), black, N),
    O = new THREE.Object3D();
  ants.frustumCulled = false;
  put(ants, 0, 0, 0);
  const line = (k) => [3.04 + k * 0.33 + 0.012 * sin(k * 19), -3.75 + k * 0.36 + 0.03 * sin(k * 7)];

  /* the matka sweats, and lets go of a drop */
  const M = [6.72, -1.2];
  put(makeBox('matka', { seed: 21, scale: 0.72 }).g, M[0], 0.3, M[1], 1);
  b.cyl(mats.woodDark, 0.17, 0.17, 0.03, M[0], 0.285, M[1]);
  for (let i = 0; i < 3; i++) b.cyl(mats.woodDark, 0.016, 0.013, 0.28, M[0] + sin(i * 2.09) * 0.14, 0.14, M[1] + cos(i * 2.09) * 0.14, { s: 8 }); // prettier-ignore
  pot(b, 'patila', mats.bare, ...[M[0], 0, M[1]], 0.72);
  const wet = std(0x1a2226, 0.04, { transparent: true, opacity: 0.85 });
  b.add(new THREE.CircleGeometry(0.074, 24).rotateX(-P2), wet, M[0], 0.055, M[1]);
  solids.push(ring(...M, 0.19));
  const drop = put(new THREE.Mesh(new THREE.SphereGeometry(0.0065, 8, 6), wet), M[0], 0.26, M[1]),
    wave = put(new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 24).rotateX(-P2), std(0x9aa8ac, 0.1, { transparent: true })), M[0], 0.057, M[1]); // prettier-ignore

  /* the mouse */
  const mouse = new THREE.Group(),
    fur = std(0x4a4038),
    k = new Bench();
  k.add(new THREE.SphereGeometry(0.02, 12, 9).scale(0.85, 0.85, 1.55), fur, 0, 0.019, 0);
  k.add(new THREE.SphereGeometry(0.013, 10, 8).scale(0.85, 0.85, 1.4), fur, 0, 0.021, 0.034);
  for (const s of [-1, 1]) {
    k.add(new THREE.SphereGeometry(0.0085, 8, 6).scale(1, 1, 0.35), fur, s * 0.011, 0.034, 0.027);
    k.add(new THREE.SphereGeometry(0.0022, 6, 5), std.eye || (std.eye = std(0x050505, 0.05)), s * 0.0085, 0.025, 0.042); // prettier-ignore
  }
  k.tube(fur, [[0, 0.012, -0.028], [0.008, 0.004, -0.055], [-0.01, 0.003, -0.085], [0.004, 0.003, -0.11]], 0.0018, 14, 5); // prettier-ignore
  k.done(mouse);
  put(mouse, 0, 0, 0);
  const way = [[3.56, -3.52], [3.84, -4.02], [4.28, -4.3], [4.28, -4.82]]; // prettier-ignore
  let run = 0, // metres on its way home
    hid = 0,
    t = 0,
    pt = 0,
    px = 0.2,
    wait = 1;

  /* the prayer shelf: what sixty years of small flames wrote on the wood; what fell and was not swept */
  const soot = std(0x060403, 1, { alphaMap: spot, transparent: true, depthWrite: false, opacity: 0.85 });
  for (const s of [-1, 1]) put(new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.72), soot), 1 + s * 0.29, 1.08, -4.894); // prettier-ignore
  const dry = [std(0x8a4a12, 1, { side: 2 }), std(0x55260a, 1, { side: 2 })],
    leaf = () => new THREE.CircleGeometry(0.011, 6).scale(1, 0.6, 1).rotateX(-P2);
  for (let i = 0; i < 44; i++) b.add(leaf(), dry[i % 2], 1 + (random() - 0.5) * 1.3, 0.007 + (i % 3) * 0.002, -4.34 + random() ** 2 * 0.42, 0.15 * sin(i), i); // prettier-ignore
  for (let i = 0; i < 6; i++) {
    const [x, z, a] = [1.34 + random() * 0.2, -4.3 + random() * 0.12, i * 1.7];
    b.cyl(mats.wood, 0.0013, 0.0013, 0.04, x, 0.004, z, { rx: P2, ry: a, s: 4 });
    b.add(new THREE.SphereGeometry(0.0026, 6, 5), black, x + sin(a) * 0.02, 0.004, z + cos(a) * 0.02);
  }
  const petal = put(new THREE.Mesh(leaf().scale(1.3, 1, 1.3), dry[0]), 1, 1.4, -4.4);
  put(b.done(), 0, 0, 0);

  add({
    w: 'house',
    at: { x: 5.2, z: -2.28 },
    label: 'Smell the flour',
    max: 2,
    ok: () => boot.visible,
    do(n) {
      nose();
      if (n === 1) say('A boot. He stood here, on top of your paw prints.');
    },
    reset() {
      run = hid = 0;
    },
    tick(dt) {
      boot.visible = st.checkpoint >= 6;
      if (X.worldName() !== 'house') return;
      t += dt;
      // coals: as if somebody blew on them, slowly
      const air = max(0, sin(t * 0.9)) ** 2 * (0.7 + 0.3 * sin(t * 7.3)),
        old = boot.visible ? 0.5 : 1;
      coal.emissiveIntensity = (0.5 + 2.2 * air) * old;
      heat.opacity = (0.3 + 0.55 * air) * old;
      // the petal
      if ((pt += dt) > 13) {
        pt = 0;
        px = 0.55 + random() * 0.9;
      }
      const f = min(1, pt / 5);
      petal.position.set(px + sin(pt * 2.1) * 0.07 * (f < 1), 1.45 - f * 1.44, -4.36 + f * 0.12);
      petal.rotation.set(f < 1 ? sin(pt * 2.6) * 0.8 : 0.1, pt * (f < 1), 0);
      if (D.x < 1.5) return;
      // the drop hangs, falls, and rings
      if ((wait -= dt) < -0.21) {
        at('drip', ...M, 0.4, { r: 0.9 + random() * 0.2 });
        wait = 2.2 + random() * 2.4;
        wave.userData.t = 0;
      }
      drop.scale.setScalar(wait > 0 ? max(0.01, 1 - wait / 2) : 1);
      drop.position.y = 0.268 - (wait < 0 ? 4.9 * wait * wait : 0);
      const v = (wave.userData.t = (wave.userData.t ?? 9) + dt);
      wave.visible = v < 0.8;
      wave.scale.setScalar(0.004 + v * 0.085);
      wave.material.opacity = 0.6 - v * 0.7;
      // ants: two out of three go home with something
      for (let i = 0; i < N; i++) {
        let q = (i / N + t * 0.022 * (1 + (i % 3) * 0.2)) % 1;
        if (i % 3) q = 1 - q;
        const [x, z] = line(q),
          [x2, z2] = line(q + (i % 3 ? -0.02 : 0.02));
        O.position.set(x + 0.006 * sin(i * 5 + t), 0.004 + 0.02 * max(0, q - 0.93) * 14 * 0.3, z);
        O.rotation.y = atan2(x2 - x, z2 - z) + 0.3 * sin(t * 6 + i);
        O.updateMatrix();
        ants.setMatrixAt(i, O.matrix);
      }
      ants.instanceMatrix.needsUpdate = true;
      // the mouse eats until he is near; then along the wall and under the hearth
      const d = hypot(D.x - 3.56, D.z + 3.52);
      if (!run && d < 1.7 && !st.cine) {
        run = 0.01;
        at('claw_wood', 3.6, -3.8, 0.16, { r: 2.2 });
      }
      if (run && run < 3) run += dt * 1.9;
      if (run >= 3 && (hid += dt) > 40 && d > 4) run = hid = 0;
      mouse.visible = run < 3;
      if (!mouse.visible) return;
      let r = run,
        i = 0,
        L = 1;
      for (; i < 3; i++) {
        L = hypot(way[i + 1][0] - way[i][0], way[i + 1][1] - way[i][1]);
        if (r <= L || i === 2) break;
        r -= L;
      }
      const [A, B] = [way[i], way[i + 1]],
        q = min(1, r / L);
      mouse.position.set(A[0] + (B[0] - A[0]) * q, run ? 0.004 * (sin(t * 50) > 0) : 0, A[1] + (B[1] - A[1]) * q);
      mouse.rotation.y = run ? atan2(B[0] - A[0], B[1] - A[1]) : -1.1 + 0.25 * (sin(t * 0.7) > 0.6);
      mouse.rotation.x = run ? 0 : -0.12 + 0.05 * sin(t * 23) * (sin(t * 1.3) > -0.3);
    },
  });
}
