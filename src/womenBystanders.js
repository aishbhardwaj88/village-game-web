/**
 * 2 Dec: WOMEN BYSTANDERS (owner: "randomly walking and roaming around in the village ... change the colour of their clothes and hair and add some
 * accessories to differentiate them. They will be bystanders and will always be shown far away").
 * Two Tripo bases (bys_w35.glb ~35, bys_w50.glb ~50: off-white saree, pallu over the left shoulder, plain blouse, low bun), Mixamo rig, clips idle + walk.
 *   (a) clothes: a shader patch tints the light low-saturation CLOTH texels (body below the neck) to a saree colour; upper-arm cloth (sleeves) takes the
 *       blouse colour; optional cheap pattern (border band at the hem, or a fine check) computed from the rest-pose position. Texture shading is kept.
 *   (b) hair: darker or greyer (dark/grey low-saturation texels on the head, the front of the face is excluded). Eyes are never painted.
 *   (c) accessories built in code, merged per bone (Head: bindi, gajra round the bun, earrings, nose pin; each wrist: glass bangles), hidden past ACC_FAR.
 * Every look is seeded by the pool slot (random but deterministic: the same woman always looks the same).
 * Roaming: POOL women walk the shoulders of the village roads (layout roads, src/roamingTraffic.js buildRoamPaths), stop now and then, turn back at road
 * ends, spawn SPAWN_MIN..SPAWN_MAX m from the player (never in front of the camera closer than FRONT_CLEAR), turn away when the player comes within
 * KEEP_AWAY m and despawn inside MIN_DIST or past DESPAWN. Mixers are tiered by src/characterLOD.js like every rigged character.
 */
import { amplifyWalk, WALK_REF as WALK_REFS } from './walkClip.js'; // 4 Dec: longer strides, measured stance-foot speed per body type
import { canSwap, notePop } from './canSwap.js';
import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { applyCharLight, flatFaceLight } from './characterLight.js';
import { ANCHORS } from './anchors.js';
import { claimOutfit } from './outfitUnique.js'; // 7 Dec (row 19): no two people share clothes
import * as crowd from './crowd.js'; // 3 Dec: people never overlap objects, vehicles or each other

export const WOMAN_FILES = { w35: { file: 'bys_w35', h: 1.55 }, w50: { file: 'bys_w50', h: 1.52 } };
const POOL = 18, ACC_FAR = 35, WALK_REF = WALK_REFS.woman;
/** 3 Dec: walking set-up (shared with tools/crowd-sim.mjs): 18 women, each tied to one place 60% of the time so every street gets some, anywhere otherwise */
export const WALK_CFG = { count: POOL, anchorNames: ['westgali', 'eastgali', 'house', 'school', 'halwai', 'post', 'ration', 'temple', 'baagh', 'canal', 'dairy', 'pond', 'gaushala', 'gurudwara', 'masjid', 'mandi', 'jain', 'maidan', 'cane', 'tubewell', 'chowk', 'highway'], cfg: { speed: [1.05, 1.35], firstStop: [12, 30], stopEvery: [15, 45], stopDur: [3, 9], endPause: [2, 5], radius: 2.5, label: 'woman' } };

// realistic village palette (sRGB)
const SAREE = ['#e0a020', '#33407a', '#7a1f2b', '#4f9a3a', '#d1357a', '#1f6f8b', '#9a7ab8', '#6b2f6e', '#2f7d6a', '#b5462c']; // 2 Dec: hue families alternate; picked by index (step 3) so neighbours never repeat a family
const BORDER = ['#c8a040', '#8c1c1c', '#1e3a7a', '#e6c050', '#2b6b2b', '#5a1e4a'];
const BLOUSE = ['#8c1c1c', '#1e3a7a', '#2b6b2b', '#d08a20', '#5a1e4a', '#3a3a3a', '#b5462c', '#d6cfb8'];
const BANGLE = ['#c0262d', '#1f8a3a', '#2a4bb0', '#d4a020', '#a01f6a', '#dcd6c6'];
const GOLD = '#c99a3a';

