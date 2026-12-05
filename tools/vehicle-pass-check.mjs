#!/usr/bin/env node
/**
 * Vehicle pass check (5 Dec, art director: the NOSE moves first, each vehicle kind moves as that kind really moves).
 * Pure node, no browser. Runs the real traffic core (src/roamingTraffic.js createTrafficCore + STEER table) on the real lane graph, FOR EACH of the 6 kinds
 * separately, as the vehicle under test ("subject"): bicycle, motorbike, moped, auto_rickshaw, tuk_tuk, old_tractor (the 6.6 m rig).
 * Road types: straight road, curved road, junction connector (road -> connector -> exit road).
 * Scenarios (11): seated person, walking person crossing, dog crossing, a stopped vehicle of each of the 5 other kinds, two-way oncoming traffic alone,
 * seated person + oncoming, stopped vehicle + oncoming.  Starting speeds: low / mid / max of the kind's range.  Seeds: 1, 2, 3.  = 297 runs per kind.
 * Asserts per run (subject only):
 *   - 0 overlaps with any agent or vehicle (min edge gap reported: circle vs oriented box for agents, SAT separation for vehicles)
 *   - all four body corners inside the road width on road lanes (overshoot reported)
 *   - steering yaw rate |psiW| <= the kind's yawMax, yaw acceleration <= yawAcc, heading offset rate relative to the lane <= 1.1 x yawMax (no snap; lane-polyline corners excluded, total body rate printed as info)
 *   - nose leads: the heading offset starts BEFORE lat grows (lead time reported), and lat never moves without the heading (no sliding)
 *   - never stopped over 15 s
 *   - no corner inside a wall / house / solid, none on a raised no-vehicle zone the kind cannot climb (src/noVehicle.js)
 *   - after the pass, final lat returns to 0 and heading to the lane yaw
 * Usage: node tools/vehicle-pass-check.mjs [kind]    (exit 1 on any FAIL)
 */
import fs from 'node:fs';
globalThis.__DOPAHAR_LAYOUT = 'new';
const U = (p) => new URL(p, import.meta.url);
const { buildLaneGraph, sampleLane } = await import(U('../src/laneGraph.js'));
const { createTrafficCore, STEER, KINDS } = await import(U('../src/roamingTraffic.js'));
const agents = await import(U('../src/agents.js'));
const { noVehicleAt, STEP_LIMIT } = await import(U('../src/noVehicle.js'));
const { MAP_COMPOUND_WALLS, createMapCompoundWall } = await import(U('../src/mapCompoundWalls.js'));
const { rectCorners } = await import(U('../src/kit/housesPlan.js'));

const DT = 0.05, TOTAL_YAW = 1.2, MAX_STOP = 15, SEEDS = [1, 2, 3], NAMES = Object.keys(STEER), ONLY = process.argv[2] || null;
const STEP = { bicycle: STEP_LIMIT.cycle, old_tractor: STEP_LIMIT.tractor }, stepOf = (k) => STEP[k] ?? STEP_LIMIT.motor;
const wrapA = (a) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };

