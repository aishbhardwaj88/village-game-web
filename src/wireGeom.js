/**
 * Overhead wire geometry, pure (no DOM, no materials) so tools/wire-height-check.mjs measures exactly what the game builds.
 * Q5 (5 Dec, art director): wires hang at body height in places and block tractors, cycles and bikes. Rules, never loosen:
 *  - every conductor stays >= MIN_ANY (5.5 m, tractor with rider 3 m, loaded trolley 3.5 m, plus margin) over roads, lanes and open ground;
 *  - service drops attach at DROP_Y (4.6 m, on a short mast) and never cross a drawn road below MIN_OVER_ROAD (5.5 m);
 *  - nothing enters the 0..4 m player band.
 */
import * as THREE from 'three';

export const POLE_H = 8.6, ARM_Y = 8.05, LOW_Y = 7.2; // LOW_Y was 6.7: the low LT wire sagged to 5.2 m on a 56 m span
export const SAG = 0.03, DROP_SAG = 0.015, DROP_Y = 4.6, DROP_MAST_Y = 3.1;
export const MIN_ANY = 5.5, MIN_OVER_ROAD = 5.5, MIN_DROP = 4.5, PLAYER_BAND = 4.0;
export const LAMP_TOP = 6.55, LAMP_MAX_SAG = 0.9, LAMP_SECOND_CORE_DY = -0.12; // src/props.js street-lamp runs: lowest point 6.55 - 0.12 - 0.9 = 5.53

const tmp = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1);
export function poleMatrix(p) {
  e.set(p.lean, p.yaw, p.lean * 0.6, 'YXZ'); q.setFromEuler(e);
  return new THREE.Matrix4().compose(new THREE.Vector3(p.x, 0, p.z), q, one);
}
export function anchorOf(p, ox, y, oz) { return new THREE.Vector3(ox, y, oz).applyMatrix4(p._m || (p._m = poleMatrix(p))); }

/** Points on a parabola-sagged line a..b (Vector3). sagFrac = sag as a fraction of the span. */
export function sagLine(a, b, n, sagFrac = SAG) {
  const out = [], sag = a.distanceTo(b) * sagFrac;
  for (let i = 0; i <= n; i++) { const u = i / n, p = a.clone().lerp(b, u); p.y -= sag * 4 * u * (1 - u); out.push(p); }
  return out;
}

/** Every overhead conductor of the pole network: { kind: 'arm'|'low'|'drop', pts: Vector3[], r } */
export function wirePolylines(poles, spans, drops) {
  const out = [];
  for (const [ai, bi] of spans) {
    const a = poles[ai], b = poles[bi], n = Math.max(6, Math.round(anchorOf(a, 0, 0, 0).distanceTo(anchorOf(b, 0, 0, 0)) / 5));
    for (const [ox, y, oz, kind] of [[-0.7, ARM_Y + 0.26, 0, 'arm'], [0, ARM_Y + 0.26, 0, 'arm'], [0.7, ARM_Y + 0.26, 0, 'arm'], [0.1, LOW_Y + 0.2, 0.38, 'low']]) {
      out.push({ kind, pts: sagLine(anchorOf(a, ox, y, oz), anchorOf(b, ox, y, oz), n), span: [ai, bi] });
    }
  }
  for (const d of drops) {
    out.push({ kind: 'drop', pts: sagLine(anchorOf(poles[d.pole], 0.1, LOW_Y + 0.2, 0.38), new THREE.Vector3(d.x, d.y, d.z), 6, DROP_SAG), drop: d });
  }
  return out;
}