export function rng(seed) { let s = (seed * 9301 + 49297) % 233280 || 1; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; }
const pick = (r, a) => a[Math.floor(r() * a.length) % a.length];

/** deterministic look for pool slot / review index i on base 'w35' | 'w50' */
function womanSpecRaw(i, base) {
  const r = rng(1000 + i * 37 + (base === 'w50' ? 500 : 0));
  r(); const saree = SAREE[(i * 3 + (base === 'w50' ? 5 : 0)) % SAREE.length], pr = r(); // 2 Dec: owner review, 3 of 8 came out orange-red
  return {
    base, saree, blouse: pick(r, BLOUSE),
    pattern: pr < 0.4 ? 0 : pr < 0.8 ? 1 : 2, border: pick(r, BORDER),
    hair: base === 'w50' ? { grey: 0.2 + r() * 0.6, dark: 0 } : { grey: r() < 0.2 ? 0.15 : 0, dark: r() * 0.5 },
    bindi: { color: r() < 0.7 ? '#b0101a' : '#6a0f1e', size: 0.7 + r() * 0.6 },
    gajra: r() < 0.55, bangles: r() < 0.7 ? pick(r, BANGLE) : null, earrings: r() < 0.85, nosePin: r() < 0.45,
  };
}

/** 7 Dec (row 19): unique clothes (saree colour + blouse colour + print id), see src/outfitUnique.js. ns separates other systems that reuse the indices. */
export function womanSpec(i, base, ns = '') {
  const s = womanSpecRaw(i, base), c = claimOutfit(`${ns}woman:${base}:${i}`, base, { top: s.saree, bot: s.blouse, patT: s.pattern, pats: [0, 1, 2] });
  s.saree = c.top; s.blouse = c.bot; s.pattern = c.patT; return s;
}

// ---- shader patch -------------------------------------------------------------------------------------------------------------------------
const VERT_DECL = 'attribute vec4 aWom;\nvarying vec4 vWom;\nattribute float aHd;\nvarying float vHd;'; // 5 Dec: aHd = Head-bone weight (clothes tint stops on the head by weight, not by a low height cut)
const FRAG_DECL = 'varying vec4 vWom;\nvarying float vHd;\nuniform vec3 uSaree; uniform vec3 uBlouse; uniform vec3 uBorder; uniform vec3 uPat; uniform vec2 uHairW;';
const FRAG = `
{
  vec3 c0 = max(diffuseColor.rgb, vec3(0.0));
  vec3 s = pow(c0, vec3(0.4545));
  float mx = max(s.r, max(s.g, s.b)), mn = min(s.r, min(s.g, s.b));
  float sat = (mx - mn) / max(mx, 0.001), lum = dot(s, vec3(0.299, 0.587, 0.114));
  float y = vWom.x, arm = vWom.y, fz = vWom.z, xx = vWom.w;
  float body = (1.0 - smoothstep(0.855, 0.865, y)) * (1.0 - smoothstep(0.15, 0.5, vHd));
  float cl = (1.0 - smoothstep(0.24, 0.36, sat)) * smoothstep(0.30, 0.42, lum) * body * smoothstep(0.025, 0.045, y);
  float even = clamp(mix(lum, 0.86, 0.7) / 0.86, 0.78, 1.0); // 3 Dec: never brighter than the palette colour (no white clothes)
  vec3 col = uSaree;
  if (uPat.x > 0.5 && uPat.x < 1.5) col = mix(col, uBorder, 1.0 - smoothstep(0.075, 0.085, y));       // hem border band
  if (uPat.x > 1.5) { float g = max(step(0.82, fract(y * 55.0)), step(0.82, fract((xx + fz) * 55.0))); col = mix(col, uBorder, g * 0.7); } // fine check
  float sleeve = smoothstep(0.45, 0.65, arm) * smoothstep(0.60, 0.64, y);
  col = mix(col, uBlouse, sleeve);
  vec3 outc = mix(c0, col * even, cl);
  // hair: dark / grey low-saturation texels on the head; the face front below the hairline is excluded
  float zone = smoothstep(0.885, 0.90, y) * (1.0 - step(0.03, fz) * (1.0 - smoothstep(0.965, 0.975, y)));
  float hairT = zone * (1.0 - smoothstep(0.14, 0.24, sat)) * (1.0 - smoothstep(0.55, 0.70, lum));
  outc = mix(outc, outc * 0.45, hairT * uHairW.y);
  outc = mix(outc, vec3(min(0.30 + 1.4 * lum, 0.70)), hairT * uHairW.x * 0.8);
  diffuseColor.rgb = outc;
}`;

