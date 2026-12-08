import { NEW_HOUSES, NEW_HOUSE_ROADS } from './houses.js';
import { DECOR_PLANTS } from '../decorPlants.js';
import { plantSitesFor, furnitureSitesFor } from './newHouseSites.js';
/** Doorstep sites for the new-map houses; the logic and the road rule live in newHouseSites.js (pure, so tools/road-clearance-props.mjs runs the same code). */
export const newHousePlantSites = () => (DECOR_PLANTS ? plantSitesFor(NEW_HOUSES, NEW_HOUSE_ROADS.idx) : []); // 8 Dec 9:40 PM: all decorative pots removed
export const newHouseFurnitureSites = () => furnitureSitesFor(NEW_HOUSES, NEW_HOUSE_ROADS.idx);
