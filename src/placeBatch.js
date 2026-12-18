import * as THREE from 'three';
import { frameBudget } from './frameQueue.js';
import { setBatchedRefresh } from './standOn.js';
import { getPlantFocus } from './realPlants.js';

/**
 * Village-wide BatchedMesh per shared place material (spike, 4 Nov). Every staged place model already has one mesh per material;
 * this folds those meshes of ALL batched places into ONE BatchedMesh per material, so a view with ten places costs
 * one draw per material, not ten.
 *
 * - The source meshes STAY in the scene graph on layer 1 (the camera never draws layer 1), so collision (src/autoColliders.js reads
 *   visible meshes), zone hiding and teardown work exactly as before. Only the drawing moves.
 * - Each place's world matrix becomes the instance matrix; the weathering shader (stagingYard addWeathering) adds batchingMatrix to
 *   its world position, so the mottling reads the same world coordinates as before.
 * - GLB attributes are dequantised to plain Float32 (position, normal, uv, color) so every geometry in a batch matches.
 * - Geometry is cached per source key and never freed (BatchedMesh space is bump-allocated); instances are freed on teardown.
 */
export const HIDDEN_LAYER = 1;
const root = new THREE.Group();
root.name = 'place_batches';
export function placeBatchRoot() { return root; }

const batches = new Map(); // material -> BatchedMesh
const geoCache = new Map(); // `${key}|${material uuid}` -> geometry id
const entries = new Set(); // { src, batch, gid, iid, key }

const IDENTITY = new THREE.Matrix4();
const eligible = (o) => o.isMesh && o.name !== 'tyre' && !o.isInstancedMesh && !o.isSkinnedMesh && !Array.isArray(o.material) && o.material.userData.placeBatchable && (!o.material.userData.worldBakedOnly || o.matrixWorld.equals(IDENTITY))
  && (!o.material.transparent || o.material.userData.batchTransparent) && !(o.material.alphaTest > 0) && o.geometry.attributes.position && o.geometry.attributes.normal && o.geometry.attributes.uv && o.geometry.attributes.color;

/** Materials of one texture set that differ ONLY in UV repeat share a batch: the repeat ratio is baked into the geometry UVs (same look, one draw). */
function setKey(mat) {
  const t = mat.map;
  if (!t || !t.source || mat.aoMap || mat.vertexColors !== true && mat.userData.worldBakedOnly || mat.userData.noRepeatFold || t.rotation || mat.alphaMap) return null;
  return (naturalCast(mat) ? 'c' : 'n:' + mat.name) + (mat.userData.worldBakedOnly ? 'wb' : '') + '|' + t.source.uuid + '|off' + t.offset.x + ',' + t.offset.y + '|' + (mat.normalMap ? mat.normalMap.source.uuid + ':' + mat.normalMap.offset.x + ',' + mat.normalMap.offset.y + ',' + mat.normalMap.repeat.x + ',' + mat.normalMap.repeat.y : '') + '|' + (mat.roughnessMap ? mat.roughnessMap.source.uuid : '') + '|' + Math.round(mat.roughness * 20) / 20 + '|' + mat.metalness + '|' + mat.color.getHex() + '|' + mat.vertexColors + '|' + mat.side + '|' + (mat.onBeforeCompile === Material.prototype.onBeforeCompile ? 'p' : mat.customProgramCacheKey());
}
const Material = THREE.Material;
const leaders = new Map(); // setKey -> leader material

// tools/draw-call-audit.mjs's only consumer (window.__pbDbg, deduped into a Set there). Gated the same way src/main.js
// gates window.__dopahar itself (`?dev=1` or `?proof=1`, the query param that tool actually loads with) — found ungated,
// so every real player's session was pushing one string onto a never-cleared, never-read global array for every single
// batched mesh instance for the whole session (every place streamed in, forever): an unbounded memory leak in normal
// play, invisible to any one-frame screenshot check. Computed once at module load, not per call.
const PB_DEBUG = typeof location !== 'undefined' && (new URLSearchParams(location.search).has('dev') || new URLSearchParams(location.search).has('proof'));

/** One attribute as plain Float32 (`scale` per component, or null). Plain Float32 arrays copy in one go; quantised/normalised
 *  or interleaved attributes go through getComponent (the per-vertex getX/getY/getZ .call loop cost ~170 ms per big place). */
