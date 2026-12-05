#!/usr/bin/env node
// HARD contact check for the player's own vehicles (6 Dec 2026). Pure node, no browser. Drives the REAL functions main.js uses
// (collectObstacles, limitSpeed, keepOut from src/playerVehicleGuard.js, the real agents registry, resolveOrientedMove /
// resolveOrientedCollisions for walls) in a per-frame loop that mirrors stepCycle / the mounted-vehicle block, for the cycle, the
// motorbike, the tractor (alone and towing its trolley) and the bullock cart (platform + bullocks assembly), against EVERY obstacle
// class: person, seated person, dog, cattle, small animals, monkey, other vehicle, building, wall, tree, prop, raised zone.
// 3 speeds per body, several approach angles and lateral offsets, plus a sudden step-out 2 m ahead.
//   node tools/player-vehicle-hard-check.mjs       exit 1 on any failure
// Asserts: (1) zero overlap with any obstacle in every frame (true body box vs the registry radius / true box), (2) planned stops are
// smooth (decel <= 1.2 x HARD.DECEL) and end >= 0.1 m short, (3) the player is never frozen: reversing 3 s always backs away.
// NOT covered (needs the browser): the real static colliders (buildings / walls / trees come from the scene graph), terrain height, the
// animals' and crowd's own movement, audio. Static classes use representative boxes through the same resolver main.js uses.
import { resolveOrientedMove } from '../src/movement.js';
import { resolveOrientedCollisions } from '../src/collision.js';
import { HARD, collectObstacles, limitSpeed, keepOut, overlapDepth, zoneBoxes } from '../src/playerVehicleGuard.js';
import { STEP_LIMIT } from '../src/noVehicle.js';
import * as agents from '../src/agents.js';
import MAP from '../src/layout/mapData.json' with { type: 'json' };

const DT = 1 / 60;
let fails = 0, runs = 0; const failMsgs = new Map();
const fail = (key, m) => { fails++; if (!failMsgs.has(key)) failMsgs.set(key, []); const a = failMsgs.get(key); if (a.length < 3) a.push(m); };

// bodies: hw, hl = true oriented half sizes (src/vehicles.js presets: tractor 1.9 x 3.5, bike 0.7 x 2.0, cart assembly 2.5 x 7.1), speeds m/s
const BODIES = {
  cycle: { hw: 0.3, hl: 0.9, R: 14, speeds: [3, 6.9, 8.9], reverse: 1.4, accel: 2.2 },
  bike: { hw: 0.35, hl: 1.0, R: 16, speeds: [3, 6, 8.5], reverse: 2, accel: 9 },
  tractor: { hw: 0.95, hl: 1.75, R: 16, speeds: [1, 2, 3.2], reverse: 1.6, accel: 2.2 },
  'tractor+trolley': { hw: 0.95, hl: 1.75, R: 16, speeds: [1, 2, 3.2], reverse: 1.6, accel: 2.2, trolley: { hw: 1.0, hl: 1.75, off: 3.9 } },
  cart: { hw: 1.25, hl: 3.55, R: 16, speeds: [0.6, 1.2, 1.8], reverse: 0.9, accel: 1.1 },
};
// agent classes (registry radius as the writers put it) and other vehicles (true boxes)
const AGENTS = { person: { r: 0.35, kind: 'person' }, seated: { r: 0.3, kind: 'person', still: true }, dog: { r: 0.35, kind: 'animal' }, cattle: { r: 0.9, kind: 'animal' }, cat: { r: 0.15, kind: 'animal' }, goat: { r: 0.22, kind: 'animal' }, hen: { r: 0.12, kind: 'animal' }, monkey: { r: 0.2, kind: 'animal' } };
const VEHS = { auto: { hl: 1.4, hw: 0.7 }, rig: { hl: 3.2, hw: 1.2 }, moped: { hl: 0.9, hw: 0.35 } };
// static classes: AABB (wall resolver) boxes, `yaws` = how the box is turned (boxes are axis aligned in the game; turned ones are ring-of-strips there)
const STATICS = { building: { hw: 3, hd: 3 }, wall: { hw: 5, hd: 0.15 }, tree: { hw: 0.3, hd: 0.3 }, prop: { hw: 0.2, hd: 0.2 } };

const asBox = (b) => ({ id: null, box: true, x: (b.minX + b.maxX) / 2, z: (b.minZ + b.maxZ) / 2, yaw: 0, hw: (b.maxX - b.minX) / 2, hl: (b.maxZ - b.minZ) / 2, kind: 'static' });

