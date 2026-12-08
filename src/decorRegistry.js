/**
 * THE choke point for decorative plants and pots (art director, 9 Dec 2026):
 *   - POTS (any planter / potted plant / flower pot model) only on top of the raised concrete platform (otla) a house really builds: inside that slab's box
 *     (src/platforms.js, from DESIGN_GEOM in kit/housesKit.js), standing at y = ground + the slab's real top height (+-0.03). Design E (stair strip) and F (walled front) carry none.
 *   - UNPOTTED plants / flowers only on earth 0.04-0.15 m off a wall (plantWallDist), >= 0.3 m from every platform, never on / near paving.
 *   Anything else is dropped and counted. Farm crops, trees, grass, reeds and vessels (matka, handi, cooking pots, jugs) are not decorative plants: classify() returns null for them.
 * Every code path that can put such a model into the world calls admit() / gate() (createPropCell, addNature, addPlantInstances, placeSlim, the placed-prop builders, registerUnwiredProps);
 * tools/decor-audit.mjs proves it. Pure maths over map data, so node tools run the same code. Browser: window.__decor = { admitted, rejected, build }.
 */
import { otlaAt, platformDist } from './platforms.js';
import { plantWallDist, plantNearPaved, PLANT_WALL_MIN, PLANT_WALL_MAX } from './plantSurface.js';

export const BUILD = '9dec-2026-decor-registry'; // window.__decor.build: proves which build is live (VITE_COMMIT / VITE_DOPAHAR_BUILD when the deploy sets one, else this date tag)
/** Models that are a pot with a plant in it, or a planter: pot rule. Vessels (matka, ghada, kulhad, surahi, handi, brass_pot, jug, cooking_pot) are NOT in this list. */
export const POT_KEY = /^(pot_(flower|med|one|plain|pothos|urn|a|plant)|potted_plant|flower_pot|planter|ceramic_pot|ceramic_vase|money_plant_pot|plant_in_pot)/;
/** Models that are a living decorative plant or flower on its own: plant rule. Crops (tomato, wheat, eggplant, watermelon_bush), trees, grass, reeds are not in this list. */
export const PLANT_KEY = /^(shrub|zinnia|hibisc|marigold|gazania|flower_gazania|flowers_|celandine|snail_vine|jasmine|tulsi|periwinkle|bougain|oleander|canna|cosmos|balsam|money_plant)|(^|_)rose(_|$)/;
const base = (k) => String(k).split('/').pop().replace(/\.glb$/, '');
/** 'pot' | 'plant' | null for a model key or file path. */
export function classify(key) { const k = base(key); return POT_KEY.test(k) ? 'pot' : PLANT_KEY.test(k) ? 'plant' : null; }

const stats = { admitted: { pot: 0, plant: 0 }, rejected: { pot: 0, plant: 0 }, admittedBy: {}, rejectedBy: {}, reasons: {}, build: (typeof import.meta !== 'undefined' && import.meta.env && (import.meta.env.VITE_COMMIT || import.meta.env.VITE_DOPAHAR_BUILD)) || BUILD };
const bump = (o, k) => { o[k] = (o[k] || 0) + 1; };
export const decorStats = stats;
export const resetDecorStats = () => { stats.admitted.pot = stats.admitted.plant = stats.rejected.pot = stats.rejected.plant = 0; stats.admittedBy = {}; stats.rejectedBy = {}; stats.reasons = {}; };
if (typeof window !== 'undefined') window.__decor = stats;

let groundOf = () => 0; // ground height under a house (the platform entry); the game sets it from NEW_HOUSES (kit/newHouseProps.js)
export const setPlatformGround = (fn) => { groundOf = fn || (() => 0); };
export const POT_Y_TOL = 0.03;
export const POT_R = 0.2, POT_WALL_GAP_MAX = 0.15; // pot footprint radius; art director: a pot's OUTER EDGE stands 0 .. 0.15 m (0.5 ft) off the wall it stands against
/** Gap (m) between a pot's outer edge and the house's real front wall face (the facade = the slab's back edge z0), measured on the built slab. */
export function potWallGap(x, z, r = POT_R) { const p = otlaAt(x, z); if (!p) return null; const c = Math.cos(p.ry), s = Math.sin(p.ry); return (((x - p.x) * s + (z - p.z) * c) - p.otla.z0) - r; }

/** Why (x, y, z) is not a legal site for `kind`, or null when it is. */
export function decorFault(kind, x, y, z) {
  if (kind === 'pot') {
    const p = otlaAt(x, z); if (!p) return 'pot not on a built otla';
    if (!p.pots) return 'design ' + p.design + ' carries no pots';
    if (Math.abs((y || 0) - (groundOf(p) + p.otla.top)) > POT_Y_TOL) return 'pot not at the otla top';
    const gap = potWallGap(x, z); if (gap < -1e-6 || gap > POT_WALL_GAP_MAX + 1e-6) return 'pot edge not 0-0.15 m off the wall';
    return null;
  }
  const d = plantWallDist(x, z);
  if (!(d >= PLANT_WALL_MIN && d <= PLANT_WALL_MAX)) return 'plant not 0.04-0.15 m off a wall';
  if (platformDist(x, z) < 0.3) return 'plant within 0.3 m of a platform';
  if (plantNearPaved(x, z)) return 'plant on / near paving';
  return null;
}

/** admit(kind, key, x, y, z, source) -> true when the site is legal; otherwise it is dropped and counted by source. */
export function admit(kind, key, x, y, z, source = '?') {
  const why = decorFault(kind, x, y, z);
  if (!why) { stats.admitted[kind]++; bump(stats.admittedBy, source); return true; }
  stats.rejected[kind]++; bump(stats.rejectedBy, source); bump(stats.reasons, why);
  return false;
}

/** Items {x, y?, z} of one model `key`: those the registry admits (all of them when the key is neither a pot nor a plant). `yOf(item)` -> the item's drawn y (default item.y). */
export function gate(key, items, source, yOf = (it) => it.y) {
  const kind = classify(key); if (!kind) return items;
  return items.filter((it) => admit(kind, base(key), it.x, yOf(it), it.z, source));
}
