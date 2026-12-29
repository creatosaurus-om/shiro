// Everything the clearing is carved from: the loader of the four statues, wet mossy stone that can crack open and glow, fire, fog.
import * as THREE from 'three';
import { picture, packed } from '../img.js';
import { mirrorU } from '../gfx.js';
export const OX = 1400; // the clearing's x, taken off inside the shaders
export const U = {
  uT: { value: 0 },
  uK4: { value: new THREE.Vector4() },
  uC: { value: 0 },
  uWind: { value: 0.25 },
  uMo: { value: null },
  uMn: { value: null },
  uDim: { value: 1 },
  uMoonK: { value: 1 },
};

const gray = async (n) => {
  const t = await picture(packed('REAL', n) || 'real/' + n + '.webp', false);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
};
// small files: every number is stored as the difference to the one before (written by assets/rite_cast.py)
export async function carved(n, maps = true) {
  const buf =
      packed('REAL', n + '.bin') || new Uint8Array(await (await fetch('real/' + n + '.bin')).arrayBuffer()),
    d = new Uint8Array(
      await new Response(
        new Blob([buf]).stream().pipeThrough(new DecompressionStream('deflate')),
      ).arrayBuffer(),
    ),
    hl = new DataView(d.buffer).getUint32(0, true),
    meta = JSON.parse(new TextDecoder().decode(d.subarray(4, 4 + hl)));
  let o = 4 + hl;
  const take = (n, k) => {
    const out = new Int32Array(n * k),
      N = n * k;
    for (let c = 0; c < k; c++) {
      let v = 0;
      for (let i = 0; i < n; i++) {
        const z = d[o + c * n + i] | (d[o + N + c * n + i] << 8);
        v += (z >> 1) ^ -(z & 1);
        out[i * k + c] = v;
      }
    }
    o += N * 2;
    return out;
  };
  const parts = meta.parts.map((p) => {
    const q = take(p.v, 3),
      u = take(p.v, 2),
      a = take(p.v, 1),
      ix = take(p.f * 3, 1),
      pos = new Float32Array(p.v * 3),
      uv = new Float32Array(p.v * 2),
      ao = new Float32Array(p.v);
    for (let i = 0; i < p.v; i++) {
      for (let k = 0; k < 3; k++) pos[i * 3 + k] = p.lo[k] + (q[i * 3 + k] / 4095) * (p.hi[k] - p.lo[k]);
      uv[i * 2] = u[i * 2] / 2047;
      uv[i * 2 + 1] = u[i * 2 + 1] / 2047;
      ao[i] = a[i] / 63;
    }
    // smooth normals, across the seams of the texture too
    const key = new Map(),
      id = new Int32Array(p.v),
      N = [];
    for (let i = 0; i < p.v; i++) {
      const k = q[i * 3] + q[i * 3 + 1] * 4096 + q[i * 3 + 2] * 16777216;
      if (!key.has(k)) {
        key.set(k, N.length);
        N.push([0, 0, 0]);
      }
      id[i] = key.get(k);
    }
    for (let i = 0; i < ix.length; i += 3) {
      const [a, b, c] = [ix[i] * 3, ix[i + 1] * 3, ix[i + 2] * 3],
        e = [0, 1, 2].map((k) => pos[b + k] - pos[a + k]),
        f = [0, 1, 2].map((k) => pos[c + k] - pos[a + k]),
        n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]];
      for (let j = 0; j < 3; j++) for (let k = 0; k < 3; k++) N[id[ix[i + j]]][k] += n[k];
    }
    const nn = new Float32Array(p.v * 3);
    for (let i = 0; i < p.v; i++) {
      const v = N[id[i]],
        l = Math.hypot(...v) || 1;
      for (let k = 0; k < 3; k++) nn[i * 3 + k] = v[k] / l;
    }
    const g = new THREE.BufferGeometry(),
      A = (n, a, k) => g.setAttribute(n, new THREE.BufferAttribute(a, k));
    A('position', pos, 3);
    A('normal', nn, 3);
    A('uv', uv, 2);
    A('ao', ao, 1);
    g.setIndex(new THREE.BufferAttribute(p.v < 65536 ? new Uint16Array(ix) : new Uint32Array(ix), 1));
    return g;
  });
  const [relief, crack] = maps ? await Promise.all([gray(n + '_r'), gray(n + '_k')]) : [];
  return { parts, eyes: meta.eyes, relief, crack };
}

const NOISE = `float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float h21(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
float vn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
float vn2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
vec3 heat(float x){return vec3(1.,.27,.035)*x+vec3(1.,.62,.22)*x*x*x*.45;}`;

