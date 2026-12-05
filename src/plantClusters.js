/**
 * Rule-based plant clusters beside buildings (art director's order, 5 Dec: "plants always just next to the building, away from roads,
 * and more flowers"). Pure maths, NO imports, so tools/plant-placement-check.mjs runs this very code in node.
 *
 * Nothing here is a hard-coded coordinate. Every cluster is derived at runtime from the building footprints (house plan rows, map solids
 * that are real buildings) and the compound-wall lines, so when the map is rearranged the plants move with their buildings:
 *   - sites walk the wall perimeter, 0.45-1.3 m off the wall (rule: 0.3-1.5 m), along the sides and corners;
 *   - the front door strip of a house (and the middle of every long civic face, where a door usually is) is never planted;
 *   - every plant passes env's `ok(x, z, ROAD_MIN)`: 2.5 m beyond the drawn road/lane edge, outside every building, wall ring, water and keep-out;
 *   - every plant keeps 0.8 m from the slim props listed in env.avoid and 0.3 m from the other plants.
 * Cluster kinds (weights below): flower bed, planter (pot + flowers, optional tulsi pot), shrub row, banana clump, creeper bed.
 */
export const ROAD_MIN = 2.5; // m beyond the drawn road / lane edge: nothing the village plants stands closer
export const WALL_MIN = 0.45, WALL_MAX = 1.3; // m off a wall face (the order allows 0.3-1.5; 0.45 keeps clear of the ok() building margin)

// kind -> [[key, scale lo, scale hi, count lo, count hi, spread], ...]
const FLOWERS = [['zinnia_a', 0.55, 0.95], ['zinnia_b', 0.55, 0.95], ['zinnia_d', 0.5, 0.9], ['gazania', 0.8, 1.3]];
const POTS = ['pot_urn', 'pot_pothos', 'pot_one', 'pot_plain', 'pot_med'];
const KINDS = [
  { id: 'bed', w: 3.2 }, { id: 'planter', w: 2.6 }, { id: 'shrub', w: 2.2 }, { id: 'banana', w: 0.9 }, { id: 'creeper', w: 1.4 },
];

const hash01 = (a, b = 0) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
/** Distance (m) from (x, z) to the edge of ring `rg` (0 inside). */
export function ringDist(rg, x, z) {
  let best = 1e9;
  for (let i = 0; i < rg.length; i++) { const [ax, az] = rg[i], [bx, bz] = rg[(i + 1) % rg.length], dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L2)); best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t)); }
  return best;
}
const polyArea = (rg) => { let a = 0; for (let i = 0; i < rg.length; i++) { const p = rg[i], q = rg[(i + 1) % rg.length]; a += p[0] * q[1] - q[0] * p[1]; } return Math.abs(a) / 2; };

/** Buildings: every house plan row as an oriented rectangle + every map solid that is a real building (>= 2.2 m tall, >= 15 m2, not a sign, flag or cart). */
export function buildingFootprints(env, inRing) {
  const out = [];
  env.houses.forEach((h, i) => {
    const c = Math.cos(h.ry), s = Math.sin(h.ry), at = (lx, lz) => [h.x + lx * c + lz * s, h.z - lx * s + lz * c];
    const hw = h.w / 2, hd = h.d / 2;
    out.push({ kind: 'house', id: 'h' + i, ring: [at(-hw, -hd), at(hw, -hd), at(hw, hd), at(-hw, hd)], h, i, civic: false });
  });
  const inHouse = (x, z) => env.houses.some((h) => { const dx = x - h.x, dz = z - h.z; if (dx * dx + dz * dz > 100) return false; const c = Math.cos(h.ry), s = Math.sin(h.ry); return Math.abs(dx * c - dz * s) < h.w / 2 + 0.5 && Math.abs(dx * s + dz * c) < h.d / 2 + 0.5; });
  for (const b of env.builds) {
    const o = b.o; if (!(o.h >= 2.2) || /Signboard|flag|Flag|cart|Cart|stone|pedestal|shelter|Bus stop/i.test(o.label)) continue;
    const ar = polyArea(b.rg); if (ar < 15) continue;
    if (inHouse(o.cx, o.cz)) continue;
    out.push({ kind: 'civic', id: o.id, ring: b.rg, civic: ar >= 60, label: o.label.split('|')[1]?.trim() || o.label, area: ar });
  }
  return out;
}

