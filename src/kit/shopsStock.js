/**
 * Trade stock for the new-layout shops (24 Nov playtest: "shops are empty inside"). Called from shopsKit.interior() for every
 * trade listed in STOCKED; the shell (floor, lining) is already drawn. Goods are plain boxes, tapered cylinders and low-poly balls
 * merged into the shop's own design geometry (concrete / wood / rust with baked colours), so a shop stays inside the same
 * five batched meshes: no new material, no new draw call, matte. No brands, no lettering on any pack.
 * Frame: x across the shop, z from zBack (shelf wall) to zFront (the open front), y up from yFloor.
 */
import * as THREE from 'three';

const rnd = (seed, k) => { const s = Math.sin(seed * 91.17 + k * 47.31) * 43758.5453; return s - Math.floor(s); };
const BRIGHT = [0xc8402f, 0x2f6fb0, 0xe0a82a, 0x3a9a58, 0xd86aa0, 0xe07a2a, 0x7a4aa8, 0x2aa0a8];
const MUTED = [0xb8654a, 0x5a7a9a, 0xc9a45a, 0x6a8a62, 0xa8708a, 0xc88a52, 0x7a6a9a, 0x5a9a9a];
const STEEL = 0xc2c4c6, BRASS = 0xc4993a, COPPER = 0xb4683c, WHITE = 0xe8e4d8, PAPER = 0xd8cfb8, DARK = 0x3a3632, CREAM = 0xe6dcc0, WOOD = 0x8a6a4a;

/** Trades this module stocks (kiosk/cart kinds are in stockStall). */
export const STOCKED = new Set(['bangle', 'watch', 'toy', 'cloth', 'utensil', 'electrical', 'medical', 'stationery', 'footwear', 'bag', 'cosmetics',
  'jeweller', 'optician', 'mobile', 'plastic', 'pooja', 'gift', 'spices', 'sweets2', 'bakery', 'dairy', 'hardware', 'tailor', 'barber', 'photo', 'cyber', 'kirana2',
  'dhaba2', 'seeds2', 'chakki', 'ration', 'cycle', 'tractor', 'smith', 'carpenter']); // 2 Dec: dense trades (tea/dhaba, seeds, atta chakki, ration, workshops)

