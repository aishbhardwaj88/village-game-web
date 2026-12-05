#!/usr/bin/env node
/**
 * 5 Dec: PEOPLE OUTFIT VARIETY CHECK (node, no GPU). Her bug: far too many villagers in a cream shirt and blue pants. Asserts, on the spawn data the game really produces:
 *   - no single outfit combination (top colour + bottom colour) above 8% of people
 *   - the cream-top + blue-bottom combination below 5%
 *   - at least 25 distinct looks (colour pair + print per half)
 *   - no two neighbouring people of one scene (same tag, within 8 m, next 3 registered) wear the same look
 * Data: (1) SHOP PEOPLE are real: src/kit/shopsPlace.js buildShops on the approved map registers every keeper, vendor and customer through staticPeople.addPeople (real seeds, hints, trades, roles).
 * (2) STANDING CROWDS (bazaarLife, gullyLife, lifeScenes, chaurahaEdges, mainRoadLife, mainRoadFrontage, armFrontage) register at scene build time, which needs a browser, so they are SIMULATED here with
 * the same call (addCapsuleList, the same seed offsets, 40 people each, 8 m spacing, mixed sizes): marked "sim" in the output. (3) WALKERS (men / women / kids bystanders) use their own pure spec
 * functions (manSpec, womanSpec, kidSpec) over the real pool sizes; they are judged by colour family only (no print ids). Exit 1 on any breach; the caps are never loosened.
 * Usage: node tools/people-outfit-check.mjs [--list]
 */
import fs from 'node:fs';
import './missions-node-env.mjs';
globalThis.__DOPAHAR_LAYOUT = 'new';
const U = (p) => new URL(p, import.meta.url);
const map = JSON.parse(fs.readFileSync(U('../docs/layout/approved-map-2026-11-25.json')));
const { buildShops } = await import('../src/kit/shopsPlace.js');
const SP = await import('../src/staticPeople.js');
const { hexFamily, lookKey, comboKey } = await import('../src/peopleOutfits.js');
const { manSpec, WALK_GROUPS: MG } = await import('../src/menBystanders.js');
const { womanSpec, WALK_CFG: WC } = await import('../src/womenBystanders.js');
const { kidSpec, WALK_GROUPS: KG } = await import('../src/kidsBystanders.js');
buildShops(map);
const realN = SP.allSpots().length;
// simulated crowds: same registration call and seed offsets as the scene files
let sx = 0;
for (const [tag, seed0] of [['bazaarLife', 600], ['gullyLife', 800], ['lifeScenes', 700], ['mainRoadFrontage', 900], ['mainRoadLife', 1400], ['armFrontage', 1500], ['chaurahaEdges', 1600]]) {
  const people = []; for (let i = 0; i < 40; i++) people.push({ x: 5000 + sx + i * 8, z: 5000, ry: 0, sy: i % 7 === 3 ? 0.7 : 1, sx: i % 9 === 4 ? 1.2 : 1 });
  SP.addCapsuleList(tag, people, seed0); sx += 400;
}
const all = SP.allSpots(), BK = SP.BASES.map((b) => b.key);
const rows = []; // { combo, look, fam: [top family, bottom family], src }
all.forEach((s, i) => rows.push({ combo: comboKey(s.look), look: lookKey(s.look) + '/' + BK[s.base], fam: [hexFamily(s.look.top) || fam(s.look.topName), hexFamily(s.look.bot) || fam(s.look.botName)], src: i < realN ? 'real' : 'sim' }));
function fam(n) { return ({ offwhite: 'cream', cream: 'cream', indigo: 'blue', sky: 'blue', navy: 'blue', denim: 'blue' })[n] || ''; }
// walkers
const wk = [];
{ let i = 0; for (const g of MG) for (const c of g.men) { const sp = manSpec(i++, c === 'a' ? 'm35' : 'm55'); wk.push([sp.top, sp.bottom, 'p' + sp.pattern]); } }
for (let i = 0; i < WC.count; i++) { const sp = womanSpec(i, i % 2 ? 'w50' : 'w35'); wk.push([sp.saree, sp.blouse, 'p' + sp.pattern]); }
{ let i = 0; for (const g of KG) for (const c of g.kids) { const sp = kidSpec(i++, c === 'g' ? 'girl' : 'boy'); wk.push([sp.top, sp.bottom, 'p' + sp.pattern]); } }
for (const [t, b, p] of wk) rows.push({ combo: `${t}/${b}`, look: `${t}/${b}/${p}`, fam: [hexFamily(t), hexFamily(b)], src: 'walk' });
const N = rows.length, hist = {}; for (const r of rows) hist[r.combo] = (hist[r.combo] || 0) + 1;
const top = Object.entries(hist).sort((a, b) => b[1] - a[1]);
const creamBlue = rows.filter((r) => r.fam[0] === 'cream' && r.fam[1] === 'blue').length, distinct = new Set(rows.map((r) => r.look)).size;
console.log(`people counted ${N}: ${realN} real shop people, ${all.length - realN} simulated standing crowd, ${wk.length} walkers`);
console.log('top 10 combinations (top colour / bottom colour):'); for (const [k, v] of top.slice(0, 10)) console.log(`  ${(100 * v / N).toFixed(1).padStart(5)}%  ${String(v).padStart(3)}  ${k}`);
console.log(`cream top + blue bottom: ${creamBlue} (${(100 * creamBlue / N).toFixed(1)}%)   distinct looks: ${distinct}   distinct combinations: ${top.length}`);
// neighbours
const byTag = new Map(); all.forEach((s) => { if (!byTag.has(s.tag)) byTag.set(s.tag, []); byTag.get(s.tag).push(s); });
let adj = 0; const adjEx = [];
for (const [tag, L] of byTag) for (let i = 0; i < L.length; i++) for (let j = i + 1; j < Math.min(L.length, i + 4); j++) if (Math.hypot(L[i].x - L[j].x, L[i].z - L[j].z) < 8 && L[i].lookKey === L[j].lookKey && L[i].base === L[j].base) { adj++; if (adjEx.length < 3) adjEx.push(`${tag} ${i}/${j} ${L[i].lookKey}`); }
console.log(`neighbouring identical looks: ${adj} ${adjEx.join('; ')}`);
const fails = [];
if (top[0][1] / N >= 0.08) fails.push(`most common combination ${top[0][0]} is ${(100 * top[0][1] / N).toFixed(1)}% (cap 8%)`);
if (creamBlue / N >= 0.05) fails.push(`cream + blue is ${(100 * creamBlue / N).toFixed(1)}% (cap 5%)`);
if (distinct < 25) fails.push(`only ${distinct} distinct looks (need 25)`);
if (adj) fails.push(`${adj} neighbouring pairs wear the same look`);
const noPrint = rows.filter((r) => /\/0\/0\//.test(r.look)).length; console.log(`plain (no print on either half): ${(100 * noPrint / N).toFixed(0)}%`);
if (fails.length) { console.log('FAIL\n  ' + fails.join('\n  ')); process.exit(1); }
console.log('PASS');
