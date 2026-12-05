/**
 * Utility (electric) pole placement, pure maths with no three.js, so tools/pole-placement-check.mjs runs this exact code in node.
 * A UP village has one line of concrete poles along every main road and main lane: a pole every 30..45 m on ONE side of the road,
 * 0.9..1.5 m beyond the DRAWN road edge, three wires on a cross-arm plus one low wire, and a few service drops to house eaves.
 * Gate: natureScatter.makeOk (drawn road edge, canal, keep-outs, water/yard rings, every building) + extra house clearance for doors +
 * lane-graph junction nodes. Positions come from road data, so a moved map moves the poles.
 */
import { makeOk } from './natureScatter.js';

export const POLE_KINDS = ['highway', 'road', 'lane']; // main road, cross road, ring road, outer / edge / inner lanes; never gali ('back'), tracks, paths
export const SPACING_MIN = 30, SPACING_MAX = 45, MAX_SPAN = 56;
export const EDGE_MIN = 0.9, EDGE_MAX = 1.6; // metres beyond the drawn edge
export const HOUSE_CLEAR = 2.2;  // pole stays this far off every house footprint (doors)
export const NODE_CLEAR = 7;     // and this far from a lane-graph junction node
import { POLE_H, ARM_Y, LOW_Y, DROP_Y, DROP_SAG, MIN_OVER_ROAD } from './wireGeom.js';
export { POLE_H, ARM_Y, LOW_Y };
const hash01 = (a, b = 0) => { const s = Math.sin(a * 127.1 + b * 311.7 + 17.3) * 43758.5453; return s - Math.floor(s); };

function nearHouse(houses, x, z, pad) {
  for (const h of houses) {
    const dx = x - h.x, dz = z - h.z; if (dx * dx + dz * dz > 400) continue;
    const c = Math.cos(h.ry), s = Math.sin(h.ry), lx = dx * c - dz * s, lz = dx * s + dz * c;
    if (Math.abs(lx) < h.w / 2 + pad && Math.abs(lz) < h.d / 2 + pad) return true;
  }
  return false;
}

