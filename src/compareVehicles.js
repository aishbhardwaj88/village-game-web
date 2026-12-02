/**
 * 2 Dec: VEHICLES view of the compare scene (?compare=tvuncle, button "Vehicles"). Review only.
 * Four vehicles from public/assets/vehicles_free (auto_rickshaw, old_tractor, motorbike, bicycle) in a row, each with the matching driver / rider
 * variant (src/charVariants.js) seated by its HIPS: the character group is moved every frame so the Hips bone lands on `seat` (vehicle-local metres,
 * +z = nose, +y up, +x = the vehicle's left). Clips: 'drive' (hands on a bar) or 'pedal' (feet on two pedals, 1 rev/s). Per vehicle tuning = the table below.
 * Each vehicle slowly rolls along its own line and wraps; the bicycle gets two fake pedals + crank arms on the clip's own pedal circle (the model is one mesh).
 * BULLOCK CART: built in code (src/vehicles.js buildCartGroup: planked bed, two spoked wheels, yoke, two bullocks), no GLB. Its front is -z, so it is turned PI to match.
 */
import * as THREE from 'three';
import { VEHICLE_FIT, frontFix, footOffsetY } from './vehicleFit.js';

// seat = hips target; grip = where the hands should be (for the log only); H = character height; clip = review clip on the seated character
export const VEHICLES = [
  { id: 'auto', label: 'AUTO', file: 'auto_rickshaw', who: 'drv_auto1', clip: 'drive', H: 1.7, seat: { x: 0, y: 0.68, z: -0.02 } },
  { id: 'tractor', label: 'TRACTOR', file: 'old_tractor', who: 'drv_tractor', clip: 'drive', H: 1.7, seat: { x: 0, y: 1.05, z: -0.35 } },
  { id: 'bike', label: 'MOTORBIKE', file: 'motorbike', who: 'rdr_bike3', clip: 'drive', H: 1.75, seat: { x: 0, y: 0.80, z: -0.20 } },
  { id: 'cycle', label: 'BICYCLE', file: 'bicycle', who: 'rdr_cycle', clip: 'pedal', H: 1.75, seat: { x: 0, y: 0.92, z: -0.26 }, pedals: true },
  { id: 'cart', label: 'BULLOCK CART', build: 'cart', who: 'drv_cart', clip: 'sit', H: 1.7, seat: { x: 0, y: 1.08, z: 1.05 }, shift: 3 },
];
export const ROLL = { range: 3.2, speed: 0.8 }; // metres rolled before it wraps, m/s
export const SPACING = 6.5;

export function createVehicles(scene) {
  const items = VEHICLES.map((def, i) => {
    const root = new THREE.Group(); root.name = `veh_${def.id}`; root.visible = false; scene.add(root);
    const it = { def, root, model: null, i, rollS: 0, pedals: null };
    (async () => {
      try {
        if (def.build === 'cart') { // code-built bullock cart: front is -z, turn it to +z
          const { buildCartGroup } = await import('./vehicles.js');
          const fix = new THREE.Group(); fix.add(buildCartGroup().group); fix.rotation.y = Math.PI; root.add(fix); it.model = fix; return;
        }
        const { fetchModel, getGLTFLoader, assetUrl, exemptModelUrls } = await import('./loaders.js');
        const url = assetUrl(`assets/vehicles_free/${def.file}.glb`); exemptModelUrls.add(url);
        const g = await getGLTFLoader().parseAsync(await fetchModel(url), url.slice(0, url.lastIndexOf('/') + 1));
        const m = g.scene; m.updateMatrixWorld(true);
        const box = new THREE.Box3().setFromObject(m), size = box.getSize(new THREE.Vector3()), ctr = box.getCenter(new THREE.Vector3());
        const k = VEHICLE_FIT[def.file].len / Math.max(size.x, size.z);
        const fix = new THREE.Group();
        m.scale.multiplyScalar(k); m.position.set(-ctr.x * k, footOffsetY(def.file, box.min.y, size.y, k), -ctr.z * k);
        fix.add(m); fix.rotation.y = frontFix(def.file); root.add(fix); it.model = fix;
        if (def.pedals) { // two pedals + crank arms, drawn on the clip's own pedal circle (hips + (+-0.06, -0.33, +0.16) H, radius 0.085 H)
          const mat = new THREE.MeshStandardMaterial({ color: 0x1b1b1b, roughness: 0.6, metalness: 0.5 }), P = [];
          for (const sx of [1, -1]) {
            const pedal = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.025, 0.1), mat), arm = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.02, 1), mat);
            root.add(pedal, arm); P.push({ sx, pedal, arm });
          }
          it.pedals = P;
        }
      } catch (e) { console.warn('[compareVehicles] model failed', def.file, e); }
    })();
    return it;
  });
  return items;
}

/** place + roll every vehicle; `base` = row centre {x,z}, `T` = unit travel direction {x,z}; returns nothing */
export function updateVehicles(items, dt, base, T, groundAt, on) {
  const yaw = Math.atan2(T.x, T.z), n = items.length;
  for (const it of items) {
    it.root.visible = on && !!it.model; if (!on || !it.model) continue;
    it.rollS = (it.rollS + ROLL.speed * dt) % ROLL.range;
    const along = (it.i - (n - 1) / 2) * SPACING + (it.def.shift || 0) + it.rollS - ROLL.range / 2;
    const x = base.x + T.x * along, z = base.z + T.z * along;
    it.root.position.set(x, groundAt(x, z, 0), z); it.root.rotation.y = yaw; it.root.updateMatrixWorld(true);
  }
}

/** seat the character group `g` (hips bone `hips`) at the vehicle's seat; also drives the fake pedals from the pedal action time */
export function seatActor(it, g, hips, actionTime, actionDur) {
  if (!hips) return;
  const d = it.def, v = it.root; v.updateMatrixWorld(true); g.updateMatrixWorld(true);
  const hw = hips.getWorldPosition(new THREE.Vector3()), hl = g.worldToLocal(hw.clone()); // hips in the character group's own frame
  g.rotation.y = v.rotation.y;
  const seatW = v.localToWorld(new THREE.Vector3(d.seat.x, d.seat.y, d.seat.z));
  const off = hl.applyEuler(new THREE.Euler(0, g.rotation.y, 0)); // group scale is 1: rotate the local offset into world
  g.position.set(seatW.x - off.x, seatW.y - off.y, seatW.z - off.z);
  if (it.pedals && actionDur > 0) {
    const ph = (actionTime % actionDur) / actionDur * Math.PI * 2, H = d.H, R = 0.085 * H;
    const cy = d.seat.y - 0.33 * H, cz = d.seat.z + 0.16 * H;
    for (const p of it.pedals) {
      const a = ph + (p.sx > 0 ? 0 : Math.PI), py = cy + Math.sin(a) * R, pz = cz + Math.cos(a) * R, px = p.sx * 0.06 * H + d.seat.x;
      p.pedal.position.set(px, py, pz);
      p.arm.position.set(px, (py + cy) / 2, (pz + cz) / 2); p.arm.scale.z = R; p.arm.rotation.set(-Math.atan2(py - cy, pz - cz), 0, 0);
    }
  }
}
