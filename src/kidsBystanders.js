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
import { canSwap, notePop } from './canSwap.js';
import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { applyCharLight, flatFaceLight } from './characterLight.js';
import * as crowd from './crowd.js'; // 3 Dec: people never overlap objects, vehicles or each other
import { buildRoamPaths, pointAt } from './roamingTraffic.js';
import { rng, measure, wristInfo, colored, strip } from './womenBystanders.js';
import { ANCHORS } from './anchors.js';

export const KID_FILES = { girl: { file: 'bys_girl8', h: 1.27 }, boy: { file: 'bys_boy10', h: 1.37 } };
const SPAWN_MIN = 46, SPAWN_MAX = 80, DESPAWN = 95, KEEP_AWAY = 16, RESUME = 18, TURN_AT = 25, ACC_FAR = 35, WALK_REF = 1.0, RUN_REF = 2.6;
// groups: anchor name, kinds (g = girl, b = boy). 8 children.
const GROUPS = [{ at: ['school'], kids: 'gbg' }, { at: ['pond', 'johad'], kids: 'bb' }, { at: ['house', 'tvhouse'], kids: 'gb' }, { at: ['yard_houses', 'yard_chaupal'], kids: 'gb' }];

const FROCK = ['#c23a4a', '#2f6fb0', '#e0b030', '#3f8f4a', '#d86aa0', '#7a4fa0', '#e07a2a', '#2a8a8a']; // picked by index step 3
const PRINT = ['#f2ead8', '#8c1c1c', '#1e3a7a', '#e6c050', '#2b6b2b'];
const RIBBON = ['#f4f2ec', '#c0262d', '#2a4bb0', '#d4a020', '#d86aa0', '#1f8a3a'];
const SHIRT = ['#5a8fc8', '#e8e2d0', '#c0473a', '#4f8a4a', '#d6b24a', '#7a5aa0', '#3a4a6a', '#d88a5a'];
const SHORTS = ['#3a3a40', '#6b5a40', '#2d3d5a', '#5a5a5a', '#4a3a30'];
const BAG = ['#1e3a7a', '#8c1c2b', '#c0262d', '#2b6b2b', '#3a3a40', '#2a6fb0'];
const NAVY = '#24305a', MAROON = '#6a1a26', KHAKI = '#9a8a5a', WHITE = '#f2f0ea';

