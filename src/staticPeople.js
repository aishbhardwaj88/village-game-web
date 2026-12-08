/**
 * 3 Dec: STATIC PEOPLE (art director: "capsule people are still visible, shops and stalls are empty"). One shared system for every person who stands, sits
 * or works in one place: shopkeepers, stall and cart vendors, customers, and the old capsule crowds of bazaarLife / lifeScenes / gullyLife / mainRoadFrontage /
 * vendors / vendors2. Nothing here walks (walkers are src/crowd.js and the bystander files).
 *
 * How: the six bystander bases (bys_m35, bys_m55, bys_w35, bys_w50, bys_girl8, bys_boy10) exist as ~2k-triangle skinned copies
 * (public/assets/models/people_*_lo.glb, tools/make-people-lo.mjs). At load each is posed on its own idle clip (two poses: start and mid-clip) and the skin is
 * baked into a plain static geometry (the same method as src/vehicleDrivers.js), scaled to the base's real height, feet on y 0, facing +z.
 * 6 bases x 2 poses = 12 InstancedMeshes (12 draw calls at most, none when nobody is near). Only the MAX_VIS nearest spots inside RANGE metres are drawn
 * (64 x ~2.7k = ~170k triangles at the very worst, keepers first), re-ranked each time the camera moves 4 m. Per-instance tint comes from muted village colours, every channel at most 0.86 so a
 * white shirt can never render lighter than #dcd6c6 (her "no white cloth" rule); scale 0.95 to 1.05; no shadows cast.
 * People standing at a shop come from src/kit/shopsPlace.js via planShopPeople() below; old capsule lists via addPeople().
 * createNPC (src/npc.js) hangs a figure Mesh from figureMesh() instead of a capsule.
 * Node-safe: nothing touches the DOM or WebGL until startLoading() runs in a browser.
 */
import * as THREE from 'three';
import { groundAt as surfaceAt, settlingReleased, lazyDue } from './standOn.js';
import { capClothAlbedo } from './characterLight.js'; // 3 Dec: shader-level #dcd6c6 cap on every static person (texture x vertex colour x tint can never read white)
import { workFor, workPatch } from './keeperWork.js'; // 7 Dec (Q8): shopkeeper work loops
import { amplifyWalk } from './walkClip.js'; // 4 Dec: longer strides (thigh and knee swing x1.3) for the baked walk poses
import { nearRailway } from './kidSafety.js'; // 4 Dec: no kids near the railway
import { OUTFITS, OUTFIT_IDS, outfitFor, outfitIdOf } from './keeperOutfits.js';
import { claimOutfit } from './outfitUnique.js'; // 7 Dec (row 19)
import { lookFor, lookKey, COL } from './peopleOutfits.js'; // 5 Dec: a look (two cloth colours, contrast colour, print per half, skin shade) for EVERY static person
import { ANCHORS } from './anchors.js'; // 3 Dec: keeper outfits from the 2D villager sheets (two cloth colours per trade, shader recolour, no extra draw calls)

export const BASES = [
  { key: 'm35', h: 1.72 }, { key: 'm55', h: 1.66 }, { key: 'w35', h: 1.56 }, { key: 'w50', h: 1.50 }, { key: 'girl8', h: 1.27 }, { key: 'boy10', h: 1.37 },
];
/** normalised height (0 feet .. 1 crown) where the top cloth meets the bottom cloth: shirt hem, kurta hem, blouse / saree, frock hem */
export const SPLIT = { m35: 0.47, m55: 0.34, w35: 0.58, w50: 0.58, girl8: 0.30, boy10: 0.39 };
const BASE_IX = Object.fromEntries(BASES.map((b, i) => [b.key, i]));
const TOUCH = typeof navigator !== 'undefined' && /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent || '');
// 3 Dec: the dense bazaar has up to ~130 people inside 60 m and 62 keepers inside 40 m, so a flat 30 left shops empty. Keepers and vendors within KEEP_RANGE are drawn first
// (nearest first, up to MAX_VIS); the rest (customers, crowds) fill nearest-first only up to FILL_VIS in total. Desktop 64 / 40, touch 40 / 30 (about 2.7k triangles each).
export const RANGE = 60, KEEP_RANGE = 40, MAX_VIS = TOUCH ? 40 : 64, FILL_VIS = TOUCH ? 30 : 40, POSES = 3; // pose 0 / 1 = standing idle (clip start / middle), pose 2 = seated (thighs level, buttocks at y 0, feet hang to y -0.45)
export const WALK_N = 8, WALK_CYCLE = 1.19; // baked walk poses per cycle; the clip's own cycle length in seconds at timeScale 1 (2.38 s clip = two cycles)
export const SEAT_Y = 0.45; // default seat height (stool, chair, charpai) for a seated spot
const START_AFTER_FRAMES = 90;
// muted village tints (sRGB hex), max channel 0.86 = #dcd6c6 at the lightest: no bright white
export const TINTS = ['#dcd6c6', '#d2c8b2', '#c8c0b0', '#c4ccc0', '#d6c4b4', '#bfc4cc', '#cdbfa8', '#b8b0a0', '#c9b9b0', '#a8b4a4', '#d0c2a0', '#b4bcb0'];
export const TINT_MAX = 0xdc / 255;

const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

/** base index from a hint: 'm' man, 'e' elder man, 'w' woman, 'b' boy, 'g' girl, 'c' child, or an exact base key */
export function pickBase(hint, seed) {
  const r = hash(seed * 1.37 + 5);
  if (hint in BASE_IX) return BASE_IX[hint];
  switch (hint) {
    case 'e': return BASE_IX.m55;
    case 'w': return r < 0.6 ? BASE_IX.w35 : BASE_IX.w50;
    case 'b': return BASE_IX.boy10;
    case 'g': return BASE_IX.girl8;
    case 'c': return r < 0.5 ? BASE_IX.boy10 : BASE_IX.girl8;
    default: return r < 0.6 ? BASE_IX.m35 : BASE_IX.m55;
  }
}
/** a mixed base hint for an anonymous crowd member (index i, height scale sy): children for small ones */
export function crowdHint(i, sy = 1) {
  if (sy < 0.8) return 'c';
  const r = hash(i * 3.11 + 1.7);
  return r < 0.42 ? 'm' : r < 0.58 ? 'e' : r < 0.86 ? 'w' : 'c';
}

// ------------------------------------------------------------------ spot store
const spots = []; // { x, y, z, ry, s, base, pose, tint, settle, tag }
const tags = new Map();
let dirty = true;
/**
 * Register people. Each: { x, z, y?, ry?, hint?, kind?, seed?, sy?, settle?, seated?, seatY? } (seated: the seat surface is at y + seatY, default SEAT_Y 0.45). hint is a pickBase hint; kind an exact base key.
 * Returns the stored spots. y defaults to 0; settle: true lifts the figure onto the surface under its feet when it first comes near.
 */
