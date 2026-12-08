// Hero placement check (BUG_BASH row 33, 8 Dec). Lists every main (hero) character GLB, where it is placed in the live village and at which anchor, and FAILS on:
//   - a hero with a GLB that is neither placed (src/heroCastData.js HERO_CAST / EXISTING_HEROES) nor listed as parked / not placed with a reason (NOT_PLACED)
//   - a placed hero standing on a road band (0.6 m margin, same road model as tools/vehicle-spots.mjs), inside a building / wall footprint, in water, or inside a crop field
//   - two heroes with the same key, or two heroes standing within 1.2 m of each other (a duplicate stack)
//   - a hero within 20 m of a faith building (temple, masjid, gurudwara, Jain mandir): zero tasks there
//   - a generic (non-hero) person spawn within 3 m of a hero spot after the runtime retire pass (staticPeople spots of the shops, bazaar and street scenes, built in node). `--before` runs only the old keeper-per-shop retire, to show the gap
//   - a missing GLB file, a missing name card text (English, Hindi, role) or a missing height
// Usage: node tools/hero-placement-check.mjs      -> prints the table, "FAIL count: N", exit code 1 on any fail
import fs from 'node:fs';
import './missions-node-env.mjs';
import { roadInfo, nearestBuilding, approved } from './vehicle-spots.mjs';

const { HERO_CAST, NOT_PLACED, EXISTING_HEROES, heroSpot, HERO_CLEAR_M, HERO_CLEAR_CHECK_M } = await import('../src/heroCastData.js');
const { ANCHORS } = await import('../src/anchors.js');
const { HEROES } = await import('../src/outfitUnique.js');
const { MAA_POSITION, HALWAI_NPC_POSITION, TEACHER_POSITION, SISTER_SCHOOL_POSITION } = await import('../src/interactions.js');
const { PITAJI_POSITION } = await import('../src/wheatErrand.js');

const MODELS = new URL('../public/assets/models/', import.meta.url);
const hasGlb = (k) => fs.existsSync(new URL(`${k}.glb`, MODELS)) || fs.existsSync(new URL(`characters/${k}.glb`, MODELS));
const fails = [];
const fail = (m) => { fails.push(m); console.log('FAIL', m); };

// the hero set: every named hero of the outfit registry that has a GLB (drivers sit on vehicles, not heroes of the village), plus the shopkeeper sheet heroes
const SHEET_FILES = ['halwai', 'kirana', 'sabziwala', 'nai', 'darzi', 'milkman', 'kulfiwala', 'cyberboy', 'parlour_didi'];
const heroKeys = new Set([...Object.keys(HEROES).filter((k) => !/_driver$/.test(k)), ...SHEET_FILES]);
const placedNew = new Map(HERO_CAST.map((e) => [e.key, e]));
if (placedNew.size !== HERO_CAST.length) fail('duplicate hero key in HERO_CAST');

// ---- coverage
for (const k of [...heroKeys].sort()) {
  if (!hasGlb(k)) { if (placedNew.has(k)) fail(`${k}: placed but no GLB file`); continue; } // the outfit registry also reserves sheet looks without a GLB
  if (!placedNew.has(k) && !EXISTING_HEROES.includes(k) && !NOT_PLACED[k]) fail(`${k}: GLB exists but the hero is neither placed nor listed as not placed (with a reason)`);
}
for (const k of EXISTING_HEROES) if (placedNew.has(k)) fail(`${k}: listed as already placed by main.js AND in HERO_CAST (duplicate)`);

// ---- world data: water, crops, faith buildings
const inP = (x, z, p) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > z) !== (p[j][1] > z) && x < ((p[j][0] - p[i][0]) * (z - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) c = !c; return c; };
const WATER = /pond|tank|channel|canal water|water trough|ghat|washing/i;
const water = approved.objects.filter((o) => (o.kind === 'ground' || o.kind === 'solids') && WATER.test(o.label) && !/bank/i.test(o.label)).flatMap((o) => o.rings || []);
const crops = approved.objects.filter((o) => o.kind === 'crops').flatMap((o) => o.rings || []);
const FAITH = ['temple', 'masjid', 'gurudwara', 'jain'].map((id) => ({ id, ...ANCHORS[id] }));
const FAITH_CLEAR = 20;

