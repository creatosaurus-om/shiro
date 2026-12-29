// The cast: scanned-style bodies on small skeletons. The joints are named and placed so that every scene can pose them by hand.
import * as THREE from 'three';
import { LOW } from './gfx.js';
import { clone as skelClone } from 'three/addons/utils/SkeletonUtils.js';
import { mix, smooth, clamp } from './sdf.js';
import { picture, packed } from './img.js';
import { makeHands } from './grip.js';
export { giveTo } from './grip.js';
import { lips } from './voice.js';
import { faceLife, breathLife, makeLife, oldFace } from './life.js';
import { makeActor } from './acting.js';
import { nightOf } from './x-d-hana.js';
import { haunt, CLOTH } from './haunt.js';
import { joints, frame } from './limp.js';
import { makeGait } from './gait.js';
import { pulse, deadSkin, deadHands, muddy, nails, strain } from './x-genzo.js';
const { abs, sin, cos, atan2, hypot, max, min, PI, random } = Math;
export const cloneBody = (o) => {
  const c = skelClone(o),
    a = [];
  o.traverse((q) => q.isSkinnedMesh && a.push(q));
  // a part whose bones are not in the body itself (the thread on the loose face) keeps the bones it had
  c.traverse((q) => {
    if (!q.isSkinnedMesh) return;
    const s = a.shift();
    if (q.skeleton.bones.includes(undefined)) q.bind(s.skeleton, s.bindMatrix);
  });
  return c;
};
const lib = {},
  small = matchMedia('(pointer:coarse)').matches,
  NAMES = ['home', 'coat', 'kaka', 'genzo', 'shiba', 'cat', 'hand', 'kid', 'fist', 'prop_jar'];
