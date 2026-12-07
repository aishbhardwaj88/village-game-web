/**
 * Gobar (dung-cake) layout rules, pure numbers (no three.js) so tools/gobar-guard-check.mjs can test the same code the game runs.
 * BUG_BASH row 18: cakes floated in the air. A cake is only ever (a) laid FLAT on the ground, resting on y = ground, or (b) stuck on the
 * face of a solid wall (the Blender wall patch, which has to sit inside that wall's face), or (c) part of the conical uple stack.
 * Real size: about 18 cm across, 3 cm thick.
 */
export const CAKE = { r: 0.09, thick: 0.03, pitch: 0.21, maxR: 0.14, maxThick: 0.05 };

/** Extent of the Blender wall patches at scale 1 (read from public/assets/models/gobar_wall_v2*.glb): half width, lowest and highest cake. */
export const WALL_PATCH = { wall: { halfW: 0.80, y0: 0.48, y1: 1.36 }, wall_b: { halfW: 0.704, y0: 0.46, y1: 1.29 } };

function rng(seed) { let s = (seed * 2654435761) >>> 0 || 1; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

/** A neat drying patch of flat cakes: `cols` x `rows` on a grid, a second layer on about a third of them. Local frame, y = the ground. */
export function cakeGrid(cols, rows, seed = 1) {
  const r = rng(seed), out = [];
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const x = (i - (cols - 1) / 2) * CAKE.pitch + (j % 2 ? CAKE.pitch * 0.18 : 0) + (r() - 0.5) * 0.02;
    const z = (j - (rows - 1) / 2) * CAKE.pitch + (r() - 0.5) * 0.02;
    const rad = CAKE.r * (0.9 + 0.2 * r());
    out.push({ x, z, layer: 0, r: rad, ry: r() * 6.28, sx: 0.9 + 0.2 * r(), shade: 0.82 + 0.3 * r() });
    if (r() < 0.33) out.push({ x: x + (r() - 0.5) * 0.04, z: z + (r() - 0.5) * 0.04, layer: 1, r: rad * 0.95, ry: r() * 6.28, sx: 0.9 + 0.2 * r(), shade: 0.82 + 0.3 * r() });
  }
  return out;
}

/** Height of a cake centre above the ground for its layer. */
export const cakeY = (layer) => CAKE.thick * (layer + 0.5);

/** Does a wall patch of `type` at scale `s`, centred `u` m along a wall `wl` long and `wh` high, lie inside the wall's face? */
export function wallPatchFits(type, s, u, wl, wh) {
  const w = WALL_PATCH[type];
  if (!w) return false;
  return Math.abs(u) + w.halfW * s <= wl / 2 - 0.02 && w.y1 * s <= wh - 0.05 && w.y0 * s >= 0.2;
}

/** Centres of every cake in one 'cakes' placement, in the group's local frame (the exact numbers src/gobar.js builds from; y = p.y + layer height). */
export function cakePatchCells(p) {
  const c = Math.cos(p.ry || 0), sn = Math.sin(p.ry || 0);
  return cakeGrid(p.cols || 5, p.rows || 3, p.seed || 1).map((k) => ({ k, x: p.x + k.x * c + k.z * sn, y: (p.y || 0) + cakeY(k.layer), z: p.z - k.x * sn + k.z * c }));
}