export function stockTradeOf(name) {
  const n = name.toLowerCase();
  if (/dhaba|tea stall|tea and|snack|samosa/.test(n)) return 'dhaba2';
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
  const { x0, x1, zBack, yFloor, yCeil, seed } = g;
  const w = x1 - x0 - 0.2, cx = (x0 + x1) / 2, bands = 3, top = Math.min(yCeil - yFloor - 0.35, 2.15), sh = (top - 0.3) / bands;
  for (let l = 0; l < bands; l++) {
    const y = yFloor + 0.3 + l * sh;
    W_(P, cx, y, zBack + 0.24, w, 0.03, 0.4);
    const c = [BRIGHT, MUTED][l % 2][Math.floor(rnd(seed + trade.length * 7, l * 3) * 8)];
    B(P, cx, y + sh * 0.4, zBack + 0.2, w - 0.1, sh * 0.7, 0.12, c, { skip: ['nz', 'ny'] });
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
  if (v === undefined) { _lc.set(hex); _lc.r = Math.min(1, _lc.r * 1.9); _lc.g = Math.min(1, _lc.g * 1.9); _lc.b = Math.min(1, _lc.b * 1.9); v = _lc.getHex(); _lifted.set(hex, v); }
  return v;
};
let DENS = 1; // 0..1: share of shelf items drawn; the budget loop in stockInterior lowers it until the shop's stock fits TRI_BUDGET
let CUR = 0; // seed of the shop being stocked (backing-band colours)
const hash1 = (a, b) => { const s = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return s - Math.floor(s); };
export const TRI_BUDGET = 4000; // triangles of stock per shop (her 2 Dec cap)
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
function shelves(P, xa, xb, z, y0, levels, sh, deep = 0.4) {
  for (let l = 0; l <= levels; l++) W_(P, (xa + xb) / 2, y0 + l * sh, z, xb - xa, 0.03, deep);
  const n = Math.max(2, Math.round((xb - xa) / 1.3) + 1);
  for (let i = 0; i < n; i++) W_(P, xa + 0.025 + (i * (xb - xa - 0.05)) / (n - 1), y0 + (levels * sh) / 2, z, 0.05, levels * sh, deep, 0x6a4e34);
  // packed backing band: a run of coloured blocks against the wall on every level (8 triangles each) so a shelf reads full even where DENS thins the loose items
  for (let l = 0; l < levels; l++) {
    let x = xa + 0.06, k = 0;
    while (x < xb - 0.2) {
      const bw = Math.min((0.34 + hash1(CUR + l * 7, k) * 0.3) * (1 + (1 - DENS) * 1.5), xb - 0.06 - x);
      if (bw < 0.12) break;
      B(P, x + bw / 2, y0 + l * sh + 0.015 + sh * 0.31, z - 0.14, bw - 0.02, sh * (0.5 + hash1(CUR + l, k + 50) * 0.2), 0.1, [BRIGHT, MUTED][(l + k) % 2][Math.floor(hash1(CUR + l * 3, k + 9) * 8)], { skip: ['ny', 'nz'] });
      x += bw; k++;
    }
  }
}
/** Fill x from xa to xb with items; pick(k) -> { w, draw(xc) }. DENS thins the loose items (the pitch is kept, so gaps show the backing band). */
function row(xa, xb, pick, maxN = 60) {
  let x = xa;
  for (let k = 0; k < maxN; k++) {
    const it = pick(k);
    if (x + it.w > xb) break;
    if (DENS >= 1 || hash1(x * 31 + CUR, k) < DENS) it.draw(x + it.w / 2);
    x += it.w;
  }
}

/**
 * Draws the stock. Returns true when the trade is handled (the caller then skips its generic shelves).
 */
function stockBase(P, trade, g) {
  const { x0, x1, zBack, zFront, yFloor, yCeil, seed } = g;
  if (!STOCKED.has(trade)) return false;
  const w = x1 - x0, cx = (x0 + x1) / 2, d = zFront - zBack;
  const R = (k) => rnd(seed + trade.length * 7, k);
  const pal = (k, set = BRIGHT) => set[Math.floor(R(k) * set.length)];
  const zs = zBack + 0.24; // shelf centre line on the back wall
  const top = Math.min(yCeil - yFloor - 0.35, 2.15);
  const cz = zFront - 0.55, cxC = cx + w * 0.1, cw = w * 0.6, cTop = yFloor + 0.95; // the counter the shell draws below
  const levels = Math.max(3, Math.floor((top - 0.3) / 0.42)), sh = (top - 0.3) / levels;
  const sy = (l) => yFloor + 0.3 + l * sh + 0.015; // top of plank l (items stand here)
  const xa = x0 + 0.1, xb = x1 - 0.1;
  const counter = (mat = 0xd8d0c0) => {
    P.box('plaster', cxC, yFloor + 0.45, cz, cw, 0.9, 0.5, { color: mat });
    W_(P, cxC, yFloor + 0.93, cz, cw + 0.02, 0.05, 0.56);
  };
  const cxa = cxC - cw / 2 + 0.1, cxb = cxC + cw / 2 - 0.1, cy = cTop + 0.025; // counter-top stock line
  const gl = (h = 0.32) => { // glass-topped case: four posts and a rim (the glass itself is not drawn)
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) Iron(P, cxC + sx * (cw / 2 - 0.06), cy + h / 2, cz + sz * 0.22, 0.025, h, 0.025, 0x9a9a98);
    Iron(P, cxC, cy + h, cz, cw - 0.08, 0.02, 0.5, 0x9a9a98);
  };

  switch (trade) {
    case 'bangle': {
      shelves(P, xa, xb, zs, yFloor + 0.3, levels, sh);
      for (let l = 0; l < levels; l++) {
        const yr = sy(l) + sh - 0.07; // rod sits just under the plank above, bunches hang on it
        X(P, (xa + xb) / 2, yr, zs, 0.008, xb - xa - 0.1, 0x6a5a48, 5, 'wood');
        row(xa + 0.1, xb - 0.1, (k) => { const c1 = pal(l * 40 + k), c2 = pal(l * 40 + k + 99, MUTED); return { w: 0.115, draw: (xc) => { X(P, xc - 0.025, yr - 0.07, zs, 0.042, 0.05, c1, 7); X(P, xc + 0.025, yr - 0.07, zs, 0.042, 0.05, c2, 7); } }; });
      }
      counter(0xd9a6b0);
      B(P, cxC, cy + 0.005, cz, cw - 0.1, 0.012, 0.44, 0x8a2e3a); // velvet mat
      for (let r = 0; r < 2; r++) row(cxa + 0.05, cxb - 0.05, (k) => ({ w: 0.1, draw: (xc) => V(P, xc, cy + 0.01, cz - 0.1 + r * 0.2, 0.04, 0.04, 0.1, pal(r * 30 + k), 7) }));
      gl(0.12);
      for (let k = 0; k < 3; k++) { const x = x0 + 0.5 + k * 0.4; X(P, x, yCeil - 0.55, cz - 0.9, 0.007, 0.34, 0x6a5a48, 5, 'wood'); row(x - 0.15, x + 0.15, (j) => ({ w: 0.075, draw: (xc) => X(P, xc, yCeil - 0.62, cz - 0.9, 0.04, 0.05, pal(k * 9 + j), 7) })); }
      return true;
    }
    case 'watch': {
      shelves(P, xa, xb, zs, yFloor + 0.3, levels, sh);
      for (let l = 0; l < levels; l++) {
        const y = sy(l);
        if (l >= levels - 2) {
          row(xa + 0.15, xb - 0.15, (k) => ({ w: 0.42, draw: (xc) => { const r = 0.15; Z(P, xc, y + r + 0.02, zs + 0.1, r, 0.05, 0x3a2e24); Z(P, xc, y + r + 0.02, zs + 0.13, r * 0.84, 0.012, CREAM); X(P, xc, y + r + 0.02, zs + 0.14, 0.005, r * 0.6, 0x222222, 4); B(P, xc, y + r + 0.07, zs + 0.14, 0.008, r * 0.5, 0.004, 0x222222, { skip: null }); B(P, xc + 0.03, y + r + 0.02, zs + 0.14, r * 0.38, 0.008, 0.004, 0x222222, { skip: null }); } }));
        } else {
          row(xa + 0.1, xb - 0.1, (k) => (k % 3 === 0
            ? { w: 0.3, draw: (xc) => { B(P, xc, y + 0.09, zs, 0.2, 0.17, 0.1, pal(k, MUTED)); Z(P, xc, y + 0.1, zs + 0.055, 0.065, 0.01, CREAM); } }
            : { w: 0.22, draw: (xc) => { B(P, xc, y + 0.08, zs, 0.13, 0.15, 0.1, pal(k, MUTED)); Z(P, xc, y + 0.09, zs + 0.055, 0.05, 0.01, CREAM); V(P, xc, y + 0.155, zs - 0.02, 0.018, 0.018, 0.02, STEEL, 6); } }));
        }
      }
      counter(0xcfc7b4);
      gl(0.14);
      for (let k = 0; k < 3; k++) { // velvet trays of wrist watches
        const tx = cxa + 0.2 + k * (cxb - cxa - 0.4) / 2;
        B(P, tx, cy + 0.008, cz, 0.36, 0.016, 0.36, 0x2a2a3a);
        for (let j = 0; j < 6; j++) { const wx = tx - 0.12 + (j % 3) * 0.12, wz = cz - 0.08 + Math.floor(j / 3) * 0.16; B(P, wx, cy + 0.02, wz, 0.02, 0.008, 0.2, DARK); V(P, wx, cy + 0.02, wz, 0.032, 0.032, 0.012, j % 2 ? STEEL : BRASS, 8); }
      }
      // repair bench with a lamp and a pegboard of small tools on the side wall
      W_(P, x1 - 0.45, yFloor + 0.4, zBack + 1.2, 0.7, 0.04, 0.5); W_(P, x1 - 0.45, yFloor + 0.2, zBack + 1.2, 0.66, 0.4, 0.46, 0x6a4a30);
      V(P, x1 - 0.3, yFloor + 0.42, zBack + 1.2, 0.05, 0.05, 0.02, DARK); X(P, x1 - 0.3, yFloor + 0.62, zBack + 1.2, 0.008, 0.01, DARK, 4); Iron(P, x1 - 0.3, yFloor + 0.55, zBack + 1.2, 0.01, 0.28, 0.01, DARK);
      W_(P, x1 - 0.03, yFloor + 1.4, zBack + 1.2, 0.03, 0.7, 0.8, 0x7a6a50);
      for (let k = 0; k < 9; k++) Iron(P, x1 - 0.06, yFloor + 1.2 + (k % 3) * 0.2, zBack + 0.95 + Math.floor(k / 3) * 0.25, 0.015, 0.14, 0.02, k % 2 ? 0x8a8a8c : 0x5a5a5c);
      return true;
    }
    case 'toy': {
      shelves(P, xa, xb, zs, yFloor + 0.3, levels, sh);
      for (let l = 0; l < levels; l++) {
        const y = sy(l);
        row(xa + 0.08, xb - 0.08, (k) => {
          const kind = Math.floor(R(l * 50 + k) * 5), c = pal(l * 50 + k);
          if (kind === 0) return { w: 0.3, draw: (xc) => B(P, xc, y + 0.1, zs, 0.26, 0.19, 0.2, c) };
          if (kind === 1) return { w: 0.2, draw: (xc) => ball(P, xc, y + 0.1, zs, 0.095, c) };
          if (kind === 2) return { w: 0.18, draw: (xc) => { V(P, xc, y, zs, 0.06, 0.05, 0.14, c, 6); ball(P, xc, y + 0.2, zs, 0.055, 0xe0b890, 6); } };
          if (kind === 3) return { w: 0.26, draw: (xc) => { B(P, xc, y + 0.04, zs, 0.22, 0.06, 0.1, c); B(P, xc - 0.02, y + 0.09, zs, 0.1, 0.05, 0.08, pal(k + 5)); } };
          return { w: 0.2, draw: (xc) => { ball(P, xc, y + 0.075, zs, 0.07, 0xe8c63a, 6); B(P, xc, y + 0.16, zs, 0.04, 0.03, 0.04, 0xe07a2a); } };
        });
      }
      // balloons and plastic toys hanging from the ceiling, kites on the side wall
      for (let k = 0; k < 7; k++) {
        const bx = x0 + 0.5 + (k * (w - 1)) / 6, bz = zBack + 1.2 + (k % 2) * 0.7, by = yCeil - 0.55 - (k % 3) * 0.12;
        for (let j = 0; j < 3; j++) { Iron(P, bx + (j - 1) * 0.08, by + 0.2, bz, 0.004, 0.4, 0.004, 0xcccccc); ball(P, bx + (j - 1) * 0.1, by - 0.04 - j * 0.04, bz, 0.1, pal(k * 3 + j), 7); }
      }
      for (let k = 0; k < 4; k++) { const kz = zBack + 0.6 + k * 0.75, ky = yFloor + 1.5 + (k % 2) * 0.3; B(P, x0 + 0.045, ky, kz, 0.01, 0.42, 0.42, pal(k + 3), { skip: null, matrix: new THREE.Matrix4().makeTranslation(x0 + 0.045, ky, kz).multiply(new THREE.Matrix4().makeRotationX(Math.PI / 4)).multiply(new THREE.Matrix4().makeTranslation(-(x0 + 0.045), -ky, -kz)) }); B(P, x0 + 0.045, ky - 0.4, kz, 0.006, 0.4, 0.012, 0xe8e0d0, { skip: null }); }
      counter(0xe0d4b8);
      for (let k = 0; k < 4; k++) ball(P, cxa + 0.15 + k * 0.28, cy + 0.1, cz - 0.08, 0.1, pal(k + 8), 8);
      row(cxa, cxb, (k) => ({ w: 0.22, draw: (xc) => { B(P, xc, cy + 0.05, cz + 0.12, 0.18, 0.1, 0.14, pal(k + 40)); } }));
      for (let k = 0; k < 3; k++) ball(P, x1 - 0.3 - k * 0.3, yFloor + 0.14, zFront - 0.3, 0.13, pal(k + 70), 8); // footballs on the floor
      return true;
    }
    case 'cloth': {
      shelves(P, xa, xb, zs, yFloor + 0.3, levels, sh);
      for (let l = 0; l < levels; l++) {
        const y = sy(l);
        if (l === 1) { row(xa + 0.1, xb - 0.1, (k) => ({ w: 0.13, draw: (xc) => V(P, xc, y, zs, 0.055, 0.055, sh - 0.1, pal(k * 3 + 7), 8) })); continue; } // bolts standing
        row(xa + 0.06, xb - 0.06, (k) => {
          const n = 3 + Math.floor(R(l * 40 + k) * 4), c = pal(l * 40 + k), c2 = pal(l * 40 + k + 17, MUTED);
          return { w: 0.35, draw: (xc) => { for (let s = 0; s < n; s++) B(P, xc, y + 0.02 + s * 0.04, zs, 0.32, 0.038, 0.3, s % 2 ? c2 : c); B(P, xc, y + 0.02 + (n - 1) * 0.04, zs + 0.155, 0.32, 0.01, 0.01, 0xd4b45a); } };
        });
      }
      counter(0xd8d0c0);
      for (let k = 0; k < 3; k++) for (let s = 0; s < 4; s++) B(P, cxa + 0.3 + k * 0.4, cy + 0.02 + s * 0.04, cz, 0.34, 0.038, 0.3, s % 2 ? pal(k + 20) : pal(k + 30, MUTED));
      W_(P, cxC, cTop + 0.07, cz + 0.24, cw - 0.1, 0.015, 0.03, 0x9a7a52); // brass-edged measuring rod
      Iron(P, x1 - 0.12, yFloor + 1.75, zBack + 1.8, 0.03, 0.03, 1.8, 0x8a8a8c); // hanging rail with saree panels
      for (let k = 0; k < 5; k++) { const pz = zBack + 1.0 + k * 0.3, c = pal(k + 60); B(P, x1 - 0.12, yFloor + 1.15, pz, 0.025, 1.1, 0.26, c, { skip: null }); B(P, x1 - 0.12, yFloor + 0.62, pz, 0.03, 0.05, 0.26, 0xd4b45a, { skip: null }); }
      return true;
    }
    case 'utensil': {
      shelves(P, xa, xb, zs, yFloor + 0.3, levels, sh);
      for (let l = 0; l < levels; l++) {
        const y = sy(l);
        row(xa + 0.1, xb - 0.1, (k) => {
          const kind = Math.floor(R(l * 33 + k) * 4), c = R(l * 33 + k + 5) < 0.4 ? BRASS : R(l * 33 + k + 8) < 0.2 ? COPPER : STEEL;
          if (kind === 0) return { w: 0.3, draw: (xc) => { for (let s = 0; s < 3; s++) V(P, xc, y + s * 0.1, zs, 0.13 - s * 0.012, 0.145 - s * 0.012, 0.095, c, 10); } }; // pot stack, big at the bottom
          if (kind === 1) return { w: 0.3, draw: (xc) => { for (let s = 0; s < 6; s++) V(P, xc, y + s * 0.03, zs, 0.13, 0.14, 0.028, c, 12); } }; // thali stack
          if (kind === 2) return { w: 0.28, draw: (xc) => { V(P, xc, y, zs, 0.1, 0.13, 0.18, c, 10); V(P, xc, y + 0.18, zs, 0.13, 0.05, 0.03, c, 10); } }; // handi / lota
          return { w: 0.22, draw: (xc) => { for (let s = 0; s < 4; s++) V(P, xc, y + s * 0.05, zs, 0.06, 0.07, 0.048, STEEL, 8); } }; // glasses
        });
      }
      counter(0xd0c8b8);
      row(cxa, cxb, (k) => ({ w: 0.3, draw: (xc) => { for (let s = 0; s < 5; s++) V(P, xc, cy + s * 0.03, cz, 0.12, 0.13, 0.028, k % 2 ? BRASS : STEEL, 10); } }));
      Iron(P, cx, yCeil - 0.5, zBack + 1.5, w - 0.4, 0.02, 0.02, 0x7a7a7c); // rail of hanging pots
      for (let k = 0; k < 6; k++) { const px = x0 + 0.45 + k * (w - 0.9) / 5; Iron(P, px, yCeil - 0.56, zBack + 1.5, 0.006, 0.1, 0.006, 0x7a7a7c); V(P, px, yCeil - 0.8, zBack + 1.5, 0.1, 0.12, 0.16, k % 2 ? BRASS : COPPER, 9); }
      for (let k = 0; k < 3; k++) for (let s = 0; s < 3; s++) V(P, x0 + 0.4 + k * 0.5, yFloor + s * 0.2, zFront - 0.25, 0.22 - s * 0.03, 0.27 - s * 0.03, 0.19, k === 1 ? BRASS : STEEL, 10); // big dekchi stacks on the floor
      return true;
    }
    case 'electrical': {
      shelves(P, xa, xb, zs, yFloor + 0.3, levels, sh);
      for (let l = 0; l < levels; l++) {
        const y = sy(l);
        row(xa + 0.08, xb - 0.08, (k) => {
          const kind = Math.floor(R(l * 29 + k) * 5);
          if (kind === 0) return { w: 0.2, draw: (xc) => { B(P, xc, y + 0.07, zs, 0.16, 0.13, 0.12, pal(k, [0xe8e4d8, 0x3a7ab0, 0x3a9a58, 0xd8a62a])); ball(P, xc, y + 0.2, zs, 0.05, 0xf0ead0, 7); } }; // boxed bulb
          if (kind === 1) return { w: 0.24, draw: (xc) => { V(P, xc, y, zs, 0.1, 0.1, 0.08, pal(k, [0xb83a2a, 0x2a2a2a, 0xd8b42a, 0x2a7a3a]), 10); V(P, xc, y + 0.08, zs, 0.1, 0.1, 0.08, pal(k + 3, [0xb83a2a, 0x2a2a2a, 0xd8b42a, 0x2a7a3a]), 10); } }; // wire coils
          if (kind === 2) return { w: 0.2, draw: (xc) => { for (let s = 0; s < 2; s++) for (let t = 0; t < 2; t++) B(P, xc - 0.045 + t * 0.09, y + 0.05 + s * 0.1, zs + 0.1, 0.075, 0.075, 0.025, 0xece8dc); } }; // switch plates
          if (kind === 3) return { w: 0.18, draw: (xc) => B(P, xc, y + 0.09, zs, 0.14, 0.17, 0.1, 0x7a8a9a) };
          return { w: 0.22, draw: (xc) => { B(P, xc, y + 0.04, zs, 0.2, 0.07, 0.14, 0xd4c8a0); V(P, xc, y + 0.075, zs, 0.04, 0.04, 0.05, 0x2a2a2a, 6); } };
        });
      }
      for (let k = 0; k < 5; k++) { const bx = x0 + 0.45 + k * (w - 0.9) / 4, bz = zBack + 1.3 + (k % 2) * 0.8; Iron(P, bx, yCeil - 0.35, bz, 0.006, 0.55, 0.006, 0x2a2a2a); V(P, bx, yCeil - 0.66, bz, 0.025, 0.025, 0.04, BRASS, 6); ball(P, bx, yCeil - 0.74, bz, 0.06, 0xf4ecd0, 7); } // bulbs on cords
      for (let k = 0; k < 3; k++) { const tx = x1 - 0.12 - k * 0.1; X(P, tx - 0.6, yFloor + 1.1, zBack + 0.9 + k * 0.05, 0.022, 1.2, 0xf2f0e6, 6); P.cyl('concrete', tx, yFloor, zBack + 0.9, 0.022, 0.022, 1.2, { color: 0xf2f0e6, seg: 6 }); } // tube lights leaning on the wall
      counter(0xd0c8b8);
      row(cxa, cxb, (k) => ({ w: 0.2, draw: (xc) => { ball(P, xc, cy + 0.07, cz - 0.05, 0.06, 0xf4ecd0, 7); V(P, xc, cy, cz - 0.05, 0.028, 0.03, 0.03, BRASS, 6); B(P, xc, cy + 0.025, cz + 0.12, 0.08, 0.05, 0.05, 0xece8dc); } }));
      for (let k = 0; k < 2; k++) { V(P, x0 + 0.45 + k * 0.55, yFloor, zFront - 0.25, 0.26, 0.26, 0.06, 0x7a5a3a, 10); V(P, x0 + 0.45 + k * 0.55, yFloor + 0.06, zFront - 0.25, 0.13, 0.13, 0.36, k ? 0x2a2a2a : 0xb83a2a, 9); V(P, x0 + 0.45 + k * 0.55, yFloor + 0.42, zFront - 0.25, 0.26, 0.26, 0.06, 0x7a5a3a, 10); } // cable drums on the floor
      return true;
    }
    case 'medical': {
      shelves(P, xa, xb, zs, yFloor + 0.3, levels, sh);
      for (let l = 0; l < levels; l++) {
        const y = sy(l);
        row(xa + 0.06, xb - 0.06, (k) => {
          const kind = Math.floor(R(l * 21 + k) * 4);
          if (kind === 3) return { w: 0.12, draw: (xc) => { V(P, xc, y, zs, 0.04, 0.04, 0.16, 0x8a4a22, 8); V(P, xc, y + 0.16, zs, 0.026, 0.026, 0.03, 0xe8e4d8, 8); } }; // syrup bottle
          const c = pal(l * 21 + k, [0xe8e4d8, 0xe8e4d8, 0x8ac0a0, 0x9ab8d8, 0xe8c0c0, 0xe8d48a]);
          return { w: 0.17, draw: (xc) => { B(P, xc, y + 0.07, zs, 0.15, 0.13, 0.1, c); B(P, xc, y + 0.07, zs + 0.052, 0.15, 0.03, 0.006, pal(k + 3, [0x3a7a4a, 0x2a5a9a, 0xb83a3a]), { skip: null }); } };
        });
      }
      counter(0xdad4c6);
      gl(0.2);
      row(cxa, cxb, (k) => ({ w: 0.15, draw: (xc) => { B(P, xc, cy + 0.06, cz, 0.13, 0.11, 0.09, pal(k, [0xe8e4d8, 0x8ac0a0, 0x9ab8d8])); } }));
      for (let k = 0; k < 4; k++) V(P, cxb - 0.1 - k * 0.1, cy, cz + 0.17, 0.035, 0.035, 0.12, 0xc8d8e0, 8);
      B(P, x1 - 0.3, yFloor + 0.55, zBack + 1.0, 0.5, 1.1, 0.5, 0xe8e8e4); // refrigerator
      return true;
    }
    case 'stationery': {
      shelves(P, xa, xb, zs, yFloor + 0.3, levels, sh);
      for (let l = 0; l < levels; l++) {
        const y = sy(l);
        row(xa + 0.06, xb - 0.06, (k) => {
          const kind = Math.floor(R(l * 17 + k) * 3), c = pal(l * 17 + k);
          if (kind === 0) return { w: 0.24, draw: (xc) => { for (let s = 0; s < 6; s++) B(P, xc, y + 0.012 + s * 0.024, zs, 0.2, 0.022, 0.15, s % 2 ? c : pal(k + s, MUTED)); } }; // notebook stack
          if (kind === 1) return { w: 0.1 * 4, draw: (xc) => { for (let s = 0; s < 4; s++) B(P, xc - 0.15 + s * 0.1, y + 0.12, zs, 0.04 + 0.01 * (s % 2), 0.22 - 0.02 * (s % 3), 0.15, pal(k * 4 + s)); } }; // books standing
          return { w: 0.15, draw: (xc) => { V(P, xc, y, zs, 0.055, 0.055, 0.12, 0x5a4a3a, 8); for (let s = 0; s < 5; s++) B(P, xc - 0.03 + s * 0.015, y + 0.14, zs, 0.008, 0.1, 0.008, pal(s + k)); } }; // pen pot
        });
      }
      counter(0xd8d0c0);
      for (let k = 0; k < 3; k++) for (let s = 0; s < 5; s++) B(P, cxa + 0.2 + k * 0.4, cy + 0.015 + s * 0.026, cz, 0.22, 0.024, 0.17, pal(k * 5 + s));
      for (let k = 0; k < 3; k++) V(P, x1 - 0.3 - k * 0.15, yFloor, zBack + 1.1, 0.05, 0.05, 0.7, PAPER, 8); // chart-paper rolls
      return true;
    }
    case 'footwear': {
      shelves(P, xa, xb, zs, yFloor + 0.3, levels, sh);
      for (let l = 0; l < levels; l++) {
        const y = sy(l);
        row(xa + 0.08, xb - 0.08, (k) => {
          const c = pal(l * 13 + k, [0x3a2e24, 0x8a5a2a, 0x2a2a38, 0xc8402f, 0x2a6a4a, 0xd8c8a0, 0x4a4a4a]);
          if (l === levels - 1) return { w: 0.3, draw: (xc) => B(P, xc, y + 0.06, zs, 0.27, 0.11, 0.17, pal(k, [0xc8a05a, 0xe0d4b8, 0xb87a5a])) }; // shoe boxes on top
          return { w: 0.27, draw: (xc) => { for (const s of [-1, 1]) { B(P, xc + s * 0.06, y + 0.012, zs, 0.085, 0.022, 0.24, c); B(P, xc + s * 0.06, y + 0.04, zs - 0.07, 0.07, 0.03, 0.1, c); B(P, xc + s * 0.06, y + 0.045, zs + 0.03, 0.06, 0.04, 0.12, 0xd8d0c0); } } };
        });
      }
      for (let k = 0; k < 5; k++) { const sx = x1 - 0.06; for (let s = 0; s < 4; s++) B(P, sx, yFloor + 1.2 + s * 0.14, zBack + 0.6 + k * 0.5, 0.02, 0.06, 0.24, pal(k + s * 3, [0x2a2a38, 0xc8402f, 0x8a5a2a, 0x2a6a4a]), { skip: null }); }
      counter(0xd0c8b8);
      row(cxa, cxb, (k) => ({ w: 0.28, draw: (xc) => { for (const s of [-1, 1]) B(P, xc + s * 0.06, cy + 0.015, cz, 0.085, 0.025, 0.24, pal(k * 2, [0x8a5a2a, 0x2a2a38, 0xc8402f])); } }));
      for (let k = 0; k < 2; k++) V(P, x0 + 0.4 + k * 0.4, yFloor, zFront - 0.3, 0.14, 0.14, 0.32, 0x7a5a3a, 8);
      return true;
    }
    case 'bag': {
      shelves(P, xa, xb, zs, yFloor + 0.3, levels, sh);
      for (let l = 0; l < levels; l++) {
        const y = sy(l);
        row(xa + 0.08, xb - 0.08, (k) => { const c = pal(l * 9 + k); return { w: 0.36, draw: (xc) => { B(P, xc, y + 0.17, zs, 0.3, 0.32, 0.13, c); B(P, xc, y + 0.22, zs + 0.07, 0.24, 0.12, 0.02, pal(k + 2, MUTED), { skip: null }); X(P, xc, y + 0.36, zs, 0.012, 0.16, DARK, 5); } }; });
      }
      Iron(P, cx, yCeil - 0.45, zBack + 1.5, w - 0.4, 0.02, 0.02, 0x7a7a7c);
      for (let k = 0; k < 6; k++) { const bx = x0 + 0.45 + k * (w - 0.9) / 5; Iron(P, bx, yCeil - 0.52, zBack + 1.5, 0.008, 0.12, 0.008, 0x7a7a7c); B(P, bx, yCeil - 0.8, zBack + 1.5, 0.3, 0.34, 0.14, pal(k + 40), { skip: null }); }
      counter(0xd0c8b8);
      for (let k = 0; k < 3; k++) B(P, cxa + 0.2 + k * 0.4, cy + 0.12, cz, 0.3, 0.24, 0.14, pal(k + 90));
      return true;
    }
    case 'cosmetics': {
      shelves(P, xa, xb, zs, yFloor + 0.3, levels, sh);
      for (let l = 0; l < levels; l++) {
        const y = sy(l);
        row(xa + 0.06, xb - 0.06, (k) => {
          const c = pal(l * 19 + k, [0xd86aa0, 0xe8e4d8, 0x7a4aa8, 0xc8402f, 0xe8b84a, 0x2aa0a8]);
          return R(l * 19 + k + 4) < 0.5 ? { w: 0.1, draw: (xc) => { V(P, xc, y, zs, 0.035, 0.035, 0.12, c, 8); V(P, xc, y + 0.12, zs, 0.02, 0.02, 0.03, 0xd8d0c0, 6); } } : { w: 0.14, draw: (xc) => V(P, xc, y, zs, 0.055, 0.055, 0.07, c, 8) };
        });
      }
      counter(0xd9a6b0);
      gl(0.14);
      row(cxa, cxb, (k) => ({ w: 0.11, draw: (xc) => V(P, xc, cy, cz, 0.032, 0.032, 0.1, pal(k + 30), 8) }));
      B(P, cxC, yFloor + 1.5, zBack + 0.05, 0.7, 0.9, 0.02, 0xb8c8d0, { skip: null }); // mirror on the back wall
      return true;
    }
    case 'jeweller': {
      shelves(P, xa, xb, zs, yFloor + 0.3, 3, sh * 1.1);
      for (let l = 0; l < 3; l++) { const y = yFloor + 0.3 + l * sh * 1.1 + 0.015; row(xa + 0.1, xb - 0.1, (k) => ({ w: 0.2, draw: (xc) => { B(P, xc, y + 0.04, zs, 0.16, 0.07, 0.12, pal(k + l * 7, [0x7a1a2a, 0x1a2a5a, 0x2a2a2a])); } })); }
      counter(0xcfc7b4);
      gl(0.16);
      for (let k = 0; k < 2; k++) {
        const tx = cxC + (k - 0.5) * (cw / 2 + 0.05) * 0.9;
        B(P, tx, cy + 0.01, cz, 0.4, 0.02, 0.36, 0x7a1a2a);
        for (let j = 0; j < 8; j++) { const rx = tx - 0.15 + (j % 4) * 0.1, rz = cz - 0.08 + Math.floor(j / 4) * 0.16; X(P, rx, cy + 0.03, rz, 0.014, 0.012, 0xd9b24a, 6); } // gold rings
        V(P, tx, cy + 0.02, cz + 0.08, 0.05, 0.06, 0.12, 0x4a1a1a, 8); // necklace stand
      }
      Iron(P, x1 - 0.35, yFloor + 0.5, zBack + 0.6, 0.6, 1.0, 0.5, 0x4a5a58); // steel almirah (safe)
      return true;
    }
    case 'optician': {
      shelves(P, xa, xb, zs, yFloor + 0.3, 3, sh * 1.1);
      for (let l = 0; l < 3; l++) { const y = yFloor + 0.3 + l * sh * 1.1 + 0.015; row(xa + 0.1, xb - 0.1, (k) => ({ w: 0.2, draw: (xc) => { for (const s of [-1, 1]) Z(P, xc + s * 0.045, y + 0.1, zs + 0.1, 0.035, 0.01, pal(k + l * 5, [0x2a2a2a, 0x7a4a2a, 0xc8402f, 0x2a4a7a]), 8); B(P, xc, y + 0.1, zs + 0.1, 0.03, 0.008, 0.008, DARK, { skip: null }); } })); }
      B(P, cxC, yFloor + 1.45, zBack + 0.05, 0.9, 0.7, 0.02, 0xb8c8d0, { skip: null });
      B(P, x0 + 0.04, yFloor + 1.5, zBack + 1.6, 0.012, 0.6, 0.45, 0xf0ece0, { skip: null }); for (let k = 0; k < 5; k++) B(P, x0 + 0.05, yFloor + 1.7 - k * 0.1, zBack + 1.6, 0.006, 0.03, 0.12 - k * 0.018, DARK, { skip: null }); // eye chart
      counter(0xd0c8b8); gl(0.14);
      row(cxa, cxb, (k) => ({ w: 0.2, draw: (xc) => { for (const s of [-1, 1]) Z(P, xc + s * 0.045, cy + 0.06, cz, 0.035, 0.01, pal(k + 3, [0x2a2a2a, 0x7a4a2a]), 8); } }));
      return true;
    }
    case 'mobile': case 'cyber': {
      shelves(P, xa, xb, zs, yFloor + 0.3, levels, sh);
      for (let l = 0; l < levels; l++) {
        const y = sy(l);
        row(xa + 0.06, xb - 0.06, (k) => ({ w: 0.1, draw: (xc) => B(P, xc, y + 0.09, zs, 0.085, 0.17, 0.05, pal(l * 11 + k, [0x2a2a38, 0xe8e4d8, 0xc8402f, 0x2f6fb0, 0x3a9a58])) }));
      }
      counter(0xd0c8b8); gl(0.12);
      row(cxa, cxb, (k) => ({ w: 0.12, draw: (xc) => { B(P, xc, cy + 0.01, cz, 0.07, 0.01, 0.14, 0x1a1a22); B(P, xc, cy + 0.016, cz, 0.06, 0.002, 0.12, 0x5a8ab0); } }));
      if (trade === 'cyber') for (let k = 0; k < 2; k++) { const px = x0 + 0.5 + k * 1.1; W_(P, px, yFloor + 0.72, zBack + 0.7, 0.9, 0.04, 0.5); B(P, px, yFloor + 0.95, zBack + 0.7, 0.4, 0.3, 0.05, 0x1a1a22); B(P, px, yFloor + 0.95, zBack + 0.73, 0.35, 0.25, 0.004, 0x5a8ab0, { skip: null }); B(P, px, yFloor + 0.76, zBack + 0.95, 0.4, 0.02, 0.12, 0x2a2a2a); }
      return true;
    }
    case 'plastic': {
      shelves(P, xa, xb, zs, yFloor + 0.3, levels, sh);
      for (let l = 0; l < levels; l++) {
        const y = sy(l);
        row(xa + 0.08, xb - 0.08, (k) => {
          const c = pal(l * 6 + k);
          return k % 3 === 0 ? { w: 0.34, draw: (xc) => { for (let s = 0; s < 3; s++) V(P, xc, y + s * 0.07, zs, 0.12, 0.155, 0.17, s % 2 ? c : pal(k + 9), 10); } } : { w: 0.2, draw: (xc) => { V(P, xc, y, zs, 0.05, 0.065, 0.1, c, 8); V(P, xc, y + 0.11, zs, 0.05, 0.065, 0.1, pal(k + 4), 8); } };
        });
      }
      counter(0xd8d0c0);
      for (let k = 0; k < 3; k++) for (let s = 0; s < 3; s++) V(P, cxa + 0.2 + k * 0.4, cy + s * 0.12, cz, 0.13, 0.17, 0.12, pal(k + s * 3), 10);
      for (let k = 0; k < 2; k++) for (let s = 0; s < 4; s++) B(P, x0 + 0.45 + k * 0.6, yFloor + 0.2 + s * 0.14, zFront - 0.3, 0.42, 0.04, 0.42, pal(k + 50, [0xe8e4d8, 0x2f6fb0, 0xc8402f]), { skip: null }); // stacked plastic chairs
      return true;
    }
    case 'pooja': {
      shelves(P, xa, xb, zs, yFloor + 0.3, levels, sh);
      for (let l = 0; l < levels; l++) {
        const y = sy(l);
        row(xa + 0.06, xb - 0.06, (k) => {
          const kind = Math.floor(R(l * 23 + k) * 4);
          if (kind === 0) return { w: 0.1, draw: (xc) => { B(P, xc, y + 0.1, zs, 0.04, 0.2, 0.04, pal(k, [0xc8402f, 0xe0a82a, 0x3a9a58])); } }; // agarbatti packs
          if (kind === 1) return { w: 0.2, draw: (xc) => { V(P, xc, y, zs, 0.07, 0.09, 0.1, BRASS, 8); V(P, xc, y + 0.1, zs, 0.09, 0.05, 0.04, BRASS, 8); } }; // brass lamp
          if (kind === 2) return { w: 0.14, draw: (xc) => ball(P, xc, y + 0.06, zs, 0.06, 0x6a4a2a, 7) }; // coconuts
          return { w: 0.26, draw: (xc) => { for (let s = 0; s < 4; s++) B(P, xc, y + 0.018 + s * 0.036, zs, 0.24, 0.034, 0.18, s % 2 ? 0xc8402f : 0xe0a82a); } }; // red / saffron cloth
        });
      }
      for (let k = 0; k < 4; k++) { const gx = x0 + 0.5 + k * (w - 1) / 3, gz = zBack + 1.2; Iron(P, gx, yCeil - 0.55, gz, 0.004, 1.0, 0.004, 0x9a8a5a); for (let s = 0; s < 8; s++) ball(P, gx, yCeil - 0.35 - s * 0.11, gz, 0.05, s % 3 ? 0xe88a1a : 0xe8b82a, 6); } // marigold strings
      counter(0xd9c8a0);
      row(cxa, cxb, (k) => ({ w: 0.16, draw: (xc) => { V(P, xc, cy, cz, 0.04, 0.05, 0.08, k % 2 ? BRASS : COPPER, 8); } }));
      return true;
    }
    case 'gift': {
      shelves(P, xa, xb, zs, yFloor + 0.3, levels, sh);
      for (let l = 0; l < levels; l++) {
        const y = sy(l);
        row(xa + 0.08, xb - 0.08, (k) => {
          const c = pal(l * 9 + k);
          return k % 3 === 0 ? { w: 0.24, draw: (xc) => { ball(P, xc, y + 0.08, zs, 0.08, pal(k + 5, [0xc89a6a, 0xe8c8a8, 0xa86a4a]), 8); ball(P, xc, y + 0.2, zs, 0.055, pal(k + 5, [0xc89a6a, 0xe8c8a8, 0xa86a4a]), 7); } } : { w: 0.22, draw: (xc) => { B(P, xc, y + 0.08, zs, 0.18, 0.15, 0.14, c); B(P, xc, y + 0.08, zs + 0.072, 0.02, 0.15, 0.004, 0xe8d48a, { skip: null }); B(P, xc, y + 0.158, zs, 0.18, 0.01, 0.02, 0xe8d48a); } };
        });
      }
      counter(0xd8d0c0);
      for (let k = 0; k < 4; k++) B(P, cxa + 0.15 + k * 0.28, cy + 0.07, cz, 0.2, 0.14, 0.16, pal(k + 33));
      return true;
    }
    case 'spices': {
      shelves(P, xa, xb, zs, yFloor + 0.3, levels, sh);
      for (let l = 0; l < levels; l++) {
        const y = sy(l);
        row(xa + 0.08, xb - 0.08, (k) => ({ w: 0.2, draw: (xc) => { V(P, xc, y, zs, 0.075, 0.075, 0.2, pal(l * 8 + k, [0xb83a2a, 0xe0a82a, 0x6a4a2a, 0x8a9a3a, 0xc88a52, 0xe8e0d0]), 10); V(P, xc, y + 0.2, zs, 0.08, 0.08, 0.03, 0xd8d0c0, 10); } }));
      }
      counter(0xd8d0c0);
      for (let k = 0; k < 3; k++) { const sx = cxa + 0.25 + k * 0.42; V(P, sx, cTop, cz, 0.15, 0.17, 0.12, 0xc8b48c, 9); V(P, sx, cTop + 0.12, cz, 0.13, 0.0, 0.1, pal(k + 3, [0xb83a2a, 0xe0a82a, 0x8a5a2a]), 9); } // open sacks with heaps
      for (let k = 0; k < 3; k++) V(P, x0 + 0.4 + k * 0.45, yFloor, zFront - 0.3, 0.2, 0.17, 0.5, 0xc8b48c, 7);
      return true;
    }
    case 'sweets2': case 'bakery': {
      shelves(P, xa, xb, zs, yFloor + 0.3, 3, sh * 1.1);
      for (let l = 0; l < 3; l++) { const y = yFloor + 0.3 + l * sh * 1.1 + 0.015; row(xa + 0.08, xb - 0.08, (k) => (trade === 'bakery' ? { w: 0.3, draw: (xc) => { V(P, xc, y, zs, 0.13, 0.13, 0.04, 0xe8d8b8, 10); V(P, xc, y + 0.04, zs, 0.11, 0.1, 0.1, pal(k, [0xe8c8d8, 0xe8e0d0, 0x8a5a3a]), 10); } } : { w: 0.22, draw: (xc) => { V(P, xc, y, zs, 0.08, 0.08, 0.15, pal(k + l * 4, [0xe8e4d8, 0xc89a4a, 0xe8c63a, 0xc87a3a]), 9); V(P, xc, y + 0.15, zs, 0.085, 0.085, 0.03, 0xd8d0c0, 9); } })); }
      counter(0xe0d4b8);
      for (let r = 0; r < 2; r++) row(cxa, cxb, (k) => ({ w: 0.15, draw: (xc) => { if (trade === 'bakery') B(P, xc, cy + 0.04, cz - 0.1 + r * 0.2, 0.12, 0.08, 0.12, pal(k, [0xc89a5a, 0xa8723a, 0xe8d8b8])); else ball(P, xc, cy + 0.05, cz - 0.1 + r * 0.2, 0.05, pal(k + r * 3, [0xe08a1a, 0xe8e0d0, 0x8a5a2a, 0xe8c63a]), 7); } }));
      gl(0.2);
      return true;
    }
    case 'kirana2': {
      shelves(P, xa, xb, zs, yFloor + 0.3, levels, sh);
      counter(0xd8d0c0);
      for (let k = 0; k < 6; k++) V(P, cxa + 0.15 + k * ((cxb - cxa - 0.3) / 5), cTop, cz - 0.12, 0.075, 0.075, 0.22 + (k % 3) * 0.02, pal(k + 11, MUTED), 8); // jar row on the counter
      for (let k = 0; k < 3; k++) V(P, x0 + 0.4 + k * 0.45, yFloor, zFront - 0.3, 0.2, 0.17, 0.5, 0xc8b48c, 7); // sacks
      return true; // shelf fill, side bay and counter stock: densify()
    }
    case 'dairy': {
      shelves(P, xa, xb, zs, yFloor + 0.3, 3, sh * 1.1);
      for (let l = 0; l < 3; l++) { const y = yFloor + 0.3 + l * sh * 1.1 + 0.015; row(xa + 0.1, xb - 0.1, (k) => ({ w: 0.26, draw: (xc) => { if (k % 2) { ball(P, xc, y + 0.11, zs, 0.11, 0xb8654a, 8); V(P, xc, y + 0.2, zs, 0.06, 0.06, 0.05, 0xb8654a, 8); } else for (let s = 0; s < 4; s++) V(P, xc, y + s * 0.05, zs, 0.06, 0.075, 0.048, STEEL, 8); } })); }
      counter(0xd8d0c0);
      for (let k = 0; k < 3; k++) { V(P, cxa + 0.2 + k * 0.4, cy, cz, 0.12, 0.14, 0.4, STEEL, 10); V(P, cxa + 0.2 + k * 0.4, cy + 0.4, cz, 0.08, 0.06, 0.06, STEEL, 10); } // milk cans
      for (let k = 0; k < 2; k++) V(P, x0 + 0.4 + k * 0.4, yFloor, zFront - 0.3, 0.14, 0.18, 0.55, STEEL, 10);
      return true;
    }
    case 'hardware': {
      shelves(P, xa, xb, zs, yFloor + 0.3, levels, sh);
      for (let l = 0; l < levels; l++) {
        const y = sy(l);
        row(xa + 0.08, xb - 0.08, (k) => {
          const kind = Math.floor(R(l * 31 + k) * 3);
          if (kind === 0) return { w: 0.24, draw: (xc) => { for (let s = 0; s < 2; s++) V(P, xc, y + s * 0.17, zs, 0.1, 0.1, 0.16, pal(l * 31 + k + s * 3), 10); } }; // paint tins
          if (kind === 1) return { w: 0.2, draw: (xc) => B(P, xc, y + 0.06, zs, 0.16, 0.1, 0.12, 0xb8a888) }; // nut-and-bolt boxes
          return { w: 0.22, draw: (xc) => { V(P, xc, y, zs, 0.1, 0.1, 0.07, 0xd8c8a0, 9); V(P, xc, y + 0.07, zs, 0.08, 0.08, 0.07, 0xc8b078, 9); } }; // rope coil
        });
      }
      for (let k = 0; k < 5; k++) X(P, x1 - 0.75, yFloor + 0.2 + k * 0.1, zBack + 1.5 + (k % 2) * 0.1, 0.035, 1.3, 0xb8b4aa, 7); // pipes lying on a rack
      counter(0xd0c8b8);
      for (let k = 0; k < 6; k++) Iron(P, cxa + 0.2 + k * 0.2, cy + 0.04, cz, 0.04, 0.08, 0.22, 0x5a5a5c);
      return true;
    }
    case 'tailor': {
      W_(P, cx - 0.5, yFloor + 0.8, zBack + 1.0, 0.8, 0.05, 0.45); for (const s of [-1, 1]) Iron(P, cx - 0.5 + s * 0.35, yFloor + 0.4, zBack + 1.0, 0.04, 0.8, 0.3, 0x2a2a2c);
      B(P, cx - 0.55, yFloor + 0.94, zBack + 1.0, 0.3, 0.12, 0.14, 0x2a2a2c); Z(P, cx - 0.4, yFloor + 0.98, zBack + 1.0 - 0.06, 0.07, 0.02, 0x8a8a8c, 10);
      shelves(P, xa, xb, zs, yFloor + 0.3, levels, sh);
      for (let l = 0; l < levels; l++) { const y = sy(l); row(xa + 0.06, xb - 0.06, (k) => ({ w: 0.13, draw: (xc) => V(P, xc, y, zs, 0.055, 0.055, sh - 0.1, pal(l * 6 + k, k % 2 ? MUTED : BRIGHT), 8) })); }
      Iron(P, x1 - 0.12, yFloor + 1.75, zBack + 1.8, 0.03, 0.03, 1.8, 0x8a8a8c);
      for (let k = 0; k < 5; k++) { const pz = zBack + 1.0 + k * 0.3; B(P, x1 - 0.12, yFloor + 1.3, pz, 0.04, 0.8, 0.28, pal(k + 80, MUTED), { skip: null }); }
      counter(0xd0c8b8);
      for (let s = 0; s < 4; s++) B(P, cxa + 0.3, cy + 0.02 + s * 0.04, cz, 0.34, 0.038, 0.3, pal(s + 90));
      V(P, x0 + 0.4, yFloor + 0.9, zFront - 0.35, 0.16, 0.12, 0.6, 0xd8c8a8, 9); V(P, x0 + 0.4, yFloor, zFront - 0.35, 0.012, 0.012, 0.9, 0x5a4a3a, 5); // dress form
      return true;
    }
    case 'barber': {
      B(P, cx, yFloor + 1.35, zBack + 0.05, 1.3, 0.9, 0.02, 0xb8c8d0, { skip: null });
      Iron(P, cx, yFloor + 1.35, zBack + 0.03, 1.38, 0.98, 0.012, 0x5a3a24);
      W_(P, cx, yFloor + 0.82, zBack + 0.3, 1.5, 0.04, 0.3); for (let k = 0; k < 8; k++) V(P, cx - 0.6 + k * 0.17, yFloor + 0.84, zBack + 0.3, 0.035, 0.035, 0.14, pal(k, [0xe8e4d8, 0x8ac0a0, 0xc8402f, 0x2f6fb0]), 8);
      for (let k = 0; k < 2; k++) { const px = cx - 0.5 + k * 1.0, pz = zBack + 1.7; V(P, px, yFloor, pz, 0.2, 0.06, 0.3, 0x2a2a2c, 8); V(P, px, yFloor + 0.3, pz, 0.06, 0.06, 0.3, 0x8a8a8c, 6); B(P, px, yFloor + 0.62, pz, 0.5, 0.1, 0.5, 0x7a1a1a); B(P, px, yFloor + 1.0, pz - 0.22, 0.5, 0.65, 0.1, 0x7a1a1a); }
      counter(0xd0c8b8);
      return true;
    }
    case 'dhaba2': { // tables, benches and a chulha (the dhaba/tea-stall shell), plus a stocked back shelf
      for (let i = 0; i < 2; i++) {
        const tz = zBack + d * (0.34 + i * 0.3), tw = Math.min(2.0, w - 0.9);
        W_(P, cx, yFloor + 0.74, tz, tw, 0.05, 0.62, 0x9a7a52);
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) W_(P, cx + sx * (tw / 2 - 0.08), yFloor + 0.36, tz + sz * 0.24, 0.06, 0.72, 0.06, 0x7a5a3a);
        for (const sz of [-1, 1]) W_(P, cx, yFloor + 0.43, tz + sz * 0.56, tw, 0.05, 0.28, 0x8a6a4a);
        for (let k = 0; k < 4; k++) V(P, cx - tw / 2 + 0.3 + k * ((tw - 0.6) / 3), yFloor + 0.765, tz + (k % 2 ? 0.1 : -0.1), 0.04, 0.035, 0.085, k % 2 ? STEEL : 0xe8e4d8, 8); // glasses on the table
      }
      B(P, x1 - 0.6, yFloor + 0.35, zFront - 0.45, 0.8, 0.7, 0.6, 0xd8c8b8); V(P, x1 - 0.6, yFloor + 0.7, zFront - 0.45, 0.34, 0.3, 0.06, 0x2a2826, 12); // chulha
      V(P, x1 - 0.7, yFloor + 0.76, zFront - 0.45, 0.14, 0.16, 0.2, STEEL, 9); V(P, x1 - 0.5, yFloor + 0.76, zFront - 0.45, 0.1, 0.12, 0.2, BRASS, 9); // kettle and pot on the fire
      shelves(P, xa, xb, zs, yFloor + 0.3, levels, sh);
      counter(0xd8d0c0);
      return true;
    }
    case 'seeds2': case 'ration': case 'chakki': {
      shelves(P, xa, xb, zs, yFloor + 0.3, trade === 'chakki' ? 2 : levels, trade === 'chakki' ? (sh * levels) / 2 : sh);
      counter(0xd0c8b8);
      for (let k = 0; k < 4; k++) for (let s2 = 0; s2 < 3; s2++) V(P, x0 + 0.4 + k * 0.46 + (s2 % 2) * 0.03, yFloor + s2 * 0.34, zFront - 0.42 - (k % 2) * 0.05, 0.2, 0.17, 0.34, k % 2 ? 0xc8b48c : 0xb8a078, 8); // stacked sacks by the door
      V(P, cxC + cw / 2 - 0.3, cTop, cz, 0.16, 0.1, 0.06, STEEL, 10); B(P, cxC + cw / 2 - 0.3, cTop + 0.16, cz, 0.02, 0.2, 0.02, 0x4a4a4c); X(P, cxC + cw / 2 - 0.3, cTop + 0.27, cz, 0.008, 0.5, 0x4a4a4c, 5, 'rust'); // weighing scale
      if (trade === 'chakki') { B(P, x1 - 0.75, yFloor + 0.55, zBack + 1.3, 0.9, 1.1, 0.9, 0x6a6e70); V(P, x1 - 0.75, yFloor + 1.1, zBack + 1.3, 0.34, 0.12, 0.5, 0x8a8e90, 10); V(P, x1 - 0.75, yFloor + 0.1, zBack + 2.1, 0.22, 0.2, 0.22, 0xe8e0cc, 9); } // the mill, its hopper and a heap of flour
      return true;
    }
    case 'cycle': case 'tractor': case 'smith': case 'carpenter': {
      const big = trade === 'tractor';
      // densify() adds the rows: 3 levels here, so it must use the same level count
      W_(P, cx - 0.2, yFloor + 0.45, zBack + 1.25, w * 0.5, 0.9, 0.6, 0x6a5a48); // workbench
      shelves(P, xa, xb, zs, yFloor + 0.3, 3, (top - 0.3) / 3);
      Iron(P, x1 - 0.5, yFloor + 0.3, zBack + 1.1, 0.4, 0.6, 0.3, 0x4a4a4c);
      for (let k = 0; k < 4; k++) V(P, x0 + 0.5 + k * 0.3, yFloor + (big ? 0 : 0.01), zFront - 0.5, big ? 0.38 : 0.3, big ? 0.38 : 0.3, 0.12 + (k % 2) * 0.03, 0x2c2a28, 12); // tyres
      return true;
    }
    case 'photo': {
      for (let k = 0; k < 8; k++) { const fx = x0 + 0.45 + (k % 4) * 0.8, fy = yFloor + 1.9 - Math.floor(k / 4) * 0.7; B(P, fx, fy, zBack + 0.05, 0.5, 0.6, 0.03, 0x5a3a24, { skip: null }); B(P, fx, fy, zBack + 0.07, 0.4, 0.5, 0.006, pal(k, MUTED), { skip: null }); }
      for (const s of [-1, 0, 1]) Iron(P, x1 - 0.5 + s * 0.12, yFloor + 0.55, zBack + 1.5 + s * 0.1, 0.02, 1.1, 0.02, 0x2a2a2c); B(P, x1 - 0.5, yFloor + 1.18, zBack + 1.5, 0.18, 0.14, 0.14, 0x1a1a1a);
      V(P, x0 + 0.6, yFloor, zBack + 1.5, 0.15, 0.15, 0.45, 0x6a4a2a, 8);
      counter(0xd0c8b8);
      for (let k = 0; k < 3; k++) B(P, cxa + 0.2 + k * 0.38, cy + 0.03, cz, 0.3, 0.05, 0.24, pal(k + 3, MUTED));
      return true;
    }
    default: return false;
  }
}