// ---- solids (same data as tools/lane-wall-check.mjs)
const solids = [];
const bbOf = (pts) => ({ minX: Math.min(...pts.map((p) => p[0])), maxX: Math.max(...pts.map((p) => p[0])), minZ: Math.min(...pts.map((p) => p[1])), maxZ: Math.max(...pts.map((p) => p[1])) });
{
  const plan = JSON.parse(fs.readFileSync(U('../src/kit/housesPlanData.json')));
  for (const r of plan.rows) { const [, x, z, ry, w, d] = r; const ring = rectCorners(x, z, ry, w, d); solids.push({ ring, ...bbOf(ring) }); }
  const map = JSON.parse(fs.readFileSync(U('../src/layout/mapData.json')));
  const SOLID = /house|shop|store|clinic|\bbank\b|godown|repair|workshop|Hardware|Fertiliser|Grocery|Mobile|Seeds|Dhaba|Tea stall|kiosk|sqx|sqh|Transformer|shelter|pump/i;
  const SKIP = /field|orchard|greenbelt|grazing|ground|patch|plot|sign$|canal|bank \(/i;
  for (const o of map.objects) { const ring = o.rings?.[0]; if (!ring || ring.length < 3 || !SOLID.test(o.label) || SKIP.test(o.label.split('|')[0]) || /canal/i.test(o.label)) continue; solids.push({ ring, ...bbOf(ring) }); }
  const THREE = { Mesh: class { constructor() { this.userData = {}; } add() {} }, BufferGeometry: class {}, MeshBasicMaterial: class {} };
  for (const e of MAP_COMPOUND_WALLS) { let runs = []; createMapCompoundWall(e, (c, n, r) => { runs = r; return { add() {} }; }, THREE); runs.forEach((r) => solids.push({ seg: [[r.a.x, r.a.z], [r.b.x, r.b.z]], thick: 0.15, ...bbOf([[r.a.x, r.a.z], [r.b.x, r.b.z]]) })); }
}
const segD = (x, z, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], L = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / L)); return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t); };
const inRing = (ring, x, z) => { let c = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const [xi, zi] = ring[i], [xj, zj] = ring[j]; if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c; } return c; };
const inSolid = (x, z) => { for (const o of solids) { if (x < o.minX - 0.2 || x > o.maxX + 0.2 || z < o.minZ - 0.2 || z > o.maxZ + 0.2) continue; if (o.seg ? segD(x, z, o.seg[0], o.seg[1]) <= o.thick : inRing(o.ring, x, z)) return true; } return false; };

// ---- lanes
const g = buildLaneGraph();
const yawSpan = (l, from = 0, to = l.len) => { let m = 0, at = from; for (let s = from; s + 25 <= to; s += 5) { const d = wrapA(sampleLane(l, s + 25).yaw - sampleLane(l, s).yaw); if (Math.abs(d) > Math.abs(m)) { m = d; at = s + 12.5; } } return { m, at }; };
const wide = g.roadLanes.filter((l) => l.width >= 4.4 && l.twin && !l.noMotor).sort((a, b) => a.width - b.width || a.id - b.id);
const STRAIGHT = wide.filter((l) => l.len > 140 && Math.abs(yawSpan(l).m) < 0.05);
const CURVED = wide.filter((l) => l.len > 100 && Math.abs(yawSpan(l).m) > 0.3);
const JUNCT = []; for (const l of wide) if (l.len > 60) for (const c of l.next) if (c.turn !== 'uturn' && c.dst.len > 45 && c.dst.width >= 4.4 && c.dst.twin) JUNCT.push({ A: l, c });
if (!STRAIGHT.length || !CURVED.length || !JUNCT.length) { console.log('FAIL: no suitable lanes', STRAIGHT.length, CURVED.length, JUNCT.length); process.exit(1); }
const ROADS = ['straight', 'curved', 'junction'];
// 5 Dec scope change (coordinator, after lane.noRig landed in src/laneGraph.js): the 6.6 m rig can never spawn on or be routed onto a noRig lane,
// so the rig is tested on rig-legal lanes only, and a stopped rig is never placed on a noRig lane (that scenario is reported as n/a, not passed).
const RIG_CURVED = wide.filter((l) => !l.noRig && l.len > 100 && Math.abs(yawSpan(l).m) > 0.15); // the two 0.3 rad bends are noRig now (6.5 m radius): the rig's curve runs use the sharpest rig-legal bends instead
const RIG_SETS = { STRAIGHT: STRAIGHT.filter((l) => !l.noRig), CURVED: RIG_CURVED, JUNCT: JUNCT.filter(({ A, c }) => !A.noRig && !c.noRig && !c.dst.noRig) };
function layoutOf(road, seed, rig = false) {
  const i = seed - 1;
  if (rig) { const { STRAIGHT, CURVED, JUNCT } = RIG_SETS; return layoutIn(road, i, STRAIGHT, CURVED, JUNCT); }
  return layoutIn(road, i, STRAIGHT, CURVED, JUNCT);
}
function layoutIn(road, i, STRAIGHT, CURVED, JUNCT) {
  if (road === 'straight') { const A = STRAIGHT[i % STRAIGHT.length], s0 = 6 + i * 1.5; return { A, s0, TL: A, sO: s0 + 55, dObs: 55 }; }
  if (road === 'curved') { const A = CURVED[i % CURVED.length], { at } = yawSpan(A), sO = Math.min(at, A.len - 15), s0 = Math.max(6, sO - 45); return { A, s0, TL: A, sO, dObs: sO - s0 }; }
  const { A, c } = JUNCT[(i * 5) % JUNCT.length], s0 = A.len - 28; return { A, s0, c, TL: c.dst, sO: 20, dObs: A.len - s0 + c.len + 20 };
}

