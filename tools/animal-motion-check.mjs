#!/usr/bin/env node
// BUG_BASH row 38 (8 Dec): ambient land animals must move naturally. Simulates src/ambientMotion.js (the exact code the game steps) for goat, kid, buffalo, cow, calf and dog,
// 10 minutes at 30 fps, in a test yard with a wall, a pond and a road beside the animals.
// FAILS when: an animal never moves more than 0.3 m in any 60 s of simulated time (static), moves further in one frame than speed*dt*1.5+0.05 m, turns faster than 2 rad/s,
// or ends inside the wall / water / road. Also checks the wiring: ambient goats + buffalo are driven by the wander module, animals within 60 m only, cattle and dogs keep their roamers.
// ROW 50 (8 Dec, legs): the baked scans have rigid legs, so the legs are swung in the vertex shader (src/livestockGait.js). This check also (a) classifies the legs of the real cow / buffalo /
// goat GLBs (four balanced legs, diagonal pairs), (b) runs the exact stepGait over the same 10-minute wander and FAILS when the leg joints stay static while the body moves (total swing < 0.6 rad,
// a walking episode that never swings 0.35 rad), when the legs are not still while the animal stands, when the diagonal pairs are not opposite, or when a hoof on the ground slides (ground speed
// above 0.25x the walking speed; row 62: was |hoof speed| <= 1.35x, which let a hoof slide forward on the ground), and (c) checks the wiring (opt-in gait meshes, shader patch, per-frame attribute writes in ambientAnimals / animals / roadEvents).
// Usage: node tools/animal-motion-check.mjs [--old] [--rigid]   (--rigid = body walks, leg joints never rotate: the row 50 bug; must FAIL)
//        node tools/animal-motion-check.mjs [--old] [--src <dir>]   (--old = the behaviour before 8 Dec: every animal static AND legs rigid; must FAIL)
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
const argv = process.argv, OLD = argv.includes('--old'), RIGID = argv.includes('--rigid'), si = argv.indexOf('--src'), SRC = si > 0 ? argv[si + 1] : 'src';
const LG = await import(pathToFileURL(path.resolve(SRC, 'livestockGait.js')).href).catch(() => null);
const { makeWander, stepWander, AMB_KINDS, AMB } = await import(pathToFileURL(path.resolve(SRC, 'ambientMotion.js')).href);
const fails = [], need = (ok, m) => { if (!ok) fails.push(m); };
// test yard: wall box x 1..3 z -2..2 right beside homes, pond circle r 3 at (-4, 0), road strip |z - 6| < 1.5
const blocked = (x, z) => (x > 0.6 && x < 3.4 && z > -2.4 && z < 2.4) || Math.hypot(x + 4, z) < 3.8 || Math.abs(z - 6) < 2;
const free = (x, z) => !blocked(x, z);
const homes = [[0, 0], [0, 3.6], [-1, -3.5], [0, 8.5], [-7, 2]];
const DT = 1 / 30, FRAMES = 600 * 30, WIN = 60 * 30;
const LEGLEN = { goat: 0.46, kid: 0.46, buffalo: 0.5, cow: 0.47, calf: 0.47, dog: 0.4 }, gaitStats = { n: 0, swing: 0, slide: 0 };
let animals = 0, worstJump = 0, worstTurn = 0;
for (const kind of Object.keys(AMB_KINDS)) for (let h = 0; h < homes.length; h++) {
  let [x, z] = homes[h]; if (blocked(x, z)) { x += (h % 2 ? 1 : -1) * 0; }
  if (blocked(x, z)) continue;
  animals++;
  const w = makeWander(kind, x, z, h, 31 * h + kind.length);
  const sp = AMB_KINDS[kind].speed, id = `${kind}@${homes[h]}`;
  let wx = w.x, wz = w.z, maxD = 0, anyWin = false, ok = true;
  const gs = { gp: h * 1.7, ga: 0 }, legLen = LEGLEN[kind] ?? 0.45, scale = kind === 'kid' ? 0.6 : 1, sign = [1, -1, -1, 1]; // FL, FR, BL, BR (front-left and back-right swing together)
  let prevLift = 1, aMin = 9, aMax = -9, epMax = 0, epMin = 0, epFrames = 0, worstIdle = 0, worstPair = 0, worstSlide = 0, prevA = 0, epDist = 0, wasWalk = false, epBad = 0, episodes = 0;
  for (let f = 0; f < FRAMES; f++) {
    const px = w.x, pz = w.z, py = w.yaw;
    if (!OLD) stepWander(w, DT, free);
    const j = Math.hypot(w.x - px, w.z - pz);
    if (LG && !OLD) {
      if (!RIGID) LG.stepGait(gs, j, w.walking, DT, scale, legLen);
      const ang = sign.map((sg) => LG.legAngle(sg, gs.gp, gs.ga)); // joint rotation of each leg this frame
      aMin = Math.min(aMin, ang[0]); aMax = Math.max(aMax, ang[0]);
      worstPair = Math.max(worstPair, Math.abs(ang[0] - ang[3]), Math.abs(ang[1] - ang[2]), Math.abs(ang[1] - LG.legAngle(1, gs.gp + Math.PI, gs.ga))); // row 62: the two diagonal pairs run half a cycle apart
      if (!w.walking && gs.ga === 0) worstIdle = Math.max(worstIdle, Math.abs(ang[0]));
      else if (!w.walking) worstIdle = Math.max(worstIdle, 0);
      if (w.walking && j > 0) {
        if (!wasWalk) { epMax = -9; epMin = 9; epDist = 0; }
        epDist += j; epMax = Math.max(epMax, ang[0]); epMin = Math.min(epMin, ang[0]);
        // row 62 (8 Dec): a hoof on the ground (no lift) must stay planted: its speed over the ground = body speed - hoof speed back relative to the hip. The old check took |hoof speed| only, so a hoof sliding FORWARD on the ground passed (her 'gliding').
        const back = (ang[0] - prevA) * legLen * scale / DT, v = j / DT; const onGround = LG.legLift ? LG.legLift(1, gs.gp, gs.ga) === 0 && prevLift === 0 : true; if (onGround && v > 0.7 * sp && gs.ga > 0.97 * LG.GAIT_AMP) worstSlide = Math.max(worstSlide, Math.abs(v - back) / v);
      }
      if (wasWalk && !(w.walking && j > 0) && epDist > 1.5) { episodes++; if (epMax - epMin < 0.35) epBad++; } // only walks of 1.5 m+ count (a step that a wall cut short has no stride)
      wasWalk = w.walking && j > 0; prevA = ang[0]; prevLift = LG.legLift ? LG.legLift(1, gs.gp, gs.ga) : 0;
    }
    worstJump = Math.max(worstJump, j / (sp * DT * 1.5 + 0.05));
    if (j > sp * DT * 1.5 + 0.05) need(false, `${id}: jumped ${j.toFixed(3)} m in one frame at frame ${f}`);
    const dy = Math.abs(Math.atan2(Math.sin(w.yaw - py), Math.cos(w.yaw - py))) / DT; worstTurn = Math.max(worstTurn, dy);
    if (dy > AMB.TURN_MAX * 1.001) need(false, `${id}: turned ${dy.toFixed(2)} rad/s at frame ${f}`);
    if (blocked(w.x, w.z)) { if (ok) need(false, `${id}: stood inside wall/water/road at (${w.x.toFixed(2)}, ${w.z.toFixed(2)}) frame ${f}`); ok = false; }
    maxD = Math.max(maxD, Math.hypot(w.x - wx, w.z - wz));
    if ((f + 1) % WIN === 0) { need(maxD > 0.3, `${id}: STATIC, never moved more than 0.3 m during minute ${(f + 1) / WIN} (max ${maxD.toFixed(2)} m)`); wx = w.x; wz = w.z; maxD = 0; }
  }
  need(!blocked(w.x, w.z), `${id}: ends inside wall/water/road`);
  need(aMax - aMin >= 0.6, `${id}: LEG JOINTS STATIC while the body moves (leg swing ${(aMax - aMin).toFixed(2)} rad over 10 min, need >= 0.6)`);
  need(epBad === 0, `${id}: ${epBad} of ${episodes} walks never swung the legs 0.35 rad`);
  need(worstIdle < 0.01, `${id}: legs not still while idle (${worstIdle.toFixed(3)} rad)`);
  need(worstPair < 1e-6, `${id}: diagonal pairs not in step (FL+BR vs FR+BL off by ${worstPair.toFixed(4)} rad)`);
  need(worstSlide <= 0.25, `${id}: a planted hoof slides over the ground at ${worstSlide.toFixed(2)}x the walking speed (must be <= 0.25)`);
  gaitStats.n++; gaitStats.swing = Math.max(gaitStats.swing, aMax - aMin); gaitStats.slide = Math.max(gaitStats.slide, worstSlide);
}
// wiring: what the game actually runs
const rd = (f) => fs.readFileSync(`${SRC}/${f}`, 'utf8');
const NM = rd('natureModels.js'), AA = fs.existsSync(`${SRC}/ambientAnimals.js`) ? rd('ambientAnimals.js') : '', AN = rd('animals.js');
need(/createAmbientAnimals\(root, scene, roamers\)/.test(NM) && /roamers = \{ goat: A2\.goat, buffalo: A2\.buffalo \}/.test(NM), 'natureModels.js does not drive goats and buffalo through createAmbientAnimals (they are static NATURE instances)');
need(/stepWander\(w, dt, set\.gate\)/.test(AA) && /AMB\.NEAR/.test(AA), 'ambientAnimals.js does not step animals with stepWander within AMB.NEAR');
need(/gate: free/.test(AA) && /inWater/.test(AA) && /drawnRoadClearance/.test(AA) && /positionBlocked/.test(AA), 'ambient gate misses water / road / collider checks');
need(!!LG, 'src/livestockGait.js missing: livestock legs are rigid (row 50)');
const RA = rd('realAnimals.js'), RE = rd('roadEvents.js');
need(/gait: true/.test(AA) && /stepGait\(/.test(AA) && /gait\.attr\.needsUpdate = true/.test(AA), 'ambientAnimals.js does not swing goat / buffalo legs (gait mesh + stepGait + attribute upload)');
need(/gait: true/.test(AN) && /stepGait\(/.test(AN) && /gait\.attr\.needsUpdate = true/.test(AN), 'animals.js cattle herd does not swing cow / buffalo legs');
need(/gait: true/.test(RE) && /stepGait\(/.test(RE), 'roadEvents.js goat herd does not swing legs');
need(/patchGaitMaterial/.test(RA) && /customDepthMaterial/.test(RA) && /aGait/.test(RA) && /aLeg/.test(RA), 'realAnimals.js does not attach the leg-swing shader / attributes');
if (LG) need(/begin_vertex/.test(LG.patchGaitMaterial.toString()) && /gaitT\(\)/.test(LG.GAIT_GLSL_HEAD) && /aLeg/.test(LG.GAIT_GLSL_POS + LG.GAIT_GLSL_HEAD), 'leg-swing shader patch is missing its vertex hook');
need(AMB.NEAR >= 60, `AMB.NEAR ${AMB.NEAR} < 60`);
need(Number(/ROAM_NEAR = (\d+)/.exec(AN)?.[1]) >= 60, 'animals.js ROAM_NEAR < 60 (cattle and dogs roam only within 60 m)');
need(/makeRoamer\(mesh, instances/.test(AN) && (AN.match(/makeRoamer\(mesh, instances/g) || []).length >= 2, 'cattle herd or dog pack lost its roamer');
need(/roam: [^]*?pauseMin|pauseMin: \d+/.test(AN), 'roamer pauses missing');
// real GLBs: bake exactly as src/realAnimals.js does (its own source is sliced so the check cannot drift), then classify the legs with the shipped computeLegs
if (LG) {
  globalThis.self ||= globalThis;
  const THREE = await import('three'), { GLTFLoader } = await import('three/examples/jsm/loaders/GLTFLoader.js'), { MeshoptDecoder } = await import('three/examples/jsm/libs/meshopt_decoder.module.js'), { mergeGeometries } = await import('three/examples/jsm/utils/BufferGeometryUtils.js');
  const ra = fs.readFileSync(`${SRC}/realAnimals.js`, 'utf8'), a = ra.indexOf('export const REAL_ANIMALS'), b = ra.indexOf('const cache'), c = ra.indexOf('const _v'), d = ra.indexOf('/** Promise of');
  const mod = new Function('THREE', 'mergeGeometries', 'mipBiasMaterial', 'computeLegs', (ra.slice(a, b) + ra.slice(c, d)).replace('export const', 'const') + ';return { REAL_ANIMALS, bake };')(THREE, mergeGeometries, (m) => m, LG.computeLegs);
  const warn = console.warn; console.warn = () => {}; const err = console.error; console.error = () => {};
  for (const k of ['cow', 'buffalo', 'goat', 'dog']) { // row 61: dogs step too
    const cfg = mod.REAL_ANIMALS[k], buf = fs.readFileSync(`public/assets/${cfg.file}.glb`);
    const g = await new Promise((res, rej) => { const l = new GLTFLoader(); l.setMeshoptDecoder(MeshoptDecoder); l.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), '', res, rej); });
    const m = mod.bake(g, cfg), L = LG.computeLegs(m.geometry.attributes.position.array), tot = L.counts.reduce((x, y) => x + y, 0);
    need(L.counts.every((n) => n >= 0.15 * tot), `${k}: leg classification unbalanced ${JSON.stringify(L.counts)} (four legs needed)`);
    need(tot >= 800, `${k}: only ${tot} leg vertices found`);
    let sgn = 0; for (let i = 0; i < L.aLeg.length; i += 3) sgn += Math.sign(L.aLeg[i]); need(Math.abs(sgn) < 0.05 * tot, `${k}: diagonal pairs unbalanced (${sgn})`);
    gaitStats[k] = L.counts.join('/');
  }
  console.warn = warn; console.error = err;
}
if (fails.length) { console.error(`animal-motion FAIL (${fails.length})\n - ` + [...new Set(fails)].slice(0, 25).join('\n - ')); process.exit(1); }
console.log(`animal-motion OK: ${animals} animals x 10 min @ 30 fps, worst frame step ${(worstJump * 100).toFixed(0)}% of allowance, worst turn ${worstTurn.toFixed(2)} rad/s (cap ${AMB.TURN_MAX}); legs: ${gaitStats.n} animals, max swing ${gaitStats.swing.toFixed(2)} rad, worst hoof slide ${gaitStats.slide.toFixed(2)}x, leg verts cow ${gaitStats.cow} buffalo ${gaitStats.buffalo} goat ${gaitStats.goat} dog ${gaitStats.dog}`);
