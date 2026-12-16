/**
 * 3 Dec: MEN BYSTANDERS (man ~35, man ~55), done the way the women and kids are (src/womenBystanders.js, src/kidsBystanders.js).
 * Two Tripo bases (bys_m35.glb: off-white half-sleeve collared shirt, light-grey trousers, sandals, dark hair; bys_m55.glb: off-white knee-length
 * kurta, full sleeves, off-white pyjama, grey hair), clean-shaven, Mixamo rig, clips idle / walk (in place).
 *   (a) clothes: a shader patch tints the light low-saturation CLOTH texels (below the neck) to a colour: m35 shirt above the shirt hem (0.465,
 *       normalised height, measured from the texture), trousers below it, some shirts checked; m55 kurta above the kurta hem (0.33), pyjama below.
 *       Hair darker / greyer (m55 more grey). Matte cotton (roughness 0.9). Eyes are never painted (the face is above the cloth cut-off).
 *   (b) accessories built in code on bones: moustache on many (src/charVariants.js builder, on Head, lip height measured per mesh: m35 upper lip
 *       0.875-0.889 under the nose base 0.893, m55 0.873-0.884 under 0.887, centre line x 0.006), red/white check gamchha on the left shoulder for
 *       some (charVariants builder, Spine2), wristwatch (dark band + dial) on the left wrist for some. No turbans, caps or waist cloth.
 * Every look is deterministic per pool slot; colours spread by index (lesson 2 Dec: random picks clustered in one hue family).
 * Roaming: MEN men (4 m35 + 4 m55) singly or in pairs on the roads near the tea stall, store, chowk / chaupal, bazaar, dairy, tubewell; near their
 * anchor they pause longer (idle). Same distance rules as the women (spawn 28-75 m, turn back inside 16 m, vanish inside 12 m / past 95 m).
 */
import { amplifyWalk, WALK_REF as WALK_REFS } from './walkClip.js'; // 4 Dec: longer strides, measured stance-foot speed per body type
import { canSwap, notePop } from './canSwap.js';
import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { applyCharLight, flatFaceLight } from './characterLight.js';
import * as crowd from './crowd.js'; // 3 Dec: people never overlap objects, vehicles or each other
import { rng, measure, wristInfo, colored, strip } from './womenBystanders.js';
import { buildMoustache, buildGamchha, lin } from './charVariants.js';
import { ANCHORS } from './anchors.js';
import { claimOutfit } from './outfitUnique.js'; // 7 Dec (row 19): no two people share clothes

export const MAN_FILES = { m35: { file: 'bys_m35', h: 1.71, hem: 0.465, lipY: 0.880, topY: 0.8975, botY: 0.8905, cx: -0.003 }, m55: { file: 'bys_m55', h: 1.68, hem: 0.33, lipY: 0.876, topY: 0.8925, botY: 0.8860, cx: 0.0015 } };
const FACE_CX = 0.006, SHOULDER_X = 0.09;
const ACC_FAR = 35, WALK_REF = WALK_REFS.man, PAUSE_R = 18;
// groups: anchor names (first found wins), bases (a = m35, b = m55). 14 men (3 Dec: was 8): spread over tea stall, store, chaupal, bazaar, dairy, tubewell, sweet shop, temple, bus adda, masjid, highway.
const GROUPS = [{ at: ['teastall'], men: 'ab' }, { at: ['store'], men: 'b' }, { at: ['chaupal', 'yard_chaupal', 'chowk'], men: 'ba' }, { at: ['bazaar'], men: 'a' }, { at: ['dairy', 'khalihan'], men: 'b' }, { at: ['tubewell', 'field'], men: 'a' },
  { at: ['halwai'], men: 'ab' }, { at: ['temple'], men: 'a' }, { at: ['mandi', 'yard_bus_adda'], men: 'b' }, { at: ['masjid'], men: 'a' }, { at: ['highway'], men: 'b' }];
/** walking set-up (shared with tools/crowd-sim.mjs): pairs walk 0.5 m apart, 0.75 m to the side; long pauses within PAUSE_R of their place */
export const WALK_GROUPS = GROUPS;
export const WALK_CFG = { lagGap: 0.5, speed: [1.2, 1.5], firstStop: [8, 26], stopEvery: [12, 37], stopDur: [3, 8], endPause: [2, 5], pauseR: PAUSE_R, radius: 3, label: 'man' };
export const manSideOff = (k) => (k ? 0.75 : 0);

