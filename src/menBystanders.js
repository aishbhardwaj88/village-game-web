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
import { canSwap, notePop } from './canSwap.js';
import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { applyCharLight, flatFaceLight } from './characterLight.js';
import * as crowd from './crowd.js'; // 3 Dec: people never overlap objects, vehicles or each other
import { buildRoamPaths, pointAt } from './roamingTraffic.js';
import { rng, measure, wristInfo, colored, strip } from './womenBystanders.js';
import { buildMoustache, buildGamchha } from './charVariants.js';
import { ANCHORS } from './anchors.js';

export const MAN_FILES = { m35: { file: 'bys_m35', h: 1.71, hem: 0.465, lipY: 0.880, topY: 0.8975, botY: 0.8905, cx: -0.003 }, m55: { file: 'bys_m55', h: 1.68, hem: 0.33, lipY: 0.876, topY: 0.8925, botY: 0.8860, cx: 0.0015 } };
const FACE_CX = 0.006, SHOULDER_X = 0.09;
const SPAWN_MIN = 46, SPAWN_MAX = 80, DESPAWN = 95, KEEP_AWAY = 16, RESUME = 18, TURN_AT = 25, ACC_FAR = 35, WALK_REF = 1.0, PAUSE_R = 18;
// groups: anchor names (first found wins), bases (a = m35, b = m55). 8 men, 4 + 4.
const GROUPS = [{ at: ['teastall'], men: 'ab' }, { at: ['store'], men: 'b' }, { at: ['chaupal', 'yard_chaupal', 'chowk'], men: 'ba' }, { at: ['bazaar'], men: 'a' }, { at: ['dairy', 'khalihan'], men: 'b' }, { at: ['tubewell', 'field'], men: 'a' }];

const SHIRT = ['#e8e2d0', '#8fb0d0', '#c9b38a', '#6f8f6a', '#3f5a8a', '#a85a4a', '#d8cfa8', '#7a6a8a']; // off-white, pale blue, beige, sage, blue, rust, cream, mauve-grey; step 3
const TROUSER = ['#5a5a5e', '#3a3a40', '#6b5a40', '#2d3d5a', '#a89a80'];
const KURTA = ['#ece6d6', '#d8cfb4', '#a7b8c8', '#c9b48a', '#8a9a7a', '#b8a090', '#7a8aa0']; // white, cream, pale blue, fawn, olive-grey, dusty brown, slate; step 3
const PYJAMA = ['#ece6d6', '#e0d8c4', '#cfc6b0', '#b8b0a0'];
const MOUS_DARK = ['#17120e', '#241a14', '#1b140f'], MOUS_GREY = ['#8a857c', '#bdb8ae', '#3a3530'];

/** deterministic look for pool slot / review index i on base 'm35' | 'm55' */
export function manSpec(i, base) {
  const r = rng(5000 + i * 37 + (base === 'm55' ? 900 : 0)); r();
  const old = base === 'm55', s = { base };
  if (!old) { s.top = SHIRT[(i * 3) % SHIRT.length]; s.bottom = TROUSER[(i * 2) % TROUSER.length]; s.pattern = i % 3 === 1 ? 1 : 0; s.hair = { dark: 0.2 + r() * 0.5, grey: r() < 0.25 ? 0.25 : 0 }; }
  else { s.top = KURTA[(i * 3) % KURTA.length]; s.bottom = PYJAMA[i % PYJAMA.length]; s.pattern = 0; s.hair = { dark: r() < 0.3 ? 0.45 : 0.1 * r(), grey: 0 }; }
  const m = r(); s.moustache = i % 4 !== 3 ? { color: old ? MOUS_GREY[(i + (m < 0.5 ? 0 : 1)) % MOUS_GREY.length] : MOUS_DARK[i % MOUS_DARK.length], size: 0.9 + r() * 0.3 } : null;
  s.gamchha = i % 3 === 0 ? { color: '#b4261f' } : null;
  s.watch = i % 2 === (old ? 0 : 1) || r() < 0.2;
  return s;
}

