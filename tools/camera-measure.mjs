#!/usr/bin/env node
/**
 * Camera measure (5 Dec): draw calls, triangles, geometries, textures and shadow casters at the five baseline
 * cameras of docs/asset-baseline.md, printed as JSON next to that baseline.
 *
 *   node tools/camera-measure.mjs [--outDir=dist] [--port=5311] [--wait=45] [--only=pond] [--layout=new]
 *
 * Serves a BUILT folder (dist/ by default; parallel agents: build into their own folder, then run
 * tools/char-diet.mjs --out <dir>/assets/models and tools/gz-models.mjs <dir> on it, same as `npm run build`).
 * Each camera gets a fresh page: ?debug=1&at=x,z, waits for the title gate, presses Play, clicks through the
 * character card, waits for the first frame and the stream hold to clear, then waits --wait seconds and reads
 * src/debugPanel.js's text ("calls N (main M + shadow S)  tris Tk / geos G  tex X / shadow casters C").
 *
 * No browser here (or it crashes)? Open the same URL in a real browser and read the top-left debug panel by hand:
 *   http://localhost:<port>/village-game-web/?debug=1&at=608,-121.5
 */
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const arg = (k, d) => { const a = process.argv.find((x) => x.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const OUT_DIR = arg('outDir', 'dist');
const PORT = +arg('port', 5311);
const WAIT_S = +arg('wait', 45);
const ONLY = arg('only', '');
const LAYOUT = arg('layout', '');
const BASE = `http://localhost:${PORT}/village-game-web/`;

// docs/asset-baseline.md (draw calls = main pass only, tris in thousands)
const CAMERAS = [
  { name: 'main road', at: [608, -121.5], base: { calls: 413, trisK: 2344 } },
  { name: 'chowk lane', at: [601.9, 26.5], base: { calls: 364, trisK: 2095 } },
  { name: 'dairy yard', at: [441.5, -7.8], base: { calls: 243, trisK: 1176 } },
  { name: 'fields', at: [603.5, -206], base: { calls: 250, trisK: 1280 } },
  { name: 'pond', at: [493.8, 29.7], base: { calls: 261, trisK: 1469 } },
].filter((c) => !ONLY || c.name.includes(ONLY));

// Same survival settings as tools/regression-check.js: full chrome (headless-shell crashes under SwiftShader),
// software GL, small viewport (fewer pixels per frame).
const FULL_CHROMIUM_PATH = '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome';
const launchOpts = { headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-gpu-sandbox'] };
if (existsSync(FULL_CHROMIUM_PATH)) launchOpts.executablePath = FULL_CHROMIUM_PATH;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function waitForServer() {
  for (let t = 0; t < 100; t++) { try { await fetch(BASE); return; } catch { await sleep(300); } }
  throw new Error('preview server did not start');
}

function parsePanel(t) {
  const n = (re) => { const m = t.match(re); return m ? +m[1] : null; };
  return {
    calls: n(/calls \d+ \(main (\d+)/), shadowCalls: n(/\+ shadow (\d+)\)/), totalCalls: n(/calls (\d+)/),
    trisK: n(/tris (\d+)k/), geos: n(/geos (\d+)/), textures: n(/tex (\d+)/), shadowCasters: n(/shadow casters (\d+)/), fps: n(/fps (\d+)/),
  };
}

async function measure(browser, cam) {
  const page = await browser.newPage({ viewport: { width: 800, height: 450 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message.slice(0, 160)));
  page.on('crash', () => errors.push('page crashed (Target crashed)'));
  const q = `?debug=1&at=${cam.at[0]},${cam.at[1]}${LAYOUT ? `&layout=${LAYOUT}` : ''}`;
  const out = { camera: cam.name, url: BASE + q };
  try {
    await page.goto(BASE + q, { waitUntil: 'load' });
    await page.waitForSelector('#start-overlay.ready', { timeout: 180000 });
    await page.click('#play-btn', { noWaitAfter: true });
    await sleep(300);
    if (await page.$('#choose-overlay.open')) await page.evaluate(() => document.getElementById('choose-go').click());
    await page.waitForFunction(() => window.__firstFrameDrawn === true && !window.__streamHolding, null, { timeout: 120000, polling: 250 });
    await sleep(WAIT_S * 1000);
    const text = await page.evaluate(() => [...document.querySelectorAll('body > div')].map((d) => d.textContent).find((s) => /^fps /.test(s || '')) || '');
    Object.assign(out, parsePanel(text));
    if (out.calls == null) { // panel missing: read renderer.info (no main/shadow split)
      Object.assign(out, await page.evaluate(() => { const i = window.__dopahar.renderer.info; return { totalCalls: i.render.calls, trisK: Math.round(i.render.triangles / 1000), geos: i.memory.geometries, textures: i.memory.textures, note: 'renderer.info, main+shadow' }; }));
    }
    out.baseline = cam.base;
    if (out.calls != null) out.callsDelta = out.calls - cam.base.calls;
    if (out.trisK != null) out.trisKDelta = out.trisK - cam.base.trisK;
  } catch (e) {
    out.error = e.message.split('\n')[0];
  }
  if (errors.length) out.pageErrors = errors.slice(0, 3);
  await page.close().catch(() => {});
  return out;
}

const server = spawn('npx', ['vite', 'preview', '--outDir', OUT_DIR, '--port', String(PORT), '--strictPort'], { cwd: ROOT, stdio: 'ignore', detached: true });
const stop = () => { try { process.kill(-server.pid); } catch { /* already gone */ } };
try {
  await waitForServer();
  const results = [];
  for (const cam of CAMERAS) {
    const browser = await chromium.launch(launchOpts); // fresh browser per camera: one crash never takes the rest down
    const r = await measure(browser, cam);
    await browser.close().catch(() => {});
    console.error(`${cam.name}: ${r.error ? 'ERROR ' + r.error : `calls ${r.calls} (base ${cam.base.calls}), tris ${r.trisK}k (base ${cam.base.trisK}k)`}`);
    results.push(r);
  }
  console.log(JSON.stringify({ measuredAt: new Date().toISOString(), outDir: OUT_DIR, waitS: WAIT_S, results }, null, 2));
  if (results.some((r) => r.error)) process.exitCode = 1;
} finally {
  stop();
}
