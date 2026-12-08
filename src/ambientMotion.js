/**
 * Ambient land-animal motion (8 Dec, BUG_BASH row 38). Pure maths, no three.js, so tools/animal-motion-check.mjs simulates the exact code the game runs.
 * One animal = one plain object made by makeWander(); stepWander(w, dt, free) mutates it in place (no allocation per frame).
 * Behaviour: stand and graze (head-down amount w.head eases to 1, bob phase runs), then pick a spot 3-8 m from home, turn at <= TURN_MAX rad/s,
 * walk slowly, stop. Never steps where free(x, z) says no (wall, water, road): it stops, waits 1-3 s and picks again.
 * Only animals within NEAR m of the player are stepped by the caller (src/ambientAnimals.js).
 */
export const AMB = { NEAR: 60, TURN_MAX: 2.0, R_MIN: 3, R_MAX: 8, MAX_STEP_CHECKS: 4 };
/** speed m/s, pause [min, max] s of standing/grazing, walkMax: longest walk before a stop (s) */
export const AMB_KINDS = {
  goat: { speed: 0.55, pause: [3, 9] }, kid: { speed: 0.75, pause: [2, 6] },
  buffalo: { speed: 0.4, pause: [6, 16] }, cow: { speed: 0.4, pause: [6, 16] }, calf: { speed: 0.6, pause: [3, 8] },
  dog: { speed: 0.8, pause: [3, 9] },
};
const next = (w) => (w.seed = (w.seed * 16807) % 2147483647) / 2147483647;

export function makeWander(kind, x, z, yaw, seed) {
  const k = AMB_KINDS[kind];
  const w = { kind, speed: k.speed, pLo: k.pause[0], pHi: k.pause[1], hx: x, hz: z, x, z, yaw, tx: x, tz: z, walking: false, timer: 0, graze: 0, head: 0, phase: 0, seed: Math.max(1, Math.floor(seed) % 2147483646) + 1, vx: 0, vz: 0 };
  next(w); next(w);
  w.timer = 0.5 + next(w) * (w.pHi - w.pLo) ; // staggered start: no two animals set off together
  w.phase = next(w) * 6.283;
  return w;
}

/** advance one animal by dt seconds. free(x, z) -> true when the animal may stand there. Returns true when it is walking. */
export function stepWander(w, dt, free) {
  w.phase += dt * (w.walking ? 5 : 1.3);
  const px = w.x, pz = w.z;
  if (!w.walking) {
    w.graze += (1 - w.graze) * Math.min(1, dt * 1.2);
    w.head += (w.graze - w.head) * Math.min(1, dt * 1.5);
    w.timer -= dt;
    if (w.timer <= 0) {
      for (let t = 0; t < AMB.MAX_STEP_CHECKS; t++) {
        const a = next(w) * 6.2832, d = AMB.R_MIN + Math.sqrt(next(w)) * (AMB.R_MAX - AMB.R_MIN);
        const tx = w.hx + Math.cos(a) * d, tz = w.hz + Math.sin(a) * d;
        let ok = free(tx, tz);
        for (let s = 1; ok && s <= 4; s++) ok = free(w.x + ((tx - w.x) * s) / 4, w.z + ((tz - w.z) * s) / 4);
        if (ok) { w.tx = tx; w.tz = tz; w.walking = true; break; }
      }
      if (!w.walking) w.timer = 1 + next(w) * 2; // nowhere clear: wait and try again
    }
  } else {
    w.graze += (0 - w.graze) * Math.min(1, dt * 3);
    w.head += (0 - w.head) * Math.min(1, dt * 3);
    const dx = w.tx - w.x, dz = w.tz - w.z, dist = Math.hypot(dx, dz);
    if (dist < 0.1) { w.walking = false; w.timer = w.pLo + next(w) * (w.pHi - w.pLo); }
    else {
      let da = Math.atan2(dx, dz) - w.yaw; da = Math.atan2(Math.sin(da), Math.cos(da));
      const m = AMB.TURN_MAX * dt;
      w.yaw += da > m ? m : da < -m ? -m : da;
      if (Math.abs(da) < 0.6) {
        const st = Math.min(dist, w.speed * dt), nx = w.x + (dx / dist) * st, nz = w.z + (dz / dist) * st;
        if (free(nx, nz)) { w.x = nx; w.z = nz; }
        else { w.walking = false; w.timer = 1 + next(w) * 2; }
      }
    }
  }
  if (dt > 0) { w.vx = (w.x - px) / dt; w.vz = (w.z - pz) / dt; }
  return w.walking;
}
