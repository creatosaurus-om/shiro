// Shiro's small life: what he does when nobody moves him, his breath, mud and paw prints, and how his body tells that Genzo is near.
// Only pictures: nothing here moves D or holds a key back. body() bends him before his legs are solved, limbs() afterwards.
import * as THREE from 'three';
import { pU } from './gfx.js';
import { clamp, mix, smooth } from './sdf.js';
const { sin, cos, min, max, exp, hypot, atan2, PI, random } = Math;
const SIT = { h: [-0.12, 0.16], he: [1.25, 0], hk: [-1.95, 0], hp: [0.12, 0] },
  LONG = { lick: 0.9, yawn: 2.6, scratch: 2.8, shake: 1.15, nose: 1.9 };
export function makeDogLife({ X, st, D, dog, scene, snd, pawT, people }) {
  const v = new THREE.Vector3(),
    q = new THREE.Vector3();
  /* breath and drops: one cloud of points */
  const N = 44,
    pt = [...Array(N)].map(() => ({ t: 9, d: 1, p: [0, -9, 0], v: [0, 0, 0] })),
    g = new THREE.BufferGeometry(),
    P = new THREE.BufferAttribute(new Float32Array(N * 3), 3),
    S = new THREE.BufferAttribute(new Float32Array(N * 3), 3); // size, alpha, seed (0: a drop)
  g.setAttribute('position', P);
  g.setAttribute('s', S);
  const cloud = new THREE.Points(
    g,
    new THREE.ShaderMaterial({
      uniforms: pU,
      transparent: true,
      depthWrite: false,
      // breath is a torn, thin streak that goes out near the lens; a drop is a soft dot
      vertexShader:
        'attribute vec3 s;uniform float uPx;varying float a,k;void main(){k=s.z;vec4 v=viewMatrix*vec4(position,1.);a=s.y*(k>0.?smoothstep(.3,1.3,-v.z):1.);gl_Position=projectionMatrix*v;gl_PointSize=clamp(s.x*uPx/-v.z,0.,k>0.?120.:180.);if(a<.003)gl_Position=vec4(9.);}',
      fragmentShader: `varying float a,k;float h(vec2 p){return fract(sin(dot(p,vec2(12.9,78.2)))*4375.85);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f*=f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
void main(){vec2 c=gl_PointCoord-.5;float m=smoothstep(.5,.05,length(c));
if(k>0.)m=smoothstep(.5,0.,length(c*vec2(1.,1.7)))*smoothstep(.22,.78,n(c*vec2(5.,11.)+k)*.7+n(c*14.+k)*.3);
gl_FragColor=vec4(.36,.42,.5,a*m);}`,
    }),
  );
  cloud.frustumCulled = false;
  cloud.layers.set(1);
  /* the prints: they only darken what they lie on */
  const M = 56,
    mark = new THREE.MeshBasicMaterial({
      alphaMap: pawT,
      fog: false,
      transparent: true,
      depthWrite: false,
      blending: THREE.MultiplyBlending,
      polygonOffset: true,
      polygonOffsetFactor: -4,
    });
  mark.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader
      .replace('#include <color_fragment>', '')
      .replace(
        '#include <alphamap_fragment>',
        'diffuseColor.rgb=mix(vec3(1.),vColor,texture2D(alphaMap,vAlphaMapUv).g);',
      );
  };
  const prints = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.062, 0.066).rotateX(-PI / 2), mark, M),
    left = Array(M).fill(0),
    force = Array(M).fill(0),
    O = new THREE.Object3D(),
    col = new THREE.Color(1, 1, 1);
  O.scale.setScalar(0);
  O.updateMatrix();
  for (let i = 0; i < M; i++) (prints.setMatrixAt(i, O.matrix), prints.setColorAt(i, col));
  O.scale.setScalar(1);
  prints.frustumCulled = false;
  prints.renderOrder = 2;
  scene.add(cloud, prints);
  // his mouth, open: only seen when he yawns
  const maw = new THREE.Mesh(
    new THREE.SphereGeometry(1, 14, 10),
    new THREE.MeshStandardMaterial({ color: 0x35070b, roughness: 0.35 }),
  );
  maw.visible = false;
  dog.head.add(maw);

  let still = 0,
    sit = 0,
    low = 0,
    damp = 0,
    mud = 0,
    ink = 0,
    act = '',
    t = 0,
    next = 5,
    lookT = 2,
    want = 0,
    turn = 0,
    breathe = 1,
    ni = 0,
    pi = 0,
    where = '',
    age = 0,
    k = 0, // how much of what he is doing is seen
    T = 0;
  const nx = [0, 0], // what was added to neck and head: they are smoothed from their last value (real.js)
    was = [true, true, true, true];
  const puff = (p, vel, size, a, d, w, t = 0) =>
    Object.assign(pt[(ni = (ni + 1) % N)], { p, v: vel, size, a, d, w, t, e: w ? 0 : 1 + random() * 40 });
  const nearest = () => {
    let b = 9;
    for (const h of people())
      if (h?.root.visible) b = min(b, hypot(h.root.position.x - D.x, h.root.position.z - D.z));
    return b;
  };
  const L = {
    get wet() {
      return max(D.wet || 0, damp);
    },
    // the world was changed or he was put somewhere else
    state: () => ({ still, sit, act, damp, mud, low, ink }),
    // for pictures
    play: (n) => ((still = 13), (act = n), (t = 0)),
    // fear as main.js has it; o: { play, rain, dark, see }
    body(dt, fear, o) {
      T += dt;
      const w = X.worldName(),
        garden = w === 'house' && D.z > 4.9,
        soft = garden || w === 'woods' || w === 'rite',
        out = soft || w === 'street',
        free = o.play && !st.cine && !st.hid && !D.lie && !D.lift && !D.pose && !D.dead,
        v0 = dog.gait.v;
      if (w !== where) {
        where = w;
        for (let i = 0; i < M; i++) left[i] = min(left[i], 0.01);
      }
      // wet and dirty: rain, dew, earth
      const wetTo = garden ? 0.6 * o.rain : w === 'woods' || w === 'rite' ? 0.24 : 0;
      damp += (wetTo - damp) * (1 - exp(-dt / (wetTo > damp ? 14 : 70)));
      mud = clamp(mud + dt * (soft ? 0.07 : w === 'street' ? 0.02 : -0.006) * min(1.5, v0));
      if (w === 'street') mud = min(mud, 0.3);
      dog.U.uMud.value = max(mud, (D.wet || 0) * 0.8);
      dog.U.uShine.value = D.dead || D.sleep ? 0 : max(o.see, 0.16 * o.dark);

      // is he near? Hair, belly and legs know it before the player does
      const m = st.man;
      let f = fear;
      if (free && m?.root.visible) {
        f = max(f, smooth(7.5, 2, hypot(m.root.position.x - D.x, m.root.position.z - D.z)));
        dog.U.uHack.value = max(dog.U.uHack.value, f * 0.9);
        dog.U.uFlat.value = max(dog.U.uFlat.value, f * 0.7);
      }
      low = mix(low, free ? smooth(0.3, 0.85, f) * (1 - 0.65 * dog.gait.run) : 0, 1 - exp(-dt * 6));
      const b = dog.body,
        { neck, head, tongue, tail } = dog,
        R = dog.rig.N,
        shiver = smooth(0.25, 0.9, f) * (0.5 + 0.5 * sin(T * 1.9) ** 2) * (free ? 1 : 0.5);
      b.position.y -= 0.05 * low;
      R.rump.rotation.z += shiver * sin(T * 71) * 0.022;
      R.loin.rotation.y += shiver * sin(T * 63) * 0.012;

      // nobody moves him
      const calm = free && v0 < 0.09 && D.v < 0.2 && f < 0.12 && D.bark < 0.1 && D.smell < 0.3 && !o.busy;
      still = calm ? still + dt : 0;
      if (!calm) {
        act = '';
        next = 4 + random() * 3;
      }
      const e = 1 - exp(-dt * (calm ? 5 : 18));
      sit = mix(
        sit,
        still > 12 && act !== 'shake' && Math.abs(D.slope) < 0.05 ? 1 : 0,
        calm ? 1 - exp(-dt * 3.2) : e,
      );
      if (sit < 0.002) sit = 0;
      if (calm) {
        if ((lookT -= dt) < 0) {
          lookT = 1.4 + random() * 3.2;
          want = random() < 0.3 ? 0 : (random() - 0.5) * 2.1;
        }
        if (!act && still > 2.5 && (next -= dt) < 0) {
          const r = random();
          act =
            L.wet > 0.17 && out && age > 45
              ? 'shake'
              : r < 0.55 && nearest() < 2.6
                ? 'yawn'
                : sit > 0.95 && r < 0.75
                  ? 'scratch'
                  : r < 0.5 || sit > 0.5
                    ? 'lick'
                    : 'nose';
          t = 0;
        }
      }
      age += dt;
      if (act && (t += dt) > LONG[act]) {
        act = '';
        next = 4 + random() * 6;
      }
      k = act ? smooth(0, 0.22, t) * smooth(LONG[act], LONG[act] - 0.3, t) : k * (1 - e);
      const is = (n) => (act === n ? k : 0),
        yawn = is('yawn'),
        scr = is('scratch'),
        shake = is('shake'),
        nose = is('nose'),
        u = t / (LONG[act] || 1);
      turn = mix(turn, calm && still > 1.5 && !act ? want : 0, 1 - exp(-dt * (calm ? 4.5 : 16)));
      neck.rotation.y += turn * 0.42;
      head.rotation.y += turn * 0.4;
      head.rotation.z += turn * 0.1;

      // sitting: his chest comes up over the forepaws, the rump goes to the floor
      b.rotation.x -= 0.58 * sit;
      b.position.z += 0.2 * sit;
      b.position.y -= 0.098 * sit;
      let ax = 0.2 * sit + 0.1 * low,
        ah = 0.3 * sit - 0.12 * low,
        az = 0;
      tongue.position.z = 0.1365;
      if (yawn) {
        const y = yawn * smooth(0, 0.35, u) * smooth(1, 0.7, u);
        ax += 0.12 * y;
        ah -= 0.55 * y;
        dog.U.uWink.value = max(dog.U.uWink.value, y);
        dog.U.uFlat.value = max(dog.U.uFlat.value, y * 0.8);
        maw.visible = y > 0.1;
        maw.position.set(0, -0.022 - 0.011 * y, 0.112);
        maw.scale.set(0.015, 0.016 * y, 0.026);
        tongue.visible = true;
        tongue.scale.set(1, 0.75 * y, 1);
        tongue.rotation.x = -0.6 - 0.4 * y;
      } else maw.visible = false;
      if (is('lick')) {
        // twice over his nose
        const y = max(0, sin(u * PI * 4 - 0.4));
        tongue.visible = y > 0.05;
        tongue.scale.set(1, 0.3 + 0.55 * y, 1);
        tongue.rotation.x = -1.2 - 1.35 * y;
        tongue.position.z = 0.158;
        ah -= 0.06 * y;
      }
      if (nose) {
        ax += nose * 0.62;
        ah += nose * (0.2 + 0.05 * sin(t * 17));
        neck.rotation.y += nose * 0.35 * sin(t * 2.6);
      }
      if (scr) {
        az = 0.3 * scr;
        head.rotation.z += scr * (0.32 + 0.05 * sin(t * 50));
        neck.rotation.y += 0.3 * scr;
        dog.U.uWink.value = max(dog.U.uWink.value, 0.75 * scr);
        R.loin.rotation.z += 0.1 * scr;
      }
      if (shake) {
        // it begins at his nose and runs down to the tail
        const on = (d) => smooth(d, d + 0.16, u) * smooth(1, 0.8, u - d),
          s = (d) => sin(t * 36 - d * 9) * on(d);
        head.rotation.z += s(0) * 0.42;
        az = s(0.03) * 0.3;
        R.chest.rotation.z += s(0.1) * 0.24;
        R.rump.rotation.z += s(0.22) * 0.26;
        tail.rotation.y += s(0.3) * 0.7;
        dog.U.uWink.value = max(dog.U.uWink.value, shake);
        dog.U.uEar.value.set(s(0) * 0.9, s(0.05) * 0.9);
        ah += 0.1 * shake;
        ax += 0.18 * shake;
        for (let i = 0; i < 2; i++)
          if (random() < dt * 34 * L.wet + dt * 8) {
            const a = random() * PI * 2,
              z = random() * 0.5 - 0.2,
              c = 0.09;
            puff(
              [D.x + sin(D.a) * z + cos(a) * c, D.y + 0.3 + random() * 0.18, D.z + cos(D.a) * z + sin(a) * c],
              [cos(a) * 1.3, 0.5 + random() * 0.9, sin(a) * 1.3],
              0.013,
              0.7,
              0.6,
              1,
            );
          }
        if (t - dt <= 0.12 && t > 0.12) snd.bell();
        if (u > 0.8) ((age = 0), (damp *= exp(-dt * 3)));
      }
      if (scr && random() < dt * 2) snd.bell();
      const keep = D.pose || D.lie ? 0 : 0.8;
      neck.rotation.x += ax - keep * nx[0];
      head.rotation.x += ah - keep * nx[1];
      if (!D.pose) neck.rotation.z = az;
      nx[0] = ax;
      nx[1] = ah;

      // breath in the cold; indoors only the dead bring that cold
      const cold = out ? 0.75 : smooth(0.2, 0.7, f);
      if (!D.dead && dt > 0 && (breathe -= dt * (v0 > 2.7 || f > 0.5 ? 2.4 : 1)) < 0) {
        breathe = 2.1 + random() * 0.4;
        if (cold > 0.05 && dog.root.visible) {
          head.updateWorldMatrix(true, false);
          head.localToWorld(v.set(0, -0.03, 0.16));
          head
            .localToWorld(q.set(0, -0.09, 0.5))
            .sub(v)
            .normalize();
          // a few thin wisps out of the nose, one after another, gone in well under a second
          for (let i = 0; i < 7; i++) {
            const s = 0.25 + random() * 0.3 + v0 * 0.5,
              r = () => (random() - 0.5) * 0.14;
            puff(
              v.toArray(),
              [q.x * s + r(), q.y * s + 0.03 + r() * 0.5, q.z * s + r()],
              0.05 + random() * 0.025,
              0.6 * cold,
              0.42 + random() * 0.18,
              0,
              -i * 0.025,
            );
          }
        }
      }
      pt.forEach((p, i) => {
        p.t += dt;
        const l = clamp(p.t / p.d);
        if (l < 1 && p.t > 0) {
          const drag = p.w ? 1 : exp(-dt * 3);
          for (let j = 0; j < 3; j++) p.p[j] += (p.v[j] *= drag) * dt;
          p.v[1] += dt * (p.w ? -7 : 0.05);
        }
        P.setXYZ(i, ...p.p);
        const a = l < 1 ? p.a * (p.w ? 1 - l : smooth(0, 0.2, l) * (1 - l) ** 1.5) : 0;
        S.setXYZ(i, p.w ? p.size : p.size * (1 + 2.5 * l), a, p.e || 0);
      });
      P.needsUpdate = S.needsUpdate = true;

      // where his paws came down
      if (soft) ink = 1;
      dog.gait.legs.forEach((l, i) => {
        if (l.down && !was[i] && v0 > 0.1 && !D.lift && Math.abs(D.slope) < 0.05) {
          const s = soft ? 0.55 : ink * 0.8;
          if (!soft) ink = max(0, ink - 0.012);
          if (s > 0.06) {
            pi = (pi + 1) % M;
            left[pi] = soft ? 25 : 60;
            force[pi] = s;
            O.position.set(l.x + sin(l.a) * 0.02, l.y + 0.008, l.z + cos(l.a) * 0.02);
            O.rotation.y = l.a + PI;
            O.updateMatrix();
            prints.setMatrixAt(pi, O.matrix);
            prints.instanceMatrix.needsUpdate = true;
          }
        }
        was[i] = l.down;
      });
      for (let i = 0; i < M; i++)
        if (left[i] > 0) {
          left[i] = max(0, left[i] - dt);
          const a = force[i] * min(1, left[i] / 8);
          prints.setColorAt(i, col.setRGB(1 - 0.72 * a, 1 - 0.8 * a, 1 - 0.88 * a));
          prints.instanceColor.needsUpdate = true;
        }
    },
    limbs() {
      if (!sit || D.pose || D.lie) return;
      const R = dog.rig.N,
        fold = smooth(0.3, 0.95, sit), // his hind paws stand until he is almost down
        scr = act === 'scratch' ? k : 0,
        beat = sin(t * 52);
      for (const [s, n] of [
        [1, 'L'],
        [-1, 'R'],
      ])
        for (const j in SIT) {
          const r = R[j + n].rotation;
          let x = SIT[j][0],
            z = SIT[j][1] * s;
          if (scr && s > 0) {
            // the left hind paw goes to his neck
            x = mix(x, { h: -1.75 + 0.1 * beat, he: 0.55, hk: -0.75 + 0.35 * beat, hp: 0.5 }[j], scr);
            if (j === 'h') z = mix(z, 0.42, scr);
          }
          r.set(mix(r.x, x, fold), mix(r.y, 0, fold), mix(r.z, z, fold));
        }
    },
  };
  return L;
}
