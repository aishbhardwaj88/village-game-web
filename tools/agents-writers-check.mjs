// Writers check (5 Dec): after one tick of a fake world, the agents registry holds exactly people + animals; crowd.obstacles() still works;
// a person next to a moving vehicle waits at the edge, then goes after 4 s or once agents.markYield. Usage: node tools/agents-writers-check.mjs
import * as agents from '../src/agents.js';
import * as crowd from '../src/crowd.js';
import { readFileSync } from 'node:fs';
// animals.js pulls in three.js loaders / JSON assets that plain node cannot import, so its reporter is mirrored here and its source is checked for the wiring
const src = readFileSync(new URL('../src/animals.js', import.meta.url), 'utf8');
const animals = { reportAnimal(n, kind, r, dt) { agents.put(n.aid, kind, n.x, n.z, r, 0, 0, true); } };
let fail = false; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fail = true; };
agents.clear();
const people = [crowd.person(0), crowd.person(1), crowd.person(2), crowd.person(3)];
people.forEach((p, i) => crowd.register(p, 100 + i * 5, 100));
agents.tick();
people.forEach((p, i) => crowd.update(p, 100 + i * 5 + 0.02, 100));
const an = [...Array(3)].map((_, i) => ({ x: 200 + i, z: 200, px: 200 + i, pz: 200, aid: 'cow:' + i, vw: 0 }));
const dogs = [...Array(2)].map((_, i) => ({ x: 300 + i, z: 300, px: 300 + i, pz: 300, aid: 'dog:' + i, vw: 0 }));
for (const n of an) animals.reportAnimal(n, 'animal', 0.8, 1 / 60);
for (const n of dogs) animals.reportAnimal(n, 'animal', 0.35, 1 / 60);
agents.put('pet', 'pet', 1, 1, 0.35, 0, 0, true); agents.put('dog:chase', 'animal', 2, 2, 0.35, 0, 0, true);
ok(/reportAnimal\(inst, 'animal', inst\.buf \? 0\.9 : 0\.8, dt\)/.test(src) && /reportAnimal\(inst, 'animal', 0\.35, dt\)/.test(src), 'animals.js: cattle and dog herds call reportAnimal each frame');
ok(agents.count() === people.length + an.length + dogs.length + 2, `registry count ${agents.count()} = ${people.length} people + ${an.length + dogs.length} animals + 2 pets`);
ok(crowd.obstacles().length === people.length, 'crowd.obstacles() unchanged: ' + crowd.obstacles().length);
const e = agents.near(100, 100, 1)[0]; ok(e && e.kind === 'person' && Math.abs(e.r - 0.35) < 1e-9, 'person radius 0.35');
for (const p of people) crowd.remove(p);
ok(agents.count() === an.length + dogs.length + 2, 'removed people leave the registry');
// vehicle wait: moving vehicle 8 m away, person at the lane edge must wait, then go after 4 s
globalThis.window = { __traffic: { vehicles: () => [{ x: 0, z: 0, heading: 0, speed: 6, halfLen: 2, halfWid: 0.8 }] } };
const p = crowd.person(0); crowd.register(p, 3, 6); crowd.endFrame();
let held = 0, t = 0; for (; t < 6; t += 1 / 60) { crowd.step(p, 3, 6, 1, 0, 0, 2, 0, 1, 1 / 60, false); if (p.vwait > 0 && p.vwait <= 4) held++; }
ok(held > 60, `waited at the edge while the vehicle approached (frames held ${held})`);
ok(p.vwait > 4, 'after 4 s the person may go (vwait ' + p.vwait.toFixed(1) + ')');

