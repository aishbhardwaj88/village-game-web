/**
 * The 1 Nov map's roads (docs/layout/village-plan-positions-2026-11-01.json `roads` and `lanes_and_tracks`), laid at the same
 * +MAP_SHIFT as the places (src/mapPlan.js), plus the kachcha tracks to the places the map left without a way in
 * (src/dirtTracks.js). Positions only: the surface is src/roadNetwork.js, which turns every centreline into ONE continuous
 * field (rounded bends, flat dead ends exactly at the map's end, merged junctions, wandering edge, a scuffed-earth band into the grass) and cuts it into
 * 4 streamed quadrants, one draw call each. Roads are ground-level, not solid. No kerbs (straight slabs cannot follow a
 * curve); village lanes carry their nali as a groove in the surface. The "To the city" boards and back-lane posts are src/mapGates.js.
 */
import * as THREE from 'three';
import { buildNetwork, networkMesh, stonesMesh, highwayMarksMesh, ROAD_KINDS } from './roadNetwork.js';
import { MAP_SHIFT, CHAURAHA, bendMapRoad } from './mapPlan.js';
import { dirtTrackLines } from './dirtTracks.js';
import { pt } from './anchors.js';
import MAP from '../docs/layout/village-plan-positions-2026-11-01.json';
import { isNewLayout, getRoads } from './layout/layout.js';

const kindOf = (type) => (type === 'back lane' ? 'back' : type.startsWith('farm') ? 'track' : type === 'front path' ? 'path' : 'lane');

/** Every polyline of the map: { id, w, kind, pts: [[x, z]...], closed, noDrain } in world metres (shift applied). */
export function mapRoadLines() {
  if (isNewLayout()) return newMapRoadLines();
  const lines = [];
  const add = (id, w, c, kind, closed, extra = {}) => {
    const pts = c.map(([x, z]) => [x + MAP_SHIFT.x, z + MAP_SHIFT.z]);
    if (closed && (pts[0][0] !== pts[pts.length - 1][0] || pts[0][1] !== pts[pts.length - 1][1])) pts.push(pts[0]);
    lines.push({ id, w, pts, kind, closed: !!closed, ...extra });
  };
  for (const [name, r] of Object.entries(MAP.roads)) add(name, r.width_m, bendMapRoad(name, r.centreline), name === 'highway' ? 'highway' : 'road', r.closed);
  MAP.lanes_and_tracks.forEach((l, i) => {
    // the kiln drive and the tractor route run through open country: no nali there
    const kind = kindOf(l.type) === 'lane' && /kiln|tractor/i.test(l.name) ? 'back' : kindOf(l.type);
    add(`${i}_${l.name}`, l.width_m, l.centreline, kind, l.closed, kind === 'back' && l.type === 'village lane' ? { tint: 0xab9470 } : {});
  });
  return lines;
}

/**
 * S7 (?layout=new): the approved 21 Nov map's roads (src/layout/layout.js getRoads, galis already trimmed short of the
 * buildings they lead to by tools/layout-pack.mjs). Same line format as the 1 Nov ones, so every reader keeps working.
 * The roundabout ring is left out here: ringArms() below lays it, exactly as today.
 */
function newMapRoadLines() {
  return getRoads().filter((r) => r.id !== 'chauraha_ring').map((r) => {
    const pts = r.pts.map((p) => p.slice());
    const closed = pts.length > 2 && pts[0][0] === pts[pts.length - 1][0] && pts[0][1] === pts[pts.length - 1][1];
    return { id: r.id, w: r.width, pts, kind: r.kind, closed, ...(r.kind === 'back' ? { tint: 0xab9470 } : {}) };
  });
}

/**
 * Two older lanes the map does not draw but the game still uses, laid into the same network (their own strip builders now
 * return empty groups): the wheat field's tractor loop (src/field.js TRACK_CORNERS: field centre +-60 x, +-45 z, 5 m) and
 * the stub from the north outer lane to the temple's west gate (src/temple.js TEMPLE_LANE_*). The stub's first point is
 * pulled onto the nearest road centreline so it starts in a junction, never in grass.
 */
