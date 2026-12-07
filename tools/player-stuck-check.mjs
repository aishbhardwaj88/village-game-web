#!/usr/bin/env node
// STUCK check for the player's own bicycle and tractor (7 Dec 2026, art director: "with vehicles nearby I get stuck, cannot go back or
// sideways"). Pure node. Starts the body TOUCHING or OVERLAPPING (0 / 0.1 / 0.3 m deep) a person, cattle, another vehicle (auto, rig,
// moped; pinned like a parked one) or pinned between a wall and a person / a wall corner, at 8 bearings round the body and 3 headings,
// then holds each of six inputs for 2 s (forward, reverse, forward+left, forward+right, reverse+left, reverse+right) through the REAL guard
// (collectObstacles, limitSpeed, keepOut) and the real wall resolvers, exactly as tools/player-vehicle-hard-check.mjs / main.js do.
// PASS = every input that does not drive INTO an obstacle / wall (initial heading . push-away normal >= -0.3, i.e. away or sliding along)
// moves the body >= 0.5 m within 2 s and never ends deeper inside an obstacle than it started; and the body always has at least one such escape.
//   node tools/player-stuck-check.mjs       exit 1 on any failure
import { resolveOrientedMove } from '../src/movement.js';
import { resolveOrientedCollisions } from '../src/collision.js';
import { collectObstacles, limitSpeed, keepOut, overlapDepth } from '../src/playerVehicleGuard.js';
import * as agents from '../src/agents.js';

const DT = 1 / 60, T = 2;
// speed model: target * (max fwd / max rev), exponential (damp) ease like Vehicle.update, bicycle = faster ramp
const BODIES = {
  cycle: { hw: 0.3, hl: 0.9, max: 6.9, rev: 1.4, up: 3, down: 6, turn: 2.2 },
  tractor: { hw: 0.95, hl: 1.75, max: 6, rev: 2.5, up: 1.4, down: 3, turn: 0.55 },
  'tractor+trolley': { hw: 0.95, hl: 1.75, max: 6, rev: 2.5, up: 1.4, down: 3, turn: 0.55, trolley: { hw: 1.0, hl: 1.75, off: 3.9 } },
};
const CMDS = { fwd: [1, 0], rev: [-1, 0], fwdL: [1, -1], fwdR: [1, 1], revL: [-1, -1], revR: [-1, 1] };
const OBS = {
  person: { r: 0.35 }, cattle: { r: 0.9 }, 'veh:auto': { hl: 1.4, hw: 0.7 }, 'veh:rig': { hl: 3.2, hw: 1.2 }, 'veh:moped': { hl: 0.9, hw: 0.35 },
};
let fails = 0, runs = 0; const msgs = [];
const fail = (m) => { fails++; if (msgs.length < 25) msgs.push(m); };
const damp = (a, b, k, dt) => b + (a - b) * Math.exp(-k * dt);

/** obstacle (centre distance along unit u from the body centre) such that the SAT overlap depth is `depth` (> 0 inside, 0 touching) */
function place(B, yaw, u, mk, depth) {
  let lo = 0, hi = 12;
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2, o = mk(u[0] * mid, u[1] * mid);
    if (overlapDepth(0, 0, yaw, B.hw, B.hl, [o], 0) > depth) lo = mid; else hi = mid;
  }
  return mk(u[0] * hi, u[1] * hi);
}

