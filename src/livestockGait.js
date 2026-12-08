/**
 * Livestock leg swing (8 Dec, BUG_BASH row 50). The cow / buffalo / goat scans are baked to ONE static geometry for instancing (src/realAnimals.js), so the legs
 * used to stay rigid while the body glided. Cheapest honest fix, no new assets and no new draw calls: classify the leg vertices ONCE at load time (computeLegs),
 * store (swing sign, pivot z, pivot y) per vertex, and swing them in the vertex shader about the hip / shoulder with a per-instance (phase, amplitude) attribute.
 * Diagonal-pair gait: front-left + back-right swing together, opposite to front-right + back-left. Amplitude GAIT_AMP rad at the foot; phase advances by
 * distance walked / (leg length * GAIT_AMP), so a hoof's backward speed at mid-stride equals the walking speed (feet do not skate). Idle: amplitude eases to 0.
 * Per-frame cost: a few multiplies per near, walking animal (callers only step animals within 60 m); the attribute upload only happens when one changed.
 * Pure maths (no three.js) is kept in computeLegs / stepGait / legAngle so tools/animal-motion-check.mjs runs the exact code.
 */
export const GAIT_AMP = 0.38; // 8 Dec row 62: about +-22 degrees at the hip, a cattle walk (was 0.5)

/** pos: Float32Array xyz of the baked, grounded, +Z-facing geometry. Returns { aLeg: Float32Array(3 per vertex) = (swing sign * weight, pivot z, pivot y), top, legLen, counts }. */
export function computeLegs(pos) {
  const n = pos.length / 3;
  let H = 0; for (let i = 0; i < n; i++) if (pos[i * 3 + 1] > H) H = pos[i * 3 + 1];
  // hoof axes: mean x/z of the four clusters in the lowest slice, split by x sign and by the mean z of that slice
  let sz = 0, sn = 0;
  for (let i = 0; i < n; i++) { const y = pos[i * 3 + 1]; if (y > 0.04 * H && y < 0.2 * H) { sz += pos[i * 3 + 2]; sn++; } }
  const zMid = sn ? sz / sn : 0;
  const q = [0, 1, 2, 3].map(() => ({ n: 0, x: 0, z: 0 })); // index: (x>0)*2 + (z>zMid)
  for (let i = 0; i < n; i++) { const y = pos[i * 3 + 1]; if (y > 0.04 * H && y < 0.2 * H) { const o = q[(pos[i * 3] > 0 ? 2 : 0) + (pos[i * 3 + 2] > zMid ? 1 : 0)]; o.n++; o.x += pos[i * 3]; o.z += pos[i * 3 + 2]; } }
  const axes = q.map((o) => ({ x: o.n ? o.x / o.n : 0, z: o.n ? o.z / o.n : 0 }));
  const top = 0.42 * H, aLeg = new Float32Array(n * 3), counts = [0, 0, 0, 0];
  const r0 = 0.06 * H, r1 = 0.14 * H;
  for (let i = 0; i < n; i++) {
    const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2];
    if (y >= top) continue;
    let best = 0, bd = 1e9;
    for (let k = 0; k < 4; k++) { const d = Math.hypot(x - axes[k].x, z - axes[k].z); if (d < bd) { bd = d; best = k; } }
    const m = bd <= r0 ? 1 : bd >= r1 ? 0 : 1 - (bd - r0) / (r1 - r0), s = m;
    const t = Math.min(1, (top - y) / (0.5 * top)), w = s * t * t * (3 - 2 * t);
    if (w <= 0.001) continue;
    const right = best >= 2, front = best % 2 === 1; // diagonal pairs: (left,front)+(right,back) = +1, the others = -1
    aLeg[i * 3] = (right === front ? -1 : 1) * w; aLeg[i * 3 + 1] = axes[best].z; aLeg[i * 3 + 2] = top;
    if (w > 0.5) counts[best]++;
  }
  return { aLeg, top, legLen: top, counts, axes };
}

/** 8 Dec (her row 62: legs moved, then the cattle "glided again"): the old swing was a plain sine, so for half of every stride each hoof slid FORWARD
 *  along the ground. Now a real walk cycle: STANCE (65 % of the cycle) the leg sweeps back at exactly the walking speed, so the hoof is planted;
 *  SWING (35 %) the hoof lifts (LIFT x leg length at mid-swing) and comes forward fast. The diagonal pairs are half a cycle apart, so at least two
 *  hooves are always on the ground. A positive angle puts the hoof behind the hip (+Z is the head). */
