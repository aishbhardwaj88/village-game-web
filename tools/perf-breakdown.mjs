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
const PORT = 5900 + Math.floor(Math.random() * 90), BASE = `http://localhost:${PORT}/village-game-web/`;
const srv = spawn(process.execPath, [path.join(ROOT, 'node_modules/vite/bin/vite.js'), 'preview', '--outDir', 'dist', '--port', String(PORT), '--strictPort'], { cwd: ROOT, stdio: 'ignore', detached: true });
const stop = () => { try { process.kill(-srv.pid, 'SIGTERM'); } catch {} };
process.on('exit', stop); process.on('unhandledRejection', () => {});
for (let i = 0; i < 100; i++) { try { await fetch(BASE); break; } catch { await new Promise((r) => setTimeout(r, 300)); } }
const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
await page.goto(`${BASE}?layout=old&proof=1&shadows=follow`);
await page.waitForSelector('#start-overlay.ready', { timeout: 1500000 });
await page.evaluate(() => document.getElementById('play-btn').click());
await page.waitForFunction(() => (window.__loadMarks || {}).firstRender, null, { timeout: 900000 });
await page.evaluate(() => { try { window.__dopahar.dialogue._advanceFromInput(); } catch {} });
await page.evaluate((v, dz) => { const a = window.__dopahar.ANCHORS[v], d = window.__dopahar; d.teleportPlayer(a.x, a.z + dz); }, view, dz).catch(() => {});
await page.evaluate(([v, dz]) => { const a = window.__dopahar.ANCHORS[v]; window.__dopahar.teleportPlayer(a.x, a.z + dz); }, [view, dz]);
await page.waitForTimeout(Number(env.SETTLE || 5000));
const res = await page.evaluate(async () => {
  const d = window.__dopahar, r = d.renderer, cams = new Set();
  d.scene.traverse((o) => { if (o.isLight && o.shadow && o.shadow.camera) cams.add(o.shadow.camera); });
  const top = (o) => { let t = o; while (t.parent && !t.parent.isScene) t = t.parent; return (t.name || t.type).replace(/[0-9]+$/, '#'); };
  const acc = { main: {}, shadow: {} };
  const orig = r.renderBufferDirect.bind(r);
  let on = false;
  r.renderBufferDirect = function (camera, scene, geometry, material, object, group) {
    if (on) {
      const pass = cams.has(camera) ? 'shadow' : camera === d.camera ? 'main' : null;
      if (pass) {
        const k = top(object), e = (acc[pass][k] ||= { calls: 0, tris: 0, inst: 0 });
        let n = geometry.index ? geometry.index.count : geometry.attributes.position.count;
        if (group) n = Math.min(n, group.count);
        const inst = object.isInstancedMesh ? object.count : (geometry.instanceCount > 0 && geometry.isInstancedBufferGeometry ? geometry.instanceCount : 1);
        e.calls++; e.tris += (n / 3) * inst; e.inst += inst;
      }
    }
    return orig(camera, scene, geometry, material, object, group);
  };
  await new Promise((x) => requestAnimationFrame(() => requestAnimationFrame(x)));
  on = true;
  await new Promise((x) => requestAnimationFrame(() => requestAnimationFrame(x)));
  on = false; // two rAFs = about two frames
  return acc;
});
await browser.close(); stop();
const rows = {};
for (const p of ['main', 'shadow']) for (const [k, v] of Object.entries(res[p])) { (rows[k] ||= { main: [0, 0], shadow: [0, 0] })[p] = [Math.round(v.calls / 2), Math.round(v.tris / 2)]; }
if (env.JSON) console.log(JSON.stringify(rows));
const list = Object.entries(rows).map(([k, v]) => ({ k, ...v, calls: v.main[0] + v.shadow[0], tris: v.main[1] + v.shadow[1] })).sort((a, b) => b.calls - a.calls);
const tot = list.reduce((s, r) => [s[0] + r.main[0], s[1] + r.main[1], s[2] + r.shadow[0], s[3] + r.shadow[1]], [0, 0, 0, 0]);
console.log(`view=${view}  per frame: main ${tot[0]} calls / ${(tot[1] / 1e3).toFixed(0)}k tris | shadow ${tot[2]} calls / ${(tot[3] / 1e3).toFixed(0)}k tris`);
console.log('system'.padEnd(34) + 'main calls  main kTri  shadow calls  shadow kTri');
for (const r of list.slice(0, Number(env.TOP || 30))) console.log(r.k.padEnd(34) + String(r.main[0]).padStart(10) + String((r.main[1] / 1e3).toFixed(1)).padStart(11) + String(r.shadow[0]).padStart(14) + String((r.shadow[1] / 1e3).toFixed(1)).padStart(13));
process.exit(0);
