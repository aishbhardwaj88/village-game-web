// TRIAL (2 Dec): replaces EVERY shop/place signboard with the new bilingual boards, each on its own physical slab.
// Hides the old atlas boards (s7_shop_signs) and the old post signs (s7_map_signs_*). Reads the old board's real yaw so
// nothing sits crooked. Extras (standee, hanging, projecting, side boards) are included. ~8 draw calls in all.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { mapSignAt, OLD_SIGNS } from './kit/mapSigns.js';
import MAPDATA from './layout/mapData.json' with { type: 'json' };
const BASE = '/village-game-web/assets/signage-atlas/';
const COMPASS = { N: Math.PI, S: 0, E: Math.PI / 2, W: -Math.PI / 2 };
// 8 Dec (bug bash 9, tools/sign-visibility-check.mjs): per-board fixes. Y: board centre height (the juice stall's board sits below the Footwear board's zone, not inside it);
// PUSH: metres the board stands proud of the old face (the bus shelter's roof lip crossed it); BZ-unit* boards are 8 % narrower so neighbours in the angled bazaar row do not overlap.
const Y_FIX = { 'SH-053': 1.3 }, PUSH = { 'SH-004': 0.35, 'PB-yard_dairy-dairy': 0.25 }, boardScale = (id) => (/^BZ-unit/.test(id) ? 0.92 : 1); // PB-yard_dairy-dairy: 8 Dec row 9 cell 9,-1 recheck found it 0.12-0.15 m covered by the dairy yard's own wall (hb_main, place_batches) - pushed 0.25 m clear
const DROP_EXTRA = new Set(['BZ-unit7_x2_side-board-right']); // unit 7's right side board hangs into unit 6's board zone: one board face per shop
const KEEP_OLD = new Set([]); // 2 Dec 2: SH-130/131/132 were redone without the dry-fruit photo, so nothing is kept any more
// Boards with no old board to replace: mounted flush on a free facade at the row position once the player is near enough for that area to exist.
const MOUNT = new Set(['PB-N03', 'PB-N04']); // her 2 Dec call: general-store boards keep the old board until the dry-fruit photo is replaced
// 8 Dec (bug bash 31, her call "keep only the new cream boards"): the cream map boards on two posts (src/kit/mapSigns.js) are NEW and are never
// wiped any more. A row whose shop has one is not built here at all (mapSignAt), and the shop kit no longer emits a facade board there either.
const OLD = OLD_SIGNS ? ['s7_shop_signs', 's7_map_signs_boards', 's7_map_signs_posts'] : ['s7_shop_signs'];

