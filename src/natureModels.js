/**
 * Stage 2 (art director's order "place the downloaded 3D models"): real downloaded plant / animal / farm-prop models
 * (Sketchfab CC BY, authors in tmp/order/credits-stage2.md), slimmed to ONE material + ONE texture + <= 6k triangles each by
 * tmp/s2/_s2slim.mjs into public/assets/models_nature/ (2.2 MB for all 32). Loading and drawing ride the existing plant engine
 * (src/realPlants.js): a model is fetched once, drawn as one InstancedMesh (one draw call per call-site), only copies within
 * `radius` metres of the player are drawn (density thins past 55% / 80% of it), no shadows, and a model whose copies all lie
 * outside the start area is fetched only after Play. Nothing here adds a light.
 *
 * Hooks (all additive): field.js (the family khet), kit/landFields.js (crop bands beside the map's roads), farmSites.js (pond, johad),
 * main.js (one line: initNature after Play = trees, houses, temple, animals). Positions come from the map data / anchors, never
 * from lane geometry, so a moved map moves them.
 */
import * as THREE from 'three';
import { addPlantInstances } from './realPlants.js';
import { createAmbientAnimals } from './ambientAnimals.js';
import { texturedBox } from './materials.js';
import { gate } from './decorRegistry.js'; // 9 Dec: pots / plants only through the one registry
import { planScatter, gateScatterPlants, envFromWorld, ROAD_MIN, housePotLocal, houseYardPotLocal, POT_KEYS, OTLA_Y, TULSI_BASE_H } from './natureScatter.js';

/** key -> { f: file in models_nature, h: real height in metres of an unscaled copy, r: draw radius in metres }. */
export const NATURE = {
  // trees (h = real tree height)
  acacia: { f: 'acacia_a', h: 6.5, r: 80 }, bamboo: { f: 'bamboo', h: 6, r: 70 },
  coconut: { f: 'coconut_palm', h: 11, r: 90 }, date: { f: 'date_palm', h: 9, r: 90 },
  // crops
  wheat: { f: 'wheat', h: 0.75, r: 30 }, maize: { f: 'maize', h: 2.2, r: 38 }, corn: { f: 'corn', h: 1.9, r: 38 }, tomato: { f: 'tomato', h: 0.95, r: 26 },
  cabbage: { f: 'cabbage', h: 0.2, r: 22 }, radish: { f: 'radish', h: 0.12, r: 20 }, watermelon: { f: 'watermelon', h: 0.5, r: 26 }, jalapeno: { f: 'jalapeno', h: 0.8, r: 26 },
  // flowers, pots, climbers
  zinnia_a: { f: 'zinnia_a_s', h: 0.8, r: 32 }, zinnia_b: { f: 'zinnia_b_s', h: 0.5, r: 32 }, zinnia_d: { f: 'zinnia_d_s', h: 0.6, r: 32 },
  pot_urn: { f: 'pot_flower_s', h: 0.7, r: 32 }, pot_pothos: { f: 'pot_pothos_s', h: 0.65, r: 32 }, pot_one: { f: 'pot_one_s', h: 0.55, r: 32 },
  pot_plain: { f: 'pot_plain_s', h: 0.65, r: 32 }, pot_med: { f: 'pot_med_s', h: 0.9, r: 32 }, snail_vine: { f: 'snail_vine_s', h: 0.45, r: 28 },
  // 5 Dec colour and quantity order: more species beside the buildings (all already shipped; per-instance colour via it.col, see plantClusters.js SPEC)
  hibiscus: { f: 'flowers_hibiscous_flower', dir: 'slim', h: 1.1, r: 16 }, zinniaw: { f: 'flowers_36_zinnias_white_gem_s', dir: 'slim', h: 0.55, r: 28 }, jasmine: { f: 'jasmine_climber_s', dir: 'props_new', h: 1.7, r: 28 },
  mango: { f: 'mango_tree', dir: 'props_new', h: 4.6, r: 70 }, shrub_b: { f: 'shrub_b_s', h: 0.8, r: 34 }, celandine: { f: 'celandine_s', h: 0.4, r: 26 }, pot_a: { f: 'pot_plant_a_s', dir: 'props_new', h: 0.5, r: 28 },
  grass_pv: { f: 'grass_medium_02_s', dir: 'plants3d', h: 0.5, r: 30 }, // 8 Dec: the real grass tuft that replaced the wheat model in the village scatter
  // pond
  gazania: { f: 'flower_gazania_s', dir: 'plants3d', h: 0.4, r: 32 }, shrub: { f: 'shrub_01_s', dir: 'plants3d', h: 0.55, r: 36 }, // 5 Dec: the two Poly Haven (CC0) scans the game already ships
  cattail: { f: 'cattail_b', h: 1.3, r: 42 }, lotus: { f: 'lotus', h: 0.28, r: 42 }, lotus_leaf: { f: 'lotus_leaf', h: 0.02, r: 42 }, lily: { f: 'water_lily', h: 0.8, r: 42 },
  // farm props and animals
  scarecrow: { f: 'scarecrow', h: 1.8, r: 60 }, fence: { f: 'fence', h: 1.0, r: 45 },
  goat: { f: 'goat', h: 0.85, r: 55 }, chicken: { f: 'chicken', h: 0.38, r: 40 }, horse: { f: 'horse', h: 1.8, r: 70 }, buffalo: { f: 'water_buffalo', h: 1.5, r: 70 },
};

