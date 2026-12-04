/**
 * 3 Dec: HEROES & PETS view of the compare scene (?compare=tvuncle, buttons "Heroes & pets" and "Hero seat"). Review only, nothing here runs in normal play.
 * Six Tripo models (public/assets/models/characters/*.glb, shrunk by tools/shrink.js) side by side on the highway at real size, each playing its walk clip in place:
 *   man 1.75 m, woman 1.62 m, thief (oily skin) 1.68 m, dog (Pomeranian, 0.25 m at the shoulder), cat 0.25 m at the shoulder, cow 1.3 m at the shoulder.
 * Code-made details (never Tripo): cat forehead heart painted into her albedo, brass heart tag on the dog collar, brass bell on the cow (see the DETAILS section).
 * Dog: procedural happy bounce (hop sine on the pivot, quicker when moving fast, tail wag if the rig has a tail bone) - src/petFollow.js reuses hopOffset().
 * Thief: skin (brown albedo texels) is shinier (roughness 0.35 + a little clearcoat), clothes and headband stay matte.
 * Hero seat test: man on the bicycle, woman on the motorbike (and the reverse), posed by bones only (hips on the seat, feet on pedal / footrest, hands on the grips).
 */
import * as THREE from 'three';
import { applyCharLight, flatFaceLight } from './characterLight.js';
import { createVehicles, ik2, aim, rotWorld, bonesOf, fitFoot, placePedals } from './compareVehicles.js';
import { hopOffset } from './petFollow.js';

// h = target height of the whole model's bounding box in metres (shoulder heights are checked by eye against the spec in the screenshots)
export const HERO_DEFS = [
  { id: 'man', label: 'MAN 1.75 M', file: 'hero_man', h: 1.75, along: -3.6, kind: 'human' },
  { id: 'woman', label: 'WOMAN 1.62 M', file: 'hero_woman', h: 1.62, along: -2.3, kind: 'human' },
  { id: 'thief', label: 'THIEF 1.68 M', file: 'thief_v2', h: 1.68, along: -1.0, kind: 'human', oily: true },
  { id: 'dog', label: 'DOG', file: 'dog', h: 0.36, along: 0.3, kind: 'dog' },
  { id: 'cat', label: 'CAT', file: 'cat', h: 0.34, along: 1.1, kind: 'cat' },
  { id: 'cow', label: 'COW', file: 'cow', h: 1.5, along: 2.8, kind: 'cow' },
];

async function loadGLB(file) {
  const { fetchModel, getGLTFLoader, assetUrl, exemptModelUrls } = await import('./loaders.js');
  const url = assetUrl(`assets/models/characters/${file}.glb`); exemptModelUrls.add(url);
  return getGLTFLoader().parseAsync(await fetchModel(url), url.slice(0, url.lastIndexOf('/') + 1));
}

