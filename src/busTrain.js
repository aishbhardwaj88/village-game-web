/**
 * 4 Dec 2026 (her YES): one generic Indian bus parked at the bus-adda corridor and one static LHB coach standing on the station siding.
 * Both are single-mesh, single-material, vertex-coloured GLBs (public/assets/vehicles_free/indian_bus.glb, lhb_coach.glb; made from the CC BY Sketchfab
 * models credited in docs/CREDITS.md: textures, cab, lettering and seats baked away, so no brand, operator or maker mark survives).
 * Streams after Play like every parked vehicle (src/propGate.js, gateRadius 0, shows within the 265 m cap, freed beyond load radius + 60 m).
 * No driver or owner: parked vehicles unchanged, the train is static. Neither mesh casts a sun shadow: the shared soft contact shadow
 * (src/vehicleContactShadow.js, 1 instanced draw) is the only shadow. Cost when in view: 2 draw calls per vehicle (body + contact shadow), 0 outside the show radius.
 * Bus: south verge of the highway (z -134.2), nose west = left-hand traffic, 22 m from the bus adda across the highway; tools/vehicle-spots.mjs rules
 *   (road clear >= 0.6 m beyond the drawn band + apron, building >= 0.4 m, clear of the parked mini truck) checked with DIM 11.5 x 2.9.
 * Train: west railway line (src/kit/railway.js: rails at x 391.3 and 392.7, head top y 0.33, platform z -112..-72), coach on the track beside the platform,
 *   scaled 0.72 so the wheel gauge matches the drawn 1.4 m rails; clear of the highway crossing (z -135.5..-113.5) by 10 m and of the platform ends by 10 m.
 */
import * as THREE from 'three';
import { colliderBoxFromTransform } from './collision.js';
import { registerPropSite } from './propGate.js';
import { frontFix, fitLen, footOffsetY } from './vehicleFit.js';
import { createVehicleShadowSet, vehicleSurfaceY, whenSurfaceReady } from './vehicleContactShadow.js';

const RAIL_TOP = 0.33, BALLAST_TOP = 0.16; // railway.js: rail head top 0.31 + 0.02, sleeper top 0.16
export const BUS_TRAIN = [
  { file: 'indian_bus', x: 505, z: -134.2, yaw: 4.699, width: 2.9, onRail: false }, // highway south verge, nose west
  { file: 'lhb_coach', x: 392, z: -92, yaw: 0, width: 2.8, onRail: true }, // on the rails beside the platform, long axis along z
];

export function registerBusTrain(scene, groundAt) {
  for (const v of BUS_TRAIN) {
    const len = fitLen(v.file, 10);
    registerPropSite({
      name: `bus_train_${v.file}`, gateRadius: 0, center: { x: v.x, z: v.z }, extent: len / 2 + 4,
      items: [{ url: `assets/vehicles_free/${v.file}.glb`, size: len }],
      makeGroup: () => new THREE.Group(), build: (gltfs, group) => build(v, len, gltfs[0], group, groundAt),
    });
  }
}

function build(v, len, g, group, groundAt) {
  if (!g) return;
  const shadows = createVehicleShadowSet(1, `${v.file}_contact_shadow`);
  group.add(shadows.mesh);
  const m = g.scene.clone(true);
  m.traverse((o) => { if (o.isMesh && o.material) o.material = Array.isArray(o.material) ? o.material.map((x) => x.clone()) : o.material.clone(); });
  m.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(m), size = box.getSize(new THREE.Vector3()), ctr = box.getCenter(new THREE.Vector3());
  const k = len / Math.max(size.x, size.z);
  const holder = new THREE.Group();
  holder.name = `village_${v.file}`;
  holder.userData.propSize = len;
  m.scale.multiplyScalar(k);
  m.position.set(-ctr.x * k, footOffsetY(v.file, box.min.y, size.y, k), -ctr.z * k); // tyre / wheel tread contact on holder y 0
  holder.add(m);
  holder.rotation.y = v.yaw + frontFix(v.file);
  const seat = () => {
    const sy = v.onRail ? RAIL_TOP : vehicleSurfaceY(groundAt, v.x, v.z);
    holder.position.set(v.x, sy, v.z);
    shadows.place(0, v.x, v.onRail ? BALLAST_TOP : sy, v.z, v.yaw, len, v.width);
    holder.updateMatrixWorld(true);
  };
  seat();
  if (!v.onRail) whenSurfaceReady(seat); // road surface loads lazily: re-seat once it is known
  m.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = true; } }); // contact shadow only
  holder.userData.colliderBoxes = [colliderBoxFromTransform(v.width, len, new THREE.Matrix4().makeRotationY(v.yaw).setPosition(v.x, 0, v.z))];
  group.add(holder);
}