export function addPeople(tag, list) {
  const out = [];
  list.forEach((p, i) => {
    const seed = p.seed ?? (spots.length + i + 1);
    const sc = p.seated ? 1 : p.sy ? Math.min(1.05, Math.max(0.95, 0.95 + 0.1 * (p.sy - 0.9) / 0.3)) : 0.95 + 0.1 * hash(seed * 7.7);
    const of = (p.role === 'keeper' || p.role === 'vendor') && p.trade ? outfitIdOf(p.trade) : '';
    const s = { x: p.x, y: (p.y || 0) + (p.seated ? (p.seatY ?? SEAT_Y) : 0), z: p.z, ry: p.ry || 0, s: sc, base: pickBase(p.kind || p.hint || (of ? OUTFITS[of].hint : 'm'), seed), outfit: of ? OUTFIT_IDS.indexOf(of) : -1, oj: (0.92 + 0.16 * hash(seed * 3.9 + 8)) * (of ? 1 : 0.88), pose: p.seated ? 2 : (p.pose ?? (hash(seed * 2.9) < 0.5 ? 0 : 1)),
      tint: Math.floor(hash(seed * 5.3 + 2) * TINTS.length), settle: !!p.settle && !p.seated, tag, role: p.role || '', seat: p.seat || null };
    if ((s.base === BASE_IX.girl8 || s.base === BASE_IX.boy10) && nearRailway(s.x, s.z)) { s.base = hash(seed * 2.9 + 4) < 0.5 ? BASE_IX.w35 : BASE_IX.m35; s.s = 1; s.kidBlocked = true; } // 4 Dec: no children near the railway (src/kidSafety.js): the spot keeps an adult instead
    // 5 Dec: every person gets a look (colours + prints). Children within 45 m of the school wear the school uniform. A look equal to one of the last 4 people of the same scene is skipped to the next seed
    const sch = ANCHORS.school, school = !!sch && (BASES[s.base].key === 'girl8' || BASES[s.base].key === 'boy10') && Math.hypot(s.x - sch.x, s.z - sch.z) < 45;
    // 7 Dec (row 19): NO TWO PEOPLE WEAR THE SAME CLOTHES. The look is stepped to a free global signature (garment + colour buckets + print ids) by src/outfitUnique.js; school children in the shared uniform are the one exception
    const lk = lookFor(seed, BASES[s.base].key, { outfitId: of, school }), gk = BASES[s.base].key;
    const cl = claimOutfit('static:' + spots.length, gk, { top: lk.top, bot: lk.bot, patT: lk.patT, patB: lk.patB, pats: gk.startsWith('w') ? [0, 3, 4, 7] : gk === 'girl8' ? [0, 1, 3, 4, 7] : [0, 1, 2, 3, 7], patsB: gk.startsWith('m') || gk === 'boy10' ? [0, 2, 5, 6] : [0, 5, 7, 3], uniform: school, keeper: !!of });
    if (!school) { lk.top = cl.top; lk.bot = cl.bot; lk.patT = cl.patT; lk.patB = cl.patB; }
    s.look = lk; s.lookKey = school ? lookKey(lk) : cl.sig; s.outfitSig = cl.sig;
    s.work = workFor(s, p, seed); spots.push(s); out.push(s); // 7 Dec (Q8): standing keepers / vendors get a work loop (src/keeperWork.js)
  });
  if (!tags.has(tag)) tags.set(tag, 0);
  tags.set(tag, tags.get(tag) + out.length);
  dirty = true;
  return out;
}
/** Replace an old capsule-people list ({ x, z, y?, ry, sy, sx } each; sx > 1.05 means seated, sy < 0.8 a child) with baked figures. Returns the spots. */
export function addCapsuleList(tag, people, seed0 = 0) {
  return addPeople(tag, people.map((p, i) => ({ x: p.x, z: p.z, y: p.y || 0, ry: p.ry, sy: p.sy, seated: p.sx > 1.05, hint: p.sx > 1.05 ? (i % 3 === 0 ? 'e' : 'm') : crowdHint(i + seed0, p.sy), seed: seed0 + i, settle: true })));
}
export const peopleStats = () => ({ spots: spots.length, tags: Object.fromEntries(tags), loaded: loaded.size });
export const allSpots = () => spots;
/** 8 Dec (row 33): a named hero now stands at this shop, so the generic keeper / vendor figure of the same shop is retired (never drawn again, never two shopkeepers). Returns true when one was retired. */
export function retireKeeperNear(x, z, r = 7) {
  let best = null, bd = r * r;
  for (const s of spots) { if (s.gone || (s.role !== 'keeper' && s.role !== 'vendor')) continue; const d2 = (s.x - x) ** 2 + (s.z - z) ** 2; if (d2 < bd) { bd = d2; best = s; } }
  if (!best) return false;
  best.gone = true; dirty = true; return true;
}
/** 8 Dec (row 33): every generic figure of any role (keeper, vendor, customer, bystander) within r of a hero's spot is retired, so the hero is the only person there. Returns how many were retired. */
export function retirePeopleNear(x, z, r = 4) {
  let n = 0;
  for (const s of spots) if (!s.gone && (s.x - x) ** 2 + (s.z - z) ** 2 < r * r) { s.gone = true; n++; }
  if (n) dirty = true;
  return n;
}

// ------------------------------------------------------------------ shop plans (pure geometry, node-testable)
/**
 * Where the person at one shop stands. Local frame = the shop's own (x across, z + toward the street), world = rect.x + lx cos + lz sin, rect.z - lx sin + lz cos,
 * yaw = rect.ry (a figure faces its own +z). Returns [{ lx, lz, y, back, role, hint, w? }] in local metres; `back` = local yaw offset (PI = facing into the shop).
 * Dimensions mirror src/kit/shopsKit.js (otla, wall t 0.23, interior frame, counter at zFront - 0.55 spanning cx + 0.1w +- 0.3w, kiosk / cart bodies).
 */
