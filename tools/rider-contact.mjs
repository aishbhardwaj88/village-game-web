#!/usr/bin/env node
/** 3 Dec: CONTACT CHECK for the baked drivers / riders (src/vehicleDrivers.js), node only, no GPU.
 *  Loads each vehicle GLB in the roaming frame (same centring / VEHICLE_FIT scale / tyre-on-y0 / nose-to-+z as roamingTraffic), loads each rider GLB the way assetSlots does,
 *  runs the REAL bake (createVehicleDrivers with a probe hook), and measures the posed skin against the vehicle's own triangles:
 *    seat  = lowest buttock skin minus the seat surface under it (cm, + above, - sunk)
 *    hand  = nearest hand skin to the vehicle surface near the grip (cm); grip = def grip point's distance to the vehicle surface (is the point real)
 *    foot  = lowest sole skin minus the support under it (cm)
 *    lean  = Hips -> Neck angle from vertical (deg), head = Head above Neck (cm)
 *  FAIL when |seat|, hand, |foot| > 5 cm, grip point > 4 cm off the vehicle, or lean over the limit (scooter 15, motorbike 25, others 25). Exit 1 on any FAIL.
 *  node tools/rider-contact.mjs [file ...] */
import fs from 'fs';
class Img { constructor() { this.l = {}; } addEventListener(t, f) { (this.l[t] = this.l[t] || []).push(f); } removeEventListener() {} set src(v) { this._s = v; setTimeout(() => { this.width = this.naturalWidth = 4; this.height = this.naturalHeight = 4; (this.l.load || []).forEach((f) => f({})); }, 0); } get src() { return this._s; } }
globalThis.self = globalThis.self || globalThis;
globalThis.document = globalThis.document || { createElementNS: () => new Img(), createElement: () => ({ width: 1, height: 1, getContext: () => new Proxy(function () {}, { get: (t, k) => (k === 'getImageData' ? () => ({ data: new Uint8ClampedArray(4) }) : () => {}), set: () => true }) }), baseURI: 'http://x/' };
const THREE = await import('three');
const { GLTFLoader } = await import('three/examples/jsm/loaders/GLTFLoader.js');
const { MeshoptDecoder } = await import('three/examples/jsm/libs/meshopt_decoder.module.js');
const { VEHICLE_FIT, frontFix, footOffsetY, fitLen } = await import('../src/vehicleFit.js');
const { VEHICLES, measureContact } = await import('../src/compareVehicles.js');
const { createVehicleDrivers } = await import('../src/vehicleDrivers.js');
const { applyCharLight, flatFaceLight } = await import('../src/characterLight.js');
const riderMats = [];

const loadGLB = (p) => { const b = fs.readFileSync(p); const ab = b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); const l = new GLTFLoader(); l.setMeshoptDecoder(MeshoptDecoder); return new Promise((res, rej) => l.parse(ab, '', res, rej)); };
const want = process.argv.slice(2);
const FILES = ['bicycle', 'motorbike', 'moped', 'auto_rickshaw', 'tuk_tuk', 'old_tractor', 'player_cycle'].filter((f) => !want.length || want.includes(f));
const LEAN = { player_cycle: 25, bicycle: 25, motorbike: 25, moped: 15, auto_rickshaw: 25, tuk_tuk: 25, old_tractor: 25 };

