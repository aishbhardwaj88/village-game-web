import * as THREE from 'three';
import { LAND_QUALITY } from './landQuality.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { BatchKit, orientedBoxes } from './landInstancing.js';
import { shopHouse, shop, kiosk, cart, shed, farBlock } from './shopsKit.js';
import { SignAtlas, boardGeometry, signNameFor, SHAPES, CW, layoutFor } from './shopsSigns.js';
import { kitMaterials } from './landMaterials.js';
import { labelKey, labelName, ringRect, matchPlace, hash01, makeRoadIndex } from './landLayout.js';
import { PALETTE, WALL_TINT_STRENGTH, schoolXZ, SCHOOL_CENTER, SCHOOL_ROOM, SCHOOL_ROOM_DOOR_X, SCHOOL_YAW } from '../village.js';
import { stockTradeOf, stallGoodsOf } from './shopsStock.js';
import { loadShopModels, shopModelsSettled, shopModelMaterial, realCount } from '../shopItems.js';
import { planHouseProps, planSchoolProps, buildPropMeshes } from '../shopModels.js'; // 3 Dec stage 1: door mats, straw mats, bags, clotheslines at the houses and school bags at the school // 3 Dec: real 3D shop models (public/assets/shop_models), optional
import { goodsMaterial } from '../shopGoods.js'; // shared goods atlas material (2 Dec)
import { buildWallMuralsGen } from './wallMurals.js'; // S7 WIRING (integrator, signage)
import { runSync, sliceGen } from './lateBuild.js';
import { planShopPeople, addPeople } from '../staticPeople.js'; // 3 Dec: shopkeepers, vendors and customers (baked bystander figures)
import { roadEmptyPush } from '../mapRoads.js';
import { mapSignAt } from './mapSigns.js';
import { SHOP_FRONTS, frontInBand } from './shopFronts.js'; // 8 Dec: the map boards stand clear in front of each shop's chajja / shutter box // 8 Dec (bug bash 31): a shop with a cream map board on posts gets no facade board of its own
import MAPDATA from '../layout/mapData.json' with { type: 'json' };
import { bodyOf, isStallType, nudgeApart } from './stallApart.js'; // 3 Dec: stalls keep a 1.2 m clear gap from each other
import SHOP_RECTS from '../layout/shopRects.json' with { type: 'json' }; // 25 Nov (her rule): every shop faces the road it fronts and stands 0 overlap off every band, made by tools/shop-rects-pack.mjs

/**
 * Places every new shop of the approved map (?layout=new): the ~44 two-storey shop-houses (new_sqx), the ~37 kiosks and
 * carts (new_kiosk, new_cart), the single shops and shop-like civic buildings (new_<Name>, 3.6 m blocks), and three open
 * sheds (bus shelter, cycle stand, jaggery unit). Fronts come from places[].front (the TRUE front), snapped onto the plot's
 * own edge so walls stay parallel to the drawn plot. Boards come from ONE atlas (src/kit/shopsSigns.js).
 *
 * Draw calls: one BatchedMesh per material (plaster, brick, concrete, wood, rust) for every body, near and far, + one merged
 * mesh for every board = 6. Near/far switch per shop at NEAR_M from the camera.
 */
const NEAR_M = LAND_QUALITY.shopNearM, MID_M = LAND_QUALITY.shopMidM; // full detail / no stock on the shelves / plain block
const WALLS = [PALETTE.cream, PALETTE.mustard, PALETTE.terracotta, PALETTE.teal, PALETTE.fadedBlue, PALETTE.schoolYellow, PALETTE.greyGreen, PALETTE.cream];
const paint = (hex) => new THREE.Color(1, 1, 1).lerp(new THREE.Color(hex), WALL_TINT_STRENGTH).getHex();

const NOT_SHOPS = new Set(['Hand pump', 'Well', 'Washing line', 'Dung cakes', 'Resting spot', 'Buffalo', 'Haystack', 'Old well', 'Transformer', 'Mobile tower', 'Water trough', 'Washing platform', 'Barber under a tree', 'Weekly market ground']);
const SHEDS = new Set(['Bus shelter', 'Cycle stand', 'Jaggery making unit', 'Milk carts']);

