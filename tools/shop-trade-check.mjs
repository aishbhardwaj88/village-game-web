#!/usr/bin/env node
// Shop trade audit (3 Dec, art director: "shops are not what their names say"). For EVERY shop, stall, kiosk, cart and workshop prints the name,
// the painted signboard wording, the trade tradeOf() matched, the item kinds its stock really draws and the furniture it really builds, then
// FAILS when (a) the matched trade does not fit the name (keyword table NAME_RULES), (b) the trade's stock lacks the kinds a shop of that
// trade must show (TRADE_NEEDS), (c) a seating trade lacks its furniture (FURN_NEEDS), (d) a kiosk/cart sells goods that do not fit its name.
// Usage: node tools/shop-trade-check.mjs [--all] [--json]     exit 1 on any mismatch
import fs from 'node:fs';
import * as THREE from 'three';
import './missions-node-env.mjs';
globalThis.__DOPAHAR_LAYOUT = 'new';
const U = (p) => new URL(p, import.meta.url);
const map = JSON.parse(fs.readFileSync(U('../docs/layout/approved-map-2026-11-25.json')));
const { buildShops, tradeOf } = await import('../src/kit/shopsPlace.js');
const kitMod = await import('../src/kit/shopsKit.js');
const { stallGoodsOf, furnTap } = await import('../src/kit/shopsStock.js');
const { kindTap } = await import('../src/shopItems.js');
const { signNameFor } = await import('../src/kit/shopsSigns.js');

