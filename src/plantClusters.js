/**
 * Rule-based plant clusters beside buildings (art director's order, 5 Dec: "plants always just next to the building, away from roads,
 * and more flowers"). Pure maths, NO imports, so tools/plant-placement-check.mjs runs this very code in node.
 *
 * Nothing here is a hard-coded coordinate. Every cluster is derived at runtime from the building footprints (house plan rows, map solids
 * that are real buildings) and the compound-wall lines, so when the map is rearranged the plants move with their buildings:
 *   - sites walk the wall perimeter, 0.12-0.22 m off the wall (Q12, 5 Dec: within 1 ft; first row at the wall), along the sides and corners;
 *   - the front door strip of a house (and the middle of every long civic face, where a door usually is) is never planted;
 *   - every plant passes env's `ok(x, z, ROAD_MIN)`: 2.5 m beyond the drawn road/lane edge, outside every building, wall ring, water and keep-out;
 *   - every plant keeps 0.8 m from the slim props listed in env.avoid and 0.3 m from the other plants.
 * Cluster kinds (weights below): flower bed, planter (pot + flowers, optional tulsi pot), shrub row, banana clump, creeper bed.
 */
import { CROP_KEYS, onPaved } from './cropGuard.js';
export const ROAD_MIN = 2.5; // m beyond the drawn road / lane edge: nothing the village plants stands closer
const FAITH = /temple|mandir|masjid|mosque|gurudwara|gurdwara|church|mazar|dargah|shrine/i;
export const WALL_MIN = 0.06, WALL_MAX = 1.3, WALL_NEAR = 0.06; // m off a wall face for the first row (9 Dec: every plant now stands 0.04-0.15 m off the wall, see PLANT_WALL_*)
/** 9 Dec order (art director, BUG_BASH 40/41): NO plant of any kind more than 0.5 ft (0.15 m) from a wall or building face. A plant centre stands 0.04-0.15 m from the wall SURFACE
 *  (building ring = outer face; a yard wall is its centre line minus WALL_HALF, the 0.15 m half thickness of its collider box in mapCompoundWalls.js). Not wall-vouched = dropped, never moved. */
export const PLANT_WALL_MIN = 0.06 /* order says 0.04; 2 cm margin so the 0.05 'inside a building' check never trips */, PLANT_WALL_MAX = 0.15, WALL_HALF = 0.15;

