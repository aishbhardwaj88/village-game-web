#!/usr/bin/env node
/** Pure-node check (lane L4): (a) no lane sample lies inside a no-vehicle zone; (b) rise along every lane at 0.5 m steps stays <= the motor limit except on declared ramps. */
import { buildLaneGraph, sampleLane } from '../src/laneGraph.js';
import { noVehicleAt, zoneHeightAt, STEP_LIMIT, RAMPS } from '../src/noVehicle.js';
const g = buildLaneGraph();
const inRamp = (x, z) => RAMPS.some((q) => x >= q.minX && x <= q.maxX && z >= q.minZ && z <= q.maxZ);
let samples = 0; const inside = new Map(), near = new Map(), rises = [];
for (const lane of g.lanes) {
  let prev = null;
  for (let s = 0; s <= lane.len; s += 0.5) {
    const p = sampleLane(lane, s); samples++;
    const h = zoneHeightAt(p.x, p.z);
    const zn = noVehicleAt(p.x, p.z, 0);
    if (zn) inside.set(`${lane.id} ${zn.id}`, `(${p.x.toFixed(1)}, ${p.z.toFixed(1)})`);
    let bz = null; for (let k = 0; k < 8 && !bz; k++) bz = noVehicleAt(p.x + Math.cos(k * 0.785), p.z + Math.sin(k * 0.785), STEP_LIMIT.motor); // 1 m = typical vehicle half-width
    if (bz) near.set(`${lane.id} ${bz.id}`, `(${p.x.toFixed(1)}, ${p.z.toFixed(1)})`);
    if (prev !== null && Math.abs(h - prev.h) > STEP_LIMIT.motor && !inRamp(p.x, p.z) && !inRamp(prev.x, prev.z)) rises.push(`${lane.id} rise ${(h - prev.h).toFixed(2)} at (${p.x.toFixed(1)}, ${p.z.toFixed(1)})`);
    prev = { h, x: p.x, z: p.z };
  }
}
console.log(`lanes ${g.lanes.length}, samples ${samples}`);
console.log(`(a) lane samples inside a no-vehicle zone: ${inside.size}`); for (const [k, v] of inside) console.log('   ', k, v);
console.log(`    info: lanes whose 1 m body would touch a zone: ${near.size}`); for (const [k, v] of near) console.log('   ', k, v);
console.log(`(b) rises above motor limit ${STEP_LIMIT.motor} m off-ramp: ${rises.length}`); for (const r of rises.slice(0, 20)) console.log('   ', r);
process.exit(inside.size || rises.length ? 1 : 0);
