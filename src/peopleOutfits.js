/**
 * 5 Dec (art director: "far too many villagers wear a CREAM shirt and BLUE pants ... put some print on their t shirt so all the people look different").
 * OUTFITS FOR EVERY STATIC PERSON. Before this file the six baked bodies (src/staticPeople.js) carried one flat cream cloth colour and only a near-white tint made them differ,
 * so every bystander read as the same cream shirt; only keepers had an outfit (src/keeperOutfits.js, ten of them, three with a blue lower half).
 * Now each person gets a LOOK = { top, bot, sec, patT, patB, skin }: two cloth colours, one contrast colour, a print id per half and a skin shade. The look is drawn by the existing
 * outfit shader (staticPeople.js outfitPatch): colours per instance, prints are PROCEDURAL in the fragment shader (no texture, no atlas, 0 bytes, 0 extra draw calls).
 * Print ids: 0 plain, 1 fine check, 2 pinstripe, 3 small block print, 4 floral / paisley motif, 5 hem border (saree, dhoti, kurta hem), 6 bold lungi check, 7 contrast trim band.
 * Pure data and functions, node-safe (tools/people-outfit-check.mjs asserts the share caps on real spawn data). Every colour is sRGB hex, muted, never above #dcd6c6 (white-lint rule).
 * No real brands, no lettering, nothing after 2015, no intoxicant imagery.
 */
import { OUTFITS } from './keeperOutfits.js';

/** name -> sRGB hex. family: 'cream' (off-white and cream), 'blue' (any blue), '' */
export const COL = {
  offwhite: '#d8d2c0', cream: '#d4c8a2', maroon: '#7a2f34', mustard: '#c49a3a', teal: '#2f7a76', olive: '#6d7440', brick: '#a4503a', indigo: '#35457a', pink: '#c98a9a', green: '#5f8a4f',
  grey: '#8d8d88', brown: '#7a5a40', sky: '#8fa8c0', rust: '#b0623a', lilac: '#8a789a', khaki: '#b0a078', charcoal: '#55565a', black: '#2f2f33', navy: '#2d3d5a', denim: '#46608a',
  tan: '#b09a78', peach: '#d49a7a', magenta: '#a8456f', purple: '#6b3f7a', turquoise: '#3a8a86', saffron: '#c8822a', bottle: '#2f5f45', gold: '#cfa646', wine: '#5e2236',
};
export const FAMILY = { offwhite: 'cream', cream: 'cream', indigo: 'blue', sky: 'blue', navy: 'blue', denim: 'blue' };
/** family of an arbitrary sRGB hex (for the check tool, which also judges the walkers' own palettes): 'cream' = light and nearly grey-beige, 'blue' = a blue hue with some colour in it */
export function hexFamily(hex) {
  const n = parseInt(hex.slice(1), 16), r = (n >> 16) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1)); let h = 0;
  if (d) { h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h = (h * 60 + 360) % 360; }
  if (l > 0.68 && s < 0.5 && h >= 20 && h <= 70) return 'cream';
  if (d > 0.05 && h >= 195 && h <= 260 && s > 0.14) return 'blue';
  return '';
}

