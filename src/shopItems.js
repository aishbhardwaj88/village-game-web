import * as THREE from 'three';
import { matkaGeometry } from './matkaGeo.js'; // 7 Dec: the real downloaded matka model replaces the 7-sided lathe
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { capShopAlbedo } from './shopAlbedoCap.js'; // 4 Dec: shop interior stock can never read lighter than #d8d2c2

/**
 * Shop goods library (2 Dec, art director: "the stock is abstract boxes and cuboids that do not look like anything").
 * Every item here is a recognisable, real-shaped low-poly thing (under 150 triangles): chappals, shoes, folded cloth with a printed border,
 * rolled cloth bolts, hanging kurta / shirt / saree / dupatta on a hanger, bangle sets and boxes, printed tins and jars, packets, sacks,
 * baskets, medicine strips, a phone on a stand, cable bundles, bulbs, tube lights, wire coils, steel utensils, tools, tyres and tubes, a bell
 * and a pump, sweets on a tray, produce, a milk can, tea glasses and a kettle.
 * Textures are drawn in code into the ONE shared goods atlas (src/shopGoods.js getAtlas): 128 px "mini" cells and 256x128 shelf pictures
 * (see paintItemCells). Generic names only: no brands, nothing tobacco or alcohol. Diffuse only, no normal map (honest limit).
 *
 * API: itemGeo(kind, opts) -> non-indexed BufferGeometry (position, normal, uv), base at y = 0, centred on x/z, cached.
 *      itemTris(kind, opts) -> triangle count.   putItem(P, kind, opts, x, y, z, ry, s, rx, rz) -> adds it to a Parts bucket 'goods'.
 *      putPicture(P, pic, x, y, z, w, h, ry) -> a flat printed shelf picture quad (2 triangles).
 *      opts: { v } colourway 0-3 of a sheet, { d } an existing full atlas cell for the old designs (laddoo, tyre, toffee jar ...).
 */

export const CELL = 256, COLS = 4, ROWS = 16, MCELL = 128, MINI_ROW0 = 14; // atlas layout, shared with src/shopGoods.js
export const ATLAS_W = CELL * COLS, ATLAS_H = CELL * ROWS;

// mini cell ids (128x128). 0-31 sit in the two extra atlas rows (y 3584+); 32-46 in the free full cells 52-55. Sheets hold four 64 px colourway quadrants.
export const MINI = {
  footSole: 0, footStrap: 1, shoeSheet: 2, kurta: 3, shirt: 4, saree: 5, dupatta: 6, clothStack: 7, clothBolt: 8, bangleBox: 9, bangleBunch: 10, bangleRing: 11,
  tin: 12, pickle: 13, packetDal: 14, sackJute: 15, seedBag: 16, fertBag: 17, strip: 18, steel: 19, phone: 20, plasticSheet: 21, bulbSheet: 22, wireSheet: 23,
  tools: 24, bike: 25, banana: 26, milkCan: 27, glass: 28, wood: 29, mithaiBox: 30, plastic: 31,
  notebook: 32, pens: 33, agarbatti: 34, pooja: 35, bakery: 36, jewel: 37, watch: 38, bag: 39, bindi: 40, specs: 41, oilTin: 42, matka: 43, cart: 44, pump: 45, lamp: 46,
};
export const MINI_BASE = 100, PIC_BASE = 200;
/** The old full 256 px atlas cells (mirror of DESIGN in src/shopGoods.js; kept here so the kit shops need not import the heavier goods module). */
export const D = {
  chipsRed: 0, chipsGreen: 1, chipsBlue: 2, biscuitBlue: 3, biscuitOrange: 4, soapGreen: 5, soapPink: 6, soapBlue: 7, toffeeJar: 8, sachet: 9, sodaOrange: 10, sodaLime: 11, sodaCola: 12, namkeen: 13, tea: 14, salt: 15,
  medWhite: 16, medGreen: 17, syrup: 18, phoneBox: 19, chargerBox: 20, clothStripe: 21, clothCheck: 22, clothPrint: 23, tomato: 24, onion: 25, potato: 26, greens: 27, brinjal: 28, bangleRed: 29, bangleBlue: 30, bangleGreen: 31,
  laddoo: 32, gulab: 33, barfi: 34, jalebi: 35, samosa: 36, milk: 37, ghee: 38, dahi: 39, hairOil: 40, shampoo: 41, towel: 42, tyre: 43,
};
// shelf pictures (256x128 each, two per full cell, cells 46-51)
export const PIC = { pack: 0, shoes: 1, cloth: 2, steel: 3, medicine: 4, electrical: 5, tools: 6, toys: 7, stationery: 8, cosmetics: 9, bangles: 10, phones: 11 };

/** Pixel rect {x, y, w, h} (canvas, y from the top) of an atlas design number (full cell < 100, mini 100+, picture 200+). */
export function designPx(design) {
  if (design >= PIC_BASE) { const k = design - PIC_BASE, c = 46 + Math.floor(k / 2); return { x: (c % COLS) * CELL, y: Math.floor(c / COLS) * CELL + (k % 2) * 128, w: CELL, h: 128 }; }
  if (design >= MINI_BASE) {
    const m = design - MINI_BASE;
    if (m < 32) return { x: (m % 8) * MCELL, y: MINI_ROW0 * CELL + Math.floor(m / 8) * MCELL, w: MCELL, h: MCELL };
    const c = 52 + Math.floor((m - 32) / 4), s = (m - 32) % 4;
    return { x: (c % COLS) * CELL + (s % 2) * MCELL, y: Math.floor(c / COLS) * CELL + Math.floor(s / 2) * MCELL, w: MCELL, h: MCELL };
  }
  return { x: (design % COLS) * CELL, y: Math.floor(design / COLS) * CELL, w: CELL, h: CELL };
}
/** UV rect of a design inside the atlas (v up). */
export function designUV(design) {
  const p = designPx(design), e = 0.002, U0 = p.x / ATLAS_W, U1 = (p.x + p.w) / ATLAS_W, V1 = 1 - p.y / ATLAS_H, V0 = 1 - (p.y + p.h) / ATLAS_H;
  return { u0: U0 + e, u1: U1 - e, v0: V0 + e, v1: V1 - e };
}

// ------------------------------------------------------------------------------------------------------------- geometry helpers
const FULL = [0, 0, 1, 1];
const Q = (q) => { const qx = q % 2, qy = Math.floor(q / 2), v0 = 0.5 * (1 - qy); return [qx * 0.5 + 0.04, v0 + 0.04, qx * 0.5 + 0.46, v0 + 0.46]; }; // quadrant q, inset so mips do not bleed
const m_ = (id) => MINI_BASE + id;
const flat = (g) => { const n = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(n.attributes)) if (!['position', 'normal', 'uv'].includes(k)) n.deleteAttribute(k); return n; };
/** Map a geometry's own 0..1 uv into `rect` of design's atlas cell. */
function part(geo, design, rect = FULL) {
  const g = flat(geo), { u0, u1, v0, v1 } = designUV(design), uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    const a = rect[0] + uv.getX(i) * (rect[2] - rect[0]), b = rect[1] + uv.getY(i) * (rect[3] - rect[1]);
    uv.setXY(i, u0 + a * (u1 - u0), v0 + b * (v1 - v0));
  }
  return g;
}
const mv = (g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z); g.applyMatrix4(m); return g; };
const box = (w, h, d, x, y, z, design, rect, rot = [0, 0, 0]) => part(mv(new THREE.BoxGeometry(w, h, d), x, y, z, ...rot), design, rect);
const cylP = (rt, rb, h, seg, x, y, z, design, rect, rot = [0, 0, 0], open = false) => part(mv(new THREE.CylinderGeometry(rt, rb, h, seg, 1, open), x, y, z, ...rot), design, rect);
const join = (parts) => mergeGeometries(parts.map(flat));
/** Reverse every triangle's winding and normal (a wall seen from inside). */
function inside(geo) {
  const g = flat(geo.clone()), p = g.attributes.position, nor = g.attributes.normal, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i += 3) for (const a of [p, nor, uv]) { const s = a.itemSize; for (let k = 0; k < s; k++) { const t = a.array[(i + 1) * s + k]; a.array[(i + 1) * s + k] = a.array[(i + 2) * s + k]; a.array[(i + 2) * s + k] = t; } }
  for (let i = 0; i < nor.count; i++) nor.setXYZ(i, -nor.getX(i), -nor.getY(i), -nor.getZ(i));
  return g;
}
const doubleSided = (g) => { const b = inside(g); const p = b.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) - 0.003); return join([flat(g), b]); }; // back copy a hair behind
/** Lathe with the v coordinate running up the profile (so a label cell wraps round). profile [[r, y]...]. */
function lathe(profile, seg, design, rect = FULL, rotY = 0) {
  const geo = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), seg);
  const ys = profile.map((p) => p[1]), lo = Math.min(...ys), hi = Math.max(...ys), uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setY(i, (geo.attributes.position.getY(i) - lo) / (hi - lo || 1));
  if (rotY) geo.rotateY(rotY);
  return part(geo, design, rect);
}
function pillow(w, h, d, design, rect = FULL) { // a pillow pack: bulging belly, pinched crimped ends (20 triangles)
  const geo = new THREE.BoxGeometry(w, h, d, 1, 2, 1), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), ny = y / (h / 2), nx = x / (w / 2);
    const belly = Math.max(0, 1 - ny * ny) ** 0.6 * (1 - 0.35 * nx * nx), crimp = Math.abs(ny) > 0.86 ? 0.06 : 1;
    p.setZ(i, z * belly * crimp); p.setX(i, x * (1 - 0.06 * (1 - Math.max(0, 1 - ny * ny))));
  }
  geo.translate(0, h / 2, 0); geo.computeVertexNormals();
  return part(geo, design, rect);
}
/** Per-face uv rects: roles { top, bottom, front, back, side } -> rect (all in one design). */
function pbox(w, h, d, design, roles, x = 0, y = 0, z = 0, rot = [0, 0, 0]) {
  const geo = new THREE.BoxGeometry(w, h, d), uv = geo.attributes.uv, order = ['side', 'side', 'top', 'bottom', 'front', 'back']; // px nx py ny pz nz
  const { u0, u1, v0, v1 } = designUV(design);
  for (let f = 0; f < 6; f++) { const r = roles[order[f]] || roles.side || FULL; for (let i = 0; i < 4; i++) { const k = f * 4 + i; uv.setXY(k, u0 + (r[0] + uv.getX(k) * (r[2] - r[0])) * (u1 - u0), v0 + (r[1] + uv.getY(k) * (r[3] - r[1])) * (v1 - v0)); } }
  mv(geo, x, y, z, ...rot);
  return flat(geo);
}
function planarUV(geo, ax, ay, design, rect = FULL) { // uv from the bounding box on two axes
  geo.computeBoundingBox();
  const b = geo.boundingBox, p = geo.attributes.position, lo = [b.min.x, b.min.y, b.min.z], hi = [b.max.x, b.max.y, b.max.z];
  if (!geo.attributes.uv) geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(p.count * 2), 2));
  const uv = geo.attributes.uv, at = (i, k) => (k === 0 ? p.getX(i) : k === 1 ? p.getY(i) : p.getZ(i));
  for (let i = 0; i < p.count; i++) uv.setXY(i, (at(i, ax) - lo[ax]) / (hi[ax] - lo[ax] || 1), (at(i, ay) - lo[ay]) / (hi[ay] - lo[ay] || 1));
  return part(geo, design, rect);
}

