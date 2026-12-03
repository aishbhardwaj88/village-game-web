#!/usr/bin/env node
/**
 * 3 Dec (traffic task 5): bake the fitted seated riders (and 2 standing "owner beside the vehicle" people) to cheap STATIC glb files.
 * Usage: node tools/vehicle-bake.mjs   (starts vite dev, drives ?compare=tvuncle headless, writes public/assets/models/rider_*.glb + rider_manifest.json)
 * The posing is NOT re-implemented: the page runs the real fitRider() (src/compareVehicles.js) and bakeRider() reads the posed skinned vertices
 * (vehicle-local metres, +z nose, +y up, ground y 0, +x left = the compare view's vehicle root frame). Node then welds, decimates to <= 3500 tris,
 * shrinks the map to 512 WebP and writes the GLB. Seat riders also get 2 colour variants (_b, _c) as vertex-colour tints (same texture).
 */
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { writeFileSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import sharp from 'sharp';
import { Document, NodeIO } from '@gltf-transform/core';
import { EXTTextureWebP } from '@gltf-transform/extensions';
import { weld, simplify } from '@gltf-transform/functions';
import { MeshoptSimplifier } from 'meshoptimizer';

const root = resolve(new URL('..', import.meta.url).pathname), OUT = resolve(root, 'public/assets/models'), MAXT = 3500;
const PORT = 5273, BASE = `http://localhost:${PORT}/village-game-web/`;
const wait = async (u) => { for (let i = 0; i < 100; i++) { try { await fetch(u); return; } catch { await new Promise((r) => setTimeout(r, 300)); } } throw new Error('server'); };
const server = spawn('npx', ['vite', '--port', String(PORT), '--strictPort'], { stdio: 'pipe', cwd: root });
const TINT = { b: { 1: [0.55, 0.8, 1.3], 2: [0.7, 0.7, 0.85] }, c: { 1: [0.8, 1.2, 0.7], 2: [1.0, 0.85, 0.7] } };

function normals(pos, idx) {
  const n = new Float32Array(pos.length);
  for (let i = 0; i < idx.length; i += 3) {
    const [a, b, c] = [idx[i] * 3, idx[i + 1] * 3, idx[i + 2] * 3];
    const e1 = [pos[b] - pos[a], pos[b + 1] - pos[a + 1], pos[b + 2] - pos[a + 2]], e2 = [pos[c] - pos[a], pos[c + 1] - pos[a + 1], pos[c + 2] - pos[a + 2]];
    const f = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
    for (const v of [a, b, c]) { n[v] += f[0]; n[v + 1] += f[1]; n[v + 2] += f[2]; }
  }
  for (let i = 0; i < n.length; i += 3) { const l = Math.hypot(n[i], n[i + 1], n[i + 2]) || 1; n[i] /= l; n[i + 1] /= l; n[i + 2] /= l; }
  return n;
}

async function build(bake, variant, ratio) {
  const doc = new Document(); doc.createExtension(EXTTextureWebP).setRequired(true);
  const buf = doc.createBuffer(), mesh = doc.createMesh('rider'), node = doc.createNode('rider').setMesh(mesh), scene = doc.createScene().addChild(node);
  for (const p of bake.prims) {
    const pos = new Float32Array(p.pos), idx = new Uint32Array(p.idx), col = new Float32Array((p.pos.length / 3) * 4).fill(1);
    if (variant) for (let i = 0; i < p.cls.length; i++) { const t = TINT[variant][p.cls[i]]; if (t) { col[i * 4] = t[0]; col[i * 4 + 1] = t[1]; col[i * 4 + 2] = t[2]; } }
    const prim = doc.createPrimitive().setIndices(doc.createAccessor().setType('SCALAR').setArray(idx).setBuffer(buf))
      .setAttribute('POSITION', doc.createAccessor().setType('VEC3').setArray(pos).setBuffer(buf))
      .setAttribute('NORMAL', doc.createAccessor().setType('VEC3').setArray(normals(pos, idx)).setBuffer(buf));
    if (p.uv.length) prim.setAttribute('TEXCOORD_0', doc.createAccessor().setType('VEC2').setArray(new Float32Array(p.uv)).setBuffer(buf));
    if (variant) prim.setAttribute('COLOR_0', doc.createAccessor().setType('VEC4').setArray(col).setBuffer(buf));
    const mat = doc.createMaterial(p.name || 'm').setBaseColorFactor([...p.color, 1]).setRoughnessFactor(Math.max(0.7, p.rough)).setMetallicFactor(0).setDoubleSided(true);
    if (p.tex) {
      let img = sharp(Buffer.from(p.tex.split(',')[1], 'base64')).resize(512, 512); if (p.flipY) img = img.flip();
      const webp = await img.webp({ quality: 80 }).toBuffer();
      mat.setBaseColorTexture(doc.createTexture(p.name || 'tex').setImage(webp).setMimeType('image/webp'));
    }
    mesh.addPrimitive(prim.setMaterial(mat));
  }
  await doc.transform(weld({ tolerance: 0.0005 }));
  if (ratio < 1) await doc.transform(simplify({ simplifier: MeshoptSimplifier, ratio, error: 0.02 }));
  return doc;
}
const tris = (doc) => doc.getRoot().listMeshes().flatMap((m) => m.listPrimitives()).reduce((s, p) => s + p.getIndices().getCount() / 3, 0);

async function emit(name, bake, variants) {
  await MeshoptSimplifier.ready;
  let ratio = 1, doc = await build(bake, null, 1), t0 = tris(doc);
  while (tris(doc) > MAXT && ratio > 0.03) { ratio *= Math.min(0.9, MAXT / tris(doc) * 0.95); doc = await build(bake, null, ratio); }
  const io = new NodeIO().registerExtensions([EXTTextureWebP]), res = {};
  for (const v of [null, ...variants]) {
    const d = v ? await build(bake, v, ratio) : doc, f = resolve(OUT, `rider_${name}${v ? '_' + v : ''}.glb`);
    await io.write(f, d); res[v || 'a'] = { tris: tris(d), kb: Math.round(statSync(f).size / 1024) };
  }
  console.log(name, 'raw tris', t0, '->', res.a.tris, 'ratio', ratio.toFixed(2), JSON.stringify(res));
}

try {
  await wait(BASE);
  const browser = await chromium.launch({ headless: true, executablePath: '/usr/bin/google-chrome', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-gpu-sandbox', '--disable-dev-shm-usage', '--no-sandbox', '--js-flags=--max-old-space-size=4096'] });
  const page = await (await browser.newContext({ serviceWorkers: 'block', viewport: { width: 640, height: 400 } })).newPage();
  page.on('crash', () => console.log('CRASH')); page.on('console', (m) => { if (/error|fail/i.test(m.text()) && !/CONNECTION_REFUSED/.test(m.text())) console.log('con', m.text().slice(0, 200)); }); page.on('pageerror', (e) => console.log('pageerror', e.message));
  await page.goto(`${BASE}?compare=tvuncle`, { waitUntil: 'load' });
  await page.waitForSelector('#start-overlay.ready', { timeout: 60000 }).catch(() => {});
  await page.click('#play-btn').catch(() => {}); await page.waitForTimeout(1500);
  await page.evaluate(() => window.__dopahar && window.__dopahar.dialogue && window.__dopahar.dialogue._advanceFromInput()).catch(() => {});
  const click = (t) => page.evaluate((t) => { const b = [...document.querySelectorAll('button')].find((x) => x.textContent.trim() === t); if (!b) throw new Error('no button ' + t); b.dispatchEvent(new MouseEvent('click', { bubbles: true })); }, t);
  const until = async (fn, arg, ms = 120000) => { const t = Date.now(); while (Date.now() - t < ms) { try { if (await page.evaluate(fn, arg)) return true; } catch (e) { console.log('until:', e.message.slice(0, 80)); } await page.waitForTimeout(1000); } return false; };
  await until(() => !!window.__compare && [...document.querySelectorAll('button')].some((b) => b.textContent.trim() === 'Vehicles'), null, 180000);
  // 1. seated riders on their vehicles
  let ok = false;
  for (let k = 0; k < 6 && !ok; k++) { await click('Vehicles').catch((e) => console.log('click:', e.message.slice(0, 60))); ok = await until(() => { const c = window.__compare.contact(); return c.length === 5 && c.every((x) => x && !x.missing); }, null, 50000); }
  console.log('vehicles ready', ok);
  await page.waitForTimeout(6000);
  await page.evaluate(() => { for (const id of ['cycle']) window.__compare.freezeCrank(id, 0); }); await page.waitForTimeout(2500);
  console.log('contact (cm)', JSON.stringify(await page.evaluate(() => window.__compare.contact())));
  const MAP = { auto: ['auto_rickshaw', []], tractor: ['old_tractor', []], bike: ['motorbike', ['b', 'c']], cycle: ['bicycle', ['b', 'c']], cart: ['bullock_cart', []] };
  const manifest = {};
  for (const [id, [file, vars]] of Object.entries(MAP)) {
    const bake = await page.evaluate((id) => window.__compare.bakeVehicle(id), id);
    if (!bake) { console.log('no bake for', id); continue; }
    manifest[file] = { crankA: bake.crankA ?? null, variants: vars.length ? ['a', ...vars] : ['a'] };
    await emit(file, bake, vars);
  }
  // 2. standing owners (idle pose, vehicle-less): bike rider look + bystander m55
  for (const [btn, key, name] of [['Riders', 'rdr_bike1', 'stand_rider'], ['Men', 'man_m1', 'stand_m55']]) {
    await click(btn); await until((k) => window.__compare.actorKeys().some(([a, acc, vis]) => a === k && acc && vis), key); await page.waitForTimeout(3000);
    const bake = await page.evaluate((k) => window.__compare.bakeActor(k), key);
    if (!bake) { console.log('no bake for', key); continue; }
    manifest[name] = { variants: ['a'] }; await emit(name, bake, name === 'stand_rider' ? ['b', 'c'] : []);
  }
  writeFileSync(resolve(OUT, 'rider_manifest.json'), JSON.stringify(manifest, null, 1));
  await browser.close();
} finally { server.kill(); }
