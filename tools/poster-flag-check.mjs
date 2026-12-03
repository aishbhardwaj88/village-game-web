// Wall poster + flag check (4 Dec). Run: node tools/poster-flag-check.mjs [--live] [--before tmp/poster-before.json] [--dump tmp/poster-after.json]
//  - poster/mural counts per zone and total, before vs after (needs >= 3x)
//  - no two posters overlap; every poster sits flush on a back/side wall of its host building, inside the wall, never on a shop front
//    (shop fronts carry the sign boards and the otla; houses' front walls carry door + windows), at 0.7..3.3 m, sized by class (tools/poster-visibility-check.mjs)
//  - src/ has exactly one flag (the tiranga on the flag island at the square) and no other flag/bunting/pennant creators
// --live boots the game headless (tools/shotlib.mjs) and reads window.__wallPosterDump (set by startWallPosters); otherwise reads the dump file.
import fs from 'node:fs';
import path from 'node:path';
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const root = path.resolve(new URL('..', import.meta.url).pathname);
const dumpPath = path.resolve(root, arg('--dump', 'tmp/poster-after.json'));
const beforePath = path.resolve(root, arg('--before', 'tmp/poster-before.json'));
let fail = 0; const bad = (m) => { fail++; console.log('FAIL ' + m); };

if (process.argv.includes('--live')) {
  const { startGame } = await import('./shotlib.mjs');
  const g = await startGame({ port: 5392 });
  for (let i = 0; i < 90; i++) { if (await g.page.evaluate(() => !!window.__wallPosterDump)) break; await g.page.waitForTimeout(1000); }
  const d = await g.page.evaluate(() => window.__wallPosterDump);
  await g.close();
  if (!d) { console.log('FAIL no dump from the live game'); process.exit(1); }
  fs.mkdirSync(path.dirname(dumpPath), { recursive: true }); fs.writeFileSync(dumpPath, JSON.stringify(d));
}
if (!fs.existsSync(dumpPath)) { console.log('FAIL no dump at ' + dumpPath + ' (run with --live)'); process.exit(1); }
const dump = JSON.parse(fs.readFileSync(dumpPath));
const atlas = JSON.parse(fs.readFileSync(path.join(root, 'src/kit/wallPosterAtlas.json'))).cells;
const map = JSON.parse(fs.readFileSync(path.join(root, 'src/layout/mapData.json')));
const P = dump.placements, boxes = dump.boxes;

// ---- zones: nearest key place within 45 m, else the kind of the nearest road ----
const KEY = [['school', /primary school|anganwadi|gurukul/i], ['panchayat', /panchayat|health|post office/i], ['bus stop', /bus adda/i], ['chowk and chaupal', /chaupal|khel|maidan/i],
  ['market lane (bazaar)', /bazaar|general store|ration|chakki|chemist|manihari|halwai|banta|kirana|tailor|dhaba/i], ['tea stalls', /tea stall/i], ['dairy and gaushala', /dairy|gaushala/i],
  ['mandi', /mandi|khalihan|dharam kanta/i], ['temple, masjid, gurudwara', /mandir|masjid|gurudwara|temple/i]];
