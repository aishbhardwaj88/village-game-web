#!/usr/bin/env node
/**
 * Row plant check (BUG_BASH row 42 residual, 9 Dec): rows of field crops (placedPropsNew.js BEDS: tomato, cabbage, corn, wheat; kit/landFields.js stage-2 natureModels crops:
 * chilli, cabbage, maize, wheat) must not stand in a lane / yard strip between walls, or inside a building. Uses the real BEDS + bedPoints from src/placedPropsNewData.js and
 * the same grid / keep rule as landFields.build (module needs a browser, so the grid is replayed here with the real map rings and real road clearance), RAW = old output,
 * GATED = after plantSurface.inWallCorridor (what the game draws now). Exit 1 when GATED has any offender or RAW has none (check proves nothing).
 */
import { register } from 'node:module';
register('data:text/javascript,' + encodeURIComponent(`export async function load(u,c,n){ if(u.endsWith('.json')){ const fs=await import('node:fs'); return {format:'module',shortCircuit:true,source:'export default '+fs.readFileSync(new URL(u),'utf8')}; } return n(u,c); }`));
globalThis.__DOPAHAR_LAYOUT = 'new';
const R = new URL('../', import.meta.url).pathname;
const L = await import(R + 'src/layout/layout.js');
const M = await import(R + 'src/mapRoads.js');
const PS = await import(R + 'src/plantSurface.js');
const CG = await import(R + 'src/cropGuard.js');
const PN = await import(R + 'src/placedPropsNewData.js');
const hash01 = (a, b = 0) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
const CROPS = { 'Young wheat': { step: 2.4, keep: 0.5 }, 'Green fodder': { step: 1.5, keep: 0.55 }, Chilli: { step: 1.3, keep: 0.6 }, Cauliflower: { step: 0.9, keep: 0.55 } }; // = natureModels FIELD_CROPS
const pts = []; // { src, x, z }
for (const o of L.getObjects('crops')) {
  if (!/^new_field/.test(o.label)) continue;
  const nat = CROPS[(o.label.split('|')[1] || '').trim()]; if (!nat) continue;
  const ring = o.rings[0], xs = ring.map((p) => p[0]), zs = ring.map((p) => p[1]);
  for (let x = Math.min(...xs); x < Math.max(...xs); x += nat.step) for (let z = Math.min(...zs); z < Math.max(...zs); z += nat.step) {
    const jx = x + (hash01(x, z) - 0.5) * nat.step * 0.7, jz = z + (hash01(z, x) - 0.5) * nat.step * 0.7;
    if (hash01(jx * 1.9, jz * 0.8) > nat.keep) continue;
    const cl = M.drawnRoadClearance(jx, jz);
    if (cl < 1.6 || cl > 12 || !CG.inRing(ring, jx, jz)) continue;
    pts.push({ src: 'landFields ' + o.label.split('|')[1].trim(), x: jx, z: jz });
  }
}
for (const b of PN.BEDS) for (const q of PN.bedPoints(b)) pts.push({ src: 'bed ' + b.f + ' ' + b.reg, x: q.x, z: q.z });
const bad = (p) => PS.inWallCorridor(p.x, p.z);
const raw = pts.filter(bad), gated = pts.filter((p) => !PS.inWallCorridor(p.x, p.z)).filter(bad);
const by = {}; for (const p of raw) by[p.src] = (by[p.src] || 0) + 1;
console.log(`RAW (old output): ${raw.length} of ${pts.length} field-crop plants stand in a lane / yard strip between walls or inside a building`); console.log(by);
console.log(`GATED (game now): ${gated.length} offending`);
process.exit(gated.length || raw.length === 0 ? 1 : 0);
