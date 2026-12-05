#!/usr/bin/env node
// HERO STUCK sim (Q1, 5 Dec 2026, art director P0: the cycle stops on an empty road, will not move or turn after a hit, the hero cannot
// move near far-away vehicles). Pure node. Drives the REAL src/playerVehicleGuard.js (collectObstacles, limitSpeed, keepOut), the real
// agents registry, src/noVehicle.js zones + STEP_LIMIT, and the real wall resolvers, in a per-frame loop that mirrors main.js stepCycle()
// (speed / handlebar / push-turn / limitSpeed / move / slide / keepOut / head-on bounce) and the on-foot movePlayerBy().
//   node tools/hero-stuck-sim.mjs     exit 1 on any failure
// NOT covered: terrain height (riseBlocked needs groundHeightAt, browser only), the real static colliders, camera-follow heading.
import { resolveOrientedMove, resolveMove } from '../src/movement.js';
import { resolveOrientedCollisions, orientedFootprintBox, vehicleSolidBoxes } from '../src/collision.js';
import { HARD, collectObstacles, limitSpeed, keepOut, zoneBoxes, brakeCap } from '../src/playerVehicleGuard.js';
import { STEP_LIMIT } from '../src/noVehicle.js';
import * as agents from '../src/agents.js';
import MAP from '../src/layout/mapData.json' with { type: 'json' };

const DT = 1 / 60;
// main.js cycle constants (src/main.js 276-291)
const TOP = 25 / 3.6, PUSH_A = 6, ROLL_A = 2, COAST = TOP / 5, BRAKE = TOP / 0.8, HW = 0.3, HL = 0.9, WB = 1.1, PUSH_TURN = 70 * Math.PI / 180, REV = 1.2, BAR_IN = 0.12, BAR_OUT = 0.2;
const accelAt = (v) => Math.max(ROLL_A, PUSH_A - (PUSH_A - ROLL_A) * Math.max(0, v) / TOP);
const turnR = (v) => { v = Math.abs(v); return v <= 1.5 ? 2.2 : v <= 7.5 ? 2.2 + (v - 1.5) * (0.8 / 6) : 3 + (v - 7.5) * 0.75; };

let fails = 0; const log = [];
const check = (ok, name, msg) => { if (!ok) { fails++; log.push(`FAIL ${name}: ${msg}`); } else log.push(`ok   ${name}`); };

