/**
 * 4 Dec (her order): at the start the player CHOOSES their character, man or girl, and that character rides the cycle.
 * Tiny on purpose (no assets, no imports): save.js stores the id, ui.js shows the choice, playerCycle.js picks the rider bake from it.
 * 'man' is the default whenever nothing (or something unknown) is stored, so an old save or blocked storage never breaks the start.
 */
export const CHARACTERS = [
  { id: 'man', en: 'Young man', hi: 'नौजवान' },
  { id: 'girl', en: 'Young woman', hi: 'नौजवान लड़की' },
];
export const DEFAULT_CHARACTER = 'man';
export const normaliseCharacter = (c) => (c === 'girl' ? 'girl' : DEFAULT_CHARACTER);
/** the baked-rider key (src/vehicleDrivers.js SPEC) for a character: only this one is ever loaded */
export const riderKeyFor = (c) => (normaliseCharacter(c) === 'girl' ? 'seat_pcycle_w' : 'seat_pcycle');

/** How the player travels, chosen with the character on the title screen (6 Dec, her order: bicycle, tractor, walk). Bicycle = the village interiors; tractor = the outskirts
 *  with broad roads, reached by the tractor icon (src/travelSwitch.js), so choosing it still starts on the bicycle inside the village; walk starts on foot. */
export const TRAVELS = [
  { id: 'bicycle', en: 'Bicycle', hi: 'साइकिल' },
  { id: 'tractor', en: 'Tractor', hi: 'ट्रैक्टर' },
  { id: 'walk', en: 'Walk', hi: 'पैदल' },
];
/** the old third card (5 Dec). Its saves still load (they ride the cycle); the card is no longer offered. */
export const LEGACY_TRAVELS = [{ id: 'motorbike', en: 'Motorbike', hi: 'मोटरसाइकिल' }];
export const DEFAULT_TRAVEL = 'bicycle';
export const normaliseTravel = (t) => (t === 'walk' || t === 'tractor' ? t : DEFAULT_TRAVEL);