// ------------------------------------------------------------------------------------------------ dense stock (2 Dec)
/** Trades that get the dense layer: back row, filled front row, a side-wall bay, hanging strips and more on the counter. */
const DENSE = new Set(['kirana2', 'dhaba2', 'cloth', 'tailor', 'mobile', 'cyber', 'utensil', 'hardware', 'electrical', 'seeds2', 'cycle', 'tractor', 'chakki', 'ration', 'smith', 'carpenter', 'footwear', 'toy', 'gift', 'plastic', 'stationery', 'cosmetics', 'medical', 'spices', 'pooja']);
const tint = (c, f) => new THREE.Color(c).multiplyScalar(f).getHex();
const PK = [0xc8402f, 0x2f6fb0, 0xe0a82a, 0x3a9a58, 0xd86aa0, 0xe07a2a, 0x7a4aa8, 0x2aa0a8, 0xe8e4d8];
const SACK = [0xc8b48c, 0xb8a078, 0xd8c8a0, 0xa8946a];
const TOOLC = [0x5a5a5c, 0x7a7a7c, 0x9a9a9c, 0x4a3a2a];

/**
 * Item vocabulary per trade. pick(k, r, u, hmax) -> { w, draw(a, y) } where a runs along the shelf and u draws in shelf space
 * (bx box, cy cylinder, dz depth offset). r(i) is a seeded 0..1; every item varies in size and tint.
 */
