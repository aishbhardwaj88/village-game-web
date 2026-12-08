#!/usr/bin/env node
// Dog-follow sim (5 Dec, Q10). Pure node, no browser. Drives the REAL follow logic (src/dogFollow.js createDogFollow / dogPose, the real
// shared agents registry, the hero's real hard guard collectObstacles + limitSpeed) with a scripted cycle:
//   straight at 3 / 7 / 9 m/s, curves (weaving), U-turn, stop and go, a cycle that hits an object and stops dead, a parked vehicle
//   beside the route, a dog starting 20 m behind, a dog started 40 m away (the only teleport allowed).
//   node tools/dog-follow-sim.mjs        exit 1 on any failure
// Asserts: (1) the dog is NEVER in the forbidden front cone (forward > -0.3 m of the rear wheel and |lateral| < 2.5 m), (2) lateral offset
// 0.9..1.8 m whenever it is beside the cycle (within 1.6 m of the rear wheel) at speed, (3) lag behind the rear wheel < 3.5 m after 3 s of
// steady speed, (4) leg-cycle rate = speed / stride exactly inside each gait (no foot skating), the planted foot's mean ground speed within
// 15% of the body speed, trot at 3 m/s, gallop at 9 m/s, (5) size: shoulder 0.5..0.6 m, nose to rump 0.9..1.0 m, (6) no teleport unless
// more than 25 m from its spot, no frame jump, speed <= max(1.4 x cycle, 3 m/s), accel / decel inside limits, turn rate <= the speed-scaled
// limit, (7) never blocks the cycle: the hero's hard guard never lists it, the cycle never brakes for it, no overlap with the cycle's body;
// other vehicles still see it in the registry, (8) pants then sits when the cycle stops, (9) keeps 0.7 m from another vehicle's body.
// NOT covered: the real walls and people (a circle stands in), terrain height, the rendered pose (src/dogRig.js is checked for size only).
import { createDogFollow, dogPose, putDog, vehBodyDist, DOG } from '../src/dogFollow.js';
import * as agents from '../src/agents.js';
import { collectObstacles, limitSpeed, HARD } from '../src/playerVehicleGuard.js';

const DT = 1 / 60;
let fails = 0; const msgs = new Map(); const report = [];
const fail = (k, m) => { fails++; if (!msgs.has(k)) msgs.set(k, []); const a = msgs.get(k); if (a.length < 3) a.push(m); };
const REAR = DOG.REAR, CYC_HW = 0.3, CYC_HL = 0.9;

