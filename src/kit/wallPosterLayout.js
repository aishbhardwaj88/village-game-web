// Wall poster layout (pure JS, no three.js). Decides WHERE each cut-out poster/mural goes on the building walls.
// layoutWallPosters(boxes, cells, ctx) -> { placements, stats }. Deterministic (seeded mulberry32).
// Wall model copied from src/kit/wallMurals.js: back / left / right walls of the footprint, never the front.

import { CIVIC_THEMES, themeForName } from './civicPosterBoxes.js';

const APRON_M = { highway: 0.58, road: 0.42, lane: 0.31, back: 0.19, track: 0.46, path: 0.17 };
const AMP = { highway: 0.2, road: 0.32, lane: 0.3, back: 0.2, track: 0.45, path: 0.2 }; // = ROAD_KINDS[k].amp
const ROAD_FACE_DIST = 7, WALL_END_CLEAR = 0.15, MIN_USABLE = 0.9, OFFSET = 0.02;
const CELL = 32;

function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// grid index over road segments (cached per roads object) so roadDepth stays cheap
const _gridCache = new WeakMap();
function segGrid(roads) {
  let g = _gridCache.get(roads);
  if (g) return g;
  g = new Map();
  for (const s of roads.segs) {
    const e = s.half + Math.max((AMP[s.kind] ?? 0.3) * 1.4, APRON_M[s.kind] ?? 0.31) + 0.5;
    const x0 = Math.floor((Math.min(s.a[0], s.b[0]) - e) / CELL), x1 = Math.floor((Math.max(s.a[0], s.b[0]) + e) / CELL);
    const z0 = Math.floor((Math.min(s.a[1], s.b[1]) - e) / CELL), z1 = Math.floor((Math.max(s.a[1], s.b[1]) + e) / CELL);
    for (let i = x0; i <= x1; i++) for (let j = z0; j <= z1; j++) {
      const k = i * 100003 + j; let l = g.get(k); if (!l) g.set(k, (l = [])); l.push(s);
    }
  }
  _gridCache.set(roads, g);
  return g;
}
// > 0 means "on the road or its dusty apron" (same model as wallMurals.js roadDepth)
function roadDepth(roads, x, z) {
  if (!roads || !roads.segs) return -9;
  const l = segGrid(roads).get(Math.floor(x / CELL) * 100003 + Math.floor(z / CELL));
  if (!l) return -9;
  let worst = -9;
  for (const s of l) {
    const e = s.half + Math.max((AMP[s.kind] ?? 0.3) * 1.4, APRON_M[s.kind] ?? 0.31);
    const dx = s.b[0] - s.a[0], dz = s.b[1] - s.a[1], L2 = dx * dx + dz * dz || 1;
    const t = Math.max(0, Math.min(1, ((x - s.a[0]) * dx + (z - s.a[1]) * dz) / L2));
    worst = Math.max(worst, e - Math.hypot(x - (s.a[0] + dx * t), z - (s.a[1] + dz * t)));
  }
  return worst;
}

function mainRoadNear(roads, x, z, r) {
  if (!roads || !roads.segs) return false;
  for (const s of roads.segs) {
    if (s.kind !== 'highway' && s.kind !== 'road') continue;
    if (x < Math.min(s.a[0], s.b[0]) - r - s.half || x > Math.max(s.a[0], s.b[0]) + r + s.half || z < Math.min(s.a[1], s.b[1]) - r - s.half || z > Math.max(s.a[1], s.b[1]) + r + s.half) continue;
    const dx = s.b[0] - s.a[0], dz = s.b[1] - s.a[1], L2 = dx * dx + dz * dz || 1;
    const t = Math.max(0, Math.min(1, ((x - s.a[0]) * dx + (z - s.a[1]) * dz) / L2));
    if (Math.hypot(x - s.a[0] - dx * t, z - s.a[1] - dz * t) - s.half <= r) return true;
  }
  return false;
}
const lc = (s) => String(s || '').toLowerCase();
const SLOGANS = new Set(['cvPlantTree', 'cvLiteracy', 'cvEqualBanner', 'cvKeepGate', 'cvNoDump']); // the five she could not find: 8 copies each, pinned near spawn, main road, school, panchayat
const ANIMAL_IDS = new Set(['sMissingCow', 'ppMissGoat', 'ppMissDog', 'ppMissCalf', 'sHelpDairy']);
const SHOP_ADS = {
  muFreshMilk: /dairy|milk|lassi|dudh/, muCyclePuncture: /puncture|cycle/,
  muTeaSnacks: /tea|snack|chai/, muHairCutting: /barber|hair|salon|\bnai\b/,
};
const HOUSE_ONLY = new Set(['muNamePlate', 'muHouseNumber', 'sToLet']);

