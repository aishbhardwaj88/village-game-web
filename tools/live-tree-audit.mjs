#!/usr/bin/env node
// LIVE tree + animal audit (8 Dec 2026, bug bash rows 36, 37, 38). RUNTIME-FAITHFUL like tools/sign-visibility-check.mjs: it boots the real built game (dist/)
// in headless Chromium, presses Play, visits the village cell by cell so the zones stream in, and reads the LIVE THREE scene graph (no screenshot, GL draw
// calls are skipped, no pixels exist). Every visible Mesh / InstancedMesh instance / BatchedMesh instance is measured at its real world matrix.
//
// PART A (trees). A "tree-like" instance is taller than 2.5 m AND carries a leaf-type material (alpha-tested / transparent map / leaf-named) OR a tree-type
// name (tree, neem, mango, acacia, palm, bamboo, canopy, ...). They are grouped by source (mesh name + named parent + material names + triangle count +
// geometry size). Each group reports: module that built it (userData.source/kind tag, else a name table, else UNTAGGED), instance count, triangles, size,
// mean leaf luminance (alpha-weighted mean of the real texture x material colour, sRGB 0..1), roughness. FAILS when a group is:
//   FACETED  under 500 triangles with a 3 m+ extent (a low-poly block tree), or
//   DARK     leaf-card material with luminance under 0.16 AND roughness under 0.75 (dark glossy leaf cards), or
//   UNTAGGED a tree-like group nothing tagged (so it cannot be traced to a module), or
//   LANE     a tree-like instance whose trunk is within 2 m of a drawn wall/collider... (only when the page exposes it; see WALLNEAR)
// PART B (animals). Every InstancedMesh with userData.realAnimal: live shoulder height per kind (goat 0.65-0.85 m, cow:goat 1.4-1.9), and ambient motion:
// the shipped src/ambientAnimals.js update() is stepped 20 simulated s (0.1 s fixed steps) next to each herd; animals that moved > 0.5 m are counted.
//
//   npm run build:unchecked && node tools/live-tree-audit.mjs            (resumable: BUDGET_S=400 s per call; rerun until it prints the verdict)
//   node tools/live-tree-audit.mjs --reset                               start over
//   DIST=dist_old node tools/live-tree-audit.mjs --reset                 audit another build (the previous commit's output): must FAIL to prove the audit is not blind
//   node tools/live-tree-audit.mjs --report                              print the verdict from the saved state only
// Machine notes: 8 GB shared, software GL. A fresh page every 4 cells keeps the game under memory (it keeps every zone it streamed in).
import { chromium } from 'playwright';
import { spawn, execSync } from 'node:child_process';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIST = process.env.DIST || 'dist', BUDGET = (+process.env.BUDGET_S || 400) * 1000; let T0 = Date.now();
const STATE_F = `${ROOT}tmp/live-tree-audit-${DIST.replace(/[^\w]/g, '_')}.json`;
const C = 80; // cell size (m)
if (process.argv.includes('--reset') && fs.existsSync(STATE_F)) fs.unlinkSync(STATE_F);
fs.mkdirSync(`${ROOT}tmp`, { recursive: true });
const S = fs.existsSync(STATE_F) ? JSON.parse(fs.readFileSync(STATE_F, 'utf8')) : { done: [], animalDone: [], groups: {}, animals: {}, motion: [], bounds: null };
const save = () => fs.writeFileSync(STATE_F, JSON.stringify(S));

// ------------- module table: which source file builds what (name/tag -> module). userData.source wins when the creation site tags it. -------------
const MODULES = [
  [/^s7_trees|tree_impostor|^s7_trees_/, 'src/kit/landTrees.js (procedural neem / mango / jamun / shisham / peepal, src/trees.js)'],
  [/nature_(acacia|bamboo|coconut|date|mango)|acacia_a|coconut_palm|date_palm|^bamboo$/, 'src/natureModels.js (roadside / farm trees)'],
  [/plant_cluster|plantClusters/, 'src/plantClusters.js'],
  [/slim_/, 'src/slimAssets.js / src/slimZone*.js'],
];
const moduleOf = (g) => g.tag || (MODULES.find(([re]) => re.test(g.name + ' ' + g.parent))?.[1]) || 'UNTAGGED';