export const STANCE = 0.65, LIFT = 0.16;
const TAU = Math.PI * 2;
/** phase (0..1) of a leg with sign-weight sw (the minus pair runs half a cycle later) */
const legT = (sw, phase) => { const t = ((phase + (sw < 0 ? Math.PI : 0)) / TAU) % 1; return t < 0 ? t + 1 : t; };
const smooth = (u) => u * u * (3 - 2 * u);
/** swing angle (rad) of a vertex with sign-weight `sw` for gait state (phase, amp): exactly what the vertex shader computes. */
export function legAngle(sw, phase, amp) {
  if (!amp || !sw) return 0;
  const t = legT(sw, phase), f = t < STANCE ? -1 + (2 * t) / STANCE : 1 - 2 * smooth((t - STANCE) / (1 - STANCE));
  return amp * f * Math.abs(sw);
}
/** hoof lift as a fraction of leg length (0 = on the ground), as the shader does at the hoof */
export function legLift(sw, phase, amp) {
  if (!amp || !sw) return 0;
  const t = legT(sw, phase);
  return t < STANCE ? 0 : LIFT * (amp / GAIT_AMP) * Math.sin(Math.PI * (t - STANCE) / (1 - STANCE)) * Math.abs(sw);
}
/** phase gained per metre walked, so that a planted hoof moves back at exactly the body's speed: (STANCE * 2 pi) rad of phase sweep 2 * amp of angle */
const PHASE_PER_M = (legLen) => (STANCE * TAU) / (2 * GAIT_AMP * legLen);

/** Advance one animal's gait. g = { gp, ga } (phase, amplitude), dist = metres walked this frame, walking = wants to stride, scale = instance scale, legLen = model leg length.
 *  turn (optional) = radians turned this frame: a quadruped turning on the spot steps its feet round too (8 Dec, row 61),
 *  so the feet's arc (about one leg length from the body centre) counts as distance walked. */
export function stepGait(g, dist, walking, dt, scale, legLen, turn = 0) {
  const arc = Math.abs(turn) > 2e-4 ? Math.abs(turn) * legLen * scale * 1.6 : 0;
  if (arc > 0) { dist += arc; walking = true; }
  const target = walking && dist > 1e-5 ? GAIT_AMP : 0;
  g.ga += (target - g.ga) * Math.min(1, dt * 8);
  if (g.ga < 0.004 && target === 0) g.ga = 0;
  g.gp += dist * PHASE_PER_M(Math.max(0.05, legLen * scale));
  if (g.gp > 6283) g.gp -= 6283;
}

/** GLSL injected into the instanced cow / buffalo / goat / dog material (and its shadow depth material). aGait.x = phase, aGait.y = amplitude. */
export const GAIT_GLSL_HEAD = `attribute vec3 aLeg; attribute vec2 aGait;
float gaitT() { return fract((aGait.x + (aLeg.x < 0.0 ? 3.14159265 : 0.0)) / 6.28318531); }
vec3 gaitSwing(vec3 p, float rotOnly) {
  if (aGait.y == 0.0 || aLeg.x == 0.0) return p;
  float t = gaitT(), w = abs(aLeg.x), f, lift = 0.0;
  if (t < ${STANCE.toFixed(3)}) f = -1.0 + 2.0 * t / ${STANCE.toFixed(3)};
  else { float u = (t - ${STANCE.toFixed(3)}) / ${(1 - STANCE).toFixed(3)}; f = 1.0 - 2.0 * u * u * (3.0 - 2.0 * u); lift = sin(3.14159265 * u); }
  float a = aGait.y * f * w, c = cos(a), s = sin(a);
  vec3 d = rotOnly > 0.5 ? p : p - vec3(0.0, aLeg.z, aLeg.y);
  vec3 r = vec3(d.x, d.y * c - d.z * s, d.y * s + d.z * c);
  if (rotOnly > 0.5) return r;
  r += vec3(0.0, aLeg.z, aLeg.y);
  r.y += ${LIFT.toFixed(3)} * aLeg.z * (aGait.y / ${GAIT_AMP.toFixed(3)}) * lift * w * clamp(1.0 - p.y / aLeg.z, 0.0, 1.0);
  return r;
}
`;
export const GAIT_GLSL_POS = 'transformed = gaitSwing(transformed, 0.0);';
export const GAIT_GLSL_NRM = 'objectNormal = gaitSwing(objectNormal, 1.0);';

/** Patch a material (or depth material) with the leg swing. Returns the same material. */
export function patchGaitMaterial(mat) {
  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = (sh, r) => {
    if (prev) prev(sh, r);
    sh.vertexShader = GAIT_GLSL_HEAD + sh.vertexShader
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n' + GAIT_GLSL_POS)
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n' + GAIT_GLSL_NRM);
  };
  mat.customProgramCacheKey = () => 'livestockGait2';
  mat.needsUpdate = true;
  return mat;
}
