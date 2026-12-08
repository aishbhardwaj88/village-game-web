#!/usr/bin/env node
// Sign visibility check (8 Dec 2026, bug bash rows 9, 29, 31). RUNTIME-FAITHFUL: it boots the real built game (dist/) in headless Chromium,
// presses Play, walks the camera cell by cell over every board, and reads the LIVE scene: every visible Mesh, InstancedMesh instance and
// BatchedMesh instance, with its real world matrix, after the zones streamed in and src/signageReplace.js finished. No name heuristics
// decide what is in front of a board: real triangles do.
//
// Boards under test ("kept" boards, the ones she wants):
//   map   : the cream boards on two posts, src/kit/mapSigns.js        (window.__s7mapsigns.boards)
//   atlas : the signage-atlas boards placed by src/signageReplace.js  (window.__signageReplace.placed)
// Fails when, for any kept board:
//   DUPLICATE  another sign layer (any other kept board, or any legacy sign mesh: s7_shop_signs, place boards, *_signs, signboard_N ...)
//              has a front-facing sign triangle in the same facade zone (within the board width + 0.3 m along the wall, 2 m in front to
//              2 m behind, 1.2 m above/below the board);
//   COVERED    any non-sign geometry crosses the board rectangle seen from the street: rays from 15 points on the board face to the
//              street (straight out 2 m, and to eye height 1.6 m at 6 m out) hit a triangle less than 2 m in front of the board face;
//              rays to eyes 30 deg either side must be clear for the first 0.3 m (the clear zone in front of every board).
// People, animals, vehicles and their blob shadows move, so they are not obstructions.
//   npm run build:unchecked && node tools/sign-visibility-check.mjs          (exit 1 when anything fails)
//   node tools/sign-visibility-check.mjs --old     the pre-8-Dec behaviour (?oldsigns=1), must FAIL: proves the check is not blind
//   SHOTS=1 ...                                    also renders tmp/signvis_<board>.png for Spices, Jeweller, Health Sub-Centre
// Machine notes: 7 GB, software GL. The page would run out of memory, so GL draw calls are skipped (no pixels are needed to read
// geometry) and textures are capped at 256 px; shots re-enable drawing for one frame.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIST = process.env.DIST || 'dist', OLD = process.argv.includes('--old'), SHOTS = !!process.env.SHOTS;
const PORT = 5500 + Math.floor(Math.random() * 400), BASE = `http://localhost:${PORT}/village-game-web/`;
const FULL = '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome';
const srv = spawn('npx', ['vite', 'preview', '--outDir', DIST, '--port', String(PORT), '--strictPort'], { cwd: ROOT, stdio: 'ignore' });
const bye = () => { try { srv.kill('SIGKILL'); } catch {} }; process.on('exit', bye);
for (let i = 0; i < 100; i++) { try { await fetch(BASE); break; } catch { await new Promise((r) => setTimeout(r, 300)); } }
const opts = { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-gpu-sandbox', '--disable-dev-shm-usage', '--js-flags=--expose-gc'] };
if (fs.existsSync(FULL)) opts.executablePath = FULL;
let browser = null, page = null, crashed = false;
async function boot() {
  browser = await chromium.launch(opts);
  page = await browser.newPage({ viewport: { width: 800, height: 450 } });
  crashed = false; page.on('crash', () => { crashed = true; console.log('PAGE CRASHED'); });
  page.setDefaultTimeout(0);
  await page.addInitScript((lean) => {
    window.__noDraw = true; window.__lean = lean;
    for (const C of [WebGL2RenderingContext, WebGLRenderingContext]) {
      const g = C.prototype.getParameter; C.prototype.getParameter = function (p) { if (p === 0x0D33 || p === 0x851C) return 256; return g.call(this, p); };
      for (const k of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced', 'drawRangeElements']) { const f = C.prototype[k]; if (f) C.prototype[k] = function (...a) { if (window.__noDraw) return; return f.apply(this, a); }; }
      if (window.__lean) { // no pixels at all: GPU copies of buffers and textures stay tiny (the geometry the check reads lives in JS)
        const bd = C.prototype.bufferData; C.prototype.bufferData = function (t, d, u) { return bd.call(this, t, 4, u); };
        C.prototype.bufferSubData = function () {};
        const ts = C.prototype.texStorage2D; if (ts) C.prototype.texStorage2D = function (t, l, f) { return ts.call(this, t, 1, f, 1, 1); };
        const ts3 = C.prototype.texStorage3D; if (ts3) C.prototype.texStorage3D = function (t, l, f, w, h, d) { return ts3.call(this, t, 1, f, 1, 1, d); };
        for (const k of ['texImage2D', 'texSubImage2D', 'texImage3D', 'texSubImage3D', 'compressedTexImage2D', 'compressedTexSubImage2D', 'generateMipmap', 'copyTexImage2D']) C.prototype[k] = function () {};
      }
    }
  }, !SHOTS);
  await page.goto(`${BASE}?dev=1${OLD ? '&oldsigns=1' : ''}`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await page.waitForSelector('#start-overlay.ready', { timeout: 120000 }).catch(() => {});
  await page.evaluate(() => document.getElementById('play-btn').click()); await page.waitForTimeout(500);
  await page.evaluate(() => document.getElementById('choose-go')?.click());
  for (let i = 0; i < 80; i++) { await page.waitForTimeout(3000); if (await page.evaluate(() => !!(window.__signageReplace && window.__signageReplace.placed !== undefined || window.__signageReplace && window.__signageReplace.boards) && !!window.__s7mapsigns && !!window.__dopahar?.zoneManager)) break; }
  await page.waitForTimeout(8000);
}
await boot();

// ---------------- page side: one cell of boards against the live scene ----------------
const CHECK = (cell) => {
  const scene = window.__dopaharScene;
  const DYN = /people|character|charpaint|cattle|buffalo|cow|bull|monkey|pigeon|bird|dog|vehicle|shadow|blob|scooter|jeep|bullock|player|capsule|crowd|npc|goat|hen|chicken|cat_|cyclist|rider|tractor|bus_|train/i;
  const SIGN = /sign|board|s7_shop_signs|signage_new/i, SIGNMAT = /^(signboard|s7_map_signs_atlas)$/;
  const NOTSIGN = /road_signs|wayfinding|switchboard|carrom|skirting|keyboard|cupboard|board_v2_model|baseboard|floorboard|clapboard/i;
  const R = cell.region, M4 = scene.matrix.constructor; const tmpM = new M4();
  let TB = new Float32Array(9 * 65536), TO = new Int32Array(65536), NT = 0; // triangle soup, world space (typed arrays: the game already holds ~3 GB of heap)
  const objs = [];
  const inR = (x0, y0, z0, x1, y1, z1) => x1 >= R.minX && x0 <= R.maxX && z1 >= R.minZ && z0 <= R.maxZ && y1 >= R.minY && y0 <= R.maxY;
  const visibleChain = (o) => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };
  const matName = (m) => (Array.isArray(m) ? m.map((x) => x && x.name).join('|') : m && m.name) || '';
  const t = new Float64Array(9);
  const addGeo = (geo, e, oi, start, count) => {
    const pos = geo.attributes.position, idx = geo.index;
    const s0 = start ?? 0, n = count ?? (idx ? idx.count : pos.count);
    for (let k = s0; k + 2 < s0 + n; k += 3) {
      for (let j = 0; j < 3; j++) { const i = idx ? idx.getX(k + j) : k + j, a = pos.getX(i), b = pos.getY(i), c = pos.getZ(i); t[j * 3] = e[0] * a + e[4] * b + e[8] * c + e[12]; t[j * 3 + 1] = e[1] * a + e[5] * b + e[9] * c + e[13]; t[j * 3 + 2] = e[2] * a + e[6] * b + e[10] * c + e[14]; }
      if (t[1] < -100 && t[4] < -100) continue; // wiped triangle
      const x0 = Math.min(t[0], t[3], t[6]), x1 = Math.max(t[0], t[3], t[6]), y0 = Math.min(t[1], t[4], t[7]), y1 = Math.max(t[1], t[4], t[7]), z0 = Math.min(t[2], t[5], t[8]), z1 = Math.max(t[2], t[5], t[8]);
      if (!inR(x0, y0, z0, x1, y1, z1)) continue;
      if (NT === TO.length) { const b2 = new Float32Array(TB.length * 2); b2.set(TB); TB = b2; const o2 = new Int32Array(TO.length * 2); o2.set(TO); TO = o2; }
      TB.set(t, NT * 9); TO[NT++] = oi;
    }
  };
  const boxW = (bb, e) => { let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9; for (const X of [bb.min.x, bb.max.x]) for (const Y of [bb.min.y, bb.max.y]) for (const Z of [bb.min.z, bb.max.z]) { const x = e[0] * X + e[4] * Y + e[8] * Z + e[12], y = e[1] * X + e[5] * Y + e[9] * Z + e[13], z = e[2] * X + e[6] * Y + e[10] * Z + e[14]; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); z0 = Math.min(z0, z); z1 = Math.max(z1, z); } return [x0, y0, z0, x1, y1, z1]; };
  scene.traverse((o) => {
    if (!o.isMesh || !o.geometry || !o.geometry.attributes || !o.geometry.attributes.position || !visibleChain(o)) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material]; if (mats.every((m) => !m || m.visible === false)) return;
    const mn = matName(o.material), label = `${o.name || '(unnamed)'}{${mn}}${o.parent && o.parent.name ? ' in ' + o.parent.name : ''}`;
    if (DYN.test(o.name) || DYN.test(mn) || DYN.test(o.parent?.name || '')) return;
    if (mats.every((m) => m && m.transparent && m.depthWrite === false && !m.map?.image?.width)) return; // pure decals / glows
    const isSign = !NOTSIGN.test(o.name) && o.name !== 's7_map_signs_posts' && !/^signage_new_(slabs|alu|wood)/.test(o.name) && (SIGN.test(o.name) || SIGNMAT.test(mn));
    const oi = objs.push({ label, name: o.name, sign: isSign, sys: o.name.startsWith('signage_new') ? 'atlas' : o.name.startsWith('s7_map_signs') ? 'map' : null }) - 1;
    o.updateWorldMatrix(true, false); const geo = o.geometry; if (!geo.boundingBox) geo.computeBoundingBox();
    if (o.isBatchedMesh) {
      const info = o._instanceInfo || []; const bb = geo.boundingBox.clone();
      for (let i = 0; i < info.length; i++) {
        const ii = info[i]; if (!ii || !ii.active || !ii.visible) continue;
        o.getMatrixAt(i, tmpM); tmpM.premultiply(o.matrixWorld); const e = tmpM.elements, gid = ii.geometryIndex;
        o.getBoundingBoxAt(gid, bb); if (bb.isEmpty()) continue; const w = boxW(bb, e); if (!inR(...w)) continue;
        const rg = o.getGeometryRangeAt(gid); addGeo(geo, e, oi, geo.index ? rg.indexStart : rg.vertexStart, geo.index ? rg.indexCount : rg.vertexCount);
      }
    } else if (o.isInstancedMesh) {
      const arr = o.instanceMatrix.array;
      for (let i = 0; i < o.count; i++) { tmpM.fromArray(arr, i * 16).premultiply(o.matrixWorld); const e = tmpM.elements; if (!inR(...boxW(geo.boundingBox, e))) continue; addGeo(geo, e, oi); }
    } else {
      const e = o.matrixWorld.elements; if (!inR(...boxW(geo.boundingBox, e))) return; addGeo(geo, e, oi);
    }
  });
  // xz grid for the triangle soup
  const G = 2, grid = new Map(), key = (i, j) => i * 100003 + j;
  const tri = (ti) => TB.subarray(ti * 9, ti * 9 + 9);
  for (let ti = 0; ti < NT; ti++) { const t = tri(ti); const i0 = Math.floor(Math.min(t[0], t[3], t[6]) / G), i1 = Math.floor(Math.max(t[0], t[3], t[6]) / G), j0 = Math.floor(Math.min(t[2], t[5], t[8]) / G), j1 = Math.floor(Math.max(t[2], t[5], t[8]) / G); for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const k = key(i, j); let a = grid.get(k); if (!a) grid.set(k, (a = [])); a.push(ti); } }
  const near = (x0, z0, x1, z1) => { const s = new Set(); for (let i = Math.floor(x0 / G); i <= Math.floor(x1 / G); i++) for (let j = Math.floor(z0 / G); j <= Math.floor(z1 / G); j++) for (const t of grid.get(key(i, j)) || []) s.add(t); return [...s]; };
  const rayTri = (o, d, t) => { // Moller-Trumbore, both faces
    const e1x = t[3] - t[0], e1y = t[4] - t[1], e1z = t[5] - t[2], e2x = t[6] - t[0], e2y = t[7] - t[1], e2z = t[8] - t[2];
    const px = d[1] * e2z - d[2] * e2y, py = d[2] * e2x - d[0] * e2z, pz = d[0] * e2y - d[1] * e2x, det = e1x * px + e1y * py + e1z * pz;
    if (Math.abs(det) < 1e-9) return -1; const inv = 1 / det, sx = o[0] - t[0], sy = o[1] - t[1], sz = o[2] - t[2], u = (sx * px + sy * py + sz * pz) * inv; if (u < 0 || u > 1) return -1;
    const qx = sy * e1z - sz * e1y, qy = sz * e1x - sx * e1z, qz = sx * e1y - sy * e1x, v = (d[0] * qx + d[1] * qy + d[2] * qz) * inv; if (v < 0 || u + v > 1) return -1;
    return (e2x * qx + e2y * qy + e2z * qz) * inv;
  };
  const out = [];
  for (const b of cell.boards) {
    const nx = Math.sin(b.ry), nz = Math.cos(b.ry), rx = Math.cos(b.ry), rz = -Math.sin(b.ry);
    const fx = b.cx + nx * b.front, fz = b.cz + nz * b.front; // board face centre
    const hw = b.w / 2, hh = b.h / 2;
    const cand = near(Math.min(fx - hw - 3, fx + nx * 7 - hw - 4), Math.min(fz - hw - 3, fz + nz * 7 - hw - 4), Math.max(fx + hw + 3, fx + nx * 7 + hw + 4), Math.max(fz + hw + 3, fz + nz * 7 + hw + 4));
    const dups = new Map(), dupAt = new Map(), covers = new Map(); let blocked = 0, rays = 0;
    // DUPLICATE: front-facing sign triangles of another layer in the facade zone
    for (const ti of cand) {
      const t = tri(ti), ob = objs[TO[ti]]; if (!ob.sign) continue;
      const mx = (t[0] + t[3] + t[6]) / 3, my = (t[1] + t[4] + t[7]) / 3, mz = (t[2] + t[5] + t[8]) / 3, dx = mx - fx, dz = mz - fz, al = dx * rx + dz * rz, no = dx * nx + dz * nz;
      if (Math.abs(al) > hw + 0.3 || no < -2 || no > 2 || my < b.cy - hh - 1.2 || my > b.cy + hh + 1.2 || my < 1.2) continue; // below 1.2 m: a stall's own ground standee, not a second board
      const e1 = [t[3] - t[0], t[4] - t[1], t[5] - t[2]], e2 = [t[6] - t[0], t[7] - t[1], t[8] - t[2]], cn = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]], L = Math.hypot(...cn);
      if (L < 1e-6 || L / 2 < 0.01) continue; const facing = (cn[0] * nx + cn[2] * nz) / L; if (facing < 0.5) continue; // its painted front faces the same street
      const self = ob.sys === b.sys && Math.abs(no) < 0.12 && Math.abs(al) <= hw + 0.05 && Math.abs(my - b.cy) <= hh + 0.05;
      if (self) continue;
      dups.set(ob.label, (dups.get(ob.label) || 0) + 1); dupAt.set(ob.label, `along ${al.toFixed(2)} m, ${no.toFixed(2)} m out, y ${my.toFixed(2)}`);
    }
    // COVERED: rays from the board face to the street
    const eyes = [[0, 0, 2], [-1, 0.577, 0.3], [1, 0.577, 0.3]].map(([s, k, lim]) => [fx + nx * 6 + rx * s * 6 * k, 1.6, fz + nz * 6 + rz * s * 6 * k, lim]); // straight on: 2 m; 30 deg to the side: the 0.3 m clear zone
    for (let a = 0; a < 5; a++) for (let v = 0; v < 3; v++) {
      const al = (-0.4 + a * 0.2) * b.w, up = (-0.3 + v * 0.3) * b.h, p = [fx + rx * al + nx * 0.005, b.cy + up, fz + rz * al + nz * 0.005];
      const targets = [[p[0] + nx * 2, p[1], p[2] + nz * 2, 2], ...eyes];
      for (const q of targets) {
        rays++; const d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], L = Math.hypot(...d); d[0] /= L; d[1] /= L; d[2] /= L;
        const along = d[0] * nx + d[2] * nz; if (along <= 0.05) continue; const tMax = Math.min(L, q[3] / along); // stop 2 m (0.3 m) in front of the face
        let hit = null, best = tMax;
        for (const ti of cand) { const s = rayTri(p, d, tri(ti)); if (s > 0.06 / along && s < best) { const ob = objs[TO[ti]]; if (ob.sys === b.sys && s * along < 0.08) continue; best = s; hit = ob; } }
        if (hit) { blocked++; const hy = p[1] + d[1] * best, hn = best * along, c = covers.get(hit.label) || [0, 9, -9, 9, -9]; c[0]++; c[1] = Math.min(c[1], hy); c[2] = Math.max(c[2], hy); c[3] = Math.min(c[3], hn); c[4] = Math.max(c[4], hn); covers.set(hit.label, c); }
      }
    }
    out.push({ id: b.id, sys: b.sys, name: b.name, at: [+b.cx.toFixed(1), +b.cy.toFixed(1), +b.cz.toFixed(1)], dups: [...dups].map(([l, c]) => [l, c, dupAt.get(l)]), covers: [...covers].map(([l, c]) => [l, c[0], `hit y ${c[1].toFixed(2)}..${c[2].toFixed(2)}, ${c[3].toFixed(2)}..${c[4].toFixed(2)} m in front`]), blocked, rays });
  }
  return { tris: NT, objs: objs.length, out };
};