const keyPlaces = [];
for (const p of map.places) for (const [z, re] of KEY) if (re.test(p.name) || re.test(p.id)) { keyPlaces.push({ z, x: p.x, zz: p.z }); break; }
const segs = []; for (const r of map.roads) for (let i = 0; i + 1 < r.pts.length; i++) segs.push({ a: r.pts[i], b: r.pts[i + 1], kind: r.kind });
const roadKind = (x, z) => { let best = 1e9, k = 'lane'; for (const s of segs) { const dx = s.b[0] - s.a[0], dz = s.b[1] - s.a[1], L2 = dx * dx + dz * dz || 1; const t = Math.max(0, Math.min(1, ((x - s.a[0]) * dx + (z - s.a[1]) * dz) / L2)); const d = Math.hypot(x - s.a[0] - dx * t, z - s.a[1] - dz * t); if (d < best) { best = d; k = s.kind; } } return k; };
const zoneOf = (x, z) => { let best = 45, zn = null; for (const k of keyPlaces) { const d = Math.hypot(k.x - x, k.zz - z); if (d < best) { best = d; zn = k.z; } } return zn || ({ highway: 'main road and highway', road: 'main road and highway', back: 'house lanes (gali)', lane: 'inner and outer lanes', track: 'field tracks' }[roadKind(x, z)] || 'other'); };
const zoneCount = (list) => { const c = {}; for (const p of list) { const z = zoneOf(p.cx, p.cz); c[z] = (c[z] || 0) + 1; } return c; };
const after = zoneCount(P);
let before = null, nBefore = null;
if (fs.existsSync(beforePath)) { const b = JSON.parse(fs.readFileSync(beforePath)); before = zoneCount(b.placements); nBefore = b.placements.length; }
console.log('posters and murals per zone (before -> after)');
for (const z of [...new Set([...Object.keys(after), ...Object.keys(before || {})])].sort()) console.log(`  ${z.padEnd(28)} ${String(before?.[z] ?? '-').padStart(5)} -> ${String(after[z] ?? 0).padStart(5)}`);
const murals = P.filter((p) => atlas[p.id]?.treatment === 'painted' && atlas[p.id].h >= 1.4).length;
console.log(`TOTAL ${nBefore ?? '?'} -> ${P.length}  (x${nBefore ? (P.length / nBefore).toFixed(2) : '?'}); large wall paintings (>=1.4 m tall) ${murals}; distinct designs ${new Set(P.map((p) => p.id)).size}`);
// 4 Dec POSTERS-ORDER: the 3x density rule is superseded (counts per design now live in tools/poster-visibility-check.mjs)

// ---- geometry: host wall, flush, inside the wall, not on a front, heights, overlaps ----
const rect = (p) => { const ca = Math.abs(Math.cos(p.rollRad || 0)), sa = Math.abs(Math.sin(p.rollRad || 0)); return { ew: p.w * ca + p.h * sa, eh: p.w * sa + p.h * ca }; };
let noHost = 0, onFront = 0, outside = 0, tooLow = 0, tooHigh = 0, badSize = 0, overlap = 0;
const grid = new Map(), K = 6;
P.forEach((p, i) => { const k = Math.floor(p.cx / K) + ',' + Math.floor(p.cz / K); (grid.get(k) || grid.set(k, []).get(k)).push(i); });
const bgrid = new Map(); boxes.forEach((b, i) => { const k = Math.floor(b.x / 12) + ',' + Math.floor(b.z / 12); (bgrid.get(k) || bgrid.set(k, []).get(k)).push(i); });
for (const p of P) {
  const { ew, eh } = rect(p);
  // host: a box whose back/side wall plane the poster lies on (0.02 m outside it) and whose wall extent contains the whole poster
  let host = null, planeOnly = false, frontHit = false;
  for (let gx = -1; gx <= 1 && !host; gx++) for (let gz = -1; gz <= 1 && !host; gz++) for (const bi of bgrid.get((Math.floor(p.cx / 12) + gx) + ',' + (Math.floor(p.cz / 12) + gz)) || []) {
    const b = boxes[bi], c = Math.cos(b.ry), s = Math.sin(b.ry);
    const dx = p.cx - b.x, dz = p.cz - b.z, lx = dx * c - dz * s, lz = dx * s + dz * c; // world -> local (x right, z front)
    const nlx = p.nx * c - p.nz * s, nlz = p.nx * s + p.nz * c;
    const wallEnd = b.zFront ?? b.d / 2;
    let off = null, along = 0, lo = 0, hi = 0;
    if (Math.abs(nlz + 1) < 0.02) { off = -lz - b.d / 2; along = lx; lo = -b.w / 2; hi = b.w / 2; }
    else if (Math.abs(nlx + 1) < 0.02) { off = -lx - b.w / 2; along = lz; lo = -b.d / 2; hi = wallEnd; }
    else if (Math.abs(nlx - 1) < 0.02) { off = lx - b.w / 2; along = lz; lo = -b.d / 2; hi = wallEnd; }
    else if (Math.abs(nlz - 1) < 0.02 && Math.abs(lz - b.d / 2 - 0.02) < 0.015 && Math.abs(lx) < b.w / 2) frontHit = true;
    if (off === null || Math.abs(off - 0.02) > 0.015) continue;
    if (along - ew / 2 >= lo - 0.02 && along + ew / 2 <= hi + 0.02) { host = b; break; }
    planeOnly = true;
  }
  if (!host && frontHit) onFront++; else if (!host && planeOnly) outside++;
  if (!host && !frontHit && !planeOnly) noHost++;
  if (p.bottomY < 0.7) tooLow++;
  if (p.bottomY + eh > 3.3) tooHigh++;
  const c = atlas[p.id]; if (!c || p.w < 0.25 || p.w > 3.1 || p.h < 0.4 || p.h > 2.9) badSize++;
}
// overlaps: same wall plane (same normal, within 5 cm), 2-D rectangle overlap
const tOf = (p) => p.cx * -p.nz + p.cz * p.nx; // position along the wall tangent
P.forEach((p, i) => {
  const a = rect(p), gx = Math.floor(p.cx / K), gz = Math.floor(p.cz / K);
  for (let x = gx - 1; x <= gx + 1; x++) for (let z = gz - 1; z <= gz + 1; z++) for (const j of grid.get(x + ',' + z) || []) {
    if (j <= i) continue; const q = P[j];
    if (Math.abs(p.nx * q.nx + p.nz * q.nz) < 0.99 || p.nx * q.nx + p.nz * q.nz < 0 || Math.abs((p.cx - q.cx) * p.nx + (p.cz - q.cz) * p.nz) > 0.05) continue;
    const b = rect(q);
    if (Math.abs((q.cx - p.cx) * -p.nz + (q.cz - p.cz) * p.nx) < (a.ew + b.ew) / 2 - 0.005 && Math.abs((p.bottomY + p.h / 2) - (q.bottomY + q.h / 2)) < (a.eh + b.eh) / 2 - 0.005) overlap++;
  }
});
console.log(`geometry: no host wall ${noHost}, on a shop/house front ${onFront}, past the wall end ${outside}, below 0.7 m ${tooLow}, above 3.3 m ${tooHigh}, odd size ${badSize}, overlapping pairs ${overlap}`);
for (const [n, v] of [['no host wall', noHost], ['poster on a front wall', onFront], ['poster past the wall end', outside], ['below 0.7 m', tooLow], ['above 3.3 m', tooHigh], ['size outside the 0.35x0.48 .. 2.8x1.1 / 1.8x2.7 class range', badSize], ['overlapping posters', overlap]]) if (v) bad(`${n}: ${v}`);
console.log('NOT CHECKED: door/window/signboard boxes of side walls are not in the registry (only back/side walls are ever used; fronts are excluded by construction).');

