/**
 * BANYAN (bargad) SITES - bug bash row 25 (8 Dec). The one list of every banyan in the village, final map (?layout=new).
 * A banyan is only ever placed at a meaningful site (chowk / chabutra, beside the temple, pond bank, school gate, farm well),
 * at most MAX_BANYANS in the whole village, never in fields, on roads, in water or on a house. There is no separate banyan
 * model: the peepal species (src/trees.js, the big-leaf fig) stands in, grown to banyan size (scale band below, enforced by
 * tools/banyan-check.mjs). Natural peepal crown (leaf cards) is ~10.8 m wide and ~6.8 m tall, so:
 *   scale 2.4 -> ~16 m tall, ~26 m canopy;  scale 3.0 -> ~20 m tall, ~32 m canopy  (real mature village banyan: 15-25 m / 25-40 m).
 * Trunk and aerial-root cluster collider is 3 m wide (real: 3-6 m).
 * No other module may place a banyan / peepal: landTrees.js reads this list, shade trees and hand-placed peepals become neem.
 */
export const MAX_BANYANS = 8;
export const SCALE_MIN = 2.4, SCALE_MAX = 3.0;
export const NATURAL = { crownWide: 10.8, crownTall: 6.8 }; // peepal leaf-card box at seed 36, metres at scale 1
export const TRUNK_CLUSTER_R = 1.5; // aerial-root cluster collider radius (3 m wide)
export const BANYAN_SITES = [
  { id: 'chaupal', site: 'chowk', x: 542.36, z: 63.95, scale: 2.7, plinth: 3.4, seed: 5 }, // on the map's own chabutra (new_peepal#1, r 3.4)
  { id: 'temple', site: 'temple', x: 662.7, z: -103.2, scale: 2.5, plinth: 0, seed: 9 }, // beside the temple and its tank
  { id: 'clay_pit_pond', site: 'pond', x: 660.7, z: -207.4, scale: 2.6, plinth: 0, seed: 13 }, // west bank of the clay-pit pond
  { id: 'buffalo_pond', site: 'pond', x: 730.2, z: 91.4, scale: 2.5, plinth: 0, seed: 17 }, // bank of the buffalo pond
  { id: 'farm_well', site: 'well', x: 810.1, z: 98.8, scale: 2.4, plinth: 0, seed: 21 }, // the east farm well
];
export const SITE_KINDS = ['chowk', 'temple', 'pond', 'school', 'crossroads', 'well'];