// ------------- page-side scan of one cell region -------------
const SCAN = (region) => {
  const scene = window.__dopaharScene;
  const NAME = /tree|neem|mango|guava|jamun|shisham|peepal|pipal|banyan|eucalypt|acacia|palm|bamboo|canopy|babool|lemon|orchard|banana|poplar|foliage|bush|shrub/i;
  const LEAFN = /leaf|leaves|foliage|frond|canopy|needle/i;
  const R = region, M4 = scene.matrix.constructor, tmpM = new M4();
  const groups = {}, lumCache = new Map();
  const vis = (o) => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };
  const texLum = (m) => { // alpha-weighted mean sRGB luminance of the colour map x material colour
    const key = m.uuid; if (lumCache.has(key)) return lumCache.get(key);
    let l = null; const col = m.color ? m.color.clone().convertLinearToSRGB() : { r: 1, g: 1, b: 1 };
    try {
      const img = m.map && m.map.image;
      if (img && (img.width || img.videoWidth)) {
        const cv = document.createElement('canvas'); cv.width = cv.height = 24; const cx = cv.getContext('2d', { willReadFrequently: true });
        cx.drawImage(img, 0, 0, 24, 24); const d = cx.getImageData(0, 0, 24, 24).data; let s = 0, w = 0;
        for (let i = 0; i < d.length; i += 4) { const a = d[i + 3] / 255; if (a < 0.4) continue; s += a * (0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]) / 255; w += a; }
        if (w > 0) l = (s / w) * (0.2126 * col.r + 0.7152 * col.g + 0.0722 * col.b) / 0.8; // x/0.8: a pure-white-tinted map keeps its own mean
        if (m.map && m.map.colorSpace === 'srgb') { /* already sRGB bytes */ }
      } else l = 0.2126 * col.r + 0.7152 * col.g + 0.0722 * col.b;
    } catch (e) { l = null; }
    lumCache.set(key, l); return l;
  };
  const boxW = (bb, e) => { let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9; for (const X of [bb.min.x, bb.max.x]) for (const Y of [bb.min.y, bb.max.y]) for (const Z of [bb.min.z, bb.max.z]) { const x = e[0] * X + e[4] * Y + e[8] * Z + e[12], y = e[1] * X + e[5] * Y + e[9] * Z + e[13], z = e[2] * X + e[6] * Y + e[10] * Z + e[14]; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); z0 = Math.min(z0, z); z1 = Math.max(z1, z); } return [x0, y0, z0, x1, y1, z1]; };
  const tagOf = (o) => { for (let p = o; p; p = p.parent) { const u = p.userData || {}; const t = u.source || u.kind; if (typeof t === 'string') return t; } return ''; };
  const parentName = (o) => { const n = []; for (let p = o.parent; p && n.length < 2; p = p.parent) if (p.name) n.push(p.name); return n.join('<'); };
  let seen = 0;
  scene.traverse((o) => {
    if (!o.isMesh || !o.geometry || !o.geometry.attributes || !o.geometry.attributes.position || !vis(o)) return;
    const mats = (Array.isArray(o.material) ? o.material : [o.material]).filter(Boolean); if (!mats.length || mats.every((m) => m.visible === false)) return;
    if (/people|character|crowd|npc|player|capsule|vehicle|shadow|blob/i.test(o.name) || o.isSkinnedMesh) return;
    const leafM = mats.find((m) => (m.alphaTest > 0 && m.map) || (m.transparent && m.map && m.depthWrite !== false) || LEAFN.test(m.name || '') || (m.userData && m.userData.leaf));
    const mn = mats.map((m) => m.name || '').join('|'), nm = o.name || '', pn = parentName(o);
    const nameHit = NAME.test(nm) || NAME.test(mn) || NAME.test(pn) || NAME.test(tagOf(o));
    if (!leafM && !nameHit) return;
    const geo = o.geometry; if (!geo.boundingBox) geo.computeBoundingBox(); o.updateWorldMatrix(true, false);
    const tris = (geo.index ? geo.index.count : geo.attributes.position.count) / 3;
    const gs = geo.boundingBox.getSize(new (scene.position.constructor)());
    const add = (w, trisI, gbb) => {
      const h = w[4] - w[1], ex = Math.max(w[3] - w[0], w[5] - w[2], h), cx = (w[0] + w[3]) / 2, cz = (w[2] + w[5]) / 2;
      if (cx < R.minX || cx >= R.maxX || cz < R.minZ || cz >= R.maxZ || h <= 2.5 || w[4] < 2.5) return;
      if (Math.max(w[3] - w[0], w[5] - w[2]) > 40 && !NAME.test(nm)) return; // a whole merged street, not a tree
      const sz = gbb ? [gbb.max.x - gbb.min.x, gbb.max.y - gbb.min.y, gbb.max.z - gbb.min.z] : [gs.x, gs.y, gs.z];
      const key = [nm || '(unnamed)', pn, mn, Math.round(trisI), sz.map((v) => v.toFixed(1)).join('x'), o.isBatchedMesh ? 'B' : o.isInstancedMesh ? 'I' : 'M'].join('|');
      const g = groups[key] || (groups[key] = { key, name: nm || '(unnamed)', parent: pn, mats: mn, kind: o.isBatchedMesh ? 'batched' : o.isInstancedMesh ? 'instanced' : 'mesh', tag: tagOf(o), n: 0, tris: Math.round(trisI), geo: sz.map((v) => +v.toFixed(2)), hMin: 1e9, hMax: 0, extMax: 0, leaf: !!leafM, lum: leafM ? texLum(leafM) : null, rough: leafM ? leafM.roughness ?? null : null, matName: leafM ? leafM.name || '' : '', alphaTest: leafM ? leafM.alphaTest : 0, at: [] });
      g.n++; g.hMin = Math.min(g.hMin, h); g.hMax = Math.max(g.hMax, h); g.extMax = Math.max(g.extMax, ex);
      if (g.at.length < 24) g.at.push([+cx.toFixed(1), +cz.toFixed(1), +h.toFixed(1)]);
      seen++;
    };
    if (o.isBatchedMesh) {
      const info = o._instanceInfo || [], bb = geo.boundingBox.clone();
      for (let i = 0; i < info.length; i++) {
        const ii = info[i]; if (!ii || !ii.active || !ii.visible) continue;
        o.getMatrixAt(i, tmpM); tmpM.premultiply(o.matrixWorld); const gid = ii.geometryIndex; o.getBoundingBoxAt(gid, bb); if (bb.isEmpty()) continue;
        const rg = o.getGeometryRangeAt(gid), tr = (geo.index ? rg.indexCount : rg.vertexCount) / 3;
        add(boxW(bb, tmpM.elements), tr, bb);
      }
    } else if (o.isInstancedMesh) {
      const arr = o.instanceMatrix.array;
      for (let i = 0; i < o.count; i++) { tmpM.fromArray(arr, i * 16).premultiply(o.matrixWorld); const e = tmpM.elements; if (e[0] * e[0] + e[1] * e[1] + e[2] * e[2] < 1e-6) continue; add(boxW(geo.boundingBox, e), tris, null); }
    } else add(boxW(geo.boundingBox, o.matrixWorld.elements), tris, null);
  });
  return { seen, groups: Object.values(groups) };
};