function legacyLines() {
  const f = pt('field'), t = pt('temple');
  const loop = [[f.x - 60, f.z + 45], [f.x + 60, f.z + 45], [f.x + 60, f.z - 45], [f.x - 60, f.z - 45], [f.x - 60, f.z + 45]];
  const stub = [[t.x - 21, t.z + 1], [t.x - 13, t.z + 3], [t.x - 6, t.z - 1]];
  return [
    { id: 'field_track_loop', w: 5, pts: loop, kind: 'track', closed: true },
    { id: 'temple_lane', w: 4.5, pts: stub, kind: 'lane', joinStart: true },
  ];
}

/** Nearest point on any of `lines`' centrelines to p. */
function nearestOnLines(lines, p) {
  let best = null, bd = Infinity;
  for (const l of lines) for (let i = 1; i < l.pts.length; i++) {
    const [ax, az] = l.pts[i - 1], [bx, bz] = l.pts[i];
    const dx = bx - ax, dz = bz - az, L = dx * dx + dz * dz || 1;
    const t = Math.max(0, Math.min(1, ((p[0] - ax) * dx + (p[1] - az) * dz) / L));
    const q = [ax + t * dx, az + t * dz], d = Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (d < bd) { bd = d; best = q; }
  }
  return { q: best, d: bd };
}

/** Every line the surface is built from: the map's own, the dirt tracks and the two older lanes (all world metres). */
/**
 * The chauraha: the bent main_road and cross_road each pass straight through the milestone, so cut each at the ring
 * (its two halves end on the ring's centreline, never cross the island) and add the closed ring carriageway.
 */
// darker, cooler than the dirt around it so the four arms and the ring read as carriageway from above
const ARM_TINT = 0x6f695f;
function ringArms(lines) {
  const { x: cx, z: cz, ringR, ringW } = CHAURAHA;
  const out = [];
  for (const l of lines) {
    if (l.id !== 'main_road' && l.id !== 'cross_road') { out.push(l); continue; }
    let k = -1;
    for (let i = 1; i < l.pts.length; i++) {
      const [ax, az] = l.pts[i - 1], [bx, bz] = l.pts[i];
      const dx = bx - ax, dz = bz - az, t = ((cx - ax) * dx + (cz - az) * dz) / (dx * dx + dz * dz);
      if (t > 0 && t < 1 && Math.hypot(ax + t * dx - cx, az + t * dz - cz) < 0.5) k = i;
    }
    if (k < 0) { out.push(l); continue; }
    // each half stops where the MAP's own polyline crosses the ring centreline circle, so it stays on the map's road
    const cross = (p, q) => { // point on p->q at distance ringR from the centre (p outside, q inside)
      const dx = q[0] - p[0], dz = q[1] - p[1], fx = p[0] - cx, fz = p[1] - cz;
      const A = dx * dx + dz * dz, B = 2 * (fx * dx + fz * dz), C = fx * fx + fz * fz - ringR * ringR;
      const t = (-B - Math.sqrt(Math.max(0, B * B - 4 * A * C))) / (2 * A);
      return [p[0] + dx * t, p[1] + dz * t];
    };
    const out1 = (pts) => { const r = []; for (let i = 0; i < pts.length; i++) { const d = Math.hypot(pts[i][0] - cx, pts[i][1] - cz); if (d > ringR) r.push(pts[i]); else { if (r.length) r.push(cross(pts[i - 1], pts[i])); return r; } } return r; };
    const first = out1(l.pts.slice(0, k + 1)), second = out1(l.pts.slice(k - 1).reverse()).reverse();
    out.push({ ...l, tint: ARM_TINT, pts: first });
    out.push({ ...l, tint: ARM_TINT, id: `${l.id}_${l.id === 'main_road' ? 's' : 'e'}`, pts: second });
  }
  const ring = [];
  for (let i = 0; i <= 40; i++) { const a = (i / 40) * Math.PI * 2; ring.push([cx + Math.cos(a) * ringR, cz + Math.sin(a) * ringR]); }
  out.push({ id: 'chauraha_ring', w: ringW, pts: ring, kind: 'road', closed: true, tint: ARM_TINT });
  return out;
}