function plainFloat(a, size, scale) {
  const n = a.count, f = new Float32Array(n * size);
  if (!a.isInterleavedBufferAttribute && a.array instanceof Float32Array && !a.normalized && a.itemSize === size) f.set(a.array.subarray(0, n * size));
  else for (let i = 0; i < n; i++) for (let k = 0; k < size; k++) f[i * size + k] = a.getComponent(i, k);
  if (scale && (scale[0] !== 1 || scale[1] !== 1)) for (let i = 0; i < n; i++) for (let k = 0; k < size; k++) f[i * size + k] *= scale[k];
  return f;
}
function plainIndex(src) {
  if (src.index) { const ia = src.index.array; return ia instanceof Uint32Array ? ia.slice() : Uint32Array.from(ia); }
  const n = src.attributes.position.count, out = new Uint32Array(n);
  for (let i = 0; i < n; i++) out[i] = i;
  return out;
}
function flat(src, ratio = [1, 1]) {
  const g = new THREE.BufferGeometry();
  for (const [name, size] of [['position', 3], ['normal', 3], ['uv', 2], ['color', 3]]) g.setAttribute(name, new THREE.BufferAttribute(plainFloat(src.attributes[name], size, name === 'uv' ? ratio : null), size));
  g.setIndex(new THREE.BufferAttribute(plainIndex(src), 1));
  return g;
}

/** Same rule as mergeUtils.js NO_SHADOW_MATERIALS: small jute sacks cast no useful shadow and every caster costs a second draw in the shadow pass. */
const NO_SHADOW_NAMES = new Set(['jute', 'hb_jute']);

// Kept off mat.userData: Material.copy() JSON-serialises userData, and a twin pointing back at its material is circular.
// One batch per (material, shadow flag): the material's natural flag uses the material itself as key, the other flag a twin key.
const castTwins = new WeakMap();
const naturalCast = (mat) => !mat.userData.batchNoShadow && !NO_SHADOW_NAMES.has(mat.name);
// Sun shadows are off unless ?shadows=follow (src/main.js FOLLOW_SUN_SHADOWS): no shadow pass runs, so a cast / no-cast twin of the
// same material only splits one draw into two. With shadows off every material keeps ONE batch (9 Nov, P1 zone draw calls).
const SHADOWS_ON = typeof location !== 'undefined' && new URLSearchParams(location.search).get('shadows') === 'follow';
function batchFor(mat, cast = true, exact = false) {
  const nat = naturalCast(mat);
  const want = !SHADOWS_ON ? nat : exact ? !!cast : nat && (mat.userData.worldBakedOnly ? cast : true);
  let bk = mat;
  if (want !== nat) { let t = castTwins.get(mat); if (!t) castTwins.set(mat, t = {}); bk = t[want] || (t[want] = { mat, want }); }
  let b = batches.get(bk);
  if (!b) {
    b = new THREE.BatchedMesh(16, 12000, 36000, mat); // 17 Dec (memory): starts small and grows 1.5x (was 60k and 2x: 240 MB reserved for 115 MB used, on CPU and GPU)
    b.name = 'placebatch_' + mat.name;
    b.castShadow = want; b.receiveShadow = true;
    b.frustumCulled = false; // instances are culled one by one
    b.userData.noAutoCollider = true; // the hidden source meshes carry the colliders
    b.userData.visualOnly = true;
    batches.set(bk, b);
    root.add(b);
  }
  return b;
}

/** Moves the drawing of `model`'s eligible meshes into the shared batches; call once, after the model (and any folded-in lanterns) is final.
 *  `deadline` (performance.now() ms): stop after the mesh that passes it and return false; calling again resumes (batched meshes carry
 *  placeBatched). A part-batched model looks exactly like a whole one: each mesh is drawn either by its source or by its batch instance. */
