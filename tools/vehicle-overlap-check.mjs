// Vehicle overlap check (4 Dec, her complaints: a bus stood inside a pickup's bed; tractor, bike and auto drove over the raised square).
// Counts, with oriented-box (SAT) footprints:
//  (1) static vs static: every pair of parked vehicles (src/villageVehicles.js VILLAGE_VEHICLES, src/busTrain.js BUS_TRAIN road bus, src/pilotVehicles.js,
//      the world jeep of src/jeep.js, the petrol-pump loop's standing bay); a tractor and the trailer behind it are one rig, not a pair.
//  (2) roaming vs parked: a vehicle sampled every 1 m along every lane and connector of the real lane graph (src/laneGraph.js) against every parked footprint.
//  (3) square: any parked footprint, or any lane / connector sample with the widest roaming footprint, that touches the raised flag island (circle).
//  (4) petrol pump loop (src/petrolTraffic.js): 4 simulated minutes with 8 roaming vehicles + 2 pump vehicles; counts SAT overlaps pump/roaming/parked, pump vehicles touching the
//      islands (x +-3, z 4.8..10.8 place-local) or canopy columns (x +-8), and completed visits at the pump (needs >= 6).
// Usage: node tools/vehicle-overlap-check.mjs     -> prints every offender and "FAIL count: N" (exit 1 when N > 0)
import fs from 'node:fs';
import { DIM } from './vehicle-spots.mjs';
import { buildLaneGraph, sampleLane } from '../src/laneGraph.js';
import { RIG } from '../src/cartCargo.js';
import { CHAURAHA } from '../src/mapPlan.js';
import { buildPetrolPath, createPetrolCore, petrolWorld, PETROL, PUMP_SPEC } from '../src/petrolTraffic.js';
import { createTrafficCore } from '../src/roamingTraffic.js';
const rd = (p) => fs.readFileSync(new URL(p, import.meta.url), 'utf8');
const arr = (src, name) => { const m = src.match(new RegExp(`${name} = (\\[[\\s\\S]*?\\n\\]);`)); return (0, eval)(m[1].replace(/\/\/.*$/gm, '')); };
const ISLAND = { x: CHAURAHA.x, z: CHAURAHA.z, r: 4.9 }; // src/kit/landProps.js: the raised platform is trimmed to 4.9 m
const MARGIN = 0.05;
DIM.indian_bus = [11.5, 2.9]; DIM.lhb_coach = [20.5, 2.8]; DIM.jeep = [3.4, 1.7]; DIM.pump_car = [2.7, 1.4];

const items = [];
arr(rd('../src/villageVehicles.js'), 'VILLAGE_VEHICLES').forEach((v, i) => items.push({ n: `village#${i} ${v.file}`, file: v.file, x: v.x, z: v.z, yaw: v.yaw }));
arr(rd('../src/busTrain.js'), 'BUS_TRAIN').filter((v) => !v.onRail).forEach((v) => items.push({ n: `bus ${v.file}`, file: v.file, x: v.x, z: v.z, yaw: v.yaw, w: v.width }));
{ const src = rd('../src/pilotVehicles.js'), removed = (src.match(/PILOT_REMOVED_25NOV = (\[.*?\])/) || [0, '[]'])[1]; const rem = (0, eval)(removed);
  arr(src, 'PILOT_VEHICLES').filter((v) => !rem.includes(v.file)).forEach((v, i) => items.push({ n: `pilot#${i} ${v.file}`, file: v.file, x: v.x, z: v.z, yaw: v.yaw })); }
{ const m = rd('../src/jeep.js').match(/at: 'world', x: ([\d.-]+), z: ([\d.-]+), yaw: ([\d.-]+)/); if (m) items.push({ n: 'world jeep', file: 'jeep', x: +m[1], z: +m[2], yaw: +m[3] }); }
{ const bay = petrolWorld(-5.2, 7.8); items.push({ n: 'petrol bay (standing vehicle)', file: 'pump_car', x: bay.x, z: bay.z, yaw: Math.atan2(petrolWorld(-5.2, 6).x - petrolWorld(-5.2, 9).x, petrolWorld(-5.2, 6).z - petrolWorld(-5.2, 9).z), rig: 'petrol' }); }