export function shopPlan(type, o) {
  const { W, D, trade = 'general', kind = 'gumti', seed = 1, shutterDown = false, front = 'shutter' } = o;
  const r = hash(seed * 9.1 + 3), out = [];
  const oh = outfitFor(trade)?.hint, hintFor = () => oh || (/sweet|cloth|tailor/.test(trade) ? (r < 0.5 ? 'e' : 'm') : trade === 'office' ? 'm' : r < 0.55 ? 'm' : r < 0.8 ? 'e' : 'w');
  if (type === 'shopHouse' || type === 'shop') {
    const t = 0.23, house = type === 'shopHouse', otla = house ? Math.min(1.1, D * 0.16) : Math.min(1.0, D * 0.18), fz = D / 2 - otla, plinth = house ? 0.45 : 0.35;
    if (shutterDown && (house || Math.max(1, Math.round((W - 0.4) / 3.4)) === 1)) { // shutter down over the only opening: the keeper minds the shop from the otla beside it
      if (D >= 5) out.push({ lx: W / 2 - 0.9, lz: fz + 0.27, y: plinth, back: 0, role: 'keeper', hint: hintFor() });
      return out;
    }
    const w = W - 2 * t, cx = 0, zFront = fz - t / 2, zBack = house ? -D / 2 + t + Math.max(0, D - otla - 4.2) : -D / 2 + t, d = zFront - zBack, yF = plinth + 0.02;
    if (trade === 'office' || front === 'office') { // clerk behind the desk (desk centre zBack + 0.45d, 1.4 x 0.7)
      const lz = zBack + d * 0.45 - 0.62; if (lz - zBack >= 0.4) out.push({ lx: cx + 0.35, lz, y: yF, back: 0, role: 'keeper', hint: oh || 'm' });
      return out;
    }
    if (trade === 'dhaba' || trade === 'dhaba2' || front === 'open') { // cook at the chulha, on the otla in front of it, facing it
      out.push({ lx: cx + w / 2 - 0.6, lz: fz + Math.min(0.45, otla * 0.6), y: plinth, back: Math.PI, role: 'keeper', hint: oh || 'm' });
      // 3 Dec: customers seated on the plank bench of a dhaba2 / tea stall otla (src/kit/shopsStock.js frontDisplay: bench top 0.44 above the plinth, centre x = inner left + 1.0 (1.3 m long), z = zFront + 0.33 + fd / 2, only when w >= 3.4 and fd >= 0.22 with fd = min(0.5, pf - 0.35), pf = otla - 0.475 shopHouse / otla - 0.225 shop). The interior seating (stools, charpais, table benches) is scattered by a per-shop scan, so it is not mirrored here.
      if (trade === 'dhaba2' && !shutterDown && w >= 3.4) {
        const fd = Math.min(0.5, otla - (house ? 0.475 : 0.225) - 0.35), zc = zFront + 0.33 + Math.max(fd, 0) / 2, bx = cx - w / 2 + 1.0;
        if (fd >= 0.22 && D / 2 - (zc + 0.56) >= -0.08 && hash(seed * 6.7 + 2) < 0.75) { // knees (0.56 m ahead of the hips) must not reach into the street band
          out.push({ lx: bx - 0.3, lz: zc - 0.05, y: plinth, back: 0, role: 'customer', hint: r < 0.5 ? 'm' : 'e', seated: true, seatY: 0.44 });
          if (hash(seed * 2.3 + 9) < 0.5) out.push({ lx: bx + 0.35, lz: zc - 0.05, y: plinth, back: 0, role: 'customer', hint: r < 0.5 ? 'e' : 'm', seated: true, seatY: 0.44 });
        }
      }
      return out;
    }
    if (d < 1.9) return out; // too shallow to stand behind a counter
    const cxC = cx + w * 0.1, cw = w * 0.6, kx = cxC + (r - 0.5) * cw * 0.5, kz = zFront - 1.12;
    out.push({ lx: kx, lz: kz, y: yF, back: 0, role: 'keeper', hint: hintFor() });
    if (hash(seed * 4.4 + 1) < 0.34) out.push({ lx: Math.min(w / 2 - 0.4, Math.max(-w / 2 + 0.4, kx + (r < 0.5 ? 1.15 : -1.15))), lz: D / 2 - 0.1, y: 0.0, back: Math.PI, role: 'customer', hint: r < 0.5 ? 'w' : 'm' });
    return out;
  }
  if (type === 'kiosk') {
    if (kind === 'gumti') {
      const w = Math.min(W - 0.3, 2.6), d = Math.min(D - 0.4, 1.8); if (d < 1.3) return out;
      out.push({ lx: (r - 0.5) * (w - 1.0) * 0.6, lz: d / 2 - 0.66, y: 0.24, back: 0, role: 'vendor', hint: hintFor() });
    } else {
      const d = Math.min(D - 0.4, 1.8), w = Math.min(W - 0.3, 2.6);
      out.push({ lx: (r - 0.5) * (w - 0.8) * 0.5, lz: 0.1 - d * 0.35 - 0.38, y: 0, back: 0, role: 'vendor', hint: hintFor() });
    }
    if (hash(seed * 4.4 + 1) < 0.3) out.push({ lx: (r < 0.5 ? 1 : -1) * 0.7, lz: Math.min(D, 3.2) / 2 + 0.55, y: 0, back: Math.PI, role: 'customer', hint: r < 0.5 ? 'c' : 'w' });
    return out;
  }
  if (type === 'cart') {
    const B = Math.min(Math.min(W, D) - 0.2, 1.0), L = Math.min(Math.max(W, D) - 0.2, 2.0);
    out.push({ lx: (r - 0.5) * L * 0.5, lz: -(B / 2 + 0.38), y: 0, back: 0, role: 'vendor', hint: hintFor() });
    if (hash(seed * 4.4 + 1) < 0.3) out.push({ lx: (r < 0.5 ? 0.6 : -0.6), lz: B / 2 + 0.6, y: 0, back: Math.PI, role: 'customer', hint: r < 0.5 ? 'w' : 'm' });
    return out;
  }
  return out; // sheds: no person (bus shelter, cycle stand, jaggery unit)
}

/** world spots for one placed shop rect ({x, z, ry, width, depth}) */
export function planShopPeople(type, rect, o) {
  const plan = shopPlan(type, { W: rect.width, D: rect.depth, ...o });
  const c = Math.cos(rect.ry), s = Math.sin(rect.ry);
  return plan.map((p, k) => ({ x: rect.x + p.lx * c + p.lz * s, z: rect.z - p.lx * s + p.lz * c, y: p.y, ry: rect.ry + p.back, hint: p.hint, role: p.role, trade: o.trade, seed: (o.seed || 1) * 31 + k * 7, ...(p.seated ? { seated: true, seatY: p.seatY } : {}), local: p }));
}

// ------------------------------------------------------------------ rendering
const meshes = []; // index base * POSES + pose
const bakedGeo = []; // same index: BufferGeometry
const baseMat = []; // per base (figureMesh, plain)
const instMat = []; // per base, with the keeper outfit recolour (the instanced meshes)
const loaded = new Set();
const figGeo = []; // per base: pose 0 + morph targets (WALK_N walk poses, 1 idle sway) for figureMesh gaits
const IDLE_T = { value: 0 }; // seconds, shared by every instanced idle shader
const figures = []; // { mesh, base }
let started = false, frames = 0, lx = 1e9, lz = 1e9, group = null, sceneRef = null, settleCursor = 0, loadErr = [];
const palette = TINTS.map((h) => new THREE.Color(h));