/** one cycle frame, mirroring main.js stepCycle (guard parts verbatim in order) */
function stepCycle(S, dt, pedal, steer, W) {
  const v0 = S.speed;
  if (pedal > 0.1) { const top = TOP * Math.min(1, pedal); if (S.speed < top) S.speed = Math.min(top, S.speed + (S.speed < 0 ? BRAKE : accelAt(S.speed)) * dt); else S.speed = Math.max(top, S.speed - COAST * 2 * dt); }
  else if (pedal < -0.1) { if (S.speed > 0) S.speed = Math.max(0, S.speed - BRAKE * dt); else S.speed = Math.max(-REV * Math.min(1, -pedal), S.speed - (REV / 0.4) * dt); }
  else if (S.speed > 0) S.speed = Math.max(0, S.speed - COAST * dt); else S.speed = Math.min(0, S.speed + 3 * dt);
  const obst = collectObstacles(S.x, S.z, 14, W.roam || null, []);
  S.speed = limitSpeed(S.speed, dt, S.x, S.z, S.h, HL, HW, obst, v0);
  const barMax = Math.atan(WB / turnR(S.speed)), want0 = Math.max(-1, Math.min(1, steer)) * barMax;
  const tin = Math.abs(want0) > 1e-3 && (Math.sign(want0) === Math.sign(S.bar) || Math.abs(S.bar) < 1e-3) && Math.abs(want0) >= Math.abs(S.bar);
  S.bar += (want0 - S.bar) * (1 - Math.exp(-3 * dt / (tin ? BAR_IN : BAR_OUT))); S.bar = Math.max(-barMax, Math.min(barMax, S.bar));
  const push = Math.max(0, 1 - Math.abs(S.speed) / 1.2), yr = (S.speed / WB) * Math.tan(S.bar) + push * PUSH_TURN * (S.bar / barMax);
  S.h += -yr * dt;
  const boxes = (W.walls || []).concat(W.zones ? zoneBoxes(S.x, S.z, HL, STEP_LIMIT.cycle) : []);
  const wallFn = (q) => resolveOrientedCollisions(q, S.h, HW, HL, boxes);
  if (Math.abs(yr * dt) > 1e-6) { resolveOrientedCollisions(S, S.h, HW, HL, boxes); keepOut(S, S.h, HW, HL, obst, wallFn, S.x, S.z); }
  const sx = Math.sin(S.h), cz = Math.cos(S.h), want = S.speed * dt;
  S.contact = null;
  if (Math.abs(want) > 1e-6) {
    const bx = S.x, bz = S.z;
    resolveOrientedMove(S, S.h, sx * want, cz * want, HW, HL, boxes);
    if (((S.x - bx) * sx + (S.z - bz) * cz) / want < 0.95) {
      let best = { x: S.x, z: S.z }, bestP = (best.x - bx) * sx + (best.z - bz) * cz;
      for (const [ax, az] of [[sx * want, 0], [0, cz * want]]) {
        if (Math.abs(ax) + Math.abs(az) < 1e-6) continue;
        const p = { x: bx, z: bz }; resolveOrientedMove(p, S.h, ax, az, HW, HL, boxes);
        const prog = (p.x - bx) * sx + (p.z - bz) * cz; if (prog * Math.sign(want) > bestP * Math.sign(want) + 1e-5) { best = p; bestP = prog; }
      }
      S.x = best.x; S.z = best.z;
    }
    keepOut(S, S.h, HW, HL, obst, wallFn, bx, bz);
    const mx = S.x - bx, mz = S.z - bz, along = (mx * sx + mz * cz) / want;
    if (along < 0.995) {
      if (along < 0.35 && (S.speed > 1.2 || along < 0.1)) { S.contact = 'head-on'; S.speed = S.speed > 1.2 ? -Math.min(1.4, 0.18 * S.speed) : 0; }
      else { S.contact = 'glancing'; S.speed -= S.speed * (1 - along) * 1.5 * dt; if (S.speed > 0 && mx * mx + mz * mz > 1e-8) { const sl = Math.atan2(mx, mz); S.h += Math.atan2(Math.sin(sl - S.h), Math.cos(sl - S.h)) * (1 - Math.exp(-8 * dt)); } }
    }
  }
}

/** run a scripted ride. input(t, S) -> [pedal, steer]; world(t) -> puts agents + returns { walls, roam, zones }. Returns trace. */
function ride(S0, T, input, world) {
  const S = { x: 0, z: 0, h: 0, speed: 0, bar: 0, ...S0 }, tr = [];
  agents.clear();
  for (let k = 0; k * DT < T; k++) {
    const t = k * DT; agents.tick();
    const W = world(t, S) || {};
    agents.put('player', 'player', S.x, S.z, 0.6, 0, 0, false, HL, HW, S.h); // the player's own entry, as main.js writes it
    const [pd, st] = input(t, S);
    stepCycle(S, DT, pd, st, W);
    tr.push({ t, x: S.x, z: S.z, h: S.h, v: S.speed, c: S.contact });
  }
  return tr;
}
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const minSpeedAfter = (tr, t0) => Math.min(...tr.filter((f) => f.t >= t0).map((f) => f.v));

// ---------------------------------------------------------------------------------------------------------------------------------
// 1. empty road, straight and curved, along every map road with the real raised zones (the chowk island is avoided by steering round it)
{
  let worst = Infinity, where = '';
  for (const r of MAP.roads) {
    for (let i = 0; i + 1 < r.pts.length; i++) {
      const [ax, az] = r.pts[i], [bx, bz] = r.pts[i + 1], L = Math.hypot(bx - ax, bz - az); if (L < 20) continue;
      for (const u of [-r.width / 4, 0, r.width / 4]) {
        const ux = (bx - ax) / L, uz = (bz - az) / L, x0 = ax + ux * 6 + uz * u, z0 = az + uz * 6 - ux * u; // (uz, -ux) = right normal
        const tr = ride({ x: x0, z: z0, h: Math.atan2(ux, uz) }, Math.min(8, (L - 12) / TOP + 1.5), () => [1, 0], () => ({ zones: true }));
        const mn = minSpeedAfter(tr, 2.5); if (mn < worst) { worst = mn; where = `${r.id} seg ${i} u ${u}`; }
      }
    }
  }
  check(worst > TOP * 0.9, 'empty road straight (all map roads, real zones)', `slowest ${worst.toFixed(2)} m/s at ${where}`);
  // curved: constant half bar for 6 s on open ground
  const tr = ride({ x: 300, z: 300 }, 6, () => [1, 0.5], () => ({}));
  check(minSpeedAfter(tr, 3) > TOP * 0.9, 'empty road curved', `slowest ${minSpeedAfter(tr, 3).toFixed(2)} m/s`);
}

