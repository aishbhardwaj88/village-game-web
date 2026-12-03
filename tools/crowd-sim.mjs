// Crowd sim (3 Dec): runs the REAL walking engine (src/crowd.js makeGroup / groupUpdate / step) headless, with the real roads, the real anchors and the real
// women / men / kids set-ups, for 120 s of fake time at 60 fps while a player walks the main road. No colliders, vehicles or GPU are loaded.
// Checks (the art director's complaints): (1) no frame move > 0.1 m for anyone except spawn snaps and kid run bursts (<= 2.6 m/s * dt),
// (2) steady walking speed 0.9..1.5 m/s (2nd..98th percentile; bend ripples are listed as absolute min/max) with a per-person deviation < 0.25 m/s, (3) pairs closer than 0.5 m = 0,
// (4) facing within 40 degrees of the real motion while moving (under 0.1% of samples), (5) every main street and place has >= 1 walker within 120 m when the player stands there,
// (6) nobody pops in view closer than 70 m, (7) mesh LOD (3 Dec): the REAL crowd.lodUpdate runs for every walker each frame; a swap must never move x / z / yaw, never happen in view
// (sc >= 0.5, not a fresh spawn), and the full-model count in view is reported (budget: 10 full + 34 lo).   Usage: node tools/crowd-sim.mjs [seed] [seconds]
import * as crowd from '../src/crowd.js';
import { ANCHORS } from '../src/anchors.js';
import { getRoads } from '../src/layout/layout.js';
import { pointAt } from '../src/roamingTraffic.js';
import * as W from '../src/womenBystanders.js';
import * as M from '../src/menBystanders.js';
import * as K from '../src/kidsBystanders.js';
const seed0 = +(process.argv[2] || 3), SECS = +(process.argv[3] || 120), DT = 1 / 60;
let sd = seed0; const rnd = () => { sd = (sd * 1664525 + 1013904223) >>> 0; return sd / 4294967296; };
const paths = crowd.buildWalkPaths(), ix = crowd.sampleIndex(paths);
let PL = { x: 0, z: 0, hx: 0, hz: 1 };
// the camera: a +-50 degree cone ahead of the player out to 140 m is "in view" (a stand-in for the frustum)
const inCone = (x, z) => { const dx = x - PL.x, dz = z - PL.z, d = Math.hypot(dx, dz); if (d > 140) return false; if (d < 3) return true; return (dx * PL.hx + dz * PL.hz) / d > Math.cos(50 * Math.PI / 180); };
let pops = 0, popViolations = 0;
const lod = { swaps: 0, moved: 0, inViewSwaps: 0, maxFull: 0, maxFullInView: 0, maxOn: 0, maxTris: 0, farFullInView: 0, frames: 0 };
const env = { rnd, groundAt: () => 0, canSwap: (pos) => Math.hypot(pos.x - PL.x, pos.z - PL.z) > 45 && !inCone(pos.x, pos.z), notePop: (l, pos) => { if (inCone(pos.x, pos.z)) pops++; } };
function lodStub() { const full = {}, lo = {}; return { skin: { geometry: full }, geoFull: full, geoLo: lo, lo: false }; }
function build() {
  const gs = [];
  for (let i = 0; i < W.WALK_CFG.count; i++) gs.push(crowd.makeGroup([{ cw: crowd.person(0), sideOff: 0, ...lodStub() }], { ...W.WALK_CFG.cfg, type: i % 2 === 0 ? 0 : 1, anchors: W.walkAnchors(i), cool: i * 0.6 }));
  const grp = (G, cfg, sideOff, key, k0) => { const nm = G.at.find((n) => ANCHORS[n]); if (!nm) return; const n = [...G[key]].length; gs.push(crowd.makeGroup([...Array(n)].map((_, k) => ({ cw: crowd.person(key === 'men' ? 1 : 2), sideOff: sideOff(k), ...lodStub() })), { ...cfg, type: k0 % 2 === 0 ? 0 : 1, anchors: [ANCHORS[nm]], cool: k0 * 1.2 })); };
  M.WALK_GROUPS.forEach((G, i) => grp(G, M.WALK_CFG, M.manSideOff, 'men', i));
  K.WALK_GROUPS.forEach((G, i) => grp(G, K.WALK_CFG, K.kidSideOff, 'kids', i));
  return gs;
}
const ang = (a, b) => { let d = a - b; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return Math.abs(d) * 180 / Math.PI; };
function run(seconds, route) {
  const gs = build(), st = { maxMove: 0, moveBad: 0, runMove: 0, pairs: 0, faceBad: 0, faceN: 0, faceMax: 0, popViol: 0, spawns: 0, minWalkSpd: 9, maxWalkSpd: 0, maxStd: 0, walkers: 0, minPair: 9, capped: 0 };
  const track = new Map(), spd = new Map(); let t = 0;
  for (let f = 0; f < seconds / DT; f++, t += DT) {
    const q = route(t); PL.hx = q.hx; PL.hz = q.hz; PL.x = q.x; PL.z = q.z; crowd.setPlayer(PL.x, PL.z);
    for (const g of gs) {
      const was = g.on, on = crowd.groupUpdate(g, DT, PL, env, ix);
      if (on && !was) { st.spawns++; for (const m of g.members) { const d = Math.hypot(m.x - PL.x, m.z - PL.z); if (inCone(m.x, m.z) && d < 70) st.popViol++; } }
      for (const m of g.members) {
        const id = m.cw.id;
        if (!on) { track.delete(id); continue; }
        { const bx = m.x, bz = m.z, by = m.yaw, bs = m.sc, fresh = m.fresh !== false, vis = inCone(m.x, m.z), d = Math.hypot(m.x - PL.x, m.z - PL.z);
          if (crowd.lodUpdate(m, d, vis)) { lod.swaps++; if (m.x !== bx || m.z !== bz || m.yaw !== by || m.sc !== bs) lod.moved++; if (vis && !fresh && bs >= 0.5) lod.inViewSwaps++; if (m.skin.geometry !== (m.lo ? m.geoLo : m.geoFull)) lod.moved++; } } // a swap touches only the geometry
        let tr = track.get(id); if (!tr) { tr = { x: m.x, z: m.z, hist: [] }; track.set(id, tr); }
        else {
          const mv = Math.hypot(m.x - tr.x, m.z - tr.z), runCap = 2.6 * DT + 1e-6, lim = g.run > 0 ? runCap : 0.1;
          if (mv > st.maxMove) st.maxMove = mv; if (mv > lim) st.moveBad++;
          const steadyNow = !g.hold && !g.yielded && g.stopT <= 0 && g.run <= 0 && Math.abs(Math.abs(g.vel) - g.speed) < 0.08 * g.speed && g.members.every((mm) => mm.cw.slow > 0.95); tr.hist.push({ x: m.x, z: m.z, steadyNow }); if (tr.hist.length > 18) tr.hist.shift();
          if (tr.hist.length === 18) { // 0.3 s window
            const a = tr.hist[0], dd = Math.hypot(m.x - a.x, m.z - a.z) / (17 * DT);
            if (dd > 0.5) { st.faceN++; const e = ang(m.yaw, Math.atan2(m.x - a.x, m.z - a.z)); if (e > st.faceMax) st.faceMax = e; if (e > 40) { st.faceBad++; if (process.env.DBG && st.faceBad < 8) console.log('FACE', f, e.toFixed(0), 'v', g.vel.toFixed(2), 'hold', g.hold, 'dd', dd.toFixed(2), 'dl', m.cw.dl.toFixed(2), 'spd', m.cw.spd.toFixed(2), g.path.id); } }
            const steady = tr.hist.every((h) => h.steadyNow);
            if (process.env.DBG && steady && (dd > 1.5 || dd < 0.9) && f % 18 === 0) console.log('SPD', f, 'hist', tr.hist[0].x.toFixed(2), tr.hist[0].z.toFixed(2), '->', m.x.toFixed(2), m.z.toFixed(2), 's', g.s.toFixed(1), g.path.id, g.dir, dd.toFixed(2), 'grp', m.cw.group, 'vel', g.vel.toFixed(2), 'sp', g.speed.toFixed(2), 'slow', m.cw.slow.toFixed(2), 'dl', m.cw.dl.toFixed(2), 'spd', m.cw.spd.toFixed(2), 'n', g.members.length, 'blk', m.cw.blockT.toFixed(1));
            if (steady && f % 18 === 0) { let a2 = spd.get(id); if (!a2) spd.set(id, (a2 = [])); a2.push(dd); }
          }
          tr.x = m.x; tr.z = m.z;
        }
      }
    }
    { let full = 0, fullV = 0, on = 0, farV = 0; for (const g of gs) if (g.on) for (const m of g.members) { on++; if (!m.lo) { full++; const d = Math.hypot(m.x - PL.x, m.z - PL.z); if (inCone(m.x, m.z)) { fullV++; if (d > 22) farV++; } } } lod.frames++; lod.maxFull = Math.max(lod.maxFull, full); lod.maxFullInView = Math.max(lod.maxFullInView, fullV); lod.maxOn = Math.max(lod.maxOn, on); lod.farFullInView = Math.max(lod.farFullInView, farV); lod.maxTris = Math.max(lod.maxTris, full * crowd.LOD_TRIS.full + (on - full) * crowd.LOD_TRIS.lo); }
    crowd.endFrame();
    if (f % 3 === 0) { // pair distances (all on persons)
      const on = []; for (const g of gs) if (g.on) for (const m of g.members) on.push(m);
      for (let i = 0; i < on.length; i++) for (let j = i + 1; j < on.length; j++) { const d = Math.hypot(on[i].x - on[j].x, on[i].z - on[j].z); if (d < st.minPair) st.minPair = d; if (d < 0.5) { st.pairs++; if (process.env.DBG && st.pairs < 6) { const ga = gs.find((g) => g.members.includes(on[i])), gb = gs.find((g) => g.members.includes(on[j])); console.log('PAIR', f, d.toFixed(2), ga.path.id, 'dir', ga.dir, 'side', ga.side, 'v', ga.vel.toFixed(2), 'dl', on[i].cw.dl.toFixed(2), 'slow', on[i].cw.slow.toFixed(2), 'found', on[i].cw.dbgF, 'want', on[i].cw.dbgW && on[i].cw.dbgW.toFixed(2), 'crowded', on[i].cw.dbgC, 'sep', (on[i].x-on[j].x).toFixed(2), (on[i].z-on[j].z).toFixed(2), '|', gb.path.id, 'dir', gb.dir, 'side', gb.side, 'v', gb.vel.toFixed(2), 'dl', on[j].cw.dl.toFixed(2), 'slow', on[j].cw.slow.toFixed(2)); } } }
    }
  }
  const allv = []; for (const [, a] of spd) allv.push(...a); allv.sort((x, y) => x - y); st.p2 = allv[Math.floor(allv.length * 0.02)] || 0; st.p98 = allv[Math.floor(allv.length * 0.98)] || 0;
for (const [, a] of spd) { if (a.length < 8) continue; const mean = a.reduce((x, y) => x + y, 0) / a.length, sdv = Math.sqrt(a.reduce((x, y) => x + (y - mean) ** 2, 0) / a.length); st.walkers++; if (sdv > st.maxStd) st.maxStd = sdv; for (const v of a) { if (v < st.minWalkSpd) st.minWalkSpd = v; if (v > st.maxWalkSpd) st.maxWalkSpd = v; } }
  st.capped = crowd.query ? 0 : 0; return { st, gs };
}
// --- test 1: movement while the player walks main_road for SECS seconds
const main = paths.find((p) => p.id === 'main_road');
const r1 = run(SECS, (t) => { const s = Math.min(main.len - 2, 20 + t * 1.6), a = pointAt(main, s), b = pointAt(main, s + 3), l = Math.hypot(b.x - a.x, b.z - a.z) || 1; return { x: a.x, z: a.z, hx: (b.x - a.x) / l, hz: (b.z - a.z) / l }; });
const s = r1.st;
console.log(`seed ${seed0}  ${SECS} s @60 fps  walkers ${r1.gs.reduce((n, g) => n + g.members.length, 0)} in ${r1.gs.length} groups  walk paths ${paths.length}  spawns ${s.spawns}`);
console.log(`max one-frame move ${s.maxMove.toFixed(3)} m  frames over limit (0.1 m; run 2.6 m/s) ${s.moveBad}`);
console.log(`steady walking speed p2..p98 ${s.p2.toFixed(2)}..${s.p98.toFixed(2)}, absolute ${s.minWalkSpd.toFixed(2)}..${s.maxWalkSpd.toFixed(2)} m/s over ${s.walkers} walkers, worst per-person std ${s.maxStd.toFixed(3)} m/s`);
console.log(`pairs under 0.5 m ${s.pairs}  closest pair ${s.minPair.toFixed(2)} m  crowd counter pairsUnder05 ${window_check()}`);
console.log(`facing: ${s.faceBad} of ${s.faceN} moving samples over 40 deg, worst ${s.faceMax.toFixed(0)} deg`);
console.log(`spawns in view closer than 70 m ${s.popViol}  pops (despawn in view) ${pops}`);
console.log(`mesh LOD: swaps ${lod.swaps}, swaps that moved anything ${lod.moved}, swaps visible in view ${lod.inViewSwaps}; max walkers on ${lod.maxOn}, max full models ${lod.maxFull} (in view ${lod.maxFullInView}, of those beyond 22 m ${lod.farFullInView}), worst triangles ${lod.maxTris}`);
function window_check() { return typeof window !== 'undefined' ? window.__crowdCheck.pairsUnder05 : 'n/a'; }
// --- test 2: coverage. The player stands at each main-street point and place for 60 s from a cold start; count walkers within 120 m.
const pts = []; for (const id of ['main_road', 'cross_road', 'ring_road', 'highway', '12_Outer lane, north', '13_Outer lane, east (tractor route)', '14_Outer lane, south', '15_Outer lane, west', 'inner_loop']) { const p = paths.find((q) => q.id === id); if (!p) continue; for (let s2 = 30; s2 < p.len - 20; s2 += 170) { const c = pointAt(p, s2); pts.push({ n: `${id}@${Math.round(s2)}`, x: c.x, z: c.z }); } }
for (const k of ['house', 'school', 'halwai', 'teastall', 'store', 'bazaar', 'chowk', 'post', 'temple', 'dairy', 'pond', 'gurudwara', 'masjid', 'tubewell', 'maidan']) if (ANCHORS[k]) pts.push({ n: k, x: ANCHORS[k].x, z: ANCHORS[k].z });
let empty = [], counts = [];
for (const q of pts) {
  const gs = build(); PL = { x: q.x, z: q.z, hx: 0, hz: 1 }; crowd.setPlayer(q.x, q.z);
  for (let f = 0; f < 60 / DT; f++) { for (const g of gs) crowd.groupUpdate(g, DT, PL, env, ix); crowd.endFrame(); }
  let n = 0; for (const g of gs) if (g.on) for (const m of g.members) if (Math.hypot(m.x - q.x, m.z - q.z) <= 120) n++;
  counts.push(n); if (n < 1) empty.push(q.n); for (const g of gs) for (const m of g.members) crowd.remove(m.cw);
}
console.log(`coverage: ${pts.length} points, walkers within 120 m: min ${Math.min(...counts)} avg ${(counts.reduce((a, b) => a + b, 0) / counts.length).toFixed(1)}  empty: ${empty.join(', ') || 'none'}`);
const bad = s.moveBad > 0 || s.pairs > 0 || s.faceBad / Math.max(1, s.faceN) > 0.001 || s.p2 < 0.9 || s.p98 > 1.5 || s.maxStd >= 0.25 || s.popViol > 0 || empty.length > 0 || lod.moved > 0 || lod.inViewSwaps > 0 || lod.maxTris > 400000;
console.log(bad ? 'FAIL' : 'PASS'); process.exit(bad ? 1 : 0);
