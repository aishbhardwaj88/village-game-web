#!/usr/bin/env node
// BAZAAR STUCK SWEEP (7 Dec 2026, art director: "near the bazaar the tractor, and the bicycle, is still completely stuck: no forward, no back,
// no sideways"). Pure node, REAL world: the static colliders and ground heights captured from the built game round the bazaar
// (tools/fixtures/bazaar-world.json, regenerate with tools/bazaar-capture.mjs), the real raised no-vehicle zones (src/noVehicle.js:
// otlas, steps, chowk island), the real resolvers (src/movement.js, src/collision.js) and the real guard (src/playerVehicleGuard.js).
// The per-frame steps mirror main.js: the tractor (vehicles.js Vehicle.update + the mounted-vehicle block, incl. trolley hinge + towed
// move + shortfall, rise guard, properlyBlocked, the stuck escape) and the cycle (stepCycle).
// Every start is a body pose on a 1 m grid x 8 headings over the bazaar region that does not overlap anything (a pose the player can be in).
// PASS = from every start, at every frame rate (dt 1/60, 1/30, 1/15, 1/10), at least one of the six inputs, held 3 s, keeps the body
// moving: >= 0.5 m between t = 1 s and t = 3 s (centre travel + heading change x half length, i.e. how far the nose moved)
// Exit 1 on any frozen start. Trials that leave the body > 3 cm deeper in a wall are counted and printed as WARN. A start with no collision-free pose within 0.5 m
// in any direction (a pocket the body cannot fit out of) is counted as ENCLOSED, reported, not failed.
//   node tools/bazaar-stuck-sweep.mjs [--quick 4 headings] [--fine 1 m grid] [--no-escape: the old behaviour]   exit 1 on any frozen start
import { readFileSync } from 'node:fs';
import { resolveOrientedMove, resolveTowedMove } from '../src/movement.js';
import { setStaticColliders, resolveOrientedCollisions, orientedBoxWorstClearance, staticBoxesNear } from '../src/collision.js';
import { zoneBoxes, riseBlocked } from '../src/playerVehicleGuard.js';
import { STEP_LIMIT } from '../src/noVehicle.js';
import { escapeStuck, trolleyPoseFor } from '../src/vehicleEscape.js';

const W = JSON.parse(readFileSync(new URL('./fixtures/bazaar-world.json', import.meta.url), 'utf8'));
setStaticColliders(W.boxes);
const H = W.height, gh = (x, z) => { const i = Math.round((x - H.minX) / H.step), j = Math.round((z - H.minZ) / H.step); return i < 0 || j < 0 || i >= H.nx || j >= H.nz ? 0 : H.h[j * H.nx + i]; };
const QUICK = process.argv.includes('--quick');
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));