// 2. after contact with a wall / pole / prop / parked vehicle: regain control within 1.0 s (reverse moves away, steer turns in place)
const parkedTractor = vehicleSolidBoxes({ preset: { body: { w: 1.9, d: 3.5 } }, group: { position: { x: 0, z: 8 }, rotation: { y: 0.3 } } })[0];
const STATIC = { wall: { minX: -5, maxX: 5, minZ: 8, maxZ: 8.3 }, pole: { minX: -0.12, maxX: 0.12, minZ: 8, maxZ: 8.24 }, prop: { minX: 0.1, maxX: 0.5, minZ: 8, maxZ: 8.4 }, parked: parkedTractor };
for (const [nm, box] of Object.entries(STATIC)) {
  for (const h0 of [0, 0.5, -0.9]) {
    // ride into it for 3 s, then hold S for 1 s: must have backed off >= 0.3 m
    const hitT = 3, walls = [box];
    const tr = ride({ x: 0, z: 0, h: h0 * 0.6 }, hitT + 1, (t) => (t < hitT ? [1, 0] : [-1, 0]), () => ({ walls }));
    const atHit = tr.find((f) => f.t >= hitT), end = tr[tr.length - 1];
    check(dist(atHit, end) >= 0.3, `back off after hitting ${nm} (yaw ${h0 * 0.6})`, `moved ${dist(atHit, end).toFixed(2)} m in 1 s of S`);
    // turn in place: hold A at a standstill for 1 s after the hit
    const tr2 = ride({ x: 0, z: 0, h: h0 * 0.6 }, hitT + 1, (t) => (t < hitT ? [1, 0] : [0, -1]), () => ({ walls }));
    const a2 = tr2.find((f) => f.t >= hitT), e2 = tr2[tr2.length - 1];
    check(Math.abs(e2.h - a2.h) >= 0.5, `turn in place after hitting ${nm} (yaw ${h0 * 0.6})`, `turned ${(e2.h - a2.h).toFixed(2)} rad in 1 s of A`);
    // and ride away after turning: A for 1 s then W for 2 s must move >= 2 m
    const tr3 = ride({ x: 0, z: 0, h: h0 * 0.6 }, hitT + 3, (t) => (t < hitT ? [1, 0] : t < hitT + 1.2 ? [0, -1] : [1, 0]), () => ({ walls }));
    const a3 = tr3.find((f) => f.t >= hitT + 1.2), e3 = tr3[tr3.length - 1];
    check(dist(a3, e3) >= 2, `ride away after hit + turn (${nm}, yaw ${h0 * 0.6})`, `moved ${dist(a3, e3).toFixed(2)} m`);
  }
}

// 3. driving into a corner (two walls), then S + A must get out
{
  const walls = [{ minX: -5, maxX: 5, minZ: 8, maxZ: 8.3 }, { minX: 1, maxX: 1.3, minZ: 0, maxZ: 8.3 }];
  const tr = ride({ x: 0, z: 0, h: 0.3 }, 7, (t) => (t < 3 ? [1, 0] : t < 4.5 ? [-1, 0] : t < 5.5 ? [0, -1] : [1, 0]), () => ({ walls })); // A turns it toward the side wall: it must scrape out along it
  const a = tr.find((f) => f.t >= 5.5), e = tr[tr.length - 1];
  if (process.env.DBG) for (const f of tr.filter((_, i) => i % 15 === 0)) console.log(f.t.toFixed(2), f.x.toFixed(2), f.z.toFixed(2), f.h.toFixed(2), f.v.toFixed(2), f.c);
  check(dist(a, e) >= 1.5, 'corner: back off, turn, ride away', `moved ${dist(a, e).toFixed(2)} m in the last 1.5 s`);
}