// ------------------------------------------------------------------------------------------------------------------ the builders
const SOLE = [[-0.28, -0.5], [0.28, -0.5], [0.42, -0.3], [0.38, 0.0], [0.5, 0.25], [0.28, 0.5], [-0.28, 0.5], [-0.5, 0.25], [-0.38, 0.0], [-0.42, -0.3]]; // 10 points: 36 triangles
function soleGeo(len, wid, th, design, rect) { // flat foot-shaped slab, toe toward +z, top at y = th
  const sh = new THREE.Shape(SOLE.map(([x, z]) => new THREE.Vector2(x * wid, z * len)));
  const g = new THREE.ExtrudeGeometry(sh, { depth: th, bevelEnabled: false, steps: 1 });
  g.rotateX(Math.PI / 2); g.translate(0, th, 0);
  return planarUV(flat(g), 0, 2, design, rect);
}
function chappal(o) { // a pair: flip-flop (V strap) or sandal (instep band, risers, heel strap); sole and strap colourways chosen by v
  const v = o.v ?? 0, sole = v % 4, strap = (v + 1) % 4, th = 0.014, L = 0.26, Wd = 0.095, out = [], style = o.style || (v % 2 ? 'sandal' : 'flip');
  for (const sx of [-1, 1]) {
    const f = [soleGeo(L, Wd, th, m_(MINI.footSole), Q(sole))];
    if (style === 'flip') for (const sd of [-1, 1]) {
      const tx = 0, tz = 0.075, ex = sd * Wd * 0.4, ez = -0.01, dx = ex - tx, dz = ez - tz, len = Math.hypot(dx, dz);
      f.push(box(0.016, 0.01, len, (tx + ex) / 2, th + 0.005, (tz + ez) / 2, m_(MINI.footStrap), Q(strap), [0, Math.atan2(dx, dz), 0]));
    } else {
      f.push(box(Wd * 0.88, 0.012, 0.035, 0, th + 0.017, 0.05, m_(MINI.footStrap), Q(strap)));
      for (const sd of [-1, 1]) f.push(box(0.012, 0.017, 0.035, sd * Wd * 0.4, th + 0.0085, 0.05, m_(MINI.footStrap), Q(strap)));
    }
    out.push(mv(join(f), sx * 0.065, 0, 0));
  }
  return join(out);
}
function shoe(o) { // a pair of lace-up shoes (leather or canvas by v)
  const v = o.v ?? 0, up = v % 3, out = [];
  for (const sx of [-1, 1]) {
    const upper = new THREE.BoxGeometry(0.088, 0.075, 0.21, 1, 1, 2), p = upper.attributes.position;
    for (let i = 0; i < p.count; i++) { const zN = p.getZ(i) / 0.105, f = Math.max(0, (zN - 0.3) / 0.7), y = p.getY(i); p.setY(i, -0.0375 + ((y + 0.0375) / 0.075) * 0.075 * (1 - 0.5 * f)); p.setX(i, p.getX(i) * (1 - 0.28 * f)); }
    upper.translate(0, 0.025 + 0.0375, -0.012); upper.computeVertexNormals();
    out.push(mv(join([soleGeo(0.27, 0.1, 0.025, m_(MINI.shoeSheet), Q(3)), part(upper, m_(MINI.shoeSheet), Q(up)), box(0.05, 0.012, 0.07, 0, 0.094, 0.03, m_(MINI.shoeSheet), Q(up === 2 ? 3 : 2))]), sx * 0.062, 0, 0));
  }
  return join(out);
}
function clothStack(o) { // n folded cloths, each with a printed border, slightly off-square
  const n = o.n ?? 4, parts = [];
  for (let i = 0; i < n; i++) parts.push(box(0.34 - (i % 2) * 0.012, 0.03, 0.24, ((i * 37) % 5 - 2) * 0.004, 0.015 + i * 0.03, ((i * 53) % 5 - 2) * 0.003, m_(MINI.clothStack), Q(((o.v ?? 0) + (i % 2 ? 1 : 0)) % 4), [0, ((i * 29) % 7 - 3) * 0.012, 0]));
  return join(parts);
}
function bolt(o) { // a roll of cloth (printed side) with a tail of loose cloth; lying on its side (default) or standing
  const v = o.v ?? 0, r = 0.055, len = o.len ?? 0.4, parts = [];
  parts.push(part(mv(new THREE.CylinderGeometry(r, r, len, 8, 1), 0, o.stand ? len / 2 : r, 0, 0, 0, o.stand ? 0 : Math.PI / 2), m_(MINI.clothBolt), Q(v)));
  if (!o.stand) {
    const t = new THREE.PlaneGeometry(len * 0.8, 0.09, 1, 2), tp = t.attributes.position;
    for (let i = 0; i < tp.count; i++) tp.setZ(i, (0.045 - tp.getY(i)) * 0.5 + 0.04);
    t.translate(0, 0.049, 0); t.computeVertexNormals(); parts.push(doubleSided(part(t, m_(MINI.clothBolt), Q(v))));
  }
  return join(parts);
}
// 3 Dec (art director: the hanging clothes read as flat paper printouts): hung garments are now real volume. A lofted shell of elliptical rings
// (front and back panels a few cm apart, soft folds at the hem), tube sleeves, a hook and a hanger bar. 100 to 135 triangles each, same atlas cells.
function loft(rings, seg) { // rings [{ x, y, z, rx, rz, fold, ph }] top to bottom -> open smooth-shaded tube (outward normals)
  const pos = [], idx = [];
  for (const r of rings) for (let k = 0; k < seg; k++) { const a = (k / seg) * Math.PI * 2, f = 1 + (r.fold || 0) * Math.cos(3 * a + (r.ph || 0)); pos.push(r.x + Math.cos(a) * r.rx * f, r.y, r.z + Math.sin(a) * r.rz * f); }
  for (let i = 0; i < rings.length - 1; i++) for (let k = 0; k < seg; k++) { const a = i * seg + k, b = i * seg + ((k + 1) % seg), c = (i + 1) * seg + k, d = (i + 1) * seg + ((k + 1) % seg); idx.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
/** Planar uv from the front: u across the garment, v up; the back panel samples a plain strip of the cloth (no placket or border motif on the back). */
function garmentUV(g, W, H) {
  const p = g.attributes.position, uv = new Float32Array(p.count * 2), c = (t) => Math.min(1, Math.max(0, t));
  for (let i = 0; i < p.count; i++) { const u = p.getX(i) / W + 0.5; uv[i * 2] = p.getZ(i) >= 0 ? c(u) : 0.06 + 0.2 * c(u); uv[i * 2 + 1] = c((p.getY(i) + H + 0.025) / H); }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g;
}
const sleeve = (sx, pts, seg) => loft(pts.map(([x, y, r]) => ({ x: sx * x, y, z: 0, rx: r, rz: r * 0.9 })), seg);
const GARMENT = {
  kurta: { sheet: MINI.kurta, W: 0.47, H: 0.78, seg: 8,
    rings: [{ y: -0.035, rx: 0.06, rz: 0.03 }, { y: -0.075, rx: 0.14, rz: 0.04 }, { y: -0.22, rx: 0.155, rz: 0.052, ph: 0.4 }, { y: -0.5, rx: 0.165, rz: 0.05, fold: 0.05, ph: 1.0 }, { y: -0.805, rx: 0.205, rz: 0.058, fold: 0.1, ph: 2.1 }],
    sleeves: [[0.155, -0.1, 0.042], [0.19, -0.27, 0.038], [0.215, -0.45, 0.034]] },
  shirt: { sheet: MINI.shirt, W: 0.5, H: 0.66, seg: 8,
    rings: [{ y: -0.015, rx: 0.072, rz: 0.036 }, { y: -0.04, rx: 0.062, rz: 0.03 }, { y: -0.075, rx: 0.165, rz: 0.042 }, { y: -0.2, rx: 0.18, rz: 0.052, ph: 0.4 }, { y: -0.45, rx: 0.18, rz: 0.046, fold: 0.05, ph: 1.0 }, { y: -0.665, rx: 0.19, rz: 0.05, fold: 0.07, ph: 2.1 }],
    sleeves: [[0.17, -0.09, 0.05], [0.215, -0.19, 0.046], [0.235, -0.27, 0.043]] },
};
function garment(kind, o) { // hung on a wooden hanger, origin = the hook top; faces +z
  const G = GARMENT[kind], v = o.v ?? 0, parts = [];
  parts.push(part(garmentUV(loft(G.rings.map((r) => ({ x: 0, z: 0, ...r })), G.seg), G.W, G.H), m_(G.sheet), Q(v)));
  for (const sx of [-1, 1]) parts.push(part(garmentUV(sleeve(sx, G.sleeves, 5), G.W, G.H), m_(G.sheet), Q(v)));
  parts.push(box(0.15, 0.008, 0.012, 0, -0.05, 0, m_(MINI.wood), Q(0)), cylP(0.004, 0.004, 0.05, 3, 0, 0.0, 0, m_(MINI.wood), Q(0), [0, 0, 0], true));
  return join(parts);
}
function drape(kind, o) { // saree / dupatta: a long cloth folded over a rail: front and back sheets with soft pleats, rounded over the rail, closing toward the hem
  const sa = kind === 'saree', W = sa ? 0.5 : 0.34, H = sa ? 1.0 : 0.85, cols = sa ? 6 : 5, r = 0.02, v = o.v ?? 0, ys = sa ? [0, -0.12, -0.5, -H] : [0, -0.18, -H];
  const prof = []; // [y, zBase, wave amount] from the front hem up over the rail and down the back
  for (const y of [...ys].reverse()) prof.push([y, 1, Math.min(1, -y / 0.5)]);
  prof.push([r * 0.7, 0.7 * r, 0], [r, 0, 0], [r * 0.7, -0.7 * r, 0]);
  for (const y of ys) prof.push([y, -1, Math.min(1, -y / 0.5)]);
  const pos = [], uvs = [], idx = [], nR = prof.length;
  prof.forEach(([y, zb, wv], j) => {
    for (let i = 0; i <= cols; i++) {
      const x = (i / cols - 0.5) * W, side = zb === 1 ? 1 : zb === -1 ? -1 : 0, open = side ? Math.min(1, -y / 0.12) : 0; // 0 at the rail, 1 once the sheets have fallen straight
      const z = side ? side * (0.006 + (r - 0.006) * (1 - open) ** 1.5) + wv * 0.018 * Math.sin(i * 2.3 + (sa ? 0.7 : 0.2) + j * 0.9 + (side > 0 ? 0 : 2.1) + v) : zb;
      pos.push(x, y, z); uvs.push(Math.min(1, Math.max(0, i / cols)), Math.min(1, Math.max(0, (y + H) / H)));
    }
  });
  for (let j = 0; j < nR - 1; j++) for (let i = 0; i < cols; i++) { const a = j * (cols + 1) + i, b = a + 1, c = a + cols + 1, d = c + 1; idx.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); g.setIndex(idx); g.computeVertexNormals();
  return join([part(g, m_(sa ? MINI.saree : MINI.dupatta), Q(v)), box(W * 1.04, 0.012, 0.02, 0, 0, 0, m_(MINI.wood), Q(0))]);
}
function bangleSet(o) { // wooden cone stand with three glass bangles stacked on it
  const v = o.v ?? 0, parts = [cylP(0.012, 0.02, 0.2, 6, 0, 0.1, 0, m_(MINI.wood), Q(0))];
  for (let i = 0; i < 3; i++) { const t = new THREE.TorusGeometry(0.034, 0.0048, 3, 6); t.rotateX(Math.PI / 2); parts.push(part(t.translate(0, 0.02 + i * 0.016, 0), m_(MINI.bangleRing), Q((v + i) % 4))); }
  return join(parts);
}
function bangleBunch(o) { // a hank of many bangles on a rod (axis along x): banded glass colours, hollow
  const v = o.v ?? 0, parts = [], outer = new THREE.CylinderGeometry(0.045, 0.045, 0.09, 8, 1, true), inner = new THREE.CylinderGeometry(0.036, 0.036, 0.09, 8, 1, true);
  for (const g of [flat(outer), inside(inner)]) parts.push(part(mv(g, 0, 0.045, 0, 0, 0, Math.PI / 2), m_(MINI.bangleBunch), Q(v)));
  for (const sx of [-1, 1]) parts.push(part(mv(new THREE.RingGeometry(0.036, 0.045, 8), sx * 0.045, 0.045, 0, 0, sx * Math.PI / 2, 0), m_(MINI.bangleBunch), Q(v)));
  return join(parts);
}
const bangleBox = () => pbox(0.17, 0.045, 0.11, m_(MINI.bangleBox), { top: [0, 0.22, 1, 1], side: [0, 0.02, 1, 0.18], bottom: [0, 0.02, 1, 0.18] }, 0, 0.0225, 0);
const TIN = [[0, 0], [0.07, 0], [0.071, 0.012], [0.07, 0.19], [0.05, 0.2], [0.05, 0.215], [0, 0.215]];
const PICKLE = [[0, 0], [0.06, 0], [0.062, 0.02], [0.062, 0.16], [0.052, 0.175], [0.055, 0.195], [0.055, 0.215], [0, 0.215]];
const BOTTLE = [[0, 0], [0.034, 0], [0.034, 0.17], [0.03, 0.2], [0.014, 0.235], [0.014, 0.28], [0, 0.28]];
const SQUAT = [[0, 0], [0.037, 0], [0.037, 0.125], [0.03, 0.15], [0.017, 0.165], [0.02, 0.196], [0, 0.196]];
const JAR = [[0, 0], [0.074, 0], [0.075, 0.2], [0.065, 0.225], [0.065, 0.26], [0, 0.26]];
const SACK = [[0, 0], [0.1, 0], [0.13, 0.1], [0.13, 0.28], [0.1, 0.38], [0.04, 0.43], [0.05, 0.47], [0.025, 0.52], [0, 0.52]];
const sack = (o) => lathe(SACK, 8, m_(o.cell ?? MINI.sackJute), FULL, Math.PI); // label centred on +z
function basket(o) { // cane basket: outer wall, inner wall, floor, arched handle
  const outer = new THREE.CylinderGeometry(0.16, 0.12, 0.15, 8, 1, true), inn = new THREE.CylinderGeometry(0.15, 0.11, 0.15, 8, 1, true);
  const floor = new THREE.CircleGeometry(0.115, 8); floor.rotateX(-Math.PI / 2); floor.translate(0, 0.01, 0);
  const handle = new THREE.TorusGeometry(0.15, 0.007, 3, 6, Math.PI); handle.translate(0, 0.15, 0);
  return join([part(mv(flat(outer), 0, 0.075, 0), m_(MINI.wood), Q(1)), part(mv(inside(inn), 0, 0.075, 0), m_(MINI.wood), Q(1)), part(floor, m_(MINI.wood), Q(1)), part(handle, m_(MINI.wood), Q(2))]);
}
const medStrip = () => pbox(0.1, 0.003, 0.045, m_(MINI.strip), { top: FULL, bottom: FULL, side: [0, 0, 1, 0.1] }, 0, 0.0015, 0);
function phoneStand() { // a keypad phone standing on a small wedge stand, face showing
  const dark = [0, 0, 0.1, 0.1];
  return join([box(0.07, 0.014, 0.06, 0, 0.007, 0, m_(MINI.plasticSheet), Q(0)), pbox(0.052, 0.105, 0.01, m_(MINI.phone), { front: FULL, back: dark, side: dark, top: dark, bottom: dark }, 0, 0.07, 0.012, [-0.22, 0, 0])]);
}
function cableBundle(o) { // coiled white cable, a plug block and a USB end
  const c = new THREE.TorusGeometry(0.045, 0.004, 3, 8); c.rotateX(Math.PI / 2);
  return join([part(c.translate(0, 0.01, 0), m_(MINI.plasticSheet), Q(o.v === 2 ? 0 : 1)), box(0.032, 0.04, 0.022, 0.06, 0.02, 0, m_(MINI.plasticSheet), Q(1)), box(0.012, 0.008, 0.02, -0.06, 0.004, 0.02, m_(MINI.plasticSheet), Q(2))]);
}
const bulb = () => join([lathe([[0.0, 0.025], [0.012, 0.025], [0.026, 0.05], [0.03, 0.075], [0.022, 0.1], [0.008, 0.108], [0, 0.108]], 6, m_(MINI.bulbSheet), Q(0)), cylP(0.014, 0.014, 0.025, 6, 0, 0.0125, 0, m_(MINI.bulbSheet), Q(1), [0, 0, 0], true)]); // 3 Dec: the screw cap is an open tube (the bottom is never seen), 84 triangles
function tubelight(o) { const L = o.len ?? 1.2; return join([cylP(0.017, 0.017, L, 6, 0, 0.017, 0, m_(MINI.bulbSheet), Q(2), [0, 0, Math.PI / 2]), box(0.03, 0.04, 0.04, -L / 2, 0.017, 0, m_(MINI.bulbSheet), Q(3)), box(0.03, 0.04, 0.04, L / 2, 0.017, 0, m_(MINI.bulbSheet), Q(3))]); }
function wireCoil(o) { const t = () => { const g = new THREE.TorusGeometry(0.07, 0.013, 3, 10); g.rotateX(Math.PI / 2); return g; }; return join([part(t().translate(0, 0.013, 0), m_(MINI.wireSheet), Q(o.v ?? 0)), part(t().translate(0, 0.039, 0), m_(MINI.wireSheet), Q(o.v ?? 0))]); }
const switchPlate = () => join([box(0.08, 0.08, 0.012, 0, 0.04, 0, m_(MINI.plasticSheet), Q(1)), box(0.018, 0.03, 0.008, -0.018, 0.04, 0.008, m_(MINI.plasticSheet), Q(2)), box(0.018, 0.03, 0.008, 0.018, 0.04, 0.008, m_(MINI.plasticSheet), Q(2))]);
const THALI = [[0, 0], [0.1, 0.002], [0.145, 0.022], [0.15, 0.03], [0.14, 0.03], [0.1, 0.012], [0, 0.012]];
const TUMBLER = [[0, 0.001], [0.03, 0.001], [0.039, 0.09], [0.032, 0.088], [0, 0.088]]; // outer wall, rim and the liquid / hollow top as one disc (30 triangles at 5 sides, 36 at 6)
const DEGCHI = [[0, 0], [0.07, 0], [0.095, 0.05], [0.1, 0.12], [0.092, 0.14], [0.05, 0.145], [0.012, 0.15], [0.012, 0.165], [0, 0.165]];
const LOTA = [[0, 0], [0.04, 0], [0.065, 0.04], [0.07, 0.09], [0.05, 0.13], [0.03, 0.15], [0.04, 0.16], [0, 0.16]];
const BUCKET = [[0, 0], [0.08, 0], [0.11, 0.2], [0.105, 0.2], [0.075, 0.01], [0, 0.01]];
const CAN = [[0, 0], [0.1, 0], [0.11, 0.02], [0.108, 0.26], [0.085, 0.31], [0.055, 0.33], [0.07, 0.34], [0.07, 0.37], [0, 0.37]];
const steel = (profile, seg, o, def = 0) => lathe(profile, seg, m_(MINI.steel), Q(o.v ?? def));
const hammer = () => join([box(0.11, 0.032, 0.032, 0, 0.3, 0, m_(MINI.tools), Q(1)), cylP(0.013, 0.015, 0.3, 5, 0, 0.15, 0, m_(MINI.tools), Q(2))]);
const spanner = () => join([box(0.02, 0.2, 0.006, 0, 0.12, 0, m_(MINI.tools), Q(0)), box(0.04, 0.04, 0.006, 0, 0.23, 0, m_(MINI.tools), Q(0)), box(0.034, 0.034, 0.006, 0, 0.012, 0, m_(MINI.tools), Q(0))]);
const screwdriver = (o) => join([cylP(0.015, 0.014, 0.09, 6, 0, 0.045, 0, m_(MINI.tools), Q(o.v === 1 ? 2 : 3)), cylP(0.003, 0.003, 0.1, 4, 0, 0.14, 0, m_(MINI.tools), Q(0))]);
function nails() { const p = []; for (let i = 0; i < 8; i++) { const a = i * 0.8; p.push(box(0.006, 0.07, 0.006, Math.cos(a) * 0.018, 0.035, Math.sin(a) * 0.018, m_(MINI.tools), Q(i % 2 ? 0 : 3), [Math.sin(a) * 0.12, 0, Math.cos(a) * 0.12])); } return join(p); }
function saw() { const b = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(0.4, 0), new THREE.Vector2(0.4, 0.07), new THREE.Vector2(0.06, 0.1), new THREE.Vector2(0, 0.1)]), g = new THREE.ShapeGeometry(b); g.translate(-0.2, 0, 0); const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, 0.5, 0.5); return join([doubleSided(part(g, m_(MINI.tools), Q(0))), box(0.1, 0.05, 0.02, -0.2, 0.05, 0, m_(MINI.tools), Q(2))]); }
function tyre(o) { const t = new THREE.TorusGeometry(0.3, 0.075, 5, 12); t.scale(1, 1, 1.15); t.translate(0, 0.3, 0); return part(t, o.d ?? 43); }
function tyreFlat(o) { const t = new THREE.TorusGeometry(0.3, 0.075, 5, 12); t.rotateX(Math.PI / 2); t.translate(0, 0.075, 0); return part(t, o.d ?? 43); }
function tubeRing() { const t = new THREE.TorusGeometry(0.22, 0.04, 4, 12); t.translate(0, 0.22, 0); return part(t, m_(MINI.bike), Q(0)); }
const bell = () => join([lathe([[0, 0.012], [0.03, 0.012], [0.03, 0.02], [0.024, 0.03], [0.011, 0.04], [0, 0.043]], 6, m_(MINI.bike), Q(1)), box(0.05, 0.01, 0.014, 0, 0.005, 0, m_(MINI.bike), Q(3)), box(0.008, 0.02, 0.025, 0.034, 0.02, 0, m_(MINI.bike), Q(3))]);
const pump = () => join([cylP(0.014, 0.014, 0.4, 6, 0, 0.2, 0, m_(MINI.bike), Q(2)), box(0.07, 0.016, 0.016, 0, 0.408, 0, m_(MINI.bike), Q(0)), box(0.06, 0.012, 0.03, 0, 0.006, 0, m_(MINI.bike), Q(3))]);
function sweetsTray(o) { // steel tray with sweets (laddoo / gulab by o.d, or barfi squares)
  const d = o.d ?? 32, parts = [cylP(0.15, 0.15, 0.02, 8, 0, 0.01, 0, m_(MINI.steel), Q(0))];
  if (o.barfi) for (let i = 0; i < 6; i++) parts.push(part(mv(new THREE.BoxGeometry(0.06, 0.024, 0.06), ((i % 3) - 1) * 0.07, 0.032, (Math.floor(i / 3) - 0.5) * 0.07, 0, i * 0.2, 0), d));
  else for (let i = 0; i < 4; i++) { const s = new THREE.SphereGeometry(0.036, 5, 3); s.translate(Math.cos(i * 1.57 + 0.4) * 0.06, 0.05, Math.sin(i * 1.57 + 0.4) * 0.06); parts.push(part(s, d)); }
  return join(parts);
}
function bananas() { const p = [box(0.03, 0.012, 0.03, 0, 0.14, 0, m_(MINI.banana), FULL)]; for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; for (const [dy, tilt, len] of [[0.095, 0.18, 0.075], [0.03, -0.12, 0.075]]) { const c = new THREE.CylinderGeometry(0.013, 0.014, len, 4, 1, true); c.rotateZ(tilt); c.translate(0.02, dy, 0); c.rotateY(a); p.push(part(c, m_(MINI.banana), FULL)); } } return join(p); }
const teaGlass = (o) => lathe(TUMBLER, 6, m_(MINI.glass), Q(o.v ?? 0));
const kettle = () => join([lathe([[0, 0], [0.075, 0], [0.09, 0.06], [0.045, 0.15], [0, 0.16]], 6, m_(MINI.glass), Q(2)), cylP(0.006, 0.016, 0.1, 4, 0.1, 0.1, 0, m_(MINI.glass), Q(2), [0, 0, -0.9], true), box(0.012, 0.1, 0.012, -0.095, 0.1, 0, m_(MINI.glass), Q(2))]);
const bucket = (o) => lathe(BUCKET, 8, m_(MINI.plastic), Q(o.v ?? 0));
const mug = (o) => lathe([[0, 0], [0.04, 0], [0.045, 0.09], [0.042, 0.09], [0.037, 0.008], [0, 0.008]], 7, m_(MINI.plastic), Q(o.v ?? 0));
const ball = (o) => { const s = new THREE.SphereGeometry(0.08, 6, 4); s.translate(0, 0.08, 0); return part(s, m_(MINI.plastic), Q(o.v ?? 0)); };
function toyCar(o) { const v = o.v ?? 0, p = [box(0.12, 0.03, 0.06, 0, 0.035, 0, m_(MINI.plastic), Q(v)), box(0.06, 0.028, 0.05, -0.005, 0.065, 0, m_(MINI.plastic), Q((v + 1) % 4))]; for (const [x, z] of [[-0.035, 0.032], [0.035, 0.032], [-0.035, -0.032], [0.035, -0.032]]) p.push(cylP(0.018, 0.018, 0.012, 5, x, 0.018, z, m_(MINI.plasticSheet), Q(0), [Math.PI / 2, 0, 0])); return join(p); }
const notebook = (o) => pbox(0.2, 0.012, 0.15, m_(MINI.notebook), { top: Q(o.v ?? 0), bottom: Q(o.v ?? 0), side: [0.02, 0.02, 0.05, 0.05] }, 0, 0.006, 0);
function notebooks(o) { const p = []; for (let i = 0; i < (o.n ?? 5); i++) p.push(mv(flat(notebook({ v: ((o.v ?? 0) + i) % 4 })), ((i * 37) % 5 - 2) * 0.003, i * 0.012, 0, 0, ((i * 29) % 7 - 3) * 0.02, 0)); return join(p); }
function penPot() { const p = [lathe([[0, 0], [0.05, 0], [0.055, 0.12], [0.05, 0.12], [0.045, 0.01], [0, 0.01]], 6, m_(MINI.pens), Q(0))]; for (let i = 0; i < 5; i++) p.push(cylP(0.005, 0.005, 0.15, 4, Math.cos(i * 1.3) * 0.02, 0.1, Math.sin(i * 1.3) * 0.02, m_(MINI.pens), Q(1 + (i % 3)), [Math.sin(i) * 0.2, 0, Math.cos(i) * 0.2])); return join(p); }
const agarbatti = () => pbox(0.05, 0.2, 0.04, m_(MINI.agarbatti), { front: FULL, back: FULL, side: [0, 0, 0.08, 1], top: [0, 0, 0.08, 0.08], bottom: [0, 0, 0.08, 0.08] }, 0, 0.1, 0);
const diya = () => lathe([[0, 0], [0.05, 0], [0.065, 0.02], [0.085, 0.045], [0.07, 0.048], [0.04, 0.022], [0, 0.02]], 7, m_(MINI.steel), Q(2));
const pujaLamp = () => lathe([[0, 0], [0.04, 0], [0.04, 0.012], [0.012, 0.04], [0.012, 0.11], [0.05, 0.14], [0.07, 0.17], [0.05, 0.17], [0.03, 0.15], [0, 0.15]], 7, m_(MINI.steel), Q(2));
const coconut = () => { const s = new THREE.SphereGeometry(0.06, 6, 4); s.scale(1, 1.1, 1); s.translate(0, 0.065, 0); return part(s, m_(MINI.pooja), Q(2)); };
function garland() { const p = []; for (let i = 0; i < 6; i++) { const s = new THREE.SphereGeometry(0.035, 5, 3); s.translate(0, -0.035 - i * 0.055, 0); p.push(part(s, m_(MINI.pooja), Q(i % 2))); } return join(p); }
const bread = (o) => { const g = new THREE.CapsuleGeometry(0.05, 0.12, 2, 6); g.rotateZ(Math.PI / 2); g.scale(1, 0.75, 1.1); g.translate(0, 0.04, 0); return part(g, m_(MINI.bakery), Q(o.v ?? 0)); };
const bun = () => { const s = new THREE.SphereGeometry(0.045, 6, 3); s.scale(1, 0.6, 1); s.translate(0, 0.025, 0); return part(s, m_(MINI.bakery), Q(1)); };
const cakeBox = () => join([cylP(0.09, 0.09, 0.06, 8, 0, 0.03, 0, m_(MINI.bakery), Q(2)), cylP(0.09, 0.09, 0.012, 8, 0, 0.066, 0, m_(MINI.bakery), Q(3))]);
const mithaiBox = () => pbox(0.16, 0.05, 0.16, m_(MINI.mithaiBox), { top: [0, 0.25, 1, 1], side: [0, 0.02, 1, 0.22], bottom: [0, 0.02, 1, 0.22] }, 0, 0.025, 0);
const jewelBox = () => join([pbox(0.1, 0.04, 0.08, m_(MINI.jewel), { top: Q(2), side: Q(3), bottom: Q(3) }, 0, 0.02, 0), box(0.1, 0.012, 0.08, 0, 0.046, -0.01, m_(MINI.jewel), Q(2), [-0.5, 0, 0])]);
const goldRing = () => { const t = new THREE.TorusGeometry(0.014, 0.004, 3, 6); t.rotateX(Math.PI / 2); return join([part(t.translate(0, 0.01, 0), m_(MINI.jewel), Q(0)), part(new THREE.SphereGeometry(0.005, 4, 2).translate(0, 0.026, 0), m_(MINI.jewel), Q(1))]); };
const necklace = () => { const t = new THREE.TorusGeometry(0.05, 0.004, 3, 8, Math.PI * 1.6); t.rotateX(Math.PI / 2); return join([part(t.translate(0, 0.12, 0), m_(MINI.jewel), Q(0)), cylP(0.04, 0.05, 0.12, 6, 0, 0.06, 0, m_(MINI.jewel), Q(3))]); };
const wristWatch = () => join([cylP(0.03, 0.03, 0.012, 8, 0, 0.1, 0, m_(MINI.watch), Q(0), [Math.PI / 2, 0, 0]), box(0.026, 0.07, 0.005, 0, 0.1, -0.012, m_(MINI.watch), Q(2)), box(0.026, 0.07, 0.005, 0, 0.1, 0.012, m_(MINI.watch), Q(2))]);
const wallClock = () => join([cylP(0.13, 0.13, 0.04, 10, 0, 0.14, 0, m_(MINI.watch), Q(0), [Math.PI / 2, 0, 0]), cylP(0.14, 0.14, 0.03, 10, 0, 0.14, -0.012, m_(MINI.watch), Q(3), [Math.PI / 2, 0, 0])]);
function bagItem(o) { const v = o.v ?? 0, h = new THREE.TorusGeometry(0.09, 0.008, 3, 6, Math.PI); h.translate(0, 0.28, 0); return join([pbox(0.3, 0.28, 0.12, m_(MINI.bag), { front: Q(v), back: Q(v), side: Q(v), top: Q(v), bottom: Q(v) }, 0, 0.14, 0), part(h, m_(MINI.bag), Q((v + 2) % 4))]); }
const bindiCard = () => pbox(0.07, 0.1, 0.006, m_(MINI.bindi), { front: FULL, back: FULL, side: [0, 0, 0.05, 0.05], top: [0, 0, 0.05, 0.05], bottom: [0, 0, 0.05, 0.05] }, 0, 0.05, 0);
function glasses(o) { const v = o.v ?? 0, p = []; for (const sx of [-1, 1]) p.push(cylP(0.022, 0.022, 0.006, 8, sx * 0.03, 0.05, 0, m_(MINI.specs), Q(v), [Math.PI / 2, 0, 0])); p.push(box(0.016, 0.006, 0.005, 0, 0.055, 0, m_(MINI.specs), Q(v))); for (const sx of [-1, 1]) p.push(box(0.004, 0.004, 0.1, sx * 0.055, 0.055, -0.05, m_(MINI.specs), Q(v))); return join(p); }
const oilTin = () => join([pbox(0.2, 0.28, 0.14, m_(MINI.oilTin), { front: FULL, back: FULL, side: [0, 0, 0.15, 1], top: [0, 0, 0.15, 0.15], bottom: [0, 0, 0.15, 0.15] }, 0, 0.14, 0), box(0.05, 0.02, 0.02, 0, 0.29, 0, m_(MINI.steel), Q(1)), box(0.03, 0.04, 0.03, 0.04, 0.3, 0, m_(MINI.steel), Q(1))]);
const matka = () => { // real earthen pot, 0.23 m: uv = (angle round the pot, height up it) so the clay gradient and rings of the atlas cell wrap like the old lathe
  const g = matkaGeometry(0.23), p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, Math.atan2(p.getZ(i), p.getX(i)) / (Math.PI * 2) + 0.5, p.getY(i) / 0.23);
  return part(g, m_(MINI.matka), FULL);
};
const handCart = () => join([box(0.5, 0.02, 0.3, 0, 0.14, 0, m_(MINI.cart), Q(0)), cylP(0.12, 0.12, 0.02, 8, 0.2, 0.12, 0.16, m_(MINI.cart), Q(1), [Math.PI / 2, 0, 0]), cylP(0.12, 0.12, 0.02, 8, 0.2, 0.12, -0.16, m_(MINI.cart), Q(1), [Math.PI / 2, 0, 0])]);
const lamp = () => lathe([[0, 0], [0.04, 0], [0.04, 0.01], [0.015, 0.03], [0.015, 0.12], [0.03, 0.14], [0.05, 0.21], [0.03, 0.21], [0.01, 0.15], [0, 0.15]], 7, m_(MINI.lamp), Q(0));