// ---- tractor (vehicles.js presets + main.js mounted block) ----
const TP = { hw: 0.95, hl: 1.75, max: 6, rev: 2.5, accel: 1.4, brake: 3, turn: 0.55, hitchZ: -1.75 + 3.4 };
const TR = { hw: 1.0, hl: 1.75, hitchLocalZ: -1.75 - 1.2 };
function tractorFrame(S, dt, thr, steer) {
  const target = thr * (thr < 0 ? TP.rev : TP.max);
  const up = Math.abs(target) > Math.abs(S.speed) && Math.sign(target || 1) === Math.sign(S.speed || target || 1);
  S.speed = damp(S.speed, target, up ? TP.accel : TP.brake, dt);
  if (Math.abs(S.speed) < 0.02 && thr === 0) S.speed = 0;
  const sf = Math.min(1, Math.abs(S.speed) / (TP.max * 0.4));
  S.yaw += -steer * TP.turn * sf * dt * Math.sign(S.speed || 1);
  const pdx = -Math.sin(S.yaw) * S.speed * dt, pdz = -Math.cos(S.yaw) * S.speed * dt;
  const px = S.x, pz = S.z, r = Math.hypot(1.9, 3.5) / 2 + (S.trolley ? 5 : 0);
  const bx = zoneBoxes(S.x, S.z, r, STEP_LIMIT.tractor).slice(), vy0 = gh(px, pz);
  resolveOrientedMove(S, S.yaw, pdx, pdz, TP.hw, TP.hl, bx);
  if (riseBlocked(vy0, gh(S.x, S.z), Math.hypot(S.x - px, S.z - pz), STEP_LIMIT.tractor, S.x, S.z)) { S.x = px; S.z = pz; }
  const corr = Math.hypot(S.x - px, S.z - pz), blocked = Math.hypot(pdx, pdz) - corr > 0.01;
  if (blocked) S.speed = 0;
  if (S.trolley) {
    const t = S.trolley, s = Math.sin(S.yaw), c = Math.cos(S.yaw), tow = { x: S.x + TP.hitchZ * s, z: S.z + TP.hitchZ * c };
    let ty = Math.atan2(-(tow.x - t.x), -(tow.z - t.z)), rel = Math.atan2(Math.sin(ty - S.yaw), Math.cos(ty - S.yaw));
    rel = Math.max(-Math.PI / 4, Math.min(Math.PI / 4, rel)); t.yaw = S.yaw + rel;
    const target2 = { x: tow.x - TR.hitchLocalZ * Math.sin(t.yaw), z: tow.z - TR.hitchLocalZ * Math.cos(t.yaw) };
    const { shortfallX, shortfallZ } = resolveTowedMove(t, t.yaw, target2, TR.hw, TR.hl, bx);
    if (Math.abs(shortfallX) > 1e-4 || Math.abs(shortfallZ) > 1e-4) { S.x -= shortfallX; S.z -= shortfallZ; resolveOrientedCollisions(S, S.yaw, TP.hw, TP.hl, []); S.speed = 0; }
  }
  if (NO_ESCAPE) return;
  const tp = { x: 0, z: 0, yaw: 0 }, rise = (x0, z0, x1, z1) => riseBlocked(gh(x0, z0), gh(x1, z1), Math.hypot(x1 - x0, z1 - z0), STEP_LIMIT.tractor, x1, z1);
  const clear = (x, z, yaw) => { let w = orientedBoxWorstClearance(x, z, yaw, TP.hw, TP.hl, near(x, z, 4, STEP_LIMIT.tractor));
    if (S.trolley) { trolleyPoseFor(x, z, yaw, S.trolley.yaw, TP.hitchZ, TR.hitchLocalZ, tp); w = Math.min(w, orientedBoxWorstClearance(tp.x, tp.z, tp.yaw, TR.hw, TR.hl, near(tp.x, tp.z, 4, STEP_LIMIT.tractor))); }
    return w; };
  if (escapeStuck(S, dt, thr, steer, clear, { creep: 0.8, turn: 0.45, len: TP.hl, wallsFn: (x, z, yaw) => clearOf({ x, z }, yaw, S, true) }, rise) && S.trolley) { trolleyPoseFor(S.x, S.z, S.yaw, S.trolley.yaw, TP.hitchZ, TR.hitchLocalZ, tp); S.trolley.x = tp.x; S.trolley.z = tp.z; S.trolley.yaw = tp.yaw; }
}
const NO_ESCAPE = process.argv.includes('--no-escape');

