// Lane graph for roaming traffic (3 Dec, traffic plan task 2). Pure maths, no browser, no three.js.
// Built only from the road data (getRoads via buildRoamPaths), so it follows any future map change: no coordinates live here.
//  - every road end, T (an end meeting another road's side) and X (two roads crossing) becomes a NODE;
//  - each road is split at its nodes into segments; each segment gets two DIRECTED lanes, offset to the LEFT of travel (India drives
//    on the left) by a quarter of the road width;
//  - lanes stop short of a node by its junction radius; at the node, short cubic connector curves join every incoming lane to every
//    outgoing lane (straight / left / right). A lane never flips direction mid-road;
//  - a dead end (node with one road) gets a turnaround connector: a U-shaped loop inside the road's width at the very end.
// API (for task 3):
//   buildLaneGraph(roads?) -> { nodes, lanes, roadLanes, connectors }
//   node:  { id, x, z, radius, type: 'X' | 'T' | 'Y' | 'join' | 'end', tEnds, roads: [roadId], incoming: [lane], outgoing: [lane] }
//   lane:  { id, kind: 'road' | 'connector', roadId, dir, from: node, to: node, pts: [[x,z]], cum, len, width, next: [lane], turn }
//          road lane: next = connector lanes at lane.to (pick one); connector: turn = 'straight'|'left'|'right'|'uturn', next = [road lane]
//   sampleLane(lane, s) -> { x, z, tx, tz, yaw }   (yaw: forward = (sin yaw, cos yaw), same convention as roamingTraffic laneAt)
//   nodeOf(lane, end)  -> lane.from (end 0) or lane.to (end 1)
//   nearestLane(graph, x, z, { yaw, kind }) -> { lane, s, dist } ; lanesNear(graph, x, z, r) -> [{ lane, s, dist }]
import { buildRoamPaths } from './roamingTraffic.js';
import { getRoads } from './layout/layout.js';
import { CHAURAHA } from './mapPlan.js';

/**
 * 4 Dec (her complaint: tractor, bike and auto drove over the raised flag island at the square). getRoads() carries main_road and cross_road as two
 * straight through-lines that meet AT the milestone, so the graph put an X node on the island and its connectors crossed it. The drawn road
 * (src/mapRoads.js ringArms) is cut at the ring and a closed ring carriageway laid round the island; do the same here for the DEFAULT road set so
 * traffic goes round the roundabout and can never enter the island (radius 4.9 m, ring lane centres >= 6 m from the milestone).
 * An explicit roads argument (utility poles, tools) is used exactly as given.
 */
export function withChauraha(roads) {
  const { x: cx, z: cz, ringR, ringW } = CHAURAHA, out = [];
  if (roads.some((r) => r.id === 'chauraha_ring')) return roads;
  let any = false;
  for (const l of roads) {
    if (l.id !== 'main_road' && l.id !== 'cross_road') { out.push(l); continue; }
    // the stretch of the road inside the ring circle goes (it is the island); the road is cut at the first entry and the last exit of the circle at ringR.
    // Only roads that run through the milestone (closest approach < 1 m) are cut. Segment-circle roots are walked in order: outside to inside = entry, inside to outside = exit.
    let inside = Math.hypot(l.pts[0][0] - cx, l.pts[0][1] - cz) < ringR, closest = 1e9, entry = null, exit = null;
    for (let i = 1; i < l.pts.length; i++) {
      const [ax, az] = l.pts[i - 1], [bx, bz] = l.pts[i], dx = bx - ax, dz = bz - az, fx = ax - cx, fz = az - cz, A = dx * dx + dz * dz || 1;
      closest = Math.min(closest, Math.hypot(fx + dx * Math.max(0, Math.min(1, -(fx * dx + fz * dz) / A)), fz + dz * Math.max(0, Math.min(1, -(fx * dx + fz * dz) / A))));
      const B = 2 * (fx * dx + fz * dz), C = fx * fx + fz * fz - ringR * ringR, D = B * B - 4 * A * C; if (D <= 0) continue;
      for (const t of [(-B - Math.sqrt(D)) / (2 * A), (-B + Math.sqrt(D)) / (2 * A)]) {
        if (t <= 0 || t > 1) continue;
        const pt = [ax + dx * t, az + dz * t];
        if (!inside) { if (!entry) entry = { i, pt }; inside = true; } else { exit = { i, pt }; inside = false; }
      }
    }
    if (closest >= 1 || !entry || !exit) { out.push(l); continue; }
    any = true;
    out.push({ ...l, pts: [...l.pts.slice(0, entry.i), entry.pt] }, { ...l, id: `${l.id}_${l.id === 'main_road' ? 's' : 'e'}`, pts: [exit.pt, ...l.pts.slice(exit.i)] });
  }
  if (!any) return roads;
  const ring = []; for (let i = 0; i <= 40; i++) { const a = (i / 40) * Math.PI * 2; ring.push(i === 40 ? ring[0].slice() : [cx + Math.cos(a) * ringR, cz + Math.sin(a) * ringR]); } // last point identical to the first: the loop test compares exactly
  out.push({ id: 'chauraha_ring', width: ringW, pts: ring, kind: 'road' });
  return out;
}


