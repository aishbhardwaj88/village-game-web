// TRIAL (2 Dec): replaces EVERY shop/place signboard with the new bilingual boards, each on its own physical slab.
// Hides the old atlas boards (s7_shop_signs) and the old post signs (s7_map_signs_*). Reads the old board's real yaw so
// nothing sits crooked. Extras (standee, hanging, projecting, side boards) are included. ~8 draw calls in all.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
const BASE = '/village-game-web/assets/signage-atlas/';
const COMPASS = { N: Math.PI, S: 0, E: Math.PI / 2, W: -Math.PI / 2 };
const KEEP_OLD = new Set(['SH-130', 'SH-131', 'SH-132']); // her 2 Dec call: general-store boards keep the old board until the dry-fruit photo is replaced
const OLD = ['s7_shop_signs', 's7_map_signs_boards', 's7_map_signs_posts'];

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
function wipeBox(mesh, cx, cz, ry, hw) {
  const post = mesh.name.startsWith('s7_map_signs'); if (post) hw += 1.2; const OUT = post ? 7 : 3.4; // collapse the old board/post triangles inside this board's box (along the wall hw, 1.6 m out front, 0.6 m behind)
  const g = mesh.geometry, pos = g.attributes.position; mesh.updateWorldMatrix(true, false); const v = new THREE.Vector3(); let hit = 0;
  const nx = Math.sin(ry), nz = Math.cos(ry), rx = Math.cos(ry), rz = -Math.sin(ry);
  const inside = (i) => { v.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld); const dx = v.x - cx, dz = v.z - cz, al = dx * rx + dz * rz, ou = dx * nx + dz * nz; return v.y > 0.3 && Math.abs(al) < hw && ou > -0.6 && ou < OUT; };
  const idx = g.index, nt = idx ? idx.count / 3 : pos.count / 3;
  for (let t = 0; t < nt; t++) { const i0 = idx ? idx.getX(t * 3) : t * 3; if (inside(i0)) { for (let k = 0; k < 3; k++) { const i = idx ? idx.getX(t * 3 + k) : t * 3 + k; pos.setXYZ(i, 0, -500, 0); } hit++; } }
  if (hit) { pos.needsUpdate = true; g.computeBoundingSphere(); } return hit;
}
async function run() {
  const [rows, man, atl] = await Promise.all(['rows.json', 'manifest.json', 'atlas.json'].map((f) => fetch(BASE + f).then((r) => r.json())));
  const scene = window.__dopaharScene || window.__dopahar.scene; const old = []; scene.traverse((o) => { if (OLD.includes(o.name)) old.push(o); });
  const shopOld = old.find((o) => o.name === 's7_shop_signs'); const faces = old.flatMap(oldFaces);
  const loader = new THREE.TextureLoader(); const pages = [];
  for (let i = 0; i < atl.pages; i++) { const t = loader.load(`${BASE}page${i}.webp`); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; pages.push(t); }
  const frAlu = [], frWood = [];
  const byPage = pages.map(() => ({ sign: [], glow: [] })), slabs = [];
  const quad = (key, w, h, M, glow = false) => {
    const c = atl.cells[key]; if (!c) return; const g = new THREE.PlaneGeometry(w, h), uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, c[1] + uv.getX(i) * (c[3] - c[1]), 1 - (c[4] - uv.getY(i) * (c[4] - c[2])));
    g.applyMatrix4(M); (glow ? byPage[c[0]].glow : byPage[c[0]].sign).push(g);
  };
  const q = new URLSearchParams(location.search).get('signids'); const ONLY = q ? new Set(q.split(',')) : null; const skipped = [];
  const rowById = new Map(rows.map((r) => [r.id, r])); const wipe = []; let n = 0, yawFixed = 0;
  for (const m of man.boards) {
    if (ONLY && !ONLY.has(m.id)) continue;
    if (KEEP_OLD.has(m.id)) { skipped.push(m.id + ' (kept old board on purpose)'); continue; }
    const r = rowById.get(m.id); if (!r) continue; const x = +r.x, z = +r.z, y = +r.y;
    const ry0 = COMPASS[r.facing[0]]; const found = realYaw(faces, x, y, z, ry0), ry = found.ry;  if (Math.abs(ry - ry0) > 0.02) yawFixed++;
    if (!found.face) { skipped.push(m.id + ' (no old board found here)'); continue; }
    const wiped = old.reduce((t, o) => t + wipeBox(o, x, z, ry, m.csv_width_m / 2 + 0.5), 0); if (!wiped) { skipped.push(m.id + ' (old board not found)'); continue; }
    const nv = new THREE.Vector3(Math.sin(ry), 0, Math.cos(ry)), rt = new THREE.Vector3(Math.cos(ry), 0, -Math.sin(ry));
    const at = (p, off = 0) => new THREE.Matrix4().makeRotationY(ry).setPosition(p.clone().addScaledVector(nv, off));
    const c0 = new THREE.Vector3(x, y, z);
    if (found.face) { const f = found.face, l = Math.hypot(f.nx, f.nz); c0.addScaledVector(nv, (f.x * f.nx + f.z * f.nz) / l - (x * nv.x + z * nv.z)); } // sit exactly on the old board's face
    if (m.id === 'SH-108') c0.y += 0.15; // cloth shop at 585.5,-75.9: the roof edge clipped the bottom of the frame (her 2 Dec note)
    const W = m.csv_width_m, H = m.csv_height_m, FW = 0.07; // proper board: dark backing + a real frame (wood or aluminium) around the art
    const box = (w, h, d, dx, dy, dz, list) => { const b = new THREE.BoxGeometry(w, h, d); b.translate(dx, dy, dz); b.applyMatrix4(at(c0, 0)); list.push(b); };
    box(W, H, 0.10, 0, 0, -0.04, slabs);
    const alu = m.material === 'tin' || m.material === 'plastic' || (m.material === 'vinyl' && (m.id.charCodeAt(m.id.length - 1) % 2 === 0)), fl = alu ? frAlu : frWood;
    box(W + 2 * FW, FW, 0.14, 0, H / 2 + FW / 2, -0.03, fl); box(W + 2 * FW, FW, 0.14, 0, -H / 2 - FW / 2, -0.03, fl);
    box(FW, H, 0.14, -W / 2 - FW / 2, 0, -0.03, fl); box(FW, H, 0.14, W / 2 + FW / 2, 0, -0.03, fl);
    quad(m.id, m.plane_width_m, m.plane_height_m, at(c0, 0.02));
    for (const e of m.extras) {
      const key = e.file.replace('signs/', '').replace('.webp', ''), k = e.kind, w = e.width_m, h = e.height_m, glow = !!e.emissive;
      if (k.startsWith('side-board')) {
        const s = k.endsWith('left') ? -1 : 1; const p = c0.clone().addScaledVector(rt, s * (m.plane_width_m / 2 + 0.15 + w / 2)); p.y += m.plane_height_m / 2 - h / 2;
        const sl2 = new THREE.BoxGeometry(w, h, 0.05); sl2.applyMatrix4(at(p, 0.025)); slabs.push(sl2); quad(key, w, h, at(p, 0.06));
      } else if (k === 'standee') {
        const p = new THREE.Vector3(x, h / 2, z).addScaledVector(nv, 1.2).addScaledVector(rt, m.plane_width_m / 2);
        quad(key, w, h, at(p, 0)); quad(key, w, h, new THREE.Matrix4().makeRotationY(ry + Math.PI).setPosition(p.clone().addScaledVector(nv, -0.02)));
      } else { // projecting / hanging: sticks out from the wall, readable from both sides
        const pole = h > w * 2; const p = new THREE.Vector3(x, pole ? 1.7 : y, z).addScaledVector(rt, m.plane_width_m / 2 - (pole ? 0.25 : 0.1)).addScaledVector(nv, pole ? 0.3 : 0.5 + w / 2);
        const a = pole ? ry : ry + Math.PI / 2; const M1 = new THREE.Matrix4().makeRotationY(a).setPosition(p), M2 = new THREE.Matrix4().makeRotationY(a + Math.PI).setPosition(p);
        quad(key, w, h, M1, glow); quad(key, w, h, M2, glow);
      }
    }
    n++;
  }
  const g = new THREE.Group(); g.name = 'signage_new'; scene.add(g);
  const add = (geos, mat, name) => { if (!geos.length) return; const me = new THREE.Mesh(mergeGeometries(geos), mat); me.name = name; me.receiveShadow = true; me.userData.noAutoCollider = true; g.add(me); };
  add(slabs, new THREE.MeshStandardMaterial({ color: 0x3a342c, roughness: 0.85 }), 'signage_new_slabs');
  add(frAlu, new THREE.MeshStandardMaterial({ color: 0xaab0b5, roughness: 0.45, metalness: 0.25 }), 'signage_new_alu');
  add(frWood, new THREE.MeshStandardMaterial({ color: 0x5b3c22, roughness: 0.8 }), 'signage_new_wood');
  byPage.forEach((p, i) => {
    add(p.sign, new THREE.MeshStandardMaterial({ map: pages[i], transparent: true, alphaTest: 0.1, roughness: 0.9, metalness: 0 }), `signage_new_p${i}`);
    add(p.glow, new THREE.MeshStandardMaterial({ map: pages[i], transparent: true, alphaTest: 0.1, roughness: 0.9, emissive: new THREE.Color(0x2bd16b), emissiveMap: pages[i], emissiveIntensity: 0.6 }), `signage_new_glow${i}`);
  });
  
  window.__signageReplace = { boards: n, skipped, drawCalls: g.children.length, yawFixed, old: old.map((o) => o.name), meshes: g.children.length };
}
let seen = 0;
const poll = setInterval(() => { const sc = window.__dopaharScene || (window.__dopahar && window.__dopahar.scene); if (!(sc && sc.getObjectByName('s7_shop_signs'))) return; seen++; if (sc.getObjectByName('s7_map_signs_boards') || seen > 25) { clearInterval(poll); run().catch((e) => { window.__signageReplace = { error: String(e) }; }); } }, 1000);
