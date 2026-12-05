#!/usr/bin/env node
/**
 * VEHICLE INTERSECTION AUDIT (5 Dec, art director's order: no vehicle may EVER overlap or pass through any person, animal, building,
 * wall, plant, tree, prop, pole or other vehicle). Pure node, no browser. AUDIT ONLY: it reports, it never fixes, and no threshold is
 * loosened to make a cell pass. Exit code 1 on any FAIL.
 *
 *   node tools/vehicle-intersection-audit.mjs            full run (about 1 to 2 min), prints everything
 *   node tools/vehicle-intersection-audit.mjs --quick    shorter dynamic runs (90 s of sim time instead of 300 s)
 *
 * PART A  static sweep: every lane of the real lane graph (roadLanes + connectors, both directions, after the motor gate), every vehicle
 *         kind's TRUE oriented body box (KINDS len x wid, the 6.5 m rig included, plus the rig's swing at +-STEER.psiMax), sampled every
 *         0.5 m, against every static footprint the data files give: houses, shops, compound walls, trees (trunk circles), props / poles /
 *         wells / pumps / pots / haystacks / signs, parked vehicles, raised no-vehicle zones. Margin 0.1 m (gap < 0.1 = violation).
 *         The petrol-pump loop route (src/petrolTraffic.js) and the scripted overtaking tractor's highway line are swept the same way.
 * PART B  dynamic: the real createTrafficCore + createPetrolCore, the real agents registry and yieldCore, for every kind, seeds 1 2 3,
 *         several minutes of sim time, with people / animals crossing, seated, walking along the road, and running out suddenly
 *         (dog darting 3 to 6 m ahead, a person stepping out 2 m ahead of the nose). Body-box vs body-box SAT every frame (true agent
 *         dimensions, not the registry circle). Violation = overlap or gap < 0.2 m.
 * PART C  vehicle vs vehicle: a crowded mixed population (all kinds, roaming + petrol-pump loop wired as roamingTraffic.update does),
 *         the scripted tractor (mirrored brakeForAgents) against roaming vehicles, and the player's cycle / tractor HARD contact rule (limitSpeed + keepOut) against agents and an oncoming vehicle.
 * PART D  registry coverage: which figures that move or stand in the world write to src/agents.js (grep based, file:line).
 * Then the matrix (rows = movers, columns = obstacle types), the findings with likely causes (file:line), and the exit code.
 */
import fs from 'node:fs';
globalThis.__DOPAHAR_LAYOUT = 'new';
const U = (p) => new URL(p, import.meta.url);
const ROOT = new URL('..', import.meta.url).pathname;
const { buildLaneGraph, sampleLane, nearestLane } = await import(U('../src/laneGraph.js'));
const RT = await import(U('../src/roamingTraffic.js'));
const { createTrafficCore, KINDS } = RT;
// STEER (nose-first steering table) exists only in some revisions of roamingTraffic.js; without it the rig swing falls back to 0.2 rad (the value that revision used), others 0.4
const STEER = new Proxy(RT.STEER || {}, { get: (t, k) => t[k] || { psiMax: k === 'old_tractor' ? 0.2 : 0.4 } });
const HAS_STEER = !!RT.STEER;
const { buildPetrolPath, createPetrolCore, PUMP_SPEC } = await import(U('../src/petrolTraffic.js'));
const agents = await import(U('../src/agents.js'));
const { conflict, stopCap, YC } = await import(U('../src/yieldCore.js'));
const { noVehicleAt, STEP_LIMIT } = await import(U('../src/noVehicle.js'));
const { MAP_COMPOUND_WALLS, createMapCompoundWall } = await import(U('../src/mapCompoundWalls.js'));
const { rectCorners } = await import(U('../src/kit/housesPlan.js'));
const { softCap, SOFT, collectObstacles, limitSpeed, keepOut } = await import(U('../src/playerVehicleGuard.js'));
const { VILLAGE_VEHICLES } = await import(U('../src/villageVehicles.js'));

const QUICK = process.argv.includes('--quick');
const SIM_T = QUICK ? 90 : 300, DT = 0.05, SEEDS = [1, 2, 3];
const STATIC_MARGIN = 0.1, DYN_GAP = 0.2;
const NAMES = Object.keys(KINDS);
const pad = (s, n) => String(s).padEnd(n);
const f2 = (x) => (Math.abs(x) > 1e8 ? '-' : x.toFixed(2));
const out = [];
const log = (...a) => { const s = a.join(' '); out.push(s); console.log(s); };

// ------------------------------------------------------------------------------------------------ geometry
const corners = (x, z, yaw, hl, hw) => { const fx = Math.sin(yaw), fz = Math.cos(yaw); return [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([a, b]) => [x + fx * hl * a - fz * hw * b, z + fz * hl * a + fx * hw * b]); };
const axesOf = (poly) => { const ax = []; for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length], ex = b[0] - a[0], ez = b[1] - a[1], l = Math.hypot(ex, ez) || 1; ax.push([-ez / l, ex / l]); } return ax; };
/** SAT separation of two convex polygons: > 0 gap, < 0 overlap depth (the smallest push that separates them). */
function polyGap(A, B) {
  let best = -1e9;
  for (const ax of [...axesOf(A), ...axesOf(B)]) {
    let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9;
    for (const p of A) { const d = p[0] * ax[0] + p[1] * ax[1]; if (d < a0) a0 = d; if (d > a1) a1 = d; }
    for (const p of B) { const d = p[0] * ax[0] + p[1] * ax[1]; if (d < b0) b0 = d; if (d > b1) b1 = d; }
    best = Math.max(best, Math.max(b0 - a1, a0 - b1));
  }
  return best;
}
function circleGap(poly, cx, cz, r) { // signed distance polygon to circle edge (negative = overlap)
  let inside = true, dmin = 1e9;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length], ex = b[0] - a[0], ez = b[1] - a[1], L2 = ex * ex + ez * ez || 1;
    const t = Math.max(0, Math.min(1, ((cx - a[0]) * ex + (cz - a[1]) * ez) / L2)), d = Math.hypot(cx - a[0] - ex * t, cz - a[1] - ez * t);
    if (d < dmin) dmin = d; if (ex * (cz - a[1]) - ez * (cx - a[0]) < 0) inside = false;
  }
  return (inside ? -dmin : dmin) - r;
}
function hull(pts) { // convex hull (monotone chain), counter-clockwise
  const p = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]); if (p.length < 3) return p;
  const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), lo = [], up = [];
  for (const q of p) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
  for (let i = p.length - 1; i >= 0; i--) { const q = p[i]; while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q); }
  lo.pop(); up.pop(); return lo.concat(up);
}
const bb = (pts) => ({ minX: Math.min(...pts.map((p) => p[0])), maxX: Math.max(...pts.map((p) => p[0])), minZ: Math.min(...pts.map((p) => p[1])), maxZ: Math.max(...pts.map((p) => p[1])) });
const wrapA = (a) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
/** grep helper: first line number of a regex in a src file (for the cause lines). */
const srcCache = new Map();
const at = (file, re) => { let L = srcCache.get(file); if (!L) { L = fs.readFileSync(ROOT + file, 'utf8').split('\n'); srcCache.set(file, L); } const i = L.findIndex((l) => re.test(l)); return i < 0 ? `${file}:?` : `${file}:${i + 1}`; };

// ------------------------------------------------------------------------------------------------ matrix bookkeeping
const COLS = ['person', 'seated', 'dog', 'cattle', 'small', 'monkey', 'vehicle', 'building', 'wall', 'tree', 'prop', 'zone'];
const COLNAME = { person: 'person', seated: 'seated person', dog: 'dog', cattle: 'cattle/buffalo', small: 'cat/goat/hen', monkey: 'monkey', vehicle: 'other vehicle', building: 'building', wall: 'wall', tree: 'tree', prop: 'prop/pole', zone: 'raised zone' };
const cells = new Map(); // `${row}|${col}` -> { n, worst, where, tests, notes: Set }
const cell = (row, col) => { const k = row + '|' + col; let c = cells.get(k); if (!c) { c = { n: 0, worst: 1e9, where: null, tests: 0, notes: new Set(), na: null, groups: new Map() }; cells.set(k, c); } return c; };
function rec(row, col, gap, thr, info) { // one test result; gap = separation (negative = overlap)
  const c = cell(row, col); c.tests++;
  if (gap < c.worst) { c.worst = gap; c.where = info; }
  if (gap < thr) { c.n++; if (info && info.speed > 0.05) c.moving = (c.moving || 0) + 1; if (info && info.gkey) { const g = c.groups.get(info.gkey) || { n: 0, worst: 1e9, info, moving: 0 }; g.n++; if (info.speed > 0.05) g.moving++; if (gap < g.worst) { g.worst = gap; g.info = info; } c.groups.set(info.gkey, g); } }
}
const notCovered = (row, col, why) => { const c = cell(row, col); if (!c.tests && !c.na) c.na = why; };
const cellText = (row, col) => {
  const c = cells.get(row + '|' + col), reg = c && c.reg ? c.reg.length : 0;
  if (!c || (!c.tests && !reg)) return 'NOT-COVERED';
  if (!c.n && !reg) return 'PASS';
  const w = c.worst < 0 ? `ovl ${(-c.worst).toFixed(2)}` : `gap ${c.worst.toFixed(2)}`, parts = [];
  if (c.n) parts.push(`${c.n}, ${w}`); if (reg) parts.push(`unreg x${reg}`);
  return `FAIL(${parts.join(', ')})`;
};

