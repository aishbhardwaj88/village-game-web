// Wall poster audit (7 Dec). Run: node tools/poster-audit.mjs [--list]   (pure node, no browser)
// Rebuilds the exact boxes the game registers: ~455 new-map houses (housesPlanData.json + assignHouses + buildHouse -> real facade/roof extents),
// shops (tmp/poster-after.json dump, which carries their zFront), civic boxes (civicPosterBoxes.js); runs layoutWallPosters on them and then tests
// EVERY placement's 4 corners against the TRUE solid wall face of its host building (independent of the layout's own model):
//   - flat: rollRad == 0 and the normal is exactly the wall's outward normal; offset 1..2.5 cm off the wall plane
//   - whole rectangle inside the wall's solid area: along the wall within [start+0.1, end-0.1] (house side walls end at the FACADE, info.zf, not the footprint front),
//     vertically between 0.5 m and wall top - 0.05 (house top = info.roofY)
//   - front face never; no corner (or the 3 cm in front of it) inside another building's box (wedged between buildings / across two walls)
import fs from 'node:fs';
import { layoutWallPosters } from '../src/kit/wallPosterLayout.js';
import { civicBoxesFromPlaces } from '../src/kit/civicPosterBoxes.js';
import { buildHouse } from '../src/kit/housesKit.js';
import { assignHouses } from '../src/kit/housesAssign.js';
import { rectCorners, ringsOverlap } from '../src/kit/housesPlan.js';
import { houseWallModel } from '../src/kit/houseWallModel.js';

const U = (p) => new URL('../' + p, import.meta.url);
const map = JSON.parse(fs.readFileSync(U('src/layout/mapData.json')));
const atlas = JSON.parse(fs.readFileSync(U('src/kit/wallPosterAtlas.json')));
const planData = JSON.parse(fs.readFileSync(U('src/kit/housesPlanData.json')));
const dump = JSON.parse(fs.readFileSync(U('tmp/poster-after.json')));
const listAll = process.argv.includes('--list');

// roads (same shape the game passes)
const segs = [];
for (const r of map.roads) for (let i = 0; i + 1 < r.pts.length; i++) segs.push({ a: r.pts[i], b: r.pts[i + 1], half: r.width / 2, kind: r.kind });
const roads = { segs, clearance(x, z) {
  let best = 1e9;
  for (const s of segs) {
    if (x < Math.min(s.a[0], s.b[0]) - 30 || x > Math.max(s.a[0], s.b[0]) + 30 || z < Math.min(s.a[1], s.b[1]) - 30 || z > Math.max(s.a[1], s.b[1]) + 30) continue;
    const dx = s.b[0] - s.a[0], dz = s.b[1] - s.a[1], L2 = dx * dx + dz * dz || 1;
    const t = Math.max(0, Math.min(1, ((x - s.a[0]) * dx + (z - s.a[1]) * dz) / L2));
    best = Math.min(best, Math.hypot(x - s.a[0] - dx * t, z - s.a[1] - dz * t) - s.half);
  }
  return best;
} };

// ---- houses, exactly as houses.js builds them ----
const plan = planData.rows.map(([i, x, z, ry, w, d, mud, road]) => ({ i, x, z, ry, w, d, mud: !!mud, road, front: [Math.sin(ry), Math.cos(ry)], corners: rectCorners(x, z, ry, w, d) }));
const drop = new Set();
for (let i = 0; i < plan.length; i++) for (let j = i + 1; j < plan.length; j++) {
  if (drop.has(i) || Math.abs(plan[i].x - plan[j].x) > 12 || Math.abs(plan[i].z - plan[j].z) > 12) continue;
  if (ringsOverlap(plan[i].corners, plan[j].corners, 0.1)) { /* reported, never dropped (25 Nov) */ }
}
const entries = assignHouses(plan);
const infos = new Map();
const houseBoxes = entries.map((e, i) => {
  const k = `${e.design}|${e.cw}|${e.cd}|${e.mirror ? 1 : 0}`;
  if (!infos.has(k)) infos.set(k, buildHouse(e.design, e.cw, e.cd, e.mirror).info);
  const info = infos.get(k);
  return { x: e.x, z: e.z, y: 0, ry: e.ry, w: e.w ?? e.cw * (e.sx || 1), d: e.d ?? e.cd * (e.sz || 1), seed: i, kind: 'house', ...houseWallModel(info, e.cd, e.sz || 1), _true: houseWallModel(info, e.cd, e.sz || 1) };
});
const shopBoxes = dump.boxes.filter((b) => b.kind === 'shop').map((b) => ({ ...b }));
const civicBoxes = civicBoxesFromPlaces(map.places || []);
const boxes = [...houseBoxes, ...shopBoxes, ...civicBoxes];
// the layout must run on what the game registers; the audit's own truth is kept apart (b._true for houses, b.zFront/b.h for the rest)
const reg = boxes.map((b) => { const { _true, ...r } = b; return r; });
if (process.argv.includes('--old')) reg.forEach((b) => { if (b.kind === 'house') { delete b.zFront; delete b.h; } }); // what the game registered before 7 Dec
const { placements, stats } = layoutWallPosters(reg, atlas.cells, { roads, places: map.places || [] });

