/**
 * 3 Dec: ?people=1 review page. ONE page showing EVERY person that goes into the game, so the art director can approve each one from every angle.
 * Review only: loaded by a dynamic import in src/main.js behind the flag, never in normal play. It draws its OWN scene (flat neutral ground disc, neutral light,
 * no village), takes over the game's render loop (the main tick hands over to the returned update function and returns), and loads one person at a time.
 *
 * Who is in it (buildEntries(), pure data, also used by tools/people-gallery-check.mjs):
 *   Walkers      the six bystander models x the looks the crowd actually spawns (pool slots, same specs: manSpec / womanSpec / kidSpec), up to CAP per base
 *   Named        every named character GLB (public/assets/models, the cast of src/gatherScene.js / compareScene.js / characterLOD.js)
 *   Riders       seatrider / autodriver / tractordriver (_lo) seated ON their vehicle by the real fit code (src/vehicleDrivers.js createVehicleDrivers)
 *   Shop people  the baked static figures (src/staticPeople.js bakePoses on people_*_lo.glb): standing and seated, with tints
 *   Placeholders every capsule / code-built stand-in still in the game (src/characters.js CHARACTER_BUILDERS, the player capsule, the dhobi), flagged in red
 * Marks (approved / rejected + note) are saved in localStorage 'dopahar_people_review'.
 * Mirrored (not exported by their files): the crowd's pool-slot to base mapping (menBystanders / kidsBystanders / womenBystanders createXBystanders), the bystander
 * template load (scale, applyCharLight, flatFaceLight, measure), the kids' zeroRootDrift, the roaming vehicle fit (roamingTraffic loadModel), the dhobi capsule shape.
 */
import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { WALK_GROUPS as MEN_GROUPS, MAN_FILES, manSpec, applyMan } from './menBystanders.js';
import { WOMAN_FILES, womanSpec, applyWoman, measure } from './womenBystanders.js';
import { WALK_GROUPS as KID_GROUPS, KID_FILES, kidSpec, applyKid } from './kidsBystanders.js';
import { ANCHORS } from './anchors.js';
import { SEAT_VARIANTS } from './charVariants.js';
import { BASES as SHOP_BASES, TINTS as SHOP_TINTS, SEAT_Y, bakePoses, texwPatch, outfitPatch } from './staticPeople.js';
import { OUTFITS, OUTFIT_IDS } from './keeperOutfits.js';
import { fitLen, footOffsetY, frontFix } from './vehicleFit.js';
import { VEHICLES } from './compareVehicles.js';
import { createVehicleDrivers } from './vehicleDrivers.js';
import { applyCharLight, flatFaceLight } from './characterLight.js';
import { CHARACTER_BUILDERS, createHumanoidAnimator } from './characters.js';
import { fetchModel, getGLTFLoader, assetUrl, exemptModelUrls, holdModelLoads, releaseModelLoads } from './loaders.js';

export const STORE_KEY = 'dopahar_people_review';
export const CAP = 6; // looks shown per bystander base (the pool has up to 9 per base: women 18, men 14, kids 12 in all)
export const GROUPS = [['walkers', 'Walkers', 'राहगीर'], ['named', 'Named', 'नामित पात्र'], ['riders', 'Riders', 'सवार'], ['shop', 'Shop people', 'दुकान के लोग'], ['placeholders', 'Placeholders', 'अस्थायी पुतले']];

// ------------------------------------------------------------------------------------------------------------------------------ entries (pure data)
const NAMES = [['#ffffff', 'white'], ['#ece6d6', 'off-white'], ['#d8cfb4', 'cream'], ['#c9b38a', 'fawn'], ['#a89a80', 'khaki'], ['#8a9a7a', 'sage'], ['#4f9a3a', 'green'], ['#6f8f6a', 'sage green'], ['#2f7d6a', 'teal'], ['#8fb0d0', 'pale blue'], ['#a7b8c8', 'pale blue'], ['#3f5a8a', 'blue'], ['#2a4bb0', 'blue'], ['#1e3a7a', 'navy'], ['#24305a', 'navy'], ['#7a8aa0', 'slate'], ['#a85a4a', 'rust'], ['#b5462c', 'rust'], ['#c23a4a', 'red'], ['#8c1c1c', 'maroon'], ['#7a1f2b', 'maroon'], ['#7a6a8a', 'mauve'], ['#9a7ab8', 'lilac'], ['#6b2f6e', 'purple'], ['#d1357a', 'pink'], ['#e0a020', 'mustard'], ['#e0b030', 'yellow'], ['#d6b24a', 'yellow'], ['#e07a2a', 'orange'], ['#b8a090', 'dusty brown'], ['#6b5a40', 'brown'], ['#5a5a5e', 'grey'], ['#3a3a40', 'dark grey'], ['#3a3a3a', 'dark grey'], ['#1f6f8b', 'teal blue'], ['#5a8fc8', 'sky blue'], ['#d88a5a', 'peach'], ['#c0473a', 'brick red'], ['#4f8a4a', 'green'], ['#7a5aa0', 'violet'], ['#3a4a6a', 'indigo']];
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
export function colourName(hex) {
  if (!hex) return '';
  const c = rgb(hex); let best = '', bd = 1e9;
  for (const [h, n] of NAMES) { const r = rgb(h), d = (r[0] - c[0]) ** 2 + (r[1] - c[1]) ** 2 + (r[2] - c[2]) ** 2; if (d < bd) { bd = d; best = n; } }
  return best;
}
/** crowd pool slot plan, mirrored from createMenBystanders / createKidsBystanders: groups in order, a group is used only when one of its anchors exists */
function slotPlan(groups, key) { let slot = 0; const out = []; for (const G of groups) { const nm = G.at.find((n) => ANCHORS[n]); if (!nm) continue; for (const c of G[key]) out.push({ slot: slot++, c, at: nm }); } return out; }

