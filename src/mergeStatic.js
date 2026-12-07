/**
 * Load-time draw-call merge for static GLB models (7 Dec). Pixel-identical: same materials, same triangles, transforms baked.
 * - mergeSameMaterial(root): meshes sharing ONE material object become one mesh (one draw call per material). Idempotent.
 *   Call on a freshly loaded gltf.scene BEFORE any per-instance material cloning. Never use on a model whose parts the code animates.
 * - mergeStrippedByAppearance(root): slim models whose textures were stripped (slimAssets matteMaterial strip): every material is then
 *   the same shared mottle map + a flat colour, so colour moves into a vertex colour and the whole model becomes one draw call.
 *   Same product map*colour, desaturation re-applied after the vertex colour, so the pixel is the same.
 * Skipped always: skinned, instanced, morph, material-array and invisible meshes.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const eligible = (o) => o.isMesh && !o.isSkinnedMesh && !o.isInstancedMesh && !Array.isArray(o.material) && o.material && o.visible && !o.geometry.morphAttributes.position && !o.geometry.groups.length;

/** Float32, matrix-baked copy of position/normal/uv(/color); indexed if the source is. Null if a needed attribute is missing. */
function bake(mesh, rel, withColor, padUv) {
  const src = mesh.geometry, pos = src.attributes.position;
  if (!pos || !src.attributes.normal) return null;
  const g = new THREE.BufferGeometry(), n = pos.count;
  const take = (name, size) => { const a = src.attributes[name]; if (!a) return null; const out = new Float32Array(n * size); for (let i = 0; i < n; i++) for (let k = 0; k < size; k++) out[i * size + k] = [a.getX, a.getY, a.getZ, a.getW][k].call(a, i); return new THREE.BufferAttribute(out, size); };
  g.setAttribute('position', take('position', 3)); g.setAttribute('normal', take('normal', 3));
  const uv = take('uv', 2); if (uv) g.setAttribute('uv', uv); else if (padUv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2)); // a missing uv reads as (0,0) in the shader, so zeros are identical
  if (withColor) { const c = take('color', src.attributes.color ? src.attributes.color.itemSize : 3); if (c) g.setAttribute('color', c); }
  if (src.index) g.setIndex(new THREE.BufferAttribute(new Uint32Array(src.index.array), 1));
  g.applyMatrix4(rel);
  return g;
}

function collect(root) {
  root.updateWorldMatrix(true, true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert(), list = [];
  root.traverse((o) => { if (eligible(o)) list.push({ mesh: o, rel: new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld) }); });
  return list;
}

function sameAttrs(gs) { const sig = (g) => `${Object.keys(g.attributes).sort().join()}|${!!g.index}`; return gs.every((g) => sig(g) === sig(gs[0])); }

export function mergeSameMaterial(root) {
  if (!root || root.userData.mergedSameMaterial) return root;
  root.userData.mergedSameMaterial = true;
  const buckets = new Map();
  for (const it of collect(root)) { let b = buckets.get(it.mesh.material); if (!b) buckets.set(it.mesh.material, (b = [])); b.push(it); }
  for (const [material, items] of buckets) {
    if (items.length < 2) continue;
    const gs = items.map((it) => bake(it.mesh, it.rel, material.vertexColors));
    if (gs.some((g) => !g) || !sameAttrs(gs)) continue;
    const geometry = mergeGeometries(gs); if (!geometry) continue;
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = `${items[0].mesh.name || 'part'}_merged`;
    mesh.castShadow = items.some((it) => it.mesh.castShadow); mesh.receiveShadow = items.some((it) => it.mesh.receiveShadow);
    for (const it of items) it.mesh.parent.remove(it.mesh);
    root.add(mesh);
  }
  return root;
}

/** Appearance key of a stripped material, everything except its flat colour. */
const appearance = (m) => [m.type, m.map ? m.map.uuid : '', m.side, m.roughness, m.metalness, m.envMapIntensity, m.opacity, m.transparent ? 1 : 0, m.alphaTest, m.flatShading ? 1 : 0, m.vertexColors ? 1 : 0, m.normalMap ? 1 : 0, m.emissive ? m.emissive.getHex() : 0].join('|');

export function mergeStrippedByAppearance(root) {
  if (!root || root.userData.mergedStripped) return root;
  root.userData.mergedStripped = true;
  const buckets = new Map();
  for (const it of collect(root)) {
    const m = it.mesh.material;
    if (!m.isMeshStandardMaterial || m.vertexColors || it.mesh.geometry.attributes.color) continue;
    const k = appearance(m); let b = buckets.get(k); if (!b) buckets.set(k, (b = []));
    b.push(it);
  }
  for (const items of buckets.values()) {
    if (items.length < 2 || new Set(items.map((it) => it.mesh.material)).size < 2) continue;
    const gs = items.map((it) => {
      const g = bake(it.mesh, it.rel, false, !!it.mesh.material.map); if (!g) return null;
      const c = it.mesh.material.color, n = g.attributes.position.count, col = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
      g.setAttribute('color', new THREE.BufferAttribute(col, 3)); return g;
    });
    if (gs.some((g) => !g) || !sameAttrs(gs)) continue;
    const geometry = mergeGeometries(gs); if (!geometry) continue;
    const first = items[0].mesh.material, mat = first.clone();
    mat.color.setRGB(1, 1, 1); mat.vertexColors = true; mat.name = `${first.name || 'stripped'}_vc`;
    mat.userData = { ...first.userData };
    // the source materials desaturate right after the map; here the colour arrives later (vertex colour), so desaturate after it instead
    mat.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114))), 0.07);'); };
    mat.customProgramCacheKey = () => 'slimdesat7vc';
    const mesh = new THREE.Mesh(geometry, mat);
    mesh.name = `${items[0].mesh.name || 'part'}_merged`;
    mesh.castShadow = items.some((it) => it.mesh.castShadow); mesh.receiveShadow = items.some((it) => it.mesh.receiveShadow);
    for (const it of items) it.mesh.parent.remove(it.mesh);
    root.add(mesh);
  }
  return root;
}