const obb = (it, extraL = 0, extraW = 0) => { const [L, W] = DIM[it.file] || [2.5, 1.4]; return { x: it.x, z: it.z, f: [Math.sin(it.yaw), Math.cos(it.yaw)], s: [Math.cos(it.yaw), -Math.sin(it.yaw)], hl: L / 2 + extraL, hw: (it.w || W) / 2 + extraW }; };
function sat(a, b) { // true when the boxes overlap by more than MARGIN on every axis
  for (const ax of [a.f, a.s, b.f, b.s]) {
    const pr = (o) => Math.abs(o.f[0] * ax[0] + o.f[1] * ax[1]) * o.hl + Math.abs(o.s[0] * ax[0] + o.s[1] * ax[1]) * o.hw;
    if (Math.abs((b.x - a.x) * ax[0] + (b.z - a.z) * ax[1]) >= pr(a) + pr(b) - MARGIN) return false;
  }
  return true;
}
function boxCircle(b, c) { const dx = c.x - b.x, dz = c.z - b.z, u = dx * b.f[0] + dz * b.f[1], v = dx * b.s[0] + dz * b.s[1]; const qx = Math.max(-b.hl, Math.min(b.hl, u)), qz = Math.max(-b.hw, Math.min(b.hw, v)); return Math.hypot(u - qx, v - qz) < c.r; }

let fails = 0; const out = [];
const bad = (s) => { fails++; out.push('FAIL ' + s); };
const rigPair = (a, b) => (a.file === 'old_tractor' && b.file === 'trailer_pack') || (a.file === 'trailer_pack' && b.file === 'old_tractor');
let pairsStatic = 0, parkedSquare = 0, roamParked = 0, roamSquare = 0;
for (let i = 0; i < items.length; i++) for (let j = i + 1; j < items.length; j++) {
  if (Math.hypot(items[i].x - items[j].x, items[i].z - items[j].z) > 20) continue;
  if (rigPair(items[i], items[j]) && Math.hypot(items[i].x - items[j].x, items[i].z - items[j].z) > 3) continue;
  if (rigPair(items[i], items[j])) { /* tractor + trailer touch by design but must not overlap */ }
  if (sat(obb(items[i], 0.15, 0.15), obb(items[j], 0.15, 0.15))) { pairsStatic++; bad(`static ${items[i].n} overlaps ${items[j].n}`); }
}
for (const it of items) if (boxCircle(obb(it), { ...ISLAND, r: ISLAND.r + 0.3 })) { parkedSquare++; bad(`parked ${it.n} touches the flag island`); }

const g = buildLaneGraph();
const R = { x: 1.4, len: 2.7 }; // widest ordinary roaming kind (auto / tuk tuk)
const hits = new Map(); let sq = 0;
for (const l of g.lanes) {
  const wide = l.kind === 'road' && l.width >= 4.4; // the tractor rig is only allowed on these
  for (let s = 0; s <= l.len; s += 1) {
    const q = sampleLane(l, s), box = { x: q.x, z: q.z, f: [Math.sin(q.yaw), Math.cos(q.yaw)], s: [Math.cos(q.yaw), -Math.sin(q.yaw)], hl: (wide ? RIG.LEN : R.len) / 2, hw: (wide ? 1.8 : R.x) / 2 };
    if (Math.hypot(q.x - ISLAND.x, q.z - ISLAND.z) < ISLAND.r + 1.8 && boxCircle(box, ISLAND)) { sq++; hits.set('island lane ' + l.id + ' ' + (l.roadId || 'connector'), 1); }
    for (const it of items) { if (Math.abs(it.x - q.x) > 12 || Math.abs(it.z - q.z) > 12 || it.rig === 'petrol') continue; if (sat(box, obb(it))) hits.set(`lane ${l.id} (${l.roadId || 'connector'}) x parked ${it.n}`, 1); }
  }
}
roamSquare = sq; for (const k of hits.keys()) if (!k.startsWith('island')) { roamParked++; bad('roaming ' + k); } else bad('roaming ' + k);

