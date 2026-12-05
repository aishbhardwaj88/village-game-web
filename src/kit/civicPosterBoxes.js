// Civic buildings as wall-poster boxes (pure JS). Local frame = the building's own frame: front is local +z, back wall at -d/2.
// ox/oz = box centre offset from the place point in that frame (before the place yaw `ry`). Sizes: building-only mass measured from the
// GLB vertices (tmp/glbbox.mjs, 5 Dec) or from the builder code (anganwadi, health sub-centre, gurukul in src/farmSites.js).
// NEVER the four faith buildings. Not registered: chaupal (open pavilion, no flat wall), paani tanki tower (open legs + cylinder, no flat wall
// of 1.2 m: its only flat mass is the pump/transformer house, registered below as 'Paani tanki pump house'), library, doctor clinic (no builder).
// 5 Dec (art director: tank and tubewell had 1 poster each): `wall: <material>` boxes are real freestanding poster walls that
// src/kit/civicPosterWalls.js builds at startup (shared 'whitewashed_brick', no new texture, no text), placed outside the site boundary on the road side.
// `turn` = extra yaw of the whole place (the hero school is built square then turned by SCHOOL_TURN_DEG = 11.2 deg, rotation.y = -0.19548 rad, src/village.js).
export const CIVIC_BOXES = [
  // school_compound.glb = build_school.py frame: MAIN block x[-12,12] z[6,12] h3.7 (outer face z=12, yard face z=6); EAST/WEST wings x[9,15] / x[-15,-9], z[-9,9],
  // h3.6/3.4 (outer faces x=+-15, yard faces x=+-9, gate-end faces z=-9). 5 Dec: the old single 30.4 x 24.6 box put its back wall in the open gate side (floating).
  { place: 'school', name: 'Primary school main block', theme: 'school', ox: 0, oz: 9, w: 24, d: 6, h: 3.7, dry: Math.PI, turn: -0.19548 },
  { place: 'school', name: 'Primary school east wing', theme: 'school', ox: 12, oz: 0, w: 6, d: 18, h: 3.4, turn: -0.19548 },
  { place: 'school', name: 'Primary school west wing', theme: 'school', ox: -12, oz: 0, w: 6, d: 18, h: 3.4, turn: -0.19548 },
  { place: 'anganwadi', name: 'Anganwadi', theme: 'school', ox: 0, oz: 0, w: 7, d: 5, h: 3.1 },
  { place: 'health', name: 'Health centre', theme: 'health', ox: 0, oz: 0, w: 9, d: 5.5, h: 3.2 },
  { place: 'yard_panchayat', name: 'Panchayat', theme: 'panchayat', ox: 0, oz: -5, w: 14.6, d: 10.6, h: 5.5 },
  { place: 'post', name: 'Post office', theme: 'post', ox: 0, oz: -2.5, w: 8.4, d: 9.4, h: 3.4 },
  { place: 'ration', name: 'Ration shop', theme: 'ration', ox: 0, oz: -1.6, w: 6.5, d: 7.2, h: 3.2 },
  { place: 'chakki', name: 'Atta chakki', theme: 'chakki', ox: 0, oz: -2.45, w: 7, d: 6.1, h: 3.2 },
  { place: 'tubewell', name: 'Tubewell pump house', theme: 'water', ox: -3.4, oz: -3.0, w: 4.4, d: 3.6, h: 3.0 },
  { place: 'yard_paani_tanki', name: 'Paani tanki pump house', theme: 'water', ox: 5.5, oz: 5.0, w: 3.6, d: 4.6, h: 2.8 },
  // poster walls (real geometry): dry PI turns the box so its poster face (box back, local -z) looks toward the road side (place +z for both sites)
  // tank: outside the 1.3 m brick boundary (z to 10.2), right of the 2.4 m gate gap, 8 m run, road 12 m ahead. tubewell: outside the 12 x 10 m earth patch (z to 5), beside the channel gap.
  { place: 'yard_paani_tanki', name: 'Paani tanki poster wall', theme: 'water', ox: 6.2, oz: 11.3, w: 8, d: 0.3, h: 2.8, dry: Math.PI, wall: 'whitewashed_brick' },
  { place: 'tubewell', name: 'Tubewell poster wall', theme: 'water', ox: 3.2, oz: 6.4, w: 7, d: 0.3, h: 2.8, dry: Math.PI, wall: 'whitewashed_brick' },
  // gurukul: long block (22 x 7 at local 0,-9) and the side block (7 x 18 at -7.5,1, front +x), walls 7 m
  { place: 'gurukul', name: 'Gurukul college', theme: 'school', ox: 0, oz: -9, w: 22, d: 7, h: 7.4 },
  { place: 'gurukul', name: 'Gurukul college side block', theme: 'school', ox: -7.5, oz: 1, w: 7, d: 18, h: 7.4, dry: Math.PI / 2 },
];

