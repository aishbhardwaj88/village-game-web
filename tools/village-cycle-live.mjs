#!/usr/bin/env node
// LIVE cycle stuck guarantee over the whole lane network: drives the game's own stepCycle (window.__dopahar.stepCycle: real colliders, real
// raised zones, real people / animals / dog) from seeded random lane poses and checks that, from every pose, at least one of six held inputs
// makes >= 0.5 m of progress between t = 1 s and 3 s (dt 1/30). Needs a build in tmp/distcap or DIST:
//   npx vite build --outDir tmp/distcap --emptyOutDir && DIST=tmp/distcap node tools/village-cycle-live.mjs [N=1500] [SEED=1]
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const ROOT = fileURLToPath(new URL('..', import.meta.url)), PORT = +(process.env.PORT || 5217), BASE = `http://localhost:${PORT}/village-game-web/`;
const N = +(process.env.N || 1500), SEED = +(process.env.SEED || 1), CH = +(process.env.CH || 100);
const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort', ...(process.env.DIST ? ['--outDir', process.env.DIST] : [])], { cwd: ROOT, stdio: 'pipe' });
function forceZones() {
  const d = window.__dopahar; d.zoneManager.update = () => {};
  for (const z of d.zoneManager.zones.values()) {
    if (!z.active) { let b = z.build(); if (b && typeof b.next === 'function' && !b.isObject3D) { let s; do { s = b.next(); } while (!s.done); b = s.value; } if (!b) continue; const p = b.isObject3D; z.group = p ? b : b.group; z.onFrame = p ? null : b.onFrame || null; d.scene.add(z.group); z.active = true; }
    z.group.visible = true; z.group.userData.zoneHidden = false;
  }
}
function chunk([starts, climbTest]) {
  const d = window.__dopahar, DT = 1 / 30, CMDS = [[1, 0], [-1, 0], [1, -1], [1, 1], [-1, -1], [-1, 1]], bad = [];
  d.rebuildColliders();
  if (climbTest) { // the cycle must never climb: from ground level, hold W for 6 s (straight, and steering both ways); it must stay below 0.15 m
    const out = [];
    for (const [x, z, h] of starts) {
      d.setCycle({ x, z, heading: h, speed: 0 }); if (d.cycleState().y > 0.05) continue;
      for (const st of [0, 0.6, -0.6]) { d.setCycle({ x, z, heading: h, speed: 0 }); let top = 0; for (let t = 0; t < 6; t += DT) { d.stepCycle(DT, 1, st, false); top = Math.max(top, d.cycleState().y); } if (top > 0.15 && !(d.cycleState().x > 812 && d.cycleState().x < 840)) { /* x 812-840 = the canal bridge ramps, drivable by design (noVehicle RAMPS) */ const c = d.cycleState(); out.push([+x.toFixed(2), +z.toFixed(2), +h.toFixed(2), st, +top.toFixed(2), +c.x.toFixed(1), +c.z.toFixed(1)]); break; } }
    }
    return out;
  }
  for (const [x, z, h] of starts) {
    let ok = false, startFree = null;
    for (const [p, s] of CMDS) {
      d.setCycle({ x, z, heading: h, speed: 0 });
      let mx = x, mz = z, mh = h, last = null;
      for (let t = 0, k = 0; t < 3 - 1e-9; t += DT, k++) { if (Math.abs(t - 1) < DT / 2) { const c = d.cycleState(); mx = c.x; mz = c.z; mh = c.heading; } last = d.stepCycle(DT, p, s, false); }
      const disp = Math.hypot(last.x - mx, last.z - mz) + Math.abs(Math.atan2(Math.sin(last.heading - mh), Math.cos(last.heading - mh))) * 0.9;
      if (disp >= 0.5) { ok = true; break; }
    }
    if (!ok) bad.push([+x.toFixed(2), +z.toFixed(2), +h.toFixed(2)]);
  }
  return bad;
}
try {
  for (let i = 0; i < 100; i++) { try { await fetch(BASE); break; } catch { await new Promise((r) => setTimeout(r, 300)); } }
  const browser = await chromium.launch({ headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-gpu-sandbox'] });
  const page = await browser.newPage({ viewport: { width: 480, height: 300 } }); page.setDefaultTimeout(0);
  await page.goto(`${BASE}?dev=1`, { waitUntil: 'domcontentloaded', timeout: 120000 });
  await page.waitForSelector('#start-overlay.ready', { timeout: 30000 }).catch(() => {});
  await page.evaluate(() => document.getElementById('play-btn').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })));
  await page.waitForFunction(() => window.__dopahar && window.__dopahar.zoneManager && window.__dopahar.dialogue && window.__dopahar.stepCycle, null, { timeout: 120000 });
  await page.waitForTimeout(1500); await page.evaluate(() => window.__dopahar.dialogue._advanceFromInput()); await page.waitForTimeout(1500);
  await page.evaluate(forceZones); await page.waitForTimeout(8000);
  const lines = await page.evaluate(() => window.__dopahar.roadLines()), S = [];
  for (const l of lines) for (let i = 0; i + 1 < l.pts.length; i++) { const a = l.pts[i], b = l.pts[i + 1], ax = a.x ?? a[0], az = a.z ?? a[1], bx = b.x ?? b[0], bz = b.z ?? b[1], n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 3)); for (let k = 0; k <= n; k++) S.push([ax + (bx - ax) * k / n, az + (bz - az) * k / n, l.w || 4]); }
  let rs = SEED * 2654435761 >>> 0; const rnd = () => { rs = (rs + 0x6D2B79F5) >>> 0; let t = rs; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const starts = []; for (let i = 0; i < N; i++) { const [sx, sz, w] = S[Math.floor(rnd() * S.length)], a = rnd() * 6.2832, d = Math.sqrt(rnd()) * ((w || 4) / 2 + 1.5); starts.push([sx + Math.cos(a) * d, sz + Math.sin(a) * d, rnd() * 6.2832]); }
  let bad = [], climbs = [];
  if (process.env.CLIMB) { for (let i = 0; i < starts.length; i += CH) climbs = climbs.concat(await page.evaluate(chunk, [starts.slice(i, i + CH), true])); for (const c of climbs.slice(0, 60)) console.log('CLIMBED', JSON.stringify(c)); console.log(`village-cycle-live: ${climbs.length} of ${starts.length} poses climbed above 0.15 m`); await browser.close(); process.exit(climbs.length ? 1 : 0); }
  for (let i = 0; i < starts.length; i += CH) { bad = bad.concat(await page.evaluate(chunk, [starts.slice(i, i + CH)])); console.log(`[live] ${Math.min(starts.length, i + CH)}/${starts.length} poses, frozen so far ${bad.length}`); }
  for (const b of bad.slice(0, 40)) console.log('FROZEN', JSON.stringify(b));
  console.log(`village-cycle-live: ${starts.length} poses over ${S.length} lane samples, ${bad.length} frozen`);
  await browser.close(); process.exitCode = bad.length ? 1 : 0;
} finally { server.kill(); }
