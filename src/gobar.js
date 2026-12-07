/**
 * Gobar cakes (J0, 27 Oct playthrough note): two Blender models from tools/blender/build_gobar.py (wall patch of hand-patted cakes, conical bitauda stack with straw cap).
 * Same scheme as src/haystacks.js: clone per placement, merged per material, a draw call or two per site.
 */

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { getGLTFLoader } from './loaders.js';
import { swapShared } from './stagingYard.js';
import { floatGeometry } from './pots.js';
import { CAKE, cakeGrid, cakeY } from './gobarLayout.js';

export const GOBAR_TYPES = ['wall', 'wall_b', 'stack', 'stack_b'];

let modelsPromise = null;
function loadGobar() {
  if (!modelsPromise) {
    modelsPromise = Promise.all(GOBAR_TYPES.map((t) => getGLTFLoader().loadAsync(`assets/models/gobar_${t.replace('_b', '')}_v2${t.endsWith('_b') ? '_b' : ''}.glb`).then((gltf) => {
      gltf.scene.updateWorldMatrix(true, true);
      const parts = [];
      gltf.scene.traverse((o) => {
        if (!o.isMesh) return;
        swapShared(o);
        parts.push({ geo: floatGeometry(o.geometry).applyMatrix4(o.matrixWorld), mat: o.material });
      });
      return [t, parts];
    }))).then((entries) => Object.fromEntries(entries));
  }
  return modelsPromise;
}

/**
 * Add haystacks to `group` (its local frame). Each placement: { type, x, y, z, ry, s, tint }.
 * Baked, merged per material and added once the models arrive; returns the Promise.
 */
export function addGobar(group, placements, name = 'gobar') {
  return loadGobar().then((models) => {
    const byMat = new Map();
    const cakeGeos = [];
    placements.forEach((p) => {
      if (p.type === 'cakes') { // a drying patch laid flat on the ground (src/gobarLayout.js): cols x rows cakes, y = p.y (the ground) + half a cake
        const c = Math.cos(p.ry || 0), sn = Math.sin(p.ry || 0), tint = new THREE.Color(p.tint ?? 0xd8cfc0);
        for (const k of cakeGrid(p.cols || 5, p.rows || 3, p.seed || 1)) {
          const g = new THREE.CylinderGeometry(k.r, k.r, CAKE.thick, 8);
          g.scale(k.sx, 1, 1 / k.sx);
          g.rotateY(k.ry);
          g.translate(p.x + k.x * c + k.z * sn, (p.y || 0) + cakeY(k.layer), p.z - k.x * sn + k.z * c);
          const n = g.attributes.position.count, col = new Float32Array(n * 3);
          for (let m = 0; m < n; m++) { col[m * 3] = tint.r * k.shade; col[m * 3 + 1] = tint.g * k.shade; col[m * 3 + 2] = tint.b * k.shade; }
          g.setAttribute('color', new THREE.BufferAttribute(col, 3));
          cakeGeos.push(g);
        }
        return;
      }
      const parts = models[p.type];
      if (!parts) return;
      const s = p.s || 1;
      const mat4 = new THREE.Matrix4().compose(new THREE.Vector3(p.x, p.y || 0, p.z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), p.ry || 0), new THREE.Vector3(s, s, s));
      for (const part of parts) {
        const g = part.geo.clone().applyMatrix4(mat4);
        const col = g.attributes.color;
        if (col && p.tint != null) {
          const t = new THREE.Color(p.tint);
          for (let k = 0; k < col.count; k++) col.setXYZ(k, col.getX(k) * t.r, col.getY(k) * t.g, col.getZ(k) * t.b);
        }
        if (!byMat.has(part.mat)) byMat.set(part.mat, []);
        byMat.get(part.mat).push(g);
      }
    });
    let n = 0;
    if (cakeGeos.length && models.stack && models.stack[0]) {
      const cm = new THREE.Mesh(mergeGeometries(cakeGeos), models.stack[0].mat);
      cm.name = `${name}_flat_cakes`;
      cm.castShadow = false;
      cm.receiveShadow = true;
      group.add(cm);
    }
    for (const [mat, list] of byMat) {
      const mesh = new THREE.Mesh(mergeGeometries(list), mat);
      mesh.name = `${name}_${n++}`;
      mesh.castShadow = false; // a cast mesh costs a second draw call and the bazaar view sits at the ceiling
      mesh.receiveShadow = true;
      group.add(mesh);
    }
  }).catch((err) => console.warn('haystacks did not load', err));
}
