/**
 * 2 Dec: CHARACTER VARIANTS, runtime and cheap. Two Tripo base characters (driverbase.glb: thin man ~45, cream kurta-pyjama; riderbase.glb: man ~28,
 * grey half-sleeve shirt, navy trousers) become many people WITHOUT extra GLBs:
 *   (a) clothes recolour: a small shader patch on the base material tints the CLOTH texels only (colour test: low-saturation light cloth, navy trousers),
 *       never skin or face (a height mask also keeps everything above the collar untouched). Shading in the texture is kept (target x texel luminance).
 *   (b) accessories built in code and parented to bones: turban (Head), moustache (Head, follows the lip surface), gamchha on the left shoulder (Spine2),
 *       cloth tied at the waist (Hips). Never parented to arm bones.
 *   (c) hair: darker or greyer, by a dark-texel test inside a head zone that excludes the front of the face (eyes, brows).
 * Every variant shares ONE texture per base (the first loaded one; later copies are dropped before they reach the GPU).
 * Call applyVariant(root, 'driver' | 'rider', spec) on a freshly loaded character (rest pose, before the first animation update).
 * Specs: DRIVER_VARIANTS / RIDER_VARIANTS below. Colours are sRGB hex.
 */
import * as THREE from 'three';
import { clampCloth } from './characterLight.js';

// ---- per base constants, measured on the raw files (model units: body height = 1.0, +z forward, +x = the character's left)
// 2 Dec (b): driver lipY 0.889 -> 0.8825. Measured face profile (tmp/prof2.mjs): nose base 0.891 (front z 0.078), upper lip 0.880-0.890 (z 0.069); at 0.889 the moustache sat on the nose
const BASES = {
  driver: { ref: 0.92, lipY: 0.8825, hem: 0.31, head: { cx: 0.0, cz: 0.008, hw: 0.060, hz: 0.070, top: 1.002, base: 0.955 }, waistY: 0.56, waistRx: 0.118, waistRz: 0.098, shoulderX: 0.092 },
  seat: { ref: 0.77, hem: 0.79, lipY: 0.861, head: { cx: 0.0, cz: -0.06, hw: 0.07, hz: 0.07, top: 1.011, base: 0.95 }, waistY: 0.47, waistRx: 0.11, waistRz: 0.09, shoulderX: 0.09 }, // 2 Dec (f): seatrider.glb, modelled SITTING (bbox 1.0 tall). ref = shirt luminance, hem = trouser luminance (tmp/colors_seat.mjs); lipY from the front profile (nose tip 0.878)
  // 2 Dec (g): lipY 0.868 -> 0.861: live posed profile (centre line): nose base 0.875 z -0.003, upper lip 0.857-0.867 z -0.014; at 0.868 surfaceZ caught the nose base and the moustache floated ~2 cm in front of the lip
  rider: { ref: 0.82, lipY: 0.892, hem: 0.0, head: { cx: 0.0, cz: -0.010, hw: 0.065, hz: 0.066, top: 1.0, base: 0.953 }, waistY: 0.52, waistRx: 0.112, waistRz: 0.090, shoulderX: 0.090 },
};

import { reserve } from './outfitUnique.js'; // 7 Dec (row 19): these fixed outfits are reserved, so no crowd person can wear the same clothes
export const DRIVER_VARIANTS = [
  { id: 'auto1', label: 'AUTO DRIVER 1', kurta: '#a08a4c', pyjama: '#76683f', moustache: { color: '#17120e', size: 1.0 }, hair: { dark: 0.4 } },
  { id: 'auto2', label: 'AUTO DRIVER 2', kurta: '#5e8a7a', pyjama: '#6a6a4a', moustache: { color: '#241a14', size: 1.25 } },
  { id: 'cart', label: 'CART DRIVER', kurta: '#d8d2c2', pyjama: '#dcd6c6', moustache: { color: '#1b140f', size: 1.15 } },
  { id: 'blue', label: 'BLUE KURTA DRIVER', kurta: '#43669d', gamchha: { color: '#b4261f' } },
  { id: 'tractor', label: 'TRACTOR DRIVER', kurta: '#7a3a36', moustache: { color: '#2e2925', size: 1.0 } }, // 2 Dec (b): grey hair tint read blotchy, dropped
  { id: 'tonga', label: 'TONGA DRIVER', kurta: '#9a5a6a', gamchha: { color: '#2f5f9e' }, moustache: { color: '#1b140f', size: 0.95 } },
  { id: 'elder', label: 'ELDER CART DRIVER', kurta: '#a89c80', moustache: { color: '#bdb8ae', size: 1.1 }, hair: { grey: 0.9 } },
];
// 2 Dec (f): the seated rider (owner: "change colour of his clothes and use him for bike, bicycle and autos"). h = his seated bbox height in metres (the slot scale)
export const SEAT_VARIANTS = [
  { id: 'bike', label: 'BIKE RIDER', h: 1.28, shirt: '#8f3540', trousers: '#b5a27e', moustache: { color: '#17120e', size: 1.0 } },
  { id: 'cycle', label: 'CYCLE RIDER', h: 1.28, shirt: '#9fb4a0', trousers: '#41536f' },
  { id: 'auto', label: 'AUTO DRIVER', h: 1.30, file: 'autodriver', native: true },
  { id: 'tractor', label: 'TRACTOR DRIVER', h: 1.205, file: 'tractordriver', native: true }, // 2 Dec (l): owner: own seated TRACTOR DRIVER (tractordriver.glb, Tripo 03f9b032: olive kurta, off-white pyjama, grey stubble modelled): native colours, no recolour, no code moustache. h 1.205 = seated soles-to-head-top so seat-to-head = 0.87 (a ~1.70 m man) // 2 Dec (i): owner: own seated auto driver (autodriver.glb, khaki uniform + moustache modelled): native colours, no recolour, no code moustache. h 1.30 = seated soles-to-head-top of a ~1.70 m man
];
export const RIDER_VARIANTS = [
  { id: 'bike1', label: 'BIKE RIDER 1', shirt: '#dcd6c6' }, // 5 Dec: native Tripo shirt was pure white (owner: no pure white clothes), warm off-white
  { id: 'bike2', label: 'BIKE RIDER 2', shirt: '#6f9fd6', trousers: '#3b3e47' },
  { id: 'bike3', label: 'BIKE RIDER 3', shirt: '#a8456f', trousers: '#9b8b6b', moustache: { color: '#17120e', size: 1.0 } },
  { id: 'bike4', label: 'BIKE RIDER 4', shirt: '#6e7d48', hair: { grey: 0.5 }, moustache: { color: '#6a655d', size: 1.0 } },
  { id: 'cycle', label: 'CYCLE RIDER', shirt: '#c9a95e', trousers: '#4a5a73' }, // 2 Dec: gamchha removed (it stuck out behind the shoulder like a cape on the leaning cyclist)

];
// 7 Dec (row 19): reserve every recoloured driver / rider outfit in the unique-clothes registry (native-coloured ones are heroes, see src/outfitUnique.js)
for (const v of DRIVER_VARIANTS) reserve('driver:' + v.id, 'm55', v.kurta, v.pyjama || '#d6d0bc');
for (const v of SEAT_VARIANTS) if (v.shirt) reserve('seat:' + v.id, 'm35', v.shirt, v.trousers || '#41536f');
for (const v of RIDER_VARIANTS) reserve('rider:' + v.id, 'm35', v.shirt, v.trousers || '#41536f');

