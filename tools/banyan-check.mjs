// Banyan (bargad) placement check, bug bash row 25. Node: `node tools/banyan-check.mjs [--suggest]`.
// Enforces: site list + kinds, count cap, scale band, trunk-cluster width, no overlap with buildings / roads / water / fields,
// spacing between banyans, and that no OTHER code places a peepal / banyan (shade-tree json, landTrees, hand-placed trees).
import fs from 'node:fs';
import { BANYAN_SITES, MAX_BANYANS, SCALE_MIN, SCALE_MAX, NATURAL, TRUNK_CLUSTER_R, SITE_KINDS } from '../src/banyanSites.js';

const root = new URL('../', import.meta.url);
const map = JSON.parse(fs.readFileSync(new URL('src/layout/mapData.json', root)));
const SUGGEST = process.argv.includes('--suggest');
const PROBE = process.argv.indexOf('--ring'); // --ring cx cz rmin rmax: list valid trunk spots in that annulus (authoring aid)
if (PROBE > 0) globalThis.__probe = process.argv.slice(PROBE + 1, PROBE + 5).map(Number);
const fails = [];
const fail = (m) => fails.push(m);

const BLD_PREFIX = /^new_(house|sqx|Tea stall|Dhaba|Tailor|Kirana|General store|Mobile|Seeds|Cloth shop|Footwear|Cloth|Cycle repair|Village bank|gate|Hardware and paint|Fertiliser and seeds|Doctor's clinic|Gas cylinder godown|Tractor repair|Blacksmith's workshop|Library and reading room|Bangles and cosmetics|Beauty parlour|Mobile shop|Electrical and mobile repair|Barber shop|Dairy booth|Stationery and xerox|Chemist.*|Farmers' cooperative and godown|Milk collection point|Animal hospital|Wedding and community hall|Carpenter's workshop|Stationery|Books and uniforms|Samosa and snacks|Mobile recharge and photocopy|Cyber cafe|Tent and wedding lights|Photo studio|Utensils|Electrical repair|Grocery|Railway.*|Ticket window.*|Jaggery making unit)$/;
const PLACE_R = { school: 10, post: 8, health: 8, anganwadi: 8, gurukul: 10, temple: 9, haveli: 12, gurudwara: 10, masjid: 10, jain: 10, dairy: 9, gaushala: 14, ration: 8, chakki: 7, halwai: 7, tvhouse: 8, store: 8, bazaar: 10, chemist: 7, banta: 6, chaat: 6, jalebi: 6, sabzi: 6, manihari: 6, house: 9, teastall: 5, tubewell: 6 };

const buildings = [];
for (const o of map.objects) if (o.kind === 'solids' && o.rings?.[0] && BLD_PREFIX.test(o.prefix) && !/under a tree/.test(o.name || '')) buildings.push(o.rings[0]);
const anchors = map.places.filter((p) => PLACE_R[p.id]).map((p) => ({ id: p.id, x: p.x, z: p.z, r: PLACE_R[p.id] }));
const water = [], fields = [];
for (const o of map.objects) {
  if (!o.rings?.[0]) continue;
  if (o.kind === 'ground' && /pond|tank/i.test(`${o.prefix} ${o.name}`) && !/bank|steps/i.test(o.name || '')) water.push(o.rings[0]);
  if (o.kind === 'crops' || /^new_(field|channel)$/.test(o.prefix) || o.prefix === 'new_orchard') fields.push(o.rings[0]);
}
// pond objects without ring data (cx, cz, r)
const waterCircles = map.objects.filter((o) => o.kind === 'ground' && /pond/i.test(o.prefix) && !/bank/i.test(o.name || '') && !o.rings?.[0] && Number.isFinite(o.cx)).map((o) => ({ x: o.cx, z: o.cz, r: o.r }));
const canalX = map.canal.centre_x, canalHalf = map.canal.width / 2 + 1;

function segDist(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az, L = dx * dx + dz * dz;
  const t = L ? Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / L)) : 0;
  return Math.hypot(px - (ax + t * dx), pz - (az + t * dz));
}
const ringDist = (ring, x, z) => { let d = 1e9; for (let i = 0; i < ring.length; i++) { const a = ring[i], b = ring[(i + 1) % ring.length]; d = Math.min(d, segDist(x, z, a[0], a[1], b[0], b[1])); } return d; };
function inRing(ring, x, z) { let c = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const a = ring[i], b = ring[j]; if ((a[1] > z) !== (b[1] > z) && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0]) c = !c; } return c; }
const roadEdge = (x, z) => { let best = { d: 1e9, id: '' }; for (const r of map.roads) for (let i = 0; i + 1 < r.pts.length; i++) { const d = segDist(x, z, ...r.pts[i], ...r.pts[i + 1]) - r.width / 2; if (d < best.d) best = { d, id: r.id }; } return best; };