// 3b. riding into a long wall at 30..60 deg from its face (W held): it must scrape along the wall, never stall against it
for (const deg of [30, 45, 60]) {
  const walls = [{ minX: 3, maxX: 3.3, minZ: -50, maxZ: 50 }], h = (deg * Math.PI) / 180;
  const tr = ride({ x: 0, z: 0, h: Math.PI / 2 - h }, 6, () => [1, 0], () => ({ walls }));
  const a = tr.find((f) => f.t >= 4), e = tr[tr.length - 1];
  if (process.env.DBG2) for (const f of tr.filter((_, i) => i % 20 === 0)) console.log(deg, f.t.toFixed(2), f.x.toFixed(2), f.z.toFixed(2), f.h.toFixed(2), f.v.toFixed(2), f.c);
  check(dist(a, e) >= 3, `W into a wall at ${deg} deg from its face: scrapes along`, `moved ${dist(a, e).toFixed(2)} m in the last 2 s`);
}

// 3c. from a standstill already touching a wall at 30..60 deg (e.g. after turning toward it), W must scrape along it, not creep
for (const deg of [30, 45, 60]) {
  const walls = [{ minX: 3, maxX: 3.3, minZ: -50, maxZ: 50 }], h = Math.PI / 2 - (deg * Math.PI) / 180;
  const reach = Math.sin(h) * HL + Math.cos(h) * HW;
  const tr = ride({ x: 3 - reach - 0.005, z: 0, h }, 2.5, () => [1, 0], () => ({ walls }));
  const e = tr[tr.length - 1];
  if (process.env.DBG3) for (const f of tr.filter((_, i) => i % 15 === 0)) console.log(deg, f.t.toFixed(2), f.x.toFixed(2), f.z.toFixed(2), f.h.toFixed(2), f.v.toFixed(2), f.c);
  check(e.z >= 2, `standstill touching a wall at ${deg} deg, W: scrapes along`, `moved ${e.z.toFixed(2)} m along it in 2.5 s`);
}

// 4. chowk island kerb: ride at it, it must stop (not climb), then back off and ride round
{
  const isl = MAP.objects.find((o) => o.kind === 'solids' && o.prefix === 'new_island' && /^Raised platform/.test(o.name));
  if (isl) {
    const x0 = isl.cx, z0 = isl.cz - 12;
    const tr = ride({ x: x0 + 1, z: z0, h: 0 }, 6, (t) => (t < 3 ? [1, 0] : t < 4 ? [-1, 0] : t < 4.8 ? [0, 1] : [1, 0]), () => ({ zones: true }));
    const inside = tr.some((f) => Math.hypot(f.x - isl.cx, f.z - isl.cz) < Math.min(isl.r, 4.9) - 0.05);
    check(!inside, 'chowk island not climbed', 'entered the island');
    const a = tr.find((f) => f.t >= 4.8), e = tr[tr.length - 1];
    check(dist(a, e) >= 1, 'chowk island: back off and ride round', `moved ${dist(a, e).toFixed(2)} m`);
  }
}

// 5. vehicles 5-15 m away moving away (ahead, same lane) never hold the cycle under what physics needs
for (const d of [5, 8, 10, 15]) {
  const car = { x: 0, z: d, yaw: 0, hl: 1.4, hw: 0.7 };
  const tr = ride({ x: 0, z: 0 }, 4, () => [1, 0], (t) => { car.z = d + 7 * t; return { roam: [{ cv: car }] }; });
  check(minSpeedAfter(tr, 2) > TOP * 0.9, `vehicle ${d} m ahead moving away at 7 m/s`, `slowest ${minSpeedAfter(tr, 2).toFixed(2)}`);
}
// guard range: a body at gap g must never cap the speed below what a DECEL stop needs: cap(g) >= sqrt(2 DECEL (g - nose - GAP - margin))
{
  let bad = '';
  for (let g = 1; g <= 14; g += 0.5) {
    const o = [{ id: 'x', box: false, x: 0, z: g, r: 0.35 }], bc = brakeCap(0, 0, 0, 1, HL, HW, o);
    const need = Math.sqrt(2 * HARD.DECEL * Math.max(0, g - 0.35 - HL - 0.25 - 0.2));
    if (bc.cap + 1e-6 < need) bad += ` g${g}:${bc.cap.toFixed(2)}<${need.toFixed(2)}`;
  }
  check(!bad, 'guard range never exceeds stop distance + 0.25 m + margin', bad);
  const far = [{ id: null, box: true, x: 0, z: 10, yaw: 0, hl: 3.2, hw: 1.2 }];
  check(brakeCap(0, 0, 0, 1, HL, HW, far).cap >= TOP, 'a parked rig 10 m ahead does not slow cruise', `cap ${brakeCap(0, 0, 0, 1, HL, HW, far).cap.toFixed(2)}`);
}