const SHIRT = ['#dcd6c6', '#8fb0d0', '#c9b38a', '#6f8f6a', '#3f5a8a', '#a85a4a', '#d8cfa8', '#7a6a8a']; // off-white, pale blue, beige, sage, blue, rust, cream, mauve-grey; step 3
const TROUSER = ['#5a5a5e', '#3a3a40', '#6b5a40', '#2d3d5a', '#a89a80'];
const KURTA = ['#dcd6c6', '#d8cfb4', '#a7b8c8', '#c9b48a', '#8a9a7a', '#b8a090', '#7a8aa0']; // white, cream, pale blue, fawn, olive-grey, dusty brown, slate; step 3
const PYJAMA = ['#dcd6c6', '#d6d0bc', '#cfc6b0', '#b8b0a0'];
const MOUS_DARK = ['#17120e', '#241a14', '#1b140f'], MOUS_GREY = ['#8a857c', '#bdb8ae', '#3a3530'];

/** deterministic look for pool slot / review index i on base 'm35' | 'm55' */
function manSpecRaw(i, base) {
  const r = rng(5000 + i * 37 + (base === 'm55' ? 900 : 0)); r();
  const old = base === 'm55', s = { base };
  if (!old) { s.top = SHIRT[(i * 3) % SHIRT.length]; s.bottom = TROUSER[(i * 2) % TROUSER.length]; s.pattern = i % 3 === 1 ? 1 : 0; s.hair = { dark: 0.2 + r() * 0.5, grey: r() < 0.25 ? 0.25 : 0 }; }
  else { s.top = KURTA[(i * 3) % KURTA.length]; s.bottom = PYJAMA[i % PYJAMA.length]; s.pattern = 0; s.hair = { dark: r() < 0.3 ? 0.45 : 0.1 * r(), grey: 0 }; }
  const m = r(); s.moustache = i % 4 !== 3 ? { color: old ? MOUS_GREY[(i + (m < 0.5 ? 0 : 1)) % MOUS_GREY.length] : MOUS_DARK[i % MOUS_DARK.length], size: 0.9 + r() * 0.3 } : null;
  s.gamchha = i % 3 === 0 ? { color: '#b4261f' } : null;
  s.watch = i % 2 === (old ? 0 : 1) || r() < 0.2;
  return s;
}

/** 7 Dec (row 19): unique clothes. Same colours / prints, stepped to a free signature by src/outfitUnique.js; ns separates other systems that reuse the same indices (parked owners). */
export function manSpec(i, base, ns = '') {
  const s = manSpecRaw(i, base), c = claimOutfit(`${ns}man:${base}:${i}`, base, { top: s.top, bot: s.bottom, patT: s.pattern, pats: [0, 1] });
  s.top = c.top; s.bottom = c.bot; s.pattern = c.patT; return s;
}

