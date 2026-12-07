/**
 * Tractor <-> bicycle quick switch (her 6 Dec order). Pure logic, no three.js, no browser: tools/travel-switch-check.mjs tests it,
 * src/main.js wires it to the two right-hand icon buttons and to the real vehicle guard.
 *
 *   createTravelSwitch()   the decision: which icon (if any) is on offer. Tractor icon = on the bicycle in a tractor zone
 *                          (src/travelZone.js: a rig-legal lane within a few metres AND outside the village core); bicycle icon =
 *                          on the tractor in the village core, on a lane the rig may not use, or well off the road.
 *                          Hysteresis (different enter / leave distances), a dwell (the new state must hold DWELL seconds, so a
 *                          passing glance at a junction never flickers the icon), a cooldown after every switch, and no switch
 *                          while moving faster than MAX_SPEED (the tap is refused, the icon does not flicker with speed).
 *   findSpot(fits, x, z, yaws) the first place near (x, z) where the tractor body fits: the guard's own `fits` test is injected
 *                          (walls, no-vehicle zones, people, animals, other vehicles), nothing is ever put inside one.
 */
import { rigLaneDistance, coreDepthAt } from './travelZone.js';

export const TS = {
  ENTER_DIST: 3.5,   // m from a rig-legal lane centreline to ENTER the tractor zone (lane is >= 4.4 m wide, so this is on the carriageway)
  LEAVE_DIST: 7,     // m to LEAVE it (hysteresis: a wide gap so a wobble at the verge never flips it)
  CORE_ENTER: -3,    // m outside the village core required to ENTER the zone
  CORE_LEAVE: 0,     // the zone ends the moment the player is inside the core
  DWELL: 0.6,        // s a changed state must hold before it counts
  COOLDOWN: 3,       // s after a switch with no icon and no further switch
  MAX_SPEED: 2,      // m/s: above this a tap is refused with a "slow down" toast
  POLL: 0.25,        // s between zone evaluations (a lane scan is a few thousand samples)
};

export function createTravelSwitch({ rigDist = rigLaneDistance, coreDepth = coreDepthAt, cfg = TS } = {}) {
  let zone = false, pend = 0, cool = 0, acc = cfg.POLL, offer = null;
  return {
    /** call every frame; mode = 'bike' | 'tractor' | 'foot'. Returns the icon on offer: 'tractor' | 'bike' | null. */
    update(dt, x, z, mode) {
      cool = Math.max(0, cool - dt);
      acc += dt;
      if (acc >= cfg.POLL) {
        const step = acc; acc = 0;
        const d = rigDist(x, z, cfg.LEAVE_DIST + 1), cd = coreDepth(x, z);
        const want = zone ? (d <= cfg.LEAVE_DIST && cd < cfg.CORE_LEAVE) : (d <= cfg.ENTER_DIST && cd < cfg.CORE_ENTER);
        if (want === zone) pend = 0;
        else { pend += step; if (pend >= cfg.DWELL) { zone = want; pend = 0; } }
      }
      offer = cool > 0 || mode === 'foot' ? null : mode === 'bike' && zone ? 'tractor' : mode === 'tractor' && !zone ? 'bike' : null;
      return offer;
    },
    /** false while the tap must be refused (moving fast, or still cooling down) */
    canSwitch: (speed) => cool <= 0 && Math.abs(speed) <= cfg.MAX_SPEED,
    switched() { cool = cfg.COOLDOWN; pend = 0; },
    get zone() { return zone; },
    get offer() { return offer; },
    get cooldown() { return cool; },
    reset() { zone = false; pend = 0; cool = 0; acc = cfg.POLL; offer = null; },
  };
}

/** Candidate spots around (x, z): the exact spot first, then nudges along and across the heading, never further than `maxShift` m. */
export function findSpot(fits, x, z, yaws, maxShift = 3.5) {
  const offs = [[0, 0]];
  for (const a of [1.5, 3]) if (a <= maxShift) { offs.push([a, 0], [-a, 0]); }
  for (const l of [1.2, 2.4]) if (l <= maxShift) { offs.push([0, l], [0, -l]); }
  for (const yaw of yaws) {
    const fx = -Math.sin(yaw), fz = -Math.cos(yaw), rx = -fz, rz = fx; // tractor forward is (-sin ry, -cos ry)
    for (const [a, l] of offs) {
      const px = x + fx * a + rx * l, pz = z + fz * a + rz * l;
      if (fits(px, pz, yaw)) return { x: px, z: pz, yaw };
    }
  }
  return null;
}

/** a heading (rad) pointing the same way as `want` among h and h + PI */
export const alignHeading = (h, want) => (Math.cos(h - want) >= 0 ? h : h + Math.PI);