const _todo = [];
export function batchPlaceModel(model, key, exactCast = false, deadline = Infinity) {
  model.updateWorldMatrix(true, true);
  _todo.length = 0;
  model.traverse((o) => { if (eligible(o) && !o.userData.placeBatched) _todo.push(o); });
  for (let n = 0; n < _todo.length; n++) {
    const o = _todo[n];
    batchOne(o, key, exactCast);
    if (n + 1 < _todo.length && performance.now() > deadline) { _todo.length = 0; return false; }
  }
  _todo.length = 0;
  return true;
}
function batchOne(o, key, exactCast) {
    let mat = o.material, ratio = [1, 1];
    const sk = setKey(mat);
    if (sk) {
      const lead = leaders.get(sk);
      if (!lead) leaders.set(sk, mat);
      else if (lead !== mat) { ratio = [mat.map.repeat.x / lead.map.repeat.x, mat.map.repeat.y / lead.map.repeat.y]; mat = lead; }
    }
    if (PB_DEBUG) (globalThis.__pbDbg ||= []).push(sk || ('NOKEY|' + mat.name));
    const b = batchFor(mat, exactCast || mat.userData.worldBakedOnly ? o.castShadow : true, exactCast);
    const ck = key + '|' + o.name + '|' + (o.material.userData.siteProps ? 'sp' + o.geometry.attributes.position.count + '|' + o.material.name + '|' + o.material.roughness : o.material.uuid); // site builders make a fresh material clone per build; geometry is deterministic, so key by shape to avoid re-adding on every re-stream
    let gid = geoCache.get(ck);
    if (gid === undefined) {
      const geo = flat(o.geometry, ratio);
      const nv = geo.attributes.position.count, ni = geo.index.count;
      if (b.unusedVertexCount < nv || b.unusedIndexCount < ni) b.setGeometrySize(Math.max(Math.ceil(b._maxVertexCount * 1.5), b._nextVertexStart + nv), Math.max(Math.ceil(b._maxIndexCount * 1.5), b._nextIndexStart + ni));
      gid = b.addGeometry(geo);
      geoCache.set(ck, gid);
    }
    if (b.instanceCount >= b.maxInstanceCount) b.setInstanceCount(b.maxInstanceCount * 2);
    const iid = b.addInstance(gid);
    o.updateWorldMatrix(true, false);
    b.setMatrixAt(iid, o.matrixWorld);
    b.setVisibleAt(iid, false);
    o.layers.set(HIDDEN_LAYER);
    o.userData.placeBatched = true;
    if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
    const bs = o.geometry.boundingSphere, wc = bs.center.clone().applyMatrix4(o.matrixWorld), wsx = Math.max(o.matrixWorld.getMaxScaleOnAxis(), 1e-3);
    entries.add({ src: o, batch: b, gid, iid, ratio, cx: wc.x, cz: wc.z, r: bs.radius * wsx, low: null, far: false });
}
/** A batched source whose vertices were edited after batching (src/standOn.js settles static props onto the ground): re-upload its geometry. */
setBatchedRefresh((o) => {
  for (const e of entries) if (e.src === o) {
    const geo = flat(o.geometry, e.ratio);
    try { e.batch.setGeometryAt(e.gid, geo); } catch (err) { console.warn('placeBatch: re-upload failed', o.name, err); }
  }
});

const pending = []; // { model, key, age }
let pCursor = 0;
const syncWork = { deadline: Infinity, folds: 0 }; // this frame's batching deadline, shared by the people/live first-time folds
/** People / live first-time folds: two a frame always (so they progress while place batching is busy), more while the frame's budget lasts. */
function foldAllowed() { return syncWork.folds++ < 2 || performance.now() < syncWork.deadline; }
/** Like batchPlaceModel, for builders that return a group before the zone manager has added it to the scene: batches once the group is rooted. */
export function batchPlaceModelWhenRooted(model, key, late = false) { pending.push({ model, key, age: 0, late, rooted: false }); }

/** The village-wide static merge (src/mergeUtils.js mergeAcrossGroups): its per-material meshes whose material is a place-batch material
 *  join that material's batch instead of costing a call of their own. Each keeps its own shadow flag (exact), its distance gate (the
 *  source mesh's .visible is mirrored every frame) and its colliders (the source stays in the graph on the hidden layer). */
export function batchStaticGroup(group, key) { pending.push({ model: group, key, age: 0, late: false, rooted: false, exact: true, tiled: true, live: true }); }

/** After a static group is batched: its leftover merged meshes whose material can live in a shared live batch (tree foliage and leaf
 *  cards, whose wind is vertex-local) join that batch as still instances, so the village merge's tree cells and the trees' own batch
 *  are one draw, not two (9 Nov, P1 zone draw calls). */