// ---- oily skin (thief) ------------------------------------------------------------------------------------------------------------------------
// Skin = brown, mid-saturation, mid-light albedo texels (hue between red and yellow, r > g > b). Cloth and headband fall outside the window, so they keep the matte look.
function oilySkin(mesh) {
  const old = [].concat(mesh.material), out = old.map((m) => {
    if (!m || !m.isMeshStandardMaterial) return m;
    const p = new THREE.MeshPhysicalMaterial(); THREE.MeshStandardMaterial.prototype.copy.call(p, m);
    p.clearcoat = 0.22; p.clearcoatRoughness = 0.28; p.roughness = Math.min(p.roughness, 1);
    applyCharLight(p);
    return p;
  });
  mesh.material = Array.isArray(mesh.material) ? out : out[0];
  return out;
}
function oilyPatch(p) {
  const prev = p.onBeforeCompile, prevKey = p.customProgramCacheKey ? p.customProgramCacheKey.bind(p) : () => '';
  p.onBeforeCompile = (sh, rd) => {
    if (prev) prev(sh, rd);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <map_fragment>', `#include <map_fragment>
float skinM = 0.0;
{ vec3 s = pow(max(diffuseColor.rgb, vec3(0.0)), vec3(0.4545)); float mx = max(s.r, max(s.g, s.b)), mn = min(s.r, min(s.g, s.b)); float sat = (mx - mn) / max(mx, 0.001), lum = dot(s, vec3(0.299, 0.587, 0.114));
  float rr = (s.r - s.g) / max(s.r - s.b, 0.001); float hueOk = step(s.g, s.r) * step(s.b, s.g) * smoothstep(0.30, 0.38, rr) * (1.0 - smoothstep(0.78, 0.86, rr));
  skinM = hueOk * smoothstep(0.22, 0.30, sat) * (1.0 - smoothstep(0.62, 0.72, sat)) * smoothstep(0.16, 0.26, lum) * (1.0 - smoothstep(0.62, 0.72, lum)); }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.35, skinM);')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n#ifdef USE_CLEARCOAT\nmaterial.clearcoat *= skinM;\n#endif')
      .replace('outgoingLight = mix(outgoingLight, diffuseColor.rgb * uFlatGain, vFaceMask);', 'outgoingLight = mix(outgoingLight, diffuseColor.rgb * uFlatGain, vFaceMask) + skinM * vFaceMask * 0.7 * (reflectedLight.directSpecular + reflectedLight.indirectSpecular);'); // the flat-lit face keeps its shine
  };
  p.customProgramCacheKey = () => prevKey() + 'oily1';
  p.needsUpdate = true;
}

// ---- cream cloth (4 Dec, owner rule: NO pure white clothes). Near-white, low-saturation albedo texels (shirt, salwar, dupatta) are multiplied by a warm cream (#e8e0cc); skin, hair, the blue print stay out of the window.
export const CREAM = [0.807, 0.745, 0.604]; // #e8e0cc in linear space
function creamPatch(m) {
  if (!m || !m.isMeshStandardMaterial) return;
  const prev = m.onBeforeCompile, prevKey = m.customProgramCacheKey ? m.customProgramCacheKey.bind(m) : () => '';
  m.onBeforeCompile = (sh, rd) => {
    if (prev) prev(sh, rd);
    sh.fragmentShader = sh.fragmentShader.replace('#include <alphatest_fragment>', `#include <alphatest_fragment>
{ float cl = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722)); float cmx = max(max(diffuseColor.r, diffuseColor.g), diffuseColor.b), cmn = min(min(diffuseColor.r, diffuseColor.g), diffuseColor.b);
  float cs = (cmx - cmn) / max(cmx, 0.0001); float cw = smoothstep(0.4, 0.65, cl) * (1.0 - smoothstep(0.07, 0.15, cs));
  diffuseColor.rgb *= mix(vec3(1.0), vec3(${CREAM.map((x) => x.toFixed(3)).join(',')}), cw); }`);
  };
  m.customProgramCacheKey = () => prevKey() + 'cream1';
  m.needsUpdate = true;
}

// ---- DETAILS (code-made, never Tripo) ----------------------------------------------------------------------------------------------------------
function heartShape(w) { // a heart of width w (metres), centred, point down
  const sh = new THREE.Shape(), k = w / 2;
  sh.moveTo(0, -k * 0.95); sh.bezierCurveTo(-k * 0.2, -k * 0.65, -k, -k * 0.2, -k, k * 0.25); sh.bezierCurveTo(-k, k * 0.8, -k * 0.35, k * 0.95, 0, k * 0.45);
  sh.bezierCurveTo(k * 0.35, k * 0.95, k, k * 0.8, k, k * 0.25); sh.bezierCurveTo(k, -k * 0.2, k * 0.2, -k * 0.65, 0, -k * 0.95);
  return sh;
}
/** nearest skinned vertex to world point p -> its dominant bone */
function dominantBoneAt(mesh, p) {
  const P = mesh.geometry.attributes.position, SI = mesh.geometry.attributes.skinIndex, SW = mesh.geometry.attributes.skinWeight, v = new THREE.Vector3();
  let best = 1e9, bi = 0;
  for (let i = 0; i < P.count; i++) { mesh.getVertexPosition(i, v).applyMatrix4(mesh.matrixWorld); const d = v.distanceToSquared(p); if (d < best) { best = d; let bw = -1; for (let j = 0; j < 4; j++) if (SW.getComponent(i, j) > bw) { bw = SW.getComponent(i, j); bi = SI.getComponent(i, j); } } }
  return mesh.skeleton.bones[bi];
}
/** cat: dark-grey heart on the white forehead between the ears. The Tripo albedo is a scattered atlas (no clean forehead patch to paint), so it is a thin decal mesh
 *  laid on the head surface (ray from the front onto the skinned head, kept on the head bone). HEART = tuning: y = fraction down from the ear tips, w = heart width / head width. */