// ------------------------------------------------------------------------------------------------ obstacles (static)
const obstacles = []; // { cls, id, poly | circle:{x,z,r}, minX.. }
const addPoly = (cls, id, poly) => { const p = hull(poly); if (p.length >= 3) obstacles.push({ cls, id, poly: p, ...bb(p) }); };
const addCircle = (cls, id, x, z, r) => obstacles.push({ cls, id, circle: { x, z, r }, minX: x - r, maxX: x + r, minZ: z - r, maxZ: z + r });
const srcInfo = { houses: 0, shops: 0, walls: 0, trees: 0, props: 0, parked: 0 };
{
  const plan = JSON.parse(fs.readFileSync(U('../src/kit/housesPlanData.json')));
  for (const r of plan.rows) { const [i, x, z, ry, w, d] = r; addPoly('building', `house#${i}`, rectCorners(x, z, ry, w, d)); srcInfo.houses++; }
  const map = JSON.parse(fs.readFileSync(U('../src/layout/mapData.json')));
  const PROP = /^new_(pots|Hand pump|Washing line|Well|well|Old well|tubewell|milestone|Dung cakes|Resting spot|machan|boom|scarecrow|Haystack|straw|sign|gate|signal|notice|Water trough|Cycle stand|Newspaper stand|Mobile tower|Transformer|Washing platform|cattle|Buffalo|Bus shelter|Railway platform shelter)$/;
  const CART = /cart|Milk carts/i, SKIPS = /^(new_island|canal_new|new_ghat|new_culvert|new_Weekly market ground|new_peepal)$/;
  const TRUNK = { new_peepal: 0.4, new_mango: 0.38, new_guava: 0.3, new_tree: 0.3, new_rowtree: 0.25 }; // src/trees.js TRUNK_COLLIDER_R
  for (const o of map.objects) {
    if (o.kind === 'solids') {
      const ring = o.rings && o.rings[0]; if (!ring || ring.length < 3 || SKIPS.test(o.prefix)) continue;
      if (o.prefix === 'new_boom') { srcInfo.booms = (srcInfo.booms || 0) + 1; continue; } // crossing barrier arm: raised / lowered, state unknown, not tested (see NOTES)
      if (o.prefix === 'new_gate' && o.rect && o.rect.d > 5) { // the Welcome arch: footprint is the 0.7 x 10.8 span over the road, only its two end pillars are solid
        const r = o.rect, sx = Math.sin(r.ry), cz = Math.cos(r.ry); for (const sgn of [-1, 1]) { const px = r.cx + sx * sgn * (r.d / 2 - 0.4), pz = r.cz + cz * sgn * (r.d / 2 - 0.4); addPoly('prop', `${o.id} arch pillar ${sgn > 0 ? 'B' : 'A'} (assumed 0.8 x 0.8)`, corners(px, pz, r.ry, 0.4, 0.4)); srcInfo.props++; } continue;
      }
      if (CART.test(o.prefix)) { addPoly('parked', `${o.id} ${o.name}`, ring); srcInfo.parked++; }
      else if (PROP.test(o.prefix)) { addPoly('prop', `${o.id} ${o.name}`, ring); srcInfo.props++; }
      else { addPoly('building', `${o.id} ${o.name}`.slice(0, 48), ring); srcInfo.shops++; }
    } else if (o.kind === 'trees' && Number.isFinite(o.cx)) {
      const cluster = !(o.prefix in TRUNK), r = cluster ? Math.max(0.3, o.r * 0.5) : TRUNK[o.prefix];
      addCircle('tree', `${o.id} ${o.name}${cluster ? ' (cluster, tested at 0.5 x canopy r)' : ''}`.slice(0, 70), o.cx, o.cz, r); srcInfo.trees++;
    }
  }
  for (const t of JSON.parse(fs.readFileSync(U('../src/kit/landShadeTrees.json')))) { addCircle('tree', `shade ${t.kind} for ${t.for}`.slice(0, 70), t.x, t.z, 0.3); srcInfo.trees++; }
  const THREE = { Mesh: class { constructor() { this.userData = {}; } add() {} }, BufferGeometry: class {}, MeshBasicMaterial: class {} };
  for (const e of MAP_COMPOUND_WALLS) {
    let runs = []; createMapCompoundWall(e, (c, n, r) => { runs = r; return { add() {} }; }, THREE);
    runs.forEach((r, i) => { const dx = r.b.x - r.a.x, dz = r.b.z - r.a.z, L = Math.hypot(dx, dz); if (L < 0.01) return; const nx = -dz / L * 0.15, nz = dx / L * 0.15; addPoly('wall', `wall ${e.id || e.name || ''}#${i}`, [[r.a.x + nx, r.a.z + nz], [r.b.x + nx, r.b.z + nz], [r.b.x - nx, r.b.z - nz], [r.a.x - nx, r.a.z - nz]]); srcInfo.walls++; });
  }
  const PW = { tractor: 1.8, trailer: 1.8, auto_rickshaw: 1.4, tuk_tuk: 1.4, bicycle: 0.6, cycle_lowpoly: 0.6, flying_pigeon: 0.6, motorbike: 0.8, moped: 0.7 };
  for (const v of VILLAGE_VEHICLES) { const w = Object.entries(PW).find(([k]) => v.file.includes(k)); addPoly('parked', `parked ${v.file}@${v.x},${v.z}`, corners(v.x, v.z, v.yaw, v.length / 2, (w ? w[1] : 0.9) / 2)); srcInfo.parked++; }
}
const CELL = 10, grid = new Map();
for (const o of obstacles) for (let cx = Math.floor((o.minX - 2) / CELL); cx <= Math.floor((o.maxX + 2) / CELL); cx++) for (let cz = Math.floor((o.minZ - 2) / CELL); cz <= Math.floor((o.maxZ + 2) / CELL); cz++) { const k = cx + ',' + cz; (grid.get(k) || grid.set(k, []).get(k)).push(o); }
const candidates = (x, z, R) => { const seen = new Set(); for (let cx = Math.floor((x - R) / CELL); cx <= Math.floor((x + R) / CELL); cx++) for (let cz = Math.floor((z - R) / CELL); cz <= Math.floor((z + R) / CELL); cz++) for (const o of grid.get(cx + ',' + cz) || []) seen.add(o); return seen; };
const gapObs = (poly, o) => (o.circle ? circleGap(poly, o.circle.x, o.circle.z, o.circle.r) : polyGap(poly, o.poly));
const CLS_COL = { building: 'building', wall: 'wall', tree: 'tree', prop: 'prop', parked: 'vehicle' };

// ------------------------------------------------------------------------------------------------ lanes
const g = buildLaneGraph();
const lanes = [...g.roadLanes, ...g.connectors];
const stepLimitOf = (k) => (k === 'bicycle' ? STEP_LIMIT.cycle : k === 'old_tractor' ? STEP_LIMIT.tractor : STEP_LIMIT.motor);
log(`vehicle-intersection-audit  ${new Date().toISOString().slice(0, 10)}  sim ${SIM_T} s  seeds ${SEEDS.join(',')}  ${QUICK ? '(quick)' : ''}`);
log(`roamingTraffic.js: ${HAS_STEER ? 'STEER table present (nose-first steering revision)' : 'no STEER table in this revision (rig swing assumed +-0.2 rad)'}`);
log(`graph: ${g.roadLanes.length} road lanes, ${g.connectors.length} connectors, ${g.noMotor ? g.noMotor.length : 0} lanes gated off (graph.noMotor); obstacles: ${srcInfo.houses} houses, ${srcInfo.shops} shops/other buildings, ${srcInfo.walls} wall runs, ${srcInfo.trees} trees, ${srcInfo.props} props/poles, ${srcInfo.parked} parked vehicles/carts`);

