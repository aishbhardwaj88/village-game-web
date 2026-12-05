import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { getGLTFLoader } from './loaders.js';
import { mipBiasMaterial, mipBiasObject } from './characterLight.js';
import { urlExists } from './assetSlots.js';
import { keepOnGround, markFigure, settleDy } from './standOn.js';
import * as agents from './agents.js'; // 5 Dec: animals report to the shared registry; vehicles never hit them
import { drawnRoadClearance, roadEmptyPush, ROAD_EMPTY_MARGIN } from './mapRoads.js';

// 25 Nov, her order (ROADS MUST BE EMPTY): no animal stands or roams on a road. Every placement is pushed straight away from the nearest road
// until its body (the collider box corners) is 0.3 m beyond the drawn edge, and the slow roam never picks a spot closer than that.
// An animal that cannot be pushed clear within ROAD_EMPTY_MAX_MOVE is removed (set ROAD_EMPTY_REMOVE false to put them back).
const ROAD_EMPTY_MAX_MOVE = 4;
const ROAD_EMPTY_REMOVE = true;
export const ROAD_EMPTY_LOG = [];
function roadEmptyPlacements(list, halfLen, halfWid, kind) {
  const out = [];
  for (const p of list) {
    const ry = p.rotationY ?? 0, fx = Math.sin(ry), fz = Math.cos(ry), sx = fz, sz = -fx;
    const hl = typeof halfLen === 'function' ? halfLen(p) : halfLen, hw = typeof halfWid === 'function' ? halfWid(p) : halfWid;
    const probes = [[0, 0]];
    for (const a of [-1, 0, 1]) for (const b of [-1, 1]) probes.push([fx * hl * a + sx * hw * b, fz * hl * a + sz * hw * b]);
    const r = roadEmptyPush(p.x, p.z, probes, ROAD_EMPTY_MAX_MOVE, 0.6);
    if (r && r.moved === 0) { out.push(p); continue; }
    if (r) { ROAD_EMPTY_LOG.push({ kind, from: [+p.x.toFixed(2), +p.z.toFixed(2)], to: [+r.x.toFixed(2), +r.z.toFixed(2)], moved: +r.moved.toFixed(2) }); out.push({ ...p, x: r.x, z: r.z }); continue; }
    ROAD_EMPTY_LOG.push({ kind, from: [+p.x.toFixed(2), +p.z.toFixed(2)], removed: true }); // removed 25 Nov: stood on road, her order
    if (!ROAD_EMPTY_REMOVE) out.push(p);
  }
  return out;
}

// docs/FINISH_LINE.md Animals line: "the M6 monkey as a recognisable monkey" — it was
// a scaled-down generic humanoid capsule (src/npc.js's createNPC, tinted brown), not a
// monkey shape at all. Built here instead, same one-Mesh/one-shared-vertex-coloured-
// material convention src/vehicles.js's pmesh/bakeColor uses, so swapping it in costs
// zero extra draw calls: it replaces the capsule 1-for-1 in the same group slot (only
// ever visible during the M6 chase), and the result is still exactly one merged Mesh.
//
// Built at real-world size directly (no external .scale.setScalar hack) — a medium
// rural macaque/langur, ~0.5m body, running on all fours, tail arcing up behind it.
// Local +Z is the front, matching src/npcRoutines.js's atan2(dx, dz) rotation
// convention (NOT src/vehicles.js's -Z-front convention).

const HIDE = 0x6b5338; // warm greyish-brown fur
const FACE = 0xcbb089; // lighter muzzle/face patch

function bakeColor(geometry, color) {
  const c = new THREE.Color(color);
  const count = geometry.attributes.position.count;
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geometry;
}

function part(geometry, matrix, color) {
  geometry.applyMatrix4(matrix);
  return bakeColor(geometry, color);
}

const _zAxis = new THREE.Vector3(0, 0, 1);
const _dir = new THREE.Vector3();
const _mid = new THREE.Vector3();
const _quat = new THREE.Quaternion();

/** A thin box spanning exactly between two 3D points (both ends meet their
 * neighbour exactly — same reasoning as src/vehicles.js's tubeBetween, generalised
 * to any direction, not just the Y-Z plane, since legs/tail vary in X too). */
function boxBetween(p0, p1, thickness, color) {
  _dir.subVectors(p1, p0);
  const length = _dir.length();
  _mid.addVectors(p0, p1).multiplyScalar(0.5);
  _quat.setFromUnitVectors(_zAxis, _dir.clone().normalize());
  const geo = new THREE.BoxGeometry(thickness, thickness, length);
  const m = new THREE.Matrix4().makeRotationFromQuaternion(_quat);
  m.setPosition(_mid.x, _mid.y, _mid.z);
  return part(geo, m, color);
}

const _yAxis = new THREE.Vector3(0, 1, 0);

/** Same idea as boxBetween() but a round capsule instead of a box — used for the
 * cattle/dog rework (Wave 4 item 4: "smoother body shapes" instead of blocky boxes
 * for legs/neck/tail). CapsuleGeometry's own long axis is Y, so this rotates Y to
 * the p0->p1 direction rather than boxBetween's Z. */
function capsuleBetween(p0, p1, radius, color, capSegments = 4, radialSegments = 8) {
  _dir.subVectors(p1, p0);
  const length = Math.max(_dir.length() - radius * 2, 0.001);
  _mid.addVectors(p0, p1).multiplyScalar(0.5);
  _quat.setFromUnitVectors(_yAxis, _dir.clone().normalize());
  const geo = new THREE.CapsuleGeometry(radius, length, capSegments, radialSegments);
  const m = new THREE.Matrix4().makeRotationFromQuaternion(_quat);
  m.setPosition(_mid.x, _mid.y, _mid.z);
  return part(geo, m, color);
}

const P = (x, y, z) => new THREE.Vector3(x, y, z);

/** Returns a single merged Mesh — a rhesus macaque on all fours: deep chest tapering to a
 * slim waist, haunch, shoulder hump, round skull with a pale bare face and brow, small ears,
 * tapered limbs with hands/feet, and a long tail arcing up behind. Fur texture is shared
 * with the cattle/dogs (hideTextures), so no new asset bytes. */
