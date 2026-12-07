#!/usr/bin/env node
// Sign duplicate audit (7 Dec 2026, node only, no browser). Only the NEW boards may show (CLAUDE.md section 7):
// signage_new (public/assets/signage-atlas rows, built by src/signageReplace.js) and the painted vendor-cart SIGN_ boards (src/vendorSigns.js).
// Reports per shop/place every sign layer that can sit at the same spot, and flags the ones the load-time replace code does NOT hide/wipe.
//   1. new boards  : rows.json + manifest.json (207 boards) -> box on the facade plane; row/row overlaps in one plane are duplicates.
//   2. legacy layers: every sign mesh name built in src/** (mesh.name = '..sign/board..') must be covered by signageReplace.js
//                     (OLD / MERGED lists, LEGACY_RE, oldSignId tag, or the 'signboard' material sweep), else it is a live duplicate.
//   3. per-row map : which legacy layers can sit behind each new board (by row id/type) and whether each is covered.
//   4. baked models: GLB node/mesh/material names that look like a sign (sign|board|fascia|banner|plank|nameplate) under public/assets.
// Exit code 1 when anything is flagged.   Usage: node tools/sign-dup-audit.mjs [--quiet]
import fs from 'node:fs'; import path from 'node:path';
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..'); const quiet = process.argv.includes('--quiet');
const R = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8'); const out = []; const log = (...a) => { if (!quiet) console.log(...a); };
let flagged = 0; const flag = (s) => { flagged++; out.push(s); console.log('DUPLICATE  ' + s); };

// ---- 1. new boards
const rows = JSON.parse(R('public/assets/signage-atlas/rows.json')); const man = JSON.parse(R('public/assets/signage-atlas/manifest.json'));
const NRM = { N: [0, -1], S: [0, 1], E: [1, 0], W: [-1, 0] };
const boards = rows.map((r) => { const f = r.facing[0], n = NRM[f]; return { id: r.id, type: r.type, place: r.place, f, x: +r.x, y: +r.y, z: +r.z, w: r.w, h: r.h, n }; });
let rr = 0;
for (let i = 0; i < boards.length; i++) for (let j = i + 1; j < boards.length; j++) {
  const a = boards[i], b = boards[j]; if (a.f !== b.f) continue; const xN = a.n[0] !== 0;
  const plane = xN ? Math.abs(a.x - b.x) : Math.abs(a.z - b.z), along = xN ? Math.abs(a.z - b.z) : Math.abs(a.x - b.x);
  if (plane < 0.6 && along < (a.w + b.w) / 2 && Math.abs(a.y - b.y) < (a.h + b.h) / 2) { rr++; flag(`new/new  ${a.id} (${a.place}) overlaps ${b.id} (${b.place}) in the same facade plane`); }
}
log(`[1] new boards: ${boards.length}, new/new overlaps: ${rr}`);

