/**
 * Never-stuck assist for the player's tractor (with or without trolley) and cycle (7 Dec, art director: "near the bazaar the tractor is
 * still completely stuck: no forward, no back, no sideways").
 *
 * Root cause (tools/bazaar-stuck-sweep.mjs, real bazaar colliders): a vehicle only turns in proportion to its speed, and main.js zeroes the
 * speed on every frame a wall shortens the step (properlyBlocked / head-on), so a 3.5 m tractor (6.6 m with the trolley) caught across a
 * 4 m market lane, or nosed between a stall and a shop front, re-accelerates from 0 every frame, creeps a few mm and turns ~0.05 rad/s:
 * it reads as frozen. The bicycle has the same trap in narrow gaps.
 *
 * The assist: while the player HOLDS an input and the body has made almost no progress for STALL_T seconds, each frame it tries a small
 * set of bounded creeps (what was asked first: along the heading + the steer turn, the turn alone, the heading alone, the heading's world-
 * axis parts = slide, then the other turn, the reverse, a side step) and takes the first that does not go deeper into anything
 * (clearFn: walls, raised zones, people, animals, other vehicles - supplied by the caller). If the body already overlaps something
 * (WEDGE, e.g. pushed in by a walker), it is eased out the shortest way at NUDGE m/s whether or not a key is held.
 * Allocation-free: fixed candidate table, one scratch state per body.
 *
 * Conventions: S = { x, z, yaw, speed, esc } (esc is created on first use); forward = (-sin yaw, -cos yaw) like vehicles.js.
 * clearFn(x, z, yaw) -> worst signed clearance (negative = inside); riseFn(x0, z0, x1, z1) -> true if that step climbs a kerb (optional).
 * opts: { creep m/s, turn rad/s, len (half length, for progress), wallsFn?(x, z, yaw) -> clearance vs WALLS only }. With wallsFn, a move must
 * also never go deeper into a wall on its own (else being half on an otla could be traded for a corner in a wall). Returns true if it moved.
 */
const STALL_T = 0.3, STALL_MOVE = 0.12, NUDGE = 0.8, WEDGE = -0.02;
// candidate: [heading part (x creep*dt*thrSign), turn part (x turn*dt*steerSign), side part (x creep*dt)]; steer 0 -> both turns are tried
const CANDS = [[1, 1, 0], [0, 1, 0], [1, 0, 0], [1, 0.5, 0], [0.5, 1, 0], [1, -1, 0], [0, -1, 0], [-1, 0, 0], [-1, -1, 0], [-1, 1, 0], [0, 0, 1], [0, 0, -1]];
// no steer held: straight on (and its slide) first, then the turns either way
const CANDS_STRAIGHT = [[1, 0, 0], [1, 1, 0], [1, -1, 0], [0, 1, 0], [0, -1, 0], [-1, 0, 0], [-1, -1, 0], [-1, 1, 0], [0, 0, 1], [0, 0, -1]];
const AX = [[1, 0], [0, 1]];

export function escapeStuck(S, dt, thr, steer, clearFn, opts, riseFn = null) {
  const e = S.esc || (S.esc = { t: 0, px: S.x, pz: S.z, pyaw: S.yaw, on: false });
  const h = Math.min(dt, 0.1), c0 = clearFn(S.x, S.z, S.yaw), wf = opts.wallsFn || null;
  wFloor = wf ? Math.min(wf(S.x, S.z, S.yaw), 0) - 1e-6 : -Infinity; wFn = wf;
  // wedged inside something: ease out the shortest way (16 directions, bounded step), no key needed
  if (c0 < WEDGE) {
    let bx = 0, bz = 0, best = c0, d = NUDGE * h;
    for (let i = 0; i < 16; i++) {
      const a = i * Math.PI / 8, x = S.x + Math.cos(a) * d, z = S.z + Math.sin(a) * d, c = clearFn(x, z, S.yaw);
      if (c > best + 1e-4 && !(riseFn && riseFn(S.x, S.z, x, z)) && !(wf && wf(x, z, S.yaw) < wFloor)) { best = c; bx = x - S.x; bz = z - S.z; }
    }
    if (best > c0) { S.x += bx; S.z += bz; S.speed = 0; e.fail = 0; return true; }
    if (freeSpotStep(S, e, h, clearFn, riseFn, wf)) return true; // locally no direction gets better (pinched between two overlaps): head for the nearest free pose
  } else e.fail = 0;
  const held = Math.abs(thr) > 0.1 || Math.abs(steer) > 0.1;
  if (!held) { e.t = 0; e.on = false; e.fail = 0; e.px = S.x; e.pz = S.z; e.pyaw = S.yaw; return false; }
  e.t += dt;
  if (e.t >= STALL_T) {
    const moved = Math.hypot(S.x - e.px, S.z - e.pz) + Math.abs(Math.atan2(Math.sin(S.yaw - e.pyaw), Math.cos(S.yaw - e.pyaw))) * opts.len;
    e.on = moved < STALL_MOVE * (e.t / STALL_T); // stalled over this window: assist; moving freely again: hand back
    e.t = 0; e.px = S.x; e.pz = S.z; e.pyaw = S.yaw;
  }
  if (!e.on) { e.fail = 0; e.goal = null; return false; }
  const ts = thr > 0.1 ? 1 : thr < -0.1 ? -1 : 0, ss = steer > 0.1 ? 1 : steer < -0.1 ? -1 : 0;
  const step = opts.creep * h, turn = opts.turn * h, floor = Math.min(c0, 0) - 1e-6;
  budget = BUDGET; // bounded work per frame even when nothing fits
  for (const [f, r, sd] of ss === 0 ? CANDS_STRAIGHT : CANDS) {
    if (f !== 0 && ts === 0 && sd === 0) continue; // no throttle: only turn in place / side step
    const fw = f * (ts || 1) * step, rt = -r * (ss || 1) * turn * (ts < 0 ? -1 : 1), yaw = S.yaw + rt, s = Math.sin(yaw), c = Math.cos(yaw);
    // forward (-sin, -cos); side = local x (cos, -sin)
    const dx = -s * fw + c * sd * step, dz = -c * fw - s * sd * step;
    if (try1(S, dx, dz, yaw, floor, clearFn, riseFn)) { e.fail = 0; return true; }
    if (f !== 0 && sd === 0) for (const [ax, az] of AX) { // the heading's world-axis parts: the slide along an axis-aligned wall
      const px = dx * ax, pz = dz * az;
      if (Math.abs(px) + Math.abs(pz) > 1e-6 && try1(S, px, pz, yaw, floor, clearFn, riseFn)) { e.fail = 0; return true; }
    }
  }
  // HARD GUARANTEE (7 Dec, cycle frozen again in a lane): every bounded creep failed while the player holds a key and the body has not moved
  // for STALL_T: after FAIL_T more seconds of that, glide to the nearest pose that touches nothing. Never leaves her frozen.
  e.fail = (e.fail || 0) + dt;
  if (e.fail >= FAIL_T) return freeSpotStep(S, e, h, clearFn, riseFn, wf);
  return false;
}

