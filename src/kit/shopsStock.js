/**
 * Trade stock for the new-layout shops (24 Nov playtest: "shops are empty inside"). Called from shopsKit.interior() for every
 * trade listed in STOCKED; the shell (floor, lining) is already drawn. Goods are real-shaped items from src/shopItems.js
 * (chappals, shoes, folded cloth, hanging kurtas, bangle sets, steel pots, tools, tyres, sacks, jars ...) textured from the shared goods atlas, plus printed
 * shelf pictures for the packed back rows; they go into one 'goods' part per design (ONE extra batched mesh for all shops: +1 draw call). Structure
 * (planks, counters, crates, rails) stays in concrete / wood / rust. No brands, generic names only.
 * Frame: x across the shop, z from zBack (shelf wall) to zFront (the open front), y up from yFloor.
 */
import * as THREE from 'three';
import { putItem, putPicture, itemSize, PIC, D, realCount } from '../shopItems.js';

const rnd = (seed, k) => { const s = Math.sin(seed * 91.17 + k * 47.31) * 43758.5453; return s - Math.floor(s); };
const BRIGHT = [0xc8402f, 0x2f6fb0, 0xe0a82a, 0x3a9a58, 0xd86aa0, 0xe07a2a, 0x7a4aa8, 0x2aa0a8];
const MUTED = [0xb8654a, 0x5a7a9a, 0xc9a45a, 0x6a8a62, 0xa8708a, 0xc88a52, 0x7a6a9a, 0x5a9a9a];
const STEEL = 0xc2c4c6, BRASS = 0xc4993a, COPPER = 0xb4683c, WHITE = 0xc0bbad, PAPER = 0xd8cfb8, DARK = 0x3a3632, CREAM = 0xdbd1b6, WOOD = 0x8a6a4a;

/** Trades this module stocks (kiosk/cart kinds are in stockStall). */
export const STOCKED = new Set(['bangle', 'watch', 'toy', 'cloth', 'utensil', 'electrical', 'medical', 'stationery', 'stationery2', 'footwear', 'bag', 'cosmetics',
  'jeweller', 'optician', 'mobile', 'plastic', 'pooja', 'gift', 'spices', 'sweets2', 'bakery', 'dairy', 'hardware', 'tailor', 'barber', 'photo', 'cyber', 'kirana2',
  'dhaba2', 'seeds2', 'chakki', 'ration', 'cycle', 'tractor', 'smith', 'carpenter', 'gas']); // 2 Dec: dense trades (tea/dhaba, seeds, atta chakki, ration, workshops)

export function stockTradeOf(name) {
  const n = name.toLowerCase();
  if (/dhaba|tea stall|tea and|snack|samosa/.test(n)) return 'dhaba2';
  if (/gas cylinder/.test(n)) return 'gas'; // 3 Dec: was the seeds-and-fertiliser fallback
  if (/tent/.test(n)) return 'electrical'; // tent and wedding lights: cable drums, tube lights, bulbs on cords
  if (/cycle|puncture/.test(n) && !/stand/.test(n)) return 'cycle';
  if (/tractor (repair|workshop)/.test(n)) return 'tractor';
  if (/blacksmith/.test(n)) return 'smith';
  if (/carpenter/.test(n)) return 'carpenter';
  if (/atta|chakki|flour/.test(n)) return 'chakki';
  if (/fertili[sz]er|seed/.test(n)) return 'seeds2';
  if (/ration/.test(n)) return 'ration';
  if (/bangle|manihari/.test(n)) return 'bangle';
  if (/watch|clock/.test(n)) return 'watch';
  if (/toy|kite/.test(n)) return 'toy';
  if (/saree|cloth|readymade|uniform/.test(n) && !/books/.test(n)) return 'cloth';
  if (/utensil/.test(n)) return 'utensil';
  if (/electrical/.test(n)) return 'electrical';
  if (/medical|chemist|pharma/.test(n)) return 'medical'; // 2 Dec: the health-centre chemist is a shop too
  if (/book/.test(n) && /uniform/.test(n)) return 'stationery2'; // books and uniforms: notebooks and folded school uniforms
  if (/stationery|book/.test(n)) return 'stationery';
  if (/shoe|footwear/.test(n)) return 'footwear';
  if (/bag shop/.test(n)) return 'bag';
  if (/cosmetic|beauty/.test(n)) return 'cosmetics';
  if (/jewel/.test(n)) return 'jeweller';
  if (/optic/.test(n)) return 'optician';
  if (/mobile|recharge/.test(n)) return 'mobile';
  if (/cyber/.test(n)) return 'cyber';
  if (/plastic/.test(n)) return 'plastic';
  if (/pooja/.test(n)) return 'pooja';
  if (/gift/.test(n)) return 'gift';
  if (/spice|dry fruit|pickle|papad/.test(n)) return 'spices';
  if (/kirana|grocery|general store|ration/.test(n)) return 'kirana2'; // was never returned: plain kirana shops got no stock (2 Dec)
  if (/bakery/.test(n)) return 'bakery';
  if (/sweet|mithai|namkeen|biscuit/.test(n) && !/tea/.test(n)) return 'sweets2';
  if (/lassi|milk|dairy/.test(n)) return 'dairy';
  if (/hardware|paint/.test(n)) return 'hardware';
  if (/tailor/.test(n)) return 'tailor';
  if (/barber/.test(n)) return 'barber';
  if (/photo/.test(n)) return 'photo';
  return null;
}

/**
 * LITE (mid-distance) layer: ~10 boxes instead of hundreds. Coloured shelf bands on the back wall + a plank per band, so the
 * stock still reads from the street. Returns true when handled. The caller (shopsKit LITE branch) draws its own counter.
 */
export function stockLite(P, trade, g) {
  if (!STOCKED.has(trade)) return false;
  const { x0, x1, zBack, yFloor, yCeil } = g;
  PSET = PICSET[trade] ?? [PICOF[trade] ?? PIC.pack, PIC.medicine, PIC.steel]; CUR = trade.length * 7 + g.seed * 13 + Math.round(g.x1 * 10);
  const w = x1 - x0 - 0.2, cx = (x0 + x1) / 2, bands = 3, top = Math.min(yCeil - yFloor - 0.35, 2.15), sh = (top - 0.3) / bands, pic = PICOF[trade] ?? PIC.pack;
  for (let l = 0; l < bands; l++) {
    const y = yFloor + 0.3 + l * sh;
    W_(P, cx, y, zBack + 0.24, w, 0.03, 0.4);
    const hq = Math.min(sh - 0.05, 0.45);
    picStrip(P, cx - (w - 0.1) / 2, w - 0.1, y + 0.015 + hq / 2, zBack + 0.1, hq, l * 17 + 3); // the trade's printed shelf pictures (varied per bay) instead of coloured blocks
  }
  frontLite(P, trade, g);
  return true;
}

// ------------------------------------------------------------------------------------------------------ primitives
// 2 Dec (empty-shops fix): stock colours are baked into vertices and multiplied with the grey concrete texture, which left every pack at about
// half brightness inside the shade of the opening. lift() brightens them in linear space (clamped), cached per colour.
const _lc = new THREE.Color(), _lifted = new Map();
const lift = (hex) => {
  let v = _lifted.get(hex);
  if (v === undefined) { _lc.set(hex); _lc.r = Math.min(1, _lc.r * 1.25); _lc.g = Math.min(1, _lc.g * 1.25); _lc.b = Math.min(1, _lc.b * 1.25); v = _lc.getHex(); _lifted.set(hex, v); }
  return v;
};
let DB = 1, DF = 1; // 3 Dec: separate densities for the shelf walls (DB) and for the counter + otla display (DF), so the budget thins the back first
let DENS = 1; // 0..1: share of shelf items drawn; the budget loop in stockInterior lowers it until the shop's stock fits TRI_BUDGET
let CUR = 0; // seed of the shop being stocked (backing-band colours)
let LVB = 0; // 3 Dec: per shelf level 0..1 bias, so one level favours one band of the trade's vocabulary (a level of switch plates, a level of bulbs) instead of the same mix everywhere
// 3 Dec (art director: too repetitive): every placement below is jittered with a seeded hash (stable between loads, different per shop and trade). Zone density: the shelf wall behind the
// counter thins first when a shop is over its triangle budget, the counter and the otla display (what the player sees first) thin last.
const effBack = () => DB, effFront = () => DF;
const spacing = (w, q) => (q < 0.3 ? w * 0.88 : q > 0.8 ? w + 0.04 + (q - 0.8) * 0.8 : w + (q - 0.5) * 0.02); // clusters (tight, slightly overlapping), loose runs and wider gaps instead of one pitch
const emptyAt = (a, k, salt = 0) => hash1(CUR + salt + k * 0.37, 5.5) < 0.05 || hash1(CUR + salt * 0.7 + Math.floor(a / 0.55) * 3.7, 77) < 0.07; // ~12% of slots bare: single misses plus whole bare patches
const hash1 = (a, b) => { const s = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return s - Math.floor(s); };
/** Audit hook (tools/shop-trade-check.mjs): when .on is a Set, FUR() adds each furniture label built. Off (null) in the game. */
export const furnTap = { on: null };
const FUR = (...names) => { if (furnTap.on) for (const n of names) furnTap.on.add(n); };
export const TRI_BUDGET = 3900; // triangles of stock per shop (her 2 Dec cap was 4000; 3 Dec: 3900 so the denser counter and otla display still total less than before)
// cylinder: <= 6 sides on small items and ONE square cap quad instead of a fan (the stock cylinders were 32 triangles each, now 14)
function cyl(P, mat, cx, cy0, cz, r0, r1, h, color, seg, cap, matrix = null) {
  const r = Math.max(r0, r1), sg = Math.min(seg, r <= 0.05 ? 5 : r <= 0.12 ? 6 : 8);
  P.cyl(mat, cx, cy0, cz, r0, r1, h, { color, seg: sg, cap: false, matrix });
  if (cap && r1 > 0.001) {
    const M = new THREE.Matrix4().setPosition(cx, cy0, cz); if (matrix) M.premultiply(matrix);
    const q = r1 * 0.82, u = cx, v = cz;
    P.quad(mat, [-q, h, q], [q, h, q], [q, h, -q], [-q, h, -q], [[u, v], [u + 2 * q, v], [u + 2 * q, v + 2 * q], [u, v + 2 * q]], color, M);
  }
}
const B = (P, x, y, z, w, h, d, c, o = {}) => P.box('concrete', x, y, z, w, h, d, { skip: ['ny'], ...o, color: lift(c) });
const W_ = (P, x, y, z, w, h, d, c = WOOD, o = {}) => P.box('wood', x, y, z, w, h, d, { color: c, ...o });
const Iron = (P, x, y, z, w, h, d, c = 0x6a6a6c) => P.box('rust', x, y, z, w, h, d, { color: c });
const V = (P, x, y0, z, r0, r1, h, c, seg = 8, cap = true) => cyl(P, 'concrete', x, y0, z, r0, r1, h, lift(c), seg, cap);
// cylinder lying along x (len), centred on (x,y,z)
const X = (P, x, y, z, r, len, c, seg = 8, mat = 'concrete') => cyl(P, mat, 0, 0, 0, r, r, len, mat === 'concrete' ? lift(c) : c, seg, true, new THREE.Matrix4().makeTranslation(x - len / 2, y, z).multiply(new THREE.Matrix4().makeRotationZ(-Math.PI / 2)));
// cylinder disc facing +z (a clock face, a tin lid seen from the front), centre (x,y,z), thickness len
const Z = (P, x, y, z, r, len, c, seg = 14, mat = 'concrete') => cyl(P, mat, 0, 0, 0, r, r, len, mat === 'concrete' ? lift(c) : c, seg, true, new THREE.Matrix4().makeTranslation(x, y, z - len / 2).multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2)));
// low-poly ball: two tapered bands (26 triangles, was about 80)
function ball(P, x, y, z, r, c, seg = 8) {
  V(P, x, y - r, z, r * 0.55, r * 0.98, r, c, seg, false);
  V(P, x, y, z, r * 0.98, r * 0.5, r, c, seg, true);
}
// ------------------------------------------------------------------------------------------- shelf structure + helpers
// 2 Dec (art director: abstract boxes): the packed back row of every shelf is now a PRINTED PICTURE of that trade's goods (2 triangles a quad,
// src/shopItems.js shelf pictures) and the loose items in front are real-shaped items from the library. Pictures: PICOF below.
const PICOF = {
  bangle: PIC.bangles, watch: PIC.bangles, jeweller: PIC.bangles, optician: PIC.bangles, toy: PIC.toys, gift: PIC.toys, plastic: PIC.toys, cloth: PIC.cloth, tailor: PIC.cloth, bag: PIC.cloth,
  utensil: PIC.steel, pooja: PIC.steel, electrical: PIC.electrical, medical: PIC.medicine, stationery: PIC.stationery, stationery2: PIC.stationery, photo: PIC.stationery, footwear: PIC.shoes, cosmetics: PIC.cosmetics, barber: PIC.cosmetics,
  mobile: PIC.phones, cyber: PIC.phones, hardware: PIC.tools, cycle: PIC.tools, tractor: PIC.tools, smith: PIC.tools, carpenter: PIC.tools,
};
let CURPIC = null; // shelf picture of the shop being stocked (PICOF[trade] or the kirana pack picture)
// 3 Dec: each trade draws its shelf wall from a small set of pictures (its own first, then related ones), a different one per bay, each cropped to a random window and mirrored at random.
const PICSET = {
  bangle: [PIC.bangles, PIC.cosmetics, PIC.phones], watch: [PIC.bangles, PIC.phones, PIC.cosmetics], jeweller: [PIC.bangles, PIC.cosmetics, PIC.stationery], optician: [PIC.bangles, PIC.cosmetics, PIC.phones],
  toy: [PIC.toys, PIC.stationery, PIC.pack], gift: [PIC.toys, PIC.cosmetics, PIC.steel], plastic: [PIC.toys, PIC.steel, PIC.pack], cloth: [PIC.cloth, PIC.shoes, PIC.cosmetics], tailor: [PIC.cloth, PIC.stationery, PIC.shoes],
  bag: [PIC.cloth, PIC.shoes, PIC.toys], utensil: [PIC.steel, PIC.pack, PIC.bangles], pooja: [PIC.steel, PIC.bangles, PIC.pack], electrical: [PIC.electrical, PIC.tools, PIC.phones, PIC.electrical],
  medical: [PIC.medicine, PIC.cosmetics, PIC.pack], stationery: [PIC.stationery, PIC.toys, PIC.cosmetics], stationery2: [PIC.stationery, PIC.cloth, PIC.stationery], photo: [PIC.stationery, PIC.electrical, PIC.toys], footwear: [PIC.shoes, PIC.cloth, PIC.toys],
  cosmetics: [PIC.cosmetics, PIC.medicine, PIC.bangles], barber: [PIC.cosmetics, PIC.medicine, PIC.pack], mobile: [PIC.phones, PIC.electrical, PIC.stationery], cyber: [PIC.phones, PIC.electrical, PIC.stationery],
  hardware: [PIC.tools, PIC.electrical, PIC.steel], cycle: [PIC.tools, PIC.electrical, PIC.steel], tractor: [PIC.tools, PIC.steel, PIC.pack], smith: [PIC.tools, PIC.steel, PIC.electrical], carpenter: [PIC.tools, PIC.electrical, PIC.stationery],
};
let PSET = [0];
/** A run of shelf-picture tiles along one level: random tile widths, a different picture per bay (the shop's first picture ~50%), random crop window and mirror. ry = 0: along x at z; else along z at x. */
function picStrip(P, a0, len, y, fixed, hq, salt, ry = 0) {
  const cnt = Math.max(1, Math.round(len / (hq * 2))), h = (i, k) => hash1(CUR + salt * 3.1 + i * 5.3, k), ws = [];
  let tot = 0;
  for (let i = 0; i < cnt; i++) { const v = 0.78 + 0.44 * h(i, 1); ws.push(v); tot += v; }
  let a = a0;
  for (let i = 0; i < cnt; i++) {
    const ww = (len * ws[i]) / tot, r = h(i, 2), pic = PSET[Math.min(PSET.length - 1, r < 0.5 ? 0 : r < 0.8 ? 1 : 2)], fw = 0.78 + 0.22 * h(i, 3), off = (1 - fw) * h(i, 4);
    putPicture(P, pic, ry ? fixed : a + ww / 2, y, ry ? a + ww / 2 : fixed, ww, hq, ry, { a: off, b: off + fw, flip: h(i, 5) < 0.5 });
    a += ww;
  }
}
const keep = (k, min = 0.3) => DENS >= 1 || hash1(CUR + k * 17.3, 5) < Math.max(DENS, min); // decorative fixtures thin with DENS too (floor stacks, hung pots, garlands), never below `min`
const GP = (P, kind, o, x, y, z, ry = 0, s = 1, rx = 0, rz = 0) => putItem(P, kind, o, x, y, z, ry, s, rx, rz);
function shelves(P, xa, xb, z, y0, levels, sh, deep = 0.4) {
  for (let l = 0; l <= levels; l++) W_(P, (xa + xb) / 2, y0 + l * sh, z, xb - xa, 0.03, deep);
  const n = Math.max(2, Math.round((xb - xa) / 1.3) + 1);
  for (let i = 0; i < n; i++) W_(P, xa + 0.025 + (i * (xb - xa - 0.05)) / (n - 1), y0 + (levels * sh) / 2, z, 0.05, levels * sh, deep, 0x6a4e34);
  // the packed back row: a printed picture of the trade's goods on every level (always drawn, so a shelf never reads bare where DENS thins the loose items)
  if (CURPIC !== null) {
    const hq = Math.min(sh - 0.05, 0.45), len = xb - xa - 0.08;
    for (let l = 0; l < levels; l++) picStrip(P, xa + 0.04, len, y0 + l * sh + 0.015 + hq / 2, z - 0.15, hq, l * 17 + 1);
  }
}
/** Fill x from xa to xb with items; pick(k) -> { w, draw(xc) }. Clustered spacing, bare patches; DENS thins the loose items by zone (zf: 'back' | 'front'). */
function row(xa, xb, pick, maxN = 60, zf = 'back') {
  let x = xa;
  for (let k = 0; k < maxN; k++) {
    const it = pick(k);
    if (x + it.w > xb) break;
    const e = zf === 'front' ? effFront() : effBack();
    if (!emptyAt(x - xa, k, x0hash(xa)) && (e >= 1 || hash1(x * 31 + CUR, k) < e)) it.draw(x + it.w / 2);
    x += spacing(it.w, hash1(x * 13.1 + CUR, k * 7 + 2));
  }
}
const x0hash = (xa) => Math.round(xa * 10) * 1.3;