let seedN = 100;
const OFF = typeof location !== 'undefined' && /[?&]nonature=1/.test(location.search); // A/B switch for the before/after measurements: ?nonature=1 draws none of it
/** Adds instanced copies of one NATURE model to `group` (positions in world metres, group at the world origin). items: [{ x, z, y?, scale?, yaw? }]. */
export function addNature(group, key, items, opts = {}) {
  const m = NATURE[key];
  if (!m || !items.length || OFF) return group;
  items = gate(m.f, items, 'addNature'); // a pot not on a built otla top, a plant not 0.04-0.15 m off a wall (or near a platform / paving) is dropped here
  if (!items.length) return group;
  return addPlantInstances(group, `${m.dir || 'models_nature'}/${m.f}`, m.h, items, { tint: 0.12, seed: ++seedN, castShadow: false, radius: m.r, admitted: true, ...opts });
}

const FLOWERS_AT_WALL_ONLY = true; // 7 Dec order: the temple zinnia beds stood 1.3 m off the wall in open ground; flowers now come only from plantClusters.js (<= 0.3 m off a wall)
const hash01 = (a, b = 0) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };

/** Crop plants the map's field bands carry (landFields.js): label -> { key, step (grid, m), keep (0..1 share kept), jitter-yaw rows } */
const FIELD_CROPS = {
  'Young wheat': { key: 'wheat', step: 2.4, keep: 0.5, rows: true },
  'Green fodder': { key: 'maize', step: 1.5, keep: 0.55 },
  'Chilli': { key: 'jalapeno', step: 1.3, keep: 0.6 },
  'Cauliflower': { key: 'cabbage', step: 0.9, keep: 0.55 },
};
export const natureCropFor = (label) => FIELD_CROPS[label] || null;

/** Called once by landFields.build with its collected spots: { key: [{x,z,yaw,scale}] }. */
export function addNatureCrops(group, byKey) {
  const g = new THREE.Group();
  g.name = 'nature_crops';
  group.add(g);
  for (const key of Object.keys(byKey)) addNature(g, key, byKey[key], { tint: 0.2 });
}

