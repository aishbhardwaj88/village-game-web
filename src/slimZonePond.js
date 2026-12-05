/**
 * Slim batch D (5 Dec 2026): pond and johad life plus the last unplaced KEEP props. Data only. Points were searched with the same road /
 * building / keep-out maths as tools/slim-placement-check.mjs on the real map (house fronts from src/kit/housesPlanData.json, anchors pond + johad).
 * opts.pondBank: true = documented per-row waiver of the 16 m / 9.5 m pond no-go ring ONLY (frogs sit on the bank); water outlines, buildings,
 * roads, keep-outs and the 0.8 m spacing still apply (see tools/slim-placement-check.mjs). Skipped: kites (rooftop height is outside the
 * checker's footprint rule), pooja thali (never near faith buildings), railway (not in these zones), lotus / reeds (no such KEEP model exists).
 */
export const SLIM_ZONE_POND = [
  { key: 'frog', zone: 'pond', items: [{ x: 494.24, z: 35.89, yaw: -1.95, scale: 1.02 }, { x: 482.66, z: 31.46, yaw: 0.38, scale: 0.96 }, { x: 485.32, z: 5.9, yaw: 2.70, scale: 0.99 }], opts: { pondBank: true } },
  { key: 'frog', zone: 'johad', items: [{ x: 721.2, z: 2.87, yaw: -2.51, scale: 1.04 }, { x: 722.49, z: 0.72, yaw: -0.19, scale: 0.98 }, { x: 724.29, z: -1.02, yaw: 2.14, scale: 1.01 }, { x: 738.8, z: 10.53, yaw: -1.82, scale: 1.04 }], opts: { pondBank: true } },
  { key: 'hibiscous', zone: 'yards', items: [{ x: 447.53, z: -52.81, yaw: 2.01, scale: 0.99 }, { x: 741.8, z: 40.09, yaw: -1.95, scale: 1.02 }, { x: 531.58, z: -68.8, yaw: 0.38, scale: 0.96 }, { x: 641.99, z: -71.54, yaw: 2.70, scale: 0.99 }, { x: 685.05, z: -13.82, yaw: -1.26, scale: 1.02 }, { x: 551.93, z: 79.87, yaw: 1.07, scale: 0.96 }, { x: 534.01, z: -39.94, yaw: -2.89, scale: 0.99 }, { x: 681.67, z: 70.86, yaw: -0.57, scale: 1.02 }, { x: 700.52, z: -68.12, yaw: 1.76, scale: 0.96 }, { x: 750.56, z: 117.24, yaw: -2.20, scale: 0.99 }, { x: 572.71, z: 147.85, yaw: 0.13, scale: 1.02 }, { x: 715.26, z: -77.82, yaw: 2.45, scale: 0.96 }, { x: 733.62, z: -62.55, yaw: -1.51, scale: 0.99 }, { x: 755.99, z: -57.21, yaw: 0.82, scale: 1.02 }], opts: {} },
  { key: 'white_zinnia', zone: 'yards', items: [{ x: 761.63, z: -38.8, yaw: 1.44, scale: 1.01 }, { x: 807.77, z: -34.02, yaw: -2.51, scale: 1.04 }, { x: 774.86, z: -18.41, yaw: -0.19, scale: 0.98 }, { x: 714.14, z: -3.11, yaw: 2.14, scale: 1.01 }, { x: 744.55, z: 26.29, yaw: -1.82, scale: 1.04 }, { x: 449.43, z: -107.4, yaw: 0.50, scale: 0.98 }, { x: 570.63, z: -107.4, yaw: 2.83, scale: 1.01 }, { x: 552.2, z: -85.9, yaw: -1.13, scale: 1.04 }, { x: 488.73, z: -89.8, yaw: 1.19, scale: 0.98 }, { x: 448.58, z: -70.02, yaw: -2.76, scale: 1.00 }, { x: 499.63, z: -53.39, yaw: -0.44, scale: 1.04 }, { x: 476.57, z: -42.52, yaw: 1.88, scale: 0.98 }, { x: 502.73, z: -25.58, yaw: -2.07, scale: 1.00 }, { x: 439.6, z: 36.87, yaw: 0.25, scale: 1.04 }], opts: {} },
  { key: 'handpump', zone: 'yards', items: [{ x: 439.28, z: 21.21, yaw: 0.88, scale: 1.03 }, { x: 459.03, z: 19.08, yaw: -3.08, scale: 0.96 }, { x: 466.33, z: 18.58, yaw: -0.75, scale: 0.99 }, { x: 482.64, z: 92.38, yaw: 1.57, scale: 1.03 }, { x: 502.06, z: 70.93, yaw: -2.39, scale: 0.96 }, { x: 792.87, z: 85.23, yaw: -0.06, scale: 0.99 }], opts: {} },
  { key: 'kerosene_lamp', zone: 'yards', items: [{ x: 734.78, z: 24.77, yaw: 0.31, scale: 0.95 }, { x: 753.53, z: 68.5, yaw: 2.64, scale: 0.99 }, { x: 736.38, z: 68.15, yaw: -1.32, scale: 1.01 }, { x: 547.3, z: -53.75, yaw: 1.00, scale: 0.95 }, { x: 611.05, z: -75.36, yaw: -2.95, scale: 0.98 }, { x: 651.54, z: -18.67, yaw: -0.63, scale: 1.01 }, { x: 700.61, z: -107.44, yaw: 1.70, scale: 0.95 }, { x: 501.12, z: 63.65, yaw: -2.26, scale: 0.98 }], opts: {} },
  { key: 'apron', zone: 'chowk', items: [{ x: 630.62, z: 50.75, yaw: -0.25, scale: 0.97 }], opts: {} },
  { key: 'old_radio', zone: 'lanes', items: [{ x: 594.5, z: 7.5, yaw: -0.82, scale: 0.99 }], opts: {} },
  { key: 'crow', zone: 'pond', items: [{ x: 504.38, z: 33.01, yaw: 0.88, scale: 1.03 }, { x: 514.04, z: 14.71, yaw: -3.08, scale: 0.96 }], opts: {} },
  { key: 'crow', zone: 'johad', items: [{ x: 730.05, z: -4.3, yaw: 2.07, scale: 1.00 }, { x: 743.18, z: 0.54, yaw: -1.88, scale: 1.03 }], opts: {} },
  { key: 'parrot', zone: 'pond', items: [{ x: 494.95, z: 37.66, yaw: -0.25, scale: 0.97 }, { x: 506.16, z: 32.49, yaw: 2.07, scale: 1.00 }], opts: {} },
  { key: 'parrot', zone: 'johad', items: [{ x: 740.14, z: 10.95, yaw: 0.94, scale: 1.04 }, { x: 740.74, z: 12.51, yaw: -3.01, scale: 0.97 }], opts: {} },
  { key: 'squirrel', zone: 'pond', items: [{ x: 477.65, z: 27.64, yaw: -1.38, scale: 1.00 }], opts: {} },
  { key: 'squirrel', zone: 'johad', items: [{ x: 737.74, z: 14.51, yaw: -0.19, scale: 0.98 }, { x: 743.07, z: 10.26, yaw: 2.14, scale: 1.01 }], opts: {} },
  { key: 'sparrow', zone: 'pond', items: [{ x: 475.84, z: 20.85, yaw: -0.82, scale: 0.99 }, { x: 506.62, z: 34.55, yaw: 1.51, scale: 1.02 }], opts: {} },
  { key: 'sparrow', zone: 'johad', items: [{ x: 722.19, z: 14.44, yaw: 0.38, scale: 0.96 }, { x: 740.17, z: 13.69, yaw: 2.70, scale: 0.99 }], opts: {} },
];
