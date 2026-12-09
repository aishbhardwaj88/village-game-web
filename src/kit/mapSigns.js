import NEW9 from './mapSignsNew9.json' with { type: 'json' };
import SWAPPED from './mapSignsSwapped.json' with { type: 'json' };
import * as THREE from 'three';
import { drawBilingual } from '../signPaint.js';
import { getTiledMaterial } from '../materials.js';
import { whenGateOpen } from './lateBuild.js';
import { isNewLayout } from '../layout/layout.js';
import { roadEmptySlide } from '../mapRoads.js';
import { SHOP_FRONTS } from './shopFronts.js';

/** 25 Nov, her order (ROADS MUST BE EMPTY): a sign whose posts or board come within 0.3 m of the drawn road edge slides back along its own
 *  front axis (away from the road) by the smallest distance that clears it, up to ROAD_EMPTY_MAX_SLIDE. Where no slide clears, it is removed
 *  (set ROAD_EMPTY_REMOVE false to build it where the map has it). Every slide is on window.__s7mapsigns.roadEmpty. */
const ROAD_EMPTY_MAX_SLIDE = 3;
const ROAD_EMPTY_REMOVE = true;

/**
 * The 115 `new_sign` signboards of the approved map (26 Nov). Each is a painted board on two posts at its map footprint
 * (width = rect.w, posts 0..3.2 m = the map's y0/y1), facing rect.front. Boards of all signs: ONE merged mesh, ONE shared
 * atlas (one cell per sign, painted with signPaint.drawBilingual: Hindi bold larger on top, English smaller below, one dark
 * paint on a pale board, CLAUDE.md section 7). Posts: ONE merged mesh on the library 'wood' set. 2 draw calls in total.
 * Builds after the Play gate (a few seconds after boot, not tracked), so nothing here is in the Play download or gate.
 */
const HI = {
  'Village bank': 'ग्राम बैंक', 'Cycle and puncture repair': 'साइकिल पंचर मरम्मत', 'Utensils': 'बर्तन भंडार', 'Photo studio': 'फोटो स्टूडियो',
  'Sweet shop': 'मिठाई की दुकान', 'Medical store': 'मेडिकल स्टोर', 'Saree shop': 'साड़ी की दुकान', 'Watch repair': 'घड़ी मरम्मत', 'Snacks': 'नाश्ता भंडार',
  'Mobile and recharge': 'मोबाइल और रिचार्ज', 'Electrical': 'बिजली की दुकान', 'Cloth house': 'कपड़ा भवन', 'Tailor': 'दर्ज़ी', 'Optician': 'चश्मा घर',
  'Tea and biscuits': 'चाय बिस्कुट', 'Stationery': 'स्टेशनरी', 'Mobile accessories': 'मोबाइल सामान', 'Bakery': 'बेकरी', 'Namkeen and biscuits': 'नमकीन बिस्कुट',
  'Footwear': 'जूते चप्पल', 'Plastic goods': 'प्लास्टिक सामान', 'Book depot': 'पुस्तक भंडार', 'Dry fruits': 'मेवा भंडार', 'Fertiliser and seeds': 'खाद बीज भंडार',
  "Doctor's clinic": 'डॉक्टर का क्लिनिक', 'Gas cylinder godown': 'गैस सिलेंडर गोदाम', 'Dhaba': 'ढाबा', 'Tractor repair': 'ट्रैक्टर मरम्मत',
  "Blacksmith's workshop": 'लोहार की कार्यशाला', 'Grocery': 'किराना', 'Mobile': 'मोबाइल', 'Seeds': 'बीज भंडार', 'Library and reading room': 'पुस्तकालय और वाचनालय',
  'Toy shop': 'खिलौने की दुकान', 'Sweets and namkeen': 'मिठाई और नमकीन', 'Kirana': 'किराना', 'Steel utensils': 'स्टील के बर्तन', 'Shoe shop': 'जूतों की दुकान',
  'Bangles': 'चूड़ियाँ', 'Jeweller': 'सुनार', 'Spices': 'मसाले', 'Readymade clothes': 'तैयार कपड़े', 'Lassi and milk': 'लस्सी और दूध', 'Mithai': 'मिठाई',
  'Bag shop': 'बैग की दुकान', 'Watch and clock': 'घड़ी की दुकान', 'Mobile covers': 'मोबाइल कवर', 'Cosmetics': 'सौंदर्य सामान', 'Pooja items': 'पूजा सामग्री',
  'Kites and toys': 'पतंग और खिलौने', 'Pickles and papad': 'अचार और पापड़', 'Gift shop': 'उपहार की दुकान', 'Cloth shop': 'कपड़े की दुकान',
  'Bangles and cosmetics': 'चूड़ी और सिंगार', 'Beauty parlour': 'ब्यूटी पार्लर', 'Mobile shop': 'मोबाइल की दुकान', 'Electrical and mobile repair': 'बिजली और मोबाइल मरम्मत',
  'Barber shop': 'नाई की दुकान', 'Hardware and paint': 'हार्डवेयर और रंग', 'Dairy booth': 'दूध डेयरी', 'Stationery and xerox': 'स्टेशनरी और फोटोकॉपी',
  'Chemist (health centre)': 'दवा की दुकान', 'Tea stall': 'चाय की दुकान', "Farmers' cooperative and godown": 'किसान सहकारी समिति और गोदाम',
  'Milk collection point': 'दूध संग्रह केंद्र', 'Animal hospital': 'पशु चिकित्सालय', 'Wedding and community hall': 'विवाह और सामुदायिक भवन',
  "Carpenter's workshop": 'बढ़ई की कार्यशाला', 'Books and uniforms': 'किताबें और वर्दी', 'Samosa and snacks': 'समोसा और नाश्ता',
  'Mobile recharge and photocopy': 'मोबाइल रिचार्ज और फोटोकॉपी', 'Cyber cafe': 'साइबर कैफ़े', 'Tent and wedding lights': 'टेंट और विवाह सजावट',
  'Jaggery making unit': 'गुड़ बनाने की इकाई', 'Cloth': 'कपड़ा', 'General store': 'जनरल स्टोर', 'Cycle repair': 'साइकिल मरम्मत', 'Chemist': 'दवा की दुकान',
  'Electrical repair': 'बिजली मरम्मत', 'Crockery': 'काँच और चीनी के बर्तन', 'Amrai Kheda railway station': 'अमराई खेड़ा रेलवे स्टेशन',
};
const EN_FIX = { 'Amrai Kheda railway station': 'Amrai Khera railway station', 'Chemist (health centre)': 'Chemist, health centre' };
const CELL_H = 128;

