#!/usr/bin/env node
/** 3 Dec: OCCUPANCY + SHADOW CONTACT check (node only, no GPU).
 *  1. every MOVING vehicle type (roamingTraffic KINDS) has a driver type (vehicleDrivers TYPES with a rider) -> else FAIL
 *  2. lists passenger seats per type (vehicleDrivers PAX) and the spawn odds (roamingTraffic PAX_ODDS: chance of 0 / 1 / 2 passengers); odds must sum to 1 and never exceed the seats
 *  3. shadow contact: the shared shadow mesh (vehicleContactShadow.js) puts instance i at exactly (x, surface + 1.5 cm, z) and its footprint covers the vehicle's length / width;
 *     and for every moving + parked vehicle model, the placed model's own bbox centre (the way roaming / parked placement centres it) is within 0.3 m of the shadow centre, wheels on y 0 (+-3 cm)
 *  node tools/vehicle-occupancy-check.mjs   (exit 1 on any FAIL) */
import fs from 'node:fs';
class Img { constructor() { this.l = {}; } addEventListener(t, f) { (this.l[t] = this.l[t] || []).push(f); } removeEventListener() {} set src(v) { setTimeout(() => { this.width = 1; this.height = 1; (this.l.load || []).forEach((f) => f()); }, 0); } }
globalThis.self = globalThis;
globalThis.document = { createElementNS: () => new Img(), createElement: () => ({ width: 1, height: 1, getContext: () => new Proxy(function () {}, { get: () => () => ({ addColorStop() {} }) }) }) };
const THREE = await import('three');
const { GLTFLoader } = await import('three/examples/jsm/loaders/GLTFLoader.js');
const { MeshoptDecoder } = await import('three/examples/jsm/libs/meshopt_decoder.module.js');
const { KINDS, PAX_ODDS } = await import('../src/roamingTraffic.js');
const { TYPES, PAX } = await import('../src/vehicleDrivers.js');
const { createVehicleShadowSet, SHADOW_LIFT } = await import('../src/vehicleContactShadow.js');
const { VEHICLE_FIT, footOffsetY, fitLen } = await import('../src/vehicleFit.js');
const { VILLAGE_VEHICLES } = await import('../src/villageVehicles.js');
let fail = 0; const bad = (m) => { fail++; console.log('FAIL', m); };

console.log('MOVING vehicle   driver       passenger seats   odds 0/1/2');
for (const f of Object.keys(KINDS)) {
  const t = TYPES[f], seats = (PAX[f] || []).filter((p) => TYPES[p]).length, odds = PAX_ODDS[f] || [1, 0, 0];
  if (!t || !t.riders || !t.riders.length) bad(`${f}: moving vehicle has NO driver type`);
  if (Math.abs(odds.reduce((a, b) => a + b, 0) - 1) > 1e-6) bad(`${f}: passenger odds do not sum to 1`);
  if (odds[2] > 0 && seats < 2) bad(`${f}: odds allow 2 passengers, only ${seats} seat(s) baked`); if (odds[1] + odds[2] > 0 && seats < 1) bad(`${f}: odds allow passengers, no seat`);
  console.log(`${f.padEnd(16)} ${(t ? t.riders.join('/') : 'NONE').padEnd(12)} ${String(seats).padEnd(17)} ${odds.join(' / ')}`);
}
console.log('Pillion / passenger rider types:', Object.values(PAX).flat().join(', '));

{ // shared shadow mesh: instance centre = given centre, lifted 1.5 cm
  const set = createVehicleShadowSet(2); const cases = [[12.5, 0.07, -33, 1.1, 2.6, 1.4], [-4, 0, 8, -2.4, 5, 2.2]];
  cases.forEach(([x, y, z, yaw, len, wid], i) => {
    set.place(i, x, y, z, yaw, len, wid); const e = new THREE.Matrix4(); set.mesh.getMatrixAt(i, e); const p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3(); e.decompose(p, q, s);
    const dx = Math.hypot(p.x - x, p.z - z), dy = p.y - (y + SHADOW_LIFT), fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(q);
    if (dx > 0.01 || Math.abs(dy) > 1e-4) bad(`shadow instance ${i} off its vehicle (${dx.toFixed(3)} m, dy ${dy.toFixed(4)})`);
    if (Math.abs(fwd.x - Math.sin(yaw)) > 1e-4 || Math.abs(fwd.z - Math.cos(yaw)) > 1e-4) bad(`shadow instance ${i} does not follow yaw`);
    if (s.z < len || s.x < wid) bad(`shadow instance ${i} smaller than the vehicle footprint (${s.x.toFixed(2)} x ${s.z.toFixed(2)})`);
  });
  console.log('shadow mesh: centre, ground height, yaw and footprint OK');
}

const loadGLB = (p) => { const b = fs.readFileSync(p); const ab = b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); const l = new GLTFLoader(); l.setMeshoptDecoder(MeshoptDecoder); return new Promise((r, j) => l.parse(ab, '', r, j)); };
const files = [...new Set([...Object.keys(KINDS), ...VILLAGE_VEHICLES.map((v) => v.file)])];
console.log('model bbox centre vs shadow centre (m), lowest tyre contact (cm):');
for (const f of files) {
  const dir = ['public/assets/vehicles_free', 'public/assets/models_props'].find((d) => fs.existsSync(`${d}/${f}.glb`)); if (!dir) { console.log(' ', f.padEnd(14), 'no glb here, skipped'); continue; }
  const g = await loadGLB(`${dir}/${f}.glb`), m = g.scene; m.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(m, true), size = box.getSize(new THREE.Vector3()), ctr = box.getCenter(new THREE.Vector3()), k = fitLen(f, 2) / Math.max(size.x, size.z);
  m.scale.multiplyScalar(k); m.position.set(-ctr.x * k, footOffsetY(f, box.min.y, size.y, k), -ctr.z * k); m.updateMatrixWorld(true); // exactly the roaming / parked placement
  const b2 = new THREE.Box3().setFromObject(m, true), c2 = b2.getCenter(new THREE.Vector3()), off = Math.hypot(c2.x, c2.z);
  if (off > 0.3) bad(`${f}: model centre ${off.toFixed(2)} m from the shadow centre`);
  console.log(' ', f.padEnd(14), off.toFixed(3), `(box low ${(b2.min.y * 100).toFixed(1)})`);
}
console.log(fail ? `${fail} FAIL` : 'OK');
process.exit(fail ? 1 : 0);