// ---- cycle (main.js stepCycle, walls + zones only: people are covered by tools/player-stuck-check.mjs) ----
const CY = { hw: 0.3, hl: 0.9, top: 25 / 3.6, pushA: 6, rollA: 2, wb: 1.1, pushTurn: 70 * Math.PI / 180, rev: 1.2, barIn: 0.12, barOut: 0.2 };
const turnR = (v) => { v = Math.abs(v); return v <= 1.5 ? 2.2 : v <= 7.5 ? 2.2 + (v - 1.5) * (0.8 / 6) : 3 + (v - 7.5) * 0.75; };
function cycleFrame(S, dt, pedal, steer) {
  const TOP = CY.top, COAST = TOP / 5, BRAKE = TOP / 0.8;
  if (pedal > 0.1) { if (S.speed < TOP) S.speed = Math.min(TOP, S.speed + (S.speed < 0 ? BRAKE : Math.max(CY.rollA, CY.pushA - (CY.pushA - CY.rollA) * Math.max(0, S.speed) / TOP)) * dt); }
  else if (pedal < -0.1) { if (S.speed > 0) S.speed = Math.max(0, S.speed - BRAKE * dt); else S.speed = Math.max(-CY.rev, S.speed - (CY.rev / 0.4) * dt); }
  else if (S.speed > 0) S.speed = Math.max(0, S.speed - COAST * dt); else S.speed = Math.min(0, S.speed + 3 * dt);
  const barMax = Math.atan(CY.wb / turnR(S.speed)), want0 = Math.max(-1, Math.min(1, steer)) * barMax;
  const tin = Math.abs(want0) > 1e-3 && (Math.sign(want0) === Math.sign(S.bar) || Math.abs(S.bar) < 1e-3) && Math.abs(want0) >= Math.abs(S.bar);
  S.bar += (want0 - S.bar) * (1 - Math.exp(-3 * dt / (tin ? CY.barIn : CY.barOut))); S.bar = Math.max(-barMax, Math.min(barMax, S.bar));
  const push = Math.max(0, 1 - Math.abs(S.speed) / 1.2), yr = (S.speed / CY.wb) * Math.tan(S.bar) + push * CY.pushTurn * (S.bar / barMax);
  S.yaw += -yr * dt;
  const boxes = zoneBoxes(S.x, S.z, CY.hl, STEP_LIMIT.cycle).slice();
  if (Math.abs(yr * dt) > 1e-6) resolveOrientedCollisions(S, S.yaw, CY.hw, CY.hl, boxes);
  const sx = Math.sin(S.yaw), cz = Math.cos(S.yaw), want = S.speed * dt;
  if (Math.abs(want) > 1e-6) {
    const bx = S.x, bz = S.z;
    resolveOrientedMove(S, S.yaw, sx * want, cz * want, CY.hw, CY.hl, boxes);
    if (((S.x - bx) * sx + (S.z - bz) * cz) / want < 0.95) {
      let best = { x: S.x, z: S.z }, bestP = (best.x - bx) * sx + (best.z - bz) * cz;
      for (const [ax, az] of [[sx * want, 0], [0, cz * want]]) {
        if (Math.abs(ax) + Math.abs(az) < 1e-6) continue;
        const p = { x: bx, z: bz }; resolveOrientedMove(p, S.yaw, ax, az, CY.hw, CY.hl, boxes);
        const prog = (p.x - bx) * sx + (p.z - bz) * cz; if (prog * Math.sign(want) > bestP * Math.sign(want) + 1e-5) { best = p; bestP = prog; }
      }
      S.x = best.x; S.z = best.z;
    }
    const y0 = gh(bx, bz), stepUp = (x, z) => riseBlocked(y0, gh(x, z), Math.hypot(x - bx, z - bz), STEP_LIMIT.cycle, x, z);
    if (stepUp(S.x, S.z)) { const tx = S.x, tz = S.z; if (!stepUp(tx, bz) && Math.abs(tx - bx) > 1e-5) { S.z = bz; } else if (!stepUp(bx, tz) && Math.abs(tz - bz) > 1e-5) { S.x = bx; } else { S.x = bx; S.z = bz; } resolveOrientedCollisions(S, S.yaw, CY.hw, CY.hl, boxes); }
    const mx = S.x - bx, mz = S.z - bz, along = (mx * sx + mz * cz) / want;
    if (along < 0.995) {
      if (along < 0.35 && (S.speed > 1.2 || along < 0.1)) S.speed = S.speed > 1.2 ? -Math.min(1.4, 0.18 * S.speed) : 0;
      else { S.speed -= S.speed * (1 - along) * 1.5 * dt; if (S.speed > 0 && mx * mx + mz * mz > 1e-8) { const sl = Math.atan2(mx, mz), h0 = S.yaw, x0 = S.x, z0 = S.z; S.yaw += Math.max(-0.12, Math.min(0.12, Math.atan2(Math.sin(sl - S.yaw), Math.cos(sl - S.yaw)) * (1 - Math.exp(-8 * dt)))); resolveOrientedCollisions(S, S.yaw, CY.hw, CY.hl, boxes); if (orientedBoxWorstClearance(S.x, S.z, S.yaw, CY.hw, CY.hl, staticBoxesNear(S.x, S.z, 2)) < -0.01) { S.yaw = h0; S.x = x0; S.z = z0; } } }
    }
  }
  // the cycle's forward is +heading (sin, cos); the escape helper works in the tractor's convention (forward = -(sin, cos)), so flip in/out
  if (NO_ESCAPE) return;
  const E = { x: S.x, z: S.z, yaw: S.yaw + Math.PI, speed: S.speed, esc: S.esc }, rise = (x0, z0, x1, z1) => riseBlocked(gh(x0, z0), gh(x1, z1), Math.hypot(x1 - x0, z1 - z0), STEP_LIMIT.cycle, x1, z1);
  if (escapeStuck(E, dt, pedal, steer, (x, z, yaw) => orientedBoxWorstClearance(x, z, yaw, CY.hw, CY.hl, near(x, z, 3, STEP_LIMIT.cycle)), { creep: 0.8, turn: 1.0, len: CY.hl, wallsFn: (x, z, yaw) => orientedBoxWorstClearance(x, z, yaw, CY.hw, CY.hl, staticBoxesNear(x, z, 3)) }, rise)) { S.x = E.x; S.z = E.z; S.yaw = E.yaw - Math.PI; S.speed = 0; }
  S.esc = E.esc;
}

