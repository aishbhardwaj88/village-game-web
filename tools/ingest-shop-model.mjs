#!/usr/bin/env node
/**
 * Ingest one free 3D model for a shop item (kurta, shirt, saree, dupatta, chappal, shoe, bangles, thali, pot, lota, basket, tyre, jar, sack ... any kind in src/shopItems.js).
 * Usage: node tools/ingest-shop-model.mjs <model.glb|.gltf> <kind> "<Title> by <Author>, <CC0 | CC BY 4.0>, <source url>" [--budget 300] [--root <dir>]
 * 1. Shrinks with tools/shrink.js (about 300 triangles, textures 512 px WebP, retried smaller until the file is under 0.3 MB) and refuses NC / ND / SA licences.
 * 2. Copies it to <root>/public/assets/shop_models/<kind>.glb and lists it in that folder's manifest.json (the game reads only what the manifest lists).
 * 3. Appends the credit row to <root>/docs/CREDITS.md and the licence record to <root>/tools/licence-records.json (replaced if the kind was ingested before).
 * 3 Dec stage 1 options: --tex <px> (texture max, default 512; 256 for tiny goods), --maxkb <n> (default 300; props up to 800), --size <metres> (real size of the largest dimension;
 *   stored in the manifest, REQUIRED for kinds that have no procedural item such as mannequin, doormat, backpack), --only <regex> (keep only mesh nodes whose name matches),
 *   --rotx / --roty / --rotz <degrees> (turn the model so it stands y up, toe or front toward +z), --err <n> (simplifier error, default 0.02).
 *   A pre-pass first flattens node transforms into the vertices, drops animations, cameras, normal / roughness / occlusion / emissive textures (the shop atlas reads only base colour)
 *   and centres + scales the model to 1 unit, so the weight is just geometry + one small base colour texture per material.
 * Model conventions: y up, front toward +z, ONE item (scaled to the procedural item's size, centred; hanging kinds hang from their top); no texture is fine; --root is for tests only.
 */
import { readFileSync, writeFileSync, existsSync, mkdirSync, copyFileSync, statSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { resolve, join, dirname, basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';
import { ITEM_KINDS, MODEL_ALIAS } from '../src/shopItems.js';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dequantize, flatten, clearNodeTransform, transformMesh, prune } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';

const HERE = dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2), flag = (n, d) => { const i = args.indexOf(n); if (i < 0) return d; const v = args[i + 1]; args.splice(i, 2); return v; };
const budget0 = parseInt(flag('--budget', '300'), 10), TEX = flag('--tex', '512'), MAXKB = parseInt(flag('--maxkb', '300'), 10), SIZE = parseFloat(flag('--size', '0')) || 0, ONLY = flag('--only', ''), ERR = flag('--err', '0.02'), NONORM = args.includes('--flat') && (args.splice(args.indexOf('--flat'), 1), true);
const ROT = [flag('--rotx', '0'), flag('--roty', '0'), flag('--rotz', '0')].map((v) => (parseFloat(v) * Math.PI) / 180), ROOT = resolve(flag('--root', join(HERE, '..')));
const [input, kind, credit] = args;
const die = (m) => { console.error('ingest-shop-model: ' + m); process.exit(1); };
if (!input || !kind || !credit) die('usage: node tools/ingest-shop-model.mjs <model.glb> <kind> "<Title> by <Author>, <CC0|CC BY 4.0>, <url>" [--budget 300] [--root dir]');
if (!existsSync(input)) die(`no such file: ${input}`);
if (!ITEM_KINDS.includes(kind) && !MODEL_ALIAS[kind]) die(`unknown kind "${kind}". Kinds: ${[...ITEM_KINDS, ...Object.keys(MODEL_ALIAS)].join(', ')}`);

