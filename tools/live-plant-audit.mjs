#!/usr/bin/env node
// Live plant audit (8 Dec 2026, bug bash rows 12, 14, 15, 20, 40, 41). RUNTIME-FAITHFUL: boots the REAL BUILT game (a dist/ folder) in headless Chromium, presses Play, walks a
// player/camera cell by cell and reads the LIVE THREE scene graph: every visible Mesh, every InstancedMesh instance matrix (the copies the game really draws: the plant
// sets keep only the copies near the player in the matrix array), and every placed prop holder. Placement DATA tables are NOT consulted for what exists, only for what is
// a wall (src/plantSurface.js plantWallDist, window.__plantSurface) and for the paving / field polygons, plus the game's own collider boxes (window.__dopahar.getStaticColliders,
// the data collision uses). Nothing is rendered: GL draw calls are skipped, only the scene graph is read (the headless browser crashes when it draws).
//
// A "plant" is any visible mesh / instance whose draw-path name says so (plant_<model> from realPlants.js, slim_<model> from slimAssets.js, new_<model> / new_bed_<model> from
// placedPropsNew.js, flowering_plants from vegetation.js, tripo_bush..., plus a name/material sweep for anything else plant-like that the game draws, listed as UNCLASSIFIED).
// Multi-part models (one InstancedMesh per scan part) are merged by instance slot into one plant. Per plant: world position, world height, horizontal span, the span of its top
// 15 % of vertices (an estimate of a flower head), distance to the nearest wall (min of plantWallDist and a collider box at least 2 m long), paved ground, farm field.
// Excluded: farm fields (crops inside field polygons), raised copies (base more than 0.3 m above the ground: steps, sills, chabutra, roofs, tables, shelves), trees (>= 3 m or tree names).
// FAILS (exit 1) for a plant that is: farther than 0.15 m (+0.05 m centre tolerance, WALL_TOL) from every wall; taller than its cap (flowers 0.45 m, hibiscus 1.1 m,
// jasmine / oleander / zinnia 0.9 m, bougainvillea 1.2 m, +5 %); standing on pavement / concrete (plantOnPaved). Pots count as plants for the wall rule (not for the height cap).
//
//   npm run build:unchecked && node tools/live-plant-audit.mjs                run cells for up to BUDGET seconds (default 400), results cached in tmp/live-plant/<tag>/
//   node tools/live-plant-audit.mjs --report                                  aggregate every cached cell (exit 1 on any violation or any cell not yet scanned)
//   node tools/live-plant-audit.mjs --old                                     scan DIST_OLD (default /tmp/dist-old, a build of the PREVIOUS commit with this hook), cache tmp/live-plant/old: must FAIL
//   CELLS='3,4 5,6' / AT=x,z / RESET=1 / BUDGET=400 / DIST=dist / STEP=60 / RAD=45 ... see the constants below.
// Machine notes: 8 GB shared, software GL. GL draw calls and texture uploads are stubbed, a fresh page is started every few cells, a crashed page is retried.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
const ROOT = fileURLToPath(new URL('..', import.meta.url));
const OLD = process.argv.includes('--old'), REPORT = process.argv.includes('--report');
const DIST = OLD ? (process.env.DIST_OLD || '/tmp/dist-old') : (process.env.DIST || 'dist');
const TAG = OLD ? 'old' : 'new', CACHE = `${ROOT}tmp/live-plant/${TAG}/`;
const STEP = +(process.env.STEP || 60), RAD = +(process.env.RAD || 45), BUDGET = +(process.env.BUDGET || 400) * 1000, T0 = Date.now();
const WALL_MAX = 0.15, WALL_TOL = 0.05, CAP_TOL = 1.05;
fs.mkdirSync(CACHE, { recursive: true });
if (process.env.RESET) for (const f of fs.readdirSync(CACHE)) fs.unlinkSync(CACHE + f);

// ---------------- cells: every STEP m cell whose centre is within 45 m of a house row, or the AT point ----------------
const plan = JSON.parse(fs.readFileSync(`${ROOT}src/kit/housesPlanData.json`, 'utf8')).rows.map((r) => [r[1], r[2]]);
const cells = [];
{ const xs = plan.map((p) => p[0]), zs = plan.map((p) => p[1]); const x0 = Math.floor((Math.min(...xs) - 45) / STEP), x1 = Math.ceil((Math.max(...xs) + 45) / STEP), z0 = Math.floor((Math.min(...zs) - 45) / STEP), z1 = Math.ceil((Math.max(...zs) + 45) / STEP);
  for (let i = x0; i <= x1; i++) for (let j = z0; j <= z1; j++) { const cx = (i + 0.5) * STEP, cz = (j + 0.5) * STEP; if (plan.some((p) => Math.hypot(p[0] - cx, p[1] - cz) < 45)) cells.push([i, j, cx, cz]); } }
