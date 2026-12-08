// Fails if src/natureScatterBaked.json differs from a live planScatter run (map changed without re-bake). Fix: node tools/bake-nature-scatter.mjs
import fs from 'node:fs';
const { computePlan } = await import('./bake-nature-scatter.mjs');
const R = new URL('../', import.meta.url).pathname;
const { byKey, stats } = await computePlan();
const live = JSON.stringify({ byKey, stats });
const baked = fs.existsSync(R + 'src/natureScatterBaked.json') ? fs.readFileSync(R + 'src/natureScatterBaked.json', 'utf8') : '';
const same = live === baked;
console.log(same ? `PASS: baked nature scatter matches live planScatter (${Object.keys(byKey).length} keys)` : 'FAIL: src/natureScatterBaked.json is stale or missing. Run: node tools/bake-nature-scatter.mjs');
process.exit(same ? 0 : 1);
