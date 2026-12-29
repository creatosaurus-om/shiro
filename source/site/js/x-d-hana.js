// What the night does to Hana: mud, torn cloth, sweat, wet hair, breath in the cold, a dupatta that follows her.
// Nothing here has a texture. The false Hana has copied her out of a mirror: the same stains, on the other side, and no sweat.
import * as THREE from 'three';
const { min, max, exp, sin, cos, random, hypot, atan2 } = Math,
  soft = (a, b, k) => a + (b - a) * (1 - exp(-k)),
  step = (a, b, x) => ((x = min(1, max(0, (x - a) / (b - a)))), x * x * (3 - 2 * x));
export const night = { dirt: { value: 0 }, tear: { value: 0 }, rain: { value: 0 }, T: { value: 0 }, cold: 0, dog: null };
// the order in which the checkpoints are played
const ORDER = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 36, 12, 21, 30, 31, 32, 33, 22, 23, 13, 34, 14, 15, 16, 24, 25, 26, 27, 28, 29, 35, 17, 18, 19, 20];
export function nightTick(dt, cp, world, rain, dog) {
  const i = ORDER.indexOf(cp),
    out = i < 6;
  night.T.value = (night.T.value + dt) % 600;
  // on the road only the rain and the hem; the false morning is clean: that is what is wrong with it
  night.dirt.value = out ? 0.24 : cp === 16 ? 0 : 0.06 + 0.94 * step(9, 33, i);
  night.tear.value = out || cp === 16 ? 0 : step(20, 35, i);
  night.rain.value = world === 'street' ? rain : 0;
  night.cold = world === 'street' ? 1 : 0;
  night.dog = dog;
}
export const NOISE = `float wh(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float wn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(wh(i),wh(i+vec3(1,0,0)),f.x),mix(wh(i+vec3(0,1,0)),wh(i+vec3(1,1,0)),f.x),f.y),mix(mix(wh(i+vec3(0,0,1)),wh(i+vec3(1,0,1)),f.x),mix(wh(i+vec3(0,1,1)),wh(i+vec3(1,1,1)),f.x),f.y),f.z);}`;
// mud, soot, holes and movement for one material. me: { mir, sw } of this body. cloth: the loose cloth with the red dupatta
export function wear(m, me, cloth) {
  const old = m.onBeforeCompile,
    key = m.customProgramCacheKey();
  m.defines = { ...m.defines, WEAR: cloth ? 2 : 1 };
  m.customProgramCacheKey = () => 'wear' + (cloth ? 2 : key);
  m.onBeforeCompile = (s, r) => {
    old.call(m, s, r);
    Object.assign(s.uniforms, { uMir: me.mir, uSw: me.sw, uDirt: night.dirt, uTear: night.tear, uRn: night.rain, uT: night.T });
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vW;varying vec2 vWu;uniform vec4 uSw;uniform float uT;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vW=position;vWu=uv;
        #if WEAR==2
        { float red=step(.42,uv.y)*step(uv.x,.41),hang=mix(.45*smoothstep(.85,.5,position.y),smoothstep(1.22,.7,position.y),red);
          vec3 q=uSw.xyz*hang; if(q.z*position.z<0.)q.z*=.2; if(q.x*position.x<0.)q.x*=.25;
          q+=vec3(sin(uT*2.1+position.y*7.),0.,sign(position.z)*(.6+.6*sin(uT*2.7+position.y*8.+position.x*6.)))*hang*uSw.w; transformed+=q; }
        #endif`,
      );
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vW;varying vec2 vWu;uniform float uMir,uDirt,uTear,uRn;float wK;' + NOISE)
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        { vec3 p=vec3(vW.x*uMir,vW.yz); float n=wn(p*11.)*.6+wn(p*37.)*.4,f=wn(p*vec3(160.,40.,160.));
          #if WEAR==2
          { // torn along the edges, threads left standing in the holes
            float red=step(.42,vWu.y)*step(vWu.x,.41),kam=step(vWu.y,.41)*step(vWu.x,.62),
              e=mix(kam*(.392-vWu.y)*2.4,min(vWu.x-.008,min(.392-vWu.x,min(vWu.y-.43,.985-vWu.y)))*1.6,red),
              c=wn(vec3(p.x*17.,p.z*17.,p.y*5.+3.)),d=uTear*.095*smoothstep(.56,.80,c)*max(red,kam)*smoothstep(1.05,.8,vW.y);
            if(e<d-.018*f) discard;
            diffuseColor.rgb*=1.-.55*smoothstep(.02,.0,e-d)*step(.004,d); }
          #endif
          float hem=smoothstep(.62,.06,p.y),kne=exp(-pow((p.y-.46)/.075,2.))*step(0.,p.z),cuf=exp(-pow((p.y-.80)/.09,2.))*smoothstep(.17,.2,abs(p.x)),
            g=uDirt*(.10+.95*hem*hem+.42*hem+.6*kne+.45*cuf),k=smoothstep(.02,.26,g-n*.62+.06);
          // where his hand held her arm: four fingers of soot
          float gr=smoothstep(.45,.9,uDirt)*smoothstep(1.03,1.045,p.y)*smoothstep(1.16,1.145,p.y)*smoothstep(.15,.17,p.x)*smoothstep(.5,.2,abs(fract((p.y-1.03+p.z*.12)/.030)-.5))*smoothstep(.25,.5,n);
          diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.105,.066,.036),vec3(.030,.021,.015),n)*(.8+.4*f),k*.86);
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.012,.009,.008),gr*.8);
          wK=max(uRn*smoothstep(.75,.35,n+.25-.35*smoothstep(1.,1.4,p.y)-.3*hem),k*.25*hem); diffuseColor.rgb*=1.-.42*uRn*wK; }`,
      )
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.38,wK*.8);');
  };
}
let mist = null;
const cloud = () => {
  if (mist) return mist;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d');
  // thin torn streaks, not a ball
  x.scale(1, 0.25);
  for (let i = 0; i < 14; i++) {
    const a = 16 + random() * 32,
      b = (20 + random() * 24) * 4,
      g = x.createRadialGradient(a, b, 0, a, b, 15);
    g.addColorStop(0, 'rgba(255,255,255,.3)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g;
    x.fillRect(0, 0, 64, 256);
  }
  return (mist = new THREE.CanvasTexture(c));
};
// one body: call tick once a frame after it has been posed
export function nightOf(r, face, coat) {
  const me = { mir: { value: 1 }, sw: { value: new THREE.Vector4() }, puffs: null },
    { root } = r,
    U = face,
    v = new THREE.Vector3();
  let px = null,
    pz = 0,
    pa = 0,
    vx = 0,
    vz = 0,
    va = 0,
    b0 = 0,
    up = false,
    sweat = 0,
    n = 0;
  wear(r.M.body.material, me);
  if (r.M.cloth && coat !== 'kaka') wear(r.M.cloth.material, me, 1);
  return {
    me,
    // o: fear, dead, breath (0..1), head
    tick(dt, o) {
      const p = root.position,
        a = root.rotation.y,
        far = px === null || hypot(p.x - px, p.z - pz) > 0.6;
      if (!dt) return;
      const X = far ? 0 : (p.x - px) / dt,
        Z = far ? 0 : (p.z - pz) / dt,
        da = far ? 0 : atan2(sin(a - pa), cos(a - pa)) / dt;
      px = p.x;
      pz = p.z;
      pa = a;
      // what she wears stays behind, and comes to rest after her
      vx = soft(vx, X * cos(a) - Z * sin(a), dt * 5);
      vz = soft(vz, X * sin(a) + Z * cos(a), dt * 5);
      va = soft(va, da, dt * 4);
      const lim = (q, m) => max(-m, min(m, q)),
        w = o.dead ? 0 : 1; // no air moves what he wears
      me.sw.value.set(
        w * lim(-vx * 0.09 - va * 0.028, 0.11),
        w * min(0.05, hypot(vx, vz) * 0.02),
        w * lim(-vz * 0.085, 0.16),
        w * (0.004 + 0.009 * night.cold + min(0.012, hypot(vx, vz) * 0.007)),
      );
      me.mir.value = o.dead ? -1 : 1;
      sweat = o.dead ? 0 : soft(sweat, step(0.35, 0.9, o.fear), dt * (o.fear > 0.4 ? 0.45 : 0.08));
      if (U?.uSweat) {
        U.uSweat.value = max(sweat, night.rain.value * 0.8);
        U.uDamp.value = o.dead ? 0 : max(night.rain.value, sweat * 0.75);
        U.uMir.value = me.mir.value;
        U.uPore.value = o.dead ? 0 : 1; // his copy of her skin has no pores
      }
      // breath in the cold: one cloud for every time the chest falls
      const b = o.breath || 0;
      if (b > b0 + 0.001) up = true;
      else if (up && b < b0 && b > 0.3) {
        up = false;
        if (night.cold && !o.dead && root.visible && root.parent) {
          me.puffs ||= [0, 1, 2].map(() => {
            const s = new THREE.Sprite(
              new THREE.SpriteMaterial({ map: cloud(), color: 0x7f8894, transparent: true, depthWrite: false, opacity: 0 }),
            );
            s.visible = false;
            root.parent.add(s);
            return s;
          });
          const s = me.puffs[n++ % 3];
          o.head.localToWorld(s.position.set(0, 0.03, 0.12));
          o.head.getWorldDirection(v);
          Object.assign(s.userData, { t: 0, x: v.x, z: v.z, k: 0.7 + o.fear * 0.6 });
          s.material.rotation = (random() - 0.5) * 0.8;
          s.visible = true;
        }
      }
      b0 = b;
      me.puffs?.forEach((s) => {
        if (!s.visible) return;
        const u = s.userData,
          k = (u.t += dt) / 0.7;
        if (k > 1 || !root.visible) return void (s.visible = false);
        const f = 0.34 * exp(-u.t * 3) * dt;
        s.position.x += u.x * f;
        s.position.z += u.z * f;
        s.position.y += dt * (0.015 + 0.05 * k);
        const w = 0.04 + 0.12 * Math.sqrt(k) * u.k;
        s.scale.set(w, w * 0.65, 1);
        s.material.opacity = 0.2 * u.k * min(1, k * 5) * (1 - k) ** 1.5;
      });
    },
    // where the dog sits in her field of view: [side, height] for the eyes, or null
    dog(turn) {
      const d = night.dog;
      if (!d || !root.visible) return null;
      const x = d.x - root.position.x,
        z = d.z - root.position.z,
        l = hypot(x, z),
        a = root.rotation.y + turn,
        s = atan2(sin(atan2(x, z) - a), cos(atan2(x, z) - a));
      return l > 3.5 || l < 0.3 || Math.abs(s) > 0.75 ? null : [s * 1.25, -min(0.85, (1.05 / l) * 0.6)];
    },
  };
}