export function buildMonkeyMesh() {
  const geos = [];
  const sc = (g, sx, sy, sz, x, y, z, color) => part(g, new THREE.Matrix4().makeScale(sx, sy, sz).setPosition(x, y, z), color);
  const taper = (top, bot, rt, rb, color) => {
    const dir = new THREE.Vector3().subVectors(top, bot);
    const q = new THREE.Quaternion().setFromUnitVectors(_yAxis, dir.clone().normalize());
    const m = new THREE.Matrix4().makeRotationFromQuaternion(q).setPosition((top.x + bot.x) / 2, (top.y + bot.y) / 2, (top.z + bot.z) / 2);
    return part(new THREE.CylinderGeometry(rt, rb, dir.length(), 8), m, color);
  };
  const BELLY = 0xa89878, DARK = 0x2a211a, RUMP = 0x9a6a50;

  // Torso: chest, waist, haunch, shoulder hump, pale belly.
  geos.push(sc(new THREE.SphereGeometry(0.1, 12, 10), 1.0, 1.0, 1.5, 0, 0.33, 0.1, HIDE));
  geos.push(sc(new THREE.SphereGeometry(0.085, 10, 8), 0.95, 0.95, 1.5, 0, 0.32, -0.08, HIDE));
  geos.push(sc(new THREE.SphereGeometry(0.095, 10, 8), 1.05, 1.0, 1.1, 0, 0.32, -0.19, HIDE));
  geos.push(sc(new THREE.SphereGeometry(0.075, 8, 6), 1.0, 0.9, 1.1, 0, 0.37, 0.14, HIDE)); // shoulders
  geos.push(sc(new THREE.SphereGeometry(0.07, 8, 6), 0.9, 0.55, 1.7, 0, 0.26, 0.02, BELLY));
  geos.push(sc(new THREE.SphereGeometry(0.035, 6, 5), 1.2, 0.8, 0.8, 0, 0.31, -0.28, RUMP)); // bare rump patch

  // Neck and head: round skull, heavy brow, pale bare face, muzzle, nose, eyes, ears.
  geos.push(capsuleBetween(P(0, 0.36, 0.17), P(0, 0.42, 0.25), 0.055, HIDE, 4, 8));
  geos.push(sc(new THREE.SphereGeometry(0.075, 12, 10), 1.0, 1.0, 1.05, 0, 0.44, 0.27, HIDE)); // skull
  geos.push(sc(new THREE.SphereGeometry(0.06, 10, 8), 1.0, 0.85, 0.9, 0, 0.425, 0.315, FACE)); // face
  geos.push(sc(new THREE.SphereGeometry(0.04, 8, 6), 1.1, 0.8, 1.2, 0, 0.405, 0.365, FACE)); // muzzle
  geos.push(sc(new THREE.SphereGeometry(0.075, 8, 4), 1.05, 0.28, 0.6, 0, 0.475, 0.31, DARK)); // brow ridge
  geos.push(sc(new THREE.SphereGeometry(0.009, 5, 4), 3, 1, 1, 0, 0.402, 0.402, DARK)); // nostrils
  for (const side of [-1, 1]) {
    geos.push(sc(new THREE.SphereGeometry(0.012, 6, 5), 1, 1, 1, side * 0.028, 0.452, 0.35, DARK)); // eye
    geos.push(sc(new THREE.SphereGeometry(0.03, 8, 6), 0.4, 1.0, 1.0, side * 0.078, 0.445, 0.265, FACE)); // ear
  }

  // Tail: tapering, thick at the base and curving up over the rump.
  const tailPts = [P(0, 0.33, -0.27), P(0, 0.38, -0.37), P(0, 0.5, -0.43), P(0, 0.63, -0.4), P(0, 0.7, -0.31)];
  const tailR = [0.026, 0.023, 0.019, 0.014, 0.008];
  for (let i = 0; i < 4; i++) geos.push(taper(tailPts[i + 1], tailPts[i], tailR[i + 1], tailR[i], HIDE));
  for (let i = 1; i < 5; i++) geos.push(sc(new THREE.SphereGeometry(tailR[i], 6, 5), 1, 1, 1, tailPts[i].x, tailPts[i].y, tailPts[i].z, HIDE));

  // Legs mid-gallop: thigh/upper arm, bent knee/elbow, lower limb, hand/foot.
  const limbs = [
    // [shoulder/hip, joint, paw, radius, x sign]
    [P(-0.07, 0.31, 0.16), P(-0.08, 0.17, 0.24), P(-0.08, 0.015, 0.29)], // front-left planted forward
    [P(0.07, 0.31, 0.16), P(0.09, 0.24, 0.25), P(0.09, 0.14, 0.2)], // front-right lifted
    [P(-0.07, 0.3, -0.18), P(-0.09, 0.22, -0.3), P(-0.09, 0.12, -0.26)], // back-left lifted
    [P(0.07, 0.3, -0.18), P(0.09, 0.15, -0.14), P(0.09, 0.015, -0.2)], // back-right planted
  ];
  for (const [hip, knee, paw] of limbs) {
    geos.push(taper(hip, knee, 0.042, 0.03, HIDE));
    geos.push(taper(knee, paw, 0.03, 0.019, HIDE));
    geos.push(sc(new THREE.SphereGeometry(0.03, 8, 6), 1, 1, 1, knee.x, knee.y, knee.z, HIDE)); // knee/elbow
    geos.push(sc(new THREE.SphereGeometry(0.042, 8, 6), 1, 1, 1, hip.x, hip.y, hip.z, HIDE)); // shoulder/hip
    geos.push(sc(new THREE.SphereGeometry(0.026, 6, 5), 1, 0.55, 1.5, paw.x, Math.max(paw.y - 0.005, 0.012), paw.z + 0.015, DARK));
  }

  const merged = mergeGeometries(geos);
  const pos = merged.attributes.position;
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    uv[i * 2] = pos.getZ(i) * 7 + pos.getX(i) * 9;
    uv[i * 2 + 1] = pos.getY(i) * 7 + pos.getX(i) * 2;
  }
  merged.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  const hide = hideTextures();
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, map: hide.map, bumpMap: hide.bump, bumpScale: 1.0, roughnessMap: hide.bump });
  const mesh = new THREE.Mesh(merged, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/** Drop-in replacement for src/npc.js's createNPC(), for the monkey only. */
export function createMonkeyNPC(position, rotationY = 0, name = 'npc_monkey') {
  const group = new THREE.Group();
  group.name = name;
  const mesh = buildMonkeyMesh();
  group.add(mesh);
  group.userData.mesh = mesh;
  group.position.set(position.x, 0, position.z);
  group.rotation.y = rotationY;
  markFigure(mesh);
  keepOnGround(group, (scene) => { const dy = settleDy(scene, mesh); if (Math.abs(dy) < 1.2) mesh.position.y += dy; }, true); // paws on the surface (src/standOn.js)
  return group;
}

// ---------------------------------------------------------------------------
// FINISH_LINE.md Animals line: "cows/buffalo, street dogs". Both are built as a
// single shared geometry fed into an InstancedMesh (the src/bazaarLife.js pattern —
// one draw call regardless of herd size), not one Mesh per animal. A neutral
// near-white vertex colour on the hide (horns/hooves stay their own dark baked
// tint) leaves room for InstancedMesh.setColorAt to supply the real per-instance
// colour — cows tan/white, buffalo dark grey/black — so ONE bovine mesh covers
// both animals MAP.md asks for, at the cost of one draw call rather than two.
// Both are standing/idle only (no leg animation) — a real roaming/moving herd is a
// bigger feature than this pass's "recognisable, present in the world" bar, same
// trade-off this session already made for the monkey's running pose being static
// per-frame rather than animated.
// ---------------------------------------------------------------------------

const HIDE_NEUTRAL = 0xd8d4c8; // near-white — InstancedMesh.setColorAt multiplies the real tint over this
const HORN_DARK = 0x3a332a;

/** Returns raw geometry (not a Mesh) — body/hump/neck/head/horns/4 static legs, same
 * InstancedMesh-base purpose as before, reworked for Wave 4 item 4 ("cows/buffalo
 * read tiny and blocky — real size, ~1.4m at the shoulder, smoother body shapes"):
 * the torso/neck/legs/tail are now round capsules instead of flat boxes (same
 * capsuleBetween() technique the monkey rework already proved out for limbs), and
 * the shoulder height is tuned to a real ~1.4m (torsoY + torsoRadius below). Buffalo
 * vs. cow is still one shared geometry (one InstancedMesh, one draw call either
 * way) — createCattleHerd() applies the "heavier/bigger" difference as a per-
 * instance non-uniform scale baked into that instance's own matrix, so the extra
 * bulk costs nothing structurally. */
export function buildBovineGeometry({ legs = true, udder = true, lying = false } = {}) {
  if (lying) { legs = false; udder = false; }
  const geos = [];
  const legLen = 0.82;
  const torsoRadius = 0.3;
  const torsoHalfLen = 0.55;
  const torsoY = legLen + torsoRadius;
  const sc = (g, sx, sy, sz, x, y, z, color) => part(g, new THREE.Matrix4().makeScale(sx, sy, sz).setPosition(x, y, z), color);

  // Barrel: one long ribcage/flank ellipsoid, a slightly higher rump, and the zebu shoulder hump.
  geos.push(sc(new THREE.SphereGeometry(0.34, 16, 12), 0.95, 0.97, 2.1, 0, torsoY, 0.05, HIDE_NEUTRAL));
  geos.push(sc(new THREE.SphereGeometry(0.3, 12, 10), 0.92, 0.95, 1.1, 0, torsoY + 0.04, -0.4, HIDE_NEUTRAL));
  geos.push(sc(new THREE.SphereGeometry(0.2, 10, 8), 0.7, 0.85, 1.2, 0, torsoY + 0.27, 0.4, HIDE_NEUTRAL));
  geos.push(sc(new THREE.SphereGeometry(0.12, 8, 6), 0.6, 1.0, 1.9, 0, torsoY - 0.2, 0.62, HIDE_NEUTRAL)); // dewlap
  if (udder) geos.push(sc(new THREE.SphereGeometry(0.1, 8, 6), 1, 0.9, 1.1, 0, torsoY - 0.3, -0.42, 0xc9a595)); // udder

  // Neck (stout, tapering to the head) and a long wedge-shaped face.
  const neckBase = P(0, torsoY + 0.05, torsoHalfLen + torsoRadius - 0.35);
  const neckTop = P(0, torsoY + 0.25, torsoHalfLen + torsoRadius + 0.3);
  geos.push(capsuleBetween(neckBase, neckTop, 0.19, HIDE_NEUTRAL, 4, 12));
  const headY = torsoY + 0.24;
  const headZ = torsoHalfLen + torsoRadius + 0.5;
  geos.push(sc(new THREE.SphereGeometry(0.14, 12, 10), 0.85, 1.0, 1.45, 0, headY, headZ, HIDE_NEUTRAL));
  geos.push(sc(new THREE.SphereGeometry(0.09, 8, 6), 1, 0.8, 1.0, 0, headY - 0.07, headZ + 0.2, HORN_DARK)); // muzzle
  for (const side of [-1, 1]) {
    geos.push(part(new THREE.ConeGeometry(0.03, 0.2, 6), new THREE.Matrix4().makeRotationZ(side * -0.6).setPosition(side * 0.14, headY + 0.14, headZ - 0.12), 0xd8d0bb));
    geos.push(sc(new THREE.SphereGeometry(0.08, 8, 6), 1.1, 0.3, 0.7, side * 0.17, headY + 0.03, headZ - 0.12, HIDE_NEUTRAL)); // ear
    geos.push(sc(new THREE.SphereGeometry(0.016, 6, 5), 1, 1, 1, side * 0.1, headY + 0.04, headZ + 0.05, 0x1a1410));
  }

  // Legs: one smooth tapering cylinder each, dark hoof; hind legs set slightly back at the hock.
  if (legs) for (const [lx, lz, hind] of [[-0.19, 0.5, 0], [0.19, 0.5, 0], [-0.19, -0.5, 1], [0.19, -0.5, 1]]) {
    const top = P(lx, torsoY - 0.05, lz), bot = P(lx, 0.09, lz - (hind ? 0.08 : 0));
    const dir = new THREE.Vector3().subVectors(top, bot);
    const len = dir.length();
    const q = new THREE.Quaternion().setFromUnitVectors(_yAxis, dir.clone().normalize());
    const m = new THREE.Matrix4().makeRotationFromQuaternion(q).setPosition((top.x + bot.x) / 2, (top.y + bot.y) / 2, (top.z + bot.z) / 2);
    geos.push(part(new THREE.CylinderGeometry(hind ? 0.12 : 0.1, 0.045, len, 10), m, HIDE_NEUTRAL));
    geos.push(sc(new THREE.CylinderGeometry(0.055, 0.07, 0.09, 8), 1, 1, 1.15, bot.x, 0.045, bot.z, HORN_DARK));
  }

  if (!lying) {
    // Tail: thin rope with a dark switch tuft.
    geos.push(capsuleBetween(P(0, torsoY + 0.2, -torsoHalfLen - torsoRadius + 0.05), P(0, 0.4, -torsoHalfLen - torsoRadius - 0.1), 0.022, HIDE_NEUTRAL, 3, 6));
    geos.push(sc(new THREE.SphereGeometry(0.05, 6, 5), 1, 2.2, 1, 0, 0.32, -torsoHalfLen - torsoRadius - 0.1, HORN_DARK));
  } else {
    // Lying down, chewing cud (G1: the road cow used to be the standing cow sunk 0.76 m, legs and tail through the road).
    // The barrel rests on the ground, forelegs folded under the chest, one hind leg out to the side, tail on the ground.
    const drop = 0.7;
    for (const g of geos) g.translate(0, -drop, 0);
    for (const side of [-1, 1]) {
      geos.push(capsuleBetween(P(side * 0.2, 0.075, 0.5), P(side * 0.17, 0.07, 0.14), 0.075, HIDE_NEUTRAL, 4, 8)); // folded foreleg
      geos.push(sc(new THREE.SphereGeometry(0.06, 8, 6), 1.1, 0.8, 1.2, side * 0.17, 0.05, 0.12, HORN_DARK)); // hoof tucked under
    }
    geos.push(capsuleBetween(P(0.3, 0.13, -0.5), P(0.5, 0.08, -0.08), 0.085, HIDE_NEUTRAL, 4, 8)); // hind leg out to the side
    geos.push(sc(new THREE.SphereGeometry(0.06, 8, 6), 1.2, 0.8, 1.1, 0.52, 0.05, -0.02, HORN_DARK));
    geos.push(capsuleBetween(P(-0.27, 0.11, -0.55), P(-0.31, 0.08, -0.22), 0.08, HIDE_NEUTRAL, 4, 8)); // hind leg folded under
    geos.push(capsuleBetween(P(0, torsoY + 0.2 - drop, -torsoHalfLen - torsoRadius + 0.05), P(0.14, 0.03, -1.0), 0.022, HIDE_NEUTRAL, 3, 6)); // tail
    geos.push(sc(new THREE.SphereGeometry(0.05, 6, 5), 2.0, 0.6, 1, 0.22, 0.032, -1.03, HORN_DARK));
  }

  const merged = mergeGeometries(geos);
  // Seamless projected UVs so one hide texture runs across every part (hair grain, soft patches).
  const pos = merged.attributes.position;
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    uv[i * 2] = pos.getZ(i) * 0.9 + pos.getX(i) * 1.3;
    uv[i * 2 + 1] = pos.getY(i) * 0.9 + pos.getX(i) * 0.4;
  }
  merged.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return merged;
}