// ---- shader patch (aWom = normalised rest y, upper-arm weight, z, x: added by measure()) ----------------------------------------------------
const VERT_DECL = 'attribute vec4 aWom;\nvarying vec4 vWom;\nattribute float aHd;\nvarying float vHd;'; // 5 Dec: aHd = Head-bone weight (clothes tint stops on the head by weight, not by a low height cut)
const FRAG_DECL = 'varying vec4 vWom;\nvarying float vHd;\nuniform vec3 uTop; uniform vec3 uBot; uniform vec4 uMan;';
const FRAG = `
{
  vec3 c0 = max(diffuseColor.rgb, vec3(0.0));
  vec3 s = pow(c0, vec3(0.4545));
  float mx = max(s.r, max(s.g, s.b)), mn = min(s.r, min(s.g, s.b));
  float sat = (mx - mn) / max(mx, 0.001), lum = dot(s, vec3(0.299, 0.587, 0.114));
  float y = vWom.x, fz = vWom.z, xx = vWom.w, pat = uMan.x, hem = uMan.y;
  float light = (1.0 - smoothstep(0.22, 0.34, sat)) * smoothstep(0.30, 0.42, lum); // 5 Dec: wider (bilinear cloth/skin mixes and grey cuffs were left untinted = white specks)
  float cl = light * (1.0 - smoothstep(0.89, 0.90, y)) * (1.0 - smoothstep(0.15, 0.5, vHd)) * smoothstep(0.012, 0.022, y); // 5 Dec: collar fully tinted (head weight protects the face), floor lowered so trouser bottoms tint
  float even = clamp(mix(lum, 0.86, 0.7) / 0.86, 0.78, 1.0);
  vec3 col = uTop;
  if (pat > 0.5) { float g = max(step(0.8, fract(y * 55.0)), step(0.8, fract((xx + fz) * 55.0))); col = mix(col, col * 0.6, g); } // checked shirt
  col = mix(uBot, col, smoothstep(hem - 0.006, hem + 0.006, y));                                                                   // trousers / pyjama below the hem
  vec3 outc = mix(c0, col * even, cl);
  // hair: low-saturation texels on the head, the face front below the hairline excluded (eyes, brows stay untouched)
  float zone = smoothstep(0.88, 0.90, y) * (1.0 - step(0.035, fz) * (1.0 - smoothstep(0.955, 0.965, y)));
  float grey = 1.0 - smoothstep(0.14, 0.24, sat);
  outc = mix(outc, outc * 0.45, zone * grey * uMan.z);                                                                             // darker
  outc = mix(outc, vec3(min(0.22 + 2.0 * lum, 0.62)), zone * grey * (1.0 - smoothstep(0.16, 0.34, lum)) * uMan.w * 0.8);           // grey in dark hair
  diffuseColor.rgb = outc;
}`;
const C = (hex) => new THREE.Color(hex);
function patch(mat, spec) {
  if ('roughness' in mat) { mat.roughness = 0.9; mat.metalness = 0; if (mat.roughnessMap) mat.roughnessMap = null; } // matte cotton
  const U = { uTop: { value: C(spec.top) }, uBot: { value: C(spec.bottom) }, uMan: { value: new THREE.Vector4(spec.pattern, MAN_FILES[spec.base].hem, spec.hair.dark, spec.hair.grey) } };
  const prev = mat.onBeforeCompile, prevKey = mat.customProgramCacheKey ? mat.customProgramCacheKey.bind(mat) : () => '';
  mat.onBeforeCompile = (sh, rd) => {
    if (prev) prev(sh, rd);
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + VERT_DECL).replace('#include <begin_vertex>', '#include <begin_vertex>\nvWom = aWom; vHd = aHd;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + FRAG_DECL).replace('#include <map_fragment>', '#include <map_fragment>\n' + FRAG);
  };
  mat.customProgramCacheKey = () => prevKey() + 'man2';
  mat.userData.manU = U; mat.needsUpdate = true;
}

// ---- accessories (normalised model space) -----------------------------------------------------------------------------------------------
let accMat = null;
const accMaterial = () => accMat || (accMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.1 }));
function watchGeo(r) {
  const w = wristInfo(r, 'Left'); if (!w) return null; const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), w.dir);
  const p = w.c.clone().addScaledVector(w.dir, -0.012);
  const band = new THREE.CylinderGeometry(w.rad + 0.0025, w.rad + 0.0025, 0.009, 16, 1, true); band.rotateX(Math.PI / 2); band.applyQuaternion(q); band.translate(p.x, p.y, p.z);
  // dial on the back of the wrist (the side facing away from the body's centre line, slightly up)
  const out = new THREE.Vector3(p.x, 0, 0).normalize(); if (!isFinite(out.x)) out.set(1, 0, 0); out.addScaledVector(w.dir, -out.dot(w.dir)).normalize();
  const dial = new THREE.BoxGeometry(0.011, 0.011, 0.003); dial.lookAt(out); const dp = p.clone().addScaledVector(out, w.rad + 0.003); dial.translate(dp.x, dp.y, dp.z);
  return mergeGeometries([colored(band, '#151515'), colored(dial, '#3a3a3a')].map(strip));
}

// 17 Dec (stutter): moustache and gamchha are fitted by scanning the body's vertices (~150 ms a man); one fit per template and look, then shared
const accFits = new WeakMap();
function accOnce(r, key, make) {
  let m = accFits.get(r); if (!m) accFits.set(r, (m = new Map()));
  if (!m.has(key)) m.set(key, make());
  const o = m.get(key); return o && o.isMesh ? o.clone() : o;
}