export function layoutWallPosters(boxes, cells, ctx = {}) {
  const rng = mulberry32(0x5eed1a);
  const R = (a, b) => a + (b - a) * rng();
  const roads = ctx.roads || null;
  const stats = { boxes: boxes.length };

  // ---- places by role ----
  const grp = { civic: [], school: [], bazaar: [], animal: [], pan: [], sch: [] };
  for (const p of ctx.places || []) {
    const n = lc(p.name);
    if (/panchayat|school|anganwadi|library/.test(n)) grp.civic.push(p);
    if (/primary school/.test(n)) grp.school.push(p);
    if (/panchayat/.test(n)) grp.pan.push(p);
    if (/school|anganwadi/.test(n)) grp.sch.push(p);
    if (/bazaar|bus adda|mela ground|chaupal/.test(n)) grp.bazaar.push(p);
    if (/dudh dairy|gaushala|cattle/.test(n)) grp.animal.push(p);
  }
  const minD = (list, x, z) => list.reduce((m, p) => Math.min(m, Math.hypot(p.x - x, p.z - z)), 1e9);
  const near = (list, x, z, r) => list.some((p) => (p.x - x) ** 2 + (p.z - z) ** 2 <= r * r);

  // ---- spatial grid of boxes for the "nothing standing in front" test ----
  const bgrid = new Map();
  boxes.forEach((b, i) => {
    const r = Math.hypot(b.w, b.d) / 2 + 0.2;
    for (let gx = Math.floor((b.x - r) / CELL); gx <= Math.floor((b.x + r) / CELL); gx++)
      for (let gz = Math.floor((b.z - r) / CELL); gz <= Math.floor((b.z + r) / CELL); gz++) {
        const k = gx * 100003 + gz; let l = bgrid.get(k); if (!l) bgrid.set(k, (l = [])); l.push(i);
      }
  });
  const blockedAt = (self, px, pz) => {
    const l = bgrid.get(Math.floor(px / CELL) * 100003 + Math.floor(pz / CELL));
    if (!l) return false;
    for (const i of l) {
      const o = boxes[i]; if (o === self) continue;
      const oc = Math.cos(o.ry), os = Math.sin(o.ry), dx = px - o.x, dz = pz - o.z;
      if (Math.abs(dx * oc - dz * os) <= o.w / 2 + 0.05 && Math.abs(dx * os + dz * oc) <= o.d / 2 + 0.05) return true;
    }
    return false;
  };

  // ---- walls with free intervals ----
  const walls = [], looseWalls = [];
  const boxIdx = new Map(boxes.map((b, i) => [b, i]));
  for (const b of boxes) {
    const { x, z, ry, w, d } = b;
    if (!(w > 0) || !(d > 0)) continue;
    const c = Math.cos(ry), s = Math.sin(ry);
    const wallEnd = b.zFront ?? d / 2;
    const defs = [
      { key: 'back', lx: 0, lz: -d / 2, nlx: 0, nlz: -1, tlx: 1, tlz: 0, len: w },
      { key: 'left', lx: -w / 2, lz: (-d / 2 + wallEnd) / 2, nlx: -1, nlz: 0, tlx: 0, tlz: 1, len: wallEnd + d / 2 },
      { key: 'right', lx: w / 2, lz: (-d / 2 + wallEnd) / 2, nlx: 1, nlz: 0, tlx: 0, tlz: 1, len: wallEnd + d / 2 },
    ];
    for (const wl of defs) {
      if (wl.len - 2 * WALL_END_CLEAR < MIN_USABLE) continue;
      const ox = x + wl.lx * c + wl.lz * s, oz = z - wl.lx * s + wl.lz * c;
      const tx = wl.tlx * c + wl.tlz * s, tz = -wl.tlx * s + wl.tlz * c;
      const nx = wl.nlx * c + wl.nlz * s, nz = -wl.nlx * s + wl.nlz * c;
      const half = wl.len / 2 - WALL_END_CLEAR;
      // sample the wall every 0.2 m; a sample is free when nothing stands 0.35/0.8/1.1 m out and it is not road/apron
      const step = 0.2, n = Math.floor((2 * half) / step), free = [];
      for (let k = 0; k <= n; k++) {
        const t = -half + k * step, px = ox + tx * t, pz = oz + tz * t;
        let ok = roadDepth(roads, px + nx * OFFSET, pz + nz * OFFSET) <= 0 && roadDepth(roads, px + nx * 0.35, pz + nz * 0.35) <= 0;
        if (ok) for (const k2 of [0.35, 0.8]) if (blockedAt(b, px + nx * k2, pz + nz * k2)) { ok = false; break; }
        free.push(ok);
      }
      const scan = (freeArr) => {
        const out2 = [];
        for (let k = 0; k <= n; k++) {
          if (!freeArr[k]) continue;
          let e = k; while (e + 1 <= n && freeArr[e + 1]) e++;
          const t0 = -half + k * step, t1 = -half + e * step;
          if (t1 - t0 >= MIN_USABLE) out2.push({ t0, t1 });
          k = e;
        }
        return out2;
      };
      const ivs = scan(free);
      if (ctx.debugWalls) (ctx.debugWalls[boxIdx.get(b)] ||= []).push({ key: wl.key, len: +wl.len.toFixed(2), free: free.filter(Boolean).length + '/' + free.length, ivs: ivs.map((v) => +(v.t1 - v.t0).toFixed(2)) });
      const mkWall = (ivsX) => {
        const mx = ox + nx * 2.5, mz = oz + nz * 2.5;
        const roadFacing = roads && roads.clearance ? roads.clearance(mx, mz) <= ROAD_FACE_DIST : false;
        const usable = ivsX.reduce((a, v) => a + (v.t1 - v.t0), 0);
        const maxIv = Math.max(...ivsX.map((v) => v.t1 - v.t0));
        return {
          b, bi: boxIdx.get(b), theme: b.theme || themeForName(b.name), occ: [], key: wl.key, ox, oz, tx, tz, nx, nz, ivs: ivsX, roadFacing, usable, maxIv, y: b.y || 0,
          isShop: b.kind === 'shop', shopName: lc(b.name), ids: new Set(), hasPainted: false,
          civic: near(grp.civic, ox, oz, 60), school40: roadFacing && near(grp.school, ox, oz, 40),
          bazaar: near(grp.bazaar, ox, oz, 90), animal: near(grp.animal, ox, oz, 60),
          sun: Math.max(0, nx * 0.7071 - nz * 0.7071), reserved: [], mainRoad: roadFacing && mainRoadNear(roads, ox, oz, 12),
          schoolD: minD(grp.sch, ox, oz), panD: minD(grp.pan, ox, oz), nearSchool: roadFacing && minD(grp.sch, ox, oz) <= 120,
        };
      };
      if (!ivs.length) { // 5 Dec: back-to-back rows leave 0.6 to 0.8 m gaps; keep a "loose" wall (only the 0.35 m test) for the narrow-notice fallback
        const freeL = free.map((_, k) => { const t = -half + k * step, px = ox + tx * t, pz = oz + tz * t; return roadDepth(roads, px + nx * OFFSET, pz + nz * OFFSET) <= 0 && roadDepth(roads, px + nx * 0.35, pz + nz * 0.35) <= 0 && !blockedAt(b, px + nx * 0.3, pz + nz * 0.3); });
        const ivL = scan(freeL);
        if (ivL.length) looseWalls.push(mkWall(ivL));
        continue;
      }
      walls.push(mkWall(ivs));
    }
  }
  stats.walls = walls.length; stats.usableM = Math.round(walls.reduce((t, w) => t + w.usable, 0));
  stats.roadFacingWalls = walls.filter((w) => w.roadFacing).length;

  // ---- 4 Dec (POSTERS-ORDER): painted designs first (big, reserved spans), then thief wanted, then pasted paper ----
  const WALL_H = ctx.wallHeight ?? 3.1, TOP_CLEAR = 0.1;
  const SPAWN = ctx.spawn || [608.0, -121.5];
  const D2 = (x, z, p) => Math.hypot(x - p[0], z - p[1]);
  const ids = Object.keys(cells || {}).sort();
  const info = {};
  for (const id of ids) {
    const c = cells[id], painted = c.treatment === 'painted';
    const neon = !!c.neon || /^sNeon|^nv/.test(id);
    const film = /movie|film/.test(lc(c.kind)) || /^sFilm|^ppFilm/.test(id);
    const wt = /^wt[A-Z]/.test(id);
    let quota;
    if (wt) quota = 0; // placed by the thief pass: 25 in total
    else if (painted) quota = SLOGANS.has(id) ? 12 : Math.round(R(8, 12)); // 4 Dec (her "more posters" order): about 1500-2000 in all, every design still >= 3 times
    else quota = id === 'sWantedThief' ? 14 : Math.round(R(24, 34)); // 9 Dec: was 30-42; frees room under the 52 per-design cap so the visible-cluster pass below can give every building 2 // 5 Dec: was 38-52; the coverage pass spreads the rest evenly (per-design cap 52 stays)
    info[id] = { c, painted, neon, film, wt, quota };
  }
  const count = {}; ids.forEach((id) => (count[id] = 0));
  const out = []; // placements, built directly
  const pushP = (id, wl, left, right, bottom, w, h, roll, layer) => {
    const t = (left + right) / 2, f = info[id];
    out.push({
      id, cx: wl.ox + wl.tx * t + wl.nx * OFFSET, cz: wl.oz + wl.tz * t + wl.nz * OFFSET,
      bottomY: wl.y + bottom, nx: wl.nx, nz: wl.nz, w, h, rollRad: roll,
      bright: R(0.9, 1.08), warm: rng(), fade: Math.min(1, R(0.05, 0.3) + wl.sun * R(0.3, 0.6)), rain: !f.painted && rng() < 0.25,
      layer, treatment: f.c.treatment, roadFacing: wl.roadFacing, bi: wl.bi,
    });
    count[id]++; wl.ids.add(id); wl.occ.push([left, right]);
  };

  // ---- A. painted ----
  const minScale = (c) => (c.cls === 'paintedPortrait' || c.cls === 'mural') ? Math.min(1, Math.max(1.1 / c.w, 1.7 / c.h)) : c.cls === 'paintedBanner' ? Math.min(1, Math.max(2.0 / c.w, 0.8 / c.h)) : 0.85;
  const paintedFits = (id, wl) => { // best interval + scale for this design on this wall, or null
    const c = info[id].c, top = (wl.b.h ?? WALL_H) - TOP_CLEAR, smin = minScale(c);
    let best = null;
    for (const iv of wl.ivs) {
      const L = iv.t1 - iv.t0, s = Math.min(1, (top - 0.8) / c.h, (L - 0.3) / c.w);
      if (s >= smin - 1e-6 && (!best || L > best.L)) best = { iv, L, s };
    }
    return best;
  };
  const special = (id, wl) => {
    if (id === 'cvSchoolAhead') return wl.nearSchool;
    if (SHOP_ADS[id]) return wl.isShop;
    if (id === 'muShopSale') return wl.isShop;
    if (HOUSE_ONLY.has(id) || id === 'sBewareDog') return !wl.isShop;
    return true;
  };
  const REGIONS = {
    spawn: (wl, k) => D2(wl.ox, wl.oz, SPAWN) <= 75 * k,
    main: (wl) => wl.mainRoad,
    school: (wl, k) => wl.nearSchool && D2(wl.ox, wl.oz, wl.schoolPt || SPAWN) < 1e9 && wl.schoolD <= 70 * k,
    panchayat: (wl, k) => wl.panD <= 70 * k,
    road: () => true,
  };
  const SEQ = ['spawn', 'spawn', 'main', 'main', 'school', 'panchayat', 'road', 'road'];
  const paintedOrder = ids.filter((id) => info[id].painted).sort((p, q) => (SLOGANS.has(q) ? 1 : 0) - (SLOGANS.has(p) ? 1 : 0) || (special(q, { isShop: true, nearSchool: true }) ? 0 : 1) - (special(p, { isShop: true, nearSchool: true }) ? 0 : 1));
  const placedAt = {}; ids.forEach((id) => (placedAt[id] = []));
  function freeSegs(wl, pad = 0.1) { // free parts of the wall's intervals not covered by any placement so far
    const out = [];
    for (const iv of wl.ivs) {
      let segs = [[iv.t0, iv.t1]];
      for (const [r0, r1] of wl.occ) segs = segs.flatMap(([a, b]) => (r1 + pad <= a || r0 - pad >= b) ? [[a, b]] : [[a, Math.min(b, r0 - pad)], [Math.max(a, r1 + pad), b]]).filter(([a, b]) => b - a > 0.05);
      for (const [a, b] of segs) out.push({ t0: a, t1: b });
    }
    return out;
  }
  function refreshIvs(wl) { // subtract every reserved span from the wall's free intervals (idempotent)
    const nv = [];
    for (const iv of wl.ivs) {
      let segs = [[iv.t0, iv.t1]];
      for (const [r0, r1] of wl.reserved) segs = segs.flatMap(([a, b]) => (r1 <= a || r0 >= b) ? [[a, b]] : [[a, Math.min(b, r0)], [Math.max(a, r1), b]]).filter(([a, b]) => b - a > 0.05);
      for (const [a, b] of segs) if (b - a >= 0.6) nv.push({ t0: a, t1: b });
    }
    wl.ivs = nv; wl.usable = nv.reduce((t, v) => t + v.t1 - v.t0, 0); wl.maxIv = nv.length ? Math.max(...nv.map((v) => v.t1 - v.t0)) : 0;
  }
  // 5 Dec: civic buildings carry themed art first (2 to 4 per building, road-facing walls first), before the random painted pass
  const themedAt = new Map(); // box index -> designs used
  for (const bx of boxes.map((b, i) => i)) {
    const list = walls.filter((w) => w.bi === bx && w.theme && CIVIC_THEMES[w.theme]);
    if (!list.length) continue;
    const theme = CIVIC_THEMES[list[0].theme].filter((id) => info[id]);
    list.sort((a, b) => (b.roadFacing ? 1 : 0) - (a.roadFacing ? 1 : 0) || b.usable - a.usable);
    const isCivic = boxes[bx].kind === 'civic';
    const want = isCivic ? 3 + (rng() < 0.4 ? 1 : 0) : 2; // shops that only carry a theme (chemist etc.): 2
    const used = new Set(); themedAt.set(bx, used); for (const w of list) w.themed = true; // themed walls take no random posters afterwards
    let rounds = 0, tries = 0, ti = Math.floor(rng() * theme.length);
    while (used.size < want && tries++ < 60) {
      const wl = list[rounds++ % list.length];
      const id = theme[ti++ % theme.length];
      if (used.has(id) || wl.ids.has(id) || count[id] >= (info[id].painted ? 11 : 50)) continue; // keeps the per-design caps of tools/poster-visibility-check.mjs
      const c = info[id].c;
      if (info[id].painted) {
        if (wl.hasPainted && wl.maxIv < 3.4) continue; // 5 Dec: a long themed wall may carry several painted ones (spans are reserved, paintedFits needs real room)
        if (id === 'cvSchoolAhead' && !wl.roadFacing) continue;
        const ft = paintedFits(id, wl); if (!ft) continue;
        const s = ft.s, w = c.w * s, h = c.h * s, bottom = Math.max(0.8, Math.min(R(0.8, 1.2), (wl.b.h ?? WALL_H) - TOP_CLEAR - h));
        const left = wl.maxIv >= 2.4 ? (rng() < 0.5 ? ft.iv.t0 + 0.15 : ft.iv.t1 - 0.15 - w) : R(ft.iv.t0 + 0.15, Math.max(ft.iv.t0 + 0.15, ft.iv.t1 - 0.15 - w)); // long walls: pack from an end so the rest stays usable
        pushP(id, wl, left, left + w, bottom, w, h, 0, 0); wl.hasPainted = true; wl.reserved.push([left - 0.3, left + w + 0.3]); refreshIvs(wl);
      } else {
        const sc = R(0.95, 1.075), w = c.w * sc, h = c.h * sc, seg = freeSegs(wl, 0.2).filter((q) => q.t1 - q.t0 >= w + 0.3);
        if (!seg.length || 1.0 + h > (wl.b.h ?? WALL_H) - TOP_CLEAR) continue;
        const q = seg[Math.floor(rng() * seg.length)], left = R(q.t0 + 0.15, q.t1 - 0.15 - w);
        pushP(id, wl, left, left + w, R(1.0, Math.min(1.5, (wl.b.h ?? WALL_H) - TOP_CLEAR - h)), w, h, 0, 1);
      }
      used.add(id);
    }
  }
  for (const id of paintedOrder) {
    const f = info[id], c = f.c;
    for (let k = 0; k < f.quota; k++) {
      if (count[id] >= f.quota) break; // themed civic copies count toward the quota
      const region = SLOGANS.has(id) ? SEQ[k % SEQ.length] : 'road';
      let picked = null;
      for (let relax = 0; relax < 4 && !picked; relax++) { // relax: radius x1.0 / 1.6 / 2.6 / any; then spacing and road-facing
        const kk = [1, 1.6, 2.6, 9][relax], spacing = [40, 25, 12, 0][relax];
        for (const needRoad of [true, false]) {
          const pool = walls.filter((wl) => !wl.themed && !wl.hasPainted && !wl.ids.has(id) && (!needRoad || wl.roadFacing) && wl.maxIv >= c.w * minScale(c) + 0.3
            && special(id, wl) && REGIONS[region](wl, kk) && !placedAt[id].some((q) => D2(wl.ox, wl.oz, q) < spacing));
          const fit = [];
          for (const wl of pool) { const ft = paintedFits(id, wl); if (ft) fit.push({ wl, ft }); }
          if (fit.length) { picked = fit[Math.floor(rng() * fit.length)]; break; }
        }
      }
      if (!picked && SHOP_ADS[id]) { // shop ad with no matching shop kind left: any shop wall
        const fit = []; for (const wl of walls) if (wl.isShop && !wl.themed && !wl.hasPainted && !wl.ids.has(id)) { const ft = paintedFits(id, wl); if (ft) fit.push({ wl, ft }); }
        if (fit.length) picked = fit[Math.floor(rng() * fit.length)];
      }
      if (!picked) break;
      const { wl, ft } = picked, s = ft.s, w = c.w * s, h = c.h * s;
      const bottom = Math.min(R(0.8, 1.2), (wl.b.h ?? WALL_H) - TOP_CLEAR - h);
      const left = R(ft.iv.t0 + 0.15, Math.max(ft.iv.t0 + 0.15, ft.iv.t1 - 0.15 - w));
      pushP(id, wl, left, left + w, Math.max(0.8, bottom), w, h, 0, 0);
      wl.hasPainted = true; wl.reserved.push([left - 0.3, left + w + 0.3]);
      placedAt[id].push([wl.ox, wl.oz]);
    }
  }
  const painted = out.length;
  // free intervals after the reserved painted spans
  for (const wl of walls) if (wl.reserved.length) refreshIvs(wl);

  // ---- anchors for paper (cluster regions) over the remaining free intervals ----
  let anchors = [];
  function mkAnchor(wl, r0, r1, ivEnd) { return { ivEnd, wl, r0, r1, cursor: r0 + R(0, 0.15), items: [], last: null, painted: false, roadFacing: wl.roadFacing }; }
  for (const wl of walls) for (const iv of wl.ivs) {
    if (wl.themed) continue;
    const L = iv.t1 - iv.t0;
    if (L <= 6) { const fromRight = rng() < 0.4, rw0 = Math.min(L, R(3.6, 7.5)); const left = fromRight ? iv.t1 - rw0 : iv.t0; anchors.push(mkAnchor(wl, left, left + rw0, iv.t1)); continue; }
    let cur = iv.t0 + R(0, 0.4);
    while (cur < iv.t1 - 1.2) { const rw = Math.min(iv.t1 - cur, R(3.6, 7.5)); anchors.push(mkAnchor(wl, cur, cur + rw, iv.t1)); cur += R(4, 6.5); }
  }
  stats.anchorsAll = anchors.length;
  const sh = (arr) => { for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; } return arr; };
  // pool: pasted demand / 2.9 clusters, 88% on road-facing walls
  const pastedTotal = ids.reduce((t, id) => t + (info[id].painted ? 0 : info[id].quota), 0) + 25;
  const wantA = Math.ceil(pastedTotal / 2.9), roadA = sh(anchors.filter((a) => a.roadFacing)), hidA = sh(anchors.filter((a) => !a.roadFacing));
  const nHid = Math.min(hidA.length, Math.round(wantA * 0.12));
  anchors = roadA.slice(0, wantA - nHid).concat(hidA.slice(0, nHid));
  const spare = roadA.slice(wantA - nHid).concat(hidA.slice(nHid)); // used only if a design cannot reach 3 copies
  anchors.sort((a, b) => walls.indexOf(a.wl) - walls.indexOf(b.wl) || a.r0 - b.r0);
  stats.anchors = anchors.length;

  function tryAdd(a, id, force) {
    const f = info[id], c = f.c, wl = a.wl;
    if (a.items.length >= 10 || wl.ids.has(id)) return false;
    const sc = R(0.92, 1.08), w = c.w * sc, h = c.h * sc;
    let roll = 0;
    if (rng() >= 0.55) { rng(); } // 7 Dec: no tilt, a poster is always flat against the wall (draws kept so the layout stays deterministic)
    const ar = Math.abs(roll), ew = w * Math.cos(ar) + h * Math.sin(ar), eh = w * Math.sin(ar) + h * Math.cos(ar);
    const left = a.items.length ? a.last.right + R(0.03, 0.1) : a.cursor;
    let bottom;
    if (a.last) { const dlt = R(0.10, 0.25) * (rng() < 0.5 ? -1 : 1); let b = a.last.bottom + dlt; if (b < 1.0 || b > 1.6) b = a.last.bottom - dlt; bottom = Math.max(1.0, Math.min(1.6, b)); } else bottom = R(1.0, 1.6);
    if (bottom + (eh + h) / 2 > (wl.b.h ?? WALL_H) - TOP_CLEAR) bottom = Math.max(1.0, (wl.b.h ?? WALL_H) - TOP_CLEAR - (eh + h) / 2);
    if (left + ew > a.r1 + 0.05 && !(force && left + ew <= a.ivEnd + 0.05)) return false;
    const it = { id, w, h, roll, ew, left, right: left + ew, bottom, layer: a.items.length };
    a.items.push(it); a.last = it; a.cursor = it.right; wl.ids.add(id);
    return true;
  }
  const commit = () => { for (const a of anchors.concat(spare)) { for (const it of a.items) if (!it.done) { it.done = true; pushP(it.id, a.wl, it.left, it.right, it.bottom, it.w, it.h, it.roll, Math.min(3, it.layer)); } } };

  // ---- B. thief wanted: 25 across the village, by zone ----
  const wtIds = ids.filter((id) => info[id].wt);
  const ZONES = [
    ['bus adda', /bus adda|bus shelter/], ['bazaar', /bazaar/], ['shop front', null], ['chaupal', /chaupal/], ['panchayat', /panchayat/],
    ['mango orchard', /mango|orchard|baagh/], ['dairy and poultry area', /cooperative|godown|dairy|gaushala|cattle|poultry|egg/], ['school', /school|anganwadi/],
    ['post office and ration', /post office|ration/], ['tea stall', /tea stall/], ['main road', null],
  ];
  const zonePts = (re) => (ctx.places || []).filter((p) => re.test(lc(p.name))).map((p) => [p.x, p.z]);
  const wtAt = [];
  stats.wantedZones = {};
  if (wtIds.length) for (let i = 0; i < 25; i++) {
    const id = wtIds[i % wtIds.length], [zn, re] = ZONES[i % ZONES.length], pts = re ? zonePts(re) : [];
    let done = false;
    for (let relax = 0; relax < 4 && !done; relax++) {
      const rad = [50, 90, 160, 1e9][relax], sep = [30, 20, 10, 0][relax];
      let pool = anchors.filter((a) => a.r1 - a.cursor >= 1.0 && !a.wl.ids.has(id) && a.items.length <= 3 && (a.roadFacing || relax >= 2)
        && (zn === 'shop front' ? a.wl.isShop : zn === 'main road' ? a.wl.mainRoad : pts.some((p) => D2(a.wl.ox, a.wl.oz, p) <= rad))
        && !wtAt.some((q) => D2(a.wl.ox, a.wl.oz, q) < sep));
      sh(pool);
      for (const a of pool) if (tryAdd(a, id)) { wtAt.push([a.wl.ox, a.wl.oz]); stats.wantedZones[zn] = (stats.wantedZones[zn] || 0) + 1; done = true; break; }
    }
  }

  // ---- C. pasted paper: round-robin, soft preferences (film/neon near bazaar, animal notices near dairy) ----
  const pref = (id) => { const f = info[id]; if (f.neon || f.film) return (wl) => wl.bazaar; if (ANIMAL_IDS.has(id)) return (wl) => wl.animal; if (id === 'ppAnnualDay') return (wl) => wl.civic; return null; };
  const pasted = ids.filter((id) => !info[id].painted && !info[id].wt);
  const dead = new Set();
  let progress = true;
  while (progress) {
    progress = false;
    for (const id of pasted) {
      if (dead.has(id) || count[id] + pendingCount(id) >= info[id].quota) continue;
      const pf = pref(id); let done = false;
      for (let att = 0; att < 250 && !done; att++) {
        let a = anchors[Math.floor(rng() * anchors.length)];
        for (let k = 0; k < 10; k++) { if (a.items.length >= 1 && a.items.length <= 4 && a.r1 - a.cursor > 0.6) break; a = anchors[Math.floor(rng() * anchors.length)]; }
        if (pf && att < 120 && !pf(a.wl) && rng() < 0.7) continue;
        if (tryAdd(a, id)) done = true;
      }
      if (done) progress = true; else dead.add(id);
    }
  }
  function pendingCount(id) { let n = 0; for (const a of anchors) for (const it of a.items) if (it.id === id) n++; return n; }
  // safety: every design at least 3 copies, force into any free space incl. spare clusters
  for (const id of ids) {
    if (info[id].wt) continue;
    let have = count[id] + pendingCount(id);
    for (const a of sh(anchors.concat(spare).slice())) { if (have >= 3) break; if (!info[id].painted && tryAdd(a, id, true)) have++; }
  }
  commit();


  // ---- 5 Dec coverage pass: every box gets one pasted poster on any free wall interval (never the front), thin 40 m cells are topped up, then ~15% get a 2nd/3rd ----
  const wallsOf = new Map();
  for (const wl of walls) (wallsOf.get(wl.bi) || wallsOf.set(wl.bi, []).get(wl.bi)).push(wl);
  const coveredBox = new Set(out.map((p) => p.bi));
  const covPool = ids.filter((id) => !info[id].painted && !info[id].wt);
  const addCover = (wl, maxW = 9, cap = 50) => {
    if (wl.themed) return false;
    const H = wl.b.h ?? WALL_H, segs = freeSegs(wl, 0.12);
    if (!segs.length) return false;
    let best = null, bestScore = 1e9;
    for (let k = 0; k < 10; k++) {
      const id = covPool[Math.floor(rng() * covPool.length)], c = info[id].c;
      if (wl.ids.has(id) || count[id] >= cap || c.w > maxW || 1.0 + c.h * 1.05 > H - TOP_CLEAR) continue;
      if (!segs.some((q) => q.t1 - q.t0 >= c.w * 1.08 + 0.25)) continue;
      const sc = count[id] / Math.max(1, info[id].quota) + rng() * 0.15;
      if (sc < bestScore) { bestScore = sc; best = id; }
    }
    if (!best) return false;
    const c = info[best].c, sc = R(0.92, 1.08), w = c.w * sc, h = c.h * sc;
    let roll = 0; if (rng() >= 0.6) { rng(); } // 7 Dec: no tilt
    const ar = Math.abs(roll), ew = w * Math.cos(ar) + h * Math.sin(ar), eh = w * Math.sin(ar) + h * Math.cos(ar);
    const fit = segs.filter((q) => q.t1 - q.t0 >= ew + 0.2); if (!fit.length) return false;
    const q = fit[Math.floor(rng() * fit.length)], left = R(q.t0 + 0.1, q.t1 - 0.1 - ew);
    const bmax = Math.min(1.6, H - TOP_CLEAR - (eh + h) / 2), bottom = bmax <= 1.0 ? 1.0 : R(1.0, bmax);
    pushP(best, wl, left, left + ew, bottom, w, h, roll, 1);
    return true;
  };
  const coverBox = (bi) => {
    const list = (wallsOf.get(bi) || []).slice().sort((a, b) => (b.roadFacing ? 1 : 0) - (a.roadFacing ? 1 : 0) || b.usable - a.usable);
    for (const wl of list) if (addCover(wl)) { coveredBox.add(bi); return true; }
    return false;
  };
  const before = coveredBox.size;
  for (let bi = 0; bi < boxes.length; bi++) if (!coveredBox.has(bi)) coverBox(bi);
  stats.coverAdded = coveredBox.size - before;
  const cellsOf = () => { const m = new Map(); boxes.forEach((b, i) => { const k = Math.floor(b.x / 40) + ',' + Math.floor(b.z / 40); (m.get(k) || m.set(k, []).get(k)).push(i); }); return m; };
  for (const [, l] of cellsOf()) { // thin cells: retry the uncovered with narrow notices only
    if (l.length < 3) continue;
    for (const bi of l) if (!coveredBox.has(bi) && l.filter((i) => coveredBox.has(i)).length < 0.4 * l.length) for (const wl of wallsOf.get(bi) || []) if (addCover(wl, 0.6)) { coveredBox.add(bi); break; }
  }
  { // 5 Dec fallback: back-to-back rows (0.6 to 0.8 m gaps) fail the 0.8 m clear test on every wall; give those boxes one narrow notice on the loose wall
    let fb = 0;
    const byBox = new Map(); for (const wl of looseWalls) (byBox.get(wl.bi) || byBox.set(wl.bi, []).get(wl.bi)).push(wl);
    for (const [bi, list] of byBox) {
      if (coveredBox.has(bi)) continue;
      list.sort((a, b) => (b.roadFacing ? 1 : 0) - (a.roadFacing ? 1 : 0) || b.usable - a.usable);
      for (const wl of list) if (addCover(wl, 0.7)) { coveredBox.add(bi); fb++; break; }
    }
    stats.looseCover = fb;
  }
  { // second / third posters for about 15% of the boxes
    const cand = sh(boxes.map((b, i) => i).filter((i) => wallsOf.has(i))), n2 = Math.round(0.15 * boxes.length); let given = 0, extra = 0;
    for (const bi of cand) {
      if (given >= n2) break;
      const want = rng() < 0.4 ? 2 : 1; let got = 0;
      for (const wl of sh((wallsOf.get(bi) || []).slice())) { if (got >= want) break; if (addCover(wl)) got++; }
      if (got) { given++; extra += got; }
    }
    stats.multiBoxes = given; stats.multiExtra = extra;
  }
  { // 9 Dec, her order ("houses with no posters at all"): 216 houses carried ONE poster, often on a side wall the road cannot see. Every building now shows a small
    // hand-pasted cluster of at least 2 on its most visible wall (road-facing first, then the widest); buildings already at 2+ are left alone.
    const have = new Map(); for (const p of out) have.set(p.bi, (have.get(p.bi) || 0) + 1);
    const onRoad = new Map(); for (const p of out) if (p.roadFacing) onRoad.set(p.bi, (onRoad.get(p.bi) || 0) + 1);
    const looseByBox = new Map(); for (const wl of looseWalls) (looseByBox.get(wl.bi) || looseByBox.set(wl.bi, []).get(wl.bi)).push(wl);
    let boxesUp = 0, added = 0;
    for (const [bi, list0] of wallsOf) {
      const list = list0.slice().sort((a, b) => (b.roadFacing ? 1 : 0) - (a.roadFacing ? 1 : 0) || b.usable - a.usable);
      const hasRoadWall = list.some((wl) => wl.roadFacing);
      // 9 Dec residual (16 houses, her playtest): a back-to-back row's ONLY road-facing wall can be a "loose" one (narrow
      // gap, failed the strict 0.8 m test, so never in `walls`/`wallsOf`) - those boxes already have 2+ posters on a side
      // wall and were invisible to the hasRoadWall check below, so the road requirement was silently skipped. Pull the
      // loose road-facing wall in as a last resort (narrow notice only, same width cap as the row-57 loose fallback).
      const looseRoad = !hasRoadWall ? (looseByBox.get(bi) || []).filter((wl) => wl.roadFacing) : [];
      const useRoad = hasRoadWall || looseRoad.length > 0;
      let n = useRoad ? (onRoad.get(bi) || 0) : (have.get(bi) || 0), got = 0;
      for (const pass of [0, 1]) for (const wl of list) { if (n >= 2) break; if (pass === 0 && useRoad && !wl.roadFacing) continue; for (let t = 0; t < 8 && n < 2; t++) if (addCover(wl, 1.6, 52)) { n++; got++; } } // the per-design cap is 52 (poster-visibility-check); quotas above were lowered to leave room // pass 1: a road wall too short for 2 -> the next most visible wall
      if (n < 1) for (const wl of looseRoad) { if (n >= 1) break; for (let t = 0; t < 8 && n < 1; t++) if (addCover(wl, 0.7, 52)) { n++; got++; } }
      if (got) { boxesUp++; added += got; }
    }
    stats.clusterBoxes = boxesUp; stats.clusterAdded = added;
  }

  // ---- emit (placements already built in `out`) ----
  const placements = out.slice();
  const used = anchors.filter((a) => a.items.length);
  let clusters = used.length, roadClusters = used.filter((a) => a.roadFacing).length;
  stats.painted = painted;
  // 4 Dec: boxes that abut or overlap share a wall plane; drop any poster that overlaps one already kept on the same plane
  {
    const ext = (p) => { const ca = Math.abs(Math.cos(p.rollRad || 0)), sa = Math.abs(Math.sin(p.rollRad || 0)); return [p.w * ca + p.h * sa, p.w * sa + p.h * ca]; };
    const order2 = placements.map((p, i) => i).sort((i, j) => (placements[i].treatment === 'painted' ? 0 : 1) - (placements[j].treatment === 'painted' ? 0 : 1) || i - j);
    const g = new Map(), byId = new Map(), keep = new Set(); let dropped = 0;
    for (const i of order2) {
      const p = placements[i], [ew, eh] = ext(p), gx = Math.floor(p.cx / 6), gz = Math.floor(p.cz / 6);
      let hit = false;
      for (let x = gx - 1; x <= gx + 1 && !hit; x++) for (let z = gz - 1; z <= gz + 1 && !hit; z++) for (const j of g.get(x + ',' + z) || []) {
        const q = placements[j];
        if (p.nx * q.nx + p.nz * q.nz < 0.99 || Math.abs((p.cx - q.cx) * p.nx + (p.cz - q.cz) * p.nz) > 0.05) continue;
        const [qw, qh] = ext(q);
        if (Math.abs((q.cx - p.cx) * -p.nz + (q.cz - p.cz) * p.nx) < (ew + qw) / 2 + 0.02 && Math.abs((p.bottomY + p.h / 2) - (q.bottomY + q.h / 2)) < (eh + qh) / 2 + 0.02) { hit = true; break; }
      }
      if (!hit) for (const j of byId.get(p.id) || []) { const q = placements[j]; if (p.nx * q.nx + p.nz * q.nz > 0.99 && Math.abs((p.cx - q.cx) * p.nx + (p.cz - q.cz) * p.nz) < 0.05 && Math.hypot(p.cx - q.cx, p.cz - q.cz) < 12.5) { hit = true; break; } } // same design twice on one wall plane (abutting boxes share a plane)
      if (hit) { dropped++; continue; }
      (byId.get(p.id) || byId.set(p.id, []).get(p.id)).push(i);
      keep.add(i); const k = gx + ',' + gz; (g.get(k) || g.set(k, []).get(k)).push(i);
    }
    const kept = placements.filter((p, i) => keep.has(i)); placements.length = 0; kept.forEach((p) => placements.push(p));
    stats.droppedOverlap = dropped;
  }

  { // 9 Dec: of every box that has SOME road-facing wall option (strict or loose/back-to-back), how many still show no
    // poster on it - the metric behind her "many houses show none on a road-facing wall" note (row 66).
    const roadWallBoxes = new Set();
    for (const wl of walls) if (wl.roadFacing) roadWallBoxes.add(wl.bi);
    for (const wl of looseWalls) if (wl.roadFacing) roadWallBoxes.add(wl.bi);
    const roadPostered = new Set(placements.filter((p) => p.roadFacing).map((p) => p.bi));
    let noRoadPoster = 0; for (const bi of roadWallBoxes) if (!roadPostered.has(bi)) noRoadPoster++;
    stats.roadWallBoxes = roadWallBoxes.size; stats.roadWallBoxesNoPoster = noRoadPoster;
  }

  { // coverage stats (after the overlap drop)
    const cov2 = new Map(); placements.forEach((p) => cov2.set(p.bi, (cov2.get(p.bi) || 0) + 1));
    const byKind = {};
    boxes.forEach((b, i) => { const k = b.kind || 'house', e = byKind[k] || (byKind[k] = { boxes: 0, covered: 0, multi: 0 }); e.boxes++; if (cov2.has(i)) e.covered++; if ((cov2.get(i) || 0) >= 2) e.multi++; });
    stats.coverageByKind = byKind;
    stats.boxesCovered = [...cov2.keys()].length; stats.coveragePct = +(100 * stats.boxesCovered / Math.max(1, boxes.length)).toFixed(1);
    const cm = new Map(); boxes.forEach((b, i) => { const k = Math.floor(b.x / 40) + ',' + Math.floor(b.z / 40); const e = cm.get(k) || cm.set(k, { n: 0, c: 0 }).get(k); e.n++; if (cov2.has(i)) e.c++; });
    let minC = 1, bad = 0, cells3 = 0; for (const e of cm.values()) if (e.n >= 3) { cells3++; const f = e.c / e.n; minC = Math.min(minC, f); if (f < 0.4) bad++; }
    stats.cells3 = cells3; stats.minCellCoverage = +minC.toFixed(2); stats.cellsBelow40 = bad;
  }
  const per = {}; ids.forEach((id) => (per[id] = 0)); placements.forEach((p) => per[p.id]++);
  stats.perId = per; stats.quota = Object.fromEntries(ids.map((id) => [id, info[id].quota]));
  stats.wallsWithPosters = new Set(placements.map((p) => p.cx.toFixed(2) + '|' + p.cz.toFixed(2) + '|' + p.nx.toFixed(2) + p.nz.toFixed(2))).size && walls.filter((w) => w.ids.size).length;
  stats.placed = placements.length; stats.clusters = clusters; stats.roadClusters = roadClusters;
  stats.roadFacingPlaced = placements.filter((p) => p.roadFacing).length;
  stats.avgPerCluster = clusters ? +(placements.length / clusters).toFixed(2) : 0;
  return { placements, stats };
}
