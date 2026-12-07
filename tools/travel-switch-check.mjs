// Node check for the tractor <-> bicycle switch zone logic (src/travelZone.js, src/travelSwitch.js). Pure maths, no browser.
//   node tools/travel-switch-check.mjs
import { buildLaneGraph, rigLaneOk } from '../src/laneGraph.js';
import { coreDepthAt, inVillageCore, tractorZoneAt, rigLaneDistance } from '../src/travelZone.js';
import { createTravelSwitch, findSpot, TS } from '../src/travelSwitch.js';

let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } };
const g = buildLaneGraph();

// 1. zone: every rig-legal road lane sample outside the core is a tractor zone; none inside the core is; no-rig lanes never count by themselves
let rigOut = 0, rigOutBad = 0, rigIn = 0, rigInBad = 0, noRigPts = 0, noRigWrong = 0;
for (const l of g.roadLanes) for (const p of l.pts) {
  if (rigLaneOk(l)) { if (inVillageCore(p[0], p[1])) { rigIn++; if (tractorZoneAt(p[0], p[1])) rigInBad++; } else { rigOut++; if (!tractorZoneAt(p[0], p[1])) rigOutBad++; } }
}
ok(rigOutBad === 0, `rig-legal lane samples outside the core must be tractor zones (${rigOutBad}/${rigOut} were not)`);
ok(rigInBad === 0, `rig-legal lane samples INSIDE the village core must never be tractor zones (${rigInBad}/${rigIn})`);
ok(rigOut > 100 && rigIn > 20, `both sides must have samples (out ${rigOut}, in ${rigIn})`);
// a point on a no-rig lane with no rig-legal lane within 5 m is not a zone
for (const l of g.roadLanes) if (!rigLaneOk(l)) for (const p of l.pts) if (rigLaneDistance(p[0], p[1], 5) > 5) { noRigPts++; if (tractorZoneAt(p[0], p[1])) noRigWrong++; }
ok(noRigWrong === 0, `no-rig lanes alone are never a zone (${noRigWrong}/${noRigPts})`);
console.log(`zone: ${rigOut} rig samples outside core ok, ${rigIn} inside core refused, ${noRigPts} no-rig-only samples refused`);

// 2. bicycle forced inside the village: the whole inner area (chowk, inner lanes, bazaar) is core
for (const [n, x, z] of [['chauraha', 603, 21], ['village centre', 597, 0], ['inner loop', 596, -21], ['inner sw', 570, 40]]) ok(inVillageCore(x, z), `${n} must be village core`);
ok(!inVillageCore(600, -124), 'the highway is outside the core');