const NAMED = [['maa', 'Maa', 1.65], ['pitaji', 'Pitaji', 1.85], ['dada', 'Dada', 1.73], ['dadi', 'Dadi', 1.57], ['brother', 'Brother', 1.12], ['sister', 'Sister', 1.47], ['sarpanch', 'Sarpanch', 1.73], ['postman', 'Postman', 1.88], ['teacher', 'Teacher', 1.68], ['parlour_didi', 'Parlour Didi', 1.7],
  ['tvaunty', 'TV Aunty', 1.6], ['tvdaughter', "Aunty's daughter", 1.33], ['tvuncle_sm', 'TV Uncle', 1.72], ['milkman', 'Milkman', 1.65], ['cyberboy', 'Cyber boy', 1.7], ['darzi', 'Darzi (tailor)', 1.6], ['halwai', 'Halwai (sweet maker)', 1.6], ['kirana', 'Kirana (shopkeeper)', 1.65],
  ['pehelwan', 'Pehelwan (wrestler)', 1.88], ['kulfiwala', 'Kulfiwala', 1.7], ['sabziwala', 'Sabziwala', 1.7], ['nai', 'Nai (barber)', 1.72], ['thief', 'Rascal', 1.68], ['bystander', 'Bystander', 1.7], ['chowkidar', 'Chowkidar', 1.7]]; // heights as in compareScene ORDER / main PLAY_FILES
// rider kind per vehicle file, in the order of vehicleDrivers.js TYPES (the check script compares this table with that file); tractor = review-only extra (not in roaming traffic)
export const RIDER_ON = { bicycle: ['seat_cycle', 'seat_bike'], motorbike: ['seat_bike', 'seat_cycle'], moped: ['seat_bike', 'seat_cycle'], auto_rickshaw: ['seat_auto'], tuk_tuk: ['seat_auto'], old_tractor: ['seat_tractor'] };
const VEH_NAME = { bicycle: 'bicycle', motorbike: 'motorbike', moped: 'moped', auto_rickshaw: 'auto', tuk_tuk: 'tuk tuk', old_tractor: 'tractor' };
const SHOP_LABEL = { m35: 'Man 35', m55: 'Man 55', w35: 'Woman 35', w50: 'Woman 50', girl8: 'Girl 8', boy10: 'Boy 10' };
const SHOP_VARIANTS = [{ pose: 0, tint: 0, name: 'standing' }, { pose: 1, tint: 6, name: 'standing 2' }, { pose: 2, tint: 9, name: 'seated' }];
export const PLACEHOLDER_EXTRA = ['player', 'dhobi'];