const C = (hex) => new THREE.Color(hex);
function patch(mat, spec) {
  if ('roughness' in mat) { mat.roughness = 0.92; mat.metalness = 0; if (mat.roughnessMap) mat.roughnessMap = null; } // 2 Dec: cotton saree reads matte, not satin
  const U = { uSaree: { value: C(spec.saree) }, uBlouse: { value: C(spec.blouse) }, uBorder: { value: C(spec.border) }, uPat: { value: new THREE.Vector3(spec.pattern, 0, 0) }, uHairW: { value: new THREE.Vector2(spec.hair.grey, spec.hair.dark) } };
  const prev = mat.onBeforeCompile, prevKey = mat.customProgramCacheKey ? mat.customProgramCacheKey.bind(mat) : () => '';
  mat.onBeforeCompile = (sh, rd) => {
    if (prev) prev(sh, rd);
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + VERT_DECL).replace('#include <begin_vertex>', '#include <begin_vertex>\nvWom = aWom; vHd = aHd;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + FRAG_DECL).replace('#include <map_fragment>', '#include <map_fragment>\n' + FRAG);
  };
  mat.customProgramCacheKey = () => prevKey() + 'wom1';
  mat.userData.womU = U;
  mat.needsUpdate = true;
}

// ---- rest-pose measurement (once per base template) ----------------------------------------------------------------------------------------
const restCache = new WeakMap(), geoCache = new WeakMap();
export function measure(root) { // 3 Dec: shared with src/kidsBystanders.js
  if (restCache.has(root)) return restCache.get(root);
  let mesh = null; const bones = {};
  root.traverse((o) => { if (o.isSkinnedMesh && !mesh) mesh = o; if (o.isBone) bones[o.name.replace(/^mixamorig:?/, '')] = o; });
  if (!mesh) return null;
  const same = geoCache.get(mesh.geometry); // 17 Dec (ride stutter): every pool clone shares its template's geometry, so its measure (and the ~80 head ray casts) is the template's
  if (same) { restCache.set(root, same); return same; }
  root.updateWorldMatrix(true, true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert(), M0 = new THREE.Matrix4().copy(inv).multiply(mesh.matrixWorld);
  const P = mesh.geometry.attributes.position, n = P.count, V = new THREE.Vector3(), pts = new Float32Array(n * 3); let mn = 1e9, mxv = -1e9;
  for (let i = 0; i < n; i++) { V.fromBufferAttribute(P, i).applyMatrix4(M0); pts[i * 3] = V.x; pts[i * 3 + 1] = V.y; pts[i * 3 + 2] = V.z; if (V.y < mn) mn = V.y; if (V.y > mxv) mxv = V.y; }
  const H = mxv - mn; for (let i = 0; i < n; i++) { pts[i * 3] /= H; pts[i * 3 + 1] = (pts[i * 3 + 1] - mn) / H; pts[i * 3 + 2] /= H; }
  if (!mesh.geometry.attributes.aWom) {
    const sk = mesh.skeleton.bones, si = mesh.geometry.attributes.skinIndex, sw = mesh.geometry.attributes.skinWeight, isA = sk.map((b) => /(Left|Right)Arm$/.test(b.name)), isH = sk.map((b) => /Head/.test(b.name) && !/Neck/.test(b.name)), a = new Float32Array(n * 4), hd = new Float32Array(n);
    for (let i = 0; i < n; i++) { let t = 0; if (si && sw) for (let k = 0; k < 4; k++) if (isA[si.getComponent(i, k)]) t += sw.getComponent(i, k); a[i * 4] = pts[i * 3 + 1]; a[i * 4 + 1] = t; a[i * 4 + 2] = pts[i * 3 + 2]; a[i * 4 + 3] = pts[i * 3]; let h = 0; if (si && sw) for (let k = 0; k < 4; k++) if (isH[si.getComponent(i, k)]) h += sw.getComponent(i, k); hd[i] = h; }
    mesh.geometry.setAttribute('aWom', new THREE.BufferAttribute(a, 4)); mesh.geometry.setAttribute('aHd', new THREE.BufferAttribute(hd, 1));
  }
  const boneRest = {}; // each bone's BIND transform in normalised model space (height 1, feet y 0): from the skeleton's inverse bind matrices, so a posed rig measures the same
  const N = new THREE.Matrix4().makeScale(1 / H, 1 / H, 1 / H).multiply(new THREE.Matrix4().makeTranslation(0, -mn, 0)), sk = mesh.skeleton;
  for (const nm of ['Head', 'LeftHand', 'RightHand', 'LeftForeArm', 'RightForeArm', 'Spine2']) { const b = bones[nm]; if (!b) continue; const bi = sk.bones.indexOf(b); if (bi < 0) continue; boneRest[nm] = new THREE.Matrix4().copy(N).multiply(new THREE.Matrix4().copy(sk.boneInverses[bi]).invert()); } // rest joint global = inverse(IBM) (root was identity when the loader bound the skin)
  const r = { mesh, pts, n, H, mn, boneRest };
  restCache.set(root, r); geoCache.set(mesh.geometry, r); return r;
}
function front(r, x, y, dx, dy) { let b = -9; for (let i = 0; i < r.n; i++) { if (Math.abs(r.pts[i * 3] - x) > dx || Math.abs(r.pts[i * 3 + 1] - y) > dy) continue; if (r.pts[i * 3 + 2] > b) b = r.pts[i * 3 + 2]; } return b < -5 ? null : b; }
function headInfo(r) {
  if (r.head) return r.head;
  const hb = new THREE.Vector3().setFromMatrixPosition(r.boneRest.Head);
  // bun: rear-most point behind the head, between neck and crown
  let bz = 9, by = 0.9; for (let i = 0; i < r.n; i++) { const x = r.pts[i * 3], y = r.pts[i * 3 + 1], z = r.pts[i * 3 + 2]; if (Math.abs(x - hb.x) < 0.035 && y > hb.y - 0.03 && y < hb.y + 0.08 && z < bz) { bz = z; by = y; } }
  // ears: widest points at about eye height, middle of the head depth
  let ex = 0, ez = 0; for (let i = 0; i < r.n; i++) { const y = r.pts[i * 3 + 1], z = r.pts[i * 3 + 2]; if (Math.abs(y - (hb.y + 0.035)) < 0.008 && Math.abs(z - hb.z - 0.01) < 0.03) { const ax = Math.abs(r.pts[i * 3] - hb.x); if (ax > ex) { ex = ax; ez = z; } } }
  // 3 Dec: bindi measured on the real surface by ray-casting the rest-pose triangles: face centre = silhouette midline of the forehead, y from the crown (head ~21 cm tall: eyes at half, brow +1 cm, bindi +1 cm more), z + normal = first hit from the front
  const by0b = hb.y + 0.058, ny = hb.y + 0.026;
  const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.BufferAttribute(r.pts, 3)); if (r.mesh.geometry.index) rg.setIndex(r.mesh.geometry.index);
  const rm = new THREE.Mesh(rg, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })), rc = new THREE.Raycaster(), o = new THREE.Vector3(), dn = new THREE.Vector3(0, 0, -1);
  const hit = (x, y) => { o.set(x, y, 1); rc.set(o, dn); const h = rc.intersectObject(rm, false); return h.length ? h[0] : null; };
  let crown = hb.y + 0.115; for (let i = 0; i < r.n; i++) { const y = r.pts[i * 3 + 1]; if (y > crown - 0.03 && y > hb.y + 0.05 && Math.abs(r.pts[i * 3] - hb.x) < 0.03 && Math.abs(r.pts[i * 3 + 2] - hb.z) < 0.07) crown = Math.max(crown, y); }
  // face centre: midpoint of the head silhouette at forehead height
  const yb = crown - 0.05; let lo = 9, hi = -9; for (let x = hb.x - 0.08; x <= hb.x + 0.08; x += 0.002) { const h = hit(x, yb); if (h && h.point.z > hb.z - 0.02) { lo = Math.min(lo, x); hi = Math.max(hi, x); } }
  const cx = hi > lo ? (lo + hi) / 2 : hb.x, by0 = Math.min(Math.max(crown - 0.052, hb.y + 0.045), hb.y + 0.075);
  const bh = hit(cx, by0), bnorm = new THREE.Vector3(0, 0, 1);
  if (bh) { bnorm.copy(bh.face.normal); if (bnorm.z < 0) bnorm.negate(); }
  const bpos = bh ? bh.point.clone() : new THREE.Vector3(cx, by0, hb.z + 0.08), nh = hit(cx + 0.011, ny);
  r.head = { hb, bun: new THREE.Vector3(hb.x, by, bz), ear: { x: ex, z: ez, y: hb.y + 0.028 }, bindi: bpos, bindiN: bnorm, faceX: cx, crown, nose: new THREE.Vector3(cx + 0.011, ny, nh ? nh.point.z : hb.z + 0.08) };
  return r.head;
}
export function wristInfo(r, side) {
  const h = r.boneRest[`${side}Hand`], f = r.boneRest[`${side}ForeArm`]; if (!h || !f) return null;
  const ph = new THREE.Vector3().setFromMatrixPosition(h), pf = new THREE.Vector3().setFromMatrixPosition(f), dir = ph.clone().sub(pf).normalize();
  const c = ph.clone().addScaledVector(dir, -0.02); let rad = 0; const V = new THREE.Vector3();
  for (let i = 0; i < r.n; i++) { V.set(r.pts[i * 3], r.pts[i * 3 + 1], r.pts[i * 3 + 2]).sub(c); const a = V.dot(dir); if (Math.abs(a) > 0.006) continue; const d = V.addScaledVector(dir, -a).length(); if (d < 0.05 && d > rad) rad = d; }
  return { c, dir, rad: Math.max(0.014, rad) };
}