/** Shared hide material (grain map + bump) for a single, non-instanced bovine mesh, e.g. the bullock cart's pair.
 * `tint` multiplies the near-white vertex colours, like setColorAt does for the herd. */
export function createHideMaterial(tint) {
  const hide = hideTextures();
  return new THREE.MeshStandardMaterial({ vertexColors: true, color: tint, roughness: 0.92, map: hide.map, bumpMap: hide.bump, bumpScale: 1.2, roughnessMap: hide.bump });
}

let _hideTex = null;
/** Procedural hide: short-hair grain + soft blotches, as a mid-grey multiplier over vertex/instance colour. Shared. */
function hideTextures() {
  if (_hideTex) return _hideTex;
  const N = 256;
  const mk = () => { const c = document.createElement('canvas'); c.width = c.height = N; return c; };
  const map = mk(), bump = mk();
  const cm = map.getContext('2d'), cb = bump.getContext('2d');
  cm.fillStyle = '#c8c8c8'; cm.fillRect(0, 0, N, N);
  cb.fillStyle = '#808080'; cb.fillRect(0, 0, N, N);
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  // soft blotches (wrapped so the tile is seamless)
  for (let i = 0; i < 26; i++) {
    const x = rnd() * N, y = rnd() * N, r = 20 + rnd() * 40, d = rnd() < 0.5 ? 0 : 255;
    for (const ox of [-N, 0, N]) for (const oy of [-N, 0, N]) {
      const g = cm.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r);
      g.addColorStop(0, `rgba(${d},${d},${d},0.16)`); g.addColorStop(1, `rgba(${d},${d},${d},0)`);
      cm.fillStyle = g; cm.fillRect(0, 0, N, N);
    }
  }
  // hair strokes along the body (mostly vertical flow)
  for (let i = 0; i < 5200; i++) {
    const x = rnd() * N, y = rnd() * N, l = 3 + rnd() * 5, v = Math.floor(rnd() * 255);
    cm.strokeStyle = `rgba(${v},${v},${v},0.10)`; cm.lineWidth = 1;
    cm.beginPath(); cm.moveTo(x, y); cm.lineTo(x + (rnd() - 0.5) * 2, (y + l) % N); cm.stroke();
    cb.strokeStyle = `rgba(${v},${v},${v},0.5)`;
    cb.beginPath(); cb.moveTo(x, y); cb.lineTo(x + (rnd() - 0.5) * 2, y + l); cb.stroke();
  }
  const t = (c, srgb) => { const tx = new THREE.CanvasTexture(c); tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.anisotropy = 4; if (srgb) tx.colorSpace = THREE.SRGBColorSpace; return tx; };
  _hideTex = { map: t(map, true), bump: t(bump, false) };
  return _hideTex;
}