export function buildEntries() {
  const E = [];
  const add = (group, e) => E.push({ group, ...e });
  // ---- walkers: the crowd's own pool slots, first CAP per base
  const men = slotPlan(MEN_GROUPS, 'men').map((s) => ({ ...s, base: s.c === 'a' ? 'm35' : 'm55' }));
  for (const base of ['m35', 'm55']) for (const s of men.filter((q) => q.base === base).slice(0, CAP)) {
    const sp = manSpec(s.slot, base), f = MAN_FILES[base];
    const look = base === 'm35' ? `${colourName(sp.top)} shirt${sp.pattern ? ' check' : ''}` : `${colourName(sp.top)} kurta`;
    add('walkers', { id: `walker:${base}:${s.slot}`, sub: 'man', base, slot: s.slot, spec: sp, file: f.file, h: f.h, files: [`models/${f.file}.glb`], anims: ['Idle', 'Walk'], name: `Man ${base === 'm35' ? 35 : 55} #${s.slot} ${look}`,
      full: `Man ${base === 'm35' ? 35 : 55}, pool slot ${s.slot} (${s.at}): top ${sp.top} ${colourName(sp.top)}, bottom ${sp.bottom} ${colourName(sp.bottom)}${sp.pattern ? ', check' : ''}${sp.moustache ? ', moustache' : ''}${sp.gamchha ? ', red gamchha' : ''}${sp.watch ? ', watch' : ''}` });
  }
  for (const base of ['w35', 'w50']) for (let i = base === 'w35' ? 0 : 1, n = 0; n < CAP; i += 2, n++) {
    const sp = womanSpec(i, base), f = WOMAN_FILES[base];
    add('walkers', { id: `walker:${base}:${i}`, sub: 'woman', base, slot: i, spec: sp, file: f.file, h: f.h, files: [`models/${f.file}.glb`], anims: ['Idle', 'Walk'], name: `Woman ${base === 'w35' ? 35 : 50} #${i} ${colourName(sp.saree)} saree`,
      full: `Woman ${base === 'w35' ? 35 : 50}, pool slot ${i}: saree ${sp.saree} ${colourName(sp.saree)}, blouse ${sp.blouse} ${colourName(sp.blouse)}, border ${colourName(sp.border)}${sp.gajra ? ', gajra' : ''}${sp.bangles ? ', bangles' : ''}${sp.nosePin ? ', nose pin' : ''}` });
  }
  const kids = slotPlan(KID_GROUPS, 'kids').map((s) => ({ ...s, kind: s.c === 'g' ? 'girl' : 'boy' }));
  for (const kind of ['girl', 'boy']) for (const s of kids.filter((q) => q.kind === kind).slice(0, CAP)) {
    const sp = kidSpec(s.slot, kind), f = KID_FILES[kind], school = sp.top === '#dcd6c6';
    add('walkers', { id: `walker:${kind}:${s.slot}`, sub: 'kid', base: kind, slot: s.slot, spec: sp, file: f.file, h: f.h, files: [`models/${f.file}.glb`], anims: ['Idle', 'Walk', 'Run'], name: `${kind === 'girl' ? 'Girl 8' : 'Boy 10'} #${s.slot} ${school ? 'school uniform' : `${colourName(sp.top)} ${kind === 'girl' ? 'frock' : 'shirt'}`}`,
      full: `${kind === 'girl' ? 'Girl 8' : 'Boy 10'}, pool slot ${s.slot} (${s.at}): top ${sp.top} ${colourName(sp.top)}, bottom ${sp.bottom} ${colourName(sp.bottom)}${school ? ', school' : ''}${sp.bag ? ', school bag' : ''}` });
  }
  // ---- named characters
  for (const [file, label, h] of NAMED) add('named', { id: `named:${file}`, sub: 'named', file, h, files: [`models/${file}.glb`], anims: ['Idle', 'Walk', 'Run'], name: label, full: `${label} (${file}.glb, nominal height ${h} m)` });
  // ---- seated riders on their vehicle
  for (const [veh, keys] of Object.entries(RIDER_ON)) keys.forEach((key, j) => {
    const sv = SEAT_VARIANTS.find((s) => `seat_${s.id}` === key), rf = sv.file || 'seatrider';
    add('riders', { id: `rider:${veh}:${key}`, sub: 'rider', veh, key, pick: j, file: `${rf}_lo`, h: sv.h, files: [`models/${rf}_lo.glb`, `models/${rf}.glb`, `vehicles_free/${veh}.glb`], anims: [], name: `${sv.label.replace(/ RIDER| DRIVER/, '').toLowerCase().replace(/^./, (c) => c.toUpperCase())} ${/DRIVER/.test(sv.label) ? 'driver' : 'rider'} on ${VEH_NAME[veh]}`,
      full: `${sv.label} (${rf}_lo.glb, shirt ${sv.shirt || 'native'}) seated on ${veh}.glb by src/vehicleDrivers.js${veh === 'old_tractor' ? ' (tractor rider: review only, same fit code, not in roaming traffic)' : ''}` });
  });
  // ---- shop people: baked static figures
  for (const b of SHOP_BASES) for (const v of SHOP_VARIANTS) add('shop', { id: `shop:${b.key}:${v.name}`, sub: 'shop', base: b.key, h: b.h, pose: v.pose, tint: v.tint, file: `people_${b.key}_lo`, files: [`models/people_${b.key}_lo.glb`], anims: [], name: `Shop ${SHOP_LABEL[b.key]} ${v.name}`,
    full: `Baked static figure ${SHOP_LABEL[b.key]} (people_${b.key}_lo.glb), ${v.name}, tint ${SHOP_TINTS[v.tint]} (#${v.tint + 1} of ${SHOP_TINTS.length}), used for keepers, vendors, customers and crowds${v.pose === 2 ? '; the stool is only a prop' : ''}` });
  // ---- shop keeper outfits (3 Dec): one standing figure per trade, labelled with its 2D sheet (reference only, likeness approximate)
  for (const id of OUTFIT_IDS) { const o = OUTFITS[id], bk = o.hint === 'w' ? SHOP_BASES.find((q) => q.key === 'w35') : o.hint === 'e' ? SHOP_BASES.find((q) => q.key === 'm55') : SHOP_BASES.find((q) => q.key === 'm35');
    add('shop', { id: `shop:outfit:${id}`, sub: 'shop', base: bk.key, h: bk.h, pose: 0, tint: 0, outfit: id, file: `people_${bk.key}_lo`, files: [`models/people_${bk.key}_lo.glb`], anims: [], name: `Keeper ${id} (sheet: ${o.sheet})`,
      full: `Keeper outfit "${id}" on ${SHOP_LABEL[bk.key]}: ${o.note}. 2D sheet: ${o.sheet} (Characters V1/people/villagers, reference only). Top ${o.top}, bottom ${o.bot}. Likeness is approximate: collars, aprons, towels, turbans and props are not modelled` }); }
  // ---- placeholders (capsule / code-built stand-ins)
  add('placeholders', { id: 'placeholder:player', sub: 'placeholder', ph: 'player', h: 2, files: [], anims: [], placeholder: true, name: 'Player on foot (capsule)', full: 'The player on foot is still a capsule (src/player.js createPlayer), 2.0 m' });
  for (const key of Object.keys(CHARACTER_BUILDERS)) add('placeholders', { id: `placeholder:${key}`, sub: 'placeholder', ph: key, h: 1.7, files: [], anims: ['Idle', 'Walk'], placeholder: true, name: `Stand-in ${key.replace(/_/g, ' ')}`, full: `Code-built stand-in (src/characters.js CHARACTER_BUILDERS.${key}); characters are parked, so this is what plays until they are unparked` });
  add('placeholders', { id: 'placeholder:dhobi', sub: 'placeholder', ph: 'dhobi', h: 1.2, files: [], anims: [], placeholder: true, name: 'Dhobi at the pond (capsule)', full: 'Dhobi on the pond bank (src/animalsExtra.js dhobiGeometry), capsule body; shape mirrored here' });
  E.forEach((e, i) => { e.n = i + 1; });
  return E;
}

// ------------------------------------------------------------------------------------------------------------------------------ model builders (browser only)
const parseGlb = async (path) => { const url = assetUrl(path); exemptModelUrls.add(url); return getGLTFLoader().parseAsync(await fetchModel(url), url.slice(0, url.lastIndexOf('/') + 1)); };
const tplCache = new Map(); // file -> Promise<{ root, clips }>, kept for the whole session (one parse per file)