// ================================================================================================ PART A: static sweep
const staticRows = []; const rigNarrow = { tot: 0, narrow: 0 };
function sweepPath(row, kind, K, S, samples, idOf, narrowInfo) {
  const hl = K.len / 2, hw = K.wid / 2, yawOffs = K.rig ? [0, S.psiMax, -S.psiMax] : [0];
  for (const sm of samples) {
    for (const dy of yawOffs) {
      const poly = corners(sm.x, sm.z, sm.yaw + dy, hl, hw);
      for (const o of candidates(sm.x, sm.z, hl + 2)) {
        if (sm.x < o.minX - hl - 1 || sm.x > o.maxX + hl + 1 || sm.z < o.minZ - hl - 1 || sm.z > o.maxZ + hl + 1) continue;
        const gp = gapObs(poly, o); if (gp >= STATIC_MARGIN + 0.5) continue;
        if (gp < STATIC_MARGIN && K.rig) { rigNarrow.tot++; if (sm.width < 4.4) rigNarrow.narrow++; }
        rec(row, CLS_COL[o.cls], gp, STATIC_MARGIN, { gkey: `${kind}|${o.cls}|${o.id}`, kind, cls: o.cls, id: o.id, path: idOf(sm), x: sm.x, z: sm.z, swing: dy !== 0, width: sm.width });
      }
      if (dy === 0) { // raised zones: body corners + edge midpoints
        const pts = [...poly, ...poly.map((p, i) => [(p[0] + poly[(i + 1) % 4][0]) / 2, (p[1] + poly[(i + 1) % 4][1]) / 2]), [sm.x, sm.z]];
        let hit = null; for (const p of pts) { const zn = noVehicleAt(p[0], p[1], stepLimitOf(kind)); if (zn) { hit = zn; break; } }
        rec(row, 'zone', hit ? -0.01 : 1, 0, { gkey: `${kind}|zone|${hit ? hit.id : ''}`, kind, cls: 'zone', id: hit ? hit.id : '', path: idOf(sm), x: sm.x, z: sm.z, width: sm.width });
      }
    }
  }
}
const laneSamples = lanes.map((L) => { const a = []; for (let s = 0; s <= L.len; s += 0.5) { const q = sampleLane(L, Math.min(s, L.len)); a.push({ x: q.x, z: q.z, yaw: q.yaw, width: L.width, lane: L.id, kindL: L.kind, roadId: L.roadId || (L.src && L.src.roadId) }); } return { L, a }; });
for (const kind of NAMES) {
  const K = KINDS[kind], S = STEER[kind];
  for (const { L, a } of laneSamples) sweepPath(kind, kind, K, S, a, (sm) => `lane ${sm.lane} (${sm.kindL}, road ${sm.roadId}, W ${sm.width})`);
}
// petrol loop route
const pump = buildPetrolPath(g);
if (pump) {
  const smp = []; for (let s = 0; s <= pump.len; s += 0.5) { const q = pump.at(s); smp.push({ x: q.x, z: q.z, yaw: pump.yawAt(s), width: 5 }); }
  for (const f of PUMP_SPEC.files) { const K = KINDS[f]; sweepPath('petrol loop', f, K, STEER[f], smp, (sm) => `petrol route (${f})`); }
}
// scripted overtaking tractor: left-of-travel line at hw * 0.42 of the highway, both directions (src/cyclistEvents2.js stepTractor); body 7.2 x 2.4, centre 1.6 m behind the rear axle
const TR = { hl: 3.6, hw: 1.2, centre: -1.6 };
for (const L of g.roadLanes.filter((l) => l.roadId === 'highway')) {
  const sm = []; for (let s = 0; s <= L.len; s += 0.5) { const q = sampleLane(L, s), W = L.width, shift = W / 2 * (0.5 - 0.42); // lane centre is W/4 left of the road centre; the tractor line is 0.42 * W/2 left
    const fx = Math.sin(q.yaw), fz = Math.cos(q.yaw), rx = -fz, rz = fx; // right of travel
    sm.push({ x: q.x + rx * shift + fx * TR.centre, z: q.z + rz * shift + fz * TR.centre, yaw: q.yaw, width: W, lane: L.id }); }
  sweepPath('scripted tractor', 'scripted tractor', { len: 7.2, wid: 2.4 }, STEER.old_tractor, sm, (s) => `highway lane ${s.lane}`);
}

for (const row of [...NAMES, 'petrol loop', 'scripted tractor']) for (const c of ['building', 'wall', 'tree', 'prop', 'zone', ...(row === 'petrol loop' || row === 'scripted tractor' ? [] : ['vehicle'])]) cell(row, c).tests ||= 1;
for (const row of ['petrol loop', 'scripted tractor']) { cell(row, 'vehicle').tests ||= 0; }
// ================================================================================================ PART B/C: dynamic
// ---- agent bodies (TRUE dimensions, not the registry circle) and the event scripts
const BODY = { // len along heading, wid, r = what the registry circle says (src/agents.js writers)
  person: { len: 0.5, wid: 0.32, r: 0.35, kind: 'person', col: 'person' }, seated: { len: 0.55, wid: 0.55, r: 0.3, kind: 'person', col: 'seated' },
  dog: { len: 0.75, wid: 0.3, r: 0.35, kind: 'animal', col: 'dog' }, cattle: { len: 2.2, wid: 0.8, r: 0.9, kind: 'animal', col: 'cattle' },
  cat: { len: 0.45, wid: 0.2, r: 0.15, kind: 'animal', col: 'small' }, goat: { len: 0.9, wid: 0.35, r: 0.22, kind: 'animal', col: 'small' }, hen: { len: 0.3, wid: 0.15, r: 0.12, kind: 'animal', col: 'small' },
  monkey: { len: 0.45, wid: 0.25, r: 0.2, kind: 'animal', col: 'monkey' }, cycle: { len: 1.8, wid: 0.6, r: 0.6, kind: 'player', col: 'vehicle' },
};
const EVENTS = ['person_cross', 'person_stepout_2m', 'person_seated', 'person_along_same', 'person_along_oncoming', 'dog_dart', 'cattle_cross', 'cattle_stand', 'cat_dash', 'goat_group', 'hen_flock', 'monkey_dart', 'player_cycle_oncoming', 'player_cycle_head_on'];
const POLITE = new Set(['person_cross', 'person_along_same', 'person_along_oncoming', 'cattle_cross', 'goat_group', 'hen_flock']);
const evCol = (e) => ({ person_cross: 'person', person_stepout_2m: 'person', person_seated: 'seated', person_along_same: 'person', person_along_oncoming: 'person', dog_dart: 'dog', cattle_cross: 'cattle', cattle_stand: 'cattle', cat_dash: 'small', goat_group: 'small', hen_flock: 'small', monkey_dart: 'monkey', player_cycle_oncoming: 'vehicle', player_cycle_head_on: 'vehicle' })[e];
/** Spawn the agents of event `ev` ahead of the subject. A(d) -> { x, z, tx, tz, W } lane frame d metres ahead of the subject centre. Left of travel = (tz, -tx). */
function spawnEvent(ev, A, hl, rnd, uid) {
  const out = [], mk = (type, x, z, vx, vz, o = {}) => ({ id: `${ev}:${uid}:${out.length}`, ev, type, ...BODY[type], x, z, vx, vz, hd: Math.atan2(vx, vz), static: !(vx || vz), end: o.end || null, linger: 4, t: 0, ...o });
  const cross = (type, dn, startOff, speed, jitter = 0) => { const q = A(hl + dn), W = q.W, lx = q.tz, lz = -q.tx, a = W / 4 + startOff, b = -(3 * W / 4 + 1.2), tx = lx * b + q.x, tz = lz * b + q.z, sx = q.x + lx * a, sz = q.z + lz * a, d = Math.hypot(tx - sx, tz - sz); return mk(type, sx, sz, (tx - sx) / d * speed, (tz - sz) / d * speed, { end: { x: tx, z: tz } }); };
  switch (ev) {
    case 'person_cross': out.push(cross('person', 10 + rnd() * 8, 1.2, 1.3)); break;
    case 'person_stepout_2m': out.push(cross('person', 2.0, 0.4, 1.6)); break;
    case 'person_seated': { const q = A(hl + 14 + rnd() * 6), u = (rnd() - 0.5) * 1.0; out.push(mk('seated', q.x + q.tz * u, q.z - q.tx * u, 0, 0, { linger: 20 })); break; }
    case 'person_along_same': { const q = A(hl + 7), u = (rnd() - 0.5) * 0.6; out.push(mk('person', q.x + q.tz * u, q.z - q.tx * u, q.tx * 1.2, q.tz * 1.2, { end: { x: q.x + q.tx * 60, z: q.z + q.tz * 60 } })); break; }
    case 'person_along_oncoming': { const q = A(hl + 30), u = (rnd() - 0.5) * 0.6; out.push(mk('person', q.x + q.tz * u, q.z - q.tx * u, -q.tx * 1.2, -q.tz * 1.2, { end: { x: q.x - q.tx * 40, z: q.z - q.tz * 40 } })); break; }
    case 'dog_dart': out.push(cross('dog', 3 + rnd() * 3, 0.6, 5.5)); break;
    case 'cattle_cross': out.push(cross('cattle', 12 + rnd() * 5, 1.8, 0.7)); break;
    case 'cattle_stand': { const q = A(hl + 20), u = (rnd() - 0.5) * 1.2; out.push(mk('cattle', q.x + q.tz * u, q.z - q.tx * u, 0, 0, { hd: rnd() * 6.28, linger: 20 })); break; }
    case 'cat_dash': out.push(cross('cat', 2.5 + rnd() * 2, 0.5, 4.0)); break;
    case 'goat_group': for (let i = 0; i < 3; i++) { const g1 = cross('goat', 11 + i * 1.1 + rnd(), 1.2, 1.0); out.push(g1); } break;
    case 'hen_flock': { const q = A(hl + 15); for (let i = 0; i < 3; i++) { const u = (rnd() - 0.5) * 1.6, ang = rnd() * 6.28; out.push(mk('hen', q.x + q.tz * u + q.tx * i * 0.4, q.z - q.tx * u + q.tz * i * 0.4, Math.sin(ang) * 0.4, Math.cos(ang) * 0.4, { end: null, wander: true, linger: 12 })); } break; }
    case 'monkey_dart': out.push(cross('monkey', 3 + rnd() * 3, 0.5, 3.5)); break;
    case 'player_cycle_oncoming': { const q = A(hl + 40), W = q.W, u = -W / 2; out.push(mk('cycle', q.x + q.tz * u, q.z - q.tx * u, -q.tx * 6.9, -q.tz * 6.9, { end: { x: q.x - q.tx * 80, z: q.z - q.tz * 80 + 0 }, linger: 1 })); break; }
    case 'player_cycle_head_on': { const q = A(hl + 40); out.push(mk('cycle', q.x, q.z, -q.tx * 6.9, -q.tz * 6.9, { end: { x: q.x - q.tx * 80, z: q.z - q.tz * 80 }, linger: 1, id: 'player', sideBrake: true })); break; }
  }
  return out;
}
function stepAgent(a, dt, rnd) { // returns false when finished
  a.t += dt;
  if (a.wander) { if (rnd() < dt * 0.8) { const ang = rnd() * 6.28, s = 0.2 + rnd() * 0.5; a.vx = Math.sin(ang) * s; a.vz = Math.cos(ang) * s; a.hd = ang; } a.x += a.vx * dt; a.z += a.vz * dt; a.static = a.t % 3 < 0.7; if (a.static) { /* pecking: still */ } if (a.t > a.linger + 10) return false; return true; }
  if (a.end && (a.vx || a.vz)) { const dx = a.end.x - a.x, dz = a.end.z - a.z, d = Math.hypot(dx, dz), sp = Math.hypot(a.vx, a.vz); if (d < sp * dt) { a.x = a.end.x; a.z = a.end.z; a.vx = a.vz = 0; a.static = true; a.t0 = a.t; } else { a.x += a.vx * dt; a.z += a.vz * dt; } }
  else if (!a.end && (a.vx || a.vz)) { a.x += a.vx * dt; a.z += a.vz * dt; }
  if (!a.vx && !a.vz) { a.static = true; if (a.t0 === undefined) a.t0 = a.t; if (a.t - a.t0 > a.linger) return false; }
  return a.t < 80;
}
const agentPoly = (a) => corners(a.x, a.z, a.hd || 0, a.len / 2, a.wid / 2);
const bodyPoly = (v) => corners(v.x, v.z, v.yaw, v.hl, v.hw);
const detail = new Map(); // `${row}|${ev}` -> { min, n, events: Set, moving: n }
function noteDyn(row, ev, gap, a, v, extra) {
  const k = row + '|' + ev; let d = detail.get(k); if (!d) { d = { min: 1e9, ep: new Set(), epOverlap: new Set(), tot: new Set(), movingViol: 0, frames: 0 }; detail.set(k, d); }
  d.tot.add(a.id); d.frames++;
  if (gap < d.min) d.min = gap;
  if (gap < DYN_GAP) { d.ep.add(a.id); if (v.speed > 0.05) d.movingViol++; }
  if (gap < 0) d.epOverlap.add(a.id);
  rec(row, evCol(ev), gap, DYN_GAP, { gkey: `${row}|${ev}`, kind: row, ev, id: a.id, x: a.x, z: a.z, speed: v.speed, ...extra });
}

