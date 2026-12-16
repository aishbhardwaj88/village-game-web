/**
 * 3 Dec: CHILD BYSTANDERS (girl ~8, boy ~10), done the way the women are (src/womenBystanders.js).
 * Two Tripo bases (bys_girl8.glb: off-white knee-length frock, two plaits with white ribbons, brown chappals; bys_boy10.glb: off-white half-sleeve
 * shirt, light-grey shorts, grey chappals), Mixamo rig, clips idle / walk / run (in place).
 *   (a) clothes: a shader patch tints the light low-saturation CLOTH texels (below the neck) to a colour; girl: frock (plain / small check / print
 *       stripe / school uniform = white frock with a navy or maroon hem band), ribbons in the hair zone; boy: shirt above the shirt hem, shorts below
 *       it (school uniform = white shirt + navy or khaki shorts), hair darkness. Hem heights measured from the meshes (girl frock 0.25, boy shirt 0.385,
 *       normalised height). Matte cotton (roughness 0.9). Eyes are never painted (the face is above the cloth cut-off).
 *   (b) accessories built in code, merged per bone: small school bag (box + two straps on Spine2) for some, black thread on one wrist for some.
 * Every look is deterministic per pool slot; colours spread by index (lesson 2 Dec: random picks clustered in one hue family).
 * Roaming: KIDS children in small groups (2-3) on the road shoulders near the school, the pond and the houses (ANCHORS), walking together with
 * short RUN bursts and idle stops. Same distance rules as the women (spawn 28-75 m, turn back inside 16 m, vanish inside 12 m / past 95 m).
 */
import { claimOutfit } from './outfitUnique.js'; // 7 Dec (row 19): no two people share clothes
import { nearRailway } from './kidSafety.js'; // 4 Dec: no kids within 40 m of the railway
import { amplifyWalk, WALK_REF as WALK_REFS } from './walkClip.js'; // 4 Dec: longer strides, measured stance-foot speed per body type
import { canSwap, notePop } from './canSwap.js';
import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { applyCharLight, flatFaceLight } from './characterLight.js';
import * as crowd from './crowd.js'; // 3 Dec: people never overlap objects, vehicles or each other
import { rng, measure, wristInfo, colored, strip } from './womenBystanders.js';
import { ANCHORS } from './anchors.js';

export const KID_FILES = { girl: { file: 'bys_girl8', h: 1.27 }, boy: { file: 'bys_boy10', h: 1.37 } };
const ACC_FAR = 35, WALK_REF = WALK_REFS.kid, RUN_REF = 2.6;
// groups: anchor names (first found wins), kinds (g = girl, b = boy). 12 children (3 Dec: was 8 in 4 groups, now 6 groups spread over the village).
const GROUPS = [{ at: ['school'], kids: 'gbg' }, { at: ['pond', 'johad'], kids: 'bb' }, { at: ['house', 'tvhouse'], kids: 'gb' }, { at: ['yard_houses', 'yard_chaupal'], kids: 'gb' }, { at: ['westgali', 'gurudwara'], kids: 'gb' }, { at: ['maidan', 'gilli'], kids: 'b' }];
/** walking set-up (shared with tools/crowd-sim.mjs): small groups, 1.3 m apart, short run bursts (2.3 m/s) */
export const WALK_GROUPS = GROUPS;
export const WALK_CFG = { lagGap: 1.3, lagAlt: 0.4, speed: [1.0, 1.3], firstStop: [10, 20], stopEvery: [12, 37], stopDur: [3, 9], endPause: [2, 5], avoid: nearRailway, run: { every: [8, 22], dur: [2, 5], v: 2.3 }, radius: 7, label: 'kid' };
export const kidSideOff = (k) => (k % 2 ? 0.7 : -0.2);

const FROCK = ['#c23a4a', '#2f6fb0', '#e0b030', '#3f8f4a', '#d86aa0', '#7a4fa0', '#e07a2a', '#2a8a8a']; // picked by index step 3
const PRINT = ['#dcd6c6', '#8c1c1c', '#1e3a7a', '#e6c050', '#2b6b2b'];
const RIBBON = ['#dcd6c6', '#c0262d', '#2a4bb0', '#d4a020', '#d86aa0', '#1f8a3a'];
const SHIRT = ['#5a8fc8', '#dcd6c6', '#c0473a', '#4f8a4a', '#d6b24a', '#7a5aa0', '#3a4a6a', '#d88a5a'];
const SHORTS = ['#3a3a40', '#6b5a40', '#2d3d5a', '#5a5a5a', '#4a3a30'];
const BAG = ['#1e3a7a', '#8c1c2b', '#c0262d', '#2b6b2b', '#3a3a40', '#2a6fb0'];
const NAVY = '#24305a', MAROON = '#6a1a26', KHAKI = '#9a8a5a', WHITE = '#dcd6c6';

