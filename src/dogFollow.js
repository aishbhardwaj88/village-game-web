/**
 * 5 Dec (Q10, art director): how a dog keeps company with an owner on a cycle (or on foot). Pure JS, no three.js, no browser:
 * src/cyclistEvents.js (the pariah that chases the cyclist) and src/playerPet.js (the family dog) both drive it, and
 * tools/dog-follow-sim.mjs runs this very file against scripted rides.
 *
 * WHERE: beside or just behind the owner's REAR WHEEL. Target = rear wheel + ALONG m along the heading (-0.5..-2.5, default -1.5)
 *   + SIDE m across (1.0..1.5, default 1.25), the side flips every few seconds (it crosses BEHIND the wheel, never in front).
 * NEVER IN FRONT: the forbidden cone is every point more than CONE_FWD (-0.3 m) ahead of the rear wheel with |lateral| < CONE_LAT (2.5 m).
 *   After every step the dog is pushed out of it (back to the cone's rear edge), so it can neither pass the front wheel nor cross its path.
 * SPEED: it runs the owner's velocity plus a catch-up term, capped at RATIO x the owner's speed (never below FLOOR m/s so it can
 *   rejoin a halted owner), with limited acceleration, and it turns no faster than a dog can at that speed (fast = wide turns).
 *   It teleports only when more than TELEPORT (25 m) away.
 * GAIT: walk / trot / gallop by speed (hysteresis), the leg cycle advances distance / stride per second, so the stride RATE is
 *   proportional to the ground speed inside a gait and the feet do not skate. Stopped: pant, then sit.
 * The caller supplies `move(pos, dx, dz)` (the game's resolveMove, so walls and people still stop the dog).
 */
import * as agents from './agents.js';

const _pq = [];
/** Chebyshev distance from (x, z) to the nearest vehicle body: roaming traffic (window.__traffic) and registry bodies of kind 'vehicle'
 *  (the scripted tractor, parked / player vehicles); 99 = none near. The owner's own cycle is kind 'player', so it is never counted. */
export function vehBodyDist(x, z) {
  let m = 99;
  const src = typeof window !== 'undefined' && window.__traffic && window.__traffic.vehicles, list = typeof src === 'function' ? src() : src;
  if (list) for (const v of list) { const px = v.pos ? v.pos.x : v.x, pz = v.pos ? v.pos.z : v.z; if (px === undefined) continue; const dx = x - px, dz = z - pz; if (dx * dx + dz * dz > 400) continue; const h = v.heading !== undefined ? v.heading : (v.yaw || 0), sn = Math.sin(h), cs = Math.cos(h); m = Math.min(m, Math.max(Math.abs(dx * cs - dz * sn) - (v.halfWid || 0.5), Math.abs(dx * sn + dz * cs) - (v.halfLen || 1))); }
  agents.near(x, z, 12, _pq);
  for (const e of _pq) if (e.kind === 'vehicle') m = Math.min(m, Math.max(Math.abs(x - e.x), Math.abs(z - e.z)) - e.r);
  return m;
}
/** the dog in the shared registry (so every other vehicle yields to it); `owned` = it is the hero's own follower: the hero's hard guard skips it */
export function putDog(id, kind, d, r, owned) {
  agents.setOwnerFollower(id, !!owned);
  const still = d.speed < 0.05;
  agents.put(id, kind, d.pos.x, d.pos.z, r, still ? 0 : Math.sin(d.yaw) * d.speed, still ? 0 : Math.cos(d.yaw) * d.speed, still);
}