export const HEART = { y: 0.30, w: 0.24, rgb: [0.24, 0.24, 0.26] }; // rgb = LINEAR multiply tint on the white fur: a soft mid grey like her body patches
function addCatHeart(it) {
  const { model, mesh } = it; if (!mesh) return;
  model.updateMatrixWorld(true); mesh.skeleton.update();
  const headRoot = mesh.skeleton.bones.find((b) => /Head_0$/.test(b.name)); if (!headRoot) return;
  const set = new Set(); headRoot.traverse((b) => { if (b.isBone) set.add(mesh.skeleton.bones.indexOf(b)); });
  const P = mesh.geometry.attributes.position, SI = mesh.geometry.attributes.skinIndex, SW = mesh.geometry.attributes.skinWeight, v = new THREE.Vector3(), box = new THREE.Box3();
  for (let i = 0; i < P.count; i++) { let bw = -1, bi = 0; for (let j = 0; j < 4; j++) if (SW.getComponent(i, j) > bw) { bw = SW.getComponent(i, j); bi = SI.getComponent(i, j); } if (set.has(bi)) box.expandByPoint(mesh.getVertexPosition(i, v).applyMatrix4(mesh.matrixWorld)); }
  if (box.isEmpty()) return;
  const H = box.max.y - box.min.y, W = box.max.x - box.min.x, cx = (box.min.x + box.max.x) / 2;
  const rc = new THREE.Raycaster(new THREE.Vector3(cx, box.max.y - HEART.y * H, box.max.z + 0.3), new THREE.Vector3(0, 0, -1)); rc.firstHitOnly = true;
  const hit = rc.intersectObject(mesh, false)[0]; if (!hit) { console.warn('[heroes] cat heart: no hit'); return; }
  // 4 Dec: no pasted mesh any more. The heart is a MASK in the fur's own material: the cat's albedo (fur texture, normal, roughness all kept) is darkened to a soft grey
  // inside a heart drawn in the head's BIND-pose space (interpolated from the hit triangle), feathered edge broken up by a little noise so it reads as fur.
  const g = mesh.geometry, pa = g.attributes.position, na = g.attributes.normal, f = hit.face, tri = [f.a, f.b, f.c];
  const wv = tri.map((i) => mesh.getVertexPosition(i, new THREE.Vector3()).applyMatrix4(mesh.matrixWorld)), bc = new THREE.Vector3(); THREE.Triangle.getBarycoord(hit.point, wv[0], wv[1], wv[2], bc);
  const lerp3 = (att) => tri.reduce((o, i, k) => o.addScaledVector(new THREE.Vector3().fromBufferAttribute(att, i), [bc.x, bc.y, bc.z][k]), new THREE.Vector3());
  const P0 = lerp3(pa), N0 = lerp3(na).normalize(), inv = new THREE.Matrix4().copy(mesh.matrixWorld).invert();
  const upB = new THREE.Vector3(0, 1, 0).transformDirection(inv), rightB = new THREE.Vector3(1, 0, 0).transformDirection(inv);
  upB.addScaledVector(N0, -upB.dot(N0)).normalize(); rightB.addScaledVector(N0, -rightB.dot(N0)).normalize();
  const k = (W * HEART.w * 0.5 / 1.14) / mesh.matrixWorld.getMaxScaleOnAxis();
  const U = { uHP: { value: P0 }, uHX: { value: rightB }, uHY: { value: upB }, uHK: { value: k }, uHC: { value: new THREE.Color().setRGB(HEART.rgb[0], HEART.rgb[1], HEART.rgb[2]) } };
  [].concat(mesh.material).forEach((m) => {
    if (!m || !m.map) return;
    const prev = m.onBeforeCompile, prevKey = m.customProgramCacheKey ? m.customProgramCacheKey.bind(m) : () => '';
    m.onBeforeCompile = (sh, rd) => {
      if (prev) prev(sh, rd); Object.assign(sh.uniforms, U);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vHP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvHP = position;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vHP; uniform vec3 uHP, uHX, uHY, uHC; uniform float uHK;')
        .replace('#include <alphatest_fragment>', `#include <alphatest_fragment>
{ vec3 hd = vHP - uHP; float hx = dot(hd, uHX) / uHK, hy = dot(hd, uHY) / uHK + 0.1;
  float hn = fract(sin(dot(floor(vHP * 900.0), vec3(12.9898, 78.233, 37.719))) * 43758.5453); // fur-grain break-up of the edge
  float hf = pow(hx * hx + hy * hy - 1.0, 3.0) - hx * hx * hy * hy * hy + (hn - 0.5) * 0.35;
  float hm = (1.0 - smoothstep(-0.25, 0.18, hf)) * step(abs(dot(hd, normalize(cross(uHX, uHY)))), uHK * 1.6); // heart (feathered), only on the surface patch facing the same way
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * uHC, hm * 0.92); }`);
    };
    m.customProgramCacheKey = () => prevKey() + 'heart2'; m.needsUpdate = true;
  });
  it.heart = U;
}