function batchStaticLive(group) {
  group.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || o.isBatchedMesh || o.userData.placeBatched || o.layers.mask === 1 << HIDDEN_LAYER) return;
    const m = o.material;
    if (Array.isArray(m) || !m.isMeshStandardMaterial || !m.userData.liveBatchable && !/^tree_/.test(m.name || '')) return;
    if (!liveEligible(o)) return;
    o.userData.placeBatched = true;
    batchLiveMesh(o, { static: true });
  });
}

/** Double-sided transparent materials (decals, nets, posters) draw twice in three (back faces, then front). Flat cards gain nothing
 *  from the second pass, so they draw once: one call instead of two per decal mesh, same look (9 Nov, P1 zone draw calls). */
function singlePassCards(root) {
  root.traverse((o) => {
    const m = o.material;
    if (!o.isMesh || !m || Array.isArray(m)) return;
    if (m.transparent && m.side === THREE.DoubleSide && !m.forceSinglePass && !m.userData.twoPass) m.forceSinglePass = true;
  });
}

/** World-baked static groups built after the village merge (road events, vendors2, life scenes 2, cyclist events): their code-built tiled meshes
 *  (geometry already in world space, so the world-space mottling shaders stay correct) join one batch per material and shadow flag. */
const TILED = new Set(['wood', 'metal', 'concrete', 'plaster', 'brick', 'terracotta', 'tin', 'jute', 'tarpaulin']);
function markTiled(root) {
  root.traverse((o) => {
    const m = o.isMesh && !o.isInstancedMesh && !Array.isArray(o.material) ? o.material : null;
    if (!m || !m.isMeshStandardMaterial || m.transparent || !m.map || !TILED.has(m.name) || m.userData.placeBatchable || m.userData.baseGrime) return;
    m.userData.placeBatchable = true; m.userData.worldBakedOnly = true;
  });
}
export function batchLateGroup(group, key) { pending.push({ model: group, key, age: 0, late: true, rooted: false, tiled: true }); }

/** Static capsule-people InstancedMeshes (ride nooks, vendors, small shops, ambient life scenes) fold into ONE BatchedMesh with one shared
 *  material and per-instance colour; the source meshes stay in the graph on the hidden layer and drive visibility. */
const peopleSrc = []; // { mesh, iids, last }
let peopleBatch = null, peopleCount = 0;
const peopleGeo = new Map();
export function batchPeopleMesh(mesh) { peopleSrc.push({ mesh, iids: null, last: null, age: 0 }); }
/** Re-copy a batched people mesh's instance matrices into the shared batch (after they were moved, e.g. settled on the ground). */
export function refreshPeopleMesh(mesh) {
  const e = peopleSrc.find((s) => s.mesh === mesh);
  if (!e || !e.iids) return;
  const mm = new THREE.Matrix4();
  mesh.updateWorldMatrix(true, false);
  for (let k = 0; k < e.iids.length; k++) { mesh.getMatrixAt(k, mm); mm.premultiply(mesh.matrixWorld); peopleBatch.setMatrixAt(e.iids[k], mm); }
}
function peopleBatchGet() {
  if (!peopleBatch) {
    const mat = new THREE.MeshStandardMaterial({ roughness: 0.85 }); mat.name = 'people_pool';
    peopleBatch = new THREE.BatchedMesh(64, 20000, 80000, mat);
    peopleBatch.name = 'placebatch_people'; peopleBatch.castShadow = true; peopleBatch.receiveShadow = true;
    peopleBatch.frustumCulled = false; peopleBatch.userData.noAutoCollider = true; peopleBatch.userData.visualOnly = true;
    root.add(peopleBatch);
  }
  return peopleBatch;
}
function syncPeople() {
  for (let i = peopleSrc.length - 1; i >= 0; i--) {
    const e = peopleSrc[i], m = e.mesh, vis = rooted(m);
    if (!e.iids) {
      if (vis === null) { if (++e.age > 1800) peopleSrc.splice(i, 1); continue; }
      if (!foldAllowed()) continue; // time-sliced: the mesh draws as itself until its turn
      const g = m.geometry, pr = g.parameters;
      if (!pr || pr.radius === undefined || !pr.capSegments) { peopleSrc.splice(i, 1); continue; } // only capsule placeholders
      const b = peopleBatchGet();
      const gk = [pr.radius, pr.height ?? pr.length, pr.capSegments, pr.radialSegments].join('|');
      let gid = peopleGeo.get(gk);
      if (gid === undefined) { gid = b.addGeometry(g.clone()); peopleGeo.set(gk, gid); }
      m.updateWorldMatrix(true, false);
      const mm = new THREE.Matrix4(), c = new THREE.Color();
      e.iids = [];
      for (let k = 0; k < m.count; k++) {
        if (b.instanceCount >= b.maxInstanceCount) b.setInstanceCount(b.maxInstanceCount * 2);
        const iid = b.addInstance(gid); peopleCount++;
        m.getMatrixAt(k, mm); mm.premultiply(m.matrixWorld); b.setMatrixAt(iid, mm);
        if (m.instanceColor) { m.getColorAt(k, c); b.setColorAt(iid, c); } else b.setColorAt(iid, c.set(0xffffff));
        b.setVisibleAt(iid, false); e.iids.push(iid);
      }
      m.layers.set(HIDDEN_LAYER);
    }
    if (vis === null) { for (const iid of e.iids) peopleBatch.deleteInstance(iid); peopleCount -= e.iids.length; peopleSrc.splice(i, 1); continue; }
    if (e.last !== vis) { for (const iid of e.iids) peopleBatch.setVisibleAt(iid, vis); e.last = vis; }
  }
}