export function tradeOf(name) {
  const n = name.toLowerCase();
  if (!/repair|workshop|tractor|tent|puncture/.test(n) || /watch|electrical|cycle|puncture|tractor repair|blacksmith|carpenter|tent and wedding/.test(n)) { const st = stockTradeOf(name); if (st) return st; }
  if (/bank|library|clinic|hospital|cooperative|community hall|collection point/.test(n)) return 'office';
  if (/dhaba|tea stall|samosa|snacks|lassi|tea and/.test(n)) return 'dhaba';
  if (/repair|workshop|blacksmith|carpenter|tractor|tent/.test(n)) return 'workshop';
  if (/kirana|grocery|general store|ration|spices|dry fruits|pickles/.test(n)) return 'kirana';
  if (/sweet|mithai|namkeen|bakery|rewari/.test(n)) return 'sweets';
  if (/cloth|saree|readymade|tailor|uniform/.test(n)) return 'cloth';
  if (/seed|fertiliser|godown/.test(n)) return 'seeds';
  return 'general';
}

/** The final rect of one shop object: { cx, cz, w, d, ry, front } from src/layout/shopRects.json (same key layout.js uses), or null. */
const shopRectOf = (o) => SHOP_RECTS.rects[`${o.label}@${o.rings[0][0][0]},${o.rings[0][0][1]}`] || null;

export function buildShops(map, opts = {}) { return runSync(buildShopsGen(map, opts)); }
/** Same build, time-sliced (boot-CPU pass, 25 Nov): `ms` of work per turn, then back to the main thread. Identical output. */
export function buildShopsAsync(map, opts = {}, ms = 4) { return sliceGen(buildShopsGen(map, { ...opts, waitModels: true }), ms); }
// x/z bounding box [x0, z0, x1, z1] of a design's geometry (a { materialId: BufferGeometry } map)
function nearBounds(geo) {
  const b = [1e9, 1e9, -1e9, -1e9];
  for (const k in geo) { const g = geo[k]; g.computeBoundingBox(); const m = g.boundingBox; b[0] = Math.min(b[0], m.min.x); b[1] = Math.min(b[1], m.min.z); b[2] = Math.max(b[2], m.max.x); b[3] = Math.max(b[3], m.max.z); }
  return b;
}
// squeeze a far block's x/z into the near mesh's extent (only ever shrinks, never grows)
function clampFar(geo, nb) {
  const f = nearBounds(geo);
  const x0 = Math.max(f[0], nb[0]), x1 = Math.min(f[2], nb[2]), z0 = Math.max(f[1], nb[1]), z1 = Math.min(f[3], nb[3]);
  const ax = (x1 - x0) / (f[2] - f[0]), az = (z1 - z0) / (f[3] - f[1]);
  for (const k in geo) {
    const p = geo[k].attributes.position;
    for (let i = 0; i < p.count; i++) { p.setX(i, x0 + (p.getX(i) - f[0]) * ax); p.setZ(i, z0 + (p.getZ(i) - f[1]) * az); }
    p.needsUpdate = true; geo[k].computeBoundingBox(); geo[k].computeBoundingSphere();
  }
  return geo;
}