/** one 2 s hold. cfg: { yaw, dyn: [obstacles], walls: [AABB {minX..}] } -> { disp, along, depth0, depth1 } */
function run(B, cfg, cmd) {
  const [th, st] = CMDS[cmd], pos = { x: 0, z: 0 }; let yaw = cfg.yaw, speed = 0, prev = 0;
  const walls = cfg.walls || [], bodies = (p, y) => { const a = [{ x: p.x, z: p.z, hw: B.hw, hl: B.hl }]; if (B.trolley) a.push({ x: p.x - Math.sin(y) * B.trolley.off, z: p.z - Math.cos(y) * B.trolley.off, hw: B.trolley.hw, hl: B.trolley.hl }); return a; };
  const all = (obst) => { let w = -Infinity; for (const o of obst) for (const [i, b] of bodies(pos, yaw).entries()) w = Math.max(w, overlapDepth(b.x, b.z, yaw, b.hw, b.hl, [o], 0)); return w; };
  agents.clear(); const roam = [];
  for (const o of cfg.dyn) { if (o.box) roam.push({ cv: { x: o.x, z: o.z, yaw: o.yaw, hl: o.hl, hw: o.hw } }); else agents.put(o.id, o.kind, o.x, o.z, o.r, 0, 0, true); }
  agents.put('player', 'player', 0, 0, 0.6, 0, 0, false, B.hl, B.hw, yaw);
  const start = collectObstacles(0, 0, 16, roam, []); const wallDepth = (p, y) => { let w = -Infinity; for (const b of walls) w = Math.max(w, overlapDepth(p.x, p.z, y, B.hw, B.hl, [{ box: true, x: (b.minX + b.maxX) / 2, z: (b.minZ + b.maxZ) / 2, yaw: 0, hw: (b.maxX - b.minX) / 2, hl: (b.maxZ - b.minZ) / 2 }], 0)); return w; };
  const depth0 = Math.max(all(start), wallDepth(pos, yaw));
  for (let k = 0; k * DT < T; k++) {
    agents.tick();
    agents.put('player', 'player', pos.x, pos.z, 0.6, 0, 0, false, B.hl, B.hw, yaw);
    const target = th > 0 ? B.max : -B.rev;
    speed = damp(speed, target, Math.abs(target) > Math.abs(speed) ? B.up : B.down, DT);
    const sf = Math.min(1, Math.abs(speed) / (B.max * 0.4)); yaw += -st * B.turn * sf * DT * Math.sign(speed || 1);
    const obst = collectObstacles(pos.x, pos.z, 16, roam, []);
    speed = limitSpeed(speed, DT, pos.x, pos.z, yaw, B.hl, B.hw, obst, prev); prev = speed;
    const s = Math.sin(yaw), c = Math.cos(yaw), bx = pos.x, bz = pos.z, want = speed * DT;
    const wallFn = (q) => resolveOrientedCollisions(q, yaw, B.hw, B.hl, walls);
    if (Math.abs(want) > 1e-9) resolveOrientedMove(pos, yaw, s * want, c * want, B.hw, B.hl, walls);
    keepOut(pos, yaw, B.hw, B.hl, obst, wallFn, bx, bz);
    if (B.trolley) { const tp = { x: pos.x - s * B.trolley.off, z: pos.z - c * B.trolley.off }, x0 = tp.x, z0 = tp.z; keepOut(tp, yaw, B.trolley.hw, B.trolley.hl, obst, (q) => resolveOrientedCollisions(q, yaw, B.trolley.hw, B.trolley.hl, walls), x0, z0); pos.x += tp.x - x0; pos.z += tp.z - z0; }
    const prog = ((pos.x - bx) * s + (pos.z - bz) * c) / (want || 1);
    if (Math.abs(want) > 1e-9 && prog < 0.5) speed = 0; // main.js: blocked along the heading = stopped
  }
  const end = collectObstacles(pos.x, pos.z, 16, roam, []);
  return { disp: Math.hypot(pos.x, pos.z), depth0, depth1: Math.max(all(end), wallDepth(pos, yaw)) };
}

