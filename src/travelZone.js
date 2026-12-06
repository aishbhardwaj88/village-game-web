// Tractor/bicycle travel-switch zone test (her 6 Dec order, docs/NEEDS_YOU.md: "keep
// three travel options bicycle, tractor, walk... when the player enters an area where
// a tractor can go, a tractor icon appears on the right; tapping it turns their
// vehicle into the tractor. Entering the village shows a bicycle icon the same way." —
// "zone rules from rigLaneOk"). Reuses the same tractor-rig-legal lane test the roaming
// traffic already computes from the map roads (src/laneGraph.js: a lane is rig-legal
// when it's wide enough for the 6.6 m tractor+trolley rig and not on the measured
// wall/signboard exclusion list), instead of drawing a second, hand-picked zone map.
//
// This builds its own lane graph (roamingTraffic.js keeps its own build private to the
// traffic system) — pure maths, no three.js, same one-time cost as any other
// buildLaneGraph() call already made at boot; cached after the first call.
import { buildLaneGraph, nearestLane, rigLaneOk } from './laneGraph.js';

let graph = null;
const getGraph = () => graph || (graph = buildLaneGraph());

// Metres: how close to a tractor-rig-legal lane counts as "in that zone" — close enough
// that the player is on or right at the edge of the carriageway itself (a rig lane is
// already >= RIG_MIN_W/2 = 2.2 m from its centre to the edge, and the whole width is
// measurement-verified clear of walls/signboards — see laneGraph.js's rig gate), not
// just somewhere within sight of a road.
const SEARCH_RADIUS = 5;

/** True where a tractor rig is road-legal at (x,z) — her "area where a tractor can go". */
export function tractorZoneAt(x, z) {
  const hit = nearestLane(getGraph(), x, z, { r: SEARCH_RADIUS });
  return !!(hit && rigLaneOk(hit.lane));
}