// Species table: key = NATURE model key (src/natureModels.js), s = scale range, cols = [name, [r, g, b] multiplier] per-instance colour choices
// (multiplied onto the model's own texture, see realPlants.js). Names are what the placement check counts as colour variety.
export const SPEC = {
  marigold: { k: 'zinnia_a', s: [0.4, 0.52], cols: [['orange', [1, 0.62, 0.2]], ['yellow', [1, 0.9, 0.25]], ['gold', [1, 0.5, 0.12]]] },
  rose: { k: 'zinnia_b', s: [0.65, 0.83], cols: [['red', [1, 0.28, 0.3]], ['pink', [1, 0.55, 0.68]], ['magenta', [0.95, 0.3, 0.6]]] },
  cosmos: { k: 'zinnia_d', s: [0.55, 0.70], cols: [['pink', [1, 0.62, 0.8]], ['white', [1, 1, 1]], ['blush', [1, 0.45, 0.62]]] },
  balsam: { k: 'zinnia_d', s: [0.55, 0.70], cols: [['magenta', [1, 0.4, 0.75]], ['violet', [0.8, 0.45, 1]], ['red', [1, 0.4, 0.4]]] },
  canna: { k: 'gazania', s: [0.8, 1.02], cols: [['red', [1, 0.35, 0.25]], ['orange', [1, 0.7, 0.3]], ['yellow', [1, 0.92, 0.45]]] },
  gazania: { k: 'gazania', s: [0.8, 1.02], cols: [['orange', [1, 1, 1]], ['gold', [1, 0.9, 0.55]]] },
  zinniaw: { k: 'zinniaw', s: [0.6, 0.76], cols: [['white', [1, 1, 1]], ['cream', [1, 0.93, 0.7]], ['peach', [1, 0.75, 0.6]]] },
  hibiscus: { k: 'hibiscus', s: [0.5, 0.6], cols: [['red', [1, 0.5, 0.5]], ['pink', [1, 0.72, 0.82]], ['orange', [1, 0.8, 0.5]]] },
  oleander: { k: 'shrub_b', s: [0.9, 1.08], cols: [['pink', [1, 0.78, 0.88]], ['white', [1, 1, 1]], ['rose', [1, 0.65, 0.78]]] },
  celandine: { k: 'celandine', s: [0.75, 0.95], cols: [['yellow', [1, 1, 0.9]], ['gold', [1, 0.9, 0.6]]] },
  bougain: { k: 'snail_vine', s: [1.6, 2.1], cols: [['magenta', [1, 0.55, 0.95]], ['violet', [0.9, 0.6, 1]], ['red', [1, 0.5, 0.65]]] },
  jasmine: { k: 'jasmine', s: [0.36, 0.46], cols: [['white', [1, 1, 1]], ['cream', [1, 0.96, 0.8]]] },
  shrub: { k: 'shrub', s: [1.04, 1.32], cols: [['green', [1, 1, 1]], ['deep', [0.82, 0.95, 0.8]], ['lime', [0.95, 1.05, 0.75]]] },
  tomato: { k: 'tomato', s: [0.69, 0.88], cols: [['green', [1, 1, 1]], ['deep', [0.85, 1, 0.85]]] },
  chilli: { k: 'jalapeno', s: [0.66, 0.84], cols: [['green', [1, 1, 1]], ['deep', [0.85, 1, 0.85]]] },
  cabbage: { k: 'cabbage', s: [1.4, 2.4], cols: [['green', [1, 1, 1]], ['blue', [0.85, 0.95, 1]]] },
  // 8 Dec row 36: the old yard-tree stand-ins (mango_tree.glb as neem and mango, shrub scans scaled up as guava and lemon) were the big faceted dark blobs she hated;
  // all four are gone. The one yard tree is the village's own procedural neem (src/trees.js), planned here and drawn by src/kit/landTrees.js from src/kit/yardNeems.json.
  neem: { k: 'yard_neem', s: [1, 1], cols: [['neem', [1, 1, 1]]] }, // virtual key: never a model, the site is moved to stats.trees and removed from byKey
};
/** Flowers and flowering creepers stand within this many metres of a wall (her 7 Dec order: 1 ft), and never taller than FLOWER_MAX_H (bedding 0.8 m, shrubs 1.2 m, creepers 2.0 m). */
export const FLOWER_MAX_WALL = PLANT_WALL_MAX;
export const isFlowerPlant = (key, extra = {}) => /^(zinnia|gazania|hibiscus|celandine|snail_vine|jasmine)/.test(key) || extra.sv === 'oleander';
/** Pots (any key starting pot_) must stand within this many metres of a building or yard wall. */
export const POT_MAX_WALL = 0.15; // 9 Dec: a ground pot is a plant too: its centre stands 0.04-0.15 m off the wall surface like every other plant
const POTS = ['pot_urn', 'pot_pothos', 'pot_one', 'pot_plain', 'pot_med', 'pot_a'];
const BEDS = ['marigold', 'rose', 'cosmos', 'balsam', 'canna', 'zinniaw', 'celandine', 'gazania'];
const KINDS = [
  { id: 'bed', w: 2.4 }, { id: 'marirow', w: 0.8 }, { id: 'rosebed', w: 0.8 }, { id: 'hibiscus', w: 2.2 }, { id: 'planter', w: 2.0 }, { id: 'potrow', w: 1.4 },
  { id: 'kitchen', w: 1.8 }, { id: 'shrub', w: 1.0 }, { id: 'creeper', w: 1.5 },
];

const hash01 = (a, b = 0) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
/** Distance (m) from (x, z) to the edge of ring `rg` (0 inside). */
export function ringDist(rg, x, z) {
  let best = 1e9;
  for (let i = 0; i < rg.length; i++) { const [ax, az] = rg[i], [bx, bz] = rg[(i + 1) % rg.length], dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L2)); best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t)); }
  return best;
}
const polyArea = (rg) => { let a = 0; for (let i = 0; i < rg.length; i++) { const p = rg[i], q = rg[(i + 1) % rg.length]; a += p[0] * q[1] - q[0] * p[1]; } return Math.abs(a) / 2; };

/** Buildings: every house plan row as an oriented rectangle + every map solid that is a real building (>= 2.2 m tall, >= 15 m2, not a sign, flag or cart). */
export function buildingFootprints(env, inRing) {
  const out = [];
  env.houses.forEach((h, i) => {
    const c = Math.cos(h.ry), s = Math.sin(h.ry), at = (lx, lz) => [h.x + lx * c + lz * s, h.z - lx * s + lz * c];
    const hw = h.w / 2, hd = h.d / 2;
    out.push({ kind: 'house', id: 'h' + i, ring: [at(-hw, -hd), at(hw, -hd), at(hw, hd), at(-hw, hd)], h, i, civic: false });
  });
  const inHouse = (x, z) => env.houses.some((h) => { const dx = x - h.x, dz = z - h.z; if (dx * dx + dz * dz > 100) return false; const c = Math.cos(h.ry), s = Math.sin(h.ry); return Math.abs(dx * c - dz * s) < h.w / 2 + 0.5 && Math.abs(dx * s + dz * c) < h.d / 2 + 0.5; });
  for (const b of env.builds) {
    const o = b.o; if (!(o.h >= 2.2) || /Signboard|flag|Flag|cart|Cart|stone|pedestal|shelter|Bus stop/i.test(o.label)) continue;
    const ar = polyArea(b.rg); if (ar < 15) continue;
    if (inHouse(o.cx, o.cz)) continue;
    out.push({ kind: 'civic', id: o.id, ring: b.rg, civic: ar >= 60, label: o.label.split('|')[1]?.trim() || o.label, area: ar });
  }
  return out;
}