// ---- (a) the keyword table: lower-case name regex -> trades that fit. First rule that matches decides (specific before general).
const NAME_RULES = [
  [/dhaba|restaurant|eatery/, ['dhaba2', 'dhaba']],
  [/tea stall|chai|tea and|\btea\b/, ['dhaba2', 'dhaba']],
  [/samosa|snack|lassi/, ['dhaba2', 'dairy', 'sweets2']],
  [/halwai|jalebi/, ['sweets2', 'dhaba2']],
  [/medical|dawai|chemist|pharma/, ['medical']],
  [/mobile (shop|and|covers|accessories|recharge)|^mobile$|recharge|cyber/, ['mobile', 'cyber', 'electrical']],
  [/electrical/, ['electrical', 'mobile']],
  [/books and uniform/, ['stationery2']],
  [/saree|kapda|cloth|readymade|uniform/, ['cloth']],
  [/tailor|darzi/, ['tailor']],
  [/sweet|mithai|namkeen|rewari/, ['sweets2', 'dhaba2']],
  [/bakery/, ['bakery']],
  [/kirana|grocery|general store/, ['kirana2']],
  [/barber|salon/, ['barber']],
  [/bangles? and cosmetic/, ['bangle', 'cosmetics']],
  [/beauty|cosmetic/, ['cosmetics']],
  [/shoe|footwear|juta|chappal/, ['footwear']],
  [/cycle|puncture/, ['cycle']],
  [/tractor/, ['tractor']],
  [/hardware|paint/, ['hardware']],
  [/blacksmith/, ['smith']],
  [/carpenter/, ['carpenter']],
  [/utensil/, ['utensil']],
  [/bangle|manihari/, ['bangle']],
  [/jewel/, ['jeweller']],
  [/watch|clock/, ['watch']],
  [/optic/, ['optician']],
  [/photo/, ['photo']],
  [/stationery|book/, ['stationery', 'stationery2']],
  [/toy|kite/, ['toy']],
  [/gift/, ['gift']],
  [/plastic/, ['plastic']],
  [/pooja/, ['pooja']],
  [/spice|dry fruit|pickle|papad/, ['spices']],
  [/bag shop/, ['bag']],
  [/seed|fertili[sz]er/, ['seeds2']],
  [/atta|chakki/, ['chakki']],
  [/ration/, ['ration']],
  [/dairy|milk/, ['dairy']],
  [/tent/, ['electrical']],
  [/gas cylinder/, ['gas']],
  [/clinic|hospital|library|bank|cooperative|community hall|collection point/, ['office', 'dairy']],
];
// ---- (b) what a shop of this trade must show: each group needs at least one of its kinds in the drawn stock
const TRADE_NEEDS = {
  dhaba2: [['teaGlass', 'tumbler', 'mug'], ['kettle', 'degchi'], ['thali']],
  medical: [['medbox'], ['syrup', 'strip', 'bottle']],
  cloth: [['clothStack', 'bolt'], ['kurta', 'shirt', 'saree', 'dupatta']],
  tailor: [['bolt', 'clothStack']],
  mobile: [['phoneStand', 'phonebox'], ['cableBundle', 'phonebox', 'switchPlate']],
  cyber: [['phoneStand', 'phonebox']],
  sweets2: [['sweetsTray', 'mithaiBox']],
  bakery: [['bread', 'bun', 'cakeBox']],
  kirana2: [['chips', 'packet', 'tin', 'jar', 'namkeen']],
  barber: [['toiletry', 'soap']],
  cosmetics: [['toiletry', 'bindiCard', 'soap']],
  footwear: [['chappal', 'shoe']],
  cycle: [['tyreFlat', 'tubeRing', 'tyre'], ['pumpL', 'pump', 'bell', 'spannerL']],
  tractor: [['spannerL', 'hammerL']], smith: [['hammerL']], carpenter: [['sawL', 'hammerL']],
  hardware: [['nails', 'hammerL', 'sawL', 'bucket']], electrical: [['bulb', 'switchPlate', 'tubelightL']],
  utensil: [['thali', 'degchi', 'lota', 'tumbler']], bangle: [['bangleBox', 'bangleSet']], jeweller: [['goldRing', 'necklace', 'jewelBox']],
  watch: [['wristWatch', 'wallClock']], optician: [['glasses']], photo: [['notebooks', 'wallClock']], stationery: [['notebook', 'notebooks', 'penPot']],
  toy: [['ball', 'toyCar']], gift: [['mug', 'lamp', 'ball', 'penPot', 'wallClock', 'toyCar']], plastic: [['bucket', 'mug']], pooja: [['diya', 'agarbatti', 'pujaLamp']],
  spices: [['packet', 'pickle', 'tin', 'jar']], bag: [['bagItem']], seeds2: [['sack', 'seedBag', 'fertBag']], chakki: [['sack']], ration: [['sack']],
  dairy: [['milkpouch', 'tub', 'matka', 'jar', 'milkCan']], gas: [], stationery2: [['notebook', 'notebooks', 'penPot'], ['clothStack']],
};
// ---- (c) furniture a trade must build (labels come from FUR() calls in src/kit/shopsStock.js)
const FURN_NEEDS = {
  dhaba2: [['table', 'charpai'], ['bench', 'stool', 'chair'], ['chulha', 'tandoor'], ['kadhai', 'tava'], ['matka'], ['cash box'], ['utensil rack'], ['tea kettle']],
  barber: [['chair'], ['mirror']],
  tailor: [['sewing machine'], ['cloth bolts']],
  mobile: [['glass counter'], ['recharge board']],
  medical: [['medicine shelf']],
  cloth: [['hanging garments']],
  cycle: [['workbench']],
  gas: [['gas cylinders']],
};
// extra stock a name promises on top of its trade ("Bangles and cosmetics", "Electrical and mobile repair")
const NAME_EXTRA = [[/cosmetic|beauty/, ['toiletry', 'bindiCard', 'soap']], [/mobile/, ['phoneStand', 'phonebox', 'cableBundle']], [/uniform/, ['clothStack', 'shirt']]];
// ---- (d) kiosk / cart: name -> the goods set it must sell
const STALL_RULES = [[/fruit/, 'fruit'], [/vegetable|sabzi/, 'veg'], [/sugarcane/, 'cane'], [/newspaper/, 'news'], [/gola/, 'gola'], [/kulfi/, 'kulfi'], [/corn|bhutta/, 'corn'],
  [/chai|tea/, 'chai'], [/moongphali|chana|namkeen/, 'nuts'], [/rewari|gajak|sweet|jalebi/, 'sweet'], [/milk/, 'milk'], [/bangle/, 'bangle'], [/toy|balloon/, 'toy'], [/mobile/, 'mobile'],
  [/lassi|juice/, 'drink'], [/golgappa|samosa|snack|tikki|dosa|momos|pakora|chaat/, 'food']];

