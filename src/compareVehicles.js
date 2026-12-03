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
// seat = hips bone target = cushion top + the seated Hips-to-buttocks drop (~0.20-0.25 for these rigs, measured live 2 Dec; NOT +0.08); grip = left grip (right is mirrored in x); foot = left footrest / floor spot (mirrored);
// lean = extra forward lean of the spine (rad); crank (bicycle) = bottom bracket centre + crank radius + pedal x. Hands and feet are put there by two-bone IK every frame.
export const VEHICLES = [
  // 2 Dec (l/m): CONTACT RULE, measured live with __compare.contact() (cm): auto hips 0.865 -> 0.92 (seat -1.4 -> -0.7), wrist.x/y/z = fist-centroid error fed back (fists 5 -> <1 off the grips in y/z);
  // bike hips -> 0.882, pitch 0.05 -> 0.15 (arms were fully stretched: fists 4 cm off), wrist fed back; cycle pitch 0.05 -> 0.33 (fists were 12 cm high/behind: arms too short at 0.05), wrist fed back, hips +0.7 cm
  { id: 'auto', label: 'AUTO', baked: 'auto_rickshaw', file: 'auto_rickshaw', who: 'seat_auto', seated: true, H: 1.30, seat: { x: 0, y: 0.92, z: 0.155 }, grip: { x: 0.273, y: 0.927, z: 0.518 }, wrist: { x: 0.047, y: 0.023, z: -0.066 }, elbow: [0.6, 0.3], pitch: 0.1, foot: { x: 0.155, y: 0.272, z: 0.50 }, ball: 0.023, footPitch: 0.51, knee: [0.4, 0.15], torso: 0.91 }, // 2 Dec (k): owner: huge man, feet off the floor -> auto back to REAL size (len 2.6, height 1.72; x1.10 of 033b2fa undone in world too). Ray-measured (tmp/aray.mjs): cushion top 0.739, floor top 0.268-0.279 under his feet, roof underside 1.62-1.64. Driver stays a 1.70 m man (H 1.30: seat-to-head 0.86); hips = cushion 0.739 + 0.140 drop - 0.015 give. Torso (Spine1/Spine2/Neck offsets) x0.91 = ~4 cm shorter, owner's ask. Feet: sole FLAT on the floor (footPitch = bind ankle->toe angle 0.51, ToeBase 0.023 over the sole). // 2 Dec (i, live): his arms (0.43 m) were 8 cm short of the grips -> hips 5 cm forward on the cushion + whole body (rigid, spine unbent) pitched 0.1 rad: wrists now within ~2 cm of the grips, head top 1.684, lowest sole 0.309 (floor ~0.30). // 2 Dec (i): owner: own seated AUTO DRIVER (autodriver.glb, seated bbox 1.30 = ~1.70 m man, not shrunk). Hips = cushion top 0.85 + 0.140 buttocks drop (0.108 model units x 1.30) - 2 cm cushion give; back upright (pitch 0). Head top ~1.70 vs roof underside 1.79. His modelled soles sit ~10 cm over the floor (auto floor top ~0.30, measured tmp/vp_auto_rickshaw.json): small knee/ankle IK puts the ball of each foot on the floor (bind pose is seated, so it deforms cleanly). Arms: IK onto the grips
  { id: 'tractor', label: 'TRACTOR', baked: 'old_tractor', file: 'old_tractor', who: 'seat_tractor', seated: true, H: 1.205, seat: { x: 0, y: 1.455, z: -0.42 }, grip: { x: 0.186, y: 1.476, z: 0.007 }, wrist: { y: 0.01, z: -0.06 }, elbow: [0.6, 0.3], pitch: 0.05, arm: 1.2, foot: { x: 0.153, y: 0.972, z: 0.04 }, ball: 0.026, footPitch: 0.545, knee: [0.4, 0.15] }, // 2 Dec (l): owner: own seated TRACTOR DRIVER (tractordriver.glb, seated bind pose, 1.70 m man: H 1.205 = seat-to-head 0.87). Ray-measured (tmp/aray.mjs, le0tard tractor): seat cushion top 1.257 at z -0.42 (pan slopes 1.30 at the back z -0.65 to 1.25 at the front edge z -0.33); foot platform = deck top 0.972 (x -0.375..0.375, z -0.3..0.3; the 0.62 plate is a lower side step); steering rim: hub (0,1.537,0.095) r 0.215, wheel tilted ~55 deg (top forward), grip = rim at 4 / 8 o'clock. Hips = cushion 1.257 + buttocks drop 0.199 (0.165 model units x 1.205), no sink. Back upright (rigid body pitch only 0.05 rad, spine unbent). His modelled arms are short (shoulder-to-wrist 0.42 m vs ~0.55 real) and the wheel is 0.48 m from the shoulder: arm bone offsets x1.2 (bone lengths, not bone scale) so his hands reach the rim with bent elbows. Soles: bind sole is 5 cm under the deck -> small knee/ankle IK puts each sole flat on the deck (footPitch = bind ankle->toe 0.545, ToeBase 0.026 over the sole). Was: drv_tractor (driverbase + clip). // earlier: 2 Dec (d): kurta tear under the armpit: hands lower on the rim (~4 / 8 o'clock, was 3 / 9) and elbow pole tucked in (out 0.3, was 0.8) = less upper-arm lift // 2 Dec: new tractor (le0tard, roofless): cushion top 1.33 (+0.20 hips drop), wheel hub (0,1.52,0.105) r 0.215, footplate top 0.65 z -0.25..0.31, measured by tmp/tr/pts.mjs
  { id: 'bike', label: 'MOTORBIKE', baked: 'motorbike', file: 'motorbike', who: 'seat_bike', seated: true, H: 1.28, seat: { x: 0, y: 0.882, z: -0.33 }, grip: { x: 0.31, y: 0.95, z: 0.08 }, wrist: { x: 0.03, y: 0.013, z: -0.078 }, elbow: [1.0, 0.3], pitch: 0.15, sit: { y: 0.695, z: -0.32, c: -0.27 }, /* 2 Dec (m): buttock contact on the seat (seat top 0.70, seat z -0.42..-0.10); sit.y = top + 2.5 cm for the leg-IK thigh-skin drop, live-measured butt gap +0.4 cm, offset +1.3 cm; wrist fed back (fists 1.5 cm) */ foot: { x: 0.16, y: 0.26, z: -0.19 }, knee: [0.2, 0.3] }, // 2 Dec (k): owner: giant rider -> H 1.55 -> 1.28 (a 1.70 m man: seat-to-head 0.87). Ray-measured cushion top 0.70 (z -0.33); hips = 0.70 + 0.143 drop - 0.015. // 2 Dec (h): owner: feet were on the road -> leg IK onto the foot-pegs (previous peg fit), 11-deg pitch hack dropped (0.05 = slight lean). Knee ~54 deg (bind 93): bike is small for him. 2 Dec (g): whole body pitched ~11 deg forward about the hips: feet swing back toward the pegs, torso leans to the bars. 2 Dec (f): SEATED rider, scale 1.55: hips = cushion 0.59 + 0.177 buttocks drop. His fists already sit ~at the grips; only the arms are fitted. Legs as modelled: feet sit forward of / below the pegs
  { id: 'cycle', label: 'BICYCLE', baked: 'bicycle', file: 'bicycle', who: 'seat_cycle', seated: true, H: 1.28, seat: { x: 0, y: 1.027, z: -0.22 }, grip: { x: 0.24, y: 1.02, z: 0.27 }, wrist: { x: 0.036, y: -0.032, z: -0.019 }, elbow: [1.0, 0.3], crank: { y: 0.345, z: -0.05, r: 0.167, x: 0.12 }, pitch: 0.33, sit: { y: 0.80, z: -0.29, c: -0.22 }, /* 2 Dec (m): buttocks on the saddle's wide rear half (saddle top 0.80-0.81, z -0.34..-0.10); gap swings about -3..+3 cm over the crank turn (thigh skin moves with the pedalling leg) */ knee: [0.2, 0.2], pedals: true }, // 2 Dec (k): owner: giant on a small cycle -> rider H 1.55 -> 1.28 (1.70 m man) AND bicycle to real roadster size (len 1.7 -> 1.89: wheel 0.64 -> 0.71 m, saddle top 0.80 -> 0.89, bar 0.92 -> 1.02); hips = saddle 0.888 + 0.143 - 0.01; crank / grips x1.11. // 2 Dec (h): owner: feet on the pedals and MOVING -> crank spins again, leg IK keeps the ball of each foot on its pedal (knee 41-92 deg over the turn, bind 93). // 2 Dec (g): pitch ~11 deg forward: feet ~12 cm back onto the pedals // 2 Dec (f): SEATED rider, scale 1.55, hips = saddle top 0.70 + 0.177. Legs cannot move: the pedals stand still with the crank level (no fake spin)
  { id: 'cart', label: 'BULLOCK CART', baked: 'bullock_cart', build: 'cart', who: 'drv_cart', clip: 'sit', H: 1.7, seat: { x: 0, y: 1.22, z: 0.66 }, grip: { x: 0.13, y: 1.4, z: 1.04 }, foot: { x: 0.16, y: 0.42, z: 1.08 }, lean: 0.04, shift: -1.0 }, // 2 Dec: on the bed's front edge (model bed top y 1.0, front z 0.72 at scale 0.875), legs over the front, hands on knees. Seat y live-measured 2 Dec: bed top 0.97 + buttocks 0.25 below Hips in the sit pose = 1.22 (was 1.01: sat inside the bed)
];
// vertex-exact bottom of each model in the measured frame (tmp/vehpts.mjs); x/z are centred
const MBOX = { auto_rickshaw: { y: 0 }, old_tractor: { y: 0 }, motorbike: { y: -0.03 }, bicycle: { y: 0 } };
// bulls under the yoke (vehicle frame, +z = nose): x = half spacing, yokeAtBull = the yoke's z in the bull's own metres
const BULLS = { x: 0.45, yokeAtBull: 0.4 };
export const ROLL = { range: 3.2, speed: 0.8 }; // metres rolled before it wraps, m/s
export const SPACING = 6.5;