function zeroRootDrift(clips) { // mirrored from kidsBystanders.js
  const ref = clips.find((c) => /idle/i.test(c.name)); if (!ref) return;
  const hp = (c) => c.tracks.find((t) => /Hips\.position$/.test(t.name)), r0 = hp(ref); if (!r0) return;
  for (const c of clips) { const t = hp(c); if (!t || t === r0) continue; const v = t.values; for (let i = 0; i + 2 < v.length; i += 3) { v[i] = r0.values[0]; v[i + 2] = r0.values[2]; } }
}
function bystanderTemplate(file, h) { // mirrored from the load() of the three bystander files: same scale, character light, flat face, measure
  if (tplCache.has(file)) return tplCache.get(file);
  const p = (async () => {
    const g = await parseGlb(`assets/models/${file}.glb`), root = g.scene;
    root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; [].concat(o.material).forEach(applyCharLight); } });
    root.updateMatrixWorld(true); const box = new THREE.Box3().setFromObject(root), k = h / (box.max.y - box.min.y);
    root.scale.setScalar(k); root.position.y = -box.min.y * k; root.updateMatrixWorld(true);
    flatFaceLight(root, file); measure(root); if (/girl|boy/.test(file)) zeroRootDrift(g.animations);
    return { root, clips: g.animations };
  })();
  tplCache.set(file, p); return p;
}
function namedTemplate(file, h) { // what assetSlots does for a rigged character slot {w 2.4, h, d 2.4}: fit by height, centre x/z, feet on y 0, character light, flat face
  const key = `named:${file}`; if (tplCache.has(key)) return tplCache.get(key);
  const p = (async () => {
    const g = await parseGlb(`assets/models/${file}.glb`), src = g.scene; src.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(src), size = box.getSize(new THREE.Vector3()), s = Math.min(2.4 / size.x, h / size.y, 2.4 / size.z);
    if (isFinite(s) && s > 0) src.scale.setScalar(s);
    const gb = new THREE.Box3().setFromObject(src); src.position.x -= (gb.min.x + gb.max.x) / 2; src.position.z -= (gb.min.z + gb.max.z) / 2; src.position.y -= gb.min.y;
    src.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; [].concat(o.material).forEach(applyCharLight); } });
    flatFaceLight(src, file); return { root: src, clips: g.animations };
  })();
  tplCache.set(key, p); return p;
}
const countTris = (root) => { let n = 0; root.traverse((o) => { if (o.isMesh && o.visible && o.geometry) n += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; }); return Math.round(n); };
function noCull(root) { root.traverse((o) => { o.frustumCulled = false; }); }
function clipsAnim(root, clips) {
  const mixer = new THREE.AnimationMixer(root), find = { Idle: /idle/i, Walk: /walk/i, Run: /(^|_)run/i }, act = {};
  for (const [n, re] of Object.entries(find)) { const c = clips.find((q) => re.test(q.name)); if (c) act[n] = mixer.clipAction(c); }
  let cur = null;
  const set = (n) => { const a = act[n] || act.Idle; if (!a || a === cur) return; if (cur) cur.stop(); a.reset().play(); cur = a; };
  set('Idle'); mixer.update(0);
  return { mixer, set, has: Object.keys(act) };
}
function disposeMeshes(root, { geo = true, mat = true } = {}) { root.traverse((o) => { if (!o.isMesh) return; if (geo && o.geometry) o.geometry.dispose(); if (mat) [].concat(o.material).forEach((m) => { if (m && m.dispose) m.dispose(); }); }); }

async function buildWalker(e) {
  const t = await bystanderTemplate(e.file, e.h), outer = new THREE.Group(), body = cloneSkinned(t.root); outer.add(body);
  const acc = (e.sub === 'man' ? applyMan : e.sub === 'woman' ? applyWoman : applyKid)(body, e.spec, { cloneMaterial: true });
  noCull(outer);
  const an = clipsAnim(body, t.clips);
  return { root: outer, anim: an, tris: countTris(outer), dispose() { an.mixer.stopAllAction(); an.mixer.uncacheRoot(body); acc.forEach((m) => { if (m.geometry) m.geometry.dispose(); }); body.traverse((o) => { if (o.isSkinnedMesh && o.material) [].concat(o.material).forEach((m) => m.dispose && m.dispose()); }); } };
}
async function buildNamed(e) {
  const t = await namedTemplate(e.file, e.h), outer = new THREE.Group(), body = cloneSkinned(t.root); outer.add(body); noCull(outer);
  const an = clipsAnim(body, t.clips);
  return { root: outer, anim: an, tris: countTris(outer), dispose() { an.mixer.stopAllAction(); an.mixer.uncacheRoot(body); } };
}
async function buildShop(e) {
  const gltf = await parseGlb(`assets/models/people_${e.base}_lo.glb`), { geos, material } = bakePoses(gltf, e.h);
  const mat = new THREE.MeshStandardMaterial({ map: material.map || null, normalMap: material.normalMap || null, roughness: 0.9, metalness: 0, color: new THREE.Color(SHOP_TINTS[e.tint]), vertexColors: !!geos[0].attributes.color });
  if (geos[0].attributes.texw) texwPatch(mat);
  if (e.outfit && geos[0].attributes.cmask) { const o = OUTFITS[e.outfit]; mat.userData.uTop = { value: new THREE.Color(o.top) }; mat.userData.uBot = { value: new THREE.Color(o.bot) }; outfitPatch(mat, false); }
  const mesh = new THREE.Mesh(geos[e.pose], mat); mesh.castShadow = true; mesh.receiveShadow = true; mesh.frustumCulled = false;
  const g = new THREE.Group(); g.add(mesh);
  if (e.pose === 2) { // seated: the seat surface is SEAT_Y; a plain stool for scale (not part of the person)
    mesh.position.y = SEAT_Y;
    const stool = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, SEAT_Y, 16), new THREE.MeshStandardMaterial({ color: 0x8a7a66, roughness: 1 })); stool.position.y = SEAT_Y / 2; stool.castShadow = true; g.add(stool);
  }
  return { root: g, anim: null, tris: countTris(mesh), dispose() { for (const q of new Set(geos)) q.dispose(); mat.dispose(); for (const k of ['map', 'normalMap']) if (material[k]) material[k].dispose(); g.traverse((o) => { if (o.isMesh && o !== mesh) { o.geometry.dispose(); o.material.dispose(); } }); } };
}
let driversP = null;
function getDrivers() { // the game's own seated-rider baker (bakes every rider on every vehicle once, one after another); a private slot registry so nothing collides with the game's
  if (!driversP) driversP = import('./assetSlots.js').then(({ createAssetSlotRegistry }) => createVehicleDrivers(createAssetSlotRegistry(), { extra: { old_tractor: { def: () => VEHICLES.find((d) => d.id === 'tractor'), riders: ['seat_tractor'] } } }));
  return driversP;
}
async function buildRider(e, status) {
  const d = await getDrivers();
  const need = RIDER_ON[e.veh].map((k) => `${e.veh}|${k}`), t0 = performance.now();
  while (!need.every((k) => (window.__drivers ? window.__drivers.keys() : []).includes(k))) {
    const failed = d.stats.failed.filter((f) => f.includes(e.veh) || f.includes(e.key));
    if (failed.length) throw new Error(`bake failed: ${failed[0]}`);
    if (performance.now() - t0 > 90000) throw new Error('rider bake timed out');
    status(`Baking riders... ${Math.round((performance.now() - t0) / 1000)} s`); await new Promise((r) => setTimeout(r, 400));
  }
  const url = assetUrl(`assets/vehicles_free/${e.veh}.glb`); exemptModelUrls.add(url);
  const g = await getGLTFLoader().parseAsync(await fetchModel(url), url.slice(0, url.lastIndexOf('/') + 1)), m = g.scene; m.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(m, true), size = box.getSize(new THREE.Vector3()), ctr = box.getCenter(new THREE.Vector3()), k = fitLen(e.veh, 2) / Math.max(size.x, size.z), fix = new THREE.Group();
  m.scale.multiplyScalar(k); m.position.set(-ctr.x * k, footOffsetY(e.veh, box.min.y, size.y, k), -ctr.z * k); fix.add(m); fix.rotation.y = frontFix(e.veh); // roamingTraffic.loadModel
  m.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  const rider = d.make(e.veh, (e.pick + 0.5) / RIDER_ON[e.veh].length); if (!rider) throw new Error('no rider baked');
  rider.traverse((o) => { o.frustumCulled = false; o.castShadow = true; });
  const root = new THREE.Group(); root.add(fix, rider);
  const riderTris = countTris(rider), vehTris = countTris(fix);
  return { root, anim: null, tris: riderTris, extraTris: `rider ${riderTris}, vehicle ${vehTris}`, heightOf: rider, dispose() { disposeMeshes(fix); } };
}
async function buildPlaceholder(e) {
  const root = new THREE.Group(); let animate = null, bodyPivot = null;
  if (e.ph === 'player') { const { createPlayer } = await import('./player.js'); const p = createPlayer(); p.children[0].castShadow = true; root.add(p); }
  else if (e.ph === 'dhobi') { // mirrored from animalsExtra.js dhobiGeometry
    const mat = new THREE.MeshStandardMaterial({ color: 0xe8e2d4, roughness: 0.9 });
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.85, 4, 8), mat); body.position.y = 0.62;
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.5, 3, 6).rotateX(Math.PI / 2 - 0.3), mat); arm.position.set(0, 1.05, 0.38);
    const bundle = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.3), mat); bundle.position.set(0, 0.92, 0.72);
    root.add(body, arm, bundle);
  } else { const b = CHARACTER_BUILDERS[e.ph](); root.add(b.root); bodyPivot = b.bodyPivot; animate = createHumanoidAnimator(bodyPivot); }
  root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; } });
  let moving = false;
  const anim = animate ? { mixer: { update: (dt) => animate(dt, moving) }, set: (n) => { moving = n === 'Walk'; }, has: ['Idle', 'Walk'] } : null;
  return { root, anim, tris: countTris(root), dispose() { disposeMeshes(root); } };
}
const BUILD = { man: buildWalker, woman: buildWalker, kid: buildWalker, named: buildNamed, shop: buildShop, rider: buildRider, placeholder: buildPlaceholder };