// printed packs and cartons of the old goods atlas (src/shopGoods.js), same sizes, now sharing this library (opts.d = the full atlas cell)
const slab = (w, h, d, o) => part(new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0), o.d ?? 0);
function sachets(o) { const parts = []; for (let k = 0; k < 4; k++) parts.push(mv(part(new THREE.BoxGeometry(0.06, 0.085, 0.014).translate(0, -0.0425, 0), o.d ?? 9), 0, -k * 0.095, 0, 0, 0, k % 2 ? 0.05 : -0.05)); return join(parts); }
// tools lying flat (for a shelf or bench top): the upright builders turned on their side
const lying = (g, x, y, rot) => mv(flat(g), x, y, 0, ...rot);

const oldLathe = (p, seg, o) => lathe(p, seg, o.d ?? 0);
const BUILD = {
  chappal, shoe, clothStack, bolt, kurta: (o) => garment('kurta', o), shirt: (o) => garment('shirt', o), saree: (o) => drape('saree', o), dupatta: (o) => drape('dupatta', o),
  bangleSet, bangleBunch, bangleBox, tin: () => lathe(TIN, 8, m_(MINI.tin), FULL), pickle: () => lathe(PICKLE, 8, m_(MINI.pickle), FULL), packet: () => pillow(0.16, 0.24, 0.05, m_(MINI.packetDal)),
  sack, seedBag: () => pillow(0.34, 0.52, 0.1, m_(MINI.seedBag)), fertBag: () => pillow(0.36, 0.55, 0.1, m_(MINI.fertBag)), basket, strip: medStrip, phoneStand, cableBundle, bulb, tubelight, wireCoil, switchPlate,
  thali: (o) => steel(THALI, 6, o), tumbler: (o) => steel(TUMBLER, 6, o, 0), degchi: (o) => steel(DEGCHI, 7, o, 0), lota: (o) => steel(LOTA, 7, o, 2),
  hammer, spanner, screwdriver, nails, saw, tyre, tyreFlat, tubeRing, bell, pump, sweetsTray, bananas, milkCan: () => lathe(CAN, 8, m_(MINI.milkCan), FULL), teaGlass, kettle,
  bucket, mug, ball, toyCar, notebook, notebooks, penPot, agarbatti, diya, pujaLamp, coconut, garland, bread, bun, cakeBox, mithaiBox, jewelBox, goldRing, necklace, wristWatch, wallClock, bagItem, bindiCard, glasses, oilTin, matka, handCart, lamp,
  // existing designs (old full cells, pass opts.d)
  bottle: (o) => oldLathe(BOTTLE, 6, o), toiletry: (o) => oldLathe(SQUAT, 6, o), jar: (o) => oldLathe(JAR, 6, o), syrup: (o) => { const g = oldLathe(BOTTLE, 6, o); g.scale(1.15, 1.15, 1.15); return g; },
  tub: (o) => lathe([[0, 0], [0.045, 0], [0.058, 0.02], [0.062, 0.075], [0.066, 0.08], [0, 0.08]], 6, o.d ?? 0),
  tomato: (o) => { const g = new THREE.SphereGeometry(0.04, 6, 3); g.scale(1, 0.82, 1); g.translate(0, 0.033, 0); return part(g, o.d); },
  onion: (o) => { const g = new THREE.SphereGeometry(0.045, 6, 3); g.scale(1, 0.88, 1); g.translate(0, 0.04, 0); return part(g, o.d); },
  potato: (o) => { const g = new THREE.SphereGeometry(0.045, 6, 3); g.scale(1.35, 0.85, 1); g.translate(0, 0.038, 0); return part(g, o.d); },
  brinjal: (o) => { const g = new THREE.SphereGeometry(0.035, 6, 3); g.scale(1, 2.6, 1); g.rotateZ(Math.PI / 2); g.translate(0, 0.035, 0); return part(g, o.d); },
  pack: (o) => pillow(0.15, 0.22, 0.045, o.d), flatpack: (o) => part(new THREE.BoxGeometry(0.13, 0.2, 0.035).translate(0, 0.1, 0), o.d),
  chips: (o) => pillow(0.15, 0.22, 0.045, o.d), namkeen: (o) => pillow(0.15, 0.22, 0.045, o.d), tea: (o) => pillow(0.11, 0.17, 0.04, o.d), milkpouch: (o) => pillow(0.13, 0.17, 0.05, o.d),
  salt: (o) => slab(0.1, 0.17, 0.05, o), biscuit: (o) => slab(0.13, 0.2, 0.035, o), soap: (o) => slab(0.085, 0.05, 0.1, o), medbox: (o) => slab(0.13, 0.07, 0.045, o), phonebox: (o) => slab(0.1, 0.17, 0.05, o), sachets,
  hammerL: () => lying(hammer(), 0.165, 0.055, [0, 0, Math.PI / 2]), spannerL: () => lying(spanner(), 0.12, 0.02, [0, 0, Math.PI / 2]), screwdriverL: (o) => lying(screwdriver(o), 0.07, 0.015, [0, 0, Math.PI / 2]),
  sawL: () => lying(saw(), 0, 0.025, [-Math.PI / 2, 0, 0]), pumpL: () => lying(pump(), 0.2, 0.02, [0, 0, Math.PI / 2]), tubelightL: (o) => lying(tubelight({ len: o.len ?? 0.6 }), 0, 0, [0, 0, 0]),
};
export const ITEM_KINDS = Object.keys(BUILD);
const cache = new Map();
// 2 Dec (art director: goods read as tiny dark blocks from 3 to 6 m): small goods are lifted to believable real sizes (a bulb 11 cm, a phone 9 x 17 cm,
// a switch plate 12 cm, a cloth fold 45 cm). Every size lookup goes through itemGeo, so shelf fitting and bazaar layout see the new size.
const SIZEUP = { phoneStand: 1.7, cableBundle: 1.6, switchPlate: 1.6, bulb: 1.9, wireCoil: 1.7, tubelightL: 1.15, phonebox: 1.35, strip: 1.4, bottle: 1.15, syrup: 1.05, nails: 1.5, clothStack: 1.15, bolt: 1.2, sachets: 1.3, salt: 1.3, soap: 1.4, medbox: 1.5, hammerL: 1.3, spannerL: 1.3, screwdriverL: 1.4, bell: 1.4, tubeRing: 1.2, chappal: 1.15, mug: 1.2, teaGlass: 1.3, notebook: 1.4, notebooks: 1.3, tomato: 1.3, onion: 1.3, potato: 1.3 };
export function itemGeo(kind, o = {}) {
  const key = `${kind}|${o.v ?? ''}|${o.d ?? ''}|${o.n ?? ''}|${o.len ?? ''}|${o.style ?? ''}|${o.stand ? 1 : 0}|${o.barfi ? 1 : 0}|${o.cell ?? ''}`;
  let g = cache.get(key);
  if (g === undefined) { const b = BUILD[kind]; g = b ? flat(b(o)) : null; if (g && SIZEUP[kind]) g.scale(SIZEUP[kind], SIZEUP[kind], SIZEUP[kind]); cache.set(key, g); }
  return g;
}
const sizes = new Map();
/** Bounding size {w, h, d} of an item (metres, scale 1). */
export function itemSize(kind, o = {}) {
  const g = itemGeo(kind, o); if (!g) return { w: 0.1, h: 0.1, d: 0.1 };
  const key = g.uuid; let z = sizes.get(key);
  if (!z) { g.computeBoundingBox(); const b = g.boundingBox; z = { w: b.max.x - b.min.x, h: b.max.y - b.min.y, d: b.max.z - b.min.z }; sizes.set(key, z); }
  return z;
}
export const itemTris = (kind, o = {}) => { const g = itemGeo(kind, o); return g ? g.attributes.position.count / 3 : 0; };

