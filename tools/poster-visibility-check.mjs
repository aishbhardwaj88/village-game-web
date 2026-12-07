// Poster visibility check (4 Dec, POSTERS-ORDER). Headless: runs the real layout on the registry boxes dumped from the live game
// (tools/fixtures/wallposter-boxes.json) and the real atlas, then asserts counts, sizes and placement rules, then runs
// tools/poster-flag-check.mjs (geometry, overlap 0, exactly 1 flag) on the same placements.
// Run: node tools/poster-visibility-check.mjs      (re-dump the fixture with tmp/dump-posters.mjs when the village layout changes)
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { layoutWallPosters } from '../src/kit/wallPosterLayout.js';
const root = path.resolve(new URL('..', import.meta.url).pathname);
const map = JSON.parse(fs.readFileSync(path.join(root, 'src/layout/mapData.json')));
const atlas = JSON.parse(fs.readFileSync(path.join(root, 'src/kit/wallPosterAtlas.json')));
const boxes = JSON.parse(fs.readFileSync(path.join(root, 'tools/fixtures/wallposter-boxes.json'))).boxes;
const segs = [];
for (const r of map.roads) for (let i = 0; i + 1 < r.pts.length; i++) segs.push({ a: r.pts[i], b: r.pts[i + 1], half: r.width / 2, kind: r.kind });
const roads = { segs, clearance(x, z) { let best = 1e9; for (const s of segs) { const dx = s.b[0] - s.a[0], dz = s.b[1] - s.a[1], L2 = dx * dx + dz * dz || 1; const t = Math.max(0, Math.min(1, ((x - s.a[0]) * dx + (z - s.a[1]) * dz) / L2)); best = Math.min(best, Math.hypot(x - s.a[0] - dx * t, z - s.a[1] - dz * t) - s.half); } return best; } };
const cells = atlas.cells, ids = Object.keys(cells);
const { placements: P, stats } = layoutWallPosters(boxes, cells, { roads, places: map.places });
let fail = 0; const bad = (m) => { fail++; console.log('FAIL ' + m); };
const cnt = {}; ids.forEach((id) => (cnt[id] = 0)); P.forEach((p) => cnt[p.id]++);
const SPAWN = [608.0, -121.5], D = (p, q) => Math.hypot(p.cx - q[0], p.cz - q[1]);
const SLOG = ['cvPlantTree', 'cvLiteracy', 'cvEqualBanner', 'cvKeepGate', 'cvNoDump'];
const wt = ids.filter((i) => /^wt[A-Z]/.test(i));

