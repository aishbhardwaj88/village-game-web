#!/usr/bin/env node
/**
 * Disliked-tree check (bug bash row 36, 8 Dec). Node only. `node tools/dislike-tree-check.mjs`
 * Her order: the big abnormal dark faceted low-poly block trees (a trunk-less blob of glossy leaf-card shards, 4-5 m, beside houses and lane walls) go everywhere.
 * The culprit was src/plantClusters.js yard trees: public/assets/props_new/mango_tree.glb drawn as "neem" and "mango" (84 of them), plus shrub scans scaled 2-3x as
 * "guava" and "lemon" (42). Slim row crops_mango_tree (2) was the same family. This check reads the REAL placement data (it runs the real planner on the real map
 * and imports the slim / placed-props tables), measures each placed model's real triangle count and size from the .glb files, and FAILS when any tree-like placement is:
 *   a. a model on the DISLIKED list (props_new/mango_tree, slim/crops_mango_tree, slim/trees_acaciatree, banana models), or
 *   b. low-poly faceted: under 400 triangles with a 3 m+ extent at its placed size, or
 *   c. a scan shrub / bush stretched into a tree: a shrub model placed taller than 1.8 m, or
 *   d. a yard tree that is not the procedural neem, stands within 2 m of a wall, or within 4 m of a road edge.
 * It also verifies src/kit/yardNeems.json (the neems that replace them) is <= 84 long and every one is >= 2 m from walls and >= 4 m off roads.
 */
import { register } from 'node:module';
import fs from 'node:fs';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
register('data:text/javascript,' + encodeURIComponent(`export async function load(u,c,n){ if(u.endsWith('.json')){ const fs=await import('node:fs'); return {format:'module',shortCircuit:true,source:'export default '+fs.readFileSync(new URL(u),'utf8')}; } return n(u,c); }`));
globalThis.__DOPAHAR_LAYOUT = 'new';
const R = new URL('../', import.meta.url).pathname;
const L = await import(R + 'src/layout/layout.js');
const M = await import(R + 'src/mapRoads.js');
const A = await import(R + 'src/anchors.js');
const W = await import(R + 'src/mapCompoundWalls.js');
const S = await import(R + 'src/natureScatter.js');
const { SLIM_PLACEMENTS } = await import(R + 'src/slimPlacements.js');
const PN = await import(R + 'src/placedPropsNewData.js');
let V = null; try { V = await import(R + 'src/vegetation.js'); } catch (e) { /* keep-outs optional in node */ }

const fails = [];
const DISLIKED = /(^|\/)(mango_tree|crops_mango_tree|trees_acaciatree|banana[a-z_]*)\.glb$/;
await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
const cache = new Map();
async function measure(rel) { // { tris, h, wide } of the unscaled model in the file's own units
  if (cache.has(rel)) return cache.get(rel);
  const file = R + 'public/assets/' + rel; let out = null;
  if (fs.existsSync(file)) {
    const d = await io.read(file); let tris = 0; const mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
    for (const sc of d.getRoot().listScenes()) sc.traverse((n) => { const m = n.getMesh(); if (!m) return; const Wm = n.getWorldMatrix();
      for (const p of m.listPrimitives()) { const pos = p.getAttribute('POSITION'), idx = p.getIndices(); tris += (idx ? idx.getCount() : pos.getCount()) / 3;
        for (let i = 0; i < pos.getCount(); i++) { const v = pos.getElement(i, [0, 0, 0]);
          const c = [Wm[0] * v[0] + Wm[4] * v[1] + Wm[8] * v[2] + Wm[12], Wm[1] * v[0] + Wm[5] * v[1] + Wm[9] * v[2] + Wm[13], Wm[2] * v[0] + Wm[6] * v[1] + Wm[10] * v[2] + Wm[14]];
          for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], c[k]); mx[k] = Math.max(mx[k], c[k]); } } } });
    out = { tris: Math.round(tris), h: mx[1] - mn[1], wide: Math.max(mx[0] - mn[0], mx[2] - mn[2]) };
  }
  cache.set(rel, out); return out;
}