// ----------------------------------------------------------------------------------------------- the trade vocabularies (real items)
const DES = {
  chips: [D.chipsRed, D.chipsGreen, D.chipsBlue], namkeen: [D.namkeen], tea: [D.tea], salt: [D.salt], biscuit: [D.biscuitBlue, D.biscuitOrange], soap: [D.soapGreen, D.soapPink, D.soapBlue], jar: [D.toffeeJar],
  bottle: [D.sodaOrange, D.sodaLime, D.sodaCola], toiletry: [D.hairOil, D.shampoo], syrup: [D.syrup], medbox: [D.medWhite, D.medGreen], phonebox: [D.phoneBox, D.chargerBox], sachets: [D.sachet, D.chipsRed, D.namkeen, D.chipsGreen],
  milkpouch: [D.milk], tub: [D.dahi],
};
/** A spec: { kind, o, s?, n? (stack), dy? (stack step), ry?, rx?, gap? }. r(i) is a seeded 0..1. */
const SP = (kind, r, o = {}, extra = {}) => ({ kind, o: DES[kind] ? { d: DES[kind][Math.floor(r(6) * DES[kind].length)], ...o } : o, ...extra });
const V4 = (r) => Math.floor(r(4) * 4);
const TOOLS = {
  hardware: ['nails', 'hammerL', 'spannerL', 'screwdriverL', 'sawL', 'wireCoil', 'bucket', 'nails'],
  electrical: ['bulb', 'switchPlate', 'tubelightL', 'bulb', 'switchPlate', 'phonebox', 'tubelightL', 'switchPlate'], // 3 Dec: chargers and adapters (phonebox) beside the bulbs and plates // 2 Dec: cheap recognisable pieces only (coils and cable bundles cost 84 to 120 triangles and starved the shelf)
  cycle: ['bell', 'pumpL', 'tubeRing', 'spannerL', 'hammerL', 'bell', 'nails', 'screwdriverL'],
  tractor: ['spannerL', 'hammerL', 'wireCoil', 'bucket', 'nails', 'screwdriverL', 'spannerL', 'tubeRing'],
  smith: ['hammerL', 'spannerL', 'nails', 'screwdriverL', 'hammerL', 'bucket', 'nails', 'spannerL'],
  carpenter: ['sawL', 'nails', 'hammerL', 'screwdriverL', 'sawL', 'nails', 'screwdriverL', 'bucket'],
};
/** What one slot of a trade's shelf holds. front = the small items of the front lip. */
function specFor(trade, r, front = false) {
  const t = r(14) < 0.4 ? (LVB + r(3) * 0.3) % 1 : r(3), v = V4(r), pick = (a) => a[Math.floor(r(5) * a.length)]; // 40% of a level's slots come from the band of the vocabulary that level favours
  switch (trade) {
    case 'kirana2': case 'ration': case 'chakki': case 'seeds2': {
      if (front) return SP(pick(['salt', 'tea', 'soap', 'biscuit']), r);
      if (trade === 'seeds2' && t > 0.6) return SP(t > 0.8 ? 'fertBag' : 'seedBag', r);
      if (trade !== 'kirana2' && trade !== 'seeds2' && t > 0.78) return { kind: 'sack', o: {} };
      if (t < 0.34) return SP(pick(['chips', 'namkeen', 'tea', 'salt', 'biscuit', 'chips']), r);
      if (t < 0.47) return SP('jar', r);
      if (t < 0.57) return { kind: 'pickle', o: {} };
      if (t < 0.67) return { kind: 'tin', o: {} };
      if (t < 0.76) return { kind: 'packet', o: {} };
      if (t < 0.85) return SP('bottle', r);
      return SP('soap', r, {}, { n: 3, dy: 0.052 });
    }
    case 'dhaba2': {
      if (front) return { kind: 'teaGlass', o: { v: v % 2 } };
      if (t < 0.3) return SP('jar', r);
      if (t < 0.55) return SP(pick(['biscuit', 'tea', 'namkeen', 'chips']), r);
      if (t < 0.75) return { kind: 'kettle', o: {} };
      return { kind: v % 2 ? 'tumbler' : 'degchi', o: { v: v % 3 } };
    }
    case 'cloth': case 'tailor': {
      if (front) return { kind: 'clothStack', o: { n: 2, v } };
      if (t < 0.5) return { kind: 'clothStack', o: { n: 3 + Math.floor(r(5) * 3), v } };
      return { kind: 'bolt', o: { v }, n: 2, dy: 0.1 };
    }
    case 'mobile': case 'cyber': {
      if (front) return { kind: 'phoneStand', o: {} };
      if (t < 0.5) return SP('phonebox', r);
      if (t < 0.85) return { kind: 'phoneStand', o: {} };
      return { kind: 'switchPlate', o: {} };
    }
    case 'utensil': {
      const m = r(8) < 0.3 ? 2 : r(9) < 0.2 ? 3 : 0;
      if (front) return { kind: 'tumbler', o: { v: m }, n: 2, dy: 0.088 };
      if (t < 0.35) return { kind: 'thali', o: { v: m }, n: 3, dy: 0.03 };
      if (t < 0.65) return { kind: 'degchi', o: { v: m } };
      if (t < 0.85) return { kind: 'lota', o: { v: m } };
      return { kind: 'tumbler', o: { v: m }, n: 3, dy: 0.088 };
    }
    case 'hardware': case 'electrical': case 'cycle': case 'tractor': case 'smith': case 'carpenter': {
      const set = TOOLS[trade], kind = r(14) < 0.45 ? set[(Math.floor(LVB * set.length) + Math.floor(r(5) * 3)) % set.length] : set[Math.floor(r(5) * set.length)]; // a level favours three of the trade's pieces
      if (kind === 'phonebox') return SP('phonebox', r);
      if (kind === 'switchPlate') return { kind, o: { v }, ...(r(8) < 0.4 ? { n: 2 + Math.floor(r(9) * 2), dy: 0.03 } : {}) }; // plates stacked in twos and threes
      return { kind, o: kind === 'tubelightL' ? { len: 0.3 + r(9) * 0.25 } : { v }, ...(kind === 'nails' ? { n: 1 } : {}) };
    }
    case 'footwear': {
      if (front) return { kind: 'chappal', o: { v } };
      return t < 0.55 ? { kind: 'chappal', o: { v } } : { kind: 'shoe', o: { v: v % 3 } };
    }
    case 'toy': case 'gift': case 'plastic': {
      if (front) return { kind: 'mug', o: { v } };
      if (trade === 'toy') return { kind: pick(['ball', 'toyCar', 'toyCar', 'bucket', 'mug']), o: { v } };
      if (trade === 'gift') return { kind: pick(['mug', 'lamp', 'ball', 'penPot', 'wallClock', 'toyCar']), o: { v }, ...(t > 0.82 ? { s: 0.5 } : {}) };
      return { kind: pick(['bucket', 'mug', 'ball', 'bucket']), o: { v } };
    }
    case 'sweets2': case 'bakery': {
      if (trade === 'bakery') {
        if (front) return SP('biscuit', r);
        return t < 0.3 ? { kind: 'bread', o: { v: v % 2 } } : t < 0.55 ? { kind: 'bun', o: {} } : t < 0.75 ? { kind: 'cakeBox', o: {} } : SP('biscuit', r);
      }
      if (front) return { kind: 'mithaiBox', o: {} };
      const d = pick([D.laddoo, D.gulab, D.jalebi, D.laddoo, D.barfi]);
      return t < 0.8 ? { kind: 'sweetsTray', o: { d, barfi: d === D.barfi } } : SP('jar', r);
    }
    case 'dairy': {
      if (front) return SP('milkpouch', r);
      if (t < 0.4) return SP('milkpouch', r, {}, { n: 2, dy: 0.1 });
      if (t < 0.65) return SP('tub', r, {}, { n: 3, dy: 0.08 });
      if (t < 0.85) return { kind: 'jar', o: { d: D.ghee } };
      return { kind: 'matka', o: {} };
    }
    case 'spices': {
      if (front) return { kind: 'packet', o: {} };
      if (t < 0.4) return { kind: 'pickle', o: {} };
      if (t < 0.65) return { kind: 'tin', o: {} };
      if (t < 0.85) return { kind: 'packet', o: {} };
      return SP('jar', r);
    }
    case 'pooja': {
      if (front) return { kind: 'diya', o: {} };
      if (t < 0.3) return { kind: 'agarbatti', o: {}, n: 3, dy: 0 };
      if (t < 0.55) return { kind: 'pujaLamp', o: {} };
      if (t < 0.75) return { kind: 'coconut', o: {} };
      return { kind: 'clothStack', o: { n: 2, v: 0 } };
    }
    case 'stationery2': return front ? { kind: 'notebook', o: { v } } : t < 0.4 ? { kind: 'notebooks', o: { n: 4 + Math.floor(r(5) * 3), v } } : t < 0.6 ? { kind: 'penPot', o: {} } : { kind: 'clothStack', o: { n: 3, v } }; // books and school uniforms
    case 'stationery': return front ? { kind: 'notebook', o: { v } } : t < 0.7 ? { kind: 'notebooks', o: { n: 4 + Math.floor(r(5) * 3), v } } : { kind: 'penPot', o: {} };
    case 'bangle': return front ? { kind: 'bangleBox', o: {} } : t < 0.45 ? { kind: 'bangleBox', o: {}, n: 2, dy: 0.045 } : t < 0.8 ? { kind: 'bangleSet', o: { v } } : t < 0.9 ? { kind: 'bindiCard', o: {}, n: 3, dy: 0 } : SP('toiletry', r); // 3 Dec: a manihari sells bindi and small cosmetics beside the bangles
    case 'cosmetics': return front ? { kind: 'bindiCard', o: {} } : t < 0.4 ? SP('toiletry', r) : t < 0.65 ? { kind: 'bindiCard', o: {}, n: 3, dy: 0 } : t < 0.85 ? SP('soap', r, {}, { n: 3, dy: 0.052 }) : SP('jar', r);
    case 'medical': return front ? { kind: 'strip', o: {} } : t < 0.55 ? SP('medbox', r, {}, { n: 3, dy: 0.072 }) : t < 0.85 ? { kind: 'syrup', o: { d: D.syrup } } : SP('bottle', r);
    case 'bag': return { kind: 'bagItem', o: { v }, s: front ? 0.6 : 1 };
    case 'watch': return front ? { kind: 'wristWatch', o: {} } : t < 0.7 ? { kind: 'wristWatch', o: {}, y: -0.06 } : { kind: 'wallClock', o: {}, s: 0.5 };
    case 'jeweller': return front ? { kind: 'goldRing', o: {} } : t < 0.55 ? { kind: 'jewelBox', o: {} } : t < 0.8 ? { kind: 'necklace', o: {} } : { kind: 'goldRing', o: {}, n: 1 };
    case 'optician': return { kind: 'glasses', o: { v } };
    case 'photo': return t < 0.6 ? { kind: 'notebooks', o: { n: 3, v } } : { kind: 'wallClock', o: {}, s: 0.45 };
    case 'barber': return front ? SP('soap', r) : t < 0.45 ? SP('toiletry', r) : t < 0.7 ? SP('soap', r, {}, { n: 3, dy: 0.052 }) : SP('jar', r);
    default: return SP('chips', r);
  }
}
const SPEC_Y = { wristWatch: -0.06, bangleBunch: 0 };
/** Scale and footprint width of a spec in a slot of height hmax (3 Dec: +-12% per item, capped so it still fits the level). */
function fitSpec(sp, hmax, r) {
  const z = itemSize(sp.kind, sp.o || {}), n = sp.n || 1, stackH = z.h + (n - 1) * (sp.dy ?? 0.04), s = Math.min((sp.s ?? 1) * (0.88 + r(1) * 0.24), (hmax / stackH) * (0.88 + r(12) * 0.12));
  return { s, w: z.w * s + (sp.gap ?? 0.014), z };
}
const NO_TIP = new Set(['kurta', 'shirt', 'saree', 'dupatta', 'sachets', 'garland', 'bangleBunch', 'clothStack', 'bolt', 'phoneStand', 'wristWatch', 'wallClock', 'sack', 'sweetsTray', 'tyre', 'tyreFlat', 'teaGlass', 'kettle', 'degchi', 'bangleBox', 'thali', 'notebooks', 'bagItem', 'chappal', 'shoe', 'bell', 'tubeRing', 'wireCoil', 'cableBundle', 'basket', 'matka', 'milkCan']);
/** Draw a spec stood on y at (x, z); stacks go up by dy. 3 Dec: seeded jitter in position, yaw and lean; ~6% of tall items are toppled on their side; ~7% get a second one leaning on them. */
function drawSpec(P, sp, s, x, y, z, rotJitter = 0, ryBase = 0) {
  const n = sp.n || 1, dy = (sp.dy ?? 0.04) * s, kind = sp.kind, o = sp.o || {};
  const h1 = hash1(x * 53.1 + CUR, z * 17.7 + y * 3.3), h2 = hash1(h1 * 91.7 + 1.3, x + z), h3 = hash1(h2 * 37.1 + 2.9, 7.7), sz = itemSize(kind, o);
  const ry = ryBase + (sp.ry ?? 0) + rotJitter + (h2 - 0.5) * 0.4, c = Math.cos(ry), sn = Math.sin(ry);
  x += (h1 - 0.5) * 0.03 * c; z += (h1 - 0.5) * 0.03 * -sn + (h2 - 0.5) * 0.05 * c; // small offsets, never a perfect pitch, staggered in depth
  const base = y + (SPEC_Y[kind] ?? 0) * s;
  if (n === 1 && !NO_TIP.has(kind) && h3 < 0.06 && sz.h > sz.w * 1.1) { // toppled on its side
    const sg = h1 < 0.5 ? -1 : 1, dx = sg * sz.h * s * 0.5;
    GP(P, kind, o, x + dx * c, base + sz.w * s * 0.5, z - dx * sn, ry, s, 0, sg * Math.PI / 2);
    return;
  }
  const lean = h3 < 0.32 && !NO_TIP.has(kind) ? (h1 - 0.5) * 0.34 : 0, lift = Math.abs(lean) * sz.w * s * 0.5;
  for (let q = 0; q < n; q++) GP(P, kind, o, x + (q % 2 ? 0.004 : 0), base + lift + q * dy, z, ry + q * 0.05, s, sp.rx ?? 0, lean);
  if (n === 1 && h3 > 0.93 && !NO_TIP.has(kind) && sz.h < 0.3) { // a second one leaning on the first
    const dx = sz.w * s * 0.55;
    GP(P, kind, o, x + dx * c, base + 0.01, z - dx * sn + 0.025, ry + 0.3, s * 0.95, 0, -0.42);
  }
}

