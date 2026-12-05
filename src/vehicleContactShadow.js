/**
 * Soft blob contact shadow under every vehicle (27 Nov, art director: vehicles read as floating).
 * Cause: the sun's real shadow is OFF unless ?shadows=follow / a quality tier turns it on (src/main.js FOLLOW_SUN_SHADOWS), and the only
 * contact shadows (src/contactShadows.js) cover just the 4 player vehicles, axis-aligned, at y 0.012 (below the 3 to 7 cm road surface).
 * So parked and roaming vehicles had NO grounding cue at all. This module gives each vehicle a dark soft ellipse under its footprint:
 * ONE shared texture, geometry and material; ONE InstancedMesh per set (1 draw call per set, depthWrite false, 1.5 cm above the surface).
 *   const set = createVehicleShadowSet(capacity);   // add set.mesh to the scene / a cluster group
 *   set.place(i, x, y, z, yaw, len, wid);            // yaw = heading (long axis along (sin yaw, cos yaw)); y = the SURFACE height under the vehicle
 *   set.hide(i);
 */
import * as THREE from 'three';

export const SHADOW_LIFT = 0.015; // m above the surface the vehicle stands on
const SUN_DX = -0.16, SUN_DZ = -0.06; // m, along the ground projection of the sun's light (sun sits on the +x/+z side, src/scene.js createSun)
let TEX = null, GEO = null, MAT = null;

function texture() {
  // 3 Dec (owner: shadow sat away from the vehicle, it looked like it flew): the old texture was a radial blob whose dark core hid UNDER the body and whose faint rim was the only part
  // visible. Now a rounded-rectangle footprint (dense right up to the body edge, soft only on the outer rim) plus a darker contact spot at each wheel (front / rear axle, both sides).
  if (TEX) return TEX;
  // 5 Dec (Q6, art director: still floating): the old core was only ~55% of the quad and the quad itself sat at 1.2 x the model width, so the dense part hid UNDER the body and only a faint
  // rim showed, a gap-looking halo. Now the dense core runs to ~85% of the quad (= the body edge plus a few cm), soft only on the outer 12%, and place() nudges it a little away from the sun.
  const size = 256, canvas = document.createElement('canvas'); canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d'), rr = (i, r) => { const x = i, y = i, w = size - 2 * i; ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x, y, w, w, r); else ctx.rect(x, y, w, w); ctx.fill(); };
  for (let k = 0; k < 14; k++) { ctx.fillStyle = 'rgba(0,0,0,0.085)'; rr(3 + k * 2.2, 60 - k * 3.2); } // nested layers: soft outer rim, dense body footprint (about 0.7 opaque)
  for (const [cx, cy] of [[0.22, 0.2], [0.78, 0.2], [0.22, 0.8], [0.78, 0.8]]) { // wheel contact spots
    const g = ctx.createRadialGradient(cx * size, cy * size, 0, cx * size, cy * size, 0.12 * size); g.addColorStop(0, 'rgba(0,0,0,0.55)'); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, size, size);
  }
  TEX = new THREE.CanvasTexture(canvas); TEX.colorSpace = THREE.SRGBColorSpace; TEX.anisotropy = 4;
  return TEX;
}