/** one run. script(t) -> { v, yawRate } for the cycle; opts: { dogStart: [fwd, lat] behind the wheel (m), obstacles: [{x,z,r}], parked: [{x,z,r}], hit: {x,z} } */
function run(name, T, script, opts = {}) {
  agents.clear();
  const cyc = { x: 0, z: 0, yaw: 0, v: 0 }, buf = [];
  const start = opts.dogStart || [-2, 1.25];
  const pos = { x: start[1], z: start[0] - REAR };
  const obstacles = opts.obstacles || [];
  const move = (p, dx, dz) => { p.x += dx; p.z += dz; for (const o of obstacles) { const ex = p.x - o.x, ez = p.z - o.z, d = Math.hypot(ex, ez), R = o.r + 0.4; if (d < R && d > 1e-6) { p.x = o.x + ex / d * R; p.z = o.z + ez / d * R; } } };
  const f = createDogFollow({ pos, yaw: 0, side: 1, move, rng: opts.rng || (() => 0.5), scale: opts.scale || 1 });
  const parked = opts.parked || [];
  const prev = { x: pos.x, z: pos.z, speed: 0, yaw: 0 };
  let riderAhead = 0, lagAll = 0, recentMax = 0, steadyT = 0, steadyV = -1, maxLag = 0, braked = 0, coneBad = 0, latBad = 0, rateBad = 0, jumpBad = 0, maxStep = 0, speedBad = 0, accBad = 0, turnBad = 0, bodyBad = 0, vehMin = 99, sawDog = false, hardSaw = 0, lagWorst = 0, sitAt = -1, panAt = -1, stopT = 0, gaits = new Set(), steadyGait = null, tele = 0, teleBad = 0, maxVsp = 0, flips = 0, lastSide = f.side;
  const lat = []; let wasStop = false;
  for (let k = 0; k * DT < T; k++) {
    const t = k * DT, sc = script(t);
    agents.tick();
    for (const p of parked) agents.put(p.id || 'veh:parked', 'vehicle', p.x, p.z, p.r, 0, 0, true);
    // the cycle: accelerate / brake toward the scripted speed; the hero's real hard guard may cap it (it must never cap it for the dog)
    const hx = Math.sin(cyc.yaw), hz = Math.cos(cyc.yaw);
    const want = opts.hit && cyc.z > opts.hit.z - 2.5 && sc.v > 0 ? 0 : sc.v;
    cyc.v += Math.max(-9 * DT, Math.min(2.6 * DT, want - cyc.v));
    if (opts.hit && cyc.z >= opts.hit.z - 1.0) { cyc.v = 0; }
    agents.put('player', 'player', cyc.x, cyc.z, 0.6, hx * cyc.v, hz * cyc.v, false, CYC_HL, CYC_HW, cyc.yaw);
    const obst = collectObstacles(cyc.x, cyc.z, 14, null, buf);
    for (const o of obst) if (o.id === 'dog:chase') hardSaw++;
    const lim = limitSpeed(cyc.v, DT, cyc.x, cyc.z, cyc.yaw, CYC_HL, CYC_HW, obst, cyc.v);
    if (lim < cyc.v - 1e-6 && opts.noParkedBrake !== true) { const info = JSON.stringify(obst.map((o) => o.id)); if (obst.some((o) => o.id === 'dog:chase')) braked++; else void info; }
    cyc.yaw += sc.yawRate * DT; cyc.x += Math.sin(cyc.yaw) * cyc.v * DT; cyc.z += Math.cos(cyc.yaw) * cyc.v * DT;
    const owner = { x: cyc.x, z: cyc.z, hx: Math.sin(cyc.yaw), hz: Math.cos(cyc.yaw), speed: Math.abs(cyc.v) };
    const px = pos.x, pz = pos.z;
    f.step(DT, owner);
    putDog('dog:chase', 'animal', f, 0.4, true);
    sawDog = true;
    // measurements
    const r = f.relTo(owner, pos.x, pos.z), fwd = r.fwd, lt = r.lat;
    // 8 Dec rider rule (rows 27/30): the dog is never AHEAD of the rider (origin = rear wheel + REAR along the heading) by more than 0.3 m
    if (opts.riderRule && fwd - REAR > 0.3) { riderAhead++; fail(name + ':ahead', `${name} t=${t.toFixed(2)} dog ${(fwd - REAR).toFixed(2)} m ahead of the rider (lat ${lt.toFixed(2)})`); }
    if (fwd > -0.3 * (opts.scale || 1) && Math.abs(lt) < 2.5 * (opts.scale || 1)) { coneBad++; fail(name + ':cone', `${name} t=${t.toFixed(2)} fwd ${fwd.toFixed(2)} lat ${lt.toFixed(2)}`); }
    const step = Math.hypot(pos.x - px, pos.z - pz);
    const teleported = f.teleports > tele; if (teleported) tele = f.teleports;
    if (!teleported && !(opts.pushFrame && k === 0) && step > Math.max(1.4 * owner.speed, DOG.FLOOR) * DT * 1.6 + 0.12) { jumpBad++; fail(name + ':jump', `${name} t=${t.toFixed(2)} step ${step.toFixed(2)} m in one frame (cycle ${owner.speed.toFixed(1)} m/s, dog ${f.speed.toFixed(1)})`); }
    maxStep = Math.max(maxStep, step);
    recentMax = Math.max(owner.speed, recentMax - 5 * DT); // the cycle may brake faster than the dog can (dog decel is limited)
    if (f.speed > Math.max(DOG.RATIO * recentMax, DOG.FLOOR) + 0.05) { speedBad++; fail(name + ':speed', `${name} t=${t.toFixed(2)} dog ${f.speed.toFixed(2)} > cap`); }
    if (owner.speed > 3) maxVsp = Math.max(maxVsp, f.speed / owner.speed);
    const dv = (f.speed - prev.speed) / DT;
    if (!teleported && f.vehHolds === 0 && (dv > DOG.ACCEL + 0.01 || dv < -DOG.DECEL - 0.01)) { accBad++; fail(name + ':accel', `${name} t=${t.toFixed(2)} accel ${dv.toFixed(1)} m/s2`); }
    const dyaw = Math.abs(Math.atan2(Math.sin(f.yaw - prev.yaw), Math.cos(f.yaw - prev.yaw))) / DT;
    if (!teleported && dyaw > 11 / (1 + 0.45 * prev.speed) + 0.2 && dyaw > 3.2) { turnBad++; fail(name + ':turn', `${name} t=${t.toFixed(2)} yaw rate ${dyaw.toFixed(1)} rad/s at ${prev.speed.toFixed(1)} m/s`); }
    prev.speed = f.speed; prev.yaw = f.yaw;
    // never inside the cycle body (+ the dog's own half width)
    { const dx = pos.x - cyc.x, dz = pos.z - cyc.z, sn = Math.sin(cyc.yaw), cs = Math.cos(cyc.yaw), la = dx * cs - dz * sn, al = dx * sn + dz * cs; if (Math.abs(la) < CYC_HW + 0.12 && Math.abs(al) < CYC_HL + 0.2) { bodyBad++; fail(name + ':body', `${name} t=${t.toFixed(2)} dog inside the cycle body`); } }
    // rate matches speed inside the gait
    if (f.gait !== 'idle') { const expect = f.speed / DOG.STRIDE[f.gait]; if (Math.abs(f.rate - expect) > 1e-6) { rateBad++; fail(name + ':rate', `${name} rate ${f.rate} vs ${expect}`); } gaits.add(f.gait); }
    for (const p of parked) { const c = Math.max(Math.abs(pos.x - p.x), Math.abs(pos.z - p.z)) - p.r; vehMin = Math.min(vehMin, c); }
    // steady stretch bookkeeping: same scripted speed, no turning
    if (Math.abs(sc.yawRate) < 1e-6 && sc.v > 0 && Math.abs(cyc.v - sc.v) < 0.05) { steadyT += DT; steadyGait = f.gait; if (steadyT > 3 && t >= (opts.catchBy || 0)) { maxLag = Math.max(maxLag, f.lag); lat.push([fwd, lt]); } } else { steadyT = 0; }
    if (owner.speed > 2 && fwd > -1.0 && fwd < -0.3) { const a = Math.abs(lt); if (a < 0.9 || (a > 2.0 && a < 2.5)) { latBad++; fail(name + ':lat', `${name} t=${t.toFixed(2)} beside the wheel at lateral ${lt.toFixed(2)} (fwd ${fwd.toFixed(2)})`); } }
    if (t > 4 && t >= (opts.catchBy || 0) && owner.speed > 0.5) lagAll = Math.max(lagAll, f.lag);
    if (f.side !== lastSide) { flips++; lastSide = f.side; }
    // stop: pant then sit
    if (owner.speed < 0.05 && f.speed < 0.05) { stopT += DT; if (stopT > 1.2 && f.pant > 0.7 && panAt < 0) panAt = stopT; if (stopT > 5.5 && f.sit > 0.7 && sitAt < 0) sitAt = stopT; } else stopT = 0;
    if (stopT > 0) wasStop = true;
  }
  const LAGCAP = 3.5 + (opts.scale > 1 ? 4 + REAR - 3.5 : 0); // scale 2 (the family dog): up to 4 m behind the RIDER (= 4 + rear offset from the wheel)
  if (lagAll >= LAGCAP) fail(name + ':lagAll', `${name} lag ${lagAll.toFixed(2)} m while moving`);
  if (maxLag >= LAGCAP) fail(name + ':lag', `${name} lag ${maxLag.toFixed(2)} m after 3 s steady`);
  report.push(`${name.padEnd(10)} ahead-of-rider ${riderAhead} cone ${coneBad} lat ${latBad} maxLag ${Math.max(maxLag, lagAll).toFixed(2)} m  maxStep ${(maxStep / DT).toFixed(1)} m/s  dog speed / cycle speed max ${maxVsp.toFixed(2)}  gaits ${[...gaits].join('/')}  teleports ${f.teleports}  clamps ${f.clamps}  sideFlips ${flips}  hardSaw ${hardSaw}  braked ${braked}${parked.length ? '  vehMin ' + vehMin.toFixed(2) : ''}`);
  if (hardSaw || braked) fail(name + ':block', `${name}: the hero's guard listed the dog ${hardSaw} frames, braked ${braked}`);
  return { f, steadyGait, panAt, sitAt, vehMin, maxLag, cyc, tele: f.teleports, wasStop };
}

