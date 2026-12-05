// Yield sim (5 Dec, art director: NO vehicle may ever hit a person or animal). Headless, pure node: runs the real traffic core
// (src/roamingTraffic.js createTrafficCore + src/yieldCore.js) on the real lane graph with 8 vehicles fed onto one busy lane, and three agents
// on it: a walker crossing the road at 1.2 m/s, a dog crossing at 3 m/s, and a static sitter partly inside the lane. Agents use the registry
// (src/agents.js) exactly as the game does. Walkers look before they step out (no vehicle within 1.5 s / 5 m), the dog only checks 1 s / 3 m.
// Asserts, every 0.05 s for 3 minutes: zero vehicle-agent overlaps; min gap (bumper to agent edge) when a vehicle is stopped for an agent >= 2 m;
// (the dog is impulsive: it may dart out 3 m in front of a moving vehicle, so its floor is 1.2 m, no touch); no vehicle stopped > 15 s; vehicles yielded and then resumed (yields > 0, all holds ended or ending).
// Usage: node tools/yield-sim.mjs [seeds, default "1,2,3"] [minutes, default 3]
import { buildLaneGraph, sampleLane } from '../src/laneGraph.js';
import { createTrafficCore } from '../src/roamingTraffic.js';
import * as agents from '../src/agents.js';

const seeds = String(process.argv[2] || '1,2,3').split(',').map(Number), minutes = +(process.argv[3] || 3), DT = 0.05, N = 8;
const SPECS = [{ len: 1.7, wid: 0.6, c: [2, 3] }, { len: 2.1, wid: 0.8, c: [4, 6] }, { len: 1.5, wid: 0.7, c: [4, 6] }, { len: 2.6, wid: 1.4, c: [3, 5] }, { len: 2.7, wid: 1.4, c: [3, 5] }];
const g = buildLaneGraph();
const cands = g.roadLanes.filter((l) => l.len > 90 && l.twin).sort((a, b) => b.width - a.width || a.id - b.id);
const pickLanes = [cands.find((l) => /main_road/.test(l.roadId)), cands.find((l) => /highway/.test(l.roadId)), cands.filter((l) => l.width <= 6)[0] || cands[cands.length - 1]];
let fail = false;