// 3. drive simulation. Helper: run a switch along a polyline at 4 m/s (60 fps), return the event log
function drive(path, startMode, jitter = 0, seed = 1) {
  const sw = createTravelSwitch(); let mode = startMode, t = 0, last = null; const log = [];
  let s = seed; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647 - 0.5;
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1], b = path[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / (4 / 60)));
    for (let k = 0; k < n; k++) {
      const f = k / n, x = a[0] + (b[0] - a[0]) * f + rnd() * jitter * 2, z = a[1] + (b[1] - a[1]) * f + rnd() * jitter * 2;
      const o = sw.update(1 / 60, x, z, mode); t += 1 / 60;
      if (o !== last) { log.push({ t: +t.toFixed(2), o, x: +x.toFixed(0), z: +z.toFixed(0), mode }); last = o; }
      if (o && sw.canSwitch(4) === false && mode) { /* moving at 4 m/s: a tap is refused */ }
      if (o === 'tractor' && AUTO) { ok(sw.canSwitch(1), 'a slow tap is accepted'); mode = 'tractor'; sw.switched(); }
      else if (o === 'bike' && AUTO) { mode = 'bike'; sw.switched(); }
    }
  }
  return { log, sw, mode };
}
let AUTO = false;
// north along main_road from the chowk to the highway: bicycle in the village (no icon), then a tractor icon outside the core
const north = [[600, 21], [598, -40], [596, -80], [598, -110]];
let r = drive(north, 'bike');
ok(r.log.filter((e) => e.o === 'tractor').length === 1, 'riding out north: exactly one tractor icon appearance, got ' + JSON.stringify(r.log));
const first = r.log.find((e) => e.o === 'tractor');
ok(first && !inVillageCore(first.x, first.z), 'the tractor icon only appears outside the village core (' + JSON.stringify(first) + ')');
ok(!r.log.some((e) => e.o === 'tractor' && inVillageCore(e.x, e.z)), 'never a tractor icon inside the core');
// the same road jittered +-1.5 m and many seeds: no flicker (icon changes <= 2 per pass)
for (let sd = 1; sd <= 5; sd++) { r = drive(north, 'bike', 1.5, sd); ok(r.log.length <= 2, `seed ${sd}: no flicker, ${r.log.length} icon changes`); }
// along the ring road (rig-legal, outside the core) with jitter: at most one appearance, never flickers
const ring = g.roadLanes.filter((l) => l.roadId === 'ring_road' && rigLaneOk(l)).sort((a, b) => b.pts.length - a.pts.length)[0];
r = drive(ring.pts, 'bike', 1.2, 3);
ok(r.log.filter((e) => e.o === 'tractor').length <= 2, 'ring road: icon does not flicker (' + r.log.length + ' changes)');
// full round trip with automatic taps: out on the bicycle, tractor icon, switch, ride back in, bicycle icon, switch
AUTO = true;
const trip = [[600, 21], [598, -40], [596, -80], [598, -110], [598, -60], [600, 0], [600, 21]];
let sw = createTravelSwitch(); let mode = 'bike'; const evs = [];
for (let i = 1; i < trip.length; i++) { const a = trip[i - 1], b = trip[i], n = Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / (4 / 60)); for (let k = 0; k < n; k++) { const f = k / n, x = a[0] + (b[0] - a[0]) * f, z = a[1] + (b[1] - a[1]) * f; const o = sw.update(1 / 60, x, z, mode); if (o === 'tractor') { mode = 'tractor'; sw.switched(); evs.push(['tractor', x | 0, z | 0]); } else if (o === 'bike') { mode = 'bike'; sw.switched(); evs.push(['bike', x | 0, z | 0]); } } }
ok(evs.length === 2 && evs[0][0] === 'tractor' && evs[1][0] === 'bike', 'round trip: tractor out, bicycle back in, nothing else: ' + JSON.stringify(evs));
ok(evs[1] && coreDepthAt(evs[1][1], evs[1][2]) > -4, 'bicycle icon is offered at the village edge, not far out on the road (depth ' + (evs[1] && coreDepthAt(evs[1][1], evs[1][2]).toFixed(1)) + ')');
// 4. cooldown and speed
sw = createTravelSwitch(); sw.switched();
ok(!sw.canSwitch(0), 'no switch during the cooldown');
for (let i = 0; i < TS.COOLDOWN * 60 + 2; i++) sw.update(1 / 60, 598, -100, 'bike');
ok(sw.canSwitch(0), 'switch allowed after the cooldown');
ok(!sw.canSwitch(TS.MAX_SPEED + 0.5) && !sw.canSwitch(-TS.MAX_SPEED - 0.5), 'never while moving fast (either direction)');
ok(sw.canSwitch(1.9), 'slow is fine');
// on foot or on another vehicle: never an icon
sw = createTravelSwitch(); let any = null; for (let i = 0; i < 200; i++) { any = sw.update(1 / 60, 598, -100, 'foot') || any; any = sw.update(1 / 60, 598, -100, 'other') || any; }
ok(any === null, 'no icon on foot or on another vehicle');
// the dwell: a one-poll blip (< DWELL) does not flip the zone
sw = createTravelSwitch(); for (let i = 0; i < 40; i++) sw.update(1 / 60, 598, -100, 'bike');
ok(sw.zone, 'zone entered after the dwell');
sw = createTravelSwitch(); for (let i = 0; i < 40; i++) sw.update(1 / 60, 598, -100, 'bike'); sw.update(1 / 60, 598, -40, 'bike'); sw.update(0.26, 598, -40, 'bike');
ok(sw.zone, 'one 0.26 s blink inside the core does not drop the zone (dwell ' + TS.DWELL + ' s)');
for (let i = 0; i < 60; i++) sw.update(1 / 60, 598, -40, 'bike');
ok(!sw.zone, 'staying inside the core does drop it');

// 5. findSpot: only returns a place the injected guard accepts, never inside an obstacle
const fits = (x, z, yaw) => Math.abs(x - 100) > 3;
let sp = findSpot(fits, 100, 0, [0]);
ok(sp === null || fits(sp.x, sp.z, sp.yaw), 'findSpot never returns an unfit place');
sp = findSpot(fits, 102, 0, [0, Math.PI / 2]);
ok(sp === null || Math.abs(sp.x - 100) > 3, 'findSpot nudges clear or refuses');
ok(findSpot(() => false, 0, 0, [0, 1]) === null, 'refuses when nothing fits');
ok(findSpot(() => true, 5, 6, [0.7]).x === 5, 'exact spot first when it fits');

console.log(fails ? `FAILED: ${fails}` : 'travel-switch-check: all ok');
process.exit(fails ? 1 : 0);