// ---- 2. legacy sign layers built in src
const rep = R('src/signageReplace.js');
const list = (name) => { const m = rep.match(new RegExp(`const ${name} = \\[([\\s\\S]*?)\\];`)); return m ? [...m[1].matchAll(/'([^']+)'/g)].map((x) => x[1]) : []; };
const covered = new Set([...list('OLD'), ...list('MERGED')]);
const reM = rep.match(/const LEGACY_RE = (\/.*\/);/); const LEGACY_RE = reM ? new RegExp(reM[1].slice(1, -1)) : /^$/;
const sweepsSignboardMaterial = /material\.name === 'signboard'/.test(rep);
// NEW or not-a-shop-board names that must never be hidden (reason given)
const KEEP = {
  vendor_sign: 'new vendor cart board (vendorSigns.js)', vendors_sign: 'vendor cart board (SIGN_ painted, new)', vendors2_sign: 'vendor cart board (SIGN_ painted, new)', thela_sign: 'thela cart board, painted bilingual (new)',
  road_signs: 'road traffic signs, not shop boards', road_signs_mesh: 'road traffic signs, not shop boards', switchboard: 'electrical switchboard prop', carrom_board_face: 'game prop', tractor_tailboard_sign: 'tractor tailboard prop',
  donation_board: 'donation box prop (props.js), no shop board', zero_milestone_board: 'milestone, not a shop board', map_gates_board: 'village gate board, replaced via fallback row (gate)', wayfinding_signs: 'covered by MERGED',
};
const names = new Map(); // mesh name -> files
function walk(d, o = []) { for (const f of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, f.name); if (f.isDirectory()) walk(p, o); else if (p.endsWith('.js')) o.push(p); } return o; }
for (const f of walk(path.join(ROOT, 'src'))) {
  const rel = path.relative(ROOT, f); if (rel === 'src/signageReplace.js') continue; const s = fs.readFileSync(f, 'utf8');
  for (const m of s.matchAll(/\.name = ['"`]([A-Za-z0-9_${}-]*(?:sign|board)[A-Za-z0-9_${}-]*)['"`]/gi)) { const n = m[1]; if (!names.has(n)) names.set(n, new Set()); names.get(n).add(rel); }
}
let legacy = 0;
for (const [n, files] of [...names].sort()) {
  if (n.startsWith('vendor_sign_${')) continue; // vendorSigns.js material names, the NEW cart boards
  let verdict;
  if (KEEP[n]) verdict = 'keep (' + KEEP[n] + ')';
  else if (covered.has(n) || LEGACY_RE.test(n)) verdict = 'hidden by signageReplace (wipe)';
  else if (n === 'signboard' && sweepsSignboardMaterial) verdict = 'hidden by signageReplace (material sweep)';
  else if ([...files].some((f) => /oldSignId/.test(R(f)))) verdict = 'hidden by signageReplace (oldSignId tag)';
  else { flag(`legacy layer "${n}" (${[...files].join(', ')}) is built but never hidden when a new board is placed`); verdict = 'NOT COVERED'; }
  legacy++; log(`    ${n.padEnd(28)} ${verdict}  <- ${[...files].join(', ')}`);
}
log(`[2] legacy sign mesh names found: ${legacy}`);

// ---- 3. per-row layer map (row type -> legacy layers that can sit behind it)
const LAYERS = {
  'map shop board': ['s7_shop_signs', 's7_map_signs_boards', 's7_map_signs_posts', 's7_map_signs', 's7_map_signs_atlas', 'shop_signboards', 'signboard', 'main_road_frontage_signs', 'arm_frontage_signs', 'chauraha_edges_signs', 'gully_life_signs'],
  'place board': ['place_boards_batch', 'signboard', 'milk_centre_sign', 'new_shop_signboards'],
  'bazaar unit board': ['bazaar_signboards', 'signboard'], 'shop board (kiosk)': ['small_shops_signs', 'new_shop_signboards', 'signboard'],
  'shop board (hero)': ['shop_signboards', 'signboard'], 'notice board': ['s7_mapobjects_signs'],
};
const covers = (l) => covered.has(l) || LEGACY_RE.test(l) || (l === 'signboard' && sweepsSignboardMaterial) || l === 'place_boards_batch' /* oldSignId + hideTagged */;
const perShop = new Map(); let rowsWithGap = 0;
for (const b of boards) {
  const lay = LAYERS[b.type] || ['signboard']; const bad = lay.filter((l) => !covers(l));
  if (bad.length) { rowsWithGap++; flag(`row ${b.id} (${b.place}, ${b.type}) legacy layer(s) not hidden: ${bad.join(', ')}`); }
  const k = b.place; if (!perShop.has(k)) perShop.set(k, []); perShop.get(k).push(`${b.id}[new] + legacy {${lay.join(',')}} -> ${bad.length ? 'GAP' : 'wiped'}`);
}
log(`[3] per shop (${perShop.size} places, ${boards.length} boards), rows with an uncovered legacy layer: ${rowsWithGap}`);
if (!quiet) for (const [k, v] of [...perShop].sort().slice(0, 400)) log(`    ${k}: ${v.join(' ; ')}`);

// ---- 3b. wipe must cope with old boards wider than the new one (Fertiliser: 4.9 m navy map board behind a 2.9 m new board) and new boards must not receive shadow bars
if (!/function wipeCentroid/.test(rep) || !/wipeCentroid\(o, b\.cx/.test(rep)) flag('sweep does not use the centroid wipe: an old board wider than its new board survives');
if (!/receiveShadow = false/.test(rep)) flag('new boards receive shadows: roof/wire shadows draw a dark bar through the text');
const mapObjs = JSON.parse(R('src/layout/mapData.json')).objects.filter((o) => o.prefix === 'new_sign' && o.rect);
let wide = 0; for (const o of mapObjs) { const nm = o.name.replace(/^Signboard:\s*/, ''); const row = boards.find((b) => b.place === nm && Math.hypot(b.x - o.cx, b.z - o.cz) < 3); if (row && o.rect.w > row.w + 0.2) wide++; }
log(`[3b] old map boards wider than their new board: ${wide} (all handled by the centroid wipe)`);

// ---- 4. baked sign-like names in models
const re = /sign|board|fascia|banner|plank|hoarding|nameplate/i;
const OKBAKED = { 'models/flower_stall.glb': 'plank_top is a counter plank', 'models/ration_shop_v2.glb': 'board_edge_t is a trim strip', 'models/school_props.glb': 'ss_plank bench plank', 'models/tubewell_v2.glb': 'board is a pump bench board',
  'props_ph/cardboard_box_01.glb': 'cardboard', 'props_ph/standing_chalkboard_01.glb': 'chalkboard prop, no shop wording', 'slim/signage_funny_indian_road_sign_3.glb': 'road sign', 'slim/signage_warning_signs_set.glb': 'road signs', 'slim/vendors_thela_street_food_stall.glb': 'wood texture name' };
function glbs(d, o = []) { for (const f of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, f.name); if (f.isDirectory()) glbs(p, o); else if (p.endsWith('.glb')) o.push(p); } return o; }
let baked = 0;
for (const p of glbs(path.join(ROOT, 'public/assets'))) {
  const rel = path.relative(path.join(ROOT, 'public/assets'), p); if (rel.startsWith('models_vendors/') || rel.startsWith('vehicles')) continue;
  let j; try { const b = fs.readFileSync(p); j = JSON.parse(b.slice(20, 20 + b.readUInt32LE(12)).toString()); } catch { continue; }
  const hits = new Set(); for (const n of j.nodes || []) if (n.name && re.test(n.name)) hits.add(n.name); for (const n of j.meshes || []) if (n.name && re.test(n.name)) hits.add(n.name); for (const n of j.materials || []) if (n.name && re.test(n.name)) hits.add(n.name);
  if (!hits.size) continue; baked++;
  if (OKBAKED[rel]) log(`    ${rel}: ${[...hits].join(', ')} -> not a shop board (${OKBAKED[rel]})`); else flag(`baked model ${rel} has sign-like parts: ${[...hits].join(', ')} (hide by name at load or confirm it is not a shop board)`);
}
log(`[4] models with sign-like names: ${baked}`);
console.log(flagged ? `\nsign-dup-audit: ${flagged} DUPLICATE(S) FLAGGED` : '\nsign-dup-audit: 0 duplicates');
process.exit(flagged ? 1 : 0);