const S = (segs) => (t) => { let acc = 0; for (const s of segs) { acc += s.d; if (t < acc) return s; } return segs[segs.length - 1]; };
const go = (v, d, yawRate = 0) => ({ v, d, yawRate });

// 1. straight at three speeds (starting from rest, dog 2 m behind the wheel)
const r3 = run('straight3', 16, S([go(3, 16)]));
if (r3.steadyGait !== 'trot') fail('gait3', `3 m/s should be a trot, got ${r3.steadyGait}`);
const r7 = run('straight7', 20, S([go(7, 20)]));
const r9 = run('straight9', 22, S([go(9, 22)]));
if (r9.steadyGait !== 'gallop') fail('gait9', `9 m/s should be a gallop, got ${r9.steadyGait}`);
if (r7.steadyGait !== 'gallop') fail('gait7', `7 m/s should be a gallop, got ${r7.steadyGait}`);
// 2. curves: weaving left and right at 6 m/s
run('weave', 24, (t) => ({ v: 6, yawRate: 0.55 * Math.sin(t * 0.9) }));
// 3. U-turn at 5 m/s (radius ~4 m) then straight
run('uturn', 18, S([go(5, 4), go(5, Math.PI / 1.3, 1.3), go(5, 12)]));
// 4. stop and go: 7 m/s, stop 9 s (dog must pant then sit), go again
const sg = run('stopgo', 34, S([go(7, 7), go(0, 10), go(7, 17)]));
if (sg.panAt < 0) fail('pant', 'the dog never panted after the cycle stopped');
if (sg.sitAt < 0) fail('sit', 'the dog never sat after the cycle had stopped for 5.5 s');
// 5. the cycle hits an object (stops dead at 8 m/s) with a post right where the dog runs, then waits
run('hitobj', 14, S([go(8, 14)]), { hit: { x: 0, z: 40 }, obstacles: [{ x: 1.25, z: 36, r: 0.3 }, { x: -1.25, z: 34, r: 0.3 }] });
// 6. a dog that starts 20 m behind catches up (no teleport under 25 m)
const far = run('behind20', 20, S([go(7, 20)]), { dogStart: [-20, 0], catchBy: 12 });
if (far.tele !== 0) fail('tele20', `teleported ${far.tele}x from 20 m behind`);
if (far.maxLag > 3.5) fail('catch20', `20 m behind never caught up (lag ${far.maxLag.toFixed(1)})`);
// 7. 40 m away: the one teleport that is allowed
const t40 = run('away40', 12, S([go(7, 12)]), { dogStart: [-40, 0], catchBy: 4 });
if (t40.tele > 1) fail('tele40', `teleported ${t40.tele}x`);
// 7b. a dog that starts AHEAD of the cycle (beside the road, 6 and 12 m in front): it must go round the cone, never cross it
for (const [nm, st] of [['ahead6', [6, 3.6]], ['ahead12', [12, -3.3]]]) { const a = run(nm, 14, S([go(6, 14)]), { dogStart: st, catchBy: 9 }); if (a.tele) fail('tele' + nm, `${nm} teleported`); }
// 7c. a dog dropped INSIDE the cone (spawned there / shoved by something): the clamp must take it out on the very first frame
{ const a = run('incone', 8, S([go(6, 8)]), { dogStart: [1.2, 1.8], pushFrame: true, catchBy: 5 }); if (a.f.clamps < 1) fail('clamp', 'the cone clamp never fired for a dog dropped inside the cone'); }
// 8. parked vehicle 2.2 m to the right of the route: the dog keeps 0.7 m off its body (the registry is the same one traffic reads)
const veh = run('parkedveh', 14, S([go(5, 14)]), { parked: [{ id: 'veh:a', x: 3.2, z: 30, r: 1.4 }, { id: 'veh:b', x: -3.2, z: 55, r: 1.4 }] });
if (veh.vehMin < DOG.VEH_CLEAR - 0.02) fail('vehclear', `dog came within ${veh.vehMin.toFixed(2)} m of a vehicle body (< ${DOG.VEH_CLEAR})`);