function itemFor(trade, k, r, u, hmax, front) {
  const sc = 0.85 + r(1) * 0.3, f = 0.86 + r(2) * 0.26, t = r(3), c = (set = PK) => tint(set[Math.floor(r(4) * set.length)], f);
  const hm = (h) => Math.min(h * sc, hmax);
  switch (trade) {
    case 'kirana2': case 'ration': case 'chakki': case 'seeds2': {
      if (front) return { w: 0.075, draw: (a, y) => u.bx(a, y, 0, 0.065 * sc, hm(0.1), 0.03, c()) }; // small sachet packets along the front lip
      if (t < 0.4) return { w: 0.12 * sc + 0.02, draw: (a, y) => u.bx(a, y, 0, 0.11 * sc, hm(0.2 + r(5) * 0.07), 0.05 + r(6) * 0.02, c(), r(7) * 0.25 - 0.12) }; // packet
      if (t < 0.62) return { w: 0.15 * sc, draw: (a, y) => { u.cy(a, y, 0, 0.065 * sc, 0.065 * sc, hm(0.2), c(MUTED), 7); u.cy(a, y + hm(0.2), 0, 0.07 * sc, 0.07 * sc, 0.025, 0xd8d0c0, 7); } }; // jar
      if (t < 0.8) return { w: 0.15 * sc, draw: (a, y) => { u.cy(a, y, 0, 0.065 * sc, 0.065 * sc, hm(0.15), STEEL, 7); u.cy(a, y + hm(0.15), 0, 0.068 * sc, 0.068 * sc, 0.02, c(MUTED), 7); } }; // tin
      if (t < 0.92 && trade !== 'kirana2') return { w: 0.3, draw: (a, y) => u.cy(a, y, 0, 0.13, 0.11, hm(0.32), c(SACK), 7) }; // grain sack
      return { w: 0.1 * sc, draw: (a, y) => u.bx(a, y, 0, 0.085 * sc, hm(0.15), 0.04, c(), 0) }; // small box
    }
    case 'dhaba2': {
      if (front) return { w: 0.07, draw: (a, y) => u.cy(a, y, 0, 0.032, 0.036, 0.085 * sc, k % 2 ? STEEL : 0xe8e4d8, 6) }; // tea glasses
      if (t < 0.35) return { w: 0.2 * sc, draw: (a, y) => { u.cy(a, y, 0, 0.085 * sc, 0.085 * sc, hm(0.2), c(MUTED), 7); u.cy(a, y + hm(0.2), 0, 0.09 * sc, 0.09 * sc, 0.025, 0xc4993a, 7); } }; // biscuit / pickle jar
      if (t < 0.65) return { w: 0.13 * sc, draw: (a, y) => u.bx(a, y, 0, 0.11 * sc, hm(0.2), 0.05, c(), r(7) * 0.2 - 0.1) }; // tea / biscuit packet
      return { w: 0.17, draw: (a, y) => { u.cy(a, y, 0, 0.08 * sc, 0.065 * sc, 0.09 * sc, k % 3 ? STEEL : BRASS, 8); u.cy(a, y + 0.09 * sc, 0, 0.06 * sc, 0.05 * sc, 0.06, k % 3 ? STEEL : BRASS, 8); } }; // kettle / dabba
    }
    case 'cloth': case 'tailor': {
      if (front) return { w: 0.07, draw: (a, y) => u.cy(a, y, 0, 0.026, 0.026, 0.07, c(), 6) }; // thread spools
      if (t < 0.55) { const n = 3 + Math.floor(r(5) * 4); return { w: 0.3, draw: (a, y) => { for (let s2 = 0; s2 < n; s2++) u.bx(a, y + s2 * 0.045, 0, 0.27 * sc, 0.042, 0.2, c(s2 % 2 ? MUTED : PK)); } }; } // folded stack
      return { w: 0.13, draw: (a, y) => u.cy(a, y, 0, 0.05 * sc, 0.05 * sc, hm(0.34), c(), 7) }; // cloth bolt
    }
    case 'mobile': case 'cyber': {
      if (front) return { w: 0.065, draw: (a, y) => u.bx(a, y, 0, 0.055, 0.1 * sc, 0.012, c([0x2a2a38, 0xe8e4d8, 0xc8402f, 0x2f6fb0]), 0) }; // cover cards
      if (t < 0.5) return { w: 0.11, draw: (a, y) => u.bx(a, y, 0, 0.09, hm(0.17), 0.05, c([0x2a2a38, 0xe8e4d8, 0x2f6fb0, 0xc8402f]), r(7) * 0.2 - 0.1) }; // phone box
      if (t < 0.8) return { w: 0.1, draw: (a, y) => u.bx(a, y, 0, 0.085, hm(0.12), 0.06, c([0xe8e4d8, 0x3a9a58, 0x2a2a38]), 0) }; // charger / earphone box
      return { w: 0.14, draw: (a, y) => u.bx(a, y, 0, 0.12, hm(0.09), 0.1, c([0x6a6a6c, 0x2a2a38]), 0) }; // power bank / speaker
    }
    case 'utensil': {
      if (front) return { w: 0.09, draw: (a, y) => u.cy(a, y, 0, 0.04, 0.04, 0.1, STEEL, 6) };
      const m = r(8) < 0.3 ? BRASS : r(9) < 0.2 ? COPPER : STEEL;
      if (t < 0.4) return { w: 0.22 * sc, draw: (a, y) => { for (let s2 = 0; s2 < 3; s2++) u.cy(a, y + s2 * 0.075, 0, (0.1 - s2 * 0.012) * sc, (0.11 - s2 * 0.012) * sc, 0.07, m, 6); } }; // pot stack
      if (t < 0.7) return { w: 0.22, draw: (a, y) => { u.cy(a, y, 0, 0.1, 0.105, 0.13, m, 6); } }; // thali stack (one tapered drum)
      return { w: 0.2 * sc, draw: (a, y) => { u.cy(a, y, 0, 0.07 * sc, 0.09 * sc, hm(0.15), m, 6); u.cy(a, y + hm(0.15), 0, 0.09 * sc, 0.04, 0.025, m, 6); } }; // lota / handi
    }
    case 'hardware': case 'electrical': case 'cycle': case 'tractor': case 'smith': case 'carpenter': {
      if (front) return { w: 0.06, draw: (a, y) => u.bx(a, y, 0, 0.035, 0.12 * sc, 0.02, c(TOOLC), 0) }; // spanners / chisels standing
      if (t < 0.35) return { w: 0.2 * sc, draw: (a, y) => { u.cy(a, y, 0, 0.085 * sc, 0.085 * sc, hm(0.17), c(trade === 'hardware' ? PK : [0xb83a2a, 0x2a2a2a, 0xd8b42a, 0x2a7a3a, 0x7a8a9a]), 8); } }; // tin / drum / coil
      if (t < 0.7) return { w: 0.16 * sc, draw: (a, y) => u.bx(a, y, 0, 0.14 * sc, hm(0.1 + r(5) * 0.06), 0.1, c([0xb8a888, 0x8a7a5a, 0xd8d0b8]), r(7) * 0.2 - 0.1) }; // box of fittings
      return { w: 0.19 * sc, draw: (a, y) => { u.cy(a, y, 0, 0.09 * sc, 0.09 * sc, 0.05, c(SACK), 8); u.cy(a, y + 0.05, 0, 0.075 * sc, 0.075 * sc, 0.05, c(SACK), 8); } }; // rope / wire coil
    }
    case 'footwear': {
      if (front) return { w: 0.1, draw: (a, y) => u.bx(a, y, 0, 0.08, 0.05, 0.1, c([0x3a2e24, 0x8a5a2a, 0x2a2a38, 0xc8402f]), 0) };
      if (t < 0.6) return { w: 0.24, draw: (a, y) => { for (const sd of [-1, 1]) { u.bx(a + sd * 0.055, y, 0, 0.085, 0.045, 0.24, c([0x3a2e24, 0x8a5a2a, 0x2a2a38, 0xc8402f, 0x2a6a4a]), 0); u.bx(a + sd * 0.055, y + 0.045, -0.05, 0.07, 0.05, 0.1, 0xd8d0c0, 0); } } }; // a pair of shoes
      return { w: 0.3, draw: (a, y) => u.bx(a, y, 0, 0.27, hm(0.11), 0.17, c([0xc8a05a, 0xe0d4b8, 0xb87a5a]), 0) }; // shoe box
    }
    case 'toy': case 'gift': case 'plastic': {
      if (front) return { w: 0.1, draw: (a, y) => u.bx(a, y, 0, 0.08, 0.06, 0.08, c(), 0) };
      if (t < 0.35) return { w: 0.2 * sc, draw: (a, y) => { u.cy(a, y, 0, 0.075 * sc, 0.095 * sc, hm(0.16), c(), 6); u.cy(a, y + hm(0.16), 0, 0.095 * sc, 0.06, 0.04, c(), 6); } }; // bucket / ball
      if (t < 0.7) return { w: 0.2 * sc, draw: (a, y) => u.bx(a, y, 0, 0.17 * sc, hm(0.14 + r(5) * 0.08), 0.13, c(), r(7) * 0.3 - 0.15) }; // boxed toy / gift
      return { w: 0.17 * sc, draw: (a, y) => { u.cy(a, y, 0, 0.065, 0.075, 0.07, c(), 6); u.cy(a, y + 0.07, 0, 0.075, 0.075, 0.07, c(), 6); } }; // bowls / mugs
    }
    case 'sweets2': case 'bakery': {
      if (front) return { w: 0.08, draw: (a, y) => u.bx(a, y, 0, 0.06, 0.04, 0.06, c([0xe08a1a, 0xe8e0d0, 0x8a5a2a, 0xe8c63a]), 0) };
      if (t < 0.5) return { w: 0.3, draw: (a, y) => { u.bx(a, y, 0, 0.27, 0.035, 0.2, 0xd8d8d4, 0); for (let q = 0; q < 3; q++) u.bx(a - 0.08 + q * 0.08, y + 0.035, 0, 0.065, 0.045, 0.1, c([0xe08a1a, 0xe8e0d0, 0xa8723a, 0xe8c63a]), 0); } }; // steel tray of mithai / buns
      return { w: 0.18 * sc, draw: (a, y) => { u.cy(a, y, 0, 0.075 * sc, 0.085 * sc, hm(0.17), c(MUTED), 6); u.cy(a, y + hm(0.17), 0, 0.085 * sc, 0.085 * sc, 0.025, 0xc4993a, 6); } }; // jar
    }
    case 'dairy': {
      if (front) return { w: 0.1, draw: (a, y) => u.bx(a, y, 0, 0.085, 0.07, 0.04, c([0xe8e4d8, 0x9ab8d8]), 0) };
      if (t < 0.45) return { w: 0.26, draw: (a, y) => { u.cy(a, y, 0, 0.11, 0.13, hm(0.36), STEEL, 7); u.cy(a, y + hm(0.36), 0, 0.075, 0.06, 0.05, STEEL, 7); } }; // milk can
      if (t < 0.8) return { w: 0.2, draw: (a, y) => u.cy(a, y, 0, 0.075, 0.085, 0.1, c([0xe8e4d8, 0xf0e8c8]), 6) }; // curd tub
      return { w: 0.17, draw: (a, y) => u.bx(a, y, 0, 0.14, 0.12, 0.08, c([0xe8e4d8, 0x9ab8d8]), 0) }; // pouch carton
    }
    case 'spices': {
      if (front) return { w: 0.08, draw: (a, y) => u.bx(a, y, 0, 0.06, 0.08, 0.03, c(), 0) };
      if (t < 0.5) return { w: 0.28 * sc, draw: (a, y) => { u.cy(a, y, 0, 0.12 * sc, 0.13 * sc, hm(0.3), 0xc8b48c, 7); u.cy(a, y + hm(0.3), 0, 0.1, 0.1, 0.02, c([0xc8402f, 0xe0a82a, 0x8a5a2a, 0x6a8a3a]), 7); } }; // open sack of spice
      return { w: 0.17 * sc, draw: (a, y) => { u.cy(a, y, 0, 0.07 * sc, 0.075 * sc, hm(0.2), c(MUTED), 6); u.cy(a, y + hm(0.2), 0, 0.078 * sc, 0.078 * sc, 0.025, 0xd8d0c0, 6); } }; // pickle / dry fruit jar
    }
    case 'pooja': {
      if (front) return { w: 0.08, draw: (a, y) => u.cy(a, y, 0, 0.03, 0.035, 0.05, BRASS, 5) };
      if (t < 0.4) return { w: 0.16, draw: (a, y) => { u.cy(a, y, 0, 0.06, 0.07, hm(0.1), BRASS, 6); u.cy(a, y + hm(0.1), 0, 0.07, 0.03, 0.05, BRASS, 6); } }; // brass diya / lota
      if (t < 0.75) return { w: 0.2, draw: (a, y) => u.cy(a, y, 0, 0.085, 0.085, 0.045, c([0xe07a2a, 0xe8c63a, 0xc8402f]), 6) }; // marigold garland coil
      return { w: 0.12, draw: (a, y) => u.bx(a, y, 0, 0.1, hm(0.14), 0.05, c(), 0) }; // incense box
    }
    case 'stationery': case 'bangle': case 'cosmetics': case 'medical': case 'bag': case 'watch': case 'jeweller': case 'optician': case 'photo': case 'barber': {
      if (front) return { w: 0.07, draw: (a, y) => u.bx(a, y, 0, 0.05, 0.09 * sc, 0.025, c(), 0) };
      if (t < 0.4) return { w: 0.24, draw: (a, y) => { for (let s2 = 0; s2 < 4; s2++) u.bx(a, y + s2 * 0.03, 0, 0.2, 0.028, 0.15, c(s2 % 2 ? MUTED : PK), 0); } }; // stack of notebooks / folded goods
      if (t < 0.75) return { w: 0.12 * sc, draw: (a, y) => u.bx(a, y, 0, 0.1 * sc, hm(0.14 + r(5) * 0.08), 0.06, c(), r(7) * 0.3 - 0.15) }; // boxed item
      return { w: 0.13, draw: (a, y) => u.cy(a, y, 0, 0.05, 0.055, hm(0.13), c(), 6) }; // bottle / tube
    }
    default: return { w: 0.12, draw: (a, y) => u.bx(a, y, 0, 0.1, hm(0.15), 0.05, c(), 0) };
  }
}

