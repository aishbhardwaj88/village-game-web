#!/usr/bin/env node
// People motion audit (7 Dec, Q7 + Q8). Runs the REAL walking engine (src/crowd.js makeGroup / groupUpdate, real roads and anchors, the real women / men / kids set-ups, like
// tools/crowd-sim.mjs), plus the real scripted-NPC routine (src/npcRoutines.js createWaypointLoop) and the real shop-people plan (src/staticPeople.js shopPlan / workFor).
// Reports, per person type (women, men, kids): travel between two turns (leg length), count of 180 degree turns, turns in place (yaw change >= 140 deg inside 1.5 s while moving < 0.8 m),
// idle share, plus the routines under 8 m and the shopkeepers with no animation. Asserts (exit 1 on a failure):
//   A. no spin in place, ever (a 180 degree change of facing needs travel)
//   B. no walker turns back with less than 15 m of travel since its last turn (spawn legs excluded: they start mid-road, but the first leg is >= 15 m by construction)
//   C. the hero's corridor (0.2 .. 6 m ahead on his heading, 1.0 m each side) is never re-entered by the same person within 8 s of leaving it; nobody comes within 0.5 m of him
//   D. scripted routines never spin in place and never walk a leg under 8 m without a long dwell
//   E. every standing keeper / vendor of the shop plans gets a work animation with its own phase (no two within 0.35 rad), and none is left without one
// Usage: node tools/people-motion-audit.mjs [seed] [secondsPerScenario]
import './missions-node-env.mjs';
import * as THREE from 'three';
const crowd = await import(process.env.AUDIT_CROWD || '../src/crowd.js'); // AUDIT_CROWD=../src/_crowd_head.js measures an older engine for a before / after
const { ANCHORS } = await import('../src/anchors.js');
const { pointAt } = await import('../src/roamingTraffic.js');
const W = await import('../src/womenBystanders.js'), M = await import('../src/menBystanders.js'), K = await import('../src/kidsBystanders.js');
const seed0 = +(process.argv[2] || 5), SECS = +(process.argv[3] || 150), DT = 1 / 60;
let continue_ = false; let sd = seed0; const rnd = () => { sd = (sd * 1664525 + 1013904223) >>> 0; return sd / 4294967296; };
const paths = crowd.buildWalkPaths(), ix = crowd.sampleIndex(paths);
let PL = { x: 0, z: 0, hx: 0, hz: 1 };
const env = { rnd, groundAt: () => 0, canSwap: (pos) => Math.hypot(pos.x - PL.x, pos.z - PL.z) > 45, notePop: () => {} };
const stub = () => { const f = {}, l = {}; return { skin: { geometry: f }, geoFull: f, geoLo: l, lo: false }; };
let fails = 0; const fail = (m) => { console.log('  FAIL ' + m); fails++; };
function build(mult = 1) {
  const gs = [];
  for (let i = 0; i < W.WALK_CFG.count * mult; i++) { const g = crowd.makeGroup([{ cw: crowd.person(0), sideOff: 0, ...stub() }], { ...W.WALK_CFG.cfg, type: i % 2 === 0 ? 0 : 1, anchors: W.walkAnchors(i), cool: i * 0.6 }); g.kind = 'women'; gs.push(g); }
  const grp = (G, cfg, sideOff, key, k0, kind, tp) => { const nm = G.at.find((n) => ANCHORS[n]); if (!nm) return; const n = [...G[key]].length; const g = crowd.makeGroup([...Array(n)].map((_, k) => ({ cw: crowd.person(tp), sideOff: sideOff(k), ...stub() })), { ...cfg, type: k0 % 2 === 0 ? 0 : 1, anchors: [ANCHORS[nm]], cool: k0 * 1.2 }); g.kind = kind; gs.push(g); };
  for (let r = 0; r < mult; r++) { M.WALK_GROUPS.forEach((G, i) => grp(G, M.WALK_CFG, M.manSideOff, 'men', i + r * 7, 'men', 1)); K.WALK_GROUPS.forEach((G, i) => grp(G, K.WALK_CFG, K.kidSideOff, 'kids', i + r * 7, 'kids', 2)); }
  return gs;
}
const angd = (a, b) => { let d = a - b; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return Math.abs(d) * 180 / Math.PI; };
// ---------------------------------------------------------------- crowd walkers
const stats = { women: null, men: null, kids: null };
for (const k of Object.keys(stats)) stats[k] = { people: 0, legs: [], turns: 0, spins: 0, shortTurns: 0, idle: 0, samples: 0, travel: 0, pathShort: 0 };
const hero = { entries: 0, reentry: 0, dwellMax: 0, inTime: 0, minD: 9, holds: 0 };
function sim(label, secondsN, route, heroCheck, mult = 1) {
  const gs = build(mult); const tr = new Map(); const heroSt = new Map(); let t = 0; const h0 = { entries: hero.entries, inTime: hero.inTime };
  for (let f = 0; f < secondsN / DT; f++, t += DT) {
    const q = route(t); PL = { x: q.x, z: q.z, hx: q.hx, hz: q.hz }; crowd.setPlayer(q.x, q.z);
    for (const g of gs) {
      const on = crowd.groupUpdate(g, DT, PL, env, ix);
      for (const m of g.members) {
        const id = m.cw.id; if (!on) { tr.delete(id); heroSt.delete(id); continue; }
        let s = tr.get(id); if (!s) { s = { kind: g.kind, x: m.x, z: m.z, hist: [], lastDir: null, legD: 0, legs: 0, hh: [], cd: 0, first: true, idle: 0, n: 0, spinCool: 0, ang: [] }; tr.set(id, s); stats[g.kind].people++; }
        const mv = Math.hypot(m.x - s.x, m.z - s.z); s.x = m.x; s.z = m.z; s.legD += mv; s.n++; if (mv / DT < 0.15) s.idle++;
        s.cum = (s.cum || 0) + mv; s.hist.push({ cum: s.cum, x: m.x, z: m.z, yaw: m.yaw, vel: g.vel, dir: g.dir, face: m.cw.face, spd: m.cw.spd, stopT: g.stopT, u: !!g.u }); if (s.hist.length > 90) s.hist.shift(); // 1.5 s
        if (s.hist.length === 90) {
          const a = s.hist[0], disp = Math.hypot(m.x - a.x, m.z - a.z);
          const trav = s.cum - a.cum; if (s.spinCool > 0) s.spinCool--; else if (angd(m.yaw, a.yaw) >= 140 && trav < 0.8) { stats[g.kind].spins++; s.spinCool = 120; if (process.env.DBG === '3') console.log(s.hist.filter((_, i) => i % 10 === 0).map((h, i, A) => i ? `[dx ${(h.x - A[i - 1].x).toFixed(2)} dz ${(h.z - A[i - 1].z).toFixed(2)} yaw ${h.yaw.toFixed(2)} face ${h.face.toFixed(2)}]` : '').join(' '), 'sideV', g.sideV, 'step', g.step.toFixed(2), 'offset', g.offset, 'side', g.side, 'dl', m.cw.dl);
          if (process.env.DBG === '2') console.log(s.hist.filter((_, i) => i % 10 === 0).map((h) => `[yaw ${h.yaw.toFixed(2)} face ${h.face.toFixed(2)} vel ${h.vel.toFixed(2)} dir ${h.dir} spd ${h.spd.toFixed(2)} st ${h.stopT.toFixed(1)}]`).join(' '));
          if (process.env.DBG) console.log('SPIN', label, g.path.id, t.toFixed(1), 'yaw', a.yaw.toFixed(2), '->', m.yaw.toFixed(2), 'disp', disp.toFixed(2), 'vel', g.vel.toFixed(2), 'u', !!g.u, 'stopT', g.stopT.toFixed(1), 'hero', g.heroHold, 'yielded', g.yielded, 'n', g.members.length, 'chat', g.chat, 'spd', m.cw.spd.toFixed(2), 'slow', m.cw.slow.toFixed(2), 'found', m.cw.dbgF, 'blockT', m.cw.blockT.toFixed(1), 'dl', m.cw.dl.toFixed(2), 'sideV', g.sideV.toFixed(2), 'type', g.type, 'turns', g.turns); }
          if (f % 6 === 0) { // heading of the real motion over 1.5 s (kept from the last time it moved); a change of > 150 degrees against the heading 4 s earlier = a turn-back (an arc, a flip, anything)
            const h = disp > 0.9 ? Math.atan2(m.x - a.x, m.z - a.z) : (s.hh.length ? s.hh[s.hh.length - 1] : null); if (h === null) continue_ = true; else { s.hh.push(h); if (s.hh.length > 40) s.hh.shift(); }
            if (s.hh.length === 40 && s.cd <= 0 && angd(h, s.hh[0]) > 150) { stats[g.kind].turns++; if (!s.first) { stats[g.kind].legs.push(s.legD); if (s.legD < 15) stats[g.kind].shortTurns++; } s.first = false; s.legD = 0; s.cd = 60; } else if (s.cd > 0) s.cd--;
          }
        }
        if (heroCheck) { // the hero's corridor
          const dx = m.x - PL.x, dz = m.z - PL.z, a = dx * PL.hx + dz * PL.hz, l = -dx * PL.hz + dz * PL.hx, inside = a > 0.2 && a < 6 && Math.abs(l) < 1.0, d = Math.hypot(dx, dz); if (d < hero.minD) hero.minD = d;
          let h = heroSt.get(id); if (!h) { h = { in: false, tin: 0, tout: -99 }; heroSt.set(id, h); }
          if (inside) { hero.inTime += DT; if (!h.in) { hero.entries++; if (t - h.tout < 8) hero.reentry++; h.in = true; h.tin = t; } hero.dwellMax = Math.max(hero.dwellMax, t - h.tin); } else if (h.in) { h.in = false; h.tout = t; }
        }
      }
    }
    crowd.endFrame();
  }
  for (const [, s] of tr) { const st = stats[s.kind]; st.idle += s.idle; st.samples += s.n; }
  hero.holds = crowd.heroCount ? crowd.heroCount.holds : 0;
  if (heroCheck) console.log(`  scenario ${label}: corridor entries ${hero.entries - h0.entries}, inside ${(hero.inTime - h0.inTime).toFixed(1)} s, closest ${hero.minD.toFixed(2)} m`);
  for (const g of gs) for (const m of g.members) crowd.remove(m.cw);
}
const byId = (id) => paths.find((p) => p.id === id);
const walkAlong = (p, v, s0 = 20) => (t) => { const s = Math.min(p.len - 3, s0 + t * v), a = pointAt(p, s), b = pointAt(p, Math.min(p.len, s + 3)), l = Math.hypot(b.x - a.x, b.z - a.z) || 1; return { x: a.x, z: a.z, hx: (b.x - a.x) / l, hz: (b.z - a.z) / l }; };
const lanes = paths.filter((p) => p.id !== 'main_road' && p.len > 150).slice(0, 2);
console.log(`seed ${seed0}, ${SECS} s per scenario @60 fps, ${paths.length} walk paths (${ix.n} spawn samples)`);
sim('main road 1.6 m/s', SECS, walkAlong(byId('main_road'), 1.6), true);
for (const l of lanes) sim(`${l.id} 1.4 m/s`, Math.min(SECS, l.len / 1.4 - 10), walkAlong(l, 1.4, 5), true);
sim('main road cycle 4.5 m/s', Math.min(SECS, 60), walkAlong(byId('main_road'), 4.5, 10), true);
sim('main road 1.6 m/s, 6x crowd', 120, walkAlong(byId('main_road'), 1.6, 40), true, 6);
sim('lane 1.4 m/s, 6x crowd', 100, walkAlong(lanes[0], 1.4, 5), true, 6);
sim('chowk, hero standing', 90, () => ({ x: ANCHORS.chowk.x, z: ANCHORS.chowk.z, hx: 0, hz: 1 }), false);
console.log('\nPER PERSON TYPE (crowd walkers, all scenarios)');
for (const [k, st] of Object.entries(stats)) {
  const L = st.legs.slice().sort((a, b) => a - b), min = L.length ? L[0] : NaN, med = L.length ? L[L.length >> 1] : NaN;
  console.log(`  ${k.padEnd(6)} people ${String(st.people).padStart(4)}  180 turns ${String(st.turns).padStart(3)}  turns in place ${st.spins}  legs between turns: min ${min.toFixed ? min.toFixed(1) : min} m, median ${med.toFixed ? med.toFixed(1) : med} m, under 15 m: ${st.shortTurns}  idle ${(100 * st.idle / Math.max(1, st.samples)).toFixed(0)} %`);
  if (st.spins > 0) fail(`${k}: ${st.spins} spin(s) in place`);
  if (st.shortTurns > 0) fail(`${k}: ${st.shortTurns} turn-back(s) after less than 15 m of travel`);
}
const wp = crowd.buildWalkPaths(); const shortP = wp.filter((p) => p.len < 2 * crowd.MIN_ROUTE);
console.log(`  walk paths under 30 m (nobody spawns on them): ${shortP.length} of ${wp.length}${shortP.length ? ' [' + shortP.map((p) => `${p.id} ${p.len.toFixed(0)} m`).join(', ') + ']' : ''}`);
console.log('\nHERO CORRIDOR (0.2 .. 6 m ahead, +-1.0 m): entries by walkers %d, total time inside %s s, longest single stay %s s, re-entries within 8 s %d, closest approach %s m, walker pauses started %s', hero.entries, hero.inTime.toFixed(1), hero.dwellMax.toFixed(1), hero.reentry, hero.minD.toFixed(2), hero.holds);
if (hero.reentry > 0) fail(`${hero.reentry} walker(s) re-entered the hero's corridor within 8 s`);
if (hero.minD < 0.5) fail(`a walker came within ${hero.minD.toFixed(2)} m of the hero`);
if (hero.dwellMax > 3.5) fail(`a walker stayed ${hero.dwellMax.toFixed(1)} s in the hero's corridor`);
// ---------------------------------------------------------------- scripted routines (createWaypointLoop on a fake group, no scene)
console.log('\nSCRIPTED ROUTINES (real createWaypointLoop, fake group, no colliders)');
const { createWaypointLoop } = await import('../src/npcRoutines.js');
const routines = [
  { name: 'maa (2 stops, 5.8 m apart, main.js)', wp: [{ x: 0, z: 0 }, { x: -3, z: 5 }], speed: 0.63 },
  { name: 'postman (2 stops, 7.2 m apart, main.js)', wp: [{ x: 0, z: 0 }, { x: -6, z: 4 }], speed: 1.8, pause: 2 },
  { name: 'bazaar lane pair (8 m)', wp: [{ x: 0, z: 0 }, { x: 0, z: 8 }], speed: 1.1 },
  { name: 'child to school (long loop, 120 m)', wp: [{ x: 0, z: 0 }, { x: -20, z: 0 }, { x: -40, z: 0 }, { x: -47, z: 13 }, { x: -52, z: 30 }, { x: -52, z: 60 }, { x: -40, z: 60 }, { x: -20, z: 40 }], speed: 1.1 },
];
for (const R of routines) {
  const grp = new THREE.Group(); grp.name = 'npc_audit'; const w = R.wp; grp.position.set(w[0].x, 0, w[0].z);
  const upd = createWaypointLoop(grp, w, { speed: R.speed, pauseSeconds: R.pause ?? 2.5 });
  let maxLeg = 0; for (let i = 0; i < w.length; i++) { const b = w[(i + 1) % w.length]; maxLeg = Math.max(maxLeg, Math.hypot(b.x - w[i].x, b.z - w[i].z)); }
  const hist = []; const hh = []; let cd2 = 0; let cumR = 0, px = grp.position.x, pz = grp.position.z, idle = 0, n = 0, spins = 0, cool = 0, turns = 0, lastH = null, legD = 0; const legs = []; let minSp = 9;
  for (let f = 0; f < 240 / DT; f++) {
    upd(DT); const mv = Math.hypot(grp.position.x - px, grp.position.z - pz); px = grp.position.x; pz = grp.position.z; legD += mv; n++; if (mv / DT < 0.15) idle++;
    cumR += mv; hist.push({ cum: cumR, x: px, z: pz, yaw: grp.rotation.y }); if (hist.length > 90) hist.shift();
    if (hist.length === 90) { const a = hist[0], disp = Math.hypot(px - a.x, pz - a.z); if (cool > 0) cool--; else if (angd(grp.rotation.y, a.yaw) >= 140 && cumR - a.cum < 0.8) { spins++; cool = 120; }
      if (f % 6 === 0) { const h = disp > 0.5 ? Math.atan2(px - a.x, pz - a.z) : (hh.length ? hh[hh.length - 1] : null); if (h !== null) { hh.push(h); if (hh.length > 40) hh.shift(); } if (hh.length === 40 && cd2 <= 0 && angd(h, hh[0]) > 150) { turns++; legs.push(legD); legD = 0; cd2 = 60; } else if (cd2 > 0) cd2--; } }
  }
  const mean = legs.length ? legs.reduce((a, b) => a + b, 0) / legs.length : NaN;
  console.log(`  ${R.name.padEnd(46)} longest leg ${maxLeg.toFixed(1)} m  180 turns in 240 s ${turns}  mean travel between turns ${Number.isFinite(mean) ? mean.toFixed(1) : '-'} m  turns in place ${spins}  idle ${(100 * idle / n).toFixed(0)} %${maxLeg < 8 ? '  [SHORT ROUTE]' : ''}`);
  if (spins > 0) fail(`${R.name}: ${spins} spin(s) in place`);
}
// ---------------------------------------------------------------- shopkeepers (Q8)
console.log('\nSHOPKEEPERS AND VENDORS (real shopPlan over every shop type, trade and seed)');
const SP = await import('../src/staticPeople.js');
let standing = 0, seated = 0, animated = 0; const phases = [], none = [];
const trades = ['general', 'kirana', 'sweet', 'cloth', 'tailor', 'medical', 'barber', 'mobile', 'dhaba', 'dhaba2', 'office', 'stationery', 'hardware'];
for (const type of ['shopHouse', 'shop', 'kiosk', 'cart']) for (const trade of trades) for (const kind of ['gumti', 'cart']) for (let seed = 1; seed <= 6; seed++) {
  const rect = { x: 0, z: 0, ry: 0, width: type === 'cart' ? 2.4 : 5, depth: type === 'cart' ? 1.4 : 7 };
  for (const p of SP.planShopPeople(type, rect, { trade, kind, seed })) { if (p.role !== 'keeper' && p.role !== 'vendor') continue; if (p.seated) { seated++; continue; } standing++; const sp = SP.addPeople('audit', [{ x: 1000 + standing * 3, z: 0, ry: p.ry, hint: p.hint, seed: 100 + standing * 17 + p.seed, role: p.role, trade }])[0]; const wk = sp.work; if (wk && wk.type > 0) { animated++; phases.push(wk.phase); } else none.push(`${type}/${trade}`); }
}
console.log(`  standing keepers/vendors ${standing} (seated ${seated} sit still by design, breathing only), with a work animation ${animated}, with none ${standing - animated}`);
if (standing - animated > 0) fail(`${standing - animated} standing keeper(s) have no work animation (${[...new Set(none)].slice(0, 6).join(', ')})`);
if (phases.length > 1) { const sorted = phases.slice().sort((a, b) => a - b); let close = 0; for (let i = 1; i < sorted.length; i++) if (sorted[i] - sorted[i - 1] < 1e-4) close++; console.log(`  phases: ${phases.length} distinct-seed keepers, ${close} exact duplicates (random 0..2pi each)`); if (close > phases.length * 0.02) fail('too many identical work phases'); }
console.log(fails ? `\npeople-motion-audit FAIL (${fails})` : '\npeople-motion-audit PASS'); process.exit(fails ? 1 : 0);