function* buildShopsGen(map, { camera = null, waitModels = false } = {}) {
  if (waitModels && typeof document !== 'undefined') { loadShopModels(); const t0 = performance.now(); (window.__loadMarks = window.__loadMarks || {}).shopsWaitStart = Math.round(t0); while (!shopModelsSettled() && performance.now() - t0 < 3000) yield 'wait'; window.__loadMarks.shopsWaitEnd = Math.round(performance.now()); } // 3 Dec: let the optional real-model files (if any) arrive first, never more than 3 s
  const places = map.places;
  const roads = makeRoadIndex(map.roads);
  const kit = new BatchKit('s7_shops');
  const atlas = new SignAtlas();
  const boards = [];
  const muralBoxes = [];
  const colliders = [];
  const lod = []; // { x, z, near, far }
  const report = { shopHouses: 0, shopkeeperHomes: 0, shops: 0, kiosks: 0, carts: 0, sheds: 0, skipped: [], onRoad: [], backToRoad: [], skewed: [] };
  const designSigns = new Map();
  const fronts = new WeakMap(); // design -> front-most z in the board band (shopFronts.js)
  const placedPeople = []; // 3 Dec: { q: spot, rr: report rect, rect, local, role } for the post-pass that keeps keepers out of a neighbour's plot

  const put = (type, key, build, rect, opts, i) => {
    // 25 Nov (her order: roads empty, move never delete): a kiosk, cart or shed whose body or board stands within 0.6 m of the drawn road edge (the chauraha ring
    // is included) slides the smallest distance (max 3 m) straight away from the road; its board and colliders ride with it.
    if (type === 'kiosk' || type === 'cart' || type === 'shed') {
      const c0 = Math.cos(rect.ry), s0 = Math.sin(rect.ry), hw = rect.width / 2, hd = rect.depth / 2 + 0.1;
      const probes = [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd], [0, hd]].map(([lx, lz]) => [lx * c0 + lz * s0, -lx * s0 + lz * c0]);
      const mv = roadEmptyPush(rect.x, rect.z, probes, 3, 0.6);
      if (mv && mv.moved > 0) rect = { ...rect, x: mv.x, z: mv.z };
    }
    // 3 Dec (her order: stalls merge into each other): a kiosk or cart slides at most 3.5 m (along the row, never onto a road) until it is 1.2 m clear of every stall already placed (0.2 m of a shop)
    if (type === 'kiosk' || type === 'cart') {
      const bd = bodyOf(type, rect.width, rect.depth), others = (report.rects || []).filter((o) => o.type !== 'shed').map((o) => ({ x: o.x, z: o.z, ry: o.ry, ...bodyOf(o.type, o.w, o.d), stall: isStallType(o.type) }));
      const c1 = Math.cos(rect.ry), s1 = Math.sin(rect.ry), hw1 = rect.width / 2, hd1 = rect.depth / 2 + 0.1;
      const probes1 = [[-hw1, -hd1], [hw1, -hd1], [hw1, hd1], [-hw1, hd1], [0, hd1]].map(([lx, lz]) => [lx * c1 + lz * s1, -lx * s1 + lz * c1]);
      const nd = nudgeApart({ x: rect.x, z: rect.z, ry: rect.ry, ...bd }, others, (x, z) => { const m2 = roadEmptyPush(x, z, probes1, 3, 0.6); return m2 && m2.moved > 0 ? { x: m2.x, z: m2.z } : null; });
      if (nd.moved > 0) { rect = { ...rect, x: nd.x, z: nd.z }; report.stallsNudged = (report.stallsNudged || 0) + 1; }
    }
    (report.rects ||= []).push({ name: opts.signName || key, type, x: rect.x, z: rect.z, ry: rect.ry, w: rect.width, d: rect.depth }); // the rect each design is placed on (tools/map-match-shops.mjs --game reads this)
    // 3 Dec (her note: shops and stalls were empty): the keeper behind the counter, the vendor behind the stall or cart, about 1 shop in 3 a customer
    { const pp = planShopPeople(type, rect, { trade: opts.trade, kind: opts.kind, seed: i + 1, shutterDown: opts.shutterDown, front: opts.front, ...(opts.pW ? { W: opts.pW, D: opts.pD } : {}) });
      if (pp.length) { const sp = addPeople('shops', pp), rr = report.rects[report.rects.length - 1]; sp.forEach((q, k) => placedPeople.push({ q, rr, rect, local: pp[k].local, role: pp[k].role })); } }
    const near = key, mid = key + '|lite';
    if (!kit.designs.has(near)) {
      const d = build(false);
      kit.design(near, () => d.geo); designSigns.set(near, d.sign);
      kit.design(mid, () => build(true).geo);
    }
    const H = opts.H || 3.6, storeys = type === 'shopHouse' ? 2 : 1;
    const big = type === 'shopHouse' || type === 'shop';
    // 25 Nov (road review): the far block is clamped to the REAL built extent of the near mesh (x/z bbox of its geometry), never the
    // nominal w x d, so no shop's far block is bigger than its near mesh (the 2-storey Spices far block stuck out 0.55 m over the road)
    const nb = nearBounds(kit.designs.get(near));
    const farKey = `far|${rect.width.toFixed(1)}|${rect.depth.toFixed(1)}|${H}|${storeys}|${nb.map((v) => v.toFixed(2)).join('|')}`;
    if (big) kit.design(farKey, () => clampFar(farBlock({ W: rect.width, D: rect.depth, H, storeys }).geo, nb));
    // 25 Nov wall variety: each shop gets its own wall tint (+-6% brightness on top of the palette pick) and one of 4 approved plaster
    // surfaces (plaster, plaster_j, plaster_m, plaster_p: same library names the houses use), both fixed by the shop's own id
    const jit = 0.94 + hash01(i, 15) * 0.12;
    const colors = { plaster: new THREE.Color(paint(WALLS[Math.floor(hash01(i, 3) * WALLS.length)])).multiplyScalar(jit).getHex() };
    const pvu = hash01(i, 16), pv = pvu < 0.34 ? null : pvu < 0.56 ? 'plaster_j' : pvu < 0.78 ? 'plaster_m' : 'plaster_p';
    const remap = pv ? { plaster: pv } : null;
    { const geoN = kit.designs.get(near); if (!fronts.has(geoN)) fronts.set(geoN, frontInBand(geoN)); const f = fronts.get(geoN); if (f.z > -1e8) SHOP_FRONTS.list.push({ x: rect.x, z: rect.z, ry: rect.ry, front: f.z, back: f.zb, x0: f.x0, x1: f.x1, top: f.yt, name: opts.signName || key }); }
    const nearId = kit.add(near, { x: rect.x, z: rect.z, ry: rect.ry, colors, remap });
    const midId = kit.add(mid, { x: rect.x, z: rect.z, ry: rect.ry, colors, visible: false, remap });
    const farId = big ? kit.add(farKey, { x: rect.x, z: rect.z, ry: rect.ry, colors, visible: false, remap }) : -1;
    lod.push({ x: rect.x, z: rect.z, ids: [nearId, midId, farId], tier: 0, gs: true });
    // signboard: a real shape (own row height, see shopsSigns.js SHAPES), not one box repainted 14 ways (her 22 Nov
    // note: "some boards are thin, some thick, some have more height, some less, text left, right or centred").
    const s = designSigns.get(near);
    // 8 Dec (bug bash 31, her call): where the approved map stands a cream board on two posts for this shop (src/kit/mapSigns.js), that board is
    // the shop's sign; no second facade board is emitted here (it showed as an old red-brown / navy board above the cream one).
    const sw = s && opts.signName ? new THREE.Vector3(s.x, s.y, s.z).applyMatrix4(new THREE.Matrix4().makeRotationY(rect.ry).setPosition(rect.x, 0, rect.z)) : null;
    const byMap = sw ? mapSignAt(MAPDATA, sw.x, sw.z, Math.sin(rect.ry), Math.cos(rect.ry), opts.signName) : null;
    if (byMap) (report.boardsByMapSign ||= []).push(`${opts.signName} -> ${byMap.o.id}`);
    if (s && opts.signName && !byMap) {
      const schemeIdx = Math.floor(hash01(i, 9) * 14); // 14 paint schemes
      let shapeIdx = Math.floor(hash01(i, 10) * SHAPES.length);
      let cell = null;
      // 3 Dec: a narrow facade (kiosk, cart) with a thin fascia shape gave a 1.6 x 0.29 m board, unreadable from the lane; give it a squarer shape first (falls back to the first pick if that shelf is full)
      if (s.w < 2.2 && shapeIdx < 2) { cell = atlas.cell(opts.signName, schemeIdx, 2, layoutFor(i)); if (cell) shapeIdx = 2; }
      if (!cell) cell = atlas.cell(opts.signName, schemeIdx, shapeIdx, layoutFor(i));
      if (cell) {
        const aspect = CW / SHAPES[shapeIdx].ch;
        let h = Math.min(s.h * 1.7, Math.max(s.h * 0.55, s.w / aspect));
        let w = h * aspect;
        if (w > s.w) { w = s.w; h = w / aspect; } // never wider than the facade's own budget
        const depth = 0.03 + hash01(i, 12) * 0.045; // thin painted tin to a thicker wood plank
        const m = new THREE.Matrix4().makeRotationY(rect.ry).setPosition(rect.x, 0, rect.z).multiply(new THREE.Matrix4().makeTranslation(s.x, s.y + h / 2, s.z));
        boards.push(boardGeometry(atlas, cell, w, h, m, depth));
      }
    }
    // checks: nothing on a road, front faces a road
    const c = Math.cos(rect.ry), sn = Math.sin(rect.ry);
    const toW = (lx, lz) => [rect.x + lx * c + lz * sn, rect.z - lx * sn + lz * c];
    let worst = 99;
    for (const [lx, lz] of [[-rect.width / 2, -rect.depth / 2], [rect.width / 2, -rect.depth / 2], [rect.width / 2, rect.depth / 2], [-rect.width / 2, rect.depth / 2], [0, 0]]) worst = Math.min(worst, roads.clearance(...toW(lx, lz)));
    if (worst < -0.05) report.onRoad.push(`${opts.signName || key} at ${rect.x.toFixed(1)},${rect.z.toFixed(1)} (${worst.toFixed(2)} m into a road)`);
    const front = roads.clearance(...toW(0, rect.depth / 2 + 3)), back = roads.clearance(...toW(0, -rect.depth / 2 - 3));
    if (front > back + 0.5 && front > 4) report.backToRoad.push(`${opts.signName || key} at ${rect.x.toFixed(1)},${rect.z.toFixed(1)} (front ${front.toFixed(1)} m from a road, back ${back.toFixed(1)} m)`);
    if (rect.skewDeg > 3) report.skewed.push(`${opts.signName || key} plot edge is ${rect.skewDeg.toFixed(1)} deg off its front`);
    colliders.push(...orientedBoxes(rect.x, rect.z, rect.ry, opts.colW ?? rect.width, opts.colD ?? rect.depth));
    // posters only on real walls (24 Nov): shop-houses and single shops, never kiosks, carts or sheds, and never on the open otla in front
    if (type === 'shopHouse' || type === 'shop') muralBoxes.push({ x: rect.x, z: rect.z, ry: rect.ry, w: rect.width, d: rect.depth, seed: i, kind: 'shop', name: opts.signName || key, zFront: rect.depth / 2 - Math.min(type === 'shopHouse' ? 1.1 : 1.0, rect.depth * (type === 'shopHouse' ? 0.16 : 0.18)) - 0.12 });
  };

  let i = 0;
  for (const o of map.objects) {
    yield; // slice point: one map object per step
    if (o.kind !== 'solids' || !o.rings?.[0] || o.rings[0].length !== 4) continue;
    const key = labelKey(o), name = labelName(o);
    if (!key.startsWith('new_')) continue;
    if (key === 'new_sqh') {
      // S7 fixes: the shopkeeper's home and godown (7 x 4.4 m, two storeys): no named place, so it stands on the layout's
      // corrected footprint (o.rect, front towards its gali). Godown shutter down below with the family's door beside it,
      // home above. No board (a godown carries none; question for her in docs/s7/fixes.md).
      const r = shopRectOf(o) || o.rect;
      let rect = r ? { x: r.cx, z: r.cz, width: r.w, depth: r.d, front: r.front, ry: r.ry, skewDeg: 0 } : null;
      if (!rect) { // raw export (preview pages): the drawn plot, fronted on whichever side is nearest a road or gali
        let best = null;
        for (const f of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
          const rr = ringRect(o.rings[0], f);
          const cl = roads.clearance(rr.x + rr.front[0] * (rr.depth / 2 + 3), rr.z + rr.front[1] * (rr.depth / 2 + 3));
          if (!best || cl < best.cl) best = { cl, rr };
        }
        rect = best.rr;
      }
      const W = Math.round(rect.width * 10) / 10, D = Math.round(rect.depth * 10) / 10, H = o.y1 || 6.5;
      const k = 9001; // own seed: leaves every other shop's colour and variant exactly as before
      const balcony = hash01(k, 2) < 0.55 ? 'rail' : 'parapet';
      put('shopHouse', `sqh|${W}|${D}|${H}|${balcony}`, (lite) => shopHouse({ W, D, H, shutterDown: true, balcony, trade: 'seeds', seed: 17, lite, homeDoor: true }), rect, { H, signName: null }, k);
      report.shopkeeperHomes++;
      continue;
    }
    const isSqx = key === 'new_sqx', isKiosk = key === 'new_kiosk' || key === 'new_cart';
    const isSingle = /^new_[A-Z]/.test(key) && !NOT_SHOPS.has(name);
    if (!isSqx && !isKiosk && !isSingle) continue;
    const c0 = { x: o.rings[0].reduce((a, p) => a + p[0], 0) / 4, z: o.rings[0].reduce((a, p) => a + p[1], 0) / 4 };
    let place = matchPlace(places, isSqx ? name.replace(/ \(2-storey\)$/, '') : name, c0.x, c0.z);
    if (!place && (isSqx || isKiosk)) {
      // 26 Nov: 19 shops, kiosks and carts have their drawn plot more than 6 m from their own place marker (the marker was moved, the
      // plot was not; some markers now sit on top of another shop). The drawn plot is the footprint, so it stands where it is drawn and
      // its front is the plot edge that faces the nearest road (the same way the shopkeeper's homes find theirs), never moved.
      const rg = o.rings[0], ee = [[rg[1][0] - rg[0][0], rg[1][1] - rg[0][1]], [rg[2][0] - rg[1][0], rg[2][1] - rg[1][1]]];
      let best = null;
      for (const e of ee) {
        const L = Math.hypot(e[0], e[1]) || 1;
        for (const sg of [1, -1]) {
          const f = [sg * e[0] / L, sg * e[1] / L], rr = ringRect(rg, f);
          const cl = roads.clearance(c0.x + f[0] * (rr.depth / 2 + 3), c0.z + f[1] * (rr.depth / 2 + 3));
          if (!best || cl < best.cl) best = { cl, f };
        }
      }
      place = { name, x: c0.x, z: c0.z, front: best.f, fallback: true };
      report.matchedByRing = (report.matchedByRing || 0) + 1;
      (report.matchedByRingList ||= []).push(o.label);
    }
    if (!place) { report.skipped.push(`${o.label}: no place with a front`); continue; }
    // The layout agent's corrected footprint (squared to its road, off roads and galis) wins over the drawn ring (S7 WIRING, 21 Nov).
    const sr = shopRectOf(o) || o.rect; // the road-facing, off-the-bands rect (shopRects.json) wins over the drawn ring
    const rect = sr ? { x: sr.cx, z: sr.cz, width: sr.w, depth: sr.d, front: sr.front, ry: sr.ry, skewDeg: 0 } : ringRect(o.rings[0], place.front);
    const W = Math.round(rect.width * 10) / 10, D = Math.round(rect.depth * 10) / 10, v = i % 3;
    i++;
    if (isSqx) {
      const shutterDown = hash01(i, 1) < 0.05, balcony = hash01(i, 2) < 0.55 ? 'rail' : 'parapet', trade = tradeOf(name);
      const H = o.y1 || 7;
      put('shopHouse', `sqx|${W}|${D}|${H}|${shutterDown ? 1 : 0}|${balcony}|${trade}|${v}`, (lite) => shopHouse({ W, D, H, shutterDown, balcony, trade, seed: v * 7 + 3, lite }), rect, { H, signName: name, trade, shutterDown }, i);
      report.shopHouses++;
    } else if (isKiosk) {
      const isCart = /cart$/i.test(name) || key === 'new_cart';
      if (isCart) {
        const food = /dosa|momos|tikki|corn|bhutta|chai|golgappa|chana/i.test(name);
        // a cart stands with its long side to the road: its own size, not the whole marker
        const gd = stallGoodsOf(name);
        put('cart', `cart|${food ? 1 : 0}|${v}|${gd}`, (lite) => cart({ W: 2.4, D: 1.6, seed: v + 1, food, lite, goods: gd }), { ...rect, width: Math.max(rect.width, 2.2), depth: Math.max(rect.depth, 1.4) }, { signName: name, colW: 2.3, colD: 1.4, pW: 2.4, pD: 1.6 }, i);
        report.carts++;
      } else {
        const kind = hash01(i, 4) < 0.5 ? 'gumti' : 'stall';
        const gd = stallGoodsOf(name);
        put('kiosk', `kiosk|${kind}|${Math.min(W, 3.2)}|${Math.min(D, 3.2)}|${v}|${gd}`, (lite) => kiosk({ W: Math.min(W, 3.2), D: Math.min(D, 3.2), kind, seed: v + 2, lite, goods: gd }), rect, { signName: name, kind, colW: Math.min(W - 0.2, 2.8), colD: Math.min(D - 0.3, 2.0) }, i);
        report.kiosks++;
      }
    } else if (SHEDS.has(name)) {
      if (name === 'Milk carts') {
        const gd = stallGoodsOf(name);
        put('cart', `cart|0|${v}|${gd}`, (lite) => cart({ W: 2.4, D: 1.6, seed: v + 1, lite, goods: gd }), rect, { signName: name, colW: 2.3, colD: 1.4, pW: 2.4, pD: 1.6 }, i);
        report.carts++;
      } else {
        put('shed', `shed|${W}|${D}|${name === 'Jaggery making unit' ? 1 : 0}`, (lite) => shed({ W, D, H: 3.0, brickBack: name === 'Jaggery making unit', lite }), rect, { signName: name === 'Cycle stand' ? null : name, H: 3 }, i);
        report.sheds++;
      }
    } else if (name === 'Newspaper stand' || name === 'Sugarcane juice cart' || /cart$/.test(name)) {
      const gd = stallGoodsOf(name);
      put('cart', `cart|0|${v}|${gd}`, (lite) => cart({ W: 2.4, D: 1.6, seed: v + 5, lite, goods: gd }), rect, { signName: name, colW: 2.3, colD: 1.4, pW: 2.4, pD: 1.6 }, i);
      report.carts++;
    } else {
      const trade = tradeOf(name);
      const front = trade === 'office' ? 'office' : (trade === 'dhaba' || trade === 'dhaba2') ? 'open' : 'shutter';
      const shutterDown = front === 'shutter' && (/godown/i.test(name) || hash01(i, 5) < 0.04);
      const H = o.y1 || 3.6;
      put('shop', `shop|${W}|${D}|${H}|${front}|${shutterDown ? 1 : 0}|${trade}|${v}`, (lite) => shop({ W, D, H, front, shutterDown, trade, seed: v * 5 + 1, lite }), rect, { H, signName: name, trade, front, shutterDown }, i);
      report.shops++;
    }
  }

  // 3 Dec: a keeper or vendor whose spot falls inside ANOTHER shop's plot (carts packed side by side) slides along its own shop's frame to the first clear spot
  for (const pe of placedPeople) {
    const inOther = (x, z) => report.rects.some((o) => { if (o === pe.rr || o.type === 'shed') return false; const c = Math.cos(o.ry), sn = Math.sin(o.ry), dx = x - o.x, dz = z - o.z; return Math.abs(dx * c - dz * sn) < o.w / 2 + 0.2 && Math.abs(dx * sn + dz * c) < o.d / 2 + 0.2; });
    if (!inOther(pe.q.x, pe.q.z)) continue;
    const c = Math.cos(pe.rect.ry), sn = Math.sin(pe.rect.ry);
    for (const [dx, dz] of [[1.25, 0.1], [-1.25, 0.1], [1.25, -0.4], [-1.25, -0.4], [0, 0.55], [0.8, 0.55], [-0.8, 0.55], [0, -0.55]]) {
      const lx = pe.local.lx + dx, lz = pe.local.lz + dz, x = pe.rect.x + lx * c + lz * sn, z = pe.rect.z - lx * sn + lz * c;
      if (!inOther(x, z) && roads.clearance(x, z) > 0.15) { pe.q.x = x; pe.q.z = z; pe.local = { ...pe.local, lx, lz }; pe.moved = true; break; }
    }
  }
  for (const rr of report.rects) rr.people = [];
  for (const pe of placedPeople) pe.rr.people.push({ x: pe.q.x, z: pe.q.z, y: pe.q.y, role: pe.role, lx: pe.local.lx, lz: pe.local.lz });
  report.people = placedPeople.length;

  yield;
  const group = new THREE.Group();
  group.name = 's7_shops';
  const mats = kitMaterials(['plaster', 'plaster_j', 'plaster_m', 'plaster_p', 'brick', 'brick_b', 'concrete', 'concrete_f', 'wood', 'rust', 'metal_shop', 'plaster_e', 'concrete_tiles_02']);
  mats.goods = typeof document !== 'undefined' ? goodsMaterial() : new THREE.MeshStandardMaterial({ roughness: 0.5 }); // 2 Dec: the shared goods atlas = ONE extra batched mesh (+1 draw call) for every shop's real-shaped stock
  mats.goods3d = shopModelMaterial() || mats.goods; // only used when a model file replaced a kind: ONE more batched mesh for every shop together
  const bodies = kit.finalize(mats, { castShadow: true }); // 5 Dec (Q6): shop bodies had NO real shadow (finalize default false); the stock atlases stay out of the shadow pass
  bodies.traverse((o) => { if (o.isBatchedMesh && /goods/.test(o.name)) o.castShadow = false; }); // 9 Dec: small stock never casts a shadow
  group.add(bodies);

  yield;
  atlas.ready();
  yield;
  let signs = null;
  if (boards.length) {
    signs = new THREE.Mesh(mergeGeometries(boards), atlas.material);
    signs.name = 's7_shop_signs';
    signs.userData.noAutoCollider = true;
    signs.receiveShadow = true;
    group.add(signs);
  }
  // S7 WIRING (integrator, signage): bare back/side walls get a painted mural/slogan poster, one per shop at most.
  yield;
  const { mesh: muralMesh, stats: muralStats } = yield* buildWallMuralsGen(muralBoxes, { roads }); // S7 WIRING (integrator, wallposters): road-facing boost
  if (muralMesh) group.add(muralMesh);
  report.murals = muralStats;
  // colliders ride on the concrete batch (a mesh, so the collider walk reads them); it never derives its own
  const holder = kit.batches.get('concrete')?.bm || bodies.children[0];
  if (holder) holder.userData.colliderBoxes = colliders;

  // distance LOD: near design within NEAR_M of the camera, the block beyond (checked when the camera moves 6 m)
  let lx = 1e9, lz = 1e9;
  const update = (cam) => {
    if (!cam) return;
    const p = cam.position;
    if (Math.abs(p.x - lx) + Math.abs(p.z - lz) < 6) return;
    lx = p.x; lz = p.z;
    for (const e of lod) {
      const d2 = (e.x - p.x) ** 2 + (e.z - p.z) ** 2;
      let tier = d2 < NEAR_M * NEAR_M ? 0 : d2 < MID_M * MID_M || e.ids[2] < 0 ? 1 : 2;
      if (tier === e.tier) continue;
      e.tier = tier;
      e.ids.forEach((id, k) => { if (id >= 0) kit.setVisible(id, k === tier); });
      e.gs = tier === 0; // setVisible switched every part of the near design on (stock included) or everything off: the goods pass below re-decides
    }
  };
  // 9 Dec (play lighter, no visible change): shop stock (~320k tris, seen through open fronts) is drawn only within GOODS_ON_M of a shop and dropped past GOODS_OFF_M
  // (hysteresis, so it never flickers). Per shop, not per big cell: each shop's goods ids sit in the shared goods batch, so draw calls stay the same. Checked at most
  // every 0.25 s and only once the camera moved 1.5 m, on squared distance to the shop centre.
  const GOODS_ON_M = 30, GOODS_OFF_M = 34, GOODS_PARTS = ['goods', 'goods3d'];
  let gt = 0, gx = 1e9, gz = 1e9;
  const goodsUpdate = (cam) => {
    if (!cam) return;
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (gt && now - gt < 250) return;
    const p = cam.position;
    if (Math.abs(p.x - gx) + Math.abs(p.z - gz) < 1.5 && gt) return;
    gt = now; gx = p.x; gz = p.z;
    for (const e of lod) {
      const d2 = (e.x - p.x) ** 2 + (e.z - p.z) ** 2;
      const want = e.tier === 0 && d2 < (e.gs ? GOODS_OFF_M : GOODS_ON_M) ** 2;
      if (want === e.gs) continue;
      e.gs = want;
      if (e.tier === 0) kit.setPartVisible(e.ids[0], GOODS_PARTS, want);
    }
  };
  // 3 Dec stage 1: the village-side model props (src/shopModels.js) are planned once the houses exist (NEW_HOUSES fills a little after the shops) and the model files have arrived,
  // then merged into a few chunk meshes on the shared model atlas and added to this group outside the render pass. Costs nothing until then, nothing at all without model files.
  let ps = 0, NH = null, pg = null;
  const propsTick = (cam) => {
    if (typeof document === 'undefined') return;
    if (pg) pg.userData.update(cam);
    if (ps === 0) { ps = 1; import('./houses.js').then((h) => { NH = h.NEW_HOUSES; ps = 2; }).catch(() => { ps = 9; }); }
    else if (ps === 2 && NH.length && shopModelsSettled() && shopModelMaterial()) {
      ps = 3;
      setTimeout(() => {
        try {
          const sites = [...planHouseProps(NH, roads, report.rects || []), ...planSchoolProps(schoolXZ, SCHOOL_CENTER, SCHOOL_ROOM, SCHOOL_ROOM_DOOR_X, SCHOOL_YAW)];
          pg = buildPropMeshes(sites); group.add(pg); group.userData.propsReport = pg.userData.report; lx = 1e9;
        } catch (e) { console.warn('[shopModels] props skipped', e?.message || e); }
        ps = 4;
      }, 0);
    }
  };
  for (const b of kit.batches.values()) {
    const orig = b.bm.onBeforeRender.bind(b.bm);
    b.bm.onBeforeRender = (renderer, scene, cam, geo, mat, grp) => { update(cam); goodsUpdate(cam); propsTick(cam); orig(renderer, scene, cam, geo, mat, grp); };
  }
  if (camera) { update(camera); goodsUpdate(camera); }

  SHOP_FRONTS.ready = true;
  group.userData.atlas = atlas;
  report.boards = boards.length;
  report.signCells = atlas.bins.reduce((n, bin) => n + bin.length, 0);
  report.kit = kit.stats();
  group.userData.report = report;
  group.userData.update = update;
  return group;
}