function densify(P, trade, g) {
  const { x0, x1, zBack, zFront, yFloor, yCeil, seed } = g;
  const w = x1 - x0, cx = (x0 + x1) / 2, d = zFront - zBack, zs = zBack + 0.24;
  const top = Math.min(yCeil - yFloor - 0.35, 2.15), levels = trade === 'chakki' ? 2 : ['cycle', 'tractor', 'smith', 'carpenter'].includes(trade) ? 3 : Math.max(3, Math.floor((top - 0.3) / 0.42)), sh = (top - 0.3) / levels;
  const cz = zFront - 0.55, cxC = cx + w * 0.1, cw = w * 0.6, cy = yFloor + 0.95 + 0.025;
  const mk = (sideBase, sideWall) => ({
    bx: (a, y, dz, bw, bh, bd, col, ry = 0) => P.box('concrete', sideWall ? sideBase + dz : a, y + bh / 2, sideWall ? a : sideBase + dz, sideWall ? bd : bw, bh, sideWall ? bw : bd, { color: col, ry, skip: sideWall ? ['ny', 'nx'] : ['ny', 'nz'] }),
    cy: (a, y, dz, r0, r1, h, col, seg = 7) => V(P, sideWall ? sideBase + dz : a, y, sideWall ? a : sideBase + dz, r0, r1, h, col, seg),
  });
  const tag = trade.length * 7 + seed;
  // fill one shelf run: levels x depth lines; `lines` = [dz, front?]
  const fill = (u, a0, a1, yBase, lv, lsh, lines, salt) => {
    for (let l = 0; l < lv; l++) {
      const y = yBase + l * lsh + 0.015;
      lines.forEach(([dz, front], li) => {
        let a = a0, k = 0;
        while (k < 80) {
          const r = (i) => rnd(tag + salt + li * 131 + l * 17, k * 9 + i);
          const it = itemFor(trade, k, r, { bx: (aa, yy, ddz, ...rest) => u.bx(aa, yy, dz + ddz, ...rest), cy: (aa, yy, ddz, ...rest) => u.cy(aa, yy, dz + ddz, ...rest) }, lsh - 0.05, front);
          if (a + it.w > a1) break;
          if (r(11) > 0.04 && (DENS >= 1 || hash1(tag + salt + l * 17 + a * 40, k) < DENS)) it.draw(a + it.w / 2, y);
          a += it.w; k++;
        }
      });
    }
  };
  const back = mk(zs, false);
  const lines = DENSE_LINES[trade] || [[-0.13, false], [0.0, false], [0.15, true]];
  if (trade === 'kirana2') fill(back, x0 + 0.18, x1 - 0.18, yFloor + 0.3, levels, sh, lines, 1);
  else fill(back, x0 + 0.18, x1 - 0.18, yFloor + 0.3, levels, sh, [[-0.14, false], [0.17, true]], 1); // existing front row stays; back row + front lip added
  // hanging strips (sachets, bindis, threads) under every plank above the first, front edge
  if (['kirana2', 'dhaba2', 'mobile', 'cyber', 'cloth', 'tailor'].includes(trade)) for (let l = 1; l <= levels; l++) for (let a = x0 + 0.3; a < x1 - 0.3; a += 0.26 / Math.max(0.22, DENS)) {
    const rr = rnd(tag + l * 5, a * 13);
    P.box('concrete', a, yFloor + 0.3 + l * sh - 0.11 * (0.7 + rr * 0.6), zs + 0.2, 0.05, 0.2 * (0.7 + rr * 0.6), 0.012, { color: tint(PK[Math.floor(rr * 8.9)], 0.9 + rr * 0.2), skip: ['ny', 'nz'] });
  }
  // a second bay on the side (left) wall: planks along z with their own rows, clear of the front sacks and the back shelf
  const zA = zBack + 0.6, zB = zFront - 1.2;
  if (zB - zA > 0.7) {
    const sbx = x0 + 0.22, slv = Math.max(3, levels - 1), ssh = (top - 0.3) / slv, u = mk(sbx, true);
    for (let l = 0; l <= slv; l++) W_(P, sbx, yFloor + 0.3 + l * ssh, (zA + zB) / 2, 0.36, 0.03, zB - zA);
    for (const zz of [zA + 0.025, zB - 0.025]) W_(P, sbx, yFloor + 0.3 + (slv * ssh) / 2, zz, 0.36, slv * ssh, 0.05, 0x6a4e34);
    fill(u, zA + 0.08, zB - 0.08, yFloor + 0.3, slv, ssh, [[-0.07, false], [0.08, true]], 2);
  }
  // counter: a second row of stock behind and in front of the existing one
  const cl = { bx: (a, y, dz, bw, bh, bd, col, ry = 0) => P.box('concrete', a, y + bh / 2, cz + dz, bw, bh, bd, { color: col, ry, skip: ['ny'] }), cy: (a, y, dz, r0, r1, h, col, seg = 7) => V(P, a, y, cz + dz, r0, r1, h, col, seg) };
  let a = cxC - cw / 2 + 0.1; const a1 = cxC + cw / 2 - 0.1;
  for (let k = 0; k < 40; k++) {
    const r = (i) => rnd(tag + 77, k * 9 + i);
    const it = itemFor(trade, k, r, { bx: (aa, yy, dz, ...rest) => cl.bx(aa, yy, dz + 0.17, ...rest), cy: (aa, yy, dz, ...rest) => cl.cy(aa, yy, dz + 0.17, ...rest) }, 0.2, k % 3 === 0);
    if (a + it.w > a1) break;
    if (DENS >= 1 || hash1(tag + k * 7, a * 31) < Math.max(0.5, DENS)) it.draw(a + it.w / 2, cy); a += it.w;
  }
}
const DENSE_LINES = { kirana2: [[-0.13, false], [0.0, false], [0.15, true]] };