export function allRoadLines() {
  // ?layout=new: the approved map is the whole network (its farm tracks replace the old kachcha tracks, the field loop and the temple stub)
  if (isNewLayout()) return ringArms(mapRoadLines());
  const map = ringArms(mapRoadLines());
  const lines = [...map, ...dirtTrackLines().map((t) => ({ id: t.id, w: t.w, pts: t.pts, y: t.y, kind: t.w >= 3 ? 'track' : 'path' }))];
  for (const l of legacyLines()) {
    if (l.joinStart) {
      const { q, d } = nearestOnLines(map, l.pts[0]);
      if (q && d > 0.5) l.pts = [q, ...l.pts];
    }
    lines.push(l);
  }
  return lines;
}

/** Zone chunks: the map is ~500 x 400 m, so it streams in 4 quadrants split at x = MAP_SHIFT.x, z = 30. */
export const ROAD_CHUNKS = [
  { id: 'map_roads_nw', x: MAP_SHIFT.x - 130, z: -60, rect: { x0: -1e5, x1: MAP_SHIFT.x, z0: -1e5, z1: 30 } },
  { id: 'map_roads_ne', x: MAP_SHIFT.x + 130, z: -60, rect: { x0: MAP_SHIFT.x, x1: 1e5, z0: -1e5, z1: 30 } },
  { id: 'map_roads_sw', x: MAP_SHIFT.x - 130, z: 110, rect: { x0: -1e5, x1: MAP_SHIFT.x, z0: 30, z1: 1e5 } },
  { id: 'map_roads_se', x: MAP_SHIFT.x + 130, z: 110, rect: { x0: MAP_SHIFT.x, x1: 1e5, z0: 30, z1: 1e5 } },
];

let NET = null;
/** The one road network (built once, shared by the 4 chunks). */
export function mapRoadNetwork() {
  if (!NET) NET = buildNetwork(allRoadLines());
  return NET;
}

/** One merged mesh of the road surface inside `chunkId`'s quadrant. */
export function* createMapRoads(chunkId) {
  const group = new THREE.Group();
  group.name = chunkId;
  const chunk = ROAD_CHUNKS.find((c) => c.id === chunkId);
  const net = mapRoadNetwork();
  yield; // the shared network build (first chunk only) and the mesh build land on separate frames (10 Nov, S1)
  const mesh = chunk && networkMesh(net, chunk.rect, `${chunkId}_strips`);
  if (mesh) group.add(mesh);
  const marks = chunk && highwayMarksMesh(net, chunk.rect, `${chunkId}_highway_marks`);
  if (marks) group.add(marks);
  yield; // the stone scatter walks every line again; its own frame slice, same reason as the comment above
  const stones = chunk && stonesMesh(net, chunk.rect, `${chunkId}_stones`);
  if (stones) group.add(stones);
  return group;
}

/** Bounding radius of a chunk (for the zone manager). */
export const ROAD_CHUNK_RADIUS = 260;

/** Metres from (x, z) to the nearest road band of the approved map (round caps, the strict reading road-clearance.mjs uses). Negative = inside a band. */
let _bandSegs = null;
export function mapBandClearance(x, z) {
  if (!_bandSegs) { _bandSegs = []; for (const r of getRoads()) for (let i = 0; i + 1 < r.pts.length; i++) _bandSegs.push({ a: r.pts[i], b: r.pts[i + 1], half: (r.width || 4) / 2 }); }
  let best = 1e9;
  for (const s of _bandSegs) {
    const dx = s.b[0] - s.a[0], dz = s.b[1] - s.a[1], L2 = dx * dx + dz * dz || 1;
    const t = Math.max(0, Math.min(1, ((x - s.a[0]) * dx + (z - s.a[1]) * dz) / L2));
    best = Math.min(best, Math.hypot(x - (s.a[0] + dx * t), z - (s.a[1] + dz * t)) - s.half);
  }
  return best;
}