// ------------------------------------------------------------------------------------------------ dhaba / tea stall furniture (3 Dec)
// Art director: "a dhaba looks like a store with no chairs, tables or kitchen things". A dhaba, tea stall, samosa or snack shop now has what such a place has:
// a cooking counter at the front right (chulha with a kadhai, a tava, the tea kettle, a cash box, steel glasses and plates; the cook stands on the otla in front of it,
// see src/staticPeople.js), a tandoor and a rack of hanging pots on the right wall when the room is big enough, a matka of drinking water on a stand, and seating
// (tables with benches, charpais, moda stools, chairs; a bench and a low table in a small stall) packed into the room behind a 0.95 m aisle that is kept clear so the
// opening is never blocked. Every item is checked against the others (greedy grid fit); goods go through the shared goods atlas.
function dhabaFurniture(P, g) {
  const { x0, x1, zBack, zFront: zF, yFloor, seed } = g, w = x1 - x0, d = zF - zBack, tag = seed * 3 + 11;
  const F = (x, y, z, ww, h, dd, c) => W_(P, x, y, z, ww, h, dd, c, { skip: ['ny'] });
  const occ = [], hit = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
  // cooking counter, front right, 0.6 m deep, 0.88 m high
  const cw = Math.max(1.0, Math.min(1.5, w - 1.0)), cxa = x1 - 0.08 - cw, top = yFloor + 0.88;
  P.box('brick', cxa + cw / 2, yFloor + 0.44, zF - 0.5, cw, 0.88, 0.6, { color: 0xd0c0a8, skip: ['ny'] });
  W_(P, cxa + cw / 2, top + 0.015, zF - 0.5, cw + 0.04, 0.03, 0.64);
  occ.push([cxa - 0.1, zF - 0.85, x1, zF]);
  const bx = x1 - 0.6; // the cook faces this burner (staticPeople)
  V(P, bx, top, zF - 0.45, 0.25, 0.2, 0.1, 0x3a3632, 10); V(P, bx, top + 0.1, zF - 0.45, 0.2, 0.28, 0.12, 0x2a2826, 10); // chulha with a black kadhai on it
  V(P, bx - 0.5, top, zF - 0.45, 0.2, 0.17, 0.08, 0x3a3632, 8); V(P, bx - 0.5, top + 0.08, zF - 0.45, 0.25, 0.25, 0.025, 0x3a3a3c, 10); // a second burner with the flat iron tava
  FUR('chulha', 'kadhai', 'tava');
  GP(P, 'kettle', {}, bx - 0.5, top + 0.105, zF - 0.45, 0, 1.2); FUR('tea kettle'); // the kettle stands on the tava burner
  if (cw >= 1.3) {
    B(P, cxa + 0.2, top + 0.1, zF - 0.38, 0.26, 0.14, 0.18, 0x5a7a62); B(P, cxa + 0.2, top + 0.19, zF - 0.38, 0.28, 0.03, 0.2, 0x4a6a52); // green steel cash box
    for (let k = 0; k < 3; k++) GP(P, 'tumbler', { v: 0 }, cxa + 0.5 + k * 0.1, top + 0.03, zF - 0.62, 0, 1.2); // steel glasses
    GP(P, 'thali', { v: 0 }, cxa + 0.34, top + 0.03, zF - 0.66, 0, 1); GP(P, 'thali', { v: 0 }, cxa + 0.34, top + 0.06, zF - 0.66, 0.4, 1);
  } else { B(P, cxa + 0.2, top + 0.1, zF - 0.38, 0.24, 0.12, 0.16, 0x5a7a62); for (let k = 0; k < 2; k++) GP(P, 'tumbler', { v: 0 }, cxa + 0.2 + k * 0.1, top + 0.03, zF - 0.66, 0, 1.2); GP(P, 'thali', { v: 0 }, cxa + 0.2, top + 0.03, zF - 0.62, 0, 1); }
  FUR('cash box', 'steel glasses');
  // utensil rack (a rail of hanging pots) on the right wall, above the counter and the tandoor
  const rz1 = zF - 0.45, rz0 = Math.max(zBack + 0.9, zF - 2.1), ry = yFloor + 1.78;
  if (rz1 - rz0 > 0.6) {
    Iron(P, x1 - 0.1, ry, (rz0 + rz1) / 2, 0.03, 0.03, rz1 - rz0, 0x6a6a6c);
    for (let k = 0, n = Math.min(4, Math.floor((rz1 - rz0) / 0.4)); k < n; k++) { const z = rz0 + 0.2 + k * ((rz1 - rz0 - 0.4) / Math.max(1, n - 1)); Iron(P, x1 - 0.1, ry - 0.07, z, 0.006, 0.12, 0.006, 0x7a7a7c); GP(P, k % 2 ? 'lota' : 'degchi', { v: k % 2 ? 2 : 3 }, x1 - 0.1, ry - 0.55, z, 0, 1.1); }
    FUR('utensil rack');
  }
  // tandoor: a clay drum with a dark mouth, behind the counter (only in a roomy shop)
  if (w >= 4.4 && d >= 3.4) {
    const tx = x1 - 0.5, tz = zF - 1.55;
    V(P, tx, yFloor, tz, 0.36, 0.28, 0.85, 0xa8603a, 10); V(P, tx, yFloor + 0.85, tz, 0.3, 0.3, 0.012, 0x1c1a18, 10); FUR('tandoor');
    occ.push([tx - 0.5, tz - 0.5, x1, tz + 0.5]);
  }
  // matka of water on a stand, front left, with a steel glass on its lid
  { const mx = x0 + 0.38, mz = zF - 0.42; F(mx, yFloor + 0.22, mz, 0.34, 0.44, 0.34, 0x5a4a3a); GP(P, 'matka', {}, mx, yFloor + 0.44, mz, 0, 1.15); GP(P, 'tumbler', { v: 0 }, mx + 0.08, yFloor + 0.74, mz, 0, 1.1); FUR('matka'); occ.push([x0, zF - 0.8, x0 + 0.7, zF]); }
  // seating
  const zMin = zBack + 0.55, zMax = zF - 0.95, xMin = x0 + 0.12, xMax = x1 - 0.12, Rz = zMax - zMin;
  const glassesOn = (x, y, z, n) => { for (let k = 0; k < n; k++) GP(P, 'tumbler', { v: 0 }, x + (k - (n - 1) / 2) * 0.22, y, z + (k % 2 ? 0.1 : -0.1), 0, 1.1); };
  const tableSet = { w: 1.55, d: 1.2, draw: (x, z) => {
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) F(x + sx * 0.64, yFloor + 0.36, z + sz * 0.24, 0.06, 0.72, 0.06, 0x7a5a3a);
    W_(P, x, yFloor + 0.745, z, 1.4, 0.05, 0.64, 0x9a7a52); // table
    for (const sz of [-1, 1]) { F(x, yFloor + 0.405, z + sz * 0.47, 1.4, 0.04, 0.26, 0x8a6a4a); for (const sx of [-1, 1]) F(x + sx * 0.6, yFloor + 0.2, z + sz * 0.47, 0.05, 0.4, 0.22, 0x6a4e34); } // two benches
    glassesOn(x, yFloor + 0.77, z, 3); GP(P, 'thali', { v: 0 }, x + 0.4, yFloor + 0.77, z + 0.05, 0.3, 1); FUR('table', 'bench'); } };
  const charpai = { w: 1.95, d: 1.0, draw: (x, z) => {
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) F(x + sx * 0.9, yFloor + 0.2, z + sz * 0.44, 0.07, 0.4, 0.07, 0x7a5a3a);
    for (const sz of [-1, 1]) F(x, yFloor + 0.4, z + sz * 0.46, 1.95, 0.06, 0.07, 0x8a6a4a);
    for (const sx of [-1, 1]) F(x + sx * 0.93, yFloor + 0.4, z, 0.07, 0.06, 0.92, 0x8a6a4a);
    F(x, yFloor + 0.405, z, 1.78, 0.025, 0.84, 0xb09a6c); FUR('charpai'); } }; // jute rope weave
  const stool = { w: 0.42, d: 0.42, draw: (x, z) => { V(P, x, yFloor, z, 0.15, 0.17, 0.42, 0x8a6a4a, 8); FUR('stool'); } }; // a cane moda
  const chair = { w: 0.46, d: 0.46, draw: (x, z) => {
    for (const sx of [-1, 1]) F(x + sx * 0.19, yFloor + 0.22, z, 0.04, 0.44, 0.4, 0x7a5a3a);
    W_(P, x, yFloor + 0.46, z, 0.42, 0.04, 0.42, 0x9a7a52); W_(P, x, yFloor + 0.72, z - 0.2, 0.42, 0.4, 0.04, 0x8a6a4a); FUR('chair'); } };
  const bench = { w: 1.35, d: 0.34, draw: (x, z) => { F(x, yFloor + 0.42, z, 1.3, 0.04, 0.3, 0x8a6a4a); for (const sx of [-1, 1]) F(x + sx * 0.55, yFloor + 0.2, z, 0.05, 0.4, 0.26, 0x6a4e34); FUR('bench'); } };
  const lowTable = { w: 0.6, d: 0.46, draw: (x, z) => { W_(P, x, yFloor + 0.45, z, 0.54, 0.04, 0.4, 0x9a7a52); for (const sx of [-1, 1]) for (const sz of [-1, 1]) F(x + sx * 0.23, yFloor + 0.22, z + sz * 0.16, 0.04, 0.44, 0.04, 0x7a5a3a); glassesOn(x, yFloor + 0.47, z, 2); FUR('table'); } };
  const big = w >= 6.5, med = w >= 4.4, list = [];
  if (Rz >= 1.25 && med) { list.push(tableSet); if (big) list.push(tableSet, charpai, tableSet, charpai, stool, chair); else { list.push(charpai, stool, stool); if (w >= 5.2) list.push(tableSet); } list.push(stool, chair); }
  else if (Rz >= 1.25) list.push(tableSet, stool);
  else if (Rz >= 0.42) list.push(bench, lowTable, stool, stool);
  const flip = hash1(tag, 3) < 0.5; // scan left to right or right to left, per shop
  for (const u of list) {
    let done = false;
    for (let z = zMin + u.d / 2; z <= zMax - u.d / 2 + 1e-6 && !done; z += 0.1) for (let i = 0; !done; i++) {
      const x = flip ? xMax - u.w / 2 - i * 0.2 : xMin + u.w / 2 + i * 0.2;
      if (x - u.w / 2 < xMin - 1e-6 || x + u.w / 2 > xMax + 1e-6) break;
      const r = [x - u.w / 2 - 0.12, z - u.d / 2 - 0.12, x + u.w / 2 + 0.12, z + u.d / 2 + 0.12];
      if (occ.some((o) => hit(r, o))) continue;
      u.draw(x, z); occ.push(r); done = true;
    }
  }
}
/** A wall board of mobile recharge cards (3 rows of coloured slots on a dark board), facing +x on the left wall. (x, y, z) = the board's centre. */
function rechargeBoard(P, x, y, z) {
  B(P, x, y, z, 0.03, 0.78, 1.0, 0x2a3552, { skip: ['nx', 'ny'] });
  for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) B(P, x + 0.02, y + 0.26 - r * 0.25, z - 0.36 + c * 0.24, 0.008, 0.19, 0.2, [0xc8402f, 0x2f6fb0, 0xe0a82a, 0x3a9a58, 0xd86aa0, 0x7a4aa8][(r * 4 + c) % 6], { skip: ['nx', 'ny', 'py', 'pz', 'nz'] });
  FUR('recharge board');
}
/** Gas cylinder godown: rows of red LPG cylinders standing, a couple of blue commercial ones and a weighing scale. */
function gasStock(P, g) {
  const { x0, x1, zBack, zFront, yFloor } = g, n = Math.max(3, Math.floor((x1 - x0 - 0.5) / 0.4));
  // 8 Dec: the same smooth domed LPG profile as the house cylinder (src/kit/housesClutter.js cylinder, 0.31 m x 0.6 m: foot ring, domed ends, collar, valve).
  // The shop batch is merged geometry (no instancing), so the profile is drawn with P.cyl bands: 16 sides for the nearest cylinders, a 8 side domed
  // version for the rest, kept inside TRI_BUDGET (the budget loop in stockInterior does not thin this trade).
  const lpg = (x, z, c, S) => {
    if (S < 8) { // far tier (6 sides): body + domed shoulder as two bands and a valve stub, same silhouette and size
      P.cyl('concrete', x, yFloor, z, 0.15, 0.156, 0.44, { color: lift(c), seg: S, cap: false });
      P.cyl('concrete', x, yFloor + 0.44, z, 0.156, 0.075, 0.135, { color: lift(c), seg: S, cap: false });
      P.cyl('concrete', x, yFloor + 0.575, z, 0.04, 0.04, 0.11, { color: 0x9a9a9c, seg: 4, cap: false });
      return;
    }
    const H = S >= 12 ? [[0.13, 0.13, 0, 0.04], [0.122, 0.148, 0.048, 0.1], [0.148, 0.156, 0.1, 0.15], [0.156, 0.156, 0.15, 0.44], [0.156, 0.135, 0.44, 0.49], [0.135, 0.1, 0.49, 0.54], [0.1, 0.075, 0.54, 0.575]]
      : [[0.15, 0.156, 0, 0.44], [0.156, 0.11, 0.44, 0.53], [0.11, 0.075, 0.53, 0.575]];
    for (const [r0, r1, y0, y1] of H) P.cyl('concrete', x, yFloor + y0, z, r0, r1, y1 - y0, { color: lift(c), seg: S, cap: false });
    P.cyl('concrete', x, yFloor + 0.575, z, 0.09, 0.09, 0.04, { color: lift(c), seg: S >= 12 ? 12 : 8, cap: true }); // collar ring
    P.cyl('concrete', x, yFloor + 0.615, z, 0.04, 0.04, 0.07, { color: 0x9a9a9c, seg: 6, cap: S >= 12 }); // valve
  };
  const spots = [];
  for (let k = 0; k < Math.min(3, n - 1); k++) spots.push([x0 + 0.4 + k * 0.4, zFront - 1.2, 0xb8301e]); // a few waiting to go out (nearest the viewer: smooth first)
  for (let row = 0; row < 2; row++) for (let k = 0; k < n; k++) { if (row && k % 4 === 3) continue; spots.push([x0 + 0.4 + k * 0.4 + (row ? 0.2 : 0), zBack + 0.45 + row * 0.5, row === 0 && k % 5 === 4 ? 0x2f5f9a : 0xb8301e]); }
  // budget, 8 Dec: three LOD tiers in the merged shop batch (cylinders nearest the viewer first): 16 sides (~280 tris), 8 sides (~80), 6 sides minimal (~36).
  // Every cylinder starts at the far tier, then the nearest are upgraded in order while the whole shop stays inside TRI_BUDGET, so width never breaks the cap.
  const COST = { 16: 280, 8: 80, 6: 36 }, RESERVE = 250; // RESERVE: weighing scale, shell stock and the rest of the gas trade
  let spent = spots.length * COST[6];
  for (const [x, z, c] of spots) {
    const S = [16, 8].find((t) => spent - COST[6] + COST[t] + RESERVE <= TRI_BUDGET) ?? 6;
    spent += COST[S] - COST[6]; lpg(x, z, c, S);
  }
  B(P, x1 - 0.5, yFloor + 0.45, zFront - 0.5, 0.5, 0.9, 0.5, 0xd0c8b8); X(P, x1 - 0.5, yFloor + 1.0, zFront - 0.5, 0.012, 0.45, 0x4a4a4c, 5, 'rust'); // weighing scale on a plinth
  FUR('gas cylinders');
}

