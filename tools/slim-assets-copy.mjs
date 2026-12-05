#!/usr/bin/env node
// Copies ONLY the KEEP and FIX slim models (verdicts in docs/asset-evaluation.md) into public/assets/slim/<flat-name>.glb,
// writes public/assets/slim/slim-manifest.json, and adds one licence record + one CREDITS row per file (author/licence read from
// each GLB's asset.extras, all CC BY 4.0). Idempotent. Usage: node tools/slim-assets-copy.mjs [sourceDir]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = process.argv[2] || '/mnt/user-data/uploads/3d models_slim_for_game';
const OUT = path.join(ROOT, 'public/assets/slim');
const src = JSON.parse(fs.readFileSync(path.join(SRC, 'manifest.json'), 'utf8'));
const byPath = new Map(src.models.map((m) => [m.path, m]));
const rows = [];
for (const line of fs.readFileSync(path.join(ROOT, 'docs/asset-evaluation.md'), 'utf8').split('\n')) {
  const c = line.split('|').map((s) => s.trim());
  if (c.length < 8 || !/^(objects|vehicles)\//.test(c[1])) continue;
  if (c[4] === 'KEEP' || c[4] === 'FIX') rows.push({ path: c[1], tier: c[2], mb: Number(c[3]), verdict: c[4], reason: c[5], zone: c[6] });
}
const flat = (p) => p.replace(/^(objects|vehicles)\//, (m) => (m === 'vehicles/' ? 'vehicles/' : '')).replace(/\.glb$/, '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
const names = new Set(), manifest = [], extras = [];
fs.mkdirSync(OUT, { recursive: true });
for (const r of rows) {
  const f = path.join(SRC, r.path);
  if (!fs.existsSync(f)) { console.warn('missing', r.path); continue; }
  const size = fs.statSync(f).size;
  if (size >= 5 * 1024 * 1024) { console.warn('over 5 MB, skipped', r.path); continue; }
  let name = flat(r.path); if (names.has(name)) name += '_2'; names.add(name);
  const buf = fs.readFileSync(f);
  const jl = buf.readUInt32LE(12), json = JSON.parse(buf.slice(20, 20 + jl).toString('utf8'));
  if (!(json.extensionsRequired || []).every((e) => ['EXT_meshopt_compression', 'EXT_texture_webp', 'KHR_mesh_quantization', 'KHR_texture_transform', 'KHR_materials_emissive_strength'].includes(e))) console.warn('unusual extension in', r.path, json.extensionsRequired);
  fs.writeFileSync(path.join(OUT, `${name}.glb`), buf);
  const strip = r.verdict === 'FIX' && /strip|remove|text|brand|logo|marks|panel/i.test(r.reason) && !/^objects\/(animals|crops)\//.test(r.path);
  const m = byPath.get(r.path) || {};
  manifest.push({ name, tier: m.tier || r.tier, zone: r.zone, mb: Math.round(size / 1048.576) / 1000, animated: !!m.animated, verdict: r.verdict, stripTextures: strip, folder: path.dirname(r.path) });
  extras.push({ name, ...(json.asset && json.asset.extras || {}) });
}
manifest.sort((a, b) => a.name.localeCompare(b.name));
fs.writeFileSync(path.join(OUT, 'slim-manifest.json'), JSON.stringify(manifest, null, 1) + '\n');
// licence records + credits rows (replace any earlier slim ones)
const recFile = path.join(ROOT, 'tools/licence-records.json'), rec = JSON.parse(fs.readFileSync(recFile, 'utf8'));
rec.records = rec.records.filter((r) => !(r.match || []).some((m) => m.startsWith('public/assets/slim/')));
const credLines = [];
for (const e of extras) {
  const author = (e.author || 'unknown').replace(/\s*\(https?:[^)]*\)/, ''), title = e.title || e.name, key = `${title} (slim ${e.name})`;
  const ok = /CC-BY-4\.0/.test(e.license || '');
  rec.records.push({ match: [`public/assets/slim/${e.name}.glb`], category: ok ? 'credited' : 'flag', title: `${title} (model, slim batch 5 Dec)`, source: 'Sketchfab', url: e.source || '', author, licence: ok ? 'CC BY 4.0' : (e.license || 'unknown'), creditsKey: key, evidence: 'Licence read from the GLB metadata (CC-BY-4.0); slimmed (meshopt, WebP); placed by src/slimAssets.js with matte materials; FIX files have textures stripped to a plain painted colour at load' });
  credLines.push(`| ${key} | [Sketchfab](${e.source}) | CC BY 4.0 | ${author} | 5 Dec slim batch: licence read from the GLB metadata |`);
}
rec.records = rec.records.filter((r) => !(r.match || []).includes('public/assets/slim/slim-manifest.json'));
rec.records.push({ match: ['public/assets/slim/slim-manifest.json'], category: 'self-made', title: 'Slim model list (data file)', builder: ['tools/slim-assets-copy.mjs'], licence: 'own work (a list of file names)', evidence: 'written by tools/slim-assets-copy.mjs from docs/asset-evaluation.md; contains no third-party content' });
fs.writeFileSync(recFile, JSON.stringify(rec, null, 1) + '\n');
const credFile = path.join(ROOT, 'docs/CREDITS.md');
let cr = fs.readFileSync(credFile, 'utf8').split('\n').filter((l) => !/\| 5 Dec slim batch:/.test(l));
while (cr.length && cr[cr.length - 1] === '') cr.pop();
fs.writeFileSync(credFile, cr.concat(credLines).join('\n') + '\n');
console.log(`copied ${manifest.length} files, ${(manifest.reduce((s, m) => s + m.mb, 0)).toFixed(2)} MB, strip=${manifest.filter((m) => m.stripTextures).length}`);
