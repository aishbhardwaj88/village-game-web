/**
 * Plant surface gate (art director bug list row 20, 8 Dec 2026): nothing that grows (flower, shrub, creeper, tuft, weed, tulsi, marigold, hedge) may stand on concrete,
 * tarmac, paving, a plinth top, platform, step, courtyard slab, bus-stand / petrol apron or weighbridge yard. Pots on a platform are exempt (callers skip pot keys).
 * Pure data and maths over the layout and the ground-zone rules (src/groundZones.js zoneAt floor layers + paved ground rings), so tools/plant-surface-check.mjs runs the same code in node.
 * Use: `plantOnPaved(x, z)` -> null when the spot is soil, else a short reason string. `plantSoilFilter(items)` drops paved items from a list of {x, z}.
 */
import { zoneAt, ZONES } from './groundZones.js';
import { getObjects } from './layout/layout.js';
import { PAVED_GROUND, inRing } from './cropGuard.js';
import { MAP_COMPOUND_WALLS } from './mapCompoundWalls.js';
import { onPlatform, platformList } from './platforms.js';
import HOUSES_PLAN from './kit/housesPlanData.json' with { type: 'json' };

const FLOOR = new Set(ZONES.filter((z) => z.floor).map((z) => z.id));
let RINGS = null;
const rings = () => RINGS || (RINGS = getObjects('ground').filter((o) => o.rings && o.rings[0] && PAVED_GROUND.test((o.label.split('|')[1] || o.label).trim()) && !/bank/i.test(o.label)).map((o) => {
  const rg = o.rings[0], xs = rg.map((q) => q[0]), zs = rg.map((q) => q[1]);
  return { id: o.label, rg, bb: [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)] };
}));

export function plantOnPaved(x, z) {
  const zid = zoneAt(x, z);
  if (FLOOR.has(zid)) return 'floor zone ' + ZONES[zid].name;
  for (const q of rings()) { const b = q.bb; if (x < b[0] || x > b[2] || z < b[1] || z > b[3]) continue; if (inRing(q.rg, x, z)) return 'paved ground ' + q.id; }
  return null;
}
export const plantSoilFilter = (items) => items.filter((p) => !plantOnPaved(p.x, p.z));
/** 9 Dec: like plantOnPaved but with a 0.15 m margin (a plant 3 mm inside the soil side of a forecourt edge still drew its leaves and pot over the slab: zinnia at 559.52, 11.5 in the live audit). */
export function plantNearPaved(x, z, m = 0.15) { return onPlatform(x, z) || plantOnPaved(x, z) || plantOnPaved(x + m, z) || plantOnPaved(x - m, z) || plantOnPaved(x, z + m) || plantOnPaved(x, z - m); }
/** Ground pots (matka, cooking pot, urn, planter) stand within 0.15 m of a wall (or inside a shed) or are dropped: never loose on open ground (9 Dec rows 40/41). */
export const GROUND_POT_KEY = /matka|cooking_pot|urn|planter|handi/i;
export const groundPotOk = (x, z) => plantWallDist(x, z) <= PLANT_WALL_MAX;
/** 9 Dec row 44: a pot of radius r (default 0.22 m) stands with its OUTER EDGE at most 0.10 m off a wall (centre <= r + 0.10; the centre-based 0.15 m gate above is stricter for slim pots). */
export const potWallOk = (x, z, r = 0.22) => plantWallDist(x, z) <= r + 0.10 + 1e-6;
export const groundPotFilter = (items) => items.filter((p) => groundPotOk(p.x, p.z));
/** Slim model keys that are living plants (pots, planters excluded: a pot on a platform is allowed). */
export const PLANT_KEY = /hibisc|zinnia|flower|plant|bush|shrub|marigold|(^|_)rose(_|$)|tulsi|grass|hedge|creeper|vine|jasmine|bougainv/i;
export const isLivePlantKey = (k) => PLANT_KEY.test(k) && !/pot|planter/i.test(k);

/**
 * 9 Dec order (art director, BUG_BASH 40/41): NO plant of any kind more than 0.5 ft (0.15 m) from a wall or building face. A plant centre stands 0.04-0.15 m from the
 * wall SURFACE: a house rectangle, a real footprint box (layout rect, shopRects.json), a map building ring (outer face, plinth included) or a yard wall (centre line minus its
 * 0.15 m half thickness, the collider box of mapCompoundWalls.js). `plantWallOk` is the gate every hand-placed / non-cluster living plant passes (slim rows, small shrubs, garden beds);
 * the rule-based clusters of plantClusters.js apply the same numbers. Not vouched = dropped, never moved. Field crops in farm fields and trees are not plants for this rule.
 */
