/**
 * 7 Dec (art director, bug bash row 19): NO TWO PEOPLE MAY WEAR THE SAME CLOTHES. Differences come from colour, texture or print of the clothing, never from a new model.
 * One global, deterministic registry for every person the game spawns (static shop / crowd people, the men / women / kids walkers, parked-vehicle owners, drivers and riders):
 *   signature = garment type + top colour bucket + bottom colour bucket + print id per half  (bucket = 20 degree hue x 4 lightness bands, or 6 grey bands for neutrals)
 *   claimOutfit(id, garment, want): memoised per person id. If the wanted signature is free it is kept; otherwise it steps, in this order, through
 *   (1) other print ids of the SAME shared procedural shader (no texture, no atlas, 0 bytes, 0 extra draw calls), (2) a hue / lightness shade ladder on one half then both
 *   (muted, saturation capped, never above the white-lint ceiling #dcd6c6), until a free signature appears. A crowd person also stays clearly away from every HERO (reserved below).
 * Exception, and the only one: SCHOOL CHILDREN in the shared school uniform (claim with { uniform: true }). Everyone else is unique.
 * Heroes keep their own clothing untouched: they are only RESERVED here. Colours below are measured from the GLB textures (tmp/herocolors.mjs, torso / thigh band average), so approximate.
 * Pure data and functions, node-safe. Order matters only in that first claim wins; tools/outfit-unique-check.mjs re-derives every signature from the final colours and fails on any collision.
 */
import { OUTFITS } from './keeperOutfits.js';

const h2rgb = (hex) => { const n = parseInt(hex.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
const rgb2hex = (c) => '#' + c.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
function toHsl(hex) {
  const [R, G, B] = h2rgb(hex).map((v) => v / 255), mx = Math.max(R, G, B), mn = Math.min(R, G, B), l = (mx + mn) / 2, d = mx - mn;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1)); let h = 0;
  if (d) { h = mx === R ? ((G - B) / d) % 6 : mx === G ? (B - R) / d + 2 : (R - G) / d + 4; h = (h * 60 + 360) % 360; }
  return [h, s, l];
}
function fromHsl(h, s, l) {
  h = ((h % 360) + 360) % 360; const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = l - c / 2;
  const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  // white-lint ceiling: cloth is never above #dcd6c6
  return rgb2hex([Math.min(220, (r + m) * 255), Math.min(214, (g + m) * 255), Math.min(198, (b + m) * 255)]);
}
/** colour bucket of an sRGB hex: neutrals by lightness only, others by 20 degree hue x 4 lightness bands */
export function bucketOf(hex) {
  const [h, s, l] = toHsl(hex);
  if (s < 0.12) return 'n' + Math.min(5, Math.floor(l * 6));
  return 'h' + Math.floor(h / 20) + 'l' + (l < 0.3 ? 0 : l < 0.45 ? 1 : l < 0.6 ? 2 : 3);
}
export const sigOf = (garment, top, bot, patT, patB) => `${garment}|${bucketOf(top)}|${bucketOf(bot)}|${patT | 0}|${patB | 0}`;
const dist = (a, b) => { const p = h2rgb(a), q = h2rgb(b); return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); };

/** shade ladder: [hue shift degrees, lightness shift]; index 0 = no change. Small steps first, a muted result always (saturation capped at 0.55) */
const LADDER = [[0, 0], [0, 0.09], [0, -0.09], [18, 0], [-18, 0], [18, 0.09], [-18, -0.09], [-18, 0.09], [18, -0.09], [36, 0], [-36, 0], [0, 0.17], [0, -0.17], [36, 0.09], [-36, -0.09], [54, 0], [-54, 0], [72, 0], [-72, 0], [90, 0.05], [-90, -0.05], [120, 0], [-120, 0], [150, 0], [180, 0]];
function shade(hex, k) {
  if (k === 0) return hex;
  const [dh, dl] = LADDER[k], [h, s, l] = toHsl(hex);
  return fromHsl(s < 0.12 ? h : h + dh, Math.min(0.55, s), Math.max(0.12, Math.min(0.78, l + dl)));
}