/** deterministic look for slot / review index i, kind 'girl' | 'boy' */
function kidSpecRaw(i, kind) {
  const r = rng(3000 + i * 41 + (kind === 'boy' ? 700 : 0)); r();
  const school = i % 3 === 0, bag = school ? r() < 0.8 : r() < 0.2, thread = r() < 0.45 ? (r() < 0.5 ? 'Left' : 'Right') : null;
  if (kind === 'girl') {
    const band = r() < 0.5 ? NAVY : MAROON, pr = r();
    return school ? { kind, top: WHITE, bottom: WHITE, band, pattern: 3, ribbon: r() < 0.5 ? WHITE : band, hair: 0.2 + r() * 0.3, bag: bag ? BAG[i % BAG.length] : null, thread }
      : { kind, top: FROCK[(i * 3) % FROCK.length], bottom: WHITE, band: PRINT[(i * 2 + 1) % PRINT.length], pattern: pr < 0.4 ? 0 : pr < 0.7 ? 1 : 2, ribbon: RIBBON[(i * 5 + 1) % RIBBON.length], hair: 0.2 + r() * 0.3, bag: bag ? BAG[i % BAG.length] : null, thread };
  }
  return school ? { kind, top: WHITE, bottom: r() < 0.6 ? NAVY : KHAKI, band: WHITE, pattern: 0, ribbon: WHITE, hair: 0.2 + r() * 0.5, bag: bag ? BAG[(i + 2) % BAG.length] : null, thread }
    : { kind, top: SHIRT[(i * 3) % SHIRT.length], bottom: SHORTS[(i * 2) % SHORTS.length], band: WHITE, pattern: r() < 0.3 ? 1 : 0, ribbon: WHITE, hair: 0.2 + r() * 0.5, bag: bag ? BAG[(i + 2) % BAG.length] : null, thread };
}

/** 7 Dec (row 19): unique clothes for every child except those in the shared SCHOOL UNIFORM (the one allowed exception, pattern 3 girls / white shirt boys at school), see src/outfitUnique.js. */
export function kidSpec(i, kind, ns = '') {
  const s = kidSpecRaw(i, kind), id = `${ns}kid:${kind}:${i}`, g = kind === 'girl' ? 'girl8' : 'boy10';
  const uniform = (i % 3 === 0); // kidSpecRaw: school = i % 3 === 0
  const c = claimOutfit(id, g, { top: s.top, bot: s.bottom, patT: s.pattern, pats: kind === 'girl' ? [0, 1, 2] : [0, 1], uniform });
  if (!uniform) { s.top = c.top; s.bottom = c.bot; s.pattern = c.patT; } return s;
}

