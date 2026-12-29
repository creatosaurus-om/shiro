// The lane at a dog's height: puddles that answer a drop and a paw, moths, toads, fireflies, and what people leave behind.
import * as THREE from 'three';
import { kit } from './lane.js';
const { sin, cos, PI, abs, min, max, hypot, atan2, floor } = Math,
  X0 = 100,
  std = (color, roughness = 0.8, o = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...o }),
  thin = { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 },
  r1 = (n) => (((sin(n * 91.7) * 43758.5) % 1) + 1) % 1;
export function laneLife(root, lamps, road) {
  const G = new THREE.Group(),
    o = new THREE.Object3D(),
    many = (g, m, n) => {
      const I = new THREE.InstancedMesh(g, m, n);
      I.frustumCulled = false;
      G.add(I);
      return I;
    },
    put = (I, i, x, y, z, ry, rz, s) => {
      o.position.set(x, y, z);
      o.rotation.set(0, ry, rz);
      o.scale.setScalar(s);
      o.updateMatrix();
      I.setMatrixAt(i, o.matrix);
      I.instanceMatrix.needsUpdate = true;
    },
    flat = (r, n) => new THREE.CircleGeometry(r, n).rotateX(-PI / 2);
  G.position.x = X0;
  root.add(G);
  // rings on the wet places of the road itself: six at a time (x, z, age)
  const rings = Array.from({ length: 6 }, () => new THREE.Vector3(0, 0, 9)),
    mir = road.onBeforeCompile;
  road.onBeforeCompile = (s) => {
    mir(s);
    s.uniforms.uR = { value: rings };
    const V = '#include <common>\nvarying vec2 vW;';
    s.vertexShader = s.vertexShader
      .replace('#include <common>', V)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=(modelMatrix*vec4(position,1.)).xz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', V + 'uniform vec3 uR[6];').replace(
      '#include <normal_fragment_maps>',
      `#include <normal_fragment_maps>
      vec2 rq=vec2(0.);for(int i=0;i<6;i++){vec2 d=vW-uR[i].xy;float l=length(d)+.001,a=uR[i].z,f=l-a*.32;rq+=d/l*sin(f*75.)*exp(-abs(f)*16.-a*1.9);}
      normal=normalize(normal+(viewMatrix*vec4(rq.x,0.,rq.y,0.)).xyz*.8*pow(1.-roughnessFactor,2.));`,
    );
  };
  road.customProgramCacheKey = () => 'lane';
  let t = 0,
    rn = 0,
    lx = 0,
    lz = 0;
  const ring = (x, z) => rings[rn++ % 6].set(x + X0, z, 0),
    // drops from the awning, the spout of the pump, the wires [x, height, z, every]
    DR = [[-1.62, 3.2, 3.1, 1.7], [-1.66, 3.2, 4.2, 2.3], [-2.4, 0.57, -13.1, 1.3]].concat([[2.6, -7.2], [1.3, -19.4], [2.5, -28.4], [0.9, -38.6], [3.1, -50.4], [1.6, -65], [2, -80]].map((p, i) => [p[0], 4.5, p[1], 2.6 + i * 0.37])), // prettier-ignore
    drops = many(new THREE.SphereGeometry(0.008, 6, 5).scale(1, 2.6, 1), std(0xbfd0dc, 0.1), DR.length),
    fell = [],
    // moths at every lamp, the fifth on its back on the road; around it the wings that termites shed in the first rain
    L = lamps.filter((l) => !l.shop && !l.porch),
    moths = many(flat(0.032, 5).translate(0.027, 0, 0), new THREE.MeshBasicMaterial({ color: 0x9a8262, side: 2 }), L.length * 10), // prettier-ignore
    shed = many(flat(0.013, 5).scale(1, 1, 0.34), std(0xb3a48a, 0.25), L.length * 70);
  L.forEach((l, j) => {
    for (let i = 0; i < 70; i++) {
      const r = 0.15 + 1.3 * r1(i + j * 80);
      put(shed, j * 70 + i, l.x - X0 + cos(i * 2.4) * r, 0.016, l.z + sin(i * 2.4) * r, i * 1.7, 0.1, 0.7 + 0.6 * r1(i)); // prettier-ignore
    }
  });
  // fireflies on the slope below. Where somebody walks down there, they go dark; near the haveli there are none
  const fp = [],
    u = { uT: { value: 0 }, uZ: { value: 99 }, uH: { value: 700 } };
  for (let i = 0; i < 150; i++) fp.push(-4.2 - r1(i) * 6, 0.2 + r1(i + 300) * 2, -9.5 - r1(i + 600) * 60);
  const flies = new THREE.Points(
    new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(fp, 3)),
    new THREE.ShaderMaterial({
      uniforms: u,
      transparent: true,
      depthWrite: false,
      blending: 2,
      vertexShader: `uniform float uT,uZ,uH;varying float k;void main(){float s=fract(position.x*7.3)*40.;vec4 v=modelViewMatrix*vec4(position+vec3(sin(uT*.31+s),.3*sin(uT*.5+s*2.),sin(uT*.23+s*3.))*.6,1.);
      k=pow(max(0.,sin(uT*(1.1+fract(s)*.7)+s)),3.)*smoothstep(4.,8.,abs(position.z-uZ))*exp(v.z*.045);gl_Position=projectionMatrix*v;gl_PointSize=max(3.,uH*.1/-v.z);}`,
      fragmentShader: 'varying float k;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(vec3(.62,1.,.22)*k*(smoothstep(.35,0.,d)*1.6+.25*pow(max(0.,1.-d),2.)),1.);}', // prettier-ignore
    }),
  );
  flies.frustumCulled = false;
  flies.layers.set(1);
  G.add(flies);
  // toads: their throats go, and they hop off when a dog comes too near
  const skin = std(0x5a4a30, 0.42),
    pale = std(0x9a8a62, 0.45),
    eye = std(0x0a0805, 0.06),
    toads = [[-1.75, -11.7, 1], [2.2, -29.8, 2.6], [1.9, -51.8, 0.3], [0.7, -74.6, 4]].map(([x, z, a]) => { // prettier-ignore
      const k = kit(),
        q = new THREE.Group(),
        b = new THREE.Mesh(new THREE.SphereGeometry(0.021, 12, 8), pale);
      k.ball(skin, 0.05, 0, 0.042, 0, 0.95, 0.68, 1.15);
      k.ball(skin, 0.034, 0, 0.056, 0.05, 1.15, 0.7, 1);
      for (const s of [-1, 1]) {
        k.ball(skin, 0.012, s * 0.024, 0.077, 0.052);
        k.ball(eye, 0.009, s * 0.03, 0.079, 0.055);
        k.ball(skin, 0.026, s * 0.045, 0.026, -0.032, 0.6, 0.8, 1.5);
        k.tube(skin, [[s * 0.036, 0.04, 0.03], [s * 0.056, 0.02, 0.045], [s * 0.05, 0.004, 0.066]], 0.008, 5, 5); // prettier-ignore
      }
      b.position.set(0, 0.04, 0.066);
      q.add(k.done(), b);
      q.position.set(x, 0.012, z);
      q.rotation.y = a;
      G.add(q);
      return { q, b, x, z, a, h: 1, w: 0 };
    });
  // chalk squares for a hopping game, nearly washed away; the stone still lies in the fourth
  const K = kit(),
    F = kit(),
    chalk = std(0xb9bdb6, 1, { ...thin, opacity: 0.34 }),
    rice = std(0xd8d2c2, 1, { ...thin, opacity: 0.85 }),
    line = (x, z, w, d) => F.put(chalk, new THREE.PlaneGeometry(w, d).rotateX(-PI / 2).translate(x, 0.013, z)),
    dot = (x, z, a, b) => F.put(rice, flat(1, 12).scale(a, 1, b).translate(x, 0.014, z));
  for (let r = 0; r < 7; r++)
    for (const c of r === 2 || r === 4 ? [-0.21, 0.21] : [0]) {
      const z = -52.6 - r * 0.42;
      line(2.5 + c, z, 0.42, 0.028);
      if (r < 6) for (const s of [-1, 1]) line(2.5 + c + s * 0.21, z - 0.21, 0.024, 0.4);
    }
  K.ball(skin, 0.028, 2.36, 0.018, -54, 1.2, 0.6, 1);
  // small feet in rice paste walk in at every door, for luck. At the haveli they walk out
  for (const [z, d, n] of [[-43.4, 1, 4], [-56.2, 1, 4], [-84.1, -1, 7]]) // prettier-ignore
    for (let i = 0; i < n; i++) {
      const x = 3.86 - i * 0.24,
        s = i % 2 ? 1 : -1,
        q = z + s * 0.075;
      dot(x + d * 0.035, q, 0.042, 0.032);
      dot(x - d * 0.04, q, 0.036, 0.024);
      for (let j = 0; j < 5; j++) dot(x + d * (0.095 - 0.006 * abs(j - 1)), q + s * d * (j - 2) * 0.016, 0.01, 0.007); // prettier-ignore
    }
  // Mr. Sato puts out milk and a roti for a white dog, every night
  K.turn(std(0xa9adb0, 0.25, { metalness: 0.9, side: 2 }), [[0, 0.006], [0.05, 0.004], [0.075, 0.045], [0.08, 0.045], [0.054, 0]], -2.72, 0.02, 3.62); // prettier-ignore
  K.disc(std(0xe6e2d6, 0.3), 0.066, 0.003, -2.72, 0.05, 3.62, 'y');
  K.disc(std(0xb98f56, 0.95), 0.075, 0.007, -2.66, 0.03, 3.83, 'y');
  // clay cups, dropped where the tea was finished
  for (const [x, z, a] of [[3.62, -32.5, 1.5], [3.48, -33.9, 0], [3.3, -32.1, 1.6]]) // prettier-ignore
    K.put(std(0x8a4e30, 0.9, { side: 2 }), new THREE.LatheGeometry([[0, 0.004], [0.022, 0], [0.036, 0.065], [0.02, 0.008]].map((p) => new THREE.Vector2(...p)), 12).rotateX(a).rotateY(x * 9).translate(x, a ? 0.045 : 0.01, z)); // prettier-ignore
  // last week's lemon and chillies against the evil eye, thrown into the road
  K.ball(std(0xc9b02c, 0.5), 0.028, -0.9, 0.02, 1.5, 1, 0.7, 1);
  for (let i = 0; i < 7; i++) K.put(std(i % 3 ? 0x3d6a24 : 0x9a1c12, 0.4), new THREE.ConeGeometry(0.009, 0.085, 6).rotateX(PI / 2).rotateY(i * 2).translate(-0.86 + i * 0.026, 0.016, 1.46 + 0.03 * (i % 2))); // prettier-ignore
  G.add(K.done(), F.done(false));
  // every frame; walker: where on the slope somebody is walking, or 99
  return (dt, D, hana, walker) => {
    if (!root.visible) return;
    t += dt;
    const x = D.x - X0,
      z = D.z;
    for (const r of rings) r.z += dt;
    if (hypot(x - lx, z - lz) > 0.24) {
      lx = x;
      lz = z;
      ring(x, z);
      if (hana.v > 0.3) ring(hana.x - X0, hana.z);
    }
    DR.forEach(([a, h, b, p], i) => {
      const q = t / p + i * 0.37,
        f = (q % 1) * p,
        y = h - 4.9 * max(0, f - 0.5) ** 2;
      put(drops, i, a, y, b, 0, 0, y > 0 ? min(1, f * 2) : 0);
      if (y < 0 && fell[i] !== floor(q)) {
        fell[i] = floor(q);
        ring(a, b);
      }
    });
    L.forEach((l, j) => {
      for (let i = 0; i < 5; i++) {
        const s = j * 7 + i * 2.7,
          c = l.l.position,
          down = i === 4,
          fit = max(0, sin(t * 0.9 + s)),
          r = down ? 0.5 : 0.16 + 0.22 * abs(sin(t * 1.3 + s)),
          a = down ? s : t * (2.6 + r1(s)) * (i % 2 ? 1 : -1) + s,
          up = down ? 0.15 + 0.7 * abs(sin(t * 31)) * fit : 1.1 * sin(t * 38 + s);
        for (const w of [0, PI]) put(moths, (j * 5 + i) * 2 + (w ? 1 : 0), c.x - X0 + cos(a) * r, down ? 0.022 : c.y - (i === 3 ? 1.6 : 0) + (i === 3 ? 0.9 : 0.24) * sin(t * 1.9 + s * 3) + 0.05 * sin(t * 17 + s), c.z + sin(a) * r, w + (down ? s + 2 * sin(t * 0.9 + s) : -a), up, down || l.on > 0.3 ? 1 : 0); // prettier-ignore
      }
    });
    u.uT.value = t;
    u.uZ.value = walker;
    u.uH.value = innerHeight;
    for (const q of toads) {
      const p = q.q.position,
        d = hypot(p.x - x, p.z - z);
      q.b.scale.setScalar(1 + 0.22 * sin(t * 9 + q.x));
      if (q.h < 1) {
        q.h = min(1, q.h + dt / 0.36);
        p.x = max(-2.75, min(4.1, p.x + sin(q.a) * 1.35 * dt));
        p.z += cos(q.a) * 1.35 * dt;
        p.y = 0.012 + 0.68 * q.h * (1 - q.h);
        q.q.rotation.x = q.h < 1 ? -0.7 * cos(q.h * PI) : 0;
        if (q.h === 1) ring(p.x, p.z);
      } else if ((q.w -= dt) < 0 && d < 1.7) {
        // away from him, and out of the middle of the road
        q.q.rotation.y = q.a = atan2(p.x - x + (p.x > 0.8 ? 0.6 : -0.6), p.z - z);
        q.h = 0;
        q.w = 0.12 + r1(t) * 0.5;
      } else if (d > 26) p.set(q.x, 0.012, q.z);
    }
  };
}