// kind: 'statue' (own maps, eyes, cracks), 'world' (anything built of stone), 'disc' (the carved floor, with the four channels)
export function stoneMat(kind, o = {}) {
  const m = new THREE.MeshStandardMaterial({
      color: o.color ?? 0x8d918c,
      roughness: 0.9,
      envMapIntensity: o.env ?? 0.75,
    }),
    S = kind === 'statue',
    D = kind === 'disc',
    own = (m.userData.u = S
      ? {
          uK: { value: 0 },
          uR: { value: o.relief },
          uX: { value: o.crack },
          uE0: { value: o.eyes[0] },
          uE1: { value: o.eyes[1] },
          uD0: { value: o.dir[0] },
          uD1: { value: o.dir[1] },
          uEr: { value: o.er },
          uH: { value: o.h },
          uBw: { value: new THREE.Vector4() }, // the head has turned: bow, turn, height of the neck, where it ends in front (x-ritual.js)
          uNk: { value: new THREE.Vector3() },
          uHa: { value: new THREE.Vector4(0, 0, 0, 1) }, // a hand: where, how wide, and where it went
          uHm: { value: new THREE.Vector3() },
        }
      : D
        ? { ...mirrorU }
        : {});
  m.defines = { ...m.defines, [kind.toUpperCase()]: 1, ...(o.lit ? { LITTLE: 1 } : {}) };
  m.customProgramCacheKey = () => 'rite' + kind + (o.lit ? 1 : 0);
  m.onBeforeCompile = (s) => {
    Object.assign(
      s.uniforms,
      { uT: U.uT, uK4: U.uK4, uC: U.uC, uMoonK: U.uMoonK, uMo: U.uMo, uMn: U.uMn },
      own,
    );
    s.vertexShader = s.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vO,vNo; varying float vAo; varying vec2 vU; attribute float ao;
        #ifdef LITTLE
        attribute vec2 lit; varying vec2 vLit; varying vec3 vL;
        #endif
        #ifdef STATUE
        uniform vec4 uBw,uHa; uniform vec3 uNk,uHm;
        #endif
        #ifdef DISC
        uniform mat4 uMirM; varying vec4 vMir;
        #endif`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        { vec4 q=vec4(position,1.); vec3 n=normal; vU=uv; vAo=ao;
        #ifdef LITTLE
        vLit=lit; vL=position;
        #endif
        #ifdef USE_INSTANCING
        q=instanceMatrix*q; n=mat3(instanceMatrix)*n;
        #endif
        #ifndef STATUE
        q=modelMatrix*q; q.x-=${OX}.;
        #endif
        #ifdef DISC
        vMir=uMirM*modelMatrix*vec4(position,1.);
        #endif
        vO=q.xyz; vNo=n; }
        #ifdef STATUE
        { vec3 d=(position-uHa.xyz)/uHa.w; transformed+=uHm*exp(-dot(d,d)); float w=smoothstep(uBw.z,uBw.z+.07,position.y)*step(uBw.w,position.z);
          vec3 q=transformed-uNk; float a=uBw.x*w,c=cos(a),s=sin(a); q.yz=vec2(q.y*c-q.z*s,q.y*s+q.z*c); a=uBw.y*w; c=cos(a); s=sin(a); q.xz=vec2(q.x*c+q.z*s,q.z*c-q.x*s); transformed=q+uNk; }
        #endif`,
      );
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vO,vNo; varying float vAo; varying vec2 vU; uniform sampler2D uMo,uMn; uniform float uT,uC,uMoonK; uniform vec4 uK4; uniform mat3 normalMatrix;
        #ifdef LITTLE
        varying vec2 vLit; varying vec3 vL;
        #endif
        ${NOISE}
        #ifdef STATUE
        uniform sampler2D uR,uX; uniform float uK,uEr,uH; uniform vec3 uE0,uE1,uD0,uD1;
        // x: height of the lid, y: how much of the slit is open here
        vec2 eye(vec3 p,vec3 e,vec3 d,float op){ vec3 q=(p-e)/uEr; float r2=dot(q,q); if(r2>7.)return vec2(0.); float u=dot(q,d), v=q.y-dot(vec2(q.x,q.z),d.xz)*d.y*.5; float w=smoothstep(1.25,.75,abs(u)), y=-.20+.20*u*u, k=(v-y);
          float lid=exp(-(u*u*1.1+v*v*3.2)*1.2), gr=exp(-pow(abs(k)/.10,2.))*w, crease=exp(-pow(abs(v-.52+.30*u*u)/.09,2.))*w; float o=op*.15*(1.-u*u*.9);
          return vec2(lid*.34-gr*.20-crease*.09, w*smoothstep(o+.05,o-.05,abs(k-o*.6))*step(.01,op)); }
        // water that comes out of the stone. x: wet, y: the bright thread in it
        vec2 tear(vec3 p,vec3 e,vec3 d){ vec3 q=(p-e)/uEr; vec2 h=normalize(d.xz); float y=-q.y, l=smoothstep(.15,.42,uK)*9.; if(y<.2||y>l||dot(q.xz,q.xz)>16.)return vec2(0.); float u=abs(dot(q.xz,h)+.16*sin(y*1.3+e.x*90.)+.1*sin(y*2.9)); return vec2(smoothstep(.75,.3,u),smoothstep(.24,.08,u)*(.35+.65*smoothstep(.82,1.,sin(y*1.1-uT*1.6+e.x*40.))+smoothstep(.8,0.,l-y)))*smoothstep(.2,.6,y); }
        #endif
        #ifdef DISC
        uniform sampler2D uMir; uniform float uMirK; varying vec4 vMir;
        float ln(float d,float w){float f=fwidth(d);return 1.-smoothstep(w-f,w+f,abs(d));}
        // what is cut into the floor. x: depth, y: light in it
        vec2 carve(vec2 p){
          float r=length(p), a=atan(p.y,p.x); vec2 q=abs(p); float ax=min(q.x,q.y), al=max(q.x,q.y); int id=q.x>q.y?(p.x>0.?1:3):(p.y>0.?2:0); float k=id==0?uK4.x:id==1?uK4.y:id==2?uK4.z:uK4.w;
          float run=smoothstep(.12,.72,k)*(11.2-.96); float at=10.1-al; // how far the fire has come down this channel
          float rag=(vn2(vec2(al*3.,uT*2.))-.5)*.5; float on=smoothstep(0.,.35,run-at-rag)*step(.001,k), head=exp(-pow(abs(run-at)*1.6,2.))*step(.02,k)*step(k,.74);
          float ch=ln(ax,.055)*step(.98,r)*step(al,10.1), wall=ln(ax,.085)*step(.98,r)*step(al,10.1); vec2 o=vec2(wall*.6+ch*.6, ch*(on*(.75+.45*vn2(vec2(al*5.+uT*3.4,ax*22.)))+head*1.3));
          float aq=abs(mod(a+.785398,1.570796)-.785398); // 0 on a channel, .785 half way to the next
          float t2=smoothstep(.70,.96,k), fill=step(.001,k)*smoothstep(aq,aq+.12,t2*1.0);
          float ring=max(ln(r-1.0,.028),ln(r-2.24,.02)); ring=max(ring,max(ln(r-2.36,.012),ln(r-3.62,.03))); o.x=max(o.x,ring*.8); o.y=max(o.y,ring*fill*.85);
          if(r<3.7&&r>1.){ float n=32., s=a*n/6.28318, c=abs(fract(s)-.5); // petals
            float pe=(r-2.42)/1.1; float w=.44*sqrt(max(0.,1.-pow(max(pe,0.),2.4))); float pd=(c-w); float pt=ln(pd,.045)*step(2.42,r)*step(r,3.56); o.x=max(o.x,pt*.6); o.y=max(o.y,pt*fill*.42);
            // rangoli in the Kumaoni way: rows of dots, and one line that loops between them
            float ld=a*24./6.28318, lp=(fract(ld)-.5)*r*.2618; float dots=smoothstep(.038,.028,length(vec2(lp,r-1.33)))+smoothstep(.034,.024,length(vec2(lp,r-1.95)))+smoothstep(.026,.018,length(vec2((fract(ld+.5)-.5)*r*.2618,r-2.12)));
            float loop=max(ln(r-1.64-.16*sin(a*12.),.014),ln(r-1.64+.16*sin(a*12.),.014)); float dr=clamp(dots+loop,0.,1.)*step(.09,ax); o.x=max(o.x,dr*.55); o.y=max(o.y,dr*fill*.55); }
          float slot=step(abs(p.x),.028)*step(abs(p.y),.24); float rim=smoothstep(.09,.05,max(abs(p.x)-.0,abs(p.y)-.21)); float in2=ln(r-.62,.02); o.x=max(o.x,max(slot*1.4,max(rim*.35,in2*.6))); o.y=max(o.y,(slot*1.6+in2*.9+rim*.25)*uC);
          return o; }
        #endif
        vec3 bumpy(vec3 n,float h,float hx,float hy){vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition),r1=cross(sy,n),r2=cross(n,sx);float d=dot(sx,r1)*(gl_FrontFacing?1.:-1.);vec3 g=sign(d)*((hx-h)*r1+(hy-h)*r2);return normalize((abs(d)+1e-12)*n-g);}`,
      )
      .replace(
        '#include <map_fragment>',
        `
        vec3 nO=normalize(vNo), wT=pow(abs(nO),vec3(5.)); wT/=wT.x+wT.y+wT.z; vec3 tp=vO*${S ? '1.15' : '.62'};
        vec3 rk=texture2D(uMo,tp.zy).rgb*wT.x+texture2D(uMo,tp.xz).rgb*wT.y+texture2D(uMo,tp.xy).rgb*wT.z; float lu=dot(rk,vec3(.3,.55,.15));
        float n1=vn(vO*2.3), n2=vn(vO*9.), n3=vn(vO*31.); float glow=0., carved=0., wetK=0.; vec3 emit=vec3(0.);
        vec3 st=mix(vec3(lu),rk,.16)*vec3(.93,1.,1.03)*.95; st*=.55+.7*n1; float cav=vAo;
        #ifdef STATUE
        float rel=texture2D(uR,vU).r, cr=texture2D(uX,vU).r; st=mix(vec3(dot(st,vec3(.33))),st,.7)*(.42+1.1*rel); st=mix(st,vec3(.40,.42,.40),.22);
        float op=max(smoothstep(.62,1.,uK),.2*smoothstep(.31,.43,uK))*(.86+.14*sin(uT*.7)); vec2 e0=eye(vO,uE0,uD0,op),e1=eye(vO,uE1,uD1,op); vec2 ey=e0+e1;
        #endif
        #ifdef DISC
        vec2 cv=carve(vO.xz); carved=cv.x; glow=cv.y; cav=1.; st*=.95+.4*n2;
        { float r=length(vO.xz), g=vn2(vO.xz*55.), g2=vn2(vO.xz*23.+9.); float mus=exp(-pow(abs(r-3.73-(g2-.5)*.07)/.05,2.))*smoothstep(.52,.72,g); float salt=exp(-pow(abs(r-.82-(g2-.5)*.05)/.035,2.))*smoothstep(.3,.6,g);
          st=mix(st,vec3(.20,.13,.012),mus); st=mix(st,vec3(.42),salt*.8); st=mix(st,vec3(.36,.33,.29),clamp(carved,0.,1.)*.0); }
        #endif
        // moss: on top of things, in the cracks, near the ground
        float up=nO.y*.5+.5, mo=smoothstep(.50,.78,up*.55+n1*.42+(1.-cav)*.22+(n2-.5)*.38+(lu<.35?.06:0.)${D ? '-.30+carved*.10' : S ? '-.06' : '+.04'});
        vec3 mc=mix(vec3(.030,.046,.014),vec3(.115,.135,.040),n3*.7+n2*.4)*(.55+lu);
        float drip=smoothstep(.45,.8,vn(vec3(vO.x*7.,vO.y*.7,vO.z*7.)))*(1.-abs(nO.y)); st*=1.-.42*drip; // black rain streaks
        st=mix(st,mc,mo*${D ? '.8' : '.88'});
        #ifdef STATUE
        float k0=smoothstep(.26,.05,cr); st*=1.-.80*k0; { float fy=vO.y/uH*.62+n1*.14; float g=smoothstep(fy,fy+.10,uK-.10)*step(.001,uK); float hot=exp(-pow(max(uK-fy-.12,0.)*3.,2.))*g; float puls=.72+.28*sin(uT*1.7+vO.y*5.+n1*6.); float core=smoothstep(.15,.03,cr); emit+=heat(core*(.75+hot*1.8)*g*puls)*1.5+vec3(1.,.28,.05)*exp(-cr*4.2)*g*(.05+hot*.4)*puls; }
        emit+=st*cav*vec3(1.,.40,.12)*smoothstep(.02,.4,uK)*(.93+.07*sin(uT*11.+vO.y*3.))*max(dot(nO,vec3(0.,-.32,.95))*.8+.2,0.)*(1.25-.8*vO.y/uH)*.85; // its own lamp, seen from afar
        st*=1.-.55*smoothstep(-.03,-.16,ey.x); emit+=vec3(1.,.62,.22)*ey.y*5.5*op+vec3(1.,.4,.1)*max(ey.x,0.)*op*.10;
        { vec2 te=max(tear(vO,uE0,uD0),tear(vO,uE1,uD1)); st*=1.-.72*te.x; emit+=mix(vec3(.30,.40,.55),vec3(1.4,.72,.26),smoothstep(.35,.9,uK))*te.y*.55; }
        #endif
        #ifdef DISC
        { float pa=clamp(carved*1.6,0.,1.)*step(length(vO.xz),3.66)*(.35+.65*smoothstep(.25,.7,vn2(vO.xz*6.))); st=mix(st,vec3(.34,.31,.26),pa*.75); carved*=.3; } // rice paste in the cuts, mostly washed away
        #endif
        #ifdef LITTLE
        { float sm=smoothstep(.10,.02,length(vec2(vL.x,(vL.y-.58)*.62))-.07*n2)*step(0.,vL.z); st=mix(st,vec3(.40,.062,.010)*(.55+.7*n3),sm*.92); } // sindoor
        #endif
        st*=mix(1.,.14,clamp(carved,0.,1.)); st*=.25+.75*cav;
        #ifdef LITTLE
        { float k=vLit.x<.5?uK4.x:vLit.x<1.5?uK4.y:vLit.x<2.5?uK4.z:uK4.w; float g=smoothstep(vLit.y,vLit.y+.06,k); vec3 cd=vec3(0.,.10,.62)-vL; float d2=dot(cd,cd); emit+=st*vec3(1.,.48,.16)*g*(1.7*max(dot(normalize(vNo),vec3(0.,1.,0.))*.15+.5,0.)*exp(-d2*1.1))*(.85+.15*sin(uT*9.+vLit.y*70.)); }
        #endif
        diffuseColor.rgb*=st*2.;
        #ifndef DISC
        { vec3 nv=normalize(vNormal), l1=normalize((viewMatrix*vec4(-.62,.70,.36,0.)).xyz); float rim=pow(max(0.,1.-abs(dot(nv,normalize(vViewPosition)))),2.6); emit+=st*cav*vec3(.30,.46,.80)*uMoonK*(1.+1.5*smoothstep(5.,14.,vViewPosition.z))*(max(dot(nv,l1)*.8+.2,0.)*.62+rim*1.15); }
        #endif`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        wetK=smoothstep(.35,.75,vn(vO*1.1+7.)*.8+n2*.25)*(1.-mo*.8); roughnessFactor=mix(.93,${D ? '.16' : '.40'},wetK*${D ? '1.' : '.8'});`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `
        { vec3 a=texture2D(uMn,tp.zy).xyz*2.-1.,b=texture2D(uMn,tp.xz).xyz*2.-1.,c=texture2D(uMn,tp.xy).xyz*2.-1.; vec3 d=vec3(0.,a.y,a.x)*wT.x+vec3(b.x,0.,b.y)*wT.y+vec3(c.x,c.y,0.)*wT.z; normal=normalize(normal+normalMatrix*d*mix(${S ? '.42' : '.95'},.25,mo*.5)*${D ? '.55' : '1.'});
          float h=mo*n3*.006, hx=h+dFdx(h), hy=h+dFdy(h);
          #ifdef STATUE
          vec2 ux=dFdx(vU),uy=dFdy(vU); if(dot(ux,ux)+dot(uy,uy)<.002){ h+=rel*.011; hx+=texture2D(uR,vU+ux).r*.011; hy+=texture2D(uR,vU+uy).r*.011; } h-=k0*.006; hx-=smoothstep(.26,.05,cr+dFdx(cr))*.006; hy-=smoothstep(.26,.05,cr+dFdy(cr))*.006;
          vec3 px=vO+dFdx(vO),py=vO+dFdy(vO); h+=ey.x*uEr; hx+=(eye(px,uE0,uD0,op).x+eye(px,uE1,uD1,op).x)*uEr; hy+=(eye(py,uE0,uD0,op).x+eye(py,uE1,uD1,op).x)*uEr;
          #endif
          #ifdef DISC
          h-=carved*.035; hx-=(carved+dFdx(carved))*.035; hy-=(carved+dFdy(carved))*.035;
          #endif
          normal=bumpy(normal,h,hx,hy); }`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `
        #ifdef DISC
        emit+=heat(glow)*.95; { vec2 q=abs(vO.xz); float ax=min(q.x,q.y); float k=q.x>q.y?(vO.x>0.?uK4.y:uK4.w):(vO.z>0.?uK4.z:uK4.x); float al=max(q.x,q.y); float on=smoothstep(0.,.8,smoothstep(.12,.72,k)*10.24-(10.1-al))*step(.001,k); emit+=diffuseColor.rgb*vec3(1.,.42,.12)*on*exp(-ax*3.2)*1.5; float r=length(vO.xz); emit+=diffuseColor.rgb*vec3(1.,.45,.15)*uC*exp(-r*.7)*2.; }
        #endif
        totalEmissiveRadiance+=emit;`,
      );
    if (D)
      s.fragmentShader = s.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
        { vec2 mu=vMir.xy/vMir.w+(normal-nonPerturbedNormal).xy*.05; vec3 mc2=vec3(0.); for(int i=0;i<4;i++){float a=float(i)*1.57+h21(gl_FragCoord.xy)*6.28; mc2+=min(texture2D(uMir,mu+vec2(cos(a),sin(a)*1.8)*.012*(1.2-wetK)).rgb,vec3(3.));} float fr=.05+.95*pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),4.); outgoingLight+=mc2*.25*fr*uMirK*wetK*1.1; }
        #include <opaque_fragment>`,
      );
  };
  return m;
}

