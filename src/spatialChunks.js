/**
 * Spatial chunks for distance-limited instanced sets (7 Dec jitter pass). A set used to be one InstancedMesh per scan part with
 * frustumCulled = false (its bounding sphere would go stale as the drawn subset changes), so every nearby copy was drawn even behind
 * the camera. Now the items are split into ~40 m cells; each cell owns its own InstancedMesh per part with a STATIC bounding sphere that
 * encloses every copy that cell could ever show, so three.js skips whole cells that are off screen. The drawn subset per cell is still
 * picked by the same distance rule, so what is visible at normal view is unchanged.
 */
import * as THREE from 'three';

export const CHUNK_CELL = 40;

/** Groups item indices by cell. Returns [{ idx: number[], minX, maxX, minZ, maxZ }] (bounds of the item positions). */
export function chunkItems(items, cell = CHUNK_CELL) {
  const map = new Map();
  for (let i = 0; i < items.length; i++) {
    const key = Math.floor(items[i].x / cell) + ',' + Math.floor(items[i].z / cell);
    let c = map.get(key);
    if (!c) { c = { idx: [], minX: 1e9, maxX: -1e9, minZ: 1e9, maxZ: -1e9 }; map.set(key, c); }
    c.idx.push(i);
    if (items[i].x < c.minX) c.minX = items[i].x; if (items[i].x > c.maxX) c.maxX = items[i].x;
    if (items[i].z < c.minZ) c.minZ = items[i].z; if (items[i].z > c.maxZ) c.maxZ = items[i].z;
  }
  return [...map.values()];
}

const _c = new THREE.Vector3();
/** Bounding sphere (local space of the mesh) enclosing the geometry of one part placed by each matrix of `idx`. */
export function chunkSphere(geometry, matrices, idx) {
  if (!geometry.boundingSphere) geometry.computeBoundingSphere();
  const gs = geometry.boundingSphere;
  const cs = [], rs = [];
  let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9, minZ = 1e9, maxZ = -1e9;
  for (const i of idx) {
    const m = matrices[i];
    _c.copy(gs.center).applyMatrix4(m);
    const e = m.elements;
    const s = Math.max(Math.hypot(e[0], e[1], e[2]), Math.hypot(e[4], e[5], e[6]), Math.hypot(e[8], e[9], e[10]));
    cs.push(_c.x, _c.y, _c.z); rs.push(gs.radius * s);
    minX = Math.min(minX, _c.x); maxX = Math.max(maxX, _c.x); minY = Math.min(minY, _c.y); maxY = Math.max(maxY, _c.y); minZ = Math.min(minZ, _c.z); maxZ = Math.max(maxZ, _c.z);
  }
  const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2, cz = (minZ + maxZ) / 2;
  let r = 0;
  for (let k = 0; k < rs.length; k++) r = Math.max(r, Math.hypot(cs[k * 3] - cx, cs[k * 3 + 1] - cy, cs[k * 3 + 2] - cz) + rs[k]);
  return new THREE.Sphere(new THREE.Vector3(cx, cy, cz), r + 0.05);
}

/** Squared distance from (fx,fz) to the item bounds of a chunk (0 inside); a chunk with this above radius squared holds nothing to draw. */
export function chunkDist2(c, fx, fz) {
  const dx = fx < c.minX ? c.minX - fx : fx > c.maxX ? fx - c.maxX : 0;
  const dz = fz < c.minZ ? c.minZ - fz : fz > c.maxZ ? fz - c.maxZ : 0;
  return dx * dx + dz * dz;
}