// ---- shader patch (aWom = normalised rest y, upper-arm weight, z, x: added by measure()) ----------------------------------------------------
const VERT_DECL = 'attribute vec4 aWom;\nvarying vec4 vWom;\nattribute float aHd;\nvarying float vHd;'; // 5 Dec: aHd = Head-bone weight (clothes tint stops on the head by weight, not by a low height cut)
const FRAG_DECL = 'varying vec4 vWom;\nvarying float vHd;\nuniform vec3 uTop; uniform vec3 uBot; uniform vec3 uBand; uniform vec3 uRib; uniform vec3 uKid;';
const FRAG = `
{
  vec3 c0 = max(diffuseColor.rgb, vec3(0.0));
  vec3 s = pow(c0, vec3(0.4545));
  float mx = max(s.r, max(s.g, s.b)), mn = min(s.r, min(s.g, s.b));
  float sat = (mx - mn) / max(mx, 0.001), lum = dot(s, vec3(0.299, 0.587, 0.114));
  float y = vWom.x, fz = vWom.z, xx = vWom.w, girl = 1.0 - uKid.y, pat = uKid.x;
  float light = (1.0 - smoothstep(0.24, 0.36, sat)) * smoothstep(0.30, 0.42, lum);
  float cl = light * (1.0 - smoothstep(0.855, 0.865, y)) * (1.0 - smoothstep(0.15, 0.5, vHd)) * smoothstep(0.035, 0.055, y);
  float even = clamp(mix(lum, 0.86, 0.7) / 0.86, 0.78, 1.0);
  vec3 col = uTop;
  if (girl > 0.5) {
    if (pat > 0.5 && pat < 1.5) { float g = max(step(0.8, fract(y * 70.0)), step(0.8, fract((xx + fz) * 70.0))); col = mix(col, uBand, g * 0.75); } // small check
    if (pat > 1.5 && pat < 2.5) col = mix(col, uBand, step(0.72, fract(y * 42.0)) * 0.8);                                                  // print stripe
    if (pat > 2.5) col = mix(col, uBand, (1.0 - smoothstep(0.29, 0.30, y)) * smoothstep(0.235, 0.245, y));                                  // uniform hem band
  } else {
    if (pat > 0.5) { float g = max(step(0.82, fract(y * 60.0)), step(0.82, fract((xx + fz) * 60.0))); col = mix(col, col * 0.62, g); }    // shirt check
    col = mix(uBot, col, smoothstep(0.375, 0.39, y));                                                                                       // shorts below the shirt hem
  }
  vec3 outc = mix(c0, col * even, cl);
  // girl ribbons: light texels in the hair zone, never the face front (eyes stay untouched)
  float rib = girl * light * smoothstep(0.80, 0.82, y) * max(1.0 - step(0.02, fz), step(0.075, abs(xx)));
  outc = mix(outc, uRib * even, rib);
  // hair darkness: dark low-saturation texels on the head, the face front below the hairline excluded
  float zone = smoothstep(0.85, 0.87, y) * (1.0 - step(0.03, fz) * (1.0 - smoothstep(0.955, 0.965, y)));
  float hairT = zone * (1.0 - smoothstep(0.14, 0.24, sat)) * (1.0 - smoothstep(0.40, 0.55, lum));
  outc = mix(outc, outc * 0.5, hairT * uKid.z);
  diffuseColor.rgb = outc;
}`;
const C = (hex) => new THREE.Color(hex);
function patch(mat, spec) {
  if ('roughness' in mat) { mat.roughness = 0.9; mat.metalness = 0; if (mat.roughnessMap) mat.roughnessMap = null; } // matte cotton
  const U = { uTop: { value: C(spec.top) }, uBot: { value: C(spec.bottom) }, uBand: { value: C(spec.band) }, uRib: { value: C(spec.ribbon) }, uKid: { value: new THREE.Vector3(spec.pattern, spec.kind === 'boy' ? 1 : 0, spec.hair) } };
  const prev = mat.onBeforeCompile, prevKey = mat.customProgramCacheKey ? mat.customProgramCacheKey.bind(mat) : () => '';
  mat.onBeforeCompile = (sh, rd) => {
    if (prev) prev(sh, rd);
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + VERT_DECL).replace('#include <begin_vertex>', '#include <begin_vertex>\nvWom = aWom; vHd = aHd;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + FRAG_DECL).replace('#include <map_fragment>', '#include <map_fragment>\n' + FRAG);
  };
  mat.customProgramCacheKey = () => prevKey() + 'kid1';
  mat.userData.kidU = U; mat.needsUpdate = true;
}

// ---- accessories (normalised model space) -----------------------------------------------------------------------------------------------
let accMat = null;
const accMaterial = () => accMat || (accMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0 }));
function back(r, y, dy) { let bz = 9, fzm = -9; for (let i = 0; i < r.n; i++) { if (Math.abs(r.pts[i * 3]) > 0.05 || Math.abs(r.pts[i * 3 + 1] - y) > dy) continue; const z = r.pts[i * 3 + 2]; if (z < bz) bz = z; if (z > fzm) fzm = z; } return { bz, fz: fzm }; }
function bagGeo(r, hex) {
  const sp = new THREE.Vector3().setFromMatrixPosition(r.boneRest.Spine2), parts = [];
  const yb = sp.y - 0.06, { bz } = back(r, yb, 0.02), { bz: bzs, fz: fzs } = back(r, sp.y + 0.05, 0.015);
  const w = 0.2, h = 0.17, d = 0.065; // ~26 x 22 x 8 cm on a 1.3 m child
  { const g = new THREE.BoxGeometry(w, h, d); g.translate(sp.x, yb, bz - d / 2 + 0.004); parts.push(colored(g, hex)); }
  { const g = new THREE.BoxGeometry(w * 0.8, h * 0.4, 0.02); g.translate(sp.x, yb - h * 0.22, bz - d - 0.006); parts.push(colored(g, hex)); } // front pocket
  for (const sx of [-1, 1]) { // straps: up the back, over the shoulder, down the chest
    const x = sp.x + sx * 0.055;
    { const g = new THREE.BoxGeometry(0.022, 0.13, 0.008); g.translate(x, sp.y + 0.06, bzs - 0.004); parts.push(colored(g, '#2a2a2a')); }
    { const g = new THREE.BoxGeometry(0.022, 0.008, fzs - bzs + 0.01); g.translate(x, sp.y + 0.125, (fzs + bzs) / 2); parts.push(colored(g, '#2a2a2a')); }
    { const g = new THREE.BoxGeometry(0.022, 0.15, 0.008); g.translate(x, sp.y + 0.05, fzs + 0.004); parts.push(colored(g, '#2a2a2a')); }
  }
  return mergeGeometries(parts.map(strip));
}
function threadGeo(r, side) {
  const w = wristInfo(r, side); if (!w) return null; const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), w.dir);
  const g = new THREE.TorusGeometry(w.rad + 0.002, 0.0016, 4, 14); g.applyQuaternion(q); const p = w.c.clone().addScaledVector(w.dir, -0.006); g.translate(p.x, p.y, p.z);
  return mergeGeometries([colored(g, '#151515')].map(strip));
}

