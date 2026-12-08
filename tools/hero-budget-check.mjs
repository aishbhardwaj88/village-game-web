// Hero budget check (8 Dec). Worst-case number of hero GLBs loaded at once, and the triangles / draw calls they add on top of the zone budget.
// Reads the GLB JSON + accessors directly (no browser). Usage: node tools/hero-budget-check.mjs [--load=50] [--scripted-load=90] [--draw=80]
//   --load          load radius for placed heroes (src/heroCast.js LOAD_M, default 50)
//   --scripted-load load radius for scripted heroes (src/characterLOD.js LOAD_RADIUS via getQuality, default 90)
//   --draw          radius within which a loaded hero is drawn (characterLOD FAR, default 80); beyond it is hidden = 0 triangles / 0 calls
//   --base-tris / --base-calls  existing zone figure (default 394000 / 147: hero zone, docs/s7/perf.md line 82)
// Limits (CLAUDE.md section 9): under 400,000 triangles, under 150 draw calls. Exit code 1 on FAIL.
import fs from 'node:fs';
import './missions-node-env.mjs';
const arg = (k, d) => { const a = process.argv.find((x) => x.startsWith(`--${k}=`)); return a ? Number(a.split('=')[1]) : d; };
const LOAD = arg('load', 50), SCRIPT_LOAD = arg('scripted-load', 90), DRAW = arg('draw', 80);
const BASE_TRIS = arg('base-tris', 394000), BASE_CALLS = arg('base-calls', 147);
const HERO_MAX = Number(/export const HERO_MAX_LOADED = (\d+)/.exec(fs.readFileSync(new URL('../src/characterLOD.js', import.meta.url), 'utf8'))?.[1] ?? 99); // global cap on drawn hero GLBs (src/characterLOD.js); the 6 m rule can exceed it, modelled below
const NEAR_FORCE = 6;
const TRI_CAP = 400000, CALL_CAP = 150, ZONE_AIM = 120;
globalThis.__DOPAHAR_LAYOUT = 'new';
const { HERO_CAST, EXISTING_HEROES, heroSpot } = await import('../src/heroCastData.js');
const { MAA_POSITION, HALWAI_NPC_POSITION, TEACHER_POSITION, SISTER_SCHOOL_POSITION } = await import('../src/interactions.js');
const { PITAJI_POSITION } = await import('../src/wheatErrand.js');
const { chowkidarSpot } = await import('../src/chowkidarSpot.js');

const MODELS = new URL('../public/assets/models/', import.meta.url);
function glbStats(key) {
  const f = [new URL(`${key}.glb`, MODELS), new URL(`characters/${key}.glb`, MODELS)].find((u) => fs.existsSync(u));
  if (!f) return null;
  const b = fs.readFileSync(f), len = b.readUInt32LE(12), j = JSON.parse(b.toString('utf8', 20, 20 + len));
  let tris = 0, prims = 0, shadowPrims = 0; const meshesUsed = new Set(), mats = new Set(); let skinned = false;
  const visit = (n) => { // count each mesh once per node that uses it (scene instances)
    const node = j.nodes[n];
    if (node.mesh !== undefined) {
      meshesUsed.add(node.mesh); if (node.skin !== undefined) skinned = true;
      for (const p of j.meshes[node.mesh].primitives) {
        if ((p.mode ?? 4) !== 4) continue;
        tris += (p.indices !== undefined ? j.accessors[p.indices].count : j.accessors[p.attributes.POSITION].count) / 3;
        prims++; mats.add(p.material ?? -1);
      }
    }
    (node.children || []).forEach(visit);
  };
  for (const n of j.scenes[j.scene ?? 0].nodes) visit(n);
  return { key, tris: Math.round(tris), meshes: meshesUsed.size, materials: mats.size, calls: prims, skinned, mb: +(b.length / 1048576).toFixed(2) };
}

// positions: placed heroes (heroSpot) + scripted (interactions.js / wheatErrand.js / chowkidarSpot)
const pts = [];
for (const e of HERO_CAST) { const s = heroSpot(e); pts.push({ key: e.key, x: s.x, z: s.z, r: LOAD }); }
const scripted = {
  maa: MAA_POSITION, dada: { x: MAA_POSITION.x + 3, z: MAA_POSITION.z }, pitaji: PITAJI_POSITION,
  dadi: MAA_POSITION /* parked at houseAt(0,9), within ~6 m of Maa: hidden until the ending, treated as at Maa */, postman: MAA_POSITION /* cycles the house-front lane, ~6 m of Maa */,
  teacher: TEACHER_POSITION, sister: SISTER_SCHOOL_POSITION, halwai: HALWAI_NPC_POSITION, chowkidar: chowkidarSpot(),
};
for (const k of [...EXISTING_HEROES, 'chowkidar']) { const p = scripted[k]; if (!p) { console.log('WARN no position for', k); continue; } pts.push({ key: k, x: p.x, z: p.z, r: SCRIPT_LOAD }); }

