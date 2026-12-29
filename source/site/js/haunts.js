// What the long corridor shows of him while Shiro runs: never the same thing twice, and never only a sound.
//   shadow   his shadow runs along the wall beside Shiro, and nobody is there to throw it
//   back     a look over the shoulder: how near he is
//   ceiling  his steps stop. He is up on the pale wall ahead, under the ceiling, and he comes the other way like a spider
//   walls    the lanterns fail, and each time the light comes back he is standing nearer, flat against the wall
import * as THREE from 'three';
import { clamp, mix, smooth } from './sdf.js';
const { sin, PI, max, min, abs, random } = Math;

// his shadow on a wall or on paper. Uniforms: t time, run 1 running 0 standing, near 0..1 a little bigger and softer, k how dark
export function makeShadow() {
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(2.3, 2.3).translate(0, 1.15, 0),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: 2,
      uniforms: { t: { value: 0 }, k: { value: 0 }, run: { value: 1 }, near: { value: 0 } },
      vertexShader:
        'varying vec2 u;void main(){u=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec2 u;uniform float t,k,run,near;
float cap(vec2 p,vec2 a,vec2 b,float r){vec2 q=b-a;return length(p-a-q*clamp(dot(p-a,q)/dot(q,q),0.,1.))-r;}
float el(vec2 p,vec2 c,vec2 r){return (length((p-c)/r)-1.)*min(r.x,r.y);}
float sm(float a,float b,float s){float g=clamp(.5+.5*(b-a)/s,0.,1.);return mix(b,a,g)-s*g*(1.-g);}
void main(){vec2 p=u/(1.+near*.25);p.x-=(p.y-.9)*.2*run;float w=t*8.6,d=el(p,vec2(.03*run,1.68),vec2(.115,.155));
d=sm(d,cap(p,vec2(0.,.98),vec2(0.,1.42),.17),.1);d=sm(d,el(p,vec2(-.06*run,.84),vec2(.24+.04*sin(w*2.)*run,.4)),.09);
for(int i=0;i<2;i++){float s=float(i)*3.14159+w,q=sin(s)*.62*run,g=max(0.,cos(s))*run;vec2 kn=vec2(sin(q)*.44,.92-cos(q)*.44),ft=kn+vec2(sin(q-g*1.25)*.44,-cos(q-g*1.25)*.44);
d=sm(d,cap(p,vec2(0.,.92),kn,.085),.05);d=sm(d,cap(p,kn,ft,.055),.04);
float a=-sin(s)*.6*run;vec2 e=mix(vec2(sin(a)*.33,1.4-cos(a)*.33),vec2(.3,1.5),float(i)*.8*run),f=e+mix(vec2(.05,-.28),vec2(.3*cos(.5+.2*sin(w)),.12),run);
d=sm(d,cap(p,vec2(0.,1.42),e,.055),.05);d=sm(d,cap(p,e,f,.036),.03);
for(int j=0;j<4;j++){float z=float(j)-1.5;d=min(d,cap(p,f,f+mix(vec2(z*.03,-.15),vec2(.15,z*.045),run),.011));}}
float o=.05+.05*near;gl_FragColor=vec4(.0,.0,.003,(1.-smoothstep(-.03,o,d))*.94*k*smoothstep(0.,.05,u.y));}`,
    }),
  );
  m.renderOrder = 3;
  m.visible = false;
  return m;
}
export function makeHaunts(h, A, gh) {
  const { X, st, D, C, man, snd } = h,
    sh = makeShadow(),
    U = sh.material.uniforms;
  h.X.scene.add(sh);
  let L = [],
    ev = null,
    out = {};
  const upright = () => {
    man.root.rotation.order = 'YXZ';
    man.root.rotation.x = man.root.rotation.z = 0;
    man.nod = 0;
    st.manY = 0;
  };
  function stop() {
    ev = null;
    sh.visible = false;
    if (st.lampsOut === 'walls') st.lampsOut = false;
    upright();
  }
  // list: [[share of the way, name], ...]; whatever lies behind the place where he starts again is over
  function start(list, from = 0) {
    stop();
    L = (list || []).filter((q) => q[0] > from + 0.02).map((q) => [...q]);
  }
  const begin = {
    shadow: () => ({ s: random() < 0.5 ? -1 : 1, off: -2.6 }),
    back: (c) => {
      X.glance(0.95, c.narrow ? 0.3 : 1); // between the bamboo there is no room at the side
      snd.breath(0, 2);
      return { len: 0.95 };
    },
    ceiling: () => ({ hx: 12.5, y: 0, fall: 0 }),
    walls: () => ({ i: -1, hx: 9 }),
  };
  const run = {
    // it catches up with him, it stays beside him, it is faster, and then it waits for him
    shadow(e, c) {
      const o =
        e.t < 1.6
          ? mix(-2.6, 0.75, smooth(0, 1.6, e.t))
          : e.t < 3.3
            ? 0.75 + 0.12 * sin(e.t * 3)
            : mix(0.75, 4.6, smooth(3.3, 4.6, e.t));
      if (!e.stop) e.x = D.x + o;
      if (e.t > 4.4 && !e.stop) {
        e.stop = 1;
        snd.heavy(e.s * 0.4, 1.4);
      }
      if (!e.stop && (e.f = (e.f || 0) + h.dt) > 0.37) {
        e.f = 0;
        snd.heavy(e.s * 0.7, 0.8);
      }
      U.run.value = mix(U.run.value, e.stop ? 0 : 1, min(1, h.dt * 9));
      U.near.value = mix(U.near.value, e.stop ? 1 : 0, min(1, h.dt * 5));
      U.t.value += h.dt * (e.stop ? 0 : 1);
      U.k.value = min(1, U.k.value + h.dt * 1.6);
      sh.visible = true;
      sh.position.set(e.x, 0, e.s * 1.185);
      sh.rotation.y = e.s > 0 ? PI : 0;
      sh.scale.x = e.s > 0 ? -1 : 1;
      if (e.stop && D.x > e.x - 0.7 && !e.hit) {
        // it takes one swing at him from inside the wall
        e.hit = 1;
        snd.scrape(e.s * 0.6, 0.8);
        snd.boom();
        X.shake(0.7);
        A.hand?.(e.x + 0.5, e.s);
      }
      if ((e.stop && D.x > e.x + 4) || e.t > 14) {
        sh.visible = false;
        U.k.value = 0;
        return true;
      }
      out.clear = 3;
      if (e.t < 3) out.gap = 4;
    },
    back(e) {
      out.gap = 2.9;
      if (e.t < e.len) {
        // near enough to be all of the picture behind him, lit from below
        out.show = 1.75 + 0.5 * smooth(0, e.len, e.t);
        man.pose = { L: [-1.7, 0.15, -0.3], R: [-0.9, 0.2, -1.2], lean: 0.25 };
        X.headlight(man.x + 0.75, 0.75, man.z + 0.45, 0.62, 0xffc8a0);
      } else {
        X.headlight(0, 0, 0, 0);
        return true;
      }
    },
    ceiling(e, c) {
      out.own = true;
      out.gap = 6;
      out.clear = 8;
      st.foe = null;
      snd.presence(0);
      if (e.t < h.dt * 1.5) {
        // nothing behind him any more. No steps
        X.wind(0);
        man.root.rotation.order = 'YXZ';
        man.pose = {};
        e.still = 0;
        snd.creak(0);
      }
      const v = e.hx > 6.5 && e.t < 1.7 ? 0 : 1; // first he only hangs there
      if (v || c.vx < 1) e.hx -= h.dt * (1.6 + max(0, c.vx) * 0.55);
      e.hx = v ? e.hx : max(e.hx - max(0, c.vx) * h.dt * 0.45, 6.4);
      const q = sin(h.T * 9.5);
      // the wall is his floor
      man.mode = 'crawl';
      man.watch = true;
      man.a = -PI / 2;
      man.x = D.x + e.hx + 0.75;
      // near you he leaves the wall and goes over your head, under the ceiling
      const up = smooth(3, 1, e.hx);
      man.z = mix(-1.17, 0, up);
      man.root.rotation.x = 0;
      man.root.rotation.z = (-PI / 2) * (1 + up);
      st.manY = mix(mix(1.95, 1.4, smooth(6, 1, e.hx)), 2.45, up) + q * 0.02 * v;
      man.pose = {};
      man.gape = smooth(3.5, 1.5, e.hx) * 1.2;
      h.see(1);
      X.headlight(D.x + e.hx - 0.5, 1.25, 0.35, 0.9, 0xdfe6ff);
      if (e.hx < 4.2 && !e.br) {
        // the last metres he does not make a sound
        e.br = 1;
        snd.brace(1.6);
      }
      if (v && !e.br && (e.f = (e.f || 0) + h.dt) > 0.21) {
        e.f = 0;
        snd.scrape((random() - 0.5) * 0.5, 0.35);
        snd.above(0, 0.7);
      }
      C.pitch = mix(C.pitch, 0.02, min(1, h.dt * 2.5));
      if (e.hx < 0.9 && !e.roar) {
        e.roar = 1;
        snd.sting();
        X.shake(1.1);
      }
      if (e.hx < -1.9) {
        // and down he comes, behind
        stop();
        X.headlight(0, 0, 0, 0);
        man.gape = 0;
        man.look = 0;
        man.four = 7; // he does not get up at once
        snd.crash(0, 0.8);
        snd.after(0.4, () => snd.roar(1));
        X.shake(1.2);
        out.set = 3.6;
        out.own = false;
        return true;
      }
    },
    walls(e, c) {
      out.gap = 5;
      out.clear = 6;
      const on = e.t % 0.72,
        n = Math.floor(e.t / 0.72);
      if (!st.lampsOut) st.lampsOut = 'walls';
      if (n !== e.i) {
        e.i = n;
        if (n === 3) snd.brace(1.75); // the last two times only the light makes a sound
        snd.clack();
        if (n < 5) {
          const s = n === 1 ? 1 : -1;
          e.x = D.x + [6.5, 5, 3.9, 3, 2.3][n];
          // every time the light comes back he is nearer, and something else
          gh.place(e.x, n === 4 ? D.z * 0.6 : s * 0.98, n === 4 ? -PI / 2 : s < 0 ? PI + 0.4 : -0.4);
          gh.root.visible = true;
          gh.mode = n === 3 ? 'crawl' : 'still';
          gh.watch = n > 0;
          gh.pose = n === 4 ? { L: [-2.5, 0.2, -0.5], R: [-1.3, 0.25, -0.3], lean: 0.2 } : {};
          if (n === 3) gh.a = -PI / 2;
          for (let i = 0; i < 40; i++) gh.animate(0.1, h.T + i * 0.1);
          if (n < 4) snd.heavy(s * 0.4, 0.8 + n * 0.2);
        }
      }
      const lit = on < 0.4 && (on < 0.05 || on > 0.1);
      X.headlight(e.x - 0.85, 1.5, gh.z * 0.35, lit ? 0.9 : 0.0001, 0xdfe6ff);
      if (!lit) X.headlight(D.x + 0.6, 1.2, D.z, 0.05, 0x8fa8e0);
      if (e.i >= 5 || (e.i === 4 && e.x - D.x < 1.1)) {
        gh.root.visible = false;
        st.lampsOut = false;
        X.headlight(0, 0, 0, 0);
        X.black(0.2);
        snd.sting();
        X.shake(1.2);
        return true;
      }
    },
  };
  // once a frame. gone, need: metres. Returns what the corridor has to know:
  // own = he is busy, do not place him; gap = he may not be nearer; show = he is this near now; set = he is this near from now on; clear = metres without furniture
  function tick(c) {
    out = {};
    if (!ev && L.length && c.gone > c.need * L[0][0]) {
      const [q, n] = L[0];
      if (c.gone > c.need * q + 14) L.shift();
      else if (!c.busy && !(n === 'back' && c.gap > 9)) {
        L.shift();
        ev = { n, t: 0, ...begin[n](c) };
      }
    }
    st.haunt = ev?.n || '';
    if (ev) {
      ev.t += h.dt;
      if (run[ev.n](ev, c)) ev = null;
    }
    return out;
  }
  const shift = (dx) => {
    if (ev?.x !== undefined) ev.x += dx;
    if (sh.visible) sh.position.x += dx;
  };
  return { start, stop, tick, shift, on: () => ev?.n || '' };
}
