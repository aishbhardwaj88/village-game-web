import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { DOG } from './dogFollow.js';

/**
 * 5 Dec (Q10): the pariah dog as five rigid parts so it can run: torso (chest, waist, haunch, neck), head, tail, two fore legs and
 * two hind legs, each leg hinged at a hip/shoulder INSIDE the body so its swing never opens a gap. Same shapes and proportions as
 * animals.js buildDogGeometry (lean Indian pariah, sickle tail), just cut at the joints. Rig units: shoulder 0.49, scaled by DOG.SCALE
 * (1.1) at placement -> shoulder ~0.53 m, nose to rump ~0.95 m. Five InstancedMeshes sharing one material (they batch like any other
 * live mesh). Local +Z is the nose. Poses come from src/dogFollow.js dogPose().
 */
const FUR = 0xffffff, DARK = 0x2e2822, PALE = 0xe6dcc8;
const _y = new THREE.Vector3(0, 1, 0);
const V = (x, y, z) => new THREE.Vector3(x, y, z);
function bake(g, color) {
  const c = new THREE.Color(color), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
}
const part = (g, m, color) => { g.applyMatrix4(m); return bake(g, color); };
const ball = (r, sx, sy, sz, x, y, z, color) => part(new THREE.SphereGeometry(r, 10, 8), new THREE.Matrix4().makeScale(sx, sy, sz).setPosition(x, y, z), color);
function capsule(p0, p1, r, color, cap = 4, rad = 8) {
  const dir = new THREE.Vector3().subVectors(p1, p0), len = Math.max(dir.length() - r * 2, 0.001);
  const q = new THREE.Quaternion().setFromUnitVectors(_y, dir.clone().normalize());
  const m = new THREE.Matrix4().makeRotationFromQuaternion(q).setPosition((p0.x + p1.x) / 2, (p0.y + p1.y) / 2, (p0.z + p1.z) / 2);
  return part(new THREE.CapsuleGeometry(r, len, cap, rad), m, color);
}
function taper(top, bot, rt, rb, color) {
  const dir = new THREE.Vector3().subVectors(top, bot), q = new THREE.Quaternion().setFromUnitVectors(_y, dir.clone().normalize());
  const m = new THREE.Matrix4().makeRotationFromQuaternion(q).setPosition((top.x + bot.x) / 2, (top.y + bot.y) / 2, (top.z + bot.z) / 2);
  return part(new THREE.CylinderGeometry(rt, rb, dir.length(), 7), m, color);
}
function finish(geos, shift) { // merge, give the hide texture its UVs, move the hinge to the origin
  const g = mergeGeometries(geos.map((x) => (x.index ? x.toNonIndexed() : x)));
  const pos = g.attributes.position, uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) { uv[i * 2] = pos.getZ(i) * 7 + pos.getX(i) * 9; uv[i * 2 + 1] = pos.getY(i) * 7 + pos.getX(i) * 2; }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  if (shift) g.translate(-shift.x, -shift.y, -shift.z);
  return g;
}

export const HIP_Y = 0.4;                         // leg hinge height inside the body (rig units)
export const FORE_P = V(0.06, HIP_Y, 0.17), HIND_P = V(0.06, HIP_Y, -0.24); // right-hand hinges (x mirrors)
export const HEAD_P = V(0, 0.46, 0.27), TAIL_P = V(0, 0.38, -0.31);
const SIT_PIVOT = V(0, 0.12, -0.3);

export function buildDogParts() {
  const torso = finish([
    ball(0.12, 0.95, 1.05, 1.5, 0, 0.36, 0.12, FUR), ball(0.095, 0.95, 1.0, 1.6, 0, 0.35, -0.12, FUR), ball(0.1, 1.0, 1.0, 1.1, 0, 0.35, -0.24, FUR),
    ball(0.075, 0.9, 0.8, 1.2, 0, 0.3, 0.2, PALE), capsule(V(0, 0.4, 0.2), V(0, 0.5, 0.31), 0.06, FUR, 4, 8),
  ]);
  const geosH = [ball(0.075, 0.95, 0.95, 1.15, 0, 0.51, 0.35, FUR), ball(0.045, 0.9, 0.8, 1.7, 0, 0.485, 0.44, FUR), ball(0.02, 1, 0.8, 1, 0, 0.49, 0.5, DARK)];
  for (const s of [-1, 1]) {
    geosH.push(part(new THREE.ConeGeometry(0.04, 0.1, 5), new THREE.Matrix4().makeRotationZ(s * -0.25).setPosition(s * 0.045, 0.6, 0.32), FUR));
    geosH.push(ball(0.009, 1, 1, 1, s * 0.045, 0.525, 0.4, DARK));
  }
  const head = finish(geosH, HEAD_P);
  const tail = finish([capsule(V(0, 0.38, -0.31), V(0, 0.48, -0.4), 0.025, FUR, 3, 6), capsule(V(0, 0.48, -0.4), V(0, 0.55, -0.34), 0.017, FUR, 3, 6)], TAIL_P);
  const fore = finish([taper(V(0, HIP_Y, 0.17), V(0, 0.03, 0.18), 0.04, 0.02, FUR), ball(0.024, 1, 0.6, 1.4, 0, 0.015, 0.195, PALE)], V(0, HIP_Y, 0.17));
  const hind = finish([taper(V(0, HIP_Y, -0.24), V(0, 0.17, -0.3), 0.05, 0.027, FUR), taper(V(0, 0.17, -0.3), V(0, 0.03, -0.26), 0.025, 0.019, FUR), ball(0.024, 1, 0.6, 1.4, 0, 0.015, -0.245, PALE)], V(0, HIP_Y, -0.24));
  return { torso, head, tail, fore, hind };
}