const FOG = 'float fogA(float d){return exp(-d*d*.0036);}'; // how much of a light is left after d metres
const sprite = (vs, fs, o = {}) =>
  new THREE.ShaderMaterial({
    uniforms: { uT: U.uT, uK4: U.uK4, uC: U.uC, uWind: U.uWind, uDim: U.uDim, ...(o.uniforms || {}) },
    transparent: true,
    depthWrite: false,
    side: 2,
    blending: o.blend ?? THREE.AdditiveBlending,
    vertexShader:
      `uniform float uT,uC,uWind,uDim; uniform vec4 uK4; float kOf(float i){return i<.5?uK4.x:i<1.5?uK4.y:i<2.5?uK4.z:uK4.w;} ${NOISE}${FOG}\n` +
      vs,
    fragmentShader: `uniform float uT,uC,uWind,uDim; uniform vec4 uK4; ${NOISE}${FOG}\n` + fs,
  });
const cards = (n, attrs, mat, seg = [1, 1]) => {
  const q = new THREE.PlaneGeometry(1, 1, ...seg),
    g = new THREE.InstancedBufferGeometry();
  g.index = q.index;
  g.setAttribute('position', q.attributes.position);
  g.setAttribute('uv', q.attributes.uv);
  for (const [k, a, s] of attrs)
    g.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(a), s));
  g.instanceCount = n;
  const m = new THREE.Mesh(g, mat);
  m.frustumCulled = false;
  m.layers.set(1);
  return m;
};
// flames: L = [x, y, z, size, statue, threshold, climbs(1) or stays(0)]
export function flames(L) {
  const A = [],
    B = [];
  L.forEach((f, i) => {
    A.push(f[0] - OX, f[1], f[2], f[3]);
    B.push(f[4], f[5], f[6], (i * 0.618) % 1);
  });
  const m = cards(
    L.length,
    [
      ['a', A, 4],
      ['b', B, 4],
    ],
    sprite(
      `attribute vec4 a,b; varying vec2 u; varying float vk,vs,vd; void main(){ float k=kOf(b.x); float on=smoothstep(b.y,b.y+.10,k); if(b.z>.5) on*=1.-smoothstep(b.y+.20,b.y+.42,k); vs=b.w; vk=on; u=uv; vec4 p=viewMatrix*vec4(a.x+${OX}.,a.y,a.z,1.); vd=-p.z; float s=a.w*(.35+.65*on)*(.9+.2*sin(uT*7.+b.w*40.)); float gu=uWind*(.5+.5*sin(uT*.9-a.x*.25+a.z*.2)*sin(uT*.37+a.z*.15)); s*=1.-.28*gu; vec3 up=normalize((viewMatrix*vec4(.8*gu,1.,.6*gu,0.)).xyz+vec3(sin(uT*1.9+b.w*9.)*.12*(1.+uWind*2.),0.,0.)); vec3 r=normalize(cross(up,vec3(0.,0.,1.))); p.xyz+=-r*position.x*s*.62+up*(position.y+.44)*s; if(on<.004)p=vec4(0.,0.,9.,1.); gl_Position=projectionMatrix*p; }`,
      `varying vec2 u; varying float vk,vs,vd; void main(){ vec2 p=vec2(u.x-.5,u.y); float t=uT*1.7+vs*37.; float n=vn(vec3(p.x*5.,p.y*3.2-t*1.6,t*.5+vs*9.))*.62+vn(vec3(p.x*11.,p.y*7.-t*3.1,t))*.38; p.x+=(n-.5)*.42*p.y; float w=.30*pow(max(1.-p.y,0.),.72)*smoothstep(-.02,.16,p.y); float d=1.-abs(p.x)/max(w,.001); float f=smoothstep(0.,.75,d+(n-.62)*1.5*p.y); f*=smoothstep(1.,.55,p.y+(.5-n)*.6); vec3 c=mix(vec3(1.,.16,.015),vec3(1.,.52,.12),smoothstep(.1,.6,f))+vec3(.9,.7,.4)*smoothstep(.62,1.,f)*(1.-p.y); c=mix(c,vec3(.25,.4,1.)*.7,smoothstep(.13,.02,p.y)*.6); gl_FragColor=vec4(c*f*vk*1.05*fogA(vd)*uDim,1.); if(f*vk<.01)discard; }`,
    ),
  );
  m.renderOrder = 6;
  m.layers.set(0); // the wet stones mirror them
  return m;
}
// low ground fog and the pale wall of it between the trees. L = [x, y, z, w, h, alpha]
export function fog(L, seats) {
  const A = [],
    B = [];
  L.forEach((f, i) => {
    A.push(f[0] - OX, f[1], f[2], (i * 0.618) % 1);
    B.push(f[3], f[4], f[5], 0);
  });
  const m = cards(
    L.length,
    [
      ['a', A, 4],
      ['b', B, 4],
    ],
    sprite(
      `attribute vec4 a,b; varying vec2 u; varying vec3 vc; varying float va,vs; uniform vec3 uFog; void main(){ u=uv; vs=a.w; vec3 w=a.xyz; w.x+=sin(uT*.05+a.w*30.)*1.3; w.z+=cos(uT*.043+a.w*50.)*1.3; vec4 p=viewMatrix*vec4(w.x+${OX}.,w.y,w.z,1.); float d=-p.z; vc=uFog; for(int i=0;i<4;i++){ vec2 s=i==0?vec2(0.,-10.):i==1?vec2(10.,0.):i==2?vec2(0.,10.):vec2(-10.,0.); vec2 q=w.xz-s; vc+=vec3(1.,.38,.11)*.085*kOf(float(i))/(1.+dot(q,q)*.22); } vc+=vec3(1.,.40,.12)*.10*uC/(1.+dot(w.xz,w.xz)*.2); va=b.z*smoothstep(1.2,4.5,d); vec3 up=(viewMatrix*vec4(0.,1.,0.,0.)).xyz; vec3 r=normalize(cross(up,vec3(0.,0.,1.))); p.xyz+=r*position.x*b.x+up*position.y*b.y; gl_Position=projectionMatrix*p; }`,
      `varying vec2 u; varying vec3 vc; varying float va,vs; void main(){ vec2 p=u-.5; float n=vn(vec3(u*vec2(3.,2.)+vs*20.,uT*.06))*.65+vn(vec3(u*vec2(7.,5.)-vs*9.,uT*.09))*.35; float a=smoothstep(.5,.08,length(p*vec2(1.,1.)))*smoothstep(.22,.75,n+.12); gl_FragColor=vec4(vc,a*va*uDim); }`,
      { blend: THREE.NormalBlending, uniforms: { uFog: { value: new THREE.Color(0.02, 0.034, 0.06) } } },
    ),
  );
  m.renderOrder = 4;
  return m;
}
// steam from the moss and sparks, both only while a statue is waking. seats = [[x, z, h], ...]
export function breath(seats) {
  const A = [],
    B = [],
    S = [],
    n = 13;
  seats.forEach(([x, z, h], i) => {
    for (let k = 0; k < n; k++) {
      const a = Math.random() * 6.28,
        r = 0.25 + Math.random() * 0.4;
      A.push(x - OX + Math.cos(a) * r, 0.5 + Math.random() * h, z + Math.sin(a) * r, Math.random());
      B.push(i, 0.9 + Math.random() * 0.8);
    }
  });
  const m = cards(
    4 * n,
    [
      ['a', A, 4],
      ['b', B, 2],
    ],
    sprite(
      `attribute vec4 a; attribute vec2 b; varying vec2 u; varying float va,vs; void main(){ u=uv; vs=a.w; float k=kOf(b.x), f=fract(uT*.13+a.w); float on=smoothstep(.25,.5,k)*(1.-.62*smoothstep(.94,1.,k)); va=on*sin(f*3.1416)*.085; vec4 p=viewMatrix*vec4(a.x+${OX}.+sin(uT*.6+a.w*20.)*.15,a.y+f*1.5,a.z,1.); va*=smoothstep(1.5,5.,-p.z); float s=b.y*(.5+f*1.1); p.xy+=position.xy*s; if(on<.01)p=vec4(0.,0.,9.,1.); gl_Position=projectionMatrix*p; }`,
      `varying vec2 u; varying float va,vs; void main(){ float n=vn(vec3(u*3.5+vs*30.,uT*.3))*.6+vn(vec3(u*8.-vs*9.,uT*.5))*.4; float a=smoothstep(.5,.05,length(u-.5))*smoothstep(.3,.85,n); gl_FragColor=vec4(vec3(.62,.50,.40)*.55,a*va); }`,
      { blend: THREE.NormalBlending },
    ),
  );
  m.renderOrder = 5;
  for (let i = 0; i < 4 * 60; i++) S.push(Math.random(), Math.random(), Math.random(), i % 4);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array((S.length / 4) * 3), 3));
  g.setAttribute('s', new THREE.BufferAttribute(new Float32Array(S), 4));
  const sp = new THREE.Points(
    g,
    sprite(
      `attribute vec4 s; varying float va; void main(){ float k=kOf(s.w); vec2 c=s.w<.5?vec2(0.,-10.):s.w<1.5?vec2(10.,0.):s.w<2.5?vec2(0.,10.):vec2(-10.,0.); float f=fract(uT*(.14+s.x*.16)+s.y); float a=s.z*6.283+f*4.; float r=.2+s.x*.7+f*.5; vec4 p=viewMatrix*vec4(${OX}.+c.x+cos(a)*r,.5+f*3.8,c.y+sin(a)*r,1.); float on=smoothstep(.1,.3,k)*(1.-.72*smoothstep(.95,1.,k)); va=on*(1.-f)*step(s.x,.35+on*.65)*(.5+.5*sin(uT*17.+s.y*90.)); gl_Position=projectionMatrix*p; gl_PointSize=clamp(26./-p.z,1.,7.); if(va<.01)gl_Position=vec4(9.); }`,
      `varying float va; void main(){ float d=length(gl_PointCoord-.5); gl_FragColor=vec4(vec3(1.,.42,.10)*2.4*va*smoothstep(.5,.1,d),1.); }`,
    ),
  );
  sp.frustumCulled = false;
  sp.layers.set(1);
  sp.renderOrder = 7;
  return [m, sp];
}
// the light that stands over the four channels, and the light it throws on the wet ground
export function beams() {
  const D = [
      [0, -1],
      [1, 0],
      [0, 1],
      [-1, 0],
    ],
    pos = [],
    uv = [],
    inf = [],
    ix = [];
  D.forEach(([x, z], i) => {
    const at = (r, s, y, u, v, fl) => {
      pos.push(OX + x * r - z * s, y, z * r + x * s);
      uv.push(u, v);
      inf.push(i, fl, r);
    };
    let o = pos.length / 3;
    for (let k = 0; k <= 10; k++) {
      const r = 0.95 + (k / 10) * 9.1;
      at(r, 0, 0.02, r, 0, 0);
      at(r, 0, 0.75, r, 1, 0);
    }
    for (let k = 0; k < 10; k++)
      ix.push(o + k * 2, o + k * 2 + 1, o + k * 2 + 2, o + k * 2 + 1, o + k * 2 + 3, o + k * 2 + 2);
    o = pos.length / 3;
    for (const [r, s, u, v] of [
      [0.6, -1, 0.6, -1],
      [0.6, 1, 0.6, 1],
      [10.1, -1, 10.1, -1],
      [10.1, 1, 10.1, 1],
    ])
      at(r, s, 0.05, u, v, 1);
    ix.push(o, o + 1, o + 2, o + 1, o + 3, o + 2);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('i', new THREE.Float32BufferAttribute(inf, 3));
  g.setIndex(ix);
  const m = new THREE.Mesh(
    g,
    sprite(
      'attribute vec3 i; varying vec2 u; varying float vk,vf,vd; void main(){ u=uv; vk=kOf(i.x); vf=i.y; vec4 p=viewMatrix*vec4(position,1.); vd=-p.z; gl_Position=projectionMatrix*p; }',
      'varying vec2 u; varying float vk,vf,vd; void main(){ float run=smoothstep(.12,.72,vk)*10.24, at=10.1-u.x; float on=smoothstep(0.,.5,run-at)*step(.001,vk), hd=exp(-pow(abs(run-at)*1.3,2.))*step(.02,vk)*step(vk,.74); float s; if(vf>.5) s=exp(-u.y*u.y*7.)*.085; else s=pow(max(0.,1.-u.y),2.6)*.6*(.16+.30*vn2(vec2(u.x*6.+uT*.8,u.y*2.-uT*1.1)))*.75; float steady=mix(1.,.62,smoothstep(.95,1.,vk)); gl_FragColor=vec4(vec3(1.,.40,.10)*s*(on*steady+hd*2.4)*fogA(vd)*smoothstep(.4,1.5,vd)*uDim,1.); }',
    ),
  );
  m.frustumCulled = false;
  m.layers.set(1);
  m.renderOrder = 5;
  return m;
}
// night sky with a low moon behind torn clouds; it takes the colour of the scene, so that dawn works
export function sky(az) {
  const u = {
      uBg: { value: new THREE.Color() },
      uMoon: { value: 1 },
      uM: {
        value: new THREE.Vector3(
          Math.sin(az) * Math.cos(0.44),
          Math.sin(0.44),
          Math.cos(az) * Math.cos(0.44),
        ),
      },
    },
    m = new THREE.Mesh(
      new THREE.SphereGeometry(42, 32, 20),
      new THREE.ShaderMaterial({
        uniforms: { uT: U.uT, ...u },
        side: 1,
        depthWrite: false,
        fog: false,
        vertexShader:
          'varying vec3 d; void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader: `varying vec3 d; uniform vec3 uBg,uM; uniform float uT,uMoon; ${NOISE} void main(){ vec3 v=normalize(d); float c=dot(v,uM), a=acos(clamp(c,-1.,1.)); vec2 q=v.xz/max(v.y+.35,.01); float cl=vn(vec3(q*2.2+uT*.012,1.))*.6+vn(vec3(q*5.+uT*.02,4.))*.3+vn(vec3(q*11.,7.))*.1; float hz=smoothstep(-.02,.5,v.y); vec3 o=uBg*mix(1.,.62,hz); float cloud=smoothstep(.36,.68,cl); float disc=smoothstep(.066,.062,a); float ma=vn(v*38.)*.5+vn(v*80.)*.3; float veil=mix(1.,.25,cloud); o+=uMoon*(vec3(.80,.88,1.)*disc*(1.15-ma*.75)*veil*1.5+vec3(.20,.29,.46)*(exp(-a*9.)*.75+exp(-a*3.)*.26)*(.45+.9*cloud*exp(-a*2.))); gl_FragColor=vec4(o,1.); }`,
      }),
    );
  m.renderOrder = -10;
  m.frustumCulled = false;
  m.userData.u = u;
  return m;
}
