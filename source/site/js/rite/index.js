// Ties the last night together: walk out (35) > four statues (17) > two Hanas (18) > the knife (19) > morning (20)
import { makeBattle } from './battle.js';
import { makeFinal } from './final.js';
import { makeMorning } from './morning.js';
import { makeWalk } from './walk.js';
import { makeRitual } from '../x-ritual.js';
export { RX, RR } from './place.js';
export function makeRite(h, place) {
  const { X, st, C, H2, dogAt } = h;
  const R = {
    place,
    // stand everyone in the clearing. live = we walked here, change nothing that the player can see
    begin(live, lit = 0) { if (live && X.worldName() === 'rite') return; X.world('rite'); X.rain(false); X.dark(0.1); X.tint(0); X.wind(0.15); X.headlight(0, 0, 0, 0); X.fade(1); h.show(0, 1); place.reset(); for (let i = 0; i < lit; i++) place.light(i, 1); st.hideDog = false; st.showLives = true; st.lives = 3; st.follow = false; st.barked = false; st.foe = null; st.rain = false; dogAt(place.center.x, 3, Math.PI); C.yaw = Math.PI; H2.stand(place.center.x + 0.8, 2, Math.PI); H2.opt = {}; },
  };
  const ritual = makeRitual(h, place);
  const morning = makeMorning(h, R), final = makeFinal(h, R, (l) => morning.run(l)), battle = makeBattle(h, R, (l) => final.twins(l)), walk = makeWalk(h, R, (l) => battle.run(l)), all = [walk, battle, final, morning];
  return { R, walk, battle, final, morning, reset() { place.reset(); ritual.reset(); all.forEach((q) => q.reset()); }, update(dt) { place.update(dt, h.T); ritual.update(dt); all.forEach((q) => q.update(dt)); } };
}
