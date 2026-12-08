/**
 * Real animal models (5 Dec, art director: "buffalo, cow or cattle that are not properly 3D made and just random shapes... remove those").
 * Every animal in the village is now one of the real, textured, slimmed scans in public/assets/animals (cow, buffalo, goat, dog, monkey; credits in
 * docs/CREDITS.md, sources slim/animals_* and models_nature/*). No animal is built from boxes, spheres or capsules any more: tools/animal-model-check.mjs
 * fails the build if one comes back. A model is fetched once, baked to ONE static geometry (rest pose; a skinned cow is baked through its own skeleton),
 * grounded at y=0, centred, facing +Z, and shared by every InstancedMesh of that kind. Until it arrives an instanced animal has an empty (zero-area)
 * geometry, so nothing draws; the herd's own matrices are already in place and it appears the moment the file lands.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { getGLTFLoader } from './loaders.js';
import { mipBiasMaterial } from './characterLight.js';
import { computeLegs, patchGaitMaterial } from './livestockGait.js';

/** file: under public/assets; largestOnly: use the biggest mesh only (drops the cow's separate eye mesh); yaw: turns the scan so its nose is on +Z;
 *  len / height: real size in metres (len = longest horizontal extent, height used when given). */
export const REAL_ANIMALS = {
  cow: { file: 'animals/cow', largestOnly: true, yaw: 0, len: 2.0 },
  buffalo: { file: 'animals/buffalo', yaw: 0, len: 2.35 },
  goat: { file: 'models_nature/goat', yaw: 0, len: 0.78 } /* 8 Dec row 37: measured shoulder 0.70 m (tools/animal-proportion-check.mjs; cow 1.03, 2x dog 0.82), was len 1.0 = 0.90 m */,
  dog: { file: 'animals/dog', yaw: 0, len: 1.8 } /* 7 Dec: doubled (was 0.9) */,
  monkey: { file: 'animals/monkey', yaw: 0, height: 0.55 },
};

const cache = new Map();
const _v = new THREE.Vector3();

function bake(gltf, cfg) {
  gltf.scene.updateMatrixWorld(true);
  const geoms = [];
  let material = null, biggest = null;
  if (cfg.largestOnly) gltf.scene.traverse((o) => { if (o.isMesh && (!biggest || o.geometry.attributes.position.count > biggest.geometry.attributes.position.count)) biggest = o; });
  gltf.scene.traverse((o) => {
    if (!o.isMesh) return;
    if (biggest && o !== biggest) return;
    if (o.isSkinnedMesh) o.skeleton.update();
    const g = o.geometry.clone();
    const pos = g.attributes.position;
    const out = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      _v.fromBufferAttribute(pos, i);
      if (o.isSkinnedMesh) o.applyBoneTransform(i, _v);
      _v.applyMatrix4(o.matrixWorld).toArray(out, i * 3);
    }
    g.setAttribute('position', new THREE.BufferAttribute(out, 3));
    if (g.attributes.normal) {
      const nm = new THREE.Matrix3().getNormalMatrix(o.matrixWorld);
      const n = g.attributes.normal, no = new Float32Array(n.count * 3);
      for (let i = 0; i < n.count; i++) _v.fromBufferAttribute(n, i).applyMatrix3(nm).normalize().toArray(no, i * 3);
      g.setAttribute('normal', new THREE.BufferAttribute(no, 3));
    }
    const uv = g.attributes.uv;
    if (uv && uv.normalized) { const u = new Float32Array(uv.count * 2); for (let i = 0; i < uv.count; i++) { u[i * 2] = uv.getX(i); u[i * 2 + 1] = uv.getY(i); } g.setAttribute('uv', new THREE.BufferAttribute(u, 2)); }
    for (const name of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(name)) g.deleteAttribute(name);
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(pos.count * 2), 2));
    if (!g.attributes.normal) g.computeVertexNormals();
    geoms.push(g.index ? g.toNonIndexed() : g);
    material = material || (Array.isArray(o.material) ? o.material[0] : o.material);
  });
  if (!geoms.length || !material) return null;
  const geometry = geoms.length > 1 ? mergeGeometries(geoms) : geoms[0];
  geometry.rotateY(cfg.yaw || 0);
  geometry.computeBoundingBox();
  const size = geometry.boundingBox.getSize(new THREE.Vector3());
  const k = cfg.height ? cfg.height / Math.max(0.001, size.y) : cfg.len / Math.max(0.001, Math.max(size.x, size.z));
  const c = geometry.boundingBox.getCenter(new THREE.Vector3());
  geometry.translate(-c.x, -geometry.boundingBox.min.y, -c.z);
  geometry.scale(k, k, k);
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  const m = mipBiasMaterial(material.clone());
  m.metalness = 0;
  m.roughness = Math.max(m.roughness ?? 1, 0.85);
  m.side = THREE.FrontSide;
  return { geometry, material: m, size: geometry.boundingBox.getSize(new THREE.Vector3()), legsOf: () => (geometry.userData.legs ||= computeLegs(geometry.attributes.position.array)) };
}

/** Promise of { geometry, material, size } for 'cow' | 'buffalo' | 'goat' | 'dog' | 'monkey' (null when the file failed; callers then draw nothing). */
export function loadRealAnimal(kind) {
  if (!cache.has(kind)) {
    const cfg = REAL_ANIMALS[kind];
    cache.set(kind, getGLTFLoader().loadAsync(`assets/${cfg.file}.glb`).then((gltf) => bake(gltf, cfg)).catch((err) => { console.warn('animal model failed', kind, err); return null; }));
  }
  return cache.get(kind);
}

export function emptyMeshGeometry() {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(9), 3));
  g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(6), 2));
  return g;
}

