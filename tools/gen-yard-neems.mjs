#!/usr/bin/env node
// Writes src/kit/yardNeems.json: the yard neems (bug bash row 36) planned by src/plantClusters.js on the real map, in the same shape as landShadeTrees.json.
// Usage: node tools/gen-yard-neems.mjs [--write]   (prints the count; --write saves the table that src/kit/landTrees.js draws)
import { register } from 'node:module';
import fs from 'node:fs';
register('data:text/javascript,' + encodeURIComponent(`export async function load(u,c,n){ if(u.endsWith('.json')){ const fs=await import('node:fs'); return {format:'module',shortCircuit:true,source:'export default '+fs.readFileSync(new URL(u),'utf8')}; } return n(u,c); }`));
globalThis.__DOPAHAR_LAYOUT = 'new';
const R = new URL('../', import.meta.url).pathname;
const L = await import(R + 'src/layout/layout.js');
const M = await import(R + 'src/mapRoads.js');
const A = await import(R + 'src/anchors.js');
const W = await import(R + 'src/mapCompoundWalls.js');
const S = await import(R + 'src/natureScatter.js');
const { SLIM_PLACEMENTS } = await import(R + 'src/slimPlacements.js');
let V = null; try { V = await import(R + 'src/vegetation.js'); } catch (e) { /* node keep-outs optional */ }
const plan = JSON.parse(fs.readFileSync(R + 'src/kit/housesPlanData.json', 'utf8'));
const houses = plan.rows.map((r) => ({ x: r[1], z: r[2], ry: r[3], w: r[4], d: r[5] }));
const slimAll = []; for (const row of SLIM_PLACEMENTS) for (const it of row.items || []) slimAll.push({ x: it.x, z: it.z, key: row.key });
const env = S.envFromWorld({ L, M, V, houses, walls: W.MAP_COMPOUND_WALLS, anchors: { pond: A.pt('pond'), johad: A.pt('johad') }, avoid: slimAll });
const { stats } = S.planScatter(env);
const out = stats.trees.map((t) => ({ x: +t.x.toFixed(2), z: +t.z.toFixed(2), kind: 'neem', d: 6.5, h: 7.5, for: 'yard neem' }));
console.log(`yard neems: ${out.length}`);
if (process.argv.includes('--write')) { fs.writeFileSync(R + 'src/kit/yardNeems.json', JSON.stringify(out) + '\n'); console.log('wrote src/kit/yardNeems.json'); }
