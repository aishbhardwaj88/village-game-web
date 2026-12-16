#!/usr/bin/env node
/**
 * 9 Dec (her OK on option B, compare page b586f306): the 10 main characters' 4096 skin ships as KTX2 (ETC1S, with mipmaps)
 * instead of JPEG. Same 4096 size; the GPU keeps it compressed (~21 MB instead of ~85 MB each) and the upload no longer
 * freezes a frame. Runs AFTER tools/char-diet.mjs on dist/, BEFORE tools/gz-models.mjs.
 * The .ktx2 files are made once with KTX-Software's toktx (not needed in CI) and kept in tools/data/hero-ktx2/ together with
 * sources.json = sha256 of the JPEG each was made from. If a character's skin changed since (new Tripo export), that
 * character keeps its JPEG and a warning is printed: re-run toktx (command in sources.json's note below) to refresh it.
 *   toktx --t2 --encode etc1s --clevel 4 --qlevel 255 --genmipmap --assign_oetf srgb <name>.ktx2 <skin>.png
 * Only the skin image's bytes change; every other buffer view (meshopt-compressed geometry, animation) is moved, not touched.
 */
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';

const DIST = process.argv[2] || 'dist';
const DATA = path.resolve(path.dirname(new URL(import.meta.url).pathname), 'data/hero-ktx2');
const SOURCES = JSON.parse(fs.readFileSync(path.join(DATA, 'sources.json'), 'utf8'));
const pad4 = (n) => (n + 3) & ~3;
let done = 0, saved = 0;
for (const name of Object.keys(SOURCES)) {
  const f = path.join(DIST, 'assets/models', `${name}.glb`);
  if (!fs.existsSync(f)) { console.warn(`hero-ktx2: ${name}.glb not in dist, skipped`); continue; }
  const glb = fs.readFileSync(f);
  const jsonLen = glb.readUInt32LE(12), j = JSON.parse(glb.subarray(20, 20 + jsonLen).toString('utf8'));
  const binStart = 20 + jsonLen + 8, binLen = glb.readUInt32LE(20 + jsonLen), bin = glb.subarray(binStart, binStart + binLen);
  let img = -1, best = 0;
  (j.images || []).forEach((im, i) => { const bv = j.bufferViews[im.bufferView]; if (im.mimeType === 'image/jpeg' && bv.byteLength > best) { best = bv.byteLength; img = i; } });
  if (img < 0) { console.warn(`hero-ktx2: ${name} has no JPEG skin, skipped`); continue; }
  const bvi = j.images[img].bufferView, bv = j.bufferViews[bvi], off = bv.byteOffset || 0;
  if ((bv.buffer || 0) !== 0) { console.warn(`hero-ktx2: ${name} skin not in the binary chunk, skipped`); continue; }
  const jpg = bin.subarray(off, off + bv.byteLength);
  if (createHash('sha256').update(jpg).digest('hex') !== SOURCES[name].source) { console.warn(`hero-ktx2: WARNING ${name} skin changed since its .ktx2 was made; JPEG kept. Re-run toktx.`); continue; }
  const ktx = fs.readFileSync(path.join(DATA, `${name}.ktx2`));
  const oldSpan = pad4(bv.byteLength), newSpan = pad4(ktx.length), delta = newSpan - oldSpan;
  const out = Buffer.alloc(binLen + delta);
  bin.copy(out, 0, 0, off); ktx.copy(out, off); bin.copy(out, off + newSpan, off + oldSpan);
  const shift = (o) => { if ((o.buffer || 0) === 0 && (o.byteOffset || 0) > off) o.byteOffset += delta; };
  j.bufferViews.forEach((v, i) => { if (i !== bvi) shift(v); const m = v.extensions && v.extensions.EXT_meshopt_compression; if (m) shift(m); });
  bv.byteLength = ktx.length;
  j.buffers[0].byteLength = out.length;
  j.images[img].mimeType = 'image/ktx2';
  for (const t of j.textures || []) if (t.source === img) { delete t.source; t.extensions = Object.assign(t.extensions || {}, { KHR_texture_basisu: { source: img } }); }
  for (const k of ['extensionsUsed', 'extensionsRequired']) { j[k] = j[k] || []; if (!j[k].includes('KHR_texture_basisu')) j[k].push('KHR_texture_basisu'); }
  let js = Buffer.from(JSON.stringify(j), 'utf8'); js = Buffer.concat([js, Buffer.alloc(pad4(js.length) - js.length, 0x20)]);
  const head = Buffer.alloc(12); head.writeUInt32LE(0x46546c67, 0); head.writeUInt32LE(2, 4);
  const jh = Buffer.alloc(8); jh.writeUInt32LE(js.length, 0); jh.writeUInt32LE(0x4e4f534a, 4);
  const bh = Buffer.alloc(8); bh.writeUInt32LE(out.length, 0); bh.writeUInt32LE(0x004e4942, 4);
  const rest = glb.subarray(binStart + binLen); // any chunk after BIN (none expected)
  const file = Buffer.concat([head, jh, js, bh, out, rest]); file.writeUInt32LE(file.length, 8);
  fs.writeFileSync(f, file); done++; saved += glb.length - file.length;
}
console.log(`hero-ktx2: ${done} skins as KTX2, ${(saved / 1048576).toFixed(1)} MB smaller`);
