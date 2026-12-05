/**
 * Placement table for the slim free models (src/slimAssets.js). One row per model per zone batch:
 *   { key: 'kettle', zone: 'kirana', items: [{ x, z, yaw, scale, y? }], opts: { height?, length?, radius?, tint?, stripTextures? } }
 * key = a name from public/assets/slim/slim-manifest.json or a unique tail of one. x/z are world metres (same as MAP.md / anchors),
 * y is an optional extra lift above the terrain. Rows of the same key may repeat (one per zone). Keep this file data-only.
 * Zone batches append rows below; nothing is placed yet.
 */
import { SLIM_ZONE_MAIN } from './slimZoneMain.js';
export const SLIM_PLACEMENTS = [
  ...SLIM_ZONE_MAIN,
];
