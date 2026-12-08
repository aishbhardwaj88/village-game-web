/**
 * 8 Dec (BUG_BASH row 35, people ghost): shared pure helpers for scripted people who walk a line back and forth, so none of them ever
 * jumps or flips: they walk to the end, TURN ROUND IN PLACE at a limited angular speed, then walk back (ping-pong, never a reset to the start).
 * tools/person-jump-check.mjs imports these same functions, so the check runs the code the game runs.
 */
export const MAX_TURN = 4; // rad/s, the most any scripted person may rotate (the check's hard limit is 6)
/** shortest signed angle from a to b, in (-PI, PI] */
export function angDiff(a, b) { return Math.atan2(Math.sin(b - a), Math.cos(b - a)); }
/** rotate `cur` toward `want` by at most `rate` rad/s (default MAX_TURN) over dt; never an instantaneous flip */
export function turnToward(cur, want, dt, rate = MAX_TURN) { const d = angDiff(cur, want), m = rate * dt; return cur + Math.max(-m, Math.min(m, d)); }
/**
 * A line walked end to end and back. t = seconds since start, span = line length (m), speed (m/s), turnT = seconds spent turning round at each end.
 * Returns the shared state object { u (0..span along the line), dir (+1 / -1, the way he FACES: already the new way during the turn), walking }.
 * u is continuous in t for every t (no jump anywhere on the loop, including the wrap from the last turn to the first leg).
 */
const _pp = { u: 0, dir: 1, walking: true };
export function pingPong(t, span, speed, turnT = 0.9) {
  const leg = span / speed, cyc = 2 * (leg + turnT), k = ((t % cyc) + cyc) % cyc;
  if (k < leg) { _pp.u = k * speed; _pp.dir = 1; _pp.walking = true; }
  else if (k < leg + turnT) { _pp.u = span; _pp.dir = -1; _pp.walking = false; }
  else if (k < 2 * leg + turnT) { _pp.u = span - (k - leg - turnT) * speed; _pp.dir = -1; _pp.walking = true; }
  else { _pp.u = 0; _pp.dir = 1; _pp.walking = false; }
  return _pp;
}
