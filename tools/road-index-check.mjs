// Grid-indexed nearestRoad must equal the linear scan everywhere (same road, segment, numbers).
import { getLayout } from '../src/layout/layout.js';
import { nearestRoad, nearestRoadLinear } from '../src/layout/layoutCore.js';
const L = getLayout(), roads = L.roads;
const pts = [];
let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
for (const r of roads) for (const [x, z] of r.pts) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
let s = 12345; const rnd = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
for (let i = 0; i < 20000; i++) pts.push([x0 - 150 + rnd() * (x1 - x0 + 300), z0 - 150 + rnd() * (z1 - z0 + 300)]);
for (const o of [...(L.list || []), ...(L.objects || []), ...Object.values(L.places || {})]) if (Number.isFinite(o.cx ?? o.x)) pts.push([o.cx ?? o.x, o.cz ?? o.z]);
nearestRoad(roads, 0, 0); // warm: second call builds the index
let bad = 0;
for (const [x, z] of pts) {
  const a = nearestRoadLinear(roads, x, z), b = nearestRoad(roads, x, z);
  const same = a === b || (a && b && a.road === b.road && a.i === b.i && a.d === b.d && a.edge === b.edge && a.qx === b.qx && a.qz === b.qz && a.ux === b.ux && a.uz === b.uz);
  if (!same && bad++ < 5) console.log('DIFF', x, z, a && [a.road.id, a.i, a.edge], b && [b.road.id, b.i, b.edge]);
}
console.log(`${pts.length} points, ${roads.length} roads, ${bad} differences`);
console.log(bad ? 'FAIL' : 'PASS'); process.exit(bad ? 1 : 0);
