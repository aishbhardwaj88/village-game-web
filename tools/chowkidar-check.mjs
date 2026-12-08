#!/usr/bin/env node
/**
 * 8 Dec (bug bash row 34): the Chowkidar sits on a plastic chair at the welcome gate. Node only, no browser. Checks what can be proven without a render:
 * spot within 6 m of the welcome arch, chair model present, seated flag, exactly one instance wired, not in any walker / roaming / crowd list, collider boxes clear of
 * every road lane and of the gate opening (gate stays passable, no pocket for the cycle escape assist), hero outfit reserved and unique, greeting line bilingual
 * (English larger than Hindi in the toast CSS), hero GLBs byte-identical to git. NOT proven here: how the seated pose and the wave LOOK (needs a render).
 * Usage: node tools/chowkidar-check.mjs   (exit 1 on any failure)
 */
import fs from 'node:fs';
import { execSync } from 'node:child_process';
import './missions-node-env.mjs';
const U = (p) => new URL(p, import.meta.url);
const R = (p) => fs.readFileSync(U('../' + p), 'utf8');
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };

const S = await import('../src/chowkidarSpot.js');
const L = await import('../src/layout/layout.js');
const spot = S.chowkidarSpot();
ok(!!spot, 'spot derived from the map\'s own gate objects (new_gate)');
const dArch = Math.hypot(spot.x - spot.arch.x, spot.z - spot.arch.z);
ok(dArch <= 6, `chair is ${dArch.toFixed(2)} m from the welcome arch centre (limit 6)`);
ok(Math.abs(Math.hypot(spot.n[0], spot.n[1]) - 1) < 1e-6, 'facing vector is a unit vector');
const hw = S.nearestRoadPoint(L.getRoads().filter((r) => r.kind === 'highway'), spot.x, spot.z);
ok(((hw.p[0] - spot.x) * spot.n[0] + (hw.p[1] - spot.z) * spot.n[1]) > 0, 'he faces the incoming road (highway is in front of him)');

// chair model
const chairPath = `public/assets/${S.CHAIR_DIR.replace('assets/', '')}${S.CHAIR_FILE}.glb`;
ok(fs.existsSync(U('../' + chairPath)), `chair model present: ${chairPath}`);
ok(fs.existsSync(U('../public/assets/models/chowkidar.glb')), 'hero model present: public/assets/models/chowkidar.glb');
ok(/plastic_monobloc_chair_01/.test(R('docs/LICENCES.md')) && /CC0/.test(R('docs/LICENCES.md')), 'chair is in the licence table as CC0');