/** One long run of one subject with events; core = roaming core (subject = a core vehicle) or pump core (subject = a pump vehicle). */
function runEvents(row, kind, seed, mode) {
  agents.clear();
  let sd = seed * 7919 + NAMES.indexOf(kind) * 131 + (mode === 'pump' ? 99991 : 0) + 5; const rnd = () => { sd = (sd * 1664525 + 1013904223) >>> 0; return sd / 4294967296; };
  const K = KINDS[kind], core = createTrafficCore(g, rnd, agents.markYield);
  let sub, pcore = null, ahead;
  const widths = new Set();
  if (mode === 'pump') {
    if (!pump) return;
    pcore = createPetrolCore(pump, rnd);
    sub = pcore.tryAdd({ len: K.len, wid: K.wid, cruise: (K.speed[0] + K.speed[1]) / 2 }, 4 + seed * 3); if (!sub) return;
    ahead = (d) => { const s = Math.min(pump.len, sub.s + d), p = pump.at(s), y = pump.yawAt(s); return { x: p.x, z: p.z, tx: Math.sin(y), tz: Math.cos(y), W: 5 }; };
  } else {
    const cands = g.roadLanes.filter((l) => l.len > 90 && l.width >= (K.rig ? 4.4 : 3.5)); const lane = cands[(seed * 7 + NAMES.indexOf(kind) * 3) % cands.length];
    sub = core.tryAdd({ kind, len: K.len, wid: K.wid, cruise: (K.speed[0] + K.speed[1]) / 2 + (seed - 2) * 0.3 }, lane, 8); if (!sub) return;
    ahead = (d) => { let s = sub.s + d, i = 0; while (i < sub.plan.length - 1 && s > sub.plan[i].len) { s -= sub.plan[i].len; i++; } const L = sub.plan[i], q = sampleLane(L, Math.max(0, Math.min(s, L.len))); return { x: q.x, z: q.z, tx: q.tx, tz: q.tz, W: L.width || 6 }; };
  }
  let live = [], nextEv = 3, evIdx = 0, uid = 0; const order = EVENTS.slice().sort(() => rnd() - 0.5);
  for (let k = 0; k * DT < SIM_T; k++) {
    const t = k * DT;
    if (t >= nextEv) { nextEv = t + 4 + rnd() * 4; const ev = order[evIdx++ % order.length]; for (const a of spawnEvent(ev, ahead, sub.hl, rnd, uid++)) live.push(a); }
    agents.tick();
    const sp0 = bodyPoly(sub);
    live = live.filter((a) => { if (POLITE.has(a.ev) && sub.speed < 0.3 && polyGap(sp0, agentPoly(a)) < 0.6) { a.held = true; return true; } a.held = false; const ok = stepAgent(a, DT, rnd); return ok && Math.hypot(a.x - sub.x, a.z - sub.z) < 120; }); // scripted walkers keep 0.6 m from a STOPPED vehicle (as crowd.js does); sudden events never do
    for (const a of live) agents.put(a.id, a.kind, a.x, a.z, a.r, a.held ? 0 : a.vx, a.held ? 0 : a.vz, !!a.static || a.held);
    const near = agents.near(sub.x, sub.z, 400).map((e) => ({ ...e }));
    if (pcore) pcore.step(DT, near, agents.markYield); else core.step(DT, null, near);
    if (mode !== 'pump') widths.add(core.vehicles.includes(sub) ? (sub.lane.width || 0) : 0);
    const poly = bodyPoly(sub);
    for (const a of live) { const dx = a.x - sub.x, dz = a.z - sub.z; if (dx * dx + dz * dz > 100) continue; noteDyn(row, a.ev, polyGap(poly, agentPoly(a)), a, sub, { mode, seed, lane: sub.lane ? sub.lane.id : 'petrol', roadId: sub.lane ? sub.lane.roadId : 'petrol', x: a.x, z: a.z, vkind: kind }); }
    if (pcore && sub.done) { pcore.remove(sub); sub = pcore.tryAdd({ len: K.len, wid: K.wid, cruise: (K.speed[0] + K.speed[1]) / 2 }, 3); if (!sub) break; }
  }
  if (mode !== 'pump' && K.rig) { const w = [...widths].filter((x) => x > 0); if (w.length) rigMinW = Math.min(rigMinW, ...w); }
}
let rigMinW = 99;
log('\n== PART B: dynamic events (true body boxes, thresholds: overlap < 0, gap < 0.2 m)');
for (const kind of NAMES) for (const seed of SEEDS) runEvents(kind, kind, seed, 'roam');
if (pump) for (const f of PUMP_SPEC.files) for (const seed of SEEDS) runEvents('petrol loop', f, seed, 'pump');

