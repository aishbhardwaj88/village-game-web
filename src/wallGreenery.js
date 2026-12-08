/**
 * Wall greenery (art director's order, 8 Dec 2026: "add more greenery: plants, flower pots and flowering plants very close to the houses and to the walls").
 * The COUNTERPART of the 0.5 ft rule: every plant here stands 0.04-0.15 m off a wall surface (plantSurface.js plantWallOk), every pot's outer edge 0.03-0.10 m off the wall,
 * nothing anywhere else. Pure maths over the same data the other planners use, so tools/wall-greenery-check.mjs runs this very code in node.
 *
 *  - walks every house face, map-building face and yard-wall face; one cluster every 1.5-3 m, 2-5 flowering plants per cluster (2 or 3 species of the street's palette);
 *  - never within 1 m of a door strip or gate gap, never in a road / lane (0.4 m beyond the drawn edge), on paving, in water / keep-outs, in a farm field;
 *  - 3-4 species per 30 m street cell mixing red, white, yellow, pink; two neighbouring clusters never share the same species set;
 *  - lane-facing walls first, then the rest, until WALL_GREEN_CAP plants (about 3000, keeps the load light); plants ride the existing instanced sets (zero new draw calls);
 *  - wall-hugging pots (existing pot models) one each side of every house and civic door.
 * Registered by ONE call in natureScatter.js planScatter (after planBuildingPlants). env.noWallGreenery = true switches it off (the check proves it fails without it).
 */
import { buildingFootprints, SPEC } from './plantClusters.js';
import { plantWallDist, plantWallOk, plantNearPaved, PLANT_WALL_MIN, PLANT_WALL_MAX, WALL_HALF } from './plantSurface.js';
import { getObjects } from './layout/layout.js';
import { inRing as ringHas } from './cropGuard.js';

export const WALL_GREEN_CAP = 3000; // new plants, world-wide
export const WALL_GREEN_ROAD = 2.5; // m beyond the drawn road / lane edge: the 5 Dec rule (plantClusters ROAD_MIN, asserted by plant-placement-check). Lowering it is what opens lane-facing walls (art director's call).
export const POT_GAP_MIN = 0.03, POT_GAP_MAX = 0.10;
/** Estimated outer radius (m, unscaled) of each pot model: the pot edge is measured from this (models carry their plant, so the base is the outer width). */
export const POT_RADIUS = { pot_urn: 0.2, pot_one: 0.17, pot_plain: 0.2, pot_med: 0.28, pot_pothos: 0.2 };
const POT_KEYS = Object.keys(POT_RADIUS);
const FAITH = /temple|mandir|masjid|mosque|gurudwara|gurdwara|church|mazar|dargah|shrine/i;
const PAL = { // colour families: species that carry them
  yellow: ['marigold', 'celandine', 'gazania'], red: ['rose', 'hibiscus', 'balsam'], pink: ['cosmos', 'rose', 'oleander'], white: ['zinniaw', 'jasmine', 'cosmos'],
};
/** 9 Dec triangle budget: heavy species (hibiscus 7-8k tris, gazania 3.6k, celandine 3k, cosmos / balsam 2.5k per copy) get at most ONE plant per cluster and only in about 1 cluster in 4 at most
 * (hibiscus about 1 in 14, the rest about 1 in 12 to 1 in 16); every other slot takes the cheap same-colour species (marigold 465, rose 723, white zinnia 675). Counts only, no look change near the player. */
export const HEAVY_SWAP = { hibiscus: 'rose', gazania: 'marigold', celandine: 'marigold', cosmos: 'zinniaw', balsam: 'rose' };
const HEAVY_SHARE = { hibiscus: 0.07, gazania: 0.08, celandine: 0.06, cosmos: 0.06, balsam: 0.06 };
const hash01 = (a, b = 0) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
let FIELDS = null;
const inField = (x, z) => { FIELDS = FIELDS || getObjects('crops').filter((o) => /new_field/.test(o.label) && o.rings && o.rings[0]).map((o) => ({ rg: o.rings[0], bb: [Math.min(...o.rings[0].map((q) => q[0])), Math.min(...o.rings[0].map((q) => q[1])), Math.max(...o.rings[0].map((q) => q[0])), Math.max(...o.rings[0].map((q) => q[1]))] })); for (const f of FIELDS) { const b = f.bb; if (x < b[0] - 1.5 || x > b[2] + 1.5 || z < b[1] - 1.5 || z > b[3] + 1.5) continue; if (ringHas(f.rg, x, z)) return true; } return false; };

/** Street palette: 3-4 species for the 30 m cell holding (x, z), always one yellow, one red or pink, one white. */
function palette(x, z) {
  const cx = Math.floor(x / 30), cz = Math.floor(z / 30), h = (k) => hash01(cx * 7 + k, cz * 13 + k);
  const pick = (a, k) => a[Math.floor(h(k) * a.length) % a.length];
  const set = new Set([pick(PAL.yellow, 1), pick(h(2) < 0.5 ? PAL.red : PAL.pink, 3), pick(PAL.white, 4)]);
  if (h(5) < 0.7) set.add(pick(PAL.pink.concat(PAL.red), 6));
  return [...set];
}