/** Perimeter samples of one ring: [{ x, z, nx, nz, ux, uz, len, door }] (n = outward normal, u = along the wall). */
function perimeter(b, inRing, step = 1.0) {
  const rg = b.ring, out = [];
  for (let i = 0; i < rg.length; i++) {
    const [ax, az] = rg[i], [bx, bz] = rg[(i + 1) % rg.length], len = Math.hypot(bx - ax, bz - az); if (len < 1.2) continue;
    const ux = (bx - ax) / len, uz = (bz - az) / len;
    let nx = uz, nz = -ux;
    const mx = ax + ux * len / 2, mz = az + uz * len / 2;
    if (inRing(rg, mx + nx * 0.4, mz + nz * 0.4)) { nx = -nx; nz = -nz; }
    const n = Math.max(1, Math.floor(len / step));
    for (let k = 0; k < n; k++) {
      const t = (k + 0.5) / n * len;
      // door rule: a house front (house rows face +z in their own frame) is never planted within 2.2 m of its middle third; civic faces over 6 m never within 1.8 m of the middle
      let door = false;
      if (b.kind === 'house') { const h = b.h, c = Math.cos(h.ry), s = Math.sin(h.ry), fx = s, fz = c; if (nx * fx + nz * fz > 0.7 && Math.abs(t - len / 2) < Math.max(2.2, len / 3)) door = true; }
      else if (len > 6 && Math.abs(t - len / 2) < 1.8) door = true;
      out.push({ x: ax + ux * t, z: az + uz * t, nx, nz, ux, uz, len, t, door, corner: t < 1.2 || len - t < 1.2 });
    }
  }
  return out;
}

/**
 * Plans every building cluster. `ctx` = { env, ok, byKey, stats, inRing, rngFor }. Appends to byKey (key -> [{x,z,yaw,scale,col?,cn?,sv?,dy?,sp?,cl}]) and
 * stats.clusters ([{ x, z, kind, b, n }]), stats.buildings (count), stats.tulsiSites, stats.trees, stats.colours.
 */