/** give a freshly loaded / cloned man his look. Returns accessory meshes. */
export function applyMan(root, spec, { cloneMaterial = false } = {}) {
  const r = measure(root); if (!r) return [];
  const bones = {}; root.traverse((o) => { if (o.isBone) bones[o.name.replace(/^mixamorig:?/, '')] = o; });
  let mesh = null; root.traverse((o) => { if (o.isSkinnedMesh && !mesh) mesh = o; });
  if (cloneMaterial) { const src = mesh.material, m = src.clone(); m.onBeforeCompile = src.onBeforeCompile; m.customProgramCacheKey = src.customProgramCacheKey; applyCharLight(m); mesh.material = m; }
  patch(mesh.material, spec);
  const out = [], add = (bn, obj) => {
    const b = bones[bn]; if (!b || !obj || !r.boneRest[bn]) return;
    const m = obj.isMesh ? obj : new THREE.Mesh((obj.computeVertexNormals(), obj), accMaterial());
    m.matrixAutoUpdate = false; m.matrix.copy(r.boneRest[bn]).invert(); m.frustumCulled = false; m.castShadow = false; m.userData.manAcc = bn; b.add(m); out.push(m);
  };
  if (spec.moustache) { // fitted once per template and size; the colour is only the material
    const m = accOnce(r, 'm' + spec.moustache.size, () => buildMoustache(r, MAN_FILES[spec.base], spec.moustache));
    if (m) { m.material = m.material.clone(); m.material.color.copy(lin(spec.moustache.color)); add('Head', m); }
  }
  if (spec.gamchha) add('Spine2', accOnce(r, 'g' + JSON.stringify(spec.gamchha), () => buildGamchha(r, { shoulderX: SHOULDER_X }, spec.gamchha)));
  if (spec.watch) add('LeftHand', watchGeo(r));
  return out;
}

