// The small life of the courtyard: what rain does to it, who still brings things, and what will not lie still.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { pU } from './gfx.js';
import { sari } from './keepsakes.js';
const { sin, cos, PI, min, max, hypot, atan2 } = Math;
const TL = [7, 7.4]; // the tulsi

export function gardenBits(house, foxes, D) {
  let sd = 977;
  const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647,
    G = new THREE.Group(),
    m = house.mats,
    std = (color, roughness, o) => new THREE.MeshStandardMaterial({ color, roughness, ...o }),
    wet = std(0xffffff, 0.32, { vertexColors: true, side: 2 }), // everything small and wet is one mesh
    mesh = (g, mat, to = G) => {
      const o = new THREE.Mesh(g, mat);
      o.receiveShadow = true;
      to.add(o);
      return o;
    };
  house.garden.add(G);
  // shapes with their colour, collected and merged
  let bag = [];
  const c = new THREE.Color(),
    add = (g, hex, x, y, z, rx = 0, ry = 0, rz = 0) => {
      g = (g.index ? g.toNonIndexed() : g).rotateX(rx).rotateZ(rz).rotateY(ry).translate(x, y, z);
      const n = g.attributes.position.count,
        a = new Float32Array(n * 3);
      c.set(hex);
      for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
      g.setAttribute('color', new THREE.BufferAttribute(a, 3));
      g.deleteAttribute('uv');
      bag.push(g);
    },
    done = (to = G) => {
      const o = mesh(mergeGeometries(bag), wet, to);
      bag = [];
      return o;
    },
    ball = (r, sx = 1, sy = 1, sz = 1) => new THREE.SphereGeometry(r, 8, 6).scale(sx, sy, sz),
    // a fallen leaf: pointed at both ends, folded along its rib, its edge lifted
    leaf = (l, w, hex, x, y, z) => {
      const g = new THREE.PlaneGeometry(w, l, 2, 4),
        p = g.attributes.position,
        up = 0.05 + rnd() * 0.22;
      for (let i = 0; i < p.count; i++) {
        const t = p.getY(i) / l + 0.5,
          u = p.getX(i) / w;
        p.setXYZ(i, p.getX(i) * sin(PI * (0.06 + t * 0.9)) ** 0.8, p.getY(i), Math.abs(u) * w * up * 2 + (t - 0.5) ** 2 * l * up);
      }
      g.computeVertexNormals();
      add(g, hex, x, y, z, -PI / 2, rnd() * 6.3);
    },
    marigold = (x, y, z, r = 0.022, hex = 0xb8590c) => {
      add(ball(r, 1, 0.55, 1), hex, x, y + r * 0.4, z);
      for (let i = 0; i < 9; i++)
        add(ball(r * 0.42, 1, 0.5, 0.7), i % 3 ? hex : 0xc97a12, x + cos(i * 0.7) * r * 0.95, y + r * 0.35, z + sin(i * 0.7) * r * 0.95);
    };

  /* wet leaves: blown against the step, the stones, the feet of things, and over the grave */
  const L = [0x3a2412, 0x5a3a16, 0x27200f, 0x6b4a14, 0x2c3216, 0x4a1d10];
  for (const [n, x, z, w, d, y] of [
    [26, 4.4, 9, 2.2, 7.4, 0.008],
    [24, 0.5, 5.8, 12, 0.35, 0.008],
    [16, 7, 7.4, 1.7, 1.7, 0.008],
    [20, -6.4, 10.2, 2.6, 2, 0.008],
    [16, -5, 8.6, 8, 5, 0.008],
    [10, 4.4, 13.3, 2.4, 0.5, 0.034],
  ])
    for (let i = 0; i < n; i++)
      leaf(0.05 + rnd() * 0.06, 0.028 + rnd() * 0.03, L[(rnd() * 6) | 0], x + (rnd() - 0.5) * w, y + rnd() * 0.006, z + (rnd() - 0.5) * d);

  /* the tulsi is still cared for: red thread round the stand, flowers on its ledge */
  const [tx, tz] = TL;
  for (let i = 0; i < 5; i++)
    add(new THREE.TorusGeometry(0.292, 0.0035, 5, 4), 0x8f1210, tx, 0.5 + i * 0.013, tz, PI / 2, PI / 4, (rnd() - 0.5) * 0.03);
  marigold(tx + 0.09, 0.43, tz - 0.29);
  marigold(tx - 0.1, 0.43, tz - 0.26, 0.018);
  // three fingers of sindoor on its white face, at the height of a child's hand
  for (const i of [-1, 0, 1]) add(ball(0.011, 1, 2.1 - i * i * 0.3, 0.16), 0x8c140c, tx + 0.09 + i * 0.026, 0.605, tz - 0.201);

  /* claws. Low on the pillar beside the door, and on the byre: Yuki's, as high as Shiro reaches. Above them a man's five nails */
  const raw = 0x8a6a45,
    claw = (x, y, z, n, w, l, lean) => {
      for (let i = 0; i < n; i++) {
        const k = l * (0.7 + 0.3 * sin(((i + 0.7) / n) * PI));
        add(new THREE.ConeGeometry(0.0045, k, 4).scale(1, 1, 0.35), i % 2 ? raw : 0x6d4f30, x + (i - (n - 1) / 2) * w, y - rnd() * 0.02, z, PI, 0, lean);
      }
    };
  for (const [x, y, a] of [
    [1.88, 0.37, 0.1],
    [1.92, 0.36, -0.14],
  ])
    claw(x, y, 5.597, 4, 0.013, 0.12, a);

  /* rice for the birds, dry under the eaves, and the ants that carry it home */
  for (let i = 0; i < 46; i++) {
    const a = rnd() * 6.3,
      r = rnd() ** 1.6 * 0.13;
    add(ball(0.0035, 1, 0.8, 2.4), 0xb8ae96, 3.05 + cos(a) * r, 0.03, 5.12 + sin(a) * r, 0, rnd() * 6);
  }
  done();

  const antG = [];
  for (const [z, r] of [
    [-0.0055, 0.0034],
    [0, 0.002],
    [0.005, 0.0026],
  ])
    antG.push(new THREE.SphereGeometry(r, 6, 5).scale(0.8, 0.8, 1.3).translate(0, 0.004, z));
  for (const s of [-1, 1])
    for (const q of [-1, 0, 1])
      antG.push(new THREE.BoxGeometry(0.0075, 0.0008, 0.0008).rotateZ(-s * 0.5).rotateY(s * q * -0.6).translate(s * 0.0045, 0.0028, q * 0.0025));
  const NA = 34,
    ants = new THREE.InstancedMesh(mergeGeometries(antG.map((g) => g.toNonIndexed())), std(0x120a06, 0.4), NA),
    O = new THREE.Object3D(),
    road = (q) => [3.05 - q * 2.2, 5.09 + sin(q * 9) * 0.035 - q * q * 0.26]; // from the rice to a crack in the wall
  ants.frustumCulled = false;
  G.add(ants);

  /* a snail on its way from the path to the tulsi, and the silver it leaves */
  const snail = new THREE.Group(),
    S0 = [5.25, 7.0],
    S1 = [6.5, 7.35];
  add(ball(0.011, 0.75, 0.5, 2.7), 0x54452f, 0, 0.005, 0.002);
  add(ball(0.0075, 0.8, 1, 1.2), 0x54452f, 0, 0.011, 0.028);
  for (let i = 0; i < 26; i++) {
    const a = i * 0.42,
      r = 0.017 * 0.93 ** i;
    add(ball(0.0105 * 0.94 ** i), i % 3 ? 0x6a4420 : 0x2e1a0c, 0.007 * (i / 26), 0.021 + sin(a) * r * 0.75, -0.006 - cos(a) * r * 0.8);
  }
  done(snail);
  const horns = new THREE.Group();
  for (const s of [-1, 1]) {
    add(new THREE.CylinderGeometry(0.0008, 0.0013, 0.016, 5), 0x54452f, s * 0.005, 0.008, 0.004, 0.45, 0, -s * 0.3);
    add(ball(0.0018), 0x0c0806, s * 0.0076, 0.0155, 0.0078);
  }
  done(horns);
  horns.position.set(0, 0.014, 0.03);
  snail.add(horns);
  snail.scale.setScalar(1.5);
  const sa = atan2(S1[0] - S0[0], S1[1] - S0[1]),
    slime = mesh(new THREE.PlaneGeometry(0.02, 1).rotateX(-PI / 2).translate(0, 0, 0.5), std(0x9fb0b8, 0.12, { transparent: true, opacity: 0.4, depthWrite: false }));
  slime.position.set(S0[0], 0.009, S0[1]);
  snail.rotation.y = slime.rotation.y = sa;
  G.add(snail);

  /* the line nobody took in: grandmother's white sari, and a very small kurta */
  const X0 = 6.68,
    X1 = 10.7,
    wash = [],
    line = (x) => 1.72 - 0.12 * sin((PI * (x - X0)) / (X1 - X0));
  {
    const pts = [...Array(17)].map((_, i) => {
      const x = X0 + ((X1 - X0) * i) / 16;
      return new THREE.Vector3(x, line(x), 5.62);
    });
    mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 32, 0.004, 5), m.linen);
    mesh(new THREE.CylinderGeometry(0.022, 0.028, 1.8, 9).translate(X1, 0.9, 5.62), m.dark).castShadow = true;
  }
  const hang = (o, x) => {
    const g = new THREE.Group();
    g.position.set(x, line(x), 5.62);
    g.add(o);
    G.add(g);
    wash.push({ g, p: x * 1.7 });
    return g;
  };
  const cl = (c) => std(c, 0.65, { side: 2 }),
    white = sari(1, 0.95, 1.22),
    wc = cl(0x8d8a80);
  for (const q of white.children) q.material = wc;
  hang(white, 8.75);
  {
    // the kurta: body and two short sleeves, cut flat, a dark stain that never washed out
    const s = new THREE.Shape();
    [[-0.05, 0], [-0.13, -0.015], [-0.25, -0.17], [-0.19, -0.22], [-0.125, -0.13], [-0.155, -0.52], [0.155, -0.52], [0.125, -0.13], [0.19, -0.22], [0.25, -0.17], [0.13, -0.015], [0.05, 0], [0, -0.05]].forEach(
      ([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)),
    );
    const o = new THREE.Group(),
      kc = cl(0x8c7a4c);
    for (const q of [-1, 1]) {
      const g = new THREE.ShapeGeometry(s),
        p = g.attributes.position;
      for (let i = 0; i < p.count; i++) p.setZ(i, q * (0.006 - p.getY(i) * 0.09 * (1 - (p.getX(i) / 0.3) ** 2)));
      g.computeVertexNormals();
      mesh(g, kc, o).castShadow = true;
    }
    for (const [x, y, r] of [[0.03, -0.24, 0.034], [0.055, -0.29, 0.024], [0.02, -0.33, 0.015]]) add(new THREE.CircleGeometry(r, 9), 0x2a0f0a, x, y, 0.034);
    done(o);
    hang(o, 7.75).position.y -= 0.01;
  }

  /* the byre door in the courtyard wall. It moves as if the dark behind it were breathing; come close and it stops */
  const byre = new THREE.Group(),
    leafD = new THREE.Group();
  byre.position.set(-8.6, 0, 4.785);
  G.add(byre);
  mesh(new THREE.PlaneGeometry(0.74, 1.42).translate(0, 0.71, 0), new THREE.MeshBasicMaterial({ color: 0 }), byre);
  const plk = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
  mesh(mergeGeometries([plk(0.07, 1.5, 0.07, -0.4, 0.75, 0.02), plk(0.07, 1.5, 0.07, 0.4, 0.75, 0.02), plk(0.94, 0.09, 0.09, 0, 1.5, 0.02), plk(0.8, 0.04, 0.1, 0, 0.02, 0.02)]), m.dark, byre).castShadow = true;
  leafD.position.set(-0.365, 0, 0.035);
  byre.add(leafD);
  mesh(
    mergeGeometries([0, 1, 2, 3, 4].map((i) => plk(0.138, 1.36 - (i % 3) * 0.02, 0.022, 0.073 + i * 0.146, 0.73, 0)).concat([plk(0.7, 0.08, 0.02, 0.365, 0.36, 0.02), plk(0.7, 0.08, 0.02, 0.365, 1.14, 0.02)])),
    m.timber,
    leafD,
  ).castShadow = true;
  for (const [x, y, a] of [
    [0.52, 0.27, 0.12],
    [0.57, 0.21, -0.1],
  ])
    claw(x, y, 0.013, 4, 0.014, 0.13, a);
  claw(0.5, 1.02, 0.013, 5, 0.026, 0.2, 0.1);
  done(leafD);

  /* before each lion somebody has laid a leaf plate. Only seen while the lions are */
  const gifts = new THREE.Group();
  G.add(gifts);
  foxes.forEach((f, n) => {
    const a = atan2(4.4 - f.x, 8.5 - f.z) + 0.5,
      x = f.x + sin(a) * 0.6,
      z = f.z + cos(a) * 0.6,
      at = (r, q) => [x + sin(q) * r, z + cos(q) * r];
    for (let i = 0; i < 6; i++) {
      const [u, v] = at(0.035, i * 1.05 + n);
      leaf(0.13, 0.075, 0x25381a, u, 0.012 + i * 0.001, v);
    }
    if (n === 3) {
      // one plate has been licked clean, and his small prints lead away from it
      for (let i = 0; i < 5; i++) {
        const u = x + 0.12 + i * 0.15,
          v = z - 0.05 + (i % 2) * 0.07;
        add(ball(0.013, 1, 0.12, 0.9), 0x0b0806, u, 0.008, v);
        for (const q of [-0.6, 0, 0.6]) add(ball(0.006, 1.3, 0.12, 1), 0x0b0806, u + cos(q) * 0.021, 0.008, v + sin(q) * 0.021);
      }
      return;
    }
    marigold(x + 0.02, 0.02, z + 0.03, 0.026);
    marigold(x - 0.04, 0.02, z, 0.022, 0xc07a14);
    for (let i = 0; i < 22; i++) {
      const [u, v] = at(rnd() * 0.07, rnd() * 6);
      add(ball(0.0035, 1, 0.8, 2.3), 0xb8ae96, u, 0.02, v, 0, rnd() * 6);
    }
    // a dead lamp with rain in it
    add(new THREE.CylinderGeometry(0.034, 0.018, 0.02, 14), 0x6e2f1a, x - 0.09, 0.012, z + 0.08);
    add(new THREE.CircleGeometry(0.028, 14), 0x101418, x - 0.09, 0.0228, z + 0.08, -PI / 2);
  });
  done(gifts);

  /* drops from the eaves, the washing and the tulsi, each on its own place, and the ring each of them makes */
  const spots = [];
  for (let i = 0; i < 62; i++) spots.push([-7.6 + i * 0.29 + rnd() * 0.16, 2.5, 5.99 + rnd() * 0.05, 0.012]);
  for (let i = 0; i < 5; i++) spots.push([8.35 + i * 0.2, 0.42, 5.66, 0.012]);
  for (const [x, z] of [[-0.27, -0.27], [0.27, -0.27], [0.05, -0.28]]) spots.push([tx + x, 0.74, tz + z, 0.105]);
  const NS = spots.length,
    P = new Float32Array(NS * 24),
    A = new Float32Array(NS * 32),
    U = new Float32Array(NS * 16),
    I = [];
  spots.forEach(([x, y, z, y0], i) => {
    const w = [rnd(), 0.7 + rnd() * 0.9];
    for (let k = 0; k < 8; k++) {
      const j = i * 8 + k;
      P.set([x, y0, z], j * 3);
      A.set([y - y0, w[0], w[1], k < 4 ? 0 : 1], j * 4);
      U.set([k % 2 ? 1 : -1, k % 4 > 1 ? 1 : -1], j * 2);
    }
    for (const b of [0, 4]) I.push(i * 8 + b, i * 8 + b + 1, i * 8 + b + 2, i * 8 + b + 2, i * 8 + b + 1, i * 8 + b + 3);
  });
  const dg = new THREE.BufferGeometry();
  dg.setAttribute('position', new THREE.BufferAttribute(P, 3));
  dg.setAttribute('a', new THREE.BufferAttribute(A, 4));
  dg.setAttribute('q', new THREE.BufferAttribute(U, 2));
  dg.setIndex(I);
  const drops = mesh(
    dg,
    new THREE.ShaderMaterial({
      uniforms: pU,
      transparent: true,
      depthWrite: false,
      side: 2,
      blending: THREE.AdditiveBlending,
      vertexShader: `attribute vec4 a;attribute vec2 q;uniform float uT,uRain,uDog,uOn;varying vec3 v;
void main(){float c=a.z*2.2,t=mod(uT+a.y*19.,c),h=sqrt(a.x/4.9),e=t-h;vec3 p=position;float k;
 if(a.w<.5){p.y+=max(0.,a.x-4.9*t*t);k=step(t,h)*.75;vec3 r=normalize(vec3(viewMatrix[0][0],0.,viewMatrix[2][0]));p+=r*q.x*.005+vec3(0.,q.y*(.006+.04*t),0.);}
 else{p.xz+=q*.16;k=step(0.,e)*(1.-smoothstep(.1,.75,e))*.6;}
 v=vec3(q,max(0.,e));if(k<.01)p.y=-9.;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
 v.z=a.w<.5?-k:v.z+1.;}`,
      fragmentShader: `uniform float uRain,uDog,uOn;varying vec3 v;void main(){float a;if(v.z<0.)a=-v.z*(1.-abs(v.x))*(1.-abs(v.y));
 else{float e=v.z-1.,r=length(v.xy),R=e*1.25;a=(smoothstep(.09,0.,abs(r-R)))*(1.-smoothstep(.1,.72,e))*step(r,1.)*.55;}
 gl_FragColor=vec4(vec3(.55,.66,.85)*a*(.45+.55*uRain)*(1.-.4*uDog),1.);}`,
    }),
  );
  drops.frustumCulled = false;
  drops.receiveShadow = false;
  drops.layers.set(1);

  /* once a picture, and only while the garden is drawn */
  let last = -1,
    walk = 0,
    fear = 0,
    calm = 1,
    air = 0;
  drops.onBeforeRender = () => {
    const t = pU.uT.value,
      dt = min(0.1, max(0, t - last));
    if (t === last) return;
    last = t;
    gifts.visible = foxes[0].g.visible;
    // gusts: a slow swell with small ones on it
    const w = (0.5 + 0.5 * sin(t * 0.31)) * (0.6 + 0.4 * sin(t * 0.83 + 1)) * (0.35 + 0.65 * pU.uRain.value);
    for (const q of wash) q.g.rotation.x = 0.05 + w * 0.26 + sin(t * 1.9 + q.p) * (0.025 + w * 0.07);
    // the door: four seconds a breath, in quicker than out
    const near = hypot(D.x + 8.4, D.z - 5) < 1.7 && D.x < 50;
    calm += ((near ? 0 : 1) - calm) * min(1, dt * (near ? 5 : 0.5));
    air += dt * 1.5 * (0.2 + 0.8 * calm);
    leafD.rotation.y = -0.13 - (0.5 + 0.5 * sin(air + 0.45 * sin(air))) * 0.21 * calm;
    // the snail draws in its horns when a wet nose comes
    fear += ((hypot(D.x - snail.position.x, D.z - snail.position.z) < 0.55 ? 1 : 0) - fear) * min(1, dt * 4);
    walk = min(1.28, walk + dt * 0.0035 * (1 - fear));
    const s = 0.12 + walk;
    snail.position.set(S0[0] + sin(sa) * s, 0.01, S0[1] + cos(sa) * s);
    horns.scale.setScalar(1 - 0.8 * fear);
    slime.scale.z = s;
    for (let i = 0; i < NA; i++) {
      const home = i % 2,
        q = (i / NA + t * (0.011 + (i % 3) * 0.0012)) % 1,
        k = home ? q : 1 - q,
        [x, z] = road(k),
        [x2, z2] = road(k + (home ? 0.01 : -0.01)),
        off = (home ? 0.009 : -0.009);
      O.position.set(x, 0.0265, z + off);
      O.rotation.set(0, atan2(x2 - x, z2 - z) + sin(t * 9 + i) * 0.18, 0);
      O.updateMatrix();
      ants.setMatrixAt(i, O.matrix);
    }
    ants.instanceMatrix.needsUpdate = true;
  };
}
