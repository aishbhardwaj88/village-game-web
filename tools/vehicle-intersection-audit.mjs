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

// ---- 6 Dec: REAL walkers and animals. crowd.js / animals.js read performance.now() and window.__traffic.vehicles, so the audit supplies a SIM clock (deterministic)
// and the same vehicle list the game publishes (roamingTraffic.js tr.vehicles). Installed AFTER every other module is loaded so nothing else sees the stub.
let SIMMS = 1e6; const tickClock = () => { SIMMS += 50; };
Object.defineProperty(globalThis, 'performance', { value: { now: () => SIMMS }, configurable: true, writable: true });
const TRAFFIC = { list: [] }; globalThis.window = { __traffic: { vehicles: () => TRAFFIC.list } };
{ const { register } = await import('node:module'); // animals.js imports a .json without an import attribute (fine in vite, refused by node): a tiny loader hook serves it as JSON
  register('data:text/javascript,' + encodeURIComponent("export async function load(url, ctx, next) { if (url.endsWith('.json')) { const fs = await import('node:fs'); return { format: 'json', shortCircuit: true, source: fs.readFileSync(new URL(url)) }; } return next(url, ctx); }"), import.meta.url); }
{ const noop = () => noopP, noopP = new Proxy(noop, { get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : k === 'width' || k === 'height' ? 1 : noopP), apply: () => noopP, set: () => true }); // texture canvases are irrelevant in node: a do-nothing canvas
  globalThis.document = { createElement: () => ({ width: 1, height: 1, style: {}, getContext: () => noopP, addEventListener() {}, toDataURL: () => '' }), createElementNS: () => ({ width: 1, height: 1, style: {}, getContext: () => noopP, addEventListener() {} }) }; }
