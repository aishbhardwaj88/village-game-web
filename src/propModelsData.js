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