export function planBuildingPlants({ env, ok, byKey, stats, inRing, rngFor }) {
  const blds = buildingFootprints(env, inRing);
  const avoid = env.avoid || [];
  const grid = new Map(); const gk = (x, z) => Math.floor(x / 2) + ',' + Math.floor(z / 2);
  const near = (x, z, r) => { const gx = Math.floor(x / 2), gz = Math.floor(z / 2); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const l = grid.get((gx + a) + ',' + (gz + b)); if (l) for (const p of l) if ((p[0] - x) ** 2 + (p[1] - z) ** 2 < r * r) return true; } return false; };
  const nearAvoid = (x, z) => { for (const p of avoid) if ((p.x - x) ** 2 + (p.z - z) ** 2 < 0.64) return true; return false; };
  const remember = (x, z) => { const k = gk(x, z); (grid.get(k) || grid.set(k, []).get(k)).push([x, z]); };
  const cl = []; stats.clusters = cl; stats.buildings = blds.length; stats.bigCivicCount = blds.filter((q) => q.civic).length; stats.clusterBuildings = new Set();
  stats.species = stats.species || {}; stats.tulsiSites = stats.tulsiSites || []; stats.trees = []; stats.colours = {};
  let clusterId = 0;
  const bRings = env.builds.filter((q) => q.o.h >= 2.2 && !/Signboard|flag|Flag|cart|Cart|stone|pedestal|shelter|Bus stop/i.test(q.o.label));
  const wallSegs = []; for (const wl of (env.walls || [])) for (const line of wl.lines) for (let i = 0; i + 1 < line.length; i++) wallSegs.push([line[i][0] + 600, line[i][1], line[i + 1][0] + 600, line[i + 1][1]]);
  const rects = env.rects || [];
  const rectDistAt = (x, z) => { let b = 1e9; for (const q of rects) { const dx = x - q.cx, dz = z - q.cz; const rr = Math.hypot(q.w, q.d) / 2 + 1; if (dx * dx + dz * dz > rr * rr) continue; const c = Math.cos(q.ry), sn = Math.sin(q.ry), lx = dx * c - dz * sn, lz = dx * sn + dz * c; b = Math.min(b, Math.hypot(Math.max(0, Math.abs(lx) - q.w / 2), Math.max(0, Math.abs(lz) - q.d / 2))); } return b; };
  const clearOfAll = (x, z) => {
    if (rectDistAt(x, z) < PLANT_WALL_MIN) return false; // 9 Dec: never inside a real footprint box // >= 0.3 m from EVERY building (house rectangle or map ring) and every yard-wall line, whichever building the cluster belongs to
    for (const h of env.houses) { const dx = x - h.x, dz = z - h.z; if (dx * dx + dz * dz > 400) continue; const c = Math.cos(h.ry), s = Math.sin(h.ry), lx = dx * c - dz * s, lz = dx * s + dz * c; if (Math.hypot(Math.max(0, Math.abs(lx) - h.w / 2), Math.max(0, Math.abs(lz) - h.d / 2)) < PLANT_WALL_MIN) return false; if (lz > h.d / 2 - 0.05 && lz < h.d / 2 + 2.3 && Math.abs(lx) < Math.max(h.w / 6, 1.1) + 0.1) return false; /* any house's front door strip, whichever cluster it belongs to */ }
    for (const g of bRings) { const bb = g.bb; if (x < bb[0] - 0.4 || x > bb[2] + 0.4 || z < bb[1] - 0.4 || z > bb[3] + 0.4) continue; if (inRing(g.rg, x, z) || ringDist(g.rg, x, z) < PLANT_WALL_MIN) return false; }
    for (const [ax, az, bx, bz] of wallSegs) { if (x < Math.min(ax, bx) - 0.4 || x > Math.max(ax, bx) + 0.4 || z < Math.min(az, bz) - 0.4 || z > Math.max(az, bz) + 0.4) continue; const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L2)); if (Math.hypot(x - ax - dx * t, z - az - dz * t) < WALL_HALF + PLANT_WALL_MIN) return false; }
    return true;
  };
  const wallsAtLeast = (x, z, m) => { // >= m from every house rectangle, map building ring and yard-wall line
    for (const h of env.houses) { const dx = x - h.x, dz = z - h.z; if (dx * dx + dz * dz > 900) continue; const c = Math.cos(h.ry), sn = Math.sin(h.ry), lx = dx * c - dz * sn, lz = dx * sn + dz * c; if (Math.hypot(Math.max(0, Math.abs(lx) - h.w / 2), Math.max(0, Math.abs(lz) - h.d / 2)) < m) return false; }
    for (const g of bRings) { const bb = g.bb; if (x < bb[0] - m || x > bb[2] + m || z < bb[1] - m || z > bb[3] + m) continue; if (inRing(g.rg, x, z) || ringDist(g.rg, x, z) < m) return false; }
    for (const [ax, az, bx, bz] of wallSegs) { if (x < Math.min(ax, bx) - m || x > Math.max(ax, bx) + m || z < Math.min(az, bz) - m || z > Math.max(az, bz) + m) continue; const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L2)); if (Math.hypot(x - ax - dx * t, z - az - dz * t) < m) return false; }
    return true;
  };
  const gates = []; for (const wl of (env.walls || [])) if (FAITH.test(wl.name || '') || /mosque|sikh|jain|masjid/i.test(wl.name || '')) for (const line of wl.lines) for (const e of [line[0], line[line.length - 1]]) gates.push([e[0] + 600, e[1]]); // faith compound gate gaps: nothing within 3.2 m of them
  const nearGate = (x, z) => gates.some((g) => (g[0] - x) ** 2 + (g[1] - z) ** 2 < 10.24);
  const same = new Map(); // grid of placed [x, z, key, scale, yaw] to refuse identical neighbours
  let curRing = null; // the building ring of the cluster being planned: every plant stays 0.3-1.5 m off its wall
  let curMin = 1e9; // nearest plant of the cluster being planned to its wall (Q12: must end <= 0.3 m, else the whole cluster is withdrawn)
  const wallDistAt = (x, z) => { let b = Math.min(curRing ? ringDist(curRing, x, z) : 1e9, rectDistAt(x, z)); for (const [ax, az, bx, bz] of wallSegs) { if (x < Math.min(ax, bx) - 1 || x > Math.max(ax, bx) + 1 || z < Math.min(az, bz) - 1 || z > Math.max(az, bz) + 1) continue; const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L2)); b = Math.min(b, Math.max(0, Math.hypot(x - ax - dx * t, z - az - dz * t) - WALL_HALF)); } return b; };
  const purge = (id) => { for (const k of Object.keys(byKey)) byKey[k] = byKey[k].filter((q) => q.cl !== id); };
  const cluSp = new Map(), cluCol = new Map();
  let lastCol = null; // the colour just used, so two neighbours in a row never share one when the species has a choice
  const put = (key, x, z, r, lo, hi, extra = {}, roadMin = ROAD_MIN, gap = 0.3) => {
    const isPot = /^pot_/.test(key), isTree = extra.sp === 'tree';
    if (curRing && isTree) { const d = ringDist(curRing, x, z); if (d < 0.1 || d > 1.5) return false; }
    if (!isTree) { const d = wallDistAt(x, z); if (d < PLANT_WALL_MIN || d > PLANT_WALL_MAX) return false; } // 9 Dec order: EVERY plant (flower, shrub, creeper, tomato, chilli) centre 0.04-0.15 m off a wall surface, never in open ground; tools/flower-guard-check.mjs, crop-guard-check.mjs
    if (CROP_KEYS.has(key) && onPaved(env.paved || [], x, z)) return false; // 8 Dec crop guard: a kitchen-garden plant never stands on a paved yard, slab or platform
    if (isPot && wallDistAt(x, z) > POT_MAX_WALL) return false; // 7 Dec order: a pot stands against a wall (centre within 1.0 m), never in open ground; tools/pot-guard-check.mjs
    if (nearGate(x, z) || !ok(x, z, roadMin) || near(x, z, gap) || nearAvoid(x, z) || !clearOfAll(x, z)) return false;
    remember(x, z);
    if (extra.sp !== 'tree') curMin = Math.min(curMin, wallDistAt(x, z));
    let yaw = r() * 6.2832, scale = lo + r() * (hi - lo);
    const gx = Math.floor(x), gz = Math.floor(z);
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const q of same.get((gx + a) + ',' + (gz + b)) || []) if (q[2] === key && (q[0] - x) ** 2 + (q[1] - z) ** 2 < 0.36 && Math.abs(q[3] - scale) < 0.04 && Math.abs(q[4] - yaw) < 0.2) { scale += 0.06; yaw += 0.5; }
    (same.get(gx + ',' + gz) || same.set(gx + ',' + gz, []).get(gx + ',' + gz)).push([x, z, key, scale, yaw]);
    (byKey[key] || (byKey[key] = [])).push({ x, z, yaw, scale, cl: clusterId, ...extra });
    return true;
  };
  /** One plant of species `sp` (SPEC name): picks a colour that differs from the last one when it can, jitters it per instance, keeps the species' own key. */
  const drop = (sp, x, z, r, extra = {}, mul = 1, roadMin = ROAD_MIN, gap = 0.3) => {
    if ((extra.sp === 'bed' || extra.sp === 'shrub' || extra.sp === 'creeper') && sp !== 'canna') { const kk = clusterId + ':' + extra.sp, m = cluSp.get(kk); if (m) sp = m; else cluSp.set(kk, sp); } // 8 Dec: also ONE shrub and ONE creeper species per cluster (at most bed + shrub + creeper = 3 varieties together) // 9 Dec row 45: ONE flower species and ONE colour in a cluster (canna stays: foliage)
    const S = SPEC[sp]; const ck = clusterId + ':' + sp; let ci = cluCol.has(ck) ? cluCol.get(ck) : Math.floor(r() * S.cols.length); cluCol.set(ck, ci);
    const [cn, c] = S.cols[ci], j = () => 0.9 + r() * 0.2;
    const ok2 = put(S.k, x, z, r, S.s[0] * mul, S.s[1] * mul, { col: [c[0] * j(), c[1] * j(), c[2] * j()], cn, sv: sp, ...extra }, roadMin, gap);
    if (ok2) { lastCol = cn; const kk = sp + ':' + cn; stats.colours[kk] = (stats.colours[kk] || 0) + 1; }
    return ok2;
  };
  const pickKind = (r, civic, faith) => {
    const ks = KINDS.filter((k) => !(faith && k.id === 'kitchen')).map((k) => ({ ...k, w: k.w * (civic && k.id === 'kitchen' ? 0 : 1) * (civic && (k.id === 'bed' || k.id === 'rosebed' || k.id === 'marirow') ? 1.4 : 1) }));
    let t = 0; for (const k of ks) t += k.w; let u = r() * t; for (const k of ks) { u -= k.w; if (u <= 0) return k.id; } return 'bed';
  };

  /** Plants one cluster of `kind` at wall sample `s`, `off` m out; returns the number placed. */
  const plant = (kind, s, off, r) => {
    const at = (along, o) => [s.x + s.ux * along + s.nx * o, s.z + s.uz * along + s.nz * o];
    const pickB = () => BEDS[Math.floor(r() * BEDS.length)];
    let n = 0;
    if (kind === 'bed') { // a flower bed: 6-12 flowers of two species, two rows deep
      const A = pickB(), B = pickB(), cnt = 6 + Math.floor(r() * 7);
      for (let k = 0; k < cnt; k++) { const [x, z] = at((k - cnt / 2) * 0.4 + (r() - 0.5) * 0.15, off + (k % 2) * 0.3 + r() * 0.1); if (drop(r() < 0.6 ? A : B, x, z, r, { sp: 'bed' })) n++; }
    } else if (kind === 'marirow') { // a marigold row, orange and yellow alternating, with a short second row
      const cnt = 7 + Math.floor(r() * 6);
      for (let k = 0; k < cnt; k++) { const [x, z] = at((k - cnt / 2) * 0.36 + (r() - 0.5) * 0.1, off + r() * 0.08); if (drop(k % 2 === 1 ? 'gazania' : 'marigold', x, z, r, { sp: 'bed' })) n++; }
      for (let k = 0; k < 3; k++) { const [x, z] = at((r() - 0.5) * cnt * 0.3, off + 0.45 + r() * 0.15); if (drop(r() < 0.5 ? 'cosmos' : 'celandine', x, z, r, { sp: 'bed' })) n++; }
    } else if (kind === 'rosebed') { // roses red and pink with a hibiscus behind
      const cnt = 4 + Math.floor(r() * 4);
      for (let k = 0; k < cnt; k++) { const [x, z] = at((k - cnt / 2) * 0.5 + (r() - 0.5) * 0.15, off + 0.1 + (k % 2) * 0.28); if (drop('rose', x, z, r, { sp: 'bed' })) n++; }
      { const [x, z] = at((r() - 0.5) * 1.2, off - 0.05); if (drop('hibiscus', x, z, r, { sp: 'shrub' })) n++; }
    } else if (kind === 'hibiscus') { // a hibiscus hedge, 2-4 plants, cosmos or balsam in front
      const cnt = 2 + Math.floor(r() * 3);
      for (let k = 0; k < cnt; k++) { const [x, z] = at((k - cnt / 2) * 0.95 + (r() - 0.5) * 0.2, off + r() * 0.15); if (drop(r() < 0.8 ? 'hibiscus' : 'oleander', x, z, r, { sp: 'shrub' })) n++; }
      for (let k = 0; k < 4; k++) { const [x, z] = at((k - 2) * 0.55 + (r() - 0.5) * 0.2, off + 0.7 + r() * 0.15); if (drop(r() < 0.5 ? 'cosmos' : 'balsam', x, z, r, { sp: 'bed' })) n++; }
    } else if (kind === 'planter') { // a pot by the wall, flowers round it, sometimes a tulsi pot on a low brick base
      const tul = r() < 0.12, key = tul ? 'pot_pothos' : POTS[Math.floor(r() * POTS.length)];
      const [px, pz] = at(0, off);
      if (put(key, px, pz, r, 0.8, 1.15, tul ? { dy: 0.34, sp: 'tulsi' } : { sp: 'pot' })) { n++; if (tul) stats.tulsiSites.push({ x: px, z: pz, yaw: r() * 6.2832, scale: 0.9 }); }
      const cnt = 3 + Math.floor(r() * 4), A = pickB(), B = pickB();
      for (let k = 0; k < cnt; k++) { const [x, z] = at((r() < 0.5 ? -1 : 1) * (0.55 + r() * 0.7), off + r() * 0.4); if (drop(k % 2 ? A : B, x, z, r, { sp: 'bed' })) n++; }
      if (r() < 0.6) { const [x, z] = at((r() < 0.5 ? -1 : 1) * 1.5, off + 0.02); if (put('pot_one', x, z, r, 0.75, 1.0, { sp: 'pot' })) n++; }
    } else if (kind === 'potrow') { // 3-5 pots in a line along the wall, one with a creeper
      const cnt = 3 + Math.floor(r() * 3);
      for (let k = 0; k < cnt; k++) { const [x, z] = at((k - cnt / 2) * 0.95 + (r() - 0.5) * 0.15, off + r() * 0.05); if (put(POTS[Math.floor(r() * POTS.length)], x, z, r, 0.75, 1.15, { sp: 'pot' })) n++; }
    } else if (kind === 'kitchen') { // a small kitchen garden at the side / back: tomato and chilli rows with a marigold edge (8 Dec, her order: cabbage ONLY in farm fields, never in a house garden)
      const cnt = 5 + Math.floor(r() * 4); // 9 Dec: ONE tight row of tomato and chilli alternating, backs to the wall (0.15 m max); a marigold at each end
      for (let k = 0; k < cnt; k++) { const [x, z] = at((k - cnt / 2) * 0.42 + (r() - 0.5) * 0.06, off + 0.02); if (drop(k % 2 ? 'chilli' : 'tomato', x, z, r, { sp: 'garden' })) n++; }
      for (const e of [-1, 1]) { const [x, z] = at(e * (cnt / 2 * 0.42 + 0.35), off + 0.02); if (drop('marigold', x, z, r, { sp: 'bed' })) n++; }
    } else if (kind === 'shrub') { // a shrub / oleander row along the wall, canna and gazania in front of it
      const cnt = 3 + Math.floor(r() * 3);
      for (let k = 0; k < cnt; k++) { const [x, z] = at((k - cnt / 2) * 1.0 + (r() - 0.5) * 0.25, off + 0.15 + r() * 0.2); if (drop(r() < 0.5 ? 'shrub' : 'oleander', x, z, r, { sp: 'shrub' })) n++; }
      for (let k = 0; k < 4; k++) { const [x, z] = at((r() - 0.5) * cnt, off + 0.75 + r() * 0.2); if (drop(r() < 0.5 ? 'canna' : 'gazania', x, z, r, { sp: 'bed' })) n++; }
    } else { // a creeper against the wall (bougainvillea magenta or jasmine white) with flowers at its foot
      const cnt = 2 + Math.floor(r() * 3);
      for (let k = 0; k < cnt; k++) { const [x, z] = at((k - cnt / 2) * 0.8, 0.06 + r() * 0.06); if (drop(r() < 0.65 ? 'bougain' : 'jasmine', x, z, r, { sp: 'creeper' })) n++; }
      for (let k = 0; k < 4; k++) { const [x, z] = at((r() - 0.5) * 1.8, off + 0.45 + r() * 0.2); if (drop(pickB(), x, z, r, { sp: 'bed' })) n++; }
    }
    return n;
  };
  /** 9 Dec rows 45-47: a cluster stands only where a cyclist sees it: marching out along the wall normal the road / lane is reached (9 m) before any wall or building blocks the line. */
  const facesRoad = (x, z, nx, nz) => {
    const rc = (x, z) => env.roadClear(x, z), rd = rc(x, z); if (rd > 9) return false;
    if (rd > 0.6) { const gx = rc(x + 0.5, z) - rc(x - 0.5, z), gz = rc(x, z + 0.5) - rc(x, z - 0.5), gl = Math.hypot(gx, gz); if (gl < 1e-6 || (-gx * nx - gz * nz) / gl < 0.6) return false; } // the nearest road lies in front of the face
    for (let d = 0.6; d < rd - 0.3; d += 0.5) { const px = x + nx * d, pz = z + nz * d; if (!wallsAtLeast(px, pz, 0.35)) return false; }
    for (let d = 0.6; d < 12; d += 0.5) { if (!wallsAtLeast(x + nx * d, z + nz * d, 0.35)) { if (d < 6.5) return false; break; } } // 8 Dec 8:40 PM: no plants in small alleys (open width in front >= 6.5 m)
    return true;
  };
  const hasPlace = (kind, n) => n >= 2 || (n >= 1 && (kind === 'planter' || kind === 'potrow'));

  const nHouses = env.houses.length;
  blds.forEach((b, bi) => {
    const r = rngFor(12, bi, b.kind === 'house' ? b.i : b.area);
    curRing = b.ring;
    const faith = b.kind !== 'house' && FAITH.test(b.label || '');
    let per = perimeter(b, inRing).filter((s) => !s.door);
    if (faith) per = per.filter((s) => !(s.len >= 5 && Math.abs(s.t - s.len / 2) <= 3.5)); // never at the doors of a faith building: nothing within 3.5 m of the middle of any face
    if (!per.length) return;
    // houses: lane-side faces fail the 2.5 m road rule, so ~3-4 attempts per house land on the sides and back; civic: 3-5 (big), 2-3 (small)
    const want = b.kind === 'house' ? 3 + (hash01(bi, 6) < 0.5 ? 1 : 0) : (b.civic ? Math.min(6, 4 + Math.floor(b.area / 260)) : 3);
    const orderAll = per.map((s, k) => [r(), k]).sort((p, q) => p[0] - q[0]).map((p) => per[p[1]]);
    const order = orderAll.filter((s) => !s.corner && !(b.kind === 'house' && b.h && s.nx * Math.sin(b.h.ry) + s.nz * Math.cos(b.h.ry) > 0.7) && facesRoad(s.x + s.nx * 0.1, s.z + s.nz * 0.1, s.nx, s.nz));
    // a yard neem (procedural, src/trees.js) at ~1 in 4 houses, >= 2 m off every wall and >= 4 m off a road, 3 m from the next one (row 36: no other yard tree kind)
    if (b.kind === 'house' && hash01(bi, 9) < 0.4) {
      const corners = orderAll.filter((s) => s.corner), saveRing = curRing; curRing = null;
      for (const s of [...corners, ...orderAll].slice(0, 40)) {
        const o = 2.3 + r() * 0.5, x = s.x + s.nx * o, z = s.z + s.nz * o;
        if (stats.trees.some((q) => (q.x - x) ** 2 + (q.z - z) ** 2 < 9)) continue;
        if (!wallsAtLeast(x, z, 2.0)) continue;
        clusterId++;
        if (drop('neem', x, z, r, { sp: 'tree' }, 1, ROAD_MIN + 1.6, 1.2)) { byKey.yard_neem.pop(); if (!byKey.yard_neem.length) delete byKey.yard_neem; stats.trees.push({ x, z, kind: 'neem' }); cl.push({ x, z, kind: 'tree-neem', b: bi, n: 1, id: clusterId, tree: true }); break; }
      }
      curRing = saveRing;
    }
    let done = 0; const used = [];
    for (const s of order) {
      if (done >= want) break;
      if (used.some((u) => (u.x - s.x) ** 2 + (u.z - s.z) ** 2 < (b.civic ? 2.5 : 5))) continue; // 9 Dec: civic clusters may sit 1.6 m apart now that each is a single wall row
      const off = WALL_MIN + r() * WALL_NEAR; // 5 Dec (Q12): the first row stands 0.12-0.22 m off the wall, the rest of the cluster behind it
      let kind = pickKind(r, b.civic || b.kind !== 'house', faith);
      clusterId++; curMin = 1e9;
      let n = plant(kind, s, off, r);
      if (n && curMin > PLANT_WALL_MAX) { purge(clusterId); n = 0; }
      if (!hasPlace(kind, n)) for (const fb of ['potrow', 'planter', 'creeper', 'shrub', 'bed', 'rosebed', 'hibiscus', 'marirow']) { if (fb === kind) continue; kind = fb; curMin = 1e9; n = plant(kind, s, off, r); if (n && curMin > PLANT_WALL_MAX) { purge(clusterId); n = 0; } if (hasPlace(kind, n)) break; }
      if (hasPlace(kind, n)) { done++; used.push(s); cl.push({ x: s.x + s.nx * off, z: s.z + s.nz * off, kind, b: bi, n, id: clusterId, big: !!b.civic }); stats.clusterBuildings.add(bi); }
    }
  });

  curRing = null;
  // compound / yard walls: runs along the wall base on either face about every 4-6 m, never in a gate gap; some are bougainvillea / jasmine creepers on the wall
  (env.walls || []).forEach((wl, wi) => {
    const r = rngFor(13, wi), civicWall = /council|health|post office|creche|anganwadi|mosque|sikh|jain|haveli|temple|school/i.test(wl.name || ''), faithWall = FAITH.test(wl.name || '') || /mosque|sikh|jain/i.test(wl.name || '');
    const gateClear = faithWall ? 3.2 : 0.9; // a line's two ends are the gate gap: nothing planted within 3.2 m of a faith compound's gate (0.9 m elsewhere)
    for (const line of wl.lines) for (let i = 0; i + 1 < line.length; i++) {
      const e0 = [line[0][0] + 600, line[0][1]], e1 = [line[line.length - 1][0] + 600, line[line.length - 1][1]];
      const gateOk = (x, z) => Math.hypot(x - e0[0], z - e0[1]) > gateClear && Math.hypot(x - e1[0], z - e1[1]) > gateClear;
      const ax = line[i][0] + 600, az = line[i][1], bx = line[i + 1][0] + 600, bz = line[i + 1][1], len = Math.hypot(bx - ax, bz - az); if (len < 2) continue;
      const ux = (bx - ax) / len, uz = (bz - az) / len;
      for (let t = 1 + r() * 1.5; t < len - 0.8; t += civicWall ? 2.6 + r() * 1.6 : 4 + r() * 2.5) {
        const side = r() < 0.5 ? -1 : 1, off = WALL_HALF + 0.06 + r() * 0.05, u = r();
        { const [fx, fz] = [ax + ux * t - uz * off * side, az + uz * t + ux * off * side]; if (!facesRoad(fx, fz, -uz * side, ux * side)) continue; }
        const  kind = u < 0.32 ? 'bed' : u < 0.52 ? 'shrub' : u < 0.74 ? 'creeper' : u < 0.9 ? 'marirow' : 'rosebed';
        clusterId++; let n = 0; curMin = 1e9;
        const px = (al, o) => [ax + ux * al - uz * o * side, az + uz * al + ux * o * side], dropW = (sp, x, z, rr, ex) => gateOk(x, z) && drop(sp, x, z, rr, ex);
        if (kind === 'bed' || kind === 'marirow' || kind === 'rosebed') {
          const sps = kind === 'marirow' ? ['marigold'] : kind === 'rosebed' ? ['rose', 'hibiscus'] : [BEDS[Math.floor(r() * BEDS.length)], BEDS[Math.floor(r() * BEDS.length)]], cnt = 6 + Math.floor(r() * 4);
          for (let k = 0; k < cnt; k++) { const [x, z] = px(t + (k - cnt / 2) * 0.4, off + (k % 2) * 0.25); if (dropW(sps[k % sps.length], x, z, r, { sp: 'bed' })) n++; }
        } else if (kind === 'shrub') {
          for (let k = 0; k < 3; k++) { const [x, z] = px(t + (k - 1) * 0.95, off); if (dropW(r() < 0.5 ? 'shrub' : 'oleander', x, z, r, { sp: 'shrub' })) n++; }
          for (let k = 0; k < 3; k++) { const [x, z] = px(t + (k - 1) * 0.7, off + 0.4); if (dropW('canna', x, z, r, { sp: 'bed' })) n++; }
        } else {
          for (let k = 0; k < 3; k++) { const [x, z] = px(t + (k - 1) * 0.8, WALL_HALF + 0.06 + r() * 0.05); if (dropW(r() < 0.65 ? 'bougain' : 'jasmine', x, z, r, { sp: 'creeper' })) n++; }
          for (let k = 0; k < 3; k++) { const [x, z] = px(t + (k - 1) * 0.6, 0.7 + r() * 0.2); if (dropW(BEDS[Math.floor(r() * BEDS.length)], x, z, r, { sp: 'bed' })) n++; }
        }
        if (n && curMin > PLANT_WALL_MAX) { purge(clusterId); n = 0; }
        if (n >= 2) cl.push({ x: ax + ux * t - uz * off * side, z: az + uz * t + ux * off * side, kind: 'wall-' + kind, b: -1, wall: wi, n, id: clusterId });
      }
    }
  });
  return { clusters: cl };
}