/** A simple standing dog — body, head, snout, ears, tail, 4 legs, one merged
 * geometry, same InstancedMesh-base purpose as buildBovineGeometry(). Local +Z
 * front, matching this file's other animals. Wave 4 item 4 ("dogs lean"): a
 * slightly longer, thinner body and rounder capsule legs instead of boxes. */
export function buildDogGeometry() {
  const geos = [];
  const sc = (g, sx, sy, sz, x, y, z, color) => part(g, new THREE.Matrix4().makeScale(sx, sy, sz).setPosition(x, y, z), color);
  const FUR = 0xffffff, DARK = 0x2e2822, PALE = 0xe6dcc8;
  // Indian pariah dog: lean, deep chest tucked up to a slim waist, wedge head, prick ears, sickle tail.
  geos.push(sc(new THREE.SphereGeometry(0.12, 12, 10), 0.95, 1.05, 1.5, 0, 0.36, 0.12, FUR)); // chest / ribcage
  geos.push(sc(new THREE.SphereGeometry(0.095, 10, 8), 0.95, 1.0, 1.6, 0, 0.35, -0.12, FUR)); // waist and loin
  geos.push(sc(new THREE.SphereGeometry(0.1, 10, 8), 1.0, 1.0, 1.1, 0, 0.35, -0.24, FUR)); // haunch
  geos.push(sc(new THREE.SphereGeometry(0.075, 8, 6), 0.9, 0.8, 1.2, 0, 0.3, 0.2, PALE)); // pale chest patch
  geos.push(capsuleBetween(P(0, 0.4, 0.2), P(0, 0.5, 0.31), 0.06, FUR, 4, 8)); // neck
  geos.push(sc(new THREE.SphereGeometry(0.075, 10, 8), 0.95, 0.95, 1.15, 0, 0.51, 0.35, FUR)); // skull
  geos.push(sc(new THREE.SphereGeometry(0.045, 8, 6), 0.9, 0.8, 1.7, 0, 0.485, 0.44, FUR)); // muzzle
  geos.push(sc(new THREE.SphereGeometry(0.02, 6, 5), 1, 0.8, 1, 0, 0.49, 0.5, DARK)); // nose
  for (const side of [-1, 1]) {
    const ear = new THREE.ConeGeometry(0.04, 0.1, 5);
    geos.push(part(ear, new THREE.Matrix4().makeRotationZ(side * -0.25).setPosition(side * 0.045, 0.6, 0.32), FUR)); // prick ear
    geos.push(sc(new THREE.SphereGeometry(0.009, 5, 4), 1, 1, 1, side * 0.045, 0.525, 0.4, DARK)); // eye
  }
  // Sickle tail: base up and back, tip curling over the rump.
  geos.push(capsuleBetween(P(0, 0.38, -0.31), P(0, 0.48, -0.4), 0.025, FUR, 3, 6));
  geos.push(capsuleBetween(P(0, 0.48, -0.4), P(0, 0.55, -0.34), 0.017, FUR, 3, 6));
  // Legs: tapering, with a hock bend on the hind pair and pale paws.
  const taper = (top, bot, rt, rb, color) => {
    const dir = new THREE.Vector3().subVectors(top, bot);
    const q = new THREE.Quaternion().setFromUnitVectors(_yAxis, dir.clone().normalize());
    const m = new THREE.Matrix4().makeRotationFromQuaternion(q).setPosition((top.x + bot.x) / 2, (top.y + bot.y) / 2, (top.z + bot.z) / 2);
    return part(new THREE.CylinderGeometry(rt, rb, dir.length(), 7), m, color);
  };
  for (const side of [-1, 1]) {
    const x = side * 0.06;
    geos.push(taper(P(x, 0.33, 0.17), P(x, 0.03, 0.18), 0.036, 0.02, FUR)); // fore
    geos.push(sc(new THREE.SphereGeometry(0.024, 6, 5), 1, 0.6, 1.4, x, 0.015, 0.195, PALE));
    geos.push(taper(P(x, 0.33, -0.24), P(x, 0.17, -0.3), 0.045, 0.027, FUR)); // thigh
    geos.push(taper(P(x, 0.17, -0.3), P(x, 0.03, -0.26), 0.025, 0.019, FUR)); // lower leg
    geos.push(sc(new THREE.SphereGeometry(0.024, 6, 5), 1, 0.6, 1.4, x, 0.015, -0.245, PALE));
  }
  const merged = mergeGeometries(geos);
  const pos = merged.attributes.position;
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    uv[i * 2] = pos.getZ(i) * 7 + pos.getX(i) * 9;
    uv[i * 2 + 1] = pos.getY(i) * 7 + pos.getX(i) * 2;
  }
  merged.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return merged;
}