/**
 * 25 Nov (her order: ROADS MUST BE EMPTY). Metres from (x, z) to the DRAWN edge of the nearest map road: the band (width / 2) plus the
 * edge wander the surface draws past it (roadNetwork.js ROAD_KINDS amp x 1.4). Negative = on the road. Round caps (the stricter reading).
 * The scuffed apron past the wander (0.8 to 1.8 m of fading dirt) is ground colour, not road, and is not counted.
 */
export const ROAD_EMPTY_MARGIN = 0.6; // an object must stand at least this far beyond the drawn edge (25 Nov: 0.6 = 0.3 clear + the highway apron alpha 0.5 band that the drawn edge omits)
let _drawnSegs = null, _segGrid = null;
const APRON_A5 = { highway: 0.58, road: 0.42, lane: 0.31, back: 0.19, track: 0.46, path: 0.17 }; // metres past the band where the dusty apron is still alpha >= 0.5 (25 Nov re-scan model)
export function drawnRoadClearance(x, z) {
  if (!isNewLayout()) return 99; // the retired old layout keeps its own roads
  if (!_drawnSegs) { _drawnSegs = []; for (const r of getRoads()) { const k = ROAD_KINDS[r.kind] || ROAD_KINDS.lane; for (let i = 0; i + 1 < r.pts.length; i++) _drawnSegs.push({ a: r.pts[i], b: r.pts[i + 1], e: (r.width || 4) / 2 + Math.max(k.amp * 1.4, APRON_A5[r.kind] ?? 0.31) }); }
    { const { x: cx, z: cz, ringR, ringW } = CHAURAHA, kr = ROAD_KINDS.road; for (let i = 0; i < 40; i++) { const a0 = (i / 40) * Math.PI * 2, a1 = ((i + 1) / 40) * Math.PI * 2; _drawnSegs.push({ a: [cx + Math.cos(a0) * ringR, cz + Math.sin(a0) * ringR], b: [cx + Math.cos(a1) * ringR, cz + Math.sin(a1) * ringR], e: ringW / 2 + Math.max(kr.amp * 1.4, APRON_A5.road) }); } } /* 25 Nov: the chauraha ring is drawn from CHAURAHA, not from getRoads(), so it was invisible to every clearance test */ }
  let best = 1e9;
  // 6 Dec (second loading wait): the brute-force scan over every drawn segment took ~5.7 s of CPU right after Continue (scatter purge, birds, animals call it
  // thousands of times). A 30 m grid gives the same answer wherever a road is within 30 m (all callers compare against metres, not tens of metres).
  if (!_segGrid) { _segGrid = new Map(); const C = 30; for (const sg of _drawnSegs) { const x0 = Math.floor((Math.min(sg.a[0], sg.b[0]) - sg.e - C) / C), x1 = Math.floor((Math.max(sg.a[0], sg.b[0]) + sg.e + C) / C), z0 = Math.floor((Math.min(sg.a[1], sg.b[1]) - sg.e - C) / C), z1 = Math.floor((Math.max(sg.a[1], sg.b[1]) + sg.e + C) / C); for (let gx = x0; gx <= x1; gx++) for (let gz = z0; gz <= z1; gz++) { const k = gx * 100003 + gz; let a = _segGrid.get(k); if (!a) _segGrid.set(k, (a = [])); a.push(sg); } } }
  const cand = _segGrid.get(Math.floor(x / 30) * 100003 + Math.floor(z / 30));
  if (!cand) return 99;
  for (const s of cand) {
    const dx = s.b[0] - s.a[0], dz = s.b[1] - s.a[1], L2 = dx * dx + dz * dz || 1;
    const t = Math.max(0, Math.min(1, ((x - s.a[0]) * dx + (z - s.a[1]) * dz) / L2));
    best = Math.min(best, Math.hypot(x - (s.a[0] + dx * t), z - (s.a[1] + dz * t)) - s.e);
  }
  return best;
}
/**
 * Smallest slide s (metres, |s| <= maxMove) along the unit direction (dx, dz) that puts every probe point (an array of [x, z]) at least
 * ROAD_EMPTY_MARGIN beyond the drawn road edge. 0 when already clear, null when no slide within maxMove works. Positive and negative
 * slides are both tried; the smaller one wins (the negative one first on a tie).
 */