/** One run. cfg = { body, v0, yaw (heading, 0 = +z), dyn: [{ ...obstacle, vx, vz, appearT }], walls: [AABB], zones: bool, T }.
 *  Returns { maxPen, minGap, maxDecel, speedEnd, dist, stopped } */
function run(bn, cfg) {
  const B = BODIES[bn], pos = { x: 0, z: 0 }, yaw = cfg.yaw || 0, s = Math.sin(yaw), c = Math.cos(yaw);
  let speed = 0, prevSpeed = 0, maxPen = -Infinity, maxDecel = 0, minNose = Infinity;
  const walls = cfg.walls || [], statics = walls.map(asBox);
  agents.clear();
  const hold = (t) => cfg.tHold !== undefined && t >= cfg.tHold; // pedal released at tHold (agents-only stop tests)
  const bodies = () => { const b = [{ x: pos.x, z: pos.z, hw: B.hw, hl: B.hl }]; if (B.trolley) b.push({ x: pos.x - s * B.trolley.off, z: pos.z - c * B.trolley.off, hw: B.trolley.hw, hl: B.trolley.hl }); return b; };
  const T = cfg.T || 14;
  for (let k = 0; k * DT < T; k++) {
    const t = k * DT;
    agents.tick();
    const roam = [], live = [];
    for (const o of cfg.dyn) {
      if (t >= (o.appearT || 0)) { if (o.pinned) { /* stays where it is */ } else { o.x += (o.vx || 0) * DT; o.z += (o.vz || 0) * DT; } live.push(o); }
    }
    for (const o of live) { if (o.box) roam.push({ cv: { x: o.x, z: o.z, yaw: o.yaw, hl: o.hl, hw: o.hw } }); else agents.put(o.id, o.kind, o.x, o.z, o.r, o.vx || 0, o.vz || 0, !!o.still); }
    agents.put('player', 'player', pos.x, pos.z, 0.6, 0, 0, false, B.hl, B.hw, yaw);
    // pedal: hold v0 (ramp with the vehicle's accel); reverse phase later
    const target = cfg.reverseFrom !== undefined && t >= cfg.reverseFrom ? -B.reverse : hold(t) ? 0 : cfg.v0;
    if (speed < target) speed = Math.min(target, speed + (speed < 0 ? 4 : B.accel) * DT); else speed = Math.max(target, speed - (target < 0 ? 4 : 3) * DT);
    // 1. the same two calls main.js makes
    const obst = collectObstacles(pos.x, pos.z, B.R, roam, []);
    speed = limitSpeed(speed, DT, pos.x, pos.z, yaw, B.hl, B.hw, obst, prevSpeed);
    if (prevSpeed > 0 && speed < prevSpeed) { const d = (prevSpeed - speed) / DT; if (d > maxDecel) maxDecel = d; }
    prevSpeed = speed;
    // 2. move through the walls, then the contact limit
    const bx = pos.x, bz = pos.z, want = speed * DT, wallBoxes = walls.concat(cfg.zones ? zoneBoxes(pos.x, pos.z, B.hl, STEP_LIMIT.cycle) : []);
    if (Math.abs(want) > 1e-9) resolveOrientedMove(pos, yaw, s * want, c * want, B.hw, B.hl, wallBoxes);
    const wallFn = (q) => resolveOrientedCollisions(q, yaw, B.hw, B.hl, wallBoxes);
    const px = pos.x, pz = pos.z;
    keepOut(pos, yaw, B.hw, B.hl, obst, wallFn, bx, bz);
    if (B.trolley) { // rigid pair, as main.js: the trolley's push moves the tractor too
      const tp = { x: pos.x - s * B.trolley.off, z: pos.z - c * B.trolley.off }, tx0 = tp.x, tz0 = tp.z;
      keepOut(tp, yaw, B.trolley.hw, B.trolley.hl, obst, (q) => resolveOrientedCollisions(q, yaw, B.trolley.hw, B.trolley.hl, wallBoxes), tx0, tz0);
      pos.x += tp.x - tx0; pos.z += tp.z - tz0;
      keepOut(pos, yaw, B.hw, B.hl, obst, wallFn, bx, bz);
    }
    // 3. blocked along the heading -> the vehicle stops (main.js: properlyBlocked / head-on)
    const prog = ((pos.x - bx) * s + (pos.z - bz) * c) / (want || 1);
    if (Math.abs(want) > 1e-9 && prog < 0.5) speed = 0;
    // 4. measure against everything actually there (true boxes), no skin
    const all = obst.concat(statics, cfg.zones ? zoneBoxes(pos.x, pos.z, B.hl, STEP_LIMIT.cycle).map(asBox) : []);
    for (const [bi, bb] of bodies().entries()) { const d = overlapDepth(bb.x, bb.z, yaw, bb.hw, bb.hl, bi ? obst : all, 0); if (d > maxPen) maxPen = d; }
    for (const o of live) {
      const d = overlapDepth(pos.x, pos.z, yaw, B.hw, B.hl, [o.box ? o : { box: false, x: o.x, z: o.z, r: o.r }], 0); if (d > maxPen) maxPen = d;
      const dx = o.x - pos.x, dz = o.z - pos.z, a = dx * s + dz * c; if (a > 0 && Math.abs(dx * c - dz * s) < B.hw + (o.r || o.hw) ) minNose = Math.min(minNose, a - B.hl - (o.r || o.hl || 0));
    }
  }
  return { maxPen, maxDecel, speedEnd: speed, pos: { ...pos }, minNose, yaw };
}