const animalHash = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
const COW_TINTS = [0xd9c9a0, 0xe8e0d0, 0xc4a876]; // tan/white — cow
const BUFFALO_TINTS = [0x3a3a38, 0x2a2a28]; // dark grey/black — buffalo
const DOG_TINTS = [0xb08858, 0x8a6a42, 0xc9b088];

/** Axis-aligned world box around a stationary animal (body runs along local z, yaw `rotY`),
 * so the player, NPCs and vehicles go around it instead of through it (A0 collision, FEEDBACK 0c).
 * `animalBox` lets the dev penetration guard skip an animal's own box. */
function animalColliderBox(x, z, rotY, halfLen, halfWid) {
  const s = Math.abs(Math.sin(rotY)), c = Math.abs(Math.cos(rotY));
  const hx = s * halfLen + c * halfWid, hz = c * halfLen + s * halfWid;
  return { minX: x - hx, maxX: x + hx, minZ: z - hz, maxZ: z + hz, animalBox: true };
}

const _herdMat = new THREE.Matrix4();
const _herdPos = new THREE.Vector3();
const _herdQuat = new THREE.Quaternion();
const _herdScale = new THREE.Vector3();
const _herdEuler = new THREE.Euler();

/** Every herd/pack mesh created, with its footprint radius, so the dev-mode penetration guard
 * (devCheckPenetration in src/main.js) can test animals against the real colliders. Streamed zones
 * detach their meshes, so the guard only checks meshes still in the scene (mesh.parent). */