// ------------------------------------------------------------------------------------------------------------------------------ page
const css = `
#pg-root{position:fixed;inset:0;z-index:2147483000;font:13px system-ui,sans-serif;color:#fff;pointer-events:none;-webkit-user-select:none;user-select:none}
#pg-root *{box-sizing:border-box}
#pg-root .panel{position:absolute;background:rgba(18,20,24,.88);pointer-events:auto;border-radius:10px}
#pg-stage{position:absolute;inset:0;pointer-events:auto;cursor:grab;touch-action:none}
#pg-list{left:8px;top:8px;bottom:8px;width:268px;overflow-y:auto;padding:8px}
#pg-list h3{margin:10px 2px 4px;font:700 14px system-ui}
#pg-list h3 small{font:500 11px system-ui;opacity:.75;margin-left:6px}
#pg-list .grid{display:grid;grid-template-columns:repeat(4,1fr);gap:4px}
#pg-list button{position:relative;height:50px;border:2px solid #444;border-radius:7px;background:#2a2d33;color:#fff;cursor:pointer;padding:2px 2px;font:600 15px system-ui;line-height:1}
#pg-list button small{display:block;font:500 8.5px system-ui;opacity:.8;margin-top:2px;line-height:1.05;max-height:19px;overflow:hidden}
#pg-list button.sel{outline:3px solid #f5c542;outline-offset:1px}
#pg-list button i{position:absolute;right:3px;top:3px;width:10px;height:10px;border-radius:50%;background:#888}
#pg-list button.approved{border-color:#2fa84f}#pg-list button.approved i{background:#2fa84f}
#pg-list button.rejected{border-color:#d63c3c}#pg-list button.rejected i{background:#d63c3c}
#pg-list button.ph small{color:#ff8a8a}
#pg-info{right:8px;top:8px;width:288px;padding:10px}
#pg-info .nm{font:700 16px system-ui}#pg-info .row{margin:3px 0;font-size:12px;opacity:.9;word-break:break-all}
#pg-info .ph{background:#c62828;color:#fff;font:700 13px system-ui;padding:4px 8px;border-radius:6px;margin:6px 0;display:none}
#pg-act{right:8px;bottom:8px;width:288px;padding:10px}
#pg-act .two{display:flex;gap:8px}
#pg-act .big{flex:1;height:54px;border:0;border-radius:9px;font:700 17px system-ui;color:#fff;cursor:pointer;line-height:1.1}
#pg-act .big small{display:block;font:500 11px system-ui;opacity:.9}
#pg-act .ok{background:#2a8a45}#pg-act .no{background:#c73a3a}
#pg-act textarea{width:100%;height:58px;margin:8px 0 6px;border-radius:7px;border:1px solid #555;background:#111;color:#fff;padding:6px;font:13px system-ui;resize:none;-webkit-user-select:text;user-select:text}
#pg-act .sm{display:flex;gap:6px}
#pg-bar{left:284px;right:304px;bottom:8px;padding:8px;display:flex;gap:6px;flex-wrap:wrap;justify-content:center;align-items:center}
#pg-bar button,#pg-act .sm button,#pg-sum button{border:0;border-radius:7px;background:#e9e9e9;color:#111;cursor:pointer;padding:5px 9px;font:600 13px system-ui;line-height:1.1}
#pg-bar button small,#pg-act .sm button small,#pg-sum button small{display:block;font:500 10px system-ui;opacity:.7}
#pg-bar button.on{background:#f5c542}
#pg-bar .sep{width:1px;height:28px;background:#555;margin:0 4px}
#pg-status{left:284px;top:44px;padding:6px 10px;font:600 13px system-ui;display:none}
#pg-count{left:284px;top:8px;padding:5px 10px;font:600 12px system-ui}
#pg-sum{left:50%;top:50%;transform:translate(-50%,-50%);width:min(560px,92vw);max-height:80vh;overflow:auto;padding:14px;display:none;background:rgba(14,16,20,.97)}
#pg-sum pre{white-space:pre-wrap;font:13px/1.4 system-ui;margin:8px 0;-webkit-user-select:text;user-select:text}
`;
const el = (tag, props = {}, kids = []) => { const e = document.createElement(tag); Object.assign(e, props); for (const k of [].concat(kids)) e.append(k); return e; };
const bi = (en, hi) => { const b = el('button'); b.innerHTML = `${en}<small>${hi}</small>`; return b; };

