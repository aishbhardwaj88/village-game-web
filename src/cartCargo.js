/**
 * 4 Dec: loaded tractor trolleys and bullock carts. Cargo = ONE merged mesh per loaded vehicle (geometry in src/cartCargoGeo.js, shared by seed),
 * on a shared library material (thatch / jute / metal_shop via getTiledMaterial, vertex-colour variation, no flat colours).
 *  - Parked: PARKED_LOADS below picks which parked trolley / cart carries what (keyed by file + rounded x,z so villageVehicles.js rows stay untouched).
 *  - Roaming: a roaming tractor + trolley (src/roamingTraffic.js 'old_tractor' kind, driver = the baked seat_tractor rider) carries a load most of
 *    the time; the traffic code allows at most ONE loaded roaming rig at a time (one extra draw call).
 * Draw calls: +1 per visible loaded vehicle (1 material, 1 merged mesh). Triangles: see tools/cart-cargo-check.mjs (about 0.3 - 1.0k per load).
 * No shadows cast by the cargo (the vehicle blob shadow covers it), no colliders (vehicle colliders unchanged, the load stays inside the bed footprint).
 */
import * as THREE from 'three';
import { getTiledMaterial } from './materials.js';
import { buildCargo, BEDS, scaledBed, KINDS } from './cartCargoGeo.js';

export { KINDS as CARGO_KINDS };
// parked loads: `${file}|${round(x)}|${round(z)}` -> cargo kind  (tractor trolleys beside fields, bullock carts on farm lanes / the dairy lane)
export const PARKED_LOADS = {
  'trailer_pack|614|-221': 'sheaves', // behind the tractor on our wheat track edge
  'trailer_pack|280|-99': 'straw', // west haystack, farm loop
  'bull_cart|565|197': 'straw', // beside the field gate on the main road
  'bull_cart|640|80': 'cans', // outer lane south, gurukul side
};
const REPEAT = { thatch: 1.2, jute: 1.5, metal_shop: 1 };
const matCache = new Map();
function material(name) {
  let m = matCache.get(name);
  if (!m) { m = getTiledMaterial(name, { repeatX: REPEAT[name], repeatY: REPEAT[name], roughness: 1, vertexColors: true }); matCache.set(name, m); }
  return m;
}
const geoCache = new Map(); // `${bedKey}|${scale}|${kind}|${seed}` -> built cargo (geometry shared by every copy)

/** mesh for a load on bed `bedKey` ('trailer_pack' | 'bull_cart') at scale s, or null */
export function cargoMesh(bedKey, kind, seed = 1, s = 1) {
  if (!BEDS[bedKey] || !KINDS.includes(kind)) return null;
  const key = `${bedKey}|${s}|${kind}|${seed}`;
  let c = geoCache.get(key); if (!c) { c = buildCargo(kind, scaledBed(BEDS[bedKey], s), seed); geoCache.set(key, c); }
  const m = new THREE.Mesh(c.geometry, material(c.mat));
  m.name = `cargo_${kind}`; m.castShadow = false; m.receiveShadow = true; m.userData.cargo = kind;
  return m;
}

/** parked hook: add the configured load (if any) to `parent` (the vehicle holder / the bull-cart set, vehicle-local frame). s = scale of the vehicle. */
export function addCartCargo(parent, file, x, z, s = 1) {
  const kind = PARKED_LOADS[`${file}|${Math.round(x)}|${Math.round(z)}`];
  if (!kind) return null;
  const m = cargoMesh(file, kind, Math.round(x * 7 + z * 13) & 255, s); if (m) parent.add(m);
  return m;
}

// ---------------------------------------------------------------- roaming rig: tractor (front) + trolley (behind), one rigid template
export const RIG = { LEN: 6.5, SHIFT: 1.65, TROLLEY_Z: -1.55 }; // composite centred on z 0: tractor centre +1.65 (len 3.2), trolley centre -1.55 (len 3.4, tongue tip on the drawbar)
/** the trolley half of the roaming rig, built the same way as villageVehicles.js places a parked trailer_pack (scaled to 3.4 m, tyre contact y 0), centred at RIG.TROLLEY_Z */
export async function makeRigTrolley({ getGLTFLoader, fetchModel, assetUrl, exemptModelUrls }, fitLen, footOffsetY) {
  const url = assetUrl('assets/vehicles_free/trailer_pack.glb'); exemptModelUrls.add(url);
  const g = await getGLTFLoader().parseAsync(await fetchModel(url), url.slice(0, url.lastIndexOf('/') + 1));
  const m = g.scene; m.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(m, true), size = box.getSize(new THREE.Vector3()), ctr = box.getCenter(new THREE.Vector3());
  const k = fitLen('trailer_pack', 3.4) / Math.max(size.x, size.z);
  m.scale.multiplyScalar(k); m.position.set(-ctr.x * k, footOffsetY('trailer_pack', box.min.y, size.y, k), -ctr.z * k);
  const wrap = new THREE.Group(); wrap.name = 'rig_trolley'; wrap.add(m); wrap.position.z = RIG.TROLLEY_Z;
  return wrap;
}
/** a cargo mesh for a roaming trolley (rig frame: the trolley wrap sits at RIG.TROLLEY_Z, so the load is shifted with it) */
export function rigCargo(kind, seed) {
  const m = cargoMesh('trailer_pack', kind, seed, 1); if (m) m.position.z = RIG.TROLLEY_Z;
  return m;
}
