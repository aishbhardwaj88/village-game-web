// Lane-graph check (3 Dec, traffic task 2): builds src/laneGraph.js from the real road data and checks
// (1) node counts by type (X crossings, T meetings, joins, dead ends), (2) every road lane keeps one direction (no mid-road U-flip:
// consecutive headings never turn more than 60 deg) and sits on the LEFT of its road's travel direction, (3) every road lane has a way
// on (next connector) and every connector leads to a road lane, (4) U-turn connectors exist only at dead ends,
// (5) every lane and connector sample lies on a road band (0.3 m tolerance). Prints counts and "FAIL count: N".
// Usage: node tools/lane-graph-check.mjs
import fs from 'node:fs';
import { buildLaneGraph, sampleLane, nearestLane } from '../src/laneGraph.js';
const mapData = JSON.parse(fs.readFileSync(new URL('../src/layout/mapData.json', import.meta.url)));
const bands = [];
for (const r of mapData.roads) for (let i = 0; i + 1 < r.pts.length; i++) bands.push({ a: r.pts[i], b: r.pts[i + 1], half: (r.width || 4) / 2 });
{ const cx = 602.9, cz = 19.9, R = 9.5, hw = 3.5; for (let i = 0; i < 40; i++) { const a0 = (i / 40) * Math.PI * 2, a1 = ((i + 1) / 40) * Math.PI * 2; bands.push({ a: [cx + Math.cos(a0) * R, cz + Math.sin(a0) * R], b: [cx + Math.cos(a1) * R, cz + Math.sin(a1) * R], half: hw }); } } // 4 Dec: the chauraha ring carriageway the lane graph now drives round (src/laneGraph.js withChauraha)
const dist = (x, z, s) => { const dx = s.b[0] - s.a[0], dz = s.b[1] - s.a[1], L2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - s.a[0]) * dx + (z - s.a[1]) * dz) / L2)); return Math.hypot(x - (s.a[0] + dx * t), z - (s.a[1] + dz * t)); };
const onRoad = (x, z) => bands.some((s) => dist(x, z, s) <= s.half + 0.3);
const g = buildLaneGraph();
let fail = 0; const bad = (m) => { fail++; if (fail <= 25) console.log('FAIL', m); };
const byType = {}; for (const n of g.nodes) byType[n.type] = (byType[n.type] || 0) + 1;
let flips = 0, offRoad = 0;
for (const l of g.roadLanes) {
  for (let i = 2; i < l.pts.length; i++) {
    const a = l.pts[i - 2], b = l.pts[i - 1], c = l.pts[i], d1 = [b[0] - a[0], b[1] - a[1]], d2 = [c[0] - b[0], c[1] - b[1]];
    const cos = (d1[0] * d2[0] + d1[1] * d2[1]) / ((Math.hypot(...d1) * Math.hypot(...d2)) || 1);
    if (cos < 0.5) { flips++; bad(`lane ${l.id} (${l.roadId}) heading flips at sample ${i}`); break; }
  }
  const p = g.paths.find((q) => q.id === l.roadId), m = sampleLane(l, l.len / 2);
  // left-of-travel: road direction at the lane midpoint, lane point must be on its left
  let best = null; for (let i = 1; i < p.pts.length; i++) { const s = { a: p.pts[i - 1], b: p.pts[i], half: 0 }, d = dist(m.x, m.z, s); if (!best || d < best.d) best = { d, s }; }
  const rx = (best.s.b[0] - best.s.a[0]) * l.dir, rz = (best.s.b[1] - best.s.a[1]) * l.dir;
  if ((m.x - best.s.a[0]) * rz - (m.z - best.s.a[1]) * rx <= 0) bad(`lane ${l.id} (${l.roadId}) not on the left of travel`);
  if (!l.next.length) bad(`lane ${l.id} (${l.roadId}) has no way on at node ${l.to.id}`);
}
for (const c of g.connectors) {
  if (c.next.length !== 1 || c.next[0].kind !== 'road') bad(`connector ${c.id} does not lead to a road lane`);
  if (c.turn === 'uturn' && c.from.type !== 'end') { flips++; bad(`connector ${c.id} U-turn at a ${c.from.type} node`); }
}
for (const l of g.lanes) for (let s = 0; s <= l.len; s += 1) { const q = sampleLane(l, s); if (!onRoad(q.x, q.z)) { offRoad++; bad(`${l.kind} ${l.id} (${l.roadId || l.turn} @node ${l.from.id}) off road at s=${s}`); break; } }
const turns = {}; for (const c of g.connectors) turns[c.turn] = (turns[c.turn] || 0) + 1;
const h = nearestLane(g, g.roadLanes[0].pts[3][0], g.roadLanes[0].pts[3][1], { yaw: sampleLane(g.roadLanes[0], 3).yaw });
if (!h || h.lane !== g.roadLanes[0]) bad('nearestLane did not return the lane it was sampled from');
console.log(`roads: ${g.paths.length}  nodes: ${g.nodes.length} ${JSON.stringify(byType)}  T ends (road end on another road's side): ${g.nodes.reduce((t, n) => t + n.tEnds, 0)}`);
console.log(`road lanes: ${g.roadLanes.length} (${g.roadLanes.reduce((t, l) => t + l.len, 0).toFixed(0)} m)  connectors: ${g.connectors.length} ${JSON.stringify(turns)}`);
console.log(`mid-road U-flips: ${flips}  lanes off road: ${offRoad}`);
for (const n of g.nodes) if (n.type !== 'join') console.log(`  node ${n.id} ${n.type} (${n.x.toFixed(0)}, ${n.z.toFixed(0)}) r=${n.radius.toFixed(1)} ${n.roads.join(' + ')}`);
console.log(`FAIL count: ${fail}`);
process.exit(fail ? 1 : 0);
