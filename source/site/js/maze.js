// The house at 4:21, when it stops obeying itself. Built once, far to one side; chase.js bends it.
import * as THREE from 'three';
import { nodes, links } from './house.js';
import { ring } from './solid.js';
import { buildLab } from './lab.js';
import { buildSleeve } from './sleeve.js';
import { sari, bell, portrait, weld } from './keepsakes.js';
import { puppet } from './home.js';
import { Bench, mats } from './containers.js';
export const M = 300; // corridor starts here
export const PER = 18; // everything in the corridor, the grain of the wood too, repeats every 18 m, so it can be made endless
export const C0 = M - 29, // the door at its beginning
  DOOR = M + 49.5; // and the one at its end
export const ROOMX = 360,
  STAIR = 404,
  SL = 0.54167,
  HALL = 500,
  HIDE = 600;
export function buildMaze(k) {
  const {
      box,
      plane,
      wall,
      lamp,
      solid,
      lathe,
      put,
      m,
      H,
      D,
      scene,
      cupboard,
      urn,
      spot,
      walls,
      lamps,
      into,
      floors,
    } = k,
    { sin, cos, PI, max, abs } = Math,
    out = { themes: [], dolls: [], doors: [], piles: [], boards: [] };
  Object.assign(out, buildSleeve(k));
  const ceil = (x0, x1, z0, z1, y = 0) => {
    box('timber', x1 - x0, 0.06, z1 - z0, (x0 + x1) / 2, H + 0.02 + y, (z0 + z1) / 2);
    for (let x = x0 + 0.5; x < x1; x += 1) box('dark', 0.07, 0.08, z1 - z0, x, H - 0.04 + y, (z0 + z1) / 2);
  };
  const ends = (x, w = 1.2) => wall(1, x, -1.3, 1.3, [[0, w]]);
  // 1. the corridor
  plane('floor', C0, M + 52, -1.3, 1.3);
  wall(0, -1.3, C0, M + 52);
  wall(0, 1.3, C0, M + 52);
  ceil(C0, M + 52, -1.35, 1.35);
  ends(C0);
  for (let i = -3; i < 6; i++) lamp(M + 3 + i * 9, i % 2 ? 1.12 : -1.12, 2.2, 7);
  // barred windows with a carved head, and between them the family on the wall
  const fam = ['a', 'b', 'c'].map((n) => {
      const t = new THREE.TextureLoader().load(
        globalThis.TEX?.['family-' + n] || 'tex/family-' + n + '.webp',
      );
      t.colorSpace = 'srgb';
      return t;
    });
  out.fam = fam;
  out.pics = []; // where they hang; x-corridor.js makes them, so that they can turn
  for (let x = C0 + 1, n = 0; x < M + 48; x += 4.5, n++)
    for (const s of [-1, 1]) {
      const cx = x + 1;
      box('dark', 0.9, 0.95, 0.012, cx, 1.38, s * 1.245);
      for (let i = -3; i <= 3; i++) box('iron', 0.016, 0.95, 0.016, cx + i * 0.125, 1.38, s * 1.22);
      for (const y of [1.2, 1.55]) box('iron', 0.88, 0.016, 0.016, cx, y, s * 1.215);
      for (const q of [-1, 1]) {
        box('timber', 0.09, 1.08, 0.09, cx + q * 0.49, 1.4, s * 1.22);
        box('dark', 0.34, 0.06, 0.05, cx + q * 0.23, 1.93 + 0.02, s * 1.225);
        box('timber', 0.09, 1.9, 0.05, x + 1 + q * 1.3, 0.95, s * 1.235);
      }
      box('timber', 1.2, 0.09, 0.14, cx, 0.86, s * 1.2);
      box('timber', 1.16, 0.12, 0.1, cx, 1.89, s * 1.22);
      box('dark', 0.3, 0.08, 0.04, cx, 2.02, s * 1.23);
      if ((n + (s > 0 ? 1 : 0)) % 2 && x + 3.2 < M + 48) {
        // the same again after 18 m, or they would change before his eyes when the corridor is set back
        out.pics.push({ x: x + 3.25, n, s, f: (n % 4) % 3, w: n % 4 < 2, r: ((n % 4) - 1.5) * 0.02 });
      }
    }
  // a runner of red cloth down the middle
  box('quilt', M + 52 - C0, 0.008, 0.8, (C0 + M + 52) / 2, 0.006, 0);
  // 2. the room with three doors
  const X = ROOMX;
  plane('floor', X - 4, X + 4, -4, 4);
  box('quilt', 2.6, 0.006, 1.9, X, 0.004, 0);
  ceil(X - 4, X + 4, -4, 4);
  wall(1, X - 4, -4, 4, [[0, 1.3]]);
  wall(1, X + 4, -4, 4, [[0, 1.3]]);
  wall(0, -4, X - 4, X + 4, [[X, 1.3]]);
  wall(0, 4, X - 4, X + 4, [[X, 1.3]]);
  // behind the west door lies the end of the corridor, so he can run straight in
  out.join = into(new THREE.Group(), () => {
    plane('floor', M + 52, X - 4, -0.8, 0.8);
    ceil(M + 52, X - 4, -0.8, 0.8);
    wall(0, -0.8, M + 52, X - 4);
    wall(0, 0.8, M + 52, X - 4);
    ends(M + 52, 1.6);
  });
  scene.add(out.join);
  lamp(X - 3.6, -3.6, 3, 8);
  lamp(X + 3.6, 3.6, 2.4, 8);
  const group = (f) => {
    const g = new THREE.Group();
    g.visible = false;
    scene.add(g);
    f((geo, mat, x, y, z, ry = 0, rz = 0) => {
      const o = new THREE.Mesh(geo, mat);
      o.position.set(X + x, y, z);
      o.rotation.set(0, ry, rz);
      o.castShadow = o.receiveShadow = true;
      g.add(o);
      return o;
    }, g);
    out.themes.push(g);
  };
  // kathputli on their strings, in the four corners; the ways to the doors stay free. The heads turn by themselves (chase.js)
  group((add, g) => {
    const bodies = new THREE.Group();
    g.add(bodies);
    for (let i = 0; i < 12; i++) {
      const c = (i % 4) * (PI / 2) + PI / 4,
        k = (i / 4) | 0,
        a = c + [0, 0.27, -0.3][k] + sin(i * 7) * 0.05,
        r = [3.3, 2.65, 2.2][k] + sin(i * 3) * 0.15,
        y = 0.12 + ((i * 0.37) % 1) * 0.5,
        sc = 1.65 + (i % 3) * 0.12,
        { g: q, head } = puppet(i, (2.42 - y) / sc),
        body = q.children[0];
      q.scale.setScalar(sc);
      q.position.set(X + sin(a) * r, y, cos(a) * r);
      q.rotation.y = a + PI + sin(i * 5) * 0.5;
      // the necks are broken
      head.rotation.z = [0.62, -0.5, 0.2, -0.75, 0.45][i % 5];
      q.updateMatrix();
      q.remove(body);
      body.applyMatrix4(q.matrix);
      bodies.add(body);
      g.add(q);
      out.dolls.push({ head, x: q.position.x, z: q.position.z, a: q.rotation.y });
    }
    weld(bodies);
  });
  // brass bells on long chains
  group((add, g) => {
    for (let i = 0; i < 17; i++) {
      const a = i * 1.9,
        r = 0.9 + (i % 5) * 0.55,
        q = bell(0.06 + (i % 3) * 0.022, 0.3 + (i % 4) * 0.17);
      q.position.set(X + sin(a) * r, 2.5, cos(a) * r);
      g.add(q);
    }
    weld(g);
  });
  // the family, garlanded, on stands: they all look at the middle of the room
  group((add, g) => {
    for (let i = 0; i < 8; i++) {
      const a = (i * PI) / 4 + 0.4,
        p = portrait(fam[i % 3], 0.44, 0.34);
      add(new THREE.BoxGeometry(0.07, 1.05, 0.07), m.dark, sin(a) * 2.82, 0.52, cos(a) * 2.82, a);
      add(new THREE.BoxGeometry(0.36, 0.06, 0.3), m.dark, sin(a) * 2.82, 0.03, cos(a) * 2.82, a);
      k.solids.push(Object.assign(ring(X + sin(a) * 2.82, cos(a) * 2.82, 0.06), { of: g }));
      p.position.set(X + sin(a) * 2.76, 1.22, cos(a) * 2.76);
      p.rotation.y = a + PI;
      g.add(p);
    }
    weld(g);
  });
  // 3. the staircase that only goes down
  {
    const x0 = STAIR,
      n = 107,
      run = 0.3,
      W = 2.4;
    plane('floor', x0 - 6, x0, -1.2, 1.2);
    wall(1, x0 - 6, -1.2, 1.2, [[0, 1.2]]);
    for (let i = 0; i < n; i++) {
      const x = x0 + run * (i + 0.5),
        y = -(i + 1) * run * SL;
      box('timber', run + 0.03, 0.3, W, x, y - 0.15 + run * SL * 0.5, 0);
      box('quilt', run + 0.05, 0.012, 0.95, x, y + run * SL * 0.5 + 0.008, 0);
    }
    const pm = new THREE.MeshStandardMaterial({ color: 0xb9b09c, roughness: 0.95 }),
      pb = new Bench();
    for (let i = 0; i < n; i++) {
      const x = x0 + run * i + 0.02,
        y = -(i + 1) * run * SL + run * SL * 0.5 + 0.004;
      for (const s of [-1, 1]) {
        pb.add(new THREE.BoxGeometry(0.035, 0.012, 0.66), pm, x, y, s * 0.83);
        for (let k = 0; k < 4; k++)
          pb.add(
            new THREE.CircleGeometry(0.035, 3),
            pm,
            x + 0.09,
            y + 0.007,
            s * (0.6 + k * 0.155),
            -PI / 2,
            0,
            0,
          );
      }
    }
    scene.add(pb.done());
    const L = n * run,
      an = -Math.atan(SL),
      len = L / cos(an);
    for (const s of [-1, 1]) {
      const g = new THREE.BoxGeometry(len + 7, 3.4, 0.1);
      {
        const u = g.attributes.uv;
        for (let i = 0; i < u.count; i++) u.setX(i, u.getX(i) * 11);
      }
      g.rotateZ(an);
      g.translate(x0 + L / 2 - 1, (-L * SL) / 2 + 1.75, s * 1.25);
      put(g, 'plaster');
      for (const [h, t] of [
        [0.95, 0.07],
        [0.25, 0.16],
        [2.5, 0.1],
      ]) {
        const r = new THREE.BoxGeometry(len, t, 0.06);
        r.rotateZ(an);
        r.translate(x0 + L / 2, (-L * SL) / 2 + h, s * 1.17);
        put(r, 'dark');
      }
      walls.push([x0 - 6, x0 + L, s * 1.25 - 0.05, s * 1.25 + 0.05]);
      box('plaster', 6, 2.5, 0.1, x0 - 3, 1.25, s * 1.25);
    }
    const c = new THREE.BoxGeometry(len + 7, 0.08, 2.6);
    c.rotateZ(an);
    c.translate(x0 + L / 2, (-L * SL) / 2 + 2.75, 0);
    put(c, 'timber');
    box('timber', 7, 0.08, 2.6, x0 - 3, 2.6, 0);
    for (let i = 0; i < 6; i++) lamp(x0 + i * 6, i % 2 ? 0.98 : -0.98, 2.4, 7, -i * 6 * SL + 1.35);
    lamp(x0 - 4.6, -0.95, 2, 6);
  }
  // 4. halls that fall shut: the way on is through one side room or the other
  {
    const N = 3,
      P = 14,
      gapsL = [],
      gapsR = [];
    for (let i = 0; i < N; i++)
      for (const q of [3.2, 10.8]) {
        gapsL.push([HALL + i * P + q, 1.2]);
        gapsR.push([HALL + i * P + q, 1.2]);
      }
    const E = HALL + N * P,
      slate = new THREE.MeshStandardMaterial({ color: 0x7d8894, roughness: 0.55 }),
      own = new THREE.Group(); // what each hall has and no other: saris, bells, the family on the floor
    scene.add(own);
    plane('floor', HALL - 2, E + 3, -1.3, 1.3);
    ceil(HALL - 2, E + 3, -1.35, 1.35);
    wall(0, -1.3, HALL - 2, E + 3, gapsL);
    wall(0, 1.3, HALL - 2, E + 3, gapsR);
    ends(HALL - 2);
    ends(E + 3);
    for (let i = 0; i < N; i++) {
      const x = HALL + i * P;
      lamp(x + 0.8, i % 2 ? 1.12 : -1.12, 2.2, 7);
      for (const s of [-1, 1]) {
        const z0 = s < 0 ? -5.8 : 1.3,
          z1 = s < 0 ? -1.3 : 5.8;
        plane('floor', x + 2, x + 12, z0, z1);
        ceil(x + 2, x + 12, z0, z1);
        wall(1, x + 2, z0, z1);
        wall(1, x + 12, z0, z1);
        wall(0, s * 5.8, x + 2, x + 12);
        lamp(x + 7, s * 5.4, 2.2, 7);
        for (let k = 0; k < 4; k++) {
          const q =
            i === 0
              ? sari(k, 0.9, 1.5)
              : i === 1
                ? bell(0.1 + k * 0.03, 0.25 + ((k * 0.6) % 1) * 0.4)
                : portrait(fam[k % 3], 0.8, 0.6);
          if (i < 2)
            q.position.set(
              x + 4.6 + k * 1.35,
              i ? 2.5 : 2.2,
              s * (i ? 2.7 + (k % 2) * 1.3 : 5.0 - (k % 2) * 0.5),
            );
          else {
            q.position.set(x + 3.4 + k * 1.7, 0.4, s * 5.6);
            q.rotation.set(s * 0.2, s > 0 ? PI : 0, (k - 1.5) * 0.13, 'YXZ');
            q.rotation.x = -0.2;
          }
          own.add(q);
        }
        box('timber', 1.3, 0.42, 0.8, x + 5.4, 0.21, s * 3.6);
        solid(x + 5.4, s * 3.6, 1.3, 0.8);
        box('dark', 0.4, 1.5, 1.2, x + 8.4, 0.75, s * 5.1);
        solid(x + 8.4, s * 5.1, 0.4, 1.2);
        const n = 'm' + i + (s < 0 ? 'L' : 'R');
        nodes[n + 'a'] = [x + 3.2, s * 1.3];
        nodes[n + 'b'] = [x + 3.2, s * 2.5];
        nodes[n + 'c'] = [x + 10.8, s * 2.5];
        nodes[n + 'd'] = [x + 10.8, s * 1.3];
        links.push(
          ['m' + i, n + 'a'],
          [n + 'a', n + 'b'],
          [n + 'b', n + 'c'],
          [n + 'c', n + 'd'],
          [n + 'd', 'm' + (i + 1)],
        );
      }
      nodes['m' + i] = [x + 1.6, 0];
      // a piece of the roof: two broken beams across, laths, and the slates that lay on them
      const b = new Bench(),
        r = (k) => (((sin(k * 12.9898 + i * 78.2) * 43758.5) % 1) + 1) % 1;
      b.box(m.timber, 0.24, 2.9, 0.26, 0.15, 0.95, 0.1, { rx: 0.98, rz: 0.12, r: 0.02 });
      b.box(m.timber, 0.2, 2.5, 0.22, -0.35, 0.72, -0.15, { rx: -1.12, rz: -0.2, r: 0.02 });
      b.box(m.dark, 1.9, 0.15, 0.15, 0.1, 0.8, -0.5, { rz: 0.55, ry: 0.4, r: 0.01 });
      for (let j = 0; j < 9; j++)
        b.box(m.timber, 0.05, 1.1 + r(j) * 0.7, 0.07, r(j + 9) - 0.5, 0.75, (j / 8 - 0.5) * 2, {
          rx: (r(j + 20) - 0.5) * 1.3,
          rz: (r(j + 30) - 0.5) * 1.5,
        });
      for (let j = 0; j < 64; j++) {
        const z = (r(j) - 0.5) * 2.4,
          px = (r(j + 70) - 0.5) * 1.5,
          y = max(0.03, (0.95 - abs(px) * 0.9 - abs(z) * 0.22) * (0.35 + 0.65 * r(j + 140)));
        b.box(slate, 0.3 + r(j + 5) * 0.2, 0.028, 0.24 + r(j + 6) * 0.16, px, y, z, {
          rx: (r(j + 7) - 0.5) * 0.9,
          rz: (r(j + 8) - 0.5) * 0.9 - px * 0.5,
          ry: 0,
        });
      }
      const g = b.done();
      g.position.set(x + 7, 0, 0);
      g.visible = false;
      scene.add(g);
      out.piles.push({ g, x: x + 7 });
      for (const s of [-1, 1]) {
        const b = new THREE.Group();
        for (let j = 0; j < 6; j++) {
          const o = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.2, 0.05), m.timber);
          o.position.set(0, 0.2 + j * 0.32, 0);
          o.rotation.z = sin(j * 9) * 0.12;
          b.add(o);
        }
        b.position.set(x + 10.8, 0, s * 1.3);
        b.visible = false;
        scene.add(b);
        out.boards.push({ g: b, i, s, w: [x + 10.2, x + 11.4, s * 1.3 - 0.06, s * 1.3 + 0.06] });
      }
    }
    weld(own);
    nodes['m' + N] = [E + 1.5, 0];
  }
  // 5. a small room with one stuck door
  {
    const X = HIDE;
    plane('floor', X - 3.5, X + 3.5, -3, 3);
    ceil(X - 3.5, X + 3.5, -3, 3);
    wall(1, X - 3.5, -3, 3, [[0, 1.2]]);
    wall(1, X + 3.5, -3, 3, [[0, 1.2]]);
    wall(0, -3, X - 3.5, X + 3.5);
    wall(0, 3, X - 3.5, X + 3.5);
    lamp(X + 3.1, -2.6, 2, 7);
    cupboard(X + 0.6, 2.74, PI);
    urn(X - 2.9, -2.5, 0.8);
    urn(X + 2.9, 2.4, PI + 0.8);
    box('timber', 1.5, 0.05, 1, X - 0.3, 0.47, -1.2);
    for (const a of [-1, 1])
      for (const b of [-1, 1]) {
        box('dark', 0.06, 0.46, 0.06, X - 0.3 + a * 0.69, 0.23, -1.2 + b * 0.44);
        k.solids.push(ring(X - 0.3 + a * 0.69, -1.2 + b * 0.44, 0.035));
      }
    spot('table', 'Hide under the table', X - 0.3, -1.2, 0.1, [X - 0.3, 0.26, -1.25]);
  }
  buildLab(k);
  return out;
}