// ---- C1: crowded mixed population: roaming core + petrol loop wired exactly like roamingTraffic.update
function runPopulation(seed) {
  agents.clear(); let sd = seed * 104729 + 17; const rnd = () => { sd = (sd * 1664525 + 1013904223) >>> 0; return sd / 4294967296; };
  const core = createTrafficCore(g, rnd, agents.markYield), pc = pump ? createPetrolCore(pump, rnd) : null;
  const ctr = { x: 590, z: 0 }, near = g.roadLanes.filter((l) => l.len > 25 && l.width >= 3.5 && l.kind === 'road' && (() => { const q = sampleLane(l, l.len / 2); return Math.hypot(q.x - ctr.x, q.z - ctr.z) < 200; })());
  const pick = () => near[Math.floor(rnd() * near.length)];
  const add = (k) => { for (let i = 0; i < 30; i++) { const L = pick(); if (!L || (KINDS[k].rig && L.width < 4.4)) continue; const v = core.tryAdd({ kind: k, len: KINDS[k].len, wid: KINDS[k].wid, cruise: KINDS[k].speed[0] + rnd() * (KINDS[k].speed[1] - KINDS[k].speed[0]) }, L, 3 + rnd() * (L.len - 6)); if (v) { v.kindName = k; return v; } } return null; };
  for (const k of NAMES) for (let i = 0; i < 3; i++) add(k);
  const hwy = pump ? nearestLane(g, pump.at(pump.stopS - 30).x, pump.at(pump.stopS - 30).z, { yaw: -Math.PI / 2, kind: 'road', r: 12 }) : null;
  let nextHw = 2;
  for (let k = 0; k * DT < SIM_T; k++) {
    const t = k * DT;
    if (hwy && t >= nextHw) { nextHw = t + 12; if (core.vehicles.filter((v) => v.lane === hwy.lane).length < 3) { const kn = NAMES[Math.floor(rnd() * 5)], v = core.tryAdd({ kind: kn, len: KINDS[kn].len, wid: KINDS[kn].wid, cruise: KINDS[kn].speed[1] }, hwy.lane, Math.max(8, hwy.s - 60 - rnd() * 40)); if (v) v.kindName = kn; } }
    if (pc && pc.vehicles.length < 2 && t >= (pc.next || 1)) { pc.next = t + 6; const f = PUMP_SPEC.files[Math.floor(rnd() * PUMP_SPEC.files.length)], v = pc.tryAdd({ len: KINDS[f].len, wid: KINDS[f].wid, cruise: (KINDS[f].speed[0] + KINDS[f].speed[1]) / 2 }, 3 + rnd() * 20); if (v) v.kindName = f; }
    agents.tick();
    const pumpObs = pc ? pc.vehicles.map((o) => ({ id: `pump${o.id}`, kind: 'vehicle', x: o.x, z: o.z, r: 1.0 })) : [];
    core.step(DT, null, pumpObs);
    if (pc && pc.vehicles.length) { pc.step(DT, core.vehicles.map((o) => ({ x: o.x, z: o.z, hl: o.hl, hw: o.hw })), agents.markYield); for (const v of pc.vehicles.slice()) if (v.done) pc.remove(v); }
    const all = [...core.vehicles.map((v) => ({ v, row: v.kindName || v.spec.kind, pump: false })), ...(pc ? pc.vehicles.map((v) => ({ v, row: 'petrol loop', pump: true })) : [])];
    for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
      const A = all[i], B = all[j], dx = A.v.x - B.v.x, dz = A.v.z - B.v.z; if (dx * dx + dz * dz > 64) continue;
      const gp = polyGap(bodyPoly(A.v), bodyPoly(B.v)), info = { gkey: `${A.row}~${B.row}`, kind: `${A.row} vs ${B.row}`, id: `${A.row}~${B.row}`, x: A.v.x, z: A.v.z, seed, lane: `${A.v.lane ? A.v.lane.id : 'petrol'}/${B.v.lane ? B.v.lane.id : 'petrol'}`, speed: Math.max(A.v.speed, B.v.speed) };
      rec(A.row, 'vehicle', gp, DYN_GAP, info); rec(B.row, 'vehicle', gp, DYN_GAP, info);
      const pk = [A.row, B.row].sort().join(' vs '); const d = popPairs.get(pk) || { min: 1e9, n: 0 }; d.min = Math.min(d.min, gp); if (gp < DYN_GAP) d.n++; popPairs.set(pk, d);
    }
  }
}
const popPairs = new Map();
log('running C1 vehicle-vs-vehicle population...');
for (const seed of SEEDS) runPopulation(seed);

