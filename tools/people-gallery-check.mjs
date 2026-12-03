#!/usr/bin/env node
/**
 * ?people=1 review page check (node, no browser). Enumerates the gallery entries from the SAME tables the page uses (src/peopleGallery.js buildEntries),
 * asserts every referenced file exists under public/assets, that the rider table matches src/vehicleDrivers.js TYPES, that main.js only imports the
 * gallery dynamically behind the flag, then prints the numbered list with counts per group.
 */
import { existsSync, readFileSync } from 'node:fs';
import { buildEntries, GROUPS, RIDER_ON, CAP } from '../src/peopleGallery.js';
import { CHARACTER_BUILDERS } from '../src/characters.js';

const E = buildEntries(), fails = [];
const need = (c, m) => { if (!c) fails.push(m); };
// 1. numbering and ids
E.forEach((e, i) => need(e.n === i + 1, `entry ${i} has number ${e.n}`));
need(new Set(E.map((e) => e.id)).size === E.length, 'duplicate entry ids');
// 2. every referenced file exists
for (const e of E) for (const f of e.files) need(existsSync(`public/assets/${f}`), `#${e.n} ${e.name}: missing public/assets/${f}`);
// 3. the six bystander bases are all present, each capped at CAP looks
const walkers = E.filter((e) => e.group === 'walkers');
for (const b of ['m35', 'm55', 'w35', 'w50', 'girl', 'boy']) { const n = walkers.filter((e) => e.base === b).length; need(n > 0 && n <= CAP, `walker base ${b}: ${n} looks`); }
need(new Set(walkers.map((e) => e.file)).size === 6, 'walkers must use the six bys_* models');
// 4. rider table = vehicleDrivers.js TYPES (+ the tractor extra)
const vd = readFileSync('src/vehicleDrivers.js', 'utf8'), types = {};
for (const m of vd.matchAll(/^\s{2}(\w+): \{ def:.*?riders: \[([^\]]*)\]/gm)) types[m[1]] = m[2].split(',').map((s) => s.trim().replace(/'/g, ''));
for (const [v, keys] of Object.entries(RIDER_ON)) if (v !== 'old_tractor') need(JSON.stringify(types[v]) === JSON.stringify(keys), `RIDER_ON.${v} ${JSON.stringify(keys)} differs from vehicleDrivers TYPES ${JSON.stringify(types[v])}`);
for (const v of Object.keys(types)) need(RIDER_ON[v], `vehicleDrivers TYPES has ${v}, the gallery has no rider entry for it`);
// 5. placeholders: every CHARACTER_BUILDERS key is listed and flagged
const ph = E.filter((e) => e.group === 'placeholders');
for (const k of Object.keys(CHARACTER_BUILDERS)) need(ph.some((e) => e.ph === k && e.placeholder), `placeholder ${k} missing`);
need(ph.every((e) => e.placeholder), 'every placeholder entry must be flagged');
// 6. main.js: dynamic import behind the flag only
const main = readFileSync('src/main.js', 'utf8');
need(!/from ['"]\.\/peopleGallery\.js['"]/.test(main), 'main.js imports peopleGallery.js statically');
need(/get\('people'\) === '1'\) import\('\.\/peopleGallery\.js'\)/.test(main), 'main.js has no flag-guarded dynamic import');
need((main.match(/peopleGallery/g) || []).length === 2, 'main.js mentions peopleGallery more than the one hook (+ comment)');

for (const [g, en] of GROUPS.map((x) => [x[0], x[1]])) {
  const items = E.filter((e) => e.group === g); console.log(`\n== ${en}: ${items.length}`);
  for (const e of items) console.log(`${String(e.n).padStart(3)}. ${e.name}${e.placeholder ? '  [PLACEHOLDER]' : ''}  <- ${e.files.length ? e.files.join(' + ') : 'code'}`);
}
console.log(`\nTotal ${E.length}: ` + GROUPS.map(([g, en]) => `${en} ${E.filter((e) => e.group === g).length}`).join(', '));
const noGlb = ph.filter((e) => CHARACTER_BUILDERS[e.ph] && !existsSync(`public/assets/models/${e.ph}.glb`)).map((e) => e.ph);
console.log(`Stand-ins with no GLB at all yet: ${noGlb.join(', ') || 'none'}`);
if (fails.length) { console.error('\nFAIL:\n- ' + fails.join('\n- ')); process.exit(1); }
console.log('OK');