/** One grid cell of the family khet (field.js buildCropRows) -> a real crop model, or none. */
export function khetSpot(spots, kind, sabzi, stubble, ov, r, k, rx, rz) {
  const put = (key, extra = {}) => { (spots[key] || (spots[key] = [])).push({ x: rx + (hash01(rx, rz) - 0.5) * 0.5, z: rz + (hash01(rz, rx) - 0.5) * 0.5, yaw: hash01(rx * 3, rz) * 6.28, ...extra }); };
  if (stubble) return;
  if (sabzi) { if (ov === 1 || k % 4 !== 1) return; put(['tomato', 'cabbage', 'maize', 'jalapeno', 'watermelon', 'radish'][Math.floor(r / 4) % 6]); return; }
  if (kind === 'wheat_gold' || kind === 'wheat_young') {
    if (r % 2 === 0 && k % 2 === 0) put('wheat', { yaw: Math.PI / 2 + (hash01(rx, rz) - 0.5) * 0.25, scale: kind === 'wheat_young' ? 0.7 : 1 });
    if (k % 23 === 11 && r % 11 === 5 && (spots.scarecrow || []).length < 3) put('scarecrow', { scale: 1 });
  }
}

/** The khet's real crops, its scarecrows and a rail fence along its west and east ends (gaps where the field track crosses). */
export function addNatureKhet(group, spots, c) {
  const g = new THREE.Group(); g.name = 'nature_khet'; group.add(g);
  for (const key of Object.keys(spots)) addNature(g, key, spots[key], key === 'scarecrow' ? {} : { tint: 0.2 });
  const fence = [];
  for (const sx of [-1, 1]) for (let z = -c.hz + 3; z <= c.hz - 3; z += 1.7) {
    const x = c.cx + sx * (c.hx + 0.6), zz = c.cz + z;
    if (hash01(z, sx) < 0.12 || c.onTrack(x, zz)) continue; // a gap now and then: a field gate
    fence.push({ x, z: zz, yaw: Math.PI / 2 });
  }
  addNature(g, 'fence', fence, { tint: 0.1 });
}

/**
 * Lily-pad planner (her 4 Dec order: lotus and lilies were thin). Pure maths, seeded. Fills `target` (about 0.42 = 4/10) of the water surface with
 * flat pads in patchy beds (a few cluster centres, never an even carpet), every pad wholly inside the water edge (never on the bank, never over the
 * ghat steps on the +x side), pads overlapping at most a little. Returns { pads: [{x,z,size,rot,k}], gaps(n, clear): open-water spots for flowers, cover, area }.
 */
export function planLotusPads(R, seed, blobEdge, rnd, target = 0.42) {
  let area = 0; for (let i = 0; i < 360; i++) { const e = R * blobEdge((i / 360) * 6.2832, seed); area += 0.5 * e * e * (6.2832 / 360); }
  const eE = R * blobEdge(0, seed), edgeAt = (x, z) => R * blobEdge(Math.atan2(-z, x), seed);
  const okAt = (x, z, size) => Math.hypot(x, z) + size * 1.05 <= edgeAt(x, z) * 0.93 && !(x > eE - 2.4 && Math.abs(z) < 1.9);
  const beds = [], nb = 4 + Math.floor(R / 4);
  for (let i = 0; i < nb; i++) { const a = rnd() * 6.2832, d = Math.sqrt(rnd()) * R * 0.62; beds.push([Math.cos(a) * d, -Math.sin(a) * d, 0.28 + rnd() * 0.22]); }
  const pads = []; let covered = 0, spread = 1;
  for (let tries = 0; tries < 6000 && covered < target * area; tries++) {
    if (tries % 400 === 399) spread += 0.18; // beds widen if they fill up, so the target is still reached
    const b = beds[Math.floor(rnd() * beds.length)], g = () => (rnd() + rnd() + rnd() - 1.5) * 1.6;
    const x = b[0] + g() * b[2] * R * spread, z = b[1] + g() * b[2] * R * spread, size = 0.4 + rnd() * rnd() * 0.45 + rnd() * 0.2;
    if (!okAt(x, z, size)) continue;
    let clash = false; for (const q of pads) { const dx = q.x - x, dz = q.z - z, m = (q.size + size) * 0.88; if (dx * dx + dz * dz < m * m) { clash = true; break; } }
    if (clash) continue;
    pads.push({ x, z, size, rot: rnd() * 6.2832, k: Math.floor(rnd() * 3) }); covered += Math.PI * size * size * 0.9;
  }
  const gaps = (n, clear = 0.35) => { const out = []; for (let t = 0; t < 4000 && out.length < n; t++) { const a = rnd() * 6.2832, d = Math.sqrt(rnd()) * R * 0.8, x = Math.cos(a) * d, z = -Math.sin(a) * d; if (!okAt(x, z, 0.5)) continue; if (pads.some((q) => (q.x - x) ** 2 + (q.z - z) ** 2 < (q.size + clear) ** 2)) continue; if (out.some((q) => (q.x - x) ** 2 + (q.z - z) ** 2 < 1.3)) continue; out.push({ x, z }); } return out; };
  return { pads, gaps, area, cover: covered / area };
}

