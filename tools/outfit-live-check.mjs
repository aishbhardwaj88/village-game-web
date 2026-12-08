#!/usr/bin/env node
// 8 Dec (row 55): LIVE run. Boots the real game once (ONE headless chrome), lets roaming traffic spawn, and reads every live rider / passenger outfit from window.__roaming.riders().
// FAILS if any two live people within 25 m wear the same top+bottom pair, or any wears the player's outfit. Usage: node tools/outfit-live-check.mjs [port]
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
const OU = await import('../src/outfitUnique.js'), VD = await import('../src/vehicleDrivers.js');
const PORT = +process.argv[2] || 5391, BASE = `http://localhost:${PORT}/`, server = spawn('npx', ['vite', '--port', String(PORT), '--strictPort'], { stdio: 'pipe' });
for (let i = 0; i < 100; i++) { try { await fetch(BASE); break; } catch { await new Promise((r) => setTimeout(r, 300)); } }
const CH = '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome', browser = await chromium.launch({ headless: true, ...(existsSync(CH) ? { executablePath: CH } : {}), args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-gpu-sandbox', '--disable-dev-shm-usage'] });
const page = await browser.newPage({ viewport: { width: 480, height: 300 } }); page.setDefaultTimeout(0); const g = { page, close: async () => { await browser.close(); server.kill(); } };
await page.goto(`${BASE}?dev=1`, { waitUntil: 'domcontentloaded', timeout: 120000 });
await page.waitForSelector('#start-overlay.ready', { timeout: 60000 }).catch(() => {});
await page.evaluate(() => document.getElementById('play-btn').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })));
await page.waitForFunction(() => window.__dopahar && window.__dopahar.zoneManager, null, { timeout: 120000 }).catch(() => {});
try {
  await g.page.waitForFunction(() => window.__roaming && window.__roaming.active() > 0, null, { timeout: 120000 }).catch(() => {});
  let peak = 0; const fails = []; const seen = new Set();
  for (let i = 0; i < 40; i++) {
    await g.page.waitForTimeout(1500);
    const R = (await g.page.evaluate(() => (window.__roaming ? window.__roaming.riders() : []))).filter((r) => r.top); peak = Math.max(peak, R.length);
    const P = { top: VD.PLAYER_MAN.shirt, bot: VD.PLAYER_MAN.trousers };
    const same = (a, b) => (OU.bucketOf(a.top) === OU.bucketOf(b.top) && OU.bucketOf(a.bot) === OU.bucketOf(b.bot)) || (OU.distinctHex(a.top, b.top) < OU.FAR && OU.distinctHex(a.bot, b.bot) < OU.FAR);
    for (const r of R) if (same(r, P)) fails.push(`wears the player's outfit ${r.top}/${r.bot}`);
    for (let a = 0; a < R.length; a++) for (let b = a + 1; b < R.length; b++) if (Math.hypot(R[a].x - R[b].x, R[a].z - R[b].z) <= 25 && same(R[a], R[b])) fails.push(`${R[a].file} and ${R[b].file} within 25 m share ${R[a].top}/${R[a].bot}`);
    for (const r of R) seen.add(r.top + r.bot);
  }
  console.log(`live: peak ${peak} recoloured riders alive, ${seen.size} distinct outfits seen, ${fails.length} clashes`);
  if (!peak) { console.log('NO RIDERS spawned in the window (inconclusive)'); process.exitCode = 2; } else if (fails.length) { console.log('FAIL\n  ' + [...new Set(fails)].slice(0, 10).join('\n  ')); process.exitCode = 1; } else console.log('PASS');
} finally { await g.close(); }