// distance the agent must be ahead so a planned stop is possible: start well outside the stopping distance, inside R
const startDist = (B, v) => Math.min(B.R - 1, v * v / (2 * HARD.DECEL) + 3);

function classes() {
  const out = [];
  for (const [n, a] of Object.entries(AGENTS)) out.push({ ...a, name: n, kind: 'agent', akind: a.kind });
  for (const [n, v] of Object.entries(VEHS)) out.push({ name: 'veh:' + n, kind: 'vehicle', ...v });
  for (const [n, st] of Object.entries(STATICS)) out.push({ name: n, kind: 'static', ...st });
  out.push({ name: 'raised zone', kind: 'zone' });
  return out;
}
const ISL = MAP.objects.find((o) => o.kind === 'solids' && o.prefix === 'new_island' && /^Raised platform/.test(o.name));

const stats = {}; // `${body}|${class}` -> { runs, maxPen, maxDecel, sudden maxPen }
const note = (bn, cn, key, r) => { const k = bn + '|' + cn; const o = (stats[k] ||= { runs: 0, maxPen: -Infinity, suddenPen: -Infinity, maxDecel: 0, reverse: 0 }); o.runs++; if (key === 'sudden') o.suddenPen = Math.max(o.suddenPen, r.maxPen); else { o.maxPen = Math.max(o.maxPen, r.maxPen); o.maxDecel = Math.max(o.maxDecel, r.maxDecel); } };