/**
 * Draws the stock. Returns true when the trade is handled (the caller then skips its generic shelves).
 */
function stockBase(P, trade, g) {
  const { x0, x1, zBack, zFront, yFloor, yCeil, seed } = g;
  if (!STOCKED.has(trade)) return false;
  const w = x1 - x0, cx = (x0 + x1) / 2, d = zFront - zBack;
  const tk = seed + trade.length * 7;
  const R = (k) => rnd(tk, k);
  const pal = (k, set = BRIGHT) => set[Math.floor(R(k) * set.length)];
  const zs = zBack + 0.24; // shelf centre line on the back wall
  const top = Math.min(yCeil - yFloor - 0.35, 2.15);
  const cz = zFront - 0.55, cxC = cx + w * 0.1, cw = w * 0.6, cTop = yFloor + 0.95; // the counter the shell draws below
  const levels = Math.max(3, Math.floor((top - 0.3) / 0.42)), sh = (top - 0.3) / levels;
  const sy = (l, lsh = sh) => yFloor + 0.3 + l * lsh + 0.015; // top of plank l (items stand here)
  const xa = x0 + 0.1, xb = x1 - 0.1;
  const counter = (mat = 0xd8d0c0) => {
    P.box('plaster', cxC, yFloor + 0.45, cz, cw, 0.9, 0.5, { color: mat });
    W_(P, cxC, yFloor + 0.93, cz, cw + 0.02, 0.05, 0.56);
  };
  const cxa = cxC - cw / 2 + 0.1, cxb = cxC + cw / 2 - 0.1, cy = cTop + 0.025; // counter-top stock line
  const gl = (h = 0.32) => { // glass-topped case: four posts and a rim (the glass itself is not drawn)
    FUR('glass counter');
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) Iron(P, cxC + sx * (cw / 2 - 0.06), cy + h / 2, cz + sz * 0.22, 0.025, h, 0.025, 0x9a9a98);
    Iron(P, cxC, cy + h, cz, cw - 0.08, 0.02, 0.5, 0x9a9a98);
  };
  /** a row of specs along x on a line (y, z); fn(k, r) -> spec (defaults to this trade's vocabulary) */
  const SR = (a0, a1, y, z, hmax, fn = null, salt = 0, ryBase = 0) => {
    LVB = hash1(tk + salt * 0.31, 9); // this level's favoured band
    return row(a0, a1, (k) => {
      const r = (i) => rnd(tk + salt * 3 + k * 13, i), sp = (fn || ((kk, rr) => specFor(trade, rr, false)))(k, r), f = fitSpec(sp, hmax, r);
      return { w: f.w, draw: (xc) => drawSpec(P, sp, f.s, xc, y, z + (r(7) - 0.5) * 0.04, (r(2) - 0.5) * 0.25, ryBase) };
    }, 60, salt >= 700 ? 'front' : 'back');
  };
  /** the standard shelf wall: planks, the printed back row, and the trade's real items on every level */
  const std = (lv = levels, lsh = sh) => {
    shelves(P, xa, xb, zs, yFloor + 0.3, lv, lsh);
    for (let l = 0; l < lv; l++) SR(xa + 0.08, xb - 0.08, sy(l, lsh), zs + 0.03, lsh - 0.06, null, l * 50);
  };
  // 3 Dec: the counter top is filled in three lines (a tall back line, a middle line, a low front lip) so the first thing the player sees is busy
  const cRows = (front2 = true, hmax = 0.34) => { if (CURPIC !== null) picStrip(P, cxa - 0.05, cxb - cxa + 0.1, cy + 0.15, cz - 0.23, 0.3, 61); /* packed back row of the counter: printed pictures, 2 triangles a tile */ SR(cxa, cxb, cy, cz - 0.17, hmax * 1.25, null, 700); SR(cxa, cxb, cy, cz - 0.02, hmax, null, 710); if (front2) SR(cxa, cxb, cy, cz + 0.15, hmax * 0.7, (k, r) => specFor(trade, r, true), 800); };
  const rail = (x, y, z0, z1) => Iron(P, x, y, (z0 + z1) / 2, 0.03, 0.03, z1 - z0, 0x8a8a8c);

  switch (trade) {
    case 'bangle': {
      shelves(P, xa, xb, zs, yFloor + 0.3, levels, sh);
      for (let l = 0; l < levels; l++) {
        const y = sy(l), yr = y + sh - 0.07; // a rod just under the plank above: hanks of bangles hang on it, boxes and stands stand below
        X(P, (xa + xb) / 2, yr, zs + 0.03, 0.008, xb - xa - 0.1, 0x6a5a48, 5, 'wood');
        row(xa + 0.1, xb - 0.1, (k) => ({ w: 0.11, draw: (xc) => GP(P, 'bangleBunch', { v: Math.floor(rnd(tk + l * 40, k) * 4) }, xc, yr - 0.045, zs + 0.03, 0, 1) }));
        SR(xa + 0.1, xb - 0.1, y, zs + 0.03, sh - 0.17, null, l * 50);
      }
      counter(0xd9a6b0); gl(0.25); cRows(true, 0.24);
      for (let k = 0; k < 3; k++) { const x = x0 + 0.5 + k * 0.4; X(P, x, yCeil - 0.55, cz - 0.9, 0.007, 0.34, 0x6a5a48, 5, 'wood'); if (keep(k + 210)) row(x - 0.15, x + 0.15, (j) => ({ w: 0.1, draw: (xc) => GP(P, 'bangleBunch', { v: (k + j) % 4 }, xc, yCeil - 0.6, cz - 0.9, 0, 0.9) })); }
      return true;
    }
    case 'watch': {
      shelves(P, xa, xb, zs, yFloor + 0.3, levels, sh);
      for (let l = 0; l < levels; l++) SR(xa + 0.15, xb - 0.15, sy(l), zs + 0.1, sh - 0.06, l >= levels - 2 ? () => ({ kind: 'wallClock', o: {}, gap: 0.05 }) : null, l * 50);
      counter(0xcfc7b4); gl(0.14); cRows(true, 0.14);
      return true;
    }
    case 'toy': {
      std(); counter(0xdcd0b5);
      // balloons and plastic balls on strings from the ceiling
      for (let k = 0; k < 7; k++) {
        const bx = x0 + 0.5 + (k * (w - 1)) / 6, bz = zBack + 1.2 + (k % 2) * 0.7, by = yCeil - 0.55 - (k % 3) * 0.12;
        for (let j = 0; j < 3; j++) { if (!keep(k * 3 + j + 60)) continue; Iron(P, bx + (j - 1) * 0.08, by + 0.2, bz, 0.004, 0.4, 0.004, 0xcccccc); GP(P, 'ball', { v: (k + j) % 4 }, bx + (j - 1) * 0.1, by - 0.14 - j * 0.04, bz, 0, 1.1); }
      }
      cRows(true, 0.2);
      for (let k = 0; k < 3; k++) if (keep(k + 70)) GP(P, 'ball', { v: k + 1 }, x1 - 0.3 - k * 0.3, yFloor, zFront - 0.3, 0, 1.6); // footballs on the floor
      return true;
    }
    case 'cloth': {
      std(); FUR('hanging garments'); counter(0xd8d0c0); cRows(true, 0.2);
      W_(P, cxC, cTop + 0.07, cz + 0.24, cw - 0.1, 0.015, 0.03, 0x9a7a52); // brass-edged measuring rod
      rail(x1 - 0.12, yFloor + 1.75, zBack + 0.9, zBack + 2.9);
      for (let k = 0; k < 6; k++) if (keep(k + 140, 0.5)) GP(P, k % 3 === 2 ? 'dupatta' : 'saree', { v: (k + 1) % 4 }, x1 - 0.12, yFloor + 1.77, zBack + 1.0 + k * 0.32, -Math.PI / 2, 1); // sarees and dupattas hung over the rail
      return true;
    }
    case 'utensil': {
      std(); counter(0xd0c8b8); cRows(true, 0.3);
      Iron(P, cx, yCeil - 0.5, zBack + 1.5, w - 0.4, 0.02, 0.02, 0x7a7a7c); // rail of hanging pots
      for (let k = 0; k < 6; k++) { const px = x0 + 0.45 + k * (w - 0.9) / 5; Iron(P, px, yCeil - 0.56, zBack + 1.5, 0.006, 0.1, 0.006, 0x7a7a7c); if (keep(k + 20)) GP(P, k % 2 ? 'lota' : 'degchi', { v: k % 2 ? 2 : 3 }, px, yCeil - 0.8, zBack + 1.5, 0, 1.2); }
      for (let k = 0; k < 3; k++) for (let s = 0; s < 2; s++) if (keep(k * 5 + s)) GP(P, 'degchi', { v: k === 1 ? 2 : 0 }, x0 + 0.4 + k * 0.5, yFloor + s * 0.3, zFront - 0.25, 0, 2.3 - s * 0.5); // big dekchi stacks on the floor
      return true;
    }
    case 'electrical': {
      std();
      for (let k = 0; k < 5; k++) { const bx = x0 + 0.45 + k * (w - 0.9) / 4, bz = zBack + 1.3 + (k % 2) * 0.8; Iron(P, bx, yCeil - 0.35, bz, 0.006, 0.55, 0.006, 0x2a2a2a); if (keep(k + 30)) GP(P, 'bulb', {}, bx, yCeil - 0.625, bz, 0, 1.3, Math.PI); } // bulbs on cords
      for (let k = 0; k < 3; k++) if (keep(k + 40)) GP(P, 'tubelight', { len: 1.2 }, x1 - 0.12 - k * 0.1, yFloor + 0.62, zBack + 0.9 + k * 0.05, 0, 1, 0, Math.PI / 2 - 0.04); // tube lights leaning on the wall
      counter(0xd0c8b8); cRows(true, 0.2);
      for (let k = 0; k < 2; k++) if (keep(k + 50)) GP(P, 'wireCoil', { v: k ? 1 : 0 }, x0 + 0.45 + k * 0.55, yFloor, zFront - 0.25, 0, 2.6); // big wire coils on the floor
      return true;
    }
    case 'medical': {
      std(); FUR('medicine shelf'); counter(0xb3aea1); gl(0.2); cRows(true, 0.2);
      B(P, x1 - 0.3, yFloor + 0.55, zBack + 1.0, 0.5, 1.1, 0.5, 0xc4beb0); // refrigerator
      return true;
    }
    case 'stationery': case 'stationery2': {
      std(); counter(0xd8d0c0); cRows(true, 0.22);
      for (let k = 0; k < 3; k++) V(P, x1 - 0.3 - k * 0.15, yFloor, zBack + 1.1, 0.05, 0.05, 0.7, PAPER, 8); // chart-paper rolls
      return true;
    }
    case 'footwear': {
      std(); counter(0xd0c8b8); cRows(true, 0.14);
      return true;
    }
    case 'bag': {
      std(); counter(0xd0c8b8); cRows(false, 0.36);
      Iron(P, cx, yCeil - 0.45, zBack + 1.5, w - 0.4, 0.02, 0.02, 0x7a7a7c);
      for (let k = 0; k < 6; k++) { const bx = x0 + 0.45 + k * (w - 0.9) / 5; Iron(P, bx, yCeil - 0.52, zBack + 1.5, 0.008, 0.12, 0.008, 0x7a7a7c); if (keep(k + 80)) GP(P, 'bagItem', { v: k % 4 }, bx, yCeil - 0.9, zBack + 1.5, 0, 1.1); }
      return true;
    }
    case 'cosmetics': {
      std(); counter(0xd9a6b0); gl(0.14); cRows(true, 0.13);
      B(P, cxC, yFloor + 1.5, zBack + 0.05, 0.7, 0.9, 0.02, 0xb8c8d0, { skip: null }); // mirror on the back wall
      return true;
    }
    case 'jeweller': {
      std(3, sh * 1.1); counter(0xcfc7b4); gl(0.16); cRows(true, 0.15);
      Iron(P, x1 - 0.35, yFloor + 0.5, zBack + 0.6, 0.6, 1.0, 0.5, 0x4a5a58); // steel almirah (safe)
      return true;
    }
    case 'optician': {
      std(3, sh * 1.1);
      B(P, cxC, yFloor + 1.45, zBack + 0.05, 0.9, 0.7, 0.02, 0xb8c8d0, { skip: null });
      B(P, x0 + 0.04, yFloor + 1.5, zBack + 1.6, 0.012, 0.6, 0.45, 0xc7c2b3, { skip: null }); for (let k = 0; k < 5; k++) B(P, x0 + 0.05, yFloor + 1.7 - k * 0.1, zBack + 1.6, 0.006, 0.03, 0.12 - k * 0.018, DARK, { skip: null }); // eye chart
      counter(0xd0c8b8); gl(0.14); cRows(true, 0.12);
      return true;
    }
    case 'mobile': case 'cyber': {
      std(); counter(0xd0c8b8); gl(0.12); cRows(true, 0.18);
      if (trade === 'mobile') rechargeBoard(P, x0 + 0.05, yFloor + 1.5, zBack + 0.95 + Math.min(1.0, (zFront - zBack) * 0.12));
      if (trade === 'cyber') for (let k = 0; k < 2; k++) { const px = x0 + 0.5 + k * 1.1; W_(P, px, yFloor + 0.72, zBack + 0.7, 0.9, 0.04, 0.5); B(P, px, yFloor + 0.95, zBack + 0.7, 0.4, 0.3, 0.05, 0x1a1a22); B(P, px, yFloor + 0.95, zBack + 0.73, 0.35, 0.25, 0.004, 0x5a8ab0, { skip: null }); B(P, px, yFloor + 0.76, zBack + 0.95, 0.4, 0.02, 0.16, 0xb6b1a3); }
      return true;
    }
    case 'plastic': {
      std(); counter(0xd8d0c0); cRows(true, 0.22);
      for (let k = 0; k < 2; k++) for (let s = 0; s < 3; s++) if (keep(k * 3 + s + 190)) GP(P, 'bucket', { v: (k + s) % 4 }, x0 + 0.45 + k * 0.6, yFloor + s * 0.2, zFront - 0.3, 0, 1.7 - s * 0.15); // stacked buckets
      return true;
    }
    case 'pooja': {
      std();
      for (let k = 0; k < 4; k++) { const gx = x0 + 0.5 + k * (w - 1) / 3, gz = zBack + 1.2; Iron(P, gx, yCeil - 0.55, gz, 0.004, 1.0, 0.004, 0x9a8a5a); if (keep(k + 90)) GP(P, 'garland', {}, gx, yCeil - 0.4, gz, 0, 1.3); if (keep(k + 95)) GP(P, 'garland', {}, gx, yCeil - 0.75, gz, 0, 1.3); } // marigold strings
      counter(0xd9c8a0); cRows(true, 0.22);
      return true;
    }
    case 'gift': {
      std(); counter(0xd8d0c0); cRows(true, 0.22);
      return true;
    }
    case 'spices': {
      std(); counter(0xd8d0c0); cRows(true, 0.25);
      for (let k = 0; k < 3; k++) if (keep(k + 100)) GP(P, 'sack', {}, x0 + 0.4 + k * 0.45, yFloor, zFront - 0.3, k * 0.4, 0.95);
      return true;
    }
    case 'sweets2': case 'bakery': {
      std(3, sh * 1.1); counter(0xdcd0b5); gl(0.2); cRows(true, 0.2);
      if (trade === 'sweets2') for (let k = 0; k < 3; k++) GP(P, 'mithaiBox', {}, cxb - 0.15, cy + k * 0.05, cz + 0.17, 0.1 * k, 1); // a stack of sweet boxes
      return true;
    }
    case 'kirana2': {
      shelves(P, xa, xb, zs, yFloor + 0.3, levels, sh);
      counter(0xd8d0c0);
      for (let k = 0; k < 6; k++) GP(P, k % 2 ? 'pickle' : 'jar', k % 2 ? {} : { d: D.toffeeJar }, cxa + 0.15 + k * ((cxb - cxa - 0.3) / 5), cTop, cz - 0.12, k * 1.3, 1.1); // jar row on the counter
      for (let k = 0; k < 3; k++) if (keep(k + 110)) GP(P, 'sack', {}, x0 + 0.4 + k * 0.45, yFloor, zFront - 0.3, k * 0.5, 0.95); // sacks
      return true; // shelf fill, side bay and counter stock: densify()
    }
    case 'dairy': {
      std(3, sh * 1.1); counter(0xd8d0c0);
      for (let k = 0; k < 3; k++) GP(P, 'milkCan', {}, cxa + 0.2 + k * 0.4, cy, cz, 0, 1); // milk cans
      for (let k = 0; k < 2; k++) if (keep(k + 120)) GP(P, 'milkCan', {}, x0 + 0.4 + k * 0.4, yFloor, zFront - 0.3, 0, 1.4);
      return true;
    }
    case 'hardware': {
      std();
      for (let k = 0; k < 5; k++) X(P, x1 - 0.75, yFloor + 0.2 + k * 0.1, zBack + 1.5 + (k % 2) * 0.1, 0.035, 1.3, 0xb8b4aa, 7); // pipes lying on a rack
      counter(0xd0c8b8); cRows(true, 0.2);
      return true;
    }
    case 'tailor': {
      W_(P, cx - 0.5, yFloor + 0.8, zBack + 1.0, 0.8, 0.05, 0.45); for (const s of [-1, 1]) Iron(P, cx - 0.5 + s * 0.35, yFloor + 0.4, zBack + 1.0, 0.04, 0.8, 0.3, 0x2a2a2c);
      B(P, cx - 0.55, yFloor + 0.94, zBack + 1.0, 0.3, 0.12, 0.14, 0x2a2a2c); Z(P, cx - 0.4, yFloor + 0.98, zBack + 1.0 - 0.06, 0.07, 0.02, 0x8a8a8c, 10); FUR('sewing machine', 'cloth bolts'); // sewing machine
      std(); counter(0xd0c8b8); cRows(true, 0.2);
      rail(x1 - 0.12, yFloor + 1.75, zBack + 0.9, zBack + 2.9);
      for (let k = 0; k < 6; k++) if (keep(k + 130, 0.5)) GP(P, k % 3 === 2 ? 'shirt' : 'kurta', { v: (k + 2) % 4 }, x1 - 0.12, yFloor + 1.74, zBack + 1.0 + k * 0.32, -Math.PI / 2, 1); // stitched kurtas and shirts on hangers
      V(P, x0 + 0.4, yFloor + 0.9, zFront - 0.35, 0.16, 0.12, 0.6, 0xd8c8a8, 9); V(P, x0 + 0.4, yFloor, zFront - 0.35, 0.012, 0.012, 0.9, 0x5a4a3a, 5); // dress form
      return true;
    }
    case 'barber': {
      B(P, cx, yFloor + 1.35, zBack + 0.05, 1.3, 0.9, 0.02, 0xb8c8d0, { skip: null });
      Iron(P, cx, yFloor + 1.35, zBack + 0.03, 1.38, 0.98, 0.012, 0x5a3a24);
      W_(P, cx, yFloor + 0.82, zBack + 0.3, 1.5, 0.04, 0.3);
      row(cx - 0.68, cx + 0.68, (k) => ({ w: 0.15, draw: (xc) => GP(P, k % 3 === 2 ? 'soap' : 'toiletry', { d: k % 3 === 2 ? D.soapBlue : [D.hairOil, D.shampoo][k % 2] }, xc, yFloor + 0.84, zBack + 0.3, k, 1.1) }));
      for (let k = 0; k < 2; k++) { const px = cx - 0.5 + k * 1.0, pz = zBack + 1.7; V(P, px, yFloor, pz, 0.2, 0.06, 0.3, 0x2a2a2c, 8); V(P, px, yFloor + 0.3, pz, 0.06, 0.06, 0.3, 0x8a8a8c, 6); B(P, px, yFloor + 0.62, pz, 0.5, 0.1, 0.5, 0x7a1a1a); B(P, px, yFloor + 1.0, pz - 0.22, 0.5, 0.65, 0.1, 0x7a1a1a); } // barber chairs
      counter(0xd0c8b8); FUR('chair', 'mirror');
      return true;
    }
    case 'dhaba2': { // 3 Dec: a real eating place: shelf wall behind, then dhabaFurniture (cooking counter, seating, rack, matka)
      shelves(P, xa, xb, zs, yFloor + 0.3, Math.min(levels, 3), sh);
      for (let l = 0; l < Math.min(levels, 3); l++) SR(xa + 0.08, xb - 0.08, sy(l), zs + 0.03, sh - 0.06, null, l * 50);
      dhabaFurniture(P, g);
      return true;
    }
    case 'gas': { gasStock(P, g); return true; }
    case 'seeds2': case 'ration': case 'chakki': {
      const lv = trade === 'chakki' ? 2 : levels, lsh = trade === 'chakki' ? (sh * levels) / 2 : sh;
      shelves(P, xa, xb, zs, yFloor + 0.3, lv, lsh);
      counter(0xd0c8b8);
      const bag = trade === 'seeds2' ? (k) => (k % 2 ? 'fertBag' : 'seedBag') : () => 'sack';
      for (let k = 0; k < 5; k++) if (keep(k + 170)) GP(P, bag(k), {}, x0 + 0.4 + k * 0.4, yFloor, zFront - 0.42 - (k % 2) * 0.05, k * 0.4, trade === 'seeds2' ? 1.0 : 1.05, trade === 'seeds2' ? -0.12 : 0); // bags and sacks by the door
      for (let k = 0; k < 4; k++) if (keep(k + 180)) GP(P, bag(k + 1), {}, x0 + 0.6 + k * 0.4, yFloor, zFront - 0.9, k * 0.7, 1.05, trade === 'seeds2' ? -0.12 : 0);
      V(P, cxC + cw / 2 - 0.3, cTop, cz, 0.16, 0.1, 0.06, STEEL, 10); B(P, cxC + cw / 2 - 0.3, cTop + 0.16, cz, 0.02, 0.2, 0.02, 0x4a4a4c); X(P, cxC + cw / 2 - 0.3, cTop + 0.27, cz, 0.008, 0.5, 0x4a4a4c, 5, 'rust'); // weighing scale
      if (trade === 'chakki') { B(P, x1 - 0.75, yFloor + 0.55, zBack + 1.3, 0.9, 1.1, 0.9, 0x6a6e70); V(P, x1 - 0.75, yFloor + 1.1, zBack + 1.3, 0.34, 0.12, 0.5, 0x8a8e90, 10); GP(P, 'sack', {}, x1 - 0.75, yFloor, zBack + 2.1, 0, 0.7); } // the mill, its hopper and a sack of flour
      return true;
    }
    case 'cycle': case 'tractor': case 'smith': case 'carpenter': {
      const big = trade === 'tractor';
      W_(P, cx - 0.2, yFloor + 0.45, zBack + 1.25, w * 0.5, 0.9, 0.6, 0x6a5a48); FUR('workbench'); // workbench
      shelves(P, xa, xb, zs, yFloor + 0.3, 3, (top - 0.3) / 3);
      Iron(P, x1 - 0.5, yFloor + 0.3, zBack + 1.1, 0.4, 0.6, 0.3, 0x4a4a4c);
      for (let k = 0; k < 4; k++) if (keep(k + 150)) GP(P, 'tyreFlat', { d: D.tyre }, x0 + 0.5 + (k % 2) * 0.62, yFloor + Math.floor(k / 2) * 0.15, zFront - 0.5, k, big ? 1.25 : 1); // tyres stacked flat
      for (let k = 0; k < 5; k++) if (keep(k + 160)) GP(P, TOOLS[trade][k % 8], { v: k % 4 }, cx - 0.2 - w * 0.2 + k * (w * 0.4 / 4), yFloor + 0.9, zBack + 1.25 + (k % 2 ? 0.1 : -0.1), k * 0.9, 1); // tools on the bench
      return true;
    }
    case 'photo': {
      for (let k = 0; k < 8; k++) { const fx = x0 + 0.45 + (k % 4) * 0.8, fy = yFloor + 1.9 - Math.floor(k / 4) * 0.7; B(P, fx, fy, zBack + 0.05, 0.5, 0.6, 0.03, 0x5a3a24, { skip: null }); B(P, fx, fy, zBack + 0.07, 0.4, 0.5, 0.006, pal(k, MUTED), { skip: null }); } // framed prints
      for (const s of [-1, 0, 1]) Iron(P, x1 - 0.5 + s * 0.12, yFloor + 0.55, zBack + 1.5 + s * 0.1, 0.02, 1.1, 0.02, 0x2a2a2c); B(P, x1 - 0.5, yFloor + 1.18, zBack + 1.5, 0.18, 0.14, 0.14, 0x1a1a1a); // tripod and camera
      V(P, x0 + 0.6, yFloor, zBack + 1.5, 0.15, 0.15, 0.45, 0x6a4a2a, 8);
      counter(0xd0c8b8); cRows(false, 0.2);
      return true;
    }
    default: return false;
  }
}