// ---- shader patch ----------------------------------------------------------------------------------------------------------------------
const VERT_DECL = 'attribute vec3 aTint;\nattribute vec4 aReg;\nvarying vec3 vTint;\nvarying vec4 vReg;';
const FRAG_DECL = `varying vec3 vTint; varying vec4 vReg;
uniform vec4 uTop; uniform vec4 uBot; uniform vec2 uHair; uniform float uRef; uniform float uHem; uniform float uBaseId; uniform vec2 uSat; uniform vec2 uBody;`;
const FRAG_TINT = `
{
  vec3 c0 = max(diffuseColor.rgb, vec3(0.0));
  vec3 s = pow(c0, vec3(0.4545));
  float mx = max(s.r, max(s.g, s.b)), mn = min(s.r, min(s.g, s.b));
  float sat = (mx - mn) / max(mx, 0.001);
  float lum = dot(s, vec3(0.299, 0.587, 0.114));
  float y = vTint.x;
  float body = 1.0 - smoothstep(uBody.x, uBody.y, y);               // everything above the collar (face, ears, neck, hair) is never cloth
  vec3 outc = c0;
  float light = (1.0 - smoothstep(uSat.x, uSat.y, sat)) * smoothstep(0.50, 0.64, lum) * body * smoothstep(0.03, 0.07, y);
  // 2 Dec (c): Tripo's cloth texels are patchy (different brightness, some skin-hued). (1) region: inside the shirt / kurta body (rest-pose position +
  // torso weight, smooth per fragment so the sleeve hem is a clean line) every texel is cloth, whatever the colour test says; (2) the tinted cloth's
  // luminance is pulled 75% to the reference and clamped to a narrow band, so it reads as one even cloth (folds come from lighting, not paint)
  float ax = abs(vReg.x), tw = smoothstep(0.45, 0.60, vReg.w);
  float neck = vTint.y * (1.0 - smoothstep(0.065, 0.085, ax)) * smoothstep(0.70, 0.72, y);   // open collar / V-neck at the front centre stays skin
  float even = clamp(mix(lum, uRef, 0.75) / uRef, 0.86, 1.0);
  if (uBaseId < 0.5) {                                         // driver: kurta above the hem line, pyjama below it
    float lowR = 1.0 - smoothstep(uHem - 0.02, uHem + 0.02, y);
    vec4 tk = mix(uTop, uBot, lowR);
    float reg = tw * smoothstep(uHem + 0.03, uHem + 0.06, y) * (1.0 - smoothstep(0.78, 0.80, y)) * (1.0 - neck) * body;
    outc = mix(outc, tk.rgb * even, max(light, reg) * tk.a);
  } else if (uBaseId > 1.5) {                                  // 2 Dec (f) seated rider: by bone region (bind pose = the seated pose) + one colour test (skin is warm: red well above blue; grey shirt ~0, beige trousers ~0.12)
    // 5 Dec (c): the seated model's hands rest on the lap, so lap/shirt-hem cloth carries hand weight 0.4-0.9 and was skipped as 'hand' (white lap patch on the player rider): it counts as hand only at weight > 0.9, or skin-warm below the lap line
    float skin = smoothstep(0.17, 0.23, s.r - s.b), hands = 1.0 - smoothstep(0.55, 0.75, vReg.z) * mix(smoothstep(0.17, 0.23, s.r - s.b) * (1.0 - smoothstep(0.40, 0.52, y)), 1.0, smoothstep(0.90, 0.96, vReg.z)), legR = smoothstep(0.4, 0.6, vTint.z);
    // 5 Dec (owner: white specks on the player rider's jeans, pale patch at the shirt hem): Tripo's beige trouser / shirt-hem texels reach r-b 0.2+ and the
    // colour skin test left them untinted. Skin can only show at the ankles/feet (y < 0.13) and the arms/neck (y > 0.56), so the test is off between them,
    // and off on the back of the torso (no skin there below the collar). tmp/speck_all.mjs: visibly light untinted 191 -> 53 on seatrider_lo
    skin *= 1.0 - smoothstep(0.13, 0.15, y) * (1.0 - smoothstep(0.56, 0.60, y));
    skin *= 1.0 - (1.0 - vTint.y) * smoothstep(0.5, 0.6, vReg.w) * (1.0 - smoothstep(0.105, 0.115, abs(vReg.x))) * (1.0 - smoothstep(0.76, 0.78, y));
    // 5 Dec (b): ankle trouser hem (y 0.07-0.13) is beige and warm like skin; bone weights separate it: shin-weighted (> 0.35) is the hem, foot-weighted (sandal + bare foot) keeps the skin test
    float hemL = smoothstep(0.28, 0.36, vTint.z) * smoothstep(0.06, 0.075, y) * max(1.0 - smoothstep(0.26, 0.31, sat), smoothstep(0.68, 0.74, lum)); // + colour: bare shin skin there is more saturated (0.3-0.4) and darker (~0.6) than the pale cloth
    skin *= 1.0 - hemL; legR = max(legR, hemL);
    float belt = 1.0 - smoothstep(0.465, 0.48, y), torso = smoothstep(0.4, 0.6, vReg.w) * hands * body;
    legR *= 1.0 - (1.0 - vTint.y) * (1.0 - belt); // 2 Dec (h): the pale 'crack' = back shirt-hem texels weighted to the THIGH bones (y up to 0.50, z -0.10..-0.25) got the trouser tint above the belt: behind the body, above the belt is shirt
    float shirt = torso * (1.0 - belt) * (1.0 - skin) * (1.0 - legR);
    float trou = max(legR, torso * belt) * hands * (1.0 - skin) * smoothstep(0.03, 0.05, y);
    float waist = smoothstep(0.37, 0.39, y) * (1.0 - smoothstep(0.55, 0.57, y)) * hands * body; // 2 Dec (g): belt-line texels with mixed hip weights were left untinted (pale patch)
    trou = max(trou, waist * belt); shirt = max(shirt, waist * (1.0 - belt));
    float mid = smoothstep(0.13, 0.15, y) * (1.0 - smoothstep(0.56, 0.60, y)) * hands * body;   // 5 Dec: between ankle and chest every non-hand texel is cloth (no gaps between the leg/torso weight bands)
    trou = max(trou, max(legR * mid, mid * belt)); shirt = max(shirt, mid * (1.0 - belt) * (1.0 - legR));
    float upS = smoothstep(0.56, 0.60, y) * (1.0 - smoothstep(0.78, 0.80, y)) * hands * body * (1.0 - skin) * (1.0 - neck) * (1.0 - smoothstep(0.07, 0.13, s.r - s.b));
    shirt = max(shirt, upS * (1.0 - legR));   // 5 Dec: grey shirt texels on the upper back / shoulders with low torso weight
    float evenB = clamp(mix(lum, uHem, 0.75) / uHem, 0.86, 1.0);
    // 5 Dec (player rider lap glow): in the lap band (front, belt to mid-thigh) the flattening kept the cloth at full brightness where Tripo painted the fold dark;
    // there 40% of the texel's own luminance variation survives (darker only, never brighter than the flat cloth)
    float lapB = vTint.y * smoothstep(0.30, 0.34, y) * (1.0 - smoothstep(0.52, 0.56, y));
    even = mix(even, clamp(mix(lum, uRef, 0.6) / uRef, 0.62, 1.0), lapB); evenB = mix(evenB, clamp(mix(lum, uHem, 0.6) / uHem, 0.62, 1.0), lapB);
    // 5 Dec (d): collar fabric (pale, not skin-warm) above the chest line is shirt too (it stayed white); the open-neck skin keeps the skin test
    float collar = smoothstep(0.70, 0.72, y) * body * hands * (1.0 - skin) * (1.0 - smoothstep(0.07, 0.13, s.r - s.b)) * smoothstep(0.50, 0.62, lum);
    shirt = max(shirt, collar * (1.0 - legR));
    // 5 Dec (d): where shirt and trousers overlap (belt line) the two mixes left part of the white base showing (white waist patch): blend the two
    // cloth colours by their share and apply them once with the larger coverage, so no base colour leaks between them
    float cov = max(shirt * uTop.a, trou * uBot.a), tShare = mix(trou * uBot.a / max(shirt * uTop.a + trou * uBot.a, 1e-4), 1.0, belt * step(0.5, trou)); // below the belt line the trousers win (no pale shirt/trouser 50:50 mix on the lap)
    outc = mix(outc, mix(uTop.rgb * even, uBot.rgb * evenB, tShare), cov);
  } else {                                                     // rider: light cloth = shirt, blue cloth = trousers
    // 2 Dec (d): by region, not colour. arm = forearm/hand weight (measured on riderbase: < 0.2 is 98% shirt texels, > 0.8 is 100% skin, pale cuff texels reach 0.67), so the
    // sleeve hem is the elbow weight ring: one clean line. Torso side under the armpit (|x| < 0.125, y 0.50 up) is shirt whatever its paint.
    float arm = 1.0 - smoothstep(0.66, 0.74, vReg.z);
    float sleeve = smoothstep(0.60, 0.62, y) * smoothstep(0.05, 0.07, ax) * arm;
    float side = (1.0 - smoothstep(0.118, 0.128, ax)) * smoothstep(0.50, 0.53, y) * arm;
    float notSkin = 1.0 - smoothstep(0.07, 0.13, s.r - s.b);         // pale / grey leftover texels (skin is warm: red well above blue)
    float band = smoothstep(0.47, 0.50, y) * smoothstep(0.05, 0.07, ax) * notSkin * arm;   // torso sides between waist and collar, never the forearm
    float reg = max(max(max(tw * smoothstep(0.47, 0.50, y), sleeve), band), side) * (1.0 - neck) * body;
    outc = mix(outc, uTop.rgb * even, max(light * arm, reg) * uTop.a);
    float blue = smoothstep(0.07, 0.17, s.b - s.r) * (1.0 - smoothstep(0.55, 0.72, lum)) * smoothstep(0.03, 0.06, y) * body * (1.0 - reg * uTop.a);
    outc = mix(outc, uBot.rgb * clamp(lum / 0.26, 0.35, 1.5), blue * uBot.a);
  }
  // hair: dark low-saturation texels inside the head zone; the front of the face below the hairline (eyes, brows, lashes) is excluded
  float zone = smoothstep(0.872, 0.885, y) * (1.0 - vTint.y * (1.0 - smoothstep(0.962, 0.972, y)));
  float dark = (1.0 - smoothstep(0.16, 0.34, lum)) * (1.0 - smoothstep(0.30, 0.45, sat));
  float hm = zone * dark;
  outc = mix(outc, outc * 0.38, hm * uHair.y);
  outc = mix(outc, vec3(min(0.22 + 2.0 * lum, 0.62)), hm * uHair.x * 0.8);
  diffuseColor.rgb = outc;
}`;