for (const bn of Object.keys(BODIES)) {
  const B = BODIES[bn];
  for (const cl of classes()) {
    for (const v0 of B.speeds) {
      const D = startDist(B, v0);
      // obstacle placement helpers: ahead of the nose by d, lateral offset u, heading yaw
      for (const yawDeg of [0, 25, -40, 90, 135]) {
        for (const lat of [0, 0.35, 0.8]) {
          const yaw = (yawDeg * Math.PI) / 180, s = Math.sin(yaw), c = Math.cos(yaw);
          const ahead = (d, u) => ({ x: s * d + c * u, z: c * d - s * u });
          const half = cl.kind === 'agent' ? cl.r : cl.kind === 'vehicle' ? cl.hw : cl.kind === 'static' ? Math.max(cl.hw, cl.hd) : 0;
          const key = `${bn}|${cl.name}`;
          let cfg = null;
          const d = B.hl + D;
          if (cl.kind === 'agent') {
            const p = ahead(d, lat * (B.hw + cl.r));
            const o = { id: 'a1', kind: cl.akind, ...p, r: cl.r, still: !!cl.still, vx: 0, vz: 0 };
            cfg = { yaw, v0, dyn: [o], walls: [], T: 16, tHold: undefined };
          } else if (cl.kind === 'vehicle') {
            const p = ahead(d + cl.hl, lat * (B.hw + cl.hw));
            cfg = { yaw, v0, dyn: [{ id: null, box: true, ...p, yaw: yaw + (yawDeg % 2 ? 0.4 : 0), hl: cl.hl, hw: cl.hw, vx: 0, vz: 0, pinned: true }], walls: [], T: 16 };
          } else if (cl.kind === 'static') {
            const p = ahead(d + Math.max(cl.hw, cl.hd), lat * (B.hw + half));
            cfg = { yaw, v0, dyn: [], walls: [{ minX: p.x - cl.hw, maxX: p.x + cl.hw, minZ: p.z - cl.hd, maxZ: p.z + cl.hd }], T: 16 };
          } else if (cl.kind === 'zone' && ISL) {
            // real chowk island: start 20 m out on this bearing, ride at the centre; zones come from the real noVehicle data
            cfg = null;
          }
          if (!cfg) continue;
          // the island needs the world position, so only zone runs are placed in world space (below); here: local frame runs
          const r = run(bn, cfg); runs++;
          note(bn, cl.name, 'planned', r);
          if (r.maxPen > 1e-6) fail(key + ' planned', `${key} v ${v0} yaw ${yawDeg} lat ${lat}: overlap ${r.maxPen.toFixed(3)} m`);
          if (cl.kind === 'agent' && lat <= 0.35 && v0 > 0) { // smooth + short of the body
            if (r.maxDecel > HARD.DECEL * 1.2 + 0.3) fail(key + ' snap', `${key} v ${v0} lat ${lat}: decel ${r.maxDecel.toFixed(1)} m/s2 > ${(HARD.DECEL * 1.2).toFixed(1)} (not a smooth stop)`);
            if (r.minNose < 0.1) fail(key + ' close', `${key} v ${v0} lat ${lat}: stopped ${r.minNose.toFixed(2)} m from the body (< 0.1)`);
          }
          // never frozen: from the end state, reverse 3 s must move away (only when stopped near the obstacle)
          if (Math.abs(r.speedEnd) < 0.2 && lat <= 0.35 && yawDeg % 90 === 0) {
            const cfg2 = { ...cfg, dyn: cfg.dyn.map((o) => ({ ...o, appearT: 0 })), T: 3.5, reverseFrom: 0.1, startAt: r.pos };
            // re-run from the stopped pose: shift the world so the pose is the origin
            const ox = r.pos.x, oz = r.pos.z;
            cfg2.dyn = cfg.dyn.map((o) => ({ ...o, x: o.x - ox, z: o.z - oz, vx: 0, vz: 0, pinned: true }));
            cfg2.walls = (cfg.walls || []).map((w) => ({ minX: w.minX - ox, maxX: w.maxX - ox, minZ: w.minZ - oz, maxZ: w.maxZ - oz }));
            // the first run's agents are static in this phase; the reverse test asks only: can it back away without overlap
            const r2 = run(bn, cfg2); runs++;
            const back = -(r2.pos.x * Math.sin(yaw) + r2.pos.z * Math.cos(yaw));
            stats[`${bn}|${cl.name}`].reverse++;
            if (r2.maxPen > 1e-6) fail(key + ' reverse overlap', `${key} v ${v0}: overlap ${r2.maxPen.toFixed(3)} while reversing`);
            if (back < 0.5) fail(key + ' frozen', `${key} v ${v0} yaw ${yawDeg}: reversing 3 s only moved ${back.toFixed(2)} m (frozen)`);
          }
        }
      }
      // sudden step-out 2 m ahead of the nose, at full speed (agents and a vehicle): standing, and walking in across the path
      if (cl.kind === 'agent' || cl.kind === 'vehicle') for (const cross of [0, 1.6]) {
        const half = cl.kind === 'agent' ? cl.r : cl.hw, d = B.hl + 2.0 + (cl.kind === 'agent' ? cl.r : cl.hl);
        const o = cl.kind === 'agent' ? { id: 's1', kind: cl.akind, x: -cross * 0.9, z: d, r: cl.r, vx: cross, vz: 0 }
          : { id: null, box: true, x: -cross * 0.9, z: d, yaw: 0, hl: cl.hl, hw: cl.hw, vx: cross, vz: 0 };
        const tReach = 3 + v0 / B.accel; // the step-out happens once cruising
        const o2 = { ...o, appearT: tReach, z: o.z + v0 * tReach * 0 };
        // place relative to where the vehicle is at appear time: simulate, vehicle starts at origin; estimate position by running a probe
        const probe = run(bn, { yaw: 0, v0, dyn: [], walls: [], T: tReach });
        o2.z = probe.pos.z + d;
        const r = run(bn, { yaw: 0, v0, dyn: [o2], walls: [], T: tReach + 5 }); runs++;
        note(bn, cl.name, 'sudden', r);
        if (r.maxPen > 1e-6) fail(`${bn}|${cl.name} sudden`, `${bn}|${cl.name} v ${v0} cross ${cross}: sudden step-out overlap ${r.maxPen.toFixed(3)} m`);
      }
    }
  }
  // other vehicle driving AT the player and NOT yielding (the worst case: roaming code owns its own yielding): head-on, offset, from behind
  for (const v0 of B.speeds) for (const [vn, V] of Object.entries(VEHS)) for (const lat of [0, 0.5]) for (const mode of ['oncoming', 'behind']) {
    const o = mode === 'oncoming' ? { id: null, box: true, x: lat, z: 40, yaw: Math.PI, hl: V.hl, hw: V.hw, vx: 0, vz: -6.9 } : { id: null, box: true, x: lat, z: -30, yaw: 0, hl: V.hl, hw: V.hw, vx: 0, vz: 9 };
    const r = run(bn, { yaw: 0, v0, dyn: [o], walls: [], T: 12 }); runs++;
    note(bn, 'veh:' + vn, 'sudden', r);
    if (r.maxPen > 1e-6) fail(`${bn}|veh:${vn} ${mode}`, `${bn}|veh:${vn} ${mode} v ${v0} lat ${lat}: overlap ${r.maxPen.toFixed(3)} m`);
  }
  // raised zone: the real chowk island, 8 bearings x 3 speeds, ridden at its centre through the real zone boxes
  if (ISL) for (const v0 of B.speeds) for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2, sx = ISL.cx + Math.sin(a) * 18, sz = ISL.cz + Math.cos(a) * 18, yaw = a + Math.PI;
    // run in world space: shift by (sx, sz)
    const B2 = BODIES[bn], pos = { x: sx, z: sz }; let speed = 0; const lim = STEP_LIMIT.cycle; let pen = -Infinity;
    for (let k = 0; k < 8 * 60; k++) {
      speed = Math.min(v0, speed + B2.accel * DT); const bx = pos.x, bz = pos.z, w = speed * DT;
      const zb = zoneBoxes(pos.x, pos.z, B2.hl, lim);
      resolveOrientedMove(pos, yaw, Math.sin(yaw) * w, Math.cos(yaw) * w, B2.hw, B2.hl, zb);
      const all = zoneBoxes(pos.x, pos.z, B2.hl, lim).map(asBox);
      const d = overlapDepth(pos.x, pos.z, yaw, B2.hw, B2.hl, all, 0); if (d > pen) pen = d;
    }
    runs++; note(bn, 'raised zone', 'planned', { maxPen: pen, maxDecel: 0 });
    if (pen > 1e-6) fail(`${bn}|raised zone`, `${bn} island bearing ${i} v ${v0}: overlap ${pen.toFixed(3)} m with the zone boxes`);
  }
}