function oldFaces(mesh) { // horizontal-normal faces of the old merged boards, in world space
  const g = mesh.geometry, pos = g.attributes.position, idx = g.index; mesh.updateWorldMatrix(true, false);
  const m = mesh.matrixWorld, a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3();
  const out = [], tri = idx ? idx.count / 3 : pos.count / 3;
  for (let t = 0; t < tri; t++) {
    const i0 = idx ? idx.getX(t * 3) : t * 3, i1 = idx ? idx.getX(t * 3 + 1) : t * 3 + 1, i2 = idx ? idx.getX(t * 3 + 2) : t * 3 + 2;
    a.fromBufferAttribute(pos, i0).applyMatrix4(m); b.fromBufferAttribute(pos, i1).applyMatrix4(m); c.fromBufferAttribute(pos, i2).applyMatrix4(m);
    n.crossVectors(b.clone().sub(a), c.clone().sub(a)); const area = n.length() / 2; if (area < 0.02) continue; n.normalize();
    if (Math.abs(n.y) > 0.2) continue;
    out.push({ x: (a.x + b.x + c.x) / 3, y: (a.y + b.y + c.y) / 3, z: (a.z + b.z + c.z) / 3, nx: n.x, nz: n.z, area });
  }
  return out;
}
function realYaw(faces, x, y, z, ry0) {
  const cx = Math.sin(ry0), cz = Math.cos(ry0); let best = null;
  for (const f of faces) {
    if (Math.abs(f.x - x) > 2.5 || Math.abs(f.z - z) > 2.5 || Math.abs(f.y - y) > 1.2) continue;
    const l = Math.hypot(f.nx, f.nz); if (l < 0.5) continue; if ((f.nx * cx + f.nz * cz) / l < 0.75) continue;
    if (!best || f.area > best.area) best = f;
  }
  return best ? { ry: Math.atan2(best.nx, best.nz), face: best } : { ry: ry0, face: null };
}
function wipeBox(mesh, cx, cz, ry, hw, anyVert = false) {
  const post = mesh.name.startsWith('s7_map_signs'); if (post) hw += 1.2; const OUT = post ? 7 : 3.4; // collapse the old board/post triangles inside this board's box (along the wall hw, 1.6 m out front, 0.6 m behind)
  const g = mesh.geometry, pos = g.attributes.position; mesh.updateWorldMatrix(true, false); const v = new THREE.Vector3(); let hit = 0;
  const nx = Math.sin(ry), nz = Math.cos(ry), rx = Math.cos(ry), rz = -Math.sin(ry);
  const inside = (i) => { v.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld); const dx = v.x - cx, dz = v.z - cz, al = dx * rx + dz * rz, ou = dx * nx + dz * nz; return v.y > 0.3 && Math.abs(al) < hw && ou > -0.6 && ou < OUT; };
  const idx = g.index, nt = idx ? idx.count / 3 : pos.count / 3;
  for (let t = 0; t < nt; t++) { const i0 = idx ? idx.getX(t * 3) : t * 3; if (inside(i0) || (anyVert && (inside(idx ? idx.getX(t * 3 + 1) : t * 3 + 1) || inside(idx ? idx.getX(t * 3 + 2) : t * 3 + 2)))) { for (let k = 0; k < 3; k++) { const i = idx ? idx.getX(t * 3 + k) : t * 3 + k; pos.setXYZ(i, 0, -500, 0); } hit++; } }
  if (hit) { pos.needsUpdate = true; g.computeBoundingSphere(); } return hit;
}
// Fallback (2 Dec): tight box wipe on the other merged sign meshes. Box: along the wall hw, 0.4 m behind to 0.7 m out, height band hh around cy.
const MERGED = ['bazaar_signboards', 'shop_signboards', 's7_mapobjects_signs', 'wayfinding_signs', 'small_shops_signs',
  // 7 Dec: every other legacy sign layer that can sit behind/over a new board (two layers showed at once on cloth shop, puncture shop...). Vendor carts (vendorSigns.js) are NOT here: they are the new boards.
  'arm_frontage_signs', 'chauraha_edges_signs', 'gully_life_signs', 'main_road_frontage_signs', 'new_shop_signboards', 'milk_centre_sign', 'signboard', ...(OLD_SIGNS ? ['s7_map_signs', 's7_map_signs_atlas'] : [])];
