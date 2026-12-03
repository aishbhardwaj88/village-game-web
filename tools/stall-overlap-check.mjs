#!/usr/bin/env node
// Stall overlap audit (3 Dec): footprints of every stall / thela / cart / kiosk / shop must keep a clear gap (default 1.2 m between stalls, 0 m touching for shops).
// Sources: shops report rects (src/kit/shopsPlace.js, after the road push and the stall nudge), model carts (src/vendorModels.js).
// vendors2 stalls pick their own free ground at runtime (findSite) so they cannot overlap anything static; not listed.
// Usage: node tools/stall-overlap-check.mjs [--gap 1.2] [--list]     exit 1 when any stall-to-stall overlap remains
import fs from 'node:fs';
import './missions-node-env.mjs';
globalThis.__DOPAHAR_LAYOUT = 'new';
const U = (p) => new URL(p, import.meta.url);
const map = JSON.parse(fs.readFileSync(U('../docs/layout/approved-map-2026-11-25.json')));
const gapArg = process.argv.indexOf('--gap'); const GAP = gapArg > 0 ? +process.argv[gapArg + 1] : 1.2;
const { buildShops } = await import('../src/kit/shopsPlace.js');
const { bodyOf, isStallType, separation } = await import('../src/kit/stallApart.js');
const group = buildShops(map);
const items = [];
// built body, not the map plot: kiosk = min(W,3.2) - 0.3 (max 2.6) x min(D,3.2) - 0.4 (max 1.8) plus a 0.1 m plinth lip each side (src/kit/shopsKit.js kiosk); cart = 2.0 x 1.0 bed plus wheels = 2.0 x 1.3
for (const r of group.userData.report.rects) { if (r.type === 'shed') continue; items.push({ src: 'shops', kind: r.type, name: r.name, x: r.x, z: r.z, ry: r.ry, ...bodyOf(r.type, r.w, r.d) }); }
// src/vendors.js thelas are old-layout only (main.js: !isNewLayout), not audited here
const msrc = fs.readFileSync(U('../src/vendorModels.js'), 'utf8');
for (const m of msrc.matchAll(/id: '(\w+)'.*?front: '([+-][xz])', x: (-?[\d.]+), z: (-?[\d.]+), yaw: (-?[\d.]+)/g)) {
  const side = m[2][1] === 'x'; items.push({ src: 'vendorModels', kind: 'cart', name: m[1], x: +m[3], z: +m[4], ry: +m[5], w: side ? 1.2 : 2.0, d: side ? 2.0 : 1.2 }); // approx footprint of the CC BY cart models (about 2.0 x 1.2)
}
const isStall = (o) => isStallType(o.kind);
const bad = [];
for (let i = 0; i < items.length; i++) for (let j = i + 1; j < items.length; j++) {
  const a = items[i], b = items[j]; if (!isStall(a) && !isStall(b)) continue;
  if (Math.hypot(a.x - b.x, a.z - b.z) > 30) continue;
  const s = separation(a, b).s, need = isStall(a) && isStall(b) ? GAP : 0;
  if (s < need - 1e-6) bad.push({ a, b, s, need });
}
const stallStall = bad.filter((v) => isStall(v.a) && isStall(v.b)), stallShop = bad.filter((v) => !(isStall(v.a) && isStall(v.b)));
console.log(`footprints: ${items.length} (${items.filter(isStall).length} stalls/thelas/carts/kiosks); stall-to-stall closer than ${GAP} m: ${stallStall.length}; stall inside a shop/house footprint: ${stallShop.length}`);
for (const v of [...stallStall, ...stallShop]) console.log(`  ${v.a.kind} ${v.a.name} (${v.a.x.toFixed(1)},${v.a.z.toFixed(1)}) vs ${v.b.kind} ${v.b.name} (${v.b.x.toFixed(1)},${v.b.z.toFixed(1)}): gap ${v.s.toFixed(2)} m`);
process.exit(stallStall.length ? 1 : 0);