// nearest collision-free pose (rings 0.15 .. 3 m x 16 directions, the current heading first, then the heading turned either way, then
// 90 deg either way). Found once and kept as e.goal until reached, then the body glides to it at GLIDE m/s (a straight move: the goal itself
// is free, a thin wall on the way is acceptable, standing frozen is not). Allocation-free except the goal triple stored on e.
const FAIL_T = 0.15, GLIDE = 2.5, YAWS = [0, 0.4, -0.4, 1.2, -1.2, Math.PI / 2, -Math.PI / 2];
function freeSpotStep(S, e, h, clearFn, riseFn, wf) {
  if (!e.goal) {
    outer: for (let r = 0.15; r <= 3.01; r += r < 1 ? 0.15 : 0.25) {
      for (let k = 0; k < YAWS.length; k++) {
        const yaw = S.yaw + YAWS[k];
        for (let i = 0; i < 16; i++) {
          const a = i * Math.PI / 8, x = S.x + Math.cos(a) * r, z = S.z + Math.sin(a) * r;
          if (clearFn(x, z, yaw) < 0.005 || (wf && wf(x, z, yaw) < 0.005) || (riseFn && riseFn(S.x, S.z, x, z))) continue;
          e.goal = { x, z, yaw }; break outer;
        }
      }
    }
    if (!e.goal) return false; // enclosed: nothing within 3 m is free, nothing to do
  }
  const g = e.goal, dx = g.x - S.x, dz = g.z - S.z, d = Math.hypot(dx, dz), m = GLIDE * h;
  if (d <= m) { S.x = g.x; S.z = g.z; S.yaw = g.yaw; e.goal = null; e.fail = 0; e.t = 0; e.px = S.x; e.pz = S.z; e.pyaw = S.yaw; } else { S.x += dx / d * m; S.z += dz / d * m; S.yaw += Math.atan2(Math.sin(g.yaw - S.yaw), Math.cos(g.yaw - S.yaw)) * Math.min(1, m / d); }
  S.speed = 0;
  return true;
}

// bounded corrections tried round a candidate pose that touches something: a turn in a tight lane needs the body re-centred as it swings
const CORR = [0, 0.03, 0.08, 0.15], BUDGET = 260;
let budget = 0, wFloor = -Infinity, wFn = null;
function try1(S, dx, dz, yaw, floor, clearFn, riseFn) {
  for (const m of CORR) {
    for (let i = 0; i < (m ? 8 : 1); i++) {
      const x = S.x + dx + (m ? Math.cos(i * Math.PI / 4) * m : 0), z = S.z + dz + (m ? Math.sin(i * Math.PI / 4) * m : 0);
      if (--budget < 0) return false;
      if (clearFn(x, z, yaw) < floor) continue;
      if (wFn && wFn(x, z, yaw) < wFloor) continue;
      if (riseFn && riseFn(S.x, S.z, x, z)) continue;
      S.x = x; S.z = z; S.yaw = yaw; S.speed = 0;
      return true;
    }
  }
  return false;
}

/** Where a towed trolley sits for a tractor pose (x, z, yaw): hinge kept, swing clamped to +-45 deg (vehicles.js updateYawHinge). out = {x, z, yaw}.
 * hitchZ: tractor-local z of the hitch; hitchLocalZ: trolley-local z of its drawbar eye (both vehicles.js). */
export function trolleyPoseFor(x, z, yaw, trolleyYaw, hitchZ, hitchLocalZ, out) {
  const rel = Math.max(-Math.PI / 4, Math.min(Math.PI / 4, Math.atan2(Math.sin(trolleyYaw - yaw), Math.cos(trolleyYaw - yaw)))), ty = yaw + rel;
  out.x = x + hitchZ * Math.sin(yaw) - hitchLocalZ * Math.sin(ty); out.z = z + hitchZ * Math.cos(yaw) - hitchLocalZ * Math.cos(ty); out.yaw = ty;
  return out;
}