const raw = async (n) => {
  const buf =
    packed('REAL', n + '.bin') || new Uint8Array(await (await fetch('real/' + n + '.bin')).arrayBuffer());
  return new Uint8Array(
    await new Response(
      new Blob([buf]).stream().pipeThrough(new DecompressionStream('deflate')),
    ).arrayBuffer(),
  );
};
const tex = async (n, srgb) => {
  const t = await picture(packed('REAL', n) || 'real/' + n + '.webp', false);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
};
const has = (n) => (globalThis.REAL ? n in globalThis.REAL : !/(^hand__)?x$/.test(n));
async function load(n) {
  const d = await raw(n),
    dv = new DataView(d.buffer),
    hl = dv.getUint32(0, true),
    meta = JSON.parse(new TextDecoder().decode(d.subarray(4, 4 + hl)));
  let o = 4 + hl;
  const take = (T, k) => {
    const a = new T(d.buffer.slice(o, o + k * T.BYTES_PER_ELEMENT));
    o += k * T.BYTES_PER_ELEMENT;
    return a;
  };
  const parts = await Promise.all(
    meta.parts.map((p) => {
      const q = take(Uint16Array, p.v * 3),
        nn = take(Int8Array, p.v * 4),
        uv = take(Uint16Array, p.v * 2),
        j = take(Uint8Array, p.v * 4),
        w = take(Uint8Array, p.v * 4),
        ix = take(Uint16Array, p.f * 3),
        fur = p.fur ? take(Uint8Array, p.v) : null,
        pos = new Float32Array(p.v * 3),
        U = new Float32Array(p.v * 2);
      for (let i = 0; i < p.v; i++) {
        for (let k = 0; k < 3; k++) pos[i * 3 + k] = p.lo[k] + (q[i * 3 + k] / 65535) * (p.hi[k] - p.lo[k]);
        for (let k = 0; k < 2; k++) U[i * 2 + k] = p.ulo[k] + (uv[i * 2 + k] / 65535) * (p.uhi[k] - p.ulo[k]);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      g.setAttribute('normal', new THREE.BufferAttribute(nn, 4, true));
      g.setAttribute('uv', new THREE.BufferAttribute(U, 2));
      g.setAttribute('skinIndex', new THREE.BufferAttribute(j, 4));
      g.setAttribute('skinWeight', new THREE.BufferAttribute(w, 4, true));
      g.setIndex(new THREE.BufferAttribute(ix, 1));
      g.computeBoundingSphere();
      g.boundingSphere.radius *= 1.6;
      return (async () => {
        const k = n + '_' + p.n,
          [map, normalMap] = await Promise.all([
            tex(k + '_c', 1),
            globalThis.REAL && !(k + '_n' in globalThis.REAL) ? null : tex(k + '_n').catch(() => null),
          ]);
        const m = new THREE.MeshStandardMaterial({
          map,
          normalMap,
          roughness: p.ro ?? 0.8,
          side: p.ds ? 2 : 0,
        });
        m.normalScale.set(0.9, 0.9);
        if (p.orm) {
          m.roughnessMap = m.aoMap = await tex(k + '_r');
          m.normalScale.set(1, 1);
        }
        if (p.n === 'head') {
          m.envMapIntensity = 0.7;
        }
        return { n: p.n, g, m, fur, p };
      })();
    }),
  );
  lib[n] = { meta, parts };
  if (n === 'shiba') joints(lib[n]);
}
export async function loadCast(tick) {
  let i = 0;
  await Promise.all(
    NAMES.map(async (n) => {
      await load(n);
      await tick?.(++i / NAMES.length);
    }),
  );
}
export const castMeta = (n) => lib[n].meta;
// where a body is right now, so that a view (or a side of a lamp's shadow) without him does not draw him
function ball(m, bone, r) {
  const c = new THREE.Vector3(),
    q = new THREE.Matrix4(),
    b = new THREE.Sphere(c, r);
  Object.defineProperty(m, 'boundingSphere', {
    configurable: true,
    enumerable: true,
    get: () => (c.setFromMatrixPosition(bone.matrixWorld).applyMatrix4(q.copy(m.matrixWorld).invert()), b),
    set() {},
  });
  m.frustumCulled = true;
}
// a posable copy
export function body(n, own) {
  const { meta, parts } = lib[n],
    root = new THREE.Group(),
    B = {},
    W = {};
  for (const b of meta.bones) {
    const q = new THREE.Bone();
    q.name = b.n;
    B[b.n] = q;
    W[b.n] = b;
    const p = b.p && W[b.p];
    if (p) {
      const dx = b.o[0] - p.o[0],
        dy = b.o[1] - p.o[1],
        c = cos(-p.a),
        s = sin(-p.a);
      q.position.set(dx * c - dy * s, dx * s + dy * c, b.o[2] - p.o[2]);
      q.rotation.z = b.a - p.a;
      B[b.p].add(q);
    } else {
      q.position.set(...b.o);
      root.add(q);
    }
  }
  root.updateMatrixWorld(true);
  const sk = new THREE.Skeleton(meta.bones.map((b) => B[b.n])),
    M = {};
  for (const p of parts) {
    const m = new THREE.SkinnedMesh(p.g, own ? p.m.clone() : p.m);
    m.name = p.n;
    m.castShadow = m.receiveShadow = true;
    root.add(m);
    m.bind(sk, new THREE.Matrix4());
    M[p.n] = m;
  }
  const hip = B[meta.bones[0].n],
    at = new THREE.Vector3().setFromMatrixPosition(hip.matrixWorld);
  let far = 0;
  for (const p of parts) {
    p.g.computeBoundingBox();
    const { min, max } = p.g.boundingBox;
    far = Math.max(far, max.clone().sub(at).max(at.clone().sub(min)).length());
  }
  const cull = (m) => ball(m, hip, far + 0.4);
  Object.values(M).forEach(cull);
  return { root, B, M, sk, cull };
}
// one part on its own, not skinned
export const still = (n, part, off = [0, 0, 0]) => {
  const p = lib[n].parts.find((p) => p.n === part) || lib[n].parts[0],
    m = new THREE.Mesh(p.g, p.m),
    g = new THREE.Group();
  m.position.set(...off);
  m.castShadow = m.receiveShadow = true;
  g.add(m);
  return g;
};

/* ---------- fur: the coat drawn again and again, each layer a little further out ---------- */
export const furU = { uAmb: { value: 0.8 } };
function coat(sk, root, p, len, N, dens, X = null) {
  const g0 = p.g,
    n = g0.attributes.position.count,
    g = new THREE.BufferGeometry(),
    keep = [];
  const ix = g0.index.array;
  for (let i = 0; i < ix.length; i += 3)
    if (p.fur[ix[i]] + p.fur[ix[i + 1]] + p.fur[ix[i + 2]] > 20) keep.push(ix[i], ix[i + 1], ix[i + 2]);
  for (const k of ['position', 'normal', 'uv', 'skinIndex', 'skinWeight']) {
    const a = g0.attributes[k],
      T = a.array.constructor,
      r = new T(a.array.length * N);
    for (let s = 0; s < N; s++) r.set(a.array, s * a.array.length);
    g.setAttribute(k, new THREE.BufferAttribute(r, a.itemSize, a.normalized));
  }
  const f = new Float32Array(n * N * 2);
  for (let s = 0; s < N; s++)
    for (let i = 0; i < n; i++) {
      f[(s * n + i) * 2] = (p.fur[i] / 255) * len;
      f[(s * n + i) * 2 + 1] = (s + 1) / N;
    }
  g.setAttribute('fur', new THREE.BufferAttribute(f, 2));
  const I = new Uint32Array(keep.length * N);
  // every second layer comes first, the outermost among them: from a few steps away those are enough
  const row = [...Array(N).keys()].sort((a, b) => ((N - 1 - a) % 2) - ((N - 1 - b) % 2) || a - b);
  row.forEach((s, j) => {
    for (let i = 0; i < keep.length; i++) I[j * keep.length + i] = keep[i] + s * n;
  });
  g.setIndex(new THREE.BufferAttribute(I, 1));
  const m = new THREE.MeshLambertMaterial({ map: p.m.map });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, furU, X?.U);
    s.vertexShader = s.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nattribute vec2 fur;varying float vS;varying vec3 vB;' + (X?.head || ''),
      )
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvS=fur.y;vB=position;float fl=fur.x,fg=1.;' +
          (X?.body || '') +
          'transformed+=normal*fl*vS+vec3(0.,-.42,-.5)*fl*fg*vS*vS;',
      );
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>\nvarying float vS;varying vec3 vB;uniform float uAmb;${X?.fhead || ''}float h3(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>\nvec3 q=vB*${dens}.;vec3 c=floor(q);float hh=h3(c),d=length(fract(q)-.5),cl=.5+.5*sin(vB.x*74.+sin(vB.z*47.)*2.)*sin(vB.y*63.+vB.z*31.+sin(vB.x*40.)*1.5);if(vS>.3+.7*hh*(.5+.5*cl)-d*.3*vS)discard;diffuseColor.rgb*=mix(.66,1.04,sqrt(vS))*(.95+.07*hh)*(.9+.12*cl);${X?.frag || ''}`,
      )
      .replace(
        '#include <opaque_fragment>',
        'outgoingLight+=diffuseColor.rgb*vec3(.15,.155,.18)*uAmb*(.7+.3*vS);\n#include <opaque_fragment>',
      );
  };
  const o = new THREE.SkinnedMesh(g, m);
  o.frustumCulled = false;
  o.receiveShadow = true;
  o.layers.set(1);
  root.add(o);
  o.bind(sk, new THREE.Matrix4());
  o.userData.thin = false; // a slow machine: always the half
  const eye = new THREE.Vector3(),
    self = new THREE.Vector3();
  o.onBeforeRender = (R, S, cam) => {
    const d = eye
      .setFromMatrixPosition(cam.matrixWorld)
      .distanceTo(self.setFromMatrixPosition(o.matrixWorld));
    const half = o.userData.thin || d * Math.tan((cam.fov * Math.PI) / 360) > (LOW ? 0.7 : 1);
    g.setDrawRange(0, keep.length * (half ? Math.ceil(N / 2) : N));
  };
  return o;
}
/* ---------- Shiro ---------- */
// ears that turn (left, right) and lie flat, and hair that stands up along his back
// the five dark cushions under each paw
const PADS = `float el(vec2 p,float x,float y){return length((p-vec2(x,y))/vec2(.0085,.012));}
float pads(vec3 b){ if(b.y>.016)return 0.; vec2 p=vec2(abs(b.x)-.086,b.z-(b.z>0.?.150:-.302));
  float d=min(length(p/vec2(.019,.013)),min(min(el(p,-.021,.017),el(p,.021,.017)),min(el(p,-.008,.030),el(p,.009,.030))));
  return smoothstep(1.15,.8,d)*smoothstep(.016,.009,b.y); }
`;
const dogU = {
    uEar: { value: new THREE.Vector2() },
    uFlat: { value: 0 },
    uHack: { value: 0 },
    uWink: { value: 0 },
    uWet: { value: 0 },
    uMud: { value: 0 },
    uShine: { value: 0 }, // light thrown back by the back of his eyes
  },
  dogX = {
    U: dogU,
    head: 'uniform vec2 uEar;uniform float uFlat,uHack,uWet;mat3 rotX(float a){float c=cos(a),s=sin(a);return mat3(1.,0.,0.,0.,c,s,0.,-s,c);}mat3 rotY(float a){float c=cos(a),s=sin(a);return mat3(c,0.,-s,0.,1.,0.,s,0.,c);}mat3 rotZ(float a){float c=cos(a),s=sin(a);return mat3(c,s,0.,-s,c,0.,0.,0.,1.);}',
    body: `{ float sd=position.x<0.?-1.:1.,k=smoothstep(.632,.672,position.y+abs(position.x)*.12)*smoothstep(.028,.045,abs(position.x))*smoothstep(.15,.19,position.z);
      if(k>0.){ vec3 o=vec3(sd*.066,.64,.222); float tw=sd>0.?uEar.x:uEar.y;
        transformed=o+rotY(tw*k)*rotZ(-sd*uFlat*.42*k)*rotX(-(uFlat*1.05+abs(tw)*.10)*k)*(transformed-o); } }`,
  },
  dogFur = {
    U: dogU,
    head: dogX.head,
    body:
      dogX.body +
      `{ float h=uHack*smoothstep(.085,.02,abs(position.x))*smoothstep(.40,.47,position.y)*smoothstep(-.27,-.17,position.z)*smoothstep(.25,.12,position.z);
        fl*=(1.+h*1.25)*(1.-.4*uWet); fg=1.-h*1.5+uWet*1.2; }`,
    // no hair on the eyes: the wet eye and its lid lie underneath
    fhead: 'uniform float uWink,uWet,uMud;' + PADS,
    // wet hair hangs together in dark strands, and there is none under his paws
    frag: `{ vec3 wq=vB*(vB.y+.03*sin(vB.x*70.+vB.z*50.)<.29?vec3(270.,46.,270.):vec3(270.,270.,46.))+vec3(2.0,1.5,.3)*sin(vB.zxy*vec3(33.,47.,61.)+sin(vB.yzx*37.)*1.6); vec3 wi=floor(wq),wf=fract(wq); wf=wf*wf*(3.-2.*wf);
        float lk=mix(mix(mix(h3(wi),h3(wi+vec3(1,0,0)),wf.x),mix(h3(wi+vec3(0,1,0)),h3(wi+vec3(1,1,0)),wf.x),wf.y),mix(mix(h3(wi+vec3(0,0,1)),h3(wi+vec3(1,0,1)),wf.x),mix(h3(wi+vec3(0,1,1)),h3(wi+vec3(1,1,1)),wf.x),wf.y),wf.z);
        if(uWet*smoothstep(.1,.3,vS)*(.3+.6*vS)>lk+.12)discard; diffuseColor.rgb*=mix(vec3(1.),vec3(.37,.37,.38)*(.5+.42*lk+.32*vS),uWet); }
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.085,.052,.03),uMud*.86*smoothstep(.125,.03,vB.y+.022*sin(vB.x*190.+vB.z*130.)));
      if(pads(vB)>.35)discard;
      { vec2 e=vec2(abs(vB.x)-.0425,vB.y-.5965); float r=length(e); if(vB.z>.27&&vB.z<.345&&r<.022){ if(uWink<.85){if(r<.0145)discard;}
      else { float arc=smoothstep(.0024,.0010,abs(e.y+.0050-e.x*e.x*24.))*smoothstep(.0140,.0115,abs(e.x)); diffuseColor.rgb=mix(mix(vec3(.80,.77,.72)*(1.-.68*uWet),diffuseColor.rgb,smoothstep(.018,.022,r)),vec3(.03,.022,.02),arc); } } }`,
  };
function wetEyes(m) {
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, dogU);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vD;' + dogX.head)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvD=position;' + dogX.body);
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nvarying vec3 vD;uniform float uWink,uWet,uMud,uShine;float wetK,eyeK;' + PADS,
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        wetK=eyeK=0.; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.085,.052,.03),uMud*.86*smoothstep(.125,.03,vD.y+.022*sin(vD.x*190.+vD.z*130.))); diffuseColor.rgb=mix(diffuseColor.rgb*mix(1.,.26,uWet),vec3(.045,.032,.032),pads(vD)*.92);
        { float dk=smoothstep(.09,.03,dot(diffuseColor.rgb,vec3(.33))); vec2 e=vec2(abs(vD.x)-.0425,vD.y-.5965);
          if(vD.z>.27&&vD.z<.345&&length(e)<.022){ // two dark wet eyes; the light in them stays where the light is
            wetK=dk; vec2 w=vec2(vD.x<0.?-e.x:e.x,e.y);
            float in1=smoothstep(.012,.0095,length(e*vec2(1.,1.12)));
            diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.004),vec3(.030,.013,.006),smoothstep(.0045,.0085,length(e))*smoothstep(.002,-.006,e.y)),in1*dk);
            diffuseColor.rgb+=dk*(vec3(.95,.97,1.)*smoothstep(.0026,.0014,length(w-vec2(-.0025,.0042)))+vec3(.16)*smoothstep(.0018,.0009,length(w-vec2(.0036,-.0036))));
            float lid=.0125-.026*uWink; float c=smoothstep(-.0006,.0006,e.y-lid)*step(.02,uWink);
            diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.50,.44,.38)*(.8+.2*smoothstep(.0,.004,e.y-lid)),c*in1); wetK*=1.-c*in1; eyeK=dk*in1*(1.-c)*uShine;
            float sh=smoothstep(.85,1.,uWink), arc=smoothstep(.0021,.0008,abs(e.y+.0050-e.x*e.x*24.))*smoothstep(.0135,.0115,abs(e.x)); // shut: only the dark line of the lashes
            diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.74,.67,.60)*(1.-.68*uWet),vec3(.03,.022,.02),arc),sh*smoothstep(.022,.018,length(e))); wetK*=1.-sh; }
          else if(vD.z>.345) wetK=dk*.8; }`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.09,wetK);',
      )
      .replace(
        '#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=eyeK*vec3(.28,.95,.5)*pow(max(dot(normal,normalize(vViewPosition)),0.),4.);',
      );
  };
}
export function makeDog() {
  wetEyes(lib.shiba.parts[0].m);
  const { root, B, sk } = body('shiba'),
    S = 0.72 / 0.66,
    fur = coat(sk, root, lib.shiba.parts[0], 0.021, small ? 9 : LOW ? 12 : 16, 420, dogFur),
    b = B.body,
    head = B.head,
    neck = B.neck,
    tail = B.tail;
  const t0 = tail.position.clone();
  const legs = [
    ['fL', 1, 1],
    ['fR', -1, 1],
    ['hL', 1, 0],
    ['hR', -1, 0],
  ].map(([n, s, f]) => ({ u: B[n], k: B[n[0] + 'k' + n[1]], s, f }));
  const leather = new THREE.MeshStandardMaterial({ color: 0x6d0d13, roughness: 0.75, side: 2 }),
    col = new THREE.Mesh(new THREE.CylinderGeometry(0.112, 0.118, 0.03, 48, 1, true), leather);
  col.position.set(0, 0.4 * S - 0.425 * S, 0.175 * S - 0.13 * S);
  col.rotation.x = -0.62;
  col.scale.set(1.0, 1, 1.17);
  col.castShadow = true;
  neck.add(col);
  const bell = new THREE.Mesh(
    new THREE.SphereGeometry(0.017, 20, 14),
    new THREE.MeshStandardMaterial({ color: 0xffc24a, metalness: 1, roughness: 0.22 }),
  );
  bell.position.set(0, -0.098, 0.125);
  neck.add(bell);
  const mouth = new THREE.Group();
  mouth.position.set(0, -0.02, 0.16);
  head.add(mouth);
  // his tongue, after a long run
  const tongue = new THREE.Group();
  {
    const g = new THREE.SphereGeometry(1, 20, 14),
      p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        y = p.getY(i),
        z = p.getZ(i),
        d = (1 - y) / 2; // 0 at the root, 1 at the tip
      p.setXYZ(
        i,
        (x * 0.0128) / max(0.45, (1 - y * y) ** 0.3),
        -d * 0.047,
        z * 0.0032 - 0.0025 * (1 - x * x) + 0.012 * sin(d * 1.9),
      );
    }
    g.computeVertexNormals();
    const t = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0xa23c48, roughness: 0.2 }));
    t.castShadow = true;
    tongue.add(t);
    tongue.position.set(0.005, -0.0215, 0.1365);
    tongue.visible = false;
    head.add(tongue);
  }
  const h0 = head.position.clone(),
    n0 = neck.rotation.x,
    ear = [0, 0],
    flick = [0, 0];
  let nod = 0,
    drag = 0,
    lk = 0,
    puff = 0,
    pant = 0,
    flat = 0,
    hack = 0,
    wink = -1,
    winkIn = 2,
    flickIn = 3;
  const rig = frame(B),
    gait = makeGait(B, root, rig);
  return {
    root,
    rig,
    tongue,
    body: b,
    head,
    neck,
    tail,
    U: dogU,
    mouth,
    bell,
    legs,
    fur,
    collar: col,
    gait,
    animate(dt, t, o) {
      rig.rest();
      // how fast he is, and where his paws are, comes from the ground he has covered: root has to be in its new place already
      gait.move(dt, o.a ?? root.rotation.y, o.floor, o.air, o.board);
      const speed = gait.v,
        a = gait.amp,
        run = gait.run;
      b.position.set(gait.x, gait.y + sin(t * 2.2) * 0.002, 0);
      b.rotation.set(gait.pitch + o.bark * -0.1, 0, gait.roll);
      const low = o.smell * 0.5 + o.fear * 0.1;
      neck.rotation.x = mix(neck.rotation.x - nod, low * 0.85 + run * 0.16 - o.bark * 0.2, 0.2);
      neck.rotation.x += nod = gait.nod;
      head.rotation.x = mix(
        head.rotation.x,
        low * 0.35 - run * 0.12 - o.bark * 0.34 + sin(t * 1.3) * 0.02,
        0.2,
      );
      head.position.copy(h0);
      lk = mix(lk, o.look, 0.12);
      neck.rotation.y = lk * 0.4 + clamp(gait.w * 0.05, -0.25, 0.25); // he looks where he turns
      head.rotation.y = lk * 0.65;
      head.rotation.z = sin(t * 0.7) * 0.025;
      // fear tucks the tail between his legs, lays his ears flat and lifts the hair on his back
      const tuck = smooth(0.12, 0.75, o.fear);
      tail.rotation.y =
        sin(t * mix(9, 3, tuck)) * mix(0.32, 0.03, tuck) * (0.35 + a * (1 - run * 0.7)) + gait.lag;
      tail.rotation.x = mix(tail.rotation.x - drag, -tuck * 2.35, 1 - Math.exp(-dt * 5));
      tail.rotation.x += drag = (gait.late * 6 - run * 0.35) * (1 - tuck);
      tail.position.set(t0.x, t0.y - 0.02 * tuck, t0.z + 0.035 * tuck);
      flat = mix(flat, max(smooth(0.35, 0.95, o.fear), run * 0.55, o.bark * 0.4), 1 - Math.exp(-dt * 7));
      hack = mix(hack, smooth(0.25, 0.8, o.fear), 1 - Math.exp(-dt * (o.fear > 0.3 ? 3 : 0.5)));
      if ((flickIn -= dt) <= 0) {
        flickIn = 1.5 + random() * 6;
        flick[random() < 0.5 ? 0 : 1] = random() < 0.5 ? 0.6 : -0.5;
      }
      [1, -1].forEach((s, i) => {
        // o.ear: where a sound comes from, seen from his nose (0 = ahead, + = his left). The near ear turns further
        let w =
          o.ear === undefined || o.ear === null
            ? 0
            : clamp(o.ear * (o.ear * s > 0 ? 0.75 : 0.45), -1.15, 1.15);
        flick[i] *= Math.exp(-dt * 7);
        ear[i] = mix(ear[i], w * (1 - flat * 0.6), 1 - Math.exp(-dt * 11));
        dogU.uEar.value[i ? 'y' : 'x'] = ear[i] + flick[i] * sin(t * 30) * 0.8;
      });
      dogU.uFlat.value = clamp(flat - gait.late * 4 * (1 - flat) * a);
      dogU.uHack.value = hack;
      if (wink < 0 && (winkIn -= dt) <= 0) {
        wink = 0;
        winkIn = 1.8 + random() * 6;
      }
      if (wink >= 0) {
        wink += dt / 0.24;
        if (wink >= 1) wink = -1;
      }
      dogU.uWink.value = o.sleep ? 1 : wink < 0 ? 0 : Math.sin(PI * wink) ** 0.6;
      puff = clamp(puff + dt * (speed > 2.7 ? 0.22 : -0.13));
      pant = mix(
        pant,
        puff > 0.3 && !o.mute && speed < 3 && o.smell < 0.4 && !(o.bark > 0.2) ? 1 : 0,
        o.mute ? 1 : 1 - Math.exp(-dt * 4),
      );
      tongue.visible = pant > 0.05;
      const beat = sin(t * 24) * pant;
      tongue.scale.set(1, pant * (0.92 + beat * 0.1), 1);
      tongue.rotation.x = -0.12 + beat * 0.1;
      b.position.y += beat * 0.0016;
      neck.rotation.x += beat * 0.006;
    },
  };
}
/* ---------- the cat ---------- */
export function makeCat() {
  const { root, B, sk } = body('cat'),
    legs = [
      ['fL', 1, 1],
      ['fR', -1, 1],
      ['hL', 1, 0],
      ['hR', -1, 0],
    ].map(([n, s, q]) => ({ u: B[n], k: B[n[0] + 'k' + n[1]], s, q }));
  coat(sk, root, lib.cat.parts[0], 0.011, small ? 5 : 8, 620);
  const gl = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.0, 1.7, 0.35) }),
    eyes = [-1, 1].map((s) => {
      const e = new THREE.Mesh(new THREE.SphereGeometry(0.0042, 12, 8), gl);
      e.position.set(s * 0.0225, 0.028, 0.062);
      B.head.add(e);
      return e;
    });
  const maw = new THREE.Group(),
    red = new THREE.MeshStandardMaterial({ color: 0x4a0a10, roughness: 0.25 }),
    ivory = new THREE.MeshStandardMaterial({ color: 0xe8dfc8, roughness: 0.2 }),
    hole = new THREE.Mesh(
      new THREE.SphereGeometry(0.0165, 20, 14),
      new THREE.MeshStandardMaterial({ color: 0x120204, roughness: 0.3 }),
    );
  hole.scale.set(0.95, 1.15, 0.62);
  maw.add(hole);
  const tg = new THREE.Mesh(new THREE.SphereGeometry(0.008, 14, 10), red);
  tg.scale.set(0.9, 0.45, 1.1);
  tg.position.set(0, -0.009, 0.006);
  maw.add(tg);
  for (const [x, y, r, l] of [
    [-0.0085, 0.0085, PI, 0.014],
    [0.0085, 0.0085, PI, 0.014],
    [-0.007, -0.012, 0, 0.009],
    [0.007, -0.012, 0, 0.009],
  ]) {
    const f = new THREE.Mesh(new THREE.ConeGeometry(0.0021, l, 8), ivory);
    f.position.set(x, y + (r ? -l / 2 + 0.004 : l / 2 - 0.002), 0.0088);
    f.rotation.x = r;
    maw.add(f);
  }
  maw.scale.setScalar(1.15);
  maw.position.set(0, -0.006, 0.0865);
  maw.visible = false;
  B.head.add(maw);
  return {
    root,
    B,
    eyes,
    maw,
    animate(t, leap) {
      const ph = t * 19;
      for (const l of legs) {
        const p = ph + (l.q ? 0 : 2.1) + l.s * 0.35,
          s = sin(p),
          c = max(0, cos(p));
        l.u.rotation.x = leap ? (l.q ? -1.5 : 1.15) : -s * 0.85;
        l.k.rotation.x = leap ? (l.q ? 0.25 : 0.1) : c * (l.q ? 0.9 : 0.7);
      }
      B.body.rotation.x = leap ? -0.35 : sin(ph + 0.6) * 0.16;
      B.body.position.y = leap ? 0.03 : abs(sin(ph * 0.5)) * 0.02;
      B.head.rotation.x = leap ? 0.1 : -sin(ph + 0.6) * 0.12;
      B.tail.rotation.x = -0.9 + sin(t * 9) * 0.12;
      B.tail2.rotation.x = -0.5 + sin(t * 8 + 1) * 0.2;
    },
  };
}
/* ---------- thread: the stitches in Genzo's face ----------
   Every stitch is a small tube from one hole in the skin (A) to another (B). The vertex shader moves both holes with the
   head and the jaw, so the thread tightens, thins, snaps and dangles by itself when the mouth is forced open. No state. */