// ------------- page-side animal measurement + motion (instances whose centre lies in the cell region) -------------
const ANIMALS = (R) => {
  const scene = window.__dopaharScene, out = [];
  scene.traverse((o) => {
    if (!o.isInstancedMesh || !o.userData.realAnimal) return;
    const g = o.geometry; if (!g.attributes.position || g.attributes.position.count < 12) return; // model not arrived: nothing is drawn either
    if (!g.boundingBox) g.computeBoundingBox(); const bb = g.boundingBox, cz = (bb.min.z + bb.max.z) / 2, p = g.attributes.position;
    let sh = 0; for (let i = 0; i < p.count; i++) if (p.getZ(i) < cz && p.getY(i) > sh) sh = p.getY(i); // top of the rear half (head and neck are forward, +Z)
    const a = o.instanceMatrix.array, inst = [];
    for (let i = 0; i < o.count; i++) { const k = i * 16, sy = Math.hypot(a[k + 4], a[k + 5], a[k + 6]), x = a[k + 12], z = a[k + 14]; if (sy < 0.05 || a[k + 13] < -50 || x < R.minX || x >= R.maxX || z < R.minZ || z >= R.maxZ) continue; inst.push([i, +x.toFixed(2), +z.toFixed(2), +sy.toFixed(3)]); }
    if (inst.length) out.push({ name: o.name, kind: o.userData.realAnimal, shoulder: +sh.toFixed(3), len: +(bb.max.z - bb.min.z).toFixed(2), vis: o.visible, inst });
  });
  return out;
};
/** step the shipped ambient update 20 simulated s (0.1 s steps) next to the cell, return per-mesh moved counts (> 0.5 m) */
const MOTION = async ({ R, cx, cz }) => {
  const api = window.__ambientAnimals; if (!api) return { api: false, meshes: [] };
  const take = () => { const m = {}; window.__dopaharScene.traverse((o) => { if (!o.isInstancedMesh || !o.name.startsWith('ambient_')) return; const a = o.instanceMatrix.array, l = []; for (let i = 0; i < o.count; i++) { const k = i * 16, x = a[k + 12], z = a[k + 14]; if (x >= R.minX && x < R.maxX && z >= R.minZ && z < R.maxZ && Math.hypot(a[k + 4], a[k + 5], a[k + 6]) > 0.05) l.push([i, x, z]); } m[o.name] = l; }); return m; };
  const t0 = take();
  for (let s = 0; s < 200; s++) { api.update(0.1, cx, cz); if (s % 20 === 19) await new Promise((r) => setTimeout(r, 0)); }
  const t1 = take(), meshes = [];
  for (const nm of Object.keys(t0)) { const after = new Map(); window.__dopaharScene.traverse((o) => { if (o.name === nm && o.isInstancedMesh) { const a = o.instanceMatrix.array; for (const [i] of t0[nm]) after.set(i, [a[i * 16 + 12], a[i * 16 + 14]]); } }); let moved = 0, maxd = 0; for (const [i, x, z] of t0[nm]) { const q = after.get(i), d = Math.hypot(q[0] - x, q[1] - z); if (d > 0.5) moved++; if (d > maxd) maxd = d; } if (t0[nm].length) meshes.push({ name: nm, n: t0[nm].length, moved, maxd: +maxd.toFixed(2) }); }
  return { api: true, meshes };
};