const boardsNow = () => page.evaluate(() => {
  const a = (window.__signageReplace?.placed || []).map((b) => ({ id: b.id, sys: 'atlas', name: b.id, cx: b.cx, cy: b.cy, cz: b.cz, ry: b.ry, w: b.w, h: b.h, front: 0.02 }));
  const m = (window.__s7mapsigns?.boards || []).map((b) => ({ id: b.id, sys: 'map', name: b.en, cx: b.cx, cy: b.cy, cz: b.cz, ry: b.ry, w: b.w, h: b.h, front: b.front }));
  return [...a, ...m];
});
const key = (b) => b.id + '|' + b.sys, C = 45, cellOf = (b) => `${Math.floor(b.cx / C)},${Math.floor(b.cz / C)}`;
let boards = await boardsNow();
if (!boards.length) { console.log('NO BOARDS exposed (window.__signageReplace.placed / __s7mapsigns.boards): this dist predates the check'); process.exit(2); }
const seen = new Map(), done = new Set(), queue = [];
const learn = (list) => { for (const b of list) { seen.set(key(b), b); const c = cellOf(b); if (!done.has(c) && !queue.includes(c)) queue.push(c); } };
learn(boards);
const results = new Map(); let cellsThisSession = 0, restarts = 0;
const SHOT = { 'SH-068': 'spices', 'SH-067': 'jeweller', 'PB-farm-health-health': 'health', 'new_sign#45': 'spices', 'new_sign#44': 'jeweller' };
while (queue.length) {
  // the game keeps every zone it streamed in: a fresh page every 4 cells keeps it under this machine's memory
  if (process.env.CELLS && !process.env.CELLS.split(' ').includes(queue[0])) { done.add(queue.shift()); continue; }
  if (cellsThisSession >= 4 || crashed) { try { await browser.close(); } catch {} await boot(); restarts++; cellsThisSession = 0; learn(await boardsNow()); }
  const k = queue.shift(); if (done.has(k)) continue;
  if (process.env.CELLS && !process.env.CELLS.split(' ').includes(k)) { done.add(k); continue; } // CELLS='12,0 13,0': only these cells (debugging)
  const [i, j] = k.split(',').map(Number), cx = (i + 0.5) * C, cz = (j + 0.5) * C;
  try {
    await page.evaluate(([x, z]) => { window.__dopahar.teleportPlayer(x, z); window.__dopahar.photoCamera({ pos: [x, 25, z + 0.5], target: [x, 0, z] }); }, [cx, cz]);
    await page.waitForTimeout(9000);
    boards = await boardsNow(); learn(boards); // the fallback pass places late boards as zones stream in
    const uniq = boards.filter((b) => cellOf(b) === k && !results.has(key(b)));
    if (uniq.length) {
      const xs = uniq.map((b) => b.cx), zs = uniq.map((b) => b.cz);
      const region = { minX: Math.min(...xs) - 12, maxX: Math.max(...xs) + 12, minZ: Math.min(...zs) - 12, maxZ: Math.max(...zs) + 12, minY: -0.5, maxY: 9 };
      const r = await page.evaluate(CHECK, { boards: uniq, region }); await page.evaluate(() => window.gc && window.gc());
      console.log(`cell ${k}: ${uniq.length} boards, ${r.tris} triangles from ${r.objs} meshes`);
      for (const x of r.out) results.set(x.id + '|' + x.sys, x);
      if (SHOTS) for (const b of uniq) { const nm = SHOT[b.id]; if (!nm) continue;
        const nx = Math.sin(b.ry), nz = Math.cos(b.ry), rx = Math.cos(b.ry), rz = -Math.sin(b.ry);
        await page.evaluate((p) => { window.__dopahar.teleportPlayer(p.px, p.pz); }, { px: b.cx + nx * 12, pz: b.cz + nz * 12 }); await page.waitForTimeout(5000);
        await page.evaluate((p) => window.__dopahar.photoCamera({ pos: p.pos, target: p.t, fov: 50 }), { pos: [b.cx + nx * 8 + rx * 2, 2.0, b.cz + nz * 8 + rz * 2], t: [b.cx, b.cy - 0.5, b.cz] });
        await page.evaluate(() => { window.__noDraw = false; }); await page.waitForTimeout(5000);
        await page.screenshot({ path: `${ROOT}tmp/signvis_${nm}${OLD ? '_old' : ''}.png` }); await page.evaluate(() => { window.__noDraw = true; });
        console.log(`shot tmp/signvis_${nm}${OLD ? '_old' : ''}.png`);
      }
    }
    done.add(k); cellsThisSession++;
  } catch (e) { console.log(`cell ${k}: page lost (${String(e).split('\n')[0]}), retrying in a fresh page`); queue.unshift(k); crashed = true; if (++restarts > 40) break; }
}
try { await browser.close(); } catch {} bye();
const all = [...results.values()], total = seen.size;
const bad = all.filter((r) => r.dups.length || r.covers.length);
for (const r of bad) console.log(`FAIL ${r.sys} ${r.id} (${r.name}) at ${r.at.join(',')}${r.dups.length ? '  DUPLICATE: ' + r.dups.map(([l, c, w]) => `${l} x${c} (${w})`).join('; ') : ''}${r.covers.length ? `  COVERED ${r.blocked}/${r.rays} rays: ` + r.covers.map(([l, c, w]) => `${l} x${c} (${w})`).join('; ') : ''}`);
fs.writeFileSync(`${ROOT}tmp/sign-visibility${OLD ? '-old' : ''}.json`, JSON.stringify(all, null, 1));
console.log(`\n${OLD ? '[--old] ' : ''}boards checked: ${all.length} of ${total} seen (atlas ${all.filter((r) => r.sys === 'atlas').length}, map ${all.filter((r) => r.sys === 'map').length}); failing: ${bad.length} (duplicate ${bad.filter((r) => r.dups.length).length}, covered ${bad.filter((r) => r.covers.length).length}); fresh pages: ${restarts}`);
process.exit(bad.length || (!process.env.CELLS && all.length < total) ? 1 : 0);
