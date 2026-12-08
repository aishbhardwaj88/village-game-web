/**
 * 5 Dec (owner's design): the family dog (a jumpy happy Pomeranian) runs behind the player.
 * Lazy: nothing is requested until startPlayerPet() is called after Play. dog.glb is fetched, scaled to ~0.36 m, and driven by
 * src/dogFollow.js (Q10, 5 Dec: beside / behind the owner, never in the front cone, speed match up to 1.4x, walk / trot / gallop clip speed, pant when stopped) plus src/petFollow.js hopOffset (the happy bounce). Walls and people: each step goes through the game's own resolveMove (solid colliders + person boxes),
 * so the dog cannot pass through buildings or people. A dog more than 25 m away (a teleport) is put behind the player; a dog never blocks the hero's cycle (agents.js kind 'pet' is skipped by src/playerVehicleGuard.js) but every other vehicle yields to it and it keeps 0.7 m from their bodies.
 */
import * as THREE from 'three';
import * as agents from './agents.js'; // 5 Dec: the dog reports to the shared registry
import { hopOffset } from './petFollow.js';
import { createDogFollow } from './dogFollow.js';

const DOG_H = 0.72, DOG_R = 0.4; /* 7 Dec: doubled (was 0.36 / 0.2) */ // the family Pomeranian (doubled 7 Dec); the pariah that chases the cyclist is the real scan, 1.8 m x DOG.SCALE 1.4 = 2.5 m (cyclistEvents.js), also doubled

import { mipBiasMaterial, mipBiasObject } from './characterLight.js';
export async function startPlayerPet({ scene, player, groundAt, resolveMove, personBoxes, isRiding = () => false, getRide = null }) {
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
  const follower = createDogFollow({ pos: pivot.position, yaw: player.rotation.y + Math.PI, rear: 0, strideScale: 1, scale: 2, move: (p, dx, dz) => resolveMove(p, dx, dz, DOG_R, personBoxes(pivot)) });
  const owner = { x: 0, z: 0, hx: Math.sin(player.rotation.y), hz: Math.cos(player.rotation.y), speed: 0 };
  let overlapT = 0, t = 0, ppx = player.position.x, ppz = player.position.z, ospd = 0;
  const clipLen = walk && walk.getClip ? walk.getClip().duration : 1;
  return {
    pivot,
    update(dt) {
      if (!(dt > 0)) return;
      t += dt;
      // the owner as the follower sees it: heading from where the player really goes, planar speed (smoothed)
      const vx = (player.position.x - ppx) / dt, vz = (player.position.z - ppz) / dt, sp = Math.hypot(vx, vz);
      ppx = player.position.x; ppz = player.position.z;
      // 8 Dec (rows 30/32): on the cycle the heading is the cycle's own (a velocity heading flips when she reverses, which put the dog 'behind' = in front of the bike);
      // reversing counts as standing still for the dog, which then settles beside / behind. An overlap with the cycle body for 0.3 s relocates the dog behind.
      const ride = getRide && isRiding() ? getRide() : null;
      if (ride) { owner.hx = Math.sin(ride.heading); owner.hz = Math.cos(ride.heading); }
      else if (sp > 0.8) { const k = 1 - Math.exp(-10 * dt); owner.hx += (vx / sp - owner.hx) * k; owner.hz += (vz / sp - owner.hz) * k; const n = Math.hypot(owner.hx, owner.hz) || 1; owner.hx /= n; owner.hz /= n; }
      ospd += (Math.min(sp, 14) - ospd) * (1 - Math.exp(-12 * dt));
      owner.x = player.position.x; owner.z = player.position.z; owner.speed = ospd < 0.05 || (ride && ride.speed < 0.2) ? 0 : ospd;
      follower.rear = isRiding() ? 0.52 : 0;
      follower.step(dt, owner);
      if (ride) { // never pins the cycle: inside the cycle's body (+ the dog's radius) for 0.3 s -> put it back behind on its side
        const dx = pivot.position.x - owner.x, dz = pivot.position.z - owner.z, fa = dx * owner.hx + dz * owner.hz, la = dx * owner.hz - dz * owner.hx;
        if (Math.abs(la) < 0.3 + DOG_R && fa > -0.9 - DOG_R && fa < 0.9 + DOG_R) { overlapT += dt; if (overlapT > 0.3) { pivot.position.x = owner.x - owner.hx * 3.2 + owner.hz * follower.side * 1.5; pivot.position.z = owner.z - owner.hz * 3.2 - owner.hx * follower.side * 1.5; follower.speed = 0; overlapT = 0; } } else overlapT = 0;
      } else overlapT = 0;
      pivot.rotation.y = follower.yaw;
      const sn = Math.min(1, follower.speed / 5);
      pivot.position.y = groundAt(pivot.position.x, pivot.position.z, pivot.position.y) + hopOffset(t, sn) * 2 * (follower.gait === 'idle' ? 0.25 : 1);
      { const vx2 = Math.sin(follower.yaw) * follower.speed, vz2 = Math.cos(follower.yaw) * follower.speed, still = follower.speed < 0.05; agents.put('pet', 'pet', pivot.position.x, pivot.position.z, 0.35, still ? 0 : vx2, still ? 0 : vz2, still); }
      if (walk) { walk.timeScale = follower.gait === 'idle' ? 0.0 : follower.rate * clipLen; if (follower.gait === 'idle') walk.time = 0; }
      model.scale.y = s * (1 + 0.025 * follower.pant * Math.sin(t * 20)); // panting breath once stopped
      mixer.update(dt);
      if (tail) tail.rotation.z += Math.sin(t * (follower.gait === 'idle' ? 9 : 14)) * 0.25 * dt * 6;
    },
  };
}
