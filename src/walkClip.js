/**
 * 4 Dec: longer strides for every walk clip (art director: "walking movement is too short, strides look tiny").
 * The bystander walk clip is a proper alternating walk (left and right thighs in anti-phase, measured by tools/people-motion-check.mjs) but each step is only
 * ~0.30 m per foot, which looks like shuffling. amplifyWalk() scales the thigh and knee swing of a clip about each track's own mean pose, so the feet travel
 * further per cycle. The ground speed the clip assumes (stance foot speed at timeScale 1) rises with it: WALK_REF in the bystander files is that number, so feet stay
 * planted at timeScale = real speed / WALK_REF. Node-safe (three only). Idempotent per clip (marked), never touches idle / run / hips (no root motion).
 */
import * as THREE from 'three';
export const STRIDE_K = 1.3;
/** measured stance-foot speed (m/s) of the amplified walk clip at timeScale 1 (tools/people-motion-check.mjs): men 1.16-1.21, women 1.09-1.17, children 0.93-0.94 */
export const WALK_REF = { man: 1.17, woman: 1.13, kid: 0.94 };
const _a = new THREE.Quaternion(), _m = new THREE.Quaternion();
export function amplifyWalk(clip, k = STRIDE_K) {
  if (!clip || clip.userData?.strideK || !/walk/i.test(clip.name)) return clip;
  for (const tr of clip.tracks) {
    if (!/(UpLeg|Leg)\.quaternion$/.test(tr.name) || /Foot|Toe/.test(tr.name)) continue;
    const v = tr.values, n = v.length / 4; if (n < 2) continue;
    _m.fromArray(v, 0); let sx = 0, sy = 0, sz = 0, sw = 0;
    for (let i = 0; i < n; i++) { _a.fromArray(v, i * 4); if (_a.dot(_m) < 0) { _a.x = -_a.x; _a.y = -_a.y; _a.z = -_a.z; _a.w = -_a.w; } sx += _a.x; sy += _a.y; sz += _a.z; sw += _a.w; }
    _m.set(sx, sy, sz, sw).normalize();
    for (let i = 0; i < n; i++) { _a.fromArray(v, i * 4); if (_a.dot(_m) < 0) { _a.x = -_a.x; _a.y = -_a.y; _a.z = -_a.z; _a.w = -_a.w; } const q = _m.clone().slerp(_a, k); q.toArray(v, i * 4); }
  }
  clip.userData = { ...(clip.userData || {}), strideK: k };
  return clip;
}