// ---- roaming: singly or in pairs on the roads near their place, longer pauses close to it (movement engine: src/crowd.js groupUpdate) ------
export function createMenBystanders(scene, { getPlayer, getCamera, groundAt }) {
  const paths = crowd.buildWalkPaths(), ix = crowd.sampleIndex(paths);
  const tpls = {}, groups = [], stats = { active: 0, loaded: [], err: null, drawCalls: 0, tris: 0, groups: [] };
  if (typeof window !== 'undefined') window.__men = { stats, groups };
  if (!paths.length) { stats.err = 'no roads'; return { update() {} }; }
  const env = { canSwap, notePop, groundAt };
  let slot = 0;
  for (const G of GROUPS) {
    const nm = G.at.find((n) => ANCHORS[n]); if (!nm) continue;
    groups.push({ name: nm, anchor: ANCHORS[nm], bases: [...G.men].map((c) => (c === 'a' ? 'm35' : 'm55')), slots: [...G.men].map(() => slot++), g: null, idx: groups.length });
    stats.groups.push(`${nm}:${G.men.length}`);
  }
  async function load(key) {
    try {
      const { fetchModel, getGLTFLoader, assetUrl, exemptModelUrls } = await import('./loaders.js');
      const url = assetUrl(`assets/models/${MAN_FILES[key].file}.glb`); exemptModelUrls.add(url);
      const g = await getGLTFLoader().parseAsync(await fetchModel(url), url.slice(0, url.lastIndexOf('/') + 1));
      const root = g.scene; root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; [].concat(o.material).forEach(applyCharLight); } });
      root.updateMatrixWorld(true); const box = new THREE.Box3().setFromObject(root), k = MAN_FILES[key].h / (box.max.y - box.min.y);
      root.scale.setScalar(k); root.position.y = -box.min.y * k; root.updateMatrixWorld(true);
      flatFaceLight(root, MAN_FILES[key].file);
      measure(root);
      let loGeo = null; try { loGeo = await crowd.loadLoGeometry(MAN_FILES[key].file, measure); } catch (e) { console.warn('[crowd] lo', e); } // 3 Dec: 3.5k-triangle twin for walkers beyond 20 m
      g.animations.forEach((c) => amplifyWalk(c)); tpls[key] = { root, clips: g.animations, loGeo }; stats.loaded.push(key);
    } catch (e) { stats.err = `${key}: ${e && e.message || e}`; console.warn('[men]', e); }
  }
  (async () => { await load('m35'); await load('m55'); })();

  function makeMan(base, i, k) {
    const t = tpls[base]; const outer = new THREE.Group(); outer.name = `man_bystander_${i}`; const body = cloneSkinned(t.root); outer.add(body);
    const acc = applyMan(body, manSpec(i, base), { cloneMaterial: true });
    const mixer = new THREE.AnimationMixer(body), clip = (re) => mixer.clipAction(t.clips.find((c) => re.test(c.name)) || t.clips[0]);
    const idle = clip(/idle/i), walk = clip(/walk/i);
    for (const x of [idle, walk]) { x.play(); x.time = Math.random() * x.getClip().duration; }
    const gv = 0.95 + 0.1 * Math.random(); // personal gait (+-5 %), on top of the random phase
    outer.visible = false; scene.add(outer); cullable(body);
    let skin = null; body.traverse((o) => { if (o.isSkinnedMesh && !skin) skin = o; });
    return { gv, cw: crowd.person(1), sideOff: manSideOff(k), outer, body, acc, mixer, idle, walk, wW: 0, accOn: true, skin, geoFull: skin && skin.geometry, geoLo: t.loGeo, lo: false };
  }
  const sphereOf = new WeakMap();
  function cullable(body) {
    body.updateMatrixWorld(true);
    body.traverse((o) => { if (o.isSkinnedMesh) {
      const known = sphereOf.get(o.geometry); // 17 Dec (stutter): clones share the template's geometry and rest pose, so the skinned sphere is measured once
      if (known) o.boundingSphere = known.clone(); else { o.skeleton.update(); o.computeBoundingSphere(); if (o.boundingSphere) { o.boundingSphere.radius = o.boundingSphere.radius * 1.4 + 0.3; sphereOf.set(o.geometry, o.boundingSphere.clone()); } }
      o.frustumCulled = true; } });
  }
  let built = 0;
  function update(dt) {
    const pl = getPlayer(); if (!pl) return;
    let act = 0, dc = 0, tri = 0; const inView = crowd.lodFrustum(getCamera && getCamera());
    for (const G of groups) {
      if (!G.g) { // one group per frame, no hitch
        if (!tpls.m35 || !tpls.m55 || groups.indexOf(G) !== built) continue;
        G.g = crowd.makeGroup(G.bases.map((b, k) => makeMan(b, G.slots[k], k)), { ...WALK_CFG, type: G.idx % 2 === 0 ? 0 : 1, anchors: [G.anchor], cool: G.idx * 1.2 }); built++;
      }
      const g = G.g, was = g.on, on = crowd.groupUpdate(g, dt, pl, env, ix);
      if (!on) { if (was) g.members.forEach((m) => { m.outer.visible = false; }); continue; }
      act += g.members.length;
      for (const m of g.members) {
        m.outer.visible = true; const gy = groundAt(m.x, m.z); crowd.lodUpdate(m, Math.hypot(m.x - pl.x, m.z - pl.z), inView(m.x, gy, m.z)); m.outer.position.set(m.x, gy, m.z); m.outer.rotation.y = m.yaw; m.outer.scale.setScalar(Math.max(0.02, m.sc));
        const spd = m.cw.spd, tw = spd > 0.3 ? 1 : 0; m.wW += (tw - m.wW) * Math.min(1, dt * 5);
        m.walk.setEffectiveWeight(m.wW); m.idle.setEffectiveWeight(Math.max(0, 1 - m.wW));
        m.walk.timeScale = Math.max(0.5, Math.min(1.7, m.gv * spd / WALK_REF)); // stride follows the real speed
        m.mixer.update(dt);
        const accOn = Math.hypot(m.x - pl.x, m.z - pl.z) < ACC_FAR; if (accOn !== m.accOn) { m.accOn = accOn; for (const a of m.acc) a.visible = accOn; }
        dc += 1 + (accOn ? m.acc.length : 0); tri += (m.lo ? crowd.LOD_TRIS.lo : crowd.LOD_TRIS.full) + (accOn ? 900 : 0);
      }
    }
    stats.active = act; stats.drawCalls = dc; stats.tris = tri;
  }
  return { update, groups };
}