/** LIVE meshes: animated InstancedMeshes (animals, people scenes) and single merged character meshes whose matrices change every frame.
 *  Draw moves into one shared BatchedMesh per material signature; the source stays in the graph on the hidden layer and keeps driving
 *  its own matrices, which are mirrored (only while visible) once a frame. Same look: one material, per-instance colour, same geometry. */
const liveSrc = []; // { mesh, iids, gid, batch, last, age, colV, key }
const liveBatches = new Map(); // signature -> BatchedMesh
const liveGeo = new Map(); // `${batch uuid}|${geometry uuid}` -> { gid, refs }
/** `opts.static`: the mesh and its parents never move after the first frame (trees): matrices are copied once, on first visible frame. */
export function batchLiveMesh(mesh, opts = {}) { liveSrc.push({ mesh, iids: null, gid: -1, batch: null, last: null, age: 0, colV: -1, geoKey: null, still: !!opts.static, copied: false }); }
const SHARED_ATTRS = ['position', 'normal', 'uv'];
const FULL_ATTRS = ['position', 'normal', 'uv', 'color'];
function liveSig(m) {
  return [m.type, m.map && m.map.source.uuid, m.normalMap && m.normalMap.source.uuid, m.bumpMap && m.bumpMap.source.uuid, m.roughnessMap && m.roughnessMap.source.uuid,
    m.roughness, m.metalness, m.color.getHex(), m.vertexColors, m.side, m.bumpScale, m.emissive.getHex(), m.alphaTest, m.name].join('|');
}
const liveEligible = (o) => (o.isMesh && !o.isSkinnedMesh && !Array.isArray(o.material) && o.material.isMeshStandardMaterial && !o.material.transparent
  && (o.material.userData.liveBatchable || (!(o.material.alphaTest > 0) && o.material.onBeforeCompile === Material.prototype.onBeforeCompile)) && !o.material.aoMap && !o.material.alphaMap && !o.material.emissiveMap && !o.material.displacementMap
  && o.geometry.attributes.position && o.geometry.attributes.normal && o.geometry.isBufferGeometry);
