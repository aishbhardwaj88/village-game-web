/**
 * 25 Nov: character-only light. The village's scene.environment (camdeboo HDRI at 0.45, ACES, exposure 0.55) leaves Tripo
 * faces muddy. Rigged characters get their OWN environment map instead: a neutral studio room (RoomEnvironment, PMREM),
 * generated once and shared by every character material, with its own intensity. scene.environment, exposure and tone mapping
 * are untouched, so the village, buildings and ground look exactly as before. No per-frame cost (night.js calls
 * followSceneEnv() only when its mix changes, to dim the faces with the village at night).
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

const CHAR_ENV_INTENSITY = 1.0; // tuned 25 Nov against the compare scene's Studio light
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
function set(m) { m.envMap = env; m.envMapIntensity = CHAR_ENV_INTENSITY * scale; m.needsUpdate = true; }

/**
 * 2 Dec (Kirana's eyes, found by comparing Tripo viewer / raw GLB / game GLB / live game): the file is NOT broken (raw and game GLB render the same
 * in a plain viewer, geometry and texture are identical, pose and idle do not tilt the head). Tripo's own viewer shows the painted face nearly
 * unshaded. Here the same texture is lit by a 3.3 sun from above plus a studio env at exposure 0.55, and that diffuse shading darkens the
 * carved eyelid flaps and under-brow, so the eyes read half shut and the iris looks covered. Fix (no paint, no texture change): on the HEAD only
 * (vertices above the neck top, soft blend over the neck) the shaded colour is replaced by the unshaded texture colour, like Tripo's viewer.
 * The body keeps normal lighting. uFlatGain follows the village light (night.js) so faces still dim at night.
 */
const FLAT_FACE = new Set(['milkman', 'cyberboy', 'darzi', 'halwai', 'kirana', 'pehelwan', 'kulfiwala', 'sabziwala', 'nai', 'thief', 'bystander', 'chowkidar', 'driverbase', 'riderbase', 'seatrider', 'autodriver', 'tractordriver', 'seatrider_lo', 'autodriver_lo', 'tractordriver_lo', 'bys_w35', 'bys_w50', 'bys_girl8', 'bys_boy10', 'bys_m35', 'bys_m55']); // bys_m35 / bys_m55 (3 Dec): men bystanders, y-up, bones mixamorig:* // bys_girl8 / bys_boy10 (3 Dec): child bystanders, y-up, bones mixamorig:* // bys_w35 / bys_w50 (2 Dec): women bystanders, y-up // autodriver.glb (2 Dec): z-up in raw space like seatrider, handled by the up-axis test below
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
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uFaceY = faceY; sh.uniforms.uFaceUp = faceUp; sh.uniforms.uFlatGain = flatGain;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vFaceMask;\nuniform float uFaceY;\nuniform vec3 uFaceUp;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFaceMask = smoothstep(uFaceY - 0.06, uFaceY + 0.02, dot(position, uFaceUp));');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vFaceMask;\nuniform float uFlatGain;')
        .replace('#include <opaque_fragment>', 'outgoingLight = mix(outgoingLight, diffuseColor.rgb * uFlatGain, vFaceMask);\n#include <opaque_fragment>');
    };
    m.customProgramCacheKey = () => 'flatface2';
    m.needsUpdate = true;
  }
}

export function setCharLightRenderer(r) { renderer = r; if (mats.size) build(); }
/** give one character material the shared studio environment (waits for the renderer if it is not there yet) */
export function applyCharLight(m) {
  if (!m || !m.isMeshStandardMaterial) return;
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
