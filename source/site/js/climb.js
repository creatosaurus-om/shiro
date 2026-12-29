// He is not held to the floor: under the ceiling, or sideways on a wall. It shows from a dog's height: dust comes down,
// his shadow goes over the boards, the plaster creaks above.
import * as THREE from 'three';
const { sin, cos, abs, max, PI, random, hypot, sign } = Math,
  H = 2.45,
  N = 90;
export function makeClimb(h) {
  const { X, man, snd, D } = h,
    P = new Float32Array(N * 3).fill(-9),
    V = new Float32Array(N),
    geo = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(P, 3)),
    dust = new THREE.Points(
      geo,
      new THREE.PointsMaterial({ color: 0x9d9078, size: 0.025, transparent: true, depthWrite: false }),
    ),
    shade = new THREE.Mesh(
      new THREE.CircleGeometry(0.6, 24).rotateX(-PI / 2),
      new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: 0.6, depthWrite: false }),
    );
  dust.frustumCulled = false;
  shade.visible = false;
  // a black blanket under a black ceiling cannot be seen: up there a little cold light clings to him
  const skin = new Set();
  man.root.traverse((o) => o.material?.emissive && !o.material.emissiveMap && skin.add(o.material));
  const own = [...skin].map((m) => [m, m.emissive.getHex()]),
    glow = (v) => own.forEach(([m, was]) => m.emissive.setHex(v ? 0x28344e : was));
  X.scene.add(dust, shade);
  let to = null, // null: the floor · 'top' · {nx, nz, d}: a wall, its normal and how far off it is
    roll = 0,
    y = 0,
    ox = 0,
    oz = 0,
    at = 0,
    gone = 0,
    n = 0,
    lx = 0,
    lz = 0;
  const mote = (x, yy, z) => {
      const i = (at = (at + 1) % N);
      P.set([x + (random() - 0.5) * 0.8, yy - random() * 0.2, z + (random() - 0.5) * 0.8], i * 3);
      V[i] = 0.1 + random() * 0.5;
    },
    pan = () => max(-1, Math.min(1, (man.x - D.x) * 0.3));
  const c = {
    high: false,
    on(s, now) {
      to = s;
      if (now) c.late(9);
    },
    // down, fast: a thud and everything that was under the ceiling with him
    drop() {
      if (!to) return false;
      to = null;
      for (let i = 0; i < 40; i++) mote(man.x, 1.2, man.z);
      snd.heavy(pan(), 1.5);
      snd.after(0.25, () => snd.roar(0.5));
      X.shake(0.7);
      return true;
    },
    off() {
      to = null;
      roll = y = ox = oz = 0;
      c.high = shade.visible = false;
      glow(0);
      man.root.rotation.z = 0;
    },
    // after the man has been placed for this picture
    late(dt) {
      for (let i = 0; i < N; i++)
        if (P[i * 3 + 1] > 0.01) P[i * 3 + 1] -= (V[i] += dt * 2.2) * Math.min(dt, 0.05);
      geo.attributes.position.needsUpdate = true;
      if (!to && !roll && !y) return;
      let r = 0,
        ty = 0,
        tx = 0,
        tz = 0;
      if (to === 'top') {
        r = roll < 0 ? -PI : PI;
        ty = H;
      } else if (to) {
        r = (-PI / 2) * (sign(to.nx * cos(man.a) - to.nz * sin(man.a)) || 1);
        ty = 1.3;
        tx = -to.nx * to.d;
        tz = -to.nz * to.d;
      }
      const go = (a, b, s) => a + max(-dt * s, Math.min(dt * s, b - a)),
        fast = to ? 1 : 2.6;
      roll = go(roll, r, 4 * fast);
      y = go(y, ty, 3 * fast);
      ox = go(ox, tx, 3 * fast);
      oz = go(oz, tz, 3 * fast);
      if (c.high !== y > 0.7) glow((c.high = y > 0.7));
      const R = man.root;
      R.rotation.order = 'YXZ';
      R.rotation.z = roll;
      R.position.x = man.x + ox;
      R.position.z = man.z + oz;
      R.position.y = X.floorY(man.x) + y;
      shade.visible = c.high && R.visible;
      shade.position.set(man.x, 0.025, man.z);
      if (!shade.visible) return;
      if (random() < dt * (man.v > 0.1 ? 26 : 5))
        mote(R.position.x, to === 'top' ? H - 0.1 : y, R.position.z);
      gone += Math.min(0.2, hypot(man.x - lx, man.z - lz));
      lx = man.x;
      lz = man.z;
      if (gone > 0.55) {
        gone = 0;
        snd.above(pan(), 1.1);
        if (++n % 3 === 0) snd.creak(pan());
        else if (n % 3 === 1) snd.scrape(pan(), 0.35);
      }
    },
  };
  return c;
}