/** Pond / johad life. `P` = world position of the pond group, `ctx` = { R, seed, water, blobEdge, dipHeightRaw, rnd? }; positions are local metres.
 *  lotus = flower plants in open water (gaps between the pads), lilies = water-lily plants; the pads themselves are the merged pad mesh built by the caller from planLotusPads. */
export function addPondLife(group, P, ctx, { lotus = 5, lilies = 3, cattails = 9, seed = 5, pads = [] } = {}) {
  const rnd = (() => { let s = seed * 7919 + 13; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; })();
  const pg = new THREE.Group();
  pg.name = 'pond_life';
  pg.position.set(-P.x, 0, -P.z); // addPlantInstances measures world distance: the plants live in world metres, undone back to the origin
  group.add(pg);
  const W = (x, z) => ({ x: P.x + x, z: P.z + z });
  const lot = [], lil = [], cat = [];
  const plan = ctx.plan || planLotusPads(ctx.R, ctx.seed, ctx.blobEdge, rnd, 0);
  const spots = plan.gaps(lotus + lilies, 0.25);
  spots.forEach((p, i) => { if (i < lotus) lot.push({ ...W(p.x, p.z), y: ctx.water - 0.03, scale: 0.8 + rnd() * 0.45 }); else lil.push({ ...W(p.x, p.z), y: ctx.water - 0.72, scale: 0.9 + rnd() * 0.5 }); });
  for (let i = 0; i < cattails; i++) { // clumps on the lower bank, just past the waterline
    const a = (i / cattails) * Math.PI * 2 + rnd() * 0.5, e = ctx.R * ctx.blobEdge(a, ctx.seed) * (1.0 + rnd() * 0.1), x = Math.cos(a) * e, z = -Math.sin(a) * e;
    cat.push({ ...W(x, z), y: ctx.dipHeightRaw(P.x + x, P.z + z) - 0.04, scale: 0.8 + rnd() * 0.6 });
  }
  // floating pads: the real lotus-leaf model (about 0.98 m across at h 0.02), one instanced draw, at the planner's spots only (so always inside the water, never on the steps).
  // addPlantInstances multiplies scale by 0.8..1.25 per copy, so dividing by 1.25 keeps every leaf within its planned radius.
  const padItems = (plan.pads || []).map((q) => ({ ...W(q.x, q.z), y: ctx.water - 0.05, yaw: q.rot, scale: (q.size * 2.05) / 1.25 }));
  addNature(pg, 'lotus_leaf', padItems, { tint: 0.18 });
  addNature(pg, 'lotus', lot); addNature(pg, 'lily', lil); addNature(pg, 'cattail', cat);
  return { lotus: lot.length, lilies: lil.length, pads: padItems.length };
}

