#!/usr/bin/env node
// Keeper outfit check (3 Dec, node, no GPU): every trade id that shops can produce resolves to an outfit or is listed as generic on purpose, every outfit has its 2D sheet name, a
// valid base hint and colours no lighter than #dcd6c6, every outfit is reachable from some trade, shopPlan gives the mapped keeper the outfit's base hint, the cloth mask marks real
// torso / leg vertices on all six bases, and tools/white-lint.mjs passes on the people files plus src/keeperOutfits.js. Usage: node tools/keeper-outfit-check.mjs
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder as ThreeMeshopt } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import './missions-node-env.mjs';
const { OUTFITS, OUTFIT_IDS, TRADE_OUTFIT, outfitFor } = await import('../src/keeperOutfits.js');
const { shopPlan, bakePoses, BASES } = await import('../src/staticPeople.js');
const { tradeOf } = await import('../src/kit/shopsPlace.js');
const fails = [], need = (c, m) => { if (!c) fails.push(m); };
const stock = fs.readFileSync('src/kit/shopsStock.js', 'utf8');
const LIMIT = 0.299 * 0xdc + 0.587 * 0xd6 + 0.114 * 0xc6 + 0.5, HINTS = new Set(['m', 'e', 'w']);
// 1. outfit records
for (const id of OUTFIT_IDS) {
  const o = OUTFITS[id];
  need(/\.(png|jpg)$/.test(o.sheet || ''), `${id}: no sheet name`); need(HINTS.has(o.hint), `${id}: bad hint ${o.hint}`);
  for (const k of ['top', 'bot']) { const h = o[k] || ''; need(/^#[0-9a-f]{6}$/i.test(h), `${id}.${k} not hex`); const [r, g, b] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)); need(!(0.299 * r + 0.587 * g + 0.114 * b > LIMIT && Math.min(r, g, b) >= 150), `${id}.${k} ${h} lighter than #dcd6c6`); }
  need(Object.values(TRADE_OUTFIT).includes(id), `${id}: no trade maps to it`);
}
for (const [t, id] of Object.entries(TRADE_OUTFIT)) need(OUTFITS[id], `trade ${t} -> unknown outfit ${id}`);
// 2. the ten sheets she supplied each resolve from a real name
const names = { halwai: 'Halwai sweets', kirana: 'Kirana store', sabziwala: null, barber: 'Barber', tailor: 'Tailor', milkman: 'Milk dairy', kulfiwala: null, dhobi: null, cyber: 'Cyber cafe', parlour: 'Beauty parlour' };
const ids = new Set(); // every trade id the shop code can emit: tradeOf of name probes + the stockTradeOf return values
for (const m of stock.matchAll(/return '([a-z0-9]+)'/g)) ids.add(m[1]);
for (const n of ['Kirana', 'Sweet shop', 'Tea stall', 'Cloth shop', 'Bank', 'Workshop', 'Seed godown', 'Dhaba', 'General store']) ids.add(tradeOf(n));
const generic = [], mapped = {};
for (const t of [...ids].sort()) { const f = outfitFor(t); if (f) mapped[t] = Object.keys(OUTFITS).find((k) => OUTFITS[k] === f); else generic.push(t); }
for (const [id, nm] of Object.entries(names)) if (nm) { const t = tradeOf(nm), f = outfitFor(t); need(f && OUTFITS[id] === f, `shop name "${nm}" -> trade ${t} -> ${f ? 'wrong outfit' : 'no outfit'} (wanted ${id})`); }
for (const id of ['sabziwala', 'kulfiwala', 'dhobi']) need(Object.entries(TRADE_OUTFIT).some(([, v]) => v === id), `vendor outfit ${id} has no trade alias`);
// 3. keeper base hint follows the outfit
for (const [t, id] of Object.entries(TRADE_OUTFIT)) { const o = { W: 6, D: 8, trade: t, kind: 'gumti', seed: 3 }; const plan = shopPlan('shopHouse', o).concat(shopPlan('kiosk', { ...o, W: 3, D: 2.4 })).filter((p) => p.role === 'keeper' || p.role === 'vendor'); need(plan.length > 0, `trade ${t}: no keeper planned`); for (const p of plan) need(p.hint === OUTFITS[id].hint, `trade ${t}: keeper hint ${p.hint} != outfit ${OUTFITS[id].hint}`); }
// 4. cloth mask on the real bodies
await MeshoptDecoder.ready; await MeshoptEncoder.ready; await ThreeMeshopt.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const maskLine = [];
for (const b of BASES) {
  const d = await io.read(new URL(`../public/assets/models/people_${b.key}_lo.glb`, import.meta.url).pathname), r = d.getRoot();
  for (const t of r.listTextures()) t.dispose();
  for (const m of r.listMaterials()) { m.setBaseColorTexture(null); m.setNormalTexture(null); m.setOcclusionTexture(null); m.setMetallicRoughnessTexture(null); }
  const buf = await io.writeBinary(d);
  const gltf = await new Promise((res, rej) => { const l = new GLTFLoader(); l.setMeshoptDecoder(ThreeMeshopt); l.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), '', res, rej); });
  const { geos } = bakePoses(gltf, b.h), M = geos[0].attributes.cmask, n = M ? M.count : 0;
  let top = 0, bot = 0; for (let i = 0; i < n; i++) { if (M.getX(i) === 1) top++; else if (M.getX(i) === 2) bot++; }
  need(M && top / n > 0.12 && bot / n > 0.05, `${b.key}: cloth mask too small (top ${top}, bottom ${bot} of ${n})`); need(geos[2].attributes.cmask, `${b.key}: seated pose has no cmask`);
  maskLine.push(`${b.key} ${top}/${bot}/${n}`);
}
// 5. white-lint on the people files plus the outfit file
let lint = 'ok'; try { execFileSync('node', ['tools/white-lint.mjs'], { stdio: 'pipe' }); execFileSync('node', ['tools/white-lint.mjs', 'src/keeperOutfits.js', 'src/staticPeople.js'], { stdio: 'pipe' }); } catch (e) { lint = 'FAIL'; fails.push('white-lint: ' + String(e.stdout)); }
console.log('outfits', OUTFIT_IDS.length, '| mapped trades', Object.keys(mapped).length, JSON.stringify(mapped)); console.log('generic (no outfit, on purpose)', generic.join(' ')); console.log('mask top/bottom/total per base:', maskLine.join('; ')); console.log('white-lint', lint);
console.log(fails.length ? 'FAIL\n' + fails.join('\n') : 'ok'); process.exit(fails.length ? 1 : 0);