/** 8 Dec (bug bash 31, her call: "keep only the new cream boards"): the cream map boards on two posts ARE the shop's board wherever they exist.
 *  The plan (which signs get built, where, after the road-empty slide) is pure data, so the shop kit (src/kit/shopsPlace.js) and the
 *  signage atlas pass (src/signageReplace.js) can skip their own board at the same shop at source. Cached. */
let _plan = null;
/** 9 Dec, her yes: shops whose new framed board already exists lose the old cream board on posts, and the new board is installed instead (signageReplace builds it
 *  once mapSignAt stops matching). Her 2 examples (cloth shop SH-108, gas cylinder godown SH-045) approved 9 Dec, then applied to all 104 (list: mapSignsSwapped.json, read from the live game's signageReplace skip list). */
export const SWAP_TO_NEW = (() => { try { if (new URLSearchParams(globalThis.location?.search || '').get('signs') === 'old') return new Set(); } catch (e) { /* node */ } return new Set(SWAPPED); })(); // her yes 9 Dec: all shops whose new board exists (?signs=old shows the old cream boards again)
export function planMapSigns(data) {
  if (_plan) return _plan;
  const signs = data.objects.filter((o) => o.prefix === 'new_sign' && o.rect && !SWAP_TO_NEW.has(o.id)).map((o) => ({ en: o.name.replace(/^Signboard:\s*/, ''), o }));
  const skipped = [];
  const items = [], roadEmpty = [];
  for (const s of signs) {
    const hi = HI[s.en];
    if (!hi) { skipped.push(s.en); continue; }
    const w = s.o.rect.w, bh = Math.min(1.25, Math.max(0.8, w / 3.6));
    // removed 25 Nov: stood on road, her order (only when no slide clears; see ROAD_EMPTY_REMOVE)
    const r0 = s.o.rect, yaw0 = Math.atan2(r0.front[0], r0.front[1]), fx0 = Math.sin(yaw0), fz0 = Math.cos(yaw0), tx0 = fz0, tz0 = -fx0;
    const probes = [-1, -0.5, 0, 0.5, 1].map((k) => [r0.cx + tx0 * k * (w / 2 - 0.12), r0.cz + tz0 * k * (w / 2 - 0.12)]);
    let slide = roadEmptySlide(probes, fx0, fz0, ROAD_EMPTY_MAX_SLIDE, 0.6), side = 0;
    // 25 Nov (her order: move, never delete): the Crockery board (#114) sits between the cross road and the inner lane, so no slide along its own
    // front axis clears both. It is also slid sideways (along its board, away from the lane) by the smallest distance that clears, then back from the road.
    if (slide === null && s.o.id === 'new_sign#114') {
      for (let m = 0.05; m <= 3 && slide === null; m += 0.05) {
        const sl = roadEmptySlide(probes.map(([px, pz]) => [px + tx0 * m, pz + tz0 * m]), fx0, fz0, ROAD_EMPTY_MAX_SLIDE, 0.6);
        if (sl !== null) { slide = sl; side = m; }
      }
    }
    if (slide === null) { roadEmpty.push({ id: s.o.id, en: s.en, x: +r0.cx.toFixed(2), z: +r0.cz.toFixed(2), removed: true }); if (ROAD_EMPTY_REMOVE) continue; }
    const r = (slide || side) ? { ...r0, cx: r0.cx + fx0 * slide + tx0 * side, cz: r0.cz + fz0 * slide + tz0 * side } : r0;
    if (slide || side) roadEmpty.push({ id: s.o.id, en: s.en, from: [+r0.cx.toFixed(2), +r0.cz.toFixed(2)], to: [+r.cx.toFixed(2), +r.cz.toFixed(2)], slide: +slide.toFixed(2), side: +side.toFixed(2) });
    const yaw = Math.atan2(r.front[0], r.front[1]);
    items.push({ ...s, hi, en: EN_FIX[s.en] || s.en, w, bh, cw: Math.round(CELL_H * w / bh), r, yaw, fx: Math.sin(yaw), fz: Math.cos(yaw) });
  }
  _plan = { items, skipped, roadEmpty };
  return _plan;
}
/** The planned cream map board serving a shop board at (x, z) that faces (fx, fz), or null. Same facade: facing within ~60 deg, centres
 *  within 3 m (board width runs along the wall, the map board stands up to ~1.5 m off the facade), or 4.5 m when the shop name is the same. */
