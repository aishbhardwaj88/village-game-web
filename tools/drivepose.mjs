/**
 * 2 Dec: DRIVE and PEDAL clips for the two base characters (driverbase, riderbase), built from the upright part of the raw `sit` clip
 * (seated on a seat, thighs level, knees 90 degrees, back straight). Two-bone IK, then every bone's local TRS is written into a new clip:
 *   drive: both hands on an imaginary handlebar at chest height, 0.22 m ahead of the chest (model units, character = 1.0 tall), fingers curled round the bar,
 *          legs as in sit; 2 keyframes (static, the game adds the vehicle's own motion)
 *   pedal: the same upper body; the feet follow two pedals 180 degrees apart (cadence 1 rev / second), feet kept level, knees forward. Loops.
 * Call addDrive(doc) after the clips are named (needs 'sit'). Positions are in the rig's own space (1 unit = whole body height).
 */
import * as THREE from 'three';
import { buildRig, clipData, pose, rotWorld } from './tvaunty-rig.mjs';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const wpos = (b) => b.getWorldPosition(V());
function aim(bone, child, target) { // rotate `bone` so the segment bone->child points at target
  const a = wpos(bone), d = wpos(child).sub(a).normalize(), w = target.clone().sub(a).normalize();
  rotWorld(bone, new THREE.Quaternion().setFromUnitVectors(d, w));
}
function ik2(rig, root, mid, end, T, pole) { // two-bone IK: root joint, mid joint (elbow / knee), end joint (wrist / ankle)
  const S = wpos(rig.byName[root]), L1 = wpos(rig.byName[mid]).distanceTo(S), L2 = wpos(rig.byName[end]).distanceTo(wpos(rig.byName[mid]));
  const dv = T.clone().sub(S), D = Math.min(dv.length(), L1 + L2 - 1e-4), u = dv.clone().normalize();
  const a = (L1 * L1 - L2 * L2 + D * D) / (2 * D), h = Math.sqrt(Math.max(0, L1 * L1 - a * a));
  const perp = pole.clone().addScaledVector(u, -pole.dot(u)).normalize();
  const elbow = S.clone().addScaledVector(u, a).addScaledVector(perp, h);
  aim(rig.byName[root], rig.byName[mid], elbow);
  aim(rig.byName[mid], rig.byName[end], S.clone().addScaledVector(u, D));
}
const FINGERS = ['Index', 'Middle', 'Ring', 'Pinky'];
function curl(rig, side, amount) { // curl the fingers round a bar: rotate each finger joint about the hand's own X axis
  for (const f of FINGERS) for (let k = 1; k <= 3; k++) { const b = rig.byName[`${side}Hand${f}${k}`]; if (b) b.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), amount[k - 1] * (side === 'Left' ? 1 : 1))); }
  for (let k = 1; k <= 2; k++) { const b = rig.byName[`${side}HandThumb${k}`]; if (b) b.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), 0.3 * (side === 'Left' ? 1 : -1))); }
  rig.top.updateMatrixWorld(true);
}

export function addDrive(doc, { bar = V(0.15, 0.0, 0.0), barUp = 0.24, barFwd = 0.25, pedalDown = 0.33, pedalFwd = 0.16, pedalR = 0.085, curlAmt = [0.9, 1.1, 0.8] } = {}) {
  const root = doc.getRoot(), rig = buildRig(doc), cd = clipData(doc, 'sit'), buf = root.listBuffers()[0];
  const joints = rig.joints.map((j) => j.getName().replace('mixamorig:', ''));
  const hasT = new Set(), hasR = new Set(); for (const [n, c] of Object.entries(cd.ch)) { if (c.translation) hasT.add(n); if (c.rotation) hasR.add(n); }
  const FRAME = 12; // upright, hands in lap (t ~ 0.54 s)
  const mk = (name, nF, fps, fn) => {
    const times = new Float32Array(nF).map((_, k) => k / fps), data = {};
    for (let k = 0; k < nF; k++) {
      pose(rig, cd, FRAME);
      fn(k / Math.max(1, nF - 1));
      rig.top.updateMatrixWorld(true);
      for (const n of joints) { const b = rig.byName[n]; (data[n] ||= { r: [], t: [] }); data[n].r.push(b.quaternion.x, b.quaternion.y, b.quaternion.z, b.quaternion.w); data[n].t.push(b.position.x, b.position.y, b.position.z); }
    }
    const anim = doc.createAnimation(name), ta = doc.createAccessor().setType('SCALAR').setArray(times).setBuffer(buf);
    for (const j of rig.joints) {
      const n = j.getName().replace('mixamorig:', ''), d = data[n];
      for (const [path, arr, type, ok] of [['rotation', d.r, 'VEC4', hasR.has(n)], ['translation', d.t, 'VEC3', hasT.has(n)]]) {
        if (!ok) continue;
        const s = doc.createAnimationSampler().setInput(ta).setOutput(doc.createAccessor().setType(type).setArray(new Float32Array(arr)).setBuffer(buf)).setInterpolation('LINEAR');
        anim.addSampler(s); anim.addChannel(doc.createAnimationChannel().setTargetNode(j).setTargetPath(path).setSampler(s));
      }
    }
    return anim;
  };
  const hipsP = () => wpos(rig.byName.Hips);
  const upper = () => { // hands on the bar
    const h = hipsP();
    for (const [side, sx] of [['Left', 1], ['Right', -1]]) {
      const T = V(h.x + sx * bar.x, h.y + barUp, h.z + barFwd);
      ik2(rig, `${side}Arm`, `${side}ForeArm`, `${side}Hand`, T, V(sx * 0.7, -1, -0.5));
      curl(rig, side, curlAmt);
    }
  };
  const flatFoot = {};
  const legs = (phase) => {
    const h = hipsP();
    for (const [side, sx, ph] of [['Left', 1, 0], ['Right', -1, Math.PI]]) {
      const foot = rig.byName[`${side}Foot`], q0 = foot.getWorldQuaternion(new THREE.Quaternion());
      const a = phase * Math.PI * 2 + ph, T = V(h.x + sx * 0.06, h.y - pedalDown + Math.sin(a) * pedalR, h.z + pedalFwd + Math.cos(a) * pedalR);
      ik2(rig, `${side}UpLeg`, `${side}Leg`, `${side}Foot`, T, V(sx * 0.1, 0.15, 1));
      const q1 = foot.getWorldQuaternion(new THREE.Quaternion()); // keep the sole level: undo the shin's rotation
      rotWorld(foot, q0.clone().multiply(q1.invert()));
    }
  };
  mk('drive', 2, 1, () => upper());
  mk('pedal', 25, 24, (p) => { upper(); legs(p); });
  pose(rig, cd, 0);
  console.log('drivepose: added drive + pedal clips');
}
