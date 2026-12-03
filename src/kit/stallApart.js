/**
 * 3 Dec (her order: stalls and thelas merge into each other): pure footprint maths that keeps built stall bodies at least STALL_GAP apart.
 * Shared by src/kit/shopsPlace.js (nudges a kiosk or cart sideways while it is placed) and tools/stall-overlap-check.mjs (the audit).
 * Footprints are the BUILT bodies, not the map plot: kiosk = min(W,3.2) - 0.3 (max 2.6) x min(D,3.2) - 0.4 (max 1.8) plus a 0.1 m plinth lip each side
 * (src/kit/shopsKit.js kiosk); cart = 2.0 x 1.0 bed plus wheels = 2.0 x 1.3 (shopsKit.js cart). Shops and houses use their plot.
 */
export const STALL_GAP = 1.2;
export const bodyOf = (type, w, d) => type === 'kiosk' ? { w: Math.min(Math.min(w, 3.2) - 0.3, 2.6) + 0.2, d: Math.min(Math.min(d, 3.2) - 0.4, 1.8) + 0.2 } : type === 'cart' ? { w: 2.0, d: 1.3 } : { w, d };
export const isStallType = (t) => t === 'kiosk' || t === 'cart' || t === 'thela';
const corners = (o) => { const c0 = Math.cos(o.ry), s0 = Math.sin(o.ry); return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [o.x + a * o.w / 2 * c0 + b * o.d / 2 * s0, o.z - a * o.w / 2 * s0 + b * o.d / 2 * c0]); };
const axes = (cs) => [[cs[1][0] - cs[0][0], cs[1][1] - cs[0][1]], [cs[3][0] - cs[0][0], cs[3][1] - cs[0][1]]].map(([x, z]) => { const l = Math.hypot(x, z) || 1; return [x / l, z / l]; });
/** signed separation of two oriented boxes {x, z, ry, w, d} (SAT): positive = clear gap along the best axis, negative = penetration; also returns that axis pointing from b to a */
export function separation(a, b) {
  const ca = corners(a), cb = corners(b); let best = -Infinity, bx = 0, bz = 0;
  for (const [ax, az] of [...axes(ca), ...axes(cb)]) {
    const pa = ca.map(([x, z]) => x * ax + z * az), pb = cb.map(([x, z]) => x * ax + z * az);
    const s1 = Math.min(...pa) - Math.max(...pb), s2 = Math.min(...pb) - Math.max(...pa), s = Math.max(s1, s2);
    if (s > best) { best = s; const sg = s1 >= s2 ? 1 : -1; bx = ax * sg; bz = az * sg; }
  }
  return { s: best, ax: bx, az: bz };
}
/**
 * Slide stall `me` ({x, z, ry, w, d} body) away from `others` (bodies with a `stall` flag) until each is clear by STALL_GAP (stalls) or 0.2 m (shops).
 * `after(x, z)` may return a corrected {x, z} (the road push); at most `max` metres of total travel. Returns { x, z, moved }.
 */
export function nudgeApart(me, others, after = null, max = 3.5) {
  const worstAt = (x, z) => {
    let worst = null;
    for (const o of others) {
      if (Math.hypot(o.x - x, o.z - z) > 14) continue;
      const need = o.stall ? STALL_GAP : 0.2, r = separation({ ...me, x, z }, o);
      if (r.s < need - 1e-4 && (!worst || need - r.s > worst.k)) worst = { k: need - r.s, ax: r.ax, az: r.az };
    }
    return worst;
  };
  let { x, z } = me; const x0 = x, z0 = z;
  for (let it = 0; it < 12; it++) {
    const worst = worstAt(x, z); if (!worst) return { x, z, moved: Math.hypot(x - x0, z - z0) };
    x += worst.ax * (worst.k + 0.03); z += worst.az * (worst.k + 0.03);
    if (after) { const c = after(x, z); if (c) { x = c.x; z = c.z; } }
    if (Math.hypot(x - x0, z - z0) > max) break;
  }
  // the road pushed it back: search rings around the original spot for the nearest place that is clear of every stall and needs no road push
  for (let r = 0.4; r <= max; r += 0.4) for (let k = 0; k < 16; k++) {
    const a = (k / 16) * Math.PI * 2, cx = x0 + Math.cos(a) * r, cz = z0 + Math.sin(a) * r;
    if (!worstAt(cx, cz) && !(after && after(cx, cz))) return { x: cx, z: cz, moved: r };
  }
  return { x: x0, z: z0, moved: 0 };
}
