// The two mornings. The false one (16) is wrong in small ways: the clock on the wall runs backwards and its pendulum hangs
// where it cannot hang, flies stand still in the air, the tea steams downwards, the food smells of nothing, and she throws
// no shadow in the sun from the window (Shiro does). In the true evening (20) the same things are right again.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clockCase, thali, NUM } from './relics.js';
import { Bench, mats } from './containers.js';
import { pot } from './home.js';
const { sin, cos, PI, min, max, hypot, random } = Math;

export function makeWrong(h) {
  const { X, D, H2, snd } = h,
    g = new THREE.Group(),
    add = (o, x, y, z, p = g) => (o.position.set(x, y, z), p.add(o), o);
  g.visible = false;
  h.house.root.add(g);
  const u = { T: { value: 0 }, dir: { value: 1 }, dog: { value: new THREE.Vector3() }, sun: { value: 0 } },
    glow = (geo, fs) => {
      const o = new THREE.Mesh(
        geo,
        new THREE.ShaderMaterial({
          uniforms: u,
          transparent: true,
          depthWrite: false,
          side: 2,
          blending: THREE.AdditiveBlending,
          vertexShader:
            'varying vec2 u;varying vec3 w;void main(){u=uv;vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
          fragmentShader: 'varying vec2 u;varying vec3 w;uniform float T,dir,sun;uniform vec3 dog;' + fs,
        }),
      );
      o.layers.set(1);
      o.renderOrder = 5;
      return o;
    };

  /* ---------- the wall clock ---------- */
  const clock = new THREE.Group(),
    c = document.createElement('canvas'),
    q = c.getContext('2d');
  c.width = 256;
  c.height = 420;
  q.fillStyle = '#1c110a';
  q.fillRect(0, 0, 256, 420);
  q.fillStyle = '#d8caa2';
  q.strokeStyle = '#7b5a2a';
  q.lineWidth = 8;
  q.beginPath();
  q.arc(128, 128, 112, 0, 7);
  q.fill();
  q.stroke();
  q.fillStyle = '#20150e';
  q.font = '700 29px "Noto Sans Devanagari", "Nirmala UI", Mangal, serif';
  q.textAlign = 'center';
  q.textBaseline = 'middle';
  for (let n = 1; n < 13; n++) q.fillText(NUM[n], 128 + sin((n * PI) / 6) * 88, 128 - cos((n * PI) / 6) * 88);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  clock.add(clockCase());
  add(
    new THREE.Mesh(
      new THREE.PlaneGeometry(0.3, 0.49),
      new THREE.MeshStandardMaterial({ map, roughness: 0.5 }),
    ),
    0,
    0.285,
    0.082,
    clock,
  );
  const hand = (l, w, z) =>
      add(
        new THREE.Mesh(new THREE.BoxGeometry(w, l, 0.002).translate(0, l * 0.4, 0), mats.dark),
        0,
        0.381,
        z,
        clock,
      ),
    hours = hand(0.07, 0.011, 0.086),
    minutes = hand(0.105, 0.007, 0.089),
    bob = new THREE.Group();
  bob.add(
    new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.13, 0.002).translate(0, -0.065, 0), mats.brass),
    new THREE.Mesh(
      new THREE.CylinderGeometry(0.024, 0.024, 0.006, 24).rotateX(PI / 2).translate(0, -0.14, 0),
      mats.brass,
    ),
  );
  add(bob, 0, 0.235, 0.09, clock);
  add(clock, -5.87, 1.1, -3.72);
  clock.rotation.y = PI / 2;

  /* ---------- what stands on the floor: two rotis, a glass of tea ---------- */
  const food = new THREE.Group(),
    b = new Bench();
  food.add(thali().g);
  pot(b, 'glass', mats.bare, 0.06, 0, -0.22);
  food.add(b.done());
  const v = new THREE.PlaneGeometry(0.09, 0.3);
  add(
    glow(
      mergeGeometries([v, v.clone().rotateY(PI / 2)]),
      'void main(){float y=u.y-T*.22*dir,x=(u.x-.5)*2.+sin(y*9.)*.28*u.y+sin(y*21.+1.)*.12*u.y;float a=smoothstep(.55,.0,abs(x))*(.5+.5*sin(y*13.+sin(y*5.)*2.))*smoothstep(1.,.35,u.y)*smoothstep(0.,.1,u.y);gl_FragColor=vec4(vec3(.8,.86,.95)*a*.17,1.);}',
    ),
    0.06,
    0.26,
    -0.22,
    food,
  );
  g.add(food);

  /* ---------- flies that hang in the air ---------- */
  const N = 11,
    ball = (r, x, y, z, a, e, d) => new THREE.SphereGeometry(r, 8, 6).scale(a, e, d).translate(x, y, z),
    flies = new THREE.InstancedMesh(
      mergeGeometries([
        ball(0.005, 0, 0, -0.005, 0.8, 0.75, 1.5),
        ball(0.0034, 0, 0.0005, 0.005, 1, 1, 1),
        ball(0.007, 0.007, 0.003, -0.005, 1, 0.06, 0.45),
        ball(0.007, -0.007, 0.003, -0.005, 1, 0.06, 0.45),
      ]),
      mats.dark,
      N,
    ),
    F = Array.from({ length: N }, (_, i) => ({
      x: sin(i * 2.4) * (0.08 + i * 0.022),
      z: cos(i * 2.4) * (0.08 + i * 0.022),
      y0: 0.13 + ((i * 7) % N) * 0.034,
      a: i * 1.9,
    })),
    m = new THREE.Object3D();
  flies.frustumCulled = false;
  food.add(flies);
  let dead = 0;
  const hang = () =>
    F.forEach((f, i) => {
      m.position.set(f.x, f.y, f.z);
      m.rotation.set(0, f.a, f.y < 0.02 ? PI : 0.15 * sin(i * 3));
      m.updateMatrix();
      flies.setMatrixAt(i, m.matrix);
      flies.instanceMatrix.needsUpdate = true;
    });

  /* ---------- the sun from the west window, with its bars, on the floor ---------- */
  const sun = glow(
    new THREE.PlaneGeometry(3.2, 2.8).rotateX(-PI / 2),
    // back along the ray to the window; and does the ray pass through the dog?
    `void main(){ float h=(w.x+6.)/1.9; vec2 p=vec2(w.z-.3*h+2.5,h); vec2 e=smoothstep(vec2(.80,.47),vec2(.70,.39),abs(p-vec2(0.,1.255)));
      float bar=smoothstep(.012,.03,abs(fract(p.x/.2+.5)-.5)*.2)*(.35+.65*smoothstep(.015,.035,abs(p.y-1.31)));
      float s=0.; vec2 f=vec2(sin(dog.z),cos(dog.z)); for(int i=1;i<8;i++){ float t=float(i)*.085; vec2 d=w.xz-vec2(1.9,.3)*t-dog.xy; float l=dot(d,f); float k=t<.2?.05:.0;
        s=max(s,smoothstep(.17,.07,length(d-f*clamp(l,-.2,t>.38?.3:.2))+k+(t>.38?.05*step(l,.12)*9.:0.))); }
      gl_FragColor=vec4(vec3(1.,.74,.45)*e.x*e.y*bar*(1.-s)*sun*(.8+.2*sin(w.x*31.)*sin(w.z*27.)),1.); }`,
  );
  add(sun, -3.7, 0.012, -2.1);

  /* ---------- a moth that cannot leave the lamp alone ---------- */
  const moth = new THREE.Group(),
    wingM = new THREE.MeshStandardMaterial({ color: 0xb59a72, roughness: 1, side: 2 }),
    wing = [-1, 1].map((s) => {
      const o = new THREE.Mesh(
        new THREE.CircleGeometry(0.017, 9, 0, PI).rotateX(-PI / 2).rotateY((-s * PI) / 2),
        wingM,
      );
      moth.add(o);
      return o;
    });
  g.add(moth);

  let mode = 0,
    from = 0,
    tick = 0,
    shades = [];
  const api = {
    // minutes since midnight
    set(v) {
      hours.rotation.z = (-v / 720) * PI * 2;
      minutes.rotation.z = (-v / 60) * PI * 2;
    },
    swing: 0, // 1: the pendulum goes; 0: it hangs still, to one side
    ticks: 0, // how loud
    /* the false morning: from 5:58 back to 4:21, faster and faster */
    false() {
      api.show(1);
      api.swing = 0;
      api.ticks = 0.1;
      food.position.set(-3.4, 0, -1.4);
      u.dir.value = -1;
      u.sun.value = 0.34;
      dead = 0;
      F.forEach((f) => Object.assign(f, { y: f.y0, v: 0 }));
      hang();
      H2.root.traverse((o) => o.castShadow && (shades.push(o), (o.castShadow = false)));
      return api.back(0);
    },
    back(k) {
      const v = 358 - 97 * min(1, max(0, k)),
        w = Math.round(v);
      api.set(v);
      return `${(w / 60) | 0}:${String(w % 60).padStart(2, '0')} am`;
    },
    // all of them at once
    drop() {
      if (dead) return;
      dead = 1;
      snd.at('drip', { ...api.at, gain: 0.25, r: 1.9 });
    },
    get at() {
      return { x: food.position.x, z: food.position.z };
    },
    /* the true evening */
    true() {
      api.show(2);
      api.swing = 1;
      api.ticks = 0.07;
      food.position.set(-2.72, 0, -2.62);
      u.dir.value = 1;
      u.sun.value = 0;
      api.set(9 * 60 + 40);
    },
    show(k) {
      mode = k;
      from = h.T;
      g.visible = k > 0;
      flies.visible = sun.visible = k === 1;
      moth.visible = food.visible = k === 2;
      if (k === 1) food.visible = true;
      if (k !== 1) shades.splice(0).forEach((o) => (o.castShadow = true));
    },
    moth: null, // {x, y, z, k}: the flame it goes round
    update(dt) {
      if (!mode) return;
      const t = h.T - from;
      u.T.value = t;
      u.dog.value.set(D.x, D.z, D.a);
      bob.rotation.z = api.swing ? 0.2 * sin(t * PI) : 0.2;
      if (((t - 0.5) | 0) !== tick) {
        tick = (t - 0.5) | 0;
        if (api.ticks)
          snd.at('latch', {
            x: clock.position.x,
            z: clock.position.z,
            gain: api.ticks,
            r: tick % 2 ? 2 : 1.8,
          });
      }
      if (dead === 1) {
        let on = 0;
        for (const f of F) {
          const low = hypot(f.x, f.z) < 0.13 ? 0.028 : 0.006;
          if (f.y <= low) continue;
          on = 1;
          f.v += 5 * dt;
          f.y = max(low, f.y - f.v * dt);
        }
        hang();
        if (!on) dead = 2;
      }
      const L = api.moth;
      moth.visible = mode === 2 && !!L;
      if (L) {
        const a = t * 3.1 + sin(t * 1.7) * 1.4,
          r = 0.1 + 0.05 * sin(t * 2.3) + 0.03 * sin(t * 7.1) + (1 - L.k) * 0.2;
        moth.position.set(L.x + sin(a) * r, L.y + 0.05 * sin(t * 3.7) + 0.03 * sin(t * 9), L.z + cos(a) * r);
        moth.rotation.set(0.5 * sin(t * 5), a + PI / 2, 0.4 * sin(t * 4.1));
        wing.forEach((o, i) => (o.rotation.z = (i ? -1 : 1) * (0.2 + 0.9 * sin(t * 47))));
      }
    },
    reset() {
      if (mode) api.show(0);
      api.moth = null;
    },
  };
  return api;
}