// ------------------------------------------------------------------------------------------------ real 3D models (3 Dec pipeline)
// Free CC0 / CC BY .glb models dropped into public/assets/shop_models/<kind>.glb (by tools/ingest-shop-model.mjs, which also writes manifest.json there) replace
// the procedural item of the same kind in the shops: same size (fitted to the procedural item's largest dimension), one shared model atlas + material, one bucket
// 'goods3d' = ONE extra batched mesh for every shop together (+1 draw call, and none at all while no model file exists). A missing file keeps the procedural item.
export const MODEL_DIR = 'assets/shop_models/';
/** model file kind -> the item kinds it replaces (a file named like an item kind replaces just that kind). */
export const MODEL_ALIAS = {
  bangles: ['bangleSet', 'bangleBunch'], pot: ['degchi'], sandal: ['chappal'], utensil: ['degchi', 'lota', 'thali'],
  // 3 Dec stage 1: several files may serve one kind (the shop picks one per piece, so a rack of chappals is not one repeated model). File names: <kind>_<variant>.
  chappal_guru: ['chappal'], chappal_slipper: ['chappal'], chappal_flip: ['chappal'], shoe_oxford: ['shoe'],
  shirt_a: ['shirt', 'kurta'], shirt_b: ['shirt', 'kurta'], shirt_c: ['shirt', 'kurta'], handi: ['matka', 'degchi'],
  // display props with no procedural twin (their size comes from the manifest `size`, metres); placed by src/shopModels.js and the shop fronts
  mannequin: ['mannequin'], mannequin_b: ['mannequin'], bag_purse: ['bagItem', 'bag'], bag_clutch_red: ['bagItem', 'bag'], bag_shoulder: ['bagItem', 'bag'], bag_clutch_blue: ['bagItem', 'bag'],
  backpack: ['backpack'], backpack_b: ['backpack'], doormat_a: ['doormat'], doormat_b: ['doormat'], mat_flat: ['strawMat'], mat_roll: ['strawMat'],
  clothesline_a: ['clothesline'], clothesline_b: ['clothesline'], airer: ['airer'], tractor_tyre: ['tractorTyre'],
};
const MODEL_HANGING = /^(kurta|shirt|saree|dupatta)/; // origin = the hook top, so the model's top sits just above y 0
const REAL = new Map(); // item kind -> [geo (non-indexed position, normal, uv), ...] one per model file that serves it
const TINTS = [[1, 1, 1], [0.9, 0.93, 1], [1, 0.92, 0.9], [0.93, 1, 0.93]]; // colourway v of an item: a gentle tint on the model's own colours
let realMat = null, realState = 'idle', realPromise = null;
/** true once the model files (if any) have been read; the shop builder waits for this (with a time limit) so shops built later use the models. */
export const shopModelsSettled = () => realState === 'done';
export const shopModelMaterial = () => realMat;
export const realModelKinds = () => [...REAL.keys()];
/** how many model files serve this item kind (0 = the procedural item). */
export const realCount = (kind) => (REAL.get(kind) || []).length;
/** the n-th model geometry (non-indexed position / normal / uv, sits on y 0, centred in x and z) for a kind, or null. */
export const realGeo = (kind, n = 0) => { const a = REAL.get(kind); return a && a.length ? a[((n % a.length) + a.length) % a.length] : null; };

