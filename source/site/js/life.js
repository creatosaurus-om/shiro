// The small signs of life in a face: eyes that move and settle again, lids that really close, brows, breath, tears.
// It all happens in the shaders of the head and the body; nothing here costs a texture.
import * as THREE from 'three';
import { night, NOISE } from './x-d-hana.js';
const { sin, cos, min, max, exp, abs, random, PI } = Math;
const clamp = (v, a = 0, b = 1) => min(b, max(a, v)),
  soft = (a, b, k) => a + (b - a) * (1 - exp(-k));

/* Hana's head: K is where the pipeline put it (size, chin, front), so that places on the face can be named in head heights */
export function faceLife(m, K) {
  const U = {
    uGaze: { value: new THREE.Vector2() },
    uLid: { value: 0 },
    uWide: { value: 0 },
    uSad: { value: 0 },
    uOpen: { value: 0 },
    uMad: { value: 0 }, // scolding, pain, effort: the brows come down and together
    uSmile: { value: 0 },
    uAsk: { value: 0 }, // one brow goes up: she does not believe it
    uK: { value: new THREE.Vector3(...K) },
    uSweat: { value: 0 },
    uDamp: { value: 0 }, // hair that sticks to the forehead
    uMir: { value: 1 },
    uPore: { value: 1 },
    uDirt: night.dirt,
    uT: night.T,
  };
  m.defines = { ...m.defines, FACE_LIFE: 1 }; // a ghost's copy gets one cache key for all its parts; this keeps the face apart
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nvarying vec3 vQ;uniform vec3 uK;uniform float uWide,uSad,uOpen,uMad,uSmile,uAsk;',
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vQ=vec3(position.x/uK.x,(position.y-uK.y)/uK.x+.31,(position.z-uK.z)/uK.x+.3);
        if(vQ.z>.1){ float ax=abs(vQ.x);
          #define BUMP2(X,cx,cy,rx,ry) exp(-pow(abs((X)-(cx))/(rx),2.)-pow(abs(vQ.y-(cy))/(ry),2.))
          #define BUMP(cx,cy,rx,ry) BUMP2(ax,cx,cy,rx,ry)
          float bx=max(ax,.018),sd=vQ.x<0.?-1.:1.,fr=smoothstep(.08,.16,vQ.z),up=vQ.x>0.?1.:0.,
            inn=BUMP2(bx,.045,.697,.038,.034),mid=BUMP(.10,.703,.055,.036),oute=BUMP(.150,.690,.036,.030),
            cor=BUMP(.080,.434,.030,.026),chk=BUMP(.105,.545,.045,.045);
          transformed+=uK.x*fr*vec3(
            sd*(uWide*.006*cor+uSmile*.011*cor-uMad*(.008*inn*step(.018,ax)+.004*cor)-uSad*(.007*inn*step(.018,ax)+.003*cor)),
            uWide*(.013*inn+.017*mid+.004*oute-.006*cor)+uSad*(.026*inn-.005*mid-.012*oute-.014*cor)+uMad*(-.018*inn-.008*mid+.007*oute-.007*cor)
              +uSmile*(.003*mid+.014*cor+.007*chk)+uAsk*mix(-.006*mid,.018*mid+.006*oute,up),
            uSmile*(.010*chk-.004*cor));
          // the lips part: everything under the line between them goes down
          transformed.y-=uK.x*(uOpen*.0125+uWide*.0022)*smoothstep(.4335,.4265,vQ.y)*smoothstep(.33,.40,vQ.y)*exp(-pow(ax/.052,4.));
          }`,
      );
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vQ;uniform vec2 uGaze;uniform float uLid,uWide,uSad,uOpen,uMad,uSmile,uSweat,uDamp,uMir,uPore,uDirt,uT;float eyeK,tearK,swK;${NOISE}`,
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        eyeK=tearK=swK=0.; float skin0=smoothstep(.13,.27,diffuseColor.r);
        { float sd=vQ.x<0.?-1.:1.; vec2 e=vec2(abs(vQ.x)-.0968,vQ.y-.6345);
          if(vQ.z>.12&&abs(e.x)<.062&&abs(e.y)<.05){
            float a=e.x*30.,up=(1.34+a*(-.0165+a*(-.9671+a*(.4871-a*.7082))))*.01,lo=(-1.8686+a*(-.1791+a*(.6273+a*(.2268+a*.1868))))*.01,
              arch=1.-a*a*.62,up0=up,lo0=lo;
            up+=(uWide*.0062-uMad*.0030)*arch-uSad*.0022*a; lo+=(uSmile*.0052+uMad*.0022-uWide*.0018)*arch;
            float lid=mix(up,lo+.0015,uLid);
            float hole=smoothstep(-.0009,.0009,lid-e.y)*smoothstep(-.0009,.0009,e.y-lo)*smoothstep(.041,.036,abs(e.x-.002));
            // the closing lid is drawn over the eye, and the place where it was folded stays as a crease
            vec3 lidC=vec3(.55,.31,.205)*(.93+.07*smoothstep(up,lid,e.y))*(1.-.22*smoothstep(.02,.042,abs(e.x)));
            float fold=smoothstep(.0105,.003,abs(e.y-up0-.0035))*smoothstep(.2,.85,uLid)*smoothstep(.046,.034,abs(e.x-.002));
            vec3 skin=mix(diffuseColor.rgb,lidC*mix(1.,.80,smoothstep(.003,.0008,abs(e.y-up0-.003))),fold);
            skin=mix(skin,lidC,smoothstep(.0009,-.0009,e.y-max(up,up0))*smoothstep(-.0009,.0009,e.y-lid)*smoothstep(.041,.036,abs(e.x-.002)));
            skin=mix(skin,lidC*1.12,smoothstep(.0009,-.0009,e.y-lo)*smoothstep(-.0009,.0009,e.y-lo0)*smoothstep(.041,.036,abs(e.x-.002)));
            vec2 d=e-vec2(uGaze.x*sd*.0165,uGaze.y*.0085); d.x*=1.+abs(uGaze.x)*.16; float r=length(d),R=.0181-.0008*uWide;
            vec3 ball=mix(vec3(.50,.36,.33),vec3(.60,.52,.50),smoothstep(.034,.016,abs(e.x)));
            vec3 iris=mix(vec3(.011,.006,.004),vec3(.040,.021,.012),smoothstep(.006,.013,r)*(.72+.28*sin(atan(d.y,d.x)*31.)))*(1.-.6*smoothstep(R*.8,R,r));
            iris=mix(vec3(.002),iris,smoothstep(.0058,.0070,r+uWide*.0012));
            ball=mix(ball,iris,smoothstep(R+.0009,R-.0009,r))*(.42+.58*smoothstep(-.001,.013,lid-e.y));
            vec2 w=vec2(d.x*sd,d.y); ball+=vec3(.62,.66,.72)*smoothstep(.0031,.0016,length(w-vec2(-.0052,.0058)))+vec3(.12)*smoothstep(.002,.001,length(w-vec2(.006,-.007)));
            float lash=smoothstep(.0032,.0005,abs(e.y-lid-.0006))*smoothstep(.04,.2,uLid+uWide+uMad)*smoothstep(.041,.034,abs(e.x-.002));
            diffuseColor.rgb=mix(mix(skin,ball,hole),vec3(.012,.007,.006),lash*.85); eyeK=hole*(1.-lash);
          }
          if(uOpen>.03&&vQ.z>.12&&abs(vQ.x)<.075){ // the dark behind the lips, and the edge of the upper teeth
            float c=max(0.,1.-pow(abs(vQ.x)/.066,2.)),t1=.4322-.0012*exp(-pow(abs(vQ.x)/.012,2.)),b1=t1-.0095*min(1.,uOpen*1.2)*sqrt(c);
            float in2=smoothstep(b1-.0007,b1+.0007,vQ.y)*smoothstep(t1+.0007,t1-.0007,vQ.y)*step(.001,c);
            vec3 mo=mix(vec3(.030,.006,.006),vec3(.34,.29,.25)*(.5+.5*smoothstep(.045,.0,abs(vQ.x))),smoothstep(t1-.0042,t1-.0032,vQ.y)*smoothstep(.05,.035,abs(vQ.x)));
            diffuseColor.rgb=mix(diffuseColor.rgb,mo,in2*smoothstep(.03,.2,uOpen)); }
          float tx=abs(vQ.x)-.094-.012*sin((.60-vQ.y)*16.);
          if(vQ.z>.12) tearK=smoothstep(.0046,.0018,abs(tx))*smoothstep(.41,.44,vQ.y)*smoothstep(.606,.596,vQ.y)*smoothstep(.45,.95,uSad);
          // the lower lids redden before the tears come
          if(vQ.z>.12) diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.08,.74,.72),uSad*.7*exp(-pow(abs((abs(vQ.x)-.097)/.04),2.)-pow(abs((vQ.y-.603)/.014),2.)));
          float sk=skin0*(1.-eyeK),ne=smoothstep(1.7,.5,length(vViewPosition)),ax=abs(vQ.x);
          if(sk>.01){ vec3 q=vec3(vQ.x*uMir,vQ.yz);
            // pores and small unevenness, only near
            float po=wn(vQ*vec3(330.,330.,120.)),bl=wn(vQ*21.);
            diffuseColor.rgb*=1.+sk*uPore*((bl-.5)*.13-ne*.15*smoothstep(.55,.9,po));
            // blood under the skin: cheeks and the tip of the nose; fear takes it away, tears bring it back
            float fl=exp(-pow(abs((ax-.115)/.05),2.)-pow(abs((vQ.y-.545)/.045),2.))+.8*exp(-pow(abs(vQ.x/.034),2.)-pow(abs((vQ.y-.535)/.03),2.));
            if(vQ.z>.1) diffuseColor.rgb*=mix(vec3(1.),vec3(1.05,.76,.73),sk*uPore*fl*(.30+.6*uSad-.2*uWide));
            diffuseColor.rgb=mix(diffuseColor.rgb,vec3(dot(diffuseColor.rgb,vec3(.4,.4,.2)))*vec3(1.08,.98,.9),sk*uWide*.16);
            // soot and earth: a smear over one cheek, the jaw, the neck
            float di=wn(q*vec3(13.,34.,13.))*.6+wn(q*70.)*.4,at=.30+.55*exp(-pow(abs((q.x-.13)/.055),2.)-pow(abs((q.y-.50+(q.x-.13)*.7)/.05),2.))+.35*exp(-pow(abs((q.x+.10)/.05),2.)-pow(abs((q.y-.80)/.03),2.))+.1*smoothstep(.36,.22,q.y);
            diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.15,.092,.046),sk*.5*(1.-tearK)*smoothstep(.0,.35,min(uDirt,.8)*at*1.1-di*.62));
            // sweat: beads on the forehead, the temples and the upper lip; now and then one runs
            if(uSweat>.02){ float zone=max(smoothstep(.70,.75,vQ.y),max(smoothstep(.13,.16,ax)*smoothstep(.5,.6,vQ.y),exp(-pow(abs((vQ.y-.468)/.014),2.)-pow(vQ.x/.06,4.))));
              zone=max(zone,.35*exp(-pow(abs(vQ.x/.03),2.)-pow(abs((vQ.y-.56)/.05),2.)));
              vec2 g=vQ.xy*74.+vec2(0.,vQ.z*30.),c=floor(g),o=vec2(wh(vec3(c,1.)),wh(vec3(c,2.)))*.6+.2,d=fract(g)-o; float r=.10+.17*wh(vec3(c,3.)),h=wh(vec3(c,4.));
              float be=smoothstep(r,r*.7,length(d))*step(h,uSweat*zone*.62);
              for(int i=0;i<2;i++){ float I=float(i),t=fract(uT*.045+I*.53),y=.86-.44*t*t,x0=(i==0?.158:-.118)+.006*sin(vQ.y*40.),w=.0032;
                float run=smoothstep(w,w*.4,abs(vQ.x-x0))*step(y,vQ.y)*smoothstep(y+.20,y,vQ.y)*.55+smoothstep(w*1.6,w,length(vec2(vQ.x-x0,(vQ.y-y)*.6))); be=max(be,run*uSweat*step(.1,vQ.z)); }
              be*=sk; swK=max(be,.38*zone*uSweat*sk);
              diffuseColor.rgb*=1.-.20*be; diffuseColor.rgb+=vec3(.20,.21,.22)*be*smoothstep(.10,.03,length(d-vec2(-.05,.07)))*ne; }
            // wet strands of hair stuck to the forehead and the cheeks
            if(uDamp>.05&&vQ.z>.02){ float st=0.;
              for(int i=0;i<6;i++){ float I=float(i),s=mod(I,2.)*2.-1.,k=wh(vec3(I,3.,7.)),y0=.69+.05*k-(i>3?.24:0.),x=s*(.045+.021*I+.22*(.88-vQ.y)*(.35+.4*k))+.008*sin(vQ.y*(11.+I*3.)+I*2.);
                float w=.0042*smoothstep(y0,y0+.13,vQ.y)+.0009; st=max(st,smoothstep(w+.0012,w*.3,abs(vQ.x-x))*step(y0,vQ.y)*smoothstep(I*.12,I*.12+.25,uDamp)); }
              st*=smoothstep(.02,.09,vQ.z); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.013,.009,.008),st*.9*(1.-eyeK)); swK=max(swK,st*.7); }
          } else swK=.55*uDamp*(1.-eyeK)*step(.5,vQ.y); // wet hair shines
        }`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        '#include <roughnessmap_fragment>\nroughnessFactor=mix(mix(roughnessFactor,.16,swK),.07,max(eyeK,tearK*.9));',
      );
    // no light of their own in her eyes: a glow there makes a living woman look like a ghost
  };
  m.customProgramCacheKey = () => 'face';
  return U;
}
/* Mr. Sato's old face. His eyes are part of the skin, so the skin itself opens and shuts them. Places in metres */
export function oldFace(m) {
  const U = {
    uLid: { value: 0 },
    uWide: { value: 0 },
    uSad: { value: 0 },
    uSmile: { value: 0 },
  };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nvarying vec3 vQ;uniform float uLid,uWide,uSad,uSmile;',
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vQ=position;
        if(position.z>.02){ float ax=abs(position.x),y=position.y,sd=position.x<0.?-1.:1.,fr=smoothstep(.02,.05,position.z);
          #define BUMP(cx,cy,rx,ry) exp(-pow(abs(ax-(cx))/(rx),2.)-pow(abs(y-(cy))/(ry),2.))
          float inn=BUMP(.014,1.556,.013,.013),mid=BUMP(.034,1.561,.018,.012),oute=BUMP(.053,1.560,.012,.013),cor=BUMP(.029,1.482,.012,.010),
            e=exp(-pow(abs(ax-.0315)/.017,2.)),hi=e*smoothstep(1.5455,1.5485,y)*smoothstep(1.560,1.551,y),lo=e*smoothstep(1.5455,1.5435,y)*smoothstep(1.533,1.542,y);
          transformed.y+=fr*(uWide*(.0075*inn+.006*mid+.0015*oute-.0015*cor)+uSad*(.009*inn+.001*mid-.003*oute-.002*cor)+uSmile*(.002*mid+.004*cor)
            +hi*(uWide*.0032-uLid*(.0022+uWide*.0032))-lo*(uWide*.0012-uLid*(.0008+uWide*.0012)));
          transformed.x+=sd*fr*(uSmile*.003*cor-uSad*.002*inn); }`,
      );
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vQ;uniform float uLid;')
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        // a wet point of light in each eye
        if(vQ.z>.05) diffuseColor.rgb+=vec3(.75,.72,.66)*(1.-uLid)*smoothstep(.0011,.0005,length(vec2(abs(vQ.x-.0015)-.0305,(vQ.y-1.5462)*1.6)));`,
      );
  };
  m.customProgramCacheKey = () => 'oldface';
  return U;
}
/* the chest rises and falls; c = height of the breastbone */
export function breathLife(m, c = 1.16) {
  const U = { uBr: { value: 0 }, uBc: { value: c } };
  m.defines = { ...m.defines, BREATH_LIFE: 1 };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uBr,uBc;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        { float k=exp(-pow(abs(position.y-uBc)/.12,2.))*smoothstep(.19,.10,abs(position.x));
          transformed+=normal*uBr*.0075*k*smoothstep(-.12,.08,position.z);
          transformed.y+=uBr*.0035*smoothstep(uBc-.12,uBc+.12,position.y); }`,
      );
  };
  m.customProgramCacheKey = () => 'breath';
  return U;
}
/* what the face is doing. tick(dt, { look, turn, fear, grief, talk, shut, down }):
   look = where the head wants to turn, turn = where it is now: the eyes get there first.
   mad, smile, ask: see faceLife. fast: how quickly the face follows */
