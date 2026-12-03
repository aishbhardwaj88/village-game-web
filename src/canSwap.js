import * as THREE from 'three';
/**
 * One rule for every spawn, respawn, recycle, hide and delete of a person or vehicle:
 * only when the object is OUTSIDE the camera frustum AND farther than MIN_DIST from the camera.
 * Also holds the debug counter window.__popCheck (anything that goes visible->hidden or is removed while in view).
 */
export const MIN_DIST = 45;
let camera = null, stamp = -1;
const frustum = new THREE.Frustum(), pv = new THREE.Matrix4(), sph = new THREE.Sphere(), cp = new THREE.Vector3();
export function setSwapCamera(c) { camera = c; }
export function getSwapCamera() { return camera; }
function refresh() {
  if (!camera) return false;
  const now = performance.now(); if (now - stamp < 4) return true; stamp = now;
  camera.updateMatrixWorld(); pv.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
  frustum.setFromProjectionMatrix(pv); camera.getWorldPosition(cp); return true;
}
export function inFrustum(x, y, z, radius = 2) {
  if (!refresh()) return false; sph.center.set(x, y, z); sph.radius = radius; return frustum.intersectsSphere(sph);
}
/** true only when nobody can see the swap: outside the frustum and beyond MIN_DIST */
export function canSwap(pos, radius = 2) {
  if (!refresh()) return false; // no camera yet: never swap blind
  const y = pos.y === undefined ? 1 : pos.y + 1;
  const dx = pos.x - cp.x, dy = y - cp.y, dz = pos.z - cp.z;
  if (dx * dx + dy * dy + dz * dz <= MIN_DIST * MIN_DIST) return false;
  sph.center.set(pos.x, y, pos.z); sph.radius = radius;
  return !frustum.intersectsSphere(sph);
}
const pop = (typeof window !== 'undefined') ? (window.__popCheck = window.__popCheck || { count: 0, events: [], swaps: 0 }) : { count: 0, events: [], swaps: 0 };
/** call right before hiding/removing: counts it if the object is still in view */
export function notePop(label, pos, radius = 2) {
  pop.swaps++;
  if (inFrustum(pos.x, (pos.y || 0) + 1, pos.z, radius)) { pop.count++; if (pop.events.length < 20) pop.events.push(label + '@' + pos.x.toFixed(0) + ',' + pos.z.toFixed(0)); }
}