/** Faces of one footprint ring: [{ ax, az, ux, uz, nx, nz, len, front }]. */
function faces(b, inRing) {
  const rg = b.ring, out = [];
  for (let i = 0; i < rg.length; i++) {
    const [ax, az] = rg[i], [bx, bz] = rg[(i + 1) % rg.length], len = Math.hypot(bx - ax, bz - az); if (len < 1.2) continue;
    const ux = (bx - ax) / len, uz = (bz - az) / len; let nx = uz, nz = -ux;
    if (inRing(rg, ax + ux * len / 2 + nx * 0.4, az + uz * len / 2 + nz * 0.4)) { nx = -nx; nz = -nz; }
    let front = false, half = 0;
    if (b.kind === 'house') { const h = b.h; if (nx * Math.sin(h.ry) + nz * Math.cos(h.ry) > 0.7) { front = true; half = Math.max(h.w / 6, 1.1); } }
    else if (len > 6 || (FAITH.test(b.label || '') && len >= 5)) { front = true; half = FAITH.test(b.label || '') ? 3.5 : 1.8; }
    out.push({ ax, az, ux, uz, nx, nz, len, front, half, faith: b.kind !== 'house' && FAITH.test(b.label || '') });
  }
  return out;
}

export function planWallGreenery({ env, ok, byKey, stats, inRing, rngFor }) {
  const out = { clusters: 0, plants: 0, pots: 0, lane: { clusters: 0, length: 0 }, cands: 0 };
  stats.wallGreen = out;
  if (env.noWallGreenery) return out;
  const grid = new Map(), gk = (x, z) => Math.floor(x / 2) + ',' + Math.floor(z / 2);
  for (const k of Object.keys(byKey)) for (const p of byKey[k]) { const g = gk(p.x, p.z); (grid.get(g) || grid.set(g, []).get(g)).push([p.x, p.z]); }
  const near = (x, z, r) => { const gx = Math.floor(x / 2), gz = Math.floor(z / 2); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const l = grid.get((gx + a) + ',' + (gz + b)); if (l) for (const p of l) if ((p[0] - x) ** 2 + (p[1] - z) ** 2 < r * r) return true; } return false; };
  const remember = (x, z) => { const g = gk(x, z); (grid.get(g) || grid.set(g, []).get(g)).push([x, z]); };
  const avoid = env.avoid || [];
  const nearAvoid = (x, z) => { for (const p of avoid) if ((p.x - x) ** 2 + (p.z - z) ** 2 < 0.64) return true; return false; };
  const gates = []; for (const wl of (env.walls || [])) for (const line of wl.lines) for (const e of [line[0], line[line.length - 1]]) gates.push([e[0] + 600, e[1], FAITH.test(wl.name || '') || /mosque|sikh|jain/i.test(wl.name || '') ? 3.2 : 1.9]);
  const nearGate = (x, z) => gates.some((g) => (g[0] - x) ** 2 + (g[1] - z) ** 2 < g[2] * g[2]);
  const site = (x, z, roadMin) => plantWallOk(x, z) && plantWallDist(x, z) >= 0.06 && ok(x, z, roadMin) && !plantNearPaved(x, z) && !inField(x, z) && !nearGate(x, z) && !nearAvoid(x, z);

  // ---- candidate clusters: [{ s: {ax,az,ux,uz,nx,nz}, t, roadD, face, seq }]
  const cands = [], potSites = [];
  const walkFace = (f, rr, bi, civic, isYard) => {
    let t = 0.7 + rr() * 1.2, seq = 0;
    for (; t < f.len - 0.7; t += 1.5 + rr() * 1.5, seq++) {
      if (f.front && Math.abs(t - f.len / 2) < f.half + 1.0) continue; // door strip and 1 m either side
      const x = f.ax + f.ux * t + f.nx * 0.1, z = f.az + f.uz * t + f.nz * 0.1;
      cands.push({ f, t, bi, rd: env.roadClear(x, z), seq, yard: isYard, rr });
    }
    if (f.front && f.len >= 3) for (const side of [-1, 1]) potSites.push({ f, side, bi }); // a pot each side of the door
    else if (!isYard && f.len >= 3) for (const side of [-1, 1]) if (rr() < 0.5) potSites.push({ f, side, bi, corner: true }); // courtyard / building corners
  };
  const blds = buildingFootprints(env, inRing);
  blds.forEach((b, bi) => { const rr = rngFor(41, bi, b.kind === 'house' ? b.i : b.area); for (const f of faces(b, inRing)) walkFace(f, rr, bi, b.civic, false); });
  (env.walls || []).forEach((wl, wi) => {
    const rr = rngFor(42, wi);
    for (const line of wl.lines) for (let i = 0; i + 1 < line.length; i++) {
      const ax = line[i][0] + 600, az = line[i][1], bx = line[i + 1][0] + 600, bz = line[i + 1][1], len = Math.hypot(bx - ax, bz - az); if (len < 1.5) continue;
      const ux = (bx - ax) / len, uz = (bz - az) / len;
      for (const side of [-1, 1]) { const nx = -uz * side, nz = ux * side; walkFace({ ax: ax + nx * WALL_HALF, az: az + nz * WALL_HALF, ux, uz, nx, nz, len, front: false, half: 0 }, rr, -1 - wi, false, true); }
    }
  });
  out.cands = cands.length;
  cands.sort((a, b) => a.rd - b.rd); // lane, chowk and highway frontage first

  // ---- place clusters
  const lastSig = new Map(); // face -> signature of the previous cluster along it
  const used = new Set();    // plants placed so far
  const items = [];
  let clusterId = 100000;
  for (const c of cands) {
    if (out.plants >= WALL_GREEN_CAP) break;
    const { f, t, rr } = c, pal = palette(f.ax, f.az);
    const nsp = 2 + (rr() < 0.4 ? 1 : 0), sps = []; for (let k = 0; k < nsp; k++) { const s = pal[Math.floor(rr() * pal.length)]; if (!sps.includes(s)) sps.push(s); }
    if (sps.length < 2 && pal.length > 1) sps.push(pal.find((s) => s !== sps[0]));
    const sig = [...sps].sort().join('|');
    if (lastSig.get(f) === sig) { const alt = pal.find((s) => !sps.includes(s)); if (alt) { sps[sps.length - 1] = alt; } }
    const n = 2 + Math.floor(rr() * 3), mine = []; // 2-4 plants (was 2-5): triangle budget, 9 Dec
    clusterId++;
    let heavyUsed = false;
    for (let k = 0; k < n; k++) {
      const along = t + (k - (n - 1) / 2) * (0.34 + rr() * 0.12), off = 0.07 + rr() * (PLANT_WALL_MAX - 0.07 - 0.015);
      if (along < 0.3 || along > f.len - 0.3) continue;
      const x = f.ax + f.ux * along + f.nx * off, z = f.az + f.uz * along + f.nz * off;
      let sp = sps[k % sps.length];
      if (HEAVY_SWAP[sp]) { if (!heavyUsed && rr() < HEAVY_SHARE[sp]) heavyUsed = true; else sp = HEAVY_SWAP[sp]; }
      const S = SPEC[sp]; if (!S) continue;
      if (!site(x, z, WALL_GREEN_ROAD) || near(x, z, 0.3) || mine.some((q) => (q[0] - x) ** 2 + (q[1] - z) ** 2 < 0.09)) continue;
      let ci = Math.floor(rr() * S.cols.length); const [cn, col] = S.cols[ci], j = () => 0.94 + rr() * 0.12;
      mine.push([x, z, { key: S.k, x, z, yaw: rr() * 6.2832, scale: S.s[0] + rr() * (S.s[1] - S.s[0]), col: [col[0] * j(), col[1] * j(), col[2] * j()], cn, sv: sp, sp: 'bed', cl: clusterId, wg: 1 }]);
    }
    if (mine.length < 2) continue;
    for (const q of mine) { remember(q[0], q[1]); items.push(q[2]); out.plants++; }
    lastSig.set(f, [...new Set(mine.map((q) => q[2].sv))].sort().join('|'));
    out.clusters++;
    const lane = c.rd < 8; if (lane) { out.lane.clusters++; }
    stats.clusters.push({ x: mine[0][0], z: mine[0][1], kind: 'wallgreen', b: -3, n: mine.length, id: clusterId });
  }
  for (const it of items) { const { key, ...rest } = it; (byKey[key] || (byKey[key] = [])).push(rest); }

  // ---- door pots: one each side of every front door, edge 0.03-0.10 m off the wall, never on the road
  const rp = rngFor(43, 1);
  potSites.forEach((ps, k) => {
    const { f, side } = ps, key = POT_KEYS[Math.floor(hash01(k, 3) * POT_KEYS.length)], sc = 0.8 + hash01(k, 4) * 0.3, R = POT_RADIUS[key] * sc;
    const gap = POT_GAP_MIN + 0.01 + hash01(k, 5) * (POT_GAP_MAX - POT_GAP_MIN - 0.02), along = ps.corner ? (side < 0 ? 0.5 + R : f.len - 0.5 - R) : f.len / 2 + side * (Math.max(f.half, 0.5) + 0.2 + R);
    if (along < R + 0.2 || along > f.len - R - 0.2) return;
    const x = f.ax + f.ux * along + f.nx * (R + gap), z = f.az + f.uz * along + f.nz * (R + gap);
    const g = plantWallDist(x, z) - R; if (g < POT_GAP_MIN - 1e-6 || g > POT_GAP_MAX + 1e-6) return;
    if (!ok(x, z, WALL_GREEN_ROAD) || plantNearPaved(x, z, R) || nearGate(x, z) || nearAvoid(x, z) || near(x, z, 0.35)) return;
    remember(x, z); clusterId++;
    (byKey[key] || (byKey[key] = [])).push({ x, z, yaw: rp() * 6.2832, scale: sc, sp: 'pot', cl: clusterId, wg: 1, wp: 1 });
    out.pots++;
  });
  return out;
}