export const clothVec4 = (hex) => { const c = clampCloth(new THREE.Color(hex)); return new THREE.Vector4(c.r, c.g, c.b, 1); }; // 8 Dec (row 28): per-rider cloth uniform
export const lin = (hex) => clampCloth(new THREE.Color(hex)); // 3 Dec: lightest cloth tint = #dcd6c6 (clampCloth), so the tint can never be pure white
const sharedMaps = {};
const rest = new WeakMap();

function findParts(root) {
  const p = { mesh: null, bones: {} };
  root.traverse((o) => {
    if (o.isSkinnedMesh && !p.mesh) p.mesh = o;
    if (o.isBone) { const n = o.name.replace(/^mixamorig:?/, ''); if (/^(Head|Spine2|LeftShoulder|Hips|Spine1)$/.test(n)) p.bones[n] = o; }
  });
  return p;
}

/** rest-pose vertex positions in the character's own model space (body height 1.0) + the per-vertex tint attribute */
function measure(root, base) {
  if (rest.has(root)) return rest.get(root);
  const P = findParts(root), mesh = P.mesh; if (!mesh) return null;
  root.updateWorldMatrix(true, true); mesh.skeleton.update();
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert(), V = new THREE.Vector3(), n = mesh.geometry.attributes.position.count;
  const pts = new Float32Array(n * 3); let miny = 1e9, maxy = -1e9;
  for (let i = 0; i < n; i++) { mesh.getVertexPosition(i, V).applyMatrix4(mesh.matrixWorld).applyMatrix4(inv); pts[i * 3] = V.x; pts[i * 3 + 1] = V.y; pts[i * 3 + 2] = V.z; if (V.y < miny) miny = V.y; if (V.y > maxy) maxy = V.y; }
  const H = maxy - miny; // the file is authored 1.0 tall and grounded at y = 0, and model space (inverse of the root's matrix) removes the slot's own scale
  // 2 Dec (d): the shader's region attributes come from the BIND pose (raw positions), not the current skinned pose: compareScene applies a variant
  // a few frames after load, when the idle / drive clip has already moved the arms, and region cuts measured on a posed body land in the wrong place
  const bp = new Float32Array(n * 3), P0 = mesh.geometry.attributes.position, M0 = new THREE.Matrix4().copy(inv).multiply(mesh.matrixWorld); let bmin = 1e9, bmax = -1e9;
  for (let i = 0; i < n; i++) { V.fromBufferAttribute(P0, i).applyMatrix4(M0); bp[i * 3] = V.x; bp[i * 3 + 1] = V.y; bp[i * 3 + 2] = V.z; if (V.y < bmin) bmin = V.y; if (V.y > bmax) bmax = V.y; }
  const BH = bmax - bmin;
  if (base === 'seat') { // 2 Dec (h): the "crack" at the back of the waist is a real HOLE in seatrider.glb (Tripo mirror seam): a 0.8 x 4 cm (model units) open slit at
    // x -0.008..0, y 0.453..0.494, z ~-0.22 (tmp/sr/waist.mjs, boundary-loop scan). Close it: the left column of the slit is moved onto the centre line (x 0).
    const Mi = M0.clone().invert(); let moved = 0;
    for (let i = 0; i < n; i++) { const x = bp[i * 3] / BH, y = (bp[i * 3 + 1] - bmin) / BH, z = bp[i * 3 + 2] / BH;
      if (x < -0.0003 && x > -0.0105 && y > 0.449 && y < 0.498 && z < -0.20) { V.set(0, bp[i * 3 + 1], bp[i * 3 + 2]); bp[i * 3] = 0; V.applyMatrix4(Mi); P0.setXYZ(i, V.x, V.y, V.z); moved++; } }
    if (moved) { P0.needsUpdate = true; mesh.userData.slitClosed = moved; }
  }
  const tint = new Float32Array(n * 3), hz = BASES[base].head.cz;
  for (let i = 0; i < n; i++) { tint[i * 3] = (bp[i * 3 + 1] - bmin) / BH; tint[i * 3 + 1] = bp[i * 3 + 2] > hz ? 1 : 0; }
  { // 2 Dec: z = share of the vertex weight on the torso bones (Hips/Spine*): torso texels that Tripo painted skin-coloured (side/back blotch under the arm) are shirt, never skin
    const sk = mesh.skeleton.bones, si = mesh.geometry.attributes.skinIndex, sw = mesh.geometry.attributes.skinWeight, isT = sk.map((b) => /(^|:|rig)(Hips|Spine|Spine1|Spine2)$/.test(b.name));
    if (si && sw) for (let i = 0; i < n; i++) { let t = 0; for (let k = 0; k < 4; k++) if (isT[si.getComponent(i, k)]) t += sw.getComponent(i, k); tint[i * 3 + 2] = t; }
    if (base === 'seat') { const isL = sk.map((b) => /(^|:|rig)(LeftUpLeg|LeftLeg|RightUpLeg|RightLeg)$/.test(b.name)); if (si && sw) for (let i = 0; i < n; i++) { let t = 0; for (let k = 0; k < 4; k++) if (isL[si.getComponent(i, k)]) t += sw.getComponent(i, k); tint[i * 3 + 2] = t; } } // 2 Dec (f): seat base: z = thigh + shin weight (trousers)
    else for (let i = 0; i < n; i++) { const px = Math.abs(bp[i * 3] / BH), pm = 1 - Math.min(1, Math.max(0, (px - 0.10) / 0.025)); if (pm > tint[i * 3 + 2]) tint[i * 3 + 2] = pm; } // plus: anything within the torso's width (|x| < 0.10..0.125)
  }
  mesh.geometry.setAttribute('aTint', new THREE.BufferAttribute(tint, 3));
  { // 2 Dec (c): rest-pose position (x, y 0..1, z) + raw torso weight, for the shader's shirt/kurta region test
    const reg = new Float32Array(n * 4), sk = mesh.skeleton.bones, si = mesh.geometry.attributes.skinIndex, sw = mesh.geometry.attributes.skinWeight, isT = sk.map((b) => (base === 'seat' ? /(^|:|rig)(Hips|Spine|Spine1|Spine2|LeftShoulder|RightShoulder|LeftArm|RightArm)$/ : /(^|:|rig)(Hips|Spine|Spine1|Spine2|LeftShoulder|RightShoulder)$/).test(b.name)); // seat: + upper arm (half sleeve; skin there is cut by the colour test)
    const isF = sk.map((b) => /(ForeArm|Hand)/.test(b.name)); // 2 Dec (d): z = forearm+hand weight; the sleeve ends where the elbow weight starts (a clean ring, not a height cut)
    for (let i = 0; i < n; i++) { let t = 0, f = 0; if (si && sw) for (let k = 0; k < 4; k++) { const b = si.getComponent(i, k), w = sw.getComponent(i, k); if (isT[b]) t += w; if (isF[b]) f += w; } reg[i * 4] = bp[i * 3] / BH; reg[i * 4 + 1] = tint[i * 3]; reg[i * 4 + 2] = f; reg[i * 4 + 3] = t; }
    mesh.geometry.setAttribute('aReg', new THREE.BufferAttribute(reg, 4));
  }
  const boneRest = {};
  for (const [name, b] of Object.entries(P.bones)) { b.updateWorldMatrix(true, false); boneRest[name] = new THREE.Matrix4().copy(inv).multiply(b.matrixWorld); }
  const r = { parts: P, pts, n, miny, inv, boneRest, H };
  rest.set(root, r); return r;
}

