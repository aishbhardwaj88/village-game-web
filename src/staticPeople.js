/**
 * 3 Dec: STATIC PEOPLE (art director: "capsule people are still visible, shops and stalls are empty"). One shared system for every person who stands, sits
 * or works in one place: shopkeepers, stall and cart vendors, customers, and the old capsule crowds of bazaarLife / lifeScenes / gullyLife / mainRoadFrontage /
 * vendors / vendors2. Nothing here walks (walkers are src/crowd.js and the bystander files).
 *
 * How: the six bystander bases (bys_m35, bys_m55, bys_w35, bys_w50, bys_girl8, bys_boy10) exist as ~2k-triangle skinned copies
 * (public/assets/models/people_*_lo.glb, tools/make-people-lo.mjs). At load each is posed on its own idle clip (two poses: start and mid-clip) and the skin is
 * baked into a plain static geometry (the same method as src/vehicleDrivers.js), scaled to the base's real height, feet on y 0, facing +z.
 * 6 bases x 2 poses = 12 InstancedMeshes (12 draw calls at most, none when nobody is near). Only the MAX_VIS nearest spots inside RANGE metres are drawn
 * (30 x ~2k = ~60k triangles), re-ranked each time the camera moves 4 m. Per-instance tint comes from muted village colours, every channel at most 0.86 so a
 * white shirt can never render lighter than #dcd6c6 (her "no white cloth" rule); scale 0.95 to 1.05; no shadows cast.
 * People standing at a shop come from src/kit/shopsPlace.js via planShopPeople() below; old capsule lists via addPeople().
 * createNPC (src/npc.js) hangs a figure Mesh from figureMesh() instead of a capsule.
 * Node-safe: nothing touches the DOM or WebGL until startLoading() runs in a browser.
 */
import * as THREE from 'three';
import { groundAt as surfaceAt, settlingReleased, lazyDue } from './standOn.js';

export const BASES = [
  { key: 'm35', h: 1.72 }, { key: 'm55', h: 1.66 }, { key: 'w35', h: 1.56 }, { key: 'w50', h: 1.50 }, { key: 'girl8', h: 1.27 }, { key: 'boy10', h: 1.37 },
];
const BASE_IX = Object.fromEntries(BASES.map((b, i) => [b.key, i]));
export const RANGE = 60, MAX_VIS = 30, POSES = 3; // pose 0 / 1 = standing idle (clip start / middle), pose 2 = seated (thighs level, buttocks at y 0, feet hang to y -0.45)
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
    const s = { x: p.x, y: (p.y || 0) + (p.seated ? (p.seatY ?? SEAT_Y) : 0), z: p.z, ry: p.ry || 0, s: sc, base: pickBase(p.kind || p.hint || 'm', seed), pose: p.seated ? 2 : (p.pose ?? (hash(seed * 2.9) < 0.5 ? 0 : 1)),
      tint: Math.floor(hash(seed * 5.3 + 2) * TINTS.length), settle: !!p.settle && !p.seated, tag, role: p.role || '', seat: p.seat || null };
    spots.push(s); out.push(s);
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

// ------------------------------------------------------------------ shop plans (pure geometry, node-testable)
/**
 * Where the person at one shop stands. Local frame = the shop's own (x across, z + toward the street), world = rect.x + lx cos + lz sin, rect.z - lx sin + lz cos,
 * yaw = rect.ry (a figure faces its own +z). Returns [{ lx, lz, y, back, role, hint, w? }] in local metres; `back` = local yaw offset (PI = facing into the shop).
 * Dimensions mirror src/kit/shopsKit.js (otla, wall t 0.23, interior frame, counter at zFront - 0.55 spanning cx + 0.1w +- 0.3w, kiosk / cart bodies).
 */
