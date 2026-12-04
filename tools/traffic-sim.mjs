// Traffic sim (3 Dec, traffic task 3): runs the real traffic core (src/roamingTraffic.js createTrafficCore) on the real lane graph, headless,
// for 2 simulated minutes with the in-game vehicle count (8). Spawns (as in game) on road lanes; no player. Checks every 0.05 s:
//  - oriented-box (SAT) footprint overlaps between any two vehicles, (2) any vehicle stopped > 15 s, (3) vehicle centre off the road bands (lane-off).
// Usage: node tools/traffic-sim.mjs [seed] [minutes] [vehicles, default 8]
// OBST=node|lane: a STATIONARY player (r 0.45) stands in the busiest junction (node centre) or in its busiest incoming lane 4 m before it, all run.
//   Adds checks: (4) any vehicle footprint touching the player circle, and the > 15 s stop check stays on (no queue may wait behind a standing player).
import fs from 'node:fs';
import { buildLaneGraph, sampleLane } from '../src/laneGraph.js';
const BUSY0 = /^(main_road|ring_road|cross_road|highway|.*bazaar.*|.*chauraha.*)/i;
import { createTrafficCore } from '../src/roamingTraffic.js';
const seed0 = +(process.argv[2] || 7), minutes = +(process.argv[3] || 2), N = +(process.argv[4] || 8), DT = 0.05;
const mapData = JSON.parse(fs.readFileSync(new URL('../src/layout/mapData.json', import.meta.url)));
const bands = []; for (const r of mapData.roads) for (let i = 0; i + 1 < r.pts.length; i++) bands.push({ a: r.pts[i], b: r.pts[i + 1], half: (r.width || 4) / 2 });
{ const cx = 602.9, cz = 19.9, R = 9.5, hw = 3.5; for (let i = 0; i < 40; i++) { const a0 = (i / 40) * Math.PI * 2, a1 = ((i + 1) / 40) * Math.PI * 2; bands.push({ a: [cx + Math.cos(a0) * R, cz + Math.sin(a0) * R], b: [cx + Math.cos(a1) * R, cz + Math.sin(a1) * R], half: hw }); } } // 4 Dec: the chauraha ring carriageway the lane graph now drives round (src/laneGraph.js withChauraha)
const dist = (x, z, s) => { const dx = s.b[0] - s.a[0], dz = s.b[1] - s.a[1], L2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - s.a[0]) * dx + (z - s.a[1]) * dz) / L2)); return Math.hypot(x - (s.a[0] + dx * t), z - (s.a[1] + dz * t)); };
const onRoad = (x, z) => bands.some((s) => dist(x, z, s) <= s.half + 0.5); // 0.5 m: one inner_loop corner of the lane graph sits 0.41 m past the drawn band
let sd = seed0; const rnd = () => { sd = (sd * 1664525 + 1013904223) >>> 0; return sd / 4294967296; };
const g = buildLaneGraph(), core = createTrafficCore(g, rnd);
let OB = null;
if (process.env.OBST) {
  const busy = (n) => n.incoming.reduce((t, l) => t + (BUSY0.test(String(l.roadId)) ? 3 : 1), 0) * 10 + n.incoming.length;
  const node = g.nodes.filter((n) => n.incoming.length >= 3).sort((a, b) => busy(b) - busy(a))[0];
  if (process.env.OBST === 'lane') { const ln = node.incoming.filter((l) => l.kind === 'road').sort((a, b) => b.width - a.width)[0], q = sampleLane(ln, Math.max(0, ln.len - 4)); OB = { id: 'player', x: q.x, z: q.z, r: 0.45 }; }
  else OB = { id: 'player', x: node.x, z: node.z, r: 0.45 };
}
const SPECS = [{ len: 1.7, wid: 0.6, c: [2, 3] }, { len: 2.1, wid: 0.8, c: [4, 6] }, { len: 2.0, wid: 0.7, c: [4, 6] }, { len: 2.6, wid: 1.4, c: [3, 5] }, { len: 2.7, wid: 1.4, c: [3, 5] }];
const BUSY = /^(main_road|ring_road|cross_road|highway|.*bazaar.*|.*chauraha.*)/i;
const lanes = g.roadLanes.filter((l) => l.len >= 8), wts = lanes.map((l) => l.len * (BUSY.test(String(l.roadId)) ? 3 : 1)), wsum = wts.reduce((a, b) => a + b, 0);
function spawnOne() {
  for (let t = 0; t < 200; t++) {
    let r = rnd() * wsum, i = 0; for (; i < lanes.length - 1; i++) { if (r < wts[i]) break; r -= wts[i]; }
    const sp = SPECS[Math.floor(rnd() * SPECS.length)], l = lanes[i];
    if (core.tryAdd({ len: sp.len, wid: sp.wid, cruise: sp.c[0] + rnd() * (sp.c[1] - sp.c[0]) }, l, 3 + rnd() * (l.len - 6))) return true;
  } return false;
}
while (core.vehicles.length < N) if (!spawnOne()) break;
if (process.env.BROKEN) for (let i = 0; i < +process.env.BROKEN; i++) { core.vehicles[i].cruise = 0; core.vehicles[i].speed = 0; } // broken-down vehicles: tests overtaking and waiting (they are never deleted)
const corners = (v) => { const fx = Math.sin(v.yaw), fz = Math.cos(v.yaw), rx = -fz, rz = fx; return [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([a, b]) => [v.x + fx * v.hl * a + rx * v.hw * b, v.z + fz * v.hl * a + rz * v.hw * b]); };
function overlap(a, b) {
  const A = corners(a), B = corners(b);
  for (const P of [A, B]) for (let i = 0; i < 4; i++) {
    const p = P[i], q = P[(i + 1) % 4], nx = q[1] - p[1], nz = -(q[0] - p[0]);
    let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9;
    for (const c of A) { const d = c[0] * nx + c[1] * nz; a0 = Math.min(a0, d); a1 = Math.max(a1, d); }
    for (const c of B) { const d = c[0] * nx + c[1] * nz; b0 = Math.min(b0, d); b1 = Math.max(b1, d); }
    if (a1 <= b0 || b1 <= a0) return false;
  } return true;
}
let touches = 0, minObs = 1e9, overlaps = 0, maxStop = 0, off = 0, steps = Math.round(minutes * 60 / DT), pairs = new Set(), offs = new Set(), maxStopWho = null, moved = 0;
const startPos = new Map(core.vehicles.map((v) => [v.id, [v.x, v.z]])); let travelled = 0;
for (let k = 0; k < steps; k++) {
  core.step(DT, OB);
  const vs = core.vehicles;
  if (process.env.DBGOB && k % 20 === 0) for (const q of vs) if (q.stopT > 8) console.log('STUCK', (k*DT).toFixed(1), q.id, q.lane.kind, q.lane.turn, 'w', q.lane.width, 'lat', q.lat.toFixed(2), '->', q.latTarget.toFixed(2), 'pass', !!q.pass, 'obsT', q.obsT.toFixed(1), 'hw', q.hw, 'holds', q.holds && q.holds.id, 'pos', q.x.toFixed(1), q.z.toFixed(1), 'yaw', q.yaw.toFixed(2));
  if (process.env.TR && k * DT < 4.4) { const q = vs.find((x) => x.id === +process.env.TR); if (q && k % 4 === 0) console.log('TR', (k*DT).toFixed(2), q.lane.kind, q.lane.id, 'from', q.lane.from.id, 'to', q.lane.to.id, 's', q.s.toFixed(2), '/', q.lane.len.toFixed(1), 'sp', q.speed.toFixed(2), 'holds', q.holds && q.holds.id, 'qnode', q.qnode && q.qnode.id); }
  for (let i = 0; i < vs.length; i++) {
    const v = vs[i]; travelled += v.speed * DT;
    if (v.stopT > maxStop) { maxStop = v.stopT; maxStopWho = `${v.lane.roadId || v.lane.turn}@${v.x.toFixed(0)},${v.z.toFixed(0)}`; }
    if (!onRoad(v.x, v.z)) { off++; if (offs.size < 5) offs.add(`${v.id}@${v.x.toFixed(0)},${v.z.toFixed(0)} t=${(k * DT).toFixed(0)} ${v.lane.kind} ${v.lane.roadId || v.lane.turn} s=${v.s.toFixed(1)}/${v.lane.len.toFixed(1)}`); }
    if (OB) { const fx = Math.sin(v.yaw), fz = Math.cos(v.yaw), dx = OB.x - v.x, dz = OB.z - v.z, a = Math.max(-v.hl, Math.min(v.hl, dx * fx + dz * fz)), b = Math.max(-v.hw, Math.min(v.hw, dx * -fz + dz * fx)); const cx = v.x + fx * a - fz * b, cz = v.z + fz * a + fx * b; const d = Math.hypot(OB.x - cx, OB.z - cz); if (d < OB.r) touches++; if (d < minObs) minObs = d; }
    for (let j = i + 1; j < vs.length; j++) if (overlap(v, vs[j])) { overlaps++; const key = `${v.id}-${vs[j].id}`; if (process.env.DBG && pairs.size < 2) console.log('DBG', (k*DT).toFixed(2), [v, vs[j]].map((q) => `#${q.id} ${q.lane.kind} from=${q.lane.from.id} to=${q.lane.to.id} s=${q.s.toFixed(1)}/${q.lane.len.toFixed(1)} sp=${q.speed.toFixed(1)} holds=${q.holds && q.holds.id} hl=${q.hl} plan=${q.plan.map((l)=>l.id).join(',')}`).join('  ||  '));
    if (pairs.size < 6) pairs.add(`${key}@${v.x.toFixed(0)},${v.z.toFixed(0)} t=${(k * DT).toFixed(0)} lanes ${v.lane.kind}/${vs[j].lane.kind}`); }
  }
}
console.log(`seed ${seed0}  ${minutes} min  vehicles ${core.vehicles.length}  roads ${g.paths.length} nodes ${g.nodes.length}`);
console.log(`footprint overlaps (vehicle-pair steps): ${overlaps} ${[...pairs].join(' | ')}`);
console.log(`max continuous stop: ${maxStop.toFixed(1)} s (${maxStopWho})   > 15 s: ${maxStop > 15 ? 'YES' : 'none'}`);
console.log(`lane-off steps: ${off} ${[...offs].join(' | ')}`);
console.log(`grants ${core.stats.grants}  watchdog releases ${core.stats.watchdog}  overtakes ${core.stats.overtakes}  total distance ${travelled.toFixed(0)} m`);
if (OB) console.log(`stationary player at ${OB.x.toFixed(1)},${OB.z.toFixed(1)} (${process.env.OBST}): touches ${touches}  closest vehicle edge ${minObs.toFixed(2)} m  passes ${core.stats.passes || 0}`);
const bad = touches > 0 || overlaps > 0 || (maxStop > 15 && !process.env.BROKEN) || off > 0; console.log(bad ? 'FAIL' : 'PASS'); process.exit(bad ? 1 : 0);
