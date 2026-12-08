/**
 * Stage 3 models (3 Dec 2026): bullock carts with a yoked pair of zebu bulls. Sketchfab CC BY, slimmed with tools/shrink.js
 * (public/assets/models_props/: bull_cart 37 KB / 408 tris, bull_zebu 375 KB / 2.5k tris, 256 px WebP; no animation played).
 * Parked vehicles (flying_pigeon, cycle_lowpoly) and the wooden well are placed by the existing rows in src/villageVehicles.js and
 * src/placedPropsChowk.js, which read src/propModelsData.js. Streams after Play (gateRadius 0) through src/propGate.js, one shared
 * request per file, hidden by distance by propGate. Bulls are skinned but never animated; they only cast no shadow (cart does).
 * Credits: tmp/order/credits-stage3.md (merged into docs/CREDITS.md by the lead).
 */
import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { colliderBoxFromTransform } from './collision.js';
import { registerPropSite } from './propGate.js';
import { mipBiasMaterial, mipBiasObject } from './characterLight.js';
import { createVehicleShadowSet, vehicleSurfaceY } from './vehicleContactShadow.js';
import { addCartCargo } from './cartCargo.js'; // 4 Dec: loaded carts
import { PM, BULL_CARTS, UNWIRED, UNWIRED_SIZES } from './propModelsData.js';
import { classify, admit } from './decorRegistry.js';

const CART_LEN = 3.6, BULL_LEN = 1.9; // real lengths in m: cart bed + shafts, zebu nose to tail
const CART_BACK = -2.5, CART_FRONT = CART_BACK + CART_LEN; // cart spans local z -2.5..1.1; the pair stands ahead of the shaft tips
const BULL_Z = CART_FRONT + 0.45, BULL_X = 0.42; // bull centre along the heading, half the gap between the two bulls
const SET_W = 2.0, SET_L = 5.05;

const boxOf = (o) => { o.updateMatrixWorld(true); return new THREE.Box3().setFromObject(o); };

export function registerBullCarts(scene, groundAt) {
  BULL_CARTS.forEach((c, i) => {
    registerPropSite({
      name: `bull_cart_${i}`, gateRadius: 0, center: { x: c.x, z: c.z }, extent: 6,
      items: [{ url: `${PM}bull_cart.glb`, size: CART_LEN }, { url: `${PM}bull_zebu.glb`, size: BULL_LEN }],
      makeGroup: () => new THREE.Group(), build: (gltfs, group) => buildSet(c, gltfs, group, groundAt, i),
    });
  });
}

function buildSet(c, gltfs, group, groundAt, idx) {
  const [cartG, bullG] = gltfs;
  if (!cartG || !bullG) return;
  mipBiasObject(bullG.scene);
  const set = new THREE.Group();
  set.name = `bull_cart_set_${idx}`;
  // cart: scaled to CART_LEN along z, standing on y 0, centred on x, its rear at local z CART_BACK
  const cart = cartG.scene.clone(true);
  let b = boxOf(cart), sz = b.getSize(new THREE.Vector3());
  const kc = (CART_LEN / sz.z) * c.s;
  const cartWrap = new THREE.Group(); cartWrap.add(cart); cartWrap.scale.setScalar(kc);
  cartWrap.position.set(-(b.min.x + sz.x / 2) * kc, -b.min.y * kc, (CART_BACK * c.s) - b.min.z * kc);
  let woodMat = null;
  cart.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; woodMat = woodMat || o.material; } });
  set.add(cartWrap);
  addCartCargo(set, 'bull_cart', c.x, c.z, c.s); // some parked carts carry a load (src/cartCargo.js PARKED_LOADS)
  // bulls: two clones of the same skinned model (no mixer, so they stand in the bind pose), slightly different size and heading
  const ref = boxOf(bullG.scene), rs = ref.getSize(new THREE.Vector3());
  [-1, 1].forEach((side, n) => {
    const bull = cloneSkinned(bullG.scene);
    const k = (BULL_LEN / rs.z) * (n ? 0.97 : 1.02) * c.s;
    const w = new THREE.Group(); w.add(bull); w.scale.setScalar(k);
    w.position.set(-(ref.min.x + rs.x / 2) * k + side * BULL_X * c.s, -ref.min.y * k, (BULL_Z * c.s) - (ref.min.z + rs.z / 2) * k);
    w.rotation.y = side * 0.03; // a hair apart, never parallel
    bull.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = true; o.frustumCulled = false; } });
    set.add(w);
  });
  // yoke: one wooden beam across the pair at shoulder height, sharing the cart's wood material (no extra texture)
  if (woodMat) {
    const yoke = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, BULL_X * 2 * c.s + 0.5, 6), woodMat);
    yoke.rotation.z = Math.PI / 2; yoke.position.set(0, 1.12 * c.s, (BULL_Z + 0.32) * c.s);
    set.add(yoke);
  }
  const sy = vehicleSurfaceY(groundAt, c.x, c.z);
  const shadows = createVehicleShadowSet(1, `bull_cart_shadow_${idx}`);
  group.add(shadows.mesh);
  shadows.place(0, c.x, sy, c.z, c.yaw, SET_L * c.s, SET_W * c.s);
  set.position.set(c.x, sy, c.z);
  set.rotation.y = c.yaw; // +z is the nose of both models, so heading yaw works like the parked vehicles
  set.userData.propSize = SET_L * c.s;
  set.updateMatrixWorld(true);
  set.userData.colliderBoxes = [colliderBoxFromTransform(SET_W * c.s, SET_L * c.s, new THREE.Matrix4().makeRotationY(c.yaw).setPosition(c.x, 0, c.z))];
  group.add(set);
}