const rows = [];
for (const e of HERO_CAST) {
  const s = heroSpot(e), name = `${e.en} / ${e.hi}`;
  const row = { key: e.key, x: +s.x.toFixed(1), z: +s.z.toFixed(1), ry: +s.ry.toFixed(2), anchor: s.anchor, guess: e.guess };
  if (!Number.isFinite(s.x) || !Number.isFinite(s.z)) { fail(`${e.key}: no position`); continue; }
  if (!e.en || !e.hi || !e.role || !e.roleHi) fail(`${e.key}: name card text missing (en, hi, role, roleHi)`);
  if (!(e.h > 1 && e.h < 2.2)) fail(`${e.key}: bad height ${e.h}`);
  const r = roadInfo(s.x, s.z);
  if (r.clear < 0.6) fail(`${e.key} (${name}) at ${row.x},${row.z}: on a road band (clear ${r.clear.toFixed(2)} m of ${r.seg.id})`);
  const b = nearestBuilding(s.x, s.z, 6);
  if (b.d < 0.4) fail(`${e.key} (${name}) at ${row.x},${row.z}: inside / against a building or wall (${b.n}, ${b.d.toFixed(2)} m)`);
  if (water.some((p) => inP(s.x, s.z, p))) fail(`${e.key} (${name}) at ${row.x},${row.z}: in water`);
  if (crops.some((p) => inP(s.x, s.z, p))) fail(`${e.key} (${name}) at ${row.x},${row.z}: inside a crop field`);
  for (const f of FAITH) if (Math.hypot(s.x - f.x, s.z - f.z) < FAITH_CLEAR) fail(`${e.key} (${name}): within ${FAITH_CLEAR} m of the ${f.id} (faith building, zero tasks)`);
  row.road = +r.clear.toFixed(1); row.bld = +b.d.toFixed(1); row.near = b.n;
  rows.push({ ...row, s });
}
// ---- duplicates: no two heroes (new or the scripted ones) on top of each other
const others = [['maa', MAA_POSITION], ['halwai', HALWAI_NPC_POSITION], ['teacher', TEACHER_POSITION], ['sister', SISTER_SCHOOL_POSITION], ['pitaji', PITAJI_POSITION]].map(([k, p]) => ({ key: k, x: p.x, z: p.z }));
const all = [...rows.map((r) => ({ key: r.key, x: r.s.x, z: r.s.z })), ...others];
for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) { const d = Math.hypot(all[i].x - all[j].x, all[i].z - all[j].z); if (d < 1.2) fail(`${all[i].key} and ${all[j].key} stand ${d.toFixed(2)} m apart (duplicate / stacked)`); }

// ---- generic people at hero spots: build every fixed-spot people source in node, apply the runtime retire pass, fail on any survivor
{
  globalThis.__DOPAHAR_LAYOUT = 'new';
  const THREE = await import('three'), SP = await import('../src/staticPeople.js');
  const map = JSON.parse(fs.readFileSync(new URL('../docs/layout/approved-map-2026-11-25.json', import.meta.url)));
  const { buildShops } = await import('../src/kit/shopsPlace.js');
  buildShops(map);
  const loaded = ['shops'];
  for (const [f, n] of [['bazaarLife', 'createBazaarLife'], ['lifeScenes', 'createLifeScenes'], ['lifeScenes2', 'createLifeScenes2'], ['mainRoadFrontage', 'createMainRoadFrontage'], ['armFrontage', 'createArmFrontage'], ['gullyLife', 'createGullyLife'], ['mainRoadLife', 'createMainRoadLife']]) {
    try { (await import(`../src/${f}.js`))[n](new THREE.Scene()); loaded.push(f); } catch (e) { console.log(`note: people source ${f} not built in node: ${e.message.split('\n')[0]}`); }
  }
  const before = process.argv.includes('--before');
  for (const r of rows) { // the runtime pass of src/heroCast.js update()
    if (r.s.shop) SP.retireKeeperNear(r.s.shop.x, r.s.shop.z, r.s.shop.r);
    if (!before) SP.retirePeopleNear(r.s.x, r.s.z, HERO_CLEAR_M);
  }
  const live = SP.allSpots().filter((p) => !p.gone);
  let n = 0;
  for (const r of rows) for (const p of live) { const d = Math.hypot(p.x - r.s.x, p.z - r.s.z); if (d < HERO_CLEAR_CHECK_M) { n++; fail(`${r.key}: generic person (${p.tag}, role ${p.role || 'none'}) stands ${d.toFixed(2)} m from the hero at ${p.x.toFixed(1)},${p.z.toFixed(1)}`); } }
  console.log(`\ngeneric people check${before ? ' (--before: old keeper-only retire)' : ''}: sources ${loaded.join(', ')}; ${SP.allSpots().length} spots, ${live.length} live, ${n} within ${HERO_CLEAR_CHECK_M} m of a hero`);
}

// ---- table
console.log('\nhero            x       z       yaw    road  bld   anchor');
for (const r of rows) console.log(`${r.key.padEnd(15)} ${String(r.x).padStart(7)} ${String(r.z).padStart(7)} ${String(r.ry).padStart(6)} ${String(r.road).padStart(5)} ${String(r.bld).padStart(5)}  ${r.anchor}${r.guess ? '  (GUESS, in NEEDS_YOU)' : ''}`);
console.log('\nalready placed by main.js: ' + EXISTING_HEROES.join(', '));
for (const [k, why] of Object.entries(NOT_PLACED)) console.log(`not placed: ${k}: ${why}`);
console.log(`\nplaced new: ${rows.length}, already placed: ${EXISTING_HEROES.length}, not placed: ${Object.keys(NOT_PLACED).length}`);
console.log(`FAIL count: ${fails.length}`);
process.exit(fails.length ? 1 : 0);