const SCEN = ['seated', 'walker', 'dog', ...NAMES.map((k) => 'stopped:' + k), 'oncoming', 'seated+oncoming', 'stopped+oncoming'];
const rect = (v) => { const c = Math.cos(v.yaw), s = Math.sin(v.yaw); return { x: v.x, z: v.z, ax: [s, c], az: [c, -s], hl: v.hl, hw: v.hw }; };
function gapVV(a, b) { // SAT: largest separation over the 4 axes (negative = overlap depth)
  const A = rect(a), B = rect(b), dx = B.x - A.x, dz = B.z - A.z; let best = -1e9;
  for (const ax of [A.ax, A.az, B.ax, B.az]) { const d = Math.abs(dx * ax[0] + dz * ax[1]); const pr = (R) => R.hl * Math.abs(R.ax[0] * ax[0] + R.ax[1] * ax[1]) + R.hw * Math.abs(R.az[0] * ax[0] + R.az[1] * ax[1]); best = Math.max(best, d - pr(A) - pr(B)); }
  return best;
}
const corners = (v) => { const fx = Math.sin(v.yaw), fz = Math.cos(v.yaw); return [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([a, b]) => [v.x + fx * v.hl * a - fz * v.hw * b, v.z + fz * v.hl * a + fx * v.hw * b]); };

