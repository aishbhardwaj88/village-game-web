/**
 * Utility poles and overhead wires (3 Dec, MISSING_ASSETS "electric poles with wires"). Placement is src/utilityPolesPlan.js (pure, checked by
 * tools/pole-placement-check.mjs). Built once after Play, in the same slot as map signs.
 *  - 8.6 m tapered concrete poles (shared 'concrete' texture set), steel cross-arm + low LT arm + porcelain-style insulators ('metal' set).
 *  - Three sagging conductors on the cross-arm + one low wire between consecutive poles, 24 service drops to house eaves: ONE merged wire mesh,
 *    dark grey vertex tint on the shared metal set. Sag = 3 % of span.
 *  - Draw calls: 3 (concrete poles, metal fittings, wires). Each mesh keeps its geometry sorted by 100 m cell and re-writes its own index
 *    range every time the camera moves 15 m, so only cells within DRAW_RADIUS are drawn (a distance limit, not extra calls).
 *  - Poles are thin solid boxes (userData.colliderBoxes); wires and fittings are never solid (noAutoCollider).
 * Existing before this file: lamp poles with a 2-core wire in the abadi lanes (props.js createStreetLamps 'rcc') and a pole-mounted transformer
 * beside the water tank (props.js createWaterTankProp). Neither is touched.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { getTiledMaterial } from './materials.js';
import { planPoles, POLE_H, ARM_Y, LOW_Y } from './utilityPolesPlan.js';

const DRAW_RADIUS = 190, CELL = 100, MOVE = 15;
const SAG = 0.03, WIRE_R = 0.014, WIRE_GREY = 0x26272a;

function colored(geo, hex, k = 1) {
  const c = new THREE.Color(hex).multiplyScalar(k), n = geo.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  geo.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return geo;
}
/** Triangle-section thin tube along a polyline. */
function tube(pts, r, hex) {
  const pos = [], nor = [], uv = [], idx = [], S = 3, D = new THREE.Vector3(), U = new THREE.Vector3(), V = new THREE.Vector3();
  for (let i = 0; i < pts.length; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    D.subVectors(b, a).normalize();
    U.set(0, 1, 0).cross(D); if (U.lengthSq() < 1e-6) U.set(1, 0, 0); U.normalize(); V.crossVectors(D, U).normalize();
    for (let k = 0; k < S; k++) {
      const t = (k / S) * Math.PI * 2, cx = Math.cos(t), cy = Math.sin(t);
      const nx = U.x * cx + V.x * cy, ny = U.y * cx + V.y * cy, nz = U.z * cx + V.z * cy;
      pos.push(pts[i].x + nx * r, pts[i].y + ny * r, pts[i].z + nz * r); nor.push(nx, ny, nz); uv.push(i / (pts.length - 1), k / S);
    }
    if (i) for (let k = 0; k < S; k++) { const a0 = (i - 1) * S + k, a1 = (i - 1) * S + (k + 1) % S, b0 = i * S + k, b1 = i * S + (k + 1) % S; idx.push(a0, b0, a1, a1, b0, b1); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return colored(g, hex);
}
const sagLine = (a, b, n) => { const out = [], span = a.distanceTo(b), sag = span * SAG; for (let i = 0; i <= n; i++) { const u = i / n, p = a.clone().lerp(b, u); p.y -= sag * 4 * u * (1 - u); out.push(p); } return out; };

/** Merges per-cell geometry lists into one mesh whose index range is re-written to the cells near the camera. */
function culledMesh(name, perCell, material) {
  const parts = [], ranges = [];
  let start = 0;
  for (const [key, list] of perCell) {
    if (!list.length) continue;
    const g = list.length > 1 ? mergeGeometries(list) : list[0];
    const [cx, cz] = key.split(',').map(Number);
    ranges.push({ x: (cx + 0.5) * CELL, z: (cz + 0.5) * CELL, start, count: g.index.count });
    start += g.index.count; parts.push(g);
  }
  if (!parts.length) return null;
  const geo = mergeGeometries(parts);
  const base = geo.index.array;
  const idxAttr = new THREE.BufferAttribute(new base.constructor(base.length), 1); idxAttr.setUsage(THREE.DynamicDrawUsage);
  geo.setIndex(idxAttr);
  const mesh = new THREE.Mesh(geo, material);
  mesh.name = name; mesh.castShadow = false; mesh.receiveShadow = true; mesh.frustumCulled = false;
  mesh.userData.noAutoCollider = true;
  let lx = 1e9, lz = 1e9;
  const R2 = (DRAW_RADIUS + CELL * 0.75) ** 2;
  mesh.onBeforeRender = (r, s, cam) => {
    const px = cam.position.x, pz = cam.position.z;
    if ((px - lx) ** 2 + (pz - lz) ** 2 < MOVE * MOVE) return;
    lx = px; lz = pz;
    let n = 0; const dst = idxAttr.array;
    for (const g of ranges) if ((g.x - px) ** 2 + (g.z - pz) ** 2 <= R2) { dst.set(base.subarray(g.start, g.start + g.count), n); n += g.count; }
    idxAttr.needsUpdate = true; geo.setDrawRange(0, n);
  };
  geo.setDrawRange(0, 0); // nothing until the first render has measured the camera
  mesh.userData.triangles = start / 3;
  return mesh;
}

export const WIRE_SPANS = []; // [{ a: [x,y,z], b: [x,y,z] }] centre arm wire per span, read by src/birds.js
export async function initUtilityPoles(scene) {
  if (typeof window === 'undefined') return null;
  const [L, M, V, A, W, S, LG, houseData] = await Promise.all([import('./layout/layout.js'), import('./mapRoads.js'), import('./vegetation.js'), import('./anchors.js'), import('./mapCompoundWalls.js'), import('./natureScatter.js'), import('./laneGraph.js'), import('./kit/housesPlanData.json')]);
  if (!L.isNewLayout()) return null;
  const houses = (houseData.default || houseData).rows.map((r) => ({ x: r[1], z: r[2], ry: r[3], w: r[4], d: r[5] }));
  const env = S.envFromWorld({ L, M, V, houses, walls: W.MAP_COMPOUND_WALLS, anchors: { pond: A.pt('pond'), johad: A.pt('johad') } });
  const nodes = LG.buildLaneGraph(L.getRoads()).nodes;
  const avoid = []; // lamps already in the scene: keep a pole 2.5 m clear of each (best effort, lamps that stream in later are not seen)
  scene.traverse((o) => { if (o.isMesh && o.name === 'street_lamp_poles' && Array.isArray(o.userData.colliderBoxes)) for (const b of o.userData.colliderBoxes) avoid.push([(b.minX + b.maxX) / 2, (b.minZ + b.maxZ) / 2]); });
  const { poles, spans, drops } = planPoles(env, { nodes, avoid });
  if (!poles.length) return null;

  const cellOf = (x, z) => `${Math.floor(x / CELL)},${Math.floor(z / CELL)}`;
  const cells = { concrete: new Map(), metal: new Map(), wire: new Map() };
  const put = (kind, x, z, g) => { const m = cells[kind], k = cellOf(x, z); if (!m.has(k)) m.set(k, []); m.get(k).push(g); };
  const tmp = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1);
  const colliders = [];
  const armBox = new THREE.BoxGeometry(1.7, 0.08, 0.1), lowBox = new THREE.BoxGeometry(0.1, 0.07, 0.9);
  poles.forEach((p, i) => {
    const h = p.h, k = 0.9 + p.tint * 0.2;
    e.set(p.lean, p.yaw, p.lean * 0.6, 'YXZ'); q.setFromEuler(e);
    tmp.compose(new THREE.Vector3(p.x, 0, p.z), q, one);
    // tapered concrete pole (0.15 m radius at the foot, 0.095 at the top) with a plinth
    const body = new THREE.CylinderGeometry(0.095, 0.15, h, 8, 1, false); body.translate(0, h / 2, 0); body.applyMatrix4(tmp);
    put('concrete', p.x, p.z, colored(body, 0xb4b0a6, k));
    // cross-arm (across the road, so wires run along it) + low LT bracket + three pin insulators and one low one
    const arm = armBox.clone(); arm.translate(0, ARM_Y, 0); arm.applyMatrix4(tmp); put('metal', p.x, p.z, colored(arm, 0x4a4b4d));
    const low = lowBox.clone(); low.translate(0.1, LOW_Y, 0); low.applyMatrix4(tmp); put('metal', p.x, p.z, colored(low, 0x4a4b4d));
    for (const ox of [-0.7, 0, 0.7]) { const ins = new THREE.CylinderGeometry(0.035, 0.05, 0.2, 6); ins.translate(ox, ARM_Y + 0.14, 0); ins.applyMatrix4(tmp); put('metal', p.x, p.z, colored(ins, 0xc9c3b4)); }
    { const ins = new THREE.CylinderGeometry(0.03, 0.045, 0.16, 6); ins.translate(0.1, LOW_Y + 0.11, 0.38); ins.applyMatrix4(tmp); put('metal', p.x, p.z, colored(ins, 0xc9c3b4)); }
    colliders.push({ minX: p.x - 0.2, maxX: p.x + 0.2, minZ: p.z - 0.2, maxZ: p.z + 0.2 });
    p.anchor = (ox, y, oz) => new THREE.Vector3(ox, y, oz).applyMatrix4(tmp);
  });
  // wires: three on the arm + one low, per span; arm axis is local X (across the road)
  for (const [ai, bi] of spans) {
    const a = poles[ai], b = poles[bi], n = Math.max(6, Math.round(a.anchor(0, 0, 0).distanceTo(b.anchor(0, 0, 0)) / 5));
    WIRE_SPANS.push({ a: a.anchor(0, ARM_Y + 0.26, 0).toArray(), b: b.anchor(0, ARM_Y + 0.26, 0).toArray() });
    for (const [ox, y, oz] of [[-0.7, ARM_Y + 0.26, 0], [0, ARM_Y + 0.26, 0], [0.7, ARM_Y + 0.26, 0], [0.1, LOW_Y + 0.2, 0.38]]) {
      put('wire', (a.x + b.x) / 2, (a.z + b.z) / 2, tube(sagLine(a.anchor(ox, y, oz), b.anchor(ox, y, oz), n), WIRE_R, WIRE_GREY));
    }
  }
  for (const d of drops) {
    const a = poles[d.pole].anchor(0.1, LOW_Y + 0.2, 0.38), b = new THREE.Vector3(d.x, d.y, d.z);
    put('wire', (a.x + b.x) / 2, (a.z + b.z) / 2, tube(sagLine(a, b, 6), WIRE_R * 0.8, WIRE_GREY));
  }
  const group = new THREE.Group();
  group.name = 'utility_poles';
  const concrete = culledMesh('utility_poles_concrete', cells.concrete, getTiledMaterial('concrete', { vertexColors: true, roughness: 0.92, repeatX: 1, repeatY: 4 }));
  const metal = culledMesh('utility_poles_fittings', cells.metal, getTiledMaterial('metal', { vertexColors: true, roughness: 0.7 }));
  const wires = culledMesh('utility_wires', cells.wire, getTiledMaterial('metal', { vertexColors: true, roughness: 0.55, tintStrength: 0.2 }));
  concrete.userData.colliderBoxes = colliders;
  for (const m of [concrete, metal, wires]) if (m) group.add(m);
  scene.add(group);
  group.userData.report = { poles: poles.length, spans: spans.length, drops: drops.length, drawCalls: group.children.length, triangles: group.children.reduce((s, m) => s + m.userData.triangles, 0) };
  return { group, report: group.userData.report };
}
