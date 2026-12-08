import './missions-node-env.mjs';
const crowd = await import('../src/crowd.js');
const W = await import('../src/womenBystanders.js'); const M = await import('../src/menBystanders.js'); const { ANCHORS } = await import('../src/anchors.js');
let sd = 9; const rnd = () => { sd = (sd * 1664525 + 1013904223) >>> 0; return sd / 4294967296; };
const paths = crowd.buildWalkPaths(), ix = crowd.sampleIndex(paths);
const { pointAt } = await import('../src/roamingTraffic.js'); const mr = paths.find((q) => q.id === 'main_road'), c0 = pointAt(mr, 300); const PL = { x: c0.x, z: c0.z, hx: 0, hz: 1 };
const env = { rnd, groundAt: () => 0, canSwap: () => true, notePop: () => {} };
const f = {}, l = {};
const G = M.WALK_GROUPS.find((x) => [...x.men].length === 2), n = 2; const g = crowd.makeGroup([...Array(n)].map((_, k) => ({ cw: crowd.person(1), sideOff: M.manSideOff(k), skin: { geometry: f }, geoFull: f, geoLo: l, lo: false })), { ...M.WALK_CFG, type: 0, anchors: [], cool: 0 });
crowd.setPlayer(PL.x, PL.z);
let k = 0, lastOn = false;
for (let i = 0; i < 60 * 60 && k < 400; i++) {
  const on = crowd.groupUpdate(g, 1 / 60, PL, env, ix); crowd.endFrame(); if (on && (!lastOn || k > 0)) { k++; if (k % 5 === 1) console.log(i, g.members.map((m) => `yaw ${m.yaw.toFixed(2)} face ${m.cw.face.toFixed(2)} mv ${Math.atan2(m.cw.mvx, m.cw.mvz).toFixed(2)} spd ${m.cw.spd.toFixed(2)} dl ${m.cw.dl.toFixed(2)}`).join(' | '), 'vel', g.vel.toFixed(2), g.path.id); }
  lastOn = on; if (k >= 400) break;
}
