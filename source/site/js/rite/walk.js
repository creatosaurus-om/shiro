// Checkpoint 35: the walk out. From the shelf room through the front door, past Yuki's grave, through the garden gate
// and down the forest path to the four stones. The player walks all of it: no cut, no fade.
// Everything is planned along one line, in the house's coordinates; behind the gate W() turns them into the clearing's.
//  - the house lights up window by window while Hana kneels, then goes dark again as they pass, and he walks along inside
//  - behind the gate his steps fall into theirs, and stop one step late
//  - whoever looks back sees him stand there, every time closer. He only moves while nobody looks
//  - whoever never looks back finds one hand too many on Shiro's back
import * as THREE from 'three';
import { makeArm } from '../real.js';
import { makeKnife } from '../people.js';
import { diya as clayLamp } from './indian.js';
import { paper } from '../textures.js';
import { walls, tie } from '../solid.js';
import { gateThreads } from '../bamboo.js';
import { forestBits } from '../x-d-forest.js';
import { pU } from '../gfx.js';
import { LINKS } from '../join.js';
import { clamp, mix, smooth } from '../sdf.js';
const { sin, cos, atan2, hypot, PI, max, min, abs, random } = Math,
  wrap = (a) => ((((a + PI) % (2 * PI)) + 2 * PI) % (2 * PI)) - PI,
  far = (a, b) => hypot(a.x - b.x, a.z - b.z);

/* ================= the way ================= */
const L4 = LINKS.four,
  WAY = [
    [1, -2.6],
    [1, -0.9],
    [1.5, -0.15],
    [3.9, -0.15],
    [4.55, 0.7],
    [4.55, 3.75], // the front door
    [4.5, 5.8],
    [1.6, 8.1],
    [-2.4, 9.0],
    [-5.7, 10.0], // the grave
    [-4.6, 8.7],
    [-1.6, 7.9],
    [2.2, 8.9],
    [4.3, 11.4],
    [4.4, 13.6], // the gate
    [4.3, 14.8],
    [3.2, 16.2],
    [-1.2, 18.8], // she stops and listens
    [-5.4, 21.4],
    [-6.2, 25.0],
    [-5.35, 27.1], // out of the bamboo
    [-4.6, 28.6],
    [-2.8, 30.4],
  ],
  AT = [0];
for (let i = 1; i < WAY.length; i++)
  AT.push(AT[i - 1] + hypot(WAY[i][0] - WAY[i - 1][0], WAY[i][1] - WAY[i - 1][1]));
const DOOR = AT[5],
  GRAVE = AT[9],
  GATE = AT[14],
  BEND = AT[17] + 0.4,
  OPEN = AT[20],
  END = AT[22];
const P = (s) => {
  s = clamp(s, 0, END - 0.001);
  let i = 1;
  while (AT[i] < s) i++;
  const k = (s - AT[i - 1]) / (AT[i] - AT[i - 1]),
    [a, b] = [WAY[i - 1], WAY[i]];
  return { x: mix(a[0], b[0], k), z: mix(a[1], b[1], k) };
};
// where the way is heading, with the corners taken off
const dirAt = (s) => {
  const a = P(s - 0.45),
    b = P(s + 0.45);
  return atan2(b.x - a.x, b.z - a.z);
};
const project = (q, lo, hi) => {
  let best = lo,
    bd = 1e9;
  for (let s = max(0, lo); s <= min(END, hi); s += 0.08) {
    const d = far(P(s), q);
    if (d < bd) ((bd = d), (best = s));
  }
  return best;
};

/* ================= the lit windows ================= */
const WIN = [
  [-5.4, -3.54],
  [-3.54, -1.69],
  [-1.69, 0.17],
  [0.17, 1.1],
];
const winFrag = `
uniform float k,sx,man,hand,tilt,fd,t,w0,w1; uniform vec3 fc; varying vec2 u; varying float d;
float h1(float n){return fract(sin(n)*43758.5);}
float cap(vec2 p,vec2 a,vec2 b,float r){vec2 q=b-a;float t=clamp(dot(p-a,q)/dot(q,q),0.,1.);return length(p-a-q*t)-r;}
float sm(float a,float b,float k){float h=clamp(.5+.5*(b-a)/k,0.,1.);return mix(b,a,h)-k*h*(1.-h);}
void main(){
  vec2 c=vec2(mix(w0,w1,.5),.95),q=(u-c)/vec2(1.05,.8);
  float glow=.34+.95*exp(-dot(q,q)*1.1);
  vec3 col=mix(vec3(.9,.26,.045),vec3(1.,.5,.15),glow)*glow;
  col*=.86+.14*sin(u.x*31.+sin(u.y*3.+u.x*9.)*1.3); // an old curtain
  col*=.8+.2*smoothstep(.2,1.2,u.y+.15*sin(u.x*17.));
  // a man under a blanket, close behind it
  vec2 p=u-vec2(sx,0.); p.x-=tilt*.12*smoothstep(1.1,1.7,p.y);
  float b=cap(p,vec2(0.,.2),vec2(0.,1.2),.27+.04*sin(p.y*7.+1.)),h=length((p-vec2(tilt*.05,1.6))/vec2(1.,1.22))-.125;
  float m=sm(b,h,.2);
  vec2 hp=p-vec2(.36,1.28); float hh=1.;
  if(hand>.01){m=sm(m,cap(p,vec2(.22,1.12),vec2(.35,1.2),.045),.05);
    hh=length(hp/vec2(1.,1.2))-.045; for(int i=0;i<4;i++){float f=float(i)-1.5;hh=min(hh,cap(hp,vec2(f*.024,.03),vec2(f*.045,.155-abs(f-.2)*.016),.0095));}
    hh=min(hh,cap(hp,vec2(-.04,-.01),vec2(-.1,.045),.011));}
  col*=1.-man*.985*(1.-smoothstep(-.035,.06,m));
  col*=1.-man*hand*.97*(1.-smoothstep(-.004,.012,hh));
  // a naked bulb on its wire
  vec2 bq=u-vec2(c.x+.17,1.52); float bd=length(bq/vec2(1.,1.25));
  col+=vec3(1.,.72,.3)*(.9*exp(-bd*bd*160.)+1.6*(1.-smoothstep(.022,.034,bd)));
  col*=1.-.9*(1.-smoothstep(.003,.007,abs(bq.x)))*step(.03,bq.y);
  // carved pahadi woodwork: narrow lights with scalloped heads between turned posts, a jaali panel above the sill
  float W=w1-w0,n=max(2.,floor(W/.44+.5)),cw=W/n,x=(u.x-w0)/cw,lx=(fract(x)-.5)*cw,hw=cw*.5-.062;
  float top=1.62-lx*lx*3.2-.022*abs(sin(lx*(3.1416/hw)*2.5)),open=min(min(hw-abs(lx),top-u.y),u.y-.72);
  float post=1.-smoothstep(.0,.062,abs(abs(lx)-cw*.5)); // relief of the posts
  vec2 jq=(fract(vec2(lx,u.y-.45)/.062)-.5)*.062; float jaal=.0215-length(jq);
  float jp=min(jaal,min(hw-abs(lx),min(.655-u.y,u.y-.45)));
  float bars=min(abs(fract(lx/.092+.5)-.5)*.092-.0055,abs(u.y-1.12)-.008);
  float lightIn=max(smoothstep(0.,.006,min(open,bars)),smoothstep(0.,.005,jp));
  // one shutter hangs half shut in every window
  if(fract(x*.5)<.5&&x<2.&&lx<-hw*.25)lightIn*=.0;
  float carve=.55+.45*sin(u.y*58.)*post+.25*sin(atan(u.y-1.74,lx)*16.)*step(1.62,u.y);
  float rim=exp(-max(0.,-max(open,jp))*26.);
  vec3 wood=vec3(.16,.066,.024)*carve*(.16+.6*rim);
  col=mix(wood,col*1.25,lightIn);
  float fog=1.-exp(-fd*fd*d*d);
  gl_FragColor=vec4(mix(col*.5*k,fc,fog),smoothstep(0.,.12,k));
}`;

