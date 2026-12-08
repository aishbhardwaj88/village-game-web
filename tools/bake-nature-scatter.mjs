// Bakes planScatter (src/natureScatter.js) to src/natureScatterBaked.json so initNature skips ~3.5 s of CPU per load.
// Run: node tools/bake-nature-scatter.mjs        (re-run after ANY map / layout / house / wall / slim-prop change)
// Check: node tools/nature-bake-check.mjs        (fails if the baked file is stale)
import { register } from 'node:module'; import fs from 'node:fs'; import crypto from 'node:crypto';
register('data:text/javascript,' + encodeURIComponent(`export async function load(u,c,n){ if(u.endsWith('.json')){ const fs=await import('node:fs'); return {format:'module',shortCircuit:true,source:'export default '+fs.readFileSync(new URL(u),'utf8')}; } return n(u,c); }`));
globalThis.__DOPAHAR_LAYOUT = 'new';
const R = new URL('../', import.meta.url).pathname;
export async function computePlan() {
  const L = await import(R + 'src/layout/layout.js'), M = await import(R + 'src/mapRoads.js'), A = await import(R + 'src/anchors.js'), W = await import(R + 'src/mapCompoundWalls.js'), S = await import(R + 'src/natureScatter.js');
  let V = null; try { V = await import(R + 'src/vegetation.js'); } catch (e) { console.warn('vegetation.js not loadable in node:', e.message); }
  const avoid = (await import(R + 'src/slimPlacements.js')).SLIM_PLACEMENTS.flatMap((row) => (row.items || []).map((it) => ({ x: it.x, z: it.z })));
  const plan0 = JSON.parse(fs.readFileSync(R + 'src/kit/housesPlanData.json', 'utf8'));
  const houses = plan0.rows.map((r) => ({ x: r[1], z: r[2], ry: r[3], w: r[4], d: r[5] }));
  const env = S.envFromWorld({ L, M, V, houses, walls: W.MAP_COMPOUND_WALLS, anchors: { pond: A.pt('pond'), johad: A.pt('johad') }, avoid });
  const t0 = performance.now(); const { byKey, stats } = S.planScatter(env);
  return { byKey, stats, ms: performance.now() - t0, vegetation: !!V };
}
if (import.meta.url === 'file://' + process.argv[1]) {
  const { byKey, stats, ms, vegetation } = await computePlan();
  const out = JSON.stringify({ byKey, stats });
  fs.writeFileSync(R + 'src/natureScatterBaked.json', out);
  console.log(`baked in ${ms.toFixed(0)} ms (vegetation ${vegetation}), ${(out.length / 1024).toFixed(1)} KB`);
}