// ---- C2: scripted tractor (mirrors src/cyclistEvents2.js brakeForAgents; the live code needs three + canvas and cannot load in node)
function runScriptedTractor(seed) {
  agents.clear(); let sd = seed * 7001 + 3; const rnd = () => { sd = (sd * 1664525 + 1013904223) >>> 0; return sd / 4294967296; };
  const lanes = g.roadLanes.filter((l) => l.roadId === 'highway' && l.len > 300), lane = lanes[seed % lanes.length]; if (!lane) return;
  const core = createTrafficCore(g, rnd, agents.markYield);
  for (let i = 0; i < 4; i++) { const kn = NAMES[Math.floor(rnd() * 5)], v = core.tryAdd({ kind: kn, len: KINDS[kn].len, wid: KINDS[kn].wid, cruise: KINDS[kn].speed[0] + rnd() * 1.5 }, lane, 70 + i * 55); if (v) v.kindName = kn; }
  const ST = { s: 6, cur: 11 + (seed - 1) * 2, cruise: 11 + (seed - 1) * 2, clearT: 0 }, row = 'scripted tractor';
  const shift = lane.width / 2 * (0.5 - 0.42);
  const bodyAt = (s) => { const q = sampleLane(lane, Math.min(s, lane.len)), fx = Math.sin(q.yaw), fz = Math.cos(q.yaw), x = q.x - fz * shift + fx * TR.centre, z = q.z + fx * shift + fz * TR.centre; return { x, z, yaw: q.yaw, hl: TR.hl, hw: TR.hw, speed: ST.cur }; };
  const aheadT = (d) => { const q = sampleLane(lane, Math.min(lane.len, ST.s + d)); return { x: q.x, z: q.z, tx: q.tx, tz: q.tz, W: lane.width }; };
  let live = [], nextEv = 2, evIdx = 0, uid = 0; const order = EVENTS.slice().sort(() => rnd() - 0.5), buf = [];
  for (let k = 0; k * DT < Math.min(SIM_T, 60) && ST.s < lane.len - 20; k++) {
    const t = k * DT;
    if (t >= nextEv) { nextEv = t + 3 + rnd() * 3; const ev = order[evIdx++ % order.length]; if (!/player/.test(ev)) for (const a of spawnEvent(ev, aheadT, 4, rnd, uid++)) live.push(a); }
    agents.tick(); live = live.filter((a) => stepAgent(a, DT, rnd)); for (const a of live) agents.put(a.id, a.kind, a.x, a.z, a.r, a.vx, a.vz, !!a.static);
    const body = bodyAt(ST.s);
    { // mirror of brakeForAgents (cyclistEvents2.js, 6 Dec version: people / animals / pets from the registry + roaming vehicles as chains of circles along their true body + crawl past a static one + stall counter)
      const v = ST.cur, look = v * 2 + 4; agents.near(body.x, body.z, look + TR.hl + 3, buf); let free = Infinity, crawl = false;
      for (const o of buf) { if (o.kind !== 'person' && o.kind !== 'animal' && o.kind !== 'pet') continue; const c = conflict(body, o); if (c && c.free !== undefined && c.free < free) free = c.free; else if (c && c.crawl) crawl = true; }
      for (const w of core.vehicles) { const dx = w.x - body.x, dz = w.z - body.z, rr = look + 6 + w.hl; if (dx * dx + dz * dz > rr * rr) continue; const fx = Math.sin(w.yaw), fz = Math.cos(w.yaw), r = w.hw + 0.15, n = Math.max(1, Math.ceil((w.hl - w.hw) * 2 / (w.hw * 1.2))) + 1;
        for (let i = 0; i < n; i++) { const k = n > 1 ? -(w.hl - w.hw) + (2 * (w.hl - w.hw) * i) / (n - 1) : 0; const c = conflict(body, { x: w.x + fx * k, z: w.z + fz * k, r, vx: fx * w.speed, vz: fz * w.speed, static: false }); if (c && c.free !== undefined && c.free < free) free = c.free; } }
      if (free === Infinity) { ST.stall = 0; if (crawl) { ST.clearT = 0; if (ST.cur > YC.CREEP) ST.cur = Math.max(YC.CREEP, ST.cur - YC.MAXDEC * DT); } else { ST.clearT += DT; if (ST.clearT >= 1 && ST.cur < ST.cruise) ST.cur = Math.min(ST.cruise, ST.cur + 2 * DT); } }
      else { ST.clearT = 0; ST.stall = ST.cur < 0.3 ? (ST.stall || 0) + DT : 0; if (!(stopCap(free) >= v)) { const need = (v * v) / (2 * Math.max(0.05, free - YC.STOP_GAP)), rate = need <= YC.DECEL ? YC.DECEL : Math.min(YC.MAXDEC, need); ST.cur = Math.max(0, v - rate * DT); } }
      if ((ST.stall || 0) > 9) { ST.dropped = true; break; } // TR_STALL_MAX: the live event drops itself
    }
    ST.minV = Math.min(ST.minV ?? 1e9, ST.cur); ST.t = (ST.t || 0) + DT; if (ST.cur < 0.3) ST.stopT = (ST.stopT || 0) + DT;
    ST.s += ST.cur * DT; // register the 5 circles as the live code does, then the roaming core steps (it sees them through agents.near, as roamingTraffic.update passes them)
    { const q = bodyAt(ST.s), fx = Math.sin(q.yaw), fz = Math.cos(q.yaw); [-2.7, -1.35, 0, 1.35, 2.7].forEach((o, i) => agents.put('tractor:' + i, 'vehicle', q.x + fx * o, q.z + fz * o, 1.5, fx * ST.cur, fz * ST.cur, false)); }
    { const obsReg = []; agents.near(core.vehicles[0] ? core.vehicles[0].x : 0, core.vehicles[0] ? core.vehicles[0].z : 0, 1e5, obsReg); core.step(DT, null, obsReg.filter((o) => o.kind === 'vehicle' || o.kind === 'person' || o.kind === 'animal' || o.kind === 'pet')); }
    const b2 = bodyAt(ST.s), poly = bodyPoly(b2);
    for (const a of live) { const dx = a.x - b2.x, dz = a.z - b2.z; if (dx * dx + dz * dz > 225) continue; noteDyn(row, a.ev, polyGap(poly, agentPoly(a)), a, { speed: ST.cur }, { mode: 'scripted', seed, lane: lane.id, roadId: 'highway', vkind: row }); }
    for (const v of core.vehicles) { const dx = v.x - b2.x, dz = v.z - b2.z; if (dx * dx + dz * dz > 225) continue; const gp = polyGap(poly, bodyPoly(v)); rec(row, 'vehicle', gp, DYN_GAP, { gkey: `tractor~${v.kindName}`, kind: `scripted tractor vs ${v.kindName}`, id: `tractor~${v.kindName}`, x: v.x, z: v.z, seed, lane: lane.id, speed: ST.cur }); const pk = `scripted tractor vs ${v.kindName}`, d = popPairs.get(pk) || { min: 1e9, n: 0 }; d.min = Math.min(d.min, gp); if (gp < DYN_GAP) d.n++; popPairs.set(pk, d); }
  }
  log(`  scripted tractor seed ${seed}: sim ${(ST.t || 0).toFixed(0)} s, slowest ${ST.minV.toFixed(1)} m/s, stopped ${(ST.stopT || 0).toFixed(1)} s, ${ST.dropped ? 'DROPPED by the stall rule' : 'ran its stretch'}`);
}
for (const seed of SEEDS) runScriptedTractor(seed);

// ---- C3: the player's own vehicles, HARD contact rule (6 Dec: src/playerVehicleGuard.js limitSpeed + keepOut are the real functions main.js stepCycle /
// the mounted-vehicle block call; the loop below mirrors their order: pedal ramp, limitSpeed, move, keepOut). Bodies: cycle, tractor / cart (the tractor
// body; the cart assembly and trolley are covered by tools/player-vehicle-hard-check.mjs). Agents gap = TRUE agent box vs the vehicle box (not the circle).
function runPlayerCycle(seed, sprint) {
  agents.clear(); let sd = seed * 31 + 1; const rnd = () => { sd = (sd * 1664525 + 1013904223) >>> 0; return sd / 4294967296; };
  for (const [row, HL, HW, top, accel] of [['player cycle', 0.9, 0.3, sprint ? 32 / 3.6 : 25 / 3.6, 2.2], ['player tractor/cart', 1.75, 0.95, sprint ? 3.2 : 2.0, 1.1]]) {
  for (const ev of ['person_seated', 'hen_flock', 'dog_dart', 'cat_dash', 'person_cross', 'goat_group', 'monkey_dart', 'person_stepout_2m', 'cattle_cross', 'cattle_stand', 'veh_oncoming']) {
    agents.clear(); let x = 0, z = 0, sp = 0, prev = 0, live = [], veh = null;
    const A = (d) => ({ x: 0, z: d, tx: 0, tz: 1, W: 6 });
    if (ev === 'veh_oncoming') veh = { x: 0.3, z: 45, yaw: Math.PI, hl: 1.4, hw: 0.7, vz: -6.9 }; // a non-yielding auto driving at the player: the worst case
    else live = spawnEvent(ev, A, HL, rnd, 0).map((a) => { if (a.type === 'seated' || a.type === 'cattle' || a.type === 'hen') { a.x = (rnd() - 0.5) * 0.4; a.z = 40; } return a; });
    for (let k = 0; k * DT < 14; k++) {
      agents.tick(); live = live.filter((a) => stepAgent(a, DT, rnd)); for (const a of live) agents.put(a.id, a.kind, a.x, a.z, a.r, a.vx, a.vz, !!a.static);
      if (veh) veh.z += veh.vz * DT;
      sp = Math.min(top, sp + accel * DT); // pedal held
      const obst = collectObstacles(x, z, 14, veh ? [{ cv: veh }] : null, []);
      sp = limitSpeed(sp, DT, x, z, 0, HL, HW, obst, prev); prev = sp;
      const pos = { x, z: z + sp * DT }; keepOut(pos, 0, HW, HL, obst, null, x, z); x = pos.x; z = pos.z;
      const poly = corners(x, z, 0, HL, HW);
      for (const a of live) { if (Math.hypot(a.x - x, a.z - z) > 8) continue; noteDyn(row, a.ev, polyGap(poly, agentPoly(a)), a, { speed: sp }, { mode: 'hard', seed, vkind: row }); }
      if (veh && Math.hypot(veh.x - x, veh.z - z) < 10) rec(row, 'vehicle', polyGap(poly, bodyPoly({ x: veh.x, z: veh.z, yaw: veh.yaw, hl: veh.hl, hw: veh.hw })), DYN_GAP, { gkey: `${row}|veh_oncoming`, kind: row, ev: 'veh_oncoming', id: 'veh', x, z, speed: sp, seed });
    }
  }
  }
}
for (const seed of SEEDS) { runPlayerCycle(seed, false); runPlayerCycle(seed, true); }

