/**
 * Roaming goats and buffalo on the map's grazing grounds, pond banks and yards (8 Dec, BUG_BASH rows 37-38). They used to be static NATURE instances
 * (src/natureModels.js). Now: the real scans (src/realAnimals.js, one InstancedMesh per kind), each animal on its own src/ambientMotion.js wander.
 * No GLB animation clips are used: the scans are baked to one static shape for instancing, so the motion is whole-body (walk, turn, head-down graze).
 * Cheap: nothing steps unless the player is within 60 m of the animal (one distance test per animal), no allocation per frame, ground height
 * re-read twice a second per near animal. Free-spot gate: not inside water, not on a road, not inside a wall/collider.
 */
import * as THREE from 'three';
import { realAnimalMesh } from './realAnimals.js';
import { makeWander, stepWander, AMB } from './ambientMotion.js';
import { groundAt, markFigure } from './standOn.js';
import { positionBlocked } from './movement.js';
import { drawnRoadClearance, ROAD_EMPTY_MARGIN } from './mapRoads.js';
import { inWater } from './waterZones.js';
import * as agents from './agents.js';
import { stepGait } from './livestockGait.js';

const BODY = { goat: 0.35, buffalo: 0.9 };
const _pos = { x: 0, z: 0 }, _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3();

/** spec: { goat: [{x, z, yaw, scale, kid}], buffalo: [...] }. Returns { update(dt, camera) } and adds the meshes to `group`. */
export function createAmbientAnimals(group, scene, spec) {
  const sets = [];
  for (const kind of Object.keys(spec)) {
    const items = spec[kind]; if (!items.length) continue;
    const mesh = realAnimalMesh(kind, items.length, { name: `ambient_${kind}`, tintBlend: kind === 'buffalo' ? 0.85 : 0.5, gait: true });
    mesh.castShadow = true; mesh.receiveShadow = true; mesh.userData.noAutoCollider = true; mesh.frustumCulled = true;
    markFigure(mesh);
    const r = BODY[kind] || 0.5;
    const free = (x, z) => { _pos.x = x; _pos.z = z; return !inWater(x, z, 0.8) && drawnRoadClearance(x, z) >= ROAD_EMPTY_MARGIN + r && !positionBlocked(_pos, r); };
    const col = new THREE.Color();
    const list = items.map((it, i) => {
      const w = makeWander(kind === 'goat' && it.kid ? 'kid' : kind, it.x, it.z, it.yaw ?? 0, i * 977 + Math.floor(it.x * 13 + it.z * 7));
      w.s = (it.scale ?? 1) * (it.kid ? 0.6 : 1); w.y = 0; w.gy = 0; w.aid = `amb:${kind}:${i}`; w.nextG = i * 0.13; w.gp = i * 1.7; w.ga = 0; /* 8 Dec row 50: leg swing phase / amplitude */
      mesh.setColorAt(i, col.setScalar(0.75 + 0.25 * ((i * 37) % 10) / 10));
      return w;
    });
    group.add(mesh);
    sets.push({ mesh, list, r, gate: free });
  }
  function put(set, i) {
    const w = set.list[i];
    _e.set(0.07 * w.head, w.yaw, 0); _q.setFromEuler(_e);
    _p.set(w.x, w.y + 0.012 * w.head * Math.sin(w.phase * 3), w.z);
    _s.set(w.s, w.s, w.s);
    set.mesh.setMatrixAt(i, _m.compose(_p, _q, _s));
  }
  sets.forEach((set) => { set.list.forEach((w, i) => { w.y = groundAt(scene, w.x, w.z, 0, false); put(set, i); }); set.mesh.instanceMatrix.needsUpdate = true; });
  const near2 = AMB.NEAR * AMB.NEAR;
  let clock = 0;
  const cam = new THREE.Vector3();
  let seenAt = -1e9, last = performance.now();
  for (const set of sets) set.mesh.onBeforeRender = (r, sc, camera) => { seenAt = performance.now(); camera.getWorldPosition(cam); };
  const api = {
    update(dt, cx, cz) {
      if (dt > 0.25) dt = 0.25;
      clock += dt;
      for (const set of sets) {
        let any = false, gaitDirty = false;
        for (let i = 0; i < set.list.length; i++) {
          const w = set.list[i];
          if ((w.x - cx) ** 2 + (w.z - cz) ** 2 > near2) continue;
          stepWander(w, dt, set.gate);
          const tr = Math.atan2(Math.sin(w.yaw - (w.pr ?? w.yaw)), Math.cos(w.yaw - (w.pr ?? w.yaw))); w.pr = w.yaw; // row 61: turning steps too
          stepGait(w, Math.hypot(w.vx, w.vz) * dt, w.walking, dt, w.s, set.mesh.userData.gait.legLen, tr);
          const ga = set.mesh.userData.gait.attr.array; ga[i * 2] = w.gp; ga[i * 2 + 1] = w.ga; gaitDirty = true;
          if (clock > w.nextG) { w.nextG = clock + 0.5; w.gy = groundAt(scene, w.x, w.z, 0, false); }
          w.y += (w.gy - w.y) * Math.min(1, dt * 6);
          put(set, i); any = true;
          agents.put(w.aid, 'animal', w.x, w.z, set.r, w.vx, w.vz, !w.walking);
        }
        if (any) set.mesh.instanceMatrix.needsUpdate = true;
        if (gaitDirty) set.mesh.userData.gait.attr.needsUpdate = true;
      }
    },
  };
  if (typeof window !== 'undefined') window.__ambientAnimals = api; // tools/live-tree-audit.mjs steps the shipped update() with a fixed dt
  const tick = (now) => { requestAnimationFrame(tick); const dt = (now - last) / 1000; last = now; if (dt <= 0 || performance.now() - seenAt > 250) return; api.update(dt, cam.x, cam.z); };
  requestAnimationFrame(tick);
  return api;
}
