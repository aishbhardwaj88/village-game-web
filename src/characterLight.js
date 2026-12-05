/**
 * 25 Nov: character-only light. The village's scene.environment (camdeboo HDRI at 0.45, ACES, exposure 0.55) leaves Tripo
 * faces muddy. Rigged characters get their OWN environment map instead: a neutral studio room (RoomEnvironment, PMREM),
 * generated once and shared by every character material, with its own intensity. scene.environment, exposure and tone mapping
 * are untouched, so the village, buildings and ground look exactly as before. No per-frame cost (night.js calls
 * followSceneEnv() only when its mix changes, to dim the faces with the village at night).
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

/** 3 Dec (art director): NO bright pure white clothing anywhere, off-white only. The lightest cloth is #dcd6c6 (sRGB 220,214,198 = linear luminance 0.674).
 *  clampCloth(color): scales a THREE.Color (working / linear space) down to that luminance when brighter, keeping its hue; saturated colours (yellow, red) are far below it and pass untouched.
 *  The same cap runs in every character material's fragment shader (capAlbedo, from applyCharLight), so untinted Tripo off-white texels cannot pass either. */
export const CLOTH_MAX_LUM = 0.674;
export function clampCloth(c) {
  const l = 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
  if (l > CLOTH_MAX_LUM) c.multiplyScalar(CLOTH_MAX_LUM / l);
  return c;
}
const biased = new WeakSet();
// 5 Dec FIX: keep the '#include <map_fragment>' token so later patches (clothes tints in men/women/kidsBystanders, hero cream, cat heart)
// still find it; the bias is a macro wrapped around the include instead of an inlined chunk. (Inlining it removed the token and silently
// switched OFF every clothes tint: everyone turned plain white.)
const MIP_ON = '#ifdef texture2D\n#undef texture2D\n#endif\n#define texture2D(s, u) texture(s, u, -1.0)\n';
const MIP_OFF = '\n#undef texture2D\n#define texture2D texture\n';
export function wrapMapBias(fs) { return fs.includes('MIPBIAS_ON') ? fs : fs.replace('#include <map_fragment>', '// MIPBIAS_ON\n' + MIP_ON + '#include <map_fragment>' + MIP_OFF); }
const MIP_BIAS_RE = [[/texture2D\(\s*map,\s*vMapUv\s*\)/g, 'texture2D( map, vMapUv, -1.0 )'], [/texture\(\s*map,\s*vMapUv\s*\)/g, 'texture( map, vMapUv, -1.0 )']];
export function mipBiasMaterial(m) { // 5 Dec: ONLY the map_fragment mip bias -1 (no albedo cap, no lighting change); chained after any existing onBeforeCompile, own cache key; idempotent
  if (!m || biased.has(m)) return m; biased.add(m);
  const prev = m.onBeforeCompile, prevKey = m.customProgramCacheKey ? m.customProgramCacheKey.bind(m) : () => '';
  m.onBeforeCompile = (sh, rd) => {
    if (prev) prev(sh, rd);
    sh.fragmentShader = wrapMapBias(sh.fragmentShader);
  };
  m.customProgramCacheKey = () => prevKey() + 'mipb2';
  m.needsUpdate = true;
  return m;
}
export function mipBiasObject(root) { root.traverse((o) => { if (o.isMesh && o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(mipBiasMaterial); }); return root; }
const capped = new WeakSet(); // per material object (a clone is a new object: it gets its own cap, idempotent if its copied handler already has one)
export function capClothAlbedo(m) { capAlbedo(m); m.needsUpdate = true; } // 3 Dec: for materials that skip applyCharLight (static people: instanced, no env), same #dcd6c6 albedo cap
function capAlbedo(m) { // chained after whatever onBeforeCompile the material already has; the cap sits after map_fragment / color_fragment (variant tints included), before lighting
  if (capped.has(m)) return; capped.add(m);
  const prev = m.onBeforeCompile, prevKey = m.customProgramCacheKey ? m.customProgramCacheKey.bind(m) : () => '';
  m.onBeforeCompile = (sh, rd) => {
    if (prev) prev(sh, rd);
    sh.fragmentShader = wrapMapBias(sh.fragmentShader); // 5 Dec: mip bias -1 on the base colour map, characters only: atlas islands have ~4 px gaps and mips 2-3 bleed neighbours (faint seams); 0 bytes
    if (sh.fragmentShader.includes('float capHead')) return; // a cloned material copies a handler that already carries the cap (and its head mask): never add a second, unmasked one
    sh.fragmentShader = sh.fragmentShader.replace('#include <alphatest_fragment>', `#include <alphatest_fragment>\n{ float cLum = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722)); float capHead = /*capHead*/0.0; diffuseColor.rgb *= mix(min(1.0, ${CLOTH_MAX_LUM.toFixed(3)} / max(cLum, 0.0001)), 1.0, capHead); }`); // 3 Dec: CLOTH only. flatFaceLight (chained after this) swaps /*capHead*/0.0 for its head mask, so eye whites and teeth (head zone) pass uncapped
  };
  m.customProgramCacheKey = () => prevKey() + 'wcap2mc';
  m.needsUpdate = true;
}

const CHAR_ENV_INTENSITY = (() => { const v = typeof location !== 'undefined' ? parseFloat(new URLSearchParams(location.search).get('charenv')) : NaN; return Number.isFinite(v) && v >= 0 ? v : 1.0; })(); // 5 Dec: ?charenv=0.4 override for taste tests, default 1.0 unchanged; tuned 25 Nov against the compare scene's Studio light
const DAY_SCENE_ENV = 0.45; // scene.environmentIntensity by day (src/scene.js)
let renderer = null, env = null, scale = 1;
const mats = new Set();

function build() {
  if (env || !renderer) return;
  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  env = pmrem.fromScene(room, 0.04).texture;
  room.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
  pmrem.dispose();
  for (const m of mats) set(m);
}
function setAniso(m) { // 5 Dec: sharper cloth/face textures at oblique angles, 0 bytes
  const a = renderer ? Math.min(8, renderer.capabilities.getMaxAnisotropy()) : 8;
  for (const k of ['map', 'normalMap', 'roughnessMap']) if (m[k] && m[k].anisotropy !== a) { m[k].anisotropy = a; m[k].needsUpdate = true; }
}
function set(m) { setAniso(m); m.envMap = env; m.envMapIntensity = CHAR_ENV_INTENSITY * scale; m.needsUpdate = true; }

/**
 * 2 Dec (Kirana's eyes, found by comparing Tripo viewer / raw GLB / game GLB / live game): the file is NOT broken (raw and game GLB render the same
 * in a plain viewer, geometry and texture are identical, pose and idle do not tilt the head). Tripo's own viewer shows the painted face nearly
 * unshaded. Here the same texture is lit by a 3.3 sun from above plus a studio env at exposure 0.55, and that diffuse shading darkens the
 * carved eyelid flaps and under-brow, so the eyes read half shut and the iris looks covered. Fix (no paint, no texture change): on the HEAD only
 * (vertices above the neck top, soft blend over the neck) the shaded colour is replaced by the unshaded texture colour, like Tripo's viewer.
 * The body keeps normal lighting. uFlatGain follows the village light (night.js) so faces still dim at night.
 */
const FLAT_FACE = new Set(['milkman', 'cyberboy', 'darzi', 'halwai', 'kirana', 'pehelwan', 'kulfiwala', 'sabziwala', 'nai', 'thief', 'bystander', 'chowkidar', 'driverbase', 'riderbase', 'seatrider', 'autodriver', 'tractordriver', 'seatrider_lo', 'autodriver_lo', 'tractordriver_lo', 'bys_w35_lo', 'bys_w35', 'bys_w50', 'bys_girl8', 'bys_boy10', 'bys_m35', 'bys_m55', 'hero_man', 'hero_woman', 'thief_v2']); // bys_m35 / bys_m55 (3 Dec): men bystanders, y-up, bones mixamorig:* // bys_girl8 / bys_boy10 (3 Dec): child bystanders, y-up, bones mixamorig:* // bys_w35 / bys_w50 (2 Dec): women bystanders, y-up // autodriver.glb (2 Dec): z-up in raw space like seatrider, handled by the up-axis test below
const flatGain = { value: 1 };
export function flatFaceLight(root, file) {
  if (!FLAT_FACE.has(String(file).replace(/\.glb$/, ''))) return;
  let mesh = null, head = null;
  root.updateMatrixWorld(true);
  root.traverse((o) => { if (o.isSkinnedMesh && !mesh) mesh = o; if (o.isBone && /Head$/.test(o.name) && !/Top|End/.test(o.name)) head = o; });
  if (!mesh || !head) return;
  // neck top in the mesh's OWN position-attribute space (quantised models store positions as -1..1, so the world height of the head bone cannot be
  // mapped back by the node matrix: measured 2 Dec, it landed 0.12 too high and left the eyes outside the mask). Instead: skin the rest pose, take the
  // vertices of the neck / head column at the head bone's height, and read their raw position.y.
  // 2 Dec (g): the raw "up" axis is the one the mesh's own matrix maps to world +y (seatrider.glb is authored z-up under a rotated node: its raw
  // position.y is depth, so the old y-only mask sat at 0.0005 and left the WHOLE body unshaded = flat, glowing white clothes)
  const e = mesh.matrixWorld.elements, upV = new THREE.Vector3(e[1], e[5], e[9]).normalize();
  const hw = head.getWorldPosition(new THREE.Vector3()), P = mesh.geometry.attributes.position, V = new THREE.Vector3(), R0 = new THREE.Vector3(), ys = [];
  for (let i = 0; i < P.count; i += 5) {
    mesh.getVertexPosition(i, V).applyMatrix4(mesh.matrixWorld);
    if (Math.abs(V.y - hw.y) < 0.03 && Math.hypot(V.x - hw.x, V.z - hw.z) < 0.16) ys.push(R0.fromBufferAttribute(P, i).dot(upV));
  }
  if (ys.length < 5) return;
  ys.sort((a, b) => a - b);
  const hp = { y: ys[ys.length >> 1] };
  const faceY = { value: hp.y };
  const faceUp = { value: upV };
  for (const m of [].concat(mesh.material)) {
    if (!m || !m.isMeshStandardMaterial) continue;
    const prev = m.onBeforeCompile, prevKey = m.customProgramCacheKey ? m.customProgramCacheKey.bind(m) : () => ''; // 3 Dec: chain, never overwrite (the albedo cap / variant shader may already be there)
    m.onBeforeCompile = (sh, rd) => {
      if (prev) prev(sh, rd);
      sh.uniforms.uFaceY = faceY; sh.uniforms.uFaceUp = faceUp; sh.uniforms.uFlatGain = flatGain;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vFaceMask;\nuniform float uFaceY;\nuniform vec3 uFaceUp;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFaceMask = smoothstep(uFaceY - 0.06, uFaceY + 0.02, dot(position, uFaceUp));');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vFaceMask;\nuniform float uFlatGain;')
        .replace('/*capHead*/0.0', 'vFaceMask')
        .replace('#include <opaque_fragment>', 'outgoingLight = mix(outgoingLight, diffuseColor.rgb * uFlatGain, vFaceMask);\n#include <opaque_fragment>');
    };
    m.customProgramCacheKey = () => prevKey() + 'flatface3';
    setAniso(m);
    m.needsUpdate = true;
  }
}

export function setCharLightRenderer(r) { renderer = r; if (mats.size) build(); }
/** give one character material the shared studio environment (waits for the renderer if it is not there yet) */
export function applyCharLight(m) {
  if (!m || !m.isMeshStandardMaterial) return;
  capAlbedo(m);
  setAniso(m);
  mats.add(m);
  if (env) set(m); else build();
}
/** night: dim the character light with the village's own environment intensity */
export function followSceneEnv(sceneEnvIntensity) {
  const k = sceneEnvIntensity / DAY_SCENE_ENV;
  if (Math.abs(k - scale) < 1e-4) return; // night.js may call every frame: nothing to do while the mix is steady
  scale = k; flatGain.value = Math.max(0, Math.min(1, k));
  if (env) for (const m of mats) m.envMapIntensity = CHAR_ENV_INTENSITY * scale;
}
