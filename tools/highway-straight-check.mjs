#!/usr/bin/env node
// HIGHWAY STRAIGHT CHECK (4 Dec, her order): (1) the highway centreline has no kink: max heading change between neighbouring
// points (and no lateral step) stays under 3 degrees; (2) the drawn highway edge is a clean line; (3) no grass/plant scatter
// stands on the black village road through the Welcome gate and the road surface is continuous there; (4) the bad mango_tree
// model is gone. No GPU. Usage: node tools/highway-straight-check.mjs   (exit 1 on any FAIL)
import './missions-node-env.mjs';
globalThis.__DOPAHAR_LAYOUT = 'new';
const { allRoadLines, mapRoadNetwork } = await import('../src/mapRoads.js');
const rn = await import('../src/roadNetwork.js');
const { getObjects } = await import('../src/layout/layout.js');
let fail = 0;
const ok = (c, m) => { console.log(`${c ? 'PASS' : 'FAIL'}  ${m}`); if (!c) fail++; };
const hw = allRoadLines().filter((l) => l.kind === 'highway');
ok(hw.length === 1, `one highway line (${hw.length})`);
let maxTurn = 0;
for (const l of hw) for (let i = 1; i < l.pts.length - 1; i++) {
  const a = l.pts[i - 1], b = l.pts[i], c = l.pts[i + 1];
  let d = (Math.atan2(c[1] - b[1], c[0] - b[0]) - Math.atan2(b[1] - a[1], b[0] - a[0])) * 180 / Math.PI; d = ((d + 540) % 360) - 180;
  maxTurn = Math.max(maxTurn, Math.abs(d));
}
ok(maxTurn <= 3, `highway max heading change between neighbouring points ${maxTurn.toFixed(2)} deg (limit 3), ${hw[0].pts.length} points`);
const net = mapRoadNetwork(), h = net.lines.find((l) => l.kind === 'highway');
const zc = (x) => { for (let i = 1; i < h.pts.length; i++) { const a = h.pts[i - 1], b = h.pts[i]; if (x >= a[0] && x <= b[0]) return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]); } return null; };
let lo = 1e9, hi = -1e9;
for (let x = 160; x < 1040; x += 10) {
  if ([290, 610, 830, 910].some((j) => Math.abs(x - j) < 12)) continue; // crossing roads
  const c = zc(x); let n = 0; for (let d = 0; d < 12; d += 0.1) { const r = rn.sampleSurface(net, x, c - d); if (!r || r.a < 0.5) { n = d; break; } }
  lo = Math.min(lo, n); hi = Math.max(hi, n);
}
ok(hi - lo < 0.6, `drawn north edge stays ${lo.toFixed(1)}..${hi.toFixed(1)} m from the centreline (spread < 0.6)`);
// gate road: the Welcome arch (new_gate) must not cut the road, and no scatter stands on it
const gate = getObjects('solids').find((o) => /Welcome arch/.test(o.name || ''));
ok(!!gate, 'Welcome arch found');
if (gate) {
  const { cx, cz } = gate; let holes = 0, n = 0;
  const main = net.lines.find((l) => l.id === 'main_road');
  for (let z = cz - 6; z <= cz + 6; z += 0.5) {
    // main_road centre at this z
    let x = null; for (let i = 1; i < main.pts.length; i++) { const a = main.pts[i - 1], b = main.pts[i]; if (z >= Math.min(a[1], b[1]) && z <= Math.max(a[1], b[1])) { x = a[0] + (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]); break; } }
    if (x == null) continue; n++;
    for (const dx of [-2.5, 0, 2.5]) { const r = rn.sampleSurface(net, x + dx, z); if (!r || r.a < 0.95) holes++; }
  }
  ok(n > 10 && holes === 0, `gate road: ${holes} grass holes in the black surface across ${n} cross-sections (arch at ${cx.toFixed(1)},${cz.toFixed(1)})`);
  // no scatter (grass, weeds, flowers, pots) on the gate road polygon: the main_road band (half width 4 m) within 8 m of the arch
  const R = new URL('../', import.meta.url).pathname, fs = await import('node:fs');
  const L = await import(R + 'src/layout/layout.js'), M = await import(R + 'src/mapRoads.js'), A = await import(R + 'src/anchors.js'), W = await import(R + 'src/mapCompoundWalls.js'), S = await import(R + 'src/natureScatter.js');
  const plan = JSON.parse(fs.readFileSync(R + 'src/kit/housesPlanData.json', 'utf8'));
  const houses = plan.rows.map((r) => ({ x: r[1], z: r[2], ry: r[3], w: r[4], d: r[5] }));
  const env = S.envFromWorld({ L, M, V: null, houses, walls: W.MAP_COMPOUND_WALLS, anchors: { pond: A.pt('pond'), johad: A.pt('johad') } });
  const { byKey } = S.planScatter(env);
  const dseg = (x, z, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz))); return Math.hypot(a[0] + t * dx - x, a[1] + t * dz - z); };
  let onGate = 0, total = 0;
  for (const v of Object.values(byKey)) for (const q of v) { total++; if (Math.hypot(q.x - cx, q.z - cz) < 9 && dseg(q.x, q.z, main.pts[0], main.pts[1]) < 4) onGate++; }
  ok(onGate === 0, `scatter items on the gate road polygon: ${onGate} (of ${total} scatter items)`);
}
ok(!(await import('node:fs')).readFileSync(new URL('../src/placedPropsNewData.js', import.meta.url), 'utf8').includes("f: 'mango_tree'"), 'no mango_tree (boxy black-trunk model) placed');
console.log(`FAIL count: ${fail}`); process.exitCode = fail ? 1 : 0;
