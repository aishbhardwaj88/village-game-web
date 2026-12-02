/**
 * 2 Dec: VEHICLES view of the compare scene (?compare=tvuncle, button "Vehicles"). Review only.
 * Four vehicles from public/assets/vehicles_free (auto_rickshaw, old_tractor, motorbike, bicycle) in a row, each with the matching driver / rider
 * variant (src/charVariants.js) seated by its HIPS: the character group is moved every frame so the Hips bone lands on `seat` (vehicle-local metres,
 * +z = nose, +y up, +x = the vehicle's left). Clips: 'drive' (hands on a bar) or 'pedal' (feet on two pedals, 1 rev/s). Per vehicle tuning = the table below.
 * Each vehicle slowly rolls along its own line and wraps; the bicycle gets two fake pedals + crank arms on the clip's own pedal circle (the model is one mesh).
 * BULLOCK CART: public/assets/vehicles_free/bullock_cart.glb (CC-BY, see docs/CREDITS.md) + two animated zebu bulls (zebu_bull.glb, src/zebuBull.js).
 */
import * as THREE from 'three';
import { VEHICLE_FIT, frontFix, footOffsetY } from './vehicleFit.js';

// All points are vehicle-local metres (+z nose, +y up, +x = vehicle's left = rider's left), MEASURED from each model's own vertices (tmp/vehpts.mjs, 2 Dec):
// seat = hips bone target (saddle / cushion top + ~0.08); grip = left grip (right is mirrored in x); foot = left footrest / floor spot (mirrored);
// lean = extra forward lean of the spine (rad); crank (bicycle) = bottom bracket centre + crank radius + pedal x. Hands and feet are put there by two-bone IK every frame.
export const VEHICLES = [
  { id: 'auto', label: 'AUTO', file: 'auto_rickshaw', who: 'drv_auto1', clip: 'drive', H: 1.7, seat: { x: 0, y: 0.70, z: 0.0 }, grip: { x: 0.27, y: 0.93, z: 0.52 }, foot: { x: 0.14, y: 0.27, z: 0.48 }, lean: 0.05 },
  { id: 'tractor', label: 'TRACTOR', file: 'old_tractor', who: 'drv_tractor', clip: 'drive', H: 1.7, seat: { x: 0, y: 1.20, z: -0.72 }, grip: { x: 0.21, y: 1.43, z: -0.27 }, foot: { x: 0.2, y: 0.93, z: -0.22 }, lean: 0.1 },
  { id: 'bike', label: 'MOTORBIKE', file: 'motorbike', who: 'rdr_bike3', clip: 'drive', H: 1.75, seat: { x: 0, y: 0.79, z: -0.33 }, grip: { x: 0.31, y: 0.95, z: 0.08 }, foot: { x: 0.2, y: 0.22, z: 0.02 }, lean: 0.08 },
  { id: 'cycle', label: 'BICYCLE', file: 'bicycle', who: 'rdr_cycle', clip: 'drive', H: 1.75, seat: { x: 0, y: 0.90, z: -0.22 }, grip: { x: 0.22, y: 0.92, z: 0.24 }, crank: { y: 0.31, z: -0.045, r: 0.15, x: 0.11 }, lean: 0.32, pedals: true },
  { id: 'cart', label: 'BULLOCK CART', build: 'cart', who: 'drv_cart', clip: 'sit', H: 1.7, seat: { x: 0, y: 1.09, z: 0.58 }, grip: { x: 0.2, y: 1.2, z: 0.98 }, foot: { x: 0.16, y: 0.5, z: 1.0 }, lean: 0.04, shift: 0 }, // 2 Dec: on the bed's front edge (model bed top y 1.0, front z 0.72 at scale 0.875), legs over the front, hands on knees
];
// vertex-exact bottom of each model in the measured frame (tmp/vehpts.mjs); x/z are centred
const MBOX = { auto_rickshaw: { y: 0 }, old_tractor: { y: 0 }, motorbike: { y: -0.03 }, bicycle: { y: 0 } };
// bulls under the yoke (vehicle frame, +z = nose): x = half spacing, yokeAtBull = the yoke's z in the bull's own metres
const BULLS = { x: 0.45, yokeAtBull: 0.4 };
export const ROLL = { range: 3.2, speed: 0.8 }; // metres rolled before it wraps, m/s
export const SPACING = 6.5;

