import { NEW_HOUSES, NEW_HOUSE_ROADS } from './houses.js';
import { DECOR_PLANTS, HOUSE_PLANTS } from '../decorPlants.js';
import { plantSitesFor, furnitureSitesFor } from './newHouseSites.js';
import { housePlantPlan } from '../housePlants.js';
import { setPlatformGround } from '../decorRegistry.js';
/** Doorstep sites for the new-map houses; the logic and the road rule live in newHouseSites.js (pure, so tools/road-clearance-props.mjs runs the same code). */
let PLAN = null;
/** 9 Dec 2026: the ONE planner (src/housePlants.js) -> pots on platforms + wall plants. Call once NEW_HOUSES is filled (real platform heights / door jambs / ground y). Old doorstep logic stays behind DECOR_PLANTS. */
export const houseGreenery = () => {
  if (!HOUSE_PLANTS) return { pots: [], plants: [] };
  if (PLAN) return PLAN;
  const at = (e) => NEW_HOUSES.find((h) => Math.abs(h.x - e.x) < 0.02 && Math.abs(h.z - e.z) < 0.02);
  setPlatformGround((e) => at(e)?.y || 0); // the registry checks pot y = this ground + the real otla top
  PLAN = housePlantPlan({ groundY: (e) => at(e)?.y || 0, doorFor: (e) => { const h = at(e); return h && h.gx0 != null ? { x0: h.gx0, x1: h.gx1 } : h && h.dx0 != null ? { x0: h.dx0, x1: h.dx1 } : { x0: -0.5, x1: 0.5 }; } /* F: the boundary-wall gate is the way in */ });
  return PLAN;
};
export const newHousePlantSites = () => (DECOR_PLANTS ? plantSitesFor(NEW_HOUSES, NEW_HOUSE_ROADS.idx) : houseGreenery().pots);
export const newHouseFurnitureSites = () => furnitureSitesFor(NEW_HOUSES, NEW_HOUSE_ROADS.idx);