export const DOG = {
  SCALE: 1.4,                   // the real dog scan (public/assets/animals/dog.glb, aspect H/L 0.549) is baked 1.8 m long by src/realAnimals.js (doubled 7 Dec, was 0.9), x 1.4: ~2.5 m nose to tail tip, head top ~1.4 m (the cyclist chase dog; was 1.26 m)
  REAR: 0.52,                   // owner origin to the cycle's rear axle (src/playerCycle.js RZ)
  ALONG: -1.5, ALONG_MIN: -2.5, ALONG_MAX: -0.5, // metres along the heading from the rear wheel
  SIDE: 1.25, SIDE_MIN: 1.0, SIDE_MAX: 1.5,
  CONE_FWD: -0.3, CONE_LAT: 2.5, // forbidden front cone
  RATIO: 1.4, FLOOR: 3.0, TELEPORT: 25,
  ACCEL: 7, DECEL: 11, K_CATCH: 2.2,
  SWITCH_EVERY: [6, 10],        // seconds between flipping sides (only while the owner is moving)
  STRIDE: { walk: 0.7, trot: 1.2, gallop: 2.4 }, // metres of ground per leg cycle
  AMP: { walk: 0.41, trot: 0.75, gallop: 1.0 }, // leg swing amplitude (rad)
  TROT_UP: 1.6, TROT_DOWN: 1.3, GALLOP_UP: 4.8, GALLOP_DOWN: 4.0, // gait switch speeds (m/s)
  PANT_AFTER: 0.5, SIT_AFTER: 3.5,
  VEH_CLEAR: 0.7,               // metres kept from any other vehicle body
};

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
// 0.5 sine + 0.5 triangle wave: a near constant swing speed keeps the planted foot nearer to the ground speed than a pure sine
const tri = (p) => { const f = p - Math.floor(p); return f < 0.5 ? 4 * f - 1 : 3 - 4 * f; };
const swingWave = (p) => 0.5 * Math.sin(2 * Math.PI * p) + 0.5 * tri(p + 0.25);
const PHASE = { // leg phase offsets [FL, FR, HL, HR]
  walk: [0, 0.5, 0.75, 0.25], trot: [0, 0.5, 0.5, 0], gallop: [0, 0.12, 0.55, 0.67],
};