// ---- items ------------------------------------------------------------------------------------------------------------------------------------
export function createHeroes(scene, onDetail) {
  const items = HERO_DEFS.map((def) => {
    const root = new THREE.Group(); root.name = `hero_${def.id}`; root.visible = false; scene.add(root);
    const pivot = new THREE.Group(); root.add(pivot);
    const it = { def, root, pivot, model: null, mixer: null, actions: {}, t: Math.random() * 3, speed: 1, tail: null };
    (async () => {
      try {
        const g = await loadGLB(def.file), model = g.scene; pivot.add(model);
        model.updateMatrixWorld(true);
        const b = new THREE.Box3().setFromObject(model), s = def.h / (b.max.y - b.min.y);
        model.scale.setScalar(s); model.position.y = -b.min.y * s; // feet / paws on y 0
        let sm = null; model.traverse((o) => { if (o.isSkinnedMesh) { o.frustumCulled = false; if (!sm) sm = o; } if (o.isBone && /tail/i.test(o.name) && !it.tail) it.tail = o; });
        const mesh = sm;
        if (def.oily && mesh) { const ms = oilySkin(mesh); flatFaceLight(model, def.file); ms.forEach(oilyPatch); } // flat face first, then the oily patch chains after it
        else model.traverse((o) => { if (o.isMesh && o.material) [].concat(o.material).forEach((m) => applyCharLight(m)); });
        if (!def.oily && def.kind === 'human') { flatFaceLight(model, def.file); model.traverse((o) => { if (o.isMesh && o.material) [].concat(o.material).forEach(creamPatch); }); }
        it.mixer = new THREE.AnimationMixer(model);
        for (const c of g.animations) it.actions[c.name] = it.mixer.clipAction(c);
        const walk = it.actions['walk.001'] || it.actions['preset:quadruped:walk.001'] || Object.values(it.actions)[0];
        if (walk) walk.play(); it.walk = walk; it.idle = it.actions['idle.001'];
        it.scale = s; it.box = b; it.mesh = mesh; it.model = model;
        if (def.kind === 'cat') { try { addCatHeart(it); } catch (e) { console.warn('[heroes] cat heart', e); } }
        if (onDetail) onDetail(it);
      } catch (e) { console.error('[heroes]', def.id, e); }
    })();
    return it;
  });
  return items;
}

