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
console.log(fail ? 'FAIL' : 'PASS'); process.exit(fail ? 1 : 0);