// Drop-in animal models: public/assets/models/cow.glb and dog.glb (docs/asset-slots.md). One shared
// geometry per file, loaded once on the first herd that asks, then swapped into every InstancedMesh of
// that kind. A missing or unparseable file leaves the code-built animal exactly as it was. The file must
// be one mesh (or meshes merged here) with a single material; the model faces +Z, base at y=0 after fitting.
const ANIMAL_MODEL_BOX = { cow: { w: 0.8, h: 1.4, d: 1.9 }, dog: { w: 0.35, h: 0.55, d: 0.9 } };
const animalModelCache = {};
function loadAnimalModel(kind) {
  if (animalModelCache[kind]) return animalModelCache[kind];
  const url = `assets/models/${kind}.glb`;
  animalModelCache[kind] = (async () => {
    try {
      // answered from the build-time model manifest (one shared fetch), so a missing cow.glb / dog.glb costs no 404 request
      if (!(await urlExists(url, kind))) return null;
      const gltf = await getGLTFLoader().loadAsync(url);
      gltf.scene.updateMatrixWorld(true);
      const geoms = [];
      let material = null;
      gltf.scene.traverse((o) => {
        if (!o.isMesh) return;
        const g = o.geometry.clone().applyMatrix4(o.matrixWorld);
        for (const name of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(name)) g.deleteAttribute(name);
        if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
        if (!g.attributes.normal) g.computeVertexNormals();
        geoms.push(g.index ? g.toNonIndexed() : g);
        material = material || (Array.isArray(o.material) ? o.material[0] : o.material);
      });
      if (!geoms.length) return null;
      const geometry = mergeGeometries(geoms);
      geometry.computeBoundingBox();
      const size = geometry.boundingBox.getSize(new THREE.Vector3());
      const box = ANIMAL_MODEL_BOX[kind];
      const k = Math.min(box.w / size.x, box.h / size.y, box.d / size.z); // uniform, never stretched
      const c = geometry.boundingBox.getCenter(new THREE.Vector3());
      geometry.translate(-c.x, -geometry.boundingBox.min.y, -c.z);
      geometry.scale(k, k, k);
      geometry.computeBoundingSphere();
      const m = mipBiasMaterial(material.clone());
      m.roughness = Math.max(m.roughness ?? 1, 0.8);
      m.metalness = 0;
      return { geometry, material: m };
    } catch (err) {
      console.error(`Animal model ${url} failed to load, keeping the code-built one`, err);
      return null;
    }
  })();
  return animalModelCache[kind];
}
function swapInAnimalModel(mesh, kind) {
  loadAnimalModel(kind).then((model) => {
    if (!model) return;
    mesh.geometry = model.geometry;
    mesh.material = model.material;
    if (mesh.instanceColor) { // keep the per-animal tint subtle on a real textured model
      const white = new THREE.Color(0xffffff);
      for (let i = 0; i < mesh.count; i++) { const t = new THREE.Color(); mesh.getColorAt(i, t); mesh.setColorAt(i, t.lerp(white, 0.75)); }
      mesh.instanceColor.needsUpdate = true;
    }
  });
}

// ---- 5 Dec: shared agents registry + waiting for vehicles ---------------------------------------------------------------------------------------------
// Each animal keeps a cached id and its previous spot; one agents.put per animal per frame, no allocation. Roamers never wander onto a road (ROAD_EMPTY_MARGIN),
// but one that is about to step towards a moving vehicle's lane holds for up to 4 s (or until a vehicle has stopped for it: agents.yieldedTo), then goes on.
const _veh = [], _avBuf = []; let _vehT = -1e9;
/** every vehicle the animals must respect, refreshed every 250 ms: the roaming traffic (window.__traffic) AND the shared registry (6 Dec: the scripted tractor = 5 circles r 1.5, the player's cycle / tractor / cart with its true body hl / hw / yaw).
 *  { x, z, sp (m/s), hl, hw (half length / width; a circle entry = square of half-side r), s, c (sin / cos of the heading; forward = (s, c)) } */
function movingVehicles(now) {
  if (now - _vehT < 250) return _veh; _vehT = now; _veh.length = 0;
  const src = typeof window !== 'undefined' && window.__traffic && window.__traffic.vehicles, list = typeof src === 'function' ? src() : src;
  if (list) for (const v of list) { const px = v.pos ? v.pos.x : v.x, pz = v.pos ? v.pos.z : v.z; if (px === undefined) continue; const h = v.heading !== undefined ? v.heading : (v.yaw || 0); _veh.push({ x: px, z: pz, sp: v.speed || 0, hl: v.halfLen || 1, hw: v.halfWid || 0.5, s: Math.sin(h), c: Math.cos(h) }); }
  agents.near(0, 0, 1e5, _avBuf);
  for (const e of _avBuf) {
    const body = e.hl > 0 && e.hw > 0; if (!(e.kind === 'vehicle' || (e.kind === 'player' && body))) continue;
    const sp = Math.hypot(e.vx || 0, e.vz || 0); _veh.push({ x: e.x, z: e.z, sp, hl: body ? e.hl : e.r, hw: body ? e.hw : e.r, s: body ? Math.sin(e.yaw || 0) : (sp > 0.3 ? e.vx / sp : 0), c: body ? Math.cos(e.yaw || 0) : (sp > 0.3 ? e.vz / sp : 1) });
  }
  return _veh;
}
/** true when a moving vehicle will be within 3 s / near (x, z), or one that could not stop short of it (v*v/14 m plus its length) is heading at it */
function vehicleSoon(x, z, now) {
  for (const v of movingVehicles(now)) {
    if (!(v.sp > 0.3)) continue; const dx = x - v.x, dz = z - v.z, R = Math.min(30, Math.max(v.sp * 3 + 5, v.sp * v.sp / 14 + v.hl + 5));
    if (dx * dx + dz * dz < R * R) return true;
  }
  return false;
}
/** a moving vehicle heading at (x, z) that cannot stop short of it (free gap < v*v/14 + 1 m, the stop distance of src/yieldCore.js MAXDEC 7): an animal never starts across, whatever its wait timer says */
function vehicleCantStop(x, z, now) {
  for (const v of movingVehicles(now)) { if (!(v.sp > 0.3)) continue; const dx = x - v.x, dz = z - v.z, a = dx * v.s + dz * v.c; if (a < -v.hl || Math.abs(dx * v.c - dz * v.s) > v.hw + 1.5) continue; if (a - v.hl < v.sp * v.sp / 14 + 1) return true; }
  return false;
}
/** true when (x, z) is within `clear` m of any vehicle body, stopped or moving (6 Dec: an animal never steps into a body; keeps 0.6 m + its own radius) */
function vehicleBody(x, z, clear, now) {
  for (const v of movingVehicles(now)) { const dx = x - v.x, dz = z - v.z; if (dx * dx + dz * dz > 400) continue; if (Math.abs(dx * v.c - dz * v.s) < v.hw + clear && Math.abs(dx * v.s + dz * v.c) < v.hl + clear) return true; }
  return false;
}
/** shared with src/roadEvents.js / animalsExtra.js (6 Dec): is (x, z) within `clear` m of any vehicle body / is a vehicle heading at it that cannot stop */
export function vehicleBodyNear(x, z, clear) { return vehicleBody(x, z, clear, performance.now()); }
export function vehicleCantStopAt(x, z) { return vehicleCantStop(x, z, performance.now()); }
const _AG_VMIN = 0.05;
export function initAgentIds(instances, prefix) { for (let i = 0; i < instances.length; i++) { const n = instances[i]; n.aid = prefix + ':' + i; n.px = n.x; n.pz = n.z; n.vw = 0; } }
/** one put per animal; velocity from the previous frame; resting animals are static. Exported for tools/agents-writers-check.mjs */
export function reportAnimal(n, kind, r, dt) {
  let vx = 0, vz = 0; if (dt > 0) { vx = (n.x - n.px) / dt; vz = (n.z - n.pz) / dt; } n.px = n.x; n.pz = n.z;
  const still = vx * vx + vz * vz < _AG_VMIN * _AG_VMIN;
  agents.put(n.aid, kind, n.x, n.z, r, still ? 0 : vx, still ? 0 : vz, still);
}