// 6. seated people / standing people beside the path (0.2 .. 1 m clear of the cycle's side) never stop it
for (const clr of [0.2, 0.5, 1.0]) {
  const lat = HW + 0.3 + HARD.PAD + clr;
  const tr = ride({ x: 0, z: 0 }, 5, () => [1, 0], () => { for (let i = 0; i < 4; i++) agents.put('seat:' + i, 'person', lat, 6 + i * 3, 0.3, 0, 0, true); return {}; });
  check(minSpeedAfter(tr, 2.5) > 1.2, `seated row ${clr} m beside the path`, `slowest ${minSpeedAfter(tr, 2.5).toFixed(2)}`);
}
// a person standing right beside the cycle (alongside, not ahead) must not freeze forward motion
{
  const tr = ride({ x: 0, z: 0 }, 2, () => [1, 0], () => { agents.put('side', 'person', HW + 0.35 + HARD.PAD + 0.06, 0.2, 0.35, 0, 0, true); return {}; });
  check(tr[tr.length - 1].z > 2, 'person alongside the saddle does not freeze the cycle', `rode ${tr[tr.length - 1].z.toFixed(2)} m`);
}

// a parked auto alongside the saddle (left touching by a glancing push-out): rides on at walking pace or more, never frozen
{
  const auto = { x: HW + 0.7 + 0.06, z: 0.3, yaw: 0, hl: 1.4, hw: 0.7 };
  const tr = ride({ x: 0, z: 0 }, 3, () => [1, 0], () => ({ roam: [{ cv: auto }] }));
  check(tr[tr.length - 1].z > 3, 'parked auto alongside the saddle does not freeze the cycle', `rode ${tr[tr.length - 1].z.toFixed(2)} m`);
}

// 7. stale registry entries: a person put once and never again must stop mattering within 2 frames
{
  const tr = ride({ x: 0, z: 0 }, 3, () => [1, 0], (t) => { if (t < DT * 1.5) agents.put('ghost', 'person', 0, 2.5, 0.35, 0, 0, true); return {}; });
  check(tr[tr.length - 1].z > 5, 'stale entry ignored', `rode ${tr[tr.length - 1].z.toFixed(2)} m`);
}

// 8. the player's own entry, the pet dog beside / just ahead, and the scripted tractor (5 circles r 1.5) passing 0.6 m clear
{
  const tr = ride({ x: 0, z: 0 }, 4, () => [1, 0], () => ({}));
  check(minSpeedAfter(tr, 2) > TOP * 0.9, 'own player entry ignored', `slowest ${minSpeedAfter(tr, 2).toFixed(2)}`);
  const tr2 = ride({ x: 0, z: 0 }, 5, () => [1, 0], (t, S) => { agents.put('pet', 'pet', S.x + 0.8, S.z + 1.2, 0.35, 0, S.speed, false); return {}; });
  check(minSpeedAfter(tr2, 2.5) > TOP * 0.9, 'pet dog running beside / ahead does not brake the cycle', `slowest ${minSpeedAfter(tr2, 2.5).toFixed(2)}`);
  // scripted tractor parked along the left of the path; true body half width 1.2, its side 0.6 m clear of the cycle's side
  const cx = -(HW + 0.6 + 1.2);
  const tr3 = ride({ x: 0, z: 0 }, 5, () => [1, 0], () => { [-2.7, -1.35, 0, 1.35, 2.7].forEach((o, i) => agents.put('tractor:' + i, 'vehicle', cx, 15 + o, 1.5, 0, 0, false)); return {}; });
  check(minSpeedAfter(tr3, 2) > TOP * 0.9, 'scripted tractor 0.6 m beside the path does not slow the cycle', `slowest ${minSpeedAfter(tr3, 2).toFixed(2)}`);
}

