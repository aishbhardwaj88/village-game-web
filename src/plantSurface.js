/**
 * Plant surface gate (art director bug list row 20, 8 Dec 2026): nothing that grows (flower, shrub, creeper, tuft, weed, tulsi, marigold, hedge) may stand on concrete,
 * tarmac, paving, a plinth top, platform, step, courtyard slab, bus-stand / petrol apron or weighbridge yard. Pots on a platform are exempt (callers skip pot keys).
 * Pure data and maths over the layout and the ground-zone rules (src/groundZones.js zoneAt floor layers + paved ground rings), so tools/plant-surface-check.mjs runs the same code in node.
 * Use: `plantOnPaved(x, z)` -> null when the spot is soil, else a short reason string. `plantSoilFilter(items)` drops paved items from a list of {x, z}.
 */
import { zoneAt, ZONES } from './groundZones.js';
import { getObjects } from './layout/layout.js';
import { PAVED_GROUND, inRing } from './cropGuard.js';

const FLOOR = new Set(ZONES.filter((z) => z.floor).map((z) => z.id));
let RINGS = null;
const rings = () => RINGS || (RINGS = getObjects('ground').filter((o) => o.rings && o.rings[0] && PAVED_GROUND.test((o.label.split('|')[1] || o.label).trim()) && !/bank/i.test(o.label)).map((o) => {
  const rg = o.rings[0], xs = rg.map((q) => q[0]), zs = rg.map((q) => q[1]);
  return { id: o.label, rg, bb: [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)] };
}));

export function plantOnPaved(x, z) {
  const zid = zoneAt(x, z);
  if (FLOOR.has(zid)) return 'floor zone ' + ZONES[zid].name;
  for (const q of rings()) { const b = q.bb; if (x < b[0] || x > b[2] || z < b[1] || z > b[3]) continue; if (inRing(q.rg, x, z)) return 'paved ground ' + q.id; }
  return null;
}
export const plantSoilFilter = (items) => items.filter((p) => !plantOnPaved(p.x, p.z));
/** Slim model keys that are living plants (pots, planters excluded: a pot on a platform is allowed). */
export const PLANT_KEY = /hibisc|zinnia|flower|plant|bush|shrub|marigold|(^|_)rose(_|$)|tulsi|grass|hedge|creeper|vine|jasmine|bougainv/i;
export const isLivePlantKey = (k) => PLANT_KEY.test(k) && !/pot|planter/i.test(k);