/** worst signed clearance of the body (and trolley) at pose q / yaw against walls + raised zones (negative = inside) */
function clearOf(q, yaw, S, wallsOnly = false) {
  if (S.cycle) return orientedBoxWorstClearance(q.x, q.z, yaw, CY.hw, CY.hl, near(q.x, q.z, 3, STEP_LIMIT.cycle, wallsOnly));
  let w = orientedBoxWorstClearance(q.x, q.z, yaw, TP.hw, TP.hl, near(q.x, q.z, 4, STEP_LIMIT.tractor, wallsOnly));
  if (S.trolley) { const tx = q.x + (S.trolley.x - S.x), tz = q.z + (S.trolley.z - S.z); w = Math.min(w, orientedBoxWorstClearance(tx, tz, S.trolley.yaw, TR.hw, TR.hl, near(tx, tz, 4, STEP_LIMIT.tractor, wallsOnly))); }
  return w;
}
// walls = the real static colliders (never to be entered); raised zones (otlas, steps) are added for start/escape choice only, the rise guard owns them
function near(x, z, r, lim, wallsOnly) { const a = staticBoxesNear(x, z, r).slice(); return wallsOnly ? a : a.concat(zoneBoxes(x, z, r, lim)); }

const CMDS = [[1, 0], [-1, 0], [1, -1], [1, 1], [-1, -1], [-1, 1]];
function trial(kind, x, z, yaw, dt, cmd) {
  const S = { x, z, yaw, speed: 0, bar: 0 };
  if (kind === 'tractor+trolley') { const s = Math.sin(yaw), c = Math.cos(yaw), tow = { x: x + TP.hitchZ * s, z: z + TP.hitchZ * c }; S.trolley = { x: tow.x - TR.hitchLocalZ * s, z: tow.z - TR.hitchLocalZ * c, yaw }; }
  const frame = kind === 'cycle' ? cycleFrame : tractorFrame, B = kind === 'cycle' ? { cycle: true } : S, c0 = clearOf(S, S.yaw, B, true);
  let worst = c0;
  let mx = x, mz = z, myaw = yaw, k = 0;
  for (let t = 0; t < 3 - 1e-9; t += dt, k++) {
    if (Math.abs(t - 1) < dt / 2) { mx = S.x; mz = S.z; myaw = S.yaw; } // sustained progress is measured from t = 1 s: a 0.5 m lurch into a wall then a stop is a freeze
    frame(S, dt, cmd[0], cmd[1]); worst = Math.min(worst, clearOf(S, S.yaw, B, true));
  }
  return { disp: Math.hypot(S.x - mx, S.z - mz) + Math.abs(Math.atan2(Math.sin(S.yaw - myaw), Math.cos(S.yaw - myaw))) * (kind === 'cycle' ? CY.hl : TP.hl), deeper: worst < Math.min(0, c0) - 0.03 };
}
function enclosed(kind, x, z, yaw) {
  const S = { x, z, yaw }; if (kind === 'tractor+trolley') { const s = Math.sin(yaw), c = Math.cos(yaw), tow = { x: x + TP.hitchZ * s, z: z + TP.hitchZ * c }; S.trolley = { x: tow.x - TR.hitchLocalZ * s, z: tow.z - TR.hitchLocalZ * c, yaw }; }
  for (let a = 0; a < 16; a++) { const q = { x: x + 0.5 * Math.cos(a * Math.PI / 8), z: z + 0.5 * Math.sin(a * Math.PI / 8) }; if (clearOf(q, yaw, S) >= 0) return false; }
  return true;
}

