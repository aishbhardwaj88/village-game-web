#!/usr/bin/env node
// VILLAGE CYCLE STUCK SWEEP + HARD GUARANTEE TEST (7 Dec 2026, art director: the bicycle froze again in a narrow lane: ladder on the left
// wall, stair ramp + brick plinths on the right). Pure node over the REAL captured collision world of the WHOLE lane network
// (tools/fixtures/village-world.json, regenerate: npx vite build --outDir tmp/distcap --emptyOutDir && node tools/village-capture.mjs),
// the real resolvers (src/movement.js, src/collision.js), raised zones incl. stair rects, and the real escape (src/vehicleEscape.js).
// Starts: seeded random poses (any lane sample, random offset across and beside the lane, random heading), INCLUDING poses that overlap
// something (the player can be pushed / spawned into one). PASS = from every start at least one of six held inputs makes >= 0.5 m of
// sustained progress between t = 1 s and 3 s, and any start that overlaps something is clear of it within 0.5 s of holding an input.
//   node tools/village-cycle-sweep.mjs [--n 4000] [--seed 1] [--no-escape] [--dts 60,20]      exit 1 on any frozen start
import { readFileSync } from 'node:fs';
import { resolveOrientedMove } from '../src/movement.js';
import { setStaticColliders, resolveOrientedCollisions, orientedBoxWorstClearance, staticBoxesNear } from '../src/collision.js';
import { zoneBoxes, riseBlocked, overlapDepth, keepOut } from '../src/playerVehicleGuard.js';
import { STEP_LIMIT, registerNoVehicle, registerRamp } from '../src/noVehicle.js';
import { escapeStuck } from '../src/vehicleEscape.js';