export const PLANT_WALL_MIN = 0.04, PLANT_WALL_MAX = 0.15, WALL_HALF = 0.15;
let WALLSRC = null;
const wallSrc = () => WALLSRC || (WALLSRC = {
  houses: (() => { const open = new Set(); for (const e of platformList()) if (e.kind === 'house' && e.otla && e.pots) open.add(e.id); return HOUSES_PLAN.rows.map((r) => ({ x: r[1], z: r[2], ry: r[3], w: r[4], d: r[5], openFront: open.has(r[0]) })); })(), // 8 Dec late: only a front with a built, exposed otla (A-D, G, H) is not a wall; E's stair dwarf wall and F's boundary wall are
  rects: getObjects().filter((o) => o.rect && o.rect.w > 0 && !/Signboard|flag|Flag|stone|pedestal/i.test(o.label)).map((o) => ({ x: o.rect.cx, z: o.rect.cz, ry: o.rect.ry, w: o.rect.w, d: o.rect.d })),
  rings: getObjects('solids').filter((o) => o.rings && o.rings[0] && o.h >= 2.2 && !/Signboard|flag|Flag|cart|Cart|stone|pedestal|shelter|Bus stop/i.test(o.label)).map((o) => ({ rg: o.rings[0] })),
  segs: MAP_COMPOUND_WALLS.flatMap((wl) => wl.lines.flatMap((line) => line.slice(0, -1).map((a, i) => [a[0] + 600, a[1], line[i + 1][0] + 600, line[i + 1][1]]))),
});
const segDist = (rg, closed, x, z) => { let b = 1e9; const n = closed ? rg.length : rg.length - 1; for (let i = 0; i < n; i++) { const [ax, az] = rg[i], [bx, bz] = rg[(i + 1) % rg.length], dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L2)); b = Math.min(b, Math.hypot(x - ax - dx * t, z - az - dz * t)); } return b; };
/** Distance (m) from (x, z) to the nearest wall surface or building face; 0 inside a building; 1e9 when nothing is within 20 m. */
export function plantWallDist(x, z) {
  const S = wallSrc(); let b = 1e9;
  const rect = (h) => { const dx = x - h.x, dz = z - h.z, rr = Math.hypot(h.w, h.d) / 2 + 1; if (dx * dx + dz * dz > rr * rr) return; const c = Math.cos(h.ry), sn = Math.sin(h.ry), lx = dx * c - dz * sn, lz = dx * sn + dz * c; b = Math.min(b, Math.hypot(Math.max(0, Math.abs(lx) - h.w / 2), Math.max(0, Math.abs(lz) - h.d / 2))); };
  for (const h of S.houses) { const dx = x - h.x, dz = z - h.z; if (dx * dx + dz * dz < (Math.hypot(h.w, h.d) / 2 + 1) ** 2) { const c = Math.cos(h.ry), sn = Math.sin(h.ry), lx = dx * c - dz * sn, lz = dx * sn + dz * c; if (h.openFront && lz > h.d / 2 - 0.05 && Math.abs(lx) < h.w / 2 + 0.25) continue; } rect(h); } // 8 Dec 8:40 PM: a house's FRONT edge is its raised platform (otla) and steps, not a wall: no unpotted plant stands against it (it looked like growing out of the platform); only potted plants on the platform (newHouseSites.js)
  for (const h of S.rects) rect(h);
  for (const q of S.rings) { const rg = q.rg; if (!q.bb) { const xs = rg.map((p) => p[0]), zs = rg.map((p) => p[1]); q.bb = [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)]; } const bb = q.bb; if (x < bb[0] - 20 || x > bb[2] + 20 || z < bb[1] - 20 || z > bb[3] + 20) continue; b = Math.min(b, inRing(rg, x, z) ? 0 : segDist(rg, true, x, z)); }
  for (const [ax, az, bx, bz] of S.segs) { if (x < Math.min(ax, bx) - 20 || x > Math.max(ax, bx) + 20 || z < Math.min(az, bz) - 20 || z > Math.max(az, bz) + 20) continue; b = Math.min(b, Math.max(0, segDist([[ax, az], [bx, bz]], false, x, z) - WALL_HALF)); }
  return b;
}
/** 8 Dec 9 PM: also never on / within 0.3 m of any platform (src/platforms.js): unpotted plants grow on earth only, platforms carry pots only. */
export const plantWallOk = (x, z) => { const d = plantWallDist(x, z); return d >= PLANT_WALL_MIN && d <= PLANT_WALL_MAX && !onPlatform(x, z); };
/** 9 Dec row 42 (BUG_BASH): a FIELD crop (chilli, tomato, cabbage, maize, wheat bed) that stands in a lane or yard strip is not in a farm field: true when the spot is inside / against a building, or has a wall or building face within `reach` m on two sides roughly opposite each other (a lane between two walls). Callers drop such crops (never move them). */
export function inWallCorridor(x, z, reach = 4.5) {
  const d = plantWallDist(x, z);
  if (d >= reach) return false;
  if (d < 0.5) return true;
  const hits = [];
  for (let a = 0; a < 16; a++) { const t = a * Math.PI / 8; if (plantWallDist(x + Math.cos(t) * reach, z + Math.sin(t) * reach) < 0.4) hits.push(t); }
  return hits.some((a) => hits.some((b) => { let q = Math.abs(a - b); q = Math.min(q, 2 * Math.PI - q); return q > 2.0; }));
}
/** Keeps only the {x, z} items stood against a wall (0.04-0.15 m off its surface). */
export const plantWallFilter = (items) => items.filter((p) => plantWallOk(p.x, p.z));

/** Read-only hook for tools/live-plant-audit.mjs (headless audit of the live scene): the same wall / paving / field data the placement code uses. */
let FIELDS = null;
const fieldRingsLive = () => FIELDS || (FIELDS = getObjects('crops').filter((o) => /new_field/.test(o.label) && o.rings && o.rings[0]).map((o) => o.rings[0]));
if (typeof window !== 'undefined') window.__plantSurface = { plantWallDist, plantOnPaved, plantInField: (x, z) => fieldRingsLive().some((rg) => inRing(rg, x, z) || segDist(rg, true, x, z) <= 1.5) };