// 9. glancing contact with a standing person / parked auto: slides and keeps going within 1 s
{
  // a person / parked auto just inside the path: it stops short (safety); W + steering away (from the moment it stops) gets past within ~1.5 s
  const tr = ride({ x: 0, z: 0, h: 0.15 }, 6, (t, S) => [1, t > 1.5 && S.speed < 1 ? -1 : 0], () => { agents.put('p', 'person', 1.15, 6, 0.35, 0, 0, true); return {}; });
  const e = tr[tr.length - 1];
  check(e.z > 8, 'person in the path: stops, then W + steer away gets past', `z ${e.z.toFixed(2)}`);
  const auto = { x: 1.6, z: 8, yaw: 0, hl: 1.4, hw: 0.7 };
  const tr2 = ride({ x: 0, z: 0, h: 0.12 }, 7, (t, S) => [1, t > 1.5 && S.speed < 1 ? -1 : 0], () => ({ roam: [{ cv: auto }] }));
  check(tr2[tr2.length - 1].z > 10, 'parked auto in the path: stops, then W + steer away gets past', `z ${tr2[tr2.length - 1].z.toFixed(2)}`);
  // head-on into a person: stops short, then A turns it in place and W rides round within 1 s
  const tr3 = ride({ x: 0, z: 0 }, 6.5, (t) => (t < 3 ? [1, 0] : t < 4 ? [0, -1] : [1, 0]), () => { agents.put('p2', 'person', 0, 8, 0.35, 0, 0, true); return {}; });
  const a = tr3.find((f) => f.t >= 4), e3 = tr3[tr3.length - 1];
  check(dist(a, e3) > 1.5 && Math.abs(a.h) > 0.5, 'head-on person: turn in place then ride round', `turned ${a.h.toFixed(2)} rad, then moved ${dist(a, e3).toFixed(2)} m`);
}

// 10. hero on foot beside a parked tractor / bike: walks past at 0.4 m from the true body (vehicleSolidBoxes is the only vehicle collider)
{
  const mk = (w, d, yaw) => vehicleSolidBoxes({ preset: { body: { w, d } }, group: { position: { x: 0, z: 5 }, rotation: { y: yaw } } });
  for (const [nm, w, d] of [['tractor', 1.9, 3.5], ['bike', 0.7, 2.0]]) {
    for (const yaw of [0, Math.PI / 2]) {
      const half = yaw ? d / 2 : w / 2, pos = { x: half + 0.45 + 0.4, z: 0 }, boxes = mk(w, d, yaw); // 0.45 = PLAYER_COLLISION_RADIUS
      for (let k = 0; k < 60 * 4; k++) resolveMove(pos, 0, 3.2 * DT, 0.45, boxes);
      check(pos.z > 10, `on foot past a parked ${nm} (yaw ${yaw.toFixed(2)}) 0.4 m from its body`, `walked to z ${pos.z.toFixed(2)}`);
    }
  }
}

// 11. no deadlock: limitSpeed never returns 0 forever when the only body is behind / beside (reverse and forward both free somewhere)
{
  agents.clear(); agents.tick(); agents.put('b', 'person', 0, -1.4, 0.35, 0, 0, true); agents.put('s', 'person', 0.8, 0.3, 0.35, 0, 0, true);
  const o = collectObstacles(0, 0, 14, null, []);
  check(limitSpeed(3, DT, 0, 0, 0, HL, HW, o, 3) > 0, 'no deadlock forward with bodies behind + alongside', `${limitSpeed(3, DT, 0, 0, 0, HL, HW, o, 3)}`);
}

for (const l of log) console.log(l);
console.log(fails ? `\nhero-stuck-sim: ${fails} FAIL` : '\nhero-stuck-sim: all pass');
process.exit(fails ? 1 : 0);
