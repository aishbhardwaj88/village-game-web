/**
 * 5 Dec (owner's design): the family dog (a jumpy happy Pomeranian) runs behind the player.
 * Lazy: nothing is requested until startPlayerPet() is called after Play. dog.glb is fetched, scaled to ~0.36 m, and driven by
 * src/petFollow.js (gap, speed match, hops). Walls and people: each step goes through the game's own resolveMove (solid colliders + person boxes),
 * so the dog cannot pass through buildings or people. A dog that falls > 14 m behind (fast bike, teleport) is put 2 m behind the player.
 */
import * as THREE from 'three';
import * as agents from './agents.js'; // 5 Dec: the dog reports to the shared registry
import { createFollower, hopOffset } from './petFollow.js';

const DOG_H = 0.36, DOG_R = 0.2, PET_CLEAR = 0.8; // 6 Dec: the dog keeps 0.6 m + its own radius from any vehicle body that is not its owner's
const _pq = [];
/** Chebyshev distance from (x, z) to the nearest vehicle body: roaming traffic (window.__traffic) and the scripted tractor (registry, kind 'vehicle'); the player's own ride is skipped; 99 = none near */
function vehBodyDist(x, z) {
  let m = 99;
  const src = typeof window !== 'undefined' && window.__traffic && window.__traffic.vehicles, list = typeof src === 'function' ? src() : src;
  if (list) for (const v of list) { const px = v.pos ? v.pos.x : v.x, pz = v.pos ? v.pos.z : v.z; if (px === undefined) continue; const dx = x - px, dz = z - pz; if (dx * dx + dz * dz > 400) continue; const h = v.heading !== undefined ? v.heading : (v.yaw || 0), sn = Math.sin(h), cs = Math.cos(h); m = Math.min(m, Math.max(Math.abs(dx * cs - dz * sn) - (v.halfWid || 0.5), Math.abs(dx * sn + dz * cs) - (v.halfLen || 1))); }
  agents.near(x, z, 12, _pq);
  for (const e of _pq) if (e.kind === 'vehicle') m = Math.min(m, Math.max(Math.abs(x - e.x), Math.abs(z - e.z)) - e.r);
  return m;
}

import { mipBiasMaterial, mipBiasObject } from './characterLight.js';
export async function startPlayerPet({ scene, player, groundAt, resolveMove, personBoxes }) {
  const { fetchModel, getGLTFLoader, assetUrl, exemptModelUrls } = await import('./loaders.js');
  const url = assetUrl('assets/models/characters/dog.glb'); exemptModelUrls.add(url);
  const g = await getGLTFLoader().parseAsync(await fetchModel(url), url.slice(0, url.lastIndexOf('/') + 1));
  mipBiasObject(g.scene);
  const pivot = new THREE.Group(); pivot.name = 'player_dog';
  const model = g.scene; pivot.add(model); model.updateMatrixWorld(true);
  const b = new THREE.Box3().setFromObject(model), s = DOG_H / Math.max(1e-3, b.max.y - b.min.y);
  model.scale.setScalar(s); model.position.y = -b.min.y * s;
  let tail = null; model.traverse((o) => { if (o.isSkinnedMesh) o.frustumCulled = false; if (o.isBone && /tail/i.test(o.name) && !tail) tail = o; });
  const mixer = new THREE.AnimationMixer(model), acts = {};
  for (const c of g.animations) acts[c.name] = mixer.clipAction(c);
  const walk = acts['walk.001'] || acts['preset:quadruped:walk.001'] || Object.values(acts)[0];
  if (walk) walk.play();
  const back = new THREE.Vector3(0, 0, -2).applyAxisAngle(new THREE.Vector3(0, 1, 0), player.rotation.y);
  pivot.position.copy(player.position).add(back); pivot.position.y = groundAt(pivot.position.x, pivot.position.z, player.position.y);
  scene.add(pivot);
  const follower = createFollower(pivot, player, { gap: 1.5 });
  let t = 0, ppx = pivot.position.x, ppz = pivot.position.z;
  return {
    pivot,
    update(dt) {
      if (!(dt > 0)) return;
      t += dt;
      const far = Math.hypot(pivot.position.x - player.position.x, pivot.position.z - player.position.z);
      const px = pivot.position.x, pz = pivot.position.z;
      if (far > 14) { pivot.position.x = player.position.x + 2; pivot.position.z = player.position.z; }
      else {
        const { speed, hop } = follower.update(dt);
        const dx = pivot.position.x - px, dz = pivot.position.z - pz;
        pivot.position.x = px; pivot.position.z = pz;                       // take the move back, then redo it through the collision resolver
        resolveMove(pivot.position, dx, dz, DOG_R, personBoxes(pivot));
        { const d1 = vehBodyDist(pivot.position.x, pivot.position.z); if (d1 < PET_CLEAR && d1 < vehBodyDist(px, pz) - 1e-3) { pivot.position.x = px; pivot.position.z = pz; } } // never step INTO a vehicle body: stand until it has gone (the owner moves on, or the 14 m catch-up)
        pivot._hop = hop; pivot._speed = speed;
      }
      const sp = pivot._speed || 0;
      pivot.position.y = groundAt(pivot.position.x, pivot.position.z, pivot.position.y) + hopOffset(t, sp) + (pivot._hop || 0);
      { const vx = (pivot.position.x - ppx) / dt, vz = (pivot.position.z - ppz) / dt; ppx = pivot.position.x; ppz = pivot.position.z; const still = vx * vx + vz * vz < 0.0025; agents.put('pet', 'pet', ppx, ppz, 0.35, still ? 0 : vx, still ? 0 : vz, still); }
      if (walk) walk.timeScale = 0.3 + 1.4 * sp;
      mixer.update(dt);
      if (tail) tail.rotation.z += Math.sin(t * 14) * 0.25 * dt * 6;
    },
  };
}