// ---------------------------------------------------------------------------------------- front threshold display (2 Dec)
// The street sees the opening, not the back wall 4 m behind it. So the main display stands on the otla at the threshold: a low crate bank with the
// trade's goods in two lines, a tall rack at each end of a wide shop, and a rail of hanging strings under the chajja / slab. Frame: g.pf = how far the
// otla platform runs in front of the wall's back face (z from zFront), g.hangY = underside of whatever overhangs it.
const HANG = { cloth: 'cloth', tailor: 'cloth', utensil: 'pots', plastic: 'pots', toy: 'balloons', gift: 'balloons', footwear: 'bags', bag: 'bags', electrical: 'bulbs', cycle: 'tyres', tractor: 'tyres', smith: 'tools', carpenter: 'tools', hardware: 'tools', bangle: 'bangles' };
const frontFrame = (g) => {
  const fd = Math.min(0.5, (g.pf ?? 0.6) - 0.35), w = g.x1 - g.x0, cx = (g.x0 + g.x1) / 2;
  return { fd, w, cx, zc: g.zFront + 0.33 + Math.max(fd, 0) / 2, hy: g.hangY ?? g.yCeil - 0.55, zh: g.zFront + 0.33 + Math.max(fd, 0.2) * 0.85 };
};
function frontDisplay(P, trade, g) {
  const { x0, x1, yFloor, seed } = g, { fd, w, cx, zc, hy, zh } = frontFrame(g);
  const tag = trade.length * 7 + seed + 313, dn = Math.max(0.6, DENS), style = HANG[trade] || 'strips';
  const r = (i, k) => hash1(tag + i * 17, k);
  // hanging strings: a rail, then a style per trade
  Iron(P, cx, hy, zh, w - 0.4, 0.015, 0.015, 0x6a6a6c);
  const step = ({ cloth: 0.46, pots: 0.4, tyres: 0.75, bags: 0.5, tools: 0.26 }[style] || 0.3) / Math.max(0.4, DENS);
  for (let a = x0 + 0.3, k = 0; a < x1 - 0.25; a += step, k++) {
    const rr = r(k, 3), col = PK[Math.floor(rr * 8.9)];
    switch (style) {
      case 'cloth': B(P, a, hy - 0.45, zh, 0.32, 0.8 - rr * 0.15, 0.02, col, { skip: ['ny', 'nz'] }); break;
      case 'pots': V(P, a, hy - 0.34, zh, 0.085, 0.11, 0.17, k % 2 ? BRASS : STEEL, 6); V(P, a, hy - 0.15, zh, 0.09, 0.09, 0.1, k % 3 ? STEEL : COPPER, 6); break;
      case 'balloons': V(P, a, hy - 0.3 - rr * 0.1, zh, 0.07, 0.1, 0.17, col, 6); V(P, a + 0.1, hy - 0.5 - rr * 0.1, zh, 0.07, 0.1, 0.17, PK[(Math.floor(rr * 8.9) + 3) % 9], 6); break;
      case 'bags': B(P, a, hy - 0.3, zh, 0.28, 0.34, 0.1, col, { skip: ['ny', 'nz'] }); break;
      case 'bulbs': V(P, a, hy - 0.3 - rr * 0.1, zh, 0.05, 0.09, 0.12, 0xf4ecd0, 6); break;
      case 'tyres': Z(P, a, hy - 0.32, zh, 0.27, 0.07, 0x2c2a28, 8); break;
      case 'tools': Iron(P, a, hy - 0.2, zh, 0.035, 0.4, 0.02, k % 2 ? 0x9a9a9c : 0x5a5a5c); break;
      case 'bangles': for (let q = 0; q < 3; q++) X(P, a, hy - 0.08 - q * 0.1, zh, 0.05, 0.05, PK[(Math.floor(rr * 8.9) + q * 2) % 9], 6); break;
      default: for (let q = 0; q < 3; q++) B(P, a, hy - 0.1 - q * 0.16, zh, 0.07, 0.15, 0.015, PK[(Math.floor(rr * 8.9) + q * 2) % 9], { skip: ['ny', 'nz'] }); // sachet strip
    }
  }
  if (fd < 0.22) return; // a platform too shallow for a table: strings only
  // crate bank across the middle of the opening, goods in two lines on its top
  const tw = Math.min(w * 0.62, 3.2), ty = yFloor + 0.62, tx0 = cx - tw / 2, tx1 = cx + tw / 2;
  W_(P, cx, yFloor + 0.3, zc, tw, 0.6, fd * 0.96, 0x7a5a3a, { skip: ['ny'] });
  W_(P, cx, ty - 0.01, zc, tw + 0.04, 0.03, fd, WOOD, { skip: ['ny'] });
  const row2 = (xa, xb, yb, z, hmax, salt, lines) => {
    const u = { bx: (a, y, dz, bw, bh, bd, col, ry = 0) => B(P, a, y + bh / 2, z + dz, bw, bh, bd, col, { ry }), cy: (a, y, dz, r0, r1, h, col, sg = 7) => V(P, a, y, z + dz, r0, r1, h, col, sg) };
    lines.forEach(([dz, front], li) => {
      let a = xa, k = 0;
      while (k < 60) {
        const rr = (i) => hash1(tag + salt + li * 131, k * 9 + i);
        const it = itemFor(trade, k, rr, { bx: (aa, yy, d2, ...rest) => u.bx(aa, yy, dz + d2, ...rest), cy: (aa, yy, d2, ...rest) => u.cy(aa, yy, dz + d2, ...rest) }, hmax, front);
        if (a + it.w > xb) break;
        if (rr(11) > 0.03 && (dn >= 1 || hash1(tag + a * 40, k) < dn)) it.draw(a + it.w / 2, yb);
        a += it.w; k++;
      }
    });
  };
  row2(tx0 + 0.06, tx1 - 0.06, ty + 0.005, zc, 0.3, 5, [[-fd * 0.2, false], [fd * 0.24, true]]);
  if (w < 3.6) return;
  for (const sd of [-1, 1]) { // a tall rack at each end
    const rx = sd < 0 ? x0 + 0.42 : x1 - 0.42, rw = 0.56, lv = 3, rsh = 0.45, ry0 = yFloor + 0.12;
    for (const px of [rx - rw / 2, rx + rw / 2]) W_(P, px, ry0 + (lv * rsh) / 2, zc, 0.04, lv * rsh, fd * 0.9, 0x6a4e34, { skip: ['ny'] });
    for (let l = 0; l <= lv; l++) W_(P, rx, ry0 + l * rsh, zc, rw, 0.03, fd * 0.9, WOOD, { skip: ['ny'] });
    for (let l = 0; l < lv; l++) row2(rx - rw / 2 + 0.05, rx + rw / 2 - 0.05, ry0 + l * rsh + 0.015, zc, rsh - 0.06, 20 + l + (sd > 0 ? 7 : 0), [[0, false]]);
  }
}
/** Mid-distance threshold: a crate bank, three coloured heaps on it and six hanging blocks (about 120 triangles). */
function frontLite(P, trade, g) {
  const { x0, x1, yFloor, seed } = g, { fd, w, cx, zc, hy, zh } = frontFrame(g);
  const tag = trade.length * 7 + seed + 313;
  for (let a = x0 + 0.5, k = 0; a < x1 - 0.4 && k < 6; a += (w - 0.9) / 5, k++) B(P, a, hy - 0.2, zh, 0.24, 0.4, 0.04, PK[Math.floor(hash1(tag, k) * 8.9)], { skip: ['ny', 'nz'] });
  if (fd < 0.22) return;
  const tw = Math.min(w * 0.62, 3.2);
  W_(P, cx, yFloor + 0.31, zc, tw, 0.62, fd * 0.96, 0x7a5a3a, { skip: ['ny'] });
  for (let k = 0; k < 3; k++) B(P, cx - tw / 2 + (tw / 3) * (k + 0.5), yFloor + 0.62 + 0.1, zc, tw / 3 - 0.08, 0.2, fd * 0.7, PK[Math.floor(hash1(tag, k + 20) * 8.9)]);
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
  const snap = snapOf(P), t0 = triCount(P);
  let done = false;
  const attempt = (d) => { DENS = d; done = stockBase(P, trade, g); if (done && DENSE.has(trade)) densify(P, trade, g); if (done) frontDisplay(P, trade, g); return triCount(P) - t0; };
  // at most four draws: full; if over budget, the floor (DENS 0.03) to learn the fixed part; then an interpolated DENS; one safety step down
  let n = attempt(1);
  if (n > TRI_BUDGET) {
    rollback(P, snap);
    const full = n, lo = attempt(0.03);
    if (lo < TRI_BUDGET) {
      rollback(P, snap);
      const d = Math.max(0.03, 0.03 + ((TRI_BUDGET - lo) / Math.max(1, full - lo)) * 0.97 * 0.92);
      n = attempt(d);
      if (n > TRI_BUDGET) { rollback(P, snap); attempt(Math.max(0.03, d * 0.6)); }
    }
  }
  DENS = 1;
  return done;
}