// NATURE table (src/natureModels.js) read as text: key -> { f, dir, h }
const natSrc = fs.readFileSync(R + 'src/natureModels.js', 'utf8');
const NAT = {}; { const body = natSrc.slice(natSrc.indexOf('export const NATURE'), natSrc.indexOf('/** Adds instanced'));
  for (const m of body.matchAll(/(\w+): \{ f: '([\w]+)'(?:, dir: '([\w]+)')?, h: ([\d.]+)/g)) NAT[m[1]] = { f: m[2], dir: m[3] || 'models_nature', h: +m[4] }; }

const rows = []; // { src, model, tris, h, wide, note }
function judge(srcName, rel, effH, effWide, extra = '') {
  return measure(rel).then((m) => {
    const tris = m ? m.tris : null;
    rows.push({ srcName, rel, tris, effH: +effH.toFixed(1), effWide: +effWide.toFixed(1), extra });
    if (DISLIKED.test(rel)) fails.push(`${srcName}: ${rel} is the disliked model (${tris} tris, ${effH.toFixed(1)} m tall) ${extra}`);
    if (m && tris < 400 && Math.max(effH, effWide) >= 3) fails.push(`${srcName}: ${rel} is low-poly faceted (${tris} tris) at ${Math.max(effH, effWide).toFixed(1)} m ${extra}`);
  });
}

// 1. the real planner: every plant the village scatter places, by key
const plan = JSON.parse(fs.readFileSync(R + 'src/kit/housesPlanData.json', 'utf8'));
const houses = plan.rows.map((r) => ({ x: r[1], z: r[2], ry: r[3], w: r[4], d: r[5] }));
const slimAll = []; for (const row of SLIM_PLACEMENTS) for (const it of row.items || []) slimAll.push({ x: it.x, z: it.z, key: row.key });
const env = S.envFromWorld({ L, M, V, houses, walls: W.MAP_COMPOUND_WALLS, anchors: { pond: A.pt('pond'), johad: A.pt('johad') }, avoid: slimAll });
const { byKey, stats } = S.planScatter(env);
for (const [key, list] of Object.entries(byKey)) {
  if (!list.length) continue; const n = NAT[key];
  if (!n) { fails.push(`scatter key '${key}' (${list.length} placed) has no model in NATURE`); continue; }
  const maxS = Math.max(...list.map((p) => p.scale || 1)), m = await measure(`${n.dir}/${n.f}.glb`);
  const effH = n.h * maxS, effWide = m && m.h ? m.wide / m.h * effH : effH;
  const shrubby = /shrub|bush/.test(key + n.f);
  if (shrubby || effH >= 1.5 || DISLIKED.test(`${n.dir}/${n.f}.glb`)) await judge(`scatter ${key} x${list.length}`, `${n.dir}/${n.f}.glb`, effH, effWide);
  if (shrubby && effH > 1.8) fails.push(`scatter ${key} x${list.length}: a shrub scan stretched into a ${effH.toFixed(1)} m tree`);
}
// d. yard trees
for (const t of stats.trees || []) if (t.kind !== 'neem') fails.push(`yard tree kind ${t.kind} at ${t.x.toFixed(1)},${t.z.toFixed(1)} (only the neem is allowed)`);

// 2. slim rows (hand-placed models): anything tree-like by name or by size
const SLIM_H = {}; { const src = fs.readFileSync(R + 'src/slimAssets.js', 'utf8'); for (const m of src.matchAll(/\['(\w+)', \{ h: ([\d.]+) \}\]/g)) SLIM_H[m[1]] = +m[2]; }
for (const row of SLIM_PLACEMENTS) {
  const n = (row.items || []).length; if (!n) continue;
  const rel = `slim/${row.key}.glb`, h = SLIM_H[row.key.replace(/^(crops|trees)_/, '')] ?? SLIM_H[row.key] ?? 0;
  const m = await measure(rel); const sc = Math.max(...row.items.map((i) => i.scale || 1));
  const effH = m && m.h ? (h || m.h) * sc : 0;
  if (/tree|bush|banana|palm|acacia|shrub/i.test(row.key) || effH >= 3) await judge(`slim ${row.key} x${n}`, rel, effH, m && m.h ? m.wide / m.h * effH : 0);
}
// 3. placed-props table
{ const seen = new Set(); for (const p of PN.PROPS) seen.add(p.f); for (const b of PN.BEDS) seen.add(b.f);
  for (const f of seen) { const sz = PN.SIZE[f] || {}; if (/tree|banana|mango/.test(f) || (sz.h || 0) >= 3) await judge(`props_new ${f}`, `props_new/${f}.glb`, sz.h || 0, sz.n || 0); } }
// 4. roadside natural trees (natureModels picks): acacia, bamboo, date, coconut
for (const k of ['acacia', 'bamboo', 'date', 'coconut']) if (NAT[k] && new RegExp(`'${k}'`).test(natSrc.slice(natSrc.indexOf('const picks')))) { const m = await measure(`${NAT[k].dir}/${NAT[k].f}.glb`); await judge(`roadside ${k}`, `${NAT[k].dir}/${NAT[k].f}.glb`, NAT[k].h, m && m.h ? m.wide / m.h * NAT[k].h : 0); }

// 5. the neems that replace them (src/kit/yardNeems.json)
{ const f = R + 'src/kit/yardNeems.json'; const neems = fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : [];
  const gen = (stats.trees || []).length;
  if (neems.length > 84) fails.push(`yardNeems.json has ${neems.length} (> 84, the old neem + mango count)`);
  if (neems.length !== gen) fails.push(`yardNeems.json (${neems.length}) disagrees with the planner (${gen}): run node tools/gen-yard-neems.mjs --write`);
  for (const t of neems) { if (M.drawnRoadClearance(t.x, t.z) < 4.0) fails.push(`yard neem ${t.x},${t.z} within 4 m of a road edge`);
    for (const h of houses) { const dx = t.x - h.x, dz = t.z - h.z; if (dx * dx + dz * dz > 400) continue; const c = Math.cos(h.ry), s = Math.sin(h.ry), lx = dx * c - dz * s, lz = dx * s + dz * c;
      if (Math.hypot(Math.max(0, Math.abs(lx) - h.w / 2), Math.max(0, Math.abs(lz) - h.d / 2)) < 2.0) { fails.push(`yard neem ${t.x},${t.z} within 2 m of a house wall`); break; } } }
  console.log(`yard neems ${neems.length} (old placements: 84 neem+mango glb, 42 guava+lemon scans)`); }

console.log('tree-like models the game places:'); for (const r of rows) console.log(`  ${r.srcName.padEnd(34)} ${String(r.rel).padEnd(36)} ${String(r.tris).padStart(5)} tris  ${r.effH} m tall x ${r.effWide} m wide`);
console.log('(procedural neem / peepal / mango / babool / eucalyptus in src/trees.js are leaf-atlas trees, not low-poly models, and are not listed)');
if (fails.length) { console.log('FAIL'); for (const f of [...new Set(fails)]) console.log('- ' + f); process.exit(1); }
console.log('PASS: no disliked, low-poly or stretched-shrub tree is placed anywhere');