const _m = new THREE.Matrix4(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _q = new THREE.Quaternion(), _up = new THREE.Vector3(0, 1, 0);
const _zero = new THREE.Matrix4().makeScale(0, 0, 0);

/** capacity instances; all start hidden. `set.mesh` is the one InstancedMesh. */
export function createVehicleShadowSet(capacity, name = 'vehicle_contact_shadows') {
  if (!GEO) { GEO = new THREE.PlaneGeometry(1, 1); GEO.rotateX(-Math.PI / 2); }
  if (!MAT) MAT = new THREE.MeshBasicMaterial({ map: texture(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, toneMapped: false });
  const mesh = new THREE.InstancedMesh(GEO, MAT, Math.max(1, capacity));
  mesh.name = name; mesh.frustumCulled = false; mesh.castShadow = false; mesh.receiveShadow = false; mesh.renderOrder = 1;
  for (let i = 0; i < mesh.count; i++) mesh.setMatrixAt(i, _zero);
  mesh.instanceMatrix.needsUpdate = true;
  return {
    mesh,
    place(i, x, y, z, yaw, len, wid) {
      _p.set(x, y + SHADOW_LIFT, z); _q.setFromAxisAngle(_up, yaw); _s.set(wid * 1.18, 1, len * 1.1); // plane x = width, plane z = length (heading axis)
      _p.x += SUN_DX; _p.z += SUN_DZ; // small shift away from the sun so a dark edge shows on the shadow side
      mesh.setMatrixAt(i, _m.compose(_p, _q, _s)); mesh.instanceMatrix.needsUpdate = true;
    },
    hide(i) { mesh.setMatrixAt(i, _zero); mesh.instanceMatrix.needsUpdate = true; },
  };
}

/**
 * Height of the surface a vehicle's tyres stand on at (x, z): the terrain height from `groundAt`, or the drawn road surface when higher.
 * The road mesh lies 2 to 7 cm above the terrain (src/roadNetwork.js out.y), and groundAt knows nothing about it, so vehicles on a road sank into it.
 */
export function vehicleSurfaceY(groundAt, x, z) {
  const g = groundAt ? groundAt(x, z) : 0;
  loadRoad();
  if (ROAD) { try { const s = ROAD.sample(ROAD.net(), x, z); if (s && s.a > 0.3 && s.y > g) return s.y; } catch (e) { /* terrain height */ } }
  return g;
}
/** The drawn road surface sample at (x, z) ({ a, y, rough, ... }) or null (no road there, or the road module is still loading). */
export function roadSurfaceSample(x, z) { loadRoad(); if (!ROAD) return null; try { return ROAD.sample(ROAD.net(), x, z); } catch (e) { return null; } }
let ROAD = null, ROAD_LOADING = false; const ROAD_WAITERS = [];
function loadRoad() {
  if (!ROAD && typeof window !== 'undefined' && !ROAD_LOADING) { // lazy: keeps this module free of the map JSON imports so node checks can load it
    ROAD_LOADING = true;
    Promise.all([import('./mapRoads.js'), import('./roadNetwork.js')]).then(([m, r]) => { ROAD = { net: m.mapRoadNetwork, sample: r.sampleSurface }; ROAD_WAITERS.splice(0).forEach((f) => f()); }).catch(() => {});
  }
}
/** 3 Dec: parked vehicles are placed ONCE; if the road surface was not loaded yet they stood on the bare terrain (2 to 7 cm under the road: shadow hidden, tyres sunk). Call fn again once it is. Returns true if already ready (fn not queued). */
export function whenSurfaceReady(fn) { loadRoad(); if (ROAD || typeof window === 'undefined') return true; ROAD_WAITERS.push(fn); return false; }

/**
 * 4 Dec (her complaint: some vehicles still had no shadow). Contact shadows for vehicles that are baked into shared batches or built by other
 * modules (pilot vehicles, scooters, ice-cream carts, the jeep, ride-nook cycles, main-road tractors): ONE instanced draw per call, added to `parent`
 * (a scene or zone group, NEVER the batched model group). spots: [{ x, z, yaw (heading), len, wid }]; groundFn(x, z) terrain height (or null).
 */
export function addStaticShadows(parent, spots, groundFn, name = 'static_vehicle_shadows') {
  if (!spots.length) return null;
  const set = createVehicleShadowSet(spots.length, name); parent.add(set.mesh);
  const put = () => spots.forEach((q, i) => set.place(i, q.x, vehicleSurfaceY(groundFn, q.x, q.z), q.z, q.yaw, q.len, q.wid));
  put(); whenSurfaceReady(put); // the road surface loads lazily: re-seat once it is known
  return set;
}
/** Footprint (heading z = length, x = width) of baked parts [{ geo }] in their own frame, plus the world spot of a placement matrix M. */
export function partsFootprint(parts) {
  const b = new THREE.Box3(); for (const p of parts) { p.geo.computeBoundingBox(); b.union(p.geo.boundingBox); }
  return { len: Math.max(0.8, b.max.z - b.min.z), wid: Math.max(0.5, b.max.x - b.min.x) };
}
export function matrixSpot(M, fp) {
  const pos = new THREE.Vector3().setFromMatrixPosition(M), yaw = new THREE.Euler().setFromRotationMatrix(M, 'YXZ').y;
  return { x: pos.x, z: pos.z, yaw, len: fp.len * 1.05, wid: fp.wid * 1.05 };
}