export const threadU = { uTh: { value: 0 } };
const THREAD = `
attribute vec3 aB,aNB; attribute vec4 aT,aR; attribute vec3 aW; uniform float uTh; varying vec3 vRope; varying vec3 vAlong; varying float vFlesh;
vec3 tA,tB,nA,nB,nM,tDown; float tS,tBr;
vec3 threadAt(float t){
  float up=step(aR.z,0.),u=clamp(up>.5?2.*t:2.-2.*t,0.,1.),sink=.0016;
  float hh=aR.x/max(1.,tS*tS*tS);
  vec3 a=mix(tA,tB,t)+nM*(-sink+(hh+sink)*(1.-pow(abs(2.*t-1.),6.)))+cross(nM,normalize(tB-tA))*sin(t*7.+aR.y*9.)*.0005;
  if(tBr<=0.)return a;
  vec3 P=up>.5?tA:tB,N=up>.5?nA:nB,to=normalize(up>.5?tB-tA:tA-tB),side=cross(N,tDown);
  float len=aR.w*(aT.w<.5?.75+1.5*fract(aR.y*7.3)*(up>.5?1.:.6):.42*aT.w+.2*fract(aR.y*5.1));
  vec3 hang=normalize(tDown+N*(up>.5?.32:.62)+side*(fract(aR.y*3.7)-.5)*1.1);
  vec3 dir=normalize(mix(to,hang,tBr*smoothstep(-.15,.5,u)));
  vec3 b=P+N*(-sink+(aT.z*1.3+sink)*smoothstep(0.,.22,u))+dir*len*u+side*len*u*u*(.28*sin(u*5.+aR.y*20.)+.06*sin(uTh*2.3+aR.y*30.)+.25*(1.-tBr)*sin(uTh*60.))+N*len*.12*sin(u*6.+aR.y*11.)*u;
  return mix(a,b,min(1.,tBr*2.));
}`;
let threadG = null; // one geometry for him and all his copies
function threadGeo(list) {
  if (threadG) return threadG;
  const pos = [],
    nor = [],
    aB = [],
    aNB = [],
    aT = [],
    aR = [],
    aW = [],
    ix = [],
    RG = 9,
    SD = 6;
  const all = list.map((q) => [...q, 0]);
  // wet strands between the lips: only there once the mouth is open
  const m = list.filter((q) => q[17] === 0);
  for (let i = 0; i < 9; i++) {
    const a = m[(i * 5 + 1) % m.length],
      b = m[(i * 5 + 1 + (i % 3)) % m.length],
      q = [
        ...a.slice(0, 7),
        ...b.slice(7, 14),
        -0.002,
        0.0007 + 0.0005 * ((i * 0.37) % 1),
        2 + ((i * 0.71) % 1) * 2.4,
        0,
        1,
      ];
    q[1] -= 0.0068;
    q[2] -= 0.004;
    q[8] += 0.0075;
    q[9] -= 0.004;
    all.push(q);
  }
  all.forEach((q, i) => {
    const seed = (i * 0.618 + 0.13) % 1,
      L = hypot(q[0] - q[7], q[1] - q[8], q[2] - q[9]);
    for (const half of [0, 1]) {
      const o = pos.length / 3;
      for (let k = 0; k < RG; k++)
        for (let j = 0; j < SD; j++) {
          const e = k / (RG - 1),
            t = half ? 1 - e / 2 : e / 2;
          pos.push(q[0], q[1], q[2]);
          nor.push(q[3], q[4], q[5]);
          aB.push(q[7], q[8], q[9]);
          aNB.push(q[10], q[11], q[12]);
          aT.push(t, ((half ? -j : j) / SD) * PI * 2, q[15], q[16]);
          aR.push(q[14], seed, half, L);
          aW.push(q[6], q[13], q[18]);
          if (k < RG - 1) {
            const a = o + k * SD + j,
              b = o + k * SD + ((j + 1) % SD);
            ix.push(a, b, a + SD, b, b + SD, a + SD);
          }
        }
    }
  });
  const g = new THREE.BufferGeometry(),
    n = pos.length / 3,
    f = (k, a, s) => g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(a), s));
  f('position', pos, 3);
  f('normal', nor, 3);
  f('aB', aB, 3);
  f('aNB', aNB, 3);
  f('aT', aT, 4);
  f('aR', aR, 4);
  f('aW', aW, 3);
  g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint8Array(n * 4), 4));
  g.setAttribute('skinWeight', new THREE.BufferAttribute(new Float32Array(n * 4).fill(0.25), 4));
  g.setIndex(ix);
  return (threadG = g);
}
function threads(r, list) {
  const g = threadGeo(list),
    bone = (n) => r.sk.bones.findIndex((b) => b.name === n).toFixed(1),
    mat = new THREE.MeshStandardMaterial({ color: 0x14100e, roughness: 0.62, side: 2 });
  mat.defines = { ...mat.defines, GENZO_THREAD: 1 };
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, threadU);
    s.vertexShader = s.vertexShader
      .replace('#include <skinning_pars_vertex>', '#include <skinning_pars_vertex>\n' + THREAD)
      .replace(
        '#include <skinnormal_vertex>',
        `mat4 mH=bindMatrixInverse*getBoneMatrix(${bone('head')})*bindMatrix,mJ=bindMatrixInverse*getBoneMatrix(${bone('jaw')})*bindMatrix;
        tA=mix((mH*vec4(position,1.)).xyz,(mJ*vec4(position,1.)).xyz,aW.x); tB=mix((mH*vec4(aB,1.)).xyz,(mJ*vec4(aB,1.)).xyz,aW.y);
        nA=normalize(mix(mat3(mH)*normal,mat3(mJ)*normal,aW.x)); nB=normalize(mix(mat3(mH)*aNB,mat3(mJ)*aNB,aW.y)); nM=normalize(nA+nB);
        tDown=normalize(vec3(0.,-1.,0.)*mat3(modelMatrix)); tS=length(tB-tA)/aR.w; tBr=aT.w<.5?1.:smoothstep(aT.w,aT.w*1.12,tS);
        float tt=aT.x,e0=.012; vec3 pc=threadAt(tt),pd=normalize(threadAt(min(tt+e0,aR.z<.5?.5:1.))-threadAt(max(tt-e0,aR.z<.5?0.:.5)));
        vec3 fx=normalize(cross(pd,nM+vec3(.013,.007,.011))),fy=cross(fx,pd); float u2=aR.z<.5?2.*tt:2.-2.*tt;
        float rad=aT.z*mix(1./sqrt(clamp(tS,1.,3.)),1.-.35*smoothstep(.75,1.,u2),tBr);
        if(aW.z>.5){float open=smoothstep(1.35,1.9,tS);rad=aT.z*open*mix(.22+.78*pow(abs(2.*tt-1.),1.5),1.-.8*u2,tBr);}
        objectNormal=fx*cos(aT.y)+fy*sin(aT.y); vRope=vec3(u2*aR.w*mix(tS,1.,tBr)*.5/aT.z,aT.y,aT.z); vAlong=normalMatrix*pd; vFlesh=aW.z;`,
      )
      .replace('#include <begin_vertex>', 'vec3 transformed=pc+objectNormal*rad;')
      .replace('#include <skinning_vertex>', '');
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nvarying vec3 vRope; varying vec3 vAlong; varying float vFlesh;',
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float ply=sin(vRope.x*1.15+vRope.y*2.); diffuseColor.rgb*=.45+.75*smoothstep(-.9,.6,ply);
        if(vFlesh>.5)diffuseColor.rgb=vec3(.10,.008,.010);`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        '#include <roughnessmap_fragment>\nif(vFlesh>.5)roughnessFactor=.12;',
      )
      .replace(
        '#include <normal_fragment_maps>',
        '#include <normal_fragment_maps>\nif(vFlesh<.5)normal=normalize(normal+vAlong*cos(vRope.x*1.15+vRope.y*2.)*.55);',
      );
  };
  const o = new THREE.SkinnedMesh(g, mat);
  o.name = 'thread';
  o.frustumCulled = false;
  o.receiveShadow = true;
  r.root.add(o);
  o.bind(r.sk, new THREE.Matrix4());
  return o;
}
// a point of light that never gets smaller than the eye can catch
function spark(size, c, k) {
  const m = new THREE.MeshBasicMaterial({ color: c });
  m.defines = { ...m.defines, GENZO_EYE: 1 };
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float vFar;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>\nvFar=length((modelViewMatrix*vec4(0.,0.,0.,1.)).xyz);transformed*=max(1.,vFar*${k.toFixed(2)});`,
      );
    // up close it must not bloom over the black of the eye
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vFar;')
      .replace('#include <color_fragment>', 'diffuseColor.rgb*=mix(.16,1.3,smoothstep(.8,8.,vFar));');
  };
  return new THREE.Mesh(new THREE.SphereGeometry(size, 10, 8), m);
}
/* ---------- people ---------- */
// the hands every body gets: see grip.js. at: the wrist in the cuff; cut: where the old hand ends
const HANDS = {
    genzo: { sex: 'm', size: 1, at: [0, -0.012, 0], cut: { y: -0.036 }, claw: 1 },
    coat: { sex: 'f', tint: 0xd8ae92, size: 0.97, at: [0, 0.008, 0], cut: { y: 0.004, x: [-0.05, 0.0355] } },
    home: { sex: 'f', tint: 0xd8ae92, size: 0.95, at: [0, 0.008, 0], cut: { y: 0.004, x: [-0.05, 0.0355] } },
    kaka: { sex: 'm', skin: 'f', tint: 0xb98a6a, size: 0.95, at: [0, 0, 0], cut: { y: -0.004 } },
  },
  hands = (r, n) =>
    makeHands(r, lib[n].parts[0], lib[n].meta, { parts: lib.fist.parts, meta: lib.fist.meta }, HANDS[n]);
