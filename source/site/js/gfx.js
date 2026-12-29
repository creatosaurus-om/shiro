// Rendering: image-based light, planar mirror, particles, bloom + ACES, final grade.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
export const coarse = matchMedia('(pointer:coarse)').matches;
// a weak device: a touch screen, little memory or few cores. It gets less of everything that is costly
export const LOW =
  coarse ||
  (navigator.deviceMemory > 0 && navigator.deviceMemory <= 4) ||
  (navigator.hardwareConcurrency > 0 && navigator.hardwareConcurrency <= 4);
export const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
export const mirrorU = {
  uMir: { value: null },
  uMirM: { value: new THREE.Matrix4() },
  uMirK: { value: LOW ? 0 : 1 },
};

// floors blend in the mirrored scene; the roughness map decides how sharp it is
export function reflective(m, k = 1) {
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, mirrorU, { uK: { value: k } });
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nuniform mat4 uMirM; varying vec4 vMir;')
      .replace(
        '#include <project_vertex>',
        '#include <project_vertex>\nvMir=uMirM*modelMatrix*vec4(transformed,1.);',
      );
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nuniform sampler2D uMir; uniform float uMirK,uK; varying vec4 vMir;',
      )
      .replace(
        '#include <opaque_fragment>',
        `
      vec2 mu=vMir.xy/vMir.w+(normal-nonPerturbedNormal).xy*.045; float rr=roughnessFactor; vec3 mc=vec3(0.);
      float an=fract(sin(dot(gl_FragCoord.xy,vec2(12.98,78.23)))*43758.5)*6.28;
      for(int i=0;i<7;i++){float r=sqrt((float(i)+.5)/7.)*rr*.05,a=an+float(i)*2.4; mc+=min(texture2D(uMir,mu+vec2(cos(a),sin(a)*1.7)*r).rgb,vec3(4.));}
      float fr=.05+.95*pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),4.);
      outgoingLight+=mc/7.*fr*uMirK*uK*pow(max(0.,1.-rr),1.4); outgoingLight=min(outgoingLight,vec3(3.));
      #include <opaque_fragment>`,
      );
  };
  return m;
}
const Grade = {
  uniforms: {
    tDiffuse: { value: null },
    t: { value: 0 },
    smell: { value: 0 },
    fear: { value: 0 },
    fade: { value: 1 },
    k: { value: 1 },
    asp: { value: 1 },
    vis: { value: 0 }, // the dog's eyes, see vision.js
    rush: { value: new THREE.Vector3(0.5, 0.5, 0) }, // see X.rush
    lift: { value: 0 }, // opens only the deepest shadows, so that shapes can be read on a phone
    px: { value: 0.0015 },
  },
  vertexShader: 'varying vec2 u; void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader: `varying vec2 u; uniform sampler2D tDiffuse; uniform float t,smell,fear,fade,k,asp,vis,lift,px; uniform vec3 rush;
  void main(){ vec2 c=u-.5; float r=length(c*vec2(mix(1.,asp,.5),1.)); vec2 p=u+c*r*r*smell*.12+c*sin(t*7.)*fear*.006;
    vec2 ca=c*r*(.004+fear*.012+smell*.006)*k; vec3 o=vec3(texture2D(tDiffuse,p+ca).r,texture2D(tDiffuse,p).g,texture2D(tDiffuse,p-ca).b);
    if(rush.z>.001){ vec2 q=p-rush.xy; float m=smoothstep(.06,.42,length(q*vec2(asp,1.)))*rush.z,j=fract(sin(dot(u,vec2(12.9898,78.233)))*43758.5453); vec3 s=vec3(0.);
      for(int i=0;i<14;i++) s+=texture2D(tDiffuse,p-q*m*((float(i)+j)/14.-.35)).rgb; o=s/14.; }
    if(vis>.001){ vec2 e=vec2(px,px*asp); vec3 b=(texture2D(tDiffuse,p+e).rgb+texture2D(tDiffuse,p-e).rgb+texture2D(tDiffuse,p+vec2(e.x,-e.y)).rgb+texture2D(tDiffuse,p+vec2(-e.x,e.y)).rgb)*.25; o=max(o+clamp(o-b,-.06,.06)*.8*vis,0.); }
    float l=dot(o,vec3(.3,.59,.11)); o*=1.+max(lift,smell*.9)*1.7*(1.-smoothstep(.0,.3,l)); l=dot(o,vec3(.3,.59,.11)); o=mix(o,l*vec3(.86,.98,1.2),lift*.5*(1.-smoothstep(.02,.3,l))); float warm=smoothstep(.06,.3,o.r-max(o.g*.75,o.b));
    o=mix(o,mix(l*vec3(.62,.78,1.02),o,warm),smell*.85); o=mix(o,l*vec3(1.1,.9,.9),fear*.35);
    o*=1.-smoothstep(.32,.95,r)*(.48*k-lift*.14+smell*.04+fear*.25);
    o+=(fract(sin(dot(u*913.+fract(t),vec2(12.9898,78.233)))*43758.5453)-.5)*.03*k*(1.-vis);
    if(vis>.001){ // two kinds of colour, blue and yellow; the middle of the eye collects the most light
      float g=pow(max(dot(o,vec3(.34,.5,.16)),0.),.8),n=1.22*g/(g+.4); n=mix(n,n*n*(3.-2.*n),.45);
      float hot=smoothstep(.04,.26,o.r-o.b*.94); // skin, cloth, flame and brass keep some of their own warmth
      vec3 d=mix(mix(vec3(.10,.30,.52),vec3(.80,.95,1.0),smoothstep(0.,.75,n)),vec3(1.12,.88,.58),hot*.75)*n+vec3(.002,.008,.018);
      float e=length((u-vec2(.5,.45))*vec2(mix(1.,asp,.45),1.05)); d*=.5+.6*smoothstep(.85,.12,e);
      float gr=fract(sin(dot(floor(gl_FragCoord.xy)+floor(t*20.)*7.3,vec2(12.9898,78.233)))*43758.5453)-.5;
      o=mix(o,d+gr*.016,vis); }
    gl_FragColor=vec4(o*fade,1.); }`,
};

export function makeGfx(canvas) {
  const R = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  R.toneMapping = THREE.ACESFilmicToneMapping;
  R.toneMappingExposure = 2.5;
  R.shadowMap.enabled = true;
  R.shadowMap.type = THREE.PCFSoftShadowMap;
  R.shadowMap.autoUpdate = false;
  const scene = new THREE.Scene(),
    cam = new THREE.PerspectiveCamera(60, 1, 0.05, 60);
  cam.layers.enable(1);
  cam.layers.enable(2);
  const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 2 });
  const comp = new EffectComposer(R, rt),
    bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.55, 0.7, 0.82),
    grade = new ShaderPass(Grade);
  bloom.enabled = !LOW;
  // the world is drawn into the second target; the first only carries the finished picture from pass to pass
  rt.samples = 0;
  rt.depthBuffer = false;
  comp.renderTarget2.resolveDepthBuffer = false;
  // three cuts its blur off at one sigma, which draws a square around every small lamp: narrow it until it ends in nothing
  for (const m of bloom.separableBlurMaterials) {
    const g = m.uniforms.gaussianCoefficients.value,
      s = g.length / 2.6;
    for (let i = 0; i < g.length; i++) g[i] = Math.exp((-0.5 * i * i) / (s * s)) / s;
  }
  // one broken pixel (NaN) would be blurred into a black square: it never gets into the bloom
  const hp = bloom.materialHighPassFilter;
  hp.fragmentShader = hp.fragmentShader.replace(
    'float v =',
    'texel = min( max( vec4( 0. ), texel ), 6e4 ); float v =',
  );
  comp.addPass(new RenderPass(scene, cam));
  comp.addPass(bloom);
  comp.addPass(new OutputPass());
  comp.addPass(grade);

  // mirror about y = 0
  const mrt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType }),
    mc = new THREE.PerspectiveCamera(),
    floors = [],
    hidden = []; // the floors that are put away while the mirror looks; kept, so that no frame makes a new list
  mirrorU.uMir.value = mrt.texture;
  const p = new THREE.Vector3(),
    d = new THREE.Vector3(),
    bias = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
  function mirror() {
    if (!mirrorU.uMirK.value) return;
    cam.getWorldPosition(p);
    cam.getWorldDirection(d);
    mc.position.set(p.x, -p.y, p.z);
    mc.up.set(0, -1, 0);
    mc.lookAt(p.x + d.x, -p.y - d.y, p.z + d.z);
    mc.projectionMatrix.copy(cam.projectionMatrix);
    // in the haveli (x below 60) the floor shows only what is near: not the furniture of every room
    if (p.x < 60) {
      const n = cam.near,
        f = 12,
        e = mc.projectionMatrix.elements;
      e[10] = -(f + n) / (f - n);
      e[14] = (-2 * f * n) / (f - n);
    }
    mc.updateMatrixWorld();
    mc.matrixWorldInverse.copy(mc.matrixWorld).invert();
    mirrorU.uMirM.value.copy(bias).multiply(mc.projectionMatrix).multiply(mc.matrixWorldInverse);
    hidden.length = 0;
    for (let i = 0; i < floors.length; i++)
      if (floors[i].visible) {
        hidden.push(floors[i]);
        floors[i].visible = false;
      }
    const tm = R.toneMapping;
    R.toneMapping = THREE.NoToneMapping;
    R.setRenderTarget(mrt);
    R.clear();
    R.render(scene, mc);
    R.setRenderTarget(null);
    R.toneMapping = tm;
    for (let i = 0; i < hidden.length; i++) hidden[i].visible = true;
  }
  const fit = (px) => Math.min(devicePixelRatio, Math.sqrt(px / (innerWidth * innerHeight))),
    FLOOR = LOW ? 280000 : 330000,
    TOP = LOW ? 420000 : 900000;
  const kept = (() => {
    try {
      const v = +localStorage.getItem('shiro.px');
      return v >= FLOOR ? v : 0;
    } catch {
      return 0;
    }
  })();
  let budget = kept || TOP, // how many pixels this machine can do
    q = fit(budget),
    acc = 0,
    n = 0,
    odd = 0,
    tried = 0,
    big = 1,
    good = 0, // good stretches in a row
    wait = 12, // how many of them before trying a sharper picture again
    stamp = false; // small() is on
  const shadows = [];
  function keep() {
    budget = Math.round(q * q * innerWidth * innerHeight);
    try {
      localStorage.setItem('shiro.px', budget);
    } catch {}
  }
  function size() {
    const w = innerWidth,
      h = innerHeight;
    R.setPixelRatio(q);
    R.setSize(w, h, false);
    comp.setPixelRatio(q);
    comp.setSize(w, h);
    api.portrait = w < h;
    bloom.setSize((w * q) / 2, (h * q) / 2);
    mrt.setSize((w * q * 0.5) | 0, (h * q * 0.5) | 0);
    cam.aspect = w / h;
    api.fov = cam.fov = w < h ? 76 : 60;
    cam.updateProjectionMatrix();
    grade.uniforms.asp.value = w / h;
    grade.uniforms.px.value = 1.6 / (w * q);
  }
  const api = {
    shadows,
    R,
    scene,
    cam,
    bloom,
    grade: grade.uniforms,
    floors,
    mrt,
    // a stamp-sized picture, used while loading to send everything to the graphics card
    small(v) {
      if (v) ((big = q), (q = 0.12), (stamp = true));
      else ((q = big), (stamp = false));
      size();
    },
    // draws the scene once without shadows, mirror or effects: only to send it over
    send() {
      const t = new THREE.WebGLRenderTarget(16, 9, { type: THREE.HalfFloatType });
      R.shadowMap.needsUpdate = false;
      R.setRenderTarget(t);
      R.render(scene, cam);
      R.setRenderTarget(null);
      t.dispose();
    },
    render(dt) {
      // drop resolution when the device can't keep up
      // (a single hitch says nothing, and Safari holds a frame at 30 pictures a second until it is touched)
      if (navigator.userActivation?.hasBeenActive === false) acc = n = 0;
      else (n++, (acc += Math.min(dt, 0.05)));
      if (n === 24) {
        const f = acc / n;
        acc = n = 0;
        // it keeps up again (the heavy place is behind him): a step sharper, never past what it began with
        if (f < 0.019 && !stamp && ++good >= wait && q < fit(TOP) * 0.98) {
          good = 0;
          q = Math.min(fit(TOP), q * 1.1);
          size();
          keep();
        }
        if (f >= 0.019) good = 0;
        if (f > 0.026) {
          wait = Math.min(96, wait * 2); // each time it was too much, longer until the next try
          if (q > fit(FLOOR) * 1.02) {
            q = Math.max(fit(FLOOR), q * 0.84);
            size();
            keep();
          } else if (!tried++ || f < 0.0325 || f > 0.0342) api.slow?.(); // locked to 30 (battery saver): taking more away gains nothing
        }
      }
      // the mirror and the picture show the same moment: the places of all things are worked out once
      scene.updateMatrixWorld();
      api.placed?.();
      scene.matrixWorldAutoUpdate = false;
      mirror();
      odd++;
      let drawn = false;
      shadows.forEach((l, i) => {
        l.shadow.autoUpdate = false;
        const u = l.userData,
          // shadows are drawn every few frames, more seldom on a weak device, and never both in one frame by choice
          every = LOW ? (i ? 6 : 8) : i ? 3 : 4,
          due = api.fresh || u.late || odd % every === (i ? 0 : 1);
        // a light that is out throws no shadow; it gets one the moment it is lit
        u.late = due && !!l.shadow.map && !(l.intensity > 0);
        l.shadow.needsUpdate = due && !u.late;
        drawn ||= l.shadow.needsUpdate;
      });
      api.fresh = false;
      R.shadowMap.needsUpdate = drawn;
      comp.render();
      scene.matrixWorldAutoUpdate = true;
    },
  };
  addEventListener('resize', () => {
    if (!innerWidth || !innerHeight) return; // a frame that is hidden
    big = fit(budget); // a larger window must not cost more than the machine can do
    if (!stamp) q = big;
    size();
  });
  size();
  return api;
}
// a small lit room, blurred into an environment map
export function makeEnv(R) {
  const s = new THREE.Scene(),
    box = (c, k, sz, at) => {
      const m = new THREE.Mesh(
        new THREE.BoxGeometry(...sz),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: 2 }),
      );
      m.position.set(...at);
      s.add(m);
    };
  box(0x1a2030, 0.55, [20, 8, 20], [0, 2, 0]);
  box(0x2a1a10, 0.5, [19, 0.2, 19], [0, -1.8, 0]);
  box(0x8fb2e6, 3.2, [7, 3, 0.1], [0, 2.2, 9]);
  box(0xffa85a, 9, [1, 1.5, 1], [-6, -0.5, -5]);
  box(0xffa85a, 6, [0.8, 1.2, 0.8], [6, -0.3, 2]);
  const g = new THREE.PMREMGenerator(R),
    t = g.fromScene(s, 0.035).texture;
  g.dispose();
  return t;
}
// particles animated entirely in the vertex shader
export const pU = {
  uT: { value: 0 },
  uPx: { value: 1 },
  uSmell: { value: 0 },
  uRain: { value: 1 },
  uMoon: { value: 1 }, // how much light there is for rain and mist to catch
  uSrc: { value: [...Array(28)].map(() => new THREE.Vector4(0, -9, 0, 0)) },
  uDog: { value: 0 }, // the dog's eyes, or shadows opened for the player: less mist and rain in the way
  uOn: { value: 1 },
};
const seeds = (n, f) => {
  const g = new THREE.BufferGeometry(),
    a = new Float32Array(n * 4),
    p = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    a.set([Math.random(), Math.random(), Math.random(), f ? f(i) : Math.random()], i * 4);
  }
  g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  g.setAttribute('s', new THREE.BufferAttribute(a, 4));
  return g;
};
const pts = (g, vs, fs, o = {}) => {
  const m = new THREE.Points(
    g,
    new THREE.ShaderMaterial({
      uniforms: pU,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      ...o,
      vertexShader: `attribute vec4 s; uniform float uT,uPx,uSmell,uOn,uRain,uMoon,uDog; uniform vec4 uSrc[28]; varying vec4 c; void main(){vec3 p; float z=1.; ${vs} vec4 v=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*v; gl_PointSize=clamp(z*uPx/-v.z,0.,96.); if(c.a<.002)gl_Position=vec4(9.); }`,
      fragmentShader: `varying vec4 c; void main(){vec2 u=gl_PointCoord-.5; ${fs}}`,
    }),
  );
  m.frustumCulled = false;
  m.layers.set(1);
  return m;
};
export function makeParticles() {
  const k = LOW ? 0.4 : 0.85;
  const rain = pts(
    seeds((4200 * k) | 0),
    `float f=fract(s.y-uT*(1.1+s.w*.3)); p=vec3(mix(-13.,14.,s.x)+f*.35,f*7.,mix(5.05,17.,s.z)); z=.16; c=vec4(.55,.68,.9,uRain*(.12+.18*uMoon)*uOn*(1.-.5*uDog)*smoothstep(1.2,4.5,distance(p,cameraPosition)));`,
    `float a=smoothstep(.07,0.,abs(u.x+u.y*.05))*smoothstep(.5,.1,abs(u.y)); gl_FragColor=vec4(c.rgb,c.a*a);`,
  );
  const splash = pts(
    seeds((900 * k) | 0),
    `float t=uT*1.8+s.w*9.; float f=fract(t); vec2 h=fract(s.xz*vec2(7.13,3.7)+floor(t)*vec2(.618,.414)); p=vec3(mix(-9.,10.,h.x),.02+f*.05,mix(5.1,14.,h.y)); z=.12*f+.02; c=vec4(.6,.72,.9,(1.-f)*.5*uOn*uRain);`,
    `float r=length(u*vec2(1.,2.6)); gl_FragColor=vec4(c.rgb,c.a*smoothstep(.1,0.,abs(r-.38)));`,
  );
  const dust = pts(
    seeds((700 * k) | 0),
    `p=vec3(mix(-6.,7.,fract(s.x+uT*.004*(s.w-.3))),mix(.05,2.4,fract(s.y+sin(uT*.07+s.x*40.)*.06)),mix(-5.,4.6,fract(s.z+uT*.003))); z=.005+.006*s.w; c=vec4(1.,.8,.55,(.12+.3*pow(abs(.5+.5*sin(uT*.6+s.w*50.)),4.))*uOn);`,
    `gl_FragColor=vec4(c.rgb,c.a*smoothstep(.5,0.,length(u)));`,
  );
  const mist = pts(
    seeds(LOW ? 24 : 48),
    `float dim=1.-uDog*.8; p=vec3(mix(-10.,11.,fract(s.x+uT*.006*(.5+s.w))),.15+s.y*.8,mix(5.6,16.,s.z)); z=2.6+2.*s.w; c=vec4(.32,.42,.58,.05*dim*uOn*uRain*uMoon*smoothstep(2.,5.5,distance(p,cameraPosition)));`,
    `gl_FragColor=vec4(c.rgb,c.a*smoothstep(.5,0.,length(u)));`,
  );
  // scent: source.w is the kind (1 gold = someone loved, 2 red = the ghost, 3 a false trail).
  // 0-10 rise in thin threads from whoever smells; from 11 on they are one path, and the threads run along it, away from Shiro
  const N = 28 * (LOW ? 48 : 96),
    scent = pts(
      seeds(N, (i) => i % 28),
      `int i=int(s.w+.5); vec4 q=uSrc[i]; float th=floor(s.z*3.),f; vec3 k=q.w<1.5?vec3(1.,.66,.24):vec3(1.,.05,.04); float a;
    if(i>10){ vec4 n=uSrc[i<27?i+1:27]; f=fract(s.y+uT*.55); float al=float(i-11)+f, w=al*.9-uT*1.1+th*2.1; p=mix(q.xyz,n.xyz,f);
      p+=vec3(sin(w),.0,cos(w*.8))*(.035+.05*sin(al*.35+th)); p.y+=.12+th*.07+.05*sin(w*1.3)+(s.x-.5)*.02;
      a=step(.5,q.w)*step(.5,n.w)*smoothstep(0.,1.6,al)*(1.-smoothstep(9.,16.,al))*(.3+.7*pow(abs(.5+.5*sin(al*.95-uT*4.2)),2.)); z=.024+.018*s.x; }
    else { f=fract(s.y+uT*(.1+th*.02)); float w=f*5.+th*2.1+uT*.7+q.y*3.; p=q.xyz+vec3(sin(w)*(.07+.12*f),f*.75+.03,cos(w)*(.07+.12*f)); a=step(.5,q.w)*sin(f*3.14)*(q.w>1.5?.75:.4); z=.02+.018*s.x; }
    a*=smoothstep(1.3,2.7,-(viewMatrix*vec4(p,1.)).z); c=vec4(k,a*uSmell);`,
      `gl_FragColor=vec4(c.rgb,c.a*.6*smoothstep(.5,.0,length(u)));`,
      { depthTest: false },
    );
  scent.renderOrder = 9;
  const g = new THREE.Group();
  g.add(rain, splash, dust, mist, scent);
  return g;
}