function liveGeometry(src, names) {
  const n = src.attributes.position.count, g = new THREE.BufferGeometry();
  for (const name of names) {
    const size = name === 'uv' ? 2 : 3, a = src.attributes[name], f = new Float32Array(n * size);
    if (a) { const get = [a.getX, a.getY, a.getZ]; for (let i = 0; i < n; i++) for (let k = 0; k < size; k++) f[i * size + k] = get[k].call(a, i); }
    else if (name === 'color') f.fill(1);
    g.setAttribute(name, new THREE.BufferAttribute(f, size));
  }
  g.setIndex(new THREE.BufferAttribute(src.index ? Uint32Array.from(src.index.array) : Uint32Array.from({ length: n }, (_, i) => i), 1));
  return g;
}
function liveBatchFor(m, cast) {
  const sig = liveSig(m);
  const plain = !m.map && !m.normalMap && !m.bumpMap && !m.roughnessMap && !m.vertexColors && m.roughness === 0.85 && m.metalness === 0 && m.color.getHex() === 0xffffff && m.side === THREE.FrontSide && m.emissive.getHex() === 0;
  if (plain) return { b: peopleBatchGet(), names: SHARED_ATTRS, sig: 'people' };
  const key = sig + '|' + (SHADOWS_ON ? cast : 'any');
  let b = liveBatches.get(key);
  if (!b) {
    b = new THREE.BatchedMesh(32, 6000, 24000, m);
    b.name = 'placebatch_live_' + (m.name || 'mat'); b.castShadow = cast; b.receiveShadow = true;
    b.frustumCulled = false; b.userData.noAutoCollider = true; b.userData.visualOnly = true;
    liveBatches.set(key, b); root.add(b);
  }
  return { b, names: FULL_ATTRS, sig: key };
}
const _lm = new THREE.Matrix4(), _lc = new THREE.Color();
const liveActive = new Map(); // batch -> instances with a visible source this frame
function liveRelease(e) {
  if (!e.iids) return;
  for (const iid of e.iids) e.batch.deleteInstance(iid);
  const r = liveGeo.get(e.geoKey);
  if (r && --r.refs <= 0) { try { e.batch.deleteGeometry(r.gid); } catch (err) { /* already gone */ } liveGeo.delete(e.geoKey); }
  e.iids = null;
}
function syncLive() {
  liveActive.clear();
  for (let i = liveSrc.length - 1; i >= 0; i--) {
    const e = liveSrc[i], m = e.mesh, vis = rooted(m);
    if (!e.iids) {
      if (vis === null) { if (++e.age > 3600) liveSrc.splice(i, 1); continue; }
      if (!foldAllowed()) continue; // time-sliced: the mesh draws as itself until its turn
      if (!liveEligible(m)) { liveSrc.splice(i, 1); continue; }
      const { b, names, sig } = liveBatchFor(m.material, m.castShadow);
      const gk = b.uuid + '|' + m.geometry.uuid;
      let rec = liveGeo.get(gk);
      if (!rec) {
        const geo = liveGeometry(m.geometry, names);
        const nv = geo.attributes.position.count, ni = geo.index.count;
        if (b.unusedVertexCount < nv || b.unusedIndexCount < ni) b.setGeometrySize(Math.max(Math.ceil(b._maxVertexCount * 1.5), b._nextVertexStart + nv), Math.max(Math.ceil(b._maxIndexCount * 1.5), b._nextIndexStart + ni));
        rec = { gid: b.addGeometry(geo), refs: 0 }; liveGeo.set(gk, rec);
      }
      rec.refs++;
      const cnt = m.isInstancedMesh ? m.count : 1;
      e.iids = []; e.batch = b; e.geoKey = gk; e.sig = sig;
      for (let k = 0; k < cnt; k++) {
        if (b.instanceCount >= b.maxInstanceCount) b.setInstanceCount(b.maxInstanceCount * 2);
        const iid = b.addInstance(rec.gid);
        b.setColorAt(iid, _lc.setRGB(1, 1, 1)); b.setVisibleAt(iid, false); e.iids.push(iid);
      }
      m.layers.set(HIDDEN_LAYER); e.last = false; e.colV = -1;
    }
    if (vis === null) { liveRelease(e); liveSrc.splice(i, 1); continue; }
    const b = e.batch;
    if (e.last !== vis) { for (const iid of e.iids) b.setVisibleAt(iid, vis); e.last = vis; if (e.still) e.copied = false; }
    if (!vis) continue;
    if (e.still && e.copied) { liveActive.set(b, (liveActive.get(b) || 0) + e.iids.length); continue; }
    m.updateWorldMatrix(true, false); e.copied = true;
    if (m.isInstancedMesh) {
      const n = Math.min(m.count, e.iids.length);
      for (let k = 0; k < n; k++) { m.getMatrixAt(k, _lm); _lm.premultiply(m.matrixWorld); b.setMatrixAt(e.iids[k], _lm); }
      if (m.instanceColor && m.instanceColor.version !== e.colV) { for (let k = 0; k < n; k++) { m.getColorAt(k, _lc); b.setColorAt(e.iids[k], _lc); } e.colV = m.instanceColor.version; }
    } else b.setMatrixAt(e.iids[0], m.matrixWorld);
    liveActive.set(b, (liveActive.get(b) || 0) + e.iids.length);
  }
  for (const b of liveBatches.values()) b.visible = (liveActive.get(b) || 0) > 0;
}