// ---- licence text -> record fields
const lic = /\bCC0\b/i.test(credit) ? 'CC0' : (credit.match(/CC[ -]?BY[ -]?((?:NC|ND|SA)[A-Z-]*)?[ -]?(\d\.\d)?/i) || []);
if (/NC|ND|SA/i.test(lic[1] || '')) die(`licence "${lic[0]}" is not allowed (NC, ND and SA never; only CC0, CC BY 3.0 / 4.0).`);
const licence = lic === 'CC0' ? 'CC0' : lic[0] ? `CC BY ${lic[2] || '4.0'}` : null;
if (!licence || !['CC0', 'CC BY 4.0', 'CC BY 3.0'].includes(licence)) die('the credit text must name the licence: CC0, CC BY 4.0 or CC BY 3.0');
const url = (credit.match(/https?:\/\/[^\s,)]+/) || [''])[0];
const by = credit.match(/^\s*"?([^"]+?)"?\s+by\s+([^,(]+)/i), title = by ? by[1].trim() : basename(input).replace(/\.[^.]+$/, ''), author = by ? by[2].trim() : 'unknown';
const source = !url ? 'unknown' : /sketchfab/.test(url) ? 'Sketchfab' : /polyhaven/.test(url) ? 'Poly Haven' : /poly\.pizza/.test(url) ? 'Poly Pizza' : /ambientcg/.test(url) ? 'ambientCG' : /kenney/.test(url) ? 'Kenney' : new URL(url).hostname;
if (!url) console.warn('warning: no source url in the credit text (CC BY needs one)');

// ---- pre-pass: bake transforms, strip what the atlas never reads, normalise to 1 unit
const prepass = async (src, dst) => {
  await MeshoptDecoder.ready; await MeshoptEncoder.ready;
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
  const doc = await io.read(src), root = doc.getRoot();
  await doc.transform(dequantize());
  root.listAnimations().forEach((a) => a.dispose()); root.listCameras().forEach((c) => c.dispose());
  for (const m of root.listMaterials()) { m.setNormalTexture(null); m.setOcclusionTexture(null); m.setMetallicRoughnessTexture(null); m.setEmissiveTexture(null); }
  const re = ONLY ? new RegExp(ONLY) : null;
  await doc.transform(flatten());
  const seen = new Set();
  for (const n of root.listNodes()) {
    let mesh = n.getMesh(); if (!mesh) continue;
    if (re && !re.test(n.getName() || mesh.getName())) { n.setMesh(null); continue; }
    if (seen.has(mesh)) { mesh = mesh.clone(); n.setMesh(mesh); } seen.add(mesh);
    clearNodeTransform(n);
  }
  await doc.transform(prune());
  const mul = (a, b) => { const o = new Array(16).fill(0); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; };
  const [rx, ry, rz] = ROT, cx = Math.cos(rx), sx = Math.sin(rx), cy = Math.cos(ry), sy = Math.sin(ry), cz = Math.cos(rz), sz = Math.sin(rz);
  const Rx = [1, 0, 0, 0, 0, cx, sx, 0, 0, -sx, cx, 0, 0, 0, 0, 1], Ry = [cy, 0, -sy, 0, 0, 1, 0, 0, sy, 0, cy, 0, 0, 0, 0, 1], Rz = [cz, sz, 0, 0, -sz, cz, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  const R = mul(Ry, mul(Rx, Rz)), meshes = [...new Set(root.listNodes().map((n) => n.getMesh()).filter(Boolean))];
  let mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
  const bb = () => { mn = [1e9, 1e9, 1e9]; mx = [-1e9, -1e9, -1e9]; for (const m of meshes) for (const p of m.listPrimitives()) { const a = p.getAttribute('POSITION'), v = [0, 0, 0]; for (let i = 0; i < a.getCount(); i++) { a.getElement(i, v); for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], v[k]); mx[k] = Math.max(mx[k], v[k]); } } } };
  for (const m of meshes) transformMesh(m, R);
  bb(); const k = 1 / (Math.max(mx[0] - mn[0], mx[1] - mn[1], mx[2] - mn[2]) || 1);
  const N = [k, 0, 0, 0, 0, k, 0, 0, 0, 0, k, 0, -(mn[0] + mx[0]) / 2 * k, -mn[1] * k, -(mn[2] + mx[2]) / 2 * k, 1];
  for (const m of meshes) transformMesh(m, N);
  for (const m of meshes) for (const p of m.listPrimitives()) for (const sem of p.listSemantics()) if (sem !== 'POSITION' && sem !== 'TEXCOORD_0' && !(sem === 'NORMAL' && !NONORM)) p.setAttribute(sem, null); // the game reads position, uv and (unless --flat) normals only; fewer attributes = more welded vertices = lower triangle floor
  await doc.transform(prune());
  await io.write(dst, doc);
};
const work = join(tmpdir(), `shop_model_${process.pid}`); mkdirSync(work, { recursive: true });
const pre = join(work, 'pre.glb'); await prepass(resolve(input), pre);