// ================================================================================================ PART D: registry coverage (grep)
// [name, file, regex for the movement code, registers?, columns, road exposure: 'road' (proved by its own comments / code) | 'unverified' | 'none']
const REG = [
  ['crowd.js people (walkers, seated, pairs)', 'src/crowd.js', /agents\.put\(/, true, ['person', 'seated'], 'road'],
  ['animals.js cattle + buffalo herds', 'src/animals.js', /reportAnimal\(inst, 'animal', inst\.buf/, true, ['cattle'], 'road'],
  ['animals.js dog pack', 'src/animals.js', /reportAnimal\(inst, 'animal', 0\.35/, true, ['dog'], 'road'],
  ['animalsExtra.js pond buffalo + tank monkeys', 'src/animalsExtra.js', /reportAnimal\(/, true, ['cattle', 'monkey'], 'none'],
  ['playerPet.js pet dog', 'src/playerPet.js', /agents\.put\('pet'/, true, ['dog'], 'road'],
  ['cyclistEvents.js chasing dog', 'src/cyclistEvents.js', /agents\.put\('dog:chase'/, true, ['dog'], 'road'],
  ['roadEvents.js cow / buffalo / calf / lying cattle, 2 dogs, 9 goats + goatherd, crossing cross_road (its own header says so)', 'src/roadEvents.js', /function stepHerd/, /reportBody\(g, .*'animal'[\s\S]*reportBody\(h, 're:goatherd'[\s\S]*reportBody\(a, .*'re:bov:[\s\S]*reportBody\(a, .*'re:dog:/, ['cattle', 'dog', 'small', 'person'], 'road'],
  ['cyclistEvents2.js running kid (darts in beside the riding player; nearRoad() gate)', 'src/cyclistEvents2.js', /function stepKid/, /agents\.put\('kid:run', 'person'/, ['person'], 'road'],
  ['ambient.js hens, crows, cattle points, kids, walkers (Points, homesteads + chowk)', 'src/ambient.js', /ambient_hens/, false, ['small', 'cattle', 'person'], 'unverified'],
  ['natureModels.js placed goats, horse, buffalo, chickens (static GLB in yards / grazing)', 'src/natureModels.js', /A2 = \{ goat/, false, ['small', 'cattle'], 'unverified'],
  ['npc.js companions / village NPCs', 'src/npc.js', /position\./, false, ['person'], 'unverified'],
  ['lifeScenes2.js / lifeScenes.js / mainRoadLife.js / gullyLife.js scenes', 'src/lifeScenes2.js', /position\./, false, ['person'], 'unverified'],
  ['roofMonkeys.js (on rooftop tanks)', 'src/roofMonkeys.js', /createRoofMonkeys/, false, ['monkey'], 'none'],
  ['cats: none drawn in the village (only the compareHeroes.js gallery has a cat)', 'src/compareHeroes.js', /id: 'cat'/, false, ['small'], 'none'],
];
const regRows = REG.map(([name, file, re, ok, cols, exp]) => { const txt = fs.readFileSync(ROOT + file, 'utf8'), noWrite = !/agents\.|reportAnimal|crowd\.register|crowd\.step|crowd\.update/.test(txt); return { name, loc: at(file, re), registered: (ok instanceof RegExp ? ok.test(txt) : ok) && !noWrite, cols, exp }; }); // ok: true | false | a regex that must match the file (6 Dec: the writer call itself, not just the import)
log('\n== PART D: does every figure that can stand or move in the world write to src/agents.js (the only thing traffic looks at)? (grep based)');
for (const r of regRows) log(`  ${r.registered ? 'REGISTERED     ' : 'NOT-IN-REGISTRY'}  road exposure: ${pad(r.exp, 10)} ${pad(r.name, 112)} ${r.loc}   [${r.cols.join(', ')}]`);
const unregAll = regRows.filter((r) => !r.registered && r.exp !== 'none');
for (const row of NAMES) for (const col of COLS) { const list = unregAll.filter((r) => r.cols.includes(col) && r.exp === 'road'), unv = unregAll.filter((r) => r.cols.includes(col) && r.exp === 'unverified'); const c = cell(row, col); if (list.length) c.reg = list; if (unv.length) c.regUnv = unv; }
for (const row of ['petrol loop', 'scripted tractor']) for (const col of COLS) { const list = unregAll.filter((r) => r.cols.includes(col) && r.exp === 'road'); if (list.length) cell(row, col).reg = list; }

// ================================================================================================ not-covered reasons
const BROWSER = 'needs the live scene (colliders are rasterised from meshes at runtime: src/autoColliders.js, src/collision.js STATIC_COLLIDERS); node cannot build them';
const MOVERS = [...NAMES, 'petrol loop', 'scripted tractor', 'player cycle', 'player tractor/cart'];
for (const col of COLS) { notCovered('player cycle', col, BROWSER); notCovered('player tractor/cart', col, `tractor body only at 2 and 3.2 m/s (cart assembly, bike, trolley: tools/player-vehicle-hard-check.mjs); static colliders need the live scene`); }
for (const col of ['building', 'wall', 'tree', 'prop', 'zone']) { notCovered('scripted tractor', col, 'static line swept (highway lane); see PART A'); }
for (const r of NAMES) for (const col of ['seated']) notCovered(r, col, 'no event generated');
notCovered('petrol loop', 'monkey', 'not generated (monkeys only on roofs / water tank)');
const NOTES = [
  'Not simulated in node: player-driven vehicles beyond the cycle soft-cap rule (main.js stepCycle, mounted tractor / cart / bicycle presets in src/vehicles.js use runtime colliders), parked scooters / jeep / ice-cream carts / bus / train (placed at runtime, their spots live in three-dependent modules; only the 43 VILLAGE_VEHICLES + map carts are footprints here), model-internal colliders of the 40+ place GLBs (interior walls, counters), zone-streamed props, ambient Points figures (hens, kids) and roofMonkeys.',
  `Scripted overtaking tractor: src/cyclistEvents2.js cannot be imported in node (it imports docs json + canvas code); its steering line is re-derived from stepTractor (offset 0.42 x half width, body 7.2 x 2.4) and brakeForAgents is MIRRORED, not the live function.`,
  'Player cycle top speed 6.94 m/s (25 km/h) and sprint 8.9 m/s are the main.js constants; its pedal acceleration is assumed 2 m/s2 (not mirrored).',
  'Lateral excursions of a pass (STEER.psiMax sway) are exercised only in PART B, not in the static sweep, which tests lane centrelines (rig: yaw +-psiMax).',
];

// ================================================================================================ report
log('\n== PART A: static sweep (every lane x every kind, 0.5 m samples, margin 0.1 m)');
for (const kind of [...NAMES, 'petrol loop', 'scripted tractor']) {
  const parts = ['building', 'wall', 'tree', 'prop', 'vehicle', 'zone'].map((c) => { const x = cells.get(kind + '|' + c); return x ? `${c} ${x.n}${x.n ? ` (worst ${x.worst.toFixed(2)})` : ''}` : `${c} -`; });
  log(`  ${pad(kind, 17)} ${parts.join('  |  ')}`);
}
log('\n  Top static findings (worst first; kind | obstacle class | obstacle id | lane | gap at x,z):');
const allGroups = [];
for (const [k, c] of cells) for (const [gk, gr] of c.groups) if (gr.info && !gr.info.ev && !gr.info.mode && !/~/.test(gk)) allGroups.push({ row: k.split('|')[0], ...gr });
allGroups.sort((a, b) => a.worst - b.worst);
for (const gr of allGroups.slice(0, 40)) log(`    ${pad(gr.info.kind, 15)} ${pad(gr.info.cls, 9)} ${pad(gr.info.id, 52)} ${pad(gr.info.path, 44)} gap ${gr.worst.toFixed(2)} at ${gr.info.x.toFixed(1)},${gr.info.z.toFixed(1)}  x${gr.n}${gr.info.swing ? ' (rig swing)' : ''}`);
log(`  ... ${allGroups.length} (kind, obstacle) groups in total`);

log('\n  Rig reachability: smallest lane width the tractor rig actually drove on in PART B: ' + (rigMinW === 99 ? 'n/a' : rigMinW.toFixed(1) + ' m') + ' (spawn needs >= 4.4 m, route choice has no width filter: ' + at('src/roamingTraffic.js', /function pickConn/) + ')');

log('\n  Dynamic event table: min gap (m) between true body boxes, and violating event instances / total instances (gap < 0.2). * = a vehicle was moving at the time');
const evRows = [...NAMES, 'petrol loop', 'scripted tractor', 'player cycle', 'player tractor/cart'];
log('  ' + pad('event', 24) + evRows.map((r) => pad(r.slice(0, 14), 16)).join(''));
for (const ev of EVENTS) {
  const line = evRows.map((r) => { const d = detail.get(r + '|' + ev); return pad(d ? `${f2(d.min)} ${d.ep.size}/${d.tot.size}${d.movingViol ? '*' : ''}` : '-', 16); }).join('');
  log('  ' + pad(ev, 24) + line);
}
log('\n  Vehicle vs vehicle (C1/C2) min gap by pair:');
for (const [k, d] of [...popPairs].sort((a, b) => a[1].min - b[1].min)) log(`    ${pad(k, 44)} min gap ${f2(d.min)} m   frames < 0.2: ${d.n}`);

log('\n== NOTES (what is not covered, honest limits)');
for (const n of NOTES) log('  - ' + n);

log('\n== MATRIX (PASS | FAIL(violations, worst) | NOT-COVERED)');
const W0 = 18, W1 = 24;
log(pad('', W0) + COLS.map((c) => pad(COLNAME[c], W1)).join(''));
let anyFail = false; const notCoveredReasons = new Map();
for (const row of MOVERS) {
  const line = COLS.map((c) => { const t = cellText(row, c); if (t.startsWith('FAIL')) anyFail = true; if (t === 'NOT-COVERED') { const cc = cells.get(row + '|' + c); if (cc && cc.na) notCoveredReasons.set(`${row} / ${COLNAME[c]}`, cc.na); } return pad(t, W1); }).join('');
  log(pad(row, W0) + line);
}
log('\nNOT-COVERED reasons:');
const byReason = new Map(); for (const [k, v] of notCoveredReasons) (byReason.get(v) || byReason.set(v, []).get(v)).push(k);
for (const [why, ks] of byReason) log(`  - ${ks.length > 6 ? ks.slice(0, 6).join('; ') + `; +${ks.length - 6} more` : ks.join('; ')}: ${why}`);

// ---- findings with likely causes
const F = [];
const L_ = { skip: at('src/yieldCore.js', /if \(t > 0 && free < stopD/), softcap: at('src/playerVehicleGuard.js', /export function softCap/), otherVeh: at('src/main.js', /function otherVehicleBoxes/), pumpObs: at('src/roamingTraffic.js', /const pumpObs/), gate: at('src/laneGraph.js', /export const NO_MOTOR_LANES/), pickConn: at('src/roamingTraffic.js', /function pickConn/), tr: at('src/cyclistEvents2.js', /function brakeForAgents/), rig: at('src/roamingTraffic.js', /K\.rig && spot\.lane\.width < 4\.4/), tcgap: at('src/roamingTraffic.js', /const TC = \{ GAP/), conf: at('src/yieldCore.js', /export function conflict/), noveh: at('src/laneGraph.js', /export function withChauraha/) };
// (1) registry gaps: one finding per unregistered source
for (const r of unregAll.filter((x) => x.exp === 'road')) F.push({ score: 5000, title: `UNREGISTERED movers: ${r.name} (${r.loc}) [${r.cols.join(', ')}]`, cause: `never calls agents.put / reportAnimal (${at('src/agents.js', /export function put/)}); traffic only reads agents.near() (src/roamingTraffic.js update, src/petrolTraffic.js step), so every vehicle kind is blind to these bodies and drives straight through them.` });
for (const r of unregAll.filter((x) => x.exp === 'unverified')) F.push({ score: 1500, title: `UNREGISTERED (road exposure not verified): ${r.name} (${r.loc}) [${r.cols.join(', ')}]`, cause: 'no agents.put / reportAnimal found by grep; if any of these can stand or walk on a lane, traffic cannot see them.' });
// (2) dynamic groups: per (row, event)
const SUDDEN = new Set(['person_stepout_2m', 'dog_dart', 'cat_dash', 'monkey_dart']);
for (const [k, d] of detail) {
  if (!d.ep.size) continue; const [row, ev] = k.split('|');
  const minGap = d.min, ov = d.epOverlap.size;
  let cause;
  if (/^player /.test(row)) cause = `hard rule (src/playerVehicleGuard.js limitSpeed + keepOut): a finding here means the push-out did not keep the box clear; check the true agent box vs the registry circle (cattle / dog boxes are larger than their circles).`;
  else if (row === 'scripted tractor') cause = `${L_.tr}: brake looks only at people / animals / pets via conflict() with the registry circle; 11 to 15 m/s at max decel 7 m/s2 needs ${(11 * 11 / 14).toFixed(1)} to ${(15 * 15 / 14).toFixed(1)} m plus the 2.6 m STOP_GAP; and the tractor is not in any registry or vehicle list.`;
  else if (SUDDEN.has(ev)) cause = `appears inside the stopping distance: conflict() deliberately skips a conflict it can no longer stop for ("carrying on clears it", ${L_.skip}), and braking is capped at MAXDEC 7 m/s2; the agent's true box is larger than its registry circle.`;
  else if (/player_cycle/.test(ev)) cause = `the player's cycle reaches the roaming core only as one registry circle r 0.6 (src/main.js agents.put 'player') although it is 1.8 x 0.6; a head-on rider is a circle the vehicle may stop short of or clip, and the cycle has no hard box against roaming vehicles (${L_.otherVeh}).`;
  else if (row === 'petrol loop') cause = `the pump core brakes only for conflicts AHEAD in its corridor and its stop gap is fixed (${at('src/petrolTraffic.js', /target = Math\.min\(target, stopCap/)}); a hen / person that wanders into its side or the bay area after it has passed the check is not seen.`;
  else cause = `the vehicle moved while the body was inside 0.2 m: yield uses the registry circle and look-ahead (${L_.conf}); a walker or animal moving with the vehicle (same direction / oncoming on the lane) or a pass round a still body that uses OBS_SIDE 0.35 m (src/roamingTraffic.js TC.OBS_SIDE) leaves less than 0.2 m to the true box.`;
  F.push({ score: 3000 + (minGap < 0 ? -minGap * 100 : 0) + (cells.get(row + '|' + evCol(ev)).moving ? 200 : 0) + d.ep.size, title: `${row} x ${ev}: min gap ${minGap.toFixed(2)} m, ${d.ep.size}/${d.tot.size} instances < 0.2 m (${ov} overlapping, ${d.movingViol} frames with the vehicle moving)`, cause });
}
// (3) vehicle vs vehicle pairs
for (const [k, d] of popPairs) if (d.n) F.push({ score: 3500 + (d.min < 0 ? -d.min * 100 : 0), title: `${k}: min gap ${d.min.toFixed(2)} m, ${d.n} frames < 0.2 m`, cause: /scripted tractor/.test(k) ? `the scripted tractor is in neither the agents registry nor core.vehicles and its brake reads only people / animals / pets (${L_.tr}); roaming vehicles cannot yield to it, it cannot yield to them.` : /petrol/.test(k) ? `roaming vehicles see pump vehicles as a 1.0 m circle (${L_.pumpObs}) although a pump auto is 2.6 x 1.4; the pump core brakes only for a corridor AHEAD, not for traffic crossing its turn into / out of the forecourt.` : `${L_.tcgap}: car-following works on lane centres and a 2 m GAP; sideways passing and junction connectors use lat / lane-width maths and the claim tokens, not a body-vs-body check.` });
// (4) static groups per obstacle across kinds
const byObs = new Map();
for (const [k, c] of cells) for (const [gk, gr] of c.groups) { if (!gr.info || gr.info.ev || gr.info.mode || /~/.test(gk)) continue; const key = gr.info.cls + '|' + gr.info.id; const o = byObs.get(key) || { cls: gr.info.cls, id: gr.info.id, kinds: new Set(), worst: 1e9, n: 0, info: gr.info }; o.kinds.add(gr.info.kind); o.n += gr.n; if (gr.worst < o.worst) { o.worst = gr.worst; o.info = gr.info; } byObs.set(key, o); }
for (const o of byObs.values()) {
  const cause = o.cls === 'zone' ? `lane crosses a raised no-vehicle zone: traffic never consults src/noVehicle.js; only lane geometry avoids it (${L_.noveh} handles the chowk ring only).` : o.cls === 'parked' ? `a parked vehicle / cart sits on or within the body width of a lane centreline; the lane graph is built from road polylines only and knows nothing about parked props (src/villageVehicles.js spots keep 0.6 m clear of the DRAWN road band, not of the lane).` : `lane centreline passes closer to this ${o.cls} than the body half-width + 0.1 m. The graph is built from road polylines only; the only guard is the 6-entry NO_MOTOR_LANES list (${L_.gate}); there is no per-kind clearance at spawn or route choice (${L_.pickConn}); roaming vehicles have no colliders.`;
  F.push({ score: 1000 + (o.worst < 0 ? -o.worst * 100 : 0) + Math.min(o.n, 100) / 10 + o.kinds.size, title: `STATIC ${o.cls} ${o.id}: worst gap ${o.worst.toFixed(2)} m (${[...o.kinds].join(', ')}) on ${o.info.path} at ${Number(o.info.x).toFixed(1)},${Number(o.info.z).toFixed(1)}${o.info.swing ? ' [rig swing]' : ''}`, cause });
}
F.sort((a, b) => b.score - a.score);
log(`\nRig static violations on lanes narrower than 4.4 m (where it cannot spawn but can route): ${rigNarrow.narrow} of ${rigNarrow.tot} violating samples.`);
log(`Not tested by design: ${srcInfo.booms || 0} railway / village-road crossing barrier arms (new_boom, raised-or-lowered state unknown), the Welcome arch span (only its 2 end pillars, assumed 0.8 m square, are solid).`);
log('\n== FINDINGS (worst first; causes are likely, not proven by a fix; top 10 repeated in the report)');
F.forEach((f, i) => log(`${pad(i + 1 + '.', 4)}${f.title}\n      cause: ${f.cause}`));
for (const row of MOVERS) for (const col of COLS) if (cellText(row, col).startsWith('FAIL')) anyFail = true;

log(`\nRESULT: ${anyFail ? 'FAIL' : 'PASS'} (${F.length} findings)`);
fs.mkdirSync(ROOT + 'tmp', { recursive: true });
fs.writeFileSync(ROOT + 'tmp/vehicle-audit.txt', out.join('\n') + '\n');
process.exit(anyFail ? 1 : 0);