const stats = new Map();
for (const p of pts) { if (!stats.has(p.key)) stats.set(p.key, glbStats(p.key)); }
// worst case: a player position P loads every hero with dist(P, hero) < its radius. Candidates: each hero, each hero circle's intersection points, plus a 2 m grid.
const cands = [];
for (const a of pts) { cands.push([a.x, a.z]); for (const b of pts) { if (a === b) continue; const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz); for (const ra of [a.r]) { if (d > 2 * ra || d === 0) continue; const m = d / 2, h = Math.sqrt(Math.max(0, ra * ra - m * m)); const mx = a.x + dx / 2, mz = a.z + dz / 2; cands.push([mx - h * dz / d, mz + h * dx / d], [mx + h * dz / d, mz - h * dx / d]); } } }
const xs = pts.map((p) => p.x), zs = pts.map((p) => p.z);
for (let x = Math.min(...xs) - 5; x <= Math.max(...xs) + 5; x += 2) for (let z = Math.min(...zs) - 5; z <= Math.max(...zs) + 5; z += 2) cands.push([x, z]);
let best = null;
for (const [cx, cz] of cands) {
  const loaded = pts.filter((p) => Math.hypot(p.x - cx, p.z - cz) <= p.r + 1e-6);
  const dd = (p) => Math.hypot(p.x - cx, p.z - cz);
  const inDraw = loaded.filter((p) => dd(p) <= DRAW).sort((a, b) => dd(a) - dd(b));
  const forced = inDraw.filter((p) => dd(p) <= NEAR_FORCE); // within 6 m: always loaded, count first
  const drawn = [...forced, ...inDraw.filter((p) => dd(p) > NEAR_FORCE).slice(0, Math.max(0, HERO_MAX - forced.length))];
  const sum = (arr, f) => arr.reduce((s, p) => s + (stats.get(p.key)?.[f] || 0), 0);
  const score = sum(drawn, 'tris') * 1000 + sum(loaded, 'tris');
  if (!best || score > best.score) best = { score, cx, cz, loaded, drawn, tris: sum(drawn, 'tris'), calls: sum(drawn, 'calls'), loadedTris: sum(loaded, 'tris') };
}
console.log('key           tris  meshes  mats  calls  skinned  MB');
for (const [k, s] of [...stats].sort((a, b) => (b[1]?.tris || 0) - (a[1]?.tris || 0))) console.log(k.padEnd(13), s ? `${String(s.tris).padStart(6)} ${String(s.meshes).padStart(7)} ${String(s.materials).padStart(5)} ${String(s.calls).padStart(6)} ${String(s.skinned).padStart(8)} ${String(s.mb).padStart(5)}` : 'NO GLB');
const avg = [...stats.values()].filter(Boolean); const avgTris = avg.reduce((s, x) => s + x.tris, 0) / avg.length;
console.log(`\nheroes total ${pts.length} (placed ${HERO_CAST.length}, scripted ${EXISTING_HEROES.length + 1}); average ${Math.round(avgTris)} tris each; load radius ${LOAD} m placed / ${SCRIPT_LOAD} m scripted; drawn within ${DRAW} m`);
console.log(`HERO_MAX_LOADED = ${HERO_MAX} (src/characterLOD.js); heroes within ${NEAR_FORCE} m always count first`);
console.log(`WORST CASE at (${best.cx.toFixed(0)}, ${best.cz.toFixed(0)}): ${best.loaded.length} loaded (${best.loaded.map((p) => p.key).join(', ')})`);
console.log(`  drawn ${best.drawn.length}: +${best.tris} triangles, +${best.calls} draw calls (x2 if sun shadows on: +${best.calls} shadow calls); loaded-in-memory tris ${best.loadedTris}`);
const totT = BASE_TRIS + best.tris, totC = BASE_CALLS + best.calls;
console.log(`  on top of zone ${BASE_TRIS} tris / ${BASE_CALLS} calls = ${totT} tris / ${totC} calls`);
const okT = totT < TRI_CAP, okC = totC < CALL_CAP;
console.log(`triangles ${okT ? 'PASS' : 'FAIL'} (cap ${TRI_CAP}); draw calls ${okC ? 'PASS' : 'FAIL'} (cap ${CALL_CAP}, aim ${ZONE_AIM}); heroes alone use ${(100 * best.tris / TRI_CAP).toFixed(0)}% of the triangle cap`);
const room = { tris: TRI_CAP - BASE_TRIS, calls: CALL_CAP - BASE_CALLS };
console.log(`headroom left by the zone: ${room.tris} tris, ${room.calls} calls`);
process.exit(okT && okC ? 0 : 1);