// vehicles in the roaming frame (src/roamingTraffic.js loadModel)
const vehicles = {};
for (const f of FILES) {
  if (f === 'player_cycle') { // 3 Dec: the player's own cycle model (src/playerCycle.js), already in its own frame; the primitive placeholder limbs (part ids 6 to 10 in COLOR_0 alpha) are dropped like the game's cyRider=0 hides them
    const g = await loadGLB('public/assets/models/player_cycle_v2.glb'), m = g.scene; m.updateMatrixWorld(true);
    m.traverse((o) => { if (!o.isMesh) return; const col = o.geometry.getAttribute('color'), I = o.geometry.index; if (!col || !I) return; const keep = []; for (let k = 0; k < I.count; k += 3) { const id = Math.round((1 - col.getW(I.getX(k))) * 20); if (id < 4 /* the rest-angle crank (4) and pedals (5) are dropped too: the bake draws its own at each phase */) keep.push(I.getX(k), I.getX(k + 1), I.getX(k + 2)); } o.geometry = o.geometry.clone(); o.geometry.setIndex(keep); });
    const fix = new THREE.Group(); fix.add(m); vehicles[f] = fix; continue;
  }
  const g = await loadGLB(`public/assets/vehicles_free/${f}.glb`), m = g.scene; m.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(m, true), size = box.getSize(new THREE.Vector3()), ctr = box.getCenter(new THREE.Vector3());
  const k = fitLen(f, 2) / Math.max(size.x, size.z), fix = new THREE.Group();
  m.scale.multiplyScalar(k); m.position.set(-ctr.x * k, footOffsetY(f, box.min.y, size.y, k), -ctr.z * k); fix.add(m); fix.rotation.y = frontFix(f); vehicles[f] = fix;
}
// rider GLBs the way assetSlots.resolveOne fits them (scale to the slot's height, centre, ground)
const slots = new Map();
const fakeSlots = {
  register(name, s) { slots.set(name, s); },
  async resolveOne(name) {
    const s = slots.get(name), g = await loadGLB(`public/assets/models/${s.file}.glb`), src = g.scene; src.updateMatrixWorld(true);
    const size = new THREE.Box3().setFromObject(src).getSize(new THREE.Vector3()), sc = Math.min(s.dimensions.w / size.x, s.dimensions.h / size.y, s.dimensions.d / size.z); src.scale.setScalar(sc);
    const b = new THREE.Box3().setFromObject(src); src.position.x -= (b.min.x + b.max.x) / 2; src.position.z -= (b.min.z + b.max.z) / 2; src.position.y -= b.min.y;
    src.traverse((o) => { if (o.isMesh) { for (const m of [].concat(o.material)) { applyCharLight(m); riderMats.push(m); } } }); flatFaceLight(src, s.file); // same order as assetSlots: albedo cap first, then the face-flat chain
    src.name = `${name}_model`; const w = new THREE.Group(); w.add(src); s.placements[0].container.add(w);
  },
};