/** Real size of the rig in metres: shoulder (top of the chest), nose to rump, hip hinge height */
export function dogDims(scale = DOG.SCALE) {
  const p = buildDogParts(), bb = (g) => { g.computeBoundingBox(); return g.boundingBox; };
  const tb = bb(p.torso), hb = bb(p.head);
  const shoulder = 0.36 + 0.12 * 1.05; // top of the chest sphere (centre y 0.36, y radius 0.12 * 1.05)
  const nose = hb.max.z + HEAD_P.z, rump = tb.min.z;
  return { shoulder: shoulder * scale, length: (nose - rump) * scale, legLen: HIP_Y * scale, headTop: (hb.max.y + HEAD_P.y) * scale };
}

const _m = new THREE.Matrix4(), _r = new THREE.Matrix4(), _t = new THREE.Matrix4(), _root = new THREE.Matrix4(), _body = new THREE.Matrix4(), _a = new THREE.Matrix4();
const _p = new THREE.Vector3();

export function createDogRig(material, { scale = DOG.SCALE } = {}) {
  const parts = buildDogParts(), group = new THREE.Group(); group.name = 'dog_rig';
  const make = (geo, n, name) => { const m = new THREE.InstancedMesh(geo, material, n); m.name = name; m.frustumCulled = false; m.castShadow = false; group.add(m); return m; };
  const meshes = { torso: make(parts.torso, 1, 'dog_torso'), head: make(parts.head, 1, 'dog_head'), tail: make(parts.tail, 1, 'dog_tail'), fore: make(parts.fore, 2, 'dog_fore'), hind: make(parts.hind, 2, 'dog_hind') };
  const col = new THREE.Color();
  const rig = {
    group, meshes, scale,
    setColor(hex) { for (const m of Object.values(meshes)) { m.setColorAt(0, col.setHex(hex)); if (m.count > 1) m.setColorAt(1, col); if (m.instanceColor) m.instanceColor.needsUpdate = true; } },
    /** x, y, z: ground point under the dog; yaw; pose from dogPose(); lieScale squashes a sleeping dog (the old curled-up look) */
    place(x, y, z, yaw, pose, lie = 1) {
      const sit = pose.sit, th = pose.pitch - 0.62 * sit;
      _root.makeRotationY(yaw).setPosition(x, y, z).multiply(_a.makeScale(scale, scale * lie, scale));
      // torso: bob / pitch / roll, and the sit (rotate about the rump, drop it onto the ground)
      _body.identity();
      _t.makeTranslation(0, pose.bob - 0.16 * sit, 0); _body.multiply(_t);
      _r.makeRotationZ(pose.roll); _body.multiply(_r);
      _t.makeTranslation(SIT_PIVOT.x, SIT_PIVOT.y, SIT_PIVOT.z); _body.multiply(_t);
      _r.makeRotationX(th); _body.multiply(_r);
      _t.makeTranslation(-SIT_PIVOT.x, -SIT_PIVOT.y, -SIT_PIVOT.z); _body.multiply(_t);
      const torsoM = _root.clone().multiply(_body);
      meshes.torso.setMatrixAt(0, torsoM);
      // head: hinged at the neck, nods against the body rock
      _m.copy(torsoM).multiply(_t.makeTranslation(HEAD_P.x, HEAD_P.y, HEAD_P.z)).multiply(_r.makeRotationX(pose.headPitch + 0.5 * sit)); meshes.head.setMatrixAt(0, _m);
      // tail: wag about Y, lift about X
      _m.copy(torsoM).multiply(_t.makeTranslation(TAIL_P.x, TAIL_P.y, TAIL_P.z)).multiply(_r.makeRotationY(pose.tailYaw)).multiply(_a.makeRotationX(pose.tailPitch - 0.9 * sit)); meshes.tail.setMatrixAt(0, _m);
      // legs: [FL, FR, HL, HR]; left = x -0.06
      for (let i = 0; i < 4; i++) {
        const fore = i < 2, side = i % 2 === 0 ? -1 : 1, hp = fore ? FORE_P : HIND_P, L = pose.legs[i];
        _p.set(side * hp.x, hp.y, hp.z).applyMatrix4(_body); // hinge in the dog's own frame, after the body moved
        const hingeY = _p.y;
        let ang = -L.swing * (1 - sit), sy = 1 - L.lift;
        if (fore) { ang += -th * sit; sy = sy * (1 - sit) + sit * Math.max(0.5, Math.min(1.4, hingeY / HIP_Y)); }
        else { ang += sit * (-1.45 - th); sy = sy * (1 - sit) + sit * 0.7; }
        _m.copy(_root).multiply(_t.makeTranslation(_p.x, _p.y, _p.z)).multiply(_r.makeRotationX(ang)).multiply(_a.makeScale(1, sy, 1));
        (fore ? meshes.fore : meshes.hind).setMatrixAt(i % 2, _m);
      }
      for (const m of Object.values(meshes)) m.instanceMatrix.needsUpdate = true;
    },
  };
  return rig;
}