/**
 * 5 Dec (art director: vehicles must not cross walls or pass through houses where there is no path). MOTOR GATE: lanes whose centre line passes
 * closer to a house wall than a vehicle can (half-width 0.7 m, 0.9 m on tractor-rig roads, + 0.2 m margin; tools/lane-wall-check.mjs measured
 * 0.22 to 0.8 m) carry no roaming motor traffic. The map is fixed, so the lane is gated, never moved. Each entry names a road and ONE point on
 * the offending lane (a road lane of that road, or a connector whose source lane is on that road, passing within 0.3 m of `at`). Only that
 * directed lane goes (its twin is the other side of the road and clears the wall); lanes left with no way on are pruned too (see applyMotorGate).
 * graph.noMotor lists the removed lanes; they stay in graph.lanes (flag lane.noMotor = true) but leave graph.roadLanes / connectors / lane.next.
 */
export const NO_MOTOR_LANES = [
  { road: '12_Outer lane, north', at: [673.4, -79.4], why: 'houses #37 / #38, 0.40 m' },
  { road: '13_Outer lane, east (tractor route)', at: [703.7, -68.8], why: 'house #89, 0.80 m, tractor-rig road needs 1.1 m' },
  { road: '15_edge_lane_sw', at: [474.8, 101.0], why: 'houses #312 #322 #333 #342 #350, 0.22 to 0.9 m along 40 m' },
  { road: 'inner_loop', at: [589.4, -34.2], why: 'house #432, 0.79 m' },
  { road: 'inner_loop', at: [623.9, -28.8], why: 'houses #18 / #19, 0.43 m' },
  { road: '13_Outer lane, east (tractor route)', at: [689.7, 68.4], why: 'connector at a join beside house #77, 0.29 m' },
  { road: 'inner_se', at: [622.26, 22.73], why: 'left-turn connector onto cross_road_e clips the Crockery signboard (new_sign#114), auto / tuk tuk -0.01 m; the right-turn connector beside it stays' },
];
const distToPts = (pts, x, z) => { let d = 1e9; for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], dx = b[0] - a[0], dz = b[1] - a[1], L2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / L2)); d = Math.min(d, Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t)); } return d; };
function applyMotorGate(g) {
  const gone = new Set();
  for (const e of NO_MOTOR_LANES) for (const l of g.lanes) {
    const road = l.kind === 'road' ? l.roadId : l.src?.roadId;
    if (road === e.road && distToPts(l.pts, e.at[0], e.at[1]) < 0.3) gone.add(l);
  }
  // prune: a lane with no way on, a connector whose source or target is gone, repeat until stable
  for (let changed = true; changed;) {
    changed = false;
    for (const l of g.lanes) {
      if (gone.has(l)) continue;
      if (l.kind === 'connector' && (gone.has(l.src) || gone.has(l.dst))) { gone.add(l); changed = true; continue; }
      if (l.kind === 'road' && l.next.length && l.next.every((c) => gone.has(c))) { gone.add(l); changed = true; }
    }
  }
  for (const l of g.lanes) { l.noMotor = gone.has(l); if (l.kind === 'road') l.next = l.next.filter((c) => !gone.has(c)); }
  g.roadLanes = g.roadLanes.filter((l) => !gone.has(l)); g.connectors = g.connectors.filter((l) => !gone.has(l));
  g.noMotor = [...gone];
  return g;
}