/** highest / front-most surface lookups in the rest cloud */
function surfaceZ(r, x, y, dx, dy, front) {
  let best = front ? -9 : 9;
  for (let i = 0; i < r.n; i++) {
    const px = r.pts[i * 3]; if (Math.abs(px - x) > dx) continue;
    const py = r.pts[i * 3 + 1]; if (Math.abs(py - y) > dy) continue;
    const pz = r.pts[i * 3 + 2]; if (front ? pz > best : pz < best) best = pz;
  }
  return Math.abs(best) > 5 ? null : best;
}
function topY(r, x, z, dx, dz, ymax = 0.85) {
  let best = -9;
  for (let i = 0; i < r.n; i++) { if (Math.abs(r.pts[i * 3] - x) > dx || Math.abs(r.pts[i * 3 + 2] - z) > dz || r.pts[i * 3 + 1] > ymax) continue; if (r.pts[i * 3 + 1] > best) best = r.pts[i * 3 + 1]; }
  return best < -5 ? null : best;
}

// ---- procedural cloth textures (one canvas each, shared) ---------------------------------------------------------------------------------
const texCache = {};
function canvasTex(key, w, h, draw, repeat) {
  if (texCache[key]) return texCache[key];
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; if (repeat) t.repeat.set(repeat[0], repeat[1]); t.anisotropy = 4;
  return (texCache[key] = t);
}
function rnd(seed) { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; }
const windTex = () => canvasTex('wind', 256, 256, (g, w, h) => { // wound pagdi cloth: diagonal folds, light and dark
  g.fillStyle = '#c9c9c9'; g.fillRect(0, 0, w, h); const R = rnd(7);
  for (let i = -8; i < 24; i++) { const x = i * 16, v = 150 + Math.floor(R() * 90); g.fillStyle = `rgb(${v},${v},${v})`; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 20, 0); g.lineTo(x + 20 + h * 0.5, h); g.lineTo(x + h * 0.5, h); g.fill(); g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + h * 0.5, h); g.stroke(); }
  for (let i = 0; i < 1800; i++) { g.fillStyle = `rgba(${R() < 0.5 ? 0 : 255},${R() < 0.5 ? 0 : 255},${R() < 0.5 ? 0 : 255},.05)`; g.fillRect(R() * w, R() * h, 2, 1); }
}, [2, 1.4]);
const checkTex = (hex) => canvasTex('check' + hex, 128, 128, (g, w, h) => { // gamchha: a checked cotton towel in a single colour on white
  g.fillStyle = '#dcd6c6'; g.fillRect(0, 0, w, h); g.fillStyle = hex; g.globalAlpha = 0.8; for (let i = 0; i < 4; i++) { g.fillRect(i * 32, 0, 14, h); g.fillRect(0, i * 32, w, 14); } g.globalAlpha = 1; g.fillStyle = hex; g.fillRect(0, 0, w, 10); g.fillRect(0, h - 10, w, 10);
  const R = rnd(11); for (let i = 0; i < 1400; i++) { g.fillStyle = `rgba(0,0,0,${R() * 0.07})`; g.fillRect(R() * w, R() * h, 1, 2); }
}, [1, 2.5]);
const weaveTex = () => canvasTex('weave', 64, 64, (g, w, h) => { g.fillStyle = '#d4d4d4'; g.fillRect(0, 0, w, h); for (let i = 0; i < w; i += 2) { g.fillStyle = i % 4 ? '#bdbdbd' : '#d6d6d6'; g.fillRect(i, 0, 1, h); } }, [4, 1]);
const hairTex = () => canvasTex('hair', 64, 64, (g, w, h) => { g.fillStyle = '#8a8a8a'; g.fillRect(0, 0, w, h); const R = rnd(5); for (let i = 0; i < 260; i++) { const v = 40 + Math.floor(R() * 215); g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(R() * w, R() * h * 0.2, 1, 12 + R() * 20); } }, [3, 1]);

