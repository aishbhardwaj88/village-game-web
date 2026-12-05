#!/usr/bin/env node
// Fake-save check: Continue's spawn comes from the saved x,z (safeSpawn'd) and facing; no save spot -> null (opening point).
globalThis.localStorage = { _d: {}, getItem(k) { return this._d[k] ?? null; }, setItem(k, v) { this._d[k] = String(v); } };
globalThis.window = { location: { search: '' } };
const { saveGame, loadSavedGame, savedSpawn, setPositionProvider, inBuilding } = await import('../src/save.js');
let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log('FAIL', m); } };
setPositionProvider(() => ({ x: 640.5, z: -90.25, yaw: 1.5 }));
saveGame({ questStep: 'not_started', quality: 'high' });
const sg = loadSavedGame();
ok(sg && sg.player && sg.player.x === 640.5 && sg.player.z === -90.25, 'position saved');
ok(sg && sg.yaw === 1.5, 'yaw saved');
const sp = savedSpawn(sg);
ok(sp && !inBuilding(sp.x, sp.z, 0.6), 'spawn clear of buildings');
ok(sp && sp.yaw === 1.5, 'yaw restored');
ok(savedSpawn({ questStep: 'x' }) === null, 'no spot -> null');
console.log(bad ? 'continue-spawn-check FAILED' : 'continue-spawn-check ok', JSON.stringify(sp));
process.exit(bad ? 1 : 0);
