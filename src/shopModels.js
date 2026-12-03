// 3 Dec stage 1 (art director: place the downloaded 3D models). World-side placement of the real models that are NOT shop stock: door mats and straw mats at the houses,
// a bag on a doorstep, a clothesline in a yard, and the school bags at the school gate and the classroom door. (Shop-front props, mannequins, airers, tractor tyres and
// shop door mats live in src/kit/shopsStock.js, inside the shop designs.) Every piece is read from the model files loaded by src/shopItems.js, merged into a handful of
// chunk meshes that share ONE material (the shop model atlas), so the whole village costs a few draw calls, only the chunks near the camera are drawn, nothing casts a
// shadow, no light is added. Pure planning functions (planHouseProps, planSchoolProps) are separate so tools can test them without a browser.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { realGeo, realCount, shopModelMaterial } from './shopItems.js';

const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const CHUNK = 200, SHOW_M = 170; // chunk grid (m) and the distance inside which a chunk is drawn
const TINTS = [[1, 1, 1], [0.92, 0.95, 1], [1, 0.94, 0.9], [0.95, 1, 0.94]];

/** a point `lx` along the house front, `lz` out from its centre (house local metres) -> world x, z (same frame as src/kit/newHouseSites.js) */
const frontPoint = (h, lx, lz) => { const s = Math.sin(h.ry), c = Math.cos(h.ry); return { x: h.x + lx * c + lz * s, z: h.z - lx * s + lz * c }; };
/** is world (x, z) inside the footprint rect r {x, z, ry, w, d} grown by m? */
const inRect = (r, x, z, m) => { const s = Math.sin(r.ry), c = Math.cos(r.ry), dx = x - r.x, dz = z - r.z, lx = dx * c - dz * s, lz = dx * s + dz * c; return Math.abs(lx) < r.w / 2 + m && Math.abs(lz) < r.d / 2 + m; };

/**
 * Sites for the houses. houses = NEW_HOUSES entries { x, z, ry, w, d, fz, dx0, dx1, stepD, noStrip }, roads = { clearance(x, z) }, avoid = extra footprint rects (shops).
 * Returns [{ kind, v, x, y, z, ry, s }]. Nothing within 0.6 m + half its size of a road band (the game's PROP_MIN_ROAD rule), none inside any house or shop footprint (grown by the prop's radius).
 */
export function planHouseProps(houses, roads, avoid = []) {
  const out = [], blocked = (x, z, m, self) => houses.some((o, j) => j !== self && inRect(o, x, z, m)) || avoid.some((a) => inRect(a, x, z, m)) || (roads && roads.clearance(x, z) < 0.6 + m * 0.5);
  houses.forEach((h, i) => {
    if (h.dx0 == null) return;
    const r = (k) => hash(i * 5.3 + k * 2.9 + 7700), dc = (h.dx0 + h.dx1) / 2, onStep = (h.stepD || 0) >= 0.7;
    // door mat: on the step platform when there is one, else on the ground at the foot of the door
    if (r(0) < 0.4 && realCount('doormat')) {
      const lz = onStep ? h.fz + Math.min(0.55, h.stepD * 0.5) : h.fz + 0.5, p = frontPoint(h, dc + (r(1) - 0.5) * 0.2, lz);
      if (!blocked(p.x, p.z, 0.4, i)) out.push({ kind: 'doormat', v: i, x: p.x, y: onStep ? 0.45 + 0.012 : 0.012, z: p.z, ry: h.ry + (r(2) - 0.5) * 0.2, s: 1 });
    }
    // straw mat (flat or rolled) in the side yard, beside the house wall (the front yard is the gali, so it is mostly too narrow)
    if (r(3) < 0.12 && realCount('strawMat')) {
      const sd = r(4) < 0.5 ? -1 : 1, p = frontPoint(h, sd * (h.w / 2 + 1.2), h.d * 0.15 + (r(12) - 0.5) * 1.5);
      if (!blocked(p.x, p.z, 0.6, i)) out.push({ kind: 'strawMat', v: i, x: p.x, y: 0.01, z: p.z, ry: h.ry + (r(5) - 0.5) * 0.6, s: 1 });
    }
    // a bag left on the doorstep platform, beside the door
    if (r(6) < 0.07 && onStep && realCount('bag')) {
      const side = r(7) < 0.5 ? h.dx0 - 0.35 : h.dx1 + 0.35, p = frontPoint(h, side, h.fz + 0.3);
      if (!blocked(p.x, p.z, 0.25, i)) out.push({ kind: 'bag', v: i, x: p.x, y: 0.45, z: p.z, ry: h.ry + (r(8) - 0.5) * 1.2, s: 1 });
    }
    // a clothesline (rotary or rack) in the yard beside the house
    if (r(9) < 0.06 && realCount('clothesline')) {
      const sd = r(10) < 0.5 ? -1 : 1, p = frontPoint(h, sd * (h.w / 2 + 1.7), h.d * 0.1);
      if (!blocked(p.x, p.z, 1.1, i)) out.push({ kind: 'clothesline', v: i, x: p.x, y: 0, z: p.z, ry: h.ry + (r(11) - 0.5) * 0.8, s: 1 });
    }
  });
  return out;
}