export function createVehicles(scene) {
  const items = VEHICLES.map((def, i) => {
    const root = new THREE.Group(); root.name = `veh_${def.id}`; root.visible = false; scene.add(root);
    const it = { def, root, model: null, i, rollS: 0, pedals: null };
    (async () => {
      try {
        if (def.build === 'cart') { // CC-BY cart GLB (front +z, ground at y -0.155, wheel dia 1.6, pole tip z 3.2) + the code-built pair of bullocks from src/vehicles.js
          const { fetchModel, getGLTFLoader, assetUrl, exemptModelUrls } = await import('./loaders.js');
          const url = assetUrl('assets/vehicles_free/bullock_cart.glb'); exemptModelUrls.add(url);
          const g = await getGLTFLoader().parseAsync(await fetchModel(url), url.slice(0, url.lastIndexOf('/') + 1));
          const S = 0.875, fix = new THREE.Group(); g.scene.position.y = 0.155; fix.scale.setScalar(S); fix.add(g.scene); // wheels 1.6 -> 1.4 m
          { // the GLB pole lies on the ground (bed y 1.0 -> tip y 0.05); tilt it about the bed end so its tip rests on a yoke across the bullocks' necks (vehicle y 1.43)
            g.scene.updateMatrixWorld(true); let pole = null;
            g.scene.traverse((o) => { if (o.isMesh && !pole && new THREE.Box3().setFromObject(o).max.z > 3.1) pole = o; });
            if (pole) {
              g.scene.attach(pole); const px = 0, py = 1.0, pz = -0.66, tipY = 1.43 / S - 0.155, tipZ = 3.19;
              const a = -(Math.atan2(py - 0.05, tipZ - pz) + Math.atan2(tipY - py, tipZ - pz));
              pole.applyMatrix4(new THREE.Matrix4().makeTranslation(px, py, pz).multiply(new THREE.Matrix4().makeRotationX(a)).multiply(new THREE.Matrix4().makeTranslation(-px, -py, -pz)));
            }
          }
          const tipZv = 3.19 * S; // vehicle-space z of the pole tip
          const yoke = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.09, 0.11), new THREE.MeshStandardMaterial({ color: 0x6b4a2b, roughness: 0.85 }));
          yoke.position.set(0, 1.33, tipZv); root.add(yoke);
          // 2 Dec: two animated zebu bulls (src/zebuBull.js), side by side, facing +z, necks under the yoke just ahead of the hump (bull-local yoke point z 0.40)
          const { loadZebu, makeBull, updateBull } = await import('./zebuBull.js'); it.updateBull = updateBull; const zg = await loadZebu(), bulls = [];
          for (const [sx, ph] of [[-1, 0], [1, 0.45]]) { const b = makeBull(zg, ph); b.root.position.set(sx * BULLS.x, 0, tipZv - BULLS.yokeAtBull); root.add(b.root); bulls.push(b); }
          it.bulls = bulls; root.add(fix); it.model = fix; return;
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
        { // 2 Dec: snap the model onto the measured frame (vertex-exact box, not the loader's bounding boxes): centre x/z and the measured bottom.
          // Live check: the bicycle drew ~0.4 m above where its measured saddle / bottom bracket put the rider and pedals.
          root.updateMatrixWorld(true); const pb = new THREE.Box3().setFromObject(fix, true), mb = MBOX[def.file];
          if (mb && isFinite(pb.min.y)) { const c = pb.getCenter(new THREE.Vector3()); fix.position.set(-c.x, mb.y - pb.min.y, -c.z); it.snap = fix.position.toArray(); }
        }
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
    if (it.bulls) { const sp = it.stopped ? 0 : ROLL.speed; for (const b of it.bulls) it.updateBull(b, dt, sp); }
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
  if (it.pedals) { // pedals on the bicycle's own bottom bracket (measured), turning at 1 rev/s; the feet follow them by IK in fitRider()
    it.crankA = ((performance.now() / 1000) % 1) * Math.PI * 2;
    const c = d.crank, R = c.r;
    for (const p of it.pedals) {
      const a = it.crankA + (p.sx > 0 ? 0 : Math.PI), py = c.y + Math.sin(a) * R, pz = c.z + Math.cos(a) * R, px = p.sx * c.x;
      p.pedal.position.set(px, py, pz); p.local = new THREE.Vector3(px, py + 0.02, pz);
      p.arm.position.set(px * 0.8, (py + c.y) / 2, (pz + c.z) / 2); p.arm.scale.z = R; p.arm.rotation.set(-Math.atan2(py - c.y, pz - c.z), 0, 0);
    }
  }
}

// ---- runtime fit: two-bone IK for hands on the grips and feet on the footrests / pedals (2 Dec). Runs AFTER the mixer (characterAnim post hook).
const _v = () => new THREE.Vector3(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion();
const wp = (o) => o.getWorldPosition(_v());
function rotWorld(bone, q) { // pre-multiply the bone's world rotation by q
  const pw = bone.parent.getWorldQuaternion(new THREE.Quaternion()), bw = bone.getWorldQuaternion(new THREE.Quaternion());
  bone.quaternion.copy(pw.invert().multiply(q.clone().multiply(bw))); bone.updateMatrixWorld(true);
}
function aim(bone, child, target) { const a = wp(bone); rotWorld(bone, _q2.setFromUnitVectors(wp(child).sub(a).normalize(), target.clone().sub(a).normalize())); }
function ik2(A, B, C, T, pole) {
  const S = wp(A), L1 = wp(B).distanceTo(S), L2 = wp(C).distanceTo(wp(B)), dv = T.clone().sub(S);
  const D = Math.max(1e-3, Math.min(dv.length(), L1 + L2 - 1e-3)), u = dv.normalize();
  const a = (L1 * L1 - L2 * L2 + D * D) / (2 * D), h = Math.sqrt(Math.max(0, L1 * L1 - a * a));
  const perp = pole.clone().addScaledVector(u, -pole.dot(u)).normalize();
  const endQ = C.getWorldQuaternion(new THREE.Quaternion());
  aim(A, B, S.clone().addScaledVector(u, a).addScaledVector(perp, h));
  aim(B, C, S.clone().addScaledVector(u, D));
  const cw = C.getWorldQuaternion(new THREE.Quaternion()); rotWorld(C, endQ.multiply(cw.invert())); // keep the hand / foot's own world orientation from the clip
}
function bonesOf(g) {
  if (g.userData.fitBones) return g.userData.fitBones;
  const B = {}, want = ['Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head', 'LeftArm', 'LeftForeArm', 'LeftHand', 'RightArm', 'RightForeArm', 'RightHand', 'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'RightUpLeg', 'RightLeg', 'RightFoot'];
  g.traverse((o) => { if (!o.isBone) return; for (const w of want) if (!B[w] && new RegExp(`(^|rig|:)${w}$`).test(o.name)) B[w] = o; });
  if (want.every((w) => B[w])) g.userData.fitBones = B; return g.userData.fitBones || null;
}
export function fitRider(it, g) {
  if (!it.def.grip) return;
  const B = bonesOf(g); if (!B || !it.model) return;
  if (g.userData.fitQ && B.Spine.quaternion.equals(g.userData.fitQ)) return; // the mixer did not run this frame (LOD step): the pose is still fitted
  const d = it.def, v = it.root; v.updateMatrixWorld(true); g.updateMatrixWorld(true);
  const W = (x, y, z) => v.localToWorld(new THREE.Vector3(x, y, z)), dir = (x, y, z) => new THREE.Vector3(x, y, z).transformDirection(v.matrixWorld);
  const fwd = dir(0, 0, 1), up = new THREE.Vector3(0, 1, 0), left = dir(1, 0, 0);
  // lean the spine forward over the hips, then level the head again
  const headQ = B.Head.getWorldQuaternion(new THREE.Quaternion());
  const lq = new THREE.Quaternion().setFromAxisAngle(left, d.lean || 0); rotWorld(B.Spine, lq);
  const hq = B.Head.getWorldQuaternion(new THREE.Quaternion()); rotWorld(B.Head, headQ.multiply(hq.invert()));
  for (const s of [1, -1]) {
    const L = s > 0 ? 'Left' : 'Right', out = left.clone().multiplyScalar(s);
    const gr = W(s * d.grip.x, d.grip.y - 0.02, d.grip.z - 0.05); // wrist sits just behind the grip, at its height (live check 2 Dec: +0.03 floated the hands over the bar)
    ik2(B[`${L}Arm`], B[`${L}ForeArm`], B[`${L}Hand`], gr, up.clone().multiplyScalar(-1).addScaledVector(out, 0.8).addScaledVector(fwd, -0.4));
    let ft;
    if (it.pedals) { const p = it.pedals.find((q) => q.sx === s); ft = p && p.local ? W(p.local.x, p.local.y + 0.08, p.local.z - 0.05) : null; }
    else ft = W(s * d.foot.x, d.foot.y + 0.08, d.foot.z - 0.05); // ankle above and behind the ball of the foot
    if (ft) ik2(B[`${L}UpLeg`], B[`${L}Leg`], B[`${L}Foot`], ft, fwd.clone().addScaledVector(up, 0.4).addScaledVector(out, 0.15));
  }
  g.userData.fitQ = B.Spine.quaternion.clone();
}
