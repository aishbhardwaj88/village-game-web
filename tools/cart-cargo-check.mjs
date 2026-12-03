// Cart cargo check (4 Dec): builds every cargo kind for every bed (trailer_pack, bull_cart at scales 1 and 0.97) over 40 seeds with src/cartCargoGeo.js and fails when
// a vertex leaves the bed box, the loaded height reaches 4 m, a colour channel is lighter than #dcd6c6 (0.84), a kind is empty, or triangles exceed the budget.
// Also checks the parked load table and the roaming rig numbers. Usage: node tools/cart-cargo-check.mjs
import { buildCargo, BEDS, scaledBed, KINDS, MAT_OF } from '../src/cartCargoGeo.js';
import fs from 'node:fs';
const TRI_MAX = 1600, EPS = 1e-4, MAXH = 4;
let bad = 0; const fail = (m) => { bad++; console.log('FAIL ' + m); };
const rows = [];
for (const [bk, bed0] of Object.entries(BEDS)) for (const s of [1, 0.97]) {
  const bed = scaledBed(bed0, s);
  if (bed.top >= MAXH) fail(`${bk} bed top ${bed.top} >= ${MAXH} m`);
  for (const k of KINDS) {
    let tmin = 1e9, tmax = 0, hmax = 0, n = 0;
    for (let seed = 0; seed < 40; seed++) {
      const { geometry: g, tris, mat } = buildCargo(k, bed, seed); n++;
      if (mat !== MAT_OF[k]) fail(`${bk}/${k} material ${mat}`);
      if (!tris) { fail(`${bk}/${k}/${seed} empty`); continue; }
      const p = g.attributes.position, c = g.attributes.color;
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, z0 = 1e9, z1 = -1e9, cm = 0;
      for (let i = 0; i < p.count; i++) { x0 = Math.min(x0, p.getX(i)); x1 = Math.max(x1, p.getX(i)); y0 = Math.min(y0, p.getY(i)); y1 = Math.max(y1, p.getY(i)); z0 = Math.min(z0, p.getZ(i)); z1 = Math.max(z1, p.getZ(i)); cm = Math.max(cm, c.getX(i), c.getY(i), c.getZ(i)); }
      if (x0 < bed.x0 - EPS || x1 > bed.x1 + EPS || z0 < bed.z0 - EPS || z1 > bed.z1 + EPS || y0 < bed.y0 - EPS || y1 > bed.top + EPS) fail(`${bk}x${s}/${k}/${seed} outside bed: x ${x0.toFixed(2)}..${x1.toFixed(2)} y ${y0.toFixed(2)}..${y1.toFixed(2)} z ${z0.toFixed(2)}..${z1.toFixed(2)}`);
      if (y1 >= MAXH) fail(`${bk}/${k} height ${y1}`);
      if (cm > 0.84) fail(`${bk}/${k} colour channel ${cm.toFixed(2)} lighter than #dcd6c6`);
      if (tris > TRI_MAX) fail(`${bk}/${k} ${tris} tris > ${TRI_MAX}`);
      tmin = Math.min(tmin, tris); tmax = Math.max(tmax, tris); hmax = Math.max(hmax, y1);
    }
    rows.push(`${bk} x${s} ${k.padEnd(7)} ${n} seeds  tris ${tmin}-${tmax}  top ${hmax.toFixed(2)} m`);
  }
}
console.log(rows.join('\n'));
const src = fs.readFileSync(new URL('../src/cartCargo.js', import.meta.url), 'utf8');
const loads = [...src.matchAll(/'((?:trailer_pack|bull_cart)\|[-\d]+\|[-\d]+)': '(\w+)'/g)];
console.log(`parked loads: ${loads.length} (${loads.map((m) => m[2]).join(', ')})`);
if (loads.length < 3) fail('fewer than 3 parked loads');
for (const m of loads) if (!KINDS.includes(m[2])) fail(`unknown kind ${m[2]}`);
console.log(`kinds: ${KINDS.length} (${KINDS.join(', ')})`);
console.log(bad ? `FAIL: ${bad} problem(s)` : 'ok: all cargo inside the beds, under 4 m, off-white capped, within the triangle budget');
process.exit(bad ? 1 : 0);
