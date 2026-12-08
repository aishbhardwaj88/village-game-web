#!/usr/bin/env node
/** 8 Dec 8:30 PM (row 53): a pot on a house platform stands ON it (site y = ground + platform height), never buried so only foliage shows. Node only.
 *  Proves: plantSitesFor gives y = h.y + h.otlaY for strip houses; houses.js passes y/otlaY into NEW_HOUSES; createPropCell places at s.y. `--old` strips the y and must FAIL. */
import fs from 'node:fs';
const R = new URL('../', import.meta.url).pathname;
const { plantSitesFor } = await import(R + 'src/kit/newHouseSites.js');
const OLD = process.argv.includes('--old');
const hs = []; for (let i = 0; i < 40; i++) hs.push({ x: i * 12, z: 0, ry: 0, w: 6.5, d: 8, fz: 3.1, dx0: -0.5, dx1: 0.5, stepD: 0.85, noStrip: false, y: 0.1, otlaY: OLD ? 0 : 0.45 });
const sites = plantSitesFor(hs, null);
const fails = [];
if (sites.length < 40) fails.push('only ' + sites.length + ' platform pots for 40 strip houses (need >= 40, 0-3 each)');
const low = sites.filter((s) => !(s.y >= 0.5)); if (low.length) fails.push(low.length + ' platform pots at y < 0.5 (buried in the platform)');
const src = fs.readFileSync(R + 'src/villageProps.js', 'utf8'); if (!/v\.set\(s\.x, s\.y \|\| 0, s\.z\)/.test(src)) fails.push('createPropCell ignores site y');
const hsrc = fs.readFileSync(R + 'src/kit/houses.js', 'utf8'); if (!/otlaY: e\.info\.otlaY/.test(hsrc)) fails.push('NEW_HOUSES does not carry otlaY');
console.log('platform pots:', sites.length, 'for 40 houses; min y', Math.min(...sites.map((s) => s.y)).toFixed(2));
if (fails.length) { console.log('FAIL\n- ' + fails.join('\n- ')); process.exit(1); } console.log('PASS');
