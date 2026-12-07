/**
 * Cattle of the gaushala (BUG_BASH row 17: the shelter was empty). 12 animals from the shared real cow / buffalo scans (src/animals.js, two
 * instanced draws): 6 tied in the shed bays with their heads to the feed trough, 6 standing in the open yard clear of the troughs, the neem
 * platform, the office, the straw store and the gate lane. Positions are written in the site frame (as build_gaushala.py draws it) and turned
 * to world with the site's own map turn, so the herd sits beside the turned site group under a wrapper (same as src/stagingYard.js).
 * Bays: pillars at z = -9.9 + i * 2.608 (i 0..6), stall dividers midway, trough x -9.15..-8.45. Every animal is checked against the
 * site's solid boxes by tools/gaushala-cattle-check.mjs (no overlap with walls, troughs, pillars, each other; gate lane x +-3 stays open).
 */
import { createCattleHerd } from './animals.js';
import { GAUSHALA_CATTLE } from './gaushalaCattleData.js';


/** position = site origin (world, pre-turn), ry = the site's map turn (radians, three.js rotation.y). Returns { mesh, update }. */
export function createGaushalaCattle(position, ry = 0) {
  const c = Math.cos(ry), n = Math.sin(ry);
  return createCattleHerd(GAUSHALA_CATTLE.map(([x, z, yaw, s, buffalo, roam]) => ({
    x: position.x + x * c + z * n, z: position.z - x * n + z * c, rotationY: yaw + ry, s, buffalo: buffalo || undefined, roam,
  })));
}
