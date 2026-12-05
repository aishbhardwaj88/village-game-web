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

/** 5 Dec: how the player travels, chosen with the character on the title screen. 'motorbike' is saved and shown but rides the cycle until the bike rider is wired. */
export const TRAVELS = [
  { id: 'walk', en: 'Walk', hi: 'पैदल' },
  { id: 'bicycle', en: 'Bicycle', hi: 'साइकिल' },
  { id: 'motorbike', en: 'Motorbike', hi: 'मोटरसाइकिल' },
];
export const DEFAULT_TRAVEL = 'bicycle';
export const normaliseTravel = (t) => (t === 'walk' || t === 'motorbike' ? t : DEFAULT_TRAVEL);