if (ids.length !== 62) bad(`atlas has ${ids.length} designs, expected 62 (58 + 4 wanted thief)`);
for (const id of ids) if (cnt[id] < 3) bad(`${id} appears ${cnt[id]} times, need >= 3`);
for (const id of ids) {
  const c = cells[id];
  if (/^wt[A-Z]/.test(id)) { if (cnt[id] < 6 || cnt[id] > 7) bad(`${id} ${cnt[id]} copies, expected 6-7`); }
  else if (c.treatment === 'painted') { if (cnt[id] < 5 || cnt[id] > 12) bad(`${id} painted ${cnt[id]} copies, expected 5-12 (4 Dec: raised for the 1500-2000 total)`); }
  else if (id !== 'sWantedThief' && (cnt[id] < 15 || cnt[id] > 52)) bad(`${id} pasted ${cnt[id]} copies, expected 15-52`);
}
if (P.length < 1500 || P.length > 2000) bad(`total ${P.length} posters, expected 1500-2000 (her 4 Dec order)`);
const nWt = wt.reduce((t, i) => t + cnt[i], 0);
if (nWt !== 25) bad(`thief wanted posters ${nWt}, expected 25`);
for (const id of SLOG) {
  const L = P.filter((p) => p.id === id);
  if (L.length < 6) bad(`${id} only ${L.length} copies`);
  const near = (f) => L.filter(f).length;
  const nSpawn = near((p) => D(p, SPAWN) <= 75), nSchool = near((p) => (map.places || []).some((q) => /primary school|anganwadi/i.test(q.name) && Math.hypot(q.x - p.cx, q.z - p.cz) <= 70)),
    nPan = near((p) => (map.places || []).some((q) => /panchayat/i.test(q.name) && Math.hypot(q.x - p.cx, q.z - p.cz) <= 70));
  const mainD = (p) => { let b = 1e9; for (const g of segs) { if (g.kind !== 'highway' && g.kind !== 'road') continue; const dx = g.b[0] - g.a[0], dz = g.b[1] - g.a[1], L2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((p.cx - g.a[0]) * dx + (p.cz - g.a[1]) * dz) / L2)); b = Math.min(b, Math.hypot(p.cx - g.a[0] - dx * t, p.cz - g.a[1] - dz * t) - g.half); } return b; };
  const nMain = near((p) => mainD(p) <= 14);
  console.log(`  ${id.padEnd(15)} ${L.length} copies, ${cells[id].w}x${cells[id].h} m base, size ${L[0].w.toFixed(2)}x${L[0].h.toFixed(2)}; within 75 m of spawn ${nSpawn}, near school ${nSchool}, near panchayat ${nPan}, on main road/highway ${nMain}, road-facing ${near((p) => p.roadFacing)}`);
  if (!nMain) bad(`${id} none on the main road`); if (!nSpawn) bad(`${id} none within 75 m of the spawn`); if (!nSchool) bad(`${id} none near the school`); if (!nPan) bad(`${id} none near the panchayat`);
}
// size classes: never stretched, painted fixed (only scaled down to fit), pasted +/- 8 %
let stretched = 0, badScale = 0, tiltN = 0, pastedN = 0, badBottom = 0, tiltBad = 0;
for (const p of P) {
  const c = cells[p.id];
  if (Math.abs(p.w / p.h - c.w / c.h) > 0.005) stretched++;
  const s = p.w / c.w;
  if (c.treatment === 'painted') { if (s > 1.0001 || s < 0.62) badScale++; if (p.bottomY < 0.799 || p.bottomY > 1.201) badBottom++; if (p.rollRad) tiltBad++; }
  else { if (s < 0.919 || s > 1.081) badScale++; if (p.bottomY < 0.999 || p.bottomY > 1.601) badBottom++; pastedN++; const d = Math.abs(p.rollRad) * 180 / Math.PI; if (d > 0) { tiltN++; if (d < 2.99 || d > 12.01) tiltBad++; } }
}
const tiltShare = tiltN / pastedN;
if (stretched) bad(`stretched posters ${stretched}`); if (badScale) bad(`bad scale ${badScale}`); if (badBottom) bad(`bad bottom height ${badBottom}`); if (tiltBad) bad(`bad tilt ${tiltBad}`);
if (tiltN) bad(`tilted posters ${tiltN}, 7 Dec rule: every poster sits flat on the wall (no tilt)`); // was: tilted share 35-55 %
const mirrored = P.filter((p) => p.w <= 0 || p.h <= 0).length; if (mirrored) bad('mirrored/negative size');
// never twice on one wall (same wall plane + same design within 12 m)
let dupWall = 0; { const seen = new Map(); for (const p of P) { const k = p.id + '|' + p.nx.toFixed(2) + ',' + p.nz.toFixed(2) + '|' + (p.cx + p.nx * 0).toFixed(0).slice(0, -0) ; for (const q of seen.get(p.id) || []) if (Math.abs(p.nx * q.nx + p.nz * q.nz - 1) < 0.01 && Math.abs((p.cx - q.cx) * p.nx + (p.cz - q.cz) * p.nz) < 0.05 && Math.hypot(p.cx - q.cx, p.cz - q.cz) < 12) dupWall++; (seen.get(p.id) || seen.set(p.id, []).get(p.id)).push(p); } }
if (dupWall) bad(`same design twice on one wall: ${dupWall}`);
// per class summary
const byCls = {}; for (const p of P) { const k = cells[p.id].cls; const e = (byCls[k] ||= { n: 0, w: 0, h: 0, min: [9, 9] }); e.n++; e.w += p.w; e.h += p.h; e.min = [Math.min(e.min[0], p.w), Math.min(e.min[1], p.h)]; }
console.log('class        count  avg size (m)   smallest (m)');
for (const [k, e] of Object.entries(byCls)) console.log(`  ${k.padEnd(16)} ${String(e.n).padStart(4)}   ${(e.w / e.n).toFixed(2)} x ${(e.h / e.n).toFixed(2)}   ${e.min[0].toFixed(2)} x ${e.min[1].toFixed(2)}`);
console.log(`designs ${ids.length}, placements ${P.length} (painted ${P.filter((p) => p.treatment === 'painted').length}, paper ${P.filter((p) => p.treatment !== 'painted').length}), thief wanted ${nWt}; zones ${JSON.stringify(stats.wantedZones)}`);
const pages = new Set(ids.map((i) => cells[i].page)).size, kb = fs.readdirSync(path.join(root, 'public/assets/posters/wall')).filter((f) => f.endsWith('.webp')).reduce((t, f) => t + fs.statSync(path.join(root, 'public/assets/posters/wall', f)).size, 0) / 1024;
console.log(`atlas pages ${pages} (draw calls <= ${pages}), ${kb.toFixed(0)} KB`);
if (pages > 12) bad(`atlas ${pages} pages, over 12`); if (kb > 3072) bad(`atlas ${kb.toFixed(0)} KB, over the 3 MB poster limit`);
fs.mkdirSync(path.join(root, 'tmp'), { recursive: true });
fs.writeFileSync(path.join(root, 'tmp/poster-after.json'), JSON.stringify({ boxes, placements: P }));
const r = spawnSync('node', ['tools/poster-flag-check.mjs', '--dump', 'tmp/poster-after.json', '--before', 'tmp/none.json'], { cwd: root, encoding: 'utf8' });
console.log(r.stdout.split('\n').filter((l) => /geometry|flags:|RESULT|FAIL|TOTAL/.test(l)).join('\n'));
if (r.status !== 0) bad('poster-flag-check (geometry / overlap / flags) failed');
console.log(fail ? `VISIBILITY RESULT FAIL (${fail})` : 'VISIBILITY RESULT PASS');
process.exit(fail ? 1 : 0);