// ------------------------------------------------------------------------------------------------ dense stock (2 Dec)
/** Trades that get the dense layer: back row, filled front row, a side-wall bay, hanging strips and more on the counter. */
const DENSE = new Set(['kirana2', 'stationery2', 'cloth', 'tailor', 'mobile', 'cyber', 'utensil', 'hardware', 'electrical', 'seeds2', 'cycle', 'tractor', 'chakki', 'ration', 'smith', 'carpenter', 'footwear', 'toy', 'gift', 'plastic', 'stationery', 'cosmetics', 'medical', 'spices', 'pooja']);
const tint = (c, f) => new THREE.Color(c).multiplyScalar(f).getHex();
const PK = [0xc8402f, 0x2f6fb0, 0xe0a82a, 0x3a9a58, 0xd86aa0, 0xe07a2a, 0x7a4aa8, 0x2aa0a8, 0xc0bbad];

function densify(P, trade, g) {
  const { x0, x1, zBack, zFront, yFloor, yCeil, seed } = g;
  const w = x1 - x0, cx = (x0 + x1) / 2, d = zFront - zBack, zs = zBack + 0.24;
  const top = Math.min(yCeil - yFloor - 0.35, 2.15), levels = trade === 'chakki' ? 2 : ['cycle', 'tractor', 'smith', 'carpenter'].includes(trade) ? 3 : Math.max(3, Math.floor((top - 0.3) / 0.42)), sh = (top - 0.3) / levels;
  const cz = zFront - 0.55, cxC = cx + w * 0.1, cw = w * 0.6, cy = yFloor + 0.95 + 0.025;
  // u.draw(spec, scale, a, y, dz, r): a runs along the shelf; on the side wall the items turn to face +x
  const mk = (sideBase, sideWall) => ({ draw: (sp, s, a, y, dz, r) => drawSpec(P, sp, s, sideWall ? sideBase + dz : a, y, sideWall ? a : sideBase + dz, (r(2) - 0.5) * 0.25, sideWall ? Math.PI / 2 : 0) });
  const tag = trade.length * 7 + seed;
  // fill one shelf run: levels x depth lines; `lines` = [dz, front?]
  const fill = (u, a0, a1, yBase, lv, lsh, lines, salt) => {
    for (let l = 0; l < lv; l++) {
      const y = yBase + l * lsh + 0.015;
      LVB = hash1(tag + salt + l * 5.3, 3);
      lines.forEach(([dz, front], li) => {
        let a = a0, k = 0;
        while (k < 80) {
          const r = (i) => rnd(tag + salt + li * 131 + l * 17, k * 9 + i), sp = specFor(trade, r, front), f = fitSpec(sp, lsh - 0.05, r), e = effBack();
          if (a + f.w > a1) break;
          if (!emptyAt(a - a0, k, salt * 7 + l * 31 + li * 3) && (e >= 1 || hash1(tag + salt + l * 17 + a * 40, k) < e)) u.draw(sp, f.s, a + f.w / 2, y, dz, r);
          a += spacing(f.w, r(13)); k++;
        }
      });
    }
  };
  const back = mk(zs, false);
  const lines = DENSE_LINES[trade] || [[-0.13, false], [0.0, false], [0.15, true]];
  if (trade === 'kirana2') fill(back, x0 + 0.18, x1 - 0.18, yFloor + 0.3, levels, sh, lines, 1);
  else fill(back, x0 + 0.18, x1 - 0.18, yFloor + 0.3, levels, sh, [[0.17, true]], 1); // 3 Dec: only the front lip is added (the second row behind the first was hidden, its triangles go to the counter and the otla display)
  // hanging strips of sachets (grocery, tea) and charger cards (mobile) under the upper planks, front edge, spaced wide (84 triangles each)
  if (['kirana2', 'mobile', 'cyber'].includes(trade)) for (let l = 1; l <= Math.min(levels, 2); l++) for (let a = x0 + 0.4; a < x1 - 0.4; a += 0.9 / Math.max(0.35, DF)) {
    const rr = rnd(tag + l * 5, a * 13), des = trade === 'mobile' || trade === 'cyber' ? D.chargerBox : DES.sachets[Math.floor(rr * 4)];
    GP(P, 'sachets', { d: des }, a, yFloor + 0.3 + l * sh - 0.015, zs + 0.2, (rr - 0.5) * 0.3, 0.75 + rr * 0.2);
  }
  // a second bay on the side (left) wall: planks along z with their own rows, clear of the front sacks and the back shelf
  const zA = zBack + 0.6, zB = zFront - 1.2;
  if (zB - zA > 0.7) {
    const sbx = x0 + 0.22, slv = Math.max(3, levels - 1), ssh = (top - 0.3) / slv, u = mk(sbx, true);
    for (let l = 0; l <= slv; l++) W_(P, sbx, yFloor + 0.3 + l * ssh, (zA + zB) / 2, 0.36, 0.03, zB - zA);
    for (const zz of [zA + 0.025, zB - 0.025]) W_(P, sbx, yFloor + 0.3 + (slv * ssh) / 2, zz, 0.36, slv * ssh, 0.05, 0x6a4e34);
    if (CURPIC !== null) { const hq = Math.min(ssh - 0.05, 0.45), len = zB - zA - 0.1; for (let l = 0; l < slv; l++) picStrip(P, zA + 0.05, len, yFloor + 0.3 + l * ssh + 0.015 + hq / 2, sbx - 0.15, hq, l * 17 + 9, Math.PI / 2); }
    fill(u, zA + 0.08, zB - 0.08, yFloor + 0.3, slv, ssh, [[-0.07, false], [0.08, true]], 2);
  }
  // counter: a second row of stock behind and in front of the existing one
  let a = cxC - cw / 2 + 0.1; const a1 = cxC + cw / 2 - 0.1, a00 = a, cu = { draw: (sp, s, aa, y, dz, r) => drawSpec(P, sp, s, aa, y, cz + dz + 0.17, (r(2) - 0.5) * 0.25, 0) };
  LVB = hash1(tag + 77, 3);
  for (let k = 0; k < 40; k++) { // the counter's extra lip line (3 Dec: clustered, random mix, zone density = front)
    const r = (i) => rnd(tag + 77, k * 9 + i), sp = specFor(trade, r, k % 3 === 0), f = fitSpec(sp, 0.2, r), e = effFront();
    if (a + f.w > a1) break;
    if (!emptyAt(a - a00, k, 91) && (e >= 1 || hash1(tag + k * 7, a * 31) < e)) cu.draw(sp, f.s, a + f.w / 2, cy, 0.05, r);
    a += spacing(f.w, r(13));
  }
}
const DENSE_LINES = { kirana2: [[-0.13, false], [0.0, false], [0.15, true]] };