export function shopPlan(type, o) {
  const { W, D, trade = 'general', kind = 'gumti', seed = 1, shutterDown = false, front = 'shutter' } = o;
  const r = hash(seed * 9.1 + 3), out = [];
  const hintFor = () => (/sweet|cloth|tailor/.test(trade) ? (r < 0.5 ? 'e' : 'm') : trade === 'office' ? 'm' : r < 0.55 ? 'm' : r < 0.8 ? 'e' : 'w');
  if (type === 'shopHouse' || type === 'shop') {
    const t = 0.23, house = type === 'shopHouse', otla = house ? Math.min(1.1, D * 0.16) : Math.min(1.0, D * 0.18), fz = D / 2 - otla, plinth = house ? 0.45 : 0.35;
    if (shutterDown && (house || Math.max(1, Math.round((W - 0.4) / 3.4)) === 1)) { // shutter down over the only opening: the keeper minds the shop from the otla beside it
      if (D >= 5) out.push({ lx: W / 2 - 0.9, lz: fz + 0.27, y: plinth, back: 0, role: 'keeper', hint: hintFor() });
      return out;
    }
    const w = W - 2 * t, cx = 0, zFront = fz - t / 2, zBack = house ? -D / 2 + t + Math.max(0, D - otla - 4.2) : -D / 2 + t, d = zFront - zBack, yF = plinth + 0.02;
    if (trade === 'office' || front === 'office') { // clerk behind the desk (desk centre zBack + 0.45d, 1.4 x 0.7)
      const lz = zBack + d * 0.45 - 0.62; if (lz - zBack >= 0.4) out.push({ lx: cx + 0.35, lz, y: yF, back: 0, role: 'keeper', hint: 'm' });
      return out;
    }
    if (trade === 'dhaba' || trade === 'dhaba2' || front === 'open') { // cook at the chulha, on the otla in front of it, facing it
      out.push({ lx: cx + w / 2 - 0.6, lz: fz + Math.min(0.45, otla * 0.6), y: plinth, back: Math.PI, role: 'keeper', hint: 'm' });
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
  return plan.map((p, k) => ({ x: rect.x + p.lx * c + p.lz * s, z: rect.z - p.lx * s + p.lz * c, y: p.y, ry: rect.ry + p.back, hint: p.hint, role: p.role, seed: (o.seed || 1) * 31 + k * 7, local: p }));
}

// ------------------------------------------------------------------ rendering
const meshes = []; // index base * POSES + pose
const bakedGeo = []; // same index: BufferGeometry
const baseMat = []; // per base
const loaded = new Set();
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
  if (src.index) geo.setIndex(src.index);
  geo.computeBoundingSphere(); geo.computeBoundingBox();
  return { geo, material: m.material };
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
  // seated pose, from the idle start pose
  if (act) { act.time = 0; mixer.update(0); }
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
  return { geos, material };
}

async function loadBase(i) {
  const { key, h } = BASES[i];
  const { getGLTFLoader } = await import('./loaders.js');
  const gltf = await getGLTFLoader().loadAsync(`assets/models/people_${key}_lo.glb`);
  const { geos, material: mat } = bakePoses(gltf, h);
  geos.forEach((g, p) => { bakedGeo[i * POSES + p] = g; });
  baseMat[i] = new THREE.MeshStandardMaterial({ map: mat.map || null, normalMap: mat.normalMap || null, roughness: 0.9, metalness: 0 });
  loaded.add(i);
  for (let p = 0; p < POSES; p++) makeMesh(i, p);
  for (const f of figures) if (f.base === i) applyFigure(f);
  dirty = true;
}

function makeMesh(i, p) {
  const m = new THREE.InstancedMesh(bakedGeo[i * POSES + p], baseMat[i], MAX_VIS);
  m.name = `static_people_${BASES[i].key}_${p}`; m.frustumCulled = false; m.castShadow = false; m.receiveShadow = true; m.count = 0; m.visible = false;
  m.userData.noAutoCollider = true; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  m.setColorAt(0, palette[0]); m.instanceColor.setUsage(THREE.DynamicDrawUsage);
  meshes[i * POSES + p] = m; group.add(m);
}

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _e = new THREE.Euler(), _up = new THREE.Vector3(0, 1, 0);
function rebuild(cx, cz) {
  const cand = [];
  const R2 = RANGE * RANGE;
  for (const s of spots) { const d2 = (s.x - cx) ** 2 + (s.z - cz) ** 2; if (d2 < R2 && loaded.has(s.base)) cand.push([d2, s]); }
  cand.sort((a, b) => a[0] - b[0]);
  const n = new Array(meshes.length).fill(0);
  for (let k = 0; k < Math.min(MAX_VIS, cand.length); k++) {
    const s = cand[k][1], mi = s.base * POSES + s.pose, m = meshes[mi]; if (!m) continue;
    const j = n[mi]++;
    _q.setFromAxisAngle(_up, s.ry); _p.set(s.x, s.y, s.z); _s.setScalar(s.s);
    m.setMatrixAt(j, _m.compose(_p, _q, _s)); m.setColorAt(j, palette[s.tint]);
  }
  meshes.forEach((m, mi) => { if (!m) return; m.count = n[mi]; m.visible = n[mi] > 0; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; });
}

function applyFigure(f) {
  const i = f.base; if (!loaded.has(i)) return;
  f.mesh.geometry = bakedGeo[i * POSES]; f.mesh.material = baseMat[i]; f.mesh.visible = f.wantVisible !== false;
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
    frames++;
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