export function updateHeroes(items, dt, base, T, groundAt, faceYaw) { // row travels along T from base; every model faces faceYaw (toward the viewer)
  for (const it of items) {
    it.root.visible = !!it.model; if (!it.model) continue;
    const d = it.def, along = d.along;
    const x = base.x + T.x * along, z = base.z + T.z * along;
    it.root.position.set(x, groundAt(x, z, 0), z); it.root.rotation.y = faceYaw;
    if (it.mixer) { if (it.walk) it.walk.timeScale = d.kind === 'dog' ? 0.8 + 0.9 * it.speed : 1; it.mixer.update(dt); }
    it.t += dt;
    it.pivot.position.y = d.kind === 'dog' ? hopOffset(it.t, it.speed) : 0; // happy bounce on the pivot
    if (d.kind === 'dog' && it.tail) it.tail.rotation.z += Math.sin(it.t * (9 + 6 * it.speed)) * 0.45; // after the mixer: additive wag
    it.root.updateMatrixWorld(true);
  }
}

// ---- seated test ------------------------------------------------------------------------------------------------------------------------------
/** two vehicles (bicycle, motorbike) built without rolling; the hero is seated by bones: hips on the seat point, legs / arms by two-bone IK. */
export function createSeatTest(scene) {
  const veh = createVehicles(scene, ['cycle', 'bike']);
  return { veh, riders: [] };
}
export function seatPose(it, root, model, mixer, B) {
  const d = it.def, v = it.root; v.updateMatrixWorld(true);
  mixer.update(0); // idle pose at t = 0
  // 4 Dec FIX: the paused idle action does NOT rewrite the bones on mixer.update(0), so the lean (and every IK turn) stacked up each frame (spine local z 0.26 -> 1.0 = torso folded 100+ deg).
  // The clip pose is saved once (first call after the pose starts) and restored before every fit, so the pose is idempotent.
  if (!root.userData.seatBase) { const m = new Map(); model.traverse((o) => { if (o.isBone) m.set(o, o.quaternion.clone()); }); root.userData.seatBase = m; }
  else root.userData.seatBase.forEach((q, o) => o.quaternion.copy(q));
  model.updateMatrixWorld(true);
  const W = (x, y, z) => v.localToWorld(new THREE.Vector3(x, y, z)), dir = (x, y, z) => new THREE.Vector3(x, y, z).transformDirection(v.matrixWorld);
  const fwd = dir(0, 0, 1), up = new THREE.Vector3(0, 1, 0), left = dir(1, 0, 0);
  root.rotation.set(0, v.rotation.y, 0); root.updateMatrixWorld(true);
  const hw = B.Hips.getWorldPosition(new THREE.Vector3()), seatW = W(d.seat.x, d.seat.y - (it.heroDrop || 0), d.seat.z);
  root.position.add(seatW.sub(hw)); root.updateMatrixWorld(true);
  const lq = new THREE.Quaternion().setFromAxisAngle(left, d.pitch || 0.15); rotWorld(B.Spine, lq);
  const fp = d.footPitch != null ? d.footPitch : 0.6, footDir = fwd.clone().multiplyScalar(Math.cos(fp)).addScaledVector(up, -Math.sin(fp));
  for (const s of [1, -1]) {
    const L = s > 0 ? 'Left' : 'Right', out = left.clone().multiplyScalar(s);
    const gr = W(s * (d.grip.x + ((d.wrist && d.wrist.x) || 0)), d.grip.y + (d.wrist ? d.wrist.y : 0), d.grip.z + (d.wrist ? d.wrist.z : 0));
    ik2(B[`${L}Arm`], B[`${L}ForeArm`], B[`${L}Hand`], gr, up.clone().multiplyScalar(-1).addScaledVector(out, 0.8).addScaledVector(fwd, -0.4));
    fitFoot(it, B, s, L, out, W, fwd, up, footDir);
  }
}
export { bonesOf, aim, placePedals };
