import './missions-node-env.mjs';
const crowd = await import('../src/crowd.js');
const W = await import('../src/womenBystanders.js');
let sd = 9; const rnd = () => { sd = (sd * 1664525 + 1013904223) >>> 0; return sd / 4294967296; };
const paths = crowd.buildWalkPaths(), ix = crowd.sampleIndex(paths);
const { pointAt } = await import('../src/roamingTraffic.js'); const mr = paths.find((q) => q.id === 'main_road'), c0 = pointAt(mr, 300); const PL = { x: c0.x, z: c0.z, hx: 0, hz: 1 };
const env = { rnd, groundAt: () => 0, canSwap: () => true, notePop: () => {} };
const f = {}, l = {};
const g = crowd.makeGroup([{ cw: crowd.person(0), sideOff: 0, skin: { geometry: f }, geoFull: f, geoLo: l, lo: false }], { ...W.WALK_CFG.cfg, type: 1, anchors: [], cool: 0 });
crowd.setPlayer(PL.x, PL.z);
let tU = -1, last = null;
for (let i = 0; i < 60 * 400; i++) {
  crowd.groupUpdate(g, 1 / 60, PL, env, ix); crowd.endFrame();
  const m = g.members[0];
  if (g.u && tU < 0) { tU = i; console.log('U start', g.path.id, 'len', g.path.len.toFixed(0), 'w', g.path.w, 'T', g.u.T.toFixed(2), 'v0', g.u.v0.toFixed(2), 'sinceTurn', g.sinceTurn); }
  if (tU >= 0 && i - tU < 60 * 9 && (i - tU) % 15 === 0) { const dx = last ? m.x - last.x : 0, dz = last ? m.z - last.z : 0; console.log(((i - tU) / 60).toFixed(2), 'vel', g.vel.toFixed(2), 'sideV', g.sideV.toFixed(2), 'x', m.x.toFixed(2), 'z', m.z.toFixed(2), 'yaw', m.yaw.toFixed(2), 'spd', m.cw.spd.toFixed(2), 'slow', m.cw.slow.toFixed(2), 'u', !!g.u, 'step', g.step.toFixed(2)); last = { x: m.x, z: m.z }; }
  if (tU >= 0 && i - tU > 60 * 9) break;
}