cells.sort((a, b) => plan.filter((p) => Math.hypot(p[0] - b[2], p[1] - b[3]) < 35).length - plan.filter((p) => Math.hypot(p[0] - a[2], p[1] - a[3]) < 35).length); // densest village cells first: the plants are there
const cellKey = (c) => `${c[0]}_${c[1]}`;
let todo = cells;
if (process.env.CELLS) { const want = new Set(process.env.CELLS.split(' ')); todo = cells.filter((c) => want.has(`${c[0]},${c[1]}`)); }
if (process.env.AT) { const [x, z] = process.env.AT.split(',').map(Number); todo = [[Math.floor(x / STEP), Math.floor(z / STEP), x, z]]; }
const pending = () => todo.filter((c) => !fs.existsSync(CACHE + cellKey(c) + '.json'));

// ---------------- page side: what is really in the scene around (cx, cz) ----------------
const COLLECT = ({ cx, cz, rad }) => {
  const scene = window.__dopaharScene, PS = window.__plantSurface;
  const TREE = /tree|neem|mango|banyan|peepal|pipal|babool|palm|sheesham|jamun|eucalypt|poplar|bamboo|trunk|stump/i;
  const PLANTISH = /plant|flower|bush|shrub|tomato|chilli|chili|jalapeno|tulsi|creeper|vine|marigold|hibisc|zinnia|jasmine|oleander|bougain|gazania|celandine|cosmos|rose|canna|balsam|cabbage|grass|weed|tuft|hedge|crop|corn|wheat|mustard|sarson|banana|fern|leaf|garden|bloom|petal|pothos|aloe|cactus|sunflower|radish|eggplant|brinjal|watermelon|papaya|lotus|cattail|reed|clump/i;
  const POTRE = /pot|planter|urn|matka|vase/i;
  const m4 = scene.matrix.constructor, tmp = new m4(), W = new m4();
  const vis = (o) => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };
  const matName = (m) => (Array.isArray(m) ? m.map((x) => x && x.name).join('|') : m && m.name) || '';
  const chain = (o) => { const a = []; for (let p = o.parent; p && p !== scene && a.length < 4; p = p.parent) if (p.name) a.push(p.name); return a; };
  const bbOf = (g) => { if (!g.boundingBox) g.computeBoundingBox(); return g.boundingBox; };
  const topSpanCache = new Map(); // geometry uuid -> local XZ span of the top 15 % of vertices (an estimate of a flower head)
  const topSpan = (g) => { let r = topSpanCache.get(g.uuid); if (r !== undefined) return r; const bb = bbOf(g), p = g.attributes.position, cut = bb.min.y + (bb.max.y - bb.min.y) * 0.85; let a = 1e9, b = -1e9, c = 1e9, d = -1e9; const st = Math.max(1, Math.floor(p.count / 60000)); for (let i = 0; i < p.count; i += st) { if (p.getY(i) < cut) continue; a = Math.min(a, p.getX(i)); b = Math.max(b, p.getX(i)); c = Math.min(c, p.getZ(i)); d = Math.max(d, p.getZ(i)); } r = b < a ? 0 : Math.max(b - a, d - c); topSpanCache.set(g.uuid, r); return r; };
  // wall data: the game's wall model + collider boxes at least 2 m long (grid of 6 m cells)
  if (!window.__auditBoxes) { const raw = window.__dopahar.getStaticColliders().filter((b) => Math.max(b.maxX - b.minX, b.maxZ - b.minZ) >= 2 && Math.min(b.maxX - b.minX, b.maxZ - b.minZ) >= 0.08); const g = new Map(); const k = (i, j) => i * 100003 + j; for (const b of raw) for (let i = Math.floor(b.minX / 6); i <= Math.floor(b.maxX / 6); i++) for (let j = Math.floor(b.minZ / 6); j <= Math.floor(b.maxZ / 6); j++) { const kk = k(i, j); (g.get(kk) || g.set(kk, []).get(kk)).push(b); } window.__auditBoxes = { g, k, n: raw.length }; }
  const AB = window.__auditBoxes;
  const boxDist = (x, z) => { let best = 1e9; for (let i = Math.floor((x - 1) / 6); i <= Math.floor((x + 1) / 6); i++) for (let j = Math.floor((z - 1) / 6); j <= Math.floor((z + 1) / 6); j++) for (const b of AB.g.get(AB.k(i, j)) || []) best = Math.min(best, Math.hypot(Math.max(b.minX - x, 0, x - b.maxX), Math.max(b.minZ - z, 0, z - b.maxZ))); return best; };
  const near = (x, z) => (x - cx) ** 2 + (z - cz) ** 2 <= (rad + 4) ** 2;
  const inside = (x, z) => (x - cx) ** 2 + (z - cz) ** 2 <= rad * rad;
  const plants = [], unclassified = new Map();
  const classify = (o) => {
    const n = o.name || '', mn = matName(o.material);
    let m;
    if (/^plant_/.test(n) && window.__plantAudit.length) return { skip: true }; // read from the registry below (all copies, not only the ones near the player)
    if ((m = /^plant_(.+)$/.exec(n))) return { fam: 'plant_', key: m[1].replace(/^.*\//, '') };
    if ((m = /^slim_(.+?)(_shadow)?$/.exec(n))) { if (m[2] || window.__plantAudit.length) return { skip: true }; return PLANTISH.test(m[1]) || POTRE.test(m[1]) ? { fam: 'slim_', key: m[1] } : { skip: true }; }
    for (let p = o.parent; p && p !== scene; p = p.parent) { const pm = /^new_(bed_)?(.+)$/.exec(p.name || ''); if (pm && (PLANTISH.test(pm[2]) || POTRE.test(pm[2]))) return { fam: pm[1] ? 'new_bed_' : 'new_', key: pm[2], holder: p }; }
    if (n === 'flowering_plants') return { fam: 'flowering_plants', key: 'flowering_plants' };
    if (/placeholder/i.test(n) && /bush|plant|shrub/i.test(n)) return { fam: 'placeholder', key: n };
    if (TREE.test(n) || TREE.test(mn)) return { skip: true };
    if (PLANTISH.test(n) || PLANTISH.test(mn)) return { fam: 'other', key: n, unclassified: true };
    return { skip: true };
  };
  const srcOf = (o, c) => c.fam + ' <' + chain(c.holder || o).slice(0, 2).join(' < ') + '>';
  const runs = new Map(), grpEntries = [], holders = new Map();
  scene.traverse((o) => {
    if (!o.isMesh || !o.geometry || !o.geometry.attributes || !o.geometry.attributes.position) return;
    const c = classify(o); if (c.skip) return;
    if (!vis(o)) return;
    o.updateWorldMatrix(true, false);
    if (c.unclassified) { const k = o.name + '{' + matName(o.material) + '} in ' + chain(o).slice(0, 2).join(' < '); const u = unclassified.get(k) || { meshes: 0, instances: 0, maxH: 0 }; u.meshes++; u.instances += o.isInstancedMesh ? o.count : 1; u.maxH = Math.max(u.maxH, bbOf(o.geometry).max.y - bbOf(o.geometry).min.y); unclassified.set(k, u); }
    if (c.holder && !o.isInstancedMesh) { const h = holders.get(c.holder.uuid) || { c, o, meshes: [] }; h.meshes.push(o); holders.set(c.holder.uuid, h); return; }
    if (o.isInstancedMesh) { if (!o.count) return; const gk = (c.holder || o.parent || scene).uuid + '|' + o.name + '|' + o.count; const list = runs.get(gk) || []; list.push({ o, c }); runs.set(gk, list); } else grpEntries.push({ o, c });
  });
  const corners = (bb, e) => { let b = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; for (const X of [bb.min.x, bb.max.x]) for (const Y of [bb.min.y, bb.max.y]) for (const Z of [bb.min.z, bb.max.z]) { const x = e[0] * X + e[4] * Y + e[8] * Z + e[12], y = e[1] * X + e[5] * Y + e[9] * Z + e[13], z = e[2] * X + e[6] * Y + e[10] * Z + e[14]; b = [Math.min(b[0], x), Math.min(b[1], y), Math.min(b[2], z), Math.max(b[3], x), Math.max(b[4], y), Math.max(b[5], z)]; } return b; };
  const union = (u, b) => (!u ? b : [Math.min(u[0], b[0]), Math.min(u[1], b[1]), Math.min(u[2], b[2]), Math.max(u[3], b[3]), Math.max(u[4], b[4]), Math.max(u[5], b[5]), Math.max(u[6], b[6])]);
  const instBox = (o, i) => { o.getMatrixAt(i, tmp); W.multiplyMatrices(o.matrixWorld, tmp); const e = W.elements, b = corners(bbOf(o.geometry), e); b[6] = topSpan(o.geometry) * Math.hypot(e[0], e[1], e[2]); return b; };
  const push = (c, o, b, srcX, hid) => { const x = (b[0] + b[3]) / 2, z = (b[2] + b[5]) / 2; if (!inside(x, z)) return; plants.push({ src: srcX || srcOf(o, c), hid: !!hid, fam: c.fam, key: c.key, x: +x.toFixed(2), z: +z.toFixed(2), y0: +b[1].toFixed(2), h: +(b[4] - b[1]).toFixed(2), span: +Math.max(b[3] - b[0], b[5] - b[2]).toFixed(2), head: +(b[6] || 0).toFixed(3) }); };
  // the sink registry: every plant set the game built, with the exact matrices it draws (all copies, whatever their distance to the player)
  for (const set of window.__plantAudit) {
    const isSlim = /^slim:/.test(set.file), key = isSlim ? set.file.slice(5) : set.file.replace(/^.*\//, '');
    if (isSlim && !(PLANTISH.test(key) || POTRE.test(key))) continue;
    set.group.updateWorldMatrix(true, false);
    const gn = []; for (let p = set.group; p && p !== scene && gn.length < 3; p = p.parent) if (p.name) gn.push(p.name);
    const src = (isSlim ? 'slim_ <' : 'plant_ <') + gn.slice(0, 2).join(' < ') + '>', hidden = (() => { for (let p = set.group; p; p = p.parent) if (!p.visible) return true; return false; })();
    for (let i = 0; i < set.items.length; i++) {
      const it = set.items[i]; let u = null, ok = false;
      for (let pi = 0; pi < set.parts.length; pi++) {
        W.multiplyMatrices(set.group.matrixWorld, set.mats[pi][i]); const e = W.elements;
        const b = corners(bbOf(set.parts[pi].geometry), e); b[6] = topSpan(set.parts[pi].geometry) * Math.hypot(e[0], e[1], e[2]); u = union(u, b);
      }
      if (u) push({ fam: isSlim ? 'slim_' : 'plant_', key }, null, u, src, hidden);
    }
  }
  for (const list of runs.values()) { // instanced: the parts of one model (one InstancedMesh each, same count) are merged by slot when their slot-0 centres are within 1.5 m
    const groups = [];
    for (const mem of list) { const b0 = instBox(mem.o, 0), x0 = (b0[0] + b0[3]) / 2, z0 = (b0[2] + b0[5]) / 2; const g = groups.find((q) => q.mem.length < 12 && Math.hypot(q.cx - x0, q.cz - z0) < 1.5); if (g) g.mem.push(mem); else groups.push({ cx: x0, cz: z0, mem: [mem] }); }
    for (const g of groups) { const o0 = g.mem[0].o, n = o0.count; for (let i = 0; i < n; i++) { o0.getMatrixAt(i, tmp); W.multiplyMatrices(o0.matrixWorld, tmp); if (!near(W.elements[12], W.elements[14])) continue; let u = null; for (const mem of g.mem) u = union(u, instBox(mem.o, i)); push(g.mem[0].c, o0, u); } }
  }
  for (const h of holders.values()) { let u = null; for (const o of h.meshes) { const e = o.matrixWorld.elements, b = corners(bbOf(o.geometry), e); b[6] = topSpan(o.geometry) * Math.hypot(e[0], e[1], e[2]); u = union(u, b); } if (u) push(h.c, h.o, u); }
  for (const { o, c } of grpEntries) { const e = o.matrixWorld.elements, b = corners(bbOf(o.geometry), e); if (Math.max(b[3] - b[0], b[5] - b[2]) > 6) continue; /* a merged geometry: listed as UNCLASSIFIED, cannot be split */ b[6] = topSpan(o.geometry) * Math.hypot(e[0], e[1], e[2]); push(c, o, b); }
  for (const p of plants) { const wd = PS.plantWallDist(p.x, p.z), bd = boxDist(p.x, p.z); p.wall = +Math.min(wd, bd, 99).toFixed(2); p.wallData = +Math.min(wd, 99).toFixed(2); p.paved = PS.plantOnPaved(p.x, p.z) || ''; p.field = PS.plantInField(p.x, p.z); }
  return { plants, unclassified: [...unclassified], colliderBoxes: AB.n };
};

// ---------------- node side: browser + cells ----------------
const PORT = 5900 + Math.floor(Math.random() * 400), BASE = `http://localhost:${PORT}/village-game-web/`;
const FULL = '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome';
let srv = null, browser = null, page = null, crashed = false;
const bye = () => { try { srv && srv.kill('SIGKILL'); } catch {} };
async function boot() {
  const opts = { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-gpu-sandbox', '--disable-dev-shm-usage', '--js-flags=--expose-gc'] };
  if (fs.existsSync(FULL)) opts.executablePath = FULL;
  browser = await chromium.launch(opts);
  const ctx = await browser.newContext({ viewport: { width: 640, height: 360 }, serviceWorkers: 'block' }); page = await ctx.newPage();
  crashed = false; page.on('crash', () => { crashed = true; console.log('PAGE CRASHED'); });
  page.setDefaultTimeout(0);
  // memory: textures are irrelevant to a scene-graph read, so every image request gets a 1x1 PNG (the shared 8 GB box otherwise kills the page)
  const PX = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
  await page.route(/\.(webp|png|jpe?g)(\?.*)?$/i, (r) => (/\/assets\//.test(r.request().url()) ? r.fulfill({ status: 200, contentType: 'image/png', body: PX }) : r.continue()));
  await ctx.route(/\/assets\/(audio|hdri)\/|\.(mp3|ogg|wav|m4a|hdr|exr)(\?.*)?$/i, (r) => r.abort()); // sound and sky maps: not scene geometry
  await page.addInitScript(() => {
    window.__noDraw = true; window.__plantAudit = []; // src/realPlants.js and src/slimAssets.js push every plant set's real draw matrices here
    for (const C of [WebGL2RenderingContext, WebGLRenderingContext]) {
      const g = C.prototype.getParameter; C.prototype.getParameter = function (p) { if (p === 0x0D33 || p === 0x851C) return 256; return g.call(this, p); };
      for (const k of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced', 'drawRangeElements']) { const f = C.prototype[k]; if (f) C.prototype[k] = function (...a) { if (window.__noDraw) return; return f.apply(this, a); }; }
      const bd = C.prototype.bufferData; C.prototype.bufferData = function (t, d, u) { return bd.call(this, t, 4, u); }; C.prototype.bufferSubData = function () {};
      const ts = C.prototype.texStorage2D; if (ts) C.prototype.texStorage2D = function (t, l, f) { return ts.call(this, t, 1, f, 1, 1); };
      const ts3 = C.prototype.texStorage3D; if (ts3) C.prototype.texStorage3D = function (t, l, f, w, h, d) { return ts3.call(this, t, 1, f, 1, 1, d); };
      for (const k of ['texImage2D', 'texSubImage2D', 'texImage3D', 'texSubImage3D', 'compressedTexImage2D', 'compressedTexSubImage2D', 'generateMipmap', 'copyTexImage2D']) C.prototype[k] = function () {};
    }
  });
  await page.goto(`${BASE}?dev=1`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await page.waitForSelector('#start-overlay.ready', { timeout: 120000 }).catch(() => {});
  await page.evaluate(() => document.getElementById('play-btn').click()); await page.waitForTimeout(500);
  await page.evaluate(() => document.getElementById('choose-go')?.click());
  for (let i = 0; i < 60; i++) { await page.waitForTimeout(2500); if (await page.evaluate(() => !!window.__dopahar?.zoneManager && !!window.__plantSurface && !!window.__dopaharScene)) break; }
  await page.waitForTimeout(6000);
}
const left = () => BUDGET - (Date.now() - T0);

if (!REPORT) {
  const queue = pending();
  console.log(`${TAG}: ${todo.length} cells in scope, ${queue.length} not cached yet (dist ${DIST}, budget ${BUDGET / 1000}s)`);
  if (queue.length) {
    const up = async () => { try { await fetch(BASE); return true; } catch { return false; } };
    const ensureSrv = async () => { if (await up()) return; try { srv && srv.kill('SIGKILL'); } catch {} srv = spawn('npx', ['vite', 'preview', '--outDir', DIST, '--port', String(PORT), '--strictPort'], { cwd: ROOT, stdio: 'ignore' }); process.on('exit', bye); for (let i = 0; i < 100 && !(await up()); i++) await new Promise((r) => setTimeout(r, 300)); };
    const bootRetry = async (n) => { for (let a = 0; a < n && left() > 40000; a++) { try { await ensureSrv(); await boot(); return true; } catch (e) { console.log('boot failed: ' + String(e).split('\n')[0].slice(0, 90) + ' (the box is shared: other audits take the memory), retrying'); try { await browser.close(); } catch {} await new Promise((r) => setTimeout(r, 15000)); } } return false; };
    let sessionCells = 0, fails = 0;
    if (!(await bootRetry(30))) { bye(); console.log('cannot boot the game (out of time)'); process.exit(2); }
    while (queue.length && left() > 25000 && fails < 8) {
      if (sessionCells >= 40 || crashed) { try { await browser.close(); } catch {} if (!(await bootRetry(30))) break; sessionCells = 0; }
      const c = queue[0], cx = c[2], cz = c[3];
      try {
        await page.evaluate(([x, z]) => { window.__dopahar.teleportPlayer(x, z); window.__dopahar.photoCamera({ pos: [x, 25, z + 0.5], target: [x, 0, z] }); }, [cx, cz]);
        let r = null, last = -1;
        for (let k = 0; k < 8; k++) { await page.waitForTimeout(k ? 1500 : 3000); r = await page.evaluate(COLLECT, { cx, cz, rad: RAD }); if (r.plants.length === last) break; last = r.plants.length; }
        fs.writeFileSync(CACHE + cellKey(c) + '.json', JSON.stringify({ cell: c, ...r }));
        console.log(`cell ${c[0]},${c[1]} (${cx.toFixed(0)},${cz.toFixed(0)}): ${r.plants.length} plants, ${r.colliderBoxes} wall boxes`);
        queue.shift(); sessionCells++; fails = 0;
        await page.evaluate(() => window.gc && window.gc());
      } catch (e) { fails++; console.log(`cell ${c[0]},${c[1]}: page lost (${String(e).split('\n')[0]}), fresh page`); crashed = true; }
    }
    try { await browser.close(); } catch {} bye();
  }
}

// ---------------- report ----------------
const all = new Map(), uncl = new Map(); let doneCells = 0;
for (const c of todo) { const f = CACHE + cellKey(c) + '.json'; if (!fs.existsSync(f)) continue; doneCells++; const j = JSON.parse(fs.readFileSync(f, 'utf8')); for (const p of j.plants) all.set(`${p.src}|${p.key}|${p.x.toFixed(1)}|${p.z.toFixed(1)}`, p); for (const [k, v] of j.unclassified) { const u = uncl.get(k) || { meshes: 0, instances: 0, maxH: 0 }; u.meshes = Math.max(u.meshes, v.meshes); u.instances = Math.max(u.instances, v.instances); u.maxH = Math.max(u.maxH, v.maxH); uncl.set(k, u); } }
const FLOWER = /zinnia|gazania|hibisc|celandine|snail_vine|jasmine|marigold|(^|_)rose|cosmos|flower|bloom|canna|balsam|oleander|bougain/i;
const capOf = (k) => (/hibisc/i.test(k) ? 1.1 : /jasmine|oleander|zinnia/i.test(k) ? 0.9 : /snail_vine|bougain/i.test(k) ? 1.2 : FLOWER.test(k) && !/shrub/i.test(k) ? 0.45 : 0);
const POT = /(^|_)pot|planter|urn|matka/i, ANIMAL = /cattail|pond_life|lotus|lily|water_|chicken|goat|buffalo|^cow|^hen$|horse|^dog|^cat$|bird|crow|parrot|sparrow|squirrel|frog|fence|tulsi_chabutra|scarecrow/i, GROUND = /^(grass|weed|tuft|rosette|clump)|grass_|weedA|rosette/i; // GROUND: wild grass tufts are ground cover, counted apart
const module_ = (s) => (/<vegetation/.test(s) ? 'vegetation.js' : /<nature_scatter|<nature_models/.test(s) ? 'natureScatter.js / natureModels.js' : /_plants/.test(s) ? 'stagedGreenery.js (place greenery)' : /^slim_/.test(s) ? 'slimAssets.js / slim*Yards.js' : /^new_/.test(s) ? 'placedPropsNew.js' : /^flowering_plants/.test(s) ? 'vegetation.js (flowering_plants)' : /mapObjects|s7_/.test(s) ? 'kit/mapObjects.js' : s);
const stat = {}, bad = [], excluded = { field: 0, raised: 0, tree: 0 }; let audited = 0;
for (const p of all.values()) {
  if (p.field) { excluded.field++; continue; }
  if (ANIMAL.test(p.key) || /pond_life/.test(p.src)) { excluded.animal = (excluded.animal || 0) + 1; continue; }
  if (GROUND.test(p.key)) { excluded.grass = (excluded.grass || 0) + 1; continue; }
  if (p.h >= 3) { excluded.tree++; continue; }
  if (p.y0 > 0.3) { excluded.raised++; continue; }
  audited++;
  const pot = POT.test(p.key), m = module_(p.src), s = stat[m] || (stat[m] = { n: 0, far: 0, tall: 0, paved: 0, maxFar: 0, maxH: 0, maxHead: 0 }); s.n++;
  const why = [];
  if (p.wall > WALL_MAX + WALL_TOL) { s.far++; s.maxFar = Math.max(s.maxFar, p.wall); why.push(`far ${p.wall} m from a wall`); }
  const cap = pot ? 0 : capOf(p.key); if (cap && p.h > cap * CAP_TOL) { s.tall++; why.push(`tall ${p.h} m (cap ${cap})`); } if (FLOWER.test(p.key)) { s.maxH = Math.max(s.maxH, p.h); s.maxHead = Math.max(s.maxHead, p.head); }
  if (p.paved && !pot) { s.paved++; why.push('on ' + p.paved); }
  if (why.length) bad.push({ ...p, why: why.join('; '), m });
}
const byKey = {}; for (const b of bad) { const k = b.m + ' :: ' + b.key; byKey[k] = (byKey[k] || 0) + 1; }
console.log(`\n${OLD ? '[--old] ' : ''}cells scanned ${doneCells} of ${todo.length}; plants seen ${all.size}; audited ${audited}; excluded: animals/fences ${excluded.animal || 0}, wild grass tufts ${excluded.grass || 0}, in fields ${excluded.field}, raised ${excluded.raised}, tree-size ${excluded.tree}`);
console.log('per source module: plants / far from a wall (> ' + (WALL_MAX + WALL_TOL).toFixed(2) + ' m) / over height cap / on pavement');
for (const [m, s] of Object.entries(stat).sort()) console.log(`  ${m}: ${s.n} / ${s.far} / ${s.tall} / ${s.paved}${s.far ? `  (farthest ${s.maxFar.toFixed(1)} m)` : ''}${s.maxH ? `  [flowers: tallest ${s.maxH.toFixed(2)} m, top-span estimate up to ${(s.maxHead * 100).toFixed(0)} cm]` : ''}`);
console.log('violations by module :: model'); for (const [k, v] of Object.entries(byKey).sort((a, b) => b[1] - a[1]).slice(0, 25)) console.log(`  ${v}  ${k}`);
for (const b of bad.slice(0, 12)) console.log(`  e.g. ${b.m} ${b.key} at ${b.x},${b.z} h ${b.h} y0 ${b.y0}: ${b.why}`);
if (uncl.size) { console.log('UNCLASSIFIED plant-like meshes (drawn, matched by name/material only, NOT measured per plant; merged geometry cannot be split):'); for (const [k, v] of [...uncl].sort((a, b) => b[1].instances - a[1].instances).slice(0, 25)) console.log(`  ${k}: ${v.meshes} meshes, ${v.instances} instances, max model height ${v.maxH.toFixed(2)} m`); }
fs.writeFileSync(`${ROOT}tmp/live-plant-${TAG}.json`, JSON.stringify({ doneCells, cells: todo.length, audited, excluded, stat, bad: bad.slice(0, 300), uncl: [...uncl] }, null, 1));
const incomplete = doneCells < todo.length;
console.log(`\n${bad.length} violating plants of ${audited} audited${incomplete ? `; INCOMPLETE: ${todo.length - doneCells} cells not scanned yet, run again` : ''}`);
process.exit(bad.length || incomplete ? 1 : 0);