const cloth = (hex, map, extra = {}) => new THREE.MeshStandardMaterial({ color: lin(hex), map, bumpMap: map, bumpScale: 1.1, roughness: 0.92, metalness: 0, side: THREE.DoubleSide, ...extra });

// ---- accessory builders (geometry in model space; attach() moves it under the bone) ------------------------------------------------------
function attach(root, r, boneName, mesh, userKey) {
  const bone = r.parts.bones[boneName]; if (!bone) return null;
  mesh.matrixAutoUpdate = false; mesh.matrix.copy(r.boneRest[boneName]).invert(); // bone-local = inverse(bone in model space) x model-space geometry
  mesh.userData.variantPart = userKey; mesh.frustumCulled = false; mesh.castShadow = true;
  bone.add(mesh); return mesh;
}
// model space -> world scale: geometry authored in model units; the root scale (slot fit) is already above the bone

function turban(r, base, hex) { // soft wrapped cloth: rounded dome + 5 overlapping tilted wrap rolls (real geometry), one solid colour, sits low above the brows
  const h = BASES[base].head, A = h.hw + 0.016, B = h.hz + 0.016, yb = h.base - 0.004, top = h.top + 0.030, C = top - yb;
  const mat = () => new THREE.MeshStandardMaterial({ color: lin(hex), roughness: 0.95, metalness: 0, side: THREE.DoubleSide });
  const g = new THREE.Group();
  const geo = new THREE.SphereGeometry(1, 36, 20, 0, Math.PI * 2, 0, Math.PI * 0.5), p = geo.attributes.position, V = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { V.fromBufferAttribute(p, i); p.setXYZ(i, h.cx + V.x * A * 1.03, yb + V.y * C, h.cz + V.z * B * 1.03); }
  geo.computeVertexNormals(); g.add(new THREE.Mesh(geo, mat()));
  const rolls = [[0.0, 1.0, 0.020, 0.00, 0.0], [0.30, 0.97, 0.021, 0.10, 0.5], [0.58, 0.88, 0.021, -0.12, 1.4], [0.80, 0.74, 0.020, 0.14, 2.3], [0.95, 0.52, 0.019, -0.10, 3.1]]; // [height share, radius share, tube, tilt, phase]
  for (const [hy, rs, tube, tilt, ph] of rolls) {
    // build the roll by hand: elliptic centre line, round soft tube, slight tilt so successive wraps cross each other
    const R = 48, S = 10, vs = [], ix = [];
    const dome = Math.sqrt(Math.max(0.05, 1 - Math.pow(hy, 2) * 0.9));
    for (let i = 0; i <= R; i++) {
      const a = (i / R) * Math.PI * 2, wob = 1 + 0.035 * Math.sin(a * 3 + ph) + 0.02 * Math.sin(a * 5 + ph * 2);
      const cx = Math.sin(a) * A * rs * dome * 1.03 * wob, cz = Math.cos(a) * B * rs * dome * 1.03 * wob, cy = yb + hy * C * 0.82 + tilt * Math.cos(a) * 0.05 + (hy === 0 ? 0.004 : 0);
      const nx = Math.sin(a), nz = Math.cos(a);
      for (let k = 0; k <= S; k++) { const b = (k / S) * Math.PI * 2, rr = tube * (1 + 0.15 * Math.sin(a * 4 + ph)); vs.push(cx + nx * Math.cos(b) * rr, cy + Math.sin(b) * rr * 1.1, cz + nz * Math.cos(b) * rr); }
    }
    for (let i = 0; i < R; i++) for (let k = 0; k < S; k++) { const a = i * (S + 1) + k, b2 = a + 1, c = a + S + 1, d = c + 1; ix.push(a, c, b2, b2, c, d); }
    const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.Float32BufferAttribute(vs, 3)); rg.setIndex(ix); rg.computeVertexNormals();
    g.add(new THREE.Mesh(rg, mat()));
  }
  // loose tail tucked at the back
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.07, 0.016, 1, 3, 1), mat()); tail.position.set(h.cx + 0.012, yb + 0.018, h.cz - B * 0.95); tail.rotation.set(0.25, 0.1, 0.1); g.add(tail);
  return g;
}

