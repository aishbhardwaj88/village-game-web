/**
 * Ground feel for the player's tractor (7 Dec, art director: "I feel no difference when the terrain changes"). The cycle already had its
 * own (src/playerCycle.js, 4 Dec); this gives the tractor the same, sized for a heavy machine, and adds the phone buzz for both.
 *
 * Surface: src/cycleRoughness.js surfaceRoughness(x, z), the one existing lookup (drawn road's own roughness - tarmac smooth, kharanja /
 * dirt / rutted rough - else the ground zone: paved floors smooth, mud / field / grass rough). Read at the front and rear axle.
 *  - speed: top speed x (1 - 0.3 rough): full 6 m/s on tarmac, ~4.3 m/s in churned mud or a ploughed field (vehicles.js surfaceScale).
 *  - body: pitch / roll / small lift from a fixed height field of the WORLD position (sum of sines: the same patch always rocks the same
 *    way, never random per frame), scaled by roughness and speed, through a damped spring so it reads as weight, not wobble.
 *  - speed breakers (src/cyclistEvents.js sites): crossing one kicks the spring (front, then rear axle) and buzzes the phone.
 *  - camera: a fine shake scaled by roughness and speed, zero at a standstill (comfort-safe: under 1 cm and 0.2 deg).
 *  - vibrate: touch devices with navigator.vibrate only, short (12-30 ms), at most every 0.9 s on rough ground, never when muted.
 * All per-frame work is scalar maths on one state object: no allocations.
 */
import { surfaceRoughness } from './cycleRoughness.js';

// fixed height field (m, roughly -1..1 before scaling): three crossing sine ridges at 0.7 m, 1.6 m and 4 m wavelengths
const field = (x, z) => 0.5 * Math.sin(1.57 * x + 0.9 * z) + 0.3 * Math.sin(-2.4 * x + 3.1 * z + 1.3) + 0.2 * Math.sin(6.3 * x + 5.1 * z + 2.1);

export function createGroundFeel(o = {}) {
  const AMP = o.amp ?? 0.03, WB = o.wheelbase ?? 2.2, TRACK = o.track ?? 1.6, PITCH_MAX = o.pitchMax ?? 0.035, ROLL_MAX = o.rollMax ?? 0.03;
  const S = { rough: 0, speedScale: 1, pitch: 0, roll: 0, lift: 0, shakeY: 0, shakeX: 0, breaker: false,
    _pv: 0, _rv: 0, _lv: 0, _st: 0, _buzzAt: 0, _prev: null, _kickT: -1 };
  /** x, z: body centre; yaw: vehicles.js convention (forward = (-sin, -cos)); speed m/s signed; now: seconds. */
  S.update = (dt, x, z, yaw, speed, now) => {
    const fx = -Math.sin(yaw), fz = -Math.cos(yaw), rx = -fz, rz = fx, h = WB / 2, t = TRACK / 2;
    const r = Math.max(surfaceRoughness(x + fx * h, z + fz * h), surfaceRoughness(x - fx * h, z - fz * h));
    S.rough += (r - S.rough) * (1 - Math.exp(-4 * dt));
    S.speedScale = 1 - 0.3 * S.rough;
    const v = Math.abs(speed), sf = Math.min(1, v / 3), a = AMP * S.rough * sf;
    // height under each wheel pair from the fixed field
    const hf = field(x + fx * h, z + fz * h), hr = field(x - fx * h, z - fz * h), hl = field(x + rx * t, z + rz * t), hrt = field(x - rx * t, z - rz * t);
    const pT = Math.max(-PITCH_MAX, Math.min(PITCH_MAX, a * (hf - hr) / WB * 4)), rT = Math.max(-ROLL_MAX, Math.min(ROLL_MAX, a * (hl - hrt) / TRACK * 4));
    const lT = a * 0.5 * (hf + hr);
    // speed breakers: sign change of the along-road distance under the body = a crossing
    S.breaker = false;
    const sites = typeof window !== 'undefined' && window.__cyclistEvents && window.__cyclistEvents.sites;
    if (sites && sites.length) {
      if (!S._prev || S._prev.length !== sites.length) S._prev = new Float32Array(sites.length).fill(NaN); // once per site list, not per frame
      for (let i = 0; i < sites.length; i++) {
        const s = sites[i], qx = x - s.x, qz = z - s.z, along = qx * s.dx + qz * s.dz, lat = qx * s.nx + qz * s.nz;
        if (Math.abs(lat) < s.hw + 1 && Math.abs(along) < 4) {
          const p = S._prev[i];
          if (p === p && Math.sign(p) !== Math.sign(along) && Math.abs(along) < 1.5 && v > 0.5) { S.breaker = true; S._kickT = 0; }
          S._prev[i] = along;
        } else S._prev[i] = NaN;
      }
    }
    // damped springs (about 2.5 Hz, settles in ~2 bounces): heavy, not wobbly
    const w = 15, zeta = 0.45, k = w * w, c = 2 * zeta * w, step = Math.min(dt, 0.05);
    if (S._kickT >= 0) { // breaker: front axle up, then the rear a wheelbase later
      const tRear = v > 0.1 ? WB / v : 1;
      if (S._kickT === 0) { S._lv += 0.35 * Math.min(1, v / 4); S._pv -= 0.6 * Math.min(1, v / 4); }
      S._kickT += dt;
      if (S._kickT >= tRear) { S._lv += 0.3 * Math.min(1, v / 4); S._pv += 0.6 * Math.min(1, v / 4); S._kickT = -1; }
    }
    S._pv += (k * (pT - S.pitch) - c * S._pv) * step; S.pitch += S._pv * step;
    S._rv += (k * (rT - S.roll) - c * S._rv) * step; S.roll += S._rv * step;
    S._lv += (k * (lT - S.lift) - c * S._lv) * step; S.lift += S._lv * step;
    S.pitch = Math.max(-0.06, Math.min(0.06, S.pitch)); S.roll = Math.max(-0.05, Math.min(0.05, S.roll)); S.lift = Math.max(-0.04, Math.min(0.08, S.lift));
    // camera micro-shake: zero at rest, grows with roughness and speed
    S._st += dt * (18 + 14 * sf);
    const ca = S.rough * sf * (o.shake ?? 1);
    S.shakeY = ca * 0.008 * (Math.sin(S._st) + 0.6 * Math.sin(S._st * 1.73 + 1.1)) + S.lift * 0.3;
    S.shakeX = ca * 0.004 * Math.sin(S._st * 1.31 + 2.2);
    // phone buzz: rough ground at speed, or a breaker
    if (now - S._buzzAt > 0.9 && (S.breaker || (S.rough > 0.7 && v > 2.5))) { S._buzzAt = now; buzz(S.breaker ? 30 : 12); }
    return S;
  };
  S.reset = () => { S.pitch = S.roll = S.lift = S._pv = S._rv = S._lv = 0; S.shakeX = S.shakeY = 0; S._kickT = -1; };
  return S;
}

let touch = null;
/** navigator.vibrate on touch devices only, never when the game is muted (src/audio.js sets window.__dopaharMuted). */
export function buzz(ms) {
  if (typeof navigator === 'undefined' || typeof window === 'undefined' || !navigator.vibrate) return;
  if (touch === null) touch = (typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches) || 'ontouchstart' in window;
  if (!touch || window.__dopaharMuted) return;
  try { navigator.vibrate(ms); } catch (e) { /* some browsers throw without a user gesture: never break driving */ }
}