/** Everything that needs the world data (map, houses, temple, grazing grounds): runs once, after Play. */
export async function initNature(scene) {
  const [L, M, V, LL, A] = await Promise.all([import('./layout/layout.js'), import('./mapRoads.js'), import('./vegetation.js'), import('./kit/landLayout.js'), import('./anchors.js')]);
  if (!L.isNewLayout()) return null; // the retired old layout keeps its own planting
  const root = new THREE.Group();
  root.name = 'nature_models';
  scene.add(root);
  const report = { trees: {}, animals: {}, pots: 0, flowers: 0, at: {} };
  const blockers = []; // [x, z, r]: map solids, ground patches (water, yards, rails), places, existing trees
  for (const o of L.getObjects('solids')) { const rg = o.rings && o.rings[0]; if (!rg) continue; const c = LL.ringCentre(rg); blockers.push([c.x, c.z, LL.ringRadius(rg) + 2]); }
  for (const o of L.getObjects('ground')) { if (/green|grazing|baagh|canal bank/i.test(o.label) && !/Mango baagh/.test(o.label)) continue; const rg = o.rings && o.rings[0]; if (!rg) continue; const c = LL.ringCentre(rg); blockers.push([c.x, c.z, LL.ringRadius(rg) + 3]); }
  for (const p of L.getLayout().list) blockers.push([p.x, p.z, p.existing && !p.minor ? 16 : 6]);
  for (const o of L.getObjects('trees')) { const rg = o.rings && o.rings[0]; if (!rg) continue; const c = LL.ringCentre(rg); blockers.push([c.x, c.z, 5]); }
  const blocked = (x, z, extra = 0) => { for (const b of blockers) { const r = b[2] + extra; if ((x - b[0]) ** 2 + (z - b[1]) ** 2 < r * r) return true; } return false; };
  const canal = L.getCanal();
  const onCanal = (x) => Math.abs(x - canal.centre_x) < canal.width / 2 + canal.bank + 6;
  const free = (x, z, roadMin = 2.2, extra = 0) => !blocked(x, z, extra) && !onCanal(x) && !V.inKeepOut(x, z) && M.drawnRoadClearance(x, z) >= roadMin;

  // ---- roadside and farm trees: walk the map's roads, a tree every 28..55 m on alternating sides, well off the carriageway
  {
    const picks = { highway: ['acacia', 'acacia', 'date', 'coconut', 'bamboo'], road: ['acacia', 'date', 'acacia', 'bamboo', 'coconut'], lane: ['acacia', 'bamboo', 'date'], track: ['bamboo', 'acacia', 'date', 'bamboo'] };
    const out = { acacia: [], bamboo: [], date: [], coconut: [] };
    const placed = [];
    const far = (x, z) => placed.every((p) => (p[0] - x) ** 2 + (p[1] - z) ** 2 > 81);
    let id = 0;
    for (const r of L.getRoads()) {
      const list = picks[r.kind]; if (!list) continue;
      let carry = hash01(id++, 3) * 30;
      for (let i = 0; i + 1 < r.pts.length; i++) {
        const [ax, az] = r.pts[i], [bx, bz] = r.pts[i + 1], len = Math.hypot(bx - ax, bz - az); if (len < 1) continue;
        const ux = (bx - ax) / len, uz = (bz - az) / len;
        for (let t = carry; t < len; t += 20 + hash01(t, id) * 24) {
          const side = hash01(t * 1.7, id + i) < 0.5 ? -1 : 1, off = r.width / 2 + 3.2 + hash01(t, i) * 3.5;
          const x = ax + ux * t - uz * off * side, z = az + uz * t + ux * off * side;
          const kind = list[Math.floor(hash01(x, z) * list.length)];
          if (!free(x, z, ROAD_MIN) || !far(x, z)) continue; // 5 Dec: 2.5 m beyond the drawn edge (code-generated verge trees, not a map avenue)
          placed.push([x, z]);
          out[kind].push({ x, z, scale: 0.85 + hash01(z, x) * 0.4, yaw: hash01(x * 3, z) * 6.28 });
        }
        carry = 0;
      }
    }
    { // 9 Dec 2026: wall clusters from the one planner (src/housePlants.js): exact planned scale, per-instance colour, one species per cluster
      const P = await import('./kit/newHouseProps.js'), DIP = await import('./dips.js'); // 8 Dec late: these were only imported in a later block, so P was undefined here and initNature threw: NO nature models (trees, roaming goats/buffalo, flowers) were built since row 57
      const byKey = {}; for (const p of P.houseGreenery().plants) (byKey[p.key] || (byKey[p.key] = [])).push({ x: p.x, z: p.z, y: DIP.dipHeightRaw(p.x, p.z), yaw: p.yaw, scale: p.scale, col: p.col, sv: p.sv });
      const g = new THREE.Group(); g.name = 'house_plants'; root.add(g);
      for (const k of Object.keys(byKey)) { addNature(g, k, byKey[k], { tint: 0.25, exactScale: true }); report.flowers += byKey[k].length; }
    }
    for (const k of Object.keys(out)) { addNature(root, k, out[k]); report.trees[k] = out[k].length; report.at[k] = out[k].slice(0, 3).map((p) => [Math.round(p.x), Math.round(p.z)]); }
  }

  // ---- grazing grounds and pond banks: goats, a horse, buffaloes, chickens in yards (map ground patches)
  {
    const patch = (re) => L.getObjects('ground').filter((o) => re.test(o.label));
    const spotsIn = (o, n, margin, salt, notIn) => {
      const rg = o.rings[0], xs = rg.map((p) => p[0]), zs = rg.map((p) => p[1]), out = [];
      for (let k = 0; k < 200 && out.length < n; k++) {
        const x = Math.min(...xs) + hash01(k, salt) * (Math.max(...xs) - Math.min(...xs)), z = Math.min(...zs) + hash01(salt, k + 7) * (Math.max(...zs) - Math.min(...zs));
        if (!LL.inRing(rg, x, z) || M.drawnRoadClearance(x, z) < margin) continue;
        if (notIn && notIn.some((q) => LL.inRing(q.rings[0], x, z))) continue;
        if (out.some((p) => (p.x - x) ** 2 + (p.z - z) ** 2 < 6)) continue;
        out.push({ x, z, yaw: hash01(x, z) * 6.28, scale: 0.9 + hash01(z, x) * 0.2 });
      }
      return out;
    };
    const A2 = { goat: [], horse: [], buffalo: [], chicken: [] };
    for (const o of patch(/Grazing ground/)) { A2.goat.push(...spotsIn(o, 7, 1.5, 11)); A2.horse.push(...spotsIn(o, 1, 3, 23)); A2.buffalo.push(...spotsIn(o, 2, 3, 31)); }
    // pond banks: the dry rim between the bank ring and the water ring
    for (const o of patch(/Cattle pond bank|Buffalo pond bank/)) { const w = L.getObjects('ground').find((q) => /pond$/.test(q.label.split('|')[1].trim()) && q.label.split('|')[0] === o.label.split('|')[0] && !/bank/.test(q.label)); A2.buffalo.push(...spotsIn(o, 2, 2, 41, w ? [w] : null)); A2.goat.push(...spotsIn(o, 3, 2, 43, w ? [w] : null)); }
    for (const o of patch(/Gher yard|Dung cake yard/)) { A2.chicken.push(...spotsIn(o, 5, 1.5, 51)); A2.goat.push(...spotsIn(o, 2, 1.5, 53)); }
    // 8 Dec (rows 37-38): goats and buffalo are no longer static instances; they roam (src/ambientAnimals.js), real scan size, one goat in four a kid at 60%
    A2.goat.forEach((g, i) => { if (i % 4 === 3) g.kid = true; });
    const roamers = { goat: A2.goat, buffalo: A2.buffalo };
    createAmbientAnimals(root, scene, roamers); // runs its own frame loop, steps only animals within 60 m of the camera
    for (const k of Object.keys(A2)) { if (!roamers[k]) addNature(root, k, A2[k], { radius: NATURE[k].r }); report.animals[k] = A2[k].length; report.at[k] = A2[k].slice(0, 3).map((p) => [Math.round(p.x), Math.round(p.z)]); }
  }

  // ---- houses: potted plants and a few zinnias in the front yards, once the map houses exist
  const housesReady = new Promise((res) => { const t0 = performance.now(); const poll = () => import('./kit/houses.js').then((H) => (H.NEW_HOUSES.length || performance.now() - t0 > 90000 ? res(H.NEW_HOUSES) : setTimeout(poll, 1500))); poll(); });
  housesReady.then(async (HS) => {
    if (!HS.length) return;
    const P = await import('./kit/newHouseProps.js');
    const DIP = await import('./dips.js');
    const near = [...P.newHousePlantSites(), ...P.newHouseFurnitureSites()];
    const taken = (x, z) => near.some((s) => (s.x - x) ** 2 + (s.z - z) ** 2 < 0.8);
    const pots = POT_KEYS, zin = ['zinnia_a', 'zinnia_b', 'zinnia_d'];
    const out = {}; for (const k of [...pots, ...zin, 'chicken']) out[k] = [];
    HS.forEach((h, i) => {
      if (h.noStrip || h.dx0 == null) return;
      const c = Math.cos(h.ry), s = Math.sin(h.ry);
      const at = (lx, lz) => ({ x: h.x + lx * c + lz * s, z: h.z - lx * s + lz * c });
      // 5 Dec order: the old front-threshold pots, zinnia patches and yard planters (placed in the house frame, flush with the lane) are gone; plants now come from src/plantClusters.js (beside the walls, 2.5 m off every road)
      if (hash01(i, 73) < 0.16) { // two or three hens in the front yard
        const base = at((hash01(i, 6) - 0.5) * 3, h.fz + 3.2);
        if (free(base.x, base.z, 2.2) && !taken(base.x, base.z)) for (let n = 0; n < 2 + (i % 2); n++) out.chicken.push({ x: base.x + (hash01(n, i) - 0.5) * 1.6, z: base.z + (hash01(i, n + 3) - 0.5) * 1.6, yaw: hash01(n, i + 9) * 6.28 });
      }
    });
    for (const k of Object.keys(out)) { addNature(root, k, out[k]); report.pots += pots.includes(k) ? out[k].length : 0; report.flowers += zin.includes(k) ? out[k].length : 0; }
    report.animals.chicken_houses = out.chicken.length; report.at.house_pot = pots.flatMap((k) => out[k].slice(0, 2)).slice(0, 4).map((p) => [Math.round(p.x), Math.round(p.z)]); report.at.house_zinnia = zin.flatMap((k) => out[k].slice(0, 2)).slice(0, 3).map((p) => [Math.round(p.x), Math.round(p.z)]);
  }).catch((e) => console.warn('house plants did not build', e));

  // ---- sparse ground life (natureScatter.js): weeds, grass tufts, flowers at ponds, trees, wells, walls, field edges, a few house corners
  try {
    const [W, D] = await Promise.all([import('./mapCompoundWalls.js'), import('./dips.js')]);
    const anchors = { pond: A.pt('pond'), johad: A.pt('johad') };
    const avoid = (await import('./slimPlacements.js')).SLIM_PLACEMENTS.flatMap((row) => (row.items || []).map((it) => ({ x: it.x, z: it.z }))); // 0.8 m from every slim prop
    const mkEnv = (houses) => envFromWorld({ L, M, V, houses, walls: W.MAP_COMPOUND_WALLS, anchors, avoid });
    // 9 Dec: the plan is pure + deterministic, so it is baked (tools/bake-nature-scatter.mjs, guarded by tools/nature-bake-check.mjs); live compute is the fallback
    let baked = null; try { baked = (await import('./natureScatterBaked.json')).default; } catch (e) { baked = null; }
    let byKey, stats;
    if (baked && baked.byKey && baked.stats) { byKey = baked.byKey; stats = baked.stats; }
    else {
      const plan0 = (await import('./kit/housesPlanData.json')).default;
      const houses = plan0.rows.map((r) => ({ x: r[1], z: r[2], ry: r[3], w: r[4], d: r[5] }));
      ({ byKey, stats } = planScatter(mkEnv(houses)));
    }
    gateScatterPlants(byKey, (await import('./plantSurface.js')).plantWallOk, M.drawnRoadClearance); // 9 Dec row 42: lone scatter plants only against a wall, never in a lane
    const g = new THREE.Group(); g.name = 'nature_scatter'; root.add(g);
    for (const k of Object.keys(byKey)) { for (const it of byKey[k]) it.y = D.dipHeightRaw(it.x, it.z) + (it.dy || 0); addNature(g, k, byKey[k], { tint: 0.25, exactScale: true }); }
    // tulsi chabutra: one small textured brick base per tulsi pot (ONE InstancedMesh = one draw call, the only draw call these species add)
    if (stats.tulsiSites && stats.tulsiSites.length && !OFF) {
      const proto = texturedBox(0.5, TULSI_BASE_H, 0.5, 'brown_brick_02', { tileSize: 1.0 }), n = stats.tulsiSites.length;
      const im = new THREE.InstancedMesh(proto.geometry, proto.material, n), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
      stats.tulsiSites.forEach((t, k) => { const sc = 0.9 + hash01(k, 5) * 0.25; e.set(0, t.yaw, 0); q.setFromEuler(e); im.setMatrixAt(k, m4.compose(new THREE.Vector3(t.x, D.dipHeightRaw(t.x, t.z) + TULSI_BASE_H / 2, t.z), q, new THREE.Vector3(sc, 1, sc))); });
      im.name = 'tulsi_chabutra'; im.castShadow = false; im.receiveShadow = true; g.add(im);
    }
    report.scatter = stats.counts; report.species = stats.species; report.scatterTotal = stats.total;
  } catch (e) { console.warn('ground life did not build', e); }

  // ---- temple: zinnia beds and tubs just outside the compound wall, on its entrance side
  {
    const T = await import('./temple.js');
    const P0 = T.TEMPLE_POS, hw = T.PLOT.w / 2, hd = T.PLOT.d / 2, out = { zinnia_a: [], zinnia_b: [], zinnia_d: [], pot_urn: [] };
    const spots = [];
    for (let n = 0; n < 7; n++) spots.push([-hw - 1.3, -hd + 0.8 + n * ((2 * hd - 1.6) / 6)]); // along the west (entrance) wall
    for (let n = 0; n < 5; n++) spots.push([-hw + 1 + n * 2.2, hd + 1.3]); // along the south wall
    spots.forEach(([lx, lz], n) => {
      const p = T.templeXZ(P0.x + lx, P0.z + lz);
      if (V.inKeepOut(p.x, p.z) || M.drawnRoadClearance(p.x, p.z) < ROAD_MIN) return;
      const k = ['zinnia_a', 'zinnia_b', 'zinnia_d'][n % 3];
      if (!FLOWERS_AT_WALL_ONLY) for (let q = 0; q < 2; q++) out[k].push({ x: p.x + (q - 0.5) * 0.5, z: p.z + (hash01(n, q) - 0.5) * 0.3, yaw: hash01(q, n) * 6.28 });
      // 7 Dec order: the 0.9 m-out temple pots stood 2 m from the wall in open ground; pots only against a wall (tools/pot-guard-check.mjs)
    });
    for (const k of Object.keys(out)) { addNature(root, k, out[k]); report.flowers += k === 'pot_urn' ? 0 : out[k].length; report.pots += k === 'pot_urn' ? out[k].length : 0; }
  }
  if (typeof window !== 'undefined') window.__nature = report;
  return report;
}
