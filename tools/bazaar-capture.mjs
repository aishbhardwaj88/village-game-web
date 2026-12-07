#!/usr/bin/env node
// Captures the REAL bazaar collision world from the built game (dist/, ?dev=1) into tools/fixtures/bazaar-world.json, for
// tools/bazaar-stuck-sweep.mjs (pure node). Static colliders (window.__dopahar.getStaticColliders, after the bazaar zone and its .glb swaps
// are built), plus a 0.5 m ground-height grid (__s7land / __s7mapobjHeight, the same terms main.js groundHeightAt reads).
// Re-run after a bazaar layout change:  npm run build:unchecked && node tools/bazaar-capture.mjs
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const ROOT = fileURLToPath(new URL('..', import.meta.url));
const PORT = +(process.env.PORT || 5207), BASE = `http://localhost:${PORT}/village-game-web/`;
export const REGION = { minX: 555, maxX: 645, minZ: -135, maxZ: -35 };
const FULL = '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome';
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { cwd: ROOT, stdio: 'pipe' });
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
  await page.evaluate(() => window.__dopahar.teleportPlayer(590, -95));
  let last = -1;
  for (let i = 0; i < 40; i++) { await page.waitForTimeout(3000); const n = await page.evaluate(() => window.__dopahar.staticColliderCount()); console.log('[capture] colliders', n); if (n === last && n > 0 && i > 4) break; last = n; }
  const R = REGION;
  const out = await page.evaluate((R) => {
    const d = window.__dopahar, pad = 8;
    const boxes = d.getStaticColliders().filter((b) => b.maxX > R.minX - pad && b.minX < R.maxX + pad && b.maxZ > R.minZ - pad && b.minZ < R.maxZ + pad);
    const h = [], step = 0.5, nx = Math.round((R.maxX - R.minX) / step) + 1, nz = Math.round((R.maxZ - R.minZ) / step) + 1;
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const x = R.minX + i * step, z = R.minZ + j * step; h.push(+Math.max(window.__s7land ? window.__s7land(x, z) : 0, window.__s7mapobjHeight ? window.__s7mapobjHeight(x, z) : 0).toFixed(3)); }
    return { boxes, height: { minX: R.minX, minZ: R.minZ, step, nx, nz, h } };
  }, R);
  writeFileSync(new URL('./fixtures/bazaar-world.json', import.meta.url), JSON.stringify({ captured: new Date().toISOString(), region: R, ...out }));
  console.log(`[capture] wrote ${out.boxes.length} boxes, ${out.height.h.length} heights`);
  await browser.close();
} finally { server.kill(); }
