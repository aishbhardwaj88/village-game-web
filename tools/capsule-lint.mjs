#!/usr/bin/env node
// Capsule people lint (3 Dec): fails when CapsuleGeometry (or the old createNPC capsule) is used in src/ outside the allowlist below.
// Rule: a PERSON is never a capsule (src/staticPeople.js bakes real figures; src/npc.js createNPC now returns one). Capsules are only allowed for things that are not people.
// Usage: node tools/capsule-lint.mjs     exit 1 on any non-allowlisted use. Every allowlist entry has a reason; PEOPLE entries are debts and should reach zero.
import fs from 'node:fs';
import path from 'node:path';
const SRC = new URL('../src/', import.meta.url).pathname;
// file -> { people: true when the capsule still stands for a person (debt), why }
const ALLOW = {
  'peopleGallery.js': { people: false, why: 'review-only page (?people=1): draws the placeholder capsules in red so she can see them; never loaded in the game' },
  'player.js': { people: false, why: 'the player body capsule: hidden by characters.js (the real player model), kept as collision / camera target' },
  'playerCycle.js': { people: false, why: 'finds the player capsule to hide it while cycling' },
  'animals.js': { people: false, why: 'animal bodies, legs, necks, tails' },
  'roadEvents.js': { people: false, why: 'a goat leg (capsule limb), not a person; the herder is a baked figure' },
  'farmSites.js': { people: false, why: 'a gunny sack (squashed rounded pillow) in the mandi' },
  'shopItems.js': { people: false, why: 'a loaf of bread (rounded roll)' },
  'milkCentre.js': { people: false, why: 'milk can body' },
  'standOn.js': { people: false, why: 'a type check that EXCLUDES CapsuleGeometry from standing surfaces' },
};
// createNPC callers: createNPC now returns a baked figure (src/staticPeople.js figureMesh), so these are fine
const CREATE_NPC_OK = new Set(['npc.js', 'main.js', 'farmSites.js', 'animals.js', 'npcRoutines.js', 'characters.js']);
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : e.name.endsWith('.js') ? [path.join(d, e.name)] : []));
const bad = [], seen = {}, debt = [];
for (const f of walk(SRC)) {
  const rel = path.relative(SRC, f), text = fs.readFileSync(f, 'utf8'), lines = text.split('\n');
  lines.forEach((ln, i) => {
    if (/^\s*(\*|\/\*)/.test(ln)) return; // comment block lines
    const code = ln.replace(/\/\/.*$/, '').replace(/\/\*.*?\*\//g, '');
    if (/CapsuleGeometry/.test(code) && !/instanceof|type\s*[!=]==?\s*'CapsuleGeometry'|!==\s*'CapsuleGeometry'/.test(code)) {
      const a = ALLOW[rel] || ALLOW[path.basename(rel)];
      if (!a) bad.push(`${rel}:${i + 1} CapsuleGeometry not allowlisted`); else { (seen[rel] ||= []).push(i + 1); if (a.people && !debt.includes(rel)) debt.push(rel); }
    }
    if (/createNPC\s*\(/.test(code) && !/^\s*export\s+function createNPC/.test(code) && !CREATE_NPC_OK.has(path.basename(rel))) bad.push(`${rel}:${i + 1} createNPC used outside the allowed callers`);
  });
}
console.log('capsule uses by file (allowlisted):'); for (const [f, l] of Object.entries(seen)) console.log(`  ${f} lines ${l.join(',')} ${ALLOW[f].people ? '[PEOPLE DEBT]' : '[not a person]'} ${ALLOW[f].why}`);
console.log(`allowlist entries that are still people (debt): ${debt.length ? debt.join(', ') : 'none'}`);
if (bad.length) { console.log('FAIL:'); bad.forEach((b) => console.log('  ' + b)); process.exit(1); }
console.log('capsule-lint: ok');
