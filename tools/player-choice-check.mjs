#!/usr/bin/env node
/** 4 Dec: character choice check, node only. Save round trip (default man, girl persists through a save and a reload, junk falls back to man)
 *  and the rider mapping (man -> seat_pcycle, girl -> seat_pcycle_w, only that one in the bake queue). node tools/player-choice-check.mjs */
const mem = {};
globalThis.localStorage = { getItem: (k) => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = String(v); }, removeItem: (k) => { delete mem[k]; } };
globalThis.window = { location: { search: '' } };
const { getCharacter, setCharacter, saveGame, loadSavedGame } = await import('../src/save.js');
const { riderKeyFor, normaliseCharacter, CHARACTERS } = await import('../src/playerChoice.js');
let bad = 0; const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) bad++; };
ok(getCharacter() === 'man', 'nothing stored: default man');
ok(riderKeyFor(getCharacter()) === 'seat_pcycle', 'default maps to the man rider');
setCharacter('girl'); ok(getCharacter() === 'girl', 'girl chosen before the first save is remembered');
saveGame({ questStep: 'start', quality: 'high' });
ok(JSON.parse(mem.dopahar_save).character === 'girl', 'first save carries girl');
saveGame({ questStep: 'a', quality: 'high', character: 'girl' }); ok(loadSavedGame().character === 'girl' && getCharacter() === 'girl', 'Continue reads girl back from the save');
setCharacter('man'); ok(loadSavedGame().character === 'man', 'switching to man rewrites the save');
mem.dopahar_save = JSON.stringify({ questStep: 'x', version: 2 }); ok(getCharacter() === 'man', 'old save without a character: man');
mem.dopahar_save = JSON.stringify({ questStep: 'x', character: 'robot' }); ok(getCharacter() === 'man', 'junk value: man');
ok(riderKeyFor('girl') === 'seat_pcycle_w' && riderKeyFor('man') === 'seat_pcycle' && riderKeyFor(undefined) === 'seat_pcycle', 'rider key mapping');
ok(CHARACTERS.length === 2 && CHARACTERS.every((c) => c.en && c.hi), 'two cards, English and Hindi labels');
// queue: only the chosen rider is bound for loading
const THREE = await import('three');
globalThis.document = { createElement: () => ({}) };
const { createVehicleDrivers } = await import('../src/vehicleDrivers.js');
for (const ch of ['man', 'girl']) {
  const regs = []; createVehicleDrivers({ register: (n, s) => regs.push(n), resolveOne: () => new Promise(() => {}) }, { only: ['player_cycle'], player: true, character: ch, slotPrefix: 'p_' });
  await new Promise((r) => setTimeout(r, 50));
  ok(regs.length === 1 && regs[0] === `p_${riderKeyFor(ch)}`, `${ch}: exactly one rider slot registered (${regs.join(',')})`);
}
process.exit(bad ? 1 : 0);