// ---- shader patch (aWom = normalised rest y, upper-arm weight, z, x: added by measure()) ----------------------------------------------------
const VERT_DECL = 'attribute vec4 aWom;\nvarying vec4 vWom;';
const FRAG_DECL = 'varying vec4 vWom;\nuniform vec3 uTop; uniform vec3 uBot; uniform vec4 uMan;';
const FRAG = `
{
  vec3 c0 = max(diffuseColor.rgb, vec3(0.0));
  vec3 s = pow(c0, vec3(0.4545));
  float mx = max(s.r, max(s.g, s.b)), mn = min(s.r, min(s.g, s.b));
  float sat = (mx - mn) / max(mx, 0.001), lum = dot(s, vec3(0.299, 0.587, 0.114));
  float y = vWom.x, fz = vWom.z, xx = vWom.w, pat = uMan.x, hem = uMan.y;
  float light = (1.0 - smoothstep(0.10, 0.15, sat)) * smoothstep(0.40, 0.55, lum);
  float cl = light * (1.0 - smoothstep(0.815, 0.825, y)) * smoothstep(0.035, 0.055, y);
  float even = clamp(mix(lum, 0.86, 0.7) / 0.86, 0.78, 1.08);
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
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + VERT_DECL).replace('#include <begin_vertex>', '#include <begin_vertex>\nvWom = aWom;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + FRAG_DECL).replace('#include <map_fragment>', '#include <map_fragment>\n' + FRAG);
  };
  mat.customProgramCacheKey = () => prevKey() + 'man1';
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
  if (spec.moustache) add('Head', buildMoustache(r, MAN_FILES[spec.base], spec.moustache));
  if (spec.gamchha) add('Spine2', buildGamchha(r, { shoulderX: SHOULDER_X }, spec.gamchha));
  if (spec.watch) add('LeftHand', watchGeo(r));
  return out;
}

// ---- roaming: singly or in pairs on the roads near their anchor, longer pauses close to it -----------------------------------------------
export function createMenBystanders(scene, { getPlayer, getCamera, groundAt }) {
  const all = buildRoamPaths().filter((p) => p.len > 20);
  const tpls = {}, groups = [], stats = { active: 0, loaded: [], err: null, drawCalls: 0, tris: 0, groups: [] };
  if (typeof window !== 'undefined') window.__men = { stats, groups };
  if (!all.length) { stats.err = 'no roads'; return { update() {} }; }
  const near = (a, R) => all.filter((p) => p.pts.some(([x, z]) => Math.hypot(x - a.x, z - a.z) < R));
  let slot = 0;
  for (const G of GROUPS) {
    const nm = G.at.find((n) => ANCHORS[n]); if (!nm) continue; const a = ANCHORS[nm];
    let paths = near(a, 45); if (!paths.length) paths = near(a, 90); if (!paths.length) continue;
    groups.push({ name: nm, a, paths, bases: [...G.men].map((c) => (c === 'a' ? 'm35' : 'm55')), slots: [...G.men].map(() => slot++), members: null, on: false, cool: groups.length * 1.5 });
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
      tpls[key] = { root, clips: g.animations }; stats.loaded.push(key);
    } catch (e) { stats.err = `${key}: ${e && e.message || e}`; console.warn('[men]', e); }
  }
  (async () => { await load('m35'); await load('m55'); })();

  function makeMan(base, i) {
    const t = tpls[base]; const outer = new THREE.Group(); outer.name = `man_bystander_${i}`; const body = cloneSkinned(t.root); outer.add(body);
    const acc = applyMan(body, manSpec(i, base), { cloneMaterial: true });
    const mixer = new THREE.AnimationMixer(body), clip = (re) => mixer.clipAction(t.clips.find((c) => re.test(c.name)) || t.clips[0]);
    const idle = clip(/idle/i), walk = clip(/walk/i);
    for (const x of [idle, walk]) { x.play(); x.time = Math.random() * x.getClip().duration; }
    outer.visible = false; scene.add(outer); cullable(body);
    return { cw: crowd.person(1), outer, body, acc, mixer, idle, walk, wW: 1, yaw: 0, accOn: true };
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
      if (!canSwap({ x: c.x, y: groundAt(c.x, c.z), z: c.z }, 3)) continue; // never spawn where anyone can see it
      Object.assign(g, { path, s, dir: Math.random() < 0.5 ? 1 : -1, side: Math.random() < 0.5 ? 1 : -1, speed: 1.0 + Math.random() * 0.25, stopT: 0, nextStop: 8 + Math.random() * 18, on: true, yielded: false, step: 0 });
      g.offset = Math.min(g.path.w / 2 + 0.6, 4.5);
      g.members.forEach((m) => { m.outer.visible = true; }); if (!place(g, 0, true)) { g.members.forEach((m) => { crowd.remove(m.cw); m.outer.visible = false; }); g.on = false; continue; } return true;
    }
    return false;
  }
  function place(g, dt, snap) {
    let allOk = true;
    g.members.forEach((m, k) => {
      const s = g.s - g.dir * (k * 0.35), p = g.path, c = pointAt(p, s), b = pointAt(p, s + 1.5 * g.dir), q = pointAt(p, s - 1.5 * g.dir);
      let fx = b.x - q.x, fz = b.z - q.z; const l = Math.hypot(fx, fz) || 1; fx /= l; fz /= l;
      const off = (g.offset + g.step) * g.side + (k ? 0.75 : 0) * g.side, ix = c.x + fz * off, iz = c.z - fx * off;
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
      if (!g.members) { if (!tpls.m35 || !tpls.m55) continue; g.members = g.bases.map((b, k) => makeMan(b, g.slots[k])); }
      if (!g.on) { g.cool -= dt; if (g.cool <= 0 && !spawn(g, pl, fwd)) g.cool = 2; if (!g.on) continue; }
      const c = pointAt(g.path, g.s), d = Math.hypot(c.x - pl.x, c.z - pl.z);
      if (d > DESPAWN && canSwap({ x: c.x, y: groundAt(c.x, c.z), z: c.z }, 3)) { notePop('man', c, 3); g.members.forEach((m) => crowd.remove(m.cw)); g.on = false; g.members.forEach((m) => { m.outer.visible = false; }); g.cool = 1 + Math.random() * 3; continue; }
      act += g.members.length;
      // keep clear: inside KEEP_AWAY stop, step aside ~0.8 m and idle (face along the lane); walk on once the player is past RESUME
      if (groups.indexOf(g) % 2 === 0) { // type A: turns and walks away early (from ~25 m), own pace, never stops for the player
        if (d < TURN_AT && !g.turned) { g.turned = true; const b = pointAt(g.path, g.s + g.dir), ax = b.x - c.x, az = b.z - c.z; if (ax * (pl.x - c.x) + az * (pl.z - c.z) > 0) { g.dir = -g.dir;  } } else if (d > TURN_AT + 6) g.turned = false;
      } else if (d < KEEP_AWAY) { g.yielded = true;  } else if (d > RESUME) g.yielded = false; // type B: stop, step aside, idle
      g.step += ((g.yielded ? 0.8 : 0) - g.step) * Math.min(1, dt * 2);
      let moving = false;
      if (g.yielded) { /* idle at the side */ } else if (g.stopT > 0) g.stopT -= dt;
      else {
        const cs = Math.min(...g.members.map((m) => m.cw.slow)); if (g.members.some((m) => m.cw.turn)) { g.dir = -g.dir; g.members.forEach((m) => { m.cw.turn = false; }); } g.s += g.dir * g.speed * cs * dt; moving = cs > 0.15; g.nextStop -= dt;
        const atAnchor = Math.hypot(c.x - g.a.x, c.z - g.a.z) < PAUSE_R;
        if (g.s <= 0 || g.s >= g.path.len) { g.s = Math.max(0, Math.min(g.path.len, g.s)); g.dir = -g.dir; g.stopT = 2 + Math.random() * 3; }
        else if ((g.nextStop <= 0 || (atAnchor && g.nextStop < 4)) ) { g.stopT = atAnchor ? 8 + Math.random() * 10 : 3 + Math.random() * 5; g.nextStop = 12 + Math.random() * 25; } // chatting near the tea stall / store / chaupal
      }
      place(g, dt, false);
      const tw = moving ? 1 : 0, accOn = d < ACC_FAR;
      for (const m of g.members) {
        m.wW += (tw - m.wW) * Math.min(1, dt * 5);
        m.walk.setEffectiveWeight(m.wW); m.idle.setEffectiveWeight(Math.max(0, 1 - m.wW));
        m.walk.timeScale = g.speed / WALK_REF;
        m.mixer.update(dt);
        if (accOn !== m.accOn) { m.accOn = accOn; for (const a of m.acc) a.visible = accOn; }
        dc += 1 + (accOn ? m.acc.length : 0); tri += 15000 + (accOn ? 900 : 0);
      }
    }
    stats.active = act; stats.drawCalls = dc; stats.tris = tri;
  }
  return { update, groups };
}