function moustache(r, base, spec) { return buildMoustache(r, { lipY: BASES[base].lipY }, spec); }
/** 3 Dec: shared with src/menBystanders.js. r = { pts, n } rest cloud (height 1, feet 0); cfg = { lipY, cx } measured per base */
// 3 Dec: ray-cast the rest-pose triangles from the front (the vertex cloud is too sparse on a smooth face): z of the skin at (x, y), null when missed
function faceHitZ(r, x, y) {
  if (!r.rayMesh) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(r.pts, 3)); if (r.mesh.geometry.index) g.setIndex(r.mesh.geometry.index); r.rayMesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })); r.rayCaster = new THREE.Raycaster(); }
  // 17 Dec (stutter): each ray tests the whole head mesh (~10 ms per moustache); the face depth is memoised per template on a 0.5 mm x grid
  const key = Math.round(x * 2000) + ',' + y, memo = (r.hitMemo = r.hitMemo || new Map());
  if (memo.has(key)) return memo.get(key);
  r.rayCaster.set(new THREE.Vector3(Math.round(x * 2000) / 2000, y, 1), new THREE.Vector3(0, 0, -1)); const h = r.rayCaster.intersectObject(r.rayMesh, false), z = h.length ? h[0].point.z : null;
  memo.set(key, z); return z;
}
export function buildMoustache(r, cfg, spec) {
  const lipY = cfg.lipY, cx = cfg.cx || 0, size = spec.size || 1;
  // 3 Dec: bystander men pass topY / botY (measured: nose base and upper-lip line, tmp/men/mface.mjs): the moustache sits between them, 4.6-5.5 cm wide; drivers keep the old path
  const fit = cfg.topY != null && cfg.botY != null, midY = fit ? (cfg.topY + cfg.botY) / 2 : lipY + 0.002, halfH = fit ? (cfg.topY - cfg.botY) / 2 : 0;
  const N = 17, half = (fit ? 0.0135 : 0.027) * size, xs = [], zs = [];
  for (let i = 0; i < N; i++) { const x = -half + (2 * half * i) / (N - 1); xs.push(x); zs.push(fit ? faceHitZ(r, cx + x, midY) : surfaceZ(r, cx + x * 0.9, midY, 0.0045, 0.005, true)); }
  // fill gaps, then follow the face: the surface only moves back toward the cheeks
  let last = zs.find((z) => z != null) ?? 0.06; for (let i = 0; i < N; i++) { if (zs[i] == null) zs[i] = last; last = zs[i]; }
  const smooth = zs.map((z, i) => { let s = 0, c = 0; for (let j = Math.max(0, i - 2); j <= Math.min(N - 1, i + 2); j++) { s += zs[j]; c++; } return s / c; });
  const verts = [], idx = [], uv = [], R = 6, off = 0.0004;
  for (let i = 0; i < N; i++) {
    const t = Math.abs(xs[i]) / half, sgn = Math.sign(xs[i]);
    let hgt = (0.0038 + 0.0026 * Math.cos(Math.min(1, t) * Math.PI * 0.5)) * size * (1 - 0.5 * t * t); // taller near the middle, tapering to the ends
    let thick = (0.0026 + 0.0018 * (1 - t)) * size;
    let cy = lipY + 0.0020 * (1 - t) - 0.0085 * Math.pow(Math.max(0, t - 0.5) / 0.5, 1.5) * size; // droops at the ends
    if (fit) { hgt = halfH * (1 - 0.45 * t * t); thick = (0.0020 + 0.0012 * (1 - t)) * Math.min(size, 1.15); cy = midY - 0.0030 * Math.pow(Math.max(0, t - 0.4) / 0.6, 1.5); }
    const cz = smooth[i] + off;
    for (let k = 0; k < R; k++) { // half-ellipse cross-section, bulging forward, flat toward the lip
      const a = Math.PI * (k / (R - 1)); const ox = 0, oy = Math.cos(a) * hgt, oz = Math.sin(a) * thick;
      verts.push(cx + xs[i] + sgn * 0.0, cy + oy, cz + oz); uv.push(i / (N - 1), k / (R - 1));
    }
  }
  for (let i = 0; i < N - 1; i++) for (let k = 0; k < R - 1; k++) { const a = i * R + k, b = a + 1, c = a + R, d = c + 1; idx.push(a, c, b, b, c, d); }
  // pinch the middle: a small notch so it reads as two lobes
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({ color: lin(spec.color), map: hairTex(), bumpMap: hairTex(), bumpScale: 1.6, roughness: 0.88, metalness: 0, side: THREE.DoubleSide });
  return new THREE.Mesh(geo, mat);
}