// ---- accessory geometry (normalised model space, vertex colours) -------------------------------------------------------------------------
export function colored(geo, hex) { const c = C(hex), n = geo.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; } geo.setAttribute('color', new THREE.BufferAttribute(a, 3)); return geo.index ? geo.toNonIndexed() : geo; }
export const strip = (g) => { for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'color'].includes(k)) g.deleteAttribute(k); return g; };
let accMat = null;
const accMaterial = () => accMat || (accMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35, metalness: 0.25 }));

function headGeo(r, spec) {
  const h = headInfo(r), parts = [];
  { const s = 0.0020 + 0.0009 * Math.min(1, Math.max(0, (spec.bindi.size - 0.7) / 0.6)), g = new THREE.CylinderGeometry(s, s, 0.0012, 16); g.rotateX(Math.PI / 2); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), h.bindiN)); const p = h.bindi.clone().addScaledVector(h.bindiN, 0.0006 + 0.00016); g.translate(p.x, p.y, p.z); parts.push(colored(g, spec.bindi.color)); } // diameter 6-9 mm (1 unit ~ 1.55 m), flush on the skin along its normal, 1 mm proud
  if (spec.gajra) { // ring of small jasmine buds round the bun, axis along the head's depth
    const R = 0.024, n = 16; for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, g = new THREE.IcosahedronGeometry(0.0055 + (i % 3) * 0.0008, 0); g.translate(h.bun.x + Math.cos(a) * R, h.bun.y + Math.sin(a) * R, h.bun.z + 0.012); parts.push(colored(g, i % 5 === 0 ? '#d4d8c0' : '#dcd6c6')); }
  }
  if (spec.earrings && h.ear.x > 0.02) for (const sg of [1, -1]) { const g = new THREE.TorusGeometry(0.0045, 0.0012, 5, 10); g.translate(h.hb.x + sg * (h.ear.x - 0.002), h.ear.y - 0.022, h.ear.z); parts.push(colored(g, GOLD)); }
  if (spec.nosePin) { const g = new THREE.IcosahedronGeometry(0.0022, 0); g.translate(h.nose.x, h.nose.y, h.nose.z + 0.0005); parts.push(colored(g, GOLD)); }
  return mergeGeometries(parts.map(strip));
}
function armWrist(r, side) { // 3 Dec: wrist radius from arm-weighted skin only (the saree / hip share this mesh)
  const w = wristInfo(r, side); if (!w) return null;
  const sk = r.mesh.skeleton, si = r.mesh.geometry.attributes.skinIndex, sw = r.mesh.geometry.attributes.skinWeight; if (!si || !sw) return { ...w, rad: 0.0165 };
  const ids = sk.bones.map((b) => { const n = b.name.replace(/^mixamorig:?/, ''); return n === `${side}Hand` || n === `${side}ForeArm`; }), ds = [], V = new THREE.Vector3();
  for (let i = 0; i < r.n; i++) { let t = 0; for (let k = 0; k < 4; k++) if (ids[si.getComponent(i, k)]) t += sw.getComponent(i, k); if (t < 0.5) continue; V.set(r.pts[i * 3], r.pts[i * 3 + 1], r.pts[i * 3 + 2]).sub(w.c); const a = V.dot(w.dir); if (Math.abs(a) > 0.012) continue; ds.push(V.addScaledVector(w.dir, -a).length()); }
  ds.sort((a, b) => a - b); const m = ds.length ? ds[Math.floor(ds.length * 0.75)] : 0.0165;
  return { ...w, rad: Math.min(Math.max(m, 0.013), 0.021) };
}
function bangleGeo(r, side, hex) {
  const w = armWrist(r, side); if (!w) return null; const parts = [], q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), w.dir);
  for (let k = 0; k < 4; k++) { const g = new THREE.TorusGeometry(w.rad + 0.0018 + 0.0012, 0.0012, 6, 20); g.applyQuaternion(q); const p = w.c.clone().addScaledVector(w.dir, -0.0032 * k); g.translate(p.x, p.y, p.z); parts.push(colored(g, k === 1 ? GOLD : hex)); } // inner radius = wrist + ~2 mm, tube ~2 mm radius, stacked 5 mm apart
  return mergeGeometries(parts.map(strip));
}