/**
 * 4 Dec 2026: the unwired Poly Haven props (src/propModelsData.js UNWIRED): planters, nursery tray, gloves, garden table and chairs.
 * Streams after Play (gateRadius 0). One propGate site per 60 m cluster; per file one holder with one InstancedMesh per mesh of the model
 * (shared geometry and material, so a file costs its mesh count in draw calls whatever the copies). No shadows, no lights, no colliders.
 * Not placed (no host wall, interior, or road only): wall clocks, wall and pipe lamps, fans, tube lights, hose, bulb, spectacles, gate, latch,
 * barriers, manhole cover, sprinkler, tropical plants. See docs/MISSING_ASSETS.md section 1.
 */
const CLUSTER_M = 60;
export function registerUnwiredProps(scene, groundAt) {
  const cl = [];
  // 9 Dec: the planter boxes went on the ground unfiltered; every pot / plant row now goes through the one registry (dropped unless on a built otla top / against a wall)
  for (const v of UNWIRED.filter((q) => { const k = classify(q.file); return !k || admit(k, q.file, q.x, groundAt ? groundAt(q.x, q.z) : 0, q.z, 'registerUnwiredProps'); })) {
    let c = cl.find((k) => Math.hypot(k.x0 - v.x, k.z0 - v.z) < CLUSTER_M);
    if (!c) { c = { x0: v.x, z0: v.z, list: [] }; cl.push(c); }
    c.list.push(v);
  }
  cl.forEach((c, i) => {
    c.x = c.list.reduce((s, v) => s + v.x, 0) / c.list.length; c.z = c.list.reduce((s, v) => s + v.z, 0) / c.list.length;
    c.extent = Math.max(...c.list.map((v) => Math.hypot(v.x - c.x, v.z - c.z))) + 4;
    c.files = [...new Set(c.list.map((v) => v.file))];
    registerPropSite({
      name: `unwired_props_${i}`, gateRadius: 0, center: { x: c.x, z: c.z }, extent: c.extent,
      items: c.files.map((f) => ({ url: `${UNWIRED_SIZES[f].dir}${f}.glb`, size: UNWIRED_SIZES[f].len })),
      makeGroup: () => new THREE.Group(), build: (gltfs, group) => buildUnwired(c, gltfs, group, groundAt),
    });
  });
}

function buildUnwired(c, gltfs, group, groundAt) {
  c.files.forEach((file, fi) => {
    const g = gltfs[fi], z = UNWIRED_SIZES[file], rows = c.list.filter((v) => v.file === file);
    if (!g || !z) return;
    const root = g.scene; root.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(root), size = box.getSize(new THREE.Vector3()), ctr = box.getCenter(new THREE.Vector3());
    const ref = z.dim === 'h' ? size.y : z.dim === 'l' ? Math.max(size.x, size.z) : Math.max(size.x, size.y, size.z);
    const holder = new THREE.Group();
    holder.name = `unwired_${file}`; holder.position.set(c.x, 0, c.z);
    holder.userData.propSize = z.len;
    const mats = rows.map((v) => {
      const k = (z.len * v.s) / ref, y = groundAt ? groundAt(v.x, v.z) : 0;
      return new THREE.Matrix4().compose(new THREE.Vector3(v.x - c.x, y, v.z - c.z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), v.yaw), new THREE.Vector3(1, 1, 1))
        .multiply(new THREE.Matrix4().makeScale(k, k, k)).multiply(new THREE.Matrix4().makeTranslation(-ctr.x, -box.min.y, -ctr.z));
    });
    root.traverse((o) => {
      if (!o.isMesh) return;
      const im = new THREE.InstancedMesh(o.geometry, o.material, rows.length);
      mats.forEach((m, n) => im.setMatrixAt(n, m.clone().multiply(o.matrixWorld)));
      im.instanceMatrix.needsUpdate = true; im.castShadow = false; im.receiveShadow = true; im.frustumCulled = false;
      holder.add(im);
    });
    group.add(holder);
  });
}