export function createDogFollow({ pos, yaw = 0, side = 1, rear = DOG.REAR, move: rawMove, rng = Math.random, scale = 1, strideScale = 1, floor = DOG.FLOOR } = {}) {
  // pos: any {x, z} (a THREE.Vector3 works). move(pos, dx, dz): move it through the game's collision resolver.
  const d = {
    pos, yaw, rear, speed: 0, side, sideT: 0, nextSwitch: DOG.SWITCH_EVERY[0] + rng() * (DOG.SWITCH_EVERY[1] - DOG.SWITCH_EVERY[0]),
    phase: 0, gait: 'idle', rate: 0, idleT: 0, sit: 0, pant: 0, yawRate: 0, ownerSpeed: 0, hx: Math.sin(yaw), hz: Math.cos(yaw),
    along: DOG.ALONG, lat: 0, fwd: 0, lag: 0, teleports: 0, clamps: 0, vehHolds: 0, sideLock: 0, ownerYawRate: 0, tailT: 0,
  };
  const rel = { fwd: 0, lat: 0 };
  // every move goes through the game's collision resolver, then never ends nearer than VEH_CLEAR to another vehicle body than it started
  const move = (p, dx, dz) => {
    const x0 = p.x, z0 = p.z, c0 = vehBodyDist(x0, z0);
    if (rawMove) rawMove(p, dx, dz); else { p.x += dx; p.z += dz; }
    if (c0 > 90 && vehBodyDist(p.x, p.z) > 90) return;
    const bad = (x, z) => { const c1 = vehBodyDist(x, z); return c1 < DOG.VEH_CLEAR && c1 < c0 - 1e-3; };
    if (!bad(p.x, p.z)) return;
    // into a vehicle body: slide along it (one axis at a time), else stand until it has gone
    p.x = x0; p.z = z0;
    for (const [ax, az] of [[dx, 0], [0, dz]]) {
      if (Math.abs(ax) + Math.abs(az) < 1e-6) continue;
      if (rawMove) rawMove(p, ax, az); else { p.x += ax; p.z += az; }
      if (!bad(p.x, p.z)) { d.vehHolds++; return; }
      p.x = x0; p.z = z0;
    }
    d.speed = Math.min(d.speed, 0.3); d.vehHolds++;
  };
  /** position of (x, z) in the owner's rear-wheel frame (fwd along the heading, lat to the right) */
  function relTo(owner, x, z) {
    const rx = owner.x - owner.hx * d.rear, rz = owner.z - owner.hz * d.rear;
    const dx = x - rx, dz = z - rz;
    rel.fwd = dx * owner.hx + dz * owner.hz; rel.lat = dx * owner.hz - dz * owner.hx; // right = (hz, -hx)
    return rel;
  }
  d.relTo = relTo;
  /** heading, speed and the move for one frame: head for the desired velocity (dvx, dvz) of magnitude `want` */
  function drive(dt, dvx, dvz, want, restYaw) {
    // 4. heading: turn toward the desired direction no faster than a dog can at this speed
    let target = want;
    if (want > 0.05) {
      const dirYaw = Math.atan2(dvx, dvz), err = wrap(dirYaw - d.yaw);
      const wmax = 11 / (1 + 0.45 * d.speed); // rad/s: quick on the spot, wide at speed
      const turn = clamp(err * 9, -wmax, wmax) * dt;
      d.yaw = wrap(d.yaw + turn); d.yawRate = turn / dt;
      const c = Math.cos(err);
      target = want * (c > 0 ? 0.35 + 0.65 * c : 0.35 * Math.max(0.2, 1 + c)); // slow into a sharp turn, never freeze
      if (d.speed < 0.4 && Math.abs(err) > 1.0) target = Math.min(target, 0.6); // pivot first when starting from rest
    } else {
      d.yawRate *= 0.8;
      if (d.speed < 0.2) { const err = wrap(restYaw - d.yaw); d.yaw = wrap(d.yaw + clamp(err * 4, -3, 3) * dt); }
    }
    // 5. smooth speed change
    const dv = target - d.speed;
    d.speed += clamp(dv, -DOG.DECEL * dt, DOG.ACCEL * dt);
    // (8 Dec: no snap to 0 here: the clamp above already reaches target 0 exactly, a snap added up to 1.2 m/s2 over DECEL)
    // 6. move along the heading (the game's collision resolver does the walls and people)
    const mx = Math.sin(d.yaw) * d.speed * dt, mz = Math.cos(d.yaw) * d.speed * dt;
    if (move) move(d.pos, mx, mz); else { d.pos.x += mx; d.pos.z += mz; }
  }
  function gaitStep(dt, sp) {
    // 8. gait + leg cycle (rate = ground speed / stride, so no skating)
    const v = d.speed;
    if (v < 0.12) d.gait = 'idle';
    else if (d.gait === 'gallop') { if (v < DOG.GALLOP_DOWN) d.gait = 'trot'; }
    else if (v > DOG.GALLOP_UP) d.gait = 'gallop';
    else if (d.gait === 'trot') { if (v < DOG.TROT_DOWN) d.gait = 'walk'; }
    else if (v > DOG.TROT_UP) d.gait = 'trot';
    else d.gait = 'walk';
    d.rate = d.gait === 'idle' ? 0 : v / (DOG.STRIDE[d.gait] * strideScale);
    d.phase = (d.phase + d.rate * dt) % 1;
    // 9. stop: pant, then sit
    if (v < 0.12 && sp < 0.3) d.idleT += dt; else d.idleT = 0;
    const pantT = d.idleT > DOG.PANT_AFTER ? 1 : 0, sitT = d.idleT > DOG.SIT_AFTER ? 1 : 0;
    d.pant += (pantT - d.pant) * (1 - Math.exp(-4 * dt));
    d.sit += (sitT - d.sit) * (1 - Math.exp(-(sitT ? 3 : 8) * dt));
  }
  /** walk / run to a fixed point (going home): no owner, so no cone */
  d.goTo = function goTo(dt, tx, tz, vmax) {
    dt = Math.min(dt, 0.1);
    const ex = tx - d.pos.x, ez = tz - d.pos.z, dist = Math.hypot(ex, ez);
    const want = dist < 0.4 ? 0 : Math.min(vmax, Math.max(0.8, dist * 2.2));
    drive(dt, ex, ez, want, d.yaw);
    gaitStep(dt, 0);
    d.tailT += dt;
    return dist < 0.4;
  };
  function step(dt, owner) {
    // owner: { x, z, hx, hz (unit heading), speed (planar, >= 0) }
    if (!(dt > 0)) return d;
    dt = Math.min(dt, 0.1);
    const sp = Math.max(0, owner.speed);
    d.ownerSpeed = sp;
    const rwx = owner.x - owner.hx * d.rear, rwz = owner.z - owner.hz * d.rear, rxn = owner.hz, rzn = -owner.hx;
    // 0. owner turn rate; in a hard turn the dog takes the OUTSIDE of the bend (the inside is where the cone swings onto it)
    { const oy = Math.atan2(owner.hx, owner.hz); const yr = d.oy === undefined ? 0 : wrap(oy - d.oy) / dt; d.oy = oy; d.ownerYawRate += (yr - d.ownerYawRate) * (1 - Math.exp(-10 * dt)); }
    d.sideLock -= dt;
    if (Math.abs(d.ownerYawRate) > 0.45 && sp > 1.5 && d.sideLock <= 0 && d.side === Math.sign(d.ownerYawRate)) { d.side = -d.side; d.sideT = 0; d.sideLock = 2.5; }
    // 1. side flip (only on the move), the dog drops back while it crosses behind the wheel
    if (sp > 1.5) d.sideT += dt;
    const crossing = d.sideT >= d.nextSwitch;
    if (crossing) {
      // flip once the dog is well behind; until then the target sits on the centre line behind the wheel
      relTo(owner, d.pos.x, d.pos.z);
      if (rel.fwd < -1.4) { d.side = -d.side; d.sideT = 0; d.nextSwitch = DOG.SWITCH_EVERY[0] + rng() * (DOG.SWITCH_EVERY[1] - DOG.SWITCH_EVERY[0]); }
    }
    // a vehicle body beside the dog's spot: take the other side if that one is clearer
    if (d.sideLock <= 0 && !crossing) {
      const sx = (sd) => vehBodyDist(rwx + owner.hx * DOG.ALONG * scale + rxn * sd * DOG.SIDE * scale, rwz + owner.hz * DOG.ALONG * scale + rzn * sd * DOG.SIDE * scale);
      if (sx(d.side) < DOG.VEH_CLEAR + 0.3 && sx(-d.side) > sx(d.side)) { d.side = -d.side; d.sideT = 0; d.sideLock = 2; }
    }
    const along = (crossing ? DOG.ALONG_MIN + 0.3 : DOG.ALONG) * scale;
    const lat = (crossing ? 0 : d.side * DOG.SIDE) * scale;
    const tx = rwx + owner.hx * along + rxn * lat, tz = rwz + owner.hz * along + rzn * lat;
    d.along = along; d.lat = lat;
    // 2. teleport only when really far
    let ex = tx - d.pos.x, ez = tz - d.pos.z, dist = Math.hypot(ex, ez);
    if (dist > DOG.TELEPORT) {
      d.pos.x = tx; d.pos.z = tz; d.teleports++; d.speed = sp; d.yaw = Math.atan2(owner.hx, owner.hz); ex = ez = 0; dist = 0;
    }
    // 2b. a dog that is AHEAD of the rear wheel (it started in front, or the owner turned toward it) never cuts across the cone: first out sideways
    //     beyond the cone, then back along its edge, and only then in to its spot behind the wheel
    {
      const cf0 = DOG.CONE_FWD * scale, cl0 = DOG.CONE_LAT * scale;
      relTo(owner, d.pos.x, d.pos.z);
      if (rel.fwd > cf0 - 0.35 && Math.abs(rel.lat) < cl0 + 1.2) {
        const sg = Math.abs(rel.lat) > 0.1 ? Math.sign(rel.lat) : d.side;
        const wf = Math.abs(rel.lat) < cl0 + 0.25 ? rel.fwd : cf0 - 0.9, wl = sg * (cl0 + 0.55);
        ex = rwx + owner.hx * wf + rxn * wl - d.pos.x; ez = rwz + owner.hz * wf + rzn * wl - d.pos.z; dist = Math.hypot(ex, ez);
      }
    }
    // 3. desired velocity: the owner's own velocity + a pull to the target spot, capped at RATIO x owner speed
    const vmax = Math.max(DOG.RATIO * sp, floor);
    let dvx = owner.hx * sp + ex * DOG.K_CATCH, dvz = owner.hz * sp + ez * DOG.K_CATCH;
    let want = Math.hypot(dvx, dvz);
    if (sp < 0.3 && dist < 0.35) want = 0;
    else if (sp < 0.3) want = Math.min(want, Math.max(0.8, dist * 2.2));
    if (want > vmax) want = vmax;
    drive(dt, dvx, dvz, want, Math.atan2(owner.hx, owner.hz));
    // 7. forbidden front cone: push back out (the cone's rear edge), never allowed to stay
    relTo(owner, d.pos.x, d.pos.z);
    const cf = DOG.CONE_FWD * scale, cl = DOG.CONE_LAT * scale;
    if (rel.fwd > cf && Math.abs(rel.lat) < cl) {
      const back = rel.fwd - cf, outL = cl - Math.abs(rel.lat);
      let px, pz;
      if (back <= outL + 0.4) { px = -owner.hx * back; pz = -owner.hz * back; } // straight back along the heading
      else { const s = rel.lat >= 0 ? 1 : -1; px = rxn * s * outL; pz = rzn * s * outL; }
      if (move) move(d.pos, px, pz); else { d.pos.x += px; d.pos.z += pz; }
      relTo(owner, d.pos.x, d.pos.z);
      if (rel.fwd > cf && Math.abs(rel.lat) < cl) { // a wall held it in the cone: stand it just behind the wheel, on the free side
        d.pos.x = rwx + owner.hx * (cf - 0.7) + rxn * d.side * 1.2; d.pos.z = rwz + owner.hz * (cf - 0.7) + rzn * d.side * 1.2; relTo(owner, d.pos.x, d.pos.z);
      }
      d.clamps++;
    }
    d.fwd = rel.fwd; d.lat = rel.lat; d.lag = -rel.fwd;
    gaitStep(dt, sp);
    d.tailT += dt;
    return d;
  }
  d.step = step;
  return d;
}