/** give a freshly loaded / cloned woman her look. cloneMaterial: true = clone the body material first (pool clones share it). Returns accessory meshes. */
export function applyWoman(root, spec, { cloneMaterial = false } = {}) {
  const r = measure(root); if (!r) return [];
  const bones = {}; root.traverse((o) => { if (o.isBone) bones[o.name.replace(/^mixamorig:?/, '')] = o; });
  let mesh = null; root.traverse((o) => { if (o.isSkinnedMesh && !mesh) mesh = o; });
  if (cloneMaterial) { const src = mesh.material, m = src.clone(); m.onBeforeCompile = src.onBeforeCompile; m.customProgramCacheKey = src.customProgramCacheKey; applyCharLight(m); mesh.material = m; }
  patch(mesh.material, spec);
  const out = [], add = (bn, geo) => {
    const b = bones[bn]; if (!b || !geo) return; geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, accMaterial()); m.matrixAutoUpdate = false; m.matrix.copy(r.boneRest[bn]).invert(); // bone-local = inverse(bone in normalised model space)
    m.frustumCulled = false; m.castShadow = false; m.userData.womAcc = bn; b.add(m); out.push(m);
  };
  add('Head', headGeo(r, spec));
  if (spec.bangles) { add('LeftHand', bangleGeo(r, 'Left', spec.bangles)); add('RightHand', bangleGeo(r, 'Right', spec.bangles)); }
  return out;
}