for (const seed of seeds) {
  agents.clear();
  let sd = seed * 7919 + 13; const rnd = () => { sd = (sd * 1664525 + 1013904223) >>> 0; return sd / 4294967296; };
  const core = createTrafficCore(g, rnd, agents.markYield);
  const L = pickLanes[(seed - 1) % pickLanes.length], W = L.width;
  const frame = (s) => { const q = sampleLane(L, s); return { q, lx: q.tz, lz: -q.tx }; }; // left of travel = towards the kerb on our side
  const addOnL = (s) => { const sp = SPECS[Math.floor(rnd() * SPECS.length)]; return core.tryAdd({ len: sp.len, wid: sp.wid, cruise: sp.c[0] + rnd() * (sp.c[1] - sp.c[0]) }, L, s); };
  for (let s = 6; core.vehicles.length < 5 && s < L.len - 10; s += 11) addOnL(s);
  if (L.twin) for (let s = 8; core.vehicles.length < N && s < L.twin.len - 10; s += 14) { const sp = SPECS[Math.floor(rnd() * SPECS.length)]; core.tryAdd({ len: sp.len, wid: sp.wid, cruise: sp.c[0] + rnd() * (sp.c[1] - sp.c[0]) }, L.twin, s); }
  // crossers: from 1.5 m off our kerb to 1.5 m past the far kerb (road centre is W/4 to the right of our lane centre)
  const mk = (id, kind, s, speed, look, r) => { const f = frame(s); const a = { x: f.q.x + f.lx * (W / 4 + 1.5), z: f.q.z + f.lz * (W / 4 + 1.5) }, b = { x: f.q.x - f.lx * (3 * W / 4 + 1.5), z: f.q.z - f.lz * (3 * W / 4 + 1.5) }; return { id, kind, r, speed, look, a, b, x: a.x, z: a.z, vx: 0, vz: 0, dir: 1, wait: 1 + rnd() * 3, mode: 'wait' }; };
  const walkers = [mk('walker', 'person', L.len * 0.45, 1.2, [1.5, 5], 0.3), mk('dog', 'animal', L.len * 0.25, 3, [1, 3], 0.35)];
  const fs = frame(L.len * 0.7), sitter = { id: 'sitter', kind: 'person', r: 0.3, x: fs.q.x + fs.lx * 0.4, z: fs.q.z + fs.lz * 0.4, vx: 0, vz: 0, static: true };
  const all = [...walkers, sitter];
  const clearToGo = (w) => core.vehicles.every((v) => { // a vehicle within look[0] s or look[1] m of the crossing line, heading for it, blocks the step-out
    const tx = w.b.x - w.a.x, tz = w.b.z - w.a.z, tl = Math.hypot(tx, tz), ux = tx / tl, uz = tz / tl;
    const rx = v.x - w.a.x, rz = v.z - w.a.z, along = rx * ux + rz * uz, off = rx * uz - rz * ux; // off: signed distance from the crossing line
    if (along < -3 || along > tl + 3) return true;
    const vel = -(Math.sin(v.yaw) * uz - Math.cos(v.yaw) * ux) * v.speed; // closing speed towards the line
    const d = Math.abs(off) - v.hl; if (d < w.look[1]) return false;
    return !(Math.sign(off) * vel < 0 && d / Math.max(0.1, Math.abs(vel)) < w.look[0]) ;
  });
  let dogGap = 1e9, overlaps = 0, minGap = 1e9, minEdge = 1e9, maxStop = 0, yields = 0, holdStarts = 0, holdEnds = 0, crossings = 0, travelled = 0, worst = '';
  const wasHold = new Map(), prevY = new Map(); let cornerOut = 0, maxYawRate = 0, traceId = null, lastTr = -9; const trace = [];
  const wrapA = (a) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
  for (let k = 0, steps = Math.round(minutes * 60 / DT); k < steps; k++) {
    for (const w of walkers) {
      if (w.mode === 'wait') { w.vx = w.vz = 0; w.wait -= DT; if (w.wait <= 0 && clearToGo(w)) w.mode = 'go'; }
      else {
        const to = w.dir > 0 ? w.b : w.a, dx = to.x - w.x, dz = to.z - w.z, d = Math.hypot(dx, dz);
        if (d < w.speed * DT) { w.x = to.x; w.z = to.z; w.dir = -w.dir; w.mode = 'wait'; w.wait = 3 + rnd() * 4; w.vx = w.vz = 0; crossings++; }
        else { w.vx = (dx / d) * w.speed; w.vz = (dz / d) * w.speed; w.x += w.vx * DT; w.z += w.vz * DT; }
      }
    }
    agents.tick(); for (const a of all) agents.put(a.id, a.kind, a.x, a.z, a.r, a.vx, a.vz, !!a.static);
    const obs = agents.near(L.pts[0][0], L.pts[0][1], 1e5);
    core.step(DT, null, obs.map((e) => ({ ...e })));
    for (const a of all) if (agents.yieldedTo(a.id)) yields++;
    // keep pressure on the crossings: a vehicle that wandered > 160 m away is re-entered at the start of L
    for (const v of core.vehicles.slice()) { const m = sampleLane(L, L.len / 2); if (Math.hypot(v.x - m.x, v.z - m.z) > 160 && core.vehicles.length >= N) { core.remove(v); addOnL(4); } }
    while (core.vehicles.length < N && addOnL(4 + rnd() * 3)) { /* refill */ }
    if (process.env.TRV) { const v = core.vehicles.find((q) => q.id === +process.env.TRV), d = walkers[1]; if (v && k*DT > 3 && k*DT < 5.4) { const fx = Math.sin(v.yaw), fz = Math.cos(v.yaw), dx = d.x - v.x, dz = d.z - v.z; console.log('TRV', (k*DT).toFixed(2), 'sp', v.speed.toFixed(2), 'a', (dx*fx+dz*fz).toFixed(2), 'si', (dx*-fz+dz*fx).toFixed(2), d.mode); } }
    for (const v of core.vehicles) { // 5 Dec steering assert: during a pass (lat off the lane centre) all four body corners stay inside the road, heading changes are bounded (no snap), and the nose follows the sideways motion
      const pv = prevY.get(v.id); prevY.set(v.id, v.yaw);
      if (v.lane.kind !== 'road' || Math.abs(v.lat) < 0.05) continue;
      const q = sampleLane(v.lane, v.s), rx = -q.tz, rz = q.tx, fx = Math.sin(v.yaw), fz = Math.cos(v.yaw), W2 = v.lane.width;
      for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { const cx = v.x + fx * v.hl * a + (-fz) * v.hw * b, cz = v.z + fz * v.hl * a + fx * v.hw * b; const lat = (cx - q.x) * rx + (cz - q.z) * rz; if (lat > 3 * W2 / 4 || lat < -3 * W2 / 4) { cornerOut++; } }
      if (pv !== undefined) { const r = Math.abs(wrapA(v.yaw - pv)) / DT; if (r > maxYawRate) { maxYawRate = r; if (process.env.YAWDBG) console.log("YAW", (k * DT).toFixed(2), v.id, r.toFixed(2), "lat", v.lat.toFixed(2), "sp", v.speed.toFixed(2), v.lane.kind, "s", v.s.toFixed(2), "/", v.lane.len.toFixed(1), "pass", !!v.pass, "tyaw-yaw", (v.tyaw - v.yaw).toFixed(2)); } }
      if (process.env.PASSTRACE && v.speed > 0) { const t = k * DT; if (traceId === null) traceId = v.id; if (v.id === traceId && t - lastTr >= 0.5) { lastTr = t; trace.push(`t ${t.toFixed(1)} speed ${v.speed.toFixed(2)} lat ${v.lat.toFixed(2)} yaw-lane ${wrapA(v.yaw - q.yaw).toFixed(3)}`); } }
    }
    for (const v of core.vehicles) {
      travelled += v.speed * DT; if (v.stopT > maxStop) maxStop = v.stopT;
      if (process.env.DBG && v.stopT > 14 && k % 40 === 0) console.log("STUCK", (k*DT).toFixed(0), v.id, v.lane.kind, v.lane.roadId, "lat", v.lat.toFixed(2), "->", v.latTarget.toFixed(2), "pass", !!v.pass, "hold", !!v.agentHold, "obsT", v.obsT.toFixed(1), "holds", v.holds && v.holds.id, "qnode", v.qnode && v.qnode.id, "s", v.s.toFixed(1), "/", v.lane.len.toFixed(0), "sitter d", Math.hypot(v.x-sitter.x, v.z-sitter.z).toFixed(1), "walker d", Math.hypot(v.x-walkers[0].x, v.z-walkers[0].z).toFixed(1));
      v._ps = v._pps; v._pps = v.speed; // speed last step: the gap is judged at the moment the vehicle comes to rest (an agent that then walks towards a standing vehicle is the agent's move)
      const h = !!v.agentHold, p = wasHold.get(v) || false; if (h && !p) holdStarts++; if (!h && p) holdEnds++; wasHold.set(v, h);
      const fx = Math.sin(v.yaw), fz = Math.cos(v.yaw);
      for (const o of all) {
        const dx = o.x - v.x, dz = o.z - v.z, al = dx * fx + dz * fz, si = dx * -fz + dz * fx, ca = Math.max(-v.hl, Math.min(v.hl, al)), cb = Math.max(-v.hw, Math.min(v.hw, si));
        const edge = Math.hypot(al - ca, si - cb) - o.r; if (edge < minEdge) minEdge = edge;
        if (edge < 0) { overlaps++; if (!worst) worst = `${o.id} t=${(k * DT).toFixed(1)} v#${v.id} sp=${v.speed.toFixed(1)} al=${al.toFixed(2)} si=${si.toFixed(2)}`; }
        if (v.speed < 0.05 && (v._ps === undefined || v._ps >= 0.05) && al > 0 && Math.abs(si) < v.hw + o.r + 0.35) { const gap = al - v.hl - o.r; if (o.id === 'dog') { if (gap < dogGap) dogGap = gap; } else if (gap < minGap) { minGap = gap; if (process.env.DBG) console.log("GAP", gap.toFixed(2), o.id, (k*DT).toFixed(1), "v", v.id, "hold", !!v.agentHold, "pass", !!v.pass, "lane", v.lane.kind, v.lane.roadId, "s", v.s.toFixed(1), "/", v.lane.len.toFixed(0), "holds", v.holds && v.holds.id, "o.v", (o.vx||0).toFixed(1), (o.vz||0).toFixed(1), "si", si.toFixed(2)); } }
      }
    }
  }
  const openHolds = holdStarts - holdEnds, bad = overlaps > 0 || minGap < 2 || dogGap < 1.2 || maxStop > 15 || yields === 0 || openHolds > 3 || travelled < 500 || cornerOut > 0 || maxYawRate > 1.2;
  if (bad) fail = true;
  console.log(`seed ${seed} lane ${L.roadId} (w ${W} m, ${L.len.toFixed(0)} m): crossings ${crossings}  yields(frames) ${yields}  holds ${holdStarts}/${holdEnds} resumed  passes ${core.stats.passes || 0}`);
  console.log(`  overlaps ${overlaps}${worst ? ' first: ' + worst : ''}  min gap when stopped: people ${minGap === 1e9 ? '-' : minGap.toFixed(2)} m, dog ${dogGap === 1e9 ? '-' : dogGap.toFixed(2)} m  closest edge ${minEdge.toFixed(2)} m  max stop ${maxStop.toFixed(1)} s  distance ${travelled.toFixed(0)} m  ${bad ? 'FAIL' : 'ok'}`);
  console.log(`  steering: corners outside road ${cornerOut}, max heading rate ${maxYawRate.toFixed(2)} rad/s`); if (trace.length) console.log(trace.slice(0, 24).join('\n'));
}
console.log(fail ? 'FAIL' : 'PASS'); process.exit(fail ? 1 : 0);