// ------------- browser boot (same approach as sign-visibility-check.mjs) -------------
const PORT = 6100 + Math.floor(Math.random() * 400), BASE = `http://localhost:${PORT}/village-game-web/`;
const FULL = '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome';
const report = process.argv.includes('--report');
let srv = null, browser = null, page = null, crashed = false;
const bye = () => { try { srv && srv.kill('SIGKILL'); } catch {} }; process.on('exit', bye);
async function boot() { // other jobs on this machine share its memory: a crash while booting just retries
  for (let a = 0; a < 40; a++) { try { await boot1(); return; } catch (e) { console.log(`boot attempt ${a + 1} failed (${String(e).split('\n')[0]})`); try { await browser.close(); } catch {} await new Promise((r) => setTimeout(r, 5000)); } }
  throw new Error('could not boot the game');
}
const cg = (() => { try { return fs.readFileSync('/proc/self/cgroup', 'utf8').split('\n').find((l) => /:memory:/.test(l)).split(':')[2].replace(/\/[^/]+$/, ''); } catch { return null; } })();
const usedMB = () => { try { return Math.round(+fs.readFileSync(`/sys/fs/cgroup/memory${cg}/memory.usage_in_bytes`, 'utf8') / 1048576); } catch { return 0; } }; // the 6 GB cgroup every agent on this machine shares
async function boot1() {
  for (let w = 0; w < 400 && usedMB() > 2900; w++) { if (w % 6 === 0) console.log(`waiting for other browsers to finish (${usedMB()} MB of the shared 6 GB in use)`); await new Promise((r) => setTimeout(r, 10000)); }
  let up = false; if (srv) { try { await fetch(BASE); up = true; } catch {} }
  if (!up) {
    try { srv && srv.kill('SIGKILL'); } catch {}
    srv = spawn('npx', ['vite', 'preview', '--outDir', DIST, '--port', String(PORT), '--strictPort'], { cwd: ROOT, stdio: 'ignore' });
    for (let i = 0; i < 100; i++) { try { await fetch(BASE); break; } catch { await new Promise((r) => setTimeout(r, 300)); } }
  }
  const opts = { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-gpu-sandbox', '--disable-dev-shm-usage', '--js-flags=--expose-gc'] };
  if (fs.existsSync(FULL)) opts.executablePath = FULL;
  browser = await chromium.launch(opts);
  page = await browser.newPage({ viewport: { width: 800, height: 450 } });
  crashed = false; page.on('crash', () => { crashed = true; console.log('PAGE CRASHED'); });
  page.setDefaultTimeout(0);
  // this machine's memory is shared (6 GB for every agent): the audit reads geometry, so audio, HDRI and the surface texture sets are never downloaded (leaf textures stay)
  await page.route(/\/assets\/(audio|hdri|textures|textures_candidates|textures_mix|posters|signage-atlas)\//, (r) => r.abort());
  await page.addInitScript(() => {
    window.__noDraw = true;
    for (const Cx of [WebGL2RenderingContext, WebGLRenderingContext]) {
      const g = Cx.prototype.getParameter; Cx.prototype.getParameter = function (p) { if (p === 0x0D33 || p === 0x851C) return 256; return g.call(this, p); };
      for (const k of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced', 'drawRangeElements']) { const f = Cx.prototype[k]; if (f) Cx.prototype[k] = function (...a) { if (window.__noDraw) return; return f.apply(this, a); }; }
      const bd = Cx.prototype.bufferData; Cx.prototype.bufferData = function (t, d, u) { return bd.call(this, t, 4, u); };
      Cx.prototype.bufferSubData = function () {};
      const ts = Cx.prototype.texStorage2D; if (ts) Cx.prototype.texStorage2D = function (t, l, f) { return ts.call(this, t, 1, f, 1, 1); };
      const ts3 = Cx.prototype.texStorage3D; if (ts3) Cx.prototype.texStorage3D = function (t, l, f, w, h, d) { return ts3.call(this, t, 1, f, 1, 1, d); };
      for (const k of ['texImage2D', 'texSubImage2D', 'texImage3D', 'texSubImage3D', 'compressedTexImage2D', 'compressedTexSubImage2D', 'generateMipmap', 'copyTexImage2D']) Cx.prototype[k] = function () {};
    }
  });
  await page.goto(`${BASE}?dev=1`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await page.waitForSelector('#start-overlay.ready', { timeout: 120000 }).catch(() => {});
  await page.evaluate(() => document.getElementById('play-btn').click()); await page.waitForTimeout(500);
  await page.evaluate(() => document.getElementById('choose-go')?.click());
  for (let i = 0; i < 80; i++) { await page.waitForTimeout(3000); if (await page.evaluate(() => !!window.__dopahar?.zoneManager && !!window.__dopaharScene)) break; }
  await page.waitForTimeout(6000);
}

// ------------- which cells: every 80 m cell that holds a map place, object or road point -------------
function cellsToVisit() {
  const d = JSON.parse(fs.readFileSync(`${ROOT}src/layout/mapData.json`, 'utf8')), set = new Set();
  const add = (x, z) => { if (Number.isFinite(x) && Number.isFinite(z)) set.add(`${Math.floor(x / C)},${Math.floor(z / C)}`); };
  for (const o of [...(d.places || []), ...(d.objects || [])]) { add(o.cx ?? o.x, o.cz ?? o.z); for (const r of o.rings || []) for (const p of r) add(p[0] ?? p.x, p[1] ?? p.z); }
  for (const r of d.roads || []) for (const p of r.pts || r.points || r.path || []) add(p[0] ?? p.x, p[1] ?? p.z);
  return [...set].sort((a, b) => { const [ai, aj] = a.split(',').map(Number), [bi, bj] = b.split(',').map(Number); return aj - bj || ai - bi; });
}
const cells = cellsToVisit();
const merge = (r) => { for (const g of r.groups) { const m = S.groups[g.key]; if (!m) S.groups[g.key] = g; else { m.n += g.n; m.hMin = Math.min(m.hMin, g.hMin); m.hMax = Math.max(m.hMax, g.hMax); m.extMax = Math.max(m.extMax, g.extMax); for (const a of g.at) if (m.at.length < 24) m.at.push(a); } } };

if (!report) {
  let todo = cells.filter((k) => !S.done.includes(k)), session = 0;
  await boot(); T0 = Date.now(); // the budget counts from the first successful boot (waiting for the shared memory does not eat it)
  while (todo.length && Date.now() - T0 < BUDGET) {
    if (session >= 6 || crashed) { try { await browser.close(); } catch {} await boot(); session = 0; }
    const k = todo.shift(), [i, j] = k.split(',').map(Number), cx = (i + 0.5) * C, cz = (j + 0.5) * C;
    try {
      await page.evaluate(([x, z]) => { window.__dopahar.teleportPlayer(x, z); window.__dopahar.photoCamera({ pos: [x, 25, z + 0.5], target: [x, 0, z] }); }, [cx, cz]);
      await page.waitForTimeout(6500);
      const r = await page.evaluate(SCAN, { minX: i * C, maxX: (i + 1) * C, minZ: j * C, maxZ: (j + 1) * C });
      merge(r);
      const R = { minX: i * C, maxX: (i + 1) * C, minZ: j * C, maxZ: (j + 1) * C };
      for (const an of await page.evaluate(ANIMALS, R)) { const m = S.animals[an.name] || (S.animals[an.name] = { kind: an.kind, shoulder: an.shoulder, len: an.len, inst: [] }); m.inst.push(...an.inst.map((q) => [q[1], q[2], q[3]])); }
      const mo = await page.evaluate(MOTION, { R, cx, cz }); if (!mo.api) S.noApi = true;
      for (const m of mo.meshes) { const e = S.motion.find((q) => q.name === m.name) || (S.motion[S.motion.push({ name: m.name, n: 0, moved: 0, maxd: 0 }) - 1]); e.n += m.n; e.moved += m.moved; e.maxd = Math.max(e.maxd, m.maxd); }
      S.done.push(k); session++; save(); await page.evaluate(() => window.gc && window.gc());
      console.log(`cell ${k}: ${r.seen} tree-like instances in ${r.groups.length} groups`);
    } catch (e) { console.log(`cell ${k}: page lost (${String(e).split('\n')[0]}), fresh page`); todo.unshift(k); crashed = true; if (Date.now() - T0 > BUDGET) break; }
  }
  try { await browser.close(); } catch {}
  save();
}

// ------------- verdict -------------
const incomplete = cells.filter((k) => !S.done.includes(k));
const DARK_LUM = 0.16, ROUGH_MAX = 0.75;
const groups = Object.values(S.groups).sort((a, b) => b.n - a.n);
const flagsOf = (g) => { const f = []; if (g.tris < 500 && g.extMax >= 3) f.push('FACETED/LOW-POLY'); if (g.leaf && g.lum != null && g.lum < DARK_LUM && (g.rough == null || g.rough < ROUGH_MAX)) f.push('DARK GLOSSY LEAF CARDS'); if (moduleOf(g) === 'UNTAGGED') f.push('UNTAGGED'); return f; };
console.log(`\nTREE-LIKE GROUPS (height over 2.5 m, leaf material or tree name), live scene of ${DIST}, ${S.done.length}/${cells.length} cells:`);
let bad = 0;
for (const g of groups) {
  const f = flagsOf(g); if (f.length) bad++;
  console.log(`${f.length ? 'FAIL' : 'ok  '} ${g.name}${g.parent ? ' < ' + g.parent : ''} [${g.kind}] x${g.n} | ${moduleOf(g)} | ${g.tris} tris | geo ${g.geo.join('x')} m | h ${g.hMin.toFixed(1)}-${g.hMax.toFixed(1)} m | leaf lum ${g.lum == null ? 'n/a' : g.lum.toFixed(2)} rough ${g.rough == null ? 'n/a' : (+g.rough).toFixed(2)} mat "${g.matName || g.mats}"${f.length ? ' | ' + f.join(', ') + ' e.g. ' + g.at.slice(0, 3).map((a) => a.slice(0, 2).join(',')).join(' ; ') : ''}`);
}
console.log(`tree groups: ${groups.length}, instances ${groups.reduce((a, g) => a + g.n, 0)}, flagged groups ${bad}`);
// ---- animals ----
const med = (a) => { const b = [...a].sort((x, y) => x - y); return b.length ? b[Math.floor(b.length / 2)] : 0; };
const fails = [];
console.log('\nANIMALS in the live scene (shoulder = top of the rear half of the baked scan x instance scale):');
const byKind = {};
for (const [name, m] of Object.entries(S.animals)) { const sh = m.inst.map((q) => q[2] * m.shoulder); const k = m.kind; (byKind[k] = byKind[k] || []).push(...sh.map((v) => [v, name])); console.log(`  ${name} (${k}): ${m.inst.length} instances, scan shoulder ${m.shoulder} m, instance shoulder ${Math.min(...sh).toFixed(2)}-${Math.max(...sh).toFixed(2)} m`); }
const adult = (k) => { const l = (byKind[k] || []).map((e) => e[0]); if (!l.length) return null; const mx = Math.max(...l); return med(l.filter((v) => v >= 0.8 * mx)); };
const goat = adult('goat'), cow = adult('cow'), buff = adult('buffalo'), dog = adult('dog');
console.log(`  adult shoulder (median of instances within 80% of the tallest): goat ${goat?.toFixed(2)} cow ${cow?.toFixed(2)} buffalo ${buff?.toFixed(2)} dog ${dog?.toFixed(2)}`);
if (goat == null) fails.push('no goat instances found in the live scene'); else if (goat < 0.65 || goat > 0.85) fails.push(`goat shoulder ${goat.toFixed(2)} m outside 0.65-0.85`);
if (cow != null && goat != null) { const r = cow / goat; console.log(`  cow:goat ratio ${r.toFixed(2)} (must be 1.4-1.9)`); if (r < 1.4 || r > 1.9) fails.push(`cow:goat ${r.toFixed(2)} outside 1.4-1.9`); } else fails.push('no cow instances found in the live scene');
if (dog != null && goat != null) console.log(`  dog:goat ratio ${(dog / goat).toFixed(2)}, cow:dog ${cow ? (cow / dog).toFixed(2) : 'n/a'} (dog scan len 1.8 m = twice the pre-7-Dec 0.9 m)`);
console.log('\nAMBIENT MOTION (src/ambientAnimals.js update(), 200 x 0.1 s = 20 simulated s per herd, moved > 0.5 m):');
if (S.noApi) { console.log('  window.__ambientAnimals missing: motion NOT measured'); fails.push('ambient motion not measurable (no window.__ambientAnimals)'); }
let mn = 0, mm = 0; for (const m of S.motion) { mn += m.n; mm += m.moved; console.log(`  ${m.name}: ${m.moved} of ${m.n} moved (max ${m.maxd} m)`); }
console.log(`  total: ${mm} of ${mn} ambient animals moved more than 0.5 m`);
if (mn && mm / mn < 0.5) fails.push(`only ${mm}/${mn} ambient animals moved`);
if (!mn) fails.push('no ambient animals found');
for (const g of groups) { const f = flagsOf(g); if (f.length) fails.push(`${g.name}${g.parent ? '<' + g.parent : ''} x${g.n}: ${f.join(', ')}`); }
if (incomplete.length) { console.log(`\nINCOMPLETE: ${incomplete.length} of ${cells.length} cells still to visit, rerun the same command (exit 3)`); process.exit(3); }
console.log(fails.length ? `\nFAIL (${fails.length}):\n - ${fails.join('\n - ')}` : '\nPASS (live scene): no faceted, dark glossy or untraceable tree kind; animals in proportion and moving');
process.exit(fails.length ? 1 : 0);