function rooted(o) {
  let visible = true;
  for (let p = o; p; p = p.parent) {
    if (!p.visible) visible = false;
    if (p.isScene) return visible;
  }
  return null;
}

/** Once a frame: mirrors each source mesh's visibility (zone / distance hiding) into its batch instance; frees instances of torn-down places. */
let cardSweep = 0;
export function syncPlaceBatches() {
  // Late-built scenes keep arriving for the first minute or so; sweep the scene for two-pass cards every ~5 s (one traverse, cheap).
  if (root.parent && cardSweep++ % 300 === 30) singlePassCards(root.parent);
  // Batching work is time-sliced (load-play, 9 Nov: one frame folded whole house rows, 300-900 ms): at most frameBudget() ms a frame,
  // resuming mid-model; a round-robin cursor gives every waiting group its turn. Unbatched meshes keep drawing as themselves meanwhile.
  const deadline = performance.now() + frameBudget();
  syncWork.deadline = deadline; syncWork.folds = 0;
  const nP = pending.length;
  for (let step = 0; step < nP && pending.length; step++) {
    if (step > 0 && performance.now() > deadline) break;
    if (pCursor >= pending.length) pCursor = 0;
    const i = pCursor;
    const p = pending[i];
    let keep = true;
    if (p.rooted) { // `late` groups get meshes added after the first frame (async model loads): sweep again for a few seconds
      if (++p.age < 240 || p.age % 30 === 0) { if (p.tiled) markTiled(p.model); batchPlaceModel(p.model, p.key, false, deadline); }
      if (p.age > 3000 || rooted(p.model) === null) keep = false;
    } else if (rooted(p.model) !== null) {
      if (p.tiled) markTiled(p.model);
      if (batchPlaceModel(p.model, p.key, !!p.exact, deadline)) {
        if (p.live) batchStaticLive(p.model);
        if (p.late) { p.rooted = true; p.age = 0; } else keep = false;
      }
    } else if (++p.age > 1800) keep = false;
    if (keep) pCursor = i + 1; else pending.splice(i, 1);
  }
  syncPeople();
  syncLive();
  liveCount.clear();
  [lodFx, lodFz] = getPlantFocus();
  buildLods();
  for (const e of entries) {
    const vis = rooted(e.src);
    if (vis === null) { e.batch.deleteInstance(e.iid); entries.delete(e); continue; }
    e.batch.setVisibleAt(e.iid, vis);
    if (vis) liveCount.set(e.batch, (liveCount.get(e.batch) || 0) + 1);
    if (vis && e.low >= 0 && e.low !== null) { // far detail level: beyond LOD_FAR m (edge of the model, 10 m hysteresis) the instance draws its simplified copy
      const far = Math.hypot(lodFx - e.cx, lodFz - e.cz) - e.r > (e.far ? LOD_FAR - 10 : LOD_FAR);
      if (far !== e.far) { e.batch.setGeometryIdAt(e.iid, far ? e.low : e.gid); e.far = far; }
    }
  }
  // A batch with no visible instance (its places are zone-hidden or torn down) is not submitted at all: three still counts an empty
  // multi-draw as a call. No place is hidden by this, only batches that currently draw nothing.
  for (const b of batches.values()) b.visible = (liveCount.get(b) || 0) > 0;
}
const liveCount = new Map();

/** How much batching work is still outstanding (validator check 8a waits for 0 so its draw-call read is the assembled state):
 *  groups waiting to be rooted or still in their first-seconds sweep, and people / live sources not yet folded into a batch. */
export function placeBatchPending() {
  let n = 0;
  for (const p of pending) if (!p.rooted || p.age < 240) n++;
  for (const e of peopleSrc) if (!e.iids && rooted(e.mesh) !== null) n++;
  for (const e of liveSrc) if (!e.iids && rooted(e.mesh) !== null) n++;
  return n;
}


