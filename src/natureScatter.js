/**
 * Sparse, realistic ground life (her plants answer, 4 Dec; rules in tmp/order/plants-rules.txt): flowers, weeds, grass tufts, pots.
 * Pure placement maths with NO imports (so tools/nature-placement-check.mjs runs the very same code in node); natureModels.js feeds it
 * the world and draws the result with its one-InstancedMesh-per-species engine (addNature). Nothing here adds a light or a shadow.
 *
 * Density order (her rule): ponds, trees, wells/pumps/tanks, compound walls and channel/field edges carry the most life; a few
 * houses (about 1 in 3, seeded hash) get a pot or two on the threshold; some house corners get patchy weeds, most walls stay bare;
 * road verges get a rare weed. Roads, lanes and paths are always empty: every spot must stand beyond the drawn road edge.
 */

const hash01 = (a, b = 0) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
function rngFor(...k) { let s = 0x9e3779b9; for (const v of k) s = (Math.imul(s ^ Math.floor(v * 1000), 0x85ebca6b) + 0x27d4eb2f) >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/** Share of houses that get a pot (cap asserted by the check: at most 0.7). */
export const POT_SHARE = 0.6; // her 4 Dec order (later than the 1-in-3 answer): she had not seen plants at enough houses, so about 60% now
/** Seeded choice, the same call natureModels used before (hash01(i, 71) < POT_SHARE), so the choice of houses does not change. */
export const housePotChosen = (i) => hash01(i, 71) < POT_SHARE;
/** True for a fraction of the pot houses that get a second pot beside the first. */
export const housePotSecond = (i) => hash01(i, 83) < 0.8; // 5 Dec: three times the plants, flowers and planters (was 0.4)
/** 5 Dec order: three times the plant, flower and planter quantity. Multiplies every clump size below. */
export const PLANT_MULT = 3;
/** Front-yard planters (ground pots beside the otla, beyond the door line): [{ lx, lz }] in the house frame, 0-3 per house. */
export function houseYardPotLocal(h, i) {
  if (hash01(i, 201) > 0.92) return [];
  const fz = h.fz ?? h.d / 2, dx1 = h.dx1 ?? 0.5, n = 1 + Math.floor(hash01(i, 203) * 3), out = [];
  for (let k = 0; k < n; k++) {
    const side = hash01(i, 205 + k) < 0.5 ? -1 : 1, lx = side * (Math.min(h.w / 2 - 0.3, Math.abs(dx1) + 1.1 + hash01(i, 210 + k) * 1.4)), lz = fz + 0.35 + hash01(i, 220 + k) * 0.9;
    if (Math.abs(lx - dx1) < 0.9) continue; // never in the door line
    out.push({ lx, lz });
  }
  return out;
}

/**
 * Pot sites for house `h` (index i): [{ lx, lz, second }] in the house's local frame (+z = front). The first pot stands on the otla (beside the
 * door, 0.4 m inside the front face), the second 0.6 m further along, same side. Door fields are optional (node plan has none: centre door).
 */
export function housePotLocal(h, i) {
  if (!housePotChosen(i)) return [];
  const fz = h.fz ?? h.d / 2, dx1 = h.dx1 ?? 0.5, maxLx = h.w / 2 - 0.4;
  const lx = Math.min(maxLx, dx1 + 0.45 + hash01(i, 5) * 0.4), lz = fz - 0.4; // on the otla (front strip 0.6-0.85 m deep, inside the footprint), beside the door
  const out = [{ lx, lz, second: false }];
  if (housePotSecond(i) && lx + 0.6 <= maxLx + 0.3) out.push({ lx: lx + 0.6, lz: lz + 0.05, second: true });
  return out;
}
/** Height of the otla platform the pots stand on (housesKit PL 0.45, earthen otla 0.32: a middle value, pots are 0.55-0.9 m tall). */
export const OTLA_Y = 0.4;
/** Height (m) of the small brick tulsi chabutra base the tulsi pot stands on. */
export const TULSI_BASE_H = 0.34;
export const POT_KEYS = ['pot_urn', 'pot_pothos', 'pot_one', 'pot_plain', 'pot_med', 'snail_vine'];

/** Species mixes: key, weight, scale range [lo, hi]. Models reused: wheat = grass tuft, jalapeno/cabbage/radish = low weed, zinnias = flowers. */
const SP = {
  grass: { key: 'wheat', s: [0.3, 0.62] }, weedA: { key: 'jalapeno', s: [0.45, 0.8] }, rosette: { key: 'cabbage', s: [1.2, 2.2] },
  rosetteB: { key: 'radish', s: [1.6, 2.8] }, zA: { key: 'zinnia_a', s: [0.4, 0.75] }, zB: { key: 'zinnia_b', s: [0.5, 0.95] }, zD: { key: 'zinnia_d', s: [0.45, 0.85] },
  reed: { key: 'cattail', s: [0.65, 1.15] }, vine: { key: 'snail_vine', s: [0.8, 1.4] },
  tomato: { key: 'tomato', s: [0.45, 0.8] }, banana: { key: 'banana', s: [0.28, 0.5] }, // 5 Dec variety: kitchen-garden tomato and a young courtyard banana
};
const MIX = {
  pond: [['reed', 3], ['grass', 3.5], ['weedA', 1.5], ['rosette', 1.5], ['zB', 0.7], ['zA', 0.5], ['vine', 0.5]],
  tree: [['grass', 4], ['weedA', 2], ['rosette', 2], ['rosetteB', 1], ['zD', 0.5]],
  well: [['grass', 3], ['rosette', 2], ['weedA', 2], ['zA', 1], ['zB', 1], ['vine', 1], ['tomato', 0.6], ['banana', 0.3]],
  wall: [['grass', 4], ['weedA', 2.5], ['rosette', 2], ['rosetteB', 1], ['zD', 0.4]],
  house: [['grass', 4], ['weedA', 2], ['rosette', 2], ['rosetteB', 1.5], ['zA', 0.4]],
  houseW: [['zA', 1.2], ['zB', 1], ['zD', 1], ['vine', 1.6], ['weedA', 1.4], ['rosette', 1.2], ['grass', 1.6], ['tomato', 1.3], ['banana', 0.4]], // wall-base garden: flowers and a creeper among the weeds
  field: [['grass', 5], ['weedA', 2], ['rosette', 1.5], ['zD', 0.5], ['reed', 0.5]],
  verge: [['grass', 5], ['weedA', 2], ['rosette', 1.5]],
};
function pickFrom(mix, r) { let t = 0; for (const m of mix) t += m[1]; let u = r() * t; for (const m of mix) { u -= m[1]; if (u <= 0) return m[0]; } return mix[0][0]; }

export function inRing(rg, x, z) {
  let c = false;
  for (let i = 0, j = rg.length - 1; i < rg.length; j = i++) {
    const [xi, zi] = rg[i], [xj, zj] = rg[j];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c;
  }
  return c;
}
const bboxOf = (rg) => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const [x, z] of rg) { if (x < a) a = x; if (x > c) c = x; if (z < b) b = z; if (z > d) d = z; } return [a, b, c, d]; };
const centreOf = (rg) => { let sx = 0, sz = 0; for (const [x, z] of rg) { sx += x; sz += z; } return [sx / rg.length, sz / rg.length]; };

