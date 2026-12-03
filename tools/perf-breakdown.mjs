#!/usr/bin/env node
/**
 * Per-system draw calls and triangles for one view, main pass and shadow pass separately, grouped by the
 * top-level scene child each drawn object lives under. Works on software GL (counts submissions, not pixels).
 *   SKIP_BUILD=1 node tools/perf-breakdown.mjs [anchor=bazaar] [dz=12]   (JSON=1 for raw output)
 */
import { chromium } from 'playwright';
import { spawn, execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const ROOT = fileURLToPath(new URL('..', import.meta.url));
const env = process.env, view = process.argv[2] || 'bazaar', dz = Number(process.argv[3] || 12);
if (!env.SKIP_BUILD) execSync('npm run build:unchecked', { cwd: ROOT, stdio: ['ignore', 'ignore', 'inherit'] });
import http from 'node:http'; import zlib from 'node:zlib'; import fs from 'node:fs';
// Own tiny static server (gzip like the live host): `vite preview` stalls the loader on software GL here.
const PORT = 5900 + Math.floor(Math.random() * 90), DIST = path.join(ROOT, 'dist'), BASE = `http://localhost:${PORT}/village-game-web/`;
const srv = http.createServer((req, res) => { let p = decodeURIComponent(req.url.split('?')[0]).replace('/village-game-web', '') || '/'; if (p.endsWith('/')) p += 'index.html'; const f = path.join(DIST, p);
  if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.statusCode = 404; return res.end(); }
  let b = fs.readFileSync(f); const e = path.extname(f), h = {}; if (['.html', '.js', '.css', '.json'].includes(e)) { b = zlib.gzipSync(b); h['content-encoding'] = 'gzip'; }
  h['content-type'] = { '.js': 'text/javascript', '.html': 'text/html', '.css': 'text/css', '.json': 'application/json' }[e] || 'application/octet-stream'; res.writeHead(200, h); res.end(b); }).listen(PORT);
const stop = () => srv.close();
process.on('unhandledRejection', () => {});
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 400, height: 240 } });
// Software GL never answers the parallel-shader-compile query, so the loader would wait forever: hide that extension.
// The 10 big character models crash a small container: block them (people are then absent from the numbers, noted below).
if (!env.NOROUTE) await page.route(/assets\/models\/(parlour_didi|sister|maa|pitaji|dada|dadi|brother|sarpanch|postman|teacher)\.glb/, (r) => r.fulfill({ status: 404, body: '' }).catch(() => {}));
await page.addInitScript(() => { for (const C of [WebGLRenderingContext, WebGL2RenderingContext]) { const g = C.prototype.getExtension; C.prototype.getExtension = function (n) { return n === 'KHR_parallel_shader_compile' ? null : g.call(this, n); }; } });
await page.goto(`${BASE}?proof=1&shadows=follow`);
await page.waitForSelector('#start-overlay.ready', { timeout: 400000 });
await page.evaluate(() => document.getElementById('play-btn').click());
await page.waitForTimeout(Number(env.PLAYWAIT || 20000));
if (env.TELEPORT) { await page.evaluate(([v, dz]) => { const a = window.__dopahar.ANCHORS[v]; window.__dopahar.teleportPlayer(a.x, a.z + dz); }, [view, dz]); }
await page.waitForTimeout(Number(env.SETTLE || 5000));
// Run the shadow-distance manager once now (it normally ticks from the render loop, which software GL barely runs); sets castShadow like play would.
if (!env.NOFORCE) await page.evaluate(() => { const p = window.__perfS7; if (p && p.update) { p.update(true); } });
// CENSUS: every visible object in the scene (no frustum test), so it is an upper bound of any one view.
// calls = one per mesh (per material group); shadow = same objects when castShadow (the sun pass draws them again).
const res = await page.evaluate((DETAIL) => {
  const d = window.__dopahar, acc = {}, det = [];
  const top = (o) => { let t = o; while (t.parent && !t.parent.isScene) t = t.parent; return (t.name || t.type).replace(/[0-9]+$/, '#'); };
  d.scene.traverse((o) => {
    if (!(o.isMesh || o.isPoints || o.isLine) || !o.geometry) return;
    for (let p = o; p; p = p.parent) if (!p.visible) return;
    const g = o.geometry, mats = Array.isArray(o.material) ? o.material.length : 1;
    const n = (g.index ? g.index.count : (g.attributes.position ? g.attributes.position.count : 0)) / 3, inst = o.isInstancedMesh ? o.count : 1;
    const calls = Array.isArray(o.material) && g.groups.length ? g.groups.length : 1;
    if (DETAIL && top(o) === DETAIL) det.push([o.name || o.type, (o.parent && o.parent.name) || '', Array.isArray(o.material) ? o.material.map((m) => m.name).join('+') : o.material.name, Math.round(n * inst), inst, o.castShadow ? 'S' : '-', o.isBatchedMesh ? 'B' : o.isInstancedMesh ? 'I' : '']);
    const e = (acc[top(o)] ||= { meshes: 0, calls: 0, tris: 0, sCalls: 0, sTris: 0, inst: 0 });
    e.meshes++; e.calls += calls; e.tris += n * inst; e.inst += inst;
    if (o.castShadow) { e.sCalls += calls; e.sTris += n * inst; }
  });
  acc.__detail = det;
  return acc;
}, env.DETAIL || '');
// LIVE=1 only (can crash small containers on software GL): real draw calls of the next frames, main vs sun-shadow pass (renderer.info, shadowMap.render wrapped).
const live = !env.LIVE ? null : await page.evaluate(() => new Promise((ok) => { const r = window.__dopahar.renderer, o = r.shadowMap.render.bind(r.shadowMap); let sh = 0, tot = 0, n = 0;
  r.shadowMap.render = (...a) => { const c = r.info.render.calls; o(...a); sh += r.info.render.calls - c; };
  const orig = r.info.reset ? null : null; const t0 = performance.now();
  const loop = () => { tot += r.info.render.calls; n++; if (n < 30) requestAnimationFrame(loop); else { r.shadowMap.render = o; ok({ frames: n, shadowPerFrame: +(sh / n).toFixed(1), totalPerFrame: +(tot / n).toFixed(1) }); } };
  requestAnimationFrame(loop); }));
