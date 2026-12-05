#!/usr/bin/env node
/**
 * Lane vs wall / house check (5 Dec, art director: vehicles must not cross walls or pass through houses where there is no path).
 * Pure node, no browser. Samples every MOTOR lane (graph.roadLanes + connectors, after the laneGraph motor gate) every 1 m and asserts no
 * sample lies within (vehicle half-width for that lane + MARGIN) of: a house footprint (housesPlanData rects), a map solid / shop ring
 * (mapData.json objects), a compound wall run (mapCompoundWalls after roadClear trimming, wall thickness 0.15 each side).
 * Half-width: 0.9 on roads wide enough for the tractor rig (>= 4.4 m), else 0.7 (auto rickshaw 1.4 m). MARGIN 0.2.
 * Usage: node tools/lane-wall-check.mjs   (exit 1 on any violation)
 */
import fs from 'node:fs';
globalThis.__DOPAHAR_LAYOUT = 'new';
const U = (p) => new URL(p, import.meta.url);
const { buildLaneGraph, sampleLane } = await import(U('../src/laneGraph.js'));
const { MAP_COMPOUND_WALLS, createMapCompoundWall } = await import(U('../src/mapCompoundWalls.js'));
const { rectCorners } = await import(U('../src/kit/housesPlan.js'));
const MARGIN = 0.2, RIG_ROAD = 4.4;
const hwOf = (l) => (l.width >= RIG_ROAD ? 0.9 : 0.7);

const objs = []; // { name, ring | seg, bb }
const bbOf = (pts) => ({ minX: Math.min(...pts.map((p) => p[0])), maxX: Math.max(...pts.map((p) => p[0])), minZ: Math.min(...pts.map((p) => p[1])), maxZ: Math.max(...pts.map((p) => p[1])) });
const plan = JSON.parse(fs.readFileSync(U('../src/kit/housesPlanData.json')));
for (const r of plan.rows) { const [i, x, z, ry, w, d] = r; const ring = rectCorners(x, z, ry, w, d); objs.push({ name: `house#${i}`, ring, ...bbOf(ring) }); }
const map = JSON.parse(fs.readFileSync(U('../src/layout/mapData.json')));
const SOLID = /house|shop|store|clinic|\bbank\b|godown|repair|workshop|Hardware|Fertiliser|Grocery|Mobile|Seeds|Dhaba|Tea stall|kiosk|sqx|sqh|Transformer|shelter|pump/i;
const SKIP = /field|orchard|greenbelt|grazing|ground|patch|plot|sign$|canal|bank \(/i;
for (const o of map.objects) { const ring = o.rings?.[0]; if (!ring || ring.length < 3 || !SOLID.test(o.label) || SKIP.test(o.label.split('|')[0]) || /canal/i.test(o.label)) continue; objs.push({ name: `${o.id} ${o.label.slice(0, 40)}`, ring, ...bbOf(ring) }); }
// compound walls as the game builds them (trimmed by roadClear)
const THREE = { Mesh: class { constructor() { this.userData = {}; } add() {} }, BufferGeometry: class {}, MeshBasicMaterial: class {} };
for (const e of MAP_COMPOUND_WALLS) {
  let runs = []; createMapCompoundWall(e, (c, n, r) => { runs = r; return { add() {} }; }, THREE);
  runs.forEach((r, k) => objs.push({ name: `wall ${e.name} #${k}`, seg: [[r.a.x, r.a.z], [r.b.x, r.b.z]], thick: 0.15, ...bbOf([[r.a.x, r.a.z], [r.b.x, r.b.z]]) }));
}
const segD = (x, z, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], L = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / L)); return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t); };
const inRing = (ring, x, z) => { let c = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const [xi, zi] = ring[i], [xj, zj] = ring[j]; if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c; } return c; };
const distTo = (o, x, z) => { if (o.seg) return Math.max(0, segD(x, z, o.seg[0], o.seg[1]) - o.thick); if (inRing(o.ring, x, z)) return 0; let d = 1e9; for (let i = 0; i < o.ring.length; i++) d = Math.min(d, segD(x, z, o.ring[i], o.ring[(i + 1) % o.ring.length])); return d; };

const g = buildLaneGraph();
const lanes = [...g.roadLanes, ...g.connectors];
const bad = new Map(); let samples = 0;
for (const L of lanes) {
  const lim = hwOf(L) + MARGIN;
  for (let s = 0; s <= L.len; s += 1) {
    const q = sampleLane(L, s); samples++;
    for (const o of objs) {
      if (q.x < o.minX - lim || q.x > o.maxX + lim || q.z < o.minZ - lim || q.z > o.maxZ + lim) continue;
      const d = distTo(o, q.x, q.z); if (d >= lim) continue;
      const key = `${L.roadId || 'connector'}|${o.name}`, e = bad.get(key) || { n: 0, worst: 9, lane: L.id, kind: L.kind, w: L.width };
      e.n++; if (d < e.worst) { e.worst = d; e.at = `${q.x.toFixed(1)},${q.z.toFixed(1)}`; e.lim = lim; } bad.set(key, e);
    }
  }
}
console.log(`lanes ${lanes.length} (road ${g.roadLanes.length}, connectors ${g.connectors.length}), samples ${samples}, objects ${objs.length}, motor-excluded lanes ${g.noMotor?.length ?? 0}`);
for (const [k, e] of bad) console.log('VIOLATION', k.padEnd(48), `lane#${e.lane} ${e.kind} w${e.w}`, 'at', e.at, 'clearance', e.worst.toFixed(2), '<', e.lim.toFixed(2), 'samples', e.n);
console.log(`FAIL count: ${bad.size}`);
process.exit(bad.size ? 1 : 0);
