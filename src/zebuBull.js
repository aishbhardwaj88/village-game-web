/**
 * 2 Dec: animated zebu bull (public/assets/vehicles_free/zebu_bull.glb, CC-BY-4.0 "Zebu bull" by Mily, see docs/CREDITS.md).
 * Skinned, 4 clips: 0 idle, 1 idle2, 2 in-place WALK (1.13 s), 3 graze. The model faces +z, authored ~14 units tall (horn tip to hoof), so it is scaled to
 * BULL.height metres (shoulder ~1.35 m) and dropped so the hooves rest on y = 0. loadZebu() fetches the GLB once; makeBull(zebu, phase) gives an independent
 * skeleton clone with its own mixer; bullSetWalking(bull, on) cross-fades walk / idle.
 */
import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';

export const BULL = { height: 1.7, walkSpeed: 1.0 /* m/s the walk clip's feet cover the ground at timeScale 1 */ };
let cached = null;

import { mipBiasMaterial, mipBiasObject } from './characterLight.js';
export async function loadZebu() {
  if (cached) return cached;
  cached = (async () => {
    const { fetchModel, getGLTFLoader, assetUrl, exemptModelUrls } = await import('./loaders.js');
    const url = assetUrl('assets/vehicles_free/zebu_bull.glb'); exemptModelUrls.add(url);
    const g = await getGLTFLoader().parseAsync(await fetchModel(url), url.slice(0, url.lastIndexOf('/') + 1));
    mipBiasObject(g.scene);
    return g;
  })();
  return cached;
}

export function makeBull(g, phase = 0) {
  const model = cloneSkinned(g.scene);
  model.traverse((o) => { if (o.isMesh) { o.frustumCulled = false; o.castShadow = true; o.receiveShadow = true; } });
  const mixer = new THREE.AnimationMixer(model);
  const idle = mixer.clipAction(g.animations[0]), walk = mixer.clipAction(g.animations[2]);
  idle.play(); walk.play(); walk.setEffectiveWeight(0); idle.setEffectiveWeight(1);
  mixer.setTime(phase);
  // scale + ground from the walk clip's first pose (vertex-exact skinned box)
  walk.time = 0; mixer.update(0); model.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(model, true), k = BULL.height / (box.max.y - box.min.y);
  const root = new THREE.Group(); root.name = 'zebu_bull';
  model.scale.setScalar(k); model.position.y = -box.min.y * k; model.position.z = 0;
  root.add(model);
  const bull = { root, model, mixer, idle, walk, k, walking: true, blend: 1, phase };
  return bull;
}

/** call every frame; `speed` m/s of the cart (0 = standing) */
export function updateBull(b, dt, speed) {
  const want = speed > 0.05 ? 1 : 0;
  b.blend += (want - b.blend) * Math.min(1, dt * 6);
  b.walk.setEffectiveWeight(b.blend); b.idle.setEffectiveWeight(1 - b.blend);
  b.walk.timeScale = Math.max(0.2, speed / BULL.walkSpeed);
  b.mixer.update(dt);
}
