// Two places shown as one. A link says: this doorway here IS that doorway there. While it is open, the
// other place is drawn standing against the doorway (turned if it has to be), so you see it, light falls
// through it, and stepping over the line changes nothing on the screen.
import { X0 } from './street.js';
const { sin, cos, PI } = Math;
export const LINKS = {
  // the street's front door is the west end of the hallway
  front: {
    a: 'street',
    ax: X0 + 11.5,
    az: -84.1,
    ah: PI / 2,
    b: 'house',
    bx: -6,
    bz: -0.15,
    bh: PI / 2,
    w: 0.95,
    mix: 2.2,
  },
  // the red gate at the end of the garden is the gate of the forest
  torii: {
    a: 'house',
    ax: 4.4,
    az: 13.6,
    ah: 0,
    b: 'woods',
    bx: 1000,
    bz: 1.9,
    bh: PI,
    w: 1.6,
    back: 4.2,
    mix: 5,
  },
  // on the last night the same gate opens onto the path to the four stones
  four: {
    a: 'house',
    ax: 4.4,
    az: 13.6,
    ah: 0,
    b: 'rite',
    bx: 1400,
    bz: 24,
    bh: PI,
    w: 1.6,
    back: 4.2,
    mix: 5,
  },
};
// from one side's coordinates to the other's
export function across(L, toB) {
  const r = toB ? L.bh - L.ah : L.ah - L.bh,
    [fx, fz, tx, tz] = toB ? [L.ax, L.az, L.bx, L.bz] : [L.bx, L.bz, L.ax, L.az],
    c = cos(r),
    s = sin(r);
  return { r, at: (x, z) => ({ x: tx + (x - fx) * c + (z - fz) * s, z: tz - (x - fx) * s + (z - fz) * c }) };
}
// how far past the line, counted from a into b, and how far off its middle
export function past(L, inA, x, z) {
  const [px, pz, h] = inA ? [L.ax, L.az, L.ah] : [L.bx, L.bz, L.bh],
    dx = x - px,
    dz = z - pz;
  return { s: dx * sin(h) + dz * cos(h), side: dx * cos(h) - dz * sin(h) };
}
// everything that hangs on the walls of the other place: lamps, seen from here
export const guestLamps = (lamps, m, L, inA) => {
  const px = inA ? L.ax : L.bx,
    pz = inA ? L.az : L.bz;
  return lamps
    .map((o) => {
      const p = Object.create(o),
        q = m.at(o.x, o.z),
        w = m.at(o.l.position.x, o.l.position.z);
      p.o = o;
      p.x = q.x;
      p.z = q.z;
      p.l = Object.create(o.l);
      p.l.o = o.l;
      p.l.position = o.l.position.clone();
      p.l.position.x = w.x;
      p.l.position.z = w.z;
      p.l.intensity = 0;
      return p;
    })
    .filter((p) => Math.hypot(p.x - px, p.z - pz) < 16);
};