// theme -> designs (all existing atlas ids). First entries are tried first; painted ones go on road-visible walls.
export const CIVIC_THEMES = {
  school: ['cvLiteracy', 'cvBetiPadhao', 'sEqualChild', 'cvSchoolAhead', 'cvEqualBanner', 'muVillageScene', 'ppAnnualDay', 'ppTuition'],
  health: ['sVaccinate', 'cvHandwash', 'cvVaccineShield', 'cvCleanVillage', 'sEqualChild', 'sMissingCow'],
  water: ['cvWater', 'cvCleanVillage', 'cvHandwash', 'cvKeepGate', 'cvNoDump', 'cvPlantTree'],
  library: ['cvLiteracy', 'cvBetiPadhao', 'ppTuition', 'muVillageScene', 'ppAnnualDay', 'cvSchoolAhead'], // education and reading
  clinic: ['sVaccinate', 'cvHandwash', 'cvVaccineShield', 'cvCleanVillage'], // health and cleanliness
  panchayat: ['cvPlantTree', 'cvEqualBanner', 'cvKeepGate', 'cvNoDump', 'cvCleanVillage', 'ppAnnualDay'],
  post: ['cvPlantTree', 'cvNoDump', 'ppAnnualDay', 'cvLiteracy'],
  ration: ['cvKeepGate', 'cvEqualBanner', 'cvCleanVillage', 'ppAnnualDay'],
  chakki: ['muSunWheat', 'ppPloughSale', 'cvNoDump', 'cvKeepGate'],
};
// shop boxes (already in the registry from shopsPlace.js) get a theme from their sign name
export function themeForName(name) {
  const n = String(name || '').toLowerCase();
  if (/library|reading room|vachanalay|pustakalay/.test(n)) return 'library';
  if (/clinic|doctor/.test(n)) return 'clinic';
  if (/chemist|hospital|dawai|dispensary/.test(n)) return 'health';
  return null;
}

/** Builds registry boxes from map places ({id,x,z,ry}). Skips faith buildings and missing places. */
export function civicBoxesFromPlaces(places) {
  const byId = new Map((places || []).map((p) => [p.id, p]));
  const out = [];
  for (const c of CIVIC_BOXES) {
    const p = byId.get(c.place); if (!p) continue;
    if (/mandir|temple|masjid|gurudwara|gurdwara|jain/.test(String(p.name).toLowerCase())) continue;
    const pry = (p.ry || 0) + (c.turn || 0), ry = pry + (c.dry || 0), cs = Math.cos(pry), sn = Math.sin(pry);
    out.push({
      x: p.x + c.ox * cs + c.oz * sn, z: p.z - c.ox * sn + c.oz * cs, y: 0, ry, w: c.w, d: c.d, h: c.h,
      kind: 'civic', name: c.name, theme: c.theme, seed: 90000 + out.length, ...(c.wall ? { wall: c.wall } : {}),
    });
  }
  return out;
}