function gamchha(r, base, spec) { return buildGamchha(r, BASES[base], spec); }
/** 3 Dec: shared with src/menBystanders.js. B = { shoulderX } */
export function buildGamchha(r, B, spec) { // thick soft cotton towel over the LEFT shoulder, hanging down the chest and the back; a tube-ish folded strip with real thickness
  const xs = B.shoulderX, W = 0.055, T = 0.010, rows = 26, verts = [], uv = [], idx = [];
  const top = (topY(r, xs, 0.0, 0.012, 0.05) ?? 0.80) + 0.014;
  const LF = 0.28, LB = 0.22;
  const at = (s) => { const a = Math.abs(s), front = s >= 0, y = Math.max(0.43, top - a * (front ? LF : LB));
    const sz = surfaceZ(r, xs - 0.012 * a, y, 0.02, 0.012, front), zb = sz ?? (front ? 0.085 : -0.09), lift = 0.010 + 0.006 * a;
    return { x: xs - 0.014 * a + 0.004 * Math.sin(a * 9), y: y + 0.006 * (1 - a), z: front ? zb + lift : zb - lift }; };
  const cols = [-1, -0.33, 0.33, 1]; // 4 columns across the width, rounded cross-section
  for (let i = 0; i <= rows; i++) {
    const s = -1 + (2 * i) / rows, p = at(s), a = Math.abs(s), k = THREE.MathUtils.smoothstep(a, 0.10, 0.38);
    for (const side of [1, -1]) for (const c of cols) { // top face then bottom face
      const vx = p.x + c * W * (0.5 - 0.05 * a), slope = topY(r, vx, 0, 0.008, 0.05), vy = slope != null ? p.y + (slope + 0.012 - top) * (1 - k) : p.y;
      const bulge = (1 - c * c) * T * 0.5 + T * 0.5, dz = (s >= 0 ? 1 : -1) * side * bulge * (a < 0.12 ? 0 : 1), dy = a < 0.12 ? side * bulge : 0;
      verts.push(vx, vy + dy, p.z + dz + 0.003 * Math.sin(i * 1.3 + c)); uv.push((c + 1) / 2, i / rows);
    }
  }
  const per = cols.length * 2, face = (o) => { for (let i = 0; i < rows; i++) for (let c = 0; c < cols.length - 1; c++) { const a = i * per + o + c, b = a + 1, d = a + per, e = d + 1; idx.push(a, d, b, b, d, e); } };
  face(0); face(cols.length);
  for (let i = 0; i < rows; i++) for (const [a0, b0] of [[0, cols.length], [cols.length - 1, 2 * cols.length - 1]]) { const a = i * per + a0, b = i * per + b0, c = a + per, d = b + per; idx.push(a, c, b, b, c, d); } // edges close the strip
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
  return new THREE.Mesh(geo, cloth(spec.color || '#b4261f', checkTex(spec.color || '#b4261f'), { bumpScale: 0.6 }));
}