if (live) console.log('LIVE (current view, avg of ' + live.frames + ' frames): total ' + live.totalPerFrame + ' calls, shadow pass ' + live.shadowPerFrame + ', main ' + (live.totalPerFrame - live.shadowPerFrame).toFixed(1));
const mgr = await page.evaluate(() => window.__perfS7 && window.__perfS7.shadows ? JSON.stringify(window.__perfS7.shadows) : 'no manager').catch(() => 'n/a');
console.log('SHADOW MANAGER stats: ' + mgr);
const detail = res.__detail; delete res.__detail;
if (detail.length) { detail.sort((a, b) => b[3] - a[3]); console.log('DETAIL ' + env.DETAIL + ' (name | parent | material | tris | instances | S=casts | B/I)'); for (const r of detail.slice(0, Number(env.TOP || 40))) console.log(r.join(' | ')); }
await browser.close(); stop();
if (env.JSON) console.log(JSON.stringify(res));
const list = Object.entries(res).map(([k, v]) => ({ k, ...v })).sort((a, b) => (b.calls + b.sCalls) - (a.calls + a.sCalls));
const T = list.reduce((s, r) => [s[0] + r.calls, s[1] + r.tris, s[2] + r.sCalls, s[3] + r.sTris], [0, 0, 0, 0]);
console.log(`CENSUS (all visible, no culling; upper bound): main ${T[0]} calls / ${(T[1] / 1e3).toFixed(0)}k tris | shadow-casters ${T[2]} calls / ${(T[3] / 1e3).toFixed(0)}k tris   [people models blocked: absent]`);
console.log('system'.padEnd(34) + 'calls  kTri  shadowCalls  shadowKTri  instances');
for (const r of list.slice(0, Number(env.TOP || 30))) console.log(r.k.padEnd(34) + String(r.calls).padStart(5) + String((r.tris / 1e3).toFixed(1)).padStart(7) + String(r.sCalls).padStart(12) + String((r.sTris / 1e3).toFixed(1)).padStart(12) + String(r.inst).padStart(11));
process.exit(0);
