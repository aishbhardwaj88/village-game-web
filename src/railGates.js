/**
 * Fatak: railway level-crossing gate pairs (her 4 Dec order). No fatak model exists in her downloads (searched fatak/phatak/gate/crossing/barrier/railway/boom:
 * only road barriers, concrete blocks and wooden/iron field gates, none a railway gate), so these are built from the shared library
 * materials (landMaterial metal), red/white striped steel-tube leaves hinged on a post each side of the road, one leaf per road edge,
 * on both sides of the line (west + east) at both crossings (village road, highway). Each leaf is a Group on its hinge, so it swings.
 * OPEN (default) = the leaf lies along the road verge pointing away from the track, entirely beyond the drawn road edge + 0.6 m, so nothing
 * can be blocked and no vehicle gets stuck; leaves have no collider (posts only, off the road). CLOSED = both leaves swing across the road.
 * The train rig (busTrain.js) is a static coach on the platform track with no passing animation, so the gates stay open; the hook is
 * setRailGatesClosed(true/false) (animates by itself, no per-frame call needed from main.js).
 * Positions come from the drawn road itself (mapRoads.drawnRoadClearance scanned at the gate line), never from the lane graph. Reads only.
 */
import * as THREE from 'three';
import { Parts } from './kit/landInstancing.js';
import { landMaterial } from './kit/landMaterials.js';
import { drawnRoadClearance } from './mapRoads.js';

const BED_X = 392, GATE_DX = 6.6, HINGE_Y = 0.95;
const CROSSINGS = [{ id: 'village', z: -15 }, { id: 'highway', z: -127 }]; // approximate; the true road span is scanned
const leaves = []; // { pivot, openYaw, closedYaw }
let target = 0, cur = 0, anim = false;

/** Contiguous drawn-road run at x = gx nearest to z0: returns [zLo, zHi] or null. */
function roadSpan(gx, z0) {
  const runs = []; let run = null;
  for (let z = z0 - 16; z <= z0 + 16; z += 0.25) {
    if (drawnRoadClearance(gx, z) > 0) { if (run && z - run[1] > 0.6) { runs.push(run); run = null; } continue; }
    if (run) run[1] = z; else run = [z, z];
  }
  if (run) runs.push(run);
  const good = runs.filter((r) => r[1] - r[0] >= 3).sort((p, q) => Math.abs((p[0] + p[1]) / 2 - z0) - Math.abs((q[0] + q[1]) / 2 - z0));
  return good[0] || null;
}

function leafMesh(len) {
  const P = new Parts({ metal: 1 });
  const segs = Math.max(4, Math.round(len / 0.5)), sl = len / segs;
  for (let i = 0; i < segs; i++) {
    const c = i % 2 ? 0xeeeae0 : 0xb83228, x = (i + 0.5) * sl;
    P.box('metal', x, 0, 0, sl, 0.09, 0.09, { color: c }); // top bar
    P.box('metal', x, -0.5, 0, sl, 0.07, 0.07, { color: c }); // lower bar
  }
  for (const k of [0.04, 0.5, 0.96]) P.box('metal', len * k, -0.25, 0, 0.05, 0.5, 0.05, { color: 0x2a2a2a }); // uprights joining the bars
  P.box('metal', len * 0.5, -0.25, 0, len * 0.97, 0.04, 0.04, { color: 0xeeeae0 }); // mid rail
  const geos = P.build(), g = new THREE.Group();
  for (const mat of Object.keys(geos)) { const m = new THREE.Mesh(geos[mat], landMaterial(mat)); m.castShadow = true; m.receiveShadow = true; m.userData.noAutoCollider = true; g.add(m); }
  return g;
}

function buildCrossing(cr) {
  const group = new THREE.Group(); group.name = `rail_gates_${cr.id}`;
  const P = new Parts({ metal: 1, concrete: 1 }), sol = [];
  for (const sx of [-1, 1]) {
    const gx = BED_X + sx * GATE_DX, span = roadSpan(gx, cr.z);
    if (!span) continue;
    const mid = (span[0] + span[1]) / 2;
    for (const sz of [-1, 1]) { // sz -1: hinge on the low-z road edge, leaf closes toward +z
      let pz = sz < 0 ? span[0] - 0.9 : span[1] + 0.9;
      for (let k = 0; k < 8 && drawnRoadClearance(gx, pz) < 0.6; k++) pz += sz * 0.3; // posts always off the road
      const len = Math.abs(mid - pz) - 0.12;
      P.box('concrete', gx, 0.55, pz, 0.26, 1.1, 0.26, { color: 0xe4e0d4 }); // post
      P.box('metal', gx, 1.12, pz, 0.3, 0.06, 0.3, { color: 0xb83228 }); // red cap
      sol.push({ minX: gx - 0.15, maxX: gx + 0.15, minZ: pz - 0.15, maxZ: pz + 0.15 });
      const pivot = new THREE.Group(); pivot.position.set(gx, HINGE_Y, pz);
      pivot.add(leafMesh(len));
      // leaf local +x; yaw about y: rotation.y = -a turns +x toward (cos a, sin a) in (x,z): open points away from the track along sx, closed toward the road middle
      const openYaw = sx > 0 ? 0 : Math.PI, closedYaw = sz < 0 ? -Math.PI / 2 : Math.PI / 2;
      pivot.rotation.y = openYaw; group.add(pivot);
      leaves.push({ pivot, openYaw, closedYaw });
    }
  }
  const geos = P.build(); let first = true;
  for (const mat of Object.keys(geos)) { const m = new THREE.Mesh(geos[mat], landMaterial(mat)); m.castShadow = true; m.receiveShadow = true; m.name = `${group.name}_${mat}`; if (first && sol.length) { m.userData.colliderBoxes = sol; first = false; } else m.userData.noAutoCollider = true; group.add(m); }
  return group;
}

function step() {
  cur += Math.sign(target - cur) * Math.min(Math.abs(target - cur), 0.02);
  for (const l of leaves) { let d = l.closedYaw - l.openYaw; if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; l.pivot.rotation.y = l.openYaw + d * cur; }
  if (cur !== target && typeof requestAnimationFrame === 'function') requestAnimationFrame(step); else anim = false;
}
/** The hook for a train rig: true = swing every gate across the road, false = open (default). */
export function setRailGatesClosed(closed) { target = closed ? 1 : 0; if (!anim && typeof requestAnimationFrame === 'function') { anim = true; requestAnimationFrame(step); } }
export const RAIL_GATE_COUNT = () => leaves.length;

export function registerRailGates(zoneManager) {
  for (const cr of CROSSINGS) zoneManager.register(`rail_gates_${cr.id}`, { x: BED_X, z: cr.z, buildRadius: 150, teardownRadius: 190, build: () => buildCrossing(cr) });
}
