/**
 * Platform footprints (8 Dec 2026, art director: "plants without a pot are still resting on the concrete platforms outside houses").
 * ONE list of every raised front platform the game builds. Houses: the REAL otla slab box of each design (DESIGN_GEOM in kit/housesKit.js: inset, depth, top; none for E),
 * scaled by the house's footprint scale (sx, sz) exactly as the builder scales it, local box lx in [-w/2 + inset*sx, w/2 - inset*sx], lz in [hd - strip*sz, hd - strip*sz + depth*sz], top = real height.
 * Shop / civic rects keep a conservative front strip (min(1.1, 0.16 d), no pots ever). Pure maths, so tools run the same code in node. `platformDist(x, z)` is 0 on a platform, else the distance
 * to the nearest one. plantSurface.js uses it so NO unpotted plant (any source: scatter, clusters, wall greenery, slim rows, props, beds) stands on or within
 * PLATFORM_MARGIN of a platform edge: only potted plants (kit/newHouseSites.js) go on platforms.
 */
import { getObjects } from './layout/layout.js';
import { assignHouses } from './kit/housesAssign.js';
import { DESIGN_GEOM } from './kit/housesKit.js';
import { rectCorners } from './kit/housesPlan.js';
import HOUSES_PLAN from './kit/housesPlanData.json' with { type: 'json' };

export const PLATFORM_MARGIN = 0.3;
let LIST = null;
export function platformList() {
  if (LIST) return LIST;
  const plan = HOUSES_PLAN.rows.map(([i, x, z, ry, w, d, mud, road]) => ({ i, x, z, ry, w, d, mud: !!mud, road, front: [Math.sin(ry), Math.cos(ry)], corners: rectCorners(x, z, ry, w, d) }));
  LIST = [];
  const roadOf = {}; for (const r of plan) roadOf[r.i] = r.road;
  for (const e of assignHouses(plan)) {
    const g = DESIGN_GEOM[e.design], sx = e.sx || 1, sz = e.sz || 1, o = g.otla, zf = e.d / 2 - g.strip * sz;
    LIST.push({ kind: 'house', id: e.i, design: e.design, road: roadOf[e.i], x: e.x, z: e.z, ry: e.ry, w: e.w, d: e.d, strip: g.strip * sz, pots: g.pots,
      otla: o ? { x0: -e.w / 2 + o.inset * sx, x1: e.w / 2 - o.inset * sx, z0: zf, z1: zf + o.depth * sz, top: o.top } : null }); // E builds no otla: no platform at all
  }
  for (const o of getObjects()) if (o.rect && o.rect.w >= 2.5 && o.rect.d >= 2.5 && !/cart|shelter|stand|Signboard|flag|stone|pedestal|house|Mud house|kiosk|gumti|stall|shed/i.test(o.label)) LIST.push({ kind: 'rect', id: o.label, x: o.rect.cx, z: o.rect.cz, ry: o.rect.ry, w: o.rect.w, d: o.rect.d, strip: Math.min(1.1, 0.16 * o.rect.d), pots: false, otla: { x0: -o.rect.w / 2, x1: o.rect.w / 2, z0: o.rect.d / 2 - Math.min(1.1, 0.16 * o.rect.d), z1: o.rect.d / 2, top: 0.3 } });
  return LIST;
}
/** Distance (m) to the nearest platform; 0 on one; 1e9 when none within ~14 m. */
export function platformDist(x, z) {
  let b = 1e9;
  for (const p of platformList()) {
    const dx = x - p.x, dz = z - p.z; if (Math.abs(dx) > 14 || Math.abs(dz) > 14) continue;
    const o = p.otla; if (!o) continue;
    const c = Math.cos(p.ry), s = Math.sin(p.ry), lx = dx * c - dz * s, lz = dx * s + dz * c;
    b = Math.min(b, Math.hypot(Math.max(0, o.x0 - lx, lx - o.x1), Math.max(0, o.z0 - lz, lz - o.z1)));
  }
  return b;
}
export const onPlatform = (x, z, m = PLATFORM_MARGIN) => platformDist(x, z) < m;
/** The built otla (house platform) whose slab box contains (x, z) within `m` metres, or null. Pots stand only here. */
export function otlaAt(x, z, m = 0.02) {
  for (const p of platformList()) {
    const o = p.otla; if (!o || p.kind !== 'house') continue;
    const dx = x - p.x, dz = z - p.z; if (Math.abs(dx) > 14 || Math.abs(dz) > 14) continue;
    const c = Math.cos(p.ry), s = Math.sin(p.ry), lx = dx * c - dz * s, lz = dx * s + dz * c;
    if (lx >= o.x0 - m && lx <= o.x1 + m && lz >= o.z0 - m && lz <= o.z1 + m) return p;
  }
  return null;
}