// ---- heroes (reserved, never changed) ------------------------------------------------------------------------------------------------------
/** named hero characters: garment base key + torso / lower colour (measured, approximate). Crowd people stay clearly away from these. */
export const HEROES = {
  hero_man: { g: 'm35', top: '#b6b0b3', bot: '#b98b73' }, hero_woman: { g: 'w35', top: '#9e9798', bot: '#b49c97' }, brother: { g: 'm35', top: '#767f98', bot: '#75555b' },
  dada: { g: 'm55', top: '#d7bd9d', bot: '#a28375' }, dadi: { g: 'w50', top: '#ab7f70', bot: '#ae836b' }, maa: { g: 'w35', top: '#af5b22', bot: '#cb8038' },
  pitaji: { g: 'm55', top: '#8b564a', bot: '#ad8c79' }, sister: { g: 'girl8', top: '#713643', bot: '#957775' }, teacher: { g: 'm35', top: '#868a7e', bot: '#5f5e4c' },
  postman: { g: 'm35', top: '#957255', bot: '#855c48' }, sarpanch: { g: 'm55', top: '#ad8b7b', bot: '#cbc6c2' }, pehelwan: { g: 'm35', top: '#bbaa9a', bot: '#835b4e' },
  chowkidar: { g: 'm55', top: '#8a6f52', bot: '#977767' }, thief: { g: 'm35', top: '#7e7167', bot: '#865f51' }, bystander: { g: 'm35', top: '#b19981', bot: '#896759' },
  tvaunty: { g: 'w50', top: '#d98a2f', bot: '#bd714d' }, tvdaughter: { g: 'girl8', top: '#928b94', bot: '#a67a73' }, tvuncle_sm: { g: 'm55', top: '#b27b4c', bot: '#a78371' },
  auto_driver: { g: 'm35', top: '#926f56', bot: '#8e6c54' }, tractor_driver: { g: 'm35', top: '#826753', bot: '#846b57' }, // 8 Dec (row 28): native-coloured seated drivers (one alive at a time, src/vehicleDrivers.js)
};
const KEEPER_G = { halwai: 'm55', kirana: 'm55', sabziwala: 'm35', barber: 'm35', tailor: 'm55', milkman: 'm35', kulfiwala: 'm35', dhobi: 'm35', cyber: 'm35', parlour: 'w35' };
const heroList = [];
for (const [n, h] of Object.entries(HEROES)) heroList.push({ n, ...h });
for (const [n, o] of Object.entries(OUTFITS)) heroList.push({ n: 'sheet_' + n, g: KEEPER_G[n] || 'm35', top: o.top, bot: o.bot, sheet: true });
export const heroes = () => heroList;

const taken = new Map(); // signature -> owner id
const byGarment = new Map(); // garment -> Map(id -> { top, bot, patT, patB }) of every claimed non-uniform outfit (the colour DISTANCE rule reads this)
/** 8 Dec (row 28): two people with the same garment and prints must differ clearly at a glance: top OR bottom at least FAR apart (RGB distance, sRGB hex). Bucket-only uniqueness let near-identical shades through. */
export const FAR = 44;
export const stats = { noFar: 0 }; // claims that could not keep the FAR distance (pool exhausted for that garment)
const clash = (garment, t, b, pt, pb) => { const m = byGarment.get(garment); if (!m) return ''; for (const [id, o] of m) if (o.patT === pt && o.patB === pb && dist(t, o.top) < FAR && dist(b, o.bot) < FAR) return id; return ''; };
const note = (garment, id, o) => { if (!byGarment.has(garment)) byGarment.set(garment, new Map()); byGarment.get(garment).set(id, o); };
const memo = new Map();  // person id -> claimed outfit
const heroSig = new Map();
for (const h of heroList) heroSig.set(sigOf(h.g, h.top, h.bot, 0, 0), h.n); // plain-print signature of a hero (any print on the same colours is still the hero's colours: see nearHero)
const nearHero = (garment, top, bot) => { for (const h of heroList) if (!h.sheet && h.g === garment && dist(top, h.top) < 42 && dist(bot, h.bot) < 42) return h.n; return ''; };
const isHeroSig = (garment, top, bot) => { for (const h of heroList) if (h.g === garment && bucketOf(top) === bucketOf(h.top) && bucketOf(bot) === bucketOf(h.bot)) return h.n; return ''; };