export function setupPeopleGallery({ scene: gameScene, camera, renderer }) {
  const entries = buildEntries(); void gameScene;
  // the game keeps loading the village behind this page unless told otherwise: only the files this page needs may download
  const stems = new Set(); for (const e of entries) for (const f of e.files) stems.add(f.split('/').pop().replace(/\.glb$/, ''));
  holdModelLoads((url) => { const s = url.split('/').pop().split('?')[0].replace(/\.gz$/, '').replace(/\.glb$/, ''); return stems.has(s); }); releaseModelLoads();
  const style = el('style', { textContent: `#app>*:not(#scene){display:none !important}body>*:not(#app):not(#pg-root):not(script):not(style){display:none !important}${css}` }); document.head.append(style);

  // ---- own scene
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0xcdd0d4);
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.9;
  scene.add(new THREE.HemisphereLight(0xffffff, 0x9a9890, 0.7));
  const sun = new THREE.DirectionalLight(0xffffff, 2.0); sun.position.set(3, 6, 4); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -0.0006;
  Object.assign(sun.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 1, far: 20 }); scene.add(sun);
  const fill = new THREE.DirectionalLight(0xffffff, 0.7); fill.position.set(-3, 3, -4); scene.add(fill);
  const ground = new THREE.Mesh(new THREE.CircleGeometry(3.4, 64).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xb4b2ab, roughness: 1 })); ground.receiveShadow = true; scene.add(ground);
  const stage = new THREE.Group(); scene.add(stage); // the person lives here
  const ruler = new THREE.Group(); scene.add(ruler);
  { const mat = new THREE.MeshBasicMaterial({ color: 0xd32f2f });
    const pole = new THREE.Mesh(new THREE.BoxGeometry(0.012, 1.7, 0.012), mat); pole.position.set(0, 0.85, 0); ruler.add(pole);
    for (let i = 0; i <= 17; i++) { const w = i % 5 === 0 ? 0.22 : 0.1, t = new THREE.Mesh(new THREE.BoxGeometry(w, 0.008, 0.008), mat); t.position.set(0, i * 0.1, 0); ruler.add(t); }
    const c = document.createElement('canvas'); c.width = 256; c.height = 64; const g = c.getContext('2d'); g.fillStyle = 'rgba(0,0,0,.7)'; g.fillRect(0, 0, 256, 64); g.fillStyle = '#fff'; g.font = '700 40px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('1.7 m', 128, 34);
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthTest: false })); sp.scale.set(0.4, 0.1, 1); sp.position.set(0, 1.82, 0); sp.renderOrder = 9; ruler.add(sp); }

  // ---- marks
  let marks = {}; try { marks = JSON.parse(localStorage.getItem(STORE_KEY) || '{}') || {}; } catch (e) { marks = {}; }
  const save = () => { try { localStorage.setItem(STORE_KEY, JSON.stringify(marks)); } catch (e) { /* private mode */ } };
  const stateOf = (e) => (marks[e.id] && marks[e.id].s) || 'pending';

  // ---- UI
  const root = el('div', { id: 'pg-root' }); document.body.append(root);
  const stageEl = el('div', { id: 'pg-stage' }); root.append(stageEl);
  const list = el('div', { id: 'pg-list', className: 'panel' }), info = el('div', { id: 'pg-info', className: 'panel' }), act = el('div', { id: 'pg-act', className: 'panel' }), bar = el('div', { id: 'pg-bar', className: 'panel' }), status = el('div', { id: 'pg-status', className: 'panel' }), count = el('div', { id: 'pg-count', className: 'panel' }), sum = el('div', { id: 'pg-sum', className: 'panel' });
  root.append(list, info, act, bar, status, count, sum);
  list.append(el('h3', { innerHTML: 'People review<small>लोगों की समीक्षा</small>' }));
  const btn = new Map();
  for (const [gk, en, hi] of GROUPS) {
    const items = entries.filter((e) => e.group === gk); if (!items.length) continue;
    list.append(el('h3', { innerHTML: `${en} (${items.length})<small>${hi}</small>` }));
    const grid = el('div', { className: 'grid' });
    for (const e of items) { const b = el('button', { className: e.placeholder ? 'ph' : '', title: e.name, innerHTML: `${e.n}<i></i><small>${e.name}</small>` }); b.onclick = () => select(e.n - 1); grid.append(b); btn.set(e.n, b); }
    list.append(grid);
  }
  const iName = el('div', { className: 'nm' }), iPh = el('div', { className: 'ph', innerHTML: 'PLACEHOLDER / अस्थायी पुतला' }), iFile = el('div', { className: 'row' }), iTris = el('div', { className: 'row' }), iH = el('div', { className: 'row' }), iFull = el('div', { className: 'row' }), iState = el('div', { className: 'row' });
  info.append(iName, iPh, iFile, iTris, iH, iFull, iState);
  const ok = el('button', { className: 'big ok', innerHTML: 'Approve<small>मंज़ूर</small>' }), no = el('button', { className: 'big no', innerHTML: 'Reject<small>नामंज़ूर</small>' });
  const note = el('textarea', { placeholder: 'Note / टिप्पणी' });
  const bSum = bi('Summary', 'सारांश'), bCopy = bi('Copy list', 'सूची कॉपी करें');
  act.append(el('div', { className: 'two' }, [ok, no]), note, el('div', { className: 'sm' }, [bSum, bCopy]));
  const bPrev = bi('Previous', 'पिछला'), bNext = bi('Next', 'अगला');
  const VIEWS = [['Front', 'आगे', 0, 0.1], ['Back', 'पीछे', Math.PI, 0.1], ['Left', 'बायाँ', Math.PI / 2, 0.1], ['Right', 'दायाँ', -Math.PI / 2, 0.1], ['Top', 'ऊपर', 0, 1.5], ['Three-quarter', 'तिरछा', 0.7, 0.2]];
  const vb = VIEWS.map(([en, hi, az, el_]) => { const b = bi(en, hi); b.onclick = () => { orb.az = az; orb.el = el_; }; return b; });
  const bPlay = bi('Pause', 'रोकें'), bAnim = bi('Idle', 'हाल'), bRuler = bi('Ruler 1.7 m', 'नापने की पट्टी');
  bar.append(bPrev, bNext, el('span', { className: 'sep' }), ...vb, el('span', { className: 'sep' }), bPlay, bAnim, bRuler);

  // ---- camera orbit
  const orb = { az: 0.7, el: 0.2, dist: 3.4, target: new THREE.Vector3(0, 0.85, 0), want: 3.4 };
  camera.fov = 35; camera.near = 0.05; camera.far = 100; camera.up.set(0, 1, 0);
  const ptrs = new Map(); let pinch = 0;
  stageEl.addEventListener('pointerdown', (e) => { stageEl.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, [e.clientX, e.clientY]); stageEl.style.cursor = 'grabbing'; pinch = 0; e.preventDefault(); });
  stageEl.addEventListener('pointermove', (e) => {
    const p = ptrs.get(e.pointerId); if (!p) return;
    if (ptrs.size === 2) { const o = [...ptrs.entries()].find(([id]) => id !== e.pointerId)[1], d = Math.hypot(e.clientX - o[0], e.clientY - o[1]), d0 = Math.hypot(p[0] - o[0], p[1] - o[1]); if (d0 > 0 && d > 0) orb.want = Math.min(14, Math.max(0.8, orb.want * d0 / d)); }
    else if (ptrs.size === 1) { orb.az -= (e.clientX - p[0]) * 0.008; orb.el = Math.min(1.55, Math.max(0.0, orb.el + (e.clientY - p[1]) * 0.006)); }
    p[0] = e.clientX; p[1] = e.clientY;
  });
  const up = (e) => { ptrs.delete(e.pointerId); if (!ptrs.size) stageEl.style.cursor = 'grab'; };
  stageEl.addEventListener('pointerup', up); stageEl.addEventListener('pointercancel', up);
  stageEl.addEventListener('wheel', (e) => { e.preventDefault(); orb.want = Math.min(14, Math.max(0.8, orb.want * Math.exp(e.deltaY * 0.0012))); }, { passive: false });

  // ---- selection / loading
  let cur = -1, token = 0, built = null, playing = true, animIx = 0, rulerOn = true, dt0 = 0;
  const setStatus = (t) => { status.style.display = t ? 'block' : 'none'; status.textContent = t || ''; };
  const heightOf = (obj) => { const b = new THREE.Box3().setFromObject(obj, true); return b.isEmpty() ? 0 : b.max.y - b.min.y; };
  function unload() { if (!built) return; stage.remove(built.root); try { built.dispose(); } catch (e) { console.warn('[people] dispose', e); } built = null; }
  function refresh() {
    let a = 0, r = 0; for (const e of entries) { const s = stateOf(e); if (s === 'approved') a++; else if (s === 'rejected') r++; const b = btn.get(e.n); b.classList.toggle('approved', s === 'approved'); b.classList.toggle('rejected', s === 'rejected'); }
    count.textContent = `Approved ${a} / Rejected ${r} / Pending ${entries.length - a - r} of ${entries.length}`;
    const e = entries[cur]; if (e) { const s = stateOf(e); iState.textContent = s === 'approved' ? 'Status: APPROVED / मंज़ूर' : s === 'rejected' ? 'Status: REJECTED / नामंज़ूर' : 'Status: pending / बाकी'; iState.style.color = s === 'approved' ? '#6fe08c' : s === 'rejected' ? '#ff8a8a' : '#ddd'; }
  }
  async function select(i) {
    i = (i + entries.length) % entries.length; const e = entries[i], tk = ++token; cur = i;
    btn.forEach((b) => b.classList.remove('sel')); const b = btn.get(e.n); b.classList.add('sel'); b.scrollIntoView({ block: 'nearest' });
    unload();
    iName.textContent = `${e.n}. ${e.name}`; iPh.style.display = e.placeholder ? 'block' : 'none'; iFile.textContent = `Source: ${e.files.length ? e.files.map((f) => `public/assets/${f}`).join(' + ') : e.ph === 'dhobi' ? 'src/animalsExtra.js (code)' : e.ph === 'player' ? 'src/player.js (code)' : 'src/characters.js (code)'}`;
    iTris.textContent = 'Triangles: loading...'; iH.textContent = 'Height: ...'; iFull.textContent = e.full; note.value = (marks[e.id] && marks[e.id].note) || ''; refresh();
    setStatus('Loading... / लोड हो रहा है'); animIx = 0;
    try {
      const r = await BUILD[e.sub](e, setStatus); if (tk !== token) { r.dispose(); return; }
      built = r; stage.add(r.root); r.root.updateMatrixWorld(true);
      const h = heightOf(r.heightOf || r.root), box = new THREE.Box3().setFromObject(r.root, true), size = box.getSize(new THREE.Vector3()), ctr = box.getCenter(new THREE.Vector3());
      iTris.textContent = `Triangles: ${r.extraTris || r.tris.toLocaleString()}`; iH.textContent = `Height: ${h.toFixed(2)} m${e.sub === 'rider' ? ' (seated rider)' : ''}`;
      orb.target.set(ctr.x, Math.max(0.5, ctr.y), ctr.z); orb.want = Math.max(2.6, Math.max(size.x, size.y, size.z) * 2.0);
      ruler.position.set(Math.max(0.9, box.max.x + 0.45), 0, 0);
      bAnim.style.display = r.anim && r.anim.has.length > 1 ? '' : 'none'; bPlay.style.display = r.anim ? '' : 'none'; bAnim.innerHTML = 'Idle<small>हाल</small>';
      setStatus('');
    } catch (err) { if (tk === token) { console.error('[people]', e.id, err); setStatus(`Could not load: ${err && err.message || err}`); iTris.textContent = 'Triangles: -'; iH.textContent = 'Height: -'; } }
  }
  const mark = (s) => { const e = entries[cur]; if (!e) return; marks[e.id] = { s: marks[e.id] && marks[e.id].s === s ? 'pending' : s, note: note.value, at: new Date().toISOString() }; save(); refresh(); };
  ok.onclick = () => mark('approved'); no.onclick = () => mark('rejected');
  note.addEventListener('input', () => { const e = entries[cur]; if (!e) return; marks[e.id] = { ...(marks[e.id] || { s: 'pending' }), note: note.value, at: new Date().toISOString() }; save(); });
  bPrev.onclick = () => select(cur - 1); bNext.onclick = () => select(cur + 1);
  bPlay.onclick = () => { playing = !playing; bPlay.innerHTML = playing ? 'Pause<small>रोकें</small>' : 'Play<small>चलाएँ</small>'; };
  const ANIM_HI = { Idle: 'हाल', Walk: 'चाल', Run: 'दौड़' };
  bAnim.onclick = () => { if (!built || !built.anim) return; const has = ['Idle', 'Walk', 'Run'].filter((n) => built.anim.has.includes(n)); animIx = (animIx + 1) % has.length; built.anim.set(has[animIx]); bAnim.innerHTML = `${has[animIx]}<small>${ANIM_HI[has[animIx]]}</small>`; };
  bRuler.onclick = () => { rulerOn = !rulerOn; bRuler.classList.toggle('on', rulerOn); }; bRuler.classList.add('on');
  const rejectedText = () => { const rs = entries.filter((e) => stateOf(e) === 'rejected'); return `Rejected people (${rs.length}):\n${rs.map((e) => `${e.n}. ${e.name}${marks[e.id].note ? `: ${marks[e.id].note}` : ''}`).join('\n') || '(none)'}`; };
  const copy = async () => { const t = rejectedText(); try { await navigator.clipboard.writeText(t); } catch (e) { const ta = el('textarea', { value: t }); document.body.append(ta); ta.select(); try { document.execCommand('copy'); } catch (e2) { /* shown in Summary */ } ta.remove(); } setStatus('Copied the rejected list / सूची कॉपी हो गई'); setTimeout(() => setStatus(''), 1500); };
  bCopy.onclick = copy;
  bSum.onclick = () => { if (sum.style.display === 'block') { sum.style.display = 'none'; return; } sum.innerHTML = ''; const close = bi('Close', 'बंद करें'), cp = bi('Copy list', 'सूची कॉपी करें'); close.onclick = () => { sum.style.display = 'none'; }; cp.onclick = copy; sum.append(el('h3', { textContent: 'Summary / सारांश' }), el('pre', { textContent: rejectedText() }), el('div', { className: 'sm', style: 'display:flex;gap:6px' }, [cp, close])); sum.style.display = 'block'; };
  window.addEventListener('keydown', (e) => {
    if (e.target && /^(TEXTAREA|INPUT)$/.test(e.target.tagName)) { if (e.key === 'Escape') e.target.blur(); return; }
    const k = e.key, hit = (f) => { e.preventDefault(); e.stopImmediatePropagation(); f(); };
    if (k === 'ArrowRight') hit(() => select(cur + 1)); else if (k === 'ArrowLeft') hit(() => select(cur - 1));
    else if (k === 'a' || k === 'A') hit(() => mark('approved')); else if (k === 'r' || k === 'R') hit(() => mark('rejected'));
    else if (k === ' ') hit(() => bPlay.onclick()); else if (k === 'h' || k === 'H') hit(() => bRuler.onclick()); else if (k === 'Escape') hit(() => { sum.style.display = 'none'; });
  }, true);
  select(0);
  window.__people = { entries, select, get marks() { return marks; }, get cur() { return cur; } };

  const tmp = new THREE.Vector3();
  return function update(dt) {
    if (built && built.anim && playing) built.anim.mixer.update(dt);
    orb.dist += (orb.want - orb.dist) * Math.min(1, dt * 8);
    const W = window.innerWidth, H = window.innerHeight, L = 276, R = 296;
    camera.aspect = W / H; camera.setViewOffset(W, H, -(L - R) / 2, 0, W, H); // the person sits in the free middle, between the two panels
    const ce = Math.cos(orb.el); tmp.set(Math.sin(orb.az) * ce, Math.sin(orb.el), Math.cos(orb.az) * ce).multiplyScalar(orb.dist).add(orb.target);
    camera.position.copy(tmp); camera.lookAt(orb.target); camera.updateProjectionMatrix();
    ruler.visible = rulerOn; sun.target.position.copy(orb.target); sun.target.updateMatrixWorld();
    dt0 += dt; renderer.render(scene, camera);
  };
}
