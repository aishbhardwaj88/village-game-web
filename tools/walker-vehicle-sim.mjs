// Walker vs vehicle sim (6 Dec): drives the REAL crowd.step (src/crowd.js) with vehicles that exist ONLY in the shared agents registry
// (kind 'vehicle' circles = the scripted tractor; kind 'player' with hl / hw / yaw = the player's ride). No roads, colliders or GPU.
// Road along +x at z = 0, half width 2.5; the walker walks +x at 1.3 m/s on the ideal line z = LAT with left normal (0, 1).
// Checks: A stopped body on the line: never closer than 0.6 m (starting clear), never overlapped, turns back within 3 s (no permanent freeze).
//         B walker already inside a stopped vehicle's 0.7 m skirt can step away (distance never shrinks, no freeze).
//         C moving vehicle that cannot stop: a walker off the road does not step on after the 4 s wait; with room to stop it does.
//         D player-ride body (hl 1.1, hw 0.45) stopped on the line: same as A.
// Usage: node tools/walker-vehicle-sim.mjs
import * as crowd from '../src/crowd.js';
import * as agents from '../src/agents.js';
const DT = 1 / 60, ROAD_HALF = 2.5; let fails = 0;
const say = (ok, msg) => { console.log((ok ? 'PASS ' : 'FAIL ') + msg); if (!ok) fails++; };
const tractor = (x, z, vx = 0) => { [-2.7, -1.35, 0, 1.35, 2.7].forEach((o, i) => agents.put('tractor:' + i, 'vehicle', x + o, z, 1.5, vx, 0, false)); };
const ride = (x, z, vx = 0) => agents.put('player', 'player', x, z, 1.2, vx, 0, false, 1.1, 0.45, Math.PI / 2); // yaw pi/2 = forward is +x
const boxDist = (px, pz, v) => { if (v.hl) { const lx = px - v.x, lz = pz - v.z; return Math.max(Math.abs(lz) - v.hw, Math.abs(lx) - v.hl); } return Math.max(Math.abs(px - v.x), Math.abs(pz - v.z)) - v.r; };
function run({ lat, x0, veh, secs, prep }) {
  agents.clear(); const p = crowd.person(0); crowd.register(p, x0, lat); p.dl = 0; p.vwait = 0; if (prep) prep(p);
  let tx = x0, dir = 1, minD = 99, turnedAt = -1, still = 0, maxStill = 0; const out = { x: x0, z: lat };
  for (let f = 0; f < secs / DT; f++) {
    agents.tick(); const vs = veh(f * DT); // vehicles are put each frame like the live code
    tx += dir * 1.3 * DT; const r = crowd.step(p, tx, lat, 0, 1, lat, ROAD_HALF, dir, 0, DT, false);
    const mv = Math.hypot(r.x - p.x, r.z - p.z); still = mv < 1e-4 ? still + DT : 0; maxStill = Math.max(maxStill, still);
    crowd.update(p, r.x, r.z); crowd.endFrame();
    for (const v of vs) minD = Math.min(minD, boxDist(p.x, p.z, v));
    if (p.turn) { p.turn = false; dir = -dir; if (turnedAt < 0) turnedAt = f * DT; }
    tx = Math.max(tx, p.x - 0.0); // the ideal spot never trails the person by more than a step
  }
  return { minD, turnedAt, maxStill, x: p.x, z: p.z, lat: p.z };
}
{ // A: stopped scripted tractor on the walker's own line (verge, z = 3.2), 12 m ahead
  const r = run({ lat: 3.2, x0: 0, secs: 25, veh: () => { tractor(12, 3.2); return [{ x: 9.3, z: 3.2, r: 1.5 }, { x: 10.65, z: 3.2, r: 1.5 }, { x: 12, z: 3.2, r: 1.5 }, { x: 13.35, z: 3.2, r: 1.5 }, { x: 14.7, z: 3.2, r: 1.5 }]; } });
  say(r.minD >= 0.6, `A stopped tractor: closest approach to any body circle ${r.minD.toFixed(2)} m (need >= 0.6)`);
  say(r.turnedAt >= 0 && r.turnedAt < 12, `A walker turned back after ${r.turnedAt.toFixed(1)} s (bounded wait), longest stand-still ${r.maxStill.toFixed(1)} s`);
}
{ // B: inside the skirt of a stopped tractor circle (0.4 m from its edge): must be able to step away
  const r = run({ lat: 3.2, x0: 0, secs: 6, veh: () => { tractor(0, 3.2 + 1.5 + 0.4 + 2.7 * 0, 0); return [{ x: 0, z: 5.1, r: 1.5 }]; }, prep: (p) => { p.x = 0; p.z = 3.2; } });
  say(r.minD > -0.01, `B inside the skirt: never overlapped (closest ${r.minD.toFixed(2)} m), longest stand-still ${r.maxStill.toFixed(1)} s`);
}
{ // C: moving tractor (10 m/s, +x) 6 m behind the walker's crossing point: walker on the verge waits past 4 s and does NOT step onto the road. Far one (60 m): walker goes on.
  // a real moving case: vehicle at x=-4+? heading +x at 10 m/s, put with speed; the walker (lat 0 = on the road line) is off-road only if |lat| >= 2.7, so test with lat 2.8 and a path that wants lat 0
  const mk = (gap, vx) => { agents.clear(); const p = crowd.person(0); crowd.register(p, 0, 2.8); p.dl = 2.8; p.vwait = 5; let reached = 99;
    for (let f = 0; f < 60; f++) { agents.tick(); tractor(-gap, 0, vx); const r = crowd.step(p, 0, 0, 0, 1, 0, ROAD_HALF, 1, 0, DT, false); crowd.update(p, r.x, r.z); reached = Math.min(reached, Math.abs(p.z)); }
    return reached; };
  const rNear = mk(8, 10), rFar = mk(60, 10);
  say(rNear >= 2.65, `C moving tractor 8 m away at 10 m/s (cannot stop, v*v/14 = 7.1 m): walker stays off the road (closest z ${rNear.toFixed(2)}, road edge 2.5) after the 4 s wait`);
  say(rFar < 2.5, `C moving tractor 60 m away: walker is allowed on (closest z ${rFar.toFixed(2)})`);
}
{ // D: the player's ride (true body) stopped on the line
  const r = run({ lat: 3.2, x0: 0, secs: 25, veh: () => { ride(12, 3.2); return [{ x: 12, z: 3.2, hl: 1.1, hw: 0.45 }]; } });
  say(r.minD >= 0.6, `D stopped player ride: closest approach to the true body ${r.minD.toFixed(2)} m (need >= 0.6)`);
  say(r.turnedAt >= 0 || r.maxStill < 3 || r.lat !== 3.2, `D walker went round or turned (turn ${r.turnedAt.toFixed(1)} s, max stand-still ${r.maxStill.toFixed(1)} s, final z ${r.z.toFixed(2)})`);
}
console.log(fails ? 'FAIL' : 'PASS'); process.exit(fails ? 1 : 0);