/**
 * 5 Dec RIG GATE (art director: no vehicle may intersect a building, wall or prop). The tractor + trolley rig is 6.6 m x 1.8 m and swings
 * +-0.2 rad, so it needs a lane at least RIG_MIN_W wide (the same 4.4 m the roamingTraffic.js spawn gate uses). lane.noRig = true marks every
 * lane (road or connector) the rig must never be on: narrower than RIG_MIN_W, or listed in NO_RIG_LANES (swept-box violations the audit
 * found on wide lanes), plus every lane that would leave the rig with no allowed way on (pruned like the motor gate) and every connector that
 * leads from or into a noRig lane. Other kinds are unaffected: noRig lanes stay in graph.roadLanes / connectors / lane.next.
 * graph.noRig lists them; rigNext(lane) is the list a rig may continue on (use it in pickConn); rigLaneOk(lane) is the spawn / placement test.
 */
export const RIG_MIN_W = 4.4;
export const NO_RIG_LANES = [ // { road, at: [x, z], why }: same matching as NO_MOTOR_LANES; why = worst swept-box gap of the rig (+-0.2 rad swing), tools/vehicle-intersection-audit.mjs
  { road: '13_Outer lane, east (tractor route)', at: [707.5, -74.5], why: 'one lane, signboards #95 #103 #76 (-0.11 m), Tailor, tubewell wall' },
  { road: '13_Outer lane, east (tractor route)', at: [687.9, 60.6], why: 'Mobile recharge shop, -0.09 m' },
  { road: 'ring_road', at: [541.7, -71.2], why: 'house #404, 0.00 m' },
  { road: 'ring_road', at: [528.0, 2.1], why: 'connector at Kirana #1, +0.01 m' },
  { road: 'ring_road', at: [672.7, -22.6], why: 'haveli wall, +0.05 m' },
  { road: 'chauraha_ring', at: [597.2, 10.2], why: 'connector at Tea stall wall, +0.07 m' },
  { road: 'ring_road', at: [676.9, -54.4], why: '5 Dec (Opus): 6.5 m radius bend (0.93 rad in 6 m); a rigid 6.6 m rig placed exactly on the lane sticks 0.19 m past the kerb (tools/vehicle-pass-check corner 0.54 m in motion)' },
  { road: 'ring_road', at: [536.8, 77.4], why: '5 Dec (Opus): same 6.5 m radius bend, rig corner 0.23 m past the kerb placed exactly on the lane' },
];
export const rigLaneOk = (lane) => !!lane && !lane.noRig;
export const rigNext = (lane) => (lane && lane.next ? lane.next.filter((c) => !c.noRig) : []);
function applyRigGate(g) {
  const bad = new Set();
  for (const l of g.lanes) if (l.width < RIG_MIN_W) bad.add(l);
  for (const e of NO_RIG_LANES) for (const l of g.lanes) {
    const road = l.kind === 'road' ? l.roadId : l.src?.roadId;
    if (road === e.road && distToPts(l.pts, e.at[0], e.at[1]) < 0.3) bad.add(l);
  }
  for (let changed = true; changed;) {
    changed = false;
    for (const l of g.lanes) {
      if (bad.has(l) || l.noMotor) continue;
      if (l.kind === 'connector' && (bad.has(l.src) || bad.has(l.dst))) { bad.add(l); changed = true; continue; }
      if (l.kind === 'road' && l.next.length && l.next.every((c) => bad.has(c))) { bad.add(l); changed = true; }
    }
  }
  for (const l of g.lanes) l.noRig = bad.has(l) || !!l.noMotor;
  g.noRig = g.lanes.filter((l) => l.noRig && !l.noMotor);
  return g;
}

