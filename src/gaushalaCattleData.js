// Gaushala herd, site frame (see src/gaushalaCattle.js). Pure data so tools can check it in node.
// [x, z, yaw, size, buffalo?, roam]  site frame, +z = gate. Size 1 = a full cow (2 m); calves are about 0.55.
export const GAUSHALA_CATTLE = [
  // shed bays, head east to the trough (yaw +90 deg), tied: no roam
  [-11.35, -7.29, 1.62, 1.0, false, 0],
  [-11.25, -4.68, 1.52, 0.98, true, 0],
  [-11.4, -2.07, 1.66, 1.04, false, 0],
  [-11.0, 0.53, 1.5, 0.55, false, 0], // calf
  [-11.3, 3.14, 1.58, 0.96, false, 0],
  [-11.0, 5.75, 1.7, 0.5, false, 0], // calf in the short end bay
  // open yard, west of the neem platform and east of the water trough
  [-5.0, 3.6, 0.6, 1.0, false, 0.7],
  [-3.2, -5.6, -1.2, 1.02, false, 0.7],
  [-5.6, -1.6, 2.2, 0.97, true, 0.7],
  [-3.9, 1.0, 1.0, 0.55, false, 0.5], // calf
  [5.6, 1.2, 1.9, 0.99, false, 0.7],
  [5.0, -1.9, -2.4, 1.05, false, 0.7], // bullock (darker tint comes from its position hash)
];