// ---------------------------------------------------------------------------------------- front threshold display (2 Dec)
// The street sees the opening, not the back wall 4 m behind it. So the main display stands on the otla at the threshold: a low crate bank with the
// trade's goods in two lines, a tall rack at each end of a wide shop, and a rail of hanging goods under the chajja / slab. Frame: g.pf = how far the
// otla platform runs in front of the wall's back face (z from zFront), g.hangY = underside of whatever overhangs it.
// 2 Dec: what hangs is what the trade sells (kurtas and sarees for cloth, chappals for footwear, pots, buckets, bags, bulbs, tyres, tools, bangles).
const HANG = { cloth: 'cloth', tailor: 'cloth', utensil: 'pots', plastic: 'buckets', toy: 'balloons', gift: 'balloons', footwear: 'shoes', bag: 'bags', electrical: 'bulbs', cycle: 'tyres', tractor: 'tyres', smith: 'tools', carpenter: 'tools', hardware: 'tools', bangle: 'bangles', pooja: 'garlands', mobile: 'cards', cyber: 'cards', medical: 'strips', spices: 'strips', dairy: 'strips' };
const frontFrame = (g) => {
  const fd = Math.min(0.5, (g.pf ?? 0.6) - 0.35), w = g.x1 - g.x0, cx = (g.x0 + g.x1) / 2;
  return { fd, w, cx, zc: g.zFront + 0.33 + Math.max(fd, 0) / 2, hy: g.hangY ?? g.yCeil - 0.55, zh: g.zFront + 0.33 + Math.max(fd, 0.2) * 0.85 };
};
function frontDisplay(P, trade, g) {
  const { x0, x1, yFloor, seed } = g, { fd, w, cx, zc, hy, zh } = frontFrame(g);
  const tag = trade.length * 7 + seed + 313, dn = Math.max(0.12, DENS), style = HANG[trade] || 'sachets';
  const r = (i, k) => hash1(tag + i * 17, k);
  // 3 Dec stage 1 (real 3D models, all through the shared goods3d bucket, so no extra draw call and the same LOD as the stock): a mannequin stands at the left end of a cloth or tailor front (replacing the left rack of a wide shop),
  // an airer stands at the right end of a wide cloth / tailor front, a door mat lies at the shop threshold, bags sit on the otla table of cloth and cosmetics shops, big tractor tyres lean at a tractor workshop.
  const clothy = trade === 'cloth' || trade === 'tailor', mq = clothy && fd >= 0.22 && realCount('mannequin') > 0, ar = clothy && w >= 3.6 && fd >= 0.22 && realCount('airer') > 0, tt = trade === 'tractor' && fd >= 0.22 && realCount('tractorTyre') > 0;
  if (mq) GP(P, 'mannequin', { v: seed }, x0 + 0.4, yFloor, zc, (r(1, 2) - 0.5) * 0.5, 1);
  if (ar) GP(P, 'airer', { v: seed }, x1 - 0.42, yFloor, zc, Math.PI / 2 + (r(2, 2) - 0.5) * 0.3, 0.8);
  if (tt) { GP(P, 'tractorTyre', { v: seed }, x0 + 0.5, yFloor, zc, 0, 0.8); if (w > 3) GP(P, 'tractorTyre', { v: seed + 1 }, x1 - 0.5, yFloor, zc, 0.15, 0.8); }
  if (realCount('doormat') > 0 && !['cycle', 'tractor', 'smith', 'carpenter', 'hardware', 'chakki', 'seeds2', 'dhaba2'].includes(trade) && hash1(tag, 41) < 0.6) GP(P, 'doormat', { v: seed }, cx + (hash1(tag, 42) - 0.5) * w * 0.4, yFloor + 0.022, g.zFront - 0.22, (hash1(tag, 43) - 0.5) * 0.25, 1);
  // hanging goods: a rail, then a style per trade
  Iron(P, cx, hy, zh, w - 0.4, 0.015, 0.015, 0x6a6a6c);
  const step = ({ cloth: 0.46, pots: 0.4, buckets: 0.42, tyres: 0.75, bags: 0.5, tools: 0.3, shoes: 0.3, bulbs: 0.3, bangles: 0.3, balloons: 0.34, garlands: 0.4, cards: 0.45, strips: 0.5, sachets: 0.5 }[style] || 0.4) / Math.max(0.35, DF);
  let vj = 0, hk = hy; // 3 Dec: each hanging piece drops to its own height (+-6 cm), is offset and spaced at random
  const cord = (a, len) => Iron(P, a, hy - (len - vj) / 2, zh, 0.004, len - vj, 0.004, 0x8a8a8c);
  for (let a = (mq ? x0 + 0.95 : x0 + 0.3) + r(0, 1) * 0.15, k = 0; a < x1 - 0.25; a += step * (0.7 + 0.7 * r(k, 9)), k++) {
    const rr = r(k, 3), v = Math.floor(rr * 3.99); vj = (r(k, 8) - 0.5) * 0.12; hk = hy + vj;
    if (r(k, 4) < 0.07 || (tt && style === 'tyres') || (ar && a > x1 - 0.95)) continue; // the odd gap on the rail (none over the airer or the big tyres)
    switch (style) {
      case 'cloth': GP(P, rr > 0.72 ? 'saree' : rr > 0.36 ? 'kurta' : 'shirt', { v }, a, hk - 0.012, zh, (rr - 0.5) * 0.3); break;
      case 'pots': cord(a, 0.34); GP(P, rr > 0.5 ? 'lota' : 'degchi', { v: rr > 0.8 ? 2 : 0 }, a, hk - 0.5, zh, 0, 1.2); break;
      case 'buckets': cord(a, 0.3); GP(P, k % 2 ? 'mug' : 'bucket', { v }, a, hk - 0.5, zh, 0, 1.0); break;
      case 'balloons': cord(a, 0.3 + rr * 0.1); GP(P, 'ball', { v }, a, hk - 0.5 - rr * 0.1, zh, 0, 1.0); break;
      case 'shoes': GP(P, 'chappal', { v: v + k }, a, hk - 0.18, zh, 0, 1, Math.PI / 2); cord(a, 0.05); break; // pairs hung heel-up, footbeds to the street
      case 'bags': cord(a, 0.2); GP(P, 'bagItem', { v }, a, hk - 0.58, zh, (rr - 0.5) * 0.4, 1.1); break;
      case 'bulbs': cord(a, 0.3 + rr * 0.1); GP(P, 'bulb', {}, a, hk - 0.3 - rr * 0.1, zh, 0, 1.3, Math.PI); break;
      case 'tyres': GP(P, 'tyre', { d: D.tyre }, a, hk - 0.62, zh, 0, 0.9); break;
      case 'tools': cord(a, 0.1); GP(P, ['hammer', 'spanner', 'screwdriver', 'saw'][k % 4], { v }, a, hk - 0.5, zh, 0, 1.2, 0, k % 4 === 3 ? 0 : 0); break;
      case 'bangles': for (let q = 0; q < 3; q++) GP(P, 'bangleBunch', { v: (v + q) % 4 }, a, hk - 0.1 - q * 0.1, zh, 0, 1); break;
      case 'garlands': GP(P, 'garland', {}, a, hk - 0.02, zh, 0, 1.3); break;
      case 'cards': GP(P, 'sachets', { d: D.chargerBox }, a, hk, zh, (rr - 0.5) * 0.3, 0.9); break;
      case 'strips': GP(P, 'sachets', { d: [D.medWhite, D.medGreen, D.sachet][v % 3] }, a, hk, zh, (rr - 0.5) * 0.3, 0.9); break;
      default: GP(P, 'sachets', { d: DES.sachets[Math.floor(rr * 4)] }, a, hk, zh, (rr - 0.5) * 0.3, 0.9); // a strip of snack sachets
    }
  }
  if (fd < 0.22) return; // a platform too shallow for a table: hanging goods only
  if (trade === 'dhaba2') { // a dhaba's otla holds a plank bench, not a crate bank of packs; clear of the cook's end
    if (w >= 3.4) { const bx = x0 + 1.0; W_(P, bx, yFloor + 0.4, zc, 1.3, 0.04, Math.min(0.3, fd), 0x8a6a4a, { skip: ['ny'] }); for (const sx of [-1, 1]) W_(P, bx + sx * 0.55, yFloor + 0.19, zc, 0.05, 0.38, Math.min(0.26, fd * 0.9), 0x6a4e34, { skip: ['ny'] }); FUR('bench'); }
    return;
  }
  // crate bank across the middle of the opening, goods in two lines on its top
  const tw = Math.min(w * 0.62, 3.2), ty = yFloor + 0.62, tx0 = cx - tw / 2, tx1 = cx + tw / 2;
  W_(P, cx, yFloor + 0.3, zc, tw, 0.6, fd * 0.96, 0x7a5a3a, { skip: ['ny'] });
  W_(P, cx, ty - 0.01, zc, tw + 0.04, 0.03, fd, WOOD, { skip: ['ny'] });
  const row2 = (xa, xb, yb, z, hmax, salt, lines) => lines.forEach(([dz, front], li) => {
    let a = xa, k = 0; LVB = hash1(tag + salt, 3.3);
    while (k < 60) {
      const rr = (i) => hash1(tag + salt + li * 131, k * 9 + i), sp = specFor(trade, rr, front), f = fitSpec(sp, hmax, rr), e = effFront();
      if (a + f.w > xb) break;
      if (!emptyAt(a - xa, k, salt * 3 + li * 11) && (e >= 1 || hash1(tag + a * 40, k) < e)) drawSpec(P, sp, f.s, a + f.w / 2, yb, z + dz, (rr(2) - 0.5) * 0.25, 0);
      a += spacing(f.w, rr(13)); k++;
    }
  });
  if (CURPIC !== null) picStrip(P, tx0 + 0.06, tx1 - tx0 - 0.12, ty + 0.005 + 0.16, zc - fd * 0.44, 0.32, 62); // the printed packed row at the back of the otla table
  row2(tx0 + 0.06, tx1 - 0.06, ty + 0.005, zc, 0.3, 5, [[-fd * 0.32, false], [0, false], [fd * 0.32, true]]); // 3 Dec: three lines on the otla table
  if ((trade === 'cloth' || trade === 'cosmetics' || trade === 'bag') && realCount('bagItem') > 0) for (let q = 0; q < 2; q++) GP(P, 'bagItem', { v: q + seed }, cx + (q ? 1 : -1) * tw * (0.18 + 0.1 * hash1(tag, 50 + q)), ty + 0.005, zc + fd * 0.1, (hash1(tag, 52 + q) - 0.5) * 0.9, 1.25); // display bags standing on the table
  if (w < 3.6) return;
  for (const sd of [-1, 1]) { // a tall rack at each end
    if ((sd < 0 && (mq || tt)) || (sd > 0 && (ar || tt))) continue; // the mannequin, airer or big tyres stand where that rack would be
    const rx = sd < 0 ? x0 + 0.42 : x1 - 0.42, rw = 0.56, lv = 3, rsh = 0.45, ry0 = yFloor + 0.12;
    for (const px of [rx - rw / 2, rx + rw / 2]) W_(P, px, ry0 + (lv * rsh) / 2, zc, 0.04, lv * rsh, fd * 0.9, 0x6a4e34, { skip: ['ny'] });
    for (let l = 0; l <= lv; l++) W_(P, rx, ry0 + l * rsh, zc, rw, 0.03, fd * 0.9, WOOD, { skip: ['ny'] });
    if (CURPIC !== null) for (let l = 0; l < lv; l++) picStrip(P, rx - rw / 2 + 0.05, rw - 0.1, ry0 + l * rsh + 0.015 + (rsh - 0.06) / 2, zc - fd * 0.4, Math.min(rsh - 0.06, 0.4), 63 + l + (sd > 0 ? 7 : 0)); // each rack level backed by a printed row
    for (let l = 0; l < lv; l++) row2(rx - rw / 2 + 0.05, rx + rw / 2 - 0.05, ry0 + l * rsh + 0.015, zc, rsh - 0.06, 20 + l + (sd > 0 ? 7 : 0), fd > 0.3 ? [[-fd * 0.2, false], [fd * 0.22, true]] : [[0, false]]);
  }
}
/** Mid-distance threshold: the trade's printed shelf picture hung on the rail and stood on the crate bank (a handful of quads). */
function frontLite(P, trade, g) {
  const { x0, x1, yFloor } = g, { fd, w, cx, zc, hy, zh } = frontFrame(g), pic = PICOF[trade] ?? PIC.pack;
  for (let a = x0 + 0.6, k = 0; a < x1 - 0.5 && k < 4; a += (w - 1.1) / 3, k++) putPicture(P, PSET[k % PSET.length] ?? pic, a, hy - 0.2, zh, 0.7, 0.35, 0, { a: 0.1 * (k % 3), b: 0.9 + 0.033 * (k % 3), flip: k % 2 === 1 });
  if (fd < 0.22) return;
  const tw = Math.min(w * 0.62, 3.2);
  W_(P, cx, yFloor + 0.31, zc, tw, 0.62, fd * 0.96, 0x7a5a3a, { skip: ['ny'] });
  for (let k = 0; k < 2; k++) putPicture(P, PSET[(k + 1) % PSET.length] ?? pic, cx - tw / 4 + k * tw / 2, yFloor + 0.62 + 0.17, zc + fd * 0.3, tw / 2 - 0.05, 0.34, 0, { a: 0.05 + 0.1 * k, b: 0.95 - 0.1 * k, flip: k === 1 });
}