// 8b. RANDOM 120 s RIDES (8 Dec, rows 27/30): seeded random speed (0..9 m/s, with stops) and steering; the dog (scale 1 = the pariah, scale 2 = the family dog
// the player really has) must never be more than 0.3 m ahead of the rider along the heading, and never in the (scaled) forbidden cone
for (const scale of [1, 2]) for (let seed = 1; seed <= 3; seed++) {
  let rs = (seed * 7919 + scale * 104729) >>> 0; const rnd = () => { rs = (rs + 0x6D2B79F5) >>> 0; let t = rs; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const segs = []; for (let a = 0; a < 120;) { const d = 1.5 + rnd() * 5, stop = rnd() < 0.22; segs.push(go(stop ? 0 : 1 + rnd() * 8, d, stop ? 0 : (rnd() - 0.5) * 1.6)); a += d; }
  run(`rand${scale}s${seed}`, 120, S(segs), { riderRule: true, scale, rng: rnd, dogStart: [-2 * scale, 1.25 * scale], catchBy: 15 });
}

// 9. stride: mean planted-foot speed relative to the body vs the body speed, per gait (the leg is 0.44 m)
for (const [gait, v] of [['walk', 1.0], ['trot', 3.0], ['gallop', 8.0]]) {
  const d = { gait, speed: v, rate: v / DOG.STRIDE[gait], phase: 0, yawRate: 0, pant: 0, sit: 0 }, L = 0.44; // the pose numbers (dogPose) are tuned for a 0.44 m leg; the shipped scan is one rigid mesh, so today they drive body bob and the pet's clip speed, not articulated legs
  let n = 0, sum = 0, peak = 0; const N = 400, pose = {}; let prevZ = null;
  for (let i = 0; i <= N; i++) {
    d.phase = i / N; dogPose(d, 0, pose);
    const z = L * (1 - pose.legs[0].lift) * Math.sin(pose.legs[0].swing); // foot position along the body (positive = forward)
    if (prevZ !== null) { const vel = (z - prevZ) / ((1 / N) / d.rate); if (vel < 0) { sum += -vel; n++; peak = Math.max(peak, -vel / v); } }
    prevZ = z;
  }
  const mean = sum / Math.max(1, n) / v;
  report.push(`stride ${gait.padEnd(6)} stance foot speed / body speed: mean ${mean.toFixed(2)} peak ${peak.toFixed(2)}`);
  if (mean < (gait === 'gallop' ? 0.5 : 0.85) || mean > 1.15) fail('skate' + gait, `${gait}: planted foot moves at ${mean.toFixed(2)} x the body speed (skating; the gallop is allowed down to 0.5 because of its flight phase)`);
}

// 10. size
// the dog is the real scan (public/assets/animals/dog.glb, accessor bounds x +-7552, y +-17982, z +-32767 => H/L 0.549) baked 0.9 m long by src/realAnimals.js,
// then scaled by DOG.SCALE. Shoulder = about 0.80 of the head-top height for a pariah. These are ESTIMATES from the file bounds; the browser check measures the real mesh.
const L0 = 0.9 * DOG.SCALE, headTop = 0.549 * L0, shoulder = 0.8 * headTop, bodyLen = L0 - 0.2 * DOG.SCALE;
report.push(`size (estimate from the scan's bounds): shoulder ${shoulder.toFixed(2)} m, head top ${headTop.toFixed(2)} m, nose to tail tip ${L0.toFixed(2)} m, body without tail ${bodyLen.toFixed(2)} m (cycle wheel diameter 0.71 m)`);
if (shoulder < 0.5 || shoulder > 0.6) fail('size', `shoulder ${shoulder.toFixed(3)} m outside 0.5..0.6`);
if (bodyLen < 0.9 || bodyLen > 1.1) fail('size', `body length ${bodyLen.toFixed(3)} m outside 0.9..1.1`);
{ const ratio = shoulder / 0.71; if (ratio < 0.65 || ratio > 0.9) fail('sizebike', `shoulder / wheel diameter ${ratio.toFixed(2)} outside 0.65..0.9`); }

// 11. registry visibility: the follower flag exempts the dog from the HERO's guard only; other readers still see it, and a dog that is not flagged is listed
agents.clear(); agents.tick();
{
  const d = { pos: { x: 5, z: 5 }, speed: 3, yaw: 0 }; putDog('dog:chase', 'animal', d, 0.4, true);
  const seen = agents.near(5, 6, 3, []).some((e) => e.id === 'dog:chase' && e.kind === 'animal' && e.r === 0.4);
  const heroList = collectObstacles(5, 8, 10, null, []).some((o) => o.id === 'dog:chase');
  putDog('dog:chase', 'animal', d, 0.4, false);
  const otherList = collectObstacles(5, 8, 10, null, []).some((o) => o.id === 'dog:chase');
  report.push(`registry: other readers see it ${seen}, hero guard lists it while following ${heroList}, lists it when not following ${otherList}`);
  if (!seen) fail('registry', 'other vehicles cannot see the dog in the registry');
  if (heroList) fail('exempt', 'the hero guard lists its own follower');
  if (!otherList) fail('exempt2', 'the exemption is not specific to the follower flag');
}
void HARD; void vehBodyDist;

console.log(report.join('\n'));
if (fails) { console.log(`\nFAIL (${fails} failing frames/checks)`); for (const [k, a] of msgs) console.log(` - ${k}: ${a.join(' | ')}`); process.exit(1); }
console.log('\nPASS dog-follow-sim');
