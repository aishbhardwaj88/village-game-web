#!/usr/bin/env node
/**
 * Ratchet gate for tools/ground-check.js (docs/PARALLEL.md G7). Runs the ground check against the built game (GC_OUTDIR, default
 * dist) and fails when any category (standing / riding x type x sunk / floating) is WORSE than tools/ground-check-baseline.json.
 * Counts may only go down. The checker's own tolerances (2 cm sunk, 3 cm floating) are never touched here.
 *
 *   node tools/ground-check-gate.js            run the check, then compare (about 2-3 minutes)
 *   node tools/ground-check-gate.js --compare  compare tmp/ground-check.json only (no run)
 *   node tools/ground-check-gate.js --update   run, then lower the baseline to the fresh counts (never raises it unless --force)
 *   GC_GATE_SKIP=1                             skip entirely (no browser available)
 * Also available as `npm run check-ground`.
 */
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const BASE = ROOT + 'tools/ground-check-baseline.json';
const OUT = ROOT + 'tmp/ground-check.json';
const args = new Set(process.argv.slice(2));
if (process.env.GC_GATE_SKIP) { console.log('ground-check gate: skipped (GC_GATE_SKIP)'); process.exit(0); }

if (!args.has('--compare')) {
  const env = { ...process.env, GC_OUTDIR: process.env.GC_OUTDIR || 'dist' };
  const r = spawnSync('perl', ['-e', 'alarm 900; exec @ARGV', 'node', 'tools/ground-check.js'], { cwd: ROOT, env, stdio: ['ignore', 'ignore', 'inherit'] });
  if (r.status === 2 || r.status === 142 || r.signal) { console.error('ground-check gate: FAIL, the check did not complete (deadline), so nothing was measured'); process.exit(1); }
}
if (!existsSync(OUT)) { console.error('ground-check gate: FAIL, tmp/ground-check.json missing'); process.exit(1); }
const j = JSON.parse(readFileSync(OUT, 'utf8'));
if (!/complete/.test(j.reason || '')) { console.error(`ground-check gate: FAIL, run was "${j.reason}", not complete`); process.exit(1); }

const fresh = {};
for (const mode of ['standing', 'ride']) for (const [type, c] of Object.entries(j[mode].counts)) { fresh[`${mode}.${type}.sunk`] = c.sunk; fresh[`${mode}.${type}.floating`] = c.floating; }

if (args.has('--update')) {
  const old = existsSync(BASE) ? JSON.parse(readFileSync(BASE, 'utf8')).counts : {};
  const counts = {};
  for (const k of Object.keys(fresh)) counts[k] = args.has('--force') || old[k] === undefined ? fresh[k] : Math.min(old[k], fresh[k]);
  writeFileSync(BASE, JSON.stringify({ note: 'Ratchet baseline for tools/ground-check-gate.js. Counts may only go down; goal is 0 for vehicle, person, animal, cart, pot.', date: j.date, counts }, null, 2) + '\n');
  console.log('ground-check gate: baseline written', BASE);
  process.exit(0);
}
const base = JSON.parse(readFileSync(BASE, 'utf8')).counts;
const bad = [];
for (const [k, n] of Object.entries(fresh)) { const b = base[k] ?? 0; if (n > b) bad.push(`${k}: ${n} > baseline ${b}`); }
const better = Object.entries(fresh).filter(([k, n]) => n < (base[k] ?? 0)).map(([k, n]) => `${k} ${base[k]} -> ${n}`);
if (better.length) console.log('ground-check gate: improved (run with --update to lower the baseline): ' + better.join(', '));
if (bad.length) { console.error('ground-check gate: FAIL\n  ' + bad.join('\n  ') + '\n  see docs/ground-check-*.md and tmp/ground-check.json'); process.exit(1); }
console.log('ground-check gate: OK (no category worse than baseline)');
