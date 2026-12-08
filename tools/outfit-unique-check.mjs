#!/usr/bin/env node
/**
 * 7 Dec (art director, bug bash row 19): NO TWO PEOPLE ANYWHERE MAY WEAR THE SAME CLOTHES. Node only, no browser.
 * Enumerates every person the game spawns, reads their FINAL clothing colours / prints from the live modules, re-derives each outfit signature independently of the registry
 * (garment type + top colour bucket + bottom colour bucket + print id per half, src/outfitUnique.js sigOf) and FAILS if two signatures collide.
 * Also fails when a crowd person (not a keeper) wears the same colour buckets as a named hero, or is within RGB distance 42 of a hero's top AND bottom (heroes: measured from the GLBs, approximate).
 * People counted: (1) shop keepers / vendors / customers: src/kit/shopsPlace.js buildShops on the approved map, real seeds; (2) standing crowds (bazaarLife, gullyLife, lifeScenes, mainRoad*, armFrontage,
 * chaurahaEdges), SIMULATED with the same addCapsuleList call and seed offsets as the scenes (they register at scene build, which needs a browser); (3) walkers: men / women / kids via manSpec,
 * womanSpec, kidSpec for every real walker slot; (4) parked-vehicle owners (up to 60, the owner id space of src/parkedOwners.js); (5) the recoloured driver / rider variants of src/charVariants.js.
 * ALLOWED EXCEPTION, the only one: SCHOOL CHILDREN in the shared school uniform (white shirt, navy / khaki / maroon) are exempt and counted separately. Everyone else must be unique.
 * Registry order: first claim wins, uniqueness holds by construction for any spawn order; this tool re-verifies the final colours. Usage: node tools/outfit-unique-check.mjs [--list]
 */
import fs from 'node:fs';
import './missions-node-env.mjs';
globalThis.__DOPAHAR_LAYOUT = 'new';
const U = (p) => new URL(p, import.meta.url);
const map = JSON.parse(fs.readFileSync(U('../docs/layout/approved-map-2026-11-25.json')));
const OU = await import('../src/outfitUnique.js');
await import('../src/charVariants.js'); // reserves the driver / rider outfits
const { buildShops } = await import('../src/kit/shopsPlace.js');
const SP = await import('../src/staticPeople.js');
const { manSpec, WALK_GROUPS: MG } = await import('../src/menBystanders.js');
const { womanSpec, WALK_CFG: WC } = await import('../src/womenBystanders.js');
const { kidSpec, WALK_GROUPS: KG } = await import('../src/kidsBystanders.js');
const VD = await import('../src/vehicleDrivers.js'); // 8 Dec (row 28): player rider reservation + the live roaming-rider claim used by the running game
const people = []; // { id, garment, top, bot, patT, patB, uniform, keeper, src }
buildShops(map);
const realN = SP.allSpots().length;
let sx = 0;
for (const [tag, seed0] of [['bazaarLife', 600], ['gullyLife', 800], ['lifeScenes', 700], ['mainRoadFrontage', 900], ['mainRoadLife', 1400], ['armFrontage', 1500], ['chaurahaEdges', 1600]]) {
  const list = []; for (let i = 0; i < 40; i++) list.push({ x: 5000 + sx + i * 8, z: 5000, ry: 0, sy: i % 7 === 3 ? 0.7 : 1, sx: i % 9 === 4 ? 1.2 : 1 });
  SP.addCapsuleList(tag, list, seed0); sx += 400;
}
const BK = SP.BASES.map((b) => b.key);
SP.allSpots().forEach((s, i) => people.push({ id: 'static:' + i, garment: BK[s.base], top: s.look.top, bot: s.look.bot, patT: s.look.patT, patB: s.look.patB, uniform: s.outfitSig === 'uniform', keeper: !!s.role && s.outfit >= 0, src: i < realN ? 'shop' : 'crowd' }));
{ let i = 0; for (const g of MG) for (const c of g.men) { const b = c === 'a' ? 'm35' : 'm55', sp = manSpec(i, b); people.push({ id: `man:${b}:${i}`, garment: b, top: sp.top, bot: sp.bottom, patT: sp.pattern, patB: 0, src: 'walker' }); i++; } }
for (let i = 0; i < WC.count; i++) { const b = i % 2 ? 'w50' : 'w35', sp = womanSpec(i, b); people.push({ id: `woman:${b}:${i}`, garment: b, top: sp.saree, bot: sp.blouse, patT: sp.pattern, patB: 0, src: 'walker' }); }
{ let i = 0; for (const g of KG) for (const c of g.kids) { const k = c === 'g' ? 'girl' : 'boy', sp = kidSpec(i, k); people.push({ id: `kid:${k}:${i}`, garment: k === 'girl' ? 'girl8' : 'boy10', top: sp.top, bot: sp.bottom, patT: sp.pattern, patB: 0, uniform: i % 3 === 0, src: 'walker' }); i++; } }
const OB = ['m35', 'm55', 'm35', 'm55', 'm35', 'm55', 'w35', 'w50'];
for (let n = 0; n < 60; n++) { const base = OB[(n * 5 + 3) % OB.length], v = n, i = 11 + v * 5 + (base.endsWith('55') || base === 'w50' ? 2 : 0), man = base.startsWith('m');
  if (man) { const sp = manSpec(i, base, 'owner:'); people.push({ id: `owner:${n}`, garment: base, top: sp.top, bot: sp.bottom, patT: sp.pattern, patB: 0, src: 'owner' }); }
  else { const sp = womanSpec(i, base, 'owner:'); people.push({ id: `owner:${n}`, garment: base, top: sp.saree, bot: sp.blouse, patT: sp.pattern, patB: 0, src: 'owner' }); } }
