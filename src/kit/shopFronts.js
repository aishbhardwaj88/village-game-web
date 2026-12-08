/**
 * 8 Dec (bug bash 9 and 31): where each shop's real front geometry stands, so the cream map boards on posts (src/kit/mapSigns.js) can stand
 * clear in front of it. The shop kit (src/kit/shopsPlace.js) fills SHOP_FRONTS as it places each design: for the band of heights a map board
 * occupies (1.8 to 3.4 m), the front-most local z of the design's real triangles (chajja slab, rolled-up shutter box, hanging goods, awning).
 * Without this, a chajja or shutter box 0.1 to 0.6 m proud of the facade crossed the board: the horizontal dark bar through the boards.
 */
export const SHOP_FRONTS = { list: [], ready: false };
export const BOARD_BAND = [1.8, 3.4];
/** Footprint in the band (front-most z, back-most zb, x extent) of a design ({ material: BufferGeometry }) among triangles that reach into the y band, and their x extent. */
export function frontInBand(geo, y0 = BOARD_BAND[0], y1 = BOARD_BAND[1]) {
  let z = -1e9, zb = 1e9, x0 = 1e9, x1 = -1e9, yt = 0;
  for (const k in geo) {
    const g = geo[k], p = g.attributes.position, idx = g.index, n = idx ? idx.count : p.count;
    for (let t = 0; t + 2 < n; t += 3) {
      let ya = 1e9, yb = -1e9, zm = -1e9, zn = 1e9, xa = 1e9, xb = -1e9;
      for (let j = 0; j < 3; j++) { const i = idx ? idx.getX(t + j) : t + j, y = p.getY(i); ya = Math.min(ya, y); yb = Math.max(yb, y); zm = Math.max(zm, p.getZ(i)); zn = Math.min(zn, p.getZ(i)); xa = Math.min(xa, p.getX(i)); xb = Math.max(xb, p.getX(i)); }
      if (yb < y0 || ya > y1) continue;
      if (zm > z + 0.02) { yt = yb; } else if (zm > z - 0.02) yt = Math.max(yt, yb);
      if (zm > z) z = zm; zb = Math.min(zb, zn); x0 = Math.min(x0, xa); x1 = Math.max(x1, xb);
    }
  }
  return { z, zb, x0, x1, yt };
}