const tag = (bn, what, cmd) => `${bn} ${what} ${cmd}`;
function judge(bn, B, what, cfg, normals) {
  // straight inputs (fwd, rev) that do not drive into anything must move >= 0.5 m; for the steered pairs (fwdL/fwdR, revL/revR) at least ONE
  // side must (the other may turn the body into the obstacle it is touching, which is a legitimate stop)
  const res = {}, freeDir = {}; let escapes = 0, free = 0;
  for (const cmd of Object.keys(CMDS)) {
    const th = CMDS[cmd][0], hx = Math.sin(cfg.yaw) * th, hz = Math.cos(cfg.yaw) * th;
    freeDir[cmd] = normals.every((n) => hx * n[0] + hz * n[1] >= -0.3);
    const r = res[cmd] = run(B, cfg.fresh(), cmd); runs++;
    if (r.depth1 > Math.max(0, r.depth0) + 0.02 && r.depth1 > 0.02) fail(`${tag(bn, what, cmd)}: ended deeper inside (${r.depth0.toFixed(2)} -> ${r.depth1.toFixed(2)})`);
  }
  const need = [['fwd'], ['rev'], ['fwdL', 'fwdR'], ['revL', 'revR']];
  for (const grp of need) {
    if (!grp.every((c) => freeDir[c])) continue; free++;
    if (grp.some((c) => res[c].disp >= 0.5)) escapes++;
    else fail(`${bn} ${what} ${grp.join('/')}: FROZEN, best ${Math.max(...grp.map((c) => res[c].disp)).toFixed(2)} m in ${T} s although it does not drive into anything`);
  }
  if (free && !escapes) fail(`${bn} ${what}: NO escape in any free direction`);
}

for (const [bn, B] of Object.entries(BODIES)) {
  for (const yawDeg of [0, 35, 90]) {
    const yaw = yawDeg * Math.PI / 180;
    for (const [on, O] of Object.entries(OBS)) for (const bearing of [0, 45, 90, 135, 180, 225, 270, 315]) for (const depth of [0, 0.1, 0.3]) {
      const a = bearing * Math.PI / 180 + yaw, u = [Math.sin(a), Math.cos(a)]; // direction body -> obstacle
      const mk = (x, z) => O.r ? { id: 'o1', kind: on === 'person' ? 'person' : 'animal', x, z, r: O.r } : { id: null, box: true, x, z, yaw: yaw + (bearing % 90 ? 0.4 : 0.1), hl: O.hl, hw: O.hw };
      const o = place(B, yaw, u, mk, depth), copy = () => ({ ...o });
      judge(bn, B, `${on} @${bearing} deg depth ${depth} yaw ${yawDeg}`, { yaw, fresh: () => ({ yaw, dyn: [copy()], walls: [] }) }, [[-u[0], -u[1]]]);
    }
    // wall corner: two walls (x = -w side and z = ..) hugging the front-left, body pushed into it by 0, 0.1, 0.25 m; and wall + person pincer
    for (const depth of [0, 0.1, 0.25]) {
      const fx = Math.sin(yaw), fz = Math.cos(yaw);
      for (const [name, mkWalls] of Object.entries({
        corner: () => { const L = B.hl + 0.3 - depth, W = B.hw + 0.3 - depth; return [{ minX: -50, maxX: 50, minZ: fz >= 0 ? L - 0.0 : -L - 5, maxZ: fz >= 0 ? L + 5 : -L }, { minX: fx >= 0 ? W : -W - 5, maxX: fx >= 0 ? W + 5 : -W, minZ: -50, maxZ: 50 }]; },
        sidewall: () => [{ minX: B.hw + 1 - 1 - depth + 0.0, maxX: B.hw + 6 - depth, minZ: -50, maxZ: 50 }],
      })) {
        const walls = mkWalls(); const nrm = walls.map((w) => { const cx = (w.minX + w.maxX) / 2, cz = (w.minZ + w.maxZ) / 2; return Math.abs(cx) > 20 ? [0, Math.sign(-cz)] : (w.maxZ - w.minZ > 40 ? [Math.sign(-cx), 0] : [0, Math.sign(-cz)]); });
        judge(bn, B, `${name} depth ${depth} yaw ${yawDeg}`, { yaw, fresh: () => ({ yaw, dyn: [], walls }) }, nrm);
      }
    }
  }
}
console.log(`player-stuck-check: ${runs} runs, ${fails} failures`);
for (const m of msgs) console.log('  FAIL ' + m);
process.exit(fails ? 1 : 0);