function bakeSkinned(root, h, out) {
  root.updateMatrixWorld(true);
  const skinned = []; root.traverse((o) => { if (o.isSkinnedMesh) skinned.push(o); });
  if (!skinned.length) throw new Error('no skinned mesh');
  const m = skinned[0], src = m.geometry, P = src.attributes.position, N = src.attributes.normal;
  const pos = new Float32Array(P.count * 3), nor = new Float32Array(P.count * 3), v = new THREE.Vector3(), n = new THREE.Vector3(), M = new THREE.Matrix4(), S = new THREE.Matrix4();
  const SI = src.attributes.skinIndex, SW = src.attributes.skinWeight, sk = m.skeleton;
  sk.update();
  for (let i = 0; i < P.count; i++) {
    S.set(0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0);
    for (let j = 0; j < 4; j++) { const w = SW.getComponent(i, j); if (!w) continue; const b = SI.getComponent(i, j); M.multiplyMatrices(sk.bones[b].matrixWorld, sk.boneInverses[b]); for (let e = 0; e < 16; e++) S.elements[e] += M.elements[e] * w; }
    M.copy(m.matrixWorld).multiply(m.bindMatrixInverse).multiply(S).multiply(m.bindMatrix);
    v.fromBufferAttribute(P, i).applyMatrix4(M); pos[i * 3] = v.x; pos[i * 3 + 1] = v.y; pos[i * 3 + 2] = v.z;
    if (N) { n.fromBufferAttribute(N, i).transformDirection(M); nor[i * 3] = n.x; nor[i * 3 + 1] = n.y; nor[i * 3 + 2] = n.z; }
  }
  if (!out.k) { // first pose fixes the scale and the foot / centre offset for both
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (let i = 0; i < P.count; i++) { x0 = Math.min(x0, pos[i * 3]); x1 = Math.max(x1, pos[i * 3]); y0 = Math.min(y0, pos[i * 3 + 1]); y1 = Math.max(y1, pos[i * 3 + 1]); z0 = Math.min(z0, pos[i * 3 + 2]); z1 = Math.max(z1, pos[i * 3 + 2]); }
    out.k = h / (y1 - y0); out.ox = (x0 + x1) / 2; out.oy = y0; out.oz = (z0 + z1) / 2;
  }
  for (let i = 0; i < P.count; i++) { pos[i * 3] = (pos[i * 3] - out.ox) * out.k; pos[i * 3 + 1] = (pos[i * 3 + 1] - out.oy) * out.k; pos[i * 3 + 2] = (pos[i * 3 + 2] - out.oz) * out.k; }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  if (N) geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); else geo.computeVertexNormals();
  if (src.attributes.uv) geo.setAttribute('uv', src.attributes.uv);
  if (src.attributes.color) geo.setAttribute('color', src.attributes.color); // 3 Dec: lo copies carry per-vertex body colour + _texw mask (tools/people-atlas-clean.mjs)
  if (src.attributes._texw) geo.setAttribute('texw', src.attributes._texw);
  if (src.index) geo.setIndex(src.index);
  geo.computeBoundingSphere(); geo.computeBoundingBox();
  return { geo, material: m.material };
}

/**
 * Which cloth zone each vertex belongs to, for the keeper outfits: 0 = leave alone (head and hair via texw, skin, shoes), 1 = top (torso, sleeves), 2 = bottom (waist down).
 * Read from the standing pose: height fraction f of the body, and "skin" = the warm saturated brown vertex colours of the bare arms, legs and feet. Approximate by design.
 */
export function outfitMask(geo, h) {
  const C = geo.attributes.color, P = geo.attributes.position, W = geo.attributes.texw; if (!C || !P) return null;
  const out = new Float32Array(P.count);
  for (let i = 0; i < P.count; i++) {
    if (W && W.getX(i) > 0.5) continue;
    const f = P.getY(i) / h; if (f < 0.07 || f > 0.84) continue;
    const r = C.getX(i), g = C.getY(i), b = C.getZ(i), mx = Math.max(r, g, b), sat = mx > 0 ? (mx - Math.min(r, g, b)) / mx : 0;
    if (sat > 0.33 && r >= g && g >= b && g / (r || 1) > 0.25 && g / (r || 1) < 0.85) continue; // skin
    out[i] = f >= 0.52 ? 1 : 2;
  }
  // 5 Dec: the waist and hip band between torso and legs holds mixed-weight vertices that kept a skin-coloured vertex colour (brown streaks under a shirt hem, above a lungi). Inside the body's width (not the hanging arms) and
  // between knee and chest height they are cloth, never skin: top above 0.52, bottom below
  for (let i = 0; i < P.count; i++) { if (out[i] > 0) continue; if (W && W.getX(i) > 0.5) continue; const f = P.getY(i) / h; if (f >= 0.3 && f <= 0.8 && Math.abs(P.getX(i)) < 0.092 * h) out[i] = f >= 0.52 ? 1 : 2; }
  return out;
}

/**
 * Bake the three poses of one loaded base GLTF: returns { geos: [stand0, stand1, seated], material }. Exported so tools can run it in node.
 * Seated: both thighs are turned (world space, so no guess about the rig's bone axes) to point level along the foot's own forward direction, both shins to point
 * straight down, then the whole body is lowered so the seat surface (hip joint minus 9 cm) is y 0; the feet end ~0.45 m below it.
 */