// ---- shrink until it fits
let budget = budget0, out = join(work, `${kind}.glb`), size = 0, tris = 0, tries = 0;
for (; tries < 5; tries++) {
  const r = spawnSync('node', [join(HERE, 'shrink.js'), pre, out, String(budget), ERR, TEX], { encoding: 'utf8', env: { ...process.env, TEX_Q: String(Math.max(40, 80 - tries * 10)) } });
  if (r.status !== 0) die(`shrink failed:\n${r.stdout}${r.stderr}`);
  size = statSync(out).size; tris = +(r.stdout.match(/\[after\] triangles=(\d+)/) || [0, 0])[1];
  console.log(`try ${tries + 1}: budget ${budget} -> ${tris} triangles, ${(size / 1024).toFixed(0)} KB`);
  if (size <= MAXKB * 1024 && tris <= budget0 * 1.25) break;
  budget = Math.max(60, Math.round(budget * 0.75));
}
if (size > MAXKB * 1024) die(`still ${(size / 1024).toFixed(0)} KB after ${tries} tries; use a simpler model (limit ${MAXKB} KB)`);

// ---- install + manifest
const dir = join(ROOT, 'public/assets/shop_models'); mkdirSync(dir, { recursive: true });
copyFileSync(out, join(dir, `${kind}.glb`));
const mpath = join(dir, 'manifest.json'), mf = existsSync(mpath) ? JSON.parse(readFileSync(mpath, 'utf8')) : { models: {} };
mf.models = { ...(mf.models || {}), [kind]: { tris, bytes: size, licence, title, ...(SIZE ? { size: SIZE } : {}) } };
mf.models = Object.fromEntries(Object.entries(mf.models).sort(([a], [b]) => (a < b ? -1 : 1)));
writeFileSync(mpath, JSON.stringify(mf, null, 1) + '\n');

// ---- credits + licence record
const rel = `public/assets/shop_models/${kind}.glb`, today = new Date().toISOString().slice(0, 10), head = `## Shop model ${kind} (${today}), \`${rel}\``;
const cpath = join(ROOT, 'docs/CREDITS.md'); mkdirSync(dirname(cpath), { recursive: true });
let cred = existsSync(cpath) ? readFileSync(cpath, 'utf8') : '';
cred = cred.replace(new RegExp(`\\n## Shop model ${kind} \\([^\\n]*\\n- [^\\n]*\\n`), '\n'); // re-ingest replaces its own section
cred = cred.replace(/\s*$/, '\n') + `\n${head}\n- "${title}" by ${author}, ${licence}${url ? ` (${url})` : ''}. Shrunk with tools/shrink.js via tools/ingest-shop-model.mjs (${tris} triangles, ${TEX} px WebP, ${(size / 1024).toFixed(0)} KB). ${(MODEL_ALIAS[kind] || [kind]).some((k) => ITEM_KINDS.includes(k)) ? `Replaces the procedural ${(MODEL_ALIAS[kind] || [kind]).join('/')}` : `Display prop ${(MODEL_ALIAS[kind] || [kind]).join('/')}`} in the shops and village.\n`;
writeFileSync(cpath, cred);
const lpath = join(ROOT, 'tools/licence-records.json'); mkdirSync(dirname(lpath), { recursive: true });
const reg = existsSync(lpath) ? JSON.parse(readFileSync(lpath, 'utf8')) : { allowedLicences: ['CC0', 'CC BY 4.0', 'CC BY 3.0'], records: [] };
reg.records = reg.records.filter((r) => !(r.match || []).includes(rel));
reg.records.push({ match: [rel], category: 'credited', title: `Shop model: ${title} (${kind})`, source, url, author, licence, creditsKey: `shop_models/${kind}.glb`, evidence: `CREDITS.md row; shrunk to ${tris} triangles and ${TEX} px WebP by tools/ingest-shop-model.mjs` });
if (!reg.records.some((r) => (r.match || []).includes('public/assets/shop_models/manifest.json'))) reg.records.push({ match: ['public/assets/shop_models/manifest.json'], category: 'self-made', title: 'Shop model list (manifest)', builder: ['tools/ingest-shop-model.mjs'], family: ['manifest'], madeFrom: [], licence: 'own work', evidence: 'Written by tools/ingest-shop-model.mjs; lists which shop item kinds have a real model file' });
writeFileSync(lpath, JSON.stringify(reg, null, 2) + '\n');
console.log(`installed ${rel} (${tris} triangles, ${(size / 1024).toFixed(0)} KB), manifest, CREDITS row and licence record written under ${ROOT}`);
