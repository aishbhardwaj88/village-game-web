#!/usr/bin/env node
// Static people audit (3 Dec): every shop, stall, kiosk and cart that tools/shop-coverage-check.mjs lists, and whether a keeper / vendor stands in it.
// Checks per person: inside their own shop footprint (shops: behind the counter, clear of walls, counter, back shelves and dhaba tables), not inside any
// OTHER shop's footprint, not on a road band. Reports counts per kind and the shops with nobody (closed shutters and open sheds are listed, not failures).
// Usage: node tools/people-coverage-check.mjs [--list]      exit 1 when a shop that should have a keeper has none or a person fails a check
import fs from 'node:fs';
import './missions-node-env.mjs';
globalThis.__DOPAHAR_LAYOUT = 'new';
const U = (p) => new URL(p, import.meta.url);
const map = JSON.parse(fs.readFileSync(U('../docs/layout/approved-map-2026-11-25.json')));
const { buildShops, tradeOf } = await import('../src/kit/shopsPlace.js');
const { makeRoadIndex } = await import('../src/kit/landLayout.js');
const { TINTS, TINT_MAX, MAX_VIS, BASES } = await import('../src/staticPeople.js');
const group = buildShops(map);
const rects = group.userData.report.rects;
const roads = makeRoadIndex(map.roads);
const R = 0.25, T = 0.23;
const toLocal = (r, x, z) => { const c = Math.cos(r.ry), s = Math.sin(r.ry), dx = x - r.x, dz = z - r.z; return [dx * c - dz * s, dx * s + dz * c]; };
const bad = [], noKeeper = [], closed = [], sheds = [], count = { keeper: 0, vendor: 0, customer: 0 }, byType = {}, withKeeper = {};
let shopsTotal = 0, shopsWith = 0;
for (const r of rects) {
  const ppl = r.people || [];
  const isShed = r.type === 'shed';
  if (!isShed) { shopsTotal++; byType[r.type] = (byType[r.type] || 0) + 1; }
  const keepers = ppl.filter((p) => p.role === 'keeper' || p.role === 'vendor');
  for (const p of ppl) count[p.role] = (count[p.role] || 0) + 1;
  if (isShed) { sheds.push(r.name); continue; }
  if (keepers.length) { shopsWith++; withKeeper[r.type] = (withKeeper[r.type] || 0) + 1; } else { const trade = tradeOf(r.name); (/office/.test(trade) ? noKeeper : closed).push(`${r.type} ${r.name} [${trade}] ${r.w.toFixed(1)}x${r.d.toFixed(1)}`); }
  for (const p of ppl) {
    const [lx, lz] = toLocal(r, p.x, p.z), tag = `${r.type} ${r.name} (${p.role})`;
    if (Math.abs(lx - p.lx) > 0.01 || Math.abs(lz - p.lz) > 0.01) bad.push(`${tag}: world to local mismatch`);
    if (p.role === 'customer') { // outside, on the street side of the front, still inside the plot's own width
      if (Math.abs(lx) > r.w / 2) bad.push(`${tag}: customer beyond the shop width`);
    } else if (r.type === 'shop' || r.type === 'shopHouse') {
      const house = r.type === 'shopHouse', otla = house ? Math.min(1.1, r.d * 0.16) : Math.min(1.0, r.d * 0.18), fz = r.d / 2 - otla, w = r.w - 2 * T;
      const zFront = fz - T / 2, zBack = house ? -r.d / 2 + T + Math.max(0, r.d - otla - 4.2) : -r.d / 2 + T, trade = tradeOf(r.name);
      if (Math.abs(lx) > w / 2 - R) bad.push(`${tag}: within ${R} m of a side wall (lx ${lx.toFixed(2)})`);
      if (lz > fz - 0.01 && trade !== 'dhaba' && trade !== 'dhaba2') { if (lz > r.d / 2 - 0.1 || Math.abs(lx) > r.w / 2 - 0.3) bad.push(`${tag}: closed-shop keeper off the otla`); continue; } // shutter down: minds the shop from the otla
      if (trade === 'dhaba' || trade === 'dhaba2') { if (lz < fz || lz > r.d / 2 - 0.1) bad.push(`${tag}: dhaba cook not on the otla`); continue; }
      if (lz - zBack < R + 0.05) bad.push(`${tag}: too near the back wall`);
      if (trade === 'office') { const dz = zBack + (zFront - zBack) * 0.45; if (Math.abs(lx) < 0.7 + R && lz > dz - 0.35 - R) bad.push(`${tag}: inside the desk`); continue; }
      const w2 = w, cxC = w2 * 0.1, cw = w2 * 0.6, cz = zFront - 0.55;
      if (Math.abs(lx - cxC) < cw / 2 + R && lz > cz - 0.28 - R) bad.push(`${tag}: inside the counter (lz ${lz.toFixed(2)} vs counter back ${(cz - 0.28).toFixed(2)})`);
      if (lz < zBack + 0.45 + R) bad.push(`${tag}: inside the back shelves`);
      if (lx - zBack < 0) { /* never */ }
    } else if (r.type === 'kiosk') {
      if (Math.abs(lx) > r.w / 2 || Math.abs(lz) > r.d / 2 + 0.1) bad.push(`${tag}: outside the kiosk plot`);
    }
    // never inside another shop, never on a road band
    for (const o of rects) {
      if (o === r || o.type === 'shed') continue;
      const [ox, oz] = toLocal(o, p.x, p.z); if (Math.abs(ox) < o.w / 2 && Math.abs(oz) < o.d / 2) { bad.push(`${tag}: inside ${o.name}`); break; }
    }
    const cl = roads.clearance(p.x, p.z); if (cl < -0.05) bad.push(`${tag}: ${(-cl).toFixed(2)} m into a road`);
  }
}
const tintOk = TINTS.every((h) => { const c = parseInt(h.slice(1), 16); return Math.max(c >> 16, (c >> 8) & 255, c & 255) / 255 <= TINT_MAX + 1e-6; });
const tris = 2000;
console.log(`shops, stalls, kiosks, carts audited: ${shopsTotal} ${JSON.stringify(byType)}; with a keeper or vendor: ${shopsWith} ${JSON.stringify(withKeeper)}`);
console.log(`people placed: keepers ${count.keeper}, vendors ${count.vendor}, customers ${count.customer}; sheds with nobody (open, no counter): ${sheds.length} (${sheds.join(' | ')})`);
console.log(`bases ${BASES.length}, max drawn at once ${MAX_VIS} x ~${tris} tris = ${MAX_VIS * tris} tris, 12 draw calls at most; tint palette max channel ok: ${tintOk}`);
console.log(`--- shutter down over the only opening (closed, nobody at the counter): ${closed.length}`); for (const c of closed) console.log('  ' + c);
console.log(`--- offices with no clerk: ${noKeeper.length}`); for (const c of noKeeper) console.log('  ' + c);
console.log(`--- position failures: ${bad.length}`); for (const b of bad) console.log('  ' + b);
process.exit(bad.length || noKeeper.length ? 1 : 0);