const triCount = (P) => { let n = 0; for (const b of P.m.values()) n += b.idx.length / 3; return n; };
const snapOf = (P) => { const o = new Map(); for (const [m, b] of P.m) o.set(m, [b.pos.length, b.nor.length, b.uv.length, b.col.length, b.idx.length]); return o; };
const rollback = (P, snap) => { for (const [m, b] of [...P.m]) { const s = snap.get(m); if (!s) { P.m.delete(m); continue; } b.pos.length = s[0]; b.nor.length = s[1]; b.uv.length = s[2]; b.col.length = s[3]; b.idx.length = s[4]; } };

/**
 * Draws the stock. Returns true when the trade is handled (the caller then skips its generic shelves). 2 Dec: every shop's stock is held to
 * TRI_BUDGET triangles: the full pass is tried first and, when it is over, rolled back and redrawn with a lower DENS (the threshold display, the
 * packed backing band and the counter always stay; only loose shelf items thin out).
 */
export function stockInterior(P, trade, g) {
  if (!STOCKED.has(trade)) return false;
  CUR = trade.length * 7 + g.seed * 13 + Math.round(g.x1 * 10);
  CURPIC = PICOF[trade] ?? PIC.pack; PSET = PICSET[trade] ?? [CURPIC, PIC.medicine, PIC.steel]; // kirana-type shops: the pack picture first, then medicine and steel
  const snap = snapOf(P), t0 = triCount(P);
  let done = false;
  const attempt = (db, df) => { DB = db; DF = df; DENS = Math.max(db, df * 0.85); done = stockBase(P, trade, g); if (done && DENSE.has(trade)) densify(P, trade, g); if (done && trade !== 'gas') frontDisplay(P, trade, g); const nn = triCount(P) - t0; return nn; };
  // 3 Dec (art director: fill the counter and the otla first): the front keeps its full density and the shelf walls thin to fit TRI_BUDGET; only when the front alone is over does it thin too.
  let df = 1, a = attempt(0.03, 1); // front at full density, shelf walls at the floor
  for (let i = 0; i < 5 && a > TRI_BUDGET; i++) { rollback(P, snap); df *= 0.72; a = attempt(0.03, df); }
  if (a > TRI_BUDGET) { rollback(P, snap); df = 0.03; attempt(0.03, df); } // the floor always fits
  else if (df >= 1) { // the front fits whole: give the shelf walls whatever budget is left
    rollback(P, snap);
    let n = attempt(1, 1);
    if (n > TRI_BUDGET) {
      let db = Math.max(0.03, 0.03 + ((TRI_BUDGET - a) / Math.max(1, n - a)) * 0.97 * 0.9);
      for (let i = 0; i < 4; i++) {
        rollback(P, snap); n = attempt(db, 1);
        if (n <= TRI_BUDGET) break;
        db = i === 3 ? 0.03 : Math.max(0.03, db * 0.8);
      }
      if (n > TRI_BUDGET) { rollback(P, snap); attempt(0.03, 1); }
    }
  }
  DENS = 1; DB = 1; DF = 1;
  return done;
}