/** give a freshly loaded / cloned child its look. Returns accessory meshes. */
export function applyKid(root, spec, { cloneMaterial = false } = {}) {
  const r = measure(root); if (!r) return [];
  const bones = {}; root.traverse((o) => { if (o.isBone) bones[o.name.replace(/^mixamorig:?/, '')] = o; });
  let mesh = null; root.traverse((o) => { if (o.isSkinnedMesh && !mesh) mesh = o; });
  if (cloneMaterial) { const src = mesh.material, m = src.clone(); m.onBeforeCompile = src.onBeforeCompile; m.customProgramCacheKey = src.customProgramCacheKey; applyCharLight(m); mesh.material = m; }
  patch(mesh.material, spec);
  const out = [], add = (bn, geo) => {
    const b = bones[bn]; if (!b || !geo || !r.boneRest[bn]) return; geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, accMaterial()); m.matrixAutoUpdate = false; m.matrix.copy(r.boneRest[bn]).invert();
    m.frustumCulled = false; m.castShadow = false; m.userData.kidAcc = bn; b.add(m); out.push(m);
  };
  if (spec.bag) add('Spine2', bagGeo(r, spec.bag));
  if (spec.thread) add(`${spec.thread}Hand`, threadGeo(r, spec.thread));
  return out;
}

