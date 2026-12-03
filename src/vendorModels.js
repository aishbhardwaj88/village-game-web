/**
 * Vendor carts (stage 4, 3 Dec 2026): five Sketchfab CC BY street-food carts, slimmed by tmp/s4/build_*.mjs to public/assets/models_vendors/
 * (3k to 6.6k tris and 42 to 165 KB each, 256 to 512 px WebP, no animation, no camera, Meshopt). Every author poster, brand name, price
 * and phone number was cut out of the models; the boards are painted in code by src/vendorSigns.js (shared canvas textures).
 * One of each, spread over the village. Streams after Play through src/propGate.js (gateRadius 0, one request per file, hidden by
 * distance: size 0.6 gives a 96 m show radius). No real-time shadows, no extra lights; a shared blob contact shadow grounds each cart.
 * Credits: tmp/order/credits-stage4.md. Spots found with tools/vehicle-spots.mjs (road margin >= 0.9 m, buildings >= 1 m, clear of
 * crops and other placed items by 6 m, 1 m of standing room in front). Front (+z) faces the nearest lane.
 */
import * as THREE from 'three';
import { colliderBoxFromTransform } from './collision.js';
import { registerPropSite } from './propGate.js';
import { createVehicleShadowSet, vehicleSurfaceY } from './vehicleContactShadow.js';
import { applyVendorSigns, vendorSignsFontsReady } from './vendorSigns.js';

export const VM = 'assets/models_vendors/';
const ROT = { '+z': 0, '-z': Math.PI, '+x': -Math.PI / 2, '-x': Math.PI / 2 };
// h = real height in m (to the canopy), front = model axis that serves customers, theme = sign wording (src/vendorSigns.js)
export const VENDORS = [
  { id: 'icecream_thela', file: 'vendor_icecream.glb', theme: 'kulfi', h: 2.0, front: '+z', x: 546.9, z: 98.3, yaw: -2.946 }, // school gate, west of the gate (the older cart is 7.5 m east)
  { id: 'panipuri_thela', file: 'vendor_panipuri.glb', theme: 'panipuri', h: 2.1, front: '+x', x: 638.8, z: 13.9, yaw: 0 }, // cross road east of the chowk
  { id: 'bhelpuri_shop', file: 'vendor_bhel.glb', theme: 'bhel', h: 2.0, front: '+z', x: 539.0, z: -117.4, yaw: 3.128 }, // beside the bus shelter, facing the highway
  { id: 'chaat_thela', file: 'vendor_chaat.glb', theme: 'chaat', h: 2.04, front: '+z', x: 683.8, z: -97.8, yaw: 1.444 }, // temple fair side, east of the temple, facing the lane
  { id: 'fruit_cart', file: 'vendor_fruit.glb', theme: 'phal', h: 1.82, front: '+x', x: 611.1, z: -90.1, yaw: -0.127 }, // market lane by the tailor
];

export function registerVendorCarts(scene, groundAt) {
  VENDORS.forEach((v) => {
    registerPropSite({
      name: `vendor_${v.id}`, gateRadius: 0, center: { x: v.x, z: v.z }, extent: 4,
      items: [{ url: `${VM}${v.file}`, size: 0.6 }],
      makeGroup: () => new THREE.Group(), build: (gltfs, group) => buildCart(v, gltfs[0], group, groundAt),
    });
  });
}

function buildCart(v, gltf, group, groundAt) {
  if (!gltf) return;
  const model = gltf.scene.clone(true); // one parse per file; propGate keeps the source
  applyVendorSigns(model, v.theme); vendorSignsFontsReady();
  model.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
  const inner = new THREE.Group(); inner.add(model); inner.rotation.y = ROT[v.front];
  inner.updateMatrixWorld(true);
  let b = new THREE.Box3().setFromObject(inner); const sz = b.getSize(new THREE.Vector3());
  const k = v.h / sz.y; inner.scale.setScalar(k); inner.updateMatrixWorld(true);
  b = new THREE.Box3().setFromObject(inner);
  inner.position.set(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2); // centred on x, z, wheels on y 0
  const w = b.max.x - b.min.x, d = b.max.z - b.min.z;
  const set = new THREE.Group(); set.name = `vendor_${v.id}`; set.add(inner);
  const sy = vehicleSurfaceY(groundAt, v.x, v.z);
  set.position.set(v.x, sy, v.z); set.rotation.y = v.yaw; set.updateMatrixWorld(true);
  const shadows = createVehicleShadowSet(1, `vendor_shadow_${v.id}`);
  group.add(shadows.mesh); shadows.place(0, v.x, sy, v.z, v.yaw, d, w);
  set.userData.propSize = Math.max(w, d);
  set.userData.colliderBoxes = [colliderBoxFromTransform(w * 0.95, d * 0.95, new THREE.Matrix4().makeRotationY(v.yaw).setPosition(v.x, 0, v.z))];
  group.add(set);
}