/**
 * Builds the placement environment from the world modules (L = layout.js, M = mapRoads.js, V = vegetation.js or null, houses = [{x,z,ry,w,d,...}], walls = MAP_COMPOUND_WALLS).
 */
export function envFromWorld({ L, M, V, houses, walls, anchors = {} }) {
  const ground = L.getObjects('ground'), solids = L.getObjects('solids');
  const nm = (o) => (o.label.split('|')[1] || '').trim();
  const withRing = (list) => list.filter((o) => o.rings && o.rings[0]).map((o) => ({ o, rg: o.rings[0], bb: bboxOf(o.rings[0]) }));
  const G = withRing(ground);
  const water = G.filter((g) => /pond$|^Temple pond$|canal water|Water channel/.test(nm(g.o)) && !/bank|steps/.test(nm(g.o)));
  const noGo = G.filter((g) => /Water channel|pond$|^Temple pond|canal water|Rail|Level crossing|platform|Roundabout|parking|stand$|Cricket|Kabaddi|Kids|Goods yard|Potter|Dung cake|Haystacks|drying ground|Sugarcane|Tempo/i.test(nm(g.o)) && !/bank/i.test(nm(g.o)));
  const builds = withRing(solids);
  const canal = L.getCanal();
  const ponds = [];
  for (const id of ['pond', 'johad']) if (anchors[id]) ponds.push({ id, x: anchors[id].x, z: anchors[id].z, r0: id === 'pond' ? 16 : 9.5 });
  return {
    roadClear: (x, z) => M.drawnRoadClearance(x, z),
    roads: L.getRoads(),
    canalOk: (x) => !(Math.abs(x - canal.centre_x) < canal.width / 2 + canal.bank + 4),
    keepOut: V && V.inKeepOut ? V.inKeepOut : () => false,
    noGo, builds, houses, walls, ponds,
    waterRings: water.filter((g) => /pond$|^Temple pond$/.test(nm(g.o))).map((g) => g.rg),
    edgeRings: G.filter((g) => /Water channel|Green strip|canal bank|Mango baagh|Greenery/.test(nm(g.o))).map((g) => ({ rg: g.rg, label: nm(g.o) })),
    trees: L.getObjects('trees').filter((t) => t.r <= 5.2).map((t) => ({ x: t.cx, z: t.cz, r: t.r })),
    wells: L.getLayout().list.filter((p) => /well|pump|tank|tubewell|paani/i.test(p.id) && !/pond|temple/i.test(p.id)).map((p) => ({ id: p.id, x: p.x, z: p.z })),
  };
}