const _gc = new THREE.Vector3();
/** Exact, never-stale frustum-culling sphere for a roaming herd. three reads `mesh.boundingSphere` on every cull test (main and shadow pass); this accessor
 *  rebuilds it from the current instance matrices each read (a few dozen matrices, microseconds). A hidden (zero-scale) instance is ignored; an instance
 *  parked far away just widens the sphere, so it can only draw MORE, never less, than before. Geometry swaps (empty -> real model) are picked up live. */
function liveInstanceSphere(mesh) {
  const sph = new THREE.Sphere();
  Object.defineProperty(mesh, 'boundingSphere', {
    configurable: true,
    get() {
      const a = mesh.instanceMatrix.array, n = Math.min(mesh.count, a.length / 16);
      const g = mesh.geometry; if (!g.boundingSphere) g.computeBoundingSphere();
      const gs = g.boundingSphere, gr = gs.radius;
      let minX = Infinity, minY = Infinity, minZ = Infinity, maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity, rMax = 0, any = false;
      for (let i = 0; i < n; i++) {
        const k = i * 16;
        const s = Math.sqrt(Math.max(a[k] * a[k] + a[k + 1] * a[k + 1] + a[k + 2] * a[k + 2], a[k + 4] * a[k + 4] + a[k + 5] * a[k + 5] + a[k + 6] * a[k + 6], a[k + 8] * a[k + 8] + a[k + 9] * a[k + 9] + a[k + 10] * a[k + 10]));
        if (s < 1e-6) continue;
        any = true;
        const cx = a[k] * gs.center.x + a[k + 4] * gs.center.y + a[k + 8] * gs.center.z + a[k + 12];
        const cy = a[k + 1] * gs.center.x + a[k + 5] * gs.center.y + a[k + 9] * gs.center.z + a[k + 13];
        const cz = a[k + 2] * gs.center.x + a[k + 6] * gs.center.y + a[k + 10] * gs.center.z + a[k + 14];
        if (cx < minX) minX = cx; if (cx > maxX) maxX = cx; if (cy < minY) minY = cy; if (cy > maxY) maxY = cy; if (cz < minZ) minZ = cz; if (cz > maxZ) maxZ = cz;
        if (s * gr > rMax) rMax = s * gr;
      }
      if (!any) return sph.set(_gc.set(0, -1e5, 0), 0); // nothing visible: culled
      sph.center.set((minX + maxX) / 2, (minY + maxY) / 2, (minZ + maxZ) / 2);
      sph.radius = Math.hypot(maxX - minX, maxY - minY, maxZ - minZ) / 2 + rMax;
      return sph;
    },
    set() {}, // InstancedMesh.computeBoundingSphere() assigns here; the live getter replaces it
  });
}

/** An InstancedMesh of `count` real animals of `kind`. Fill matrices / colours as usual; the real geometry and its textured material swap in on arrival.
 *  `tintBlend` 0..1 pulls the per-animal tint towards white so a scan keeps its own colours (default 0.6). `onReady(mesh, model)` runs after the swap. */
export function realAnimalMesh(kind, count, { name = `animal_${kind}`, tintBlend = 0.6, onReady = null, gait = false } = {}) {
  const mesh = new THREE.InstancedMesh(emptyMeshGeometry(), new THREE.MeshStandardMaterial({ color: 0x888070 }), Math.max(1, count));
  mesh.count = count;
  mesh.name = name;
  liveInstanceSphere(mesh); // animals roam: culled by a sphere rebuilt from the live instance matrices on every read (never stale), so a herd off screen is not drawn
  mesh.userData.realAnimal = kind;
  // 8 Dec row 50 (opt-in `gait: true`): legs swing in the vertex shader. mesh.userData.gait = { attr (per-instance phase, amplitude), legLen } exists at once (attr zeros = legs rigid),
  // the shared baked geometry gets a shallow per-mesh copy carrying that attribute, so one geometry still serves every mesh of the kind and the draw call count is unchanged.
  if (gait) mesh.userData.gait = { attr: new THREE.InstancedBufferAttribute(new Float32Array(Math.max(1, count) * 2), 2).setUsage(THREE.DynamicDrawUsage), legLen: 0.45 };
  loadRealAnimal(kind).then((model) => {
    if (!model) { mesh.visible = false; return; }
    if (gait && model.legsOf) {
      const legs = model.legsOf(), g = new THREE.BufferGeometry(), src = model.geometry;
      for (const k of ['position', 'normal', 'uv']) g.setAttribute(k, src.attributes[k]);
      if (src.index) g.setIndex(src.index);
      if (!legs.attr) legs.attr = new THREE.BufferAttribute(legs.aLeg, 3);
      g.setAttribute('aLeg', legs.attr); g.setAttribute('aGait', mesh.userData.gait.attr);
      g.boundingBox = src.boundingBox; g.boundingSphere = src.boundingSphere;
      mesh.userData.gait.legLen = legs.legLen;
      mesh.geometry = g;
      mesh.material = patchGaitMaterial(model.material.clone());
      mesh.customDepthMaterial = patchGaitMaterial(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }));
    } else {
      mesh.geometry = model.geometry;
      mesh.material = model.material;
    }
    if (mesh.instanceColor && tintBlend > 0) {
      const white = new THREE.Color(0xffffff), t = new THREE.Color();
      for (let i = 0; i < mesh.count; i++) { mesh.getColorAt(i, t); mesh.setColorAt(i, t.lerp(white, tintBlend)); }
      mesh.instanceColor.needsUpdate = true;
    }
    if (onReady) onReady(mesh, model);
  });
  return mesh;
}

/** Real height / length of a ready model, for callers that size footprints (null until loaded). */
export function realAnimalSize(kind) { const c = cache.get(kind); return c && c.size ? c.size : null; }