/** Stock for kiosks and carts by what they sell. Returns true if handled. y is the top of the board / counter. */
export function stockStall(P, kind, x0, x1, z, y, seed) {
  const R = (k) => rnd(seed, k), pal = (k, set = BRIGHT) => set[Math.floor(R(k) * set.length)];
  const xa = x0 + 0.1, xb = x1 - 0.1;
  switch (kind) {
    case 'fruit': row(xa, xb, (k) => ({ w: 0.2, draw: (xc) => { const c = pal(k, [0xe8c63a, 0xc8402f, 0xd8d84a, 0x6a9a3a, 0xe88a1a]); ball(P, xc, y + 0.07, z - 0.08, 0.07, c, 7); ball(P, xc, y + 0.07, z + 0.1, 0.07, pal(k + 3, [0xe8c63a, 0xc8402f, 0x6a9a3a]), 7); } })); return true;
    case 'bangle': row(xa, xb, (k) => ({ w: 0.12, draw: (xc) => { V(P, xc, y, z - 0.06, 0.04, 0.04, 0.1, pal(k), 7); V(P, xc, y, z + 0.1, 0.04, 0.04, 0.1, pal(k + 5, MUTED), 7); } })); return true;
    case 'toy': row(xa, xb, (k) => ({ w: 0.22, draw: (xc) => { ball(P, xc, y + 0.28, z, 0.1, pal(k), 7); Iron(P, xc, y + 0.12, z, 0.004, 0.2, 0.004, 0xcccccc); B(P, xc, y + 0.04, z + 0.05, 0.18, 0.08, 0.12, pal(k + 4)); } })); return true;
    case 'food': row(xa, xb, (k) => ({ w: 0.24, draw: (xc) => { V(P, xc, y, z, 0.1, 0.11, 0.06, k % 2 ? STEEL : 0x2a2826, 9); ball(P, xc, y + 0.1, z, 0.05, pal(k, [0xc87a3a, 0xe8c63a, 0xa8522a]), 6); } })); return true;
    case 'mobile': row(xa, xb, (k) => ({ w: 0.12, draw: (xc) => B(P, xc, y + 0.1, z, 0.09, 0.17, 0.05, pal(k, [0x2a2a38, 0xe8e4d8, 0xc8402f])) })); return true;
    case 'veg': row(xa, xb, (k) => ({ w: 0.22, draw: (xc) => { const cs = [0xc8402f, 0xb4607c, 0xb79463, 0x5a9a3a, 0xe88a1a]; V(P, xc, y, z - 0.1, 0.1, 0.04, 0.1, pal(k, cs), 6); V(P, xc, y, z + 0.1, 0.1, 0.04, 0.1, pal(k + 3, cs), 6); V(P, xc, y + 0.1, z - 0.1, 0.05, 0.02, 0.05, pal(k + 5, cs), 5); } })); return true; // heaps of tomato, onion, potato, greens
    case 'cane': { // press machine, a bundle of cane, a tray of glasses
      Iron(P, xa + 0.3, y + 0.3, z, 0.5, 0.6, 0.4, 0x8a8e90); V(P, xa + 0.3, y + 0.6, z, 0.17, 0.17, 0.05, STEEL, 8); Iron(P, xa + 0.3, y + 0.4, z + 0.28, 0.1, 0.04, 0.2, 0x5a5a5c);
      for (let q = 0; q < 6; q++) X(P, xb - 0.5 + (q % 3) * 0.06, y + 0.05 + Math.floor(q / 3) * 0.1, z - 0.1, 0.045, 0.85, 0x6a9a3a, 6);
      row(xa + 0.9, xb - 1.2, (k) => ({ w: 0.1, draw: (xc) => V(P, xc, y, z + 0.1, 0.035, 0.045, 0.1, 0xe8e4d8, 6) })); return true;
    }
    case 'news': row(xa, xb, (k) => ({ w: 0.3, draw: (xc) => { const n = 2 + (k % 3); for (let q = 0; q < n; q++) B(P, xc + (q - 1) * 0.015, y + 0.012 + q * 0.026, z - 0.06, 0.26, 0.024, 0.36, q % 2 ? 0xe8e4d8 : pal(k + q, [0xd8d0b8, 0xc8d8e0, 0xe8d8c8]), { ry: (q - 1) * 0.12 }); for (let q = 0; q < 4; q++) B(P, xc - 0.1 + q * 0.07, y + 0.13, z + 0.14, 0.05, 0.24, 0.012, pal(k * 4 + q), { skip: ['ny', 'nz'] }); } })); return true; // newspaper stacks and standing magazines
    case 'gola': { B(P, xa + 0.3, y + 0.14, z, 0.5, 0.28, 0.4, 0xdce8f0); for (let q = 0; q < 7; q++) V(P, xa + 0.75 + q * 0.12, y, z + 0.1, 0.035, 0.04, 0.2, pal(q, [0xc8402f, 0xe0a82a, 0x3a9a58, 0x7a4aa8, 0xe07a2a, 0x2f6fb0, 0xd86aa0]), 6); return true; } // ice block and syrup bottles
    case 'kulfi': row(xa, xb, (k) => ({ w: 0.26, draw: (xc) => { ball(P, xc, y + 0.12, z - 0.05, 0.12, 0x9a5a3a, 6); V(P, xc, y + 0.2, z - 0.05, 0.08, 0.1, 0.04, 0xc8402f, 6); V(P, xc, y, z + 0.14, 0.04, 0.0, 0.14, pal(k, [0xe8d8b0, 0xe8e0d0]), 5); } })); return true; // matkas with red cloth lids, kulfi cones
    case 'corn': { for (let q = 0; q < 12; q++) X(P, xa + 0.2 + (q % 6) * 0.11, y + 0.06 + Math.floor(q / 6) * 0.1, z - 0.1, 0.045, 0.3, q % 3 ? 0xe8c63a : 0xd8d84a, 6); V(P, xb - 0.35, y, z + 0.05, 0.22, 0.2, 0.18, 0x2a2826, 8); return true; } // cobs and a coal brazier
    case 'chai': { V(P, xa + 0.3, y, z - 0.05, 0.17, 0.2, 0.2, STEEL, 8); V(P, xa + 0.3, y + 0.2, z - 0.05, 0.12, 0.1, 0.1, STEEL, 8); V(P, xa + 0.75, y, z - 0.05, 0.1, 0.13, 0.2, BRASS, 7); row(xa + 1.0, xb, (k) => ({ w: 0.09, draw: (xc) => { V(P, xc, y, z + 0.12, 0.035, 0.04, 0.09, k % 2 ? STEEL : 0xe8e4d8, 6); if (k % 3 === 0) V(P, xc, y, z - 0.1, 0.08, 0.08, 0.2, pal(k, MUTED), 6); } })); return true; } // kettle, pot, tea glasses and biscuit jars
    case 'nuts': row(xa, xb, (k) => ({ w: 0.2, draw: (xc) => { V(P, xc, y, z - 0.05, 0.08, 0.1, 0.07, 0xb8a078, 6); V(P, xc, y + 0.07, z - 0.05, 0.1, 0.07, 0.05, pal(k, [0xc88a52, 0xe0c890, 0xb8654a]), 6); V(P, xc, y, z + 0.13, 0.05, 0.0, 0.13, 0xe0d4b8, 5); } })); return true; // heaps in trays and paper cones
    case 'sweet': row(xa, xb, (k) => ({ w: 0.3, draw: (xc) => { B(P, xc, y + 0.02, z, 0.27, 0.035, 0.22, 0xd8d8d4); for (let q = 0; q < 3; q++) B(P, xc - 0.08 + q * 0.08, y + 0.06, z, 0.06, 0.05, 0.1, pal(k + q, [0xe8e0d0, 0xe8c8d8, 0xd8a85a, 0xe8c63a])); } })); return true;
    case 'milk': row(xa, xb, (k) => ({ w: 0.3, draw: (xc) => { V(P, xc, y, z, 0.11, 0.13, 0.4, STEEL, 8); V(P, xc, y + 0.4, z, 0.08, 0.06, 0.06, STEEL, 8); } })); return true;
    case 'drink': row(xa, xb, (k) => ({ w: 0.2, draw: (xc) => { V(P, xc, y, z, 0.07, 0.08, 0.18, k % 2 ? STEEL : 0xe8e4d8, 9); } })); return true;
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
  for (let a = x0 + 0.12, k = 0; a < x1 - 0.1; a += 0.2, k++) for (let q = 0; q < 3; q++) B(P, a, y - 0.09 - q * 0.17, z, 0.07, 0.15, 0.014, PK[Math.floor(hash1(seed * 3 + k, q) * 8.9)], { skip: ['ny', 'nz'] });
}