export const OLD_SIGNS = typeof location !== 'undefined' && /[?&]oldsigns=1/.test(location.search); // tools/sign-visibility-check.mjs --old: the pre-8-Dec behaviour, to prove the check is not blind
export function mapSignAt(data, x, z, fx, fz, name = '', maxD = 3) {
  if (!isNewLayout() || OLD_SIGNS) return null;
  const nm = String(name).toLowerCase(); let best = null, bd = 1e9;
  for (const it of planMapSigns(data).items) {
    if (it.fx * fx + it.fz * fz < 0.5) continue;
    const d = Math.hypot(it.r.cx - x, it.r.cz - z), same = nm && (it.en.toLowerCase() === nm || it.o.name.replace(/^Signboard:\s*/, '').toLowerCase() === nm);
    if ((d < maxD || (same && d < 4.5)) && d < bd) { bd = d; best = it; } // the same shop's name: the map board may stand up to 4.5 m along the frontage
  }
  return best;
}

export async function initMapSigns(scene, mapData) {
  if (typeof window === 'undefined' || !isNewLayout()) return null;
  await whenGateOpen();
  await new Promise((r) => setTimeout(r, 2500)); // after the Play gate, well clear of the first frames
  const data = mapData || (await import('../layout/mapData.json')).default;
  const { items, skipped, roadEmpty } = planMapSigns(data);
  // 8 Dec (bug bash 9 / 31): a board stood behind its shop's chajja slab or shutter box, which crossed it as a dark horizontal bar. Each board
  // (posts and all) steps forward along its own front until its back clears the shop's real front geometry in the board's height band.
  for (let i = 0; i < 200 && !SHOP_FRONTS.ready; i++) await new Promise((r) => setTimeout(r, 100));
  const pushed = [];
  if (!OLD_SIGNS) for (const it of items) { // a board standing at a shop but turned 5 to 40 deg off its facade cut the shop's corner: square it to the shop's own front
    for (const f of SHOP_FRONTS.list) {
      const dx = it.r.cx - f.x, dz = it.r.cz - f.z, xs = dx * Math.cos(f.ry) - dz * Math.sin(f.ry), zs = dx * Math.sin(f.ry) + dz * Math.cos(f.ry);
      if (xs < f.x0 - 0.3 || xs > f.x1 + 0.3 || zs < f.front - 1.2 || zs > f.front + 1.2) continue;
      let da = it.yaw - f.ry; da = Math.atan2(Math.sin(da), Math.cos(da));
      if (Math.abs(da) < 0.08 || Math.abs(da) > 0.7) continue;
      pushed.push({ id: it.o.id, en: it.en, squared: +(da * 57.3).toFixed(0) }); it.yaw = f.ry; it.fx = Math.sin(f.ry); it.fz = Math.cos(f.ry); it.r = { ...it.r, front: [it.fx, it.fz] }; break;
    }
  }
  for (const it of items) {
    const r = it.r, fx = it.fx, fz = it.fz, tx = fz, tz = -fx, cx = r.cx + fx * 0.1, cz = r.cz + fz * 0.1, back = cx * fx + cz * fz - 0.035, mid = cx * tx + cz * tz;
    let need = 0, by = null, topY = 0;
    for (const f of SHOP_FRONTS.list) { // the shop's real footprint in the board's height band, whichever way the shop faces (a side wall counts too)
      const nx = Math.sin(f.ry), nz = Math.cos(f.ry), ax = Math.cos(f.ry), az = -Math.sin(f.ry);
      const P = [[f.x0, f.back], [f.x1, f.back], [f.x0, f.front], [f.x1, f.front]].map(([xs, zs]) => [f.x + ax * xs + nx * zs, f.z + az * xs + nz * zs]);
      const lat = P.map((q) => q[0] * tx + q[1] * tz), dep = P.map((q) => q[0] * fx + q[1] * fz);
      if (Math.max(...lat) < mid - it.w / 2 + 0.05 || Math.min(...lat) > mid + it.w / 2 - 0.05) continue; // not behind/at this board
      const hi = Math.max(...dep), lo = Math.min(...dep);
      if (hi <= back || lo > back + 2) continue; // wholly behind the board, or beyond its 2 m front zone
      const d = hi + 0.05 - back; if (d > need) { need = d; by = f.name; topY = f.top || 0; }
    }
    if (need > 1.5 && !OLD_SIGNS) { // Jeweller, Cloth shop: the footprint test over-reads at a rotated corner. Take the largest step up to 1.5 m that keeps the posts off the road edge (not below 0.45 m)
      for (let st = 1.5; st >= 0.449; st -= 0.15) {
        const pr = [-1, -0.5, 0, 0.5, 1].map((k) => [r.cx + fx * st + tx * k * (it.w / 2 - 0.12), r.cz + fz * st + tz * k * (it.w / 2 - 0.12)]);
        if (roadEmptySlide(pr, fx, fz, 0, 0.3) !== null) { pushed.push({ id: it.o.id, en: it.en, by, m: +need.toFixed(2), reduced: +st.toFixed(2) }); need = st; break; }
      }
    }
    if (need > 1.5) { pushed.push({ id: it.o.id, en: it.en, by, m: +need.toFixed(2), skipped: 'more than 1.5 m' }); need = 0; if (topY > 0 && !OLD_SIGNS) { it.lift = Math.max(0, Math.min(0.9, topY + 0.08 - (3.05 - it.bh))); pushed.push({ id: it.o.id, en: it.en, lift: +it.lift.toFixed(2) }); } } // never walk a board across a lane or the road edge: lift it above the shutter box / slab instead
    if (need > 0 && !OLD_SIGNS) {
      const probes = [-1, -0.5, 0, 0.5, 1].map((k) => [r.cx + fx * need + tx * k * (it.w / 2 - 0.12), r.cz + fz * need + tz * k * (it.w / 2 - 0.12)]);
      const road = roadEmptySlide(probes, fx, fz, 0, 0.3) === null; // still clear of the drawn road edge? (0.3 m: her 25 Nov rule)
      it.rb = { ...r, cx: r.cx + fx * need, cz: r.cz + fz * need }; // built here; it.r (the map spot) stays what mapSignAt matches on
      pushed.push({ id: it.o.id, en: it.en, by, m: +need.toFixed(2), road });
    }
  }
  // shelf-pack the cells into one atlas
  const AW = 4096; let x = 0, y = 0;
  for (const it of items) { if (x + it.cw > AW) { x = 0; y += CELL_H; } it.ax = x; it.ay = y; x += it.cw; }
  let AH = 256; while (AH < y + CELL_H) AH *= 2;
  const cv = document.createElement('canvas'); cv.width = AW; cv.height = AH;
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const paint = () => {
    const g = cv.getContext('2d');
    g.fillStyle = '#d9cfae'; g.fillRect(0, 0, AW, AH); // also the blank paint the board's edges and back sample
    for (const it of items) {
      g.fillStyle = '#e8dfc2'; g.fillRect(it.ax, it.ay, it.cw, CELL_H);
      g.strokeStyle = '#3a2a22'; g.lineWidth = 4; g.strokeRect(it.ax + 5, it.ay + 5, it.cw - 10, CELL_H - 10);
      drawBilingual(g, it.hi, it.en, { x: it.ax + it.cw / 2, y: it.ay + 10, w: it.cw - 36, h: CELL_H - 20, fg: '#2a1f1a', fillFraction: 0.92 });
    }
    tex.needsUpdate = true;
  };
  paint();
  if (document.fonts) document.fonts.load('700 40px "Noto Sans Devanagari"').then(() => { paint(); }, () => {});
  const boardMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8, metalness: 0.03 }); boardMat.name = 's7_map_signs_atlas';

  const bPos = [], bUv = [], bNor = [], bIdx = [], pPos = [], pUv = [], pNor = [], pIdx = [], colliders = [];
  const box = (P, U, N, I, hw, hh, hd, cx, cy, cz, yaw, uvOf) => {
    const g = new THREE.BoxGeometry(hw * 2, hh * 2, hd * 2);
    const m = new THREE.Matrix4().makeRotationY(yaw).setPosition(cx, cy, cz);
    g.applyMatrix4(m);
    const base = P.length / 3, p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) { P.push(p.getX(i), p.getY(i), p.getZ(i)); N.push(n.getX(i), n.getY(i), n.getZ(i)); const t = uvOf(i, p, n, uv); U.push(t[0], t[1]); }
    for (const k of g.index.array) I.push(base + k);
    g.dispose();
  };
  let tris = 0;
  for (const it of items) {
    const r = it.rb || it.r, yaw = Math.atan2(r.front[0], r.front[1]);
    const fx = Math.sin(yaw), fz = Math.cos(yaw), tx = fz, tz = -fx; // front and tangent (board width) in world
    const bt = 3.05 + (it.lift || 0), bcy = bt - it.bh / 2, depthC = 0.1;
    const cx = r.cx + fx * depthC, cz = r.cz + fz * depthC;
    const u0 = (it.ax + 3) / AW, u1 = (it.ax + it.cw - 3) / AW, v1 = 1 - (it.ay + 3) / AH, v0 = 1 - (it.ay + CELL_H - 3) / AH;
    const blank = [(AW - 8) / AW, 1 - (AH - 8) / AH];
    // BoxGeometry face order: +x,-x,+y,-y,+z,-z (4 verts each); +z is the front, painted; the rest sample the blank paint
    box(bPos, bUv, bNor, bIdx, it.w / 2, it.bh / 2, 0.035, cx, bcy, cz, yaw, (i, p, n, uv) => {
      if (i >= 16 && i < 20) return [u0 + uv.getX(i) * (u1 - u0), v0 + uv.getY(i) * (v1 - v0)];
      return blank;
    });
    const ph = 0.07;
    for (const s of [-1, 1]) {
      const px = r.cx + tx * s * (it.w / 2 - 0.12), pz = r.cz + tz * s * (it.w / 2 - 0.12);
      box(pPos, pUv, pNor, pIdx, ph, (bt + 0.1) / 2, ph, px, (bt + 0.1) / 2, pz, yaw, (i, p, n) => (Math.abs(n.getX(i)) > Math.abs(n.getZ(i)) ? [p.getZ(i), p.getY(i)] : [p.getX(i), p.getY(i)]));
      colliders.push({ minX: px - 0.1, maxX: px + 0.1, minZ: pz - 0.1, maxZ: pz + 0.1 });
    }
    tris += 36;
  }
  const mk = (P, U, N, I, mat, name) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
    g.setIndex(I); g.computeBoundingSphere();
    const m = new THREE.Mesh(g, mat); m.name = name; m.castShadow = false; m.receiveShadow = true; m.userData.noAutoCollider = true; return m;
  };
  // 9 Dec (her order): the 9 shops that had no new board get her new artwork (inbox/New 9 shop signboards, atlas public/assets/signage-new9/new9.webp).
  // Only the face changes: the art plane (her plane size = board + 0.12 m see-through margin each side) sits 5 mm in front of the board face, same centre
  // and facing; the board and posts stay. One merged mesh, one draw call; the margin stays transparent (her frame and shadow are in the art).
  const aPos = [], aUv = [], aNor = [], aIdx = [], newArt = [];
  for (const it of items) {
    const a = NEW9[it.en]; if (!a) continue;
    const r = it.rb || it.r, yaw = Math.atan2(r.front[0], r.front[1]), fx = Math.sin(yaw), fz = Math.cos(yaw);
    const cx = r.cx + fx * (0.1 + 0.035 + 0.005), cz = r.cz + fz * (0.1 + 0.035 + 0.005), cy = 3.05 + (it.lift || 0) - it.bh / 2;
    const g = new THREE.PlaneGeometry(a.pw, a.ph); g.applyMatrix4(new THREE.Matrix4().makeRotationY(yaw).setPosition(cx, cy, cz));
    const base = aPos.length / 3, p = g.attributes.position, uv = g.attributes.uv;
    for (let k = 0; k < p.count; k++) { aPos.push(p.getX(k), p.getY(k), p.getZ(k)); aNor.push(fx, 0, fz); aUv.push(a.u0 + uv.getX(k) * (a.u1 - a.u0), a.v0 + uv.getY(k) * (a.v1 - a.v0)); }
    for (const k of g.index.array) aIdx.push(base + k);
    g.dispose(); newArt.push({ id: it.o.id, en: it.en, x: +cx.toFixed(2), z: +cz.toFixed(2), w: a.pw, h: a.ph });
  }
  const group = new THREE.Group(); group.name = 's7_map_signs';
  const boards = mk(bPos, bUv, bNor, bIdx, boardMat, 's7_map_signs_boards');
  if (aIdx.length) {
    const artTex = new THREE.TextureLoader().load(import.meta.env.BASE_URL + 'assets/signage-new9/new9.webp');
    artTex.colorSpace = THREE.SRGBColorSpace; artTex.anisotropy = 4;
    const artMat = new THREE.MeshStandardMaterial({ map: artTex, transparent: true, alphaTest: 0.02, depthWrite: false, roughness: 0.75, metalness: 0.03 }); artMat.name = 's7_map_signs_new9';
    const art = mk(aPos, aUv, aNor, aIdx, artMat, 's7_map_signs_new9'); art.renderOrder = 1; group.add(art);
  }
  const postMat = getTiledMaterial('wood', { tint: '#5a4636', roughness: 0.95 });
  const posts = mk(pPos, pUv, pNor, pIdx, postMat, 's7_map_signs_posts');
  posts.userData.colliderBoxes = colliders;
  group.add(boards, posts);
  scene.add(group);
  const report = { newArt, built: items.length, skipped, drawCalls: 2 + (aIdx.length ? 1 : 0), triangles: tris, atlas: [AW, AH], colliders: colliders.length, roadEmpty, pushed,
    boards: items.map((it) => ({ id: it.o.id, en: it.en, cx: (it.rb || it.r).cx + it.fx * 0.1, cy: 3.05 + (it.lift || 0) - it.bh / 2, cz: (it.rb || it.r).cz + it.fz * 0.1, ry: it.yaw, w: it.w, h: it.bh, front: 0.035 })) }; // board rectangles for tools/sign-visibility-check.mjs
  window.__s7mapsigns = report;
  return { group, report };
}