function run(kind, road, scen, mode, seed, wantTrace) {
  agents.clear();
  let sd = seed * 7919 + NAMES.indexOf(kind) * 131 + SCEN.indexOf(scen) * 17 + mode * 3 + 5; const rnd = () => { sd = (sd * 1664525 + 1013904223) >>> 0; return sd / 4294967296; };
  const core = createTrafficCore(g, rnd, agents.markYield), K = KINDS[kind], S = STEER[kind];
  const { A, s0, c, TL, sO, dObs } = layoutOf(road, seed, !!K.rig);
  const start = K.speed[0] + (K.speed[1] - K.speed[0]) * (mode / 2);
  const sub = core.tryAdd({ kind, len: K.len, wid: K.wid, cruise: start }, A, s0 + rnd() * 2);
  if (!sub) return { err: 'no spawn' };
  sub.speed = start; if (c) sub.plan = [A, c, c.dst];
  const frame = (L, s) => { const q = sampleLane(L, s); return { q, lx: q.tz, lz: -q.tx }; }; // lx, lz: left of travel
  const W = TL.width, others = [], walkers = [], statics = [];
  const addVeh = (k, L, s, cruise) => { const o = KINDS[k]; return core.tryAdd({ kind: k, len: o.len, wid: o.wid, cruise }, L, s); };
  const sitOff = [-0.4, 0, 0.4][seed - 1];
  if (scen === 'seated' || scen === 'seated+oncoming') { const f = frame(TL, sO); statics.push({ id: 'sitter', kind: 'person', r: 0.3, x: f.q.x + f.lx * -sitOff, z: f.q.z + f.lz * -sitOff, vx: 0, vz: 0, static: true }); }
  if (scen === 'walker' || scen === 'dog') {
    const dog = scen === 'dog', f = frame(TL, sO), sp = dog ? 3 : 1.2;
    const a = { x: f.q.x + f.lx * (W / 4 + 1.5), z: f.q.z + f.lz * (W / 4 + 1.5) }, b = { x: f.q.x - f.lx * (3 * W / 4 + 1.5), z: f.q.z - f.lz * (3 * W / 4 + 1.5) };
    walkers.push({ id: scen, kind: dog ? 'animal' : 'person', r: dog ? 0.35 : 0.3, speed: sp, look: dog ? [1, 3] : [1.5, 5], a, b, x: a.x, z: a.z, vx: 0, vz: 0, dir: 1, mode: 'wait', wait: Math.max(0, (dObs - (dog ? 11 : 14)) / Math.max(start, 1)) + rnd() });
  }
  if (scen.startsWith('stopped')) { const k = scen === 'stopped+oncoming' ? NAMES[(seed + mode) % NAMES.length] : scen.slice(8); if (KINDS[k].rig && TL.noRig) return { na: `stopped rig on noRig lane ${TL.id}` }; const o = addVeh(k, TL, sO, 0); if (!o) return { err: 'no stopped spawn' }; o.speed = 0; others.push(o); }
  const onc = scen.includes('oncoming'), oncList = [];
  const refill = () => { if (!onc) return; for (let i = oncList.length - 1; i >= 0; i--) if (oncList[i].lane !== TL.twin) { core.remove(oncList[i]); oncList.splice(i, 1); } if (oncList.every((o) => o.s > 300) && oncList.length < 4) { const k = NAMES[Math.floor(rnd() * NAMES.length)], o = addVeh(k, TL.twin, 8, KINDS[k].speed[0] + rnd() * (KINDS[k].speed[1] - KINDS[k].speed[0])); if (o) oncList.push(o); } };
  if (onc) { for (let s = 10 + rnd() * 20; s < TL.twin.len - 20 && oncList.length < 3; s += 300) { const k = NAMES[Math.floor(rnd() * NAMES.length)], o = addVeh(k, TL.twin, s, KINDS[k].speed[0] + rnd() * (KINDS[k].speed[1] - KINDS[k].speed[0])); if (o) oncList.push(o); } }
  const clearToGo = (w) => core.vehicles.every((v) => { const tx = w.b.x - w.a.x, tz = w.b.z - w.a.z, tl = Math.hypot(tx, tz), ux = tx / tl, uz = tz / tl, rx = v.x - w.a.x, rz = v.z - w.a.z, along = rx * ux + rz * uz, off = rx * uz - rz * ux; if (along < -3 || along > tl + 3) return true; const vel = -(Math.sin(v.yaw) * uz - Math.cos(v.yaw) * ux) * v.speed, d = Math.abs(off) - v.hl; if (d < w.look[1]) return false; return !(Math.sign(off) * vel < 0 && d / Math.max(0.1, Math.abs(vel)) < w.look[0]); });

  const r = { minAg: 1e9, minVeh: 1e9, overlaps: 0, yawMax: 0, yawAny: 0, psiW: 0, psiAcc: 0, over: 0, stop: 0, lead: null, leadBad: 0, slide: 0, wall: 0, noV: 0, passes: 0, finalLat: 0, finalYaw: 0, finalOK: true, crab: 0, done: false, trace: [], steps: 0, noseDone: false };
  let trav = 0, quiet = 0, pQ = 0, pOff = 0, pYaw = sub.yaw, pW = 0, pLat = sub.lat, tPsi = null, tLat = null, settleT = 0, passedAt = null, lastTr = -9, crab0 = core.stats.crab, lat0 = 0;
  const horizon = 160;
  for (let k = 0; k * DT < horizon; k++) {
    const t = k * DT;
    for (const w of walkers) {
      if (w.mode === 'wait') { w.vx = w.vz = 0; w.wait -= DT; if (w.wait <= 0 && clearToGo(w)) w.mode = 'go'; }
      else { const to = w.dir > 0 ? w.b : w.a, dx = to.x - w.x, dz = to.z - w.z, d = Math.hypot(dx, dz); if (d < w.speed * DT) { w.x = to.x; w.z = to.z; w.dir = -w.dir; w.mode = 'wait'; w.wait = 3 + rnd() * 4; w.vx = w.vz = 0; } else { w.vx = (dx / d) * w.speed; w.vz = (dz / d) * w.speed; w.x += w.vx * DT; w.z += w.vz * DT; } }
    }
    const all = [...walkers, ...statics];
    agents.tick(); for (const a of all) agents.put(a.id, a.kind, a.x, a.z, a.r, a.vx, a.vz, !!a.static);
    core.step(DT, null, agents.near(sub.x, sub.z, 400).map((e) => ({ ...e })));
    refill(); r.steps++;
    if (!core.vehicles.includes(sub)) return { err: 'subject removed' };
    const v = sub, q = sampleLane(v.lane, Math.min(v.s, v.lane.len)), fx = Math.sin(v.yaw), fz = Math.cos(v.yaw);
    trav += v.speed * Math.cos(v.psi) * DT;
    // steering limits
    const yr = Math.abs(wrapA(v.yaw - pYaw)) / DT, lr = Math.abs(wrapA(q.yaw - pQ)) / DT; const qa = sampleLane(v.lane, v.s - 1), qb = sampleLane(v.lane, v.s + 1), cy = Math.atan2(qb.x - qa.x, qb.z - qa.z), off = wrapA(v.yaw - cy) /* 5 Dec: offset against the same 2 m chord heading the core drives by (src/roamingTraffic.js place), not the raw polyline segment */, orr = Math.abs(wrapA(off - pOff)) / DT; pOff = off; if (lr >= 0.5) quiet = t + 0.6; if (k > 0 && t > quiet && orr > r.yawMax) r.yawMax = orr; if (k > 0 && yr > r.yawAny) r.yawAny = yr; pYaw = v.yaw; pQ = q.yaw; // total body yaw rate, judged where the lane geometry itself is smooth (a polyline corner of the lane graph is not the steering)
    if (Math.abs(v.psiW) > r.psiW) r.psiW = Math.abs(v.psiW); const pa = Math.abs(v.psiW - pW) / DT; if (pa > r.psiAcc) r.psiAcc = pa; pW = v.psiW;
    // nose first, never slide
    if (tPsi === null && Math.abs(v.psi) > 0.005) tPsi = t; if (tLat === null && Math.abs(v.lat - lat0) > 0.02) tLat = t;
    { const dl = v.lat - pLat; if (Math.abs(dl - v.latRate * DT) > 1e-6 && Math.abs(dl) > 0.011 && core.stats.crab === crab0) r.slide++; pLat = v.lat; }
    // agents / vehicles
    for (const o of all) { const dx = o.x - v.x, dz = o.z - v.z, al = dx * fx + dz * fz, si = dx * -fz + dz * fx, ca = Math.max(-v.hl, Math.min(v.hl, al)), cb = Math.max(-v.hw, Math.min(v.hw, si)), e = Math.hypot(al - ca, si - cb) - o.r; if (e < r.minAg) r.minAg = e; if (e < 0) r.overlaps++; }
    for (const o of core.vehicles) { if (o === v || Math.hypot(o.x - v.x, o.z - v.z) > 12) continue; const e = gapVV(v, o); if (e < r.minVeh) r.minVeh = e; if (e < 0) r.overlaps++; }
    const cs = corners(v);
    if (v.lane.kind === 'road') { // all four corners inside the road: lateral from the lane frame at the corner's own along-position
      const W2 = v.lane.width; for (const [cx, cz] of cs) { const a = (cx - q.x) * q.tx + (cz - q.z) * q.tz, q2 = sampleLane(v.lane, Math.max(0, Math.min(v.lane.len, v.s + a))), lc = (cx - q2.x) * -q2.tz + (cz - q2.z) * q2.tx, ov = Math.max(-W2 / 4 - lc, lc - 3 * W2 / 4, 0); if (ov > r.over) r.over = ov; }
    }
    if (k % 4 === 0) { for (const [cx, cz] of cs) { if (inSolid(cx, cz)) r.wall++; if (noVehicleAt(cx, cz, stepOf(kind))) r.noV++; } }
    if (v.stopT > r.stop) r.stop = v.stopT;
    if (wantTrace && t - lastTr >= 0.5) { lastTr = t; r.trace.push(`t ${t.toFixed(1)}  speed ${v.speed.toFixed(2)}  lat ${v.lat.toFixed(2)}  yaw-offset ${wrapA(v.yaw - q.yaw).toFixed(3)}  (psi ${v.psi.toFixed(3)})`); }
    if (process.env.DBG === `${kind}/${road}/${scen}/${mode}/${seed}` && k % 10 === 0) console.log('D', t.toFixed(1), 'sp', v.speed.toFixed(2), 'lat', v.lat.toFixed(2), '->', v.latTarget.toFixed(2), 'psi', v.psi.toFixed(3), 'stopT', v.stopT.toFixed(1), 'pass', !!v.pass, 'ot', !!v.overtake, 'hold', !!v.agentHold, 'obsT', v.obsT.toFixed(1), 's', v.s.toFixed(1), v.lane.kind, 'onc', oncList.map((o) => (o.lane === TL.twin ? (TL.len - o.s).toFixed(0) : 'x')).join(','), 'sit d', statics[0] ? Math.hypot(statics[0].x - v.x, statics[0].z - v.z).toFixed(1) : '-');
    // end: passed the obstacle, then settled on a road lane
    if (passedAt === null && trav > dObs + v.hl + 8) passedAt = t;
    if (passedAt !== null && v.lane.kind === 'road' && !v.pass && !v.overtake && Math.abs(v.lat) < 0.011 && Math.abs(v.psi) < 0.011) { r.done = true; break; }
    if (passedAt !== null && t - passedAt > 25) break;
  }
  const q = sampleLane(sub.lane, Math.min(sub.s, sub.lane.len));
  r.finalLat = Math.abs(sub.lat); r.finalYaw = Math.abs(wrapA(sub.yaw - q.yaw)); r.finalOK = r.done && r.finalLat < 0.05 && r.finalYaw < 0.03;
  r.passes = (core.stats.passes || 0) + core.stats.overtakes; r.crab = core.stats.crab - crab0;
  if (tLat !== null) { r.lead = tPsi === null ? -1 : tLat - tPsi; if (r.lead <= 0) r.leadBad++; }
  return r;
}