export function createVehicles(scene, ids) { // 3 Dec: optional ids = build only those vehicles (hero seat test loads just the bicycle and the motorbike)
  const items = (ids ? VEHICLES.filter((d) => ids.includes(d.id)) : VEHICLES).map((def, i) => {
    const root = new THREE.Group(); root.name = `veh_${def.id}`; root.visible = false; scene.add(root);
    const it = { def, root, model: null, i, rollS: 0, pedals: null };
    (async () => {
      try {
        if (def.build === 'cart') { // CC-BY cart GLB (front +z, ground at y -0.155, wheel dia 1.6, pole tip z 3.2) + the code-built pair of bullocks from src/vehicles.js
          const { fetchModel, getGLTFLoader, assetUrl, exemptModelUrls } = await import('./loaders.js');
          const url = assetUrl('assets/vehicles_free/bullock_cart.glb'); exemptModelUrls.add(url);
          const g = await getGLTFLoader().parseAsync(await fetchModel(url), url.slice(0, url.lastIndexOf('/') + 1));
          // 2 Dec (b): the GLB cart is tilted 13 deg (pole on the ground). Undo that so the bed is LEVEL (wheel dia 1.36, bed top 0.93 m), then lift only the pole
          // (and the bars that brace it) so its tip rests under a yoke lying across the necks of the two bulls (yoke y 1.33), as on a real bail-gadi.
          const S = 1, fix = new THREE.Group(); g.scene.position.y = 0.21; fix.scale.setScalar(S); fix.add(g.scene); // model ground at y -0.21
          const YOKE_Z = 2.7, YOKE_Y = 1.33;
          g.scene.traverse((o) => { if (o.name && o.name.startsWith('Bullock Cart _22')) o.quaternion.identity(); });
          g.scene.updateMatrixWorld(true);
          { const M = {}, bz = (o) => new THREE.Box3().setFromObject(o);
            g.scene.traverse((o) => { if (o.isMesh) M[o.name] = o; });
            const pole = M.Object_13, bars = [M.Object_11, M.Object_17].filter(Boolean);
            const mat = (pv, ang, sz) => new THREE.Matrix4().makeTranslation(pv.x, pv.y, pv.z).multiply(new THREE.Matrix4().makeRotationX(-ang)).multiply(new THREE.Matrix4().makeScale(1, 1, sz)).multiply(new THREE.Matrix4().makeTranslation(-pv.x, -pv.y, -pv.z));
            g.scene.traverse((o) => { if (o.isMesh && o !== pole && bz(o).min.z > 2.2 && o.name !== 'Object_46') o.visible = false; }); // the GLB's own crossbar: replaced by the yoke below
            if (pole) {
              const pb = bz(pole), py = (pb.min.y + pb.max.y) / 2, pz = 0.75, tipZ = YOKE_Z + 0.05, tipY = YOKE_Y - 0.06; // tip centre just under the yoke; boxes are in vehicle y (g.scene sits 0.21 up), matrices in model y
              const dy = tipY - py, dz = tipZ - pz, a = Math.atan2(dy, dz), sz = Math.hypot(dy, dz) / (pb.max.z - pz);
              g.scene.attach(pole); pole.applyMatrix4(mat(new THREE.Vector3(0, py - 0.21, pz), a, sz));
              const pyAt = (z) => py + (z - pz) * Math.tan(a); // pole height at z: the bracing bars (z 0.06..1.61) must meet it
              for (const bo of bars) { const bb = bz(bo), by = (bb.min.y + bb.max.y) / 2, pv = new THREE.Vector3(0, by - 0.21, 0.06), b = Math.atan2(pyAt(bb.max.z) - by, bb.max.z - 0.06);
                g.scene.attach(bo); bo.applyMatrix4(mat(pv, b, 1)); }
            }
          }
          const tipZv = YOKE_Z; // vehicle-space z of the yoke
          const yoke = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.09, 0.11), new THREE.MeshStandardMaterial({ color: 0x6b4a2b, roughness: 0.85 }));
          yoke.position.set(0, YOKE_Y, tipZv); root.add(yoke);
          // 2 Dec: two animated zebu bulls (src/zebuBull.js), side by side, facing +z, necks under the yoke just ahead of the hump (bull-local yoke point z 0.40)
          const { loadZebu, makeBull, updateBull } = await import('./zebuBull.js'); it.updateBull = updateBull; const zg = await loadZebu(), bulls = [];
          for (const [sx, ph] of [[-1, 0], [1, 0.45]]) { const b = makeBull(zg, ph); b.root.position.set(sx * BULLS.x, 0, tipZv - BULLS.yokeAtBull); root.add(b.root); bulls.push(b); }
          it.bulls = bulls; it.ropes = makeRopes(root, bulls); root.add(fix); it.model = fix; return;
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
  g.rotation.order = 'YXZ'; g.rotation.set(d.pitch || 0, v.rotation.y, 0); // 2 Dec (f): seated rider: optional whole-body forward pitch (the body itself is never bent)
  const seatW = v.localToWorld(new THREE.Vector3(d.seat.x, d.seat.y, d.seat.z));
  const bt = d.sit && g.userData.butt; // 2 Dec (m): owner: buttocks must REST on the seat -> pivot = buttock contact point (rider frame, measured in the seated clip pose by fitRider), not the hip joint
  const piv = bt ? bt.clone() : hl, tgt = bt ? v.localToWorld(new THREE.Vector3(0, d.sit.y + 0.003, d.sit.z)) : seatW; // contact skin 3 mm over the measured seat top
  const off = piv.applyEuler(new THREE.Euler(d.pitch || 0, g.rotation.y, 0, 'YXZ')); // group scale is 1: rotate the local offset into world
  g.position.set(tgt.x - off.x, tgt.y - off.y, tgt.z - off.z);
  if (it.pedals) it.crankA = it.freezeCrank != null ? it.freezeCrank : (d.seated && !d.foot && !d.knee) ? 0 : ((performance.now() / 1000) % 1) * Math.PI * 2; // 2 Dec (f): seated rider's legs cannot move -> crank stands still, level
  placePedals(it);
}

/** pedals on the bicycle's own bottom bracket (measured), turning FORWARD at 1 rev/s (front pedal moves down; owner 2 Dec: it pedalled backwards); the feet follow them by IK in fitRider().
 *  3 Dec: split out of seatActor so the baked-riders view can freeze the crank at the angle the rider was baked at (it.crankA). */
export function placePedals(it) {
  const d = it.def;
  if (it.pedals) {
    const c = d.crank, R = c.r;
    for (const p of it.pedals) {
      const a = it.crankA + (p.sx > 0 ? 0 : Math.PI), py = c.y - Math.sin(a) * R, pz = c.z + Math.cos(a) * R, px = p.sx * c.x;
      p.pedal.position.set(px, py, pz); p.local = new THREE.Vector3(px, py + 0.02, pz);
      p.arm.position.set(px * 0.8, (py + c.y) / 2, (pz + c.z) / 2); p.arm.scale.z = R; p.arm.rotation.set(-Math.atan2(py - c.y, pz - c.z), 0, 0);
    }
  }
}

// ---- runtime fit: two-bone IK for hands on the grips and feet on the footrests / pedals (2 Dec). Runs AFTER the mixer (characterAnim post hook).
const _v = () => new THREE.Vector3(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion();
const wp = (o) => o.getWorldPosition(_v());
export function rotWorld(bone, q) { // pre-multiply the bone's world rotation by q
  const pw = bone.parent.getWorldQuaternion(new THREE.Quaternion()), bw = bone.getWorldQuaternion(new THREE.Quaternion());
  bone.quaternion.copy(pw.invert().multiply(q.clone().multiply(bw))); bone.updateMatrixWorld(true);
}
export function aim(bone, child, target) { const a = wp(bone); rotWorld(bone, _q2.setFromUnitVectors(wp(child).sub(a).normalize(), target.clone().sub(a).normalize())); }
export function ik2(A, B, C, T, pole) {
  const S = wp(A), L1 = wp(B).distanceTo(S), L2 = wp(C).distanceTo(wp(B)), dv = T.clone().sub(S);
  const D = Math.max(1e-3, Math.min(dv.length(), L1 + L2 - 1e-3)), u = dv.normalize();
  const a = (L1 * L1 - L2 * L2 + D * D) / (2 * D), h = Math.sqrt(Math.max(0, L1 * L1 - a * a));
  const perp = pole.clone().addScaledVector(u, -pole.dot(u)).normalize();
  const endQ = C.getWorldQuaternion(new THREE.Quaternion());
  aim(A, B, S.clone().addScaledVector(u, a).addScaledVector(perp, h));
  aim(B, C, S.clone().addScaledVector(u, D));
  const cw = C.getWorldQuaternion(new THREE.Quaternion()); rotWorld(C, endQ.multiply(cw.invert())); // keep the hand / foot's own world orientation from the clip
}
export function bonesOf(g) {
  if (g.userData.fitBones) return g.userData.fitBones;
  const B = {}, want = ['Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head', 'LeftArm', 'LeftForeArm', 'LeftHand', 'RightArm', 'RightForeArm', 'RightHand', 'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'RightUpLeg', 'RightLeg', 'RightFoot'];
  g.traverse((o) => { if (!o.isBone) return; for (const w of [...want, 'LeftToeBase', 'RightToeBase']) if (!B[w] && new RegExp(`(^|rig|:)${w}$`).test(o.name)) B[w] = o; });
  if (want.every((w) => B[w])) g.userData.fitBones = B; return g.userData.fitBones || null;
}
const FIT = ['Spine', 'Head', 'LeftArm', 'LeftForeArm', 'LeftHand', 'RightArm', 'RightForeArm', 'RightHand', 'LeftUpLeg', 'LeftLeg', 'LeftFoot', 'RightUpLeg', 'RightLeg', 'RightFoot'];
const FOOT_PITCH = 0.6; // rad: ankle -> ball-of-foot line points this far below horizontal, which leaves the sole about flat (slight toe-down) on the pedal / footrest
export function fitFoot(it, B, s, L, out, W, fwd, up, footDir) {
  const d = it.def;
    // the BALL of the foot (ToeBase bone, ~3 cm above the sole) goes on the pedal / footrest top; the ankle target is worked back from it along a near-flat foot
    let ball;
    if (it.pedals) { const p = it.pedals.find((q) => q.sx === s); ball = p && p.local ? W(p.local.x, p.local.y + 0.01, p.local.z) : null; } // p.local = pedal centre + 0.02 (its top face)
    else ball = W(s * d.foot.x, d.foot.y + (d.ball != null ? d.ball : 0.03), d.foot.z); // d.ball = ToeBase height over the sole (auto: sole flat on the floor)
    if (!ball) return;
    const toe = B[`${L}ToeBase`], fl = toe ? wp(toe).distanceTo(wp(B[`${L}Foot`])) : 0.14;
    const ankle = ball.clone().addScaledVector(footDir, -fl);
    ik2(B[`${L}UpLeg`], B[`${L}Leg`], B[`${L}Foot`], ankle, fwd.clone().addScaledVector(up, d.knee ? d.knee[0] : 0.4).addScaledVector(out, d.knee ? d.knee[1] : 0.15));
    if (toe) aim(B[`${L}Foot`], toe, ball); // point the foot at the pedal so the sole sits on it, whatever the clip's ankle angle was
}
/** 2 Dec (owner review): idempotent. The clip pose is saved right after the mixer and restored before every fit, so this may run more than once a frame
 *  (post-mixer hook AND after seatActor moved the rider + pedals); the last call always uses this frame's pedal angle and seat position, so the feet stay on the turning pedals. */
export function fitRider(it, g) {
  if (!it.def.grip) return;
  const B = bonesOf(g); if (!B || !it.model) return;
  const fresh = !g.userData.fitQ || !B.Spine.quaternion.equals(g.userData.fitQ); // the mixer wrote a new pose since the last fit
  if (fresh) g.userData.baseQ = FIT.map((n) => B[n].quaternion.clone());
  else if (g.userData.baseQ) FIT.forEach((n, i) => B[n].quaternion.copy(g.userData.baseQ[i]));
  const d = it.def, v = it.root; v.updateMatrixWorld(true); g.updateMatrixWorld(true);
  const W = (x, y, z) => v.localToWorld(new THREE.Vector3(x, y, z)), dir = (x, y, z) => new THREE.Vector3(x, y, z).transformDirection(v.matrixWorld);
  const fwd = dir(0, 0, 1), up = new THREE.Vector3(0, 1, 0), left = dir(1, 0, 0);
  // lean the spine forward over the hips, then level the head again
  const fp = d.footPitch != null ? d.footPitch : FOOT_PITCH, footDir = fwd.clone().multiplyScalar(Math.cos(fp)).addScaledVector(up, -Math.sin(fp));
  if (d.torso) { // 2 Dec (k): owner: shorter torso -> Spine1 / Spine2 / Neck bone OFFSETS x d.torso (no bone scale: girth, head and arms keep their size). Set from the saved bind offsets every call (idempotent)
    const T0 = g.userData.torso0 || (g.userData.torso0 = ['Spine1', 'Spine2', 'Neck'].map((n) => B[n].position.clone()));
    ['Spine1', 'Spine2', 'Neck'].forEach((n, i) => B[n].position.copy(T0[i]).multiplyScalar(d.torso)); g.updateMatrixWorld(true);
  }
  if (d.arm) { // 2 Dec (l): tractor driver: short modelled arms -> ForeArm / Hand bone OFFSETS x d.arm (no bone scale: sleeve girth and hand size kept). From saved bind offsets every call (idempotent)
    const AN = ['LeftForeArm', 'LeftHand', 'RightForeArm', 'RightHand'], A0 = g.userData.arm0 || (g.userData.arm0 = AN.map((n) => B[n].position.clone()));
    AN.forEach((n, i) => B[n].position.copy(A0[i]).multiplyScalar(d.arm)); g.updateMatrixWorld(true);
  }
  if (d.sit && !g.userData.butt) { g.updateMatrixWorld(true); const b = buttPoint(g, B.Hips, true); if (b) g.userData.butt = b; } // clip pose (bones just restored), before any IK
  if (d.seated) { // 2 Dec (f): owner: legs and torso EXACTLY as modelled (leg IK / spine bending = rubber legs + cracked shirt). Only the arms are fitted to the grips.
    for (const s of [1, -1]) {
      const L = s > 0 ? 'Left' : 'Right', out = left.clone().multiplyScalar(s);
      const gr = W(s * (d.grip.x + (d.wrist.x || 0)), d.grip.y + d.wrist.y, d.grip.z + d.wrist.z); // wrist.x: + = outward (2 Dec (l), contact rule)
      ik2(B[`${L}Arm`], B[`${L}ForeArm`], B[`${L}Hand`], gr, up.clone().multiplyScalar(-1).addScaledVector(out, d.elbow[0]).addScaledVector(fwd, -d.elbow[1]));
      if (d.foot || it.pedals) fitFoot(it, B, s, L, out, W, fwd, up, footDir); // 2 Dec (h): seated-bind mesh: knee/hip moves near the 90 deg bind bend deform cleanly -> feet on pegs / turning pedals
    }
    g.userData.fitQ = B.Spine.quaternion.clone(); return;
  }
  const headQ = B.Head.getWorldQuaternion(new THREE.Quaternion());
  const lq = new THREE.Quaternion().setFromAxisAngle(left, d.lean || 0); rotWorld(B.Spine, lq);
  if (d.upright != null) { // 2 Dec (e): clip's upper spine is bent forward ~45 deg (hips->neck): stand each spine segment up to `upright` rad from vertical, in the vehicle's side plane
    const tdir = up.clone().multiplyScalar(Math.cos(d.upright)).addScaledVector(fwd, Math.sin(d.upright));
    for (const [b, c] of [['Spine', 'Spine1'], ['Spine1', 'Spine2'], ['Spine2', 'Neck']]) aim(B[b], B[c], wp(B[b]).add(tdir));
  }
  const hq = B.Head.getWorldQuaternion(new THREE.Quaternion()); rotWorld(B.Head, headQ.multiply(hq.invert()));
  if (d.headPitch) rotWorld(B.Head, new THREE.Quaternion().setFromAxisAngle(left, d.headPitch)); // 2 Dec (j): owner: tractor driver's face tipped to the sky -> nod the head down
  for (const s of [1, -1]) {
    const L = s > 0 ? 'Left' : 'Right', out = left.clone().multiplyScalar(s);
    const gr = W(s * d.grip.x, d.grip.y + (d.wrist ? d.wrist.y : -0.02), d.grip.z + (d.wrist ? d.wrist.z : -0.05)); // wrist sits just behind the grip, at its height (live check 2 Dec: +0.03 floated the hands over the bar)
    ik2(B[`${L}Arm`], B[`${L}ForeArm`], B[`${L}Hand`], gr, up.clone().multiplyScalar(-1).addScaledVector(out, d.elbow ? d.elbow[0] : 0.8).addScaledVector(fwd, -(d.elbow ? d.elbow[1] : 0.4))); // elbow: [out, back] pole, per vehicle
    if (d.palm) { // 2 Dec: no weighted fingers, so the whole hand is turned: its wrist -> middle-finger axis (bone +Y) points forward and down over the grip, same on both sides (the clip left the far hand open, fingers up)
      const H = B[`${L}Hand`], cur = new THREE.Vector3(0, 1, 0).applyQuaternion(H.getWorldQuaternion(new THREE.Quaternion())).normalize();
      rotWorld(H, new THREE.Quaternion().setFromUnitVectors(cur, fwd.clone().multiplyScalar(d.palm[0]).addScaledVector(up, d.palm[1]).addScaledVector(out, d.palm[2] || 0).normalize()));
    }
    fitFoot(it, B, s, L, out, W, fwd, up, footDir);
  }
  g.userData.fitQ = B.Spine.quaternion.clone();
  if (it.ropes) updateRopes(it, B);
}

/** 2 Dec (m): BUTTOCK CONTACT POINT, rider-group frame: skin under the pelvis (Hips / UpLeg-weighted, within 9 cm sideways and -8..+5 cm fore-aft of the hip joint,
 *  i.e. between the sit bones, not the thighs). Lowest skin, then the mean of the skin within 1.5 cm of it -> (hips x, lowest y, mean z). raw: also return the lowest y itself. */
function buttPoint(g, hips, cache) {
  const V = THREE.Vector3, hl = g.worldToLocal(hips.getWorldPosition(new V())), pts = [];
  g.traverse((m) => {
    if (!m.isSkinnedMesh || !m.visible) return;
    const P = m.geometry.attributes.position, SI = m.geometry.attributes.skinIndex, SW = m.geometry.attributes.skinWeight, bones = m.skeleton.bones, v = new V();
    for (let i = 0; i < P.count; i++) {
      let bi = 0, bw = -1; for (let j = 0; j < 4; j++) { const w = SW.getComponent(i, j); if (w > bw) { bw = w; bi = SI.getComponent(i, j); } }
      if (!bones[bi] || !/(Hips|UpLeg)$/i.test(bones[bi].name)) continue;
      m.getVertexPosition(i, v); m.localToWorld(v); g.worldToLocal(v);
      const x = v.x - hl.x, y = v.y - hl.y, z = v.z - hl.z; if (Math.abs(x) > 0.09 || z < -0.08 || z > 0.05 || y > 0 || y < -0.3) continue;
      pts.push(v.x, v.y, v.z);
    }
  });
  if (!pts.length) return null;
  let lo = Infinity; for (let k = 1; k < pts.length; k += 3) lo = Math.min(lo, pts[k]);
  let z = 0, n = 0; for (let k = 0; k < pts.length; k += 3) if (pts[k + 1] < lo + 0.015) { z += pts[k + 2]; n++; }
  return new V(hl.x, lo, z / n);
}

// ---- 2 Dec: nose ropes (nakel) of the bullock cart. Real carts: each bull has a thin jute rope through the nose, running back to the driver's hands. 
// Two tubes, rebuilt every frame from the bull's nose (head-end bone + offset, bull-local) to the hand bone, with a gentle sag. Jute texture set, normal + roughness.
const NOSE = { bone: 'Quadruped_Skeleton_Chest1_end_063', off: new THREE.Vector3(0, -0.12, 0.1), sag: 0.16, r: 0.006 };
function makeRopes(root, bulls) {
  const mat = new THREE.MeshStandardMaterial({ color: 0xc9b58a, roughness: 1 });
  import('./loaders.js').then(({ assetUrl }) => {
    const L = new THREE.TextureLoader(), set = (t, srgb) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(60, 1); if (srgb) t.colorSpace = THREE.SRGBColorSpace; mat.needsUpdate = true; return t; };
    mat.map = set(L.load(assetUrl('assets/textures/jute/jute_color.webp')), true); mat.normalMap = set(L.load(assetUrl('assets/textures/jute/jute_normal.webp')));
    mat.roughnessMap = set(L.load(assetUrl('assets/textures/jute/jute_roughness.webp'))); mat.color.set(0xb0a080);
  }).catch(() => {});
  return [1, -1].map((sx) => { // sx +1 = the vehicle's left bull / left hand
    const bull = bulls.find((b) => Math.sign(b.root.position.x) === sx), mesh = new THREE.Mesh(new THREE.BufferGeometry(), mat);
    mesh.frustumCulled = false; mesh.castShadow = true; mesh.name = 'nose_rope'; root.add(mesh);
    return { sx, bull, mesh, bone: bull.model.getObjectByName(NOSE.bone) };
  });
}
function updateRopes(it, B) {
  const root = it.root; root.updateMatrixWorld(true);
  for (const r of it.ropes) {
    if (!r.bone) continue;
    r.bull.model.updateMatrixWorld(true);
    const nose = root.worldToLocal(r.bone.getWorldPosition(new THREE.Vector3()).add(NOSE.off.clone().transformDirection(r.bull.root.matrixWorld).multiplyScalar(NOSE.off.length()))); // end-of-head bone + a bull-local offset (metres)
    const hand = root.worldToLocal(B[r.sx > 0 ? 'LeftHand' : 'RightHand'].getWorldPosition(new THREE.Vector3()));
    hand.y -= 0.04; // rope held in the palm, just under the wrist line
    const pts = [], n = 6, span = hand.distanceTo(nose);
    for (let i = 0; i <= n; i++) { const t = i / n; pts.push(nose.clone().lerp(hand, t).add(new THREE.Vector3(0, -Math.sin(Math.PI * t) * NOSE.sag * Math.min(1, span / 1.6), 0))); }
    const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, NOSE.r, 5, false);
    r.mesh.geometry.dispose(); r.mesh.geometry = g;
  }
}

/** 2 Dec: CONTACT RULE (owner): read-only measurement, cm (negative = sunk in). Skinned positions (mesh.getVertexPosition applies the bones);
 *  vertical rays = own triangle test against the vehicle root's visible meshes (pedals included, the rider is not under the root).
 *  seat: support = surface under the hip joint; only buttock skin (Hips/UpLeg-weighted, within 20 cm plan of the hips) standing over that same surface (+-3 cm) counts.
 *  soleL/R: lowest sole skin within 5 cm (plan) of the measured support point (pedal top / peg top / floor spot = def.foot), so an engine case or
 *  frame beside the foot is never mistaken for the support; the heel (14 cm behind the ball) is not over the peg / pedal and is not counted. gripL/R: hand-skin centroid minus grip point, vehicle frame [dist, dx, dy, dz]. */
export function measureContact(it, g) {
  const V = g.position.constructor, d = it.def, cm = (x) => Math.round(x * 1000) / 10;
  it.root.updateMatrixWorld(true); g.updateMatrixWorld(true);
  const tris = [];
  it.root.traverseVisible((o) => {
    if (!o.isMesh || o.isSkinnedMesh || !o.geometry || !o.geometry.attributes.position) return;
    const P = o.geometry.attributes.position, I = o.geometry.index, n = I ? I.count : P.count, a = new V(), b = new V(), c = new V();
    for (let k = 0; k < n; k += 3) {
      a.fromBufferAttribute(P, I ? I.getX(k) : k).applyMatrix4(o.matrixWorld); b.fromBufferAttribute(P, I ? I.getX(k + 1) : k + 1).applyMatrix4(o.matrixWorld); c.fromBufferAttribute(P, I ? I.getX(k + 2) : k + 2).applyMatrix4(o.matrixWorld);
      tris.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
    }
  });
  const surf = (x, z, yTop) => { // highest vehicle surface at (x, z) at or below yTop, or null
    let best = null;
    for (let k = 0; k < tris.length; k += 9) {
      const ax = tris[k], az = tris[k + 2], bx = tris[k + 3], bz = tris[k + 5], cx = tris[k + 6], cz = tris[k + 8];
      if (x < Math.min(ax, bx, cx) || x > Math.max(ax, bx, cx) || z < Math.min(az, bz, cz) || z > Math.max(az, bz, cz)) continue;
      const det = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz); if (Math.abs(det) < 1e-12) continue;
      const l1 = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / det, l2 = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / det, l3 = 1 - l1 - l2;
      if (l1 < 0 || l2 < 0 || l3 < 0) continue;
      const y = l1 * tris[k + 1] + l2 * tris[k + 4] + l3 * tris[k + 7];
      if (y <= yTop && (best === null || y > best)) best = y;
    }
    return best;
  };
  let H = null; g.traverse((o) => { if (!H && o.isBone && /(^|rig|:)Hips$/.test(o.name)) H = o; }); if (!H) return null;
  const hips = H.getWorldPosition(new V()), groups = { seat: [], L: [], R: [], LH: [], RH: [] };
  g.traverse((m) => {
    if (!m.isSkinnedMesh || !m.visible) return;
    const P = m.geometry.attributes.position, SI = m.geometry.attributes.skinIndex, SW = m.geometry.attributes.skinWeight, bones = m.skeleton.bones, v = new V();
    for (let i = 0; i < P.count; i++) {
      let bi = 0, bw = -1; for (let j = 0; j < 4; j++) { const w = SW.getComponent(i, j); if (w > bw) { bw = w; bi = SI.getComponent(i, j); } }
      const nm = bones[bi] ? bones[bi].name : '';
      const key = /Left(Foot|ToeBase|Toe_End)$/.test(nm) ? 'L' : /Right(Foot|ToeBase|Toe_End)$/.test(nm) ? 'R' : /LeftHand/.test(nm) ? 'LH' : /RightHand/.test(nm) ? 'RH' : /(Hips|UpLeg)$/.test(nm) ? 'seat' : null;
      if (!key) continue;
      m.getVertexPosition(i, v); m.localToWorld(v);
      if (key === 'seat' && (Math.hypot(v.x - hips.x, v.z - hips.z) > 0.2 || v.y < hips.y - 0.3)) continue; // buttocks + thigh undersides near the hip joint; skin > 30 cm below it is hanging cloth
      groups[key].push(v.x, v.y, v.z);
    }
  });
  const onSupport = (arr, cx, cz, rad, S, tol) => { // smallest skin-minus-support over skin standing on the support surface S
    if (S === null) return null; let best = null;
    for (let k = 0; k < arr.length; k += 3) {
      if (Math.hypot(arr[k] - cx, arr[k + 2] - cz) > rad) continue;
      const s = surf(arr[k], arr[k + 2], S + 0.06); if (s === null || Math.abs(s - S) > tol) continue;
      const gp = arr[k + 1] - s; if (best === null || gp < best) best = gp;
    }
    return best === null ? null : cm(best);
  };
  const seatS = surf(hips.x, hips.z, hips.y);
  const sole = (s, arr) => { // support = the measured support point (pedal top / peg top / floor spot, vehicle frame); lowest sole skin within 5 cm (plan) of it
    let t = null;
    if (it.pedals) { const p = it.pedals.find((q) => q.sx === s); if (p && p.local) t = p.local.clone().setY(p.local.y - 0.0075); } // p.local = pedal centre + 0.02; box top = centre + 0.0125
    else if (d.foot) t = new V(s * d.foot.x, d.foot.y, d.foot.z);
    if (!t) return null; let lo = null; const v = new V();
    for (let k = 0; k < arr.length; k += 3) { v.set(arr[k], arr[k + 1], arr[k + 2]); it.root.worldToLocal(v); if (Math.hypot(v.x - t.x, v.z - t.z) <= 0.05 && (lo === null || v.y < lo)) lo = v.y; }
    return lo === null ? null : cm(lo - t.y);
  };
  const fist = (arr, s) => {
    if (!arr.length || !d.grip) return null; let x = 0, y = 0, z = 0; const n = arr.length / 3;
    for (let k = 0; k < arr.length; k += 3) { x += arr[k]; y += arr[k + 1]; z += arr[k + 2]; }
    const l = it.root.worldToLocal(new V(x / n, y / n, z / n)), gx = s * d.grip.x;
    return [cm(Math.hypot(l.x - gx, l.y - d.grip.y, l.z - d.grip.z)), cm(l.x - gx), cm(l.y - d.grip.y), cm(l.z - d.grip.z)];
  };
  let butt; // 2 Dec (m): buttock contact point (current pose) vs the seat top straight under it: [gap cm (+ = above), offset cm along the seat from its centre (+ = forward)]
  if (d.sit) { const b = buttPoint(g, H); if (b) { const w = g.localToWorld(b.clone()), s = surf(w.x, w.z, w.y + 0.05), l = it.root.worldToLocal(w.clone()); butt = [s === null ? null : cm(w.y - s), cm(l.z - (d.sit.c != null ? d.sit.c : d.sit.z))]; } }
  return { id: d.id, butt, seat: onSupport(groups.seat, hips.x, hips.z, 0.2, seatS, 0.03), soleL: sole(1, groups.L), soleR: sole(-1, groups.R), gripL: fist(groups.LH, 1), gripR: fist(groups.RH, -1), crank: it.crankA != null ? Math.round(it.crankA * 57.3) : undefined };
}

/**
 * 3 Dec (traffic task 5): BAKE a posed rider to plain static geometry (vehicle-local metres), read by tools/rider-bake.mjs.
 * `frame` = the object whose local frame the points are expressed in (the vehicle root for seated riders, the actor group for standing ones).
 * Every visible mesh under `g` (skinned meshes are evaluated with the CURRENT bone pose, i.e. exactly what fitRider left on screen; accessories included).
 * Per primitive: positions, uvs, indices, per-vertex class (0 skin/other, 1 shirt = torso + arm bones, 2 trousers = leg bones, used for the colour variants),
 * the material colour and its map as a 512 px PNG data URL.
 */
export function bakeRider(frame, g) {
  frame.updateMatrixWorld(true); g.updateMatrixWorld(true);
  const inv = frame.matrixWorld.clone().invert(), out = [], v = new THREE.Vector3();
  const shown = (o) => { for (; o && o !== g.parent; o = o.parent) if (!o.visible) return false; return true; };
  g.traverse((m) => {
    if (!m.isMesh || !shown(m)) return;
    const geo = m.geometry, P = geo.attributes.position, UV = geo.attributes.uv; if (!P) return;
    const SI = geo.attributes.skinIndex, SW = geo.attributes.skinWeight, bones = m.skeleton && m.skeleton.bones, pos = [], cls = [], uv = [];
    for (let i = 0; i < P.count; i++) {
      if (m.isSkinnedMesh) m.getVertexPosition(i, v); else v.fromBufferAttribute(P, i);
      v.applyMatrix4(m.matrixWorld).applyMatrix4(inv); pos.push(+v.x.toFixed(4), +v.y.toFixed(4), +v.z.toFixed(4));
      if (UV) uv.push(+UV.getX(i).toFixed(4), +UV.getY(i).toFixed(4));
      let c = 0; if (SI && bones) { let bi = 0, bw = -1; for (let j = 0; j < 4; j++) { const w = SW.getComponent(i, j); if (w > bw) { bw = w; bi = SI.getComponent(i, j); } } const n = bones[bi] ? bones[bi].name : ''; c = /(UpLeg|Leg)$/i.test(n) ? 2 : /(Spine|Arm|ForeArm|Shoulder|Neck)\d?$/i.test(n) ? 1 : 0; }
      cls.push(c);
    }
    const idx = geo.index ? Array.from(geo.index.array) : Array.from({ length: P.count }, (_, i) => i);
    const mat = Array.isArray(m.material) ? m.material[0] : m.material; let tex = null;
    const img = mat && mat.map && mat.map.image;
    if (img && (img.width || img.videoWidth)) { const c = document.createElement('canvas'); c.width = c.height = 512; c.getContext('2d').drawImage(img, 0, 0, 512, 512); tex = c.toDataURL('image/png'); }
    out.push({ name: m.name, pos, uv, idx, cls, tex, color: mat && mat.color ? mat.color.toArray() : [1, 1, 1], flipY: mat && mat.map ? mat.map.flipY : false, rough: mat && mat.roughness != null ? mat.roughness : 0.85 });
  });
  return { prims: out, crankA: it.crankA };
}

/** 3 Dec: "Baked riders" view: load public/assets/models/rider_<type>.glb (+ rider_manifest.json) onto each vehicle root so the baked poses can be checked. */
export async function attachBaked(it) {
  if (it.bakedDone) return; it.bakedDone = true;
  try {
    const { fetchModel, getGLTFLoader, assetUrl, exemptModelUrls } = await import('./loaders.js');
    const man = it.def.baked && (await (await fetch(assetUrl('assets/models/rider_manifest.json'))).json())[it.def.baked];
    if (!man) return;
    const url = assetUrl(`assets/models/rider_${it.def.baked}.glb`); exemptModelUrls.add(url);
    const g = await getGLTFLoader().parseAsync(await fetchModel(url), url.slice(0, url.lastIndexOf('/') + 1));
    g.scene.name = 'baked_rider'; it.root.add(g.scene); it.bakedRider = g.scene;
    if (it.pedals && man.crankA != null) { it.crankA = man.crankA; it.freezeCrank = man.crankA; placePedals(it); }
  } catch (e) { console.warn('[attachBaked]', it.def.id, e); }
}