/** the two places woman i prefers (i and i+7 in the list, so pool neighbours work different streets) */
export function walkAnchors(i) { const a = WALK_CFG.anchorNames.filter((n) => ANCHORS[n]).map((n) => ANCHORS[n]); return [a[i % a.length], a[(i + 7) % a.length]]; }

// ---- roaming --------------------------------------------------------------------------------------------------------------------------------
// 3 Dec: movement lives in src/crowd.js (makeGroup / groupUpdate: one engine for women, men and kids); this file only owns looks, clips and the pool.
export function createWomenBystanders(scene, { getPlayer, getCamera, groundAt }) {
  const paths = crowd.buildWalkPaths(), ix = crowd.sampleIndex(paths);
  const tpls = {}, pool = [], stats = { active: 0, loaded: [], err: null, drawCalls: 0 };
  if (typeof window !== 'undefined') window.__women = { stats, pool };
  if (!paths.length) { stats.err = 'no roads'; return { update() {} }; }
  async function load(key) {
    try {
      const { fetchModel, getGLTFLoader, assetUrl, exemptModelUrls } = await import('./loaders.js');
      const url = assetUrl(`assets/models/${WOMAN_FILES[key].file}.glb`); exemptModelUrls.add(url);
      const g = await getGLTFLoader().parseAsync(await fetchModel(url), url.slice(0, url.lastIndexOf('/') + 1));
      const root = g.scene; root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; [].concat(o.material).forEach(applyCharLight); } });
      root.updateMatrixWorld(true); const box = new THREE.Box3().setFromObject(root), k = WOMAN_FILES[key].h / (box.max.y - box.min.y);
      root.scale.setScalar(k); root.position.y = -box.min.y * k; root.updateMatrixWorld(true);
      flatFaceLight(root, WOMAN_FILES[key].file);
      measure(root); // adds aWom to the shared geometry before cloning
      let loGeo = null; try { loGeo = await crowd.loadLoGeometry(WOMAN_FILES[key].file, measure); } catch (e) { console.warn('[women] lo', e); } // 3 Dec: 3.5k-triangle twin for walkers beyond 20 m
      g.animations.forEach((c) => amplifyWalk(c)); tpls[key] = { root, clips: g.animations, loGeo }; stats.loaded.push(key);
    } catch (e) { stats.err = `${key}: ${e && e.message || e}`; console.warn('[women]', e); }
  }
  (async () => { await load('w35'); await load('w50'); })();

  // frustum culling on, with a bounding sphere measured from the posed skeleton plus margin (skinned meshes can't be culled by rest geometry)
  const sphereOf = new WeakMap();
  function cullable(body) {
    body.updateMatrixWorld(true);
    body.traverse((o) => { if (o.isSkinnedMesh) {
      const known = sphereOf.get(o.geometry); // 17 Dec (stutter): clones share the template's geometry and rest pose, so the skinned sphere is measured once
      if (known) o.boundingSphere = known.clone(); else { o.skeleton.update(); o.computeBoundingSphere(); if (o.boundingSphere) { o.boundingSphere.radius = o.boundingSphere.radius * 1.4 + 0.3; sphereOf.set(o.geometry, o.boundingSphere.clone()); } }
      o.frustumCulled = true; } });
  }
  const tmpF = new THREE.Vector3(), env = { canSwap, notePop, groundAt };
  function makeWoman(i) {
    const key = i % 2 ? 'w50' : 'w35', t = tpls[key]; if (!t) return null;
    const outer = new THREE.Group(); outer.name = `woman_bystander_${i}`; const body = cloneSkinned(t.root); outer.add(body);
    const spec = womanSpec(i, key), acc = applyWoman(body, spec, { cloneMaterial: true });
    const mixer = new THREE.AnimationMixer(body), idle = mixer.clipAction(t.clips.find((c) => /idle/i.test(c.name))), walk = mixer.clipAction(t.clips.find((c) => /walk/i.test(c.name)));
    idle.play(); walk.play(); idle.time = Math.random() * idle.getClip().duration; walk.time = Math.random() * walk.getClip().duration; const gv = 0.95 + 0.1 * Math.random(); // personal gait (+-5 %)
    outer.visible = false; scene.add(outer); cullable(body);
    let skin = null; body.traverse((o) => { if (o.isSkinnedMesh && !skin) skin = o; });
    const m = { gv, cw: crowd.person(0), sideOff: 0, outer, body, acc, mixer, idle, walk, w: 0, accOn: true, skin, geoFull: skin && skin.geometry, geoLo: t.loGeo, lo: false };
    // anchors spread over the places: woman i prefers place i, i+n/2 (so neighbours in the pool work different streets)
    const g = crowd.makeGroup([m], { ...WALK_CFG.cfg, type: i % 2 === 0 ? 0 : 1, anchors: walkAnchors(i), cool: i * 0.6 });
    return g;
  }
  let made = 0;
  function update(dt) {
    const pl = getPlayer(); if (!pl) return;
    if (made < POOL && tpls.w35 && tpls.w50) { const g = makeWoman(made++); if (g) pool.push(g); } // one per frame: no hitch
    let act = 0, dc = 0, tr = 0; const inView = crowd.lodFrustum(getCamera && getCamera());
    for (const g of pool) {
      const was = g.on, on = crowd.groupUpdate(g, dt, pl, env, ix), m = g.members[0];
      if (!on) { if (was) m.outer.visible = false; continue; }
      act++; m.outer.visible = true;
      const gy = groundAt(m.x, m.z), dist = Math.hypot(m.x - pl.x, m.z - pl.z); crowd.lodUpdate(m, dist, inView(m.x, gy, m.z)); tr += m.lo ? crowd.LOD_TRIS.lo : crowd.LOD_TRIS.full;
      m.outer.position.set(m.x, gy, m.z); m.outer.rotation.y = m.yaw; m.outer.scale.setScalar(Math.max(0.02, m.sc));
      const spd = m.cw.spd, tw = spd > 0.3 ? 1 : 0; m.w += (tw - m.w) * Math.min(1, dt * 5);
      m.walk.setEffectiveWeight(m.w); m.idle.setEffectiveWeight(1 - m.w); m.walk.timeScale = Math.max(0.5, Math.min(1.7, m.gv * spd / WALK_REF)); // stride follows the real speed
      m.mixer.update(dt); // tiered by src/characterLOD.js (stepped / paused far away)
      const d = Math.hypot(m.x - pl.x, m.z - pl.z), accOn = d < ACC_FAR; if (accOn !== m.accOn) { m.accOn = accOn; for (const a of m.acc) a.visible = accOn; }
      dc += 1 + (accOn ? m.acc.length : 0);
    }
    stats.active = act; stats.drawCalls = dc; stats.tris = tr;
  }
  return { update, pool };
}