// ---- flags in src/ ----
const files = []; (function walk(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const f = path.join(d, e.name); if (e.isDirectory()) walk(f); else if (/\.js$/.test(e.name)) files.push(f); } })(path.join(root, 'src'));
const CREATE = /createFlagpoleProp\s*\(|flag_cloth|flagGeos\.push|\bpennant\b|\bbunting\b|\bnishan\b|fillStyle = th\.flags|name\.startsWith\('Flag pole'\)/i;
const ALLOW = [/src\/solidRules\.js/, /src\/standOn\.js/, /src\/vendorSigns\.js:.*th\.flags\[\(row/, /export function createFlagpoleProp/, /src\/kit\/landProps\.js:.*(flagGeos\.push|startsWith\('Flag pole'\))/];
const hits = [];
for (const f of files) fs.readFileSync(f, 'utf8').split('\n').forEach((line, i) => {
  const t = line.trim(); const rel = path.relative(root, f) + ':' + (i + 1);
  if (t.startsWith('//') || t.startsWith('*') || t.startsWith('/*') || !CREATE.test(line)) return;
  if (/one flag only|if \(false\)|import \{/.test(line)) return;
  if (ALLOW.some((re) => re.test(rel + ':' + line))) return;
  hits.push(rel + '  ' + t.slice(0, 110));
});
const flagPoles = map.objects.filter((o) => /^Flag pole/.test(o.name || '')).length;
console.log(`flags: map flag poles ${flagPoles} (flag island at the square, src/kit/landProps.js); other flag/bunting/pennant creators left in src/: ${hits.length}`);
hits.forEach((h) => console.log('  ' + h));
if (flagPoles !== 1) bad(`map has ${flagPoles} flag poles, expected exactly 1`);
if (hits.length) bad('flag creators remain in src/');
console.log(fail ? `RESULT FAIL (${fail})` : 'RESULT PASS');
process.exit(fail ? 1 : 0);
