/**
 * Platform footprints (8 Dec 2026, art director: "plants without a pot are still resting on the concrete platforms outside houses").
 * ONE list of every raised front platform (otla + steps) the game builds: each house's front strip (design strip depth x its size scale, kit/housesKit.js) and the
 * front strip of shop / civic rects (min(1.1, 0.16 d)). Pure maths, so tools run the same code in node. `platformDist(x, z)` is 0 on a platform, else the distance
 * to the nearest one. plantSurface.js uses it so NO unpotted plant (any source: scatter, clusters, wall greenery, slim rows, props, beds) stands on or within
 * PLATFORM_MARGIN of a platform edge: only potted plants (kit/newHouseSites.js) go on platforms.
 */
import { getObjects } from './layout/layout.js';
import { assignHouses } from './kit/housesAssign.js';
import { rectCorners } from './kit/housesPlan.js';
import HOUSES_PLAN from './kit/housesPlanData.json' with { type: 'json' };

export const PLATFORM_MARGIN = 0.3;
const STRIP = { A: 1.3, B: 1.3, C: 1.3, D: 1.3, G: 1.15, H: 1.15, E: 1.05, F: 2.3 };
let LIST = null;
export function platformList() {
  if (LIST) return LIST;
  const plan = HOUSES_PLAN.rows.map(([i, x, z, ry, w, d, mud, road]) => ({ i, x, z, ry, w, d, mud: !!mud, road, front: [Math.sin(ry), Math.cos(ry)], corners: rectCorners(x, z, ry, w, d) }));
  LIST = [];
  const roadOf = {}; for (const r of plan) roadOf[r.i] = r.road;
  for (const e of assignHouses(plan)) LIST.push({ kind: 'house', id: e.i, design: e.design, road: roadOf[e.i], x: e.x, z: e.z, ry: e.ry, w: e.w, d: e.d, strip: (STRIP[e.design] || 1.3) * (e.sz || 1) });
  for (const o of getObjects()) if (o.rect && o.rect.w >= 2.5 && o.rect.d >= 2.5 && !/cart|shelter|stand|Signboard|flag|stone|pedestal|house|Mud house|kiosk|gumti|stall|shed/i.test(o.label)) LIST.push({ kind: 'rect', id: o.label, x: o.rect.cx, z: o.rect.cz, ry: o.rect.ry, w: o.rect.w, d: o.rect.d, strip: Math.min(1.1, 0.16 * o.rect.d) });
  return LIST;
}
/** Distance (m) to the nearest platform; 0 on one; 1e9 when none within ~14 m. */
export function platformDist(x, z) {
  let b = 1e9;
  for (const p of platformList()) {
    const dx = x - p.x, dz = z - p.z; if (Math.abs(dx) > 14 || Math.abs(dz) > 14) continue;
    const c = Math.cos(p.ry), s = Math.sin(p.ry), lx = dx * c - dz * s, lz = dx * s + dz * c, hd = p.d / 2;
    b = Math.min(b, Math.hypot(Math.max(0, Math.abs(lx) - p.w / 2), Math.max(0, Math.max(hd - p.strip - lz, lz - hd))));
  }
  return b;
}
export const onPlatform = (x, z, m = PLATFORM_MARGIN) => platformDist(x, z) < m;