// ---- (e) HERO shops (3 Dec): the ones built outside shopsKit (main.js via src/shopGoods.js, src/farmSites.js, Blender scripts). Each needs goods kinds drawn by its stock builder
// (goodsTap) AND named parts in its builder source (python mesh names / farmSites function text), because trays, kadhais, kettles, scales and shelves are structure, not goods.
const { goodsTap, generalStoreGoods, teaStallGoods, halwaiGoods, dairyGoods, chemistGoods } = await import('../src/shopGoods.js');
const read = (p) => fs.readFileSync(U('../' + p), 'utf8');
const fnText = (src, name) => { const i = src.indexOf('export function ' + name); const j = src.indexOf('\nexport function ', i + 10); return src.slice(i, j < 0 ? undefined : j); };
const farm = read('src/farmSites.js');
const HERO = [
  { name: 'Gupta General Store', goods: generalStoreGoods, kinds: [['chips', 'namkeen'], ['biscuit'], ['soap'], ['jar', 'bottle']], parts: [['tools/blender/build_general_store.py', ['counter', 'shelf']]] },
  { name: 'Sharma Tea Stall', goods: teaStallGoods, kinds: [['biscuit', 'tea'], ['jar']], parts: [['tools/blender/build_tea_stall.py', ['kettle', 'glass', 'tray']]] },
  { name: 'Halwai', goods: halwaiGoods, kinds: [['laddoo', 'gulab', 'barfi'], ['jalebi'], ['samosa']], parts: [['tools/blender/build_halwai.py', ['kadhai', 'thali', 'bhatti']]] },
  { name: 'Dudh dairy', goods: dairyGoods, kinds: [['milkpouch', 'tub'], ['jar'], ['bucket'], ['matka']], parts: [['src/farmSites.js', ['milkCanGeos(']]], fn: 'createDudhDairy' },
  { name: 'Chemist', goods: chemistGoods, kinds: [['medbox'], ['syrup']], parts: [['src/farmSites.js', ['0.46, 0.025, 0.4']]], fn: 'createChemist' }, // the medicine shelf planks
  { name: 'Ration shop', goods: null, kinds: [], parts: [['tools/blender/build_ration_shop.py', ['sack', 'scale', 'taraju']]] }, // sacks, platform scale and taraju are modelled in Blender
];
const heroFails = [];
for (const h of HERO) {
  const got = new Set();
  if (h.goods) { goodsTap.on = got; try { h.goods(new THREE.Matrix4()); } finally { goodsTap.on = null; } }
  for (const grp of h.kinds) if (!grp.some((k) => got.has(k))) heroFails.push(`hero ${h.name}: stock lacks ${grp.join('|')}`);
  for (const [file, names] of h.parts) { const txt = h.fn ? fnText(read(file), h.fn) : read(file); for (const nm of names) if (!txt.includes(nm)) heroFails.push(`hero ${h.name}: ${file} has no '${nm}'`); }
  console.log(`hero ${h.name.padEnd(20)} kinds: ${[...got].sort().join(',') || '(modelled)'}`);
}
const group = buildShops(map);
const rects = group.userData.report.rects;
const tap = (fn) => { kindTap.on = new Set(); furnTap.on = new Set(); try { fn(); return { kinds: [...kindTap.on], furn: [...furnTap.on] }; } finally { kindTap.on = null; furnTap.on = null; } };
const rows = [], fails = [];
const fail = (r, why) => { fails.push(`${r.type.padEnd(9)} ${r.name} [${r.trade}]: ${why}`); r.fail.push(why); };
for (const r of rects) {
  const name = r.name, n = name.toLowerCase(), W = Math.round(r.w * 10) / 10, D = Math.round(r.d * 10) / 10, sign = signNameFor(name);
  if (/^(sqh|shed)\|/.test(name)) continue; // unnamed generic shell designs (house fillers), not shops
  const row = { name, sign, type: r.type, trade: '-', kinds: [], furn: [], fail: [] };
  let t;
  if (r.type === 'shopHouse') { const trade = tradeOf(name); row.trade = trade; t = tap(() => kitMod.shopHouse({ W, D, H: 7, shutterDown: false, balcony: 'rail', trade, seed: 3, lite: false })); }
  else if (r.type === 'shop') { const trade = tradeOf(name), front = trade === 'office' ? 'office' : (trade === 'dhaba' || trade === 'dhaba2') ? 'open' : 'shutter'; row.trade = trade; t = tap(() => kitMod.shop({ W, D, H: 3.6, front, shutterDown: false, trade, seed: 1, lite: false })); }
  else if (r.type === 'kiosk') { const goods = stallGoodsOf(name); row.trade = 'kiosk:' + (goods || 'crates'); t = tap(() => { for (const kind of ['gumti', 'stall']) kitMod.kiosk({ W: Math.min(W, 3.2), D: Math.min(D, 3.2), kind, seed: 2, goods, lite: false }); }); }
  else if (r.type === 'cart') { const goods = stallGoodsOf(name), food = /dosa|momos|tikki|corn|bhutta|chai|golgappa|chana/i.test(name); row.trade = 'cart:' + (goods || (food ? 'cook-top' : 'crates')); t = tap(() => kitMod.cart({ W: 2.4, D: 1.6, seed: 1, food, goods, lite: false })); }
  else { row.trade = 'shed'; rows.push(row); continue; }
  row.kinds = t.kinds; row.furn = t.furn;
  const has = (arr, set) => set.some((k) => arr.includes(k));
  if (r.type === 'kiosk' || r.type === 'cart') {
    const want = (STALL_RULES.find(([re]) => re.test(n)) || [])[1], got = stallGoodsOf(name);
    if (want && got !== want && !(want === 'chai' && got === 'food')) fail(row, `name wants '${want}' goods but stall sells '${got}'`);
    if (!row.kinds.length) fail(row, 'stall draws no goods');
  } else {
    const rule = NAME_RULES.find(([re]) => re.test(n));
    if (!rule) fail(row, 'no keyword rule covers this name (add one to NAME_RULES)');
    else if (!rule[1].includes(row.trade)) fail(row, `trade '${row.trade}' does not fit the name (expects ${rule[1].join('|')})`);
    if (row.trade !== 'office') {
      if (!TRADE_NEEDS[row.trade]) fail(row, 'no stock kinds defined for this trade');
      else for (const grp of TRADE_NEEDS[row.trade]) if (!has(row.kinds, grp)) fail(row, `stock lacks ${grp.join('|')}`);
    }
    for (const [re, grp] of NAME_EXTRA) if (re.test(n) && !has(row.kinds, grp)) fail(row, `name promises ${grp.join('|')} but stock has none`);
    for (const grp of FURN_NEEDS[row.trade] || []) if (!has(row.furn, grp)) fail(row, `furniture lacks ${grp.join('|')}`);
  }
  rows.push(row);
}
for (const f of heroFails) fails.push(f);
if (process.argv.includes('--json')) { console.log(JSON.stringify({ rows, fails })); process.exit(fails.length ? 1 : 0); }
const cnt = {}; for (const r of rows) cnt[r.trade] = (cnt[r.trade] || 0) + 1;
console.log(`shops audited: ${rows.length}`);
console.log('--- shops per trade:', Object.entries(cnt).sort().map(([k, v]) => `${k}=${v}`).join(' '));
if (process.argv.includes('--all')) for (const r of rows) console.log(`${r.type.padEnd(9)} ${r.name} | sign: ${r.sign} | trade: ${r.trade} | kinds: ${r.kinds.join(',')} | furniture: ${r.furn.join(',')}${r.fail.length ? ' | FAIL ' + r.fail.length : ''}`);
console.log(`--- mismatches (${fails.length}):`); for (const f of fails) console.log('  ' + f);
console.log(fails.length ? `FAIL: ${fails.length} mismatches` : 'PASS: 0 mismatches');
process.exit(fails.length ? 1 : 0);
