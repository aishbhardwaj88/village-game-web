#!/usr/bin/env node
// BUG_BASH row 38 (8 Dec): ambient land animals must move naturally. Simulates src/ambientMotion.js (the exact code the game steps) for goat, kid, buffalo, cow, calf and dog,
// 10 minutes at 30 fps, in a test yard with a wall, a pond and a road beside the animals.
// FAILS when: an animal never moves more than 0.3 m in any 60 s of simulated time (static), moves further in one frame than speed*dt*1.5+0.05 m, turns faster than 2 rad/s,
// or ends inside the wall / water / road. Also checks the wiring: ambient goats + buffalo are driven by the wander module, animals within 60 m only, cattle and dogs keep their roamers.
// Usage: node tools/animal-motion-check.mjs [--old] [--src <dir>]   (--old = the behaviour before 8 Dec: every animal static; must FAIL)
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
const argv = process.argv, OLD = argv.includes('--old'), si = argv.indexOf('--src'), SRC = si > 0 ? argv[si + 1] : 'src';
const { makeWander, stepWander, AMB_KINDS, AMB } = await import(pathToFileURL(path.resolve(SRC, 'ambientMotion.js')).href);
const fails = [], need = (ok, m) => { if (!ok) fails.push(m); };
// test yard: wall box x 1..3 z -2..2 right beside homes, pond circle r 3 at (-4, 0), road strip |z - 6| < 1.5
const blocked = (x, z) => (x > 0.6 && x < 3.4 && z > -2.4 && z < 2.4) || Math.hypot(x + 4, z) < 3.8 || Math.abs(z - 6) < 2;
const free = (x, z) => !blocked(x, z);
const homes = [[0, 0], [0, 3.6], [-1, -3.5], [0, 8.5], [-7, 2]];
const DT = 1 / 30, FRAMES = 600 * 30, WIN = 60 * 30;
let animals = 0, worstJump = 0, worstTurn = 0;
for (const kind of Object.keys(AMB_KINDS)) for (let h = 0; h < homes.length; h++) {
  let [x, z] = homes[h]; if (blocked(x, z)) { x += (h % 2 ? 1 : -1) * 0; }
  if (blocked(x, z)) continue;
  animals++;
  const w = makeWander(kind, x, z, h, 31 * h + kind.length);
  const sp = AMB_KINDS[kind].speed, id = `${kind}@${homes[h]}`;
  let wx = w.x, wz = w.z, maxD = 0, anyWin = false, ok = true;
  for (let f = 0; f < FRAMES; f++) {
    const px = w.x, pz = w.z, py = w.yaw;
    if (!OLD) stepWander(w, DT, free);
    const j = Math.hypot(w.x - px, w.z - pz);
    worstJump = Math.max(worstJump, j / (sp * DT * 1.5 + 0.05));
    if (j > sp * DT * 1.5 + 0.05) need(false, `${id}: jumped ${j.toFixed(3)} m in one frame at frame ${f}`);
    const dy = Math.abs(Math.atan2(Math.sin(w.yaw - py), Math.cos(w.yaw - py))) / DT; worstTurn = Math.max(worstTurn, dy);
    if (dy > AMB.TURN_MAX * 1.001) need(false, `${id}: turned ${dy.toFixed(2)} rad/s at frame ${f}`);
    if (blocked(w.x, w.z)) { if (ok) need(false, `${id}: stood inside wall/water/road at (${w.x.toFixed(2)}, ${w.z.toFixed(2)}) frame ${f}`); ok = false; }
    maxD = Math.max(maxD, Math.hypot(w.x - wx, w.z - wz));
    if ((f + 1) % WIN === 0) { need(maxD > 0.3, `${id}: STATIC, never moved more than 0.3 m during minute ${(f + 1) / WIN} (max ${maxD.toFixed(2)} m)`); wx = w.x; wz = w.z; maxD = 0; }
  }
  need(!blocked(w.x, w.z), `${id}: ends inside wall/water/road`);
}
// wiring: what the game actually runs
const rd = (f) => fs.readFileSync(`${SRC}/${f}`, 'utf8');
const NM = rd('natureModels.js'), AA = fs.existsSync(`${SRC}/ambientAnimals.js`) ? rd('ambientAnimals.js') : '', AN = rd('animals.js');
need(/createAmbientAnimals\(root, scene, roamers\)/.test(NM) && /roamers = \{ goat: A2\.goat, buffalo: A2\.buffalo \}/.test(NM), 'natureModels.js does not drive goats and buffalo through createAmbientAnimals (they are static NATURE instances)');
need(/stepWander\(w, dt, set\.gate\)/.test(AA) && /AMB\.NEAR/.test(AA), 'ambientAnimals.js does not step animals with stepWander within AMB.NEAR');
need(/gate: free/.test(AA) && /inWater/.test(AA) && /drawnRoadClearance/.test(AA) && /positionBlocked/.test(AA), 'ambient gate misses water / road / collider checks');
need(AMB.NEAR >= 60, `AMB.NEAR ${AMB.NEAR} < 60`);
need(Number(/ROAM_NEAR = (\d+)/.exec(AN)?.[1]) >= 60, 'animals.js ROAM_NEAR < 60 (cattle and dogs roam only within 60 m)');
need(/makeRoamer\(mesh, instances/.test(AN) && (AN.match(/makeRoamer\(mesh, instances/g) || []).length >= 2, 'cattle herd or dog pack lost its roamer');
need(/roam: [^]*?pauseMin|pauseMin: \d+/.test(AN), 'roamer pauses missing');
if (fails.length) { console.error(`animal-motion FAIL (${fails.length})\n - ` + [...new Set(fails)].slice(0, 25).join('\n - ')); process.exit(1); }
console.log(`animal-motion OK: ${animals} animals x 10 min @ 30 fps, worst frame step ${(worstJump * 100).toFixed(0)}% of allowance, worst turn ${worstTurn.toFixed(2)} rad/s (cap ${AMB.TURN_MAX})`);