/** Stock for kiosks and carts by what they sell. Returns true if handled. y is the top of the board / counter. */
export function stockStall(P, kind, x0, x1, z, y, seed) {
  const R = (k) => rnd(seed, k), pal = (k, set = BRIGHT) => set[Math.floor(R(k) * set.length)];
  const xa = x0 + 0.1, xb = x1 - 0.1, v = (k) => Math.floor(R(k) * 4);
  const items = (w, fn) => row(xa, xb, (k) => ({ w, draw: (xc) => fn(xc, k) }));
  switch (kind) {
    case 'fruit': items(0.3, (xc, k) => { if (k % 2) GP(P, 'bananas', {}, xc, y + 0.03, z - 0.05, k * 1.7, 1.5); else { GP(P, 'basket', {}, xc, y, z - 0.02, k, 1); for (let q = 0; q < 4; q++) GP(P, 'tomato', { d: D.tomato }, xc + Math.cos(q * 1.6) * 0.06, y + 0.06, z - 0.02 + Math.sin(q * 1.6) * 0.06, q, 1.1); } }); return true;
    case 'bangle': items(0.14, (xc, k) => { GP(P, 'bangleBox', {}, xc, y, z + 0.08, 0.05 * k, 0.9); GP(P, 'bangleSet', { v: v(k) }, xc, y, z - 0.08, k, 0.9); }); return true;
    case 'toy': items(0.22, (xc, k) => { GP(P, k % 2 ? 'toyCar' : 'ball', { v: v(k) }, xc, y, z, k * 0.7, k % 2 ? 1.3 : 1.0); }); return true;
    case 'food': items(0.26, (xc, k) => { if (k % 2) GP(P, 'degchi', { v: 0 }, xc, y, z, 0, 0.9); else GP(P, 'thali', { v: 0, }, xc, y, z, 0, 0.8); }); return true;
    case 'mobile': items(0.12, (xc, k) => GP(P, k % 3 ? 'phoneStand' : 'cableBundle', { v: 1 }, xc, y, z, 0, 1)); return true;
    case 'veg': items(0.34, (xc, k) => { GP(P, 'basket', {}, xc, y, z, k, 1.05); const kd = ['tomato', 'onion', 'potato', 'brinjal'][k % 4], d = [D.tomato, D.onion, D.potato, D.brinjal][k % 4]; for (let q = 0; q < 5; q++) GP(P, kd, { d }, xc + Math.cos(q * 1.3) * 0.08, y + 0.07 + (q > 3 ? 0.04 : 0), z + Math.sin(q * 1.3) * 0.08, q * 1.1, 1.2); }); return true; // baskets of tomato, onion, potato, brinjal
    case 'cane': { // press machine, a bundle of cane, a tray of glasses
      Iron(P, xa + 0.3, y + 0.3, z, 0.5, 0.6, 0.4, 0x8a8e90); V(P, xa + 0.3, y + 0.6, z, 0.17, 0.17, 0.05, STEEL, 8); Iron(P, xa + 0.3, y + 0.4, z + 0.28, 0.1, 0.04, 0.2, 0x5a5a5c);
      for (let q = 0; q < 6; q++) X(P, xb - 0.5 + (q % 3) * 0.06, y + 0.05 + Math.floor(q / 3) * 0.1, z - 0.1, 0.045, 0.85, 0x6a9a3a, 6);
      row(xa + 0.9, xb - 1.2, (k) => ({ w: 0.1, draw: (xc) => GP(P, 'teaGlass', { v: 1 }, xc, y, z + 0.1, 0, 1.1) })); return true;
    }
    case 'news': row(xa, xb, (k) => ({ w: 0.3, draw: (xc) => { const n = 2 + (k % 3); for (let q = 0; q < n; q++) B(P, xc + (q - 1) * 0.015, y + 0.012 + q * 0.026, z - 0.06, 0.26, 0.024, 0.36, q % 2 ? 0xc0bbad : pal(k + q, [0xd8d0b8, 0xc5d5dd, 0xddcebf]), { ry: (q - 1) * 0.12 }); GP(P, 'notebooks', { n: 3, v: v(k) }, xc + 0.02, y, z + 0.16, 0.2, 0.9); } })); return true; // newsprint stacks and magazines
    case 'gola': { B(P, xa + 0.3, y + 0.14, z, 0.5, 0.28, 0.4, 0xc2bcae); for (let q = 0; q < 7; q++) GP(P, 'bottle', { d: [D.sodaOrange, D.sodaLime, D.sodaCola][q % 3] }, xa + 0.75 + q * 0.12, y, z + 0.1, q, 0.8); return true; } // ice block and syrup bottles
    case 'kulfi': items(0.26, (xc, k) => { GP(P, 'matka', {}, xc, y, z - 0.05, k, 1.1); GP(P, 'mug', { v: 0 }, xc, y + 0.26, z - 0.05, 0, 0.6); }); return true; // matkas with a cloth-red lid
    case 'corn': { for (let q = 0; q < 12; q++) X(P, xa + 0.2 + (q % 6) * 0.11, y + 0.06 + Math.floor(q / 6) * 0.1, z - 0.1, 0.045, 0.3, q % 3 ? 0xe8c63a : 0xd8d84a, 6); V(P, xb - 0.35, y, z + 0.05, 0.22, 0.2, 0.18, 0x2a2826, 8); return true; } // cobs and a coal brazier
    case 'chai': { GP(P, 'kettle', {}, xa + 0.3, y, z - 0.05, 0, 1.6); GP(P, 'degchi', { v: 2 }, xa + 0.75, y, z - 0.05, 0, 1.1); row(xa + 1.0, xb, (k) => ({ w: 0.09, draw: (xc) => { GP(P, 'teaGlass', { v: k % 2 }, xc, y, z + 0.12, 0, 1.1); if (k % 3 === 0) GP(P, 'jar', { d: D.toffeeJar }, xc, y, z - 0.1, k, 0.9); } })); return true; }
    case 'nuts': items(0.2, (xc, k) => { GP(P, k % 2 ? 'basket' : 'sack', {}, xc, y, z - 0.05, k, k % 2 ? 0.8 : 0.45); GP(P, 'packet', {}, xc + 0.02, y, z + 0.13, k * 0.3, 0.7); }); return true; // sacks and baskets of nuts, packets
    case 'sweet': items(0.34, (xc, k) => GP(P, 'sweetsTray', { d: [D.laddoo, D.barfi, D.gulab, D.jalebi][k % 4], barfi: k % 4 === 1 }, xc, y, z, 0, 1)); return true;
    case 'milk': items(0.3, (xc) => GP(P, 'milkCan', {}, xc, y, z, 0, 1.05)); return true;
    case 'drink': items(0.2, (xc, k) => { if (k % 2) GP(P, 'matka', {}, xc, y, z, k, 0.9); else GP(P, 'tumbler', { v: 0 }, xc, y, z, 0, 1.4); }); return true;
    default: return false;
  }
}

/** Which kiosk/cart stock a name sells (null = the generic crates). */
export function stallGoodsOf(name) {
  const n = name.toLowerCase();
  if (/fruit/.test(n)) return 'fruit';
  if (/vegetable|sabzi/.test(n)) return 'veg';
  if (/sugarcane/.test(n)) return 'cane';
  if (/newspaper/.test(n)) return 'news';
  if (/gola/.test(n)) return 'gola';
  if (/kulfi/.test(n)) return 'kulfi';
  if (/corn|bhutta/.test(n)) return 'corn';
  if (/chai/.test(n)) return 'chai';
  if (/moongphali|chana|namkeen/.test(n)) return 'nuts';
  if (/rewari|gajak/.test(n)) return 'sweet';
  if (/milk/.test(n)) return 'milk';
  if (/bangle/.test(n)) return 'bangle';
  if (/toy|balloon/.test(n)) return 'toy';
  if (/mobile/.test(n)) return 'mobile';
  if (/lassi|juice/.test(n)) return 'drink';
  if (/golgappa|samosa|snack|tikki|dosa|momos|pakora/.test(n)) return 'food';
  return null;
}

/** Strips of snack packs and sachets hanging from a canopy front (cart / stall), so a small stall reads busy from the street. y = top of the strip. */
export function hangStrips(P, x0, x1, y, z, seed) {
  Iron(P, (x0 + x1) / 2, y + 0.02, z, x1 - x0, 0.012, 0.012, 0x6a6a6c);
  for (let a = x0 + 0.12, k = 0; a < x1 - 0.1; a += 0.34, k++) GP(P, 'sachets', { d: DES.sachets[Math.floor(hash1(seed * 3 + k, 1) * 4)] }, a, y, z, (hash1(seed + k, 2) - 0.5) * 0.3, 0.8);
}