/** Perimeter samples of one ring: [{ x, z, nx, nz, ux, uz, len, door }] (n = outward normal, u = along the wall). */
function perimeter(b, inRing, step = 1.0) {
  const rg = b.ring, out = [];
  for (let i = 0; i < rg.length; i++) {
    const [ax, az] = rg[i], [bx, bz] = rg[(i + 1) % rg.length], len = Math.hypot(bx - ax, bz - az); if (len < 1.2) continue;
    const ux = (bx - ax) / len, uz = (bz - az) / len;
    let nx = uz, nz = -ux;
    const mx = ax + ux * len / 2, mz = az + uz * len / 2;
    if (inRing(rg, mx + nx * 0.4, mz + nz * 0.4)) { nx = -nx; nz = -nz; }
    const n = Math.max(1, Math.floor(len / step));
    for (let k = 0; k < n; k++) {
      const t = (k + 0.5) / n * len;
      // door rule: a house front (house rows face +z in their own frame) is never planted within 2.2 m of its middle third; civic faces over 6 m never within 1.8 m of the middle
      let door = false;
      if (b.kind === 'house') { const h = b.h, c = Math.cos(h.ry), s = Math.sin(h.ry), fx = s, fz = c; if (nx * fx + nz * fz > 0.7 && Math.abs(t - len / 2) < Math.max(2.2, len / 3)) door = true; }
      else if (len > 6 && Math.abs(t - len / 2) < 1.8) door = true;
      out.push({ x: ax + ux * t, z: az + uz * t, nx, nz, ux, uz, len, door, corner: t < 1.2 || len - t < 1.2 });
    }
  }
  return out;
}

/**
 * Plans every building cluster. `ctx` = { env, ok, byKey, stats, inRing, rngFor }. Appends to byKey (key -> [{x,z,yaw,scale,dy?,sp?,cl}]) and
 * stats.clusters ([{ x, z, kind, b, n }]), stats.buildings (count), stats.tulsiSites.
 */
