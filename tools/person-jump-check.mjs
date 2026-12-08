// Person jump check (8 Dec, BUG_BASH row 35 "people ghost"). No browser. Usage: node tools/person-jump-check.mjs [--legacy] [--minutes 10]
// Simulates every kind of moving person for 10 minutes at 30 and 60 fps with a player camera at several positions, and FAILS if, for a person that is within 80 m of the camera AND in view:
//   - one frame moves them more than speed*dt*1.5 + 0.05 m (a teleport / ghost), or
//   - the heading changes faster than 6 rad/s (an instant 180 degree flip), or
//   - the person appears or disappears (spawn / despawn / hide) closer than 60 m while in view (a pop).
// What runs (the REAL code unless marked):
//   crowd   REAL src/crowd.js makeGroup / groupUpdate with the real roads and the real women / men / kids set-ups (the engine of every bystander walker, mesh LOD swap included via lodUpdate)
//   loops   REAL src/npcRoutines.js createWaypointLoop (every scripted NPC / bazaar villager), driven on 2-point, 3-point and 4-point routes
//   lanes   the REAL src/personMotion.js pingPong + turnToward, wired exactly as src/lifeScenes2.js (tyre kid) and src/gatherScene.js (postman, siblings) wire them (those modules need a browser scene, so only the wiring is reproduced)
//   herd    the REAL turnToward as wired in src/roadEvents.js ease() (goatherd + goats)
// --legacy runs the OLD behaviour of the lanes / herd (instant or exponential heading flips) to prove the check fails on it.
import * as THREE from 'three';
import * as crowd from '../src/crowd.js';
import { ANCHORS } from '../src/anchors.js';
import { pointAt } from '../src/roamingTraffic.js';
import * as W from '../src/womenBystanders.js';
import * as M from '../src/menBystanders.js';
import * as K from '../src/kidsBystanders.js';
import { createWaypointLoop } from '../src/npcRoutines.js';
import { pingPong, turnToward, angDiff } from '../src/personMotion.js';
const LEGACY = process.argv.includes('--legacy');
const mi = process.argv.indexOf('--minutes'), MIN = mi >= 0 ? +process.argv[mi + 1] : 10;
const FPS = [30, 60], R_VIEW = 80, POP_R = 60, MAX_RATE = 6;
const inCone = (c, x, z) => { const dx = x - c.x, dz = z - c.z, d = Math.hypot(dx, dz); if (d < 3) return true; return (dx * c.hx + dz * c.hz) / d > Math.cos(50 * Math.PI / 180); }; // +-50 degrees = the game's frustum
let seed = 7; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const fails = []; const note = (kind, msg) => { if (fails.length < 40) fails.push(kind + ': ' + msg); };
const stats = { frames: 0, maxMoveRatio: 0, maxRate: 0, popsInView: 0, people: new Set() };
// a tracker for one person: call every frame with its state; null when it is not on stage
function tracker(label) {
  let last = null;
  return (c, dt, st, speed, fps) => {
    if (!st) { if (last && Math.hypot(last.x - c.x, last.z - c.z) < POP_R && inCone(c, last.x, last.z)) { stats.popsInView++; note('POP(disappeared)', `${label} at ${last.x.toFixed(0)},${last.z.toFixed(0)} ${fps}fps`); } last = null; return; }
    if (last) {
      const d = Math.hypot(st.x - last.x, st.z - last.z), lim = speed * dt * 1.5 + 0.05, dist = Math.hypot(st.x - c.x, st.z - c.z);
      const vis = dist < R_VIEW && (inCone(c, st.x, st.z) || inCone(c, last.x, last.z));
      if (vis) {
        stats.frames++; stats.people.add(label); if (d / lim > stats.maxMoveRatio) stats.maxMoveRatio = d / lim;
        if (d > lim) note('JUMP', `${label} moved ${d.toFixed(2)} m in one frame (limit ${lim.toFixed(2)}) at ${st.x.toFixed(0)},${st.z.toFixed(0)} ${fps}fps`);
        const rate = Math.abs(angDiff(last.yaw, st.yaw)) / dt; if (rate > stats.maxRate) stats.maxRate = rate;
        if (rate > MAX_RATE) note('TURN', `${label} turned ${rate.toFixed(1)} rad/s at ${st.x.toFixed(0)},${st.z.toFixed(0)} ${fps}fps`);
      }
    } else if (Math.hypot(st.x - c.x, st.z - c.z) < POP_R && inCone(c, st.x, st.z) && st.sc !== undefined && st.sc > 0.5) { stats.popsInView++; note('POP(appeared)', `${label} at ${st.x.toFixed(0)},${st.z.toFixed(0)} ${fps}fps`); }
    last = { x: st.x, z: st.z, yaw: st.yaw };
  };
}
// ---- camera positions: standing and walking, looking along roads in several directions
const paths = crowd.buildWalkPaths(), ix = crowd.sampleIndex(paths);
const main = paths.find((p) => p.id === 'main_road') || paths[0];
const camAt = (p, s, back) => { const a = pointAt(p, s), b = pointAt(p, s + (back ? -3 : 3)), l = Math.hypot(b.x - a.x, b.z - a.z) || 1; return { x: a.x, z: a.z, hx: (b.x - a.x) / l, hz: (b.z - a.z) / l }; };
const longPaths = paths.filter((p) => p.len > 120).slice(0, 4);
const SCEN = [
  { n: 'main_road standing, looking along', f: () => camAt(main, Math.min(60, main.len / 2), false) },
  { n: 'main_road standing, looking back', f: () => camAt(main, Math.min(60, main.len / 2), true) },
  { n: 'main_road walking', f: (t) => camAt(main, 20 + ((t * 1.6) % Math.max(10, main.len - 40)), false) },
  { n: 'turning on the spot (60 deg/s)', f: (t) => { const c = camAt(main, Math.min(80, main.len / 2), false), a = t * Math.PI / 3; return { ...c, hx: Math.sin(a), hz: Math.cos(a) }; } },
  ...longPaths.map((p, i) => ({ n: `${p.id} standing`, f: () => camAt(p, p.len / 2, i % 2 === 1) })),
];
// ---- A. the crowd engine (real)
const lodStub = () => { const full = {}, lo = {}; return { skin: { geometry: full }, geoFull: full, geoLo: lo, lo: false }; };
function buildCrowd() {
  const gs = [];
  for (let i = 0; i < W.WALK_CFG.count; i++) gs.push(crowd.makeGroup([{ cw: crowd.person(0), sideOff: 0, ...lodStub() }], { ...W.WALK_CFG.cfg, type: i % 2 === 0 ? 0 : 1, anchors: W.walkAnchors(i), cool: i * 0.6 }));
  const grp = (G, cfg, sideOff, key, k0, grpId) => { const nm = G.at.find((n) => ANCHORS[n]); if (!nm) return; const n = [...G[key]].length; gs.push(crowd.makeGroup([...Array(n)].map((_, k) => ({ cw: crowd.person(grpId), sideOff: sideOff(k), ...lodStub() })), { ...cfg, type: k0 % 2 === 0 ? 0 : 1, anchors: [ANCHORS[nm]], cool: k0 * 1.2 })); };
  M.WALK_GROUPS.forEach((G, i) => grp(G, M.WALK_CFG, M.manSideOff, 'men', i, 1));
  K.WALK_GROUPS.forEach((G, i) => grp(G, K.WALK_CFG, K.kidSideOff, 'kids', i, 2));
  return gs;
}
function simCrowd(scn, fps) {
  const DT = 1 / fps, C = { ...scn.f(0) }; seed = 11;
  const env = { rnd, groundAt: () => 0, canSwap: (pos) => Math.hypot(pos.x - C.x, pos.z - C.z) > 45 && !inCone(C, pos.x, pos.z), notePop: () => {} };
  const gs = buildCrowd(), trk = new Map(); let t = 0;
  for (let f = 0; f < MIN * 60 * fps; f++, t += DT) {
    Object.assign(C, scn.f(t)); crowd.setPlayer(C.x, C.z);
    for (const g of gs) {
      const on = crowd.groupUpdate(g, DT, C, env, ix), vmax = Math.max(g.cfg.speed[1], g.cfg.run ? g.cfg.run.v : 0, Math.abs(g.vel || 0), 1.3);
      g.members.forEach((m, k) => {
        const key = g.gid + ':' + k; let tr = trk.get(key); if (!tr) trk.set(key, (tr = tracker(`crowd g${g.gid}.${k}`)));
        const d = Math.hypot(m.x - C.x, m.z - C.z); if (on) crowd.lodUpdate(m, d, inCone(C, m.x, m.z));
        tr(C, DT, on ? { x: m.x, z: m.z, yaw: m.yaw, sc: m.sc } : null, vmax, fps);
      });
    }
    crowd.endFrame();
  }
  for (const g of gs) for (const m of g.members) crowd.remove(m.cw);
}
// ---- B. scripted waypoint loops (real createWaypointLoop)
function simLoops(scn, fps) {
  const DT = 1 / fps, C = { ...scn.f(0) };
  const sq = (x, z, a) => [{ x, z }, { x: x + a, z }, { x: x + a, z: z + a }, { x, z: z + a }];
  const routes = [[{ x: 0, z: 0 }, { x: 4, z: 0 }], [{ x: 0, z: 0 }, { x: 30, z: 0 }], [{ x: 0, z: 0 }, { x: 14, z: 0 }, { x: 14, z: 10 }], sq(0, 0, 18)];
  const nps = routes.map((wp, i) => { const o = C; const g = new THREE.Group(); g.name = 'npc_test' + i; const cx = o.x + o.hx * 25 + o.hz * (i - 1.5) * 6, cz = o.z + o.hz * 25 - o.hx * (i - 1.5) * 6; g.position.set(cx, 0, cz); const w = wp.map((p) => ({ x: p.x + cx, z: p.z + cz })); return { g, up: createWaypointLoop(g, w, { speed: 1.1, pauseSeconds: 2.5 }), tr: tracker('loop' + i) }; });
  let t = 0;
  for (let f = 0; f < MIN * 60 * fps; f++, t += DT) { Object.assign(C, scn.f(t)); for (const n of nps) { n.up(DT); n.tr(C, DT, { x: n.g.position.x, z: n.g.position.z, yaw: n.g.rotation.y }, 1.1, fps); } }
}
// ---- C. lanes: tyre kid (lifeScenes2), postman + siblings (gatherScene), goatherd (roadEvents), wired as the game wires them
function simLanes(scn, fps) {
  const DT = 1 / fps, C = { ...scn.f(0) }, ox = C.x + C.hx * 20, oz = C.z + C.hz * 20;
  const tyre = tracker('tyre kid'), sis = tracker('sister'), post = tracker('postman'), herd = tracker('goatherd');
  let yawT, yawS, yawP = 0, yawH = 0; const span = 4.6, tT = (t) => t;
  const turn = (cur, want) => LEGACY ? cur + angDiff(cur, want) * Math.min(1, DT * 6) : turnToward(cur, want, DT);
  const postPath = [[9, 5], [2.6, -2.3]]; let postT = 0, loopA = 0, hu = 0, hdir = 1, hwait = 0, hyaw = 0;
  let t = 0;
  for (let f = 0; f < MIN * 60 * fps; f++, t += DT) {
    Object.assign(C, scn.f(t));
    { // tyre kid: lifeScenes2.js
      let lx, yaw;
      if (LEGACY) { const tt = (t * 1.5) % (2 * (span + 1.2)), fwd = tt < span + 0.6, u = fwd ? Math.min(tt, span) : Math.min(2 * span + 1.2 - tt, span); lx = u; yaw = fwd ? 0 : Math.PI; }
      else { const s = pingPong(t, span, 1.5, 0.9); lx = s.u; const want = s.dir > 0 ? 0 : Math.PI; yawT = yawT === undefined ? want : turn(yawT, want); yaw = yawT; }
      tyre(C, DT, { x: ox + lx, z: oz, yaw }, 1.5, fps);
    }
    { // siblings + postman: gatherScene.js
      let sx, wantS;
      if (LEGACY) { loopA += DT * 1.1; const sp = 9, ph = loopA % (2 * sp), fwd = ph < sp; sx = fwd ? ph : 2 * sp - ph; wantS = fwd ? Math.PI / 2 : -Math.PI / 2; }
      else { loopA += DT; const sp = pingPong(loopA, 9, 1.1, 0.9); sx = sp.u; wantS = sp.dir > 0 ? Math.PI / 2 : -Math.PI / 2; }
      yawS = yawS === undefined ? wantS : turn(yawS, wantS);
      sis(C, DT, { x: ox + 10 + sx, z: oz + 8, yaw: yawS }, 1.1, fps);
      postT = (postT + DT) % 23; const [a, b] = postPath; let x, z, dir = 1, walking = true; const TURN = LEGACY ? 0 : 0.9;
      if (postT < 7) { const k = postT / 7; x = a[0] + (b[0] - a[0]) * k; z = a[1] + (b[1] - a[1]) * k; }
      else if (postT < 13 + TURN) { x = b[0]; z = b[1]; walking = false; dir = postT < 13 ? 1 : -1; }
      else if (postT < 20) { const k = (postT - 13 - TURN) / (7 - TURN); x = b[0] + (a[0] - b[0]) * k; z = b[1] + (a[1] - b[1]) * k; dir = -1; }
      else { x = a[0]; z = a[1]; walking = false; }
      const hd = Math.atan2(2.2 - x, -1.2 - z); // facing the huddle (7..13 s)
      let wantP = Math.atan2((b[0] - a[0]) * dir, (b[1] - a[1]) * dir);
      if (LEGACY) { if (!(walking || postT >= 20) && postT < 20) wantP = hd; if (postT >= 20) wantP = yawP; }
      else if (!(walking || postT >= 13) && postT < 20) wantP = hd;
      yawP = turn(yawP, wantP);
      post(C, DT, { x: ox + x + 20, z: oz + z, yaw: yawP }, 1.1, fps);
    }
    { // goatherd: roadEvents.js ease() + stopped turn
      const walk = (t % 40) < 22; if (walk) hu += hdir * 0.9 * DT; if (Math.abs(hu) > 12) { hu = Math.sign(hu) * 12; hdir = -hdir; hwait = 18; }
      if (hwait > 0) { hwait -= DT; }
      const moving = hwait <= 0, want = hdir > 0 ? 0 : Math.PI;
      if (LEGACY) { if (moving) yawH += angDiff(yawH, want) * Math.min(1, DT * 3); else yawH = want; }
      else yawH = turnToward(yawH, want, DT);
      herd(C, DT, { x: ox - 20 + hu, z: oz - 6, yaw: yawH }, 1.1, fps);
    }
  }
}
// ---- run
const t0 = Date.now();
for (const fps of FPS) for (const scn of SCEN) { const b = fails.length; simCrowd(scn, fps); simLoops(scn, fps); simLanes(scn, fps); if (process.env.VERBOSE) console.log(`${fps} fps, ${scn.n}: ${fails.length - b} problems`); }
console.log(`person-jump-check${LEGACY ? ' --legacy (OLD behaviour)' : ''}: ${MIN} min x ${FPS.join('/')} fps x ${SCEN.length} camera setups, ${stats.people.size} people seen in view, ${stats.frames} in-view frames, ${((Date.now() - t0) / 1000).toFixed(0)} s`);
console.log(`worst one-frame move ${stats.maxMoveRatio.toFixed(2)} x its limit, worst heading rate ${stats.maxRate.toFixed(1)} rad/s (limit ${MAX_RATE}), pops in view under ${POP_R} m ${stats.popsInView}`);
const kinds = {}; for (const f of fails) { const k = f.split(':')[0] + ' ' + (f.match(/\b(tyre kid|sister|postman|goatherd|crowd|loop\d)/) || [''])[0]; kinds[k] = (kinds[k] || 0) + 1; }
for (const f of fails.slice(0, 12)) console.log('  ' + f);
console.log(fails.length ? `FAIL (${fails.length}${fails.length >= 40 ? '+' : ''} problems: ${JSON.stringify(kinds)})` : 'PASS');
process.exit(fails.length ? 1 : 0);