/** deterministic look for slot / review index i, kind 'girl' | 'boy' */
export function kidSpec(i, kind) {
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

// ---- shader patch (aWom = normalised rest y, upper-arm weight, z, x: added by measure()) ----------------------------------------------------
const VERT_DECL = 'attribute vec4 aWom;\nvarying vec4 vWom;';
const FRAG_DECL = 'varying vec4 vWom;\nuniform vec3 uTop; uniform vec3 uBot; uniform vec3 uBand; uniform vec3 uRib; uniform vec3 uKid;';
const FRAG = `
{
  vec3 c0 = max(diffuseColor.rgb, vec3(0.0));
  vec3 s = pow(c0, vec3(0.4545));
  float mx = max(s.r, max(s.g, s.b)), mn = min(s.r, min(s.g, s.b));
  float sat = (mx - mn) / max(mx, 0.001), lum = dot(s, vec3(0.299, 0.587, 0.114));
  float y = vWom.x, fz = vWom.z, xx = vWom.w, girl = 1.0 - uKid.y, pat = uKid.x;
  float light = (1.0 - smoothstep(0.16, 0.26, sat)) * smoothstep(0.40, 0.55, lum);
  float cl = light * (1.0 - smoothstep(0.79, 0.80, y)) * smoothstep(0.035, 0.055, y);
  float even = clamp(mix(lum, 0.86, 0.7) / 0.86, 0.78, 1.08);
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
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + VERT_DECL).replace('#include <begin_vertex>', '#include <begin_vertex>\nvWom = aWom;');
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

// ---- roaming: groups on the road shoulders near their anchor -------------------------------------------------------------------------------
export function createKidsBystanders(scene, { getPlayer, getCamera, groundAt }) {
  const all = buildRoamPaths().filter((p) => p.len > 20);
  const tpls = {}, groups = [], stats = { active: 0, loaded: [], err: null, drawCalls: 0, tris: 0, groups: [] };
  if (typeof window !== 'undefined') window.__kids = { stats, groups };
  if (!all.length) { stats.err = 'no roads'; return { update() {} }; }
  const near = (a, R) => all.filter((p) => p.pts.some(([x, z]) => Math.hypot(x - a.x, z - a.z) < R));
  let slot = 0;
  for (const G of GROUPS) {
    const nm = G.at.find((n) => ANCHORS[n]); if (!nm) continue; const a = ANCHORS[nm];
    let paths = near(a, 45); if (!paths.length) paths = near(a, 90); if (!paths.length) continue;
    groups.push({ name: nm, paths, kinds: [...G.kids].map((c) => (c === 'g' ? 'girl' : 'boy')), slots: [...G.kids].map(() => slot++), members: null, on: false, cool: groups.length * 2, run: 0, runCool: 8 });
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
      measure(root);
      tpls[key] = { root, clips: g.animations }; stats.loaded.push(key);
    } catch (e) { stats.err = `${key}: ${e && e.message || e}`; console.warn('[kids]', e); }
  }
  (async () => { await load('girl'); await load('boy'); })();

  function makeKid(kind, i) {
    const t = tpls[kind]; const outer = new THREE.Group(); outer.name = `kid_bystander_${i}`; const body = cloneSkinned(t.root); outer.add(body);
    const acc = applyKid(body, kidSpec(i, kind), { cloneMaterial: true });
    const mixer = new THREE.AnimationMixer(body), clip = (re) => mixer.clipAction(t.clips.find((c) => re.test(c.name)) || t.clips[0]);
    const idle = clip(/idle/i), walk = clip(/walk/i), run = clip(/run/i);
    for (const x of [idle, walk, run]) { x.play(); x.time = Math.random() * x.getClip().duration; }
    outer.visible = false; scene.add(outer); cullable(body);
    return { cw: crowd.person(2), outer, body, acc, mixer, idle, walk, run, wW: 1, wR: 0, yaw: 0, accOn: true };
  }
  function cullable(body) {
    body.updateMatrixWorld(true);
    body.traverse((o) => { if (o.isSkinnedMesh) { o.skeleton.update(); o.computeBoundingSphere(); if (o.boundingSphere) o.boundingSphere.radius = o.boundingSphere.radius * 1.4 + 0.3; o.frustumCulled = true; } });
  }
  const tmpF = new THREE.Vector3();
  function spawn(g, pl, fwd) {
    for (let tries = 0; tries < 12; tries++) {
      const path = g.paths[Math.floor(Math.random() * g.paths.length)], s = Math.random() * path.len, c = pointAt(path, s), dx = c.x - pl.x, dz = c.z - pl.z, d = Math.hypot(dx, dz);
      if (d < SPAWN_MIN || d > SPAWN_MAX) continue;
      if (!canSwap({ x: c.x, y: groundAt(c.x, c.z), z: c.z }, 7)) continue; // never spawn where anyone can see it
      Object.assign(g, { path, s, dir: Math.random() < 0.5 ? 1 : -1, side: Math.random() < 0.5 ? 1 : -1, speed: 0.9 + Math.random() * 0.3, stopT: 0, nextStop: 10 + Math.random() * 20, run: 0, runCool: 4 + Math.random() * 10, on: true, yielded: false, step: 0 });
      g.offset = Math.min(g.path.w / 2 + 0.6, 4.5);
      g.members.forEach((m) => { m.outer.visible = true; }); if (!place(g, 0, true)) { g.members.forEach((m) => { crowd.remove(m.cw); m.outer.visible = false; }); g.on = false; continue; } return true;
    }
    return false;
  }
  function place(g, dt, snap) {
    let allOk = true;
    g.members.forEach((m, k) => {
      const s = g.s - g.dir * (k * 1.3 + (k % 2) * 0.4), p = g.path, c = pointAt(p, s), b = pointAt(p, s + 1.5 * g.dir), q = pointAt(p, s - 1.5 * g.dir);
      let fx = b.x - q.x, fz = b.z - q.z; const l = Math.hypot(fx, fz) || 1; fx /= l; fz /= l;
      const off = (g.offset + g.step) * g.side + (k % 2 ? 0.7 : -0.2) * g.side, ix = c.x + fz * off, iz = c.z - fx * off;
      if (!m.cw.on) crowd.register(m.cw, ix, iz);
      const r = crowd.step(m.cw, ix, iz, fz, -fx, off, p.w / 2, fx, fz, dt, snap), x = r.x, z = r.z, want = r.yaw; crowd.update(m.cw, x, z); if (!r.ok) allOk = false;
      let dy = want - m.yaw; while (dy > Math.PI) dy -= 2 * Math.PI; while (dy < -Math.PI) dy += 2 * Math.PI;
      m.yaw = snap ? want : m.yaw + dy * Math.min(1, dt * 4);
      m.outer.position.set(x, groundAt(x, z), z); m.outer.rotation.y = m.yaw;
    });
    return allOk;
  }
  let fwd = null, lastPl = null;
  function update(dt) {
    const pl = getPlayer(); if (!pl) return;
    if (lastPl) { const mx = pl.x - lastPl.x, mz = pl.z - lastPl.z, m = Math.hypot(mx, mz); if (m > 0.05) fwd = { x: mx / m, z: mz / m }; }
    lastPl = { x: pl.x, z: pl.z };
    const cam = getCamera && getCamera(); if (cam) { cam.getWorldDirection(tmpF); const l = Math.hypot(tmpF.x, tmpF.z); if (l > 0.1) fwd = { x: tmpF.x / l, z: tmpF.z / l }; }
    let act = 0, dc = 0, tri = 0;
    for (const g of groups) {
      if (!g.members) { if (!tpls.girl || !tpls.boy) continue; g.members = g.kinds.map((kd, k) => makeKid(kd, g.slots[k])); }
      if (!g.on) { g.cool -= dt; if (g.cool <= 0 && !spawn(g, pl, fwd)) g.cool = 2; if (!g.on) continue; }
      const c = pointAt(g.path, g.s), d = Math.hypot(c.x - pl.x, c.z - pl.z);
      if (d > DESPAWN && canSwap({ x: c.x, y: groundAt(c.x, c.z), z: c.z }, 7)) { notePop('kid', c, 7); g.members.forEach((m) => crowd.remove(m.cw)); g.on = false; g.members.forEach((m) => { m.outer.visible = false; }); g.cool = 1 + Math.random() * 3; continue; }
      act += g.members.length;
      // keep clear: inside KEEP_AWAY stop, step aside ~0.8 m and idle (face along the lane); walk on once the player is past RESUME
      if (groups.indexOf(g) % 2 === 0) { // type A: turns and walks away early (from ~25 m), own pace, never stops for the player
        if (d < TURN_AT && !g.turned) { g.turned = true; const b = pointAt(g.path, g.s + g.dir), ax = b.x - c.x, az = b.z - c.z; if (ax * (pl.x - c.x) + az * (pl.z - c.z) > 0) { g.dir = -g.dir; g.run = 0; } } else if (d > TURN_AT + 6) g.turned = false;
      } else if (d < KEEP_AWAY) { g.yielded = true; g.run = 0; } else if (d > RESUME) g.yielded = false; // type B: stop, step aside, idle
      g.step += ((g.yielded ? 0.8 : 0) - g.step) * Math.min(1, dt * 2);
      let moving = false;
      if (g.yielded) { /* idle at the side */ } else if (g.stopT > 0) g.stopT -= dt;
      else {
        if (g.run > 0) g.run -= dt; else { g.runCool -= dt; if (g.runCool <= 0 ) { g.run = 2 + Math.random() * 3; g.runCool = 8 + Math.random() * 14; } } // short run bursts
        const v = g.run > 0 ? RUN_REF * (0.9 + 0.1 * g.speed) : g.speed;
        const cs = Math.min(...g.members.map((m) => m.cw.slow)); if (g.members.some((m) => m.cw.turn)) { g.dir = -g.dir; g.run = 0; g.members.forEach((m) => { m.cw.turn = false; }); } g.s += g.dir * v * cs * dt; moving = cs > 0.15; g.nextStop -= dt;
        if (g.s <= 0 || g.s >= g.path.len) { g.s = Math.max(0, Math.min(g.path.len, g.s)); g.dir = -g.dir; g.stopT = 2 + Math.random() * 3; g.run = 0; }
        else if (g.nextStop <= 0  && g.run <= 0) { g.stopT = 3 + Math.random() * 6; g.nextStop = 12 + Math.random() * 25; }
      }
      place(g, dt, false);
      const running = moving && g.run > 0, tw = moving && !running ? 1 : 0, tr = running ? 1 : 0, accOn = d < ACC_FAR;
      for (const m of g.members) {
        m.wW += (tw - m.wW) * Math.min(1, dt * 5); m.wR += (tr - m.wR) * Math.min(1, dt * 5);
        m.walk.setEffectiveWeight(m.wW); m.run.setEffectiveWeight(m.wR); m.idle.setEffectiveWeight(Math.max(0, 1 - m.wW - m.wR));
        m.walk.timeScale = g.speed / WALK_REF;
        m.mixer.update(dt);
        if (accOn !== m.accOn) { m.accOn = accOn; for (const a of m.acc) a.visible = accOn; }
        dc += 1 + (accOn ? m.acc.length : 0); tri += 15000;
      }
    }
    stats.active = act; stats.drawCalls = dc; stats.tris = tri;
  }
  return { update, groups };
}