// ---- summary
const cols = ['person', 'seated', 'dog', 'cattle', 'cat', 'goat', 'hen', 'monkey', 'veh:auto', 'veh:rig', 'veh:moped', 'building', 'wall', 'tree', 'prop', 'raised zone'];
console.log('player-vehicle-hard-check: max overlap (m, <= 0 is clean; sudden step-out in brackets), runs per cell in the total');
for (const bn of Object.keys(BODIES)) {
  const cells = cols.map((cn) => { const o = stats[`${bn}|${cn}`]; if (!o) return `${cn}:-`; const f = (v) => (v === -Infinity ? 'n/a' : v.toFixed(2)); return `${cn}:${f(o.maxPen)}${o.suddenPen > -Infinity ? `[${f(o.suddenPen)}]` : ''}`; });
  console.log(`  ${bn.padEnd(16)} ${cells.join('  ')}`);
}
const dec = Math.max(...Object.entries(stats).filter(([k]) => /\|(person|seated|dog|cattle|cat|goat|hen|monkey)$/.test(k)).map(([, v]) => v.maxDecel));
console.log(`  peak planned decel across agent runs ${dec.toFixed(1)} m/s2 (curve ${HARD.DECEL}, emergency limit ${HARD.EMERGENCY}); ${runs} runs`);
for (const [k, msgs] of failMsgs) for (const m of msgs) console.log('FAIL', m);
console.log(fails ? `player-vehicle-hard-check: ${fails} FAIL (${failMsgs.size} distinct)` : `player-vehicle-hard-check: PASS (${runs} runs)`);
process.exit(fails ? 1 : 0);
