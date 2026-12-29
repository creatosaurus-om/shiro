// Small things on Genzo: skin that is not quite still, soil and old teeth in his hands, broken nails, mud, and the wet he leaves behind
import * as THREE from 'three';
import { smooth } from './sdf.js';
import { frame } from './grip.js';
const { sin, cos, abs, max, PI } = Math,
  V = (...a) => new THREE.Vector3(...a);
export const pulse = { value: 0 }; // his time
const NZ = `varying vec3 vZ;varying float vZs;uniform float uZt;
float zh(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float zn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(zh(i),zh(i+vec3(1,0,0)),f.x),mix(zh(i+vec3(0,1,0)),zh(i+vec3(1,1,0)),f.x),f.y),mix(mix(zh(i+vec3(0,0,1)),zh(i+vec3(1,0,1)),f.x),mix(zh(i+vec3(0,1,1)),zh(i+vec3(1,1,1)),f.x),f.y),f.z);}
float zW=0.;`,
  // name: keeps the programs apart (ghostly gives them all one key); col works on diffuseColor before anything else does, rough after the map
  patch = (m, name, col, rough, vert = '') => {
    const old = m.onBeforeCompile;
    m.defines = { ...m.defines, [name]: 1 };
    m.onBeforeCompile = function (s, r) {
      old.call(this, s, r);
      s.uniforms.uZt = pulse;
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vZ;varying float vZs;uniform float uZt;')
        .replace(
          '#include <beginnormal_vertex>',
          `#include <beginnormal_vertex>\nvZ=position;vZs=skinIndex.x<16.5?1.:0.;vec3 zO=vec3(0.);${vert}`,
        )
        .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed+=zO;');
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', '#include <common>\n' + NZ)
        .replace('#include <map_fragment>', `#include <map_fragment>\n{vec3 p=vZ;${col}}`)
        .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n{vec3 p=vZ;${rough}}`);
    };
  };
// the face: earth in the hollows, four furrows of a dog's teeth beside the tear, and black water that runs out of the dead eye and
// from the stitches. Now and then something moves up under the skin of the good cheek
export const deadSkin = (m) =>
  patch(
    m,
    'GENZO_SKIN',
    `float n=zn(p*38.),f=zn(p*170.),g=zn(p*vec3(420.,60.,420.));
    float soil=smoothstep(.46,.78,n*.7+f*.3+.20*smoothstep(1.735,1.79,p.y)+.24*smoothstep(1.60,1.55,p.y)+.12*smoothstep(.055,.09,abs(p.x)));
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.050,.036,.024)*(.5+f),soil*.72);
    if(p.z>.02){
      float w=0.,y=p.y,sl=(y-1.665)*.16;
      for(int i=0;i<4;i++){float q=float(i),x=.0535+q*.0068-sl*(1.+q*.5)+.0012*(n-.5),l=smoothstep(.0021,.0004,abs(p.x-x))*smoothstep(1.632+q*.005,1.645+q*.004,y)*smoothstep(1.695-q*.006,1.682-q*.006,y);w=max(w,l);}
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.060,.012,.012),w*.8*(.55+.45*f));
      float r=0.;
      for(int i=0;i<6;i++){float q=float(i),e=step(q,.5),x0=e>.5?.0345:-.026+q*.0092,y0=e>.5?1.690:1.608,L=e>.5?.105:.028+.022*fract(q*2.63),x=x0+.0022*sin(y*130.+q*4.)+e*.008*smoothstep(1.69,1.655,y)*smoothstep(1.62,1.65,y),
        run=fract(uZt*(.05+.013*fract(q*3.7))+q*.29),b=y0-L*run*1.15,
        tr=smoothstep(.0019,.0006,abs(p.x-x))*step(y,y0)*smoothstep(y0-L,y0-L*.6,y)*(.45+.55*g),
        bd=smoothstep(.0042,.0016,length(vec2(p.x-x,(y-b)*.55)))*step(y0-L,b);
        r=max(r,max(tr*.8,bd));}
      zW=r;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.012,.006,.006),r*.88);
    }
    zW=max(zW,.75*smoothstep(.62,.8,zn(p*21.+9.))*(1.-soil));`,
    `float e=min(length(p-vec3(-.0319,1.7,.0729)),length(p-vec3(.0319,1.7,.0749)));
    roughnessFactor=clamp(roughnessFactor*mix(1.12,.30,zW)*mix(.85,1.2,zn(p*300.)),.06,1.);
    roughnessFactor=mix(roughnessFactor,.05,smoothstep(.0185,.0168,e));`,
    `float zk=fract(uZt/13.)*4.2;
    if(zk<1.&&position.z>.0){vec2 zc=vec2(-.060+.012*sin(zk*7.),mix(1.585,1.735,zk)),zd=(position.xy-zc)/vec2(.0075,.012);float zg=.0034*smoothstep(0.,.15,zk)*smoothstep(1.,.8,zk)*exp(-dot(zd,zd));
      zO=objectNormal*zg;objectNormal=normalize(objectNormal+vec3(2.*zd*zg/vec2(.0075,.012),0.));}`,
  );
// the hands (space of the wrist: fingers toward -y, back of the hand -x): earth to the second joint, dark cords, and in the right one
// the two rows of holes that Yuki's teeth made
export const deadHands = (m) =>
  patch(
    m,
    'GENZO_HAND',
    `float n=zn(p*60.),f=zn(p*240.),tip=max(smoothstep(.105,.175,-p.y),smoothstep(.060,.080,p.z)),
      cord=pow(1.-abs(2.*zn(vec3(p.z*85.+n*1.5,p.y*16.,p.x*20.+3.))-1.),7.)*smoothstep(-.13,-.02,p.y+.0)*smoothstep(.02,-.01,p.x);
    diffuseColor.rgb*=mix(vec3(1.),vec3(.60,.56,.60),cord*.8)*(.72+.4*n);
    float soil=smoothstep(.50,.80,.45*n+.25*f+.62*tip);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.026,.019,.014)*(.5+f),soil*.93);
    if(vZs>.5){float b=1.;for(int i=0;i<7;i++){float a=-1.25+float(i)*.42,k=i==1||i==5?1.55:1.;b=min(b,length(p.yz-vec2(-.052,-.004)-.024*vec2(sin(a),-cos(a)))/k);}
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.085,.022,.024),.7*smoothstep(.0062,.0028,b));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.006,.002,.002),smoothstep(.0028,.0017,b));zW=smoothstep(.004,.002,b);}`,
    `roughnessFactor=clamp(roughnessFactor*mix(1.05,.35,zW)*mix(.8,1.35,zn(p*150.)),.08,1.);`,
  );
// boots and trouser legs: mud that has not dried for sixty years. hem: how high it has crept
export const muddy = (m, hem) =>
  patch(
    m,
    'GENZO_MUD',
    `float n=zn(p*vec3(16.,11.,16.)),f=zn(p*95.),c=1.-abs(2.*zn(p*vec3(34.,20.,34.)+5.)-1.),
      k=smoothstep(${(hem + 0.1).toFixed(2)},${(hem - 0.14).toFixed(2)},p.y+(n-.5)*.26);
    diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.050,.034,.021),vec3(.105,.078,.052),smoothstep(.35,.8,f*.25+n*.75))*(.8+.3*f),k*.86);
    diffuseColor.rgb*=1.-.4*k*n*smoothstep(.86,.99,c);zW=k*smoothstep(.42,.62,n);`,
    `roughnessFactor=clamp(roughnessFactor*mix(1.,.34,zW)*mix(.8,1.25,zn(p*120.)),.12,1.);`,
  );
// long nails, yellow, split and black underneath; the ring finger of the right hand has lost its own. They turn with the last joints
let nailG = null;
export function nails(hands, J) {
  if (!nailG) {
    const P = [],
      C = [],
      I = [],
      S = [];
    [1, -1].forEach((s, h) =>
      frame(J).forEach((f, i) => {
        if (!h && i === 3) return;
        const j = f[2],
          d = j.end.clone().sub(j.p).normalize(),
          pal = j.ax.clone().cross(d).normalize(),
          si = d.clone().cross(pal),
          len = 0.012 + 0.009 * ((i * 0.618 + h * 0.37) % 1),
          wd = i ? 0.0058 : 0.0075,
          o = P.length / 3;
        for (let a = 0; a < 6; a++)
          for (let b = 0; b < 7; b++) {
            const u = a / 5,
              v = b / 3 - 1,
              out = u > 0.45 ? (u - 0.45) / 0.55 : 0,
              jag = out * 0.0035 * sin(b * 2.7 + i * 5 + h * 3),
              q = j.end
                .clone()
                .addScaledVector(d, -0.0125 + u * 0.0125 + out * len - jag)
                .addScaledVector(pal, -0.0066 + 0.0032 * v * v + 0.0062 * out * out + 0.0002 * sin(b * 9 + i))
                .addScaledVector(si, v * wd * (1 - 0.42 * out * out)),
              k = 1 - 0.72 * out - 0.4 * v * v * (1 - out) - (abs(b - 2 - (i % 3)) < 0.5 ? 0.22 : 0);
            P.push(q.x * s, q.y, q.z);
            C.push(max(0.02, 0.15 * k), max(0.015, 0.115 * k), max(0.01, 0.068 * k));
            S.push(h * 17 + 3 + i * 3, 0, 0, 0);
            if (a < 5 && b < 6) {
              const t = o + a * 7 + b;
              I.push(t, t + 7, t + 1, t + 1, t + 7, t + 8);
            }
          }
      }),
    );
    const g = (nailG = new THREE.BufferGeometry());
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(S, 4));
    g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(S.map((_, i) => (i % 4 ? 0 : 1)), 4));
    g.setIndex(I);
    g.computeVertexNormals();
  }
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, side: 2 });
  m.defines = { ...m.defines, GENZO_NAIL: 1 };
  const o = new THREE.SkinnedMesh(nailG, m);
  o.name = 'nails';
  o.receiveShadow = true;
  o.frustumCulled = false;
  hands.parent.add(o);
  o.bind(hands.skeleton, new THREE.Matrix4());
  return o;
}
// he is never quite silent inside: the jaw pulls at the thread by itself, trembles, and gives up. seconds > how far it is open (radians)
export const strain = (t) => {
  const q = (t % 11.3) / 2.1,
    k = q < 1 ? smooth(0, 0.55, q) * (1 - smooth(0.8, 1, q)) : 0;
  return k * (0.062 + 0.007 * sin(t * 43));
};
/* ---------- what he leaves on the floor: boots full of well water, and drops. It dries from the edges ----------
   where(): the height of the floor he walks on, or null while nothing is to be left */
const N = 26,
  DRY = 34;
export function wetWay(scene, man) {
  const A = new THREE.InstancedBufferAttribute(new Float32Array(N * 3), 3), // kind, how wet, seed
    g = new THREE.PlaneGeometry(1, 1).rotateX(-PI / 2),
    m = new THREE.MeshStandardMaterial({
      color: 0x070605,
      roughness: 0.05,
      metalness: 0.15,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -4,
    });
  g.setAttribute('aW', A);
  m.defines = { ...m.defines, GENZO_WAY: 1 };
  m.customProgramCacheKey = () => 'genzoway';
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 aW;varying vec3 vW;varying vec2 vS;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=aW;vS=position.xz*2.;');
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
varying vec3 vW;varying vec2 vS;float wh2(vec2 p){return fract(sin(dot(p,vec2(12.98,78.23)))*43758.5);}
float wn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(wh2(i),wh2(i+vec2(1,0)),f.x),mix(wh2(i+vec2(0,1)),wh2(i+1.),f.x),f.y);}`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
{vec2 p=vS;float n=wn(p*4.+vW.z*31.)*.6+wn(p*11.+vW.z*17.)*.4,d;
if(vW.x>1.5)d=length(p)-.62-.25*(n-.5);
else{d=min(length((p-vec2(.04,-.38))/vec2(.62,.50))-1.,length((p-vec2(-.02,.62))/vec2(.48,.27))-1.)+.22*(n-.5);
if(vW.x<.5)d=min(d,max(abs(p.x)-.30*n,-p.y)+.35*(1.-n)+.1);}
float w=smoothstep(.04,-.10,d)*smoothstep(0.,.22,vW.y*1.3-.75*n+.35*smoothstep(-.1,-.7,d)-.12);
if(w<.01)discard;diffuseColor.a*=w*(.35+.5*vW.y);}`,
      );
  };
  const M = new THREE.InstancedMesh(g, m, N),
    drop = new THREE.Mesh(
      new THREE.SphereGeometry(0.0036, 7, 5).scale(1, 1.7, 1),
      new THREE.MeshStandardMaterial({ color: 0x0b0606, roughness: 0.04 }),
    ),
    o = new THREE.Object3D(),
    p = V();
  M.frustumCulled = false;
  M.renderOrder = 2;
  M.visible = drop.visible = false;
  scene.add(M, drop);
  let at = 0,
    steps = 0,
    next = 2,
    fall = 0,
    y0 = 0,
    turn = 0;
  const put = (kind, x, y, z, a, w, l) => {
    o.position.set(x, y + 0.011, z);
    o.rotation.y = a;
    o.scale.set(w, 1, l);
    o.updateMatrix();
    M.setMatrixAt(at, o.matrix);
    M.instanceMatrix.needsUpdate = true;
    A.setXYZ(at, kind, 1, (at * 0.618) % 1);
    at = (at + 1) % N;
    M.visible = true;
  };
  return (dt, floor, gone) => {
    if (gone) A.array.fill(0);
    if (M.visible) {
      let any = 0;
      for (let i = 0; i < N; i++) {
        const w = max(0, A.getY(i) - dt / DRY);
        A.setY(i, w);
        any += w;
      }
      A.needsUpdate = true;
      M.visible = any > 0;
    }
    const n = man.steps;
    if (floor === null) {
      steps = n;
      drop.visible = false;
      return;
    }
    if (n !== steps) {
      steps = n;
      if (man.mode !== 'glide' && !(man.lowK > 0.3)) {
        const i = man.foot;
        man.legs[i].f.getWorldPosition(p);
        const a = man.a + (i ? 0.2 : -0.4);
        put(i, p.x + sin(a) * 0.05, floor, p.z + cos(a) * 0.05, a + PI, 0.13, i ? 0.33 : 0.42);
      }
    }
    // one drop at a time: from the chin, from the bitten hand, from the hem
    if (!drop.visible) {
      if ((next -= dt) > 0) return;
      const k = turn++ % 3;
      if (k === 2) p.set(man.x + 0.2 * sin(turn), 0.62 + floor, man.z + 0.17);
      else {
        (k ? man.arms[0].h : man.jaw).getWorldPosition(p);
        if (k) p.y -= 0.17;
        else ((p.x += sin(man.a) * 0.08), (p.z += cos(man.a) * 0.08), (p.y -= 0.07));
      }
      drop.position.copy(p);
      y0 = p.y;
      fall = 0;
      drop.visible = y0 > floor + 0.05;
      next = 1.1 + (turn % 5) * 0.7;
    } else {
      fall += dt;
      drop.position.y = y0 - 4.9 * fall * fall;
      if (drop.position.y <= floor) {
        drop.visible = false;
        const s = 0.026 + 0.012 * (turn % 3);
        put(2, drop.position.x, floor, drop.position.z, turn, s, s);
      }
    }
  };
}