/** The single gate every scattered plant passes: beyond the drawn road edge (+0.3 m), off canal, keep-outs, water/drain/yard rings and every building. */
export function makeOk(env) {
  const hit = (list, x, z) => { for (const g of list) { const b = g.bb; if (x < b[0] || x > b[2] || z < b[1] || z > b[3]) continue; if (inRing(g.rg, x, z)) return true; } return false; };
  return (x, z, roadMin = 0.9) => {
    if (env.roadClear(x, z) < roadMin) return false;
    if (!env.canalOk(x) || env.keepOut(x, z)) return false;
    for (const p of env.ponds) if (Math.hypot(x - p.x, z - p.z) < p.r0 + 0.3) return false;
    if (hit(env.noGo, x, z) || hit(env.builds, x, z)) return false;
    for (const h of env.houses) {
      const dx = x - h.x, dz = z - h.z; if (dx * dx + dz * dz > 100) continue;
      const c = Math.cos(h.ry), s = Math.sin(h.ry), lx = dx * c - dz * s, lz = dx * s + dz * c;
      if (Math.abs(lx) < h.w / 2 + 0.25 && Math.abs(lz) < h.d / 2 + 0.25) return false;
    }
    return true;
  };
}

/** Plans every scattered plant. Returns { byKey: { model-key: [{x,z,yaw,scale}] }, stats }. Deterministic (seeded). */
export function planScatter(env) {
  const ok = makeOk(env), byKey = {}, stats = { source: {}, houseCornerHouses: 0 };
  const add = (src, mixName, x, z, r, n, spread, density = 1) => {
    let placed = 0;
    const mix = MIX[mixName], a = pickFrom(mix, r), b = r() < 0.5 ? pickFrom(mix, r) : a; // one or two species per clump
    for (let k = 0; k < n * PLANT_MULT; k++) {
      const ang = r() * 6.2832, d = Math.sqrt(r()) * spread, px = x + Math.cos(ang) * d, pz = z + Math.sin(ang) * d;
      if (!ok(px, pz)) continue;
      const sp = SP[r() < 0.7 ? a : b];
      (byKey[sp.key] || (byKey[sp.key] = [])).push({ x: px, z: pz, yaw: r() * 6.2832, scale: sp.s[0] + r() * (sp.s[1] - sp.s[0]) });
      placed++;
    }
    stats.source[src] = (stats.source[src] || 0) + placed;
  };
  const walkRing = (rg, step, outMin, outMax, fn) => { // along a ring's edge, pushed outward from its centre
    const [cx, cz] = centreOf(rg);
    for (let i = 0; i < rg.length; i++) {
      const [ax, az] = rg[i], [bx, bz] = rg[(i + 1) % rg.length], len = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.floor(len / step));
      for (let k = 0; k < n; k++) {
        const t = (k + 0.5) / n, x = ax + (bx - ax) * t, z = az + (bz - az) * t, ox = x - cx, oz = z - cz, ol = Math.hypot(ox, oz) || 1;
        fn(x, z, ox / ol, oz / ol, outMin, outMax, i * 1000 + k);
      }
    }
  };

  // ponds (most life): water-edge rings, then the two anchor ponds' banks
  env.waterRings.forEach((rg, wi) => {
    const r = rngFor(1, wi);
    walkRing(rg, 1.7, 0.5, 3.0, (x, z, nx, nz, lo, hi) => { if (r() < 0.6) { const d = lo + r() * (hi - lo); add('pond', 'pond', x + nx * d, z + nz * d, r, 1 + Math.floor(r() * 3), 1.3); } });
  });
  env.ponds.forEach((p, pi) => {
    const r = rngFor(2, pi), n = p.id === 'pond' ? 95 : 55;
    for (let k = 0; k < n; k++) { const a = r() * 6.2832, d = p.r0 + 0.4 + Math.pow(r(), 1.3) * 3.6; add('pond', 'pond', p.x + Math.cos(a) * d, p.z + Math.sin(a) * d, r, 1 + Math.floor(r() * 3), 1.2); }
  });
  // trees: patchy base weeds on about half the map trees
  env.trees.forEach((t, i) => {
    const r = rngFor(3, t.x, t.z);
    if (r() > 0.5) return;
    const clumps = 1 + (r() < 0.4 ? 1 : 0);
    for (let c = 0; c < clumps; c++) { const a = r() * 6.2832, d = 0.7 + r() * 1.5; add('tree', 'tree', t.x + Math.cos(a) * d, t.z + Math.sin(a) * d, r, 3 + Math.floor(r() * 3), 0.9); }
  });
  // wells, pumps, tanks
  env.wells.forEach((w, i) => {
    const r = rngFor(4, w.x, w.z), clumps = 2 + Math.floor(r() * 2);
    for (let c = 0; c < clumps; c++) { const a = r() * 6.2832, d = 0.9 + r() * 1.5; add('well', 'well', w.x + Math.cos(a) * d, w.z + Math.sin(a) * d, r, 3 + Math.floor(r() * 3), 0.8); }
  });
  // compound walls: patchy clumps along some runs, either side
  env.walls.forEach((wl, wi) => {
    const r = rngFor(5, wi);
    for (const line of wl.lines) for (let i = 0; i + 1 < line.length; i++) {
      const [ax, az] = line[i], [bx, bz] = line[i + 1], len = Math.hypot(bx - ax, bz - az); if (len < 1) continue;
      const ux = (bx - ax) / len, uz = (bz - az) / len;
      for (let t = r() * 2; t < len; t += 2.4) {
        if (r() > 0.2) continue;
        const side = r() < 0.5 ? -1 : 1, off = 0.5 + r() * 0.5;
        add('wall', 'wall', ax + 600 + ux * t - uz * off * side, az + uz * t + ux * off * side, r, 2 + Math.floor(r() * 3), 0.7);
      }
    }
  });
  // channel / field / grass-strip edges: patchy
  env.edgeRings.forEach((e, ei) => {
    const r = rngFor(6, ei), p = /Water channel/.test(e.label) ? 0.3 : 0.18;
    walkRing(e.rg, 3.2, 0.4, 1.5, (x, z, nx, nz, lo, hi) => { if (r() < p) { const d = lo + r() * (hi - lo); add('field', 'field', x + nx * d, z + nz * d, r, 2 + Math.floor(r() * 4), 1.1); } });
  });
  // houses: patchy corner / wall-base weeds on about a third of the houses, most walls stay bare
  env.houses.forEach((h, i) => {
    const r = rngFor(7, i);
    if (hash01(i, 17) > 0.66) return; // 4 Dec: about two houses in three get ground-grown corner / wall-base plants
    stats.houseCornerHouses++;
    const c = Math.cos(h.ry), s = Math.sin(h.ry), at = (lx, lz) => [h.x + lx * c + lz * s, h.z - lx * s + lz * c];
    const corners = [[-1, -1], [1, -1], [-1, 1], [1, 1]];
    const n = 1 + (r() < 0.5 ? 1 : 0);
    for (let q = 0; q < n; q++) {
      const [sx, sz] = corners[Math.floor(r() * 4)], [x, z] = at(sx * (h.w / 2 + 0.4), sz * (h.d / 2 + 0.4));
      add('house', 'house', x, z, r, 2 + Math.floor(r() * 3), 0.55);
    }
    // 4 Dec: plants grown from the ground along the side and back wall base (0.45 m off the wall, never at the door side of the front)
    if (r() < 0.6) {
      const sx = r() < 0.5 ? -1 : 1, runs = 1 + Math.floor(r() * 2);
      for (let q = 0; q < runs; q++) { const lz = (r() - 0.5) * (h.d - 0.6), [x, z] = at(sx * (h.w / 2 + 0.45), lz); add('house', 'houseW', x, z, r, 2 + Math.floor(r() * 3), 0.5); }
      if (r() < 0.5) { const lx = (r() - 0.5) * (h.w - 0.8), [x, z] = at(lx, -(h.d / 2 + 0.45)); add('house', 'houseW', x, z, r, 2 + Math.floor(r() * 2), 0.5); }
    }
  });
  // verges: a rare weed beyond the drawn edge of lanes, back lanes and tracks
  env.roads.forEach((rd, ri) => {
    if (rd.kind === 'highway' || rd.kind === 'path') return;
    const r = rngFor(8, ri);
    for (let i = 0; i + 1 < rd.pts.length; i++) {
      const [ax, az] = rd.pts[i], [bx, bz] = rd.pts[i + 1], len = Math.hypot(bx - ax, bz - az); if (len < 1) continue;
      const ux = (bx - ax) / len, uz = (bz - az) / len;
      for (let t = r() * 30; t < len; t += 28 + r() * 30) {
        const side = r() < 0.5 ? -1 : 1, off = rd.width / 2 + 1.3 + r() * 1.2;
        add('verge', 'verge', ax + ux * t - uz * off * side, az + uz * t + ux * off * side, r, 1 + Math.floor(r() * 2), 0.5);
      }
    }
  });

  // ---- her 4 Dec additions: marigold (genda), rose, tulsi. No marigold/rose/tulsi model exists in her downloads, so they reuse existing models
  // (zinnia_a = marigold, zinnia_b dark ruby = rose, pot_pothos on a brick base = tulsi); same keys, so ZERO extra draw calls from these species.
  const sp2 = { marigold: 0, rose: 0, tulsi: 0 }; stats.species = sp2; const tulsi = []; stats.tulsiSites = tulsi;
  const seen = []; const put = (name, key, x, z, r, sc) => { if (!ok(x, z) || seen.some((q) => (q[0] - x) ** 2 + (q[1] - z) ** 2 < 0.09)) return false; seen.push([x, z]); (byKey[key] || (byKey[key] = [])).push({ x, z, yaw: r() * 6.2832, scale: sc, sp: name }); sp2[name]++; return true; };
  const clump = (name, key, x, z, r, n, spread, lo, hi) => { for (let k = 0; k < n * PLANT_MULT; k++) { const a = r() * 6.2832, d = Math.sqrt(r()) * spread; put(name, key, x + Math.cos(a) * d, z + Math.sin(a) * d, r, lo + r() * (hi - lo)); } };
  env.houses.forEach((h, i) => {
    const r = rngFor(9, i), c = Math.cos(h.ry), s = Math.sin(h.ry), at = (lx, lz) => [h.x + lx * c + lz * s, h.z - lx * s + lz * c];
    const fz = h.fz ?? h.d / 2, dx1 = h.dx1 ?? 0.5;
    const pots = housePotLocal(h, i);
    if (pots.length && hash01(i, 91) < 0.9) { const side = pots[0].lx > 0 ? 1 : -1, [x, z] = at(pots[0].lx + side * (pots.length > 1 ? 1.3 : 0.8), fz + 0.45); clump('marigold', 'zinnia_a', x, z, r, 2 + Math.floor(r() * 2), 0.35, 0.5, 0.85); }
    else if (!pots.length && hash01(i, 92) < 0.25) { const [x, z] = at((r() < 0.5 ? -1 : 1) * (h.w / 2 + 0.5), h.d / 2 + 0.35); clump('marigold', 'zinnia_a', x, z, r, 3, 0.4, 0.5, 0.85); }
    if (hash01(i, 93) < 0.25) { const sx = r() < 0.5 ? -1 : 1, [x, z] = at(sx * (h.w / 2 + 0.55), -h.d / 2 - 0.5 + r() * (h.d + 1)); clump('rose', 'zinnia_b', x, z, r, 1 + Math.floor(r() * 2), 0.3, 0.55, 0.85); }
    if (hash01(i, 97) < 0.06) { // tulsi chabutra in the front courtyard, on the side away from the door
      const sx = -Math.sign(dx1 || 1) * Math.min(h.w / 2 - 0.5, 1.2);
      for (const [lx, lz] of [[sx, fz + 0.9], [sx, fz + 1.6], [-sx, fz + 0.9], [Math.sign(sx || 1) * (h.w / 2 + 1.1), fz - 1.2], [-Math.sign(sx || 1) * (h.w / 2 + 1.1), fz - 1.2]]) { const [x, z] = at(lx, lz); if (ok(x, z, 1.1) && tulsi.every((t) => Math.hypot(t.x - x, t.z - z) > 4)) { const yaw = r() * 6.2832, sc = 0.48 + r() * 0.14; tulsi.push({ x, z, yaw, scale: sc }); (byKey.pot_pothos || (byKey.pot_pothos = [])).push({ x, z, yaw, scale: sc, dy: TULSI_BASE_H, sp: 'tulsi' }); sp2.tulsi++; break; } }
    }
  });
  env.wells.forEach((w, i) => { const r = rngFor(10, w.x, w.z); if (r() < 0.6) { const a = r() * 6.2832; clump('marigold', 'zinnia_a', w.x + Math.cos(a) * 1.6, w.z + Math.sin(a) * 1.6, r, 3, 0.5, 0.5, 0.85); } if (r() < 0.12) { const a = r() * 6.2832; clump('rose', 'zinnia_b', w.x + Math.cos(a) * 2.2, w.z + Math.sin(a) * 2.2, r, 2, 0.4, 0.55, 0.85); } });
  env.walls.forEach((wl, wi) => {
    const r = rngFor(11, wi);
    for (const line of wl.lines) for (let i = 0; i + 1 < line.length; i++) {
      const [ax, az] = line[i], [bx, bz] = line[i + 1], len = Math.hypot(bx - ax, bz - az); if (len < 1) continue;
      const ux = (bx - ax) / len, uz = (bz - az) / len;
      for (let t = r() * 3; t < len; t += 3) { if (r() > 0.1) continue; const side = r() < 0.5 ? -1 : 1, off = 0.55 + r() * 0.4, rose = r() < 0.4; clump(rose ? 'rose' : 'marigold', rose ? 'zinnia_b' : 'zinnia_a', ax + 600 + ux * t - uz * off * side, az + uz * t + ux * off * side, r, 2, 0.4, 0.5, 0.85); }
    }
  });
  stats.counts = Object.fromEntries(Object.entries(byKey).map(([k, v]) => [k, v.length]));
  stats.total = Object.values(stats.counts).reduce((a, b) => a + b, 0);
  return { byKey, stats };
}