/** Meshopt / quantised model files hold position, normal and uv as normalised 8 / 16 bit integers; mergeGeometries needs one array type, so everything becomes Float32 first. */
function f32(g) {
  for (const k of ['position', 'normal', 'uv']) {
    const a = g.attributes[k]; if (!a || (a.array instanceof Float32Array && !a.isInterleavedBufferAttribute)) continue;
    const n = a.itemSize, out = new Float32Array(a.count * n);
    for (let i = 0; i < a.count; i++) { out[i * n] = a.getX(i); out[i * n + 1] = a.getY(i); if (n > 2) out[i * n + 2] = a.getZ(i); }
    g.setAttribute(k, new THREE.BufferAttribute(out, n));
  }
  return g;
}
/** entries [{ kind, scene }] (parsed glTF scenes, y up, front +z) -> the REAL map. Exported so tools can test it without a browser (no canvas: uv untouched, no material). */
export function buildRealModels(entries) {
  const loaded = entries.map(({ kind, scene, size }) => {
    scene.updateMatrixWorld(true);
    const meshes = [];
    scene.traverse((o) => { if (o.isMesh && o.geometry?.attributes?.position) { const g = f32(flat(o.geometry.clone())); g.applyMatrix4(o.matrixWorld); if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); meshes.push({ g, mat: Array.isArray(o.material) ? o.material[0] : o.material }); } });
    return { kind, meshes, size };
  }).filter((e) => e.meshes.length);
  if (!loaded.length) return;
  const slots = new Map(); // material -> slot index
  for (const e of loaded) for (const m of e.meshes) if (!slots.has(m.mat)) slots.set(m.mat, slots.size);
  const canvasOK = typeof document !== 'undefined', ATLAS = 1024, grid = Math.max(1, Math.ceil(Math.sqrt(slots.size))), cw = Math.floor(ATLAS / grid);
  let cx = null;
  if (canvasOK) {
    const canvas = document.createElement('canvas'); canvas.width = canvas.height = ATLAS; cx = canvas.getContext('2d'); cx.fillStyle = '#a0a0a0'; cx.fillRect(0, 0, ATLAS, ATLAS);
    for (const [mat, i] of slots) {
      const x = (i % grid) * cw, y = Math.floor(i / grid) * cw, img = mat?.map?.image;
      if (img && (img.width || img.naturalWidth)) cx.drawImage(img, x, y, cw, cw); else { cx.fillStyle = mat?.color ? mat.color.getStyle() : '#a0a0a0'; cx.fillRect(x, y, cw, cw); }
    }
    const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace; texture.anisotropy = 4;
    realMat = new THREE.MeshStandardMaterial({ map: texture, vertexColors: true, roughness: 0.85, metalness: 0, emissive: 0xffffff, emissiveMap: texture, emissiveIntensity: 0.3 }); capShopAlbedo(realMat, 0.3); realMat.name = 'shop_models';
  }
  for (const { kind, meshes, size } of loaded) {
    const parts = meshes.map(({ g, mat }) => {
      if (canvasOK) { // glTF v runs down the picture, the canvas texture is flipped: v' = 1 - (cellTop + v * cell) / atlas; clamped so nothing bleeds into a neighbour
        const i = slots.get(mat), x0 = ((i % grid) * cw + 0.5) / ATLAS, y0 = (Math.floor(i / grid) * cw + 0.5) / ATLAS, k = (cw - 1) / ATLAS, uv = g.attributes.uv, c = (t) => Math.min(1, Math.max(0, t));
        for (let j = 0; j < uv.count; j++) uv.setXY(j, x0 + c(uv.getX(j)) * k, 1 - (y0 + c(uv.getY(j)) * k));
      }
      for (const key of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(key)) g.deleteAttribute(key);
      if (!g.attributes.normal) g.computeVertexNormals();
      return g;
    });
    const geo0 = mergeGeometries(parts); geo0.computeBoundingBox();
    const served = MODEL_ALIAS[kind] || [kind], bb = geo0.boundingBox, md = Math.max(bb.max.x - bb.min.x, bb.max.y - bb.min.y, bb.max.z - bb.min.z) || 1;
    for (const k of served) {
      const first = BUILD[k]; if (!first && !size) continue; // a kind with no procedural twin needs a manifest size
      const ref = first ? itemSize(k, {}) : null, s = (size || Math.max(ref.w, ref.h, ref.d)) / md;
      const top = MODEL_HANGING.test(kind) ? 0.03 : 0, oy = top ? top - bb.max.y * s : -bb.min.y * s;
      const geo = served.length > 1 ? geo0.clone() : geo0;
      geo.applyMatrix4(new THREE.Matrix4().makeScale(s, s, s).setPosition(-(bb.min.x + bb.max.x) / 2 * s, oy, -(bb.min.z + bb.max.z) / 2 * s));
      (REAL.get(k) || REAL.set(k, []).get(k)).push(geo);
    }
  }
}
/** Reads public/assets/shop_models/manifest.json and the models it lists; idempotent; never throws (a missing or broken file leaves the procedural item). */
export function loadShopModels() {
  if (realPromise) return realPromise;
  realState = 'loading';
  realPromise = (async () => {
    try {
      if (typeof document === 'undefined') return;
      const { fetchModel, getGLTFLoader, assetUrl } = await import('./loaders.js');
      const mf = await fetch(assetUrl(`${MODEL_DIR}manifest.json`)).then((r) => (r.ok ? r.json() : null)).catch(() => null);
      const kinds = Object.keys(mf?.models || {}).filter((k) => BUILD[k] || MODEL_ALIAS[k]), sizes = Object.fromEntries(kinds.map((k) => [k, mf.models[k].size || 0]));
      if (!kinds.length) return;
      const loader = getGLTFLoader();
      const entries = await Promise.all(kinds.map(async (kind) => {
        try { const url = assetUrl(`${MODEL_DIR}${kind}.glb`), buf = await fetchModel(url); const gltf = await new Promise((res, rej) => loader.parse(buf, url.slice(0, url.lastIndexOf('/') + 1), res, rej)); return { kind, scene: gltf.scene, size: sizes[kind] }; }
        catch (e) { console.warn(`[shopItems] model ${kind} skipped, procedural item stays`, e?.message || e); return null; }
      }));
      buildRealModels(entries.filter(Boolean));
    } catch (e) { console.warn('[shopItems] shop models skipped', e?.message || e); } finally { realState = 'done'; }
  })();
  return realPromise;
}
if (typeof document !== 'undefined') setTimeout(loadShopModels, 800); // after the opening frames; shops wait on shopModelsSettled() with a time limit

