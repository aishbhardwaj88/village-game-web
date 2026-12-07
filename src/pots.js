/**
 * Village pots (J0, 27 Oct playthrough note): matka, ghada, surahi, kulhad from tools/blender/build_pots.py.
 * Four small Blender models (clay on the shared terracotta set, the ghada on the shared metal set), loaded once. addPots() clones them
 * per placement with its own lean, size, yaw and tint, then merges per material: a placement list costs one draw call per set, never one per pot.
 */

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { getGLTFLoader } from './loaders.js';
import { swapShared } from './stagingYard.js';
import { matkaGeometry } from './matkaGeo.js';
import { getTiledMaterial } from './materials.js';

/**
 * Turn a Map(material -> geometries) into merged meshes on `group`, or, when `sink` (another such Map) is given, hand the geometries over
 * so several prop families on one site (pots, pump, tap, lantern) merge together: one call per material for the whole site.
 */
export function flushMerged(group, byMat, name, cast, sink) {
  if (sink) {
    for (const [mat, list] of byMat) sink.set(mat, (sink.get(mat) || []).concat(list));
    return;
  }
  let n = 0;
  for (const [mat, list] of byMat) {
    const mesh = new THREE.Mesh(mergeGeometries(list), mat);
    mesh.name = `${name}_${n++}`;
    mesh.castShadow = cast;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
}

export const POT_TYPES = ['matka', 'ghada', 'surahi', 'kulhad'];
// Variants b and c exist for every type; the ghada stays steel-only (variant a is the one the lane corners mean), so a row of pots never repeats one shape.
const POT_VARIANTS = ['', '_b', '_c'];
const POT_FILES = POT_TYPES.filter((t) => t !== 'matka' /* 8 Dec: real matka geometry, src/matkaGeo.js, no Blender file */).flatMap((t) => (t === 'ghada' ? [['ghada', '']] : POT_VARIANTS.map((v) => [t, v])));

let modelsPromise = null;
function loadPots() {
  if (!modelsPromise) {
    modelsPromise = Promise.all(POT_FILES.map(([t, v]) => getGLTFLoader().loadAsync(`assets/models/pot_${t}_v2${v}.glb`).then((gltf) => {
      gltf.scene.updateWorldMatrix(true, true);
      let mesh = null;
      gltf.scene.traverse((o) => { if (o.isMesh && !mesh) mesh = o; });
      swapShared(mesh);
      return [t + v, { geo: floatGeometry(mesh.geometry).applyMatrix4(mesh.matrixWorld), mat: mesh.material }];
    }))).then((entries) => {
      const models = Object.fromEntries(entries);
      // 7 Dec order, switched 8 Dec to src/matkaGeo.js (same geometry as the other six kits: armFrontage, chaurahaEdges, mainRoadLife, shopItems, housesClutter, housesGeom):
      // every matka is the real earthen pot, decoded synchronously (no second GLB load), library 'terracotta', white vertex colour so a placement's tint works.
      // Three per-instance shapes (squat / tall / round), 0.5 m tall before the placement's own scale, base on y = 0.
      const matMat = getTiledMaterial('terracotta', { vertexColors: true });
      const shape = (sx, sy) => { const g = matkaGeometry(0.5 * sy); g.scale(sx, 1, sx); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3)); return g; };
      models.matka = { geo: shape(1, 1), mat: matMat };
      models.matka_b = { geo: shape(0.9, 1.1), mat: matMat };
      models.matka_c = { geo: shape(1.08, 0.92), mat: matMat };
      return models;
    });
  }
  return modelsPromise;
}

/** A Float32 copy of a (possibly meshopt-quantised) geometry, so applyMatrix4 and tinting cannot clip normalised int attributes. */
export function floatGeometry(src) {
  const g = new THREE.BufferGeometry();
  for (const name of Object.keys(src.attributes)) {
    const a = src.attributes[name];
    const f = new Float32Array(a.count * a.itemSize);
    for (let i = 0; i < a.count; i++) for (let k = 0; k < a.itemSize; k++) f[i * a.itemSize + k] = [a.getX, a.getY, a.getZ, a.getW][k].call(a, i);
    g.setAttribute(name, new THREE.BufferAttribute(f, a.itemSize));
  }
  if (src.index) g.setIndex(src.index.clone());
  return g;
}

/**
 * Add pots to `group` (its local frame). Each placement: { type, x, y, z, ry, s, lean, tint } - y is the surface the pot stands on.
 * Placements are baked, merged per material and added once the models arrive; returns the Promise.
 */
export function addPots(group, placements, name = 'pots', sink = null) {
  return loadPots().then((models) => {
    const byMat = new Map();
    placements.forEach((p, i) => {
      const v = p.type === 'ghada' ? '' : POT_VARIANTS[Math.abs(Math.floor(p.x * 7.3 + p.z * 3.1) + i) % 3];
      const m = models[p.type + v];
      if (!m) return;
      const s = p.s || 1;
      const mat4 = new THREE.Matrix4().compose(
        new THREE.Vector3(p.x, p.y || 0, p.z),
        new THREE.Quaternion().setFromEuler(new THREE.Euler((p.lean || 0) * Math.sin(i * 2.3 + 1), p.ry || 0, (p.lean || 0) * Math.cos(i * 1.7 + 2), 'YXZ')),
        new THREE.Vector3(s, s * (1 + 0.05 * Math.sin(i * 5.1)), s));
      const g = m.geo.clone().applyMatrix4(mat4);
      const col = g.attributes.color;
      if (col && p.tint != null) {
        const t = new THREE.Color(p.tint);
        for (let k = 0; k < col.count; k++) col.setXYZ(k, col.getX(k) * t.r, col.getY(k) * t.g, col.getZ(k) * t.b);
      }
      if (!byMat.has(m.mat)) byMat.set(m.mat, []);
      byMat.get(m.mat).push(g);
    });
    flushMerged(group, byMat, name, true, sink);
  }).catch((err) => console.warn('pots did not load', err));
}