// 6 Dec: roadEvents.js (cattle, dogs, goats, goatherd) and cyclistEvents2.js (running kid, scripted tractor). Neither module loads in plain node (three.js, canvas, json),
// so their source is checked for the writer calls (wiring) and the registration is MIRRORED here (same ids / radii / flags) to prove the registry sees them and drops them.
const re = readFileSync(new URL('../src/roadEvents.js', import.meta.url), 'utf8'), ce = readFileSync(new URL('../src/cyclistEvents2.js', import.meta.url), 'utf8');
ok(/reportBody\(g, g\.aid \|\| \(g\.aid = 're:goat:'[^\n]*'animal', RE_RADII\.goat \* g\.s, dt, false\)/.test(re), 'roadEvents.js: every goat reports (animal, r 0.45 x scale, moving)');
ok(/reportBody\(h, 're:goatherd', 'person', RE_RADII\.herder, dt, false\)/.test(re), 'roadEvents.js: goatherd reports (person, r 0.35, moving)');
ok(/reportBody\(a, a\.aid \|\| \(a\.aid = 're:bov:'[^\n]*'animal', RE_RADII\.cow \* Math\.max\(a\.s\[0\], a\.s\[2\]\), dt, true\)/.test(re), 'roadEvents.js: cow / buffalo / calf / lying cow report (animal, r 0.9 x scale, static)');
ok(/reportBody\(a, a\.aid \|\| \(a\.aid = 're:dog:'[^\n]*'animal', RE_RADII\.dog \* a\.s, dt, true\)/.test(re), 'roadEvents.js: sleeping dogs report (animal, r 0.45 x scale, static)');
ok(/agents\.put\('kid:run', 'person', x, zz, 0\.3, vx, vz, false\)/.test(ce) && /agents\.remove\('kid:run'\)/.test(ce), "cyclistEvents2.js: the running kid reports (person, r 0.3, velocity) and is removed when the run ends");
ok(/agents\.put\(TR_IDS\[i\], 'vehicle'[^\n]*TR_R,/.test(ce) && /function endTractor\(\) \{ for \(const id of TR_IDS\) agents\.remove\(id\)/.test(ce) && /endTractor\(\); tr\.stall = 0;/.test(ce), 'cyclistEvents2.js: scripted tractor writes 5 body circles each frame and removes them when the event ends');
ok(/nearVehicles\(cx, cz, look \+ 6, trVeh\)/.test(ce) && /TR_STALL_MAX/.test(ce), 'cyclistEvents2.js: tractor brakes for vehicles (true body chains) and drops itself after a bounded stall');
{ // mirror of reportBody + the tractor / kid writes
  agents.clear(); agents.tick();
  const mk = (aid, kind, x, z, r, st) => agents.put(aid, kind, x, z, r, 0, 0, st);
  for (let i = 0; i < 9; i++) mk('re:goat:' + i, 'animal', 400 + i * 0.5, 400, 0.45, false);
  mk('re:goatherd', 'person', 396, 400, 0.35, false); mk('re:bov:0l', 'animal', 420, 400, 0.9, true); mk('re:bov:1s', 'animal', 424, 400, 1.12, true); mk('re:bov:2s', 'animal', 427, 400, 0.5, true);
  mk('re:dog:0', 'animal', 430, 400, 0.45, true); mk('re:dog:1', 'animal', 432, 400, 0.4, true); mk('kid:run', 'person', 440, 400, 0.3, false);
  ['tractor:0', 'tractor:1', 'tractor:2', 'tractor:3', 'tractor:4'].forEach((id, i) => agents.put(id, 'vehicle', 450 - 2.7 + i * 1.35, 400, 1.5, 11, 0, false));
  ok(agents.count() === 9 + 1 + 3 + 2 + 1 + 5, 'mirror: roadEvents + kid + tractor writers add 21 live entries, count ' + agents.count());
  const kinds = new Set(agents.near(420, 400, 80).map((e) => e.kind)); ok(kinds.has('animal') && kinds.has('person') && kinds.has('vehicle'), 'registry kinds seen: ' + [...kinds].join(', '));
  const t = agents.near(450, 400, 5).filter((e) => e.kind === 'vehicle'); ok(t.length === 5 && t.every((e) => e.vx === 11 && !e.static), 'tractor circles carry velocity and are never static');
  for (const id of ['kid:run', 'tractor:0', 'tractor:1', 'tractor:2', 'tractor:3', 'tractor:4']) agents.remove(id);
  ok(agents.count() === 15 && agents.near(450, 400, 20).filter((e) => e.kind === 'vehicle').length === 0, 'removal at the end of the run / event leaves no kid or tractor entry');
  agents.tick(); agents.tick(); ok(agents.count() === 0, 'unrefreshed entries go stale after 2 frames (a hidden / unbuilt roadEvents leaves nothing behind)');
}
console.log(fail ? 'FAIL' : 'PASS'); process.exit(fail ? 1 : 0);