for (const [id, c] of OU.claimed()) if (/^(driver|seat|rider):/.test(id)) people.push({ id, garment: c.garment, top: c.top, bot: c.bot, patT: c.patT, patB: c.patB, src: 'variant', fixed: true });
const fails0 = [];
// ---- 8 Dec (row 28): sources the first version of this check was blind to ----------------------------------------------------------------
// (6) figureMesh people (NPCs: createNPC, herder, dhobi, the running kid): the real figureMesh() call, one per call site found in src (retired `if (false)` blocks counted too, conservative)
const srcDir = fs.readdirSync(U('../src/')).filter((f) => f.endsWith('.js') && !/^(_|dogRig)/.test(f));
let figSites = 0; for (const f of srcDir) { const t = fs.readFileSync(U('../src/' + f), 'utf8'); if (f === 'staticPeople.js') continue; figSites += (t.match(/\bcreateNPC\(/g) || []).length - (f === 'npc.js' ? 1 : 0) - (f === 'animals.js' ? 1 : 0) + (f === 'npc.js' ? 0 : (t.match(/\bfigureMesh\(/g) || []).length); }
const KINDS_NPC = ['m35', 'm55', 'w50', 'girl8', 'boy10', 'm35', 'm35'];
for (let i = 0; i < figSites + 6; i++) SP.figureMesh(['m', 'e', 'w', 'g', 'b', 'm', 'm'][i % 7], 100 + i * 3);
for (const [id, c] of OU.claimed()) if (/^figure:/.test(id)) people.push({ id, garment: c.garment, top: c.top, bot: c.bot, patT: c.patT, patB: c.patB, src: 'npc-figure' });
// (7) the PLAYER's rider (man = recoloured seat rider, girl = native bys_w35 body): reserved, nobody else may match
for (const [id, c] of OU.claimed()) if (/^player:/.test(id)) people.push({ id, garment: c.garment, top: c.top, bot: c.bot, patT: c.patT, patB: c.patB, src: 'player', fixed: true });
// (8) roaming riders / passengers / respawns: simulate the running game's churn with the REAL claim function (vehicleDrivers.claimRider): MAX_ACTIVE vehicles x (driver + 2 passengers) alive,
// 400 respawns, each one releasing the oldest vehicle's people first (despawn). Every live person is checked against everyone else AT EVERY STEP, so a respawn can never duplicate a live outfit.
const rt = fs.readFileSync(U('../src/roamingTraffic.js'), 'utf8'), MAXA = +(rt.match(/MAX_ACTIVE = (\d+)/) || [])[1], PUMPMAX = (await import('../src/petrolTraffic.js')).PUMP_SPEC.max;
const LIVE_V = MAXA + PUMPMAX, liveQ = []; let roamPeak = 0; const roamFails = [];
const OUc = OU, near = (id, c) => { for (const [oid, o] of OUc.claimed()) if (oid !== id && !o.uniform && o.garment === c.garment && o.patT === c.patT && o.patB === c.patB && (o.sig === c.sig || (OUc.distinctHex(o.top, c.top) < OUc.FAR && OUc.distinctHex(o.bot, c.bot) < OUc.FAR))) return oid; return ''; };
for (let n = 0; n < 400; n++) {
  if (liveQ.length >= LIVE_V) for (const id of liveQ.shift()) OU.releaseOutfit(id); // despawn the oldest vehicle
  const group = []; for (let k = 0; k < 1 + (n % 3); k++) { const r = VD.claimRider(); group.push(r.id); const c = OU.claimed().find(([i]) => i === r.id)[1], o = near(r.id, c); if (o) roamFails.push(`ROAMING ${r.id} matches ${o}`); }
  liveQ.push(group);
}
for (const q of liveQ) for (const id of q) { const c = OU.claimed().find(([i]) => i === id)[1]; people.push({ id, garment: c.garment, top: c.top, bot: c.bot, patT: c.patT, patB: c.patB, src: 'roaming-live', fixed: true }); roamPeak++; }
fails0.push(...roamFails);
// (9) 8 Dec (row 55): the art director saw two cyclists side by side in the SAME teal polo. Rules checked here: (a) no ambient cyclist wears the PLAYER's outfit (bucket match or both halves within FAR),
// (b) any two ambient people within 25 m of each other never share a top+bottom pair (bucket match or both halves within FAR). A line of 14 live cyclists 5 m apart (all inside 25 m of each other)
// plus the player at the head, drawn with the REAL claim function. `--old` replays the pre-row-28 behaviour (every roaming cyclist keeps the one baked seat_cycle outfit, the player copied it) and must FAIL.
{
  const OLD = process.argv.includes('--old'), CV = await import('../src/charVariants.js'), cyc = CV.SEAT_VARIANTS.find((v) => v.id === 'cycle');
  const player = OLD ? { top: cyc.shirt, bot: cyc.trousers } : { top: VD.PLAYER_MAN.shirt, bot: VD.PLAYER_MAN.trousers };
  const line = [{ id: 'player', x: 0, ...player }];
  for (let k = 0; k < 14; k++) { if (OLD) line.push({ id: 'cyc' + k, x: 5 * (k + 1), top: cyc.shirt, bot: cyc.trousers }); else { const r = VD.claimRider(); line.push({ id: r.id, x: 5 * (k + 1), top: r.top, bot: r.bot }); } }
  const same = (a, b) => (OU.bucketOf(a.top) === OU.bucketOf(b.top) && OU.bucketOf(a.bot) === OU.bucketOf(b.bot)) || (OU.distinctHex(a.top, b.top) < OU.FAR && OU.distinctHex(a.bot, b.bot) < OU.FAR);
  let row55 = 0; for (let a = 0; a < line.length; a++) for (let b = a + 1; b < line.length; b++) if (Math.abs(line[a].x - line[b].x) <= 25 && same(line[a], line[b])) { row55++; fails0.push(`ROW55 ${line[a].id} and ${line[b].id} within 25 m wear the same clothes (${line[a].top}/${line[a].bot})`); }
  const hx = (s) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16)), dd = (a, b) => Math.hypot(...hx(a).map((v, i) => v - hx(b)[i]));
  // row 55: a SHIRT close to the player's is a match whatever the trousers
  const pl = line.slice(1).filter((c) => same(c, line[0]) || dd(c.top, line[0].top) < 60).length; if (pl) fails0.push(`ROW55 ${pl} ambient cyclist(s) wear the player's outfit ${player.top}/${player.bot}`);
  console.log(`row 55 (${OLD ? 'OLD behaviour' : 'live code'}): ${line.length} cyclists in 25 m, ${row55} same-outfit pairs, ${pl} match the player`);
  if (OLD) { console.log('FAIL (expected: this is the old behaviour)\n  ' + fails0.slice(0, 6).join('\n  ')); process.exit(1); }
  for (const r of line.slice(1)) OU.releaseOutfit(r.id);
}
// ---- verdict -----------------------------------------------------------------------------------------------------------------------------
const by = new Map(), fails = [...fails0]; let uni = 0;
for (const p of people) {
  if (p.uniform) { uni++; continue; } // the one allowed exception: shared school uniform
  const sig = OU.sigOf(p.garment, p.top, p.bot, p.patT, p.patB); p.sig = sig;
  if (by.has(sig)) fails.push(`COLLISION ${sig}: ${by.get(sig).id} (${by.get(sig).src}) == ${p.id} (${p.src})`); else by.set(sig, p);
}
const dist = (a, b) => { const f = (h) => { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; }, x = f(a), y = f(b); return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]); };
let heroClash = 0;
for (const p of people) {
  if (p.uniform || p.fixed || p.keeper) continue;
  for (const h of OU.heroes()) { if (h.g !== p.garment) continue; const same = OU.bucketOf(p.top) === OU.bucketOf(h.top) && OU.bucketOf(p.bot) === OU.bucketOf(h.bot), near = !h.sheet && dist(p.top, h.top) < 42 && dist(p.bot, h.bot) < 42;
    if (same || near) { heroClash++; fails.push(`HERO CLASH ${p.id} (${p.src}) looks like ${h.n}`); } }
}
let farClash = 0; // colour DISTANCE rule: same garment + same prints, top AND bottom both within FAR of each other = indistinguishable at a glance
{ const L = people.filter((p) => !p.uniform); for (let a = 0; a < L.length; a++) for (let b = a + 1; b < L.length; b++) { const p = L[a], q = L[b]; if (p.garment !== q.garment || p.patT !== q.patT || p.patB !== q.patB) continue;
  if (OU.distinctHex(p.top, q.top) < OU.FAR && OU.distinctHex(p.bot, q.bot) < OU.FAR) { farClash++; fails.push(`TOO SIMILAR ${p.id} (${p.src}) ~ ${q.id} (${q.src})`); } } }
console.log(`colour distance rule (top AND bottom within ${OU.FAR} = clash): ${farClash} clashes`);
const bySrc = {}; for (const p of people) bySrc[p.src] = (bySrc[p.src] || 0) + 1;
console.log(`people counted ${people.length}: ${JSON.stringify(bySrc)}; ${uni} school children in the shared uniform (the one allowed exception)`);
console.log(`distance fallbacks (no FAR) ${OU.stats.noFar}`);
console.log(`unique signatures ${by.size}; heroes reserved ${OU.heroes().length}; hero clashes ${heroClash}`);
if (process.argv.includes('--list')) for (const p of people.slice(0, 40)) console.log(' ', p.id, p.sig || 'uniform');
if (fails.length) { console.log('FAIL (' + fails.length + ')\n  ' + fails.slice(0, 40).join('\n  ')); process.exit(1); }
console.log('PASS: zero collisions');