const _m = new THREE.Matrix4(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _s = new THREE.Vector3(), _n = new THREE.Matrix3();
/** Adds one item to the Parts bucket 'goods' (the shared atlas material), or 'goods3d' when a real model file replaces this kind. Returns its triangle count. */
/** Audit hook (tools/shop-trade-check.mjs): when .on is a Set, every item kind drawn is added to it. Off (null) in the game. */
export const kindTap = { on: null };
export function putItem(P, kind, o, x, y, z, ry = 0, s = 1, rx = 0, rz = 0) {
  if (kindTap.on) kindTap.on.add(kind);
  const rl = REAL.size ? REAL.get(kind) : null, real = rl ? rl[(((o?.v ?? 0) + Math.floor(Math.abs(x * 13 + z * 7))) % rl.length)] : null, g = real || itemGeo(kind, o || {});
  if (!g) return 0;
  _m.makeRotationFromEuler(_e.set(rx, ry, rz)).scale(_s.set(s, s, s)).setPosition(x, y, z);
  _n.getNormalMatrix(_m);
  const B = P._get(real ? 'goods3d' : 'goods'), p = g.attributes.position, nr = g.attributes.normal, uv = g.attributes.uv, base = B.pos.length / 3, n = p.count, t = real ? TINTS[(o?.v ?? 0) % 4] : [1, 1, 1];
  for (let i = 0; i < n; i++) {
    _v.set(p.getX(i), p.getY(i), p.getZ(i)).applyMatrix4(_m); B.pos.push(_v.x, _v.y, _v.z);
    _v.set(nr.getX(i), nr.getY(i), nr.getZ(i)).applyMatrix3(_n).normalize(); B.nor.push(_v.x, _v.y, _v.z);
    B.uv.push(uv.getX(i), uv.getY(i)); B.col.push(t[0], t[1], t[2]); B.idx.push(base + i);
  }
  return n / 3;
}
/** A flat printed shelf picture (256x128 design) standing against a wall: a quad facing +z, centre (x, y, z), size w x h, optional yaw. 2 triangles. */
export function putPicture(P, pic, x, y, z, w, h, ry = 0, win = null) {
  // 3 Dec: win = { a, b, flip } crops the picture to the u window [a, b] (fractions of its width) and optionally mirrors it, so one painted cell yields many different looking tiles
  const { u0, u1, v0, v1 } = designUV(PIC_BASE + pic), B = P._get('goods'), base = B.pos.length / 3;
  let ua = u0, ub = u1;
  if (win) { const du = u1 - u0, lo = u0 + du * win.a, hi = u0 + du * win.b; ua = win.flip ? hi : lo; ub = win.flip ? lo : hi; }
  const c = Math.cos(ry), s = Math.sin(ry);
  for (const [dx, dy, u, v] of [[-w / 2, -h / 2, ua, v0], [w / 2, -h / 2, ub, v0], [w / 2, h / 2, ub, v1], [-w / 2, h / 2, ua, v1]]) { B.pos.push(x + dx * c, y + dy, z - dx * s); B.nor.push(s, 0, c); B.uv.push(u, v); B.col.push(1, 1, 1); }
  B.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  return 2;
}

// ---------------------------------------------------------------------------------------------------------------- the painters
/** Draws every mini cell and shelf picture of this file into the shared atlas canvas context (offscreen 1024 x 4096). Called by shopGoods getAtlas(). */
export function paintItemCells(g) {
  let seed = 977; const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  const text = (s, x, y, px, col, wt = 800, fam = 'Arial, Helvetica, sans-serif') => { g.fillStyle = col; g.font = `${wt} ${px}px ${fam}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s, x, y); };
  const hin = (s, x, y, px, col) => text(s, x, y, px, col, 600, '"Noto Sans Devanagari", sans-serif');
  const R = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
  const C = (x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
  const grain = (w, h, n, c, rmax = 1.4) => { g.fillStyle = c; for (let i = 0; i < n; i++) g.fillRect(rnd() * w, rnd() * h, 0.6 + rnd() * rmax, 0.6 + rnd() * rmax); };
  const lg = (x0, y0, x1, y1, stops) => { const gr = g.createLinearGradient(x0, y0, x1, y1); stops.forEach(([o, c]) => gr.addColorStop(o, c)); return gr; };
  const cell = (design, w, h, draw) => { const p = designPx(design); g.save(); g.translate(p.x, p.y); g.beginPath(); g.rect(0, 0, w, h); g.clip(); draw(); g.restore(); };
  const mini = (id, draw) => cell(m_(id), 128, 128, draw);
  const quads = (id, fns) => mini(id, () => fns.forEach((f, q) => { g.save(); g.translate((q % 2) * 64, Math.floor(q / 2) * 64); g.beginPath(); g.rect(0, 0, 64, 64); g.clip(); f(); g.restore(); }));
  const pic = (k, draw) => cell(PIC_BASE + k, 256, 128, () => { g.scale(1.3, 1.3); draw(); }); // 1.3x: fewer, bigger goods per picture
  const shade = (x, y, w, h) => { R(x, y, w * 0.18, h, 'rgba(215,209,193,.22)'); R(x + w * 0.82, y, w * 0.18, h, 'rgba(0,0,0,.2)'); };

  // ---- footwear
  quads(MINI.footSole, ['#d9d1ba', '#2b2a28', '#6b4a2a', '#c1bcae'].map((c, i) => () => { R(0, 0, 64, 64, c); for (let y = 6; y < 64; y += 8) R(0, y, 64, 2, 'rgba(0,0,0,.18)'); grain(64, 64, 80, i === 1 ? 'rgba(215,209,193,.12)' : 'rgba(0,0,0,.12)'); }));
  quads(MINI.footStrap, ['#2f63b3', '#c8402f', '#1f1d1b', '#b07a45'].map((c, i) => () => { R(0, 0, 64, 64, c); R(0, 0, 64, 10, 'rgba(215,209,193,.18)'); if (i > 1) { for (let k = 0; k < 90; k++) R(rnd() * 64, rnd() * 64, 2, 1, 'rgba(0,0,0,.2)'); R(0, 30, 64, 2, 'rgba(229,206,170,.5)'); } }));
  quads(MINI.shoeSheet, ['#1c1a19', '#5a3a20', '#bfb9ab', '#c9c3b5'].map((c, i) => () => { R(0, 0, 64, 64, c); R(0, 0, 64, 16, 'rgba(215,209,193,.16)'); grain(64, 64, 70, i === 2 ? 'rgba(120,120,110,.3)' : 'rgba(215,209,193,.1)'); for (let x = 0; x < 64; x += 8) R(x, 28, 1, 8, 'rgba(0,0,0,.25)'); if (i === 3) for (let y = 6; y < 64; y += 9) R(0, y, 64, 2, 'rgba(0,0,0,.15)'); }));

  // ---- cloth: garments in four colourways, drawn in the normalised garment frame (u across, v up; 64 px quadrants)
  // 3 Dec: plain dyed cotton in muted real-shop colours (indigo, white, cream, maroon, muted green, mustard), a fine warp and weft weave and slubs, tonal trims. No bright prints.
  const weave = () => { for (let y = 0; y < 64; y += 2) R(0, y, 64, 1, 'rgba(0,0,0,.05)'); for (let x = 0; x < 64; x += 2) R(x, 0, 1, 64, 'rgba(215,209,193,.04)'); grain(64, 64, 150, 'rgba(0,0,0,.06)', 1.2); grain(64, 64, 100, 'rgba(215,209,193,.07)', 1.2); for (let k = 0; k < 14; k++) R(rnd() * 56, rnd() * 64, 4 + rnd() * 6, 0.8, 'rgba(215,209,193,.1)'); };
  const garmentQ = (id, cols, draw) => quads(id, cols.map((c, i) => () => { R(0, 0, 64, 64, c.bg); draw(c, i); weave(); }));
  garmentQ(MINI.kurta, [{ bg: '#d4caae', hem: '#b09258' }, { bg: '#304566', hem: '#bda676' }, { bg: '#6a2a33', hem: '#b59a66' }, { bg: '#65795a', hem: '#d0c394' }], (c) => {
    R(29, 4, 6, 28, 'rgba(215,209,193,.1)'); R(29, 4, 1, 28, 'rgba(0,0,0,.2)'); R(34, 4, 1, 28, 'rgba(0,0,0,.2)'); for (let k = 0; k < 5; k++) C(32, 9 + k * 5, 1.1, c.hem);
    R(0, 57, 64, 3, c.hem); R(0, 61, 64, 1, 'rgba(0,0,0,.2)'); for (let k = 0; k < 9; k++) C(18 + k * 3.5, 5 + (k % 2) * 1.5, 0.9, c.hem + 'aa');
  });
  garmentQ(MINI.shirt, [{ bg: '#d6d2c6', ink: '#b8bcc4' }, { bg: '#d4c9ae', ink: '#a89c80' }, { bg: '#34476a', ink: '#52668c' }, { bg: '#bf9538', ink: '#9a7424' }], (c, i) => {
    if (i === 1 || i === 3) for (let x = 0; x < 64; x += 6) R(x, 0, 1, 64, c.ink + '66');
    R(30, 4, 4, 60, 'rgba(0,0,0,.13)'); for (let k = 0; k < 6; k++) C(32, 8 + k * 8, 1.1, '#d6d2c6'); R(14, 0, 36, 5, 'rgba(215,209,193,.14)');
  });
  const sareeQ = (bg, ink) => () => { R(0, 0, 64, 64, bg); R(0, 49, 64, 15, ink); R(0, 46, 64, 1.5, ink); R(0, 51, 64, 2, bg + 'cc'); R(0, 58, 64, 2, bg + 'cc'); for (let x = 0; x < 64; x += 6) { C(x + 3, 55, 1.6, bg); R(x, 38, 2, 6, ink + '55'); } for (let y = 4; y < 44; y += 10) for (let x = 5; x < 64; x += 14) C(x + (y % 20 ? 7 : 0), y, 1.1, ink + '66'); weave(); };
  quads(MINI.saree, [sareeQ('#6a2431', '#b4964f'), sareeQ('#2b4a5e', '#c9b476'), sareeQ('#b78a2e', '#6a2431'), sareeQ('#4e6947', '#c4aa62')]);
  const dupQ = (bg, ink) => () => { R(0, 0, 64, 64, bg); for (let y = 8; y < 52; y += 10) for (let x = 6; x < 64; x += 10) C(x + (y % 20 ? 5 : 0), y, 1.2, ink + '55'); R(0, 54, 64, 10, ink); R(0, 51, 64, 1.5, ink); for (let x = 0; x < 64; x += 5) R(x, 58, 2, 6, bg + 'bb'); weave(); };
  quads(MINI.dupatta, [dupQ('#c39a36', '#6a2430'), dupQ('#6e2832', '#bfa263'), dupQ('#d2c8ae', '#304566'), dupQ('#34496e', '#d6c89a')]);
  quads(MINI.clothStack, [['#b8423a', '#e8c868'], ['#2c3f6e', '#d4c8ac'], ['#6f7240', '#d6cbb0'], ['#d4c8ac', '#9a3a2a']].map(([bg, ink]) => () => { R(0, 0, 64, 64, bg); R(0, 0, 64, 7, ink); R(0, 57, 64, 7, ink); R(0, 0, 7, 64, ink); R(57, 0, 7, 64, ink); R(10, 10, 44, 1.5, ink); R(10, 52, 44, 1.5, ink); for (let x = 12; x < 54; x += 6) { C(x, 3.5, 1.4, bg); C(x, 60.5, 1.4, bg); } for (let y = 16; y < 50; y += 8) for (let x = 16; x < 50; x += 8) C(x, y, 1.3, ink); for (let y = 0; y < 64; y += 2) R(0, y, 64, 0.5, 'rgba(0,0,0,.06)'); }));
  quads(MINI.clothBolt, [() => { R(0, 0, 64, 64, '#d6ccb8'); for (let y = 6; y < 64; y += 14) for (let x = 6; x < 64; x += 14) { C(x, y, 4, '#b8423a'); C(x, y, 1.6, '#e8c868'); C(x + 7, y + 7, 2, '#3f6a3a'); } }, () => { R(0, 0, 64, 64, '#2c3f6e'); for (let y = 0; y < 64; y += 10) for (let x = 0; x < 64; x += 10) { R(x + 2, y + 2, 6, 6, '#c0bbad'); R(x + 4, y + 4, 2, 2, '#2c3f6e'); } }, () => { R(0, 0, 64, 64, '#4a7a4a'); for (let x = 0; x < 64; x += 8) { R(x, 0, 3, 64, '#dad3ad'); R(x + 5, 0, 1, 64, '#2a4a2a'); } }, () => { R(0, 0, 64, 64, '#e0a020'); for (let y = 6; y < 64; y += 12) for (let x = 6; x < 64; x += 12) { C(x, y, 3.6, '#8a2a1a'); C(x + 1.5, y - 2, 2, '#e0a020'); } }].map((f) => () => { f(); for (let y = 0; y < 64; y += 2) R(0, y, 64, 0.5, 'rgba(0,0,0,.08)'); }));

  // ---- bangles
  mini(MINI.bangleBox, () => {
    R(0, 0, 128, 100, '#8a1428'); R(0, 0, 128, 100, lg(0, 0, 128, 100, [[0, 'rgba(215,209,193,.12)'], [1, 'rgba(0,0,0,.2)']])); g.strokeStyle = '#e0b84a'; g.lineWidth = 3; g.strokeRect(5, 5, 118, 90);
    for (const [x, c] of [[30, '#e8c04a'], [46, '#2f8a56'], [62, '#2f63b3'], [78, '#e8508a'], [94, '#e07a2a']]) { g.strokeStyle = c; g.lineWidth = 4; g.beginPath(); g.arc(x, 62, 15, 0, 7); g.stroke(); }
    hin('चूड़ियाँ', 64, 24, 20, '#e5d295'); text('BANGLES', 64, 88, 15, '#e5d295'); R(0, 100, 128, 28, '#c89a2e'); R(0, 108, 128, 4, '#8a1428'); R(0, 118, 128, 3, '#8a1428');
  });
  quads(MINI.bangleBunch, [['#b8203f', '#e8c050', '#7a1228'], ['#e0509a', '#f2a24a', '#c8402f'], ['#1f8a56', '#e8d068', '#2f63b3'], ['#2f63b3', '#8a5ab8', '#e8d098']].map((cs) => () => { for (let y = 0; y < 64; y += 5) { R(0, y, 64, 5, cs[(y / 5) % 3 | 0]); R(0, y, 64, 1, 'rgba(215,209,193,.4)'); R(0, y + 4, 64, 1, 'rgba(0,0,0,.25)'); } for (let k = 0; k < 14; k++) R(rnd() * 64, rnd() * 64, 2, 1, '#d9d3b1'); }));
  quads(MINI.bangleRing, [['#c8203f', '#ff8aa0'], ['#2f9a62', '#94f5b8'], ['#2f63b3', '#9ac8ff'], ['#e0b040', '#e2d58e']].map(([c, h]) => () => { R(0, 0, 64, 64, c); R(0, 12, 64, 8, h); R(0, 46, 64, 4, 'rgba(0,0,0,.25)'); for (let k = 0; k < 8; k++) R(rnd() * 64, rnd() * 64, 2, 2, 'rgba(215,209,193,.7)'); }));

  // ---- tin, jar, packets, sacks, strips
  mini(MINI.tin, () => { R(0, 0, 128, 128, '#c8ccd0'); R(0, 0, 128, 12, '#9a9ea4'); R(0, 14, 128, 100, '#e8b830'); R(0, 14, 128, 6, '#c0392b'); R(0, 108, 128, 6, '#c0392b'); text('SARSON', 64, 46, 22, '#7a1a10'); hin('सरसों तेल', 64, 72, 19, '#7a1a10'); text('1 LITRE', 64, 96, 12, '#7a1a10'); R(0, 114, 128, 14, '#9a9ea4'); R(0, 0, 14, 128, 'rgba(215,209,193,.22)'); R(104, 0, 24, 128, 'rgba(0,0,0,.18)'); });
  mini(MINI.pickle, () => { R(0, 0, 128, 128, '#ddd1ae'); R(0, 0, 128, 22, '#b8302a'); for (let x = 0; x < 128; x += 6) R(x, 0, 1.5, 22, 'rgba(0,0,0,.25)'); for (let k = 0; k < 120; k++) { g.save(); g.translate(rnd() * 128, 24 + rnd() * 104); g.rotate(rnd() * 3); g.fillStyle = ['#c8742a', '#b8402a', '#7a8a2a', '#e8a838'][k % 4]; g.fillRect(-5, -3, 10, 6); g.restore(); } R(18, 52, 92, 46, '#d7d1c0'); text('ACHAR', 64, 68, 18, '#8a2a14'); hin('अचार', 64, 88, 16, '#8a2a14'); R(0, 0, 12, 128, 'rgba(215,209,193,.2)'); });
  mini(MINI.packetDal, () => { R(0, 0, 128, 128, lg(0, 0, 0, 128, [[0, '#e8a820'], [1, '#b86e10']])); R(10, 28, 108, 72, 'rgba(215,209,193,.92)'); text('TOOR DAL', 64, 50, 17, '#7a3a0a'); hin('अरहर दाल', 64, 72, 16, '#7a3a0a'); text('500 g', 64, 90, 11, '#7a3a0a'); for (let k = 0; k < 16; k++) C(14 + k * 7, 112 + (k % 2) * 4, 4, '#f4c840'); for (let y = 2; y < 24; y += 5) R(0, y, 128, 1.5, 'rgba(215,209,193,.4)'); });
  mini(MINI.sackJute, () => { R(0, 0, 128, 128, '#b89a62'); for (let y = 0; y < 128; y += 2) R(0, y, 128, 0.7, 'rgba(70,50,20,.25)'); for (let x = 0; x < 128; x += 2) R(x, 0, 0.7, 128, 'rgba(70,50,20,.18)'); grain(128, 128, 260, 'rgba(231,208,154,.35)'); R(26, 46, 76, 44, 'rgba(216,209,189,.95)'); text('ATTA', 64, 62, 20, '#1c1a16'); hin('आटा', 64, 82, 16, '#1c1a16'); R(26, 46, 76, 2, '#a02818'); R(26, 88, 76, 2, '#a02818'); R(0, 120, 128, 4, '#7a2a1a'); });
  mini(MINI.seedBag, () => { R(0, 0, 128, 128, '#c7c1b3'); for (let y = 0; y < 128; y += 3) R(0, y, 128, 0.6, 'rgba(0,0,0,.08)'); R(0, 0, 128, 28, '#2f8a3a'); R(0, 100, 128, 28, '#2f8a3a'); text('BEEJ', 64, 14, 18, '#fff', 800); hin('गेहूँ का बीज', 64, 114, 16, '#fff'); for (let k = 0; k < 7; k++) { g.strokeStyle = '#c89a30'; g.lineWidth = 2; g.beginPath(); g.moveTo(64 + (k - 3) * 10, 92); g.quadraticCurveTo(64 + (k - 3) * 12, 60, 64 + (k - 3) * 15, 40); g.stroke(); for (let j = 0; j < 4; j++) C(64 + (k - 3) * 14 + (j % 2 ? 2 : -2), 44 + j * 5, 2.2, '#e0b040'); } });
  mini(MINI.fertBag, () => { R(0, 0, 128, 128, '#cbc5b6'); for (let y = 0; y < 128; y += 3) R(0, y, 128, 0.6, 'rgba(0,0,0,.1)'); for (let x = 0; x < 128; x += 3) R(x, 0, 0.6, 128, 'rgba(0,0,0,.07)'); R(0, 0, 128, 30, '#b8302a'); text('KHAD', 64, 15, 20, '#fff', 800); R(0, 40, 128, 50, '#2a5aa8'); hin('यूरिया खाद', 64, 58, 19, '#fff'); text('46% N', 64, 78, 14, '#fff'); text('50 KG', 64, 110, 18, '#2a2a2a', 800); });
  mini(MINI.strip, () => { R(0, 0, 128, 128, '#c4c8cc'); R(0, 0, 128, 128, lg(0, 0, 128, 128, [[0, 'rgba(215,209,193,.4)'], [1, 'rgba(0,0,0,.15)']])); for (let r = 0; r < 2; r++) for (let c = 0; c < 5; c++) { C(14 + c * 25, 22 + r * 36, 9, '#aeb2b8'); C(14 + c * 25, 22 + r * 36, 6, ['#d7d1c1', '#e8c8a0', '#9ad0b8', '#d7d1c1', '#d89a98'][c]); } R(0, 88, 128, 40, '#2f6fa8'); text('TABLETS', 64, 102, 14, '#d7d1c1'); hin('बुखार की गोली', 64, 119, 11, '#d7d1c1'); });
  quads(MINI.steel, [['#b9b4a6', '#a8acae'], ['#b0b4b6', '#7a7e80'], ['#d8b04a', '#8a6a20'], ['#c47a4a', '#7a3a1a']].map(([a, b]) => () => { R(0, 0, 64, 64, lg(0, 0, 64, 0, [[0, b], [0.3, a], [0.5, '#ffffffbb'], [0.7, a], [1, b]])); for (let y = 0; y < 64; y += 3) R(0, y, 64, 0.5, 'rgba(0,0,0,.08)'); R(0, 28, 64, 3, 'rgba(0,0,0,.16)'); }));
  mini(MINI.phone, () => { R(0, 0, 128, 128, lg(0, 0, 128, 128, [[0, '#2a2e36'], [1, '#101216']])); R(14, 10, 100, 44, lg(0, 10, 0, 54, [[0, '#9ac8d8'], [1, '#4a7a90']])); text('12:30', 64, 30, 16, '#10303a'); R(46, 58, 36, 7, '#c8ccd0'); for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) { R(16 + c * 33, 70 + r * 14, 28, 10, '#b8bcc2'); R(16 + c * 33, 77 + r * 14, 28, 3, 'rgba(0,0,0,.25)'); } });
  quads(MINI.plasticSheet, [['#1c1c1e'], ['#cac4b5'], ['#8a8e92'], ['#c2bcae']].map(([c], i) => () => { R(0, 0, 64, 64, c); R(0, 0, 64, 12, 'rgba(215,209,193,.18)'); grain(64, 64, 40, i === 0 ? 'rgba(215,209,193,.1)' : 'rgba(0,0,0,.08)'); }));
  quads(MINI.bulbSheet, [() => { R(0, 0, 64, 64, lg(0, 0, 0, 64, [[0, '#d9d1b8'], [0.5, '#ded3a7'], [1, '#d8c890']])); C(32, 22, 9, 'rgba(214,208,192,.7)'); }, () => { R(0, 0, 64, 64, '#b89440'); for (let y = 0; y < 64; y += 5) R(0, y, 64, 1.5, '#7a5e20'); }, () => { R(0, 0, 64, 64, lg(0, 0, 0, 64, [[0, '#d7d1c1'], [0.4, '#ccc7b7'], [1, '#c8c8c4']])); R(0, 4, 64, 6, 'rgba(215,209,193,.9)'); }, () => { R(0, 0, 64, 64, '#bfb9ab'); R(0, 0, 64, 10, 'rgba(0,0,0,.1)'); }]);
  quads(MINI.wireSheet, [['#c8302a', '#7a1410'], ['#1a1a1a', '#555555'], ['#e0b82a', '#8a6a10'], ['#2a8a3a', '#144a1e']].map(([a, b]) => () => { R(0, 0, 64, 64, a); for (let x = -64; x < 128; x += 6) { g.strokeStyle = b; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 64, 64); g.stroke(); } R(0, 6, 64, 6, 'rgba(215,209,193,.25)'); }));
  quads(MINI.tools, [['#c4c8cc', '#8a8e92'], ['#3a3a3c', '#1c1c1e'], ['#9a6a38', '#6a4420'], ['#c0342a', '#7a1a14']].map(([a, b], i) => () => { R(0, 0, 64, 64, lg(0, 0, 64, 0, [[0, b], [0.4, a], [1, b]])); if (i === 2) for (let y = 3; y < 64; y += 6) { g.strokeStyle = b; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(20, y - 3, 44, y + 3, 64, y); g.stroke(); } else for (let y = 0; y < 64; y += 2) R(0, y, 64, 0.5, 'rgba(0,0,0,.1)'); }));
  quads(MINI.bike, [() => { R(0, 0, 64, 64, '#1d1d1c'); for (let x = 0; x < 64; x += 8) R(x, 0, 3, 64, '#303030'); grain(64, 64, 60, 'rgba(120,120,110,.3)'); }, () => { R(0, 0, 64, 64, lg(0, 0, 64, 0, [[0, '#8a8e92'], [0.4, '#d0caba'], [1, '#7a7e82']])); }, () => { R(0, 0, 64, 64, '#c0342a'); R(0, 10, 64, 6, 'rgba(215,209,193,.3)'); }, () => { R(0, 0, 64, 64, lg(0, 0, 64, 0, [[0, '#8a6a20'], [0.4, '#f0d070'], [1, '#8a6a20']])); }]);
  mini(MINI.banana, () => { R(0, 0, 128, 128, lg(0, 0, 0, 128, [[0, '#7a9a2a'], [0.12, '#d8c030'], [0.5, '#f0d440'], [0.9, '#d8b020'], [1, '#4a3a18']])); for (let k = 0; k < 60; k++) R(rnd() * 128, 16 + rnd() * 100, 2, 2, 'rgba(110,70,20,.5)'); R(0, 0, 128, 12, '#5a6a20'); R(0, 118, 128, 10, '#3a2a14'); R(52, 0, 6, 128, 'rgba(215,209,193,.18)'); });
  mini(MINI.milkCan, () => { R(0, 0, 128, 128, lg(0, 0, 128, 0, [[0, '#8a8e92'], [0.3, '#c7c1b2'], [0.5, '#d7d1c1'], [0.75, '#b8bcc0'], [1, '#7a7e82']])); R(0, 0, 128, 30, 'rgba(0,0,0,.12)'); for (const y of [34, 60, 100, 118]) R(0, y, 128, 2, 'rgba(0,0,0,.28)'); hin('दूध', 64, 82, 22, '#3a4a68'); R(0, 118, 128, 10, '#6a6e72'); });
  quads(MINI.glass, [() => { R(0, 0, 64, 64, lg(0, 0, 0, 64, [[0, '#dad1bb'], [0.18, '#d89a3a'], [1, '#a8601a']])); R(6, 6, 6, 52, 'rgba(215,209,193,.35)'); }, () => { R(0, 0, 64, 64, lg(0, 0, 0, 64, [[0, '#d0cabb'], [1, '#b5b0a2']])); R(6, 6, 6, 52, 'rgba(215,209,193,.7)'); }, () => { R(0, 0, 64, 64, lg(0, 0, 64, 0, [[0, '#1a1816'], [0.35, '#5a5650'], [0.6, '#2a2826'], [1, '#12100e']])); grain(64, 64, 80, 'rgba(215,209,193,.08)'); }, () => { R(0, 0, 64, 64, '#c7c1b2'); R(0, 0, 64, 8, '#2f6fa8'); }]);
  quads(MINI.wood, [() => { R(0, 0, 64, 64, '#a07a4a'); for (let y = 3; y < 64; y += 6) { g.strokeStyle = 'rgba(70,40,15,.35)'; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(20, y - 3, 44, y + 3, 64, y); g.stroke(); } }, () => { R(0, 0, 64, 64, '#c8a460'); for (let y = 0; y < 64; y += 5) for (let x = 0; x < 64; x += 5) R(x + ((y / 5) % 2 ? 2.5 : 0), y, 4, 4, (x + y) % 10 ? '#b8924a' : '#d8b878'); }, () => { R(0, 0, 64, 64, '#b0925a'); for (let x = -64; x < 128; x += 6) { g.strokeStyle = '#7a5e30'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 40, 64); g.stroke(); } }, () => { R(0, 0, 64, 64, '#c8b858'); for (let x = 0; x < 64; x += 16) R(x, 0, 2, 64, '#8a7a30'); }]);
  mini(MINI.mithaiBox, () => { R(0, 0, 128, 128, '#c8302a'); g.strokeStyle = '#f0c850'; g.lineWidth = 3; g.strokeRect(6, 6, 116, 84); hin('मिठाई', 64, 34, 24, '#e2d399'); text('MITHAI', 64, 62, 16, '#e2d399'); for (let k = 0; k < 4; k++) C(26 + k * 25, 80, 6, ['#e08a1c', '#f2c040', '#d8d0c1', '#a85a2a'][k]); R(0, 100, 128, 28, '#f0c850'); R(0, 108, 128, 3, '#b8281c'); });
  quads(MINI.plastic, [['#d03a30', '#ff8a7a'], ['#2f6fb8', '#8ac0ff'], ['#2f9a58', '#8affb8'], ['#e8b820', '#fff088']].map(([a, h]) => () => { R(0, 0, 64, 64, a); R(10, 0, 8, 64, h + '99'); for (let y = 10; y < 64; y += 14) R(0, y, 64, 2, 'rgba(0,0,0,.2)'); R(0, 56, 64, 8, 'rgba(0,0,0,.2)'); }));
  quads(MINI.notebook, [['#2f5fa8', '#d9d2b9'], ['#b8302a', '#d9d2b9'], ['#2f8a56', '#d9d2b9'], ['#e0a820', '#3a2a10']].map(([a, b]) => () => { R(0, 0, 64, 64, a); R(10, 12, 44, 26, b); text('NOTE', 32, 22, 9, '#222'); hin('कॉपी', 32, 32, 9, '#222'); R(4, 0, 2, 64, 'rgba(0,0,0,.3)'); R(10, 44, 44, 1, b); R(10, 50, 44, 1, b); }));
  quads(MINI.pens, [['#8a6a4a'], ['#2f5fa8'], ['#c8302a'], ['#1c1c1c']].map(([c], i) => () => { R(0, 0, 64, 64, c); R(0, 0, 64, 10, i ? 'rgba(215,209,193,.25)' : 'rgba(215,209,193,.1)'); R(0, 54, 64, 10, 'rgba(0,0,0,.25)'); grain(64, 64, 40, 'rgba(215,209,193,.12)'); }));
  mini(MINI.agarbatti, () => { R(0, 0, 128, 128, lg(0, 0, 0, 128, [[0, '#c8402a'], [1, '#7a1a14']])); R(10, 30, 108, 66, '#ddd0b4'); hin('अगरबत्ती', 64, 52, 19, '#7a1a14'); text('AGARBATTI', 64, 74, 13, '#7a1a14'); for (let k = 0; k < 5; k++) { R(28 + k * 18, 96, 2, 30, '#6a4a2a'); C(29 + k * 18, 96, 2.5, '#e0a82a'); } R(0, 0, 128, 14, '#e0a82a'); });
  quads(MINI.pooja, [['#e88a1a', '#f8c040'], ['#f0c020', '#fff080'], ['#6a4a2a', '#9a7a52'], ['#3a7a2a', '#8ac060']].map(([a, b], i) => () => { R(0, 0, 64, 64, a); if (i < 2) for (let y = 4; y < 64; y += 10) for (let x = 4; x < 64; x += 10) { C(x, y, 4, b); C(x, y, 1.6, a); } else for (let k = 0; k < 80; k++) R(rnd() * 64, rnd() * 64, 2.5, 1, 'rgba(0,0,0,.2)'); }));
  quads(MINI.bakery, [['#c88a3a', '#e8b868'], ['#a8662a', '#d89a58'], ['#e5c7ce', '#d85a8a'], ['#dad1ba', '#c8402f']].map(([a, b], i) => () => { R(0, 0, 64, 64, lg(0, 0, 0, 64, [[0, b], [1, a]])); for (let k = 0; k < 40; k++) R(rnd() * 64, rnd() * 64, 2, 1.4, 'rgba(120,70,20,.35)'); if (i === 2) for (let k = 0; k < 6; k++) C(8 + k * 10, 16, 3, b); if (i === 3) R(0, 10, 64, 6, a); }));
  quads(MINI.jewel, [['#e0b83a', '#e2d58e'], ['#b9b4a6', '#d7d1c1'], ['#7a1428', '#c0405a'], ['#1c1a2a', '#3a3a5a']].map(([a, b]) => () => { R(0, 0, 64, 64, lg(0, 0, 64, 64, [[0, a], [0.4, b], [1, a]])); for (let k = 0; k < 30; k++) R(rnd() * 64, rnd() * 64, 1.5, 1.5, 'rgba(215,209,193,.5)'); }));
  quads(MINI.watch, [() => { R(0, 0, 64, 64, '#2a2824'); C(32, 32, 28, '#ccc6b7'); for (let k = 0; k < 12; k++) { const a = k * Math.PI / 6; R(32 + Math.sin(a) * 23 - 1, 32 - Math.cos(a) * 23 - 1, 2.4, 2.4, '#222'); } R(31, 16, 2, 17, '#222'); R(32, 31, 13, 2, '#222'); }, () => R(0, 0, 64, 64, '#b0b4b8'), () => { R(0, 0, 64, 64, '#6a4424'); for (let y = 6; y < 64; y += 14) R(0, y, 64, 1.5, 'rgba(237,204,158,.4)'); }, () => R(0, 0, 64, 64, lg(0, 0, 64, 64, [[0, '#8a6a20'], [0.5, '#e8c860'], [1, '#8a6a20']]))]);
  quads(MINI.bag, [['#2f5f8a', '#e8d098'], ['#a8402a', '#e1d2a5'], ['#3a6a4a', '#e8d098'], ['#2a2826', '#c8a060']].map(([a, b]) => () => { R(0, 0, 64, 64, a); for (let y = 0; y < 64; y += 2) R(0, y, 64, 0.5, 'rgba(215,209,193,.07)'); R(8, 22, 48, 20, b); R(10, 24, 44, 16, a); C(32, 32, 5, b); R(0, 54, 64, 10, 'rgba(0,0,0,.25)'); }));
  mini(MINI.bindi, () => { R(0, 0, 128, 128, '#d9d1ba'); R(0, 0, 128, 22, '#c8302a'); text('BINDI', 64, 11, 15, '#fff'); for (let r = 0; r < 4; r++) for (let c = 0; c < 6; c++) C(14 + c * 20, 38 + r * 22, 6, ['#b8202a', '#2a2a8a', '#2a7a3a', '#7a1a6a', '#d8a020', '#1a1a1a'][(r + c) % 6]); });
  quads(MINI.specs, [['#1c1c1e'], ['#6a3a1a'], ['#b8302a'], ['#c8a040']].map(([c]) => () => { R(0, 0, 64, 64, c); R(0, 8, 64, 6, 'rgba(215,209,193,.3)'); }));
  mini(MINI.oilTin, () => { R(0, 0, 128, 128, '#e0b030'); R(0, 0, 128, 128, lg(0, 0, 128, 0, [[0, 'rgba(0,0,0,.15)'], [0.3, 'rgba(215,209,193,.15)'], [1, 'rgba(0,0,0,.2)']])); R(0, 0, 128, 16, '#b8302a'); R(0, 112, 128, 16, '#b8302a'); R(14, 28, 100, 70, '#dbd2b2'); hin('शुद्ध सरसों तेल', 64, 46, 15, '#7a1a10'); text('MUSTARD OIL', 64, 66, 13, '#7a1a10'); text('15 KG', 64, 84, 14, '#7a1a10'); });
  mini(MINI.matka, () => { R(0, 0, 128, 128, lg(0, 0, 0, 128, [[0, '#c87a4a'], [1, '#8a4222']])); for (let y = 24; y < 128; y += 22) R(0, y, 128, 2, 'rgba(0,0,0,.2)'); grain(128, 128, 120, 'rgba(236,203,166,.2)'); R(0, 0, 128, 18, '#9a4a28'); });
  quads(MINI.cart, [['#6a4a2a'], ['#1c1c1e'], ['#8a6a3a'], ['#8a6a3a']].map(([c]) => () => { R(0, 0, 64, 64, c); for (let y = 6; y < 64; y += 10) R(0, y, 64, 1.5, 'rgba(0,0,0,.3)'); }));
  quads(MINI.pump, [['#c0342a'], ['#1c1c1e'], ['#b8bcc0'], ['#8a6a3a']].map(([c]) => () => { R(0, 0, 64, 64, c); R(0, 8, 64, 6, 'rgba(215,209,193,.3)'); }));
  quads(MINI.lamp, [() => R(0, 0, 64, 64, lg(0, 0, 64, 0, [[0, '#8a6a20'], [0.4, '#f0d070'], [1, '#8a6a20']])), () => R(0, 0, 64, 64, '#c8ccd0'), () => R(0, 0, 64, 64, '#222222'), () => R(0, 0, 64, 64, '#888888')]);

  // ---- shelf pictures (256 x 128 each): the packed back rows behind the real 3D items. Generic, no lettering that reads as a brand.
  const shelfBase = () => { R(0, 0, 256, 128, lg(0, 0, 0, 128, [[0, '#d8d1bf'], [1, '#d8cbaa']])); };
  const plank = (y) => { R(0, y, 256, 5, '#b8905c'); R(0, y + 5, 256, 3, 'rgba(0,0,0,.3)'); };
  const rows = (n, fn) => { n = Math.min(n, 2); const h = 98 / n; for (let r = 0; r < n; r++) { let x = 3, k = 0; while (x < 250) { const w = fn(x, h * r, h, r, k++); x += w + 2; } plank(h * (r + 1) - 8); } };
  const PK = ['#d6382b', '#2e86c1', '#f2b01e', '#2e9e5b', '#dc6f93', '#e0782a', '#7b4fb0', '#2aa0a8'];
  pic(PIC.pack, () => { shelfBase(); rows(3, (x, y, h, r, k) => { const t = (k + r) % 3, w = 20 + (k * 7 % 3) * 5, c = PK[(k * 5 + r * 3) % 8], top = y + 8; if (t === 0) { R(x, top, w, h - 18, c); R(x + 2, top + 14, w - 4, 12, 'rgba(215,209,193,.88)'); shade(x, top, w, h - 18); } else if (t === 1) { R(x + 1, top + 4, w - 2, h - 22, 'rgba(197,192,177,.85)'); R(x + 2, top + 18, w - 4, 10, c); R(x, top, w, 6, '#c0392b'); } else { R(x, top + 10, w, h - 28, '#b9bcc0'); R(x, top + 6, w, 6, c); shade(x, top + 10, w, h - 28); } return w; }); });
  pic(PIC.shoes, () => { shelfBase(); rows(3, (x, y, h, r, k) => { const c = ['#2a2420', '#6a4424', '#1c2a4a', '#a8402a', '#d8d0b8'][(k + r) % 5], w = 38, b = y + h - 12; g.fillStyle = c; g.beginPath(); g.moveTo(x, b); g.lineTo(x, b - 16); g.quadraticCurveTo(x + 10, b - 20, x + 20, b - 14); g.lineTo(x + w - 4, b - 8); g.quadraticCurveTo(x + w, b - 6, x + w, b); g.closePath(); g.fill(); R(x, b, w, 4, '#bfbaac'); R(x + 14, b - 16, 8, 3, '#c7c1b3'); R(x + 18, b - 12, 8, 2, '#c7c1b3'); return w; }); });
  pic(PIC.cloth, () => { shelfBase(); rows(3, (x, y, h, r, k) => { const c = ['#b8423a', '#2c3f6e', '#6f7240', '#d4c8ac', '#c25a8a', '#e0a020'][(k * 2 + r) % 6]; if (k % 2) { R(x, y + h - 22, 32, 14, c); R(x, y + h - 22, 32, 3, '#e1d2a5'); R(x + 1, y + h - 34, 30, 12, ['#2c3f6e', '#b8423a', '#d4c8ac'][k % 3]); return 33; } R(x, y + 8, 18, h - 16, c); R(x, y + 8, 18, 4, 'rgba(215,209,193,.4)'); for (let q = 0; q < 4; q++) R(x + 2, y + 16 + q * 10, 14, 2, 'rgba(215,209,193,.3)'); return 19; }); });
  pic(PIC.steel, () => { shelfBase(); rows(3, (x, y, h, r, k) => { const m = [['#b9b4a6', '#8a8e92'], ['#d8b04a', '#8a6a20'], ['#c47a4a', '#7a3a1a']][(k + r) % 3], b = y + h - 10; g.fillStyle = m[0]; if (k % 3 === 0) { g.beginPath(); g.moveTo(x, b); g.lineTo(x + 4, b - 26); g.lineTo(x + 30, b - 26); g.lineTo(x + 34, b); g.fill(); R(x + 2, b - 30, 30, 4, m[1]); } else if (k % 3 === 1) { g.beginPath(); g.ellipse(x + 20, b - 4, 20, 5, 0, 0, 7); g.fill(); R(x + 6, b - 8, 28, 3, m[1]); } else { g.beginPath(); g.moveTo(x + 6, b); g.quadraticCurveTo(x - 2, b - 14, x + 8, b - 28); g.lineTo(x + 20, b - 28); g.quadraticCurveTo(x + 30, b - 14, x + 24, b); g.fill(); R(x + 10, b - 32, 8, 4, m[1]); } R(x + 8, b - 14, 6, 10, 'rgba(215,209,193,.4)'); return 36; }); });
  pic(PIC.medicine, () => { shelfBase(); rows(3, (x, y, h, r, k) => { const w = 18 + (k % 3) * 4; if (k % 4 === 3) { R(x + 2, y + 18, w - 4, h - 32, '#8a4a22'); R(x + 6, y + 10, w - 12, 8, '#c0bbad'); R(x + 2, y + 28, w - 4, 14, '#d8d1bd'); return w; } const c = ['#2f6fa8', '#3a8a4c', '#b8302a', '#8a5ab8'][(k + r) % 4]; R(x, y + 12, w, h - 26, '#cec8b9'); R(x, y + 30, w, 10, c); R(x + 2, y + 18, w - 4, 5, c + 'aa'); return w; }); });
  pic(PIC.electrical, () => { shelfBase(); rows(3, (x, y, h, r, k) => { const b = y + h - 10, t = (k + r) % 3; if (t === 0) { g.fillStyle = '#dad2b1'; g.beginPath(); g.arc(x + 10, b - 22, 9, 0, 7); g.fill(); R(x + 6, b - 14, 8, 8, '#b89440'); return 22; } if (t === 1) { for (const c of ['#c8302a', '#1c1c1c']) { g.strokeStyle = c; g.lineWidth = 5; g.beginPath(); g.ellipse(x + 16, b - 12 - (c === '#1c1c1c' ? 10 : 0), 14, 6, 0, 0, 7); g.stroke(); } return 34; } R(x, b - 26, 22, 22, '#c4beb0'); R(x + 6, b - 20, 4, 10, '#6a6a6a'); R(x + 13, b - 20, 4, 10, '#6a6a6a'); return 26; }); });
  pic(PIC.tools, () => { shelfBase(); rows(3, (x, y, h, r, k) => { const b = y + h - 10, t = (k + r) % 3; if (t === 0) { R(x + 8, b - 30, 5, 28, '#9a6a38'); R(x, b - 34, 22, 8, '#8a8e92'); return 24; } if (t === 1) { R(x + 6, b - 28, 5, 26, '#b8bcc0'); C(x + 8, b - 30, 7, '#b8bcc0'); C(x + 8, b - 30, 3, '#3a2e24'); return 18; } R(x, b - 22, 24, 20, '#c8b078'); R(x, b - 22, 24, 4, '#a89050'); R(x + 3, b - 14, 18, 8, '#dcd1b0'); return 26; }); });
  pic(PIC.toys, () => { shelfBase(); rows(3, (x, y, h, r, k) => { const b = y + h - 10, c = PK[(k * 3 + r) % 8], t = (k + r) % 3; if (t === 0) { C(x + 12, b - 12, 11, c); R(x + 4, b - 14, 16, 3, 'rgba(215,209,193,.5)'); return 25; } if (t === 1) { R(x, b - 14, 30, 8, c); R(x + 8, b - 22, 14, 8, PK[(k + 2) % 8]); C(x + 7, b - 4, 4, '#222'); C(x + 23, b - 4, 4, '#222'); return 32; } g.fillStyle = c; g.beginPath(); g.moveTo(x, b - 4); g.lineTo(x + 4, b - 26); g.lineTo(x + 26, b - 26); g.lineTo(x + 30, b - 4); g.fill(); R(x + 4, b - 26, 22, 4, PK[(k + 4) % 8]); return 32; }); });
  pic(PIC.stationery, () => { shelfBase(); rows(3, (x, y, h, r, k) => { const b = y + h - 10; if (k % 3 === 2) { for (let q = 0; q < 6; q++) R(x + q * 3, b - 36 + (q % 2) * 3, 3, 34 - (q % 2) * 3, PK[(k + q) % 8]); return 20; } const c = PK[(k * 3 + r) % 8]; R(x, b - 6, 28, 5, c); R(x + 1, b - 11, 26, 5, PK[(k + 3) % 8]); R(x, b - 16, 28, 5, '#d9d2b9'); R(x + 2, b - 16, 22, 2, '#c8302a'); return 30; }); });
  pic(PIC.cosmetics, () => { shelfBase(); rows(3, (x, y, h, r, k) => { const b = y + h - 10, c = ['#d86aa0', '#7a4aa8', '#c0bbad', '#c8402f', '#e8b84a', '#2aa0a8'][(k + r) % 6]; if (k % 2) { R(x + 4, b - 26, 14, 26, c); R(x + 8, b - 32, 6, 6, '#d8d0b8'); return 22; } R(x, b - 18, 22, 18, c); R(x + 4, b - 22, 14, 4, '#d8d0b8'); R(x + 3, b - 14, 16, 5, 'rgba(215,209,193,.7)'); return 24; }); });
  pic(PIC.bangles, () => { shelfBase(); rows(3, (x, y, h, r, k) => { const b = y + h - 10, c = ['#8a1428', '#1f5fa8', '#1f8a56', '#c8402f'][(k + r) % 4]; R(x, b - 26, 36, 26, c); g.strokeStyle = '#e0b84a'; g.lineWidth = 1.5; g.strokeRect(x + 2, b - 24, 32, 22); for (let q = 0; q < 4; q++) { g.strokeStyle = PK[(k + q) % 8]; g.lineWidth = 3; g.beginPath(); g.arc(x + 9 + q * 6, b - 13, 5, 0, 7); g.stroke(); } return 38; }); });
  pic(PIC.phones, () => { shelfBase(); rows(3, (x, y, h, r, k) => { const b = y + h - 10; if ((k + r) % 3 === 2) { R(x, b - 24, 24, 24, '#c3beaf'); R(x, b - 24, 24, 6, '#2a8a5a'); R(x + 8, b - 16, 8, 10, '#222'); return 26; } R(x, b - 36, 22, 36, '#1c2a44'); R(x + 5, b - 31, 12, 18, '#0c0f18'); R(x + 6, b - 30, 10, 8, '#6fa3b8'); for (let q = 0; q < 3; q++) R(x + 6 + q * 3.5, b - 20, 3, 3, '#c8ccd0'); R(x, b - 36, 22, 4, '#f2c21e'); return 24; }); });
}
