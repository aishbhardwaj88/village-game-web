/**
 * 7 Dec (Q8, art director: "shopkeepers standing in their shops should have small natural motion"): a work loop for every STANDING shopkeeper and vendor of src/staticPeople.js.
 * The static people are instanced baked figures, so the motion is a per-instance vertex-shader loop (no extra draw calls, no CPU per frame): attribute aWork = (type, phase, rate, body height).
 * Types: 1 counting money (both forearms in front, small quick shuffle), 2 arranging goods (right arm reaches out and back, a slight lean over the counter), 3 fanning (right forearm
 * waves at chest height), 4 wiping the counter (right arm forward, sweeping side to side), 5 handing an item over (both arms extend and return), 6 looking around (head turns
 * slowly left and right), 7 shifting weight (hips and shoulders sway). The type comes from the trade; the PHASE is random per person (0 .. 2 pi) and the rate varies 0.8 .. 1.25, so no
 * two keepers sync. Only within 30 m of the camera (fades out between 24 and 30 m), so far figures cost the vertex shader one branch. Seated people and everyone who is not a keeper / vendor keep
 * their plain idle (breathing, weight shift) from idlePatch. Node-safe (pure data + a shader patch function).
 */
const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
export const WORK_NAMES = ['none', 'counting money', 'arranging goods', 'fanning', 'wiping the counter', 'handing over an item', 'looking around', 'shifting weight'];
const BY_TRADE = [
  [/sweet|halwai|dhaba|tea|chai|chaat|bhel|panipuri|jalebi/, [2, 3, 4, 7]],
  [/kirana|general|grocer|store|ration|provision/, [1, 2, 5, 4]],
  [/cloth|tailor|darzi|saree|textile|bangle/, [2, 5, 6, 7]],
  [/medical|chemist|pharm|office|post|bank|stationery/, [1, 6, 5, 2]],
  [/barber|nai|salon|parlour/, [6, 7, 2]],
  [/vegetable|sabzi|fruit|flower/, [2, 5, 4, 7]],
];
const ANY = [1, 2, 5, 4, 6, 7, 3];
/** the work loop of a spot (called by addPeople): { type, phase, rate } or null for anyone who is not a standing keeper / vendor */
export function workFor(s, p, seed) {
  if ((p.role !== 'keeper' && p.role !== 'vendor') || p.seated) return null;
  const trade = String(p.trade || ''), row = BY_TRADE.find(([re]) => re.test(trade)), list = row ? row[1] : ANY;
  const type = list[Math.floor(hash(seed * 1.7 + 11) * list.length) % list.length];
  return { type, phase: hash(seed * 4.3 + 5) * Math.PI * 2, rate: 0.8 + 0.45 * hash(seed * 9.1 + 2) };
}
/** vertex-shader patch for the instanced figure material (chains onto the existing onBeforeCompile; call after idlePatch) */
export function workPatch(mat) {
  const prev = mat.onBeforeCompile, key = mat.customProgramCacheKey ? mat.customProgramCacheKey() : '';
  mat.onBeforeCompile = (sh, rd) => {
    if (prev) prev(sh, rd);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aWork;').replace('#include <begin_vertex>', `#include <begin_vertex>
#ifdef USE_INSTANCING
 if (aWork.x > 0.5) {
   float wd = distance(instanceMatrix[3].xz, cameraPosition.xz), wn = 1.0 - smoothstep(24.0, 30.0, wd);
   if (wn > 0.001) {
     float H = max(aWork.w, 1.2), fy = transformed.y / H, t = uIdleT * aWork.z + aWork.y, ty = aWork.x;
     float ax = abs(transformed.x), sd = transformed.x < 0.0 ? -1.0 : 1.0; // sd: +1 = model-left (x > 0), the figure's left arm; right arm is x < 0
     float arm = smoothstep(0.15, 0.22, ax) * smoothstep(0.34, 0.50, fy) * (1.0 - smoothstep(0.76, 0.84, fy));
     float rArm = sd < 0.0 ? arm : 0.0, lArm = sd > 0.0 ? arm : 0.0;
     float thR = 0.0, thL = 0.0, sweep = 0.0, lean = 0.0, look = 0.0, sway = 0.0, inward = 0.0;
     if (ty < 1.5) { thR = 0.95 + 0.10 * sin(t * 5.3); thL = 0.95 + 0.10 * sin(t * 5.3 + 1.9); inward = 0.07; }
     else if (ty < 2.5) { float k = 0.5 + 0.5 * sin(t * 1.1); thR = 0.5 + 0.7 * k; thL = 0.25 + 0.2 * sin(t * 0.7 + 1.0); lean = 0.16 * k; }
     else if (ty < 3.5) { thR = 1.25 + 0.16 * sin(t * 7.0); sweep = 0.05 * sin(t * 7.0); thL = 0.1; }
     else if (ty < 4.5) { thR = 1.15; sweep = 0.20 * sin(t * 2.3); thL = 0.1; lean = 0.06; }
     else if (ty < 5.5) { float k = pow(0.5 + 0.5 * sin(t * 0.9), 3.0); thR = 0.2 + 0.9 * k; thL = 0.15 + 0.6 * k; }
     else if (ty < 6.5) { look = 0.7 * sin(t * 0.37) * (0.6 + 0.4 * sin(t * 0.13 + 1.0)); thR = 0.1; thL = 0.1; }
     else { sway = 0.035 * sin(t * 0.8); lean = 0.03 * sin(t * 0.55 + 0.7); thR = 0.08 * sin(t * 0.6); thL = 0.08 * sin(t * 0.6 + 2.0); }
     thR *= wn; thL *= wn; sweep *= wn; lean *= wn; look *= wn; sway *= wn; inward *= wn;
     float py = 0.78 * H, pz = 0.0, th = rArm * thR + lArm * thL;           // arms swing forward (+z) about the shoulder line
     float dy = transformed.y - py, dz = transformed.z - pz;
     float ay = py + dy * cos(th) + dz * sin(th), az = pz + dz * cos(th) - dy * sin(th);
     transformed.y = mix(transformed.y, ay, step(0.001, arm)); transformed.z = mix(transformed.z, az, step(0.001, arm));
     transformed.x += (rArm - lArm) * -inward + rArm * sweep;               // forearms toward each other (counting), wiping / fanning sideways
     float up = smoothstep(0.45, 0.85, fy);                                  // everything above the hips leans / sways, more the higher it is
     float lc = lean * up, ls = sin(lc), cs = cos(lc), hy = 0.52 * H;
     float ly = transformed.y - hy, lz = transformed.z;
     transformed.y = mix(transformed.y, hy + ly * cs + lz * ls, step(0.001, abs(lean))); transformed.z = mix(transformed.z, lz * cs - ly * ls, step(0.001, abs(lean)));
     transformed.x += sway * up;
     float hd = smoothstep(0.84, 0.90, fy) * look, hc = cos(hd), hs = sin(hd);   // head turns about the neck
     float hx = transformed.x, hzz = transformed.z; transformed.x = mix(hx, hx * hc + hzz * hs, step(0.0001, abs(look))); transformed.z = mix(hzz, hzz * hc - hx * hs, step(0.0001, abs(look)));
   }
 }
#endif`);
  };
  mat.customProgramCacheKey = () => `${key}|work1`;
  return mat;
}