// ---- audit ----
const off = [];
const wallOf = (b, p) => { // wall in local frame from the poster normal
  const c = Math.cos(b.ry), s = Math.sin(b.ry), nlx = p.nx * c - p.nz * s, nlz = p.nx * s + p.nz * c;
  if (Math.abs(nlz + 1) < 1e-3) return 'back'; if (Math.abs(nlx + 1) < 1e-3) return 'left'; if (Math.abs(nlx - 1) < 1e-3) return 'right'; if (Math.abs(nlz - 1) < 1e-3) return 'front'; return 'skew';
};
const inBox = (o, x, z, pad) => { const c = Math.cos(o.ry), s = Math.sin(o.ry), dx = x - o.x, dz = z - o.z; return Math.abs(dx * c - dz * s) < o.w / 2 - pad && Math.abs(dx * s + dz * c) < o.d / 2 - pad; };
const near = (b) => boxes.filter((o) => o !== b && Math.hypot(o.x - b.x, o.z - b.z) < 30);
const reasons = {};
for (const p of placements) {
  const b = boxes[p.bi], t = b._true || b, top = (t.h ?? b.h ?? 3.1), end = t.zFront ?? b.zFront ?? b.d / 2;
  const why = [];
  const wall = wallOf(b, p);
  if (wall === 'front' || wall === 'skew') why.push('on ' + wall + ' face');
  if (Math.abs(p.rollRad || 0) > 1e-6) why.push('tilted ' + (p.rollRad * 57.3).toFixed(1) + ' deg');
  const c = Math.cos(b.ry), s = Math.sin(b.ry), dx = p.cx - b.x, dz = p.cz - b.z, lx = dx * c - dz * s, lz = dx * s + dz * c;
  let along, lo, hi, offset;
  if (wall === 'back') { along = lx; lo = -b.w / 2; hi = b.w / 2; offset = -lz - b.d / 2; }
  else if (wall === 'left') { along = lz; lo = -b.d / 2; hi = end; offset = -lx - b.w / 2; }
  else if (wall === 'right') { along = lz; lo = -b.d / 2; hi = end; offset = lx - b.w / 2; }
  if (offset !== undefined) {
    if (offset < 0.01 || offset > 0.025) why.push('offset ' + offset.toFixed(3));
    const ew = p.w, eh = p.h; // roll is 0 here; with roll the half extents grow
    const ca = Math.abs(Math.cos(p.rollRad || 0)), sa = Math.abs(Math.sin(p.rollRad || 0)), hw = (p.w * ca + p.h * sa) / 2, hh = (p.w * sa + p.h * ca) / 2;
    if (along - hw < lo + 0.1 - 1e-6 || along + hw > hi - 0.1 + 1e-6) why.push('past wall end (' + (along - hw - lo).toFixed(2) + '/' + (hi - along - hw).toFixed(2) + ')');
    const y0 = p.bottomY - (b.y || 0), y1 = y0 + (p.h + hh * 2 - p.h) ; // bottom/top of the (rolled) rectangle about its centre
    const cyy = y0 + p.h / 2;
    if (cyy - hh < 0.5) why.push('too low'); if (cyy + hh > top - 0.05 + 1e-6) why.push('above wall top ' + top.toFixed(2));
    // corners vs other buildings: the 4 corners and the 3 cm in front of them
    const tx = -p.nz, tz = p.nx;
    const corner = (sx, sy) => ({ x: p.cx + tx * sx * hw + p.nx * 0.03, z: p.cz + tz * sx * hw + p.nz * 0.03 });
    for (const o of near(b)) for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, 0]]) { const q = corner(sx, sy); if (inBox(o, q.x, q.z, 0.02)) { why.push('corner inside another building'); sx = 9; break; } }
  }
  if (why.length) { off.push({ id: p.id, bi: p.bi, kind: b.kind || 'house', why }); for (const w of why) { const k = w.replace(/[-\d.\/() ]+/g, ' ').trim().slice(0, 40); reasons[k] = (reasons[k] || 0) + 1; } }
}
console.log(`boxes ${boxes.length} (houses ${houseBoxes.length}, shops ${shopBoxes.length}, civic ${civicBoxes.length}); placements ${placements.length}`);
console.log(`OFFENDERS ${off.length}`, reasons);
if (listAll) off.slice(0, 60).forEach((o) => console.log(' ', o.id, 'box', o.bi, o.kind, o.why.join('; ')));
process.exit(off.length ? 1 : 0);