/** Returns a list of violation strings for a trunk centred at x,z with the given plinth radius. */
export function violations(x, z, plinth = 0) {
  const v = [], trunk = Math.max(TRUNK_CLUSTER_R, plinth);
  for (const ring of buildings) { const d = ringDist(ring, x, z); if (inRing(ring, x, z) || d < trunk + 3) v.push(`building ${inRing(ring, x, z) ? 'inside' : d.toFixed(1) + ' m'} (need ${trunk + 3})`); }
  for (const a of anchors) if (Math.hypot(a.x - x, a.z - z) < a.r + trunk + 3) v.push(`place ${a.id}`);
  const re = roadEdge(x, z); if (re.d - trunk < 2) v.push(`road ${re.id} edge-to-trunk ${(re.d - trunk).toFixed(1)} m (need 2)`);
  for (const ring of water) if (inRing(ring, x, z) || ringDist(ring, x, z) < trunk + 2) v.push('water');
  for (const c of waterCircles) if (Math.hypot(c.x - x, c.z - z) < c.r + trunk + 2) v.push('water (pond)');
  if (Math.abs(x - canalX) < canalHalf + trunk) v.push('canal');
  for (const ring of fields) if (inRing(ring, x, z) || ringDist(ring, x, z) < trunk + 1) v.push('field');
  return v;
}

if (globalThis.__probe) {
  const [cx, cz, r0, r1] = globalThis.__probe;
  for (let r = r0; r <= r1; r += 2) { const ok = []; for (let a = 0; a < 36; a++) { const x = +(cx + Math.cos((a / 36) * 6.283) * r).toFixed(1), z = +(cz + Math.sin((a / 36) * 6.283) * r).toFixed(1); if (!violations(x, z, 0).length) ok.push(`${x},${z}`); } console.log(r, ok.join(' ')); }
  process.exit(0);
}
// ---- 1. the list itself
if (BANYAN_SITES.length === 0) fail('no banyan sites');
if (BANYAN_SITES.length > MAX_BANYANS) fail(`count ${BANYAN_SITES.length} > cap ${MAX_BANYANS}`);
const ids = new Set();
for (const s of BANYAN_SITES) {
  if (ids.has(s.id)) fail(`${s.id}: duplicate id`); ids.add(s.id);
  if (!SITE_KINDS.includes(s.site)) fail(`${s.id}: site "${s.site}" is not a meaningful site (${SITE_KINDS.join(', ')})`);
  if (!(s.scale >= SCALE_MIN && s.scale <= SCALE_MAX)) fail(`${s.id}: scale ${s.scale} outside ${SCALE_MIN}-${SCALE_MAX}`);
  const h = NATURAL.crownTall * s.scale, w = NATURAL.crownWide * s.scale;
  if (h < 15 || h > 25) fail(`${s.id}: height ${h.toFixed(1)} m outside 15-25`);
  if (w < 25 || w > 40) fail(`${s.id}: canopy ${w.toFixed(1)} m outside 25-40`);
  if (2 * TRUNK_CLUSTER_R < 3 || 2 * TRUNK_CLUSTER_R > 6) fail('trunk cluster width outside 3-6 m');
  const v = violations(s.x, s.z, 0); // the chabutra (s.plinth) is the map's own platform, not part of the trunk clearance
  for (const m of v) fail(`${s.id} (${s.x}, ${s.z}): ${m}`);
  if (SUGGEST && v.length) {
    let best = null;
    for (let r = 2; r <= 30 && !best; r += 1) for (let a = 0; a < 48; a++) { const x = +(s.x + Math.cos((a / 48) * 6.283) * r).toFixed(1), z = +(s.z + Math.sin((a / 48) * 6.283) * r).toFixed(1); if (!violations(x, z, 0).length) { best = { x, z, r }; break; } }
    console.log(`suggest ${s.id}:`, best || 'none within 30 m');
  }
}
// the core-village (chowk) banyan needs a plinth
for (const s of BANYAN_SITES) if (s.site === 'chowk' && !(s.plinth >= 3)) fail(`${s.id}: village-core banyan needs a chabutra plinth (radius >= 3 m)`);
for (let i = 0; i < BANYAN_SITES.length; i++) for (let j = i + 1; j < BANYAN_SITES.length; j++) { const a = BANYAN_SITES[i], b = BANYAN_SITES[j]; if (Math.hypot(a.x - b.x, a.z - b.z) < 40) fail(`${a.id} and ${b.id} are under 40 m apart`); }

// ---- 2. nobody else places a banyan / peepal
const shade = JSON.parse(fs.readFileSync(new URL('src/kit/landShadeTrees.json', root)));
for (const t of shade) if (t.kind === 'peepal') fail(`shade tree for "${t.for}" is a peepal`);
const lt = fs.readFileSync(new URL('src/kit/landTrees.js', root), 'utf8');
if (/new_peepal:\s*\(\)\s*=>/.test(lt)) fail('landTrees.js still turns map new_peepal trees into peepals');
if (!/BANYAN_SITES/.test(lt)) fail('landTrees.js does not read BANYAN_SITES');
const tr = fs.readFileSync(new URL('src/trees.js', root), 'utf8');
if (!/banyanOnly|BANYAN_ONLY/.test(tr)) fail('trees.js buildTrees does not convert stray peepals under the final layout');

console.log(`banyans: ${BANYAN_SITES.length} (cap ${MAX_BANYANS}); ${buildings.length} building rings, ${anchors.length} place anchors, ${water.length + waterCircles.length} water, ${fields.length} field rings checked`);
for (const s of BANYAN_SITES) console.log(`  ${s.id} [${s.site}] x=${s.x} z=${s.z} scale=${s.scale} -> ~${(NATURAL.crownTall * s.scale).toFixed(0)} m tall, ~${(NATURAL.crownWide * s.scale).toFixed(0)} m canopy`);
if (fails.length) { console.error(`FAIL: ${fails.length}`); for (const f of fails) console.error('  - ' + f); process.exit(1); }
console.log('banyan-check: 0 fails');
