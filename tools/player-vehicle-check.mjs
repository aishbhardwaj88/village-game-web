// Player vehicles vs raised no-vehicle zones (lane L5, 5 Dec). Pure node: drives a fake cycle (0.6 x 1.8 m oriented box, the real
// resolveOrientedMove from src/movement.js) with the SAME extra boxes and rise guard main.js stepCycle uses (src/playerVehicleGuard.js).
//   node tools/player-vehicle-check.mjs     exit 1 on any failure
import { resolveOrientedMove } from '../src/movement.js';
import { zoneBoxes, riseBlocked, softCap, SOFT } from '../src/playerVehicleGuard.js';
import { STEP_LIMIT, zoneHeightAt, noVehicleAt } from '../src/noVehicle.js';
import * as agents from '../src/agents.js';
import MAP from '../src/layout/mapData.json' with { type: 'json' };
import SHOP_RECTS from '../src/layout/shopRects.json' with { type: 'json' };

const HW = 0.3, HL = 0.9, DT = 1 / 60;
let fails = 0;
const fail = (m) => { fails++; console.log('FAIL', m); };

function drive(x, z, yaw, speed, secs, cls = 'cycle', hw = HW, hl = HL) {
  const pos = { x, z }, lim = STEP_LIMIT[cls];
  for (let t = 0; t < secs; t += DT) {
    const bx = pos.x, bz = pos.z, boxes = zoneBoxes(bx, bz, hl, lim), w = speed * DT;
    resolveOrientedMove(pos, yaw, Math.sin(yaw) * w, Math.cos(yaw) * w, hw, hl, boxes);
    const y0 = zoneHeightAt(bx, bz);
    if (riseBlocked(y0, zoneHeightAt(pos.x, pos.z), Math.hypot(pos.x - bx, pos.z - bz), lim, pos.x, pos.z)) { pos.x = bx; pos.z = bz; }
  }
  return pos;
}

// 1. chowk island from 20 directions, cycle and tractor
const isl = MAP.objects.find((o) => o.kind === 'solids' && o.prefix === 'new_island' && /^Raised platform/.test(o.name));
if (!isl) fail('no chowk island in mapData');
else {
  const R = Math.min(isl.r, 4.9);
  for (const [cls, hw, hl] of [['cycle', HW, HL], ['tractor', 1.0, 1.75]]) {
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2, sx = isl.cx + Math.sin(a) * 20, sz = isl.cz + Math.cos(a) * 20;
      const p = drive(sx, sz, a + Math.PI, 6, 6, cls, hw, hl);
      const d = Math.hypot(p.x - isl.cx, p.z - isl.cz);
      if (d < R) fail(`${cls} dir ${i}: centre ended inside the island (d ${d.toFixed(2)} < ${R})`);
      if (zoneHeightAt(p.x, p.z) > STEP_LIMIT[cls]) fail(`${cls} dir ${i}: ended on raised ground`);
    }
  }
  // parked inside the island: must be able to leave
  const p = drive(isl.cx, isl.cz, 0.3, 3, 4);
  if (Math.hypot(p.x - isl.cx, p.z - isl.cz) < R + 1) fail('cycle parked on the island could not leave (locked)');
}

// 2. shop otlas: ride straight at the front of every 6th shop
let shops = 0;
for (const [key, q] of Object.entries(SHOP_RECTS.rects)) {
  const pre = key.split(' | ')[0];
  if (/cart|kiosk|stand/i.test(pre)) continue;
  if (shops++ % 6) continue;
  const s = Math.sin(q.ry), c = Math.cos(q.ry); // front = local +z
  const sx = q.cx + s * (q.d / 2 + 8), sz = q.cz + c * (q.d / 2 + 8);
  const p = drive(sx, sz, Math.atan2(-s, -c), 6, 4);
  if (noVehicleAt(p.x, p.z, STEP_LIMIT.cycle)) fail(`otla ${key}: cycle ended on the otla`);
}

// 3. soft people: a walker 1 m ahead caps the cycle at SOFT.SPEED, one behind does not
agents.clear(); agents.tick(); agents.put('w', 'person', 0, HL + 1.0, 0.3);
const ahead = { ...softCap(0, 0, 0, 1, HL, HW, 5) }; // softCap reuses its result object
const behind = softCap(0, 0, 0, -1, HL, HW, 5);
if (!(ahead.ring && ahead.cap === SOFT.SPEED)) fail('walker ahead did not slow the cycle');
if (behind.ring) fail('walker behind slowed the cycle');
agents.put('player', 'player', 0, HL + 0.5, 0.6);
agents.remove('w');
if (softCap(0, 0, 0, 1, HL, HW, 5).ring) fail('the player itself slowed the cycle');

console.log(fails ? `player-vehicle-check: ${fails} FAIL` : `player-vehicle-check: PASS (island 40 approaches, ${Math.ceil(shops / 6)} otlas, soft people)`);
process.exit(fails ? 1 : 0);