const MERGE = 7;          // m: crossing / end events closer than this are one node
const T_TOL = 3;          // m: a road end this far beyond another road's edge still counts as meeting it
const STEP = 1;           // m: lane sample spacing
const JOIN_R = 2.5;       // m: junction radius of a plain two-road join (bend)

const P = (path, s) => { // centreline point at arc length s
  s = Math.max(0, Math.min(path.len, s));
  let i = 1; while (i < path.cum.length - 1 && path.cum[i] < s) i++;
  const a = path.pts[i - 1], b = path.pts[i], seg = path.cum[i] - path.cum[i - 1] || 1, t = (s - path.cum[i - 1]) / seg;
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
};
function project(path, x, z) { // nearest centreline point: { s, d }
  let best = { s: 0, d: 1e9 };
  for (let i = 1; i < path.pts.length; i++) {
    const a = path.pts[i - 1], b = path.pts[i], dx = b[0] - a[0], dz = b[1] - a[1], L2 = dx * dx + dz * dz || 1;
    const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / L2));
    const d = Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t);
    if (d < best.d) best = { s: path.cum[i - 1] + t * Math.sqrt(L2), d };
  }
  return best;
}
function segX(a, b, c, d) { // segment intersection params or null
  const r0 = b[0] - a[0], r1 = b[1] - a[1], q0 = d[0] - c[0], q1 = d[1] - c[1], den = r0 * q1 - r1 * q0;
  if (Math.abs(den) < 1e-9) return null;
  const t = ((c[0] - a[0]) * q1 - (c[1] - a[1]) * q0) / den, u = ((c[0] - a[0]) * r1 - (c[1] - a[1]) * r0) / den;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? { t, u } : null;
}
const cumOf = (pts) => { const c = [0]; for (let i = 1; i < pts.length; i++) c.push(c[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); return c; };

/** Position and heading on a lane at arc length s (clamped). */
export function sampleLane(lane, s) {
  s = Math.max(0, Math.min(lane.len, s));
  let i = 1; while (i < lane.cum.length - 1 && lane.cum[i] < s) i++;
  const a = lane.pts[i - 1], b = lane.pts[i], seg = lane.cum[i] - lane.cum[i - 1] || 1, t = (s - lane.cum[i - 1]) / seg;
  const tx = (b[0] - a[0]) / seg, tz = (b[1] - a[1]) / seg;
  return { x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t, tx, tz, yaw: Math.atan2(tx, tz) };
}
export const nodeOf = (lane, end) => (end ? lane.to : lane.from);

/** Round every polyline corner with a quadratic fillet (up to FILLET m each side) so lanes offset from it never fold back. */
const FILLET = 6;
function smoothPath(p) {
  const src = p.pts, closed = src.length > 2 && src[0][0] === src.at(-1)[0] && src[0][1] === src.at(-1)[1], pts = [src[0]];
  for (let i = 1; i < src.length - 1; i++) {
    const a = src[i - 1], b = src[i], c = src[i + 1], l1 = Math.hypot(b[0] - a[0], b[1] - a[1]), l2 = Math.hypot(c[0] - b[0], c[1] - b[1]);
    const d = Math.min(FILLET, l1 * 0.45, l2 * 0.45);
    if (d < 0.2) { pts.push(b); continue; }
    const p0 = [b[0] + (a[0] - b[0]) * d / l1, b[1] + (a[1] - b[1]) * d / l1], p2 = [b[0] + (c[0] - b[0]) * d / l2, b[1] + (c[1] - b[1]) * d / l2];
    for (let k = 0; k <= 8; k++) { const t = k / 8, u = 1 - t; pts.push([u * u * p0[0] + 2 * u * t * b[0] + t * t * p2[0], u * u * p0[1] + 2 * u * t * b[1] + t * t * p2[1]]); }
  }
  pts.push(src.at(-1));
  void closed; // a closed loop keeps its seam corner; the seam is a node, where connectors take over
  const cum = cumOf(pts);
  return { ...p, pts, cum, len: cum.at(-1), rawPts: src };
}

export function buildLaneGraph(roads) {
  const paths = buildRoamPaths(roads || withChauraha(getRoads())).map(smoothPath);
  // 1. events: road ends, X crossings, T meetings. ev = { pi, s, x, z, end }
  const ev = [];
  paths.forEach((p, pi) => { if (p.id === 'chauraha_ring') return; /* closed ring: its seam sits on the east arm's T node, a seam END event would average s to len / 2 */ ev.push({ pi, s: 0, x: p.pts[0][0], z: p.pts[0][1], end: true }); ev.push({ pi, s: p.len, x: p.pts.at(-1)[0], z: p.pts.at(-1)[1], end: true }); });
  for (let i = 0; i < paths.length; i++) for (let j = i + 1; j < paths.length; j++) {
    const A = paths[i], B = paths[j];
    for (let a = 1; a < A.pts.length; a++) for (let b = 1; b < B.pts.length; b++) {
      const h = segX(A.pts[a - 1], A.pts[a], B.pts[b - 1], B.pts[b]); if (!h) continue;
      const sa = A.cum[a - 1] + h.t * (A.cum[a] - A.cum[a - 1]), sb = B.cum[b - 1] + h.u * (B.cum[b] - B.cum[b - 1]), q = P(A, sa);
      ev.push({ pi: i, s: sa, x: q[0], z: q[1] }, { pi: j, s: sb, x: q[0], z: q[1] });
    }
  }
  paths.forEach((A, i) => [0, A.len].forEach((sEnd) => { // T: an end of A meets B's side
    const e = P(A, sEnd);
    paths.forEach((B, j) => {
      if (i === j) return;
      const pr = project(B, e[0], e[1]); if (pr.d > B.w / 2 + T_TOL) return;
      const q = P(B, pr.s); ev.push({ pi: j, s: pr.s, x: q[0], z: q[1] });
    });
  }));
  // 2. cluster events into nodes (union-find on distance, plus same-road closeness)
  const par = ev.map((_, i) => i), find = (i) => (par[i] === i ? i : (par[i] = find(par[i])));
  for (let i = 0; i < ev.length; i++) for (let j = i + 1; j < ev.length; j++) {
    const a = ev[i], b = ev[j];
    if (Math.hypot(a.x - b.x, a.z - b.z) < MERGE || (a.pi === b.pi && Math.abs(a.s - b.s) < MERGE)) par[find(i)] = find(j);
  }
  const groups = new Map(); ev.forEach((e, i) => { const r = find(i); if (!groups.has(r)) groups.set(r, []); groups.get(r).push(e); });
  const nodes = [];
  for (const g of groups.values()) {
    // prefer interior (through-road) points for the node position: that is where the crossing really is
    const inner = g.filter((e) => !e.end), src = inner.length ? inner : g;
    const node = { id: nodes.length, x: src.reduce((t, e) => t + e.x, 0) / src.length, z: src.reduce((t, e) => t + e.z, 0) / src.length, roads: [], at: new Map(), incoming: [], outgoing: [] };
    for (const e of g) { // one s per road at this node (average if several)
      const k = node.at.get(e.pi) || { sum: 0, n: 0, end: false, vals: [] }; k.sum += e.s; k.n++; k.vals.push(e.s); k.end = k.end || !!e.end; node.at.set(e.pi, k);
    }
    nodes.push(node);
  }
  // closed loops: the same road's two ends in one node -> split at both s = 0 and s = len (handled below via per-road stops)
  // 3. per road: sorted stops (node, s)
  const stops = paths.map(() => []);
  for (const n of nodes) for (const [pi, k] of n.at) {
    const p = paths[pi]; let s = k.sum / k.n;
    if (p.pts[0][0] === p.pts.at(-1)[0] && p.pts[0][1] === p.pts.at(-1)[1] && k.vals.some((v) => v < MERGE) && k.vals.some((v) => v > p.len - MERGE)) s = 0; // events either side of a closed road's seam are one node AT the seam (a plain average would land mid-road)
    if (p.pts[0][0] === p.pts.at(-1)[0] && p.pts[0][1] === p.pts.at(-1)[1] && (s < MERGE || s > p.len - MERGE)) { stops[pi].push({ n, s: 0 }, { n, s: p.len }); continue; }
    stops[pi].push({ n, s: Math.max(0, Math.min(p.len, s)) });
  }
  // node type and radius
  for (const n of nodes) {
    let through = 0, ends = 0, hw = 0;
    for (const [pi, k] of n.at) { const p = paths[pi], s = k.sum / k.n, loop = p.pts[0][0] === p.pts.at(-1)[0] && p.pts[0][1] === p.pts.at(-1)[1];
      if (!loop && (s < 0.5 || s > p.len - 0.5)) ends++; else through++; hw = Math.max(hw, p.w / 2); n.roads.push(p.id); }
    const arms = through * 2 + ends;
    n.arms = arms;
    n.type = arms === 1 ? 'end' : arms === 2 ? 'join' : ends === 0 ? 'X' : through >= 1 ? 'T' : 'Y';
    n.tEnds = through >= 1 ? ends : 0; // road ends meeting another road's side
    n.radius = arms === 1 ? hw : arms === 2 ? JOIN_R : hw + 1.5;
    delete n.at;
  }
  // 4. road lanes per segment, trimmed by the node radii
  const lanes = [], roadLanes = [];
  const mk = (o) => { o.id = lanes.length; o.next = []; lanes.push(o); return o; };
  paths.forEach((p, pi) => {
    const st = stops[pi].sort((a, b) => a.s - b.s);
    const off = p.w / 4;
    for (let k = 1; k < st.length; k++) {
      const A = st[k - 1], B = st[k]; if (B.s - A.s < 0.5) continue;
      let ra = A.n.radius, rb = B.n.radius; const room = B.s - A.s - 2;
      if (ra + rb > room) { const f = Math.max(0.1, room) / (ra + rb); ra *= f; rb *= f; }
      for (const dir of [1, -1]) {
        const s0 = A.s + ra, s1 = B.s - rb, pts = [];
        const n = Math.max(2, Math.ceil((s1 - s0) / STEP) + 1);
        for (let i = 0; i < n; i++) {
          const s = dir > 0 ? s0 + (s1 - s0) * i / (n - 1) : s1 - (s1 - s0) * i / (n - 1);
          const c = P(p, s), a = P(p, s - 0.5 * dir), b = P(p, s + 0.5 * dir);
          let fx = b[0] - a[0], fz = b[1] - a[1]; const l = Math.hypot(fx, fz) || 1; fx /= l; fz /= l;
          pts.push([c[0] + fz * off, c[1] - fx * off]); // left of travel
        }
        const lane = mk({ kind: 'road', roadId: p.id, dir, from: dir > 0 ? A.n : B.n, to: dir > 0 ? B.n : A.n, pts, cum: cumOf(pts), width: p.w, segS: [A.s, B.s] });
        lane.len = lane.cum.at(-1); lane.twin = null; roadLanes.push(lane);
        lane.from.outgoing.push(lane); lane.to.incoming.push(lane);
      }
      const L = roadLanes.slice(-2); L[0].twin = L[1]; L[1].twin = L[0];
    }
  });
  // 5. connectors at every node
  const connectors = [];
  const bez = (p0, t0, p3, t3, k) => {
    const c1 = [p0[0] + t0[0] * k, p0[1] + t0[1] * k], c2 = [p3[0] - t3[0] * k, p3[1] - t3[1] * k], pts = [];
    const n = Math.max(4, Math.ceil(Math.hypot(p3[0] - p0[0], p3[1] - p0[1]) / 0.5) + 6);
    for (let i = 0; i <= n; i++) { const t = i / n, u = 1 - t;
      pts.push([u * u * u * p0[0] + 3 * u * u * t * c1[0] + 3 * u * t * t * c2[0] + t * t * t * p3[0], u * u * u * p0[1] + 3 * u * u * t * c1[1] + 3 * u * t * t * c2[1] + t * t * t * p3[1]]); }
    return pts;
  };
  for (const n of nodes) for (const a of n.incoming) for (const b of n.outgoing) {
    const isU = b === a.twin;
    if (isU && n.type !== 'end') continue; // U-turns only at a true dead end
    const ea = sampleLane(a, a.len), sb = sampleLane(b, 0), p0 = [ea.x, ea.z], p3 = [sb.x, sb.z];
    const t0 = [ea.tx, ea.tz], t3 = [sb.tx, sb.tz];
    const cross = t0[0] * t3[1] - t0[1] * t3[0], dot = t0[0] * t3[0] + t0[1] * t3[1];
    // left of forward (fx, fz) is (fz, -fx): a turn to the left has t3 . left(t0) > 0
    const leftness = t3[0] * t0[1] - t3[1] * t0[0];
    const turn = isU ? 'uturn' : dot > Math.cos(Math.PI / 6) ? 'straight' : leftness > 0 ? 'left' : 'right';
    const d = Math.hypot(p3[0] - p0[0], p3[1] - p0[1]);
    const k = isU ? Math.max(1.2, a.width * 0.45) : Math.max(0.5, d * (turn === 'straight' ? 0.35 : 0.5));
    const pts = bez(p0, t0, p3, t3, k);
    const c = mk({ kind: 'connector', roadId: null, dir: 0, from: n, to: n, pts, cum: cumOf(pts), width: Math.min(a.width, b.width), turn, src: a, dst: b, cross });
    c.len = c.cum.at(-1); c.next = [b]; a.next.push(c); connectors.push(c);
  }
  for (const n of nodes) { n.incoming = n.incoming.slice(); n.outgoing = n.outgoing.slice(); }
  return applyRigGate(applyMotorGate({ nodes, lanes, roadLanes, connectors, paths }));
}

/** All lanes within r metres of (x, z): [{ lane, s, dist }], nearest first. Linear scan over lane samples (a few thousand points). */
export function lanesNear(graph, x, z, r = 5, kind = null) {
  const out = [];
  for (const lane of graph.lanes) {
    if (kind && lane.kind !== kind) continue;
    let best = null;
    for (let i = 1; i < lane.pts.length; i++) {
      const a = lane.pts[i - 1], b = lane.pts[i], dx = b[0] - a[0], dz = b[1] - a[1], L2 = dx * dx + dz * dz || 1;
      const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / L2)), d = Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t);
      if (!best || d < best.dist) best = { lane, s: lane.cum[i - 1] + t * Math.sqrt(L2), dist: d };
    }
    if (best && best.dist <= r) out.push(best);
  }
  return out.sort((p, q) => p.dist - q.dist);
}
/** Nearest lane to (x, z); with yaw given, only lanes heading within 90 deg of it. Road lanes only unless kind is null. */
export function nearestLane(graph, x, z, { yaw = null, kind = 'road', r = 1e9 } = {}) {
  for (const h of lanesNear(graph, x, z, r, kind)) {
    if (yaw === null) return h;
    const q = sampleLane(h.lane, h.s); if (Math.sin(yaw) * q.tx + Math.cos(yaw) * q.tz > 0) return h;
  }
  return null;
}
