#!/usr/bin/env node
// Shop stock coverage audit (2 Dec): lists EVERY shop, stall, kiosk, thela cart, shed and the hand-placed hero shops, and for each the trade,
// whether it gets stock, the triangle count of that stock (full design vs the shell alone, measured by src/kit/shopsKit.js stockSwitch),
// the LITE (mid-distance) stock layer, and the distance at which the full stock and the LITE stock vanish.
// Usage: node tools/shop-coverage-check.mjs [--all] [--json]     exit 1 when a shop has no stock or a stock tier is over the 4k triangle cap
import fs from 'node:fs';
import './missions-node-env.mjs';
globalThis.__DOPAHAR_LAYOUT = 'new';
const U = (p) => new URL(p, import.meta.url);
const map = JSON.parse(fs.readFileSync(U('../docs/layout/approved-map-2026-11-25.json')));
const { buildShops, tradeOf } = await import('../src/kit/shopsPlace.js');
const kitMod = await import('../src/kit/shopsKit.js');
const { stallGoodsOf, STOCKED } = await import('../src/kit/shopsStock.js');
const { LAND_QUALITY } = await import('../src/kit/landQuality.js');
const CAP = 4000;
const tris = (geo) => Object.values(geo).reduce((n, g) => n + (g.index ? g.index.count : g.attributes.position.count) / 3, 0);
const build = (fn, args, lite, stock) => { kitMod.stockSwitch(stock); try { return tris(fn({ ...args, lite }).geo); } finally { kitMod.stockSwitch(true); } };
const group = buildShops(map);
const rects = group.userData.report.rects;
const near = LAND_QUALITY.shopNearM, mid = LAND_QUALITY.shopMidM;
const rows = [];
for (const r of rects) {
  const name = r.name, W = Math.round(r.w * 10) / 10, D = Math.round(r.d * 10) / 10;
  let row = { name, type: r.type, trade: '-', stock: 0, liteStock: 0, total: 0, noStock: false };
  if (r.type === 'shopHouse') {
    const trade = tradeOf(name), a = { W, D, H: 7, shutterDown: false, balcony: 'rail', trade, seed: 3 };
    const on = build(kitMod.shopHouse, a, false, true), off = build(kitMod.shopHouse, a, false, false);
    const lon = build(kitMod.shopHouse, a, true, true), loff = build(kitMod.shopHouse, a, true, false);
    row = { ...row, trade, total: on, stock: on - off, liteStock: lon - loff };
  } else if (r.type === 'shop') {
    const trade = tradeOf(name), front = trade === 'office' ? 'office' : (trade === 'dhaba' || trade === 'dhaba2') ? 'open' : 'shutter';
    const a = { W, D, H: 3.6, front, shutterDown: false, trade, seed: 1 };
    const on = build(kitMod.shop, a, false, true), off = build(kitMod.shop, a, false, false);
    const lon = build(kitMod.shop, a, true, true), loff = build(kitMod.shop, a, true, false);
    row = { ...row, trade, total: on, stock: on - off, liteStock: lon - loff };
  } else if (r.type === 'kiosk') {
    const goods = stallGoodsOf(name), best = { stock: 0, total: 0, liteStock: 0 };
    for (const kind of ['gumti', 'stall']) {
      const a = { W: Math.min(W, 3.2), D: Math.min(D, 3.2), kind, seed: 2, goods };
      const on = build(kitMod.kiosk, a, false, true), off = build(kitMod.kiosk, a, false, false), lon = build(kitMod.kiosk, a, true, true), loff = build(kitMod.kiosk, a, true, false);
      if (on - off >= best.stock) { best.stock = on - off; best.total = on; best.liteStock = lon - loff; }
    }
    row = { ...row, trade: 'kiosk:' + (goods || 'crates'), ...best };
  } else if (r.type === 'cart') {
    const goods = stallGoodsOf(name), food = /dosa|momos|tikki|corn|bhutta|chai|golgappa|chana/i.test(name), a = { W: 2.4, D: 1.6, seed: 1, food, goods };
    const on = build(kitMod.cart, a, false, true), off = build(kitMod.cart, a, false, false), lon = build(kitMod.cart, a, true, true), loff = build(kitMod.cart, a, true, false);
    row = { ...row, trade: 'cart:' + (goods || (food ? 'cook-top' : 'crates')), total: on, stock: on - off, liteStock: lon - loff };
  } else { row = { ...row, trade: 'shed (open, no goods)' }; }
  row.fullCutM = row.stock > 0 ? near : 0;
  row.liteCutM = row.liteStock > 0 ? mid : row.stock > 0 ? near : 0;
  row.civic = row.trade === 'office'; // bank, clinic, library, hospital, co-operative, hall: desk and almirah by design, not shops
  row.noStock = r.type !== 'shed' && !row.civic && row.stock <= 0;
  rows.push(row);
}
// hand-placed hero shops (src/main.js, src/bazaar.js, src/farmSites.js): stock is a printed-goods mesh, always drawn (no distance cut).
globalThis.document ||= { createElement: () => ({ getContext: () => new Proxy({}, { get: () => () => ({}) }), width: 0, height: 0 }) };
const hero = [];
try {
  const G = await import('../src/shopGoods.js');
  const T = await import('three');
  const m4 = new T.Matrix4();
  const t = (m) => m.geometry.index ? m.geometry.index.count / 3 : m.geometry.attributes.position.count / 3;
  hero.push(['Gupta general store (main.js)', t(G.generalStoreGoods(m4))], ['Sharma tea stall (main.js)', t(G.teaStallGoods(m4))], ['Halwai (main.js)', t(G.halwaiGoods(m4))],
    ['Dudh dairy (farmSites.js)', t(G.dairyGoods())], ['Chemist (farmSites.js)', t(G.chemistGoods())], ['Ration shop (rationGoods)', t(G.rationGoods(m4))]);
} catch (e) { hero.push(['hero goods not measurable in node: ' + e.message.slice(0, 80), 0]); }
if (process.argv.includes('--json')) { console.log(JSON.stringify({ rows, hero })); process.exit(0); }
const by = (k) => rows.reduce((o, r) => { o[r[k]] = (o[r[k]] || 0) + 1; return o; }, {});
const sum = (f) => rows.reduce((n, r) => n + f(r), 0);
console.log(`shops audited: ${rows.length} (${JSON.stringify(by('type'))}); quality '${LAND_QUALITY.name}': full stock to ${near} m, LITE layer to ${mid} m`);
console.log('--- no stock at all (not a shed):'); for (const r of rows.filter((x) => x.noStock)) console.log(`  ${r.type.padEnd(9)} ${r.name} [${r.trade}]`);
console.log('--- civic offices (desk only by design, not shops):', rows.filter((x) => x.civic).map((x) => x.name).join(' | '));
console.log('--- full stock vanishes under 40 m:', near < 40 ? 'ALL (quality ' + LAND_QUALITY.name + ')' : 'none under this quality (the light preset cuts at 35 m)');
console.log('--- LITE layer missing (stock disappears at ' + near + ' m, nothing beyond):'); for (const r of rows.filter((x) => x.stock > 0 && x.liteStock <= 0)) console.log(`  ${r.type.padEnd(9)} ${r.name} [${r.trade}]`);
console.log('--- stock over the ' + CAP + ' triangle cap:'); for (const r of rows.filter((x) => x.stock > CAP).sort((a, b) => b.stock - a.stock)) console.log(`  ${String(Math.round(r.stock)).padStart(6)} tris  ${r.type.padEnd(9)} ${r.name} [${r.trade}]  (design ${Math.round(r.total)})`);
console.log('--- hero shops (always drawn):'); for (const [n, v] of hero) console.log(`  ${String(Math.round(v)).padStart(6)} tris  ${n}`);
console.log(`TOTAL: stock ${Math.round(sum((r) => r.stock))} tris (shopsPlace shops, full tier), designs ${Math.round(sum((r) => r.total))}, LITE stock ${Math.round(sum((r) => r.liteStock))}, hero ${Math.round(hero.reduce((n, h) => n + h[1], 0))}`);
if (process.argv.includes('--all')) for (const r of rows) console.log(`  ${r.type.padEnd(9)} ${String(Math.round(r.stock)).padStart(6)} stock ${String(Math.round(r.liteStock)).padStart(5)} lite ${String(Math.round(r.total)).padStart(6)} design  ${r.name} [${r.trade}]`);
const bad = rows.filter((x) => x.noStock || x.stock > CAP);
console.log(bad.length ? `FAIL: ${bad.length} shops with no stock or over cap` : 'PASS: every shop is stocked and under the cap');
process.exit(bad.length ? 1 : 0);