const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
function mulberry(a) { return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const shuffle = (arr, seed) => { const r = mulberry(seed), a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const gcd = (a, b) => (b ? gcd(b, a % b) : a);

// A look: [topName, botName, patT, patB, secName]. Pools are built per base from a cross product, filtered by what a person of that base plausibly wears, then shuffled once (fixed seed):
// consecutive seeds step through the pool with a stride coprime to its length, so near neighbours never share a look; each (top, bottom) colour pair occurs at most twice (two prints).
const SEC_FOR = { maroon: 'gold', mustard: 'maroon', teal: 'gold', olive: 'cream', brick: 'cream', indigo: 'cream', pink: 'maroon', green: 'gold', grey: 'black', brown: 'cream', sky: 'navy', rust: 'cream', lilac: 'purple', khaki: 'brown', charcoal: 'grey', black: 'grey', navy: 'cream', denim: 'cream', tan: 'brown', peach: 'maroon', magenta: 'gold', purple: 'gold', turquoise: 'gold', saffron: 'maroon', bottle: 'gold', gold: 'maroon', wine: 'gold', offwhite: 'maroon', cream: 'maroon' };
const cross = (tops, bots, pt, pb, okf) => { const o = []; for (const t of tops) for (const b of bots) { if (okf && !okf(t, b)) continue; o.push([t, b, pt[(o.length + t.length) % pt.length], pb[(o.length + b.length) % pb.length], SEC_FOR[t] || 'cream']); } return o; };
const notCreamBlue = (t, b) => !(FAMILY[t] === 'cream' && FAMILY[b] === 'blue') && t !== b;

const POOLS = {
  // men ~35: shirt-trousers, a few kurta-pyjama; checks, stripes, small prints
  m35: cross(['maroon', 'mustard', 'teal', 'olive', 'brick', 'indigo', 'green', 'grey', 'brown', 'sky', 'rust', 'lilac', 'khaki', 'offwhite', 'cream', 'charcoal', 'bottle', 'wine'],
    ['charcoal', 'brown', 'khaki', 'olive', 'grey', 'black', 'tan', 'navy', 'offwhite', 'denim', 'wine'], [0, 1, 2, 3, 0, 1, 7], [0, 0, 2, 0, 0], notCreamBlue),
  // men ~55 (elders, farmers, shop-sitters): kurta-pyjama, dhoti-kurta, lungi, mostly white, worn field clothes
  m55: [...cross(['offwhite', 'cream', 'grey', 'khaki', 'brown', 'olive', 'maroon', 'tan', 'charcoal', 'rust', 'bottle'], ['offwhite', 'cream', 'grey', 'khaki', 'charcoal', 'brown', 'tan'], [0, 0, 3, 7, 0, 1], [0, 5, 0, 2], notCreamBlue),
    ...cross(['offwhite', 'grey', 'khaki', 'brown', 'olive', 'tan', 'cream'], ['maroon', 'bottle', 'purple', 'wine', 'teal', 'mustard'], [0, 1, 0, 3], [6, 6, 1], notCreamBlue)], // lungi in a bold check
  // women ~35: saree with border or print (blouse in a contrast colour), salwar-kameez
  w35: [...cross(['maroon', 'mustard', 'teal', 'green', 'pink', 'lilac', 'peach', 'turquoise', 'saffron', 'cream', 'brick', 'rust'], ['maroon', 'magenta', 'teal', 'green', 'mustard', 'purple', 'bottle', 'pink', 'turquoise', 'saffron', 'brick', 'wine', 'olive'], [0, 0, 7, 3], [4, 5, 5, 4, 3], (t, b) => t !== b),
    ...cross(['pink', 'turquoise', 'lilac', 'mustard', 'peach', 'green', 'offwhite', 'brick'], ['offwhite', 'grey', 'maroon', 'bottle', 'charcoal', 'teal'], [4, 3, 0, 7, 4], [0, 0, 7], (t, b) => t !== b)],
  // women ~50: more muted sarees, plain borders, a few prints
  w50: cross(['maroon', 'olive', 'brown', 'grey', 'teal', 'purple', 'offwhite', 'cream', 'khaki', 'rust', 'wine', 'bottle'], ['maroon', 'olive', 'brown', 'grey', 'teal', 'purple', 'bottle', 'wine', 'rust', 'offwhite', 'mustard', 'khaki'], [0, 0, 7, 3], [5, 5, 3, 0, 4], (t, b) => t !== b),
  // girls ~8: frock (one colour, top and bottom the same) in a print or check, plain frocks, a few two-piece
  girl8: [...['pink', 'mustard', 'teal', 'green', 'lilac', 'brick', 'sky', 'peach', 'turquoise', 'magenta', 'saffron', 'rust', 'maroon', 'purple', 'olive'].flatMap((c) => [[c, c, 4, 4, SEC_FOR[c]], [c, c, 3, 3, SEC_FOR[c]], [c, c, 0, 7, SEC_FOR[c]], [c, c, 1, 1, SEC_FOR[c]]]),
    ...cross(['pink', 'mustard', 'teal', 'lilac', 'green'], ['offwhite', 'grey', 'brown', 'khaki'], [3, 4, 0], [0, 0, 2], (t, b) => t !== b)],
  // boys ~10: shirt and shorts; checks, stripes, plain
  boy10: cross(['maroon', 'mustard', 'teal', 'olive', 'brick', 'green', 'grey', 'brown', 'sky', 'rust', 'lilac', 'khaki', 'offwhite', 'bottle', 'saffron', 'wine'], ['charcoal', 'brown', 'khaki', 'olive', 'grey', 'black', 'tan', 'navy', 'wine'], [0, 1, 2, 1, 0, 3, 7], [0, 0, 0], notCreamBlue),
};
const LISTS = {}, STRIDE = {};
for (const [k, pool] of Object.entries(POOLS)) {
  // at most two looks per (top, bottom) colour pair
  const seen = {}, keep = []; for (const l of shuffle(pool, 71 + k.length * 13 + k.charCodeAt(1))) { const key = l[0] + '/' + l[1]; seen[key] = (seen[key] || 0) + 1; if (seen[key] <= 2) keep.push(l); }
  LISTS[k] = keep; let s = 17 + 2 * k.length; while (gcd(s, keep.length) !== 1) s++; STRIDE[k] = s;
}
export const POOL_SIZES = Object.fromEntries(Object.entries(LISTS).map(([k, v]) => [k, v.length]));

// School uniform: white shirt (girls: white blouse with a navy pinafore), navy or khaki shorts / skirt. Only for children standing at the school.
const UNIFORMS = { girl8: [['offwhite', 'navy', 0, 7, 'maroon'], ['offwhite', 'maroon', 0, 7, 'cream']], boy10: [['offwhite', 'navy', 0, 0, 'cream'], ['offwhite', 'khaki', 0, 0, 'cream']] };

// Trade variants. Variant 0 is the 2D sheet's own outfit (src/keeperOutfits.js, her reference); the others keep the trade readable (apron colour, vest, lungi) but change the cloth and print.
const TRADE_VARIANTS = {
  halwai: [['mustard', 'indigo', 0, 6, 'maroon'], ['mustard', 'offwhite', 0, 5, 'maroon'], ['offwhite', 'maroon', 0, 6, 'mustard'], ['brick', 'offwhite', 3, 5, 'cream'], ['mustard', 'bottle', 1, 6, 'cream']],
  kirana: [['maroon', 'offwhite', 0, 0, 'gold'], ['brown', 'cream', 7, 0, 'cream'], ['olive', 'offwhite', 1, 5, 'cream'], ['wine', 'khaki', 0, 0, 'gold'], ['offwhite', 'grey', 3, 0, 'maroon']],
  sabziwala: [['green', 'offwhite', 1, 5, 'cream'], ['rust', 'khaki', 1, 0, 'cream'], ['olive', 'brown', 2, 0, 'cream'], ['mustard', 'offwhite', 0, 5, 'maroon'], ['teal', 'grey', 1, 0, 'cream']],
  barber: [['purple', 'denim', 0, 0, 'cream'], ['teal', 'charcoal', 2, 0, 'cream'], ['maroon', 'khaki', 1, 0, 'cream'], ['sky', 'brown', 0, 0, 'navy'], ['grey', 'black', 7, 0, 'cream']],
  tailor: [['grey', 'offwhite', 0, 0, 'cream'], ['offwhite', 'khaki', 3, 0, 'maroon'], ['brown', 'cream', 0, 5, 'cream'], ['olive', 'offwhite', 1, 0, 'cream'], ['maroon', 'grey', 2, 0, 'cream']],
  milkman: [['offwhite', 'offwhite', 0, 5, 'maroon'], ['cream', 'cream', 3, 0, 'maroon'], ['khaki', 'offwhite', 0, 0, 'cream'], ['offwhite', 'brown', 7, 0, 'maroon'], ['grey', 'offwhite', 0, 5, 'cream']],
  kulfiwala: [['offwhite', 'cream', 0, 5, 'maroon'], ['saffron', 'offwhite', 0, 0, 'maroon'], ['lilac', 'grey', 1, 0, 'cream'], ['offwhite', 'bottle', 3, 6, 'cream']],
  dhobi: [['offwhite', 'denim', 0, 6, 'cream'], ['brown', 'maroon', 0, 6, 'cream'], ['grey', 'bottle', 2, 6, 'cream'], ['khaki', 'purple', 0, 6, 'cream'], ['olive', 'offwhite', 0, 5, 'cream']],
  cyber: [['maroon', 'denim', 0, 0, 'cream'], ['teal', 'charcoal', 2, 0, 'cream'], ['olive', 'black', 1, 0, 'cream'], ['mustard', 'grey', 0, 0, 'maroon'], ['sky', 'tan', 7, 0, 'navy'], ['brick', 'charcoal', 0, 0, 'cream']],
  parlour: [['turquoise', 'offwhite', 4, 0, 'gold'], ['pink', 'grey', 4, 0, 'maroon'], ['lilac', 'offwhite', 3, 7, 'purple'], ['mustard', 'maroon', 3, 0, 'maroon'], ['magenta', 'cream', 4, 5, 'gold']],
};

/** colour lookup that also accepts the keeper sheet's own hex */
const hex = (n) => COL[n] || n;
const mk = (l, sk) => ({ top: hex(l[0]), bot: hex(l[1]), patT: l[2], patB: l[3], sec: hex(l[4]), topName: l[0], botName: l[1], skin: sk });

/**
 * The look of one static person. seed = the spot's seed (consecutive within one scene), baseKey one of m35 m55 w35 w50 girl8 boy10, role 'keeper'|'vendor'|'customer'|'' ,
 * outfitId = keeperOutfits.js id or '', school = child standing at the school. skin: a multiplier on the body's own colour (linear), a spread of skin tones and hair darkness.
 */
export function lookFor(seed, baseKey, { outfitId = '', school = false } = {}) {
  const sk = 0.5 + 0.34 * hash(seed * 3.3 + 7.1);
  if (outfitId && TRADE_VARIANTS[outfitId]) {
    const V = TRADE_VARIANTS[outfitId], first = hash(seed * 1.7 + 3.0) < 0.3; // 30% wear the sheet's own colours, the rest a variant of the same trade
    const l = first ? [OUTFITS[outfitId].top, OUTFITS[outfitId].bot, V[0][2], V[0][3], V[0][4]] : V[Math.floor(hash(seed * 5.9 + 1.3) * V.length)];
    return { ...mk(l, sk), name: outfitId };
  }
  if (school && UNIFORMS[baseKey]) { const U = UNIFORMS[baseKey]; return mk(U[Math.floor(hash(seed * 2.1 + 5) * U.length)], sk); }
  const L = LISTS[baseKey] || LISTS.m35, i = (Math.imul(Math.floor(seed), STRIDE[baseKey] || 17) + Math.floor(hash((baseKey.charCodeAt(1) || 1) * 3.7) * L.length)) % L.length;
  return mk(L[(i + L.length) % L.length], sk);
}
export const lookKey = (l) => `${l.topName}/${l.botName}/${l.patT}/${l.patB}`;
export const comboKey = (l) => `${l.topName}/${l.botName}`;
