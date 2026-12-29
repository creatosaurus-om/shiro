// The knife, the cars, blood, and how a figure burns away into the dark. The people themselves are in real.js.
import * as THREE from 'three';
import { mix, smooth, clamp } from './sdf.js';
const { abs, sin, cos, max, min, sqrt, PI } = Math;
const ball = (r, mat, parent, at, s = [1, 1, 1]) => {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 20, 14), mat);
  m.position.set(...at);
  m.scale.set(...s);
  parent.add(m);
  return m;
};
// lets a whole figure burn away into the dark, from a noise field
const raw = new WeakMap(); // material > its shader hook before it became a ghost's
export function ghostly(p) {
  const u = { value: 1 },
    seen = new Set(),
    copy = new Map();
  p.root.traverse((o) => {
    let m = o.material;
    if (!m || seen.has(m) || m.colorWrite === false) return;
    if (raw.has(m)) {
      // shared with another ghost (a knife copied along with the hand): this one gets its own, or they fade together
      if (!copy.has(m)) {
        const c = m.clone();
        c.defines = { ...m.defines }; // clone() forgets them, and they keep the programs apart
        c.onBeforeCompile = raw.get(m);
        copy.set(m, c);
      }
      m = o.material = copy.get(m);
      if (seen.has(m)) return;
    }
    seen.add(m);
    raw.set(m, m.onBeforeCompile);
    const old = m.onBeforeCompile,
      k = m.userData.wet ? 1 : 0;
    m.customProgramCacheKey = () => 'ghost' + k + m.type;
    m.onBeforeCompile = (s, r) => {
      old.call(m, s, r);
      s.uniforms.uD = u;
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vG; varying float vH;')
        .replace(
          '#include <project_vertex>',
          '#include <project_vertex>\nvG=(modelMatrix*vec4(transformed,1.)).xyz; vH=clamp(transformed.y/1.85,0.,1.);',
        );
      s.fragmentShader = s.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
    varying vec3 vG; varying float vH; uniform float uD; float gh(vec3 p){return fract(sin(dot(p,vec3(12.98,78.23,37.72)))*43758.5);} float gn3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(gh(i),gh(i+vec3(1,0,0)),f.x),mix(gh(i+vec3(0,1,0)),gh(i+vec3(1,1,0)),f.x),f.y),mix(mix(gh(i+vec3(0,0,1)),gh(i+vec3(1,0,1)),f.x),mix(gh(i+vec3(0,1,1)),gh(i+vec3(1,1,1)),f.x),f.y),f.z);} float gE;`,
        )
        .replace(
          '#include <clipping_planes_fragment>',
          '#include <clipping_planes_fragment>\n gE=(uD*1.32-.14)-((1.-clamp(vH,0.,1.))*.78+(gn3(vG*7.)*.6+gn3(vG*23.)*.4)*.32); if(gE<0.)discard;',
        )
        .replace(
          '#include <dithering_fragment>',
          '#include <dithering_fragment>\n gl_FragColor.rgb*=1.-smoothstep(.14,0.,gE)*step(uD,.985);',
        );
    };
    m.needsUpdate = true;
  });
  return u;
}
/* ---------- the knife: a village butcher's, long, ground thin by sixty years of whetstone ----------
   The guard end of the handle is at 0, the blade runs along +y, its edge toward +x. A fist fits the handle: tools/grasp.mjs knows its shape. */
const BL = 0.285, // length of the blade
  HL = 0.128; // of the handle
export const handle = (y) => {
  // half its width (in the plane of the blade) and half its thickness
  const u = clamp(-y / HL),
    r = sqrt(1 - max(0, (u - 0.93) / 0.07) ** 2 * 0.75) * (0.86 + 0.14 * smooth(0, 0.05, u));
  return [
    (0.015 + 0.0022 * sin(PI * smooth(0.1, 0.8, u)) + 0.0034 * smooth(0.76, 0.95, u)) * r,
    (0.0114 + 0.002 * sin(PI * u) + 0.0008 * smooth(0.8, 0.95, u)) * r,
  ];
};
const hsh = (x, y) => {
    const s = sin(x * 127.1 + y * 311.7) * 43758.5453;
    return s - Math.floor(s);
  },
  nz = (x, y) => {
    const a = Math.floor(x),
      b = Math.floor(y),
      u = smooth(0, 1, x - a),
      v = smooth(0, 1, y - b);
    return mix(mix(hsh(a, b), hsh(a + 1, b), u), mix(hsh(a, b + 1), hsh(a + 1, b + 1), u), v);
  },
  fb = (x, y) => nz(x, y) * 0.55 + nz(x * 2.1 + 7, y * 2.1) * 0.3 + nz(x * 4.3, y * 4.3 + 5) * 0.15;
// a pair of maps from f(u, v) -> [r, g, b, roughness, metal]
const painted = (w, h, f) => {
  const a = new Uint8Array(w * h * 4),
    b = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const c = f((x + 0.5) / w, (y + 0.5) / h),
        o = (y * w + x) * 4;
      for (let k = 0; k < 3; k++) a[o + k] = 255 * clamp(c[k]) ** (1 / 2.2);
      b[o + 1] = 255 * clamp(c[3]);
      b[o + 2] = 255 * clamp(c[4]);
      a[o + 3] = b[o + 3] = 255;
    }
  return [a, b].map((d, i) => {
    const t = new THREE.DataTexture(d, w, h);
    t.magFilter = THREE.LinearFilter;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.generateMipmaps = true;
    t.anisotropy = 4;
    if (!i) t.colorSpace = THREE.SRGBColorSpace;
    t.needsUpdate = true;
    return t;
  });
};
let forge = null; // shapes, shared by every knife
function shapes() {
  if (forge) return forge;
  const mk = (P, U, ix) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
    g.setIndex(ix);
    return g;
  };
  // the blade: four strips on each side, spine to edge, and a flat back
  const N = 190,
    chips = [
      [0.13, 0.0022, 0.0035],
      [0.31, 0.0012, 0.002],
      [0.36, 0.0032, 0.0042],
      [0.52, 0.0014, 0.0022],
      [0.585, 0.0024, 0.0026],
      [0.74, 0.0018, 0.003],
      [0.89, 0.0014, 0.002],
    ],
    P = [],
    U = [],
    ix = [],
    sp = (u) => -0.0135 + 0.0085 * u ** 4,
    ed = (u, bite) => {
      let e = 0.0315 - 0.0025 * sin(PI * smooth(0.02, 0.8, u)) - 0.0365 * max(0, (u - 0.52) / 0.48) ** 2.3;
      if (bite)
        for (const [c, d, w] of chips) {
          const q = abs((u - c) * BL) / w;
          if (q < 1) e -= d * (1 - q * q) * (0.75 + 0.5 * hsh(Math.floor(u * 400), c * 9));
        }
      return max(e, sp(u) + 0.0002);
    };
  for (const s of [1, -1]) {
    const strips = [
      [0, 0.5],
      [0.5, 1],
      [1, 2],
    ]; // flat, flat, ground edge: each with its own normals, so the grind line stays sharp
    for (const [a, b] of strips) {
      const o = P.length / 3;
      for (let i = 0; i <= N; i++) {
        const u = i / N,
          x0 = sp(u),
          x2 = ed(u, 1),
          x1 = max(x0, ed(u) - 0.0095 * (1 - 0.55 * u)),
          T = 0.0019 * (1 - 0.72 * u ** 1.5),
          y = i ? u * BL : 0;
        for (const k of [a, b]) {
          const x = k <= 1 ? mix(x0, x1, k) : max(x2, x0),
            z = k === 0 ? T : k === 0.5 ? T * 0.93 : k === 1 ? T * 0.72 : 0.00008;
          P.push(min(x, max(x2, x0)), y, s * z);
          U.push(u, k <= 1 ? k * 0.7 : 1);
        }
        if (i < N) {
          const q = o + i * 2;
          s > 0
            ? ix.push(q, q + 1, q + 2, q + 1, q + 3, q + 2)
            : ix.push(q, q + 2, q + 1, q + 1, q + 2, q + 3);
        }
      }
    }
  }
  // back of the blade, and its heel
  let o = P.length / 3;
  for (let i = 0; i <= N; i++) {
    const u = i / N,
      T = 0.0019 * (1 - 0.72 * u ** 1.5);
    P.push(sp(u), u * BL, T, sp(u), u * BL, -T);
    U.push(u, 0.02, u, 0);
    if (i < N) ix.push(o + i * 2, o + i * 2 + 2, o + i * 2 + 1, o + i * 2 + 1, o + i * 2 + 2, o + i * 2 + 3);
  }
  o = P.length / 3;
  for (const [x, z] of [
    [sp(0), 0.0019],
    [ed(0), 0.00008],
    [sp(0), -0.0019],
  ]) {
    P.push(x, 0, z);
    U.push(0, 0.3);
  }
  ix.push(o, o + 2, o + 1);
  const blade = mk(P, U, ix);
  blade.computeVertexNormals();
  // a rounded sleeve along the handle; k: how far it stands out, t: only that half thickness (the tang)
  const sleeve = (y0, y1, n, k, t) => {
    const P = [],
      U = [],
      ix = [],
      m = 28;
    for (let i = 0; i <= n + 2; i++) {
      const e = clamp((i - 1) / n),
        y = mix(y0, y1, e),
        [w, h] = handle(y),
        c = i === 0 || i === n + 2 ? 0 : 1;
      for (let j = 0; j <= m; j++) {
        const a = (j / m) * 2 * PI,
          ca = cos(a),
          sa = sin(a),
          x = Math.sign(ca) * abs(ca) ** 0.8 * (w + k),
          z = Math.sign(sa) * abs(sa) ** 0.8 * (t || h + k);
        P.push(x * c, y, z * c);
        U.push(e, j / m);
        if (i < n + 2 && j < m) {
          const q = i * (m + 1) + j;
          ix.push(q, q + m + 1, q + 1, q + 1, q + m + 1, q + m + 2);
        }
      }
    }
    const g = mk(P, U, ix);
    g.computeVertexNormals();
    return g;
  };
  const pins = [];
  for (const y of [-0.024, -0.062, -0.1]) {
    const g = new THREE.CylinderGeometry(0.0033, 0.0033, handle(y)[1] * 2 + 0.0007, 14);
    g.rotateX(PI / 2);
    g.translate(0, y, 0);
    pins.push(g);
  }
  const thread = [...Array(7)].map((_, i) => {
    const y = -0.0035 - i * 0.0021,
      [w, h] = handle(y),
      g = new THREE.TorusGeometry(1, 0.075, 6, 26);
    g.rotateX(PI / 2 + 0.03 * sin(i * 5));
    g.scale(w + 0.0008, 0.0165, h + 0.0008);
    g.translate(0, y, 0);
    return g;
  });
  return (forge = {
    blade,
    wood: sleeve(-HL, 0, 40, 0, 0),
    tang: sleeve(-HL - 0.0004, 0.0016, 40, 0.0005, 0.0014),
    pins,
    thread,
  });
}
let steels = null;
export function makeKnife(glow) {
  const g = new THREE.Group(),
    S = shapes();
  if (!steels) {
    // u along the blade, v from the spine (0) over the grind line (0.7) to the edge (1)
    const steel = (old) =>
      painted(512, 64, (u, v) => {
        const grind = smooth(0.68, 0.72, v),
          n = fb(u * 26, v * 5),
          sc = nz(u * 7 + v * 60, v * 300) * 0.5 + nz(u * 300 + v * 40, v * 9) * 0.5, // whetstone marks
          forged = (1 - grind) * smooth(0.62, 0.1, v + n * 0.3), // the black skin of the forge near the spine
          rust = smooth(
            0.42,
            0.86,
            fb(u * 46 + 9, v * 7 + 3) +
              0.14 * smooth(0.25, 0, u) -
              0.16 * grind +
              0.1 * (nz(u * 260, v * 46) - 0.5),
          ),
          L = mix(mix(0.3, 0.2, n), 0.82, grind) * (0.78 + 0.36 * sc) * (1 - 0.72 * forged);
        let c = [L, L * 1.01, L * 1.03, mix(0.44, 0.2, grind) + 0.22 * sc + 0.2 * forged, 1];
        const over = (k, q) => (c = c.map((x, i) => mix(x, q[i], k)));
        over(rust * (old ? 0.45 : 0.62), [0.05 + 0.035 * n, 0.02 + 0.008 * n, 0.008, 0.85, 0.25]);
        if (!old) {
          // blood that dried in runs from the edge, thick at the point and at the heel, never wiped off
          const run = fb(u * 34, 1.5) * 0.85 + 0.55 * smooth(0.62, 1, u) + 0.35 * smooth(0.12, 0, u),
            b = smooth(0.88, 0.97, run * 0.72 + v * 0.55 + (fb(u * 60, v * 12) - 0.5) * 0.35);
          over(b * 0.94, [0.026 + 0.03 * n, 0.0015, 0.0015, 0.3 + 0.35 * n, 0.05]);
        }
        return c;
      });
    const wood = painted(256, 64, (u, v) => {
      const gr = fb(u * 5, v * 34) * 0.7 + 0.3 * nz(u * 60, v * 90),
        dirt = fb(u * 9 + 4, v * 6),
        k = (0.35 + 0.8 * gr) * (1 - 0.6 * smooth(0.42, 0.7, dirt));
      return [0.13 * k, 0.062 * k, 0.03 * k, 0.5 + 0.3 * gr - 0.16 * smooth(0.45, 0.7, dirt), 0];
    });
    steels = { killer: steel(0), rite: steel(1), wood };
  }
  const std = ([map, r], o) =>
      new THREE.MeshStandardMaterial({
        map,
        roughnessMap: r,
        metalnessMap: r,
        metalness: 1,
        roughness: 1,
        ...o,
      }),
    m = std(
      glow ? steels.rite : steels.killer,
      glow
        ? { emissive: 0xffa860, emissiveMap: steels.rite[0], emissiveIntensity: 0.16, color: 0xfff2dc }
        : {},
    );
  const add = (q, mat) => {
    const o = new THREE.Mesh(q, mat);
    o.castShadow = o.receiveShadow = true;
    g.add(o);
  };
  add(S.blade, m);
  add(S.tang, m);
  add(S.wood, std(steels.wood, { color: glow ? 0xd86a50 : 0xa39584 }));
  const brass = new THREE.MeshStandardMaterial({
    color: glow ? 0xc8963c : 0x6b5228,
    metalness: 1,
    roughness: 0.42,
  });
  for (const q of S.pins) add(q, brass);
  if (glow) {
    // red thread, as it is tied on the wrist before a rite
    const red = new THREE.MeshStandardMaterial({ color: 0x9a0f12, roughness: 0.95 });
    for (const q of S.thread) add(q, red);
  }
  g.userData.hold = 'knife';
  return g;
}
// skin that turns wet and red as uB rises. mesh: the hands (or an older whole body); it is his right hand that drips
export function bloody(mesh) {
  const u = { value: 0 },
    old = mesh.material,
    m = (mesh.material = mesh.material.clone());
  m.userData.wet = 1;
  m.defines = { ...old.defines };
  m.onBeforeCompile = (s, r) => {
    old.onBeforeCompile(s, r);
    s.uniforms.uB = u;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec4 vP;')
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvP=vec4(position,skinIndex.x<16.5?1.:0.);',
      );
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec4 vP; uniform float uB; float bl;
        float bh(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
        float bn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(bh(i),bh(i+vec3(1,0,0)),f.x),mix(bh(i+vec3(0,1,0)),bh(i+vec3(1,1,0)),f.x),f.y),mix(mix(bh(i+vec3(0,0,1)),bh(i+vec3(1,0,1)),f.x),mix(bh(i+vec3(0,1,1)),bh(i+vec3(1,1,1)),f.x),f.y),f.z);}`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        // it wells up in the palm, runs down between the fingers and hangs at their tips
        float n1=bn(vP.xyz*vec3(95.,30.,95.)),n2=bn(vP.xyz*210.+7.),dn=clamp(-vP.y/.19,0.,1.);
        float amount=.55*n1+.18*n2+.30*smoothstep(-.012,.016,vP.x)+.16*dn-.35*smoothstep(-.02,.03,vP.y);
        bl=smoothstep(1.02-uB*.86,1.10-uB*.86,amount)*step(.01,uB)*vP.w;
        float rim=bl*(1.-smoothstep(1.10-uB*.86,1.24-uB*.86,amount));
        diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.060,.0015,.002),vec3(.020,.001,.001),rim),bl*(.93+.07*n2));`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,mix(.2,.45,n2*rim),bl);',
      );
  };
  return u;
}
export function makeCar(color) {
  const root = new THREE.Group(),
    s = new THREE.Shape();
  s.moveTo(-1.75, 0.3);
  s.lineTo(-1.78, 0.75);
  s.quadraticCurveTo(-1.74, 0.92, -1.5, 0.95);
  s.lineTo(-1.2, 1.0);
  s.quadraticCurveTo(-0.95, 1.46, -0.55, 1.5);
  s.lineTo(0.45, 1.5);
  s.quadraticCurveTo(0.75, 1.46, 1.05, 1.0);
  s.lineTo(1.6, 0.88);
  s.quadraticCurveTo(1.8, 0.82, 1.8, 0.6);
  s.lineTo(1.76, 0.3);
  s.lineTo(-1.75, 0.3);
  const paintM = new THREE.MeshPhysicalMaterial({
      color,
      roughness: 0.25,
      metalness: 0.35,
      clearcoat: 1,
      clearcoatRoughness: 0.08,
    }),
    g = new THREE.ExtrudeGeometry(s, {
      depth: 1.36,
      bevelEnabled: true,
      bevelSize: 0.07,
      bevelThickness: 0.07,
      bevelSegments: 4,
      curveSegments: 14,
    });
  g.translate(0, 0, -0.68);
  g.rotateY(-PI / 2); // nose along +z
  const b = new THREE.Mesh(g, paintM);
  b.castShadow = true;
  root.add(b);
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x05070a, roughness: 0.05, clearcoat: 1 }),
    w = new THREE.Shape();
  w.moveTo(-1.02, 1.02);
  w.quadraticCurveTo(-0.85, 1.4, -0.5, 1.42);
  w.lineTo(0.42, 1.42);
  w.quadraticCurveTo(0.66, 1.38, 0.9, 1.02);
  const wg = new THREE.ExtrudeGeometry(w, { depth: 1.53, bevelEnabled: false, curveSegments: 12 });
  wg.translate(0, 0, -0.765);
  wg.rotateY(-PI / 2);
  root.add(new THREE.Mesh(wg, glass));
  const ws = new THREE.Mesh(new THREE.PlaneGeometry(1.24, 0.56), glass);
  ws.position.set(0, 1.235, 0.845);
  ws.rotation.x = -0.62;
  root.add(ws);
  const tyre = new THREE.MeshStandardMaterial({ color: 0x0b0b0c, roughness: 0.9 }),
    rim = new THREE.MeshStandardMaterial({ color: 0x9a9da3, metalness: 0.9, roughness: 0.3 }),
    wheels = [];
  for (const x of [-0.68, 0.68])
    for (const z of [-1.1, 1.12]) {
      const q = new THREE.Group();
      q.position.set(x, 0.3, z);
      const a = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.2, 28), tyre),
        r = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.215, 6), rim);
      a.rotation.z = r.rotation.z = PI / 2;
      q.add(a, r);
      root.add(q);
      wheels.push(q);
    }
  const hl = new THREE.MeshBasicMaterial({ color: new THREE.Color(9, 8, 6) }),
    tl = new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 0.1, 0.05) });
  for (const x of [-0.56, 0.56]) {
    ball(0.09, hl, root, [x, 0.7, 1.84], [1.2, 0.8, 0.4]);
    ball(0.08, tl, root, [x, 0.78, -1.83], [1.4, 0.7, 0.4]);
  }
  const beamM = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: 2,
    vertexShader:
      'varying float h;void main(){h=uv.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'varying float h;void main(){gl_FragColor=vec4(vec3(1.,.9,.7)*h*h*.13,1.);}',
  });
  for (const x of [-0.56, 0.56]) {
    const c = new THREE.ConeGeometry(1.1, 9, 24, 1, true);
    c.rotateX(-PI / 2);
    c.translate(x, 0.62, 6.3);
    const m = new THREE.Mesh(c, beamM);
    m.layers.set(1);
    root.add(m);
  }
  root.visible = false;
  return { root, wheels };
}