export function makeLife(F, B) {
  let g = [0, 0],
    to = [0, 0],
    hold = 0.6,
    blink = -1,
    next = 1 + random() * 3,
    slow = 1,
    ph = random() * 6,
    fear = 0,
    grief = 0,
    mad = 0,
    smile = 0,
    ask = 0,
    lid = 0,
    l0 = 0,
    sob = 0,
    spoke = 0;
  const pick = (big, f, s) => {
    const a = random() * 2 * PI,
      r = big ? 0.55 + random() * 0.45 : random() * 0.24;
    to = [clamp(cos(a) * r * 1.15, -1, 1), clamp(sin(a) * r * 0.6 - s * 0.55 + f * 0.05, -1, 0.8)];
    // a big jump of the eyes usually hides behind a blink
    if (big && blink < 0 && random() < 0.4 - f * 0.25) ((blink = 0), (slow = 1));
  };
  return {
    F,
    B,
    get breath() {
      return B ? B.uBr.value : 0;
    },
    tick(dt, o) {
      const f = (fear = soft(fear, clamp(o.fear || 0), dt * 3.5)),
        s = (grief = soft(grief, clamp(o.grief || 0), dt * 2.4));
      mad = soft(mad, clamp(o.mad || 0), dt * 5);
      smile = soft(smile, clamp(o.smile || 0), dt * 2.6);
      ask = soft(ask, clamp(o.ask || 0), dt * 5);
      if (o.dead) ((to = [0, -0.05]), (hold = 1), (next = 2));
      if ((hold -= dt) <= 0) {
        pick(random() < 0.16 + f * 0.5, f, s);
        hold = (0.35 + random() * random() * 3.2) * (1 - f * 0.68) * (o.talk ? 0.8 : 1);
        if (o.talk && random() < 0.6) to = [to[0] * 0.3, to[1] * 0.3];
        // she keeps coming back to Shiro
        if (o.dog && !o.dead && random() < 0.6 - f * 0.25) to = [clamp(o.dog[0], -0.9, 0.9), o.dog[1]];
      }
      const lead = clamp(((o.look || 0) - (o.turn || 0)) * 1.5, -0.95, 0.95),
        k = 1 - exp(-dt * 42);
      g[0] += (clamp(to[0] * (1 - abs(lead) * 0.7) + lead, -1, 1) - g[0]) * k;
      g[1] += (to[1] - g[1]) * k;
      F.uGaze?.value.set(g[0], g[1]);
      // blinks: fast down, a moment, slower up; grief makes them heavy, fear makes them rare
      if (blink < 0 && (next -= dt * (1 - f * 0.55)) <= 0) {
        blink = 0;
        slow = 1 + s * 1.3 + (random() < 0.12 ? 0.8 : 0);
        next = random() < 0.16 ? 0.16 : 1.4 + random() * random() * 7;
      }
      // people blink where a sentence ends
      if (spoke && !o.talk && !o.dead) next = min(next, 0.12);
      spoke = o.talk;
      let c = 0;
      if (blink >= 0) {
        blink += dt / slow;
        c = blink < 0.07 ? blink / 0.07 : blink < 0.11 ? 1 : 1 - (blink - 0.11) / 0.17;
        if (blink > 0.28) blink = -1;
        c = clamp(c);
        c = c * c * (3 - 2 * c);
      }
      l0 = soft(
        l0,
        o.shut ? 1 : clamp(s * 0.26 + max(0, -g[1]) * 0.28 + (o.down || 0) * 0.3 - f * 0.1),
        dt * (o.shut ? 6 : 9),
      );
      lid = max(l0, c);
      F.uLid.value = lid > 0.985 ? 1 : lid;
      F.uWide.value = f;
      F.uSad.value = s;
      F.uSmile.value = smile;
      if (F.uOpen) {
        F.uOpen.value = clamp(o.open || 0);
        F.uMad.value = mad;
        F.uAsk.value = ask;
      }
      // breath: slow at rest, quick and high in fear, broken when she cries
      ph += o.dead ? 0 : dt * 2 * PI * (0.23 + f * 0.6 + s * 0.08);
      sob = max(0, sob - dt * 2.6);
      if (s > 0.5 && random() < dt * 0.8 * s) sob = 1;
      if (B)
        B.uBr.value =
          (0.5 + 0.5 * sin(ph - 0.35 * sin(ph))) * (1 + f * 0.9) + sob * (0.35 + 0.35 * sin(ph * 7));
    },
  };
}