function waistCloth(r, base, spec) {
  const B = BASES[base], y = B.waistY, rx = B.waistRx, rz = B.waistRz, cz = -0.004, g = new THREE.Group();
  const tex = spec.check ? checkTex(spec.color) : weaveTex();
  for (let layer = 0; layer < 2; layer++) { // two turns, slightly different height and radius, like a wound cloth
    const geo = new THREE.CylinderGeometry(1, 1, 1, 40, 4, true), p = geo.attributes.position, V = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) { V.fromBufferAttribute(p, i); const ang = Math.atan2(V.x, V.z), w = 1 + 0.025 * Math.sin(ang * 5 + layer * 2) + (V.y > 0 ? 0.01 : 0) * layer; p.setXYZ(i, V.x * (rx + 0.006 * layer) * w, y + V.y * 0.052 + layer * 0.034 - 0.017 + V.x * 0.0, cz + V.z * (rz + 0.006 * layer) * w); }
    geo.computeVertexNormals(); const m = new THREE.Mesh(geo, cloth(spec.color, tex, { bumpScale: 1.0 })); g.add(m);
  }
  // knot at the front-left and two short tails
  const knot = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 8), cloth(spec.color, tex)); knot.scale.set(1.2, 0.9, 0.8); knot.position.set(0.045, y + 0.004, cz + rz + 0.016); g.add(knot);
  for (const [dx, rot] of [[0.04, -0.12], [0.062, 0.12]]) { const t = new THREE.Mesh(new THREE.PlaneGeometry(0.03, 0.10, 1, 3), cloth(spec.color, tex)); t.position.set(0.045 + (dx - 0.05), y - 0.055, cz + rz + 0.022); t.rotation.set(0.12, 0, rot); g.add(t); }
  return g;
}

// ---- public ---------------------------------------------------------------------------------------------------------------------------
function patchMaterial(mat, base, spec) {
  const B = BASES[base];
  const top = new THREE.Vector4(0, 0, 0, 0), bot = new THREE.Vector4(0, 0, 0, 0);
  const setC = (v, hex) => { if (!hex) { v.set(0, 0, 0, 0); return; } const c = lin(hex); v.set(c.r, c.g, c.b, 1); };
  setC(top, base === 'driver' ? spec.kurta : spec.shirt); setC(bot, base === 'driver' ? spec.pyjama : spec.trousers);
  const U = { uTop: { value: top }, uBot: { value: bot }, uHair: { value: new THREE.Vector2((spec.hair && spec.hair.grey) || 0, (spec.hair && spec.hair.dark) || 0) }, uRef: { value: B.ref }, uHem: { value: B.hem }, uBaseId: { value: base === 'driver' ? 0 : base === 'seat' ? 2 : 1 }, uSat: { value: base === 'driver' ? new THREE.Vector2(0.17, 0.30) : new THREE.Vector2(0.085, 0.16) }, uBody: { value: base === 'driver' ? new THREE.Vector2(0.832, 0.852) : base === 'seat' ? new THREE.Vector2(0.80, 0.82) : new THREE.Vector2(0.858, 0.878) } };
  const prev = mat.onBeforeCompile, prevKey = mat.customProgramCacheKey ? mat.customProgramCacheKey.bind(mat) : () => '';
  mat.onBeforeCompile = (sh, rd) => {
    if (prev) prev(sh, rd);
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + VERT_DECL).replace('#include <begin_vertex>', '#include <begin_vertex>\nvTint = aTint; vReg = aReg;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + FRAG_DECL).replace('#include <map_fragment>', '#include <map_fragment>\n' + FRAG_TINT);
  };
  mat.customProgramCacheKey = () => prevKey() + 'cvar15';
  mat.needsUpdate = true;
}

/** apply one variant spec to a freshly loaded base character. Returns the accessory meshes (for tests). */
export function applyVariant(root, base, spec = {}) {
  const r = measure(root, base); if (!r) return [];
  const mesh = r.parts.mesh, mats = [].concat(mesh.material);
  for (const m of mats) {
    if (!m || !m.isMeshStandardMaterial) continue;
    if (m.map) { const sh = sharedMaps[base]; if (!sh) sharedMaps[base] = m.map; else if (sh !== m.map) { const old = m.map; m.map = sh; try { old.dispose(); if (old.image && old.image.close) old.image.close(); } catch (e) { /* not uploaded yet: nothing to free */ } } }
    patchMaterial(m, base, spec);
  }
  const out = [];
  const add = (name, obj) => { if (!obj) return; const m = attach(root, r, name, obj, name); if (m) out.push(m); };
  if (spec.turban) add('Head', turban(r, base, spec.turban));
  if (spec.moustache) add('Head', moustache(r, base, spec.moustache));
  if (spec.gamchha) add('Spine2', gamchha(r, base, spec.gamchha));
  if (spec.waist) add('Hips', waistCloth(r, base, spec.waist));
  return out;
}
