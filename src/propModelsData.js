// Stage 3 (3 Dec 2026): data for the Sketchfab CC BY vehicle/prop models in public/assets/models_props/. Pure data, no imports,
// so vehicleFit.js, villageVehicles.js and placedPropsChowk.js can read it without an import cycle. Credits: tmp/order/credits-stage3.md.
export const PM = 'assets/models_props/';
// parked-vehicle fit: len = real length (m), front = model nose axis (checked from a top view, all +z), width for the collider and contact shadow
export const PROP_VEHICLES = {
  flying_pigeon: { len: 1.85, front: '+z', width: 0.6 }, // Bicycle - Flying Pigeon (Game Ready), karthikrav1997; maker lettering painted out
  cycle_lowpoly: { len: 1.85, front: '+z', width: 0.6 }, // Cycle Bike Lowpoly, 00amza
};
// wells and other chowk props that live in models_props (src/placedPropsChowk.js SIZES merges this)
export const PROP_SIZES = {
  well_wood: { dir: PM, len: 2.0, dim: 'h', fp: [2.1, 1.2], solid: true }, // roofed wooden village well, "well wooden Village - 13MB" by adventurer; 2.0 m to the roof ridge
};
// bullock cart with its yoked pair: sites found with tmp/s3/spot.mjs (road margin >= 0.9 m, building >= 2 m, clear of crops and of every placed prop by 7 m)
export const BULL_CARTS = [
  { x: 564.7, z: 196.7, yaw: -0.072, s: 1 }, // farm edge beside the field gate on the main road
  { x: 640, z: 80, yaw: -1.375, s: 0.97 }, // outer lane south, gurukul side
];

// 4 Dec 2026: Poly Haven props that were downloaded but never wired (docs/MISSING_ASSETS.md section 1). CC0, public/assets/props_ph/.
// Same row shape and the same verification as src/placedPropsChowk.js: testRow() of tools/placed-props-chowk-check.mjs (run via tmp/gen-unwired.mjs) (road >= 0.6 m, outside buildings, trees, water, crops).
// len = real size in m, dim = which side ('h' height, 'l' longest horizontal side, 'long' longest of all three), fp = footprint after fit [w, d].
const PH = 'assets/props_ph/';
export const UNWIRED_SIZES = {
  planter_box_02: { dir: PH, len: 1.1, dim: 'l', fp: [1.1, 0.41] }, // long wooden yard planter, school / health / post yards
  planter_box_03: { dir: PH, len: 0.9, dim: 'l', fp: [0.9, 0.66] }, // deeper planter box, house and gurukul yards
  seeding_tray_01: { dir: PH, len: 0.5, dim: 'l', fp: [0.5, 0.5] }, // nursery tray, yard beside a kitchen garden
  garden_gloves_01: { dir: PH, len: 0.28, dim: 'long', fp: [0.2, 0.28] }, // pair of work gloves left on the ground
  gallinera_table: { dir: PH, len: 0.7, dim: 'l', fp: [0.7, 0.45] }, // low garden table
  gallinera_chair: { dir: PH, len: 0.85, dim: 'h', fp: [0.5, 0.5] }, // garden chair
};
Object.assign(PROP_SIZES, UNWIRED_SIZES);
// rows found by tmp/gen-unwired.mjs (same search and tests as tools/placed-props-chowk-check.mjs), clear of every src/placedPropsChowk.js row
export const UNWIRED = [
  { file: 'planter_box_02', x: 559.18, z: 121.73, yaw: 6.057, s: 0.93 },
  { file: 'planter_box_02', x: 576.98, z: 100.9, yaw: 2.779, s: 1 },
  { file: 'planter_box_02', x: 554.46, z: 69.33, yaw: 5.763, s: 0.99 },
  { file: 'planter_box_02', x: 641.62, z: 131, yaw: 4.483, s: 1.04 },
  { file: 'planter_box_03', x: 589.08, z: 52.82, yaw: 4.993, s: 0.92 },
  { file: 'planter_box_03', x: 641.21, z: 35.28, yaw: 1.845, s: 0.99 },
  { file: 'planter_box_03', x: 657.86, z: -24.94, yaw: 0.973, s: 0.99 },
  { file: 'seeding_tray_01', x: 613.35, z: -211.82, yaw: 0.133, s: 1.07 },
  { file: 'garden_gloves_01', x: 613.78, z: -211.4, yaw: 2.084, s: 0.92 },
  { file: 'seeding_tray_01', x: 668.36, z: -38.61, yaw: 3.801, s: 0.94 },
  { file: 'garden_gloves_01', x: 668.79, z: -38.19, yaw: 0.255, s: 1.07 },
  { file: 'gallinera_table', x: 638.53, z: 11.78, yaw: 0.329, s: 1.03 },
  { file: 'gallinera_chair', x: 638.93, z: 12.47, yaw: 0.807, s: 0.98 },
  { file: 'gallinera_chair', x: 638.33, z: 12.55, yaw: 4.879, s: 0.93 },
  { file: 'gallinera_table', x: 557.17, z: 47.75, yaw: 4.768, s: 1.04 },
  { file: 'gallinera_chair', x: 557.57, z: 48.44, yaw: 3.879, s: 1 },
  { file: 'gallinera_chair', x: 557.25, z: 46.95, yaw: 5.03, s: 0.93 },
];