export function roadEmptySlide(probes, dx, dz, maxMove = 3, margin = ROAD_EMPTY_MARGIN) {
  const ok = (s) => probes.every(([x, z]) => drawnRoadClearance(x + dx * s, z + dz * s) >= margin);
  if (ok(0)) return 0;
  for (let m = 0.05; m <= maxMove + 1e-9; m += 0.05) for (const sg of [-1, 1]) if (ok(sg * m)) return sg * m;
  return null;
}

/**
 * Push (x, z) straight away from the nearest road until every probe (offsets [dx, dz] from (x, z), world axes) stands at least
 * ROAD_EMPTY_MARGIN beyond the drawn edge. Returns { x, z, moved } (moved = 0 when already clear) or null when more than maxMove is needed.
 */
export function roadEmptyPush(x, z, probes = [[0, 0]], maxMove = 3, margin = ROAD_EMPTY_MARGIN) {
  let ox = x, oz = z;
  for (let it = 0; it < 10; it++) {
    let worst = 1e9, wp = null;
    for (const [px, pz] of probes) { const c = drawnRoadClearance(ox + px, oz + pz); if (c < worst) { worst = c; wp = [ox + px, oz + pz]; } }
    if (worst >= margin) return { x: ox, z: oz, moved: Math.hypot(ox - x, oz - z) };
    const h = 0.15, gx = drawnRoadClearance(wp[0] + h, wp[1]) - drawnRoadClearance(wp[0] - h, wp[1]), gz = drawnRoadClearance(wp[0], wp[1] + h) - drawnRoadClearance(wp[0], wp[1] - h), gl = Math.hypot(gx, gz);
    if (gl < 1e-6) return null;
    const step = margin - worst + 0.03;
    ox += (gx / gl) * step; oz += (gz / gl) * step;
    if (Math.hypot(ox - x, oz - z) > maxMove) return null;
  }
  return null;
}

/** Street-lamp legs along the map's village lanes: polylines cut into straight chunks of at most 36 m, each { id, a, b, w, len }. Back lanes, farm tracks and front paths get none. */
export function mapLampLegs() {
  const legs = [];
  // ?layout=new: lamps along the approved map's village lanes (outer lanes, inner lanes, the west edge lane); galis and tracks get none
  const src = isNewLayout()
    ? getRoads().filter((r) => r.kind === 'lane').map((r) => ({ type: 'village lane', width_m: r.width, centreline: r.pts.map(([x, z]) => [x - MAP_SHIFT.x, z - MAP_SHIFT.z]) }))
    : MAP.lanes_and_tracks;
  src.forEach((l, li) => {
    if (l.type !== 'village lane') return;
    const pts = l.centreline.map(([x, z]) => ({ x: x + MAP_SHIFT.x, z: z + MAP_SHIFT.z }));
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i];
      const len = Math.hypot(b.x - a.x, b.z - a.z);
      const n = Math.ceil(len / 36);
      for (let k = 0; k < n; k++) {
        const f0 = k / n, f1 = (k + 1) / n;
        const from = { x: a.x + (b.x - a.x) * f0, z: a.z + (b.z - a.z) * f0 };
        const to = { x: a.x + (b.x - a.x) * f1, z: a.z + (b.z - a.z) * f1 };
        legs.push({ id: `${li}_${i}_${k}`, a: from, b: to, w: l.width_m, len: len / n });
      }
    }
  });
  return legs;
}
