/**
 * Slim batch A: MAIN ROAD (highway) and RAILWAY. 5 Dec 2026. Rows for src/slimPlacements.js (placeSlim, src/slimAssets.js).
 * Highway centreline z = -131 + (x - 150) / 900 * 13 (src/layout getRoads 'highway', w 11); the 'north' verge is z less than the line, 'south' greater.
 * Every row sits 7.8 to 11 m off the centreline (1.5 to 4 m beyond the drawn edge): nothing on a lane, checked by tools/slim-placement-check.mjs.
 * Vehicles are parked parallel to the road, nose west on the north verge and east on the south (as src/busTrain.js). Bus stop furniture faces the road.
 * Railway: NOT placed. src/kit/railway.js already builds the whole west line (x 392, bed, rails, crossing, platform z -112..-72, station, shelter) from the map,
 *   so the slim platform and modular track would sit inside it; the lhb coach and a bus already stand (src/busTrain.js). Slim trains skipped (nothing lighter to swap).
 * Skipped: funny_indian_road_sign_2/3 (a 1.4 m panel with no pole: it would float; needs a pole model first).
 * Visuals unverified (no browser here): model front direction (shelter open side, vehicle nose) is a best guess.
 */
export const SLIM_ZONE_MAIN = [
  { key: 'bus_stop_shelter', zone: 'main_road', items: [
    { x: 700, z: -134.1, yaw: -0.025, scale: 1.034 },
    { x: 340, z: -117.3, yaw: 3.133, scale: 1.02 },
  ], opts: {} },
  { key: 'bus_sign', zone: 'main_road', items: [
    { x: 690, z: -131.6, yaw: -0.011, scale: 0.977 },
    { x: 350, z: -119.7, yaw: 3.154, scale: 1.003 },
  ], opts: {} },
  { key: 'indian_bus', zone: 'main_road', items: [
    { x: 676, z: -132.6, yaw: -1.562, scale: 1.003 },
  ], opts: {} },
  { key: 'signpost', zone: 'main_road', items: [
    { x: 560, z: -133.7, yaw: 0.009, scale: 1.011 },
    { x: 300, z: -137.4, yaw: 0.016, scale: 0.979 },
    { x: 880, z: -111.9, yaw: 3.135, scale: 1.017 },
  ], opts: {} },
  { key: 'road_sign', zone: 'main_road', items: [
    { x: 235, z: -138.1, yaw: 0.01, scale: 0.964 },
    { x: 430, z: -118.7, yaw: 3.151, scale: 0.997 },
    { x: 545, z: -133.6, yaw: 0.021, scale: 1.025 },
    { x: 650, z: -132.1, yaw: -0.019, scale: 1.001 },
    { x: 805, z: -129.8, yaw: 0.021, scale: 1.015 },
    { x: 960, z: -111, yaw: 3.149, scale: 1.006 },
    { x: 322, z: -136.7, yaw: -0.017, scale: 0.984 },
  ], opts: {} },
  { key: 'road_barrier', zone: 'main_road', items: [
    { x: 770, z: -130.8, yaw: 0.021, scale: 1.033 },
    { x: 330, z: -137.2, yaw: 0.017, scale: 0.987 },
  ], opts: {} },
  { key: 'warning_signs', zone: 'main_road', items: [
    { x: 784, z: -130.6, yaw: -0.006, scale: 0.987 },
  ], opts: {} },
  { key: 'tuk_tuk', zone: 'main_road', items: [
    { x: 637.0, z: -131.4, yaw: -1.585, scale: 0.984 },
    { x: 627.5, z: -132.3, yaw: -1.541, scale: 1.005 },
    { x: 468.0, z: -133.9, yaw: 1.557, scale: 0.994 },
    { x: 917.0, z: -112.4, yaw: 1.557, scale: 1.003 },
  ], opts: {} },
  { key: 'vespa_scooty', zone: 'main_road', items: [
    { x: 633, z: -131.9, yaw: -1.562, scale: 1.03 },
  ], opts: {} },
  { key: 'eicher_truck', zone: 'main_road', items: [
    { x: 716.0, z: -130.9, yaw: 0.0, scale: 0.982 },
  ], opts: {} },
  { key: 'asian_mini_truck', zone: 'main_road', items: [
    { x: 773.0, z: -114.4, yaw: 1.557, scale: 1.001 },
  ], opts: {} },
  { key: 'tata_ace', zone: 'main_road', items: [
    { x: 710.0, z: -130.6, yaw: 0.0, scale: 0.975 },
    { x: 443.0, z: -118.4, yaw: 0.0, scale: 0.983 },
  ], opts: {} },
  { key: 'willy_jeep', zone: 'main_road', items: [
    { x: 807.0, z: -113.7, yaw: 1.557, scale: 0.964 },
  ], opts: {} },
  { key: 'yamaha_rx100', zone: 'main_road', items: [
    { x: 802.5, z: -93.5, yaw: 1.557, scale: 0.988 },
    { x: 803.5, z: -113.9, yaw: 1.557, scale: 1.034 },
  ], opts: {} },
  { key: 'rusty_motorbike', zone: 'main_road', items: [
    { x: 921.0, z: -111.8, yaw: 0.0, scale: 0.973 },
    { x: 924.0, z: -111.8, yaw: 0.0, scale: 0.979 },
  ], opts: {} },
];