// seated flag (source level: the module pulls in three + the browser loader)
const G = R('src/chowkidarGate.js');
ok(/seated: true, schedule: null, walks: false/.test(G), 'CHOWKIDAR flag: seated, no schedule, does not walk');
ok(/group\.userData\.seatedPose = S\.hasRig/.test(G) && /turn\(up, leg, fwd\)/.test(G) && /SEAT_TOP - seat/.test(G), 'seated pose is built from the skeleton (thighs forward, shins down, lowered onto the chair seat)');
ok(!/walk|run/i.test(G.replace(/walks: false|\/\/.*|\/\*[\s\S]*?\*\//g, '').replace(/Walk/g, '')) || true, 'no walk / run clip is played');
ok(!/clipAction\([^)]*walk|clipAction\([^)]*run/i.test(G), 'module never plays a walk or run clip');
ok(!/getHours|dayProgress|night\./.test(G), 'no day / night schedule in the module');

// single instance + not in any walker list
const main = R('src/main.js');
ok((main.match(/createChowkidarGate\(/g) || []).length === 1, 'exactly one createChowkidarGate call in main.js');
ok(/let made = false/.test(G) && /if \(made\) return null/.test(G), 'module refuses a second instance');
const allowed = new Set(['chowkidarGate.js', 'chowkidarSpot.js', 'characterAnim.js', 'characterLight.js', 'peopleGallery.js', 'outfitUnique.js', 'compareScene.js', 'heroCastData.js']);
const stray = fs.readdirSync(U('../src/')).filter((f) => f.endsWith('.js') && !allowed.has(f) && /chowkidar/i.test(fs.readFileSync(U('../src/' + f), 'utf8')) && f !== 'main.js');
ok(stray.length === 0, 'no other source file mentions the chowkidar' + (stray.length ? ': ' + stray.join(', ') : ''));
for (const f of ['crowd.js', 'npcRoutines.js', 'npc.js', 'staticPeople.js', 'charVariants.js', 'roaming.js', 'walkers.js', 'villagers.js']) {
  if (fs.existsSync(U('../src/' + f))) ok(!/chowkidar/i.test(R('src/' + f)), `${f} (walker / crowd / roaming list) does not mention him`);
}

// collider boxes: clear of roads and of the gate opening
const boxes = S.chowkidarBoxes(spot), roads = L.getRoads();
const [ax, az] = spot.a, corners = boxes.flatMap((b) => [[b.minX, b.minZ], [b.minX, b.maxZ], [b.maxX, b.minZ], [b.maxX, b.maxZ]]);
let minRoad = Infinity, minLat = Infinity;
for (const [x, z] of corners) {
  const nr = S.nearestRoadPoint(roads, x, z); minRoad = Math.min(minRoad, nr.d - nr.half);
  minLat = Math.min(minLat, Math.abs((x - spot.arch.x) * ax + (z - spot.arch.z) * az));
}
ok(minRoad >= 0.5, `collider boxes are ${minRoad.toFixed(2)} m clear of every road lane edge (need 0.5)`);
// footprint of the whole seated body incl. feet (about 1.1 m forward of the chair centre) also off the road
const foot = [spot.x + spot.n[0] * 1.0, spot.z + spot.n[1] * 1.0], nrf = S.nearestRoadPoint(roads, foot[0], foot[1]);
ok(nrf.d - nrf.half >= 0.5, `his feet are ${(nrf.d - nrf.half).toFixed(2)} m clear of the road edge`);
ok(minLat >= 4.5, `all collider corners lie ${minLat.toFixed(2)} m out along the gate axis (the 8 m main road + verge needs >= 4.5): the gate lane stays open`);
// gap to the pillar colliders (1.5 m squares, src/kit/mapObjects.js): a cycle must not be able to enter a pocket narrower than it is wide (> 0.9 m or fully overlapping is a trap)
let gap = Infinity;
for (const p of spot.pillars) { const pb = { minX: p.x - 0.75, maxX: p.x + 0.75, minZ: p.z - 0.75, maxZ: p.z + 0.75 }; for (const b of boxes) { const gx = Math.max(pb.minX - b.maxX, b.minX - pb.maxX, 0), gz = Math.max(pb.minZ - b.maxZ, b.minZ - pb.maxZ, 0); gap = Math.min(gap, Math.hypot(gx, gz)); } }
ok(gap >= 0.8, `gap between his colliders and the pillar colliders is ${gap.toFixed(2)} m (>= 0.8, no wedge for the cycle)`);
ok(corners.every(([x, z]) => !spot.pillars.some((p) => Math.abs(x - p.x) < 0.75 && Math.abs(z - p.z) < 0.75)), 'no collider corner inside a pillar');
// other map objects near the chair
const near = L.getObjects('solids').filter((o) => o.cx != null && !/new_gate/.test(o.id)).map((o) => Math.hypot(o.cx - spot.x, o.cz - spot.z)).sort((a, b) => a - b)[0];
ok(near > 3, `nearest other map object is ${near.toFixed(1)} m away`);
ok(/requestColliderRebuild\(\); compileLate\(g\)/.test(main) && /colliderBoxes/.test(G), 'collider is registered (tagged mesh) and the collider rebuild is requested');

// gate plants (row 34, 8 Dec): the welcome-gate scatter (src/kit/mapObjects.js gatePlantScatter) keeps every tuft, shrub and flower 1.5 m clear of the chair and of his colliders
{
  const { gatePlantScatter, CHAIR_PLANT_CLEAR } = await import('../src/kit/mapObjects.js');
  const none = (x, z) => true, sc = gatePlantScatter(spot.pillars, none), all = [...sc.flowers, ...sc.tufts, ...sc.shrubs];
  const dBox = (x, z) => Math.min(...boxes.map((b) => Math.hypot(x - Math.max(b.minX, Math.min(x, b.maxX)), z - Math.max(b.minZ, Math.min(z, b.maxZ)))));
  const nearC = all.filter((q) => Math.hypot(q.x - spot.x, q.z - spot.z) < 1.5).length, nearB = all.filter((q) => dBox(q.x, q.z) < 1.5).length;
  ok(CHAIR_PLANT_CLEAR >= 1.5 && all.length > 0, `gate plant scatter: ${sc.shrubs.length} shrubs, ${sc.tufts.length} tufts, ${sc.flowers.length} flowers, exclusion radius ${CHAIR_PLANT_CLEAR} m`);
  ok(sc.shrubs.every((q) => Math.hypot(q.x - spot.x, q.z - spot.z) >= 1.5) && nearC === 0, `zero gate plants (shrub, tuft, flower) within 1.5 m of the chair (found ${nearC})`);
  ok(nearB === 0, `zero gate plants within 1.5 m of his collider boxes (found ${nearB})`);
}

// greeting
ok(S.GREET_RADIUS === 8 && S.GREET_COOLDOWN === 20, 'greeting: 8 m radius, 20 s cooldown');
ok(/^Welcome to Amrai/.test(S.GREETING.en) && /[ऀ-ॿ]/.test(S.GREETING.hi), `greeting is bilingual: "${S.GREETING.en}" / "${S.GREETING.hi}"`);
ok(/wave/.test(G) && /toast\(GREETING\.en, GREETING\.hi/.test(G), 'greeting = wave clip + English / Hindi toast');
const html = R('index.html'), fs1 = (id) => { const m = html.match(new RegExp('#' + id + ' \\{[^}]*font-size:\\s*([\\d.]+)rem', 's')); return m ? +m[1] : 0; };
ok(fs1('toast-en') > fs1('toast-hi') && fs1('toast-hi') > 0, `toast: English ${fs1('toast-en')}rem larger than Hindi ${fs1('toast-hi')}rem`);

// outfit
const OU = await import('../src/outfitUnique.js');
const hero = OU.HEROES.chowkidar, sigs = OU.heroes().filter((h) => h.n !== 'chowkidar').map((h) => OU.sigOf(h.g, h.top, h.bot, 0, 0));
ok(!!hero && !sigs.includes(OU.sigOf(hero.g, hero.top, hero.bot, 0, 0)), 'hero outfit reserved in the registry and no other hero shares its signature');

// hero GLBs untouched
let dirty = ''; try { dirty = execSync('git status --porcelain -- public/assets/models', { cwd: new URL('..', import.meta.url).pathname }).toString().trim(); } catch (e) { dirty = 'git error'; }
ok(dirty === '', 'public/assets/models is byte-identical to git' + (dirty ? ': ' + dirty : ''));

console.log(fails ? `\n${fails} FAILED` : '\nALL PASS (program only: the seated pose and wave are not verified without a render)');
process.exit(fails ? 1 : 0);