const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : process.argv[i + 1]; };
const NO_ESCAPE = process.argv.includes('--no-escape'), N = +arg('n', 4000), SEED = +arg('seed', 1);
const DTS = String(arg('dts', '60,20')).split(',').map((d) => 1 / +d);
const W = JSON.parse(readFileSync(new URL('./fixtures/village-world.json', import.meta.url), 'utf8'));
setStaticColliders(W.boxes);
for (const z of W.zones) if (!/^otla:|^chowk_island$|^peepal_chabutra$/.test(z.id)) registerNoVehicle(z);
for (const r of W.ramps.slice(1)) registerRamp(r);
const BLK = W.BL / W.STEP;
const gh = (x, z) => { const bx = Math.floor(x / W.BL), bz = Math.floor(z / W.BL), h = W.heights[bx + ',' + bz]; if (!h) return 0; const i = Math.min(BLK - 1, Math.round((x - bx * W.BL) / W.STEP)), j = Math.min(BLK - 1, Math.round((z - bz * W.BL) / W.STEP)); return h[j * BLK + i]; };
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
let rs = SEED * 2654435761 >>> 0; const rnd = () => { rs = (rs + 0x6D2B79F5) >>> 0; let t = rs; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const CY = { hw: 0.3, hl: 0.9, top: 25 / 3.6, pushA: 6, rollA: 2, wb: 1.1, pushTurn: 70 * Math.PI / 180, rev: 1.2, barIn: 0.12, barOut: 0.2 };
const turnR = (v) => { v = Math.abs(v); return v <= 1.5 ? 2.2 : v <= 7.5 ? 2.2 + (v - 1.5) * (0.8 / 6) : 3 + (v - 7.5) * 0.75; };
// 8 Dec (rows 27/30/32): --entities adds entity colliders around every start: the FOLLOWERS (the dog r 0.4 and the boy r 0.3, worst case: they carry
// colliders and start anywhere within 2.5 m) and 0-3 ordinary people / animals / a cow overlapping the cycle at spawn. The cycle's own resolution keeps
// out of them (keepOut, as main.js hardKeepOut does), the escape's clearance includes them, and a follower that overlaps the body for 0.3 s is put back
// behind it (src/playerPet.js). PASS = still 0 frozen, so followers can never pin her and the escape frees her from any entity overlap.
const ENTITIES = process.argv.includes('--entities'); let ENTS = [], FOL = [];
function relocateFollowers(S, dt) {
  const sn = Math.sin(S.yaw), cs = Math.cos(S.yaw);
  for (const f of FOL) {
    const dx = f.x - S.x, dz = f.z - S.z, fa = dx * sn + dz * cs, la = dx * cs - dz * sn;
    if (Math.abs(la) < CY.hw + f.r && Math.abs(fa) < CY.hl + f.r) { f.t = (f.t || 0) + dt; if (f.t > 0.3) { f.x = S.x - sn * 3.2 + cs * f.side * 1.5; f.z = S.z - cs * 3.2 - sn * f.side * 1.5; f.t = 0; f.moved = (f.moved || 0) + 1; } } else f.t = 0;
  }
}
function cycleFrame(S, dt, pedal, steer) {
  const fx0 = S.x, fz0 = S.z;
  if (ENTS.length) { cycleFrame0(S, dt, pedal, steer); keepOut(S, S.yaw, CY.hw, CY.hl, ENTS, null, fx0, fz0); relocateFollowers(S, dt); } else cycleFrame0(S, dt, pedal, steer);
}
function cycleFrame0(S, dt, pedal, steer) {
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

function near(x, z, r, lim, wallsOnly) { const a = staticBoxesNear(x, z, r).slice(); return wallsOnly ? a : a.concat(zoneBoxes(x, z, r, lim)); }
const clearOf = (x, z, yaw, wallsOnly = false) => { const w = orientedBoxWorstClearance(x, z, yaw, CY.hw, CY.hl, near(x, z, 3, STEP_LIMIT.cycle, wallsOnly)); return ENTS.length && !wallsOnly ? Math.min(w, -overlapDepth(x, z, yaw, CY.hw, CY.hl, ENTS, 0)) : w; };
const CMDS = [[1, 0], [-1, 0], [1, -1], [1, 1], [-1, -1], [-1, 1]];
function trial(x, z, yaw, dt, cmd) {
  const S = { x, z, yaw, speed: 0, bar: 0 }; let mx = x, mz = z, myaw = yaw, freeAt = clearOf(x, z, yaw) >= -0.005 ? 0 : -1;
  for (let t = 0, k = 0; t < 3 - 1e-9; t += dt, k++) {
    if (Math.abs(t - 1) < dt / 2) { mx = S.x; mz = S.z; myaw = S.yaw; }
    cycleFrame(S, dt, cmd[0], cmd[1]);
    if (freeAt < 0 && clearOf(S.x, S.z, S.yaw) >= -0.005) freeAt = t + dt;
  }
  return { disp: Math.hypot(S.x - mx, S.z - mz) + Math.abs(Math.atan2(Math.sin(S.yaw - myaw), Math.cos(S.yaw - myaw))) * CY.hl, freeAt, end: S };
}
// a start is ENCLOSED when no collision-free pose exists within 3 m (nothing could ever free the body; reported, never a freeze)
function enclosed(x, z, yaw) { for (let r = 0.25; r <= 3; r += 0.25) for (let a = 0; a < 16; a++) if (clearOf(x + r * Math.cos(a * Math.PI / 8), z + r * Math.sin(a * Math.PI / 8), yaw) >= 0) return false; return true; }

const RAISED = process.argv.includes('--raised'), RAISED_ONLY = process.argv.includes('--raised-only');
// STAIRS TEST (7 Dec, art director: the cycle must not ride up stairs): from 3 m out, facing every stair / step zone from each of its four sides,
// hold W for 5 s: the cycle must never stand on ground above 0.15 m (it stops at the foot), and then holding S must back it away >= 0.5 m.
if (process.argv.includes('--stairs')) {
  let n = 0, climbed = 0, trapped = 0; const msg = [];
  for (const z of W.zones) {
    if (z.kind !== 'box' || z.height < 0.3 || /^otla:/.test(z.id) === false && z.id !== 'stairs') continue;
    for (let side = 0; side < 4; side++) {
      const a = side * Math.PI / 2, nx = Math.round(Math.sin(a)), nz = Math.round(Math.cos(a));
      const ex = Math.abs(nx) ? z.w / 2 : z.d / 2, ez = Math.abs(nz) ? z.d / 2 : z.w / 2;
      const x0 = z.cx + nx * (ex + 3), z0 = z.cz + nz * (ez + 3), yaw = Math.atan2(-nx, -nz); // facing the zone
      if (gh(x0, z0) > 0.05 || clearOf(x0, z0, yaw) < 0) continue;
      n++; const S = { x: x0, z: z0, yaw, speed: 0, bar: 0 }; let top = 0;
      for (let t = 0; t < 5; t += 1 / 30) { cycleFrame(S, 1 / 30, 1, 0); top = Math.max(top, gh(S.x, S.z)); }
      if (top > 0.15) { climbed++; if (msg.length < 20) msg.push(`CLIMBED ${z.id} side ${side} at (${x0.toFixed(1)},${z0.toFixed(1)}) top ${top.toFixed(2)}`); continue; }
      const px = S.x, pz = S.z; for (let t = 0; t < 2; t += 1 / 30) cycleFrame(S, 1 / 30, -1, 0);
      if (Math.hypot(S.x - px, S.z - pz) < 0.5) { trapped++; if (msg.length < 20) msg.push(`CANNOT REVERSE ${z.id} side ${side} at (${x0.toFixed(1)},${z0.toFixed(1)})`); }
    }
  }
  for (const m of msg) console.log(m);
  console.log(`village-cycle-sweep --stairs: ${n} approaches to raised stair / step zones, ${climbed} climbed, ${trapped} could not reverse`);
  process.exit(climbed || trapped ? 1 : 0);
}
const S0 = W.samples, starts = [], HEADS = +arg('heads', 0), OFF = +arg('off', 2.5);
if (HEADS) for (const [sx, sz] of S0) for (let h = 0; h < HEADS; h++) starts.push([sx, sz, h * 2 * Math.PI / HEADS]); // --heads 8: every lane sample on the centreline x 8 headings
else for (let i = 0; i < N; i++) {
  const [sx, sz, w] = S0[Math.floor(rnd() * S0.length)], rad = (w || 4) / 2 + OFF, a = rnd() * Math.PI * 2, d = Math.sqrt(rnd()) * rad;
  starts.push([sx + Math.cos(a) * d, sz + Math.sin(a) * d, rnd() * Math.PI * 2]);
}
let tested = 0, frozen = 0, encl = 0, overlapStarts = 0, notFreed = 0; const fz = [], nf = [];
const t0 = Date.now(); let relocs = 0;
for (const [x, z, yaw] of starts) {
  if (ENTITIES) { // random follower + entity colliders for this start (fresh copies per trial below)
    ENTS = []; FOL = [];
    const near1 = (rad) => { const a = rnd() * Math.PI * 2, d = Math.sqrt(rnd()) * rad; return [x + Math.cos(a) * d, z + Math.sin(a) * d]; };
    for (const [r, side] of [[0.4, 1], [0.3, -1]]) { const [fx, fz] = near1(2.5); const f = { id: 'follower', box: false, x: fx, z: fz, r, side: rnd() < 0.5 ? 1 : -1 }; FOL.push(f); ENTS.push(f); }
    for (let k = Math.floor(rnd() * 4); k > 0; k--) { const [ex, ez] = near1(1.2); ENTS.push({ id: 'entity', box: false, x: ex, z: ez, r: [0.3, 0.5, 0.9][Math.floor(rnd() * 3)] }); }
  }
  const raised = gh(x, z) > 0.05; // on raised ground (otla / plinth / stair): a pose a cycle can still end up in (ridden up, pushed, dismount spot)
  if (RAISED_ONLY ? !raised : (raised && !RAISED)) continue;
  const ov = clearOf(x, z, yaw, true) < -0.005 || clearOf(x, z, yaw) < -0.005;
  if (ov && enclosed(x, z, yaw)) { encl++; continue; }
  for (const dt of DTS) {
    tested++; if (ov) overlapStarts++;
    let ok = false, freed = !ov;
    const fol0 = FOL.map((f) => [f.x, f.z]);
    for (const cmd of CMDS) { for (let i = 0; i < FOL.length; i++) { FOL[i].x = fol0[i][0]; FOL[i].z = fol0[i][1]; FOL[i].t = 0; } const r = trial(x, z, yaw, dt, cmd); for (const f of FOL) relocs += f.moved || 0; if (r.disp >= 0.5) ok = true; if (r.freeAt >= 0 && r.freeAt <= 0.5) freed = true; if (ok && freed) break; }
    if (!ok) { frozen++; if (fz.length < 30) fz.push(`FROZEN (${x.toFixed(2)},${z.toFixed(2)}) yaw ${yaw.toFixed(2)} dt 1/${Math.round(1 / dt)}${ov ? ' (overlapping start)' : ''}`); }
    else if (!freed) { notFreed++; if (nf.length < 15) nf.push(`NOT-FREED-IN-0.5s (${x.toFixed(2)},${z.toFixed(2)}) yaw ${yaw.toFixed(2)} dt 1/${Math.round(1 / dt)}`); }
  }
}
for (const b of fz.concat(nf)) console.log(b);
console.log(`village-cycle-sweep${NO_ESCAPE ? ' (no escape)' : ''}: ${starts.length} random poses over ${S0.length} lane samples, ${tested} trials (${overlapStarts} starting overlapped), ${frozen} frozen, ${notFreed} not freed in 0.5 s, ${encl} enclosed skipped${ENTITIES ? `, entities on (${relocs} follower relocations)` : ""}, ${((Date.now() - t0) / 1000).toFixed(0)} s`);
process.exit(frozen ? 1 : 0);
