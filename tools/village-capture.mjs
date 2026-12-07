#!/usr/bin/env node
// Captures the REAL collision world along the WHOLE lane network (not only the bazaar) from the built game (dist/, ?dev=1) into
// tools/fixtures/village-world.json, for tools/village-cycle-sweep.mjs (pure node). Walks 64 m tiles that hold road/lane samples,
// harvests static colliders once each tile's zones have streamed in, and a 0.5 m ground-height grid within 10 m of the lanes.
//   npm run build:unchecked && node tools/village-capture.mjs
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const ROOT = fileURLToPath(new URL('..', import.meta.url));
const PORT = +(process.env.PORT || 5209), BASE = `http://localhost:${PORT}/village-game-web/`;
const FULL = '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome', TILE = 64, PAD = 8;
const server = spawn('npx', ['vite', 'preview', '--outDir', 'tmp/distcap', '--port', String(PORT), '--strictPort'], { cwd: ROOT, stdio: 'pipe' });
const wait = async (u) => { for (let i = 0; i < 100; i++) { try { await fetch(u); return; } catch (e) { await new Promise((r) => setTimeout(r, 300)); } } throw new Error('no server'); };
try {
  await wait(BASE);
  const opts = { headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-gpu-sandbox'] };
  if (existsSync(FULL)) opts.executablePath = FULL;
  const browser = await chromium.launch(opts), page = await browser.newPage({ viewport: { width: 320, height: 200 } });
  page.setDefaultTimeout(0);
  await page.goto(`${BASE}?dev=1`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await page.waitForSelector('#start-overlay.ready', { timeout: 60000 }).catch(() => {});
  await page.evaluate(() => document.getElementById('play-btn')?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })));
  await page.waitForFunction(() => window.__dopahar && window.__dopahar.zoneManager, null, { timeout: 180000 });
  const lines = await page.evaluate(() => window.__dopahar.roadLines());
  const samples = [];
  for (const l of lines) { const p = l.pts; for (let i = 0; i + 1 < p.length; i++) { const a = p[i], b = p[i + 1], ax = a.x ?? a[0], az = a.z ?? a[1], bx = b.x ?? b[0], bz = b.z ?? b[1], n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 3)); for (let k = 0; k <= n; k++) samples.push([ax + (bx - ax) * k / n, az + (bz - az) * k / n, l.w || 4]); } }
  const tiles = new Map();
  for (const [x, z] of samples) { const k = Math.floor(x / TILE) + ',' + Math.floor(z / TILE); tiles.set(k, (tiles.get(k) || 0) + 1); }
  console.log(`[capture] ${lines.length} lines, ${samples.length} samples, ${tiles.size} tiles`);
  const zdump = { zones: new Map(), ramps: [] };
  const boxes = new Map(), heights = new Map(); // heights: block key -> array
  const BL = 16, STEP = 0.5;
  for (const k of [...tiles.keys()]) {
    const [i, j] = k.split(',').map(Number), cx = (i + 0.5) * TILE, cz = (j + 0.5) * TILE;
    await page.evaluate(([x, z]) => window.__dopahar.teleportPlayer(x, z), [cx, cz]);
    let last = -1, stable = 0;
    for (let t = 0; t < 30 && stable < 2; t++) { await page.waitForTimeout(1500); const n = await page.evaluate(() => window.__dopahar.staticColliderCount()); stable = n === last ? stable + 1 : 0; last = n; }
    const R = { minX: i * TILE, maxX: (i + 1) * TILE, minZ: j * TILE, maxZ: (j + 1) * TILE };
    const out = await page.evaluate(([R, PAD, samples, BL, STEP]) => {
      const d = window.__dopahar, bs = d.getStaticColliders().filter((b) => b.maxX > R.minX - PAD && b.minX < R.maxX + PAD && b.maxZ > R.minZ - PAD && b.minZ < R.maxZ + PAD);
      const blocks = {};
      for (const [sx, sz] of samples) {
        if (sx < R.minX - 10 || sx > R.maxX + 10 || sz < R.minZ - 10 || sz > R.maxZ + 10) continue;
        for (let bx = Math.floor((sx - 10) / BL); bx <= Math.floor((sx + 10) / BL); bx++) for (let bz = Math.floor((sz - 10) / BL); bz <= Math.floor((sz + 10) / BL); bz++) {
          const key = bx + ',' + bz; if (blocks[key]) continue; const h = [];
          for (let jj = 0; jj < BL / STEP; jj++) for (let ii = 0; ii < BL / STEP; ii++) { const x = bx * BL + ii * STEP, z = bz * BL + jj * STEP; h.push(+Math.max(window.__s7land ? window.__s7land(x, z) : 0, window.__s7mapobjHeight ? window.__s7mapobjHeight(x, z) : 0).toFixed(2)); }
          blocks[key] = h;
        }
      }
      return { bs, blocks };
    }, [R, PAD, samples, BL, STEP]);
    const zd = await page.evaluate(() => window.__noVehicleDump && window.__noVehicleDump());
    if (zd) { for (const z of zd.zones) zdump.zones.set(JSON.stringify(z), z); zdump.ramps = zd.ramps; }
    for (const b of out.bs) boxes.set([b.minX, b.maxX, b.minZ, b.maxZ].map((v) => v.toFixed(3)).join(','), b);
    for (const [key, h] of Object.entries(out.blocks)) heights.set(key, h);
    console.log(`[capture] tile ${k}: ${out.bs.length} boxes (total ${boxes.size}), ${heights.size} height blocks`);
  }
  writeFileSync(new URL('./fixtures/village-world.json', import.meta.url), JSON.stringify({ captured: new Date().toISOString(), BL, STEP, samples: samples.map((s) => s.map((v) => +v.toFixed(2))), boxes: [...boxes.values()], zones: [...zdump.zones.values()], ramps: zdump.ramps, heights: Object.fromEntries(heights) }));
  console.log(`[capture] wrote ${boxes.size} boxes`);
  await browser.close();
} finally { server.kill(); }