/** School bags: a row on the ground just inside the gate, and a few by the classroom door. xz(dx, dz) turns school-local offsets into world points (src/village.js schoolXZ). */
export function planSchoolProps(xz, center, room, doorX, yaw) {
  const out = [];
  if (!realCount('backpack')) return out;
  for (let k = 0; k < 7; k++) { const p = xz(center.x - 7.4 + k * 0.55 + hash(k) * 0.25, center.z - 10.4 + hash(k + 9) * 0.35); out.push({ kind: 'backpack', v: k, x: p.x, y: 0, z: p.z, ry: yaw + (hash(k + 3) - 0.5) * 2.2, s: 1 }); }
  for (let k = 0; k < 4; k++) { const p = xz(doorX + 0.9 + hash(k + 20) * 0.3, room.cz - 2.4 + k * 1.25 + hash(k + 30) * 0.3); out.push({ kind: 'backpack', v: k + 3, x: p.x, y: 0, z: p.z, ry: yaw + Math.PI / 2 + (hash(k + 5) - 0.5) * 1.6, s: 1 }); }
  return out;
}

const _m = new THREE.Matrix4(), _e = new THREE.Euler(), _s = new THREE.Vector3(), _v = new THREE.Vector3(), _n = new THREE.Matrix3();
/** sites -> a Group of chunk meshes on the shared model atlas. group.userData.update(camera) hides far chunks; group.userData.report has the counts. */
export function buildPropMeshes(sites) {
  const group = new THREE.Group(); group.name = 'shop_model_props';
  const mat = shopModelMaterial(), cells = new Map(), report = { sites: 0, tris: 0, kinds: {}, samples: {} };
  if (!mat) return group;
  for (const st of sites) {
    const geo = realGeo(st.kind, st.v); if (!geo) continue;
    const key = `${Math.floor(st.x / CHUNK)}|${Math.floor(st.z / CHUNK)}`;
    let c = cells.get(key); if (!c) cells.set(key, (c = { pos: [], nor: [], uv: [], col: [] }));
    _m.makeRotationFromEuler(_e.set(0, st.ry || 0, 0)).scale(_s.set(st.s || 1, st.s || 1, st.s || 1)).setPosition(st.x, st.y || 0, st.z); _n.getNormalMatrix(_m);
    const p = geo.attributes.position, nr = geo.attributes.normal, uv = geo.attributes.uv, t = TINTS[st.v % 4];
    for (let i = 0; i < p.count; i++) {
      _v.set(p.getX(i), p.getY(i), p.getZ(i)).applyMatrix4(_m); c.pos.push(_v.x, _v.y, _v.z);
      _v.set(nr.getX(i), nr.getY(i), nr.getZ(i)).applyMatrix3(_n).normalize(); c.nor.push(_v.x, _v.y, _v.z);
      c.uv.push(uv.getX(i), uv.getY(i)); c.col.push(t[0], t[1], t[2]);
    }
    report.sites++; report.tris += p.count / 3; report.kinds[st.kind] = (report.kinds[st.kind] || 0) + 1; if ((report.samples[st.kind] ||= []).length < 3) report.samples[st.kind].push([+st.x.toFixed(1), +st.z.toFixed(1), +(st.ry || 0).toFixed(2)]);
  }
  const chunks = [];
  for (const c of cells.values()) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(c.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(c.nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(c.uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(c.col, 3));
    g.computeBoundingBox(); g.computeBoundingSphere();
    const mesh = new THREE.Mesh(g, mat); mesh.name = 'shop_model_props_chunk'; mesh.castShadow = false; mesh.receiveShadow = false; mesh.userData.noAutoCollider = true; mesh.matrixAutoUpdate = false;
    group.add(mesh); chunks.push(mesh);
  }
  let lx = 1e9, lz = 1e9;
  group.userData.update = (cam) => {
    if (!cam) return; const p = cam.position;
    if (Math.abs(p.x - lx) + Math.abs(p.z - lz) < 8) return; lx = p.x; lz = p.z;
    for (const m of chunks) { const b = m.geometry.boundingBox, dx = Math.max(b.min.x - p.x, 0, p.x - b.max.x), dz = Math.max(b.min.z - p.z, 0, p.z - b.max.z); m.visible = dx * dx + dz * dz < SHOW_M * SHOW_M; }
  };
  group.userData.report = { ...report, chunks: chunks.length };
  return group;
}