// ------------------------------------------------------------------------------------------------ far detail level (2 Dec speed review)
// Every big place model (school 137k triangles, gurukul 80k, compound 73k, bazaar row 67k ...) was drawn at full detail out to the 265 m show cap.
// Each batched mesh now also gets a simplified copy (about 30% of the triangles, 0.2% shape error), made in
// the background after the first frame, and an instance swaps to it once the whole model is more than LOD_FAR m away. Fog hides 60% of an object
// at 120 m already. Models under LOD_MIN_TRIS keep one detail level. ?lod=0 turns it off.
const LOD_FAR = 120, LOD_MIN_TRIS = 800, LOD_RATIO = 0.3, LOD_ON = typeof location === 'undefined' || new URLSearchParams(location.search).get('lod') !== '0';
let lodFx = 1e9, lodFz = 1e9, simplifier = null, simLoading = false, lodCursor = 0;
const lodState = new Map(); // batch -> Map(gid -> low gid, or -1 when this mesh keeps one level)
function buildLods() {
  if (!LOD_ON || typeof window === 'undefined' || window.__firstFrameDrawn !== true) return;
  if (!simplifier) {
    if (!simLoading) { simLoading = true; import('meshoptimizer/simplifier').then(async (m) => { await m.MeshoptSimplifier.ready; if (m.MeshoptSimplifier.supported) simplifier = m.MeshoptSimplifier; }).catch((e) => console.warn('far detail level: simplifier unavailable', e)); }
    return;
  }
  const t0 = performance.now(), list = [...entries];
  for (let n = 0; n < list.length && performance.now() - t0 < 2; n++) {
    const e = list[(lodCursor + n) % list.length];
    if (e.low !== null) continue;
    let m = lodState.get(e.batch); if (!m) lodState.set(e.batch, m = new Map());
    if (m.has(e.gid)) { e.low = m.get(e.gid); continue; }
    m.set(e.gid, e.low = makeLow(e));
    lodCursor = (lodCursor + n + 1) % list.length;
    if (e.low >= 0) break; // one real simplification per frame
  }
}
function makeLow(e) {
  try {
    const g = e.src.geometry, tris = (g.index ? g.index.count : g.attributes.position.count) / 3;
    if (tris < LOD_MIN_TRIS) return -1;
    const geo = flat(g, e.ratio), pos = geo.attributes.position.array, uv = geo.attributes.uv.array, idx = geo.index.array;
    const target = Math.max(36, Math.floor(idx.length * LOD_RATIO / 3) * 3);
    // Permissive lets edges collapse across the model's hard-edge / UV seams (plain mode stalls at 95% on these flat-shaded meshes); error 0.002 of the mesh extent is ~6 cm on a 30 m building
    const [out] = simplifier.simplify(idx, pos, 3, target, 0.002, ['Permissive']);
    if (!out.length || out.length > idx.length * 0.75) return -1; // not worth a second copy
    const remap = new Int32Array(geo.attributes.position.count).fill(-1), used = [];
    const ni = new Uint32Array(out.length);
    for (let i = 0; i < out.length; i++) { const v = out[i]; if (remap[v] < 0) { remap[v] = used.length; used.push(v); } ni[i] = remap[v]; }
    const low = new THREE.BufferGeometry();
    for (const [name, size] of [['position', 3], ['normal', 3], ['uv', 2], ['color', 3]]) {
      const src = geo.attributes[name].array, dst = new Float32Array(used.length * size);
      for (let i = 0; i < used.length; i++) for (let k = 0; k < size; k++) dst[i * size + k] = src[used[i] * size + k];
      low.setAttribute(name, new THREE.BufferAttribute(dst, size));
    }
    low.setIndex(new THREE.BufferAttribute(ni, 1));
    const b = e.batch, nv = used.length;
    if (b.unusedVertexCount < nv || b.unusedIndexCount < ni.length) b.setGeometrySize(Math.max(Math.ceil(b._maxVertexCount * 1.5), b._nextVertexStart + nv), Math.max(Math.ceil(b._maxIndexCount * 1.5), b._nextIndexStart + ni.length));
    return b.addGeometry(low);
  } catch (err) { console.warn('far detail level failed for one mesh', err); return -1; }
}