const crowd = await import(U('../src/crowd.js'));
const THREE_ = await import('three');
let animalsMod = null, animalsErr = null; const _ce = console.error; console.error = () => {}; // animal GLB fetch failures are expected in node (code-built geometry stays)
try { animalsMod = await import(U('../src/animals.js')); } catch (e) { animalsErr = String(e && e.message || e).slice(0, 120); }
// wiring of the petrol loop as the CURRENT src/roamingTraffic.js writes it (the audit follows whatever is on main when it runs; dress / update need three + GLBs and cannot load in node)
const RT_SRC = fs.readFileSync(new URL('../src/roamingTraffic.js', import.meta.url), 'utf8');
const pumpObsLine = (RT_SRC.match(/const pumpObs = pump\.vehicles\.map\(\(o\) => \(\{(.*?)\}\)\);/) || [])[1] || ''; // lazy match up to '})); ': the id is a template literal containing its own braces, so [^}]* (the old pattern) stopped inside it and reported boxes as a circle (stale 6 Dec detection)
const PUMP_OBS_BOX = /yaw:\s*o\.yaw/.test(pumpObsLine) && /hl:\s*o\.hl/.test(pumpObsLine), PUMP_OBS_R = +((/r:\s*([\d.]+)/.exec(pumpObsLine) || [])[1] || 1.0);
const pumpStepLine = (RT_SRC.match(/pump\.step\(dt,[^\n]*/) || [''])[0], PUMP_SEES_YAW = /core\.vehicles\.map\(\(o\) => \(\{[^}]*yaw:\s*o\.yaw/.test(pumpStepLine);
const SRC_HASH = (() => { let h = 0; for (const f of ['roamingTraffic', 'petrolTraffic', 'yieldCore', 'laneGraph', 'crowd', 'animals', 'agents']) for (const ch of fs.readFileSync(new URL(`../src/${f}.js`, import.meta.url), 'utf8')) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h.toString(16); })();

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
log(`source hash (roamingTraffic petrolTraffic yieldCore laneGraph crowd animals agents): ${SRC_HASH}   deterministic: fixed seeds, fixed step ${DT} s, sim clock`);
log(`petrol wiring read from src/roamingTraffic.js: roaming core sees pump vehicles as ${PUMP_OBS_BOX ? 'oriented boxes (x z yaw hl hw)' : `a ${PUMP_OBS_R} m circle`}; pump core sees roaming vehicles as ${PUMP_SEES_YAW ? 'oriented boxes' : 'axis-less boxes (x z hl hw, NO heading)'}  [MIRRORED from source text: roamingTraffic.update needs three and GLBs]`);
log(`REAL game code driven: src/crowd.js step (walkers), src/animals.js ${animalsMod ? 'createCattleHerd / createDogPack update (roamers)' : 'NOT LOADED: ' + animalsErr}, src/yieldCore.js, src/agents.js, createTrafficCore, createPetrolCore.  MIRRORED: cyclistEvents2.js brakeForAgents. STAND-IN (scripted, no loadable module): goat herd / cattle crossing / hens (roadEvents.js), player cycle (main.js).`);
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
  let skipped = 0; for (const { L, a } of laneSamples) { if (K.rig && L.noRig) { skipped++; continue; } /* 6 Dec: the rig can neither spawn on nor route onto a noRig lane (src/roamingTraffic.js tryAdd rigLaneOk, pickConn rigNext; proven below by the per-frame RIG-ON-NORIG check in PART B/C), so those lanes are not tractor lanes */ sweepPath(kind, kind, K, S, a, (sm) => `lane ${sm.lane} (${sm.kindL}, road ${sm.roadId}, W ${sm.width})`); }
  if (K.rig) log(`  (${kind}: ${skipped} of ${laneSamples.length} lanes are noRig and excluded from its sweep; PART B/C record any frame a rig is on one)`);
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
const EVENTS = ['person_cross', 'person_stepout_2m', 'person_seated', 'person_along_same', 'person_along_oncoming', 'person_lane_same', 'person_lane_oncoming', 'dog_dart', 'cattle_cross', 'cattle_stand', 'cat_dash', 'goat_group', 'hen_flock', 'monkey_dart', 'player_cycle_oncoming', 'player_cycle_head_on'];
const POLITE = new Set(['cattle_cross', 'goat_group', 'hen_flock']); // STAND-IN scripted ones that keep 0.6 m from a stopped vehicle as crowd.js does (the real walkers now run crowd.step themselves)
// CATEGORY: ordinary = everyday behaviour, must be zero FAIL before the art director tests; sudden = adversarial, reported separately with the physical stop distance v*v/14 (YC.MAXDEC 7 m/s2)
const SUDDEN = new Set(['person_stepout_2m', 'dog_dart', 'cat_dash', 'monkey_dart', 'person_lane_same', 'person_lane_oncoming']);
const REALEV = new Set(['person_cross', 'person_seated', 'person_along_same', 'person_along_oncoming', 'cow_roam', 'dog_roam']); // driven through the real crowd.step / animals.js
const COVER = (ev) => (REALEV.has(ev) ? 'REAL' : SUDDEN.has(ev) ? 'SCRIPTED-SUDDEN' : /player/.test(ev) ? 'STAND-IN (player)' : 'STAND-IN');
const EPI = new Map(); // sudden episodes: key row|ev|seed|id -> { entered, v, free, stop, min, viol, ovl }
const evCol = (e) => ({ cow_roam: 'cattle', dog_roam: 'dog', person_lane_same: 'person', person_lane_oncoming: 'person', person_cross: 'person', person_stepout_2m: 'person', person_seated: 'seated', person_along_same: 'person', person_along_oncoming: 'person', dog_dart: 'dog', cattle_cross: 'cattle', cattle_stand: 'cattle', cat_dash: 'small', goat_group: 'small', hen_flock: 'small', monkey_dart: 'monkey', player_cycle_oncoming: 'vehicle', player_cycle_head_on: 'vehicle' })[e];
/** Spawn the agents of event `ev` ahead of the subject. A(d) -> { x, z, tx, tz, W } lane frame d metres ahead of the subject centre. Left of travel = (tz, -tx). */
/** a person driven through the REAL crowd.step (src/crowd.js). The caller loop mirrors what the game's walker drivers do: the ideal spot advances at walking speed times p.slow,
 *  never more than 1 m ahead of the person; p.turn reverses the walk; pathOff = signed offset of the ideal spot from the road centre line along the walker's normal. */
function mkWalker(ev, uid, sx, sz, ex, ez, speed, road, o = {}) {
  const d = Math.hypot(ex - sx, ez - sz) || 1, hx = (ex - sx) / d, hz = (ez - sz) / d, p = crowd.person(0); crowd.register(p, sx, sz); p.dl = 0; p.vwait = 0; if (o.still) p.still = true;
  const R = { p, tx: sx, tz: sz, hx, hz, nx: -hz, nz: hx, goal: { x: ex, z: ez }, home: { x: sx, z: sz }, speed, cx: road.cx, cz: road.cz, half: road.half, cross: !!road.cross, still: !!o.still, linger: o.linger || 3 };
  R.lat0 = (sx - road.cx) * R.nx + (sz - road.cz) * R.nz;
  return { id: `${ev}:${uid}:0`, ev, type: o.still ? 'seated' : 'person', ...BODY[o.still ? 'seated' : 'person'], kind: 'person', x: sx, z: sz, vx: 0, vz: 0, hd: Math.atan2(hx, hz), static: false, end: null, linger: R.linger, t: 0, real: R };
}
function stepWalker(a, dt) { // false when finished
  const R = a.real, p = R.p; a.t += dt;
  if (R.still) { crowd.step(p, p.x, p.z, R.nx, R.nz, R.lat0, R.half, R.hx, R.hz, dt, false); crowd.update(p, p.x, p.z); a.x = p.x; a.z = p.z; a.static = true; a.vx = a.vz = 0; return a.t < R.linger + 5; }
  if (R.doneT === undefined) {
    const gx = R.goal.x - R.tx, gz = R.goal.z - R.tz, d = Math.hypot(gx, gz), mv = Math.min(d, R.speed * dt * p.slow);
    if (d > 1e-6) { R.tx += gx / d * mv; R.tz += gz / d * mv; }
    const lead = (R.tx - p.x) * R.hx + (R.tz - p.z) * R.hz; if (lead > 1.0) { R.tx -= R.hx * (lead - 1.0); R.tz -= R.hz * (lead - 1.0); }
    if (d < 0.05 && Math.hypot(p.x - R.goal.x, p.z - R.goal.z) < 0.6) R.doneT = a.t;
  }
  const tx = R.doneT === undefined ? R.tx : p.x, tz = R.doneT === undefined ? R.tz : p.z, lat = R.cross ? (tx - R.cx) * R.nx + (tz - R.cz) * R.nz : R.lat0;
  const r = crowd.step(p, tx, tz, R.nx, R.nz, lat, R.half, R.hx, R.hz, dt, false); crowd.update(p, r.x, r.z);
  if (p.turn) { p.turn = false; const g = R.goal; R.goal = R.home; R.home = g; R.hx = -R.hx; R.hz = -R.hz; R.nx = -R.hz; R.nz = R.hx; R.lat0 = (p.x - R.cx) * R.nx + (p.z - R.cz) * R.nz; R.turned = true; }
  a.x = p.x; a.z = p.z; a.hd = p.yaw; a.vx = p.mvx; a.vz = p.mvz; a.static = Math.hypot(p.mvx, p.mvz) < 0.15;
  if (R.doneT !== undefined && a.t - R.doneT > R.linger) return false;
  return a.t < 90;
}
const dropAgent = (a) => { if (a.real) crowd.remove(a.real.p); };
function spawnEvent(ev, A, hl, rnd, uid, real = false) {
  const out = [], mk = (type, x, z, vx, vz, o = {}) => ({ id: `${ev}:${uid}:${out.length}`, ev, type, ...BODY[type], x, z, vx, vz, hd: Math.atan2(vx, vz), static: !(vx || vz), end: o.end || null, linger: 4, t: 0, ...o });
  const cross = (type, dn, startOff, speed, jitter = 0) => { const q = A(hl + dn), W = q.W, lx = q.tz, lz = -q.tx, a = W / 4 + startOff, b = -(3 * W / 4 + 1.2), tx = lx * b + q.x, tz = lz * b + q.z, sx = q.x + lx * a, sz = q.z + lz * a, d = Math.hypot(tx - sx, tz - sz); return mk(type, sx, sz, (tx - sx) / d * speed, (tz - sz) / d * speed, { end: { x: tx, z: tz } }); };
  const road = (q) => ({ cx: q.x - q.tz * q.W / 4, cz: q.z + q.tx * q.W / 4, half: q.W / 2 }); // road centre line: lane centre + W/4 to the right of travel; half width W/2
  const wCross = (dn, off, speed) => { const q = A(hl + dn), W = q.W, lx = q.tz, lz = -q.tx, a = W / 4 + off, b = -(3 * W / 4 + 1.2); return mkWalker(ev, uid, q.x + lx * a, q.z + lz * a, q.x + lx * b, q.z + lz * b, speed, { ...road(q), cross: true }); };
  const wAlong = (dn, dir, len) => { const q = A(hl + dn), W = q.W, a = W / 4 + 0.9, sx = q.x + q.tz * a, sz = q.z - q.tx * a; return mkWalker(ev, uid, sx, sz, sx + q.tx * dir * len, sz + q.tz * dir * len, 1.2, road(q)); };
  switch (ev) {
    case 'person_cross': if (real) out.push(wCross(10 + rnd() * 8, 1.2, 1.3)); else out.push(cross('person', 10 + rnd() * 8, 1.2, 1.3)); break;
    case 'person_lane_same': { const q = A(hl + 7), u = (rnd() - 0.5) * 0.6; out.push(mk('person', q.x + q.tz * u, q.z - q.tx * u, q.tx * 1.2, q.tz * 1.2, { end: { x: q.x + q.tx * 60, z: q.z + q.tz * 60 } })); break; }
    case 'person_lane_oncoming': { const q = A(hl + 30), u = (rnd() - 0.5) * 0.6; out.push(mk('person', q.x + q.tz * u, q.z - q.tx * u, -q.tx * 1.2, -q.tz * 1.2, { end: { x: q.x - q.tx * 40, z: q.z - q.tz * 40 } })); break; }
    case 'person_stepout_2m': out.push(cross('person', 2.0, 0.4, 1.6)); break;
    case 'person_seated': { const q = A(hl + 14 + rnd() * 6), u = (rnd() - 0.5) * 1.0; if (real) { out.push(mkWalker(ev, uid, q.x + q.tz * u, q.z - q.tx * u, q.x + q.tz * u, q.z - q.tx * u + 0.001, 0, road(q), { still: true, linger: 20 })); break; } out.push(mk('seated', q.x + q.tz * u, q.z - q.tx * u, 0, 0, { linger: 20 })); break; }
    case 'person_along_same': if (real) { out.push(wAlong(7, 1, 25)); break; } else { const q = A(hl + 7), u = (rnd() - 0.5) * 0.6; out.push(mk('person', q.x + q.tz * u, q.z - q.tx * u, q.tx * 1.2, q.tz * 1.2, { end: { x: q.x + q.tx * 60, z: q.z + q.tz * 60 } })); break; }
    case 'person_along_oncoming': if (real) { out.push(wAlong(30, -1, 25)); break; } else { const q = A(hl + 30), u = (rnd() - 0.5) * 0.6; out.push(mk('person', q.x + q.tz * u, q.z - q.tx * u, -q.tx * 1.2, -q.tz * 1.2, { end: { x: q.x - q.tx * 40, z: q.z - q.tz * 40 } })); break; }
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
  if (a.real) return stepWalker(a, dt);
  a.t += dt;
  if (a.type === 'cycle' && CUR_VEHS && /^player_cycle/.test(a.ev) && (a.vx || a.vz || a.top)) { // 6 Dec: the scripted rider uses the REAL player guard (src/playerVehicleGuard.js limitSpeed + keepOut) against every vehicle, as main.js stepCycle does
    if (!a.top) { a.top = Math.hypot(a.vx, a.vz); a.dx = a.vx / a.top; a.dz = a.vz / a.top; a.prev = a.top; }
    const yaw = Math.atan2(a.dx, a.dz), obst = collectObstacles(a.x, a.z, 14, CUR_VEHS.filter((q) => Math.hypot(q.cv.x - a.x, q.cv.z - a.z) > 0.01), []);
    const sp = limitSpeed(a.top, dt, a.x, a.z, yaw, 0.9, 0.3, obst, a.prev); a.prev = sp;
    const pos = { x: a.x + a.dx * sp * dt, z: a.z + a.dz * sp * dt }; keepOut(pos, yaw, 0.3, 0.9, obst, null, a.x, a.z);
    a.vx = (pos.x - a.x) / dt; a.vz = (pos.z - a.z) / dt; a.x = pos.x; a.z = pos.z; a.hd = yaw; a.static = Math.hypot(a.vx, a.vz) < 0.05;
    return a.t < 40 && Math.hypot(a.x - a.end.x, a.z - a.end.z) > 1;
  }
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
  if (SUDDEN.has(ev)) { // adversarial: kept out of the ordinary matrix; one episode per agent, with the physical stop distance at the moment it enters the vehicle's corridor
    const ek = `${row}|${ev}|${extra.seed}|${a.id}`; let e = EPI.get(ek); if (!e) EPI.set(ek, e = { row, ev, seed: extra.seed, min: 1e9, entered: false, viol: false, ovl: false });
    if (!e.entered && v.hl !== undefined) { const fx = Math.sin(v.yaw), fz = Math.cos(v.yaw), dx = a.x - v.x, dz = a.z - v.z, lon = dx * fx + dz * fz - v.hl, lat = Math.abs(dx * fz - dz * fx) - v.hw - a.wid / 2;
      if (lat < 0.3 && lon > -0.2) { e.entered = true; e.v = v.speed; e.free = lon; e.stop = v.speed * v.speed / (2 * YC.MAXDEC); } }
    if (gap < e.min) { e.min = gap; e.vMin = v.speed; } if (gap < DYN_GAP) e.viol = true; if (gap < 0) e.ovl = true; return;
  }
  rec(row, evCol(ev), gap, DYN_GAP, { gkey: `${row}|${ev}`, kind: row, ev, id: a.id, x: a.x, z: a.z, speed: v.speed, ...extra });
}

/** REAL animals: src/animals.js createCattleHerd / createDogPack placed on the verges along the subject's route (their own roadEmptyPlacements drops any that stand on a drawn road),
 *  stepped through their own update(dt) (roamer: radius 1.6 m, never onto a road, waits for vehicles), body = true box read back from the instance matrices. */
function makeRoamers(ahead, rnd) {
  if (!animalsMod) return null;
  const pl = { cow: [], dog: [] }, mk = (list, n, off0, stepD) => { for (let i = 0; i < n; i++) { const q = ahead(14 + i * stepD), side = i % 2 ? 1 : -1, W = q.W, off = side > 0 ? W / 4 + W / 2 + off0 + (i % 3) * 0.7 : -(3 * W / 4 + off0 + (i % 3) * 0.7); list.push({ x: q.x + q.tz * off, z: q.z - q.tx * off, rotationY: rnd() * 6.28, buffalo: i % 4 === 0 }); } };
  mk(pl.cow, 10, 1.0, 22); mk(pl.dog, 10, 0.8, 22);
  let herds = [];
  try { herds = [['cow_roam', 'cattle', animalsMod.createCattleHerd(pl.cow)], ['dog_roam', 'dog', animalsMod.createDogPack(pl.dog)]]; } catch (e) { roamErr = String(e && e.message || e).slice(0, 100); return null; }
  const m4 = new THREE_.Matrix4(), cnt = (h) => h.mesh.count;
  let ag = null;
  return {
    step(dt) {
      if (!ag) { ag = []; for (const [ev, type, h] of herds) for (let i = 0; i < cnt(h); i++) { h.mesh.getMatrixAt(i, m4); ag.push({ id: `${ev}:${i}`, ev, type, ...BODY[type], x: m4.elements[12], z: m4.elements[14], hd: 0, vx: 0, vz: 0, static: true, roam: true, h, i, t: 0 }); } }
      for (const [, , h] of herds) { h.mesh.onBeforeRender && h.mesh.onBeforeRender(null, null, { getWorldPosition: (v) => v.set(ag.find((a) => a.h === h)?.x || 0, 0, ag.find((a) => a.h === h)?.z || 0) }); h.update(dt); }
      for (const a of ag) { a.h.mesh.getMatrixAt(a.i, m4); const e = m4.elements; a.x = e[12]; a.z = e[14]; a.hd = Math.atan2(e[8], e[10]); }
      return ag;
    },
    clear() { for (const a of ag || []) agents.remove(a.h === herds[0][2] ? 'cow:' + a.i : 'dog:' + a.i); },
  };
}
let roamErr = null;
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
  const roam = mode === 'pump' ? null : makeRoamers(ahead, rnd), pumpV = pcore ? pcore.vehicles : [];
  for (let k = 0; k * DT < SIM_T; k++) {
    const t = k * DT; tickClock();
    if (t >= nextEv) { nextEv = t + 4 + rnd() * 4; const ev = order[evIdx++ % order.length]; for (const a of spawnEvent(ev, ahead, sub.hl, rnd, uid++, true)) live.push(a); }
    agents.tick();
    TRAFFIC.list = [...core.vehicles, ...pumpV].map((o) => ({ pos: { x: o.x, z: o.z }, heading: o.yaw, halfLen: o.hl, halfWid: o.hw, speed: o.speed })); // what roamingTraffic.js publishes as window.__traffic.vehicles
    const sp0 = bodyPoly(sub);
    CUR_VEHS = [...core.vehicles, ...pumpV].filter((o) => o !== sub).map((o) => ({ cv: { x: o.x, z: o.z, yaw: o.yaw, hl: o.hl, hw: o.hw } })).concat([{ cv: { x: sub.x, z: sub.z, yaw: sub.yaw, hl: sub.hl, hw: sub.hw } }]);
    live = live.filter((a) => !a.roam).filter((a) => { const hg = a.type === 'cycle' ? 1e9 : polyGap(sp0, agentPoly(a)); /* 6 Dec: a SCRIPTED walker / animal never steps into a STANDING vehicle: it stops 0.7 m short, as the real walkers do (src/crowd.js skirt 0.7, proven by tools/walker-vehicle-sim.mjs). Stand-in hens / goats / cattle (POLITE) also keep 0.7 m from a MOVING one. A vehicle that rolls onto a held body is still counted. */ if (!process.env.AUDIT_NOHOLD && a.type !== 'cycle' && ((sub.speed < 0.3 && hg < 0.7) || (POLITE.has(a.ev) && hg < 0.7))) { a.held = true; return true; } a.held = false; const ok = stepAgent(a, DT, rnd), keep = ok && Math.hypot(a.x - sub.x, a.z - sub.z) < 120; if (!keep) dropAgent(a); return keep; }); // stand-in walkers keep 0.6 m from a STOPPED vehicle (as crowd.js does); sudden events never do; REAL walkers run crowd.step
    if (roam) for (const a of roam.step(DT)) live.push(a);
    for (const a of live) if (!a.real && !a.roam) agents.put(a.id, a.kind, a.x, a.z, a.r, a.held ? 0 : a.vx, a.held ? 0 : a.vz, !!a.static || a.held);
    const near = agents.near(sub.x, sub.z, 400).map((e) => ({ ...e }));
    if (pcore) pcore.step(DT, near, agents.markYield); else core.step(DT, null, near);
    for (const v of core.vehicles) if (v.rig && v.lane.noRig) rec(row, 'building', -0.5, 0, { gkey: 'RIG-ON-NORIG', kind: row, cls: 'RIG-ON-NORIG', id: `lane ${v.lane.id}`, x: v.x, z: v.z, seed, lane: v.lane.id, speed: v.speed });
    crowd.endFrame();
    if (mode !== 'pump') widths.add(core.vehicles.includes(sub) ? (sub.lane.width || 0) : 0);
    const poly = bodyPoly(sub);
    for (const a of live) { const dx = a.x - sub.x, dz = a.z - sub.z; if (dx * dx + dz * dz > 100) continue; const gp = polyGap(poly, agentPoly(a)); noteDyn(row, a.ev, gp, a, sub, { mode, seed, lane: sub.lane ? sub.lane.id : 'petrol', roadId: sub.lane ? sub.lane.roadId : 'petrol', x: a.x, z: a.z, vkind: kind });
      if (TRACE && gp < (+process.env.AUDIT_TRACE_GAP || DYN_GAP) && TRACE.split(',').some((q) => `${row}|${a.ev}|${seed}`.includes(q)) && ((traceN[a.id + seed + row] = (traceN[a.id + seed + row] || 0) + 1) < 5 || traceN[a.id + seed + row] % 60 === 0)) process.stderr.write(`TRACE t=${t.toFixed(2)} ${row}|${a.ev}|${seed} gap ${gp.toFixed(2)} v@${sub.x.toFixed(1)},${sub.z.toFixed(1)} yaw ${sub.yaw.toFixed(2)} sp ${sub.speed.toFixed(2)} lat ${(sub.lat ?? 0).toFixed(2)} tgt ${(sub.latTarget ?? 0).toFixed(2)} pass ${!!sub.pass} hold ${!!sub.agentHold} lane ${sub.lane ? sub.lane.id + '/' + sub.lane.kind : 'petrol'} s ${(sub.s ?? 0).toFixed(1)} | a ${a.type}@${a.x.toFixed(2)},${a.z.toFixed(2)} hd ${(a.hd ?? 0).toFixed(2)} v ${(a.vx ?? 0).toFixed(2)},${(a.vz ?? 0).toFixed(2)} static ${!!a.static} held ${!!a.held}\n`); }
    if (pcore && sub.done) { pcore.remove(sub); sub = pcore.tryAdd({ len: K.len, wid: K.wid, cruise: (K.speed[0] + K.speed[1]) / 2 }, 3); if (!sub) break; }
  }
  for (const a of live) dropAgent(a); if (roam) roam.clear(); TRAFFIC.list = []; CUR_VEHS = null;
  if (mode !== 'pump' && K.rig) { const w = [...widths].filter((x) => x > 0); if (w.length) rigMinW = Math.min(rigMinW, ...w); }
}
let CUR_VEHS = null; let rigMinW = 99; const TRACE = process.env.AUDIT_TRACE || '', traced0 = 0; const traceN = {}; // AUDIT_TRACE='row|event|seed' prints the violating frames (stderr) of that run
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
    if (pc && pc.vehicles.length < 2 && t >= (pc.next || 1)) { pc.next = t + 6; const f = PUMP_SPEC.files[Math.floor(rnd() * PUMP_SPEC.files.length)], s0 = 3 + rnd() * 20, q0 = pump.at(s0), v = core.vehicles.some((o) => Math.hypot(o.x - q0.x, o.z - q0.z) < 9) ? null : pc.tryAdd({ len: KINDS[f].len, wid: KINDS[f].wid, cruise: (KINDS[f].speed[0] + KINDS[f].speed[1]) / 2 }, s0); /* as roamingTraffic.js:444: no pump spawn within 9 m of a roaming vehicle */ if (v) v.kindName = f; }
    agents.tick();
    const pumpObs = pc ? pc.vehicles.map((o) => (PUMP_OBS_BOX ? { id: `pump${o.id}`, kind: 'vehicle', x: o.x, z: o.z, yaw: o.yaw, hl: o.hl, hw: o.hw } : { id: `pump${o.id}`, kind: 'vehicle', x: o.x, z: o.z, r: PUMP_OBS_R })) : []; // as roamingTraffic.js writes it today (detected from its source)
    core.step(DT, null, pumpObs);
    for (const v of core.vehicles) if (v.rig && v.lane.noRig) rec('old_tractor', 'building', -0.5, 0, { gkey: 'RIG-ON-NORIG', kind: 'old_tractor', cls: 'RIG-ON-NORIG', id: `lane ${v.lane.id}`, x: v.x, z: v.z, seed, lane: v.lane.id, speed: v.speed });
    if (pc && pc.vehicles.length) { pc.step(DT, core.vehicles.map((o) => (PUMP_SEES_YAW ? { x: o.x, z: o.z, yaw: o.yaw, hl: o.hl, hw: o.hw } : { x: o.x, z: o.z, hl: o.hl, hw: o.hw })), agents.markYield); for (const v of pc.vehicles.slice()) if (v.done) pc.remove(v); }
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
    if (t >= nextEv) { nextEv = t + 3 + rnd() * 3; const ev = order[evIdx++ % order.length]; if (!/player/.test(ev)) for (const a of spawnEvent(ev, aheadT, 4, rnd, uid++, true)) live.push(a); }
    tickClock(); agents.tick(); live = live.filter((a) => { const ok = stepAgent(a, DT, rnd); if (!ok) dropAgent(a); return ok; }); TRAFFIC.list = core.vehicles.map((o) => ({ pos: { x: o.x, z: o.z }, heading: o.yaw, halfLen: o.hl, halfWid: o.hw, speed: o.speed })); for (const a of live) if (!a.real) agents.put(a.id, a.kind, a.x, a.z, a.r, a.vx, a.vz, !!a.static);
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
    crowd.endFrame();
    const b2 = bodyAt(ST.s), poly = bodyPoly(b2);
    for (const a of live) { const dx = a.x - b2.x, dz = a.z - b2.z; if (dx * dx + dz * dz > 225) continue; noteDyn(row, a.ev, polyGap(poly, agentPoly(a)), a, { ...b2, speed: ST.cur }, { mode: 'scripted', seed, lane: lane.id, roadId: 'highway', vkind: row }); }
    for (const v of core.vehicles) { const dx = v.x - b2.x, dz = v.z - b2.z; if (dx * dx + dz * dz > 225) continue; const gp = polyGap(poly, bodyPoly(v)); rec(row, 'vehicle', gp, DYN_GAP, { gkey: `tractor~${v.kindName}`, kind: `scripted tractor vs ${v.kindName}`, id: `tractor~${v.kindName}`, x: v.x, z: v.z, seed, lane: lane.id, speed: ST.cur }); const pk = `scripted tractor vs ${v.kindName}`, d = popPairs.get(pk) || { min: 1e9, n: 0 }; d.min = Math.min(d.min, gp); if (gp < DYN_GAP) d.n++; popPairs.set(pk, d); }
  }
  for (const a of live) dropAgent(a); TRAFFIC.list = [];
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
      for (const a of live) { if (Math.hypot(a.x - x, a.z - z) > 8) continue; noteDyn(row, a.ev, polyGap(poly, agentPoly(a)), a, { x, z, yaw: 0, hl: HL, hw: HW, speed: sp }, { mode: 'hard', seed, vkind: row }); }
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
log('  coverage per event: ' + [...EVENTS, 'cow_roam', 'dog_roam'].map((e) => `${e}=${COVER(e)}`).join(', '));
for (const ev of [...EVENTS, 'cow_roam', 'dog_roam']) {
  const line = evRows.map((r) => { const d = detail.get(r + '|' + ev); return pad(d ? `${f2(d.min)} ${d.ep.size}/${d.tot.size}${d.movingViol ? '*' : ''}` : '-', 16); }).join('');
  log('  ' + pad(ev, 24) + line);
}
log('\n  Vehicle vs vehicle (C1/C2) min gap by pair:');
for (const [k, d] of [...popPairs].sort((a, b) => a[1].min - b[1].min)) log(`    ${pad(k, 44)} min gap ${f2(d.min)} m   frames < 0.2: ${d.n}`);

log('\n== NOTES (what is not covered, honest limits)');
for (const n of NOTES) log('  - ' + n);

for (const row of MOVERS) for (const col of COLS) { const c = cell(row, col); if (!c.tests && !c.na && !(c.reg && c.reg.length)) c.na = 'no ORDINARY scenario produces this pair (sudden ones are in the SUDDEN table; scripted-stand-in or runtime-only objects are not generated for this row)'; }
log('\n== MATRIX: ORDINARY behaviour only (PASS | FAIL(violations, worst) | NOT-COVERED). Sudden events are NOT in this grid, see SUDDEN below.');
const W0 = 18, W1 = 24;
log(pad('', W0) + COLS.map((c) => pad(COLNAME[c], W1)).join(''));
let anyFail = false; const notCoveredReasons = new Map();
for (const row of MOVERS) {
  const line = COLS.map((c) => { const t = cellText(row, c); if (t.startsWith('FAIL')) anyFail = true; if (t === 'NOT-COVERED') { const cc = cells.get(row + '|' + c); if (cc && cc.na) notCoveredReasons.set(`${row} / ${COLNAME[c]}`, cc.na); } return pad(t, W1); }).join('');
  log(pad(row, W0) + line);
}
log('\n== FAIL CELL BREAKDOWN (every ordinary FAIL cell split by source group: frames/samples violating, worst gap, where, speed of the mover at the worst frame)');
for (const row of MOVERS) for (const col of COLS) { const c = cells.get(row + '|' + col); if (!c || !c.n) continue;
  log(`  ${row} x ${COLNAME[col]}: ${c.n} violations`);
  for (const gr of [...c.groups.values()].sort((a, b) => a.worst - b.worst).slice(0, 6)) { const i = gr.info; log(`      ${pad(i.kind || '', 28)} ${pad(i.cls || i.ev || '', 20)} ${pad(String(i.id || '').slice(0, 44), 46)} n ${pad(gr.n, 5)} worst ${gr.worst.toFixed(2)} at ${Number(i.x).toFixed(1)},${Number(i.z).toFixed(1)} seed ${i.seed ?? '-'} lane ${i.lane ?? i.path ?? '-'} speed ${i.speed !== undefined ? Number(i.speed).toFixed(1) : '-'}`); } }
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
for (const [k, d] of detail) {
  if (!d.ep.size) continue; const [row, ev] = k.split('|'); if (SUDDEN.has(ev)) continue; // sudden events are judged in the SUDDEN section (stop distance vs gap)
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

// ================================================================================================ SUDDEN + VERDICT
log('\n== SUDDEN / ADVERSARIAL events (step-out 2 m ahead, dog / cat / monkey dart, walker already in the lane). Separate from ordinary walking.');
log('   stop distance = v*v/(2*7) (YC.MAXDEC 7 m/s2, no reaction time: a lower bound). UNAVOIDABLE = violated AND stop distance > free nose gap at the moment the agent entered the vehicle corridor - 0.2 m. AVOIDABLE-FAIL = violated although physics allowed a stop (a code fault).');
const sudRows = new Map(); // row -> { eps, viol, unav, av, lines }
for (const e of EPI.values()) {
  const r = sudRows.get(e.row) || sudRows.set(e.row, { eps: 0, viol: 0, unav: 0, av: 0, byEv: new Map(), worstU: [] }).get(e.row); r.eps++;
  const k = r.byEv.get(e.ev) || r.byEv.set(e.ev, { n: 0, viol: 0, unav: 0, av: 0, min: 1e9, ex: null, exA: null }).get(e.ev); k.n++; if (e.min < k.min) k.min = e.min;
  if (!e.viol) continue; r.viol++; k.viol++;
  e.stopped = e.vMin < 0.3; const unav = e.stopped || (e.entered && e.stop > e.free - DYN_GAP); // stopped = the vehicle was standing (< 0.3 m/s) at the closest moment: the scripted walker walked into it
  if (unav) { r.unav++; k.unav++; if (!k.ex || e.free < k.ex.free) k.ex = e; } else { r.av++; k.av++; if (!k.exA || e.min < k.exA.min) k.exA = e; }
}
let avoidableSudden = 0, unavoidableSudden = 0;
for (const row of MOVERS) { const r = sudRows.get(row); if (!r) continue; avoidableSudden += r.av; unavoidableSudden += r.unav;
  for (const [ev, k] of r.byEv) { if (!k.viol) continue;
    log(`  ${pad(row, 18)} ${pad(ev, 20)} ${k.viol}/${k.n} violated (min gap ${k.min.toFixed(2)} m): ${k.unav} UNAVOIDABLE${k.ex ? ` (e.g. ${k.ex.stopped ? `vehicle STANDING at contact (${k.ex.vMin.toFixed(1)} m/s): the scripted walker walked into it` : `speed ${k.ex.v.toFixed(1)} m/s, stop distance ${k.ex.stop.toFixed(1)} m vs free gap ${k.ex.free.toFixed(1)} m`}, seed ${k.ex.seed})` : ''}, ${k.av} AVOIDABLE-FAIL${k.exA ? ` (worst gap ${k.exA.min.toFixed(2)} m${k.exA.entered ? `, speed ${k.exA.v.toFixed(1)}, stop ${k.exA.stop.toFixed(1)} vs free ${k.exA.free.toFixed(1)} m` : ', never entered the corridor'}, seed ${k.exA.seed})` : ''}`); } }
log(`  total sudden episodes ${[...sudRows.values()].reduce((n, r) => n + r.eps, 0)}: violated-unavoidable ${unavoidableSudden}, violated-avoidable ${avoidableSudden}`);

log('\n== PER-ROW SUMMARY');
const ordFails = [], notCov = [];
for (const row of MOVERS) {
  const fl = [], nc = []; for (const col of COLS) { const t = cellText(row, col); if (t.startsWith('FAIL')) fl.push(`${COLNAME[col]} ${t.slice(4)}`); else if (t === 'NOT-COVERED') nc.push(COLNAME[col]); }
  const r = sudRows.get(row) || { eps: 0, viol: 0, unav: 0, av: 0 };
  ordFails.push(...fl.map((x) => `${row} x ${x}`)); notCov.push(...nc.map((x) => `${row} x ${x}`));
  log(`  ${pad(row, 18)} ordinary FAIL cells ${fl.length}${fl.length ? ' [' + fl.join('; ') + ']' : ''} | sudden ${r.viol}/${r.eps} violated (${r.unav} unavoidable, ${r.av} avoidable) | not covered ${nc.length}`);
}
log('\n== FINAL VERDICT');
log(`1. ORDINARY FAIL cells (must be ZERO before the art director tests): ${ordFails.length}`); ordFails.forEach((x) => log('     - ' + x));
log(`2. SUDDEN events that FAIL only because they are physically unavoidable (stop distance > gap): ${unavoidableSudden} episodes`);
for (const row of MOVERS) { const r = sudRows.get(row); if (!r) continue; for (const [ev, k] of r.byEv) if (k.unav) log(`     - ${row} x ${ev}: ${k.unav} episodes, ${k.ex.stopped ? 'vehicle standing at contact, walker walked into it (scripted walker never reacts)' : `worst case stop ${k.ex.stop.toFixed(1)} m vs free ${k.ex.free.toFixed(1)} m at ${k.ex.v.toFixed(1)} m/s`}`); }
log(`3. SUDDEN events that FAIL although a stop was physically possible (counts as a real failure, must be ZERO): ${avoidableSudden} episodes`);
for (const row of MOVERS) { const r = sudRows.get(row); if (!r) continue; for (const [ev, k] of r.byEv) if (k.av) log(`     - ${row} x ${ev}: ${k.av} episodes, worst gap ${k.exA.min.toFixed(2)} m`); }
log(`4. NOT-COVERED cells (${notCov.length}); reasons:`);
for (const [why, ks] of byReason) log(`     - ${ks.length} cells, e.g. ${ks.slice(0, 3).join('; ')}: ${why.slice(0, 140)}`);
if (roamErr || !animalsMod) log(`     - animals.js roamers did not run (${roamErr || animalsErr}): cow_roam / dog_roam NOT COVERED`);
anyFail = anyFail || avoidableSudden > 0;
log(`\nRESULT: ${anyFail ? 'FAIL' : 'PASS'} (${F.length} findings; ordinary FAIL cells ${ordFails.length}, avoidable sudden ${avoidableSudden}, unavoidable sudden ${unavoidableSudden}, not covered ${notCov.length})`);
fs.mkdirSync(ROOT + 'tmp', { recursive: true });
fs.writeFileSync(ROOT + 'tmp/vehicle-audit.txt', out.join('\n') + '\n');
process.exit(anyFail ? 1 : 0);
