/**
 * 4 Dec (art director): no children near the train station or the railway tracks, it is risky. ONE rule for every kid spawner (kidsBystanders walkers, static kids in
 * staticPeople.addPeople, figureMesh kids). The west railway line (src/kit/railway.js: BED_X 392, rails at x 391.3 / 392.7, line z -330..330, station + platform z -112..-72)
 * plus a safety margin of 40 m on every side. Node-safe, pure.
 */
export const RAIL = { x: 392, z0: -330, z1: 330, margin: 40 };
/** true when (x, z) is within `margin` m of the railway line (the whole 660 m line, station and platform included) */
export function nearRailway(x, z, margin = RAIL.margin) { return Math.abs(x - RAIL.x) < margin && z > RAIL.z0 - margin && z < RAIL.z1 + margin; }