export const ANIMAL_MESHES = [];
const COW_FOOTPRINT_RADIUS = 0.9;
// Exported so any other moving-dog routine (e.g. src/cyclistEvents.js's follow/home dog) uses the
// same footprint as the real dog_pack instances instead of inventing its own radius.
export const DOG_FOOTPRINT_RADIUS = 0.4;


// Slow roaming (visual only; the static collider box stays at the animal's home, so the roam radius is kept small).
// Each animal picks a point inside its radius, turns toward it and walks, then stands a while. Only runs while the mesh was
// actually rendered in the last ~0.25 s and its camera is within ROAM_NEAR metres, so off-screen and far herds cost nothing.
const ROAM_NEAR = 70;
function makeRoamer(mesh, instances, { radius, speed, pauseMin, pauseMax, bodyR = 1 }) {
  if (!instances.length) return () => false; // every animal of this herd may have been removed off a road (25 Nov)
  const cam = new THREE.Vector3();
  let seenAt = -1e9;
  mesh.onBeforeRender = (r, sc, camera) => { seenAt = performance.now(); camera.getWorldPosition(cam); };
  for (let i = 0; i < instances.length; i++) { const n = instances[i]; n.hx = n.x; n.hz = n.z; n.tx = n.x; n.tz = n.z; n.wait = 2 + ((i * 7) % 5); n.seed = i * 13.7 + 1; }
  return function roam(dt) {
    if (performance.now() - seenAt > 250) return false;
    const dx0 = cam.x - instances[0].hx, dz0 = cam.z - instances[0].hz;
    if (dx0 * dx0 + dz0 * dz0 > ROAM_NEAR * ROAM_NEAR) return false;
    for (let i = 0; i < instances.length; i++) {
      const n = instances[i];
      if (n.wait > 0) { n.wait -= dt; if (n.wait <= 0) { n.seed = (n.seed * 16807 + 11) % 2147483647; const a = (n.seed % 6283) / 1000, d = Math.sqrt((n.seed % 997) / 997) * radius; n.tx = n.hx + Math.cos(a) * d; n.tz = n.hz + Math.sin(a) * d; if (drawnRoadClearance(n.tx, n.tz) < ROAD_EMPTY_MARGIN + bodyR || drawnRoadClearance((n.tx + n.x) / 2, (n.tz + n.z) / 2) < ROAD_EMPTY_MARGIN + bodyR) { n.tx = n.hx; n.tz = n.hz; } /* 25 Nov: never roam onto a road */ } continue; }
      const dx = n.tx - n.x, dz = n.tz - n.z, dist = Math.hypot(dx, dz);
      if (dist < 0.08) { n.seed = (n.seed * 16807 + 5) % 2147483647; n.wait = pauseMin + (n.seed % 1000) / 1000 * (pauseMax - pauseMin); continue; }
      let da = Math.atan2(dx, dz) - n.rotY; da = Math.atan2(Math.sin(da), Math.cos(da));
      n.rotY += da * Math.min(1, dt * 2.5);
      if (Math.abs(da) < 0.7) {
        const nowMs = performance.now();
        // 6 Dec: never walk into a vehicle body (stopped or moving): stand, then pick a new spot after the wait (= go round); a body right at the animal's own spot lets it step away freely
        if (n.aid && vehicleBody(n.x + (dx / dist) * Math.min(dist, 0.8), n.z + (dz / dist) * Math.min(dist, 0.8), 0.6 + bodyR, nowMs) && !vehicleBody(n.x, n.z, 0.6 + bodyR, nowMs)) { n.tx = n.x; n.tz = n.z; n.wait = 1 + (n.seed % 3); n.vw = 0; continue; }
        if (n.aid && vehicleSoon(n.x + (dx / dist) * 1.5, n.z + (dz / dist) * 1.5, nowMs)) { n.vw += dt; if ((n.vw < 4 && !agents.yieldedTo(n.aid)) || vehicleCantStop(n.x + (dx / dist) * 1.5, n.z + (dz / dist) * 1.5, nowMs)) continue; } else if (n.vw > 0) n.vw = Math.max(0, n.vw - dt * 2);
        const st = Math.min(dist, speed * dt); n.x += (dx / dist) * st; n.z += (dz / dist) * st; }
    }
    return true;
  };
}

/** A stationary herd — real geometry, one InstancedMesh, real world positions (not
 * decorative-only placeholders), covering both cows and buffalo via per-instance
 * tint (see the module doc comment above). `placements` is a flat [{x,z,rotationY,
 * buffalo}] list — `buffalo: true` picks a BUFFALO_TINTS colour AND a bigger,
 * non-uniform scale baked into that instance's own matrix (Wave 4 item 4: "buffalo
 * heavier and darker") — still one shared geometry/InstancedMesh/draw call.
 * Returns `{ mesh, update(dt) }` — update() drives a slow per-instance grazing sway
 * (gentle vertical bob + a touch of head-down pitch via the whole instance's own
 * rotation, since an InstancedMesh can't animate one sub-part independently) so the
 * herd doesn't read as a frozen diorama (Wave 4 item 4: "slow grazing... motion"). */