/** reserve an outfit that must stay exactly as is (a hero, a native-coloured driver). Returns the signature. */
export function reserve(id, garment, top, bot, patT = 0, patB = 0) {
  const sig = sigOf(garment, top, bot, patT, patB); taken.set(sig, id); memo.set(id, { top, bot, patT, patB, sig, garment }); note(garment, id, { top, bot, patT, patB }); return sig;
}

/**
 * Claim a unique outfit for person `id`. want = { top, bot, patT, patB, pats: [allowed print ids top], patsB: [allowed print ids bottom], uniform?: true, keeper?: true }.
 * Returns { top, bot, patT, patB, sig, garment }. Memoised: the same id always gets the same outfit. uniform = shared school uniform, never unique, never registered.
 */
export function claimOutfit(id, garment, want) {
  const old = memo.get(id); if (old) return old;
  const pats = want.pats || [0], patsB = want.patsB || [0];
  if (want.uniform) { const r = { top: want.top, bot: want.bot, patT: want.patT | 0, patB: want.patB | 0, sig: 'uniform', garment, uniform: true }; memo.set(id, r); return r; }
  const free = (t, b, pt, pb, far) => { const s = sigOf(garment, t, b, pt, pb); if (taken.has(s)) return false; if (far && clash(garment, t, b, pt, pb)) return false; if (want.keeper) return !isHeroSig(garment, t, b);
    return !nearHero(garment, t, b) && !isHeroSig(garment, t, b); };
  let pick = null;
  const t0 = want.top, b0 = want.bot, p0 = want.patT | 0, q0 = want.patB | 0;
  // (1) wanted colours, any allowed print; (2) shade ladder on top, bottom, then both (print kept first, then any print)
  const order = [];
  for (let n = 0; n < LADDER.length * 2 && order.length < 2000; n++) for (let a = 0; a <= n; a++) { const b = n - a; if (a < LADDER.length && b < LADDER.length) order.push([a, b]); }
  // pass 1 keeps the colour DISTANCE rule (FAR); pass 2 (only if a garment's pool is exhausted) falls back to bucket uniqueness alone
  for (const far of [true, false]) {
    outer: for (const [a, b] of order) {
      const t = shade(t0, a), bt = shade(b0, b);
      const ptList = [p0, ...pats.filter((p) => p !== p0)], pbList = [q0, ...patsB.filter((p) => p !== q0)];
      for (const pt of ptList) for (const pb of pbList) if (free(t, bt, pt, pb, far)) { pick = { top: t, bot: bt, patT: pt, patB: pb }; break outer; }
    }
    if (pick) { if (!far) stats.noFar++; break; }
  }
  if (!pick) pick = { top: t0, bot: b0, patT: p0, patB: q0 }; // cannot happen with these pool sizes; the check tool fails loudly if it ever does
  pick.sig = sigOf(garment, pick.top, pick.bot, pick.patT, pick.patB); pick.garment = garment;
  taken.set(pick.sig, id); memo.set(id, pick); note(garment, id, pick); return pick;
}
/** 8 Dec (row 28): a person who is only alive for a while (roaming rider, event spawn) frees the signature on despawn so a respawn can reuse it; ids must be unique per live person */
export function releaseOutfit(id) { const o = memo.get(id); if (!o || o.uniform) { memo.delete(id); return; } if (taken.get(o.sig) === id) taken.delete(o.sig); const m = byGarment.get(o.garment); if (m) m.delete(id); memo.delete(id); }
export const distinctHex = dist;
export const isClaimed = (id) => memo.has(id);
export const claimedCount = () => taken.size;
export const claimed = () => [...memo.entries()];
export function resetOutfits() { taken.clear(); memo.clear(); byGarment.clear(); } // for node tools only
export { heroSig };