export function planBuildingPlants({ env, ok, byKey, stats, inRing, rngFor }) {
  const blds = buildingFootprints(env, inRing);
  const avoid = env.avoid || [];
  const grid = new Map(); const gk = (x, z) => Math.floor(x / 2) + ',' + Math.floor(z / 2);
  const near = (x, z, r) => { const gx = Math.floor(x / 2), gz = Math.floor(z / 2); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const l = grid.get((gx + a) + ',' + (gz + b)); if (l) for (const p of l) if ((p[0] - x) ** 2 + (p[1] - z) ** 2 < r * r) return true; } return false; };
  const nearAvoid = (x, z) => { for (const p of avoid) if ((p.x - x) ** 2 + (p.z - z) ** 2 < 0.64) return true; return false; };
  const remember = (x, z) => { const k = gk(x, z); (grid.get(k) || grid.set(k, []).get(k)).push([x, z]); };
  const cl = []; stats.clusters = cl; stats.buildings = blds.length; stats.bigCivicCount = blds.filter((q) => q.civic).length; stats.clusterBuildings = new Set();
  stats.species = stats.species || {}; stats.tulsiSites = stats.tulsiSites || [];
  let clusterId = 0;
  const bRings = env.builds.filter((q) => q.o.h >= 2.2 && !/Signboard|flag|Flag|cart|Cart|stone|pedestal|shelter|Bus stop/i.test(q.o.label));
  const wallSegs = []; for (const wl of (env.walls || [])) for (const line of wl.lines) for (let i = 0; i + 1 < line.length; i++) wallSegs.push([line[i][0] + 600, line[i][1], line[i + 1][0] + 600, line[i + 1][1]]);
  const clearOfAll = (x, z) => { // >= 0.3 m from EVERY building (house rectangle or map ring) and every yard-wall line, whichever building the cluster belongs to
    for (const h of env.houses) { const dx = x - h.x, dz = z - h.z; if (dx * dx + dz * dz > 400) continue; const c = Math.cos(h.ry), s = Math.sin(h.ry), lx = dx * c - dz * s, lz = dx * s + dz * c; if (Math.hypot(Math.max(0, Math.abs(lx) - h.w / 2), Math.max(0, Math.abs(lz) - h.d / 2)) < 0.3) return false; }
    for (const g of bRings) { const bb = g.bb; if (x < bb[0] - 0.4 || x > bb[2] + 0.4 || z < bb[1] - 0.4 || z > bb[3] + 0.4) continue; if (inRing(g.rg, x, z) || ringDist(g.rg, x, z) < 0.3) return false; }
    for (const [ax, az, bx, bz] of wallSegs) { if (x < Math.min(ax, bx) - 0.4 || x > Math.max(ax, bx) + 0.4 || z < Math.min(az, bz) - 0.4 || z > Math.max(az, bz) + 0.4) continue; const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L2)); if (Math.hypot(x - ax - dx * t, z - az - dz * t) < 0.3) return false; }
    return true;
  };
  const same = new Map(); // grid of placed [x, z, key, scale, yaw] to refuse identical neighbours
  let curRing = null; // the building ring of the cluster being planned: every plant stays 0.3-1.5 m off its wall
  const put = (key, x, z, r, lo, hi, extra = {}) => {
    if (curRing) { const d = ringDist(curRing, x, z); if (d < 0.3 || d > 1.5) return false; }
    if (!ok(x, z, ROAD_MIN) || near(x, z, 0.3) || nearAvoid(x, z) || !clearOfAll(x, z)) return false;
    remember(x, z);
    let yaw = r() * 6.2832, scale = lo + r() * (hi - lo);
    const gx = Math.floor(x), gz = Math.floor(z);
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const q of same.get((gx + a) + ',' + (gz + b)) || []) if (q[2] === key && (q[0] - x) ** 2 + (q[1] - z) ** 2 < 0.36 && Math.abs(q[3] - scale) < 0.04 && Math.abs(q[4] - yaw) < 0.2) { scale += 0.06; yaw += 0.5; }
    (same.get(gx + ',' + gz) || same.set(gx + ',' + gz, []).get(gx + ',' + gz)).push([x, z, key, scale, yaw]);
    (byKey[key] || (byKey[key] = [])).push({ x, z, yaw, scale, cl: clusterId, ...extra });
    stats.species[key] = (stats.species[key] || 0) + 1;
    return true;
  };
  const pickKind = (r, civic) => { const ks = KINDS.map((k) => ({ ...k, w: k.w * (civic && k.id === 'banana' ? 2 : 1) })); let t = 0; for (const k of ks) t += k.w; let u = r() * t; for (const k of ks) { u -= k.w; if (u <= 0) return k.id; } return 'bed'; };

  blds.forEach((b, bi) => {
    const r = rngFor(12, bi, b.kind === 'house' ? b.i : b.area);
    curRing = b.ring;
    const per = perimeter(b, inRing).filter((s) => !s.door);
    if (!per.length) return;
    // houses: 0.9 attempts on average (the lane-side faces fail the 2.5 m road rule, the sides and back keep the cluster); big civic buildings: 1 per ~14 m of wall, 2..6
    let want = b.kind === 'house' ? (hash01(bi, 5) < 0.9 ? 1 + (hash01(bi, 6) < 0.3 ? 1 : 0) : 0) : (b.civic ? Math.min(6, 2 + Math.floor(b.area / 120)) : (hash01(bi, 7) < 0.75 ? 1 : 0));
    const anchors = [];
    const order = per.map((s, k) => [r(), k]).sort((p, q) => p[0] - q[0]).map((p) => per[p[1]]);
    for (const s of order) {
      if (anchors.length >= want * 4) break;
      anchors.push(s);
    }
    let done = 0;
    const used = [];
    for (const s of anchors) {
      if (done >= want) break;
      if (used.some((u) => (u.x - s.x) ** 2 + (u.z - s.z) ** 2 < 9)) continue;
      const kind = pickKind(r, b.civic);
      const off = WALL_MIN + r() * (WALL_MAX - WALL_MIN - 0.25);
      const at = (along, o) => [s.x + s.ux * along + s.nx * o, s.z + s.uz * along + s.nz * o];
      clusterId++;
      let n = 0;
      if (kind === 'bed') { // a flower bed: 4-8 flowers of two species along the wall, two rows deep
        const A = FLOWERS[Math.floor(r() * FLOWERS.length)], B = FLOWERS[Math.floor(r() * FLOWERS.length)], cnt = 4 + Math.floor(r() * 5);
        for (let k = 0; k < cnt; k++) { const F = r() < 0.65 ? A : B, [x, z] = at((k - cnt / 2) * 0.42 + (r() - 0.5) * 0.15, off + (k % 2) * 0.28 + r() * 0.1); if (put(F[0], x, z, r, F[1], F[2], { sp: 'bed' })) n++; }
      } else if (kind === 'planter') { // a pot by the wall, flowers round it, sometimes a tulsi pot on a low brick base
        const tul = r() < 0.22, key = tul ? 'pot_pothos' : POTS[Math.floor(r() * POTS.length)];
        const [px, pz] = at(0, off + 0.1);
        if (put(key, px, pz, r, 0.8, 1.15, tul ? { dy: 0.34, sp: 'tulsi' } : { sp: 'pot' })) { n++; if (tul) stats.tulsiSites.push({ x: px, z: pz, yaw: r() * 6.2832, scale: 0.9 }); }
        const F = FLOWERS[Math.floor(r() * FLOWERS.length)], F2 = FLOWERS[Math.floor(r() * FLOWERS.length)], cnt = 2 + Math.floor(r() * 3);
        for (let k = 0; k < cnt; k++) { const G = k % 2 ? F2 : F, [x, z] = at((r() < 0.5 ? -1 : 1) * (0.55 + r() * 0.5), off + r() * 0.35); if (put(G[0], x, z, r, G[1], G[2], { sp: 'bed' })) n++; }
        if (r() < 0.5) { const [x, z] = at((r() < 0.5 ? -1 : 1) * 1.4, off + 0.2); if (put('pot_one', x, z, r, 0.75, 1.0, { sp: 'pot' })) n++; }
      } else if (kind === 'shrub') { // a shrub row along the wall, gazania in front of it
        const cnt = 3 + Math.floor(r() * 3);
        for (let k = 0; k < cnt; k++) { const [x, z] = at((k - cnt / 2) * 1.0 + (r() - 0.5) * 0.25, off + 0.15 + r() * 0.2); if (put('shrub', x, z, r, 0.9, 1.5, { sp: 'shrub' })) n++; }
        for (let k = 0; k < 3; k++) { const [x, z] = at((r() - 0.5) * cnt, off + 0.75 + r() * 0.2); if (put('gazania', x, z, r, 0.9, 1.35, { sp: 'bed' })) n++; }
      } else if (kind === 'banana') { // a banana clump at the yard corner, 1.0-1.3 m off the wall
        const cnt = 2 + Math.floor(r() * 2), o = 1.0 + r() * 0.3;
        for (let k = 0; k < cnt; k++) { const [x, z] = at(k * 1.25 - 0.6 + (r() - 0.5) * 0.3, o + (k % 2) * 0.35); if (put('banana', x, z, r, 0.45, 0.8, { sp: 'banana' })) n++; }
        { const [x, z] = at(0.2, o - 0.25); if (put('zinnia_d', x, z, r, 0.5, 0.8, { sp: 'bed' })) n++; }
      } else { // a creeper and tomato bed against the wall (snail vine climbs, tomato low) with a few flowers
        const cnt = 2 + Math.floor(r() * 3);
        for (let k = 0; k < cnt; k++) { const [x, z] = at((k - cnt / 2) * 0.7, off - 0.05 + r() * 0.15); if (put(r() < 0.6 ? 'snail_vine' : 'tomato', x, z, r, 0.6, 1.1, { sp: 'creeper' })) n++; }
        for (let k = 0; k < 2; k++) { const F = FLOWERS[Math.floor(r() * 3)], [x, z] = at((r() - 0.5) * 1.6, off + 0.55); if (put(F[0], x, z, r, F[1], F[2], { sp: 'bed' })) n++; }
      }
      if (n >= 2 || (n >= 1 && kind !== 'bed')) { done++; used.push(s); cl.push({ x: s.x + s.nx * off, z: s.z + s.nz * off, kind, b: bi, n, id: clusterId, big: !!b.civic }); stats.clusterBuildings.add(bi); }
    }
  });

  curRing = null;
  // compound / yard walls: a flower or shrub run along the wall base on either face, about one run per 8 m, never in a gate gap
  (env.walls || []).forEach((wl, wi) => {
    const r = rngFor(13, wi);
    for (const line of wl.lines) for (let i = 0; i + 1 < line.length; i++) {
      const ax = line[i][0] + 600, az = line[i][1], bx = line[i + 1][0] + 600, bz = line[i + 1][1], len = Math.hypot(bx - ax, bz - az); if (len < 2) continue;
      const ux = (bx - ax) / len, uz = (bz - az) / len;
      for (let t = 1 + r() * 2; t < len - 0.8; t += 6 + r() * 4) {
        const side = r() < 0.5 ? -1 : 1, off = 0.5 + r() * 0.5, kind = r() < 0.5 ? 'bed' : 'shrub';
        clusterId++; let n = 0;
        const cnt = kind === 'bed' ? 4 + Math.floor(r() * 3) : 3;
        const F = FLOWERS[Math.floor(r() * FLOWERS.length)];
        for (let k = 0; k < cnt; k++) { const al = t + (k - cnt / 2) * (kind === 'bed' ? 0.4 : 0.95); const x = ax + ux * al - uz * off * side, z = az + uz * al + ux * off * side; if (kind === 'bed' ? put(F[0], x, z, r, F[1], F[2], { sp: 'bed' }) : put('shrub', x, z, r, 0.9, 1.4, { sp: 'shrub' })) n++; }
        if (n >= 2) cl.push({ x: ax + ux * t - uz * off * side, z: az + uz * t + ux * off * side, kind: 'wall-' + kind, b: -1, wall: wi, n, id: clusterId });
      }
    }
  });
  return { clusters: cl };
}