/** Pose numbers for the rig (src/dogRig.js) or any skinned clip: pure function of the follower state `d` and the clock `t` (s). */
export function dogPose(d, t, out = {}) {
  const run = d.gait !== 'idle', g = run ? d.gait : 'trot';
  const amp = DOG.AMP[g] * (run ? 1 : 0);
  const ph = PHASE[g], p = d.phase;
  out.legs = out.legs || [{ swing: 0, lift: 0 }, { swing: 0, lift: 0 }, { swing: 0, lift: 0 }, { swing: 0, lift: 0 }];
  for (let i = 0; i < 4; i++) {
    const q = p + ph[i], w = swingWave(q), L = out.legs[i];
    L.swing = amp * w * (i < 2 ? 1 : 0.9);
    // the leg shortens (knee flex) while it swings forward (swing angle rising = foot moving forward = recovery stroke)
    const dw = swingWave(q + 0.01) - swingWave(q - 0.01);
    L.lift = run ? clamp(dw * 22, 0, 1) * (g === 'gallop' ? 0.2 : 0.14) : 0;
  }
  const spdK = clamp(d.speed / 7, 0, 1);
  const tw = 2 * Math.PI * p;
  out.bob = run ? (g === 'gallop' ? 0.045 * Math.abs(Math.sin(tw)) : g === 'trot' ? 0.018 * Math.abs(Math.sin(tw * 2)) : 0.008 * Math.sin(tw * 2)) : 0;
  out.pitch = run ? (g === 'gallop' ? 0.1 * Math.sin(tw + 0.6) : g === 'trot' ? 0.02 * Math.sin(tw * 2) : 0.01 * Math.sin(tw)) : 0;
  out.roll = clamp(-d.yawRate * Math.max(0.3, d.speed) * 0.045, -0.3, 0.3); // lean into the turn (right turn = positive yawRate = lean right)
  out.headPitch = (run ? -0.6 * out.pitch + 0.04 * Math.sin(tw * 2 + 1) : 0) + (d.pant > 0.05 ? -0.12 * d.pant + 0.02 * Math.sin(t * 9) * d.pant : 0); // head stays level against the body rock; up and open when panting
  out.tailYaw = Math.sin(t * (run ? 7 : 5.5)) * (run ? 0.25 + 0.2 * spdK : 0.5);
  out.tailPitch = run ? 0.25 + 0.5 * spdK : 0.15;
  out.pantAmp = d.pant * (0.5 + 0.5 * Math.sin(t * 22)) * 0.5 + d.pant * 0.5;
  out.sit = d.sit;
  out.rate = d.rate;
  return out;
}