export function createCattleHerd(placements) {
  placements = roadEmptyPlacements(placements, (p) => (p.buffalo ? 1.05 : 0.95), (p) => (p.buffalo ? 0.5 : 0.42), 'cattle');
  const geometry = buildBovineGeometry();
  const hide = hideTextures();
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, map: hide.map, bumpMap: hide.bump, bumpScale: 1.2, roughnessMap: hide.bump });
  const mesh = new THREE.InstancedMesh(geometry, material, placements.length);
  mesh.name = 'cattle_herd';
  mesh.userData.colliderBoxes = placements.map((p) => animalColliderBox(p.x, p.z, p.rotationY ?? 0, p.buffalo ? 1.05 : 0.95, p.buffalo ? 0.5 : 0.42));
  ANIMAL_MESHES.push({ mesh, placements, radius: COW_FOOTPRINT_RADIUS });
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  const color = new THREE.Color();
  const instances = placements.map((p, i) => {
    // 25 Nov variety: size, tint pick and brightness come from the animal's own position (deterministic, no two neighbours alike)
    const h1 = animalHash(p.x, p.z), h2 = animalHash(p.z + 3.1, p.x), h3 = animalHash(p.x * 0.7 + 1, p.z * 1.3 + 2);
    const sz = 0.92 + 0.16 * h1; // body size +-8%, a little leaner or heavier
    const scale = p.buffalo ? { x: 1.12 * sz, y: 1.12 * sz, z: 1.22 * sz * (0.96 + 0.08 * h2) } : { x: sz, y: sz, z: sz * (0.96 + 0.08 * h2) };
    const tints = p.buffalo ? BUFFALO_TINTS : COW_TINTS;
    mesh.setColorAt(i, color.setHex(tints[Math.floor(h3 * tints.length) % tints.length]).multiplyScalar(0.88 + 0.24 * h2));
    return { buf: !!p.buffalo, x: p.x, y: p.y ?? 0, z: p.z, rotY: p.rotationY ?? 0, scale, t: i * 1.7 + (p.buffalo ? 3 : 0), rate: 0.35 + (i % 3) * 0.05 };
  });
  // Idle motion keeps all four hooves planted (G1: the old head-down pitch swung the whole rigid body about its centre,
  // driving the front hooves 5 cm into the ground): a slow shift of the head side to side and the barrel breathing.
  function applyInstance(i, inst, graze) {
    _herdEuler.set(0, inst.rotY + graze * 0.035, 0);
    _herdQuat.setFromEuler(_herdEuler);
    _herdPos.set(inst.x, inst.y, inst.z); // inst.y: settled on the surface under the hooves (src/standOn.js)
    const br = 1 + graze * 0.012;
    _herdScale.set(inst.scale.x * br, inst.scale.y, inst.scale.z);
    _herdMat.compose(_herdPos, _herdQuat, _herdScale);
    mesh.setMatrixAt(i, _herdMat);
  }
  instances.forEach((inst, i) => applyInstance(i, inst, 0));
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  swapInAnimalModel(mesh, 'cow');
  markFigure(mesh);
  keepOnGround(mesh, (scene) => {
    instances.forEach((inst, i) => { applyInstance(i, inst, 0); mesh.instanceMatrix.needsUpdate = true; const dy = settleDy(scene, mesh, i); if (Math.abs(dy) < 1.2) inst.y += dy; applyInstance(i, inst, 0); });
  });
  initAgentIds(instances, 'cow');
  const roam = makeRoamer(mesh, instances, { radius: 1.6, speed: 0.3, pauseMin: 8, pauseMax: 20, bodyR: 1.1 });
  function update(dt) {
    roam(dt);
    for (let i = 0; i < instances.length; i++) {
      const inst = instances[i];
      reportAnimal(inst, 'animal', inst.buf ? 0.9 : 0.8, dt);
      inst.t += dt * inst.rate;
      applyInstance(i, inst, Math.sin(inst.t));
    }
    mesh.instanceMatrix.needsUpdate = true;
  }
  return { mesh, update };
}

/** A pack of stationary street dogs, same InstancedMesh pattern, with the same
 * slow idle sway as the cattle herd above. Returns `{ mesh, update(dt) }`. */
export function createDogPack(placements) {
  placements = roadEmptyPlacements(placements, 0.42, 0.2, 'dog');
  const geometry = buildDogGeometry();
  const hide = hideTextures();
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, map: hide.map, bumpMap: hide.bump, bumpScale: 1.0, roughnessMap: hide.bump });
  const mesh = new THREE.InstancedMesh(geometry, material, placements.length);
  mesh.name = 'dog_pack';
  mesh.userData.colliderBoxes = placements.map((p) => animalColliderBox(p.x, p.z, p.rotationY ?? 0, 0.42, 0.2));
  ANIMAL_MESHES.push({ mesh, placements, radius: DOG_FOOTPRINT_RADIUS });
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  const color = new THREE.Color();
  const instances = placements.map((p, i) => {
    const h1 = animalHash(p.x, p.z), h2 = animalHash(p.z + 3.1, p.x);
    mesh.setColorAt(i, color.setHex(DOG_TINTS[Math.floor(h2 * DOG_TINTS.length) % DOG_TINTS.length]).multiplyScalar(0.88 + 0.24 * h1));
    return { x: p.x, y: p.y ?? 0, z: p.z, rotY: p.rotationY ?? 0, size: 0.9 + 0.2 * h1, t: i * 2.1, rate: 0.5 + (i % 2) * 0.1 };
  });
  function applyInstance(i, inst, sniff) {
    _herdEuler.set(0, inst.rotY + sniff * 0.12, 0);
    _herdQuat.setFromEuler(_herdEuler);
    _herdPos.set(inst.x, inst.y, inst.z);
    _herdScale.setScalar(inst.size);
    _herdMat.compose(_herdPos, _herdQuat, _herdScale);
    mesh.setMatrixAt(i, _herdMat);
  }
  instances.forEach((inst, i) => applyInstance(i, inst, 0));
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  swapInAnimalModel(mesh, 'dog');
  markFigure(mesh);
  keepOnGround(mesh, (scene) => {
    instances.forEach((inst, i) => { applyInstance(i, inst, 0); const dy = settleDy(scene, mesh, i); if (Math.abs(dy) < 1.2) inst.y += dy; applyInstance(i, inst, 0); });
  });
  initAgentIds(instances, 'dog');
  const roam = makeRoamer(mesh, instances, { radius: 3, speed: 0.7, pauseMin: 4, pauseMax: 11, bodyR: 0.45 });
  function update(dt) {
    roam(dt);
    for (let i = 0; i < instances.length; i++) {
      const inst = instances[i];
      reportAnimal(inst, 'animal', 0.35, dt);
      inst.t += dt * inst.rate;
      applyInstance(i, inst, Math.sin(inst.t));
    }
    mesh.instanceMatrix.needsUpdate = true;
  }
  return { mesh, update };
}