// ---- (4) petrol pump loop
{
  let sd = 11; const rnd = () => (sd = (sd * 1664525 + 1013904223) >>> 0) / 4294967296;
  const path = buildPetrolPath(g);
  if (!path) bad('petrol loop: no route (highway lane missing)');
  else {
    const core = createTrafficCore(g, rnd), pump = createPetrolCore(path, rnd), DT = 0.05;
    const SPECS = [{ len: 1.7, wid: 0.6, c: [2, 3] }, { len: 2.1, wid: 0.8, c: [4, 6] }, { len: 2.6, wid: 1.4, c: [3, 5] }, { len: 2.7, wid: 1.4, c: [3, 5] }];
    const lanes = g.roadLanes.filter((l) => l.len >= 20), hw = g.roadLanes.filter((l) => l.roadId === 'highway');
    const vbox = (v) => ({ x: v.x, z: v.z, f: [Math.sin(v.yaw), Math.cos(v.yaw)], s: [Math.cos(v.yaw), -Math.sin(v.yaw)], hl: v.hl, hw: v.hw });
    const static_ = items.filter((i) => i.rig !== 'petrol');
    const locBox = (lx0, lx1, lz0, lz1) => { const a = petrolWorld((lx0 + lx1) / 2, (lz0 + lz1) / 2); return { x: a.x, z: a.z, f: [Math.sin(PETROL.ry), Math.cos(PETROL.ry)], s: [Math.cos(PETROL.ry), -Math.sin(PETROL.ry)], hl: (lz1 - lz0) / 2, hw: (lx1 - lx0) / 2 }; };
    const fixed = [['island W', locBox(-3.7, -2.3, 4.8, 10.8)], ['island E', locBox(2.3, 3.7, 4.8, 10.8)], ['column', locBox(-8.5, -7.5, 2.5, 3.5)], ['column', locBox(7.5, 8.5, 2.5, 3.5)], ['column', locBox(-8.5, -7.5, 10.5, 11.5)], ['column', locBox(7.5, 8.5, 10.5, 11.5)], ['office', locBox(-4, 4, -6, -1)]];
    const near = new Set(); let visits = 0, pOv = 0, pPark = 0, pFix = 0, maxStopP = 0, spawned = 0; const served = new Set(), hit = new Set();
    for (let k = 0; k < 4 * 60 / DT; k++) {
      while (core.vehicles.length < 8) { const l = (rnd() < 0.5 && hw.length) ? hw[Math.floor(rnd() * hw.length)] : lanes[Math.floor(rnd() * lanes.length)], sp = SPECS[Math.floor(rnd() * SPECS.length)]; if (!core.tryAdd({ len: sp.len, wid: sp.wid, cruise: sp.c[0] + rnd() * (sp.c[1] - sp.c[0]) }, l, 3 + rnd() * (l.len - 6))) break; }
      if (pump.vehicles.length < PUMP_SPEC.max && k % 40 === 0) { const sp = SPECS[2 + Math.floor(rnd() * 2)]; if (pump.tryAdd({ len: sp.len, wid: sp.wid, cruise: sp.c[0] + rnd() * (sp.c[1] - sp.c[0]) }, 3 + rnd() * 30)) spawned++; }
      core.step(DT, null, pump.vehicles.map((o) => ({ id: `p${o.id}`, x: o.x, z: o.z, r: 1.0 })));
      pump.step(DT, core.vehicles.map((o) => ({ x: o.x, z: o.z, hl: o.hl, hw: o.hw })));
      for (const p of [...pump.vehicles]) {
        if (p.served && !served.has(p.id)) { served.add(p.id); visits++; }
        maxStopP = Math.max(maxStopP, p.stopT);
        const pb = vbox(p);
        for (const o of pump.vehicles) if (o.id > p.id && sat(pb, vbox(o))) { pOv++; hit.add(`pump ${p.id} x pump ${o.id}`); }
        for (const o of core.vehicles) if (Math.hypot(o.x - p.x, o.z - p.z) < 6 && sat(pb, vbox(o))) { pOv++; hit.add(`pump ${p.id} x roaming ${o.id}`); }
        for (const q of static_) if (Math.hypot(q.x - p.x, q.z - p.z) < 8 && sat(pb, obb(q))) { pPark++; hit.add(`pump ${p.id} x parked ${q.n}`); }
        for (const [n, b] of fixed) if (Math.hypot(b.x - p.x, b.z - p.z) < 9 && sat(pb, b)) { pFix++; hit.add(`pump ${p.id} touches ${n}`); }
        if (p.done) pump.remove(p);
      }
    }
    for (const h of [...hit].slice(0, 8)) bad(h);
    if (visits < 6) bad(`petrol loop: only ${visits} completed visits in 4 min (need >= 6)`);
    if (maxStopP > 45) bad(`petrol loop: a pump vehicle stood still ${maxStopP.toFixed(0)} s`);
    console.log(`petrol loop: route ${path.len.toFixed(0)} m, bay at ${path.bay.x.toFixed(1)}, ${path.bay.z.toFixed(1)}; spawned ${spawned}, completed visits in 4 min ${visits}, longest stand ${maxStopP.toFixed(0)} s; overlaps pump/roaming ${pOv}, pump/parked ${pPark}, pump/islands+columns+office ${pFix}`);
  }
}
console.log(out.join('\n'));
console.log(`vehicles checked: ${items.length}; lanes: ${g.lanes.length}`);
console.log(`static-static overlaps ${pairsStatic}; parked touching the square ${parkedSquare}; roaming lane samples touching the square ${roamSquare}; roaming lanes crossing parked footprints ${roamParked}`);
console.log(`FAIL count: ${fails}`);
process.exitCode = fails ? 1 : 0;