const RENDER = process.env.RENDER || null; // RENDER=dir -> offline side / front composites (vehicle grey, rider orange) per vehicle|rider, no GPU
const cm = (x) => Math.round(x * 1000) / 10, V3 = THREE.Vector3;
const rows = [];
function triList(root) { // world triangles of every visible static mesh under root
  const t = []; root.updateMatrixWorld(true); const a = new V3(), b = new V3(), c = new V3();
  root.traverseVisible((o) => { if (!o.isMesh || o.isSkinnedMesh || !o.geometry.attributes.position) return; const P = o.geometry.attributes.position, I = o.geometry.index, n = I ? I.count : P.count;
    for (let k = 0; k < n; k += 3) { a.fromBufferAttribute(P, I ? I.getX(k) : k).applyMatrix4(o.matrixWorld); b.fromBufferAttribute(P, I ? I.getX(k + 1) : k + 1).applyMatrix4(o.matrixWorld); c.fromBufferAttribute(P, I ? I.getX(k + 2) : k + 2).applyMatrix4(o.matrixWorld); t.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z); } });
  return t;
}
function surfY(t, x, z, yTop) { // highest surface at (x,z) at or below yTop
  let best = null;
  for (let k = 0; k < t.length; k += 9) {
    const ax = t[k], az = t[k + 2], bx = t[k + 3], bz = t[k + 5], cx = t[k + 6], cz = t[k + 8];
    if (x < Math.min(ax, bx, cx) || x > Math.max(ax, bx, cx) || z < Math.min(az, bz, cz) || z > Math.max(az, bz, cz)) continue;
    const det = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz); if (Math.abs(det) < 1e-12) continue;
    const l1 = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / det, l2 = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / det, l3 = 1 - l1 - l2; if (l1 < 0 || l2 < 0 || l3 < 0) continue;
    const y = l1 * t[k + 1] + l2 * t[k + 4] + l3 * t[k + 7]; if (y <= yTop && (best === null || y > best)) best = y;
  }
  return best;
}
const _t = new THREE.Triangle(), _p = new V3(), _q = new V3();
function distTo(t, p, near = 0.2) { // nearest distance from point p to a triangle of t (triangles with a vertex box within `near`)
  let best = Infinity;
  for (let k = 0; k < t.length; k += 9) {
    if (Math.min(t[k], t[k + 3], t[k + 6]) > p.x + near || Math.max(t[k], t[k + 3], t[k + 6]) < p.x - near || Math.min(t[k + 1], t[k + 4], t[k + 7]) > p.y + near || Math.max(t[k + 1], t[k + 4], t[k + 7]) < p.y - near || Math.min(t[k + 2], t[k + 5], t[k + 8]) > p.z + near || Math.max(t[k + 2], t[k + 5], t[k + 8]) < p.z - near) continue;
    _t.a.set(t[k], t[k + 1], t[k + 2]); _t.b.set(t[k + 3], t[k + 4], t[k + 5]); _t.c.set(t[k + 6], t[k + 7], t[k + 8]); _t.closestPointToPoint(p, _q); best = Math.min(best, _q.distanceTo(p));
  }
  return best;
}
function riderTris(g) { const out = [], v = new V3(); g.traverse((m) => { if (!m.isSkinnedMesh || !m.visible) return; const P = m.geometry.attributes.position, I = m.geometry.index, w = []; for (let i = 0; i < P.count; i++) { m.getVertexPosition(i, v); m.localToWorld(v); w.push(v.x, v.y, v.z); } const n = I ? I.count : P.count; for (let k = 0; k < n; k++) { const i = I ? I.getX(k) : k; out.push(w[i * 3], w[i * 3 + 1], w[i * 3 + 2]); } }); return out; }
function renderRow(file, key, root, g, tris) {
  fs.mkdirSync(RENDER, { recursive: true }); const rt = riderTris(g), tag = `${RENDER}/${file}_${key}`;
  const sets = [{ tris, color: [120, 140, 170] }, { tris: rt, color: [235, 130, 40], bias: 0.0 }];
  const cut = (f) => { const o = []; for (let k = 0; k < tris.length; k += 9) if (f(tris[k] + tris[k + 3] + tris[k + 6], tris[k + 1] + tris[k + 4] + tris[k + 7], tris[k + 2] + tris[k + 5] + tris[k + 8])) o.push(...tris.slice(k, k + 9)); return o; }; // sections: front view drops the nose (z > 0.8), top view drops the roof (y > 1.25)
  const frontSets = [{ tris: cut((x, y, z) => z / 3 < 0.8), color: [120, 140, 170] }, sets[1]], topSets = [{ tris: cut((x, y) => y / 3 < 1.25), color: [120, 140, 170] }, sets[1]];
  const L = file === 'bicycle' ? 1.1 : file === 'old_tractor' ? 2.0 : 1.4;
  pending.push(import('../tmp/rast.mjs').then(({ raster }) => Promise.all([raster(`${tag}_side.png`, sets, { view: 'side', h0: -L, h1: L, v0: 0, v1: 2.1, ppm: 260 }), raster(`${tag}_front.png`, frontSets, { view: 'front', h0: -0.9, h1: 0.9, v0: 0, v1: 2.1, ppm: 260 }), raster(`${tag}_top.png`, topSets, { view: 'top', h0: -0.9, h1: 0.9, v0: -L, v1: L, ppm: 200 })])));
}
const pending = [];
function probe(file, key, it, g) {
  const root = it.root, d = it.def; root.updateMatrixWorld(true); g.updateMatrixWorld(true);
  const tris = triList(root), bone = (re) => { let h = null; g.traverse((o) => { if (!h && o.isBone && re.test(o.name)) h = o; }); return h; };
  const hips = bone(/(^|rig|:)Hips$/), neck = bone(/Neck$/), head = bone(/Head$/), hp = hips.getWorldPosition(new V3());
  const G = { seat: [], L: [], R: [], LH: [], RH: [] }, v = new V3();
  g.traverse((m) => { if (!m.isSkinnedMesh || !m.visible) return; const P = m.geometry.attributes.position, SI = m.geometry.attributes.skinIndex, SW = m.geometry.attributes.skinWeight, bones = m.skeleton.bones;
    for (let i = 0; i < P.count; i++) { let bi = 0, bw = -1; for (let j = 0; j < 4; j++) { const w = SW.getComponent(i, j); if (w > bw) { bw = w; bi = SI.getComponent(i, j); } }
      const nm = bones[bi] ? bones[bi].name : '', k = /Left(Foot|ToeBase|Toe_End)$/.test(nm) ? 'L' : /Right(Foot|ToeBase|Toe_End)$/.test(nm) ? 'R' : /LeftHand|LeftHand\w+/.test(nm) ? 'LH' : /RightHand/.test(nm) ? 'RH' : /(Hips|UpLeg)$/.test(nm) ? 'seat' : null; if (!k) continue;
      m.getVertexPosition(i, v); m.localToWorld(v); G[k].push(v.x, v.y, v.z); } });
  // seat: from measureContact below (the loop here is the naive any-surface version, kept only for reference)
  let seat = null; for (let k = 0; k < G.seat.length; k += 3) { const x = G.seat[k], y = G.seat[k + 1], z = G.seat[k + 2]; if (Math.hypot(x - hp.x, z - hp.z) > 0.25 || y < hp.y - 0.3) continue; const s = surfY(tris, x, z, y + 0.3); if (s === null || y - s > 0.08) continue; if (seat === null || y - s < seat) seat = y - s; }
  // hands: skin nearest the vehicle surface, and the def grip point's own distance to the vehicle (is the target real)
  if (process.env.HAND) for (const kk of ['LH', 'RH']) { const c = new V3(); const n = G[kk].length / 3; for (let k = 0; k < G[kk].length; k += 3) c.add(_p.set(G[kk][k], G[kk][k + 1], G[kk][k + 2])); c.multiplyScalar(1 / (n || 1)); console.log('  hand', file, key, kk, n, root.worldToLocal(c).toArray().map((x) => x.toFixed(2)).join(','), 'grip', d.grip.x, d.grip.y, d.grip.z); }
  const hand = {}, grip = {};
  for (const [s, kk] of [[1, 'LH'], [-1, 'RH']]) { let best = Infinity; const gp = new V3(s * d.grip.x, d.grip.y, d.grip.z); root.localToWorld(gp); grip[kk] = distTo(tris, gp, 0.15);
    for (let k = 0; k < G[kk].length; k += 3) { _p.set(G[kk][k], G[kk][k + 1], G[kk][k + 2]); if (_p.distanceTo(gp) > 0.2) continue; best = Math.min(best, distTo(tris, _p, 0.05)); } hand[kk] = best; }
  // feet: lowest sole skin minus the support under it (pedals included; the heel behind the ball counts too, so only skin over a support within 8 cm below counts)
  const foot = {}; for (const kk of ['L', 'R']) { // sole plane: the lowest 15% of the foot skin (the sole), mean of (skin y - the support surface under it); floors have bumps, so a mean, not one point
    const A = []; for (let k = 0; k < G[kk].length; k += 3) A.push([G[kk][k], G[kk][k + 1], G[kk][k + 2]]); A.sort((a, b) => a[1] - b[1]); const sole = A.slice(0, Math.max(10, Math.floor(A.length * 0.15))); let sum = 0, n = 0;
    for (const [x, y, z] of sole) { const sf = surfY(tris, x, z, y + 0.08); if (sf === null || y - sf > 0.15) continue; sum += y - sf; n++; }
    let best = n >= 3 ? sum / n : null;
    if (best === null || best > 0.02) { let d3 = Infinity; for (const [x, y, z] of sole.slice(0, 20)) { _p.set(x, y, z); d3 = Math.min(d3, distTo(tris, _p, 0.15)); } if (isFinite(d3) && (best === null || d3 < best)) best = d3; } // no top surface (or a floor that is open under the foot) under the foot (thin / open floor mesh): 3-D distance of the lowest sole skin
    foot[kk] = best; }
  if (process.env.FOOT) for (const kk of ['L', 'R']) { let lo = null; for (let k = 0; k < G[kk].length; k += 3) if (lo === null || G[kk][k + 1] < G[kk][lo + 1]) lo = k; if (lo !== null) { const x = G[kk][lo], y = G[kk][lo + 1], z = G[kk][lo + 2]; console.log('  lowest', file, kk, [x, y, z].map((q) => +q.toFixed(3)), 'surf below', surfY(tris, x, z, y + 0.5)); } }
  const np = neck.getWorldPosition(new V3()), hd = head.getWorldPosition(new V3()), sp = np.clone().sub(hp), fwd = new V3(0, 0, 1).transformDirection(root.matrixWorld);
  const lean = Math.atan2(sp.dot(fwd), sp.y) * 57.2958, headUp = hd.y - np.y;
  let seatAlt = null; { const S = surfY(tris, hp.x, hp.z, hp.y); let lo = null; for (let k = 0; k < G.seat.length; k += 3) { if (Math.hypot(G.seat[k] - hp.x, G.seat[k + 2] - hp.z) > 0.12 || G.seat[k + 1] < hp.y - 0.25) continue; if (lo === null || G.seat[k + 1] < lo) lo = G.seat[k + 1]; } if (S !== null && lo !== null) seatAlt = lo - S; if (process.env.SEATDBG) { console.log('  seatdbg', file, 'hips', hp.toArray().map((q) => +q.toFixed(3)), 'S', S, 'lowSkin', lo); for (let z = hp.z - 0.4; z <= hp.z + 0.5; z += 0.1) console.log('   z', z.toFixed(2), 'surf', surfY(tris, hp.x, z, 1.0), surfY(tris, hp.x + 0.12, z, 1.0)); } }
  { const mc = measureContact(it, g); seat = mc && mc.butt && mc.butt[0] !== null && mc.butt[0] !== undefined ? mc.butt[0] / 100 : mc && mc.seat !== null && mc.seat !== undefined ? mc.seat / 100 : null; if (process.env.BUTT) console.log('  butt', file, key, 'alt', seatAlt && Math.round(seatAlt * 1000) / 10, JSON.stringify(mc && mc.butt), 'onSupport', mc && mc.seat); } // bikes / cycle: the compare view's buttock contact point (lowest Hips / UpLeg-weighted skin between the sit bones) minus the seat top under it; others: buttock skin over the surface under the hip joint (thighs straddling a tank do not count)
  if (process.env.DEBUG) { const o = {}; g.traverse((b) => { if (b.isBone && /(Hips|Spine2?|Neck|Head|LeftUpLeg|LeftLeg|LeftFoot|LeftToeBase|LeftArm|LeftHand)$/.test(b.name)) o[b.name.replace(/^.*:/, '')] = root.worldToLocal(b.getWorldPosition(new V3())).toArray().map((x) => +x.toFixed(2)); }); const rt = riderTris(g); let mn = [9, 9, 9], mx = [-9, -9, -9]; for (let i = 0; i < rt.length; i += 3) for (let c = 0; c < 3; c++) { mn[c] = Math.min(mn[c], rt[i + c]); mx[c] = Math.max(mx[c], rt[i + c]); } console.log(file, key, JSON.stringify(o), 'skin', mn.map((x) => +x.toFixed(2)), mx.map((x) => +x.toFixed(2))); }
  if (RENDER) renderRow(file, key, root, g, tris);
  rows.push({ file, key: file === 'player_cycle' ? `${key}@${Math.round(((it.freezeCrank || 0) * 180) / Math.PI)}` : key, seat, hand, grip, foot, lean, headUp, hipsY: hp.y });
}
const extra = {}; if (FILES.includes('old_tractor')) extra.old_tractor = { def: () => VEHICLES.find((x) => x.id === 'tractor'), riders: ['seat_tractor'] };
const dr = createVehicleDrivers(fakeSlots, { player: FILES.includes('player_cycle'), character: process.env.CHAR, extra, vehicle: (f) => (vehicles[f] || new THREE.Group()).clone(true), probe });
for (let i = 0; i < 200 && (dr.stats.baked + dr.stats.failed.length) < Object.keys({ ...{}, ...extra }).length + 15; i++) { await new Promise((r) => setTimeout(r, 100)); if (i > 30 && dr.stats.baked >= 15) break; }
await new Promise((r) => setTimeout(r, 1500)); await Promise.all(pending);
let fail = 0; const f1 = (x) => (x === null || x === undefined || !isFinite(x) ? 'n/a' : (Math.round(x * 1000) / 10).toFixed(1));
console.log('file|rider        seat   handL  handR  gripPt  footL  footR  lean   head  hipsY  result');
for (const r of rows) {
  const bad = []; const chk = (name, v, lim, sign) => { if (v === null || !isFinite(v)) bad.push(`${name}=n/a`); else if (sign ? Math.abs(v) > lim / 100 : v > lim / 100) bad.push(`${name}=${f1(v)}`); };
  chk('seat', r.seat, 5, true); chk('handL', r.hand.LH, 5); chk('handR', r.hand.RH, 5); chk('gripPt', Math.max(r.grip.LH, r.grip.RH), 4); chk('footL', r.foot.L, 5, true); chk('footR', r.foot.R, 5, true);
  if (Math.abs(r.lean) > (LEAN[r.file] || 25)) bad.push(`lean=${r.lean.toFixed(0)}`); if (!(r.headUp > 0.05)) bad.push('head');
  if (bad.length) fail++;
  console.log(`${(r.file + '|' + r.key).padEnd(24)}${[f1(r.seat), f1(r.hand.LH), f1(r.hand.RH), f1(Math.max(r.grip.LH, r.grip.RH)), f1(r.foot.L), f1(r.foot.R)].map((x) => x.padStart(6)).join(' ')} ${r.lean.toFixed(0).padStart(5)} ${f1(r.headUp).padStart(6)} ${r.hipsY.toFixed(2).padStart(6)}  ${bad.length ? 'FAIL ' + bad.join(' ') : 'ok'}`);
}
{ // shader chain: every rider material (after applyVariant) must still carry the albedo cap, the face-flat patch and (variant riders) the tint shader
  const { ShaderLib } = THREE; let ok = 0, bad = [];
  for (const m of new Set(riderMats)) { const sh = { uniforms: {}, vertexShader: ShaderLib.physical.vertexShader, fragmentShader: ShaderLib.physical.fragmentShader }; try { m.onBeforeCompile(sh, {}); } catch (e) { bad.push(String(e)); continue; }
    const f = sh.fragmentShader; if (f.includes('cLum') && f.includes('uFlatGain')) ok++; else bad.push(`missing ${f.includes('cLum') ? '' : 'cap '}${f.includes('uFlatGain') ? '' : 'flatface'}`); }
  console.log(`shader chain: ${ok} materials carry cap + flat-face${bad.length ? ', PROBLEMS ' + JSON.stringify(bad) : ''}`); if (bad.length) fail++; }
console.log(`baked ${dr.stats.baked}, failed ${JSON.stringify(dr.stats.failed)}, tris ${dr.stats.tris}; FAIL rows ${fail}/${rows.length} (cm; seat/foot + = above support, - = sunk)`);
process.exit(fail || dr.stats.failed.length ? 1 : 0);