export function bakePoses(gltf, h) {
  const root = gltf.scene, clip = gltf.animations.find((a) => /idle/i.test(a.name)) || gltf.animations[0];
  const mixer = clip ? new THREE.AnimationMixer(root) : null, act = mixer ? mixer.clipAction(clip).play() : null;
  const st = {}, geos = []; let material = null;
  for (let p = 0; p < 2; p++) {
    if (act) { act.time = clip.duration * (p === 0 ? 0 : 0.5); mixer.update(0); }
    const r = bakeSkinned(root, h, st); geos.push(r.geo); material = material || r.material;
  }
  // 4 Dec: WALK poses for the gait of walking figures (figureMesh): WALK_N poses over ONE cycle (the clip holds two identical cycles), thigh / knee swing amplified (amplifyWalk)
  const wclip = gltf.animations.find((a) => /walk/i.test(a.name)), walk = [];
  if (wclip && mixer) {
    amplifyWalk(wclip); mixer.stopAllAction(); const wa = mixer.clipAction(wclip).play(), per = wclip.duration / 2;
    for (let k = 0; k < WALK_N; k++) { wa.time = per * k / WALK_N; mixer.update(0); walk.push(bakeSkinned(root, h, { ...st }).geo.attributes.position.array); }
    mixer.stopAllAction(); wa.stop(); if (clip) { const a2 = mixer.clipAction(clip).play(); a2.time = 0; mixer.update(0); }
  }
  // seated pose, from the idle start pose
  if (act && !wclip) { act.time = 0; mixer.update(0); }
  const bone = (n) => { let b = null; root.traverse((o) => { if (!b && o.isBone && o.name.endsWith(n)) b = o; }); return b; };
  const hips = bone('Hips'), lf = bone('LeftFoot'), lt = bone('LeftToeBase');
  if (hips && lf && lt) {
    root.updateMatrixWorld(true);
    const wp = (b) => b.getWorldPosition(new THREE.Vector3());
    const fwd = wp(lt).sub(wp(lf)); fwd.y = 0; fwd.normalize();
    const turn = (b, child, target) => { // rotate bone b (world space) so that b -> child points along target
      const dir = wp(child).sub(wp(b)).normalize(), dq = new THREE.Quaternion().setFromUnitVectors(dir, target);
      const wq = b.getWorldQuaternion(new THREE.Quaternion()).premultiply(dq), pq = b.parent.getWorldQuaternion(new THREE.Quaternion());
      b.quaternion.copy(pq.invert().multiply(wq)); root.updateMatrixWorld(true);
    };
    const down = new THREE.Vector3(0, -1, 0);
    for (const side of ['Left', 'Right']) {
      const up = bone(`${side}UpLeg`), leg = bone(`${side}Leg`), foot = bone(`${side}Foot`);
      if (up && leg && foot) { turn(up, leg, fwd.clone()); turn(leg, foot, down); }
    }
    const r = bakeSkinned(root, h, { ...st }); // same scale and offsets as the standing poses
    const hipY = (wp(hips).y - st.oy) * st.k, seat = hipY - 0.09;
    const g = r.geo, pos = g.attributes.position; for (let i = 0; i < pos.count; i++) pos.setY(i, pos.getY(i) - seat);
    g.computeBoundingSphere(); g.computeBoundingBox(); geos.push(g);
  } else geos.push(geos[0]);
  const mask = outfitMask(geos[0], h); if (mask) for (const g of new Set(geos)) g.setAttribute('cmask', new THREE.BufferAttribute(mask, 1));
  { const P0 = geos[0].attributes.position, pq = new Float32Array(P0.count * 3); for (let i = 0; i < P0.count; i++) { pq[i * 3] = P0.getX(i); pq[i * 3 + 1] = P0.getY(i) / h; pq[i * 3 + 2] = P0.getZ(i); } // 5 Dec: print coordinates from the STANDING pose (x, height 0..1, z), shared by all poses so a seated person's prints do not slide
    for (const g of new Set(geos)) g.setAttribute('pq', new THREE.BufferAttribute(pq, 3)); }
  return { geos, material, walk };
}

async function loadBase(i) {
  const { key, h } = BASES[i];
  const { getGLTFLoader } = await import('./loaders.js');
  const gltf = await getGLTFLoader().loadAsync(`assets/models/people_${key}_lo.glb`);
  const { geos, material: mat, walk } = bakePoses(gltf, h);
  geos.forEach((g, p) => { bakedGeo[i * POSES + p] = g; });
  figGeo[i] = gaitGeometry(geos, walk);
  baseMat[i] = new THREE.MeshStandardMaterial({ map: mat.map || null, normalMap: mat.normalMap || null, roughness: 0.9, metalness: 0, vertexColors: !!geos[0].attributes.color });
  if (geos[0].attributes.texw) texwPatch(baseMat[i]); // body colour from vertices, the atlas only on the head
  instMat[i] = baseMat[i].clone(); instMat[i].onBeforeCompile = baseMat[i].onBeforeCompile; instMat[i].customProgramCacheKey = baseMat[i].customProgramCacheKey;
  if (geos[0].attributes.cmask) outfitPatch(instMat[i], true, SPLIT[BASES[i].key]); // 5 Dec: waist / kurta-hem / blouse line per base
  idlePatch(instMat[i]); workPatch(instMat[i]);
  capClothAlbedo(baseMat[i]); capClothAlbedo(instMat[i]);
  loaded.add(i);
  for (let p = 0; p < POSES; p++) makeMesh(i, p);
  for (const f of figures) if (f.base === i) applyFigure(f);
  dirty = true;
}

/** the lo triangles span many atlas islands, so below the neck the colour comes from the vertices; texw 1 = sample the atlas (head), 0 = vertex colour only */
export function texwPatch(mat) {
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float texw;\nvarying float vTexW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvTexW = texw;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vTexW;').replace('#include <map_fragment>', '#ifdef USE_MAP\n diffuseColor *= mix(vec4(1.0), texture2D(map, vMapUv), vTexW);\n#endif');
  };
  mat.customProgramCacheKey = () => 'staticTexw1';
}

const CAPC = new THREE.Color('#dcd6c6'); // 3 Dec: no cloth lighter than this, after the recolour too
/**
 * Keeper outfit recolour (vertex shader). Cloth vertices (cmask 1 top, 2 bottom) take the outfit colour times the body's own light/dark variation, capped at #dcd6c6.
 * instanced: per-instance attributes oTop / oBot (x < 0 = no outfit, keep the generic tint); otherwise uniforms uTop / uBot (the review page).
 */