// ---- roaming: groups on the road shoulders near their anchor (movement engine: src/crowd.js groupUpdate) ---------------------------------------
/** 3 Dec: Tripo's run clip carries a constant Hips offset (z about +0.5 m, walk 0): blending it in slid the kid half a metre every run burst. Copy the idle clip's Hips x/z into every clip. */
function zeroRootDrift(clips) {
  const ref = clips.find((c) => /idle/i.test(c.name)); if (!ref) return;
  const hp = (c) => c.tracks.find((t) => /Hips\.position$/.test(t.name)), r0 = hp(ref); if (!r0) return;
  for (const c of clips) { const t = hp(c); if (!t || t === r0) continue; const v = t.values; for (let i = 0; i + 2 < v.length; i += 3) { v[i] = r0.values[0]; v[i + 2] = r0.values[2]; } }
}
export function createKidsBystanders(scene, { getPlayer, getCamera, groundAt }) {
  const paths = crowd.buildWalkPaths(), ix = crowd.sampleIndex(paths);
  const tpls = {}, groups = [], stats = { active: 0, loaded: [], err: null, drawCalls: 0, tris: 0, groups: [] };
  if (typeof window !== 'undefined') window.__kids = { stats, groups };
  if (!paths.length) { stats.err = 'no roads'; return { update() {} }; }
  const env = { canSwap, notePop, groundAt };
  let slot = 0;
  for (const G of GROUPS) {
    const nm = G.at.find((n) => ANCHORS[n]); if (!nm) continue;
    groups.push({ name: nm, anchor: ANCHORS[nm], kinds: [...G.kids].map((c) => (c === 'g' ? 'girl' : 'boy')), slots: [...G.kids].map(() => slot++), g: null, idx: groups.length });
    stats.groups.push(`${nm}:${G.kids.length}`);
  }
  async function load(key) {
    try {
      const { fetchModel, getGLTFLoader, assetUrl, exemptModelUrls } = await import('./loaders.js');
      const url = assetUrl(`assets/models/${KID_FILES[key].file}.glb`); exemptModelUrls.add(url);
      const g = await getGLTFLoader().parseAsync(await fetchModel(url), url.slice(0, url.lastIndexOf('/') + 1));
      const root = g.scene; root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; [].concat(o.material).forEach(applyCharLight); } });
      root.updateMatrixWorld(true); const box = new THREE.Box3().setFromObject(root), k = KID_FILES[key].h / (box.max.y - box.min.y);
      root.scale.setScalar(k); root.position.y = -box.min.y * k; root.updateMatrixWorld(true);
      flatFaceLight(root, KID_FILES[key].file);
      measure(root); zeroRootDrift(g.animations); g.animations.forEach((c) => amplifyWalk(c));
      let loGeo = null; try { loGeo = await crowd.loadLoGeometry(KID_FILES[key].file, measure); } catch (e) { console.warn('[crowd] lo', e); } // 3 Dec: 3.5k-triangle twin for walkers beyond 20 m
      tpls[key] = { root, clips: g.animations, loGeo }; stats.loaded.push(key);
    } catch (e) { stats.err = `${key}: ${e && e.message || e}`; console.warn('[kids]', e); }
  }
  (async () => { await load('girl'); await load('boy'); })();

  function makeKid(kind, i, k) {
    const t = tpls[kind]; const outer = new THREE.Group(); outer.name = `kid_bystander_${i}`; const body = cloneSkinned(t.root); outer.add(body);
    const acc = applyKid(body, kidSpec(i, kind), { cloneMaterial: true });
    const mixer = new THREE.AnimationMixer(body), clip = (re) => mixer.clipAction(t.clips.find((c) => re.test(c.name)) || t.clips[0]);
    const idle = clip(/idle/i), walk = clip(/walk/i), run = clip(/run/i);
    for (const x of [idle, walk, run]) { x.play(); x.time = Math.random() * x.getClip().duration; }
    const gv = 0.95 + 0.1 * Math.random(); // personal gait (+-5 %), on top of the random phase
    outer.visible = false; scene.add(outer); cullable(body);
    let skin = null; body.traverse((o) => { if (o.isSkinnedMesh && !skin) skin = o; });
    return { gv, cw: crowd.person(2), sideOff: kidSideOff(k), outer, body, acc, mixer, idle, walk, run, wW: 0, wR: 0, accOn: true, skin, geoFull: skin && skin.geometry, geoLo: t.loGeo, lo: false };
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
        if (!tpls.girl || !tpls.boy || built > groups.indexOf(G) || groups.indexOf(G) !== built) continue;
        G.g = crowd.makeGroup(G.kinds.map((kd, k) => makeKid(kd, G.slots[k], k)), { ...WALK_CFG, type: G.idx % 2 === 0 ? 0 : 1, anchors: [G.anchor], cool: G.idx * 1.5 }); built++;
      }
      const g = G.g, was = g.on, on = crowd.groupUpdate(g, dt, pl, env, ix);
      if (!on) { if (was) g.members.forEach((m) => { m.outer.visible = false; }); continue; }
      act += g.members.length;
      for (const m of g.members) {
        m.outer.visible = true; const gy = groundAt(m.x, m.z); crowd.lodUpdate(m, Math.hypot(m.x - pl.x, m.z - pl.z), inView(m.x, gy, m.z)); m.outer.position.set(m.x, gy, m.z); m.outer.rotation.y = m.yaw; m.outer.scale.setScalar(Math.max(0.02, m.sc));
        const spd = m.cw.spd, run = g.running && spd > 1.5, tw = spd > 0.3 && !run ? 1 : 0, tr = run ? 1 : 0;
        m.wW += (tw - m.wW) * Math.min(1, dt * 5); m.wR += (tr - m.wR) * Math.min(1, dt * 5);
        m.walk.setEffectiveWeight(m.wW); m.run.setEffectiveWeight(m.wR); m.idle.setEffectiveWeight(Math.max(0, 1 - m.wW - m.wR));
        m.walk.timeScale = Math.max(0.5, Math.min(1.7, m.gv * spd / WALK_REF)); m.run.timeScale = Math.max(0.6, Math.min(1.3, spd / RUN_REF)); // stride follows the real speed
        m.mixer.update(dt);
        const accOn = Math.hypot(m.x - pl.x, m.z - pl.z) < ACC_FAR; if (accOn !== m.accOn) { m.accOn = accOn; for (const a of m.acc) a.visible = accOn; }
        dc += 1 + (accOn ? m.acc.length : 0); tri += m.lo ? crowd.LOD_TRIS.lo : crowd.LOD_TRIS.full;
      }
    }
    stats.active = act; stats.drawCalls = dc; stats.tris = tri;
  }
  return { update, groups };
}
