#!/usr/bin/env node
// Q11 (5 Dec, art director): no animal may be built from boxes, spheres, capsules, cylinders or cones. Scans every src file for functions whose
// name says animal (cow, buffalo, bull, calf, goat, dog, monkey, cattle, bovine, animal, peacock, hen, ...) and fails if one builds primitive geometry.
// Never loosen: replace the animal with a real model (src/realAnimals.js) or remove it.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
const ANIMAL = /(cow|buffalo|bullock|\bbull|calf|goat|monkey|\bdog|cattle|bovine|animal|peacock|\bhen|chicken|horse|camel|pigeon|squirrel)/i;
const NOT_ANIMAL = /(cart|extra|herder)/i; // buildBullockCart is a wooden cart, createAnimalsExtra builds the dhobi's washing stone, herderGeometry is a lathi
const PRIM = /new THREE\.(Box|Sphere|Capsule|Cylinder|Cone|Icosahedron|Octahedron|Torus|Dodecahedron)Geometry\(/g;
const FN = /(?:^|\n)\s*(?:export\s+)?(?:async\s+)?function\s+([A-Za-z0-9_$]+)\s*\([^)]*\)\s*\{|(?:^|\n)\s*(?:export\s+)?const\s+([A-Za-z0-9_$]+)\s*=\s*(?:async\s*)?\([^)]*\)\s*=>\s*\{/g;
function walk(d, out = []) { for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) walk(p, out); else if (p.endsWith('.js')) out.push(p); } return out; }
function body(src, i) { let d = 0, j = src.indexOf('{', i); for (let k = j; k < src.length; k++) { if (src[k] === '{') d++; else if (src[k] === '}' && --d === 0) return src.slice(j, k + 1); } return ''; }
let bad = 0, scanned = 0;
for (const f of walk('src')) {
  const src = readFileSync(f, 'utf8'); let m; FN.lastIndex = 0;
  if (/(^animals\.js$|dogrig|dogfollow|zebu|cattle|monkey)/i.test(f.split('/').pop()) && !/realAnimals/.test(f) && (src.match(PRIM) || []).length) { bad++; console.log(`FAIL ${f}: an animal file builds primitive shapes`); }
  while ((m = FN.exec(src))) {
    const name = m[1] || m[2]; if (!ANIMAL.test(name) || NOT_ANIMAL.test(name)) continue; scanned++;
    const hits = body(src, m.index + m[0].length - 1 - (m[0].length - m[0].lastIndexOf('{'))).match(PRIM);
    if (hits) { bad++; console.log(`FAIL ${f}: ${name}() builds ${hits.length} primitive shape(s)`); }
  }
  if (/mesh\.name\s*=\s*'[^']*(cow|buffalo|bull|goat|dog|monkey|cattle)/i.test(src) && PRIM.test(src.replace(/\/\/.*$/gm, '')) && /realAnimalMesh/.test(src) === false && /InstancedMesh\(\s*new THREE\.(Box|Sphere|Capsule)/.test(src)) { bad++; console.log(`FAIL ${f}: animal InstancedMesh on a primitive`); }
}
for (const f of ['public/assets/animals/cow.glb', 'public/assets/animals/buffalo.glb', 'public/assets/models_nature/goat.glb', 'public/assets/animals/dog.glb', 'public/assets/animals/monkey.glb']) { try { statSync(f); } catch { bad++; console.log('FAIL missing real model', f); } }
console.log(`animal-model-check: ${scanned} animal builders scanned, ${bad} failures`);
process.exit(bad ? 1 : 0);
