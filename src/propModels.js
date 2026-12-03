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
import { createVehicleShadowSet, vehicleSurfaceY } from './vehicleContactShadow.js';
import { PM, BULL_CARTS } from './propModelsData.js';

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
