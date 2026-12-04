/**
 * How rough the ground under the player cycle rides, 0 (smooth tarmac / paved floor) to 1 (churned mud, a rutted track).
 * 4 Dec (her order: the cycle must feel the surface). The old rule was surfaceAt() ('dirt' = 0.45 everywhere, 'soil' only inside the old field), which shook the cycle on
 * smooth roads and the highway too. Now: ON a drawn road it reads the road's own roughness (src/roadNetwork.js out.rough: per-kind bump, ruts, potholes, tarmac smoothed away);
 * OFF the road it reads the ground zone (src/groundZones.js: paved floors smooth, gravel and mud rough). Pure read, cheap, called once a frame by src/playerCycle.js.
 */
import { zoneAt, ZONES } from './groundZones.js';
import { roadSurfaceSample } from './vehicleContactShadow.js';

// zone id -> roughness off the road (ids: src/groundZones.js ZONES)
const OFF_ROAD = { 0: 0.6, 1: 0.5, 2: 0.55, 3: 0.65, 4: 0.5, 5: 0.45, 6: 0.9, 7: 1, 8: 0.8, 9: 0.8, 10: 0.85, 11: 0.95 };
const PAVED = 0.1;
export function surfaceRoughness(x, z) {
  let zone = null; try { zone = ZONES[zoneAt(x, z)] || null; } catch (e) { zone = null; }
  if (zone && zone.floor) return PAVED; // brick, slab and paver floors ride smooth whatever is drawn on them
  const s = roadSurfaceSample(x, z);
  if (s && s.a > 0.5 && typeof s.rough === 'number') return Math.max(0, Math.min(1, s.rough));
  return zone ? (OFF_ROAD[zone.id] ?? 0.6) : 0.6;
}