let anyFail = false; const rows = [];
for (const kind of NAMES) {
  if (ONLY && ONLY !== kind) continue;
  const S = STEER[kind], A = { n: 0, minAg: 1e9, minVeh: 1e9, overlaps: 0, yaw: 0, psiW: 0, psiAcc: 0, over: 0, stop: 0, lead: 1e9, minLeadSeen: 1e9, leadBad: 0, slide: 0, wall: 0, noV: 0, passes: 0, finalBad: 0, crab: 0, err: 0, stopBad: 0, firstFails: [] };
  let trace = null;
  for (const road of ROADS) for (const scen of SCEN) for (let mode = 0; mode < 3; mode++) for (const seed of SEEDS) {
    const wantTrace = !trace && road === 'straight' && scen === 'seated' && mode === 1 && seed === 1;
    const r = run(kind, road, scen, mode, seed, wantTrace); A.n++;
    if (r.na) { A.na = (A.na || 0) + 1; A.n--; continue; }
    if (r.err) { A.err++; if (A.firstFails.length < 4) A.firstFails.push(`${road}/${scen}/m${mode}/s${seed}: ${r.err}`); continue; }
    if (wantTrace) trace = r.trace;
    A.minAg = Math.min(A.minAg, r.minAg); A.minVeh = Math.min(A.minVeh, r.minVeh); A.overlaps += r.overlaps; A.yaw = Math.max(A.yaw, r.yawMax); A.yawAny = Math.max(A.yawAny || 0, r.yawAny); A.psiW = Math.max(A.psiW, r.psiW); A.psiAcc = Math.max(A.psiAcc, r.psiAcc);
    A.over = Math.max(A.over, r.over); A.stop = Math.max(A.stop, r.stop); A.leadBad += r.leadBad; if (r.lead !== null) A.lead = Math.min(A.lead, r.lead); A.slide += r.slide; A.wall += r.wall; A.noV += r.noV; A.passes += r.passes;
    if (!r.finalOK) A.finalBad++; if (r.stop > MAX_STOP) A.stopBad++;
    const why = []; if (r.overlaps) why.push(`overlap ag ${r.minAg.toFixed(2)} veh ${r.minVeh.toFixed(2)}`); if (r.over > 0.001) why.push(`corner ${r.over.toFixed(2)}`); if (r.stop > MAX_STOP) why.push(`stuck ${r.stop.toFixed(0)}s`); if (r.leadBad) why.push('nose-lead'); if (r.slide) why.push('slide'); if (r.wall || r.noV) why.push('wall/zone'); if (!r.finalOK) why.push(`final lat ${r.finalLat.toFixed(2)} yaw ${r.finalYaw.toFixed(2)} done ${r.done}`); if (r.yawMax > STEER[kind].yawMax * 1.1) why.push(`yaw ${r.yawMax.toFixed(2)}`);
    if (why.length && (A.firstFails.length < 6 || (r.overlaps && A.firstFails.filter((x) => /overlap/.test(x)).length < 3))) A.firstFails.push(`${road}/${scen}/m${mode}/s${seed}: ${why.join(', ')}`);
  }
  const bad = A.err || A.overlaps || A.over > 0.001 || A.stopBad || A.leadBad || A.slide || A.wall || A.noV || A.finalBad || A.yaw > S.yawMax * 1.1 || A.psiW > S.yawMax + 1e-9 || A.psiAcc > S.yawAcc + 1e-6 || A.passes === 0;
  if (bad) anyFail = true;
  rows.push({ kind, A, bad, trace });
}
const pad = (s, n) => String(s).padEnd(n);
console.log(`lanes: straight ${STRAIGHT.length}, curved ${CURVED.length}, junction pairs ${JUNCT.length} (rig: ${RIG_SETS.STRAIGHT.length}/${RIG_SETS.CURVED.length}/${RIG_SETS.JUNCT.length}, n/a runs: ${rows.map((r) => r.kind + ' ' + (r.A.na || 0)).join(', ')}); ${SCEN.length} scenarios x 3 roads x 3 speeds x ${SEEDS.length} seeds per kind`);
console.log(pad('kind', 14) + pad('runs', 6) + pad('minGapAg', 10) + pad('minGapVeh', 10) + pad('offRate', 9) + pad('steerW/lim', 12) + pad('overshoot', 10) + pad('maxStop', 9) + pad('lead(s)', 8) + pad('slide', 6) + pad('wall/zone', 10) + pad('passes', 7) + 'result');
for (const { kind, A, bad } of rows) console.log(pad(kind, 14) + pad(A.n, 6) + pad(A.minAg.toFixed(2), 10) + pad(A.minVeh.toFixed(2), 10) + pad(A.yaw.toFixed(2), 9) + pad(`${A.psiW.toFixed(2)}/${STEER[kind].yawMax}`, 12) + pad(A.over.toFixed(3), 10) + pad(A.stop.toFixed(1), 9) + pad(A.lead === 1e9 ? '-' : A.lead.toFixed(2), 8) + pad(A.slide, 6) + pad(`${A.wall}/${A.noV}`, 10) + pad(A.passes, 7) + (bad ? 'FAIL' : 'PASS'));
for (const { kind, A, bad, trace } of rows) {
  console.log(`\n== ${kind}: pass trace (straight road, seated person, mid speed, seed 1)  yawAcc max ${A.psiAcc.toFixed(2)}/${STEER[kind].yawAcc}  overlaps ${A.overlaps}  finalBad ${A.finalBad}  stuck ${A.stopBad}`);
  if (trace) { const f = trace.findIndex((l) => !/\(psi -?0\.0[01]/.test(l)), i0 = Math.max(0, f - 3); console.log(trace.slice(i0, i0 + 26).join('\n')); }
  if (bad) for (const f of A.firstFails) console.log('  FAIL ' + f);
}
console.log(anyFail ? '\nFAIL' : '\nPASS'); process.exit(anyFail ? 1 : 0);