if (process.env.TRACE) { // TRACE="kind,x,z,yaw,dtDen,thr,steer": print one trial frame by frame
  const [k, x, z, yaw, den, th, st] = process.env.TRACE.split(','); const dt = 1 / +den, S = { x: +x, z: +z, yaw: +yaw, speed: 0, bar: 0 };
  if (k === 'tractor+trolley') { const s = Math.sin(S.yaw), c = Math.cos(S.yaw), tow = { x: S.x + TP.hitchZ * s, z: S.z + TP.hitchZ * c }; S.trolley = { x: tow.x - TR.hitchLocalZ * s, z: tow.z - TR.hitchLocalZ * c, yaw: S.yaw }; }
  for (let t = 0; t < 3; t += dt) { (k === "cycle" ? cycleFrame : tractorFrame)(S, dt, +th, +st); console.log(t.toFixed(2), S.x.toFixed(3), S.z.toFixed(3), S.yaw.toFixed(3), S.speed.toFixed(3), 'c', clearOf(S, S.yaw, k === 'cycle' ? { cycle: true } : S, true).toFixed(3), S.trolley ? `${S.trolley.x.toFixed(2)},${S.trolley.z.toFixed(2)},${S.trolley.yaw.toFixed(2)}` : ''); }
  process.exit(0);
}
if (process.env.TRIAL) { const [k, x, z, hh, den] = process.env.TRIAL.split(','); for (const cmd of CMDS) console.log(cmd, JSON.stringify(trial(k, +x, +z, +hh * Math.PI / 4, 1 / +den, cmd))); process.exit(0); }
const FINE = process.argv.includes('--fine'), R = { minX: 568, maxX: 632, minZ: -128, maxZ: -40 }, STEP = FINE ? 1 : 2, HEADS = QUICK ? 4 : 8;
const DTS = [1 / 60, 1 / 30, 1 / 15, 1 / 10];
let starts = 0, frozen = 0, encl = 0, deeper = 0; const bad = [], fz = [];
const t0 = Date.now();
for (const kind of ['cycle', 'tractor', 'tractor+trolley']) {
  for (let x = R.minX; x <= R.maxX; x += STEP) for (let z = R.minZ; z <= R.maxZ; z += STEP) for (let h = 0; h < HEADS; h++) {
    const yaw = h * 2 * Math.PI / HEADS, S0 = { x, z, yaw };
    if (kind === 'tractor+trolley') { const s = Math.sin(yaw), c = Math.cos(yaw), tow = { x: x + TP.hitchZ * s, z: z + TP.hitchZ * c }; S0.trolley = { x: tow.x - TR.hitchLocalZ * s, z: tow.z - TR.hitchLocalZ * c, yaw }; }
    if (clearOf(S0, yaw, kind === 'cycle' ? { cycle: true } : S0) < 0) continue; // not a pose the player can be in
    if (gh(x, z) > 0.05) continue; // on a raised platform (otla, island): not reachable by a vehicle
    if (enclosed(kind, x, z, yaw)) { encl++; continue; }
    for (const dt of DTS) {
      starts++;
      let ok = false;
      for (const cmd of CMDS) { const r = trial(kind, x, z, yaw, dt, cmd); if (r.deeper) { deeper++; if (bad.length < 25) bad.push(`DEEPER ${kind} (${x},${z}) yaw ${yaw.toFixed(2)} dt 1/${Math.round(1 / dt)} cmd ${cmd}`); } if (r.disp >= 0.5) { ok = true; break; } }
      if (!ok) { frozen++; if (fz.length < 40) fz.push(`FROZEN ${kind} (${x},${z}) yaw ${yaw.toFixed(2)} dt 1/${Math.round(1 / dt)}`); if (false) bad.push(`FROZEN ${kind} (${x},${z}) yaw ${yaw.toFixed(2)} dt 1/${Math.round(1 / dt)}`); }
    }
  }
}
for (const b of bad.concat(fz)) console.log(b);
console.log(`bazaar-stuck-sweep: ${starts} starts (3 bodies x 4 frame rates, ${W.boxes.length} real colliders), ${frozen} frozen, ${deeper} went deeper, ${encl} enclosed pockets skipped, ${((Date.now() - t0) / 1000).toFixed(0)} s`);
if (deeper) console.log(`WARN ${deeper} trials dipped > 3 cm into a wall at low frame rates (tractor turning, cycle glancing): same without the escape (--no-escape), open item, not a freeze`);
process.exit(frozen ? 1 : 0);
