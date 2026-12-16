#!/usr/bin/env node
/**
 * Content hashes for every raw file in public/assets and public/fonts (25 Nov caching plan, task A).
 * sha1, first 8 hex chars, keyed by the path under public/ ("assets/textures/brick/brick_color.webp").
 * Used by vite.config.js (define __ASSET_H__ + ?v= on the index.html preloads) and by src/assetUrl.js ver().
 * Two builds with one texture changed give exactly one changed ?v=, and a deploy that changes nothing voids no cache.
 *
 * Characters (any .glb with a skin) are rewritten by tools/char-diet.mjs AFTER the build, so their hash also
 * covers the diet recipe version and profile: change the recipe and the characters get a new URL.
 *
 *   node tools/asset-hashes.mjs          # prints the map as JSON
 */
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve, dirname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const PUBLIC = join(ROOT, 'public');
const SKIP_DIRS = new Set(); // textures_candidates is hashed too: src/materials.js SETS lane_v2 / plaster_v2 load it (?matv2=1)
const SKIP_FILES = new Set(['manifest.json']); // regenerated, fetched without ?v=

function walk(dir, out) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    const st = statSync(p);
    if (st.isDirectory()) { if (!SKIP_DIRS.has(name)) walk(p, out); } else if (!SKIP_FILES.has(name)) out.push(p);
  }
  return out;
}

/** The char-diet recipe + profile, read from source so this file never drifts from it. */
function dietSalt() {
  let recipe = 'char-diet-unknown';
  try { recipe = /const RECIPE = '([^']+)'/.exec(readFileSync(join(ROOT, 'tools/char-diet.mjs'), 'utf8'))[1]; } catch { /* keep default */ }
  let profile = process.env.CHAR_PROFILE || '';
  if (!profile) { try { profile = /WEB_QUALITY\s*=\s*'(\w+)'/.exec(readFileSync(join(ROOT, 'src/edition.js'), 'utf8'))[1]; } catch { profile = 'full'; } }
  let kt = ''; try { kt = createHash('sha1').update(readFileSync(join(ROOT, 'tools/data/hero-ktx2/sources.json'))).digest('hex').slice(0, 8); } catch { /* none */ }
  return `${recipe}|${profile}|ktx2:${kt}`; // 9 Dec: hero skins become KTX2 in dist (tools/hero-ktx2.mjs)
}

function hasSkin(buf) {
  if (buf.length < 20 || buf.readUInt32LE(0) !== 0x46546c67) return false;
  const jsonLen = buf.readUInt32LE(12);
  try { const j = JSON.parse(buf.subarray(20, 20 + jsonLen).toString('utf8')); return Array.isArray(j.skins) && j.skins.length > 0; } catch { return false; }
}

export function computeAssetHashes() {
  const salt = dietSalt();
  const map = {};
  const files = [];
  for (const top of ['assets', 'fonts']) { try { walk(join(PUBLIC, top), files); } catch { /* folder missing */ } }
  files.sort();
  for (const f of files) {
    const buf = readFileSync(f);
    const h = createHash('sha1').update(buf);
    if (f.endsWith('.glb') && hasSkin(buf)) h.update(salt);
    const key = relative(PUBLIC, f).split(sep).join('/');
    const hex = h.digest('hex').slice(0, 8);
    map[key] = hex;
    // tools/gz-models.mjs turns every non-skinned .glb into <name>.glb.gz in dist/ (same bytes, gzipped), so the .gz url
    // carries the hash of its source model: same content = same url. Skinned models (characters) stay plain.
    if (f.endsWith('.glb') && buf.readUInt32LE(0) === 0x46546c67) map[key + '.gz'] = hex; // 9 Dec: characters ship gzipped too (tools/gz-models.mjs)
  }
  return map;
}

/** Sorted list of the models that ship gzipped ("assets/x.glb"), derived from a hash map; embedded in the build as __GZ_MODELS__. */
export const gzModelList = (map) => Object.keys(map).filter((k) => k.endsWith('.glb.gz')).map((k) => k.slice(0, -3)).sort();

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const m = computeAssetHashes();
  process.stdout.write(JSON.stringify(m, null, 1) + '\n');
  console.error(`${Object.keys(m).length} files hashed`);
}