const mask = (head, eyes) => {};
// the wrist bends so that what the hand holds points somewhere sensible: a blade forward and a little down, over his head ready to fall
const wrist = (thing, lift) => {
  const k = thing?.userData.hold;
  if (k === 'knife') return 0.3 + 0.55 * smooth(0.5, 1.9, -lift) - 0.35 * smooth(2.2, 3, -lift);
  if (k === 'thrust') return 0.42; // the point leads
  if (k === 'glass') return clamp(-PI / 2 - lift + 0.08, -0.5, 0.6); // a glass is kept upright
  return 0;
};
function walker(r, o) {
  // shared walk, talk and pose; r: skinned body
  const { root, B, M } = r,
    b = B.body,
    head = B.head,
    jaw = B.jaw,
    legs = ['R', 'L'].map((t) => ({ u: B['leg' + t], k: B['shin' + t], f: B['foot' + t] })),
    arms = ['R', 'L'].map((t, i) => ({ u: B['arm' + t], k: B['fore' + t], h: B['hand' + t], s: i ? 1 : -1 })),
    J = arms.map(() => [0, 0, 0, 0, 0, 0, 0]); // the last three turn the wrist
  const jz = jaw ? jaw.position.clone() : null,
    fists = hands(r, o.body),
    lift = [0, 0];
  let ph = 0;
  const bl = random() * 4,
    y0 = head.position.y,
    sh0 = arms.map((m) => m.u.position.y);
  return {
    root,
    body: b,
    head,
    jaw,
    arms,
    legs,
    mesh: M,
    fists,
    grip: { R: 0, L: 0 }, // 0..1: a closed fist. A hand that holds something closes by itself
    x: 0,
    z: 0,
    a: 0,
    v: 0,
    pose: {},
    look: 0,
    nod: 0,
    talk: 0,
    gape: 0,
    place(x, z, a) {
      this.x = x;
      this.z = z;
      if (a !== undefined) this.a = a;
      this.v = 0;
    },
    go(dt, x, z, sp) {
      const dx = x - this.x,
        dz = z - this.z,
        d = hypot(dx, dz);
      if (d < 0.06) {
        this.v = mix(this.v, 0, min(1, dt * 8));
        return true;
      }
      const w = atan2(dx, dz);
      this.turn(dt, w);
      this.v = mix(this.v, sp, min(1, dt * 5));
      const s = min(d, this.v * dt);
      this.x += (dx / d) * s;
      this.z += (dz / d) * s;
      return false;
    },
    turn(dt, w, k = 6) {
      const d = ((((w - this.a + PI) % (2 * PI)) + 2 * PI) % (2 * PI)) - PI;
      this.a += d * (1 - Math.exp(-dt * k));
    },
    animate(dt, t) {
      const A = this.actor?.tick(dt, { moving: this.v > 0.08 });
      root.position.x = this.x;
      root.position.z = this.z;
      root.rotation.y = this.a;
      const v = this.v,
        a = min(1, v / 1.1),
        run = smooth(2, 4, v),
        st = o.stride || 1;
      ph += dt * (v > 0.05 ? 2.3 + v * 2.5 : 0);
      legs.forEach((l, i) => {
        const p = ph + i * PI,
          s = sin(p),
          c = max(0, cos(p));
        l.u.rotation.x = (-s * (0.44 + run * 0.42) - c * 0.1) * a * st - run * 0.2;
        l.k.rotation.x = (c * (0.72 + run * 0.85) + 0.05) * a * st;
        l.f.rotation.x = (-c * 0.2 + max(0, -s) * 0.42 - max(0, s) * 0.3) * a * st;
      });
      b.position.y = -abs(sin(ph)) * 0.03 * a * st + sin(t * 1.6) * 0.003;
      b.position.x = sin(ph) * 0.014 * a;
      b.rotation.y = -sin(ph) * 0.08 * a;
      b.rotation.x = 0.025 * a + run * 0.17 + (this.pose.lean || 0) + (o.stoop || 0);
      b.rotation.z = sin(ph) * 0.02 * a;
      if (A) {
        // weight on one leg, a trunk that takes part, shoulders that come up
        b.rotation.z += A.sway * 0.022;
        b.position.x -= A.sway * 0.016;
        b.rotation.x += A.b + A.quiver * 0.003;
        legs.forEach((l) => {
          l.u.rotation.x -= A.b;
          l.u.rotation.z = -A.sway * 0.022;
        });
      }
      arms.forEach((m, i) => {
        if (A) m.u.position.y = sh0[i] + A.h * 0.017 + (o.air || 0) * 0.004;
        const own = this.pose[i ? 'L' : 'R'],
          q = (!own && !i && A?.R) || own,
          sw = sin(ph + i * PI),
          w = q || [sw * (0.36 + run * 0.55) * a - 0.03, 0.05, -0.2 - run * 1.1 - max(0, -sw) * 0.15 * a];
        for (let k = 0; k < 7; k++) J[i][k] = mix(J[i][k], w[k] || 0, 1 - Math.exp(-dt * (q ? 5 : 12)));
        m.u.rotation.set(J[i][0], 0, m.s * J[i][1]);
        m.k.rotation.set(J[i][2], 0, -m.s * J[i][3]);
        lift[i] = J[i][0] + J[i][2];
        m.h.rotation.set(
          -0.08 + J[i][4] + (w[4] === undefined ? wrist(fists.held(i), lift[i]) : 0),
          m.s * J[i][5],
          m.s * J[i][6],
        );
      });
      fists.update(dt, t, [this.grip.R, this.grip.L], lift);
      this.talk = max(0, this.talk - dt);
      const tk = this.talk > 0 ? 1 : 0;
      head.rotation.y = mix(
        head.rotation.y,
        clamp(this.look + (A ? A.l : 0), -1.2, 1.2) - b.rotation.y * 0.7,
        1 - Math.exp(-dt * 5),
      );
      head.rotation.x = mix(
        head.rotation.x,
        this.nod +
          (A ? A.n - A.b * 0.6 : 0) +
          tk * sin(t * 6.3) * 0.045 +
          sin(t * 0.9) * 0.015 -
          (o.stoop || 0) * 0.6,
        0.1,
      );
      head.rotation.z =
        tk * sin(t * 2.7) * 0.04 + (o.tilt || 0) * sin(t * 0.5) + (A ? A.t + A.quiver * 0.006 : 0);
      if (jaw) {
        const l = lips[o.lip],
          q =
            tk * (l >= 0 ? l * 0.0115 : max(0, 0.5 + 0.5 * sin(t * 17 + bl) * sin(t * 7.3)) * 0.0075) +
            this.gape * 0.03;
        jaw.position.y = mix(jaw.position.y, jz.y - q, 0.5);
        jaw.position.z = jz.z - q * 0.25;
      }
      o.extra?.(this, dt, t, v);
    },
  };
}
// Genzo's kambal: coarse hand-spun wool. The texture holds stripes and dirt, the weave is drawn here (2.4 m across the texture)
function wool(m) {
  m.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
float wv(vec2 q,float w){vec2 i=floor(q),f=fract(q)-.5;float o=mod(i.x+i.y,2.),r=fract(sin(dot(i,vec2(12.98,78.23)))*43758.5);float a=o>.5?f.x:f.y,b=o>.5?f.y:f.x;return mix(.5,(1.-3.2*a*a)*(1.-1.1*b*b)*(.72+.5*r),w);}
float wf0(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);vec2 k=vec2(12.98,78.23);return mix(mix(fract(sin(dot(i,k))*43758.5),fract(sin(dot(i+vec2(1,0),k))*43758.5),f.x),mix(fract(sin(dot(i+vec2(0,1),k))*43758.5),fract(sin(dot(i+1.,k))*43758.5),f.x),f.y);}`,
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
vec2 wq=vMapUv*760.;wq+=.35*sin(wq.yx*.21+sin(wq*.047)*2.);float wf=max(length(dFdx(wq)),length(dFdy(wq))),wh=wv(wq,smoothstep(.75,.22,wf)),wl=wf0(wq*vec2(.11,.16)+3.7)*.55+wf0(wq*vec2(.5,.09))*.45;
diffuseColor.rgb*=(.55+.75*wh)*(.45+1.0*wl);`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
{vec3 wx=dFdx(-vViewPosition),wy=dFdy(-vViewPosition),r1=cross(wy,normal),r2=cross(normal,wx);float wd=dot(wx,r1),hh=wh*.0009+wl*.0028;vec3 gr=sign(wd)*(dFdx(hh)*r1+dFdy(hh)*r2);normal=normalize((abs(wd)+1e-12)*normal-gr*faceDirection);}`,
      );
  };
  m.envMapIntensity = 0.6;
}
let men = 0;
export function makePerson(o) {
  if (o.hair === 'hood') {
    // Genzo
    const r = body('genzo', true),
      { thr, eyes } = lib.genzo.meta,
      j0 = r.B.jaw.position.clone(),
      hp = lib.genzo.meta.bones.find((b) => b.n === 'head').o;
    let jr = 0;
    const own = (men++ * 4.7) % 11;
    wool(r.M.hood.material);
    muddy(r.M.body.material, 0.3);
    muddy(r.M.dhoti.material, 0.42);
    r.M.body.material.color.setRGB(2.1, 1.85, 1.55); // the kurta under it: dusty, so that arms and legs can be told apart
    const w = walker(r, {
      body: 'genzo',
      stoop: 0.05,
      tilt: 0.05,
      // his jaw turns on its hinge; talking only strains at the thread, gape (0 to 1.5) tears it
      extra: (me, dt, t) => {
        const g = clamp(me.gape, 0, 1.6),
          tk =
            me.talk > 0
              ? lips.G >= 0
                ? lips.G * 0.13
                : max(0, 0.5 + 0.5 * sin(t * 17) * sin(t * 7.3)) * 0.075
              : g < 0.05
                ? strain(t + own)
                : 0,
          q = g * 0.52 + tk + (g > 0.2 ? sin(t * 47) * 0.012 : 0);
        jr = mix(jr, q, 0.5);
        me.jaw.rotation.x = jr;
        me.head.rotation.x -= g * 0.015; // the scream throws his head back
        me.jaw.position.set(j0.x, j0.y - jr * 0.04, j0.z + jr * 0.012);
        threadU.uTh.value = pulse.value = t;
      },
    });
    w.thread = threads(r, thr);
    deadHands(r.M.hands.material);
    nails(r.M.hands, lib.fist.meta.J.m);
    {
      // far off in the dark a dead face still shows: pale skin, a black mouth, a black split
      const m = r.M.head.material;
      m.defines = { ...m.defines, GENZO_HEAD: 1 };
      m.onBeforeCompile = (s) => {
        s.fragmentShader = s.fragmentShader.replace(
          '#include <emissivemap_fragment>',
          '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*vec3(.20,.25,.32)*smoothstep(2.,8.,length(vViewPosition));',
        );
        // near: a wet eye, never a bulb. What shines on his face stays below the bloom
        s.fragmentShader = s.fragmentShader.replace(
          '#include <opaque_fragment>',
          'float gl0=max(outgoingLight.r,max(outgoingLight.g,outgoingLight.b)),glM=mix(.42,1.,smoothstep(1.2,4.,length(vViewPosition)));outgoingLight*=min(1.,(glM+.25*(1.-exp(-max(0.,gl0-glM))))/max(gl0,.001));\n#include <opaque_fragment>',
        );
      };
      deadSkin(m);
    }
    // [0] the dead eye, a film of milk with a dull catchlight; [1] the other one: black, with one point of light in it
    w.eyes = [
      [eyes[1], spark(0.0011, new THREE.Color(0.2, 0.22, 0.23), 0.3)],
      [eyes[0], spark(0.0015, new THREE.Color(1.15, 1.25, 1.35), 0.34)],
    ].map(([p, e]) => {
      e.position.set(p[0] - hp[0], p[1] - hp[1], p[2] - hp[2] + eyes[2] * 1.05);
      w.head.add(e);
      return e;
    });
    w.face = still('genzo', 'head', [0, -1.7, -0.035]);
    {
      // the loose copy of his face keeps its stitches: a skin of bones that never move
      const sk = new THREE.Skeleton(r.sk.bones.map(() => new THREE.Bone())),
        t = new THREE.SkinnedMesh(w.thread.geometry, w.thread.material);
      sk.boneInverses.forEach((b) => b.identity());
      t.bindMode = 'detached';
      t.bind(sk, new THREE.Matrix4());
      t.frustumCulled = false;
      t.position.copy(w.face.children[0].position);
      w.face.add(t);
    }
    w.face.visible = false;
    w.root.add(w.face);
    w.root.scale.setScalar(o.size ? o.size / 1.1 : 1);
    w.blood = r.M.hands;
    w.mouth = null;
    // how he moves: haunt.js
    return haunt(
      w,
      Object.keys(CLOTH)
        .filter((n) => r.M[n])
        .map((n) => [r.M[n].material, CLOTH[n]]),
    );
  }
  const sato = o.hair === 'crop',
    r = body(sato ? 'kaka' : 'coat', true),
    w = walker(r, {
      body: sato ? 'kaka' : 'coat',
      lip: sato ? 'S' : 'H',
      stoop: sato ? 0.06 : 0,
      stride: sato ? 0.85 : 0.72,
      extra: (me, dt, t) => {
        const o = me.mood || {},
          A = me.actor.out;
        if (life)
          life.tick(dt, {
            look: me.look + A.l,
            turn: me.head.rotation.y,
            fear: max(o.fear || 0, A.f),
            grief: max(o.grief || 0, A.g),
            mad: max(o.mad || 0, A.m),
            smile: max(o.smile || 0, A.s),
            ask: max(o.ask || 0, A.a),
            dead: A.dead,
            talk: me.talk > 0,
            shut: me.shut,
            open: (j0 - me.jaw.position.y) / 0.0075,
            dog: dirt?.dog(me.head.rotation.y),
          });
        me.fists.fear = A.f;
        dirt?.tick(dt, { fear: max(o.fear || 0, A.f), dead: 0, breath: chest.uBr.value, head: me.head });
      },
    }),
    j0 = r.B.jaw.position.y,
    chest = breathLife(r.M.body.material, sato ? 1.2 : 1.17),
    life = makeLife(
      sato ? oldFace(r.M.head.material) : faceLife(r.M.head.material, [0.33, 1.375, 0.122]),
      chest,
    ),
    dirt = nightOf(r, life.F, sato ? 'kaka' : 'coat');
  w.life = life;
  w.actor = makeActor();
  w.eyes = [];
  w.face = null;
  // an old man's short soft hair is drawn like fur, on the skin his head already has
  if (sato) coat(r.sk, r.root, lib.kaka.parts[1], 0.0085, small ? 6 : 10, 900);
  if (o.woolscarf) {
    const m = new THREE.MeshStandardMaterial({ color: 0x8e121b, roughness: 0.97 }),
      rib = (() => {
        const c = document.createElement('canvas');
        c.width = c.height = 128;
        const x = c.getContext('2d');
        x.fillStyle = '#808080';
        x.fillRect(0, 0, 128, 128);
        for (let i = 0; i < 16; i++)
          for (let j = 0; j < 16; j++) {
            const g = x.createLinearGradient(i * 8, 0, i * 8 + 8, 0);
            g.addColorStop(0, '#333');
            g.addColorStop(0.5, '#eee');
            g.addColorStop(1, '#333');
            x.fillStyle = g;
            x.beginPath();
            x.ellipse(i * 8 + 4, j * 8 + 4, 2.6, 4.6, (i % 2 ? 1 : -1) * 0.5, 0, 7);
            x.fill();
          }
        const t = new THREE.CanvasTexture(c);
        t.wrapS = t.wrapT = THREE.RepeatWrapping;
        t.repeat.set(9, 3);
        return t;
      })();
    m.bumpMap = rib;
    m.bumpScale = 3;
    // one long band that goes round her neck twice: high at the back, low at the throat, with the folds of soft wool
    const N = 150,
      Q = 26,
      P = [],
      UV = [],
      IX = [],
      T = PI * 4.15;
    for (let i = 0; i <= N; i++) {
      const u = i / N,
        a = u * T + 0.5,
        o = smooth(0.1, 0.62, u), // the second turn lies over the first
        wd = 0.043 + 0.006 * sin(a * 1.7 + 2),
        R = 0.079 + 0.021 * o + 0.004 * sin(a * 2.3),
        yc = 1.372 - 0.027 * o - 0.017 * cos(a) + 0.007 * sin(a * 1.4 + 1),
        cap = 0.35 + 0.65 * Math.sqrt(smooth(0, 0.03, u) * smooth(1, 0.97, u));
      for (let k = 0; k <= Q; k++) {
        const b = (k / Q) * PI * 2,
          f = 1 + 0.13 * sin(b * 4 + a * 1.6) + 0.07 * sin(b * 7 - a * 2.6 + 1),
          r = R + cos(b) * 0.021 * f * cap,
          y = yc + sin(b) * wd * f * cap;
        P.push(sin(a) * r, y - cos(b) * 0.012 * max(0, cos(a)), cos(a) * r * 1.06 - 0.012);
        UV.push(u * 2, k / Q);
      }
    }
    for (let i = 0; i < N; i++)
      for (let k = 0; k < Q; k++) {
        const q = i * (Q + 1) + k;
        IX.push(q, q + Q + 1, q + 1, q + 1, q + Q + 1, q + Q + 2);
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2));
    g.setIndex(IX);
    g.computeVertexNormals();
    m.side = 2;
    const s = new THREE.Mesh(g, m);
    s.castShadow = s.receiveShadow = true;
    w.body.add(s);
    // the two ends come out from under it and hang over the coat
    for (const [x0, x1, l, z0] of [
      [0.03, 0.045, 0.34, 0.1],
      [0.062, 0.1, 0.25, 0.092],
    ]) {
      const n = 34,
        q = 22,
        P = [],
        UV = [],
        IX = [];
      for (let i = 0; i <= n; i++) {
        const u = i / n,
          cx = mix(x0, x1, smooth(0, 0.7, u)) + 0.004 * sin(u * 7),
          cz = z0 + 0.05 * smooth(0, 0.32, u) + 0.018 * smooth(0.35, 0.8, u),
          wd = 0.034 + 0.007 * u + 0.003 * sin(u * 9 + x0 * 90);
        for (let k = 0; k <= q; k++) {
          const b = (k / q) * PI * 2,
            c = cos(b),
            fold = 0.006 * sin(c * 5.5 + u * 3 + x1 * 40) * (1 - 0.5 * u);
          P.push(cx + c * wd, 1.352 - l * u - 0.006 * c * c * u, cz + sin(b) * 0.0085 + fold);
          UV.push((u * l) / 1.4, k / q);
        }
      }
      for (let i = 0; i < n; i++)
        for (let k = 0; k < q; k++) {
          const a = i * (q + 1) + k;
          IX.push(a, a + 1, a + q + 1, a + 1, a + q + 2, a + q + 1);
        }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2));
      g.setIndex(IX);
      g.computeVertexNormals();
      const e = new THREE.Mesh(g, m);
      e.castShadow = e.receiveShadow = true;
      w.body.add(e);
      for (let i = 0; i < 13; i++) {
        const f = new THREE.Mesh(new THREE.CylinderGeometry(0.0019, 0.0011, 0.05, 5), m),
          c = i / 6 - 1;
        f.position.set(x1 + 0.004 * sin(7) + c * 0.037, 1.352 - l - 0.026, z0 + 0.068 + 0.004 * sin(i * 5));
        f.rotation.set(sin(i * 3) * 0.12, 0, sin(i * 7) * 0.16);
        w.body.add(f);
      }
    }
  }
  return w;
}
export function makeWoman() {
  // Hana at night
  const r = body('home', true),
    { root, B, M } = r,
    b = B.body,
    head = B.head,
    jaw = B.jaw,
    jz = jaw.position.clone(),
    arms = ['R', 'L'].map((t, i) =>
      Object.assign(B['arm' + t], { k: B['fore' + t], h: B['hand' + t], s: i ? 1 : -1 }),
    ),
    legs = ['R', 'L'].map((t) => ({ u: B['leg' + t], k: B['shin' + t], f: B['foot' + t] })),
    fists = hands(r, 'home'),
    life = makeLife(faceLife(M.head.material, [0.3234, 1.3475, 0.1196]), breathLife(M.body.material, 1.15)),
    dirt = nightOf(r, life.F, 'home');
  let ph = 0,
    kn = 0;
  const A = arms.map(() => [0, 0, 0, 0]),
    sh0 = arms.map((m) => m.position.y),
    actor = makeActor();
  return {
    root,
    body: b,
    head,
    arms,
    legs,
    eyes: [],
    life,
    actor,
    turned: 0, // 1: her feet point backwards. Nobody ever says so
    jerk: 0, // the neck gives way to one side
    feet: [],
    mesh: M,
    fists,
    grip: { R: 0, L: 0 },
    animate(dt, t, speed, o = {}) {
      const E = actor.tick(dt, {
        moving: speed > 0.08,
        busy: o.sleep || o.pray || o.kneel || o.down || o.look || o.pull,
      });
      if (o.sleep) for (const k in E) if (k !== 's') E[k] = k === 'R' || k === 'L' ? null : 0;
      ph += dt * speed * 5.2;
      const a = min(1, speed / 0.6),
        run = smooth(1.8, 3, speed);
      b.position.y = -abs(sin(ph)) * 0.014 * a + sin(t * 1.5) * 0.003;
      b.rotation.z = sin(ph) * 0.014 * a;
      b.rotation.x = 0.02 * a + run * 0.1;
      b.rotation.y = -sin(ph) * 0.05 * a;
      b.rotation.z += E.sway * 0.022;
      b.position.x = -E.sway * 0.016;
      b.rotation.x += E.b + E.quiver * 0.003;
      kn = mix(kn, o.kneel ? 1 : 0, 0.2);
      b.position.y -= 0.15 * kn;
      legs.forEach((l, i) => {
        const p = ph + i * PI,
          s = sin(p),
          c = max(0, cos(p));
        l.u.rotation.x = -s * (0.2 + run * 0.14) * a - 1.22 * kn - E.b;
        l.u.rotation.z = -E.sway * 0.022;
        l.k.rotation.x = (c * 0.42 + 0.03) * a + 2.62 * kn;
        l.f.rotation.x = (max(0, -s) * 0.2 - c * 0.1) * a * (this.turned ? -1 : 1);
        l.f.rotation.y = this.turned ? PI : 0;
      });
      arms.forEach((m, i) => {
        const s = m.s,
          pull = i && o.pull,
          w = o.pray
            ? [-0.62, 0.02, -1.5, 0.5]
            : pull
              ? o.reach || [-1.0, 0.1, -0.55, 0.1]
              : !i && E.R
                ? E.R
                : [sin(ph + i * PI) * 0.22 * a - 0.06, 0.03, -0.22 - run * 0.5, 0.06];
        for (let k = 0; k < 4; k++) A[i][k] = mix(A[i][k], w[k], 0.12);
        m.position.y = sh0[i] + E.h * 0.017;
        m.rotation.set(A[i][0], 0, s * A[i][1]);
        m.k.rotation.set(A[i][2], 0, -s * A[i][3]);
        m.h.rotation.set(o.pray ? -0.25 : -0.05 + wrist(fists.held(i), A[i][0] + A[i][2]), 0, 0);
      });
      fists.update(dt, t, [this.grip.R, this.grip.L], [0, 0]);
      head.rotation.x = mix(
        head.rotation.x,
        (o.pray ? 0.3 : (o.down || 0) * 0.85) +
          E.n * (o.down > 0.2 ? 0.4 : 1) -
          E.b * 0.6 +
          sin(t * 0.8) * 0.02,
        0.08,
      );
      head.rotation.y = mix(head.rotation.y, (o.look || 0) + E.l, 0.06);
      const tk = o.talk > 0 ? 1 : 0;
      if (tk) head.rotation.x += sin(t * 6.1) * 0.004;
      head.rotation.z = mix(
        head.rotation.z,
        E.t + E.quiver * 0.006 + tk * sin(t * 2.3) * 0.05 + (o.shake ? sin(t * 31) * 0.012 : 0),
        0.1,
      );
      if (this.jerk) head.rotation.z = this.jerk;
      const q =
        tk * (lips.H >= 0 ? lips.H * 0.0115 : max(0, 0.5 + 0.5 * sin(t * 17) * sin(t * 7.3)) * 0.0075);
      jaw.position.y = mix(jaw.position.y, jz.y - q, 0.5);
      jaw.position.z = jz.z - q * 0.25;
      // o.fear and o.grief (0 to 1) can be given; if not, shaking means fear, and kneeling with a bowed head means grief
      life.tick(dt, {
        look: (o.look || 0) + E.l,
        turn: head.rotation.y,
        fear: max(E.f, o.fear ?? (o.shake ? 0.9 : 0)),
        grief: max(E.g, o.grief ?? (o.kneel && !o.pray ? 0.35 + (o.down || 0) * 0.5 : 0)),
        mad: max(E.m, o.mad || 0),
        smile: max(E.s, o.smile || 0),
        ask: max(E.a, o.ask || 0),
        dead: E.dead,
        talk: tk,
        down: o.down,
        shut: o.sleep || o.pray,
        open: (jz.y - jaw.position.y) / 0.0075,
        dog: dirt.dog(head.rotation.y),
      });
      fists.fear = E.dead ? 0 : E.f;
      dirt.tick(dt, { fear: max(E.f, o.fear || 0), dead: E.dead || this.turned, breath: life.breath, head });
    },
  };
}
// what fills the screen when he has you
export function makeGroom() {
  const root = new THREE.Group(),
    bd = new THREE.Group(),
    head = new THREE.Group(),
    face = new THREE.Group();
  root.add(bd);
  bd.scale.setScalar(1.3);
  bd.add(head);
  head.position.y = 1.56;
  const w = makePerson({ hair: 'hood' });
  w.root.scale.setScalar(1 / 1.3);
  w.root.position.set(0, -1.69 / 1.3, 0);
  head.add(w.root, face);
  w.B = null;
  const veil = new THREE.Group();
  root.traverse((o) => o.layers.set(2));
  return {
    root,
    body: bd,
    head,
    arms: w.arms.map((a) => a.u),
    veil,
    face,
    w,
    tear: 1,
    animate(dt, t) {
      w.gape = this.tear;
      w.pose = { L: [-1.5, 0.28, -0.65], R: [-1.5, 0.28, -0.65], lean: 0.1 };
      w.animate(max(dt, 0.05), t);
      w.root.position.set(0, -1.69 / 1.3, 0);
      w.root.rotation.set(0, 0, 0);
    },
  };
}
export function makeArm() {
  const g = new THREE.Group(),
    h = still('hand', 'body'),
    k = 0.9 + random() * 0.3;
  h.scale.set(random() < 0.5 ? -k : k, k, 0.92 + random() * 0.16);
  h.rotation.z = (random() - 0.5) * 1.4;
  h.children[0].material = Object.assign(lib.hand.parts[0].m, { side: 2 });
  g.add(h);
  g.visible = false;
  return g;
}
export const parts3 = lib;
