/**
 * Doorstep sites for the new-map houses (492, S7 sprint, src/kit/houses.js NEW_HOUSES), her 24 Nov playtest notes
 * (items 4 and 5). The old doorstep-prop system (scenery.js abadiPropSites/abadiGardenPlants) only covers the
 * retired abadi rows and is empty under the live default ?layout=new (scenery.js ROWS_DRAWN = isNewLayout() ? [] :
 * PLACEMENTS) - so every new-map house currently gets none of it. These two functions are the same site-generation
 * pattern, keyed to NEW_HOUSES instead, which is only populated once createNewMapHouses's own async build resolves
 * (call these from that ready promise, not at module load - NEW_HOUSES is empty before then).
 */

export const PLANTER_MIN_ROAD = 1.0;
const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

/** A point `lx` along the house's front wall, `lz` out from its centre (house local metres) -> world {x, z}. */
function frontPoint(h, lx, lz) {
  const s = Math.sin(h.ry), c = Math.cos(h.ry);
  return { x: h.x + lx * c + lz * s, z: h.z - lx * s + lz * c };
}

/**
 * Item 4: "Houses need flower pots, plants and climbers: pots on doorsteps and parapets, tulsi, creepers on walls."
 * Climbers/creepers are left out on purpose - src/vegetation.js's buildGardenPlants only draws a kind once a real
 * scanned model backs it (her 24 Oct call: "an unconvincing plant is worse than none"), and there is no real
 * creeper/vine asset in public/assets/props or props_ph. Pots are: potted_plant_01/02/04, planter_pot_clay are real
 * CC0 scans (docs/CREDITS.md), already used elsewhere in the game. Most houses get one pot, some two, some none -
 * a village street, not a plant nursery row.
 */
export function plantSitesFor(NEW_HOUSES, roads) {
  const out = [];
  NEW_HOUSES.forEach((h, i) => {
    if (h.noStrip || h.dx0 == null) return;
    const r = (k) => hash(i * 7.1 + k * 3.7 + 1000);
    const n = r(0) < 0.1 ? 0 : r(0) < 0.4 ? 1 : r(0) < 0.8 ? 2 : 3; // 8 Dec 8 PM, her rule: the raised front platform carries ONLY potted plants, and most houses show some (was 0-2, 20% none)
    // flank the door: one pot at each side of the opening, 0.35 m out from the jamb, on the ground at the step edge
    // (0.3 m beyond the step, so 0.5-1.2 m off the wall face and never in open grass)
    const lz = h.fz + 0.285; // 9 Dec row 44: pot (radius ~0.22 m) outer edge 0.065 m off the wall face, never out on the ground (was up to 1.0 m) // 7 Dec: capped at 1.0 m off the wall face (pot rule, tools/pot-guard-check.mjs)
    const sides = (r(2) < 0.5 ? [h.dx0 - 0.3, h.dx1 + 0.3] : [h.dx1 + 0.3, h.dx0 - 0.3]).concat(r(3) < 0.5 ? [h.dx0 - 1.0] : [h.dx1 + 1.0]).filter((lx) => Math.abs(lx) < h.w / 2 - 0.45);
    for (let k = 0; k < Math.min(n, sides.length); k++) {
      const p = frontPoint(h, sides[k], lz);
      if (roads && roads.clearance(p.x, p.z) < PLANTER_MIN_ROAD) continue; // road rule: never within 1 m (0.6 m + the pot's 0.3 m radius, rounded up) of a road band
      out.push({ ...p, y: (h.y || 0) + (h.otlaY || 0), yaw: h.ry + (r(7 + k) - 0.5) * 0.6, pick: i * 13 + k * 7 }); // 8 Dec 8:30 PM: the pot stands ON the platform (y = ground + platform height); at y 0 it was buried and only the foliage showed, 'plants growing out of concrete'
    }
  });
  return out;
}

/**
 * Item 5: "Street life: carts, tables, chairs, charpais, benches outside houses and in corners, so the village is
 * not lifeless." Carts are shop-kit territory (src/bazaar.js, not touched here); this covers the furniture half with
 * villageProps.js's existing stool/bucket/basket/crate/table/chair/bench/tyre pool, "outside every few houses" -
 * about 2 in 5, not every one (housesClutter.js's own charpai/matka/bucket/cylinder/bicycle pool already covers the
 * first few metres right against the wall; this sits a bit further out, in front of or beside that).
 */
export function furnitureSitesFor(NEW_HOUSES, roads) {
  const out = [];
  NEW_HOUSES.forEach((h, i) => {
    const r = (k) => hash(i * 11.3 + k * 5.1 + 5000);
    if (r(0) > 0.4) return;
    const half = Math.max(0.6, h.w / 2 - 0.5);
    const lx = (r(1) - 0.5) * 2 * half;
    const p = frontPoint(h, lx, h.d / 2 + 0.95);
    if (roads && roads.clearance(p.x, p.z) < 1.0) return; // road rule: no object on or within 1 m of a road band
    out.push({ ...p, yaw: h.ry + (r(2) - 0.5) * 0.4, pick: i * 17 + 9000 });
  });
  return out;
}