export function outfitPatch(mat, instanced, split = 0.52) {
  const prev = mat.onBeforeCompile, key = mat.customProgramCacheKey ? mat.customProgramCacheKey() : '';
  const decl = instanced ? 'attribute vec4 oTop;\nattribute vec4 oBot;\nattribute vec4 oSec;\nattribute vec3 pq;\nvarying float vPat;\nvarying vec3 vSec;\nvarying vec3 vPq;\nvarying float vShade;\nvarying float vZone;\nvarying vec3 vTopC;\nvarying vec3 vBotC;\nvarying float vCloth;' : 'uniform vec3 uTop;\nuniform vec3 uBot;';
  const tg = instanced ? 'oTop.rgb' : 'uTop', tb = instanced ? 'oBot.rgb' : 'uBot';
  mat.onBeforeCompile = (sh, rd) => {
    if (prev) prev(sh, rd);
    if (!instanced) { sh.uniforms.uTop = mat.userData.uTop; sh.uniforms.uBot = mat.userData.uBot; }
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\nattribute float cmask;\n${decl}`).replace('#include <color_vertex>', `#include <color_vertex>
#ifdef USE_COLOR
 ${instanced ? 'vPat = oTop.w + 16.0 * oBot.w; vSec = oSec.rgb; vShade = 1.0; vZone = cmask; vPq = pq; vCloth = 0.0; vTopC = vec3(0.0); vBotC = vec3(0.0); if (cmask < 0.5) vColor.rgb *= oSec.w;' : ''}
 if (cmask > 0.5) { vec3 ot = cmask > 1.5 ? ${tb} : ${tg}; if (ot.x >= 0.0) { float ol = dot(color.rgb, vec3(0.299, 0.587, 0.114)); float sh0 = clamp(ol / 0.62, 0.55, 1.2); vColor.rgb = min(ot * sh0, vec3(${CAPC.r.toFixed(4)}, ${CAPC.g.toFixed(4)}, ${CAPC.b.toFixed(4)}));
   ${instanced ? 'vShade = sh0; vCloth = 1.0; vec3 cap0 = vec3(' + CAPC.r.toFixed(4) + ', ' + CAPC.g.toFixed(4) + ', ' + CAPC.b.toFixed(4) + '); vTopC = min(oTop.rgb * sh0, cap0); vBotC = min(oBot.rgb * sh0, cap0); ' : ''} } }
#endif`);
    if (instanced) {
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying float vPat; varying vec3 vSec; varying vec3 vPq; varying float vShade; varying float vZone; varying vec3 vTopC; varying vec3 vBotC; varying float vCloth;
// stripe of width w (0..1 of a period) with an antialiased edge that fades out when a period is under ~2 px (no shimmer at distance)
float pBand(float x, float w) { float f = fract(x), fw = fwidth(x), a = smoothstep(0.0, fw * 1.5 + 0.001, f) * (1.0 - smoothstep(w, w + fw * 1.5 + 0.001, f)); return a * (1.0 - smoothstep(0.35, 0.6, fw)); }`)
        .replace('#include <color_fragment>', `#include <color_fragment>
{
  float wt = smoothstep(${split.toFixed(3)} - 0.012, ${split.toFixed(3)} + 0.012, vPq.y), bottom = 1.0 - wt;   // crisp waist / hem line per fragment (the triangles are big, per-vertex colour smeared top into bottom)
  diffuseColor.rgb = mix(diffuseColor.rgb, mix(vBotC, vTopC, wt), vCloth);
  float pid = floor(mix(mod(vPat, 16.0), floor(vPat / 16.0), bottom) + 0.5);
  if (pid > 0.5 && vCloth > 0.5) {
    float u = vPq.x * 5.2 + vPq.z * 3.1, v = vPq.y * 30.0, m = 0.0;
    vec3 base = diffuseColor.rgb, sec = vSec * vShade;
    float bl = dot(base, vec3(0.299, 0.587, 0.114));
    vec3 tone = bl < 0.12 ? min(base * 2.2 + 0.03, vec3(0.5)) : base * 0.55;    // tone on tone for checks and pinstripes: darker, or lighter on a dark cloth
    vec3 pc = sec;
    if (pid < 1.5) { m = max(pBand(u * 2.6, 0.2), pBand(v, 0.2)) * 0.85; pc = tone; }                                   // 1 fine check
    else if (pid < 2.5) { m = pBand(u * 2.2, 0.28) * 0.9; pc = tone; }                                                  // 2 pinstripe
    else if (pid < 3.5) { vec2 q = vec2(fract(u * 1.5 + 0.5 * mod(floor(v * 0.45), 2.0)), fract(v * 0.45)); vec2 d = abs(q - 0.5); m = (1.0 - smoothstep(0.2, 0.28, d.x + d.y)) * (1.0 - smoothstep(0.35, 0.6, fwidth(u))); } // 3 small block print (diamonds)
    else if (pid < 4.5) { vec2 g = vec2(u * 0.9, v * 0.26); vec2 c = floor(g); vec2 q = fract(g + vec2(0.5 * mod(c.y, 2.0), 0.0)) - 0.5; float an = atan(q.y, q.x); float rr = 0.2 + 0.1 * cos(5.0 * an); m = (1.0 - smoothstep(rr, rr + 0.1, length(q))) * (1.0 - smoothstep(0.35, 0.6, fwidth(u))); } // 4 floral motif
    else if (pid < 5.5) { float y = vPq.y; m = bottom * max(1.0 - smoothstep(0.085, 0.095, y), step(0.125, y) * (1.0 - smoothstep(0.14, 0.15, y))) + wt * step(${split.toFixed(3)}, y) * (1.0 - smoothstep(${(split + 0.04).toFixed(3)}, ${(split + 0.055).toFixed(3)}, y)); m = min(m, 1.0); } // 5 hem border (saree, dhoti), wider band above a kurta / shirt hem
    else if (pid < 6.5) { m = max(pBand(u * 1.1, 0.42), pBand(v * 0.36, 0.42)) * 0.8; pc = bl < 0.12 ? tone : base * 0.5; } // 6 bold lungi check
    else { float y = vPq.y; m = wt * step(${split.toFixed(3)}, y) * (1.0 - smoothstep(${(split + 0.02).toFixed(3)}, ${(split + 0.035).toFixed(3)}, y)); }  // 7 thin contrast trim band at the hem
    diffuseColor.rgb = mix(base, min(pc, vec3(${CAPC.r.toFixed(4)}, ${CAPC.g.toFixed(4)}, ${CAPC.b.toFixed(4)})), clamp(m, 0.0, 1.0));
  }
}`);
    }
  };
  mat.customProgramCacheKey = () => `${key}|outfit${instanced ? 'P3s' + split.toFixed(3) : 'U'}`;
  return mat;
}
/** geometry for a walking figure: base = idle pose 0, morph targets (relative) = WALK_N walk poses minus the base, then the idle sway (pose 1 minus pose 0) */
function gaitGeometry(geos, walk) {
  const g = geos[0].clone(), base = geos[0].attributes.position.array, mk = (arr) => { const d = new Float32Array(arr.length); for (let k = 0; k < arr.length; k++) d[k] = arr[k] - base[k]; return new THREE.BufferAttribute(d, 3); };
  g.morphAttributes.position = [...(walk || []).map(mk), mk(geos[1].attributes.position.array)]; g.morphTargetsRelative = true;
  return g;
}
/**
 * 4 Dec: every figureMesh person (NPC routines, herder, kid, dhobi) is a rigid baked mesh, so a figure that moved slid with both legs together (and the cyclist's kid hopped).
 * Now each one reads its own real speed from how far it moved: above 0.25 m/s the 8 baked walk poses (alternating legs, amplified stride) play in a loop at a cadence of
 * speed / stride length (feet planted); standing, it eases back to a slow idle sway (weight shift, arm and head, from the two baked idle poses) so nobody is frozen.
 * Morph targets blended in the vertex shader (three's own), one draw call per figure as before.
 */
const _fw = new THREE.Vector3();
let lastFig = 0;
function animateFigures(t) {
  const dt = Math.min(0.1, Math.max(0.001, t - lastFig)); lastFig = t;
  for (const f of figures) {
    const m = f.mesh, G = f.gait; if (!G || !m.morphTargetInfluences || !m.visible || m.geometry !== figGeo[f.base]) continue;
    m.getWorldPosition(_fw); const mv = Math.hypot(_fw.x - G.x, _fw.z - G.z); G.x = _fw.x; G.z = _fw.z;
    const sp = Number.isFinite(mv) && mv < 3 * dt + 0.5 ? mv / dt : 0; G.sp += (sp - G.sp) * Math.min(1, dt * 8);
    G.g += ((G.sp > 0.25 ? 1 : 0) - G.g) * Math.min(1, dt * 6);
    G.ph = (G.ph + Math.min(2.4, G.sp / (G.ref * WALK_CYCLE)) * dt) % 1;
    const inf = m.morphTargetInfluences; if (inf.length < WALK_N + 1) continue;
    const u = G.ph * WALK_N, k0 = Math.floor(u) % WALK_N, k1 = (k0 + 1) % WALK_N, fr = u - Math.floor(u);
    inf.fill(0); inf[k0] = G.g * (1 - fr); inf[k1] += G.g * fr;
    inf[WALK_N] = (1 - G.g) * (0.5 + 0.45 * Math.sin(t * 0.4 + G.idle));
  }
}
/**
 * 4 Dec: IDLE for every instanced static person (art director: standing people, kids included, were completely frozen). Vertex shader, per instance, no extra draw calls:
 * the person eases between its own two baked idle poses (attribute pB = the other pose: weight shift, arms, head), period 18 to 36 s, random phase taken from its position,
 * plus a breath (chest rise) and a slow sway about the hips. Seated people share the breath and sway (pB = the same pose). Only people inside the draw range are ever
 * drawn, so the cost stays the existing instance count.
 */
export function idlePatch(mat) {
  const prev = mat.onBeforeCompile, key = mat.customProgramCacheKey ? mat.customProgramCacheKey() : '';
  mat.onBeforeCompile = (sh, rd) => {
    if (prev) prev(sh, rd);
    sh.uniforms.uIdleT = IDLE_T;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 pB;\nuniform float uIdleT;').replace('#include <begin_vertex>', `#include <begin_vertex>
#ifdef USE_INSTANCING
 { vec3 ip = instanceMatrix[3].xyz; float h1 = fract(sin(dot(ip.xz, vec2(12.9898, 78.233))) * 43758.5453), h2 = fract(h1 * 7.31 + 0.37);
   float ph = uIdleT * (0.17 + 0.2 * h2) + h1 * 6.2832, k = 0.5 + 0.5 * sin(ph);
   transformed = mix(transformed, pB, k * 0.85);
   float up = clamp(transformed.y * 0.8, 0.0, 1.0);
   transformed.y += sin(uIdleT * (1.2 + 0.5 * h1) + h2 * 6.2832) * 0.007 * up;
   transformed.x += sin(ph * 0.6 + 1.3) * 0.014 * up; transformed.z += sin(ph * 0.45 + 2.1) * 0.008 * up; }
#endif`);
  };
  mat.customProgramCacheKey = () => `${key}|idle1`;
  return mat;
}

const _lc = new Map(); // look -> THREE.Colors, cached by object (a look is created once per spot)
function LOOK_COL(l) { let c = _lc.get(l); if (!c) { c = { top: new THREE.Color(l.top), bot: new THREE.Color(l.bot), sec: new THREE.Color(l.sec), patT: l.patT, patB: l.patB, skin: l.skin }; _lc.set(l, c); } return c; }
const OUTFIT_COL = OUTFIT_IDS.map((id) => ({ top: new THREE.Color(OUTFITS[id].top), bot: new THREE.Color(OUTFITS[id].bot) }));

function makeMesh(i, p) {
  const g = bakedGeo[i * POSES + p].clone(); // own copy: it carries this mesh's per-instance outfit colours
  g.setAttribute('pB', bakedGeo[i * POSES + (p === 0 ? 1 : p === 1 ? 0 : p)].attributes.position); // 4 Dec: the other idle pose, for the vertex-shader idle (idlePatch)
  { const a = new THREE.InstancedBufferAttribute(new Float32Array(MAX_VIS * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aWork', a); } // 7 Dec: per-instance work loop (type, phase, rate, height)
  for (const k of ['oTop', 'oBot', 'oSec']) { const a = new THREE.InstancedBufferAttribute(new Float32Array(MAX_VIS * 4).fill(-1), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); } // 5 Dec: vec4 each: oTop / oBot = cloth rgb + print id, oSec = contrast rgb + skin shade
  const m = new THREE.InstancedMesh(g, instMat[i], MAX_VIS);
  m.name = `static_people_${BASES[i].key}_${p}`; m.frustumCulled = false; m.castShadow = false; m.receiveShadow = true; m.count = 0; m.visible = false;
  m.userData.noAutoCollider = true; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  // 5 Dec: no instanceColor any more (the near-white tint is replaced by the per-person look; one vertex attribute less)
  meshes[i * POSES + p] = m; group.add(m);
}

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _e = new THREE.Euler(), _up = new THREE.Vector3(0, 1, 0);
function rebuild(cx, cz) {
  const cand = [], R2 = RANGE * RANGE, K2 = KEEP_RANGE * KEEP_RANGE;
  for (const s of spots) { if (s.gone) continue; const d2 = (s.x - cx) ** 2 + (s.z - cz) ** 2; if (d2 < R2 && loaded.has(s.base)) cand.push([d2 + ((s.role === 'keeper' || s.role === 'vendor') && d2 < K2 ? -1e6 : 0), s]); } // shop people close by sort ahead of everyone else
  cand.sort((a, b) => a[0] - b[0]);
  const n = new Array(meshes.length).fill(0);
  let nk = 0; while (nk < cand.length && cand[nk][0] < 0) nk++;
  const take = Math.min(cand.length, Math.max(Math.min(nk, MAX_VIS), FILL_VIS));
  for (let k = 0; k < take; k++) {
    const s = cand[k][1], mi = s.base * POSES + s.pose, m = meshes[mi]; if (!m) continue;
    const j = n[mi]++;
    _q.setFromAxisAngle(_up, s.ry); _p.set(s.x, s.y, s.z); _s.setScalar(s.s);
    m.setMatrixAt(j, _m.compose(_p, _q, _s));
    { const AW = m.geometry.attributes.aWork, w = s.work; if (AW) AW.setXYZW(j, w ? w.type : 0, w ? w.phase : 0, w ? w.rate : 0, BASES[s.base].h); }
    const A = m.geometry.attributes.oTop, B = m.geometry.attributes.oBot, C = m.geometry.attributes.oSec, o = s.look ? LOOK_COL(s.look) : null;
    if (o) { A.setXYZW(j, o.top.r * s.oj, o.top.g * s.oj, o.top.b * s.oj, o.patT); B.setXYZW(j, o.bot.r * s.oj, o.bot.g * s.oj, o.bot.b * s.oj, o.patB); C.setXYZW(j, o.sec.r, o.sec.g, o.sec.b, o.skin); } else { A.setXYZW(j, -1, 0, 0, 0); B.setXYZW(j, -1, 0, 0, 0); C.setXYZW(j, 0, 0, 0, 1); }
  }
  meshes.forEach((m, mi) => { if (!m) return; if (m.geometry.attributes.aWork) m.geometry.attributes.aWork.needsUpdate = true; m.geometry.attributes.oTop.needsUpdate = true; m.geometry.attributes.oBot.needsUpdate = true; m.geometry.attributes.oSec.needsUpdate = true; m.count = n[mi]; m.visible = n[mi] > 0; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; });
}

/** 8 Dec (row 28): a per-person clone of the base material whose cloth uniforms (uTop / uBot, the non-instanced outfitPatch path) carry the person's claimed outfit */
function figureMaterial(f, i) {
  if (!f.outfit || !figGeo[i] || !figGeo[i].attributes.cmask) return baseMat[i];
  if (f.mat && f.matBase === i) return f.mat;
  const m = baseMat[i].clone(); m.onBeforeCompile = baseMat[i].onBeforeCompile; m.customProgramCacheKey = baseMat[i].customProgramCacheKey;
  const t = new THREE.Color(f.outfit.top), b = new THREE.Color(f.outfit.bot);
  m.userData.uTop = { value: new THREE.Vector3(t.r, t.g, t.b) }; m.userData.uBot = { value: new THREE.Vector3(b.r, b.g, b.b) };
  outfitPatch(m, false, SPLIT[BASES[i].key]); capClothAlbedo(m); f.mat = m; f.matBase = i; return m;
}
function applyFigure(f) {
  const i = f.base; if (!loaded.has(i)) return;
  f.mesh.geometry = figGeo[i] || bakedGeo[i * POSES]; f.mesh.material = figureMaterial(f, i); f.mesh.visible = f.wantVisible !== false; f.mesh.updateMorphTargets(); f.gait = { ph: Math.random(), idle: Math.random() * 100, g: 0, x: NaN, z: NaN, sp: 0, ref: BASES[i].h > 1.45 ? (BASES[i].h > 1.6 ? 1.17 : 1.13) : 0.94 };
  f.mesh.userData.staticPerson = true; // loaded: the caller may now show it
}

/**
 * One standalone figure Mesh for a single named person (createNPC, the kid in cyclistEvents2). Feet at the mesh's y, facing +z, real height. Until the base has
 * loaded it holds an invisible stand-in box of the same size. Not distance-culled (frustum culling only): keep the count small.
 */
export function figureMesh(hint = 'm', seed = 1, { hidden = false } = {}) {
  const base = pickBase(hint, seed), h = BASES[base].h;
  const ph = new THREE.BoxGeometry(0.45, h, 0.3); ph.translate(0, h / 2, 0);
  const mesh = new THREE.Mesh(ph, new THREE.MeshStandardMaterial({ roughness: 0.9 }));
  mesh.visible = false; mesh.castShadow = false; mesh.receiveShadow = true; mesh.name = 'static_person';
  const f = { mesh, base, wantVisible: !hidden }; figures.push(f);
  { // 8 Dec (row 28): every figureMesh person (NPCs, herder, dhobi, the running kid) wore the base GLB's own clothes, so all NPCs of one base matched and none were in the unique-clothes registry. Now each claims a free outfit (colours; prints stay on the instanced crowd)
    const gk = BASES[base].key, lk = lookFor(seed * 7 + figures.length, gk, {}), cl = claimOutfit('figure:' + figures.length, gk, { top: lk.top, bot: lk.bot, patT: 0, patB: 0, pats: [0], patsB: [0] });
    f.outfit = cl; f.id = 'figure:' + figures.length;
  }
  if (loaded.has(base)) applyFigure(f);
  needBase.add(base); if (started) loadMissing();
  return mesh;
}

const needBase = new Set();
function loadMissing() {
  for (const i of needBase) { if (loaded.has(i) || loading.has(i)) continue; loading.add(i); loadBase(i).catch((e) => { loadErr.push(`${BASES[i].key}: ${e.message}`); console.warn('[staticPeople] load', BASES[i].key, e); }); }
}
const loading = new Set();

/** Call once with the scene after it exists. Loads lazily (after START_AFTER_FRAMES rendered frames) and keeps itself updated through scene.onBeforeRender. */
export function createStaticPeople(scene) {
  group = new THREE.Group(); group.name = 'static_people'; scene.add(group); sceneRef = scene;
  const prev = scene.onBeforeRender;
  scene.onBeforeRender = function (renderer, sc, camera, ...rest) {
    if (prev) prev.call(this, renderer, sc, camera, ...rest);
    if (!camera || !camera.position) return;
    frames++; IDLE_T.value = performance.now() / 1000; animateFigures(IDLE_T.value);
    if (!started && lazyDue(frames, START_AFTER_FRAMES) && settlingReleased()) { started = true; for (let i = 0; i < BASES.length; i++) needBase.add(i); loadMissing(); }
    if (!loaded.size) return;
    // lift newly-near settle spots onto the surface under them (3 per frame)
    for (let k = 0, tries = 0; k < 3 && tries < 40 && spots.length; tries++) {
      const s = spots[settleCursor++ % spots.length];
      if (!s.settle || s.settled) continue;
      if ((s.x - camera.position.x) ** 2 + (s.z - camera.position.z) ** 2 > RANGE * RANGE) continue;
      s.settled = true; k++;
      try { const g = surfaceAt(sc, s.x, s.z, s.y, true); if (Number.isFinite(g) && g - s.y > -0.06 && g - s.y < 0.45) { s.y = g; dirty = true; } } catch (e) { /* keep y */ }
    }
    const p = camera.position;
    if (!dirty && Math.abs(p.x - lx) + Math.abs(p.z - lz) < 4) return;
    lx = p.x; lz = p.z; dirty = false;
    rebuild(p.x, p.z);
  };
  if (typeof window !== 'undefined') window.__staticPeople = { stats: peopleStats, errors: () => loadErr, meshes: () => meshes.map((m) => m && [m.name, m.count]) };
  return { group };
}