/** env = natureScatter env (envFromWorld); extra = { nodes: [{x,z}], avoid: [[x,z]] (existing lamps) }. */
export function planPoles(env, { nodes = [], avoid = [], roadClear = null } = {}) {
  const ok = makeOk(env);
  const poles = [], spans = [], drops = [];
  const okAt = (x, z) => {
    const c = env.roadClear(x, z);
    if (c < EDGE_MIN || c > EDGE_MAX + 0.8) return false;
    if (!ok(x, z, EDGE_MIN)) return false;
    if (nearHouse(env.houses, x, z, HOUSE_CLEAR)) return false;
    for (const n of nodes) if ((n.x - x) ** 2 + (n.z - z) ** 2 < NODE_CLEAR * NODE_CLEAR) return false;
    for (const a of avoid) if ((a[0] - x) ** 2 + (a[1] - z) ** 2 < 6.25) return false;
    for (const p of poles) if ((p.x - x) ** 2 + (p.z - z) ** 2 < 144) return false; // never two poles within 12 m (also a cross-road meeting)
    return true;
  };
  let run = 0;
  env.roads.forEach((rd, ri) => {
    if (!POLE_KINDS.includes(rd.kind) || rd.pts.length < 2) return;
    const baseSide = hash01(ri, 5) < 0.5 ? -1 : 1;
    let prev = null; // index of the previous pole in this run
    let carry = 8 + hash01(ri, 9) * 20;
    for (let i = 0; i + 1 < rd.pts.length; i++) {
      const [ax, az] = rd.pts[i], [bx, bz] = rd.pts[i + 1], len = Math.hypot(bx - ax, bz - az); if (len < 1) continue;
      const ux = (bx - ax) / len, uz = (bz - az) / len;
      let t = carry;
      while (t < len) {
        const want = SPACING_MIN + hash01(ri * 31 + i, t) * (SPACING_MAX - SPACING_MIN);
        let placed = null;
        search: for (const slide of [0, 2, -2, 4, -4]) for (const side of [baseSide, -baseSide]) {
          const tt = t + slide; if (tt < 0 || tt > len) continue;
          for (let off = rd.width / 2 + 0.5; off <= rd.width / 2 + 3.2; off += 0.1) {
            const x = ax + ux * tt - uz * off * side, z = az + uz * tt + ux * off * side;
            const c = env.roadClear(x, z);
            if (c < EDGE_MIN) continue;      // not clear of the drawn edge yet: step outward
            if (c > EDGE_MAX) break;         // stepped past the verge band: this side/slide fails
            if (okAt(x, z)) { placed = { x, z, tt, side, ux, uz }; break search; }
            break;
          }
        }
        if (placed) {
          const yaw = Math.atan2(placed.ux, placed.uz); // line direction; the cross-arm is perpendicular
          const idx = poles.length;
          poles.push({ x: placed.x, z: placed.z, yaw, run: run, road: rd.id, side: placed.side, h: POLE_H * (0.97 + hash01(idx, 2) * 0.06), lean: (hash01(idx, 4) - 0.5) * 0.02, tint: hash01(idx, 6) });
          if (prev !== null) {
            const q = poles[prev], d = Math.hypot(q.x - placed.x, q.z - placed.z);
            if (d <= MAX_SPAN && q.run === run) spans.push([prev, idx]); else run++, poles[idx].run = run;
          }
          prev = idx; t = placed.tt + want;
        } else { if (prev !== null) { run++; prev = null; } t += 6; } // gap: break the wire run, try again 6 m on
      }
      carry = t - len;
    }
    run++;
  });
  // service drops: from a pole's low arm to the nearest eave of a house 5..14 m away, about 1 house in 3 near a pole, at most 24
  const used = new Set();
  const cand = [];
  env.houses.forEach((h, hi) => {
    let best = null;
    poles.forEach((p, pi) => { const d = Math.hypot(p.x - h.x, p.z - h.z); if (d < 5 + Math.max(h.w, h.d) / 2 || d > 14 + Math.max(h.w, h.d) / 2) return; if (!best || d < best.d) best = { d, pi }; });
    if (best && hash01(hi, 13) < 0.35) cand.push({ hi, pi: best.pi, d: best.d });
  });
  cand.sort((a, b) => a.d - b.d);
  for (const c of cand) {
    if (drops.length >= 24 || used.has(c.pi)) continue;
    const h = env.houses[c.hi], p = poles[c.pi];
    const dx = p.x - h.x, dz = p.z - h.z, co = Math.cos(h.ry), s = Math.sin(h.ry), lx = dx * co - dz * s, lz = dx * s + dz * co;
    const ex = Math.max(-h.w / 2, Math.min(h.w / 2, lx)), ez = Math.max(-h.d / 2, Math.min(h.d / 2, lz)); // nearest footprint point (local)
    const wx = h.x + ex * co + ez * s, wz = h.z - ex * s + ez * co;
    // Q5: a drop never crosses a drawn road below 5.5 m (the line runs from the low arm at ~7.4 m down to DROP_Y at the house)
    if (roadClear) {
      const a0 = [p.x, LOW_Y + 0.2, p.z], span = Math.hypot(wx - p.x, wz - p.z);
      let low = false;
      for (let i = 0; i <= 20 && !low; i++) { const u = i / 20, y = a0[1] + (DROP_Y - a0[1]) * u - span * DROP_SAG * 4 * u * (1 - u); if (y < MIN_OVER_ROAD && roadClear(p.x + (wx - p.x) * u, p.z + (wz - p.z) * u) < 0.3) low = true; }
      if (low) continue;
    }
    used.add(c.pi);
    drops.push({ pole: c.pi, x: wx, z: wz, y: DROP_Y });
  }
  return { poles, spans, drops };
}