export function makeWalk(h, R, next) {
  const { X, st, D, C, H2, man, snd } = h,
    { scene, house } = X,
    place = R.place,
    S = (n, ...a) => snd[n]?.(...a),
    A = () => st.acts;
  const inRite = () => X.worldName() === 'rite',
    // from the plan to the place we are in, and back
    W = (q) => (inRite() ? { x: L4.bx - (q.x - L4.ax), z: L4.bz - (q.z - L4.az) } : { x: q.x, z: q.z }),
    toU = (q) => (inRite() ? { x: L4.ax - (q.x - L4.bx), z: L4.az - (q.z - L4.bz) } : { x: q.x, z: q.z }),
    Wa = (a) => (inRite() ? a + PI : a);

  /* ---------- behind the gate stands the garden: nothing of the clearing may reach into it ---------- */
  {
    const m = new THREE.Matrix4(),
      v = new THREE.Vector3(),
      none = new THREE.Matrix4().makeScale(0, 0, 0),
      lim = L4.bz - 0.15;
    place.root.updateMatrixWorld(true);
    place.root.traverse((o) => {
      if (o.isInstancedMesh) {
        for (let i = 0; i < o.count; i++) {
          o.getMatrixAt(i, m);
          v.setFromMatrixPosition(m).applyMatrix4(o.matrixWorld);
          if (v.z > lim) o.setMatrixAt(i, none);
        }
        o.instanceMatrix.needsUpdate = true;
      } else if (o.isMesh && o.geometry.type === 'PlaneGeometry' && o.geometry.parameters.height > 40) {
        const p = o.geometry.attributes.position,
          u = o.geometry.attributes.uv,
          top = L4.bz - o.position.z;
        for (let i = 0; i < p.count; i++) {
          const over = p.getZ(i) - top;
          if (over <= 0) continue;
          u.setY(i, u.getY(i) - over / 2.6);
          p.setZ(i, top);
        }
        p.needsUpdate = u.needsUpdate = true;
      }
    });
  }

  /* ---------- two places are drawn at once: what the fog has swallowed anyway stays at home ---------- */
  const thick = [];
  {
    const m = new THREE.Matrix4(),
      v = new THREE.Vector3();
    place.root.traverse((o) => {
      if (!o.isInstancedMesh || !o.visible || o.parent !== place.root) return;
      const pts = [];
      for (let i = 0; i < o.count; i++) {
        o.getMatrixAt(i, m);
        if (m.elements[0] || m.elements[2] || m.elements[1])
          pts.push(v.setFromMatrixPosition(m).applyMatrix4(o.matrixWorld).x, v.z);
      }
      if (pts.length) thick.push({ o, pts, hid: false });
      else o.visible = false;
    });
  }
  let cullT = 0;
  const cull = (dt, all) => {
    if ((cullT -= dt) > 0 && !all) return;
    cullT = 0.4;
    const c = inRite() ? D : { x: L4.bx, z: L4.bz },
      r = inRite() ? 24 : 15;
    for (const t of thick) {
      let see = !!all;
      for (let i = 0; i < t.pts.length && !see; i += 2) see = hypot(t.pts[i] - c.x, t.pts[i + 1] - c.z) < r;
      if (see === !t.hid) continue;
      t.hid = !see;
      t.o.visible = see;
    }
  };

  /* ---------- windows ---------- */
  const wins = WIN.map(([a, b], i) => {
    const m = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: {
          k: { value: 0 },
          sx: { value: -9 },
          man: { value: 1 },
          hand: { value: 0 },
          tilt: { value: 0 },
          t: { value: 0 },
          fd: { value: 0.05 },
          fc: { value: new THREE.Color(0x0b1322) },
          w0: { value: a },
          w1: { value: b },
        },
        vertexShader:
          'varying vec2 u; varying float d; void main(){u=position.xy; vec4 p=modelViewMatrix*vec4(position,1.); d=-p.z; gl_Position=projectionMatrix*p;}',
        fragmentShader: winFrag,
      }),
      g = new THREE.PlaneGeometry(b - a, 1.45).translate((a + b) / 2, 1.145, 0),
      o = new THREE.Mesh(g, m);
    o.position.z = 4.785;
    o.visible = false;
    o.renderOrder = 1;
    house.root.add(o);
    return { o, u: m.uniforms, a, b, mid: (a + b) / 2, on: 0, k: 0, i };
  });
  // their light. "on" is ours alone: the house's own darkness does not touch it
  const glow = (x, y, z, I, d) => {
    let on = 0;
    const l = {
      l: { position: new THREE.Vector3(x, y, z), distance: d, intensity: 0, color: 0xff9440 },
      mat: {},
      I,
      x,
      z,
      seed: x,
      E: 0,
      set(v) {
        on = v;
      },
    };
    Object.defineProperty(l, 'on', { get: () => on, set() {}, enumerable: true });
    return l;
  };
  wins.forEach((w) => (w.lamp = glow(w.mid, 1.15, 5.15, w.i === 3 ? 1.6 : 2.6, 9)));
  const hallL = glow(4.75, 1.75, 2.2, 150, 22), // behind him, when he stands in the front door
    lamps = [...wins.map((w) => w.lamp), hallL];
  const lampsIn = () => lamps.forEach((l) => house.lamps.includes(l) || house.lamps.push(l)),
    lampsOut = () =>
      lamps.forEach((l) => {
        l.set(0);
        const i = house.lamps.indexOf(l);
        if (i >= 0) house.lamps.splice(i, 1);
      });

  /* ---------- the small brass lamps: Yuki's, and the one she lights from it ---------- */
  const haloT = new THREE.CanvasTexture(
    (() => {
      const c = document.createElement('canvas'),
        x = c.getContext('2d');
      c.width = c.height = 64;
      const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
      g.addColorStop(0, 'rgba(255,255,255,1)');
      g.addColorStop(0.18, 'rgba(255,255,255,.35)');
      g.addColorStop(0.5, 'rgba(255,255,255,.08)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      x.fillStyle = g;
      x.fillRect(0, 0, 64, 64);
      return c;
    })(),
  );
  const haloT2 = haloT;
  const brass = new THREE.MeshStandardMaterial({ color: 0xb07f35, metalness: 0.9, roughness: 0.42 }),
    fire = new THREE.MeshBasicMaterial({ color: new THREE.Color(3.4, 1.6, 0.42) }),
    diya = () => {
      const g = new THREE.Group(),
        b = new THREE.Mesh(
          new THREE.LatheGeometry(
            [
              [0, 0],
              [0.026, 0],
              [0.022, 0.006],
              [0.05, 0.024],
              [0.056, 0.036],
              [0.052, 0.036],
              [0.03, 0.018],
              [0, 0.016],
            ].map((p) => new THREE.Vector2(...p)),
            24,
          ),
          brass,
        ),
        oil = new THREE.Mesh(
          new THREE.CircleGeometry(0.043, 20).rotateX(-PI / 2),
          new THREE.MeshStandardMaterial({ color: 0x3a2408, roughness: 0.12 }),
        ),
        f = new THREE.Mesh(
          new THREE.LatheGeometry(
            [
              [0, 0],
              [0.0065, 0.004],
              [0.0085, 0.011],
              [0.006, 0.022],
              [0.002, 0.034],
              [0, 0.04],
            ].map((p) => new THREE.Vector2(...p)),
            10,
          ),
          fire,
        );
      oil.position.y = 0.028;
      f.position.set(0.03, 0.03, 0);
      b.castShadow = false;
      const halo = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: haloT,
          color: 0xff8a3a,
          transparent: true,
          depthWrite: false,
          opacity: 0,
          blending: THREE.AdditiveBlending,
        }),
      );
      halo.scale.setScalar(0.9);
      halo.position.set(0.03, 0.05, 0);
      halo.layers.set(1);
      g.add(b, oil, f, halo);
      g.visible = false;
      scene.add(g);
      return { g, f, halo, k: 0 };
    },
    grave = diya(),
    lamp = diya(),
    GR = { x: -6.05, y: 0.01, z: 10.45 };
  house.root.add(grave.g);
  let lean = 0; // how far the wind pushes the flames
  const flick = (q, T, k) => {
    q.k = k;
    q.f.visible = k > 0.02;
    q.halo.scale.setScalar(0.8 + 0.11 * q.g.position.distanceTo(X.cam.position));
    q.halo.material.opacity = 0.36 * k * (0.9 + 0.1 * sin(T * 13));
    q.f.scale.set(0.9 + 0.1 * k, k * (1.05 + 0.16 * sin(T * 11) + 0.09 * sin(T * 27)), 0.9 + 0.1 * k);
    q.f.rotation.z = -0.1 * sin(T * 3.1) - lean;
  };

  // the fog behind him is a little paler than he is
  const aura = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: haloT,
      color: 0x5f7fae,
      transparent: true,
      depthWrite: false,
      opacity: 0,
      fog: false,
    }),
  );
  aura.scale.set(4.6, 5.2, 1);
  aura.renderOrder = 3;
  aura.k = 0;
  scene.add(aura);
  const breathe = (dt) => {
    if (aura.k) aura.k = min(1, aura.k + dt * 1.6);
    const o = (aura.material.opacity = mix(aura.material.opacity, aura.k * 0.42, 1 - Math.exp(-dt * 7))),
      dx = man.x - D.x,
      dz = man.z - D.z,
      d = hypot(dx, dz) || 1;
    aura.visible = o > 0.01;
    if (aura.k) aura.position.set(man.x + (dx / d) * 1.3, 1.45, man.z + (dz / d) * 1.3);
  };

  /* ---------- pale fog behind the four, and behind the one who is not a stone ---------- */
  const veils = [...place.statues, { x: place.center.x + 2.9, z: -1 }].map((s) => {
    const m = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: haloT2,
          color: 0x5f7fae,
          transparent: true,
          depthWrite: false,
          opacity: 0,
          fog: false,
        }),
      ),
      dx = s.x - (place.center.x + 9.75),
      dz = s.z - 10.5,
      d = hypot(dx, dz);
    m.position.set(s.x + (dx / d) * 2.6, 1.7, s.z + (dz / d) * 2.6);
    m.scale.set(7.5, 6, 1);
    m.visible = false;
    m.renderOrder = 3;
    scene.add(m);
    return m;
  });
  let veilK = 0;

  /* ---------- the hand that is not hers ---------- */
  const cold = makeArm(),
    sleeve = new THREE.Mesh(
      (() => {
        const g = new THREE.CylinderGeometry(0.052, 0.13, 1, 18, 26, true)
            .rotateX(-PI / 2)
            .translate(0, 0, 0.5),
          p = g.attributes.position;
        for (let i = 0; i < p.count; i++) {
          const x = p.getX(i),
            y = p.getY(i),
            z = p.getZ(i),
            a = atan2(y, x),
            f = 1 + (0.05 + 0.13 * z) * sin(a * 5 + z * 9) + 0.07 * sin(a * 3 - z * 31) * (1 - z);
          p.setXYZ(i, x * f, y * f - 0.05 * sin(z * PI) - (y < 0 ? 0.05 * z : 0), z);
        }
        g.computeVertexNormals();
        return g;
      })(),
      new THREE.MeshStandardMaterial({ color: 0x0c0b0d, roughness: 0.96, side: 2 }),
    );
  cold.children[0].rotation.z = 0;
  cold.children[0].scale.set(1.05, 1.05, 1);
  cold.rotation.order = 'YXZ';
  cold.traverse((o) => {
    if (!o.isMesh) return;
    o.material = o.material.clone();
    o.material.color.set(0xd5dcda).multiplyScalar(1.7);
    o.material.emissive?.set(0x141a1f);
  });
  scene.add(cold, sleeve);
  sleeve.visible = false;

  /* ---------- her arms: the hand goes where it is needed ---------- */
  const v1 = new THREE.Vector3(),
    v2 = new THREE.Vector3(),
    v3 = new THREE.Vector3(),
    qp = new THREE.Quaternion(),
    qa = new THREE.Quaternion(),
    goal = [new THREE.Vector3(), new THREE.Vector3()], // 0 right: the lamp. 1 left: Shiro
    wt = [0, 0],
    want = [0, 0];
  const aim = (bone, child, dir, w) => {
    bone.parent.getWorldQuaternion(qp).invert();
    v3.copy(dir).applyQuaternion(qp).normalize();
    qa.setFromUnitVectors(v2.copy(child.position).normalize(), v3);
    bone.quaternion.slerp(qa, w);
    bone.updateMatrixWorld(true);
  };
  const reach = (i, w) => {
    const up = H2.m.arms[i],
      k = up.k,
      hd = up.h,
      sh = v1.setFromMatrixPosition(up.matrixWorld).clone(),
      a = k.position.length(),
      b = hd.position.length() + 0.05,
      T = goal[i].clone(),
      to = T.clone().sub(sh),
      d = clamp(to.length(), 0.12, (a + b) * 0.995);
    to.normalize();
    const ca = clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1),
      // the elbow falls down and out
      sd = i ? 1 : -1,
      pole = new THREE.Vector3(cos(H2.a) * sd * 0.7, -1, -sin(H2.a) * sd * 0.7);
    pole.addScaledVector(to, -pole.dot(to)).normalize();
    const el = sh
      .clone()
      .addScaledVector(to, ca * a)
      .addScaledVector(pole, Math.sqrt(1 - ca * ca) * a);
    aim(up, k, el.clone().sub(sh), w);
    v1.setFromMatrixPosition(k.matrixWorld);
    aim(k, hd, T.sub(v1), w);
  };
  const side = (f, s, y) => [H2.x + sin(H2.a) * f + cos(H2.a) * s, y, H2.z + cos(H2.a) * f - sin(H2.a) * s];

  /* ---------- the moon goes in, so that one flame is enough to be the only thing there ---------- */
  const moon = scene.children.find((o) => o.isDirectionalLight);
  let moonC = null,
    moonK = 1;
  const moonlight = (k) => {
    moonC ||= moon.color.clone();
    moonK = pU.uMoon.value = k;
    moon.color.copy(moonC).multiplyScalar(k);
    if (k >= 1) moonC = null;
  };

  /* ================= what is going on ================= */
  /* ---------- what they have carried together, laid out on a cloth while she waits for him ---------- */
  const things = new THREE.Group();
  {
    const std = (color, roughness = 0.8, o = {}) =>
        new THREE.MeshStandardMaterial({ color, roughness, ...o }),
      put = (g, m, x, y, z, ry = 0) => {
        const o = new THREE.Mesh(g, m);
        o.position.set(x, y, z);
        o.rotation.y = ry;
        o.castShadow = o.receiveShadow = true;
        things.add(o);
        return o;
      },
      cloth = new THREE.PlaneGeometry(0.78, 0.6, 30, 24).rotateX(-PI / 2),
      p = cloth.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        z = p.getZ(i);
      p.setY(
        i,
        0.008 + 0.006 * sin(x * 23 + z * 9) * sin(z * 17) + 0.02 * smooth(0.3, 0.39, abs(x)) * sin(z * 21),
      );
    }
    cloth.computeVertexNormals();
    put(cloth, std(0x4e0f12, 0.95, { side: 2 }), 0, 0, 0, 0.12);
    // the salt, in a small brass pot
    put(
      new THREE.LatheGeometry(
        [
          [0, 0],
          [0.035, 0],
          [0.056, 0.03],
          [0.05, 0.062],
          [0.04, 0.07],
          [0.046, 0.078],
        ].map((q) => new THREE.Vector2(...q)),
        28,
      ),
      brass,
      -0.22,
      0.012,
      -0.1,
    );
    put(
      new THREE.SphereGeometry(0.039, 18, 8, 0, 7, 0, 1.4).scale(1, 0.5, 1),
      std(0xdedbd2, 1),
      -0.22,
      0.076,
      -0.1,
    );
    // four diyas, not yet lit
    for (let i = 0; i < 4; i++)
      put(clayLamp(), std(0x6e3520, 0.95), 0.17 + (i % 2) * 0.13, 0.012, -0.14 + (i >> 1) * 0.11, i * 1.9);
    // the collar of a dog who died in 1961
    const c = put(
      new THREE.TorusGeometry(0.062, 0.0085, 8, 40).rotateX(PI / 2).scale(1, 1.6, 1.1),
      std(0x3b1a12, 0.85),
      -0.2,
      0.022,
      0.12,
    );
    c.rotation.x = 0.05;
    put(new THREE.SphereGeometry(0.012, 14, 10), brass, -0.13, 0.022, 0.13);
    const k = makeKnife(true);
    k.position.set(0.02, 0.022, 0.18);
    k.rotation.set(0, 0.35, PI / 2);
    things.add(k);
    // the last page: four stones and one word
    const page = paper((x, w, h) => {
      x.fillStyle = '#cdbf9c';
      x.fillRect(0, 0, w, h);
      for (let i = 0; i < 40; i++) {
        x.fillStyle = `rgba(90,60,30,${0.02 + random() * 0.05})`;
        x.beginPath();
        x.arc(random() * w, random() * h, 6 + random() * 40, 0, 7);
        x.fill();
      }
      x.strokeStyle = x.fillStyle = '#2b1a14';
      x.lineWidth = w * 0.012;
      for (const [a, b, q] of [
        [0.5, 0.2, 1],
        [0.76, 0.42, 1],
        [0.5, 0.62, 0.7],
        [0.24, 0.42, 0.6],
      ]) {
        x.beginPath();
        x.ellipse(a * w, (b - 0.05 * q) * h, 0.035 * w * q, 0.03 * h * q, 0, 0, 7);
        x.stroke();
        x.strokeRect((a - 0.05 * q) * w, (b - 0.02 * q) * h, 0.1 * q * w, 0.1 * q * h);
      }
      x.fillStyle = '#5c0c0a';
      x.font = `${h * 0.12}px "Tiro Devanagari Hindi", serif`;
      x.textAlign = 'center';
      x.fillText('बाहर', w / 2, h * 0.88); // outside
    });
    put(
      new THREE.PlaneGeometry(0.15, 0.2).rotateX(-PI / 2),
      std(0xffffff, 0.95, { map: page, side: 2 }),
      0.04,
      0.022,
      -0.06,
      -0.16,
    );
    things.position.set(1.0, 0, -2.5);
    things.visible = false;
    house.root.add(things);
  }
  let after17 = 0; // the fog, the moon and the two near lanterns take their time to come back
  let on = false,
    q = null; // the state of this walk
  const fresh = () => ({
    sd: 0,
    sh: 0,
    stop: DOOR,
    lat: 0,
    lead: 1.1,
    hv: 0,
    still: 0,
    step: 0,
    walked: 0,
    late: [],
    echo: [],
    ev: [],
    wx: -9, // where he is behind the windows
    seen: 0,
    looks: 0,
    unseen: 9,
    gap: 7.5,
    him: '',
    looking: false,
    lampK: 0,
    carry: 0,
    down: 0,
    hug: 0,
    steps: '',
    HL: { x: 1, y: 0.9, z: -2.6, I: 0.5 },
    fl: 1,
    wind: 0,
    moon: 0.3,
    thin: 1,
    thinTo: 1,
  });
  const after = (t, f) => q.ev.push([t, f]);
  const facing = (a) => abs(wrap(C.yaw - a)); // how far the player's eyes are from a direction
  const pan = (u) => {
    const w = W(u);
    return clamp(-sin(atan2(w.x - D.x, w.z - D.z) - C.yaw) * 0.9, -0.9, 0.9);
  };
  const eyes = (u) => {
    const w = W(u);
    return facing(atan2(w.x - D.x, w.z - D.z));
  };
  const putMan = (u, a) => {
    const w = W(u);
    man.place(w.x, w.z, Wa(a));
  };

  function hana(dt) {
    const u = toU(H2),
      d = toU(D);
    q.sd = project(d, max(q.lo || 0, q.sd - 2.5), min(q.stop + 0.6, q.sd + 2.5));
    // a while without a step from him: she goes on a little by herself
    q.idle = D.v > 0.2 ? 0 : (q.idle || 0) + dt;
    const lead = q.lead + smooth(5, 8, q.idle) * 1.1,
      s = clamp(q.sd + lead, q.sh, q.stop),
      dir = dirAt(q.sh),
      off = P(q.sd),
      own = (d.x - off.x) * cos(dir) - (d.z - off.z) * sin(dir); // how far he strays to the side
    if (!q.hold) q.sh = min(s, q.sh + dt * 3.2);
    if (q.by) return beside(dt, u, d, dir);
    const p = P(q.sh),
      lat = q.lat ? q.lat + clamp(own, -0.7, 0.7) * 0.8 : 0,
      t = { x: p.x + cos(dir) * lat, z: p.z - sin(dir) * lat },
      dx = t.x - u.x,
      dz = t.z - u.z,
      e = hypot(dx, dz),
      go = q.hold ? 0 : clamp((e - 0.05) * 2.4, 0, q.max || 2.7);
    q.hv = mix(q.hv, go, 1 - Math.exp(-dt * 5));
    if (e > 0.02 && q.hv > 0.03) {
      const m = min(e, q.hv * dt);
      u.x += (dx / e) * m;
      u.z += (dz / e) * m;
    } else q.hv = mix(q.hv, 0, min(1, dt * 8));
    const w = W(u);
    H2.x = w.x;
    H2.z = w.z;
    H2.v = q.hv < 0.08 ? 0 : q.hv;
    const face = q.face ?? (q.hv > 0.35 && e > 0.12 ? atan2(dx, dz) : dir);
    H2.a += wrap(Wa(face) - H2.a) * (1 - Math.exp(-dt * (q.hv > 0.35 ? 5 : 3.4)));
    // her steps, and the ones that are not hers
    q.step += H2.v * dt;
    if (H2.v > 0.15) {
      q.walked += dt;
      q.rest = 0;
    } else q.rest = (q.rest || 0) + dt;
    if (q.step > 0.56) {
      q.step = 0;
      const o = pan(u);
      u.z > 4.7 ? S('grass', o, 0.45) : S('walk', 0.4, o);
      if (q.steps && !q.frz) q.echo.push(0.13 + random() * 0.05);
    }
    if (q.rest > 0.12 && q.walked > 1.6) {
      // she has stopped. He needs one more, sometimes two
      q.walked = 0;
      if (q.steps && !q.frz) {
        q.echo.push(0.42);
        if (q.lateN) q.echo.push(1.05);
        q.lateN = !q.lateN;
      }
    }
    q.echo = q.echo.filter((_, i) => (q.echo[i] -= dt) > 0 || (his(), 0));
  }
  // down beside him, close enough to touch
  function beside(dt, u, d, dir) {
    const t = {
        x: d.x + sin(dir) * 0.12 - cos(dir) * 0.44,
        z: d.z + cos(dir) * 0.12 + sin(dir) * 0.44,
      },
      dx = t.x - u.x,
      dz = t.z - u.z,
      e = hypot(dx, dz);
    q.sh = max(q.sh, q.sd);
    q.hv = mix(q.hv, H2.kn > 0.2 || e < 0.05 ? 0 : clamp(e * 2.4, 0.2, 0.9), min(1, dt * 6));
    const m = min(e, q.hv * dt);
    u.x += (dx / (e || 1)) * m;
    u.z += (dz / (e || 1)) * m;
    const w = W(u);
    H2.x = w.x;
    H2.z = w.z;
    H2.v = q.hv < 0.08 ? 0 : q.hv;
    H2.a += wrap(Wa(dir) - H2.a) * (1 - Math.exp(-dt * 3));
  }
  function his() {
    if (q.steps === 'above') S('above', pan({ x: q.wx, z: 0 }), 0.55);
    else if (q.steps === 'in') S('heavy', pan({ x: q.wx, z: 3 }), 0.4);
    else if (q.steps === 'behind') {
      const k = clamp(1.25 - q.gap * 0.1, 0.4, 1.1),
        o = pan(P(q.sd - q.gap));
      S('grass', o, 0.75 * k);
      S('heavy', o, 0.22 * k);
    }
  }

  /* ---------- the house: he goes along inside, window by window ---------- */
  function windows(dt, T) {
    const d = toU(D),
      lookAt = wins.find((w) => w.on && q.wx > w.a - 0.1 && q.wx < w.b + 0.1);
    if (q.him === 'in') {
      const see = lookAt && eyes({ x: q.wx, z: 4.7 }) < 0.42;
      q.seen = see ? q.seen + dt : max(0, q.seen - dt * 0.6);
      if (see && q.seen > 0.35 && !q.frz) {
        // caught. He stops, and so does every sound
        q.frz = lookAt;
        q.looks++;
        q.frT = 0;
        X.shake(0.15);
        S('presence', 0.35, pan({ x: q.wx, z: 4.7 }));
      }
      if (q.frz) {
        q.frT += dt;
        const w = q.frz.u;
        w.tilt.value = mix(w.tilt.value, q.frT > 0.5 ? 1 : 0, min(1, dt * 3));
        if (q.frT > 0.95 && !w.hand.value) {
          w.hand.value = 1;
          S('slap', pan({ x: q.wx, z: 4.7 }));
          S('knock', pan({ x: q.wx, z: 4.7 }));
        }
        if (q.frT > 2.1) {
          off(q.frz);
          S('presence', 0);
          q.frz = null;
          q.seen = -0.8;
        }
      } else {
        const to = clamp(d.x + 1.1, -5.1, 9),
          v = clamp((to - q.wx) * 1.6, 0, 1.7);
        q.wx += v * dt;
        // one after the other, never two at once
        q.offT = (q.offT || 0) - dt;
        const w = q.offT <= 0 && wins.find((w) => w.on && q.wx > w.b + 0.25);
        if (w) {
          off(w);
          q.offT = 0.5;
        }
      }
    }
    for (const w of wins) {
      // a filament that catches, and a lamp that is blown out
      w.k = w.on ? min(1, w.k + dt * 3.2) : max(0, w.k - dt * 7);
      const f = w.k * (w.k < 1 && w.on ? 0.5 + 0.5 * sin(T * 47) : 0.94 + 0.06 * sin(T * 8 + w.i * 2));
      w.o.visible = w.k > 0.004;
      w.u.k.value = max(0, f);
      w.lamp.set(max(0, f) * (q.dim ?? 1));
      w.u.sx.value = q.wx;
      w.u.man.value = q.him === 'in' ? 1 : 0;
      w.u.fd.value = scene.fog.density;
      w.u.fc.value.copy(scene.fog.color);
      w.u.t.value = T;
    }
  }
  const lit = (w) => {
      w.on = 1;
      w.u.tilt.value = w.u.hand.value = 0;
      S('clack', pan({ x: w.mid, z: 4.7 }));
      S('tock');
    },
    off = (w) => {
      if (!w.on) return;
      w.on = 0;
      S('puff');
      S('clack');
    };

  /* ---------- behind them on the path ---------- */
  const GAPS = [7.2, 4.8, 3.0];
  function behind(dt) {
    if (q.him !== 'path') return;
    const s = q.sd - q.gap,
      u = P(s),
      back = dirAt(q.sd) + PI,
      a = facing(Wa(back)), // looking back at all?
      at = toU(man),
      seeing = a < 1.0;
    q.unseen = seeing ? 0 : q.unseen + dt;
    if (seeing && !q.looking) {
      q.looking = true;
      q.looks++;
      q.pathLooks = (q.pathLooks || 0) + 1;
      q.lookT = 0;
      q.frz = true;
      const n = q.pathLooks - 1;
      if (n < GAPS.length) {
        q.gap = n ? GAPS[n] : max(GAPS[0], q.sd - GATE);
        const p = spot(back);
        putMan(p, atan2(toU(D).x - p.x, toU(D).z - p.z));
        aura.k = 0.01;
        man.pose = [
          { L: [-0.05, 0.1, -0.12], R: [-0.05, 0.1, -0.12] },
          { L: [-0.1, 0.12, -0.2], R: [-0.75, 0.1, -0.5], lean: 0.06 },
          { L: [-0.2, 0.15, -0.3], R: [-1.45, 0.02, -0.12], lean: 0.2 },
        ][n];
        for (let i = 0; i < 30; i++) man.animate(0.05, h.T);
        h.show(1, 1);
        st.gaze = { x: D.x, z: D.z, y: 0.5, max: 0.6, sp: 9 };
        q.stand = true;
        S('hush', 0.7, 3);
        S('presence', 0.25 + n * 0.3, 0);
        if (n === 2) {
          S('breath', 0, 1.5);
          X.shake(0.5);
          D.tilt = 0;
        }
      } else S('gust', 0, 0.8);
    }
    if (q.looking) {
      q.lookT += dt;
      if (q.stand) {
        st.gaze.x = D.x;
        st.gaze.z = D.z;
        man.v = 0;
        st.foe = man;
        // walk up to him, and there is nobody
        if (hypot(at.x - toU(D).x, at.z - toU(D).z) < 1.9) {
          gone();
          S('breath', 0, 1.6);
          S('gust', 0, 1);
        }
      }
      if (a > 1.35) {
        q.looking = false;
        q.frz = false;
        gone(1);
        if (q.pathLooks >= GAPS.length) q.steps = '';
        else q.gap = GAPS[q.pathLooks];
      }
    }
    st.scent = q.pathLooks > GAPS.length ? null : W(u);
  }
  // on the path, where the player will be looking, and not behind Hana
  function spot(back) {
    const d = toU(D),
      hx = toU(H2),
      c = { x: d.x - sin(back) * 2.6, z: d.z - cos(back) * 2.6 },
      ang = (p) => atan2(p.x - c.x, p.z - c.z),
      m = P(q.sd - q.gap),
      a = dirAt(q.sd - q.gap);
    let best = m,
      bs = 1e9;
    for (let o = -1.3; o <= 1.31; o += 0.26) {
      const p = { x: m.x + cos(a) * o, z: m.z - sin(a) * o },
        v = abs(wrap(ang(p) - back)) + (abs(wrap(ang(p) - ang(hx))) < 0.24 ? 2 : 0);
      if (v < bs) {
        bs = v;
        best = p;
      }
    }
    return best;
  }
  const gone = (now) => {
    aura.k = 0;
    h.show(0, now);
    st.foe = null;
    st.gaze = null;
    q.stand = false;
    S('presence', 0);
  };

  /* ---------- light, arms, things in her hands ---------- */
  function hold(dt, T) {
    for (const i of [0, 1]) wt[i] = mix(wt[i], want[i], 1 - Math.exp(-dt * 4));
    const wind = q ? q.wind : 0;
    lean = wind * 0.5 * (0.7 + 0.3 * sin(T * 9));
    // the lamp sits in her right palm, a little in front of her
    const y0 = H2.root.position.y,
      kn = H2.kn || 0;
    if (q?.lay) goal[0].set(q.lay.x, q.lay.y, q.lay.z);
    else goal[0].set(...side(0.3, -0.3, y0 + 1.13 - 0.02 * abs(sin(T * 2.4)) * min(1, H2.v) - kn * 0.05));
    goal[1].set(D.x + sin(D.a) * 0.02, D.y + 0.475, D.z + cos(D.a) * 0.02);
    if (q?.shield) goal[1].set(...side(0.36, 0.0, y0 + 1.1 - kn * 0.05));
  }
  H2.after = (dt) => {
    if (!H2.root.visible || H2.lie || (wt[0] < 0.01 && wt[1] < 0.01)) return;
    H2.root.updateMatrixWorld(true);
    // she bends to him
    const k = wt[1] * (q?.shield ? 0.15 : 1);
    if (k > 0.02) {
      const b = H2.m.body;
      b.rotation.x += 0.2 * k;
      b.rotation.z -= 0.12 * k;
      b.updateMatrixWorld(true);
    }
    if (wt[0] > 0.01) reach(0, wt[0]);
    if (wt[1] > 0.01) reach(1, wt[1]);
    if (lamp.g.visible && !lamp.set) {
      const p = v1.setFromMatrixPosition(H2.m.arms[0].h.matrixWorld);
      v2.setFromMatrixPosition(H2.m.arms[0].k.matrixWorld);
      v3.copy(p).sub(v2).normalize();
      lamp.g.position.copy(p).addScaledVector(v3, 0.075);
      lamp.g.position.y += 0.022;
      lamp.g.rotation.y = H2.a + 1.2;
    }
  };
  function light(dt, T) {
    // one small light at a time: the flame on the grave, then the one in her hand
    const l = q.HL,
      m = W(GR);
    let t = { x: l.x, y: l.y, z: l.z, I: 0 };
    if (q.lampK > 0.01 && lamp.g.visible) {
      const p = lamp.g.position,
        k = q.lampK;
      t = {
        x: mix(m.x, p.x, k),
        y: mix(0.35, p.y + 0.2, k),
        z: mix(m.z, p.z, k),
        I: mix(0.9, 1.5, k) * q.fl,
      };
      // a little in front of her body, so that it lights her face and not her back
      t.x += sin(H2.a) * 0.12 * k;
      t.z += cos(H2.a) * 0.12 * k;
    } else if (q.graveOn) t = { x: m.x, y: 0.35, z: m.z, I: 0.95 };
    else if (q.room > 0) t = { x: 1, y: 0.9, z: -2.6, I: 0.5 * q.room };
    const f = 0.9 + 0.07 * sin(T * 11) + 0.05 * sin(T * 23 + 1) - q.wind * 0.35 * (0.5 + 0.5 * sin(T * 31));
    X.headlight(t.x, t.y, t.z, t.I * f, 0xff9a48);
    flick(lamp, T, q.lampK > 0.3 ? q.fl * (1 - q.wind * 0.45) : 0);
    flick(grave, T, q.graveOn ? 1 : 0);
  }
  // prettier-ignore
  const bits = forestBits(place.root, {
    X: L4.bx, flies: [-1, 12, 10, 22, 16], web: [0.2, 19.8, -0.6], eyes: [[3.6, 22], [8.6, 18.6], [12.1, 12.8]],
    caps: [[2.6, 19, 6], [7.2, 18.7, 7], [11.6, 14.6, 6]],
  });
  function tick(dt, T) {
    if (inRite()) bits(dt, T, D, st.foe);
    for (const e of [...q.ev])
      if ((e[0] -= dt) <= 0) {
        q.ev.splice(q.ev.indexOf(e), 1);
        e[1]();
      }
    cull(dt, q.thinTo < 1 || q.sd > BEND + 2);
    veil(dt, q.thinTo < 1 ? 1 : 0);
    if (abs(moonK - q.moon) > 0.004) moonlight(moonK + clamp(q.moon - moonK, -dt * 0.35, dt * 0.35));
    st.thin = q.thin = mix(q.thin, q.thinTo, 1 - Math.exp(-dt * 0.9));
    hana(dt);
    windows(dt, T);
    behind(dt);
    breathe(dt);
    hold(dt, T);
    light(dt, T);
    extraHand(dt, T);
  }
  function veil(dt, to) {
    veilK = clamp(veilK + clamp(to - veilK, -dt * 1.2, dt * 0.45));
    veils.forEach((m, i) => {
      m.visible = veilK > 0.01 && inRite();
      m.material.opacity = (i > 3 ? 0.42 : 0.66) * veilK * (0.9 + 0.1 * sin(h.T * 0.7 + i * 2));
    });
  }
  // it lies on his back, and it comes from behind the camera
  function extraHand(dt, T) {
    const c = q.cold;
    if (!c) {
      cold.visible = sleeve.visible = false;
      return;
    }
    c.k = clamp(c.k + (c.out ? -dt * 6 : dt * 0.62));
    if (facing(D.a) > 0.7) c.k = 0;
    const e = c.k * c.k * (3 - 2 * c.k),
      a = D.a,
      r = mix(-2.3, -1.0, e),
      l = mix(0.5, 0.15, e),
      cp = X.camPos(),
      cy = C.yaw;
    cold.visible = sleeve.visible = c.k > 0.01;
    // first above him, then it comes down
    cold.position.set(
      D.x + sin(a) * r + cos(a) * l,
      D.y + 0.75 + 0.16 * (1 - smooth(0.8, 1, c.k)) + sin(T * 1.3) * 0.004,
      D.z + cos(a) * r - sin(a) * l,
    );
    cold.rotation.set(mix(0.12, 0.25, e) + 0.012 * sin(T * 2.1), a - 0.14, 0);
    sleeve.position.copy(cold.position);
    v1.set(cp.x + cos(cy) * 0.55 - sin(cy) * 0.25, cp.y - 0.62, cp.z - sin(cy) * 0.55 - cos(cy) * 0.25);
    sleeve.lookAt(v1);
    sleeve.scale.set(1, 1, sleeve.position.distanceTo(v1));
    if (c.k <= 0 && (c.out || facing(D.a) > 0.7)) q.cold = null;
  }

  let threads = null;
  const early = [2.95, 5.85, 13.54, 13.66]; // nobody goes through the gate before there is a light
  /* ================= the scene ================= */
  const goalT = (t) => X.goal(t),
    aimBot = (s, wait) => {
      const p = W(P(s));
      st.wd = { s: 'walkout', x: p.x, z: p.z, wait };
    };
  function* go(until, text) {
    while (!until()) {
      goalT(text);
      tick(h.dt, h.T);
      const near = q.sh >= q.stop - 0.05 && q.sd > q.stop - 0.9;
      aimBot(min(q.stop, q.sd + 1.2), near);
      st.target = q.trail === false ? null : W(P(min(q.stop, q.sd + 3)));
      yield;
    }
  }
  function* wait(sec, text) {
    let t = 0;
    yield* go(() => (t += h.dt) > sec, text);
  }

  function* run(live) {
    h.save(35);
    q = fresh();
    if (!live) {
      yield* h.setup('house', 1.0, -1.75, 0, 0.5);
      X.tint(0);
      X.rain(true);
      house.doors.forEach((d) => d.name === 'altar' && A().setDoor(d, true, true));
      H2.stand(1.75, -2.5, 0);
      H2.opt = {};
    }
    things.visible = false;
    X.task('');
    if (live) {
      // the picture of the scene before turns into the player's own
      H2.stand(1.0, -2.75, 0.1);
      H2.opt = {};
      h.dogAt(1.75, -2.55, -0.4);
      yield* h.settle(-0.42, 1.0);
      h.end();
    }
    on = true;
    lampsIn();
    place.reset();
    place.lanterns.forEach((l) => (l.on = 0));
    st.follow = false;
    st.foe = null;
    st.still = 0.35;
    st.showLives = false;
    st.barked = false;
    q.room = 1;
    q.sd = project(D, 0, 1.2);
    q.sh = min(1.2, q.sd + 0.2);
    q.max = 1.9;
    grave.g.position.set(GR.x, GR.y, GR.z);
    grave.g.visible = true;
    grave.g.rotation.y = 0.6;

    /* the house lets them go. Above them somebody walks where they walk */
    walls.push(early);
    q.wx = 1;
    q.steps = 'above';
    after(1.6, () => {
      const f = () => ((q.room = max(0, q.room - 0.34)), q.room > 0 && after(0.09, f));
      f();
      S('puff');
    });
    yield* go(() => {
      q.wx = toU(D).x;
      return q.sh >= DOOR - 0.02 && q.hv < 0.1 && far(D, H2) < 1.7;
    }, 'Go with Hana. Out of the house.');
    q.hold = 1;
    q.face = 0;
    q.steps = '';
    H2.opt = { pull: 1 };
    yield* wait(1.5, ''); // the steps above have stopped as well
    S('above', -0.2, 0.9);
    H2.opt = { pull: 1, look: 0.5 };
    yield* wait(1.1, '');
    X.join('four');
    S('lock');
    H2.opt = { pull: 1 };
    yield* wait(0.8, '');
    A().openGate(true, 1);
    S('gust', 0.2, 0.7);
    yield* wait(1.0, '');
    H2.opt = {};

    /* the garden is black, and one small flame is burning in it */
    q.hold = 0;
    q.face = null;
    q.graveOn = 1;
    q.stop = GRAVE;
    q.lead = 0.75;
    q.lat = -0.5;
    q.max = 1.7;
    D.pace = 0.8;
    X.mood({ dark: 0.75, wind: 0 }, 2);
    yield* go(() => {
      if (!q.told && toU(D).z > 6 && near(L4.ax, 12.4, 1.6)) {
        q.told = 1;
        X.hint('It is too dark in there for Hana. First the light on the grave.');
      }
      return q.sh >= GRAVE - 0.02 && q.hv < 0.1 && far(D, H2) < 1.9;
    }, 'Somebody has lit a small lamp on Yuki’s grave.');

    /* she takes the fire. The rain stops. Then the house wakes up behind them */
    q.hold = 1;
    q.face = atan2(-6.2 - toU(H2).x, 10.75 - toU(H2).z);
    st.still = 0.5;
    H2.opt = { kneel: 1, down: 0.5 };
    yield* wait(0.9, '');
    lamp.g.visible = true;
    q.lay = { x: GR.x + 0.13, y: 0.1, z: GR.z - 0.11 };
    want[0] = 1;
    yield* wait(1.5, '');
    X.rain(false, 2.6);
    for (let t = 0; t < 1; t += h.dt * 0.9) {
      q.lampK = max(q.lampK, smooth(0.1, 1, t));
      if (t > 0.45) q.lay = null;
      yield* one('');
    }
    q.lampK = 1;
    H2.opt = { kneel: 1, down: 0.25 };
    S('hush', 2.2, 2.5);
    yield* wait(2.3, ''); // nothing at all
    lit(wins[3]);
    yield* wait(1.2, '');
    H2.opt = { kneel: 1, down: -0.12 };
    lit(wins[2]);
    yield* wait(0.8, '');
    lit(wins[1]);
    X.say('Hana', 'H73', 3.7, true);
    yield* wait(0.65, '');
    q.wx = WIN[0][0] + 0.45;
    q.him = 'in';
    q.seen = -0.4;
    lit(wins[0]);
    hallL.set(0.9);
    if (far(D, H2) < 1.15) want[1] = 1;
    yield* wait(3.0, '');
    want[1] = 0;
    H2.opt = { shake: 1 };
    X.say('Hana', 'H72', 3.5, true);
    q.hold = 0;
    q.face = null;
    q.lo = GRAVE;
    q.sd = q.sh = GRAVE;
    q.stop = GATE + 1.2;
    q.lead = 0.35;
    q.lat = -0.55;
    q.max = 2.6;
    q.steps = 'in';
    q.trail = false;
    D.pace = 0.66;
    {
      for (const w of [house.gateW, early]) {
        const i = walls.indexOf(w);
        if (i >= 0) walls.splice(i, 1);
      }
    }

    /* along the windows, and he walks with them */
    let t = 0,
      stood = 0;
    yield* go(() => {
      const d = toU(D);
      if (q.graveOn && q.sd > GRAVE + 4) q.graveOn = 0;
      // back to the house? The house does not want them now
      if (!q.slam && d.z > 5.25 && d.z < 6.3 && d.x > 2.6 && q.sd < GATE - 3) slamDoor();
      // the last light: the front door, and somebody in it
      if (q.him === 'in' && q.wx > 3.2 && !q.frz && q.sd > GATE - 2.5 && eyes({ x: 4.75, z: 4.4 }) > 0.9) {
        q.him = 'door';
        q.steps = '';
        S('heavy', 0, 0.6);
        if (!q.slam) {
          putMan({ x: 4.8, z: 4.35 }, 0);
          man.pose = { L: [-0.05, 0.14, -0.1], R: [-0.05, 0.14, -0.1] };
          for (let i = 0; i < 20; i++) man.animate(0.05, h.T);
          h.show(1, 1);
        }
      }
      if (q.him === 'door') {
        const e = eyes({ x: 4.8, z: 4.4 });
        hallL.x = d.x; // of all lights this one throws the shadows
        hallL.z = d.z;
        if (e < 0.55) stood += h.dt;
        man.pose = { L: [-0.05, 0.14, -0.1], R: [-1.5 * smooth(GATE - 1.6, GATE - 0.1, q.sd), 0.1, -0.15] };
        if (stood > 0.05 && !q.sawDoor) {
          q.sawDoor = 1;
          q.looks++;
          S('presence', 0.5, 0);
        }
        if (stood > 1.5 || q.sd > GATE + 0.5) {
          q.him = 'none';
          hallL.set(0);
          wins.forEach(off);
          S('clack');
          S('puff');
          gone(1);
        }
      }
      return q.sd > GATE + 0.6;
    }, 'Walk with Hana. Do not look back.');

    /* through the gate. A little later somebody else comes through it */
    S('bigbell', 0.16);
    hallL.set(0);
    wins.forEach(off);
    X.wind(0.12);
    after(3.4, () => {
      S('bigbell', 0.22);
      q.him = 'path';
      q.steps = 'behind';
      q.unseen = 0;
    });
    gone(1);
    q.him = '';
    q.stop = BEND;
    q.trail = false;
    st.still = 0.55;
    const back = [L4.bx - 2.4, L4.bx + 2.4, L4.bz - 0.4, L4.bz - 0.2];
    q.wall = back;
    if (!threads) place.root.add((threads = tie(gateThreads(L4.bx, L4.bz - 0.3), () => walls.includes(q?.wall))));
    yield* go(() => {
      if (inRite() && D.z < L4.bz - 1.6 && !walls.includes(back)) walls.push(back);
      return inRite() && q.sh >= BEND - 0.02 && q.hv < 0.1 && far(D, H2) < 1.6;
    }, 'Walk with Hana. Do not look back.');

    /* she stops to listen. The other one stops too late */
    q.hold = 1;
    st.still = 0.8;
    yield* wait(1.5, '');
    q.by = 1;
    yield* wait(0.7, '');
    H2.opt = { kneel: 1, down: 0.1 };
    yield* wait(0.5, '');
    want[1] = far(D, H2) < 0.95 ? 1 : 0;
    yield* wait(1.5, '');
    if (q.steps && !q.frz) {
      his(); // one more. Close
      q.gap = min(q.gap, 3.4);
    }
    yield* wait(1.5, '');
    // the wind takes the flame, and she needs both hands for it
    S('gust', 0.3, 1.2);
    X.wind(0.4);
    for (t = 0; t < 1; t += h.dt * 1.2) {
      q.wind = t;
      yield* one('');
    }
    const never = !q.pathLooks && q.unseen > 2 && far(D, H2) < 1.3 && D.v < 0.3;
    if (never) q.cold = { k: 0 };
    q.shield = 1;
    want[1] = 1;
    H2.opt = { kneel: 1, down: 0.35, shake: 1 };
    let looked = q.pathLooks;
    for (t = 0; t < 3.6; t += h.dt) {
      q.wind = 1 - smooth(1.6, 3.2, t) * 0.9;
      q.fl = 1 - 0.55 * smooth(0, 0.6, t) + 0.55 * smooth(1.8, 3.2, t);
      if (q.cold) {
        if (t > 1.3 && !q.whine) {
          q.whine = 1;
          S('whine');
          S('breath', 0, 1.1);
        }
        // whoever turns round now has him right there
        if (q.pathLooks > looked || D.v > 0.4) q.cold.out = 1;
        q.gap = 2.7;
        GAPS[0] = 2.7;
      } else if (t > 1 && !q.whine) {
        q.whine = 1;
        S('breath', 0, 0.8);
      }
      yield* one('');
    }
    if (q.cold) q.cold.out = 1;
    q.shield = 0;
    want[1] = 0;
    q.wind = 0.1;
    q.fl = 1;
    X.wind(0.15);
    H2.opt = {};
    q.hold = q.by = 0;
    q.stop = OPEN;
    q.lead = 0.5;
    q.max = 2.6;

    /* out of the bamboo. People are standing in the fog */
    let five = 0;
    yield* go(() => {
      if (!five && q.sd > OPEN - 6.5) {
        five = 1;
        if (q.him === 'path') gone(1);
        q.him = 'stones';
        q.steps = '';
        st.scent = null;
        fifth();
        q.thinTo = 0.5;
        q.moon = 0.75;
      }
      return q.sh >= OPEN - 0.02 && q.hv < 0.1 && far(D, H2) < 2.2;
    }, 'Walk with Hana.');
    q.hold = 1;
    X.say('Hana', 'H74', 5.2, true);
    H2.opt = { shake: 1 };
    st.still = 0.7;
    yield* wait(3.6, '');
    // somebody lights the lanterns for them. Four are stone, and there are only four
    for (const [i, l] of [2, 3, 4, 0, 1].map((n) => place.lanterns[n]).entries()) {
      S('clack', 0.2 * (i % 3) - 0.2);
      S('puff');
      if (i === 1) h.show(0, 1);
      for (t = 0; t < 1; t += h.dt * 3) {
        l.on = (i > 2 ? 0.4 : 1) * t * (0.6 + 0.4 * sin(h.T * 51));
        yield* one('');
      }
      l.on = i > 2 ? 0.4 : 1;
    }
    q.moon = 1;
    q.thinTo = 1;
    H2.opt = {};
    yield* wait(1.6, '');
    finish();
    yield* next(true);
  }
  // one frame of everything, from inside a loop of a scene
  function* one(text) {
    goalT(text);
    tick(h.dt, h.T);
    aimBot(min(q.stop, q.sd + 1), true);
    st.target = null;
    yield;
  }
  const near = (x, z, r) => far(toU(D), { x, z }) < r;
  function slamDoor() {
    q.slam = 1;
    if (q.him === 'door') {
      q.him = 'none';
      gone(1);
    }
    hallL.set(0);
    A().openGate(false, 0);
    S('slam');
    X.shake(0.7);
  }
  // he waits between the stones, and he is as still as they are
  function fifth() {
    const x = place.center.x + 2.9, // between the woman and the dog
      z = -1;
    man.place(x, z, atan2(D.x - x, D.z - z));
    man.pose = { L: [-0.05, 0.1, -0.1], R: [-0.05, 0.1, -0.1] };
    for (let i = 0; i < 20; i++) man.animate(0.05, h.T);
    h.show(1, 1);
  }
  function finish() {
    h.show(0, 1);
    X.join();
    lampsOut();
    clean();
    on = false;
    lamp.keep = true;
    after17 = 1;
    want[0] = 1;
    H2.opt = {};
    st.wd = null;
    st.target = null;
  }
  // everything of the clearing as it was
  function calm() {
    cull(0, true);
    after17 = veilK = 0;
    veil(0, 0);
    st.thin = 1;
    if (moonC) moonlight(1);
    place.lanterns.forEach((l) => (l.on = 1));
  }
  function clean() {
    wins.forEach((w) => ((w.on = w.k = 0), (w.o.visible = false)));
    for (const w of [q?.wall, early]) {
      const i = walls.indexOf(w);
      if (i >= 0) walls.splice(i, 1);
    }
    grave.g.visible = sleeve.visible = cold.visible = aura.visible = false;
    aura.k = aura.material.opacity = 0;
    D.pace = 1;
    st.scent = st.gaze = null;
    st.still = 0;
    GAPS[0] = 7.2;
  }
  return {
    run,
    things,
    get q() {
      return q;
    },
    T: { sleeve, cold, lamp, hallL, wins, lit, aura },
    reset() {
      if (st.wd?.s === 'walkout') st.wd = null;
      if (q) {
        clean();
        calm();
        lampsOut();
      }
      on = things.visible = false;
      q = null;
      want[0] = want[1] = wt[0] = wt[1] = 0;
      lamp.g.visible = lamp.keep = lamp.set = false;
      D.pace = 1;
    },
    // the fire from Yuki's grave goes on burning: in her hand between the stones, on the ground while she prays
    update(dt) {
      if (after17 && !on) {
        veil(dt, 0);
        st.thin = min(1, (st.thin || 1) + dt * 0.12);
        if (moonK < 1) moonlight(min(1, moonK + dt * 0.2));
        const [a, b] = place.lanterns,
          v = clamp((hypot(D.x - 1409.55, D.z - 9.95) - 3) / 4, 0.4, 1);
        a.on = b.on = max(a.on, v);
        if (st.thin >= 1 && moonK >= 1 && v >= 1) calm();
      }
      if (on || !lamp.keep) return;
      const pray = st.checkpoint === 17 && H2.root.visible;
      lamp.g.visible = pray;
      if (!pray) {
        want[0] = wt[0] = 0;
        return;
      }
      const kn = H2.opt.kneel;
      want[0] = kn ? 0 : 1;
      if (kn && !lamp.set) {
        lamp.set = true;
        lamp.g.position.set(...side(0.5, 0, 0.012));
      } else if (!kn) lamp.set = false;
      hold(dt, h.T);
      flick(lamp, h.T, 1);
      if (!kn && st.wd?.s === 'ritewalk')
        X.headlight(
          lamp.g.position.x + sin(H2.a) * 0.12,
          lamp.g.position.y + 0.2,
          lamp.g.position.z + cos(H2.a) * 0.12,
          1.5 * (0.92 + 0.08 * sin(h.T * 11)),
          0xff9a48,
        );
    },
  };
}
