/**
 * 3 Dec: pet follower helpers (review code only, NOT wired into main.js gameplay yet).
 *   hopOffset(t, speed): the dog's happy vertical bounce in metres: |sin| hops, 1.8 Hz standing -> ~4 Hz at full speed, a small second harmonic so it is not metronome-like.
 *   createFollower(pet, target, opts): moves `pet` (a THREE.Object3D) to stay `gap` (1.5 m) behind `target` (any Object3D with a world position and a facing yaw),
 *     matching the target's speed (a catch-up boost when further than gap + 2 m), turning smoothly toward its heading, with an occasional extra big hop.
 *     follower.update(dt, groundAt?) returns { speed (0..1, feed to the walk timeScale and hopOffset), hop (extra metres to add to the pivot y) }.
 */
import * as THREE from 'three';

export const HOP = { amp: 0.045, base: 1.8, fast: 2.3 };
export function hopOffset(t, speed = 0) {
  const s = Math.max(0, Math.min(1, speed)), f = HOP.base + HOP.fast * s;
  return (Math.abs(Math.sin(Math.PI * f * t)) * 0.8 + Math.abs(Math.sin(Math.PI * f * 2.1 * t)) * 0.2) * HOP.amp * (0.45 + 0.55 * s);
}

export function createFollower(pet, target, { gap = 1.5, maxSpeed = 7, turnK = 8, bigHopEvery = [4, 9] } = {}) {
  const tp = new THREE.Vector3(), prev = new THREE.Vector3(), heading = new THREE.Vector3(0, 0, 1), want = new THREE.Vector3();
  target.getWorldPosition(prev);
  let yaw = pet.rotation.y, nextHop = bigHopEvery[0] + Math.random() * (bigHopEvery[1] - bigHopEvery[0]), hopT = -1, speed = 0, since = 0;
  const f = {
    gap,
    update(dt, groundAt) {
      if (!(dt > 0)) return { speed, hop: 0 };
      target.getWorldPosition(tp);
      const tv = tp.clone().sub(prev).setY(0); prev.copy(tp);
      const tspeed = tv.length() / dt;
      if (tspeed > 0.15) heading.lerp(tv.normalize(), 1 - Math.exp(-6 * dt)).normalize(); // heading = where the target actually moves (stable when it stands still)
      want.copy(tp).addScaledVector(heading, -gap).setY(pet.position.y);               // the spot `gap` metres behind the target
      const to = want.clone().sub(pet.position).setY(0), dist = to.length();
      let v = Math.min(maxSpeed, tspeed + dist * 2.5);                                  // match the target, close the remaining gap smoothly
      if (dist < 0.08) v = 0;
      const step = Math.min(dist, v * dt);
      if (dist > 1e-4) pet.position.addScaledVector(to.normalize(), step);
      if (groundAt) pet.position.y = groundAt(pet.position.x, pet.position.z, pet.position.y);
      speed += ((Math.min(1, v / 5)) - speed) * (1 - Math.exp(-8 * dt));
      if (step > 1e-4) { const wy = Math.atan2(to.x, to.z), d = Math.atan2(Math.sin(wy - yaw), Math.cos(wy - yaw)); yaw += d * (1 - Math.exp(-turnK * dt)); pet.rotation.y = yaw; }
      since += dt; let hop = 0;
      if (hopT < 0 && since > nextHop) { hopT = 0; since = 0; nextHop = bigHopEvery[0] + Math.random() * (bigHopEvery[1] - bigHopEvery[0]); }
      if (hopT >= 0) { hopT += dt; const k = hopT / 0.5; hop = k >= 1 ? 0 : Math.sin(Math.PI * k) * 0.14; if (k >= 1) hopT = -1; } // one big joyful hop every few seconds
      return { speed, hop };
    },
  };
  return f;
}