const LEGACY_RE = /^(signboard(_\d+)?|shop_signboards\w*|bazaar_signboards\w*|small_shops_signs\w*|new_shop_signboards\w*|\w+_frontage_signs\w*|chauraha_edges_signs\w*|gully_life_signs\w*|milk_centre_sign\w*)$/;
const isLegacySign = (o) => o.isMesh && !o.isBatchedMesh && !o.isInstancedMesh && !o.name.startsWith('signage_new') && o.geometry && o.geometry.attributes && o.geometry.attributes.position && (MERGED.includes(o.name) || LEGACY_RE.test(o.name) || (o.material && !Array.isArray(o.material) && o.material.name === 'signboard') || OLD.includes(o.name));
function wipeTight(mesh, cx, cy, cz, ry, hw, hh) {
  const g = mesh.geometry; if (!g || !g.attributes.position) return 0; const pos = g.attributes.position; mesh.updateWorldMatrix(true, false);
  const v = new THREE.Vector3(), nx = Math.sin(ry), nz = Math.cos(ry), rx = Math.cos(ry), rz = -Math.sin(ry); let hit = 0;
  const inside = (i) => { v.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld); const dx = v.x - cx, dz = v.z - cz, al = dx * rx + dz * rz, ou = dx * nx + dz * nz; return Math.abs(al) < hw && ou > -0.4 && ou < 0.7 && Math.abs(v.y - cy) < hh; };
  const idx = g.index, nt = idx ? idx.count / 3 : pos.count / 3, I = (k) => (idx ? idx.getX(k) : k);
  for (let t = 0; t < nt; t++) { if (inside(I(t * 3)) && inside(I(t * 3 + 1)) && inside(I(t * 3 + 2))) { for (let k = 0; k < 3; k++) pos.setXYZ(I(t * 3 + k), 0, -500, 0); hit++; } }
  if (hit) { pos.needsUpdate = true; g.computeBoundingSphere(); } return hit;
}
// Centroid wipe (7 Dec): an old board can be WIDER than the new one (4.9 m navy map board behind a 2.9 m new board), so the all-three-vertices test of wipeTight leaves it standing. A triangle goes when its centroid is inside the box (0.5 m behind to 1 m in front of the row, hh around cy).
function wipeCentroid(mesh, cx, cy, cz, ry, hw, hh) {
  const g = mesh.geometry, pos = g.attributes.position; mesh.updateWorldMatrix(true, false);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), nx = Math.sin(ry), nz = Math.cos(ry), rx = Math.cos(ry), rz = -Math.sin(ry);
  const idx = g.index, nt = idx ? idx.count / 3 : pos.count / 3, I = (k) => (idx ? idx.getX(k) : k); let hit = 0;
  for (let t = 0; t < nt; t++) {
    const i0 = I(t * 3), i1 = I(t * 3 + 1), i2 = I(t * 3 + 2); if (pos.getY(i0) < -400) continue; // already wiped
    a.fromBufferAttribute(pos, i0).applyMatrix4(mesh.matrixWorld); b.fromBufferAttribute(pos, i1).applyMatrix4(mesh.matrixWorld); c.fromBufferAttribute(pos, i2).applyMatrix4(mesh.matrixWorld);
    const mx = (a.x + b.x + c.x) / 3, my = (a.y + b.y + c.y) / 3, mz = (a.z + b.z + c.z) / 3, dx = mx - cx, dz = mz - cz, al = dx * rx + dz * rz, ou = dx * nx + dz * nz;
    if (Math.abs(al) < hw && ou > -0.5 && ou < 1.0 && Math.abs(my - cy) < hh) { pos.setXYZ(i0, 0, -500, 0); pos.setXYZ(i1, 0, -500, 0); pos.setXYZ(i2, 0, -500, 0); hit++; }
  }
  if (hit) { pos.needsUpdate = true; g.computeBoundingSphere(); } return hit;
}
// 8 Dec (bug bash 29: the Health Sub-Centre board was half behind its parapet and verandah slab; chakki, ration, post office, gurudwara the same):
// a board must be fully visible from the street. Rays from 15 points on its face go straight out 2 m and to a viewer's eye (1.6 m high, 6 m out);
// anything within 2 m in front blocks it (0.3 m for viewers 30 deg to the side). A blocked board is lifted (0.1 m steps, up to 1.6 m: a board on
// a parapet sits on top of it) or else stepped forward (up to 1.2 m), whichever clears first. People, animals, vehicles and the shops' own LOD blocks
// (s7_shops: its boards were designed above the chajja) are not obstacles. Same rule as tools/sign-visibility-check.mjs.
const DYN = /people|character|charpaint|cattle|buffalo|cow|bull|monkey|pigeon|bird|dog|vehicle|shadow|blob|scooter|jeep|bullock|player|capsule|crowd|npc|goat|hen|chicken|cat_|cyclist|rider|tractor|bus_|train|^s7_shops_|^signage_new|sky|water|grass|crop|cane|sarson|wheat|field/i;
const SETTLE = typeof location !== 'undefined' && /[?&]signsettle=1/.test(location.search); // 8 Dec: off by default, its raycasts stalled zone streaming in the check run; unverified
let obstacles = null; const _ray = new THREE.Raycaster(), _hits = [];
function obstacleList(scene) { // plain meshes + every visible instance of every batched mesh, with world bounding spheres (built once per pass)
  if (obstacles) return obstacles; obstacles = []; const M = new THREE.Matrix4(), S = new THREE.Sphere();
  scene.traverse((o) => { if (!o.isMesh || !o.geometry || DYN.test(o.name) || DYN.test((o.parent && o.parent.name) || '') || DYN.test((!Array.isArray(o.material) && o.material && o.material.name) || '')) return;
    for (let p = o; p; p = p.parent) if (!p.visible) return; o.updateWorldMatrix(true, false);
    if (o.isBatchedMesh) {
      const info = o._instanceInfo || [];
      for (let i = 0; i < info.length; i++) { const ii = info[i]; if (!ii || !ii.active || !ii.visible) continue;
        const mw = o.getMatrixAt(i, new THREE.Matrix4()).premultiply(o.matrixWorld); o.getBoundingSphereAt(ii.geometryIndex, S); const sp = S.clone().applyMatrix4(mw);
        obstacles.push({ bm: o, gid: ii.geometryIndex, mw, sp }); }
    } else if (!o.isInstancedMesh) { const g = o.geometry; if (!g.boundingSphere) g.computeBoundingSphere(); if (!g.boundingSphere) return; obstacles.push({ o, sp: g.boundingSphere.clone().applyMatrix4(o.matrixWorld) }); }
    else { const g = o.geometry; if (!g.boundingSphere) g.computeBoundingSphere(); for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, M); const mw = M.clone().premultiply(o.matrixWorld); obstacles.push({ inst: o, mw, sp: g.boundingSphere.clone().applyMatrix4(mw) }); } }
  });
  return obstacles;
}
const _proxy = new THREE.Mesh(new THREE.BufferGeometry()); _proxy.matrixAutoUpdate = false;
function rayOne(ob, hits) { // raycast one obstacle (a batched or instanced instance goes through a proxy mesh with its own world matrix)
  if (ob.o) { ob.o.raycast(_ray, hits); return; }
  const src = ob.bm || ob.inst, g = _proxy.geometry; g.index = src.geometry.index; g.attributes = src.geometry.attributes; _proxy.material = src.material;
  if (ob.bm) { const gi = ob.bm._geometryInfo[ob.gid]; g.setDrawRange(gi.start, gi.count); g.boundingBox = ob.bm.getBoundingBoxAt(ob.gid, g.boundingBox || new THREE.Box3()); g.boundingSphere = ob.bm.getBoundingSphereAt(ob.gid, g.boundingSphere || new THREE.Sphere()); }
  else { g.setDrawRange(0, Infinity); if (!src.geometry.boundingBox) src.geometry.computeBoundingBox(); g.boundingBox = src.geometry.boundingBox; g.boundingSphere = src.geometry.boundingSphere; }
  _proxy.matrixWorld.copy(ob.mw); _proxy.raycast(_ray, hits);
  g.index = null; g.attributes = {}; g.boundingBox = null; g.boundingSphere = null;
}
function blockedAt(scene, c, ry, W, H) {
  const nx = Math.sin(ry), nz = Math.cos(ry), rx = Math.cos(ry), rz = -Math.sin(ry); let n = 0;
  const near = obstacleList(scene).filter((ob) => ob.sp.center.distanceTo(c) < ob.sp.radius + W + 7);
  if (!near.length) return 0;
  const eyes = [[0, 2], [-1, 0.3], [1, 0.3]].map(([s, lim]) => ({ p: new THREE.Vector3(c.x + nx * 6 + rx * s * 3.46, 1.6, c.z + nz * 6 + rz * s * 3.46), lim }));
  const from = new THREE.Vector3(), to = new THREE.Vector3(), d = new THREE.Vector3(), out = new THREE.Vector3(nx, 0, nz);
  for (let a = 0; a < 5; a++) for (let v = 0; v < 3; v++) {
    const al = (-0.4 + a * 0.2) * W, up = (-0.3 + v * 0.3) * H; to.set(c.x + rx * al + nx * 0.03, c.y + up, c.z + rz * al + nz * 0.03);
    for (const { p, lim } of [{ p: to.clone().addScaledVector(out, 2.2), lim: 2 }, ...eyes]) {
      from.copy(p); d.subVectors(to, from); const L = d.length(); d.divideScalar(L); const along = -(d.x * nx + d.z * nz); if (along <= 0.05) continue;
      _ray.set(from, d); _ray.near = Math.max(0, L - lim / along); _ray.far = L - 0.05 / along; _hits.length = 0;
      for (const ob of near) { rayOne(ob, _hits); if (_hits.length) break; }
      if (_hits.length) n++;
    }
  }
  return n;
}
function settle(scene, c0, ry, W, H, log) { // lift, else step forward, until no ray is blocked; c0 is moved in place
  const b0 = blockedAt(scene, c0, ry, W, H); if (!b0) return 0;
  const nv = new THREE.Vector3(Math.sin(ry), 0, Math.cos(ry));
  for (let k = 1; k <= 16; k++) { const c = c0.clone(); c.y += k * 0.1; if (!blockedAt(scene, c, ry, W, H)) { c0.copy(c); log.push(`lifted ${(k * 0.1).toFixed(1)} m`); return k; } }
  for (let k = 1; k <= 12; k++) { const c = c0.clone().addScaledVector(nv, k * 0.1); if (!blockedAt(scene, c, ry, W, H)) { c0.copy(c); log.push(`forward ${(k * 0.1).toFixed(1)} m`); return k; } }
  log.push(`still blocked (${b0} rays)`); return -1;
}
const placedBoxes = []; const sweptAt = new WeakMap(); // every placed board (centre, yaw, size) + mesh -> boards count already swept
// Duplicate sweep (7 Dec): wipe EVERY legacy sign triangle sitting inside any placed new board's box, whichever system built it and however late its zone streamed in. Returns triangles removed.
function sweepLegacy(scene) {
  let hit = 0; scene.traverse((o) => {
    if (!isLegacySign(o) || sweptAt.get(o) === placedBoxes.length) return; sweptAt.set(o, placedBoxes.length);
    for (const b of placedBoxes) hit += wipeCentroid(o, b.cx, b.cy, b.cz, b.ry, Math.max(b.hw, 2.6), b.hh + 0.2);
  }); return hit;
}
const tagHas = (o, id) => { const t = o.userData && o.userData.oldSignId; if (!t) return false; return (Array.isArray(t) ? t : String(t).split(',')).some((s) => String(s).trim() === id); };
async function run() {
  const [rows, man, atl] = await Promise.all(['rows.json', 'manifest.json', 'atlas.json'].map((f) => fetch(BASE + f).then((r) => r.json())));
  const scene = window.__dopaharScene || window.__dopahar.scene; const old = []; scene.traverse((o) => { if (OLD.includes(o.name)) old.push(o); });
  const shopOld = old.find((o) => o.name === 's7_shop_signs'); const faces = old.flatMap(oldFaces);
  const loader = new THREE.TextureLoader(); const pages = [];
  for (let i = 0; i < atl.pages; i++) { const t = loader.load(`${BASE}page${i}.webp`); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; pages.push(t); }
  const lists = () => ({ slabs: [], frAlu: [], frWood: [], byPage: pages.map(() => ({ sign: [], glow: [] })) });
  const L0 = lists(), placedIds = new Set();
  const quad = (L, key, w, h, M, glow = false) => {
    const c = atl.cells[key]; if (!c) return; const g = new THREE.PlaneGeometry(w, h), uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, c[1] + uv.getX(i) * (c[3] - c[1]), 1 - (c[4] - uv.getY(i) * (c[4] - c[2])));
    g.applyMatrix4(M); (glow ? L.byPage[c[0]].glow : L.byPage[c[0]].sign).push(g);
  };
  // One new board (slab + frame + art quad + extras) into the geometry lists L. c0 = board centre, ry = yaw, bx/bz = base for standee/projecting extras, sc = size scale.
  function buildBoard(L, m, c0, ry, bx, bz, sc) {
    const nv = new THREE.Vector3(Math.sin(ry), 0, Math.cos(ry)), rt = new THREE.Vector3(Math.cos(ry), 0, -Math.sin(ry));
    const at = (p, off = 0) => new THREE.Matrix4().makeRotationY(ry).setPosition(p.clone().addScaledVector(nv, off));
    const W = m.csv_width_m * sc, H = m.csv_height_m * sc, PW = m.plane_width_m * sc, PH = m.plane_height_m * sc, FW = 0.07; // proper board: dark backing + a real frame (wood or aluminium) around the art
    const box = (w, h, d, dx, dy, dz, list) => { const b = new THREE.BoxGeometry(w, h, d); b.translate(dx, dy, dz); b.applyMatrix4(at(c0, 0)); list.push(b); };
    box(W, H, 0.10, 0, 0, -0.04, L.slabs);
    const alu = m.material === 'tin' || m.material === 'plastic' || (m.material === 'vinyl' && (m.id.charCodeAt(m.id.length - 1) % 2 === 0)), fl = alu ? L.frAlu : L.frWood;
    box(W + 2 * FW, FW, 0.14, 0, H / 2 + FW / 2, -0.03, fl); box(W + 2 * FW, FW, 0.14, 0, -H / 2 - FW / 2, -0.03, fl);
    box(FW, H, 0.14, -W / 2 - FW / 2, 0, -0.03, fl); box(FW, H, 0.14, W / 2 + FW / 2, 0, -0.03, fl);
    quad(L, m.id, PW, PH, at(c0, 0.02));
    for (const e of m.extras) {
      const key = e.file.replace('signs/', '').replace('.webp', ''), k = e.kind; if (DROP_EXTRA.has(key) && !OLD_SIGNS) continue; const w = e.width_m, h = e.height_m, glow = !!e.emissive;
      if (k.startsWith('side-board')) {
        const s = k.endsWith('left') ? -1 : 1; const p = c0.clone().addScaledVector(rt, s * (PW / 2 + 0.15 + w / 2)); p.y += PH / 2 - h / 2;
        const sl2 = new THREE.BoxGeometry(w, h, 0.05); sl2.applyMatrix4(at(p, 0.025)); L.slabs.push(sl2); quad(L, key, w, h, at(p, 0.06));
      } else if (k === 'standee') {
        const p = new THREE.Vector3(bx, h / 2, bz).addScaledVector(nv, 1.2).addScaledVector(rt, PW / 2);
        quad(L, key, w, h, at(p, 0)); quad(L, key, w, h, new THREE.Matrix4().makeRotationY(ry + Math.PI).setPosition(p.clone().addScaledVector(nv, -0.02)));
      } else { // projecting / hanging: sticks out from the wall, readable from both sides
        const pole = h > w * 2; const p = new THREE.Vector3(bx, pole ? 1.7 : c0.y, bz).addScaledVector(rt, Math.max(PW, W) / 2 + FW + (pole ? 0.35 : 0.12)) /* 8 Dec: beside the board, never across its face (it covered the board's end) */.addScaledVector(nv, pole ? 0.3 : 0.5 + w / 2);
        const a = pole ? ry : ry + Math.PI / 2; const M1 = new THREE.Matrix4().makeRotationY(a).setPosition(p), M2 = new THREE.Matrix4().makeRotationY(a + Math.PI).setPosition(p);
        quad(L, key, w, h, M1, glow); quad(L, key, w, h, M2, glow);
      }
    }
  }
  const q = new URLSearchParams(location.search).get('signids'); const ONLY = q ? new Set(q.split(',')) : null; const skipped = [];
  const rowById = new Map(rows.map((r) => [r.id, r])); const pending = new Map(); let n = 0, yawFixed = 0; const byMap = [], settled = [];
  for (const m of man.boards) {
    if (ONLY && !ONLY.has(m.id)) continue;
    if (KEEP_OLD.has(m.id)) { skipped.push(m.id + ' (kept old board on purpose)'); continue; }
    const r = rowById.get(m.id); if (!r) continue; const x = +r.x, z = +r.z, y = Y_FIX[m.id] ?? +r.y;
    const ry0 = COMPASS[r.facing[0]];
    const ms = mapSignAt(MAPDATA, x, z, Math.sin(ry0), Math.cos(ry0), r.place); if (ms) { skipped.push(`${m.id} (cream map board ${ms.o.id} is this shop's sign)`); byMap.push(m.id); continue; } const found = realYaw(faces, x, y, z, ry0), ry = found.ry;  if (Math.abs(ry - ry0) > 0.02) yawFixed++;
    if (!found.face) { skipped.push(m.id + ' (no old board found here)'); pending.set(m.id, { m, r, face: null }); continue; }
    let wiped = old.reduce((t, o) => t + wipeBox(o, x, z, ry, m.csv_width_m / 2 + 0.5), 0);
    // stragglers: the first-vertex test misses boards whose triangles start outside the box (or a neighbour's box already took them). Retry: any vertex, 0.5 m wider.
    if (!wiped) wiped = old.reduce((t, o) => t + wipeBox(o, x, z, ry, m.csv_width_m / 2 + 1.0, true), 0);
    if (!wiped) { skipped.push(m.id + ' (old board not found)'); pending.set(m.id, { m, r, face: found.face, ry }); continue; }
    const nv = new THREE.Vector3(Math.sin(ry), 0, Math.cos(ry));
    const c0 = new THREE.Vector3(x, y, z);
    if (found.face) { const f = found.face, l = Math.hypot(f.nx, f.nz); c0.addScaledVector(nv, (f.x * f.nx + f.z * f.nz) / l - (x * nv.x + z * nv.z)); } // sit exactly on the old board's face
    if (PUSH[m.id]) c0.addScaledVector(nv, PUSH[m.id]);
    if (m.id === 'SH-108') c0.y += 0.15; // cloth shop at 585.5,-75.9: the roof edge clipped the bottom of the frame (her 2 Dec note)
    if (SETTLE && !OLD_SIGNS) { const lg = []; settle(scene, c0, ry, m.csv_width_m, m.csv_height_m, lg); if (lg.length) settled.push(`${m.id} ${lg[0]}`); }
    const bs = boardScale(m.id); buildBoard(L0, m, c0, ry, x, z, bs); placedIds.add(m.id); placedBoxes.push({ id: m.id, cx: c0.x, cy: c0.y, cz: c0.z, ry, hw: m.csv_width_m * bs / 2 + 0.5, hh: m.csv_height_m * bs / 2 + 0.45, w: m.csv_width_m * bs, h: m.csv_height_m * bs });
    n++;
  }
  const g = new THREE.Group(); g.name = 'signage_new'; scene.add(g);
  const M = {
    slab: new THREE.MeshStandardMaterial({ color: 0x3a342c, roughness: 0.85 }),
    alu: new THREE.MeshStandardMaterial({ color: 0xaab0b5, roughness: 0.45, metalness: 0.25 }),
    wood: new THREE.MeshStandardMaterial({ color: 0x5b3c22, roughness: 0.8 }),
    sign: pages.map((t) => new THREE.MeshStandardMaterial({ map: t, transparent: true, alphaTest: 0.1, roughness: 0.9, metalness: 0 })),
    glow: pages.map((t) => new THREE.MeshStandardMaterial({ map: t, transparent: true, alphaTest: 0.1, roughness: 0.9, emissive: new THREE.Color(0x2bd16b), emissiveMap: t, emissiveIntensity: 0.6 })),
  };
  const add = (geos, mat, name) => { if (!geos.length) return; const me = new THREE.Mesh(mergeGeometries(geos), mat); me.name = name; me.receiveShadow = false; /* 7 Dec: a roof-lip or wire shadow showed as a dark bar through the text */ me.userData.noAutoCollider = true; g.add(me); };
  const flush = (L, sfx) => { // one merged mesh per material per batch (main run = no suffix, fallback passes = _fbN)
    add(L.slabs, M.slab, 'signage_new_slabs' + sfx); add(L.frAlu, M.alu, 'signage_new_alu' + sfx); add(L.frWood, M.wood, 'signage_new_wood' + sfx);
    L.byPage.forEach((p, i) => { add(p.sign, M.sign[i], `signage_new_p${i}${sfx}`); add(p.glow, M.glow[i], `signage_new_glow${i}${sfx}`); });
  };
  flush(L0, '');
  const fallback = { placed: [], tagged: [], untagged: [], wiped: [], pending: [] };
  window.__signageReplace = { boards: n, skipped, drawCalls: g.children.length, yawFixed, old: old.map((o) => o.name), meshes: g.children.length, fallback, byMap, settled, placed: placedBoxes }; // placed: board rectangles for tools/sign-visibility-check.mjs

  // ---- Fallback for skipped boards (2 Dec). Tagged old objects (userData.oldSignId) are hidden and the new board snaps to their front face;
  // merged sign meshes (MERGED) get a tight wipe at the row; with neither, the board sits at the row position 0.05 m proud.
  const hidden = new WeakSet();
  const findTagged = (id) => { const hits = []; scene.traverse((o) => { if (o !== g && !o.name.startsWith('signage_new') && tagHas(o, id)) hits.push(o); }); return hits; };
  const hideTagged = () => { scene.traverse((o) => { const t = o.userData && o.userData.oldSignId; if (!t || hidden.has(o) || o.name.startsWith('signage_new')) return; const ids = (Array.isArray(t) ? t : String(t).split(',')).map((v) => String(v).trim()); if (ids.some((v) => placedIds.has(v))) { o.visible = false; hidden.add(o); } }); };
  let pass = 0;
  const runFallback = (final) => {
    pass++; const L = lists(); let added = 0; obstacles = null; // streamed-in zones bring new obstacles
    const merged = []; scene.traverse((o) => { if (o.isMesh && (MERGED.includes(o.name) || /^(signboard_\d+|shop_signboards\w*|bazaar_signboards\w*|small_shops_signs\w*)$/.test(o.name))) merged.push(o); }); // 2 Dec 2: the build merges these into village_static_merged under the names signboard_N
    const mfaces = merged.flatMap(oldFaces);
    for (const [id, p] of pending) {
      const { m, r } = p, x = +r.x, y = Y_FIX[id] ?? +r.y, z = +r.z; let ry = p.face ? p.ry : COMPASS[r.facing[0]];
      let nv = new THREE.Vector3(Math.sin(ry), 0, Math.cos(ry)), rt = new THREE.Vector3(Math.cos(ry), 0, -Math.sin(ry));
      const tagged = findTagged(id); let c0, sc = 1;
      if (!tagged.length && !p.face) { const rf = realYaw(mfaces, x, y, z, ry); if (rf.face && Math.abs(rf.ry - ry) > 0.02) { ry = rf.ry; nv = new THREE.Vector3(Math.sin(ry), 0, Math.cos(ry)); rt = new THREE.Vector3(Math.cos(ry), 0, -Math.sin(ry)); } } // merged sign meshes (the angled welcome gate): use the real face yaw, not the compass letter
      if (tagged.length) {
        // snap only to tagged objects whose box is local to this row (a holder tagged with many ids spans many boards: hide it, but place at the row)
        const bb = new THREE.Box3(); for (const o of tagged) { o.updateWorldMatrix(true, true); const b1 = new THREE.Box3().setFromObject(o), c1 = b1.getCenter(new THREE.Vector3()), s1 = b1.getSize(new THREE.Vector3());
          if (!b1.isEmpty() && Math.hypot(c1.x - x, c1.z - z) < 3 && Math.max(s1.x, s1.z) < Math.max(3 * m.csv_width_m, m.csv_width_m + 2)) bb.union(b1); }
        if (bb.isEmpty()) bb.setFromCenterAndSize(new THREE.Vector3(x, y, z).addScaledVector(nv, 0.01), new THREE.Vector3(Math.abs(rt.x) * m.csv_width_m + Math.abs(nv.x) * 0.1, m.csv_height_m, Math.abs(rt.z) * m.csv_width_m + Math.abs(nv.z) * 0.1));
        const ctr = bb.getCenter(new THREE.Vector3()), sz = bb.getSize(new THREE.Vector3());
        const depth = Math.abs(nv.x) * sz.x + Math.abs(nv.z) * sz.z, wid = Math.abs(rt.x) * sz.x + Math.abs(rt.z) * sz.z;
        if (wid > m.csv_width_m && wid < m.csv_width_m * 3) sc = Math.min(wid / m.csv_width_m, 1.5); // grow to the old width if sensible, never past 1.5x csv
        // flat board (< 0.4 m deep): slab back sits where the old board's back was; thick object (kiosk, gate): slab back on its front face
        const off = depth < 0.4 ? -depth / 2 + 0.09 : depth / 2 + 0.09;
        c0 = ctr.clone().addScaledVector(nv, off); c0.y = y >= bb.min.y && y <= bb.max.y ? y : ctr.y;
        for (const o of tagged) { o.visible = false; hidden.add(o); }
        fallback.tagged.push(id);
      } else {
        const wiped = merged.reduce((t, o) => t + wipeTight(o, x, y, z, ry, m.csv_width_m / 2 + 0.15, m.csv_height_m / 2 + 0.25), 0);
        const cam = window.__dopaharCamera, near = cam && Math.hypot(cam.position.x - x, cam.position.z - z) < 70;
        if (!wiped && !(MOUNT.has(id) && near)) continue; // wait: a tag or a streamed-in merged mesh may still appear (MOUNT boards wait until the area is near)
        if (wiped) fallback.wiped.push(id); else fallback.untagged.push(id);
        c0 = new THREE.Vector3(x, y, z);
        if (p.face) { const f = p.face, l = Math.hypot(f.nx, f.nz); c0.addScaledVector(nv, (f.x * f.nx + f.z * f.nz) / l - (x * nv.x + z * nv.z)); } // straggler: the old face plane is known
        c0.addScaledVector(nv, 0.05);
      }
      sc *= boardScale(id);
      if (PUSH[id]) c0.addScaledVector(nv, PUSH[id]);
      if (SETTLE && !OLD_SIGNS) { const lg = []; settle(scene, c0, ry, m.csv_width_m * sc, m.csv_height_m * sc, lg); if (lg.length) settled.push(`${id} ${lg[0]}`); }
      buildBoard(L, m, c0, ry, c0.x, c0.z, sc); placedIds.add(id); pending.delete(id); placedBoxes.push({ id, cx: c0.x, cy: c0.y, cz: c0.z, ry, hw: m.csv_width_m / 2 * sc + 0.5, hh: m.csv_height_m / 2 + 0.45, w: m.csv_width_m * sc, h: m.csv_height_m * sc }); fallback.placed.push(id); added++;
    }
    if (added) flush(L, '_fb' + pass);
    hideTagged(); // late-streamed tagged copies of any placed board
    fallback.swept = (fallback.swept || 0) + sweepLegacy(scene);
    fallback.pending = [...pending.keys()];
    window.__signageReplace.drawCalls = window.__signageReplace.meshes = g.children.length;
  };
  runFallback(false); let ticks = 0; // runFallback also sweeps legacy sign layers (every placed board, every streamed-in mesh)
  // 2 Dec 2: zones stream in as the player walks, so keep retrying every 6 s for as long as boards are pending (never place a board with no old board behind it)
  const fbTimer = setInterval(() => { ticks++; try { runFallback(false); } catch (e) { fallback.error = String(e); } if (ticks % 5 === 0) hideTagged(); }, 6000);
}
let seen = 0;
const poll = setInterval(() => { const sc = window.__dopaharScene || (window.__dopahar && window.__dopahar.scene); if (!(sc && sc.getObjectByName('s7_shop_signs'))) return; seen++; if (sc.getObjectByName('s7_map_signs_boards') || seen > 25) { clearInterval(poll); run().catch((e) => { window.__signageReplace = { error: String(e) }; }); } }, 1000);
