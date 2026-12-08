import { stepGait } from './livestockGait.js';
import * as THREE from 'three';
import { vehicleSpawns } from './missionsLayout.js'; // S7 (missions)
import { registerVehicleModels, TRAILER_DRAWBAR_M } from './vehicleModels.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { mergeGroupByMaterial } from './mergeUtils.js';
import { realAnimalMesh, emptyMeshGeometry } from './realAnimals.js';
import { STATIC_COLLIDERS, orientedBoxOverlapsAnyBox } from './collision.js';
import { followGround, sceneOfObj } from './moverGround.js';
import { pAdd } from './perfProbe.js';
import { registerPlayerVehicles } from './parkedOwners.js';

/**
 * Kitbash vehicles built to Places V1/vehicles/LAYOUT.md's exact measurements (queue
 * items 1-3) — simple untextured primitives in placeholder colours, not CC0 textures,
 * per that item's brief. Physicality (item 4 — pitch/roll/rock/lag/sway) lives in
 * Vehicle.update()/Trolley.updateAttached() below.
 *
 * Reconciliation note (see docs/parked.md): LAYOUT.md's tractor "Overall... 2.60 m
 * tall to top of steering wheel" doesn't arithmetically match its own more detailed
 * part list (wheel centre at 1.60m + 0.21m radius = 1.81m; the tallest individually-
 * specified part is the exhaust at 2.15m + a small cap). The detailed part numbers are
 * used literally; 2.60m is treated as the vehicle's general envelope/scale reference
 * (which is also what the existing camera-rig tuning already assumed).
 */

const V = {
  tractorBody: 0xa8312a, // deep tomato red, dulled sheen
  tractorBodyDust: 0xb54a3f, // dry pale dust film, upward faces only (slightly lighter)
  rim: 0xb9bec2, // clean silver-grey
  tire: 0x1c1c1c, // matte black, dry soil in tread (kept flat colour — no texture per brief)
  exhaust: 0x3a3d40, // darkened steel
  seat: 0x2b211c, // worn dark vinyl
  steeringCover: 0x161616, // black padded cover
  chassisSteel: 0x53585c,
  timber: 0x8a6a45, // weathered warm brown, trolley planking
  timberDark: 0x6e5236,
  glassDark: 0x232a2c,
  bullockHide: 0xd9c9a8,
  bikeFrame: 0x24313a,
};

function mat(color, roughness = 0.85, metalness = 0) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness });
}

function box(w, h, d, material) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * Task 2 (draw-call budget) — every vehicle is a kitbash of many flat-coloured
 * primitives on a shared rigid pivot (bodyPivot pitches/rolls as one unit; a
 * trolley/bullock's non-leg parts never move independently at all), so most of
 * these never need to be separate meshes. `paint()` returns ONE cached white
 * MeshStandardMaterial per (roughness, metalness) pair — the real, meaningful
 * material distinction (rubber vs chrome vs painted steel) — and `pbox`/`pmesh`
 * bake each part's actual colour into a vertex-colour attribute instead of
 * material.color, so parts that only differ by hue can be merged into one draw
 * call via src/mergeUtils.js's mergeGroupByMaterial(). Wheels keep using the
 * plain mat()/box() above — they roll/steer independently and can never merge.
 */
const paintCache = new Map(); // "roughness|metalness" -> Material
function paint(roughness, metalness) {
  // Draw-call budget (2026-10-21): the kitbash used ~15 near-identical roughness/metalness pairs,
  // each its own Material = its own draw call (x2 with the shadow pass) on every vehicle. Snap to
  // three classes — matte, semi-gloss paint, metal — so each vehicle merges to <=3 meshes.
  if (metalness > 0.3) { roughness = 0.5; metalness = 0.5; } else if (roughness < 0.7) { roughness = 0.55; metalness = 0.2; } else { roughness = 0.88; metalness = 0; }
  const key = `${roughness}|${metalness}`;
  let m = paintCache.get(key);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness, metalness, vertexColors: true });
    m.name = `vehiclePaint_${key}`;
    paintCache.set(key, m);
  }
  return m;
}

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
}

/** A flat-coloured mesh on a shared geometry (safe to reuse the same geometry
 * object across several pmesh() calls, same as the plain mat()/box() pattern
 * above — colour/position/rotation live on the Mesh and its baked attribute, not
 * on a shared geometry's identity). */
function pmesh(geometry, color, roughness = 0.85, metalness = 0) {
  bakeColor(geometry, color);
  const mesh = new THREE.Mesh(geometry, paint(roughness, metalness));
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function pbox(w, h, d, color, roughness = 0.85, metalness = 0) {
  return pmesh(new THREE.BoxGeometry(w, h, d), color, roughness, metalness);
}

/**
 * A steerable, spinning road wheel (tractor/trolley/bike): an outer `steer` pivot
 * (rotation.y turns it left/right, at ground-projected axle position) containing a
 * middle `orient` pivot (a FIXED rotation.z=90° that orients the cylinder's
 * natural Y-spin-axis to the world X axis — an axle running left-right), which in
 * turn contains the `roll` pivot wrapping the actual tyre+rim mesh and spinning
 * via `roll.rotation.y` each frame (see updateWheel) — Y, not X, because Y is the
 * tyre cylinder's own rotational-symmetry axis: rotating about it never moves the
 * axle direction `orient` just fixed, for any amount of accumulated spin. Three
 * separate pivots (not one mesh with two Euler components set on it) because
 * three.js composes one Euler's x/y/z into a single fixed-order matrix, not as
 * independent rotations — spin and orientation living on the same object's Euler
 * triple tumbles the effective axis as spin accumulates (confirmed the hard way;
 * see CLAUDE.md's regression-guard rule).
 */
function createRoadWheel({ radius, width, ribbed = false }) {
  const steer = new THREE.Group();
  // `orient`/`roll` split — see this function's own doc comment above for why
  // (a fixed orientation and a per-frame spin need to be two separate Object3D
  // transforms, not two components of one Euler) and updateWheel() for why the
  // spin itself has to be about local Y specifically.
  const orient = new THREE.Group();
  orient.rotation.z = Math.PI / 2;
  steer.add(orient);
  const roll = new THREE.Group();
  orient.add(roll);

  // Tyre + rim are ONE geometry with baked vertex colours on the shared matte paint material
  // (2 draw calls per wheel -> 1; the rim loses its metallic sheen, invisible at play distance).
  const tireSegments = ribbed ? 14 : 18;
  const tireGeo = new THREE.CylinderGeometry(radius, radius, width, tireSegments);
  bakeColor(tireGeo, V.tire);
  const rimRadius = radius * (ribbed ? 0.55 : 0.4);
  const rimGeo = new THREE.CylinderGeometry(rimRadius, rimRadius, width * 1.02, 10);
  bakeColor(rimGeo, V.rim);
  const tire = new THREE.Mesh(mergeGeometries([tireGeo, rimGeo]), paint(0.9, 0));
  tire.castShadow = true;
  roll.add(tire);

  steer.userData.roll = roll;
  return steer;
}

/** A spoked wheel for the bullock cart — a rim + thin radial spokes (merged into one
 * geometry/draw call — 10 separate spoke meshes per wheel was a real draw-call cost,
 * see docs/parked.md) plus a small separate hub cap. */
function createSpokedWheel(radius, width, spokeCount = 8) {
  const steer = new THREE.Group();
  // Same fixed-orientation/spin split as createRoadWheel() above, same reason.
  const orient = new THREE.Group();
  orient.rotation.z = Math.PI / 2;
  steer.add(orient);
  const roll = new THREE.Group();
  orient.add(roll);

  const rimMat = mat(V.timber, 0.9);
  const parts = [];
  const rimGeo = new THREE.TorusGeometry(radius * 0.92, radius * 0.08, 6, 20);
  parts.push(rimGeo);
  const spokeGeoBase = new THREE.CylinderGeometry(radius * 0.04, radius * 0.04, radius * 0.92, 5);
  const m = new THREE.Matrix4();
  for (let i = 0; i < spokeCount; i++) {
    const spokeGeo = spokeGeoBase.clone();
    m.makeRotationZ((i / spokeCount) * Math.PI * 2);
    spokeGeo.applyMatrix4(m);
    parts.push(spokeGeo);
  }
  const merged = mergeGeometries(parts);
  const wheelMesh = new THREE.Mesh(merged, rimMat);
  wheelMesh.castShadow = true;
  roll.add(wheelMesh);

  const hub = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.14, radius * 0.14, width, 8), mat(V.chassisSteel, 0.6, 0.5));
  roll.add(hub);

  steer.userData.roll = roll;
  return steer;
}

/** Advances a wheel's rolling spin (angular velocity = linear speed / radius) and,
 * for front wheels, its steer angle. Called once per wheel per frame. */
export function updateWheel(wheel, { linearSpeed, radius, dt, steerAngle = null }) {
  // Playtest bug B root cause: this used `.rotation.x` — but the CylinderGeometry
  // tyre's own rotational-symmetry axis is local Y (three.js cylinders default to
  // an axis along Y), and `orient`'s fixed Rz(90°) parent transform only keeps
  // that Y axis pointing sideways (a valid axle direction) for as long as the
  // child's OWN rotation never moves off Y. Spinning about local X instead swept
  // the effective world axle direction around as spin accumulated — at spin=0 it
  // reads as a normal horizontal axle, but by spin=90° the "wheel" has tumbled to
  // lie flat, spinning like a turntable, before sweeping back near spin=180°. A
  // few seconds of real driving accumulates well past 90°, so this was reliably
  // visible in real play (not in the single-screenshot checks that first
  // "fixed" playtest bug 5 — see CLAUDE.md's regression-guard rule). Rotating
  // about local Y instead never moves the Y axis itself (a rotation never moves
  // its own axis), so the parent's fixed Rz(90°) keeps the axle exactly
  // horizontal for every possible spin value, not just spin=0.
  wheel.userData.roll.rotation.y += (linearSpeed / radius) * (wheel.userData.spinScale || 1) * dt; // spinScale: model wheels of another radius
  if (steerAngle !== null) wheel.rotation.y = steerAngle;
}

// ---------------------------------------------------------------------------
// TRACTOR — Places V1/vehicles/LAYOUT.md "tractor" section, exact measurements.
// ---------------------------------------------------------------------------

const T = {
  length: 3.5,
  width: 1.9,
  noseZ: -1.75,
  bonnetLen: 1.6,
  bonnetW: 0.7,
  bonnetTopY: 1.25,
  bonnetFrontDrop: 0.12,
  grilleH: 0.55,
  headlampDia: 0.16,
  headlampY: 1.05,
  exhaustDia: 0.09,
  exhaustTopY: 2.15,
  seatTopY: 1.15,
  seatSize: 0.45,
  backrestH: 0.35,
  wheelCenterY: 1.6,
  wheelDia: 0.42,
  rearWheelDia: 1.5,
  rearWheelW: 0.4,
  rearAxleY: 0.75,
  rearTrack: 1.55,
  frontWheelDia: 0.75,
  frontWheelW: 0.18,
  frontAxleY: 0.375,
  frontTrack: 1.2,
  wheelbase: 1.95,
  // Task 3 (proportions pass): was 1.85, narrower than the wheels themselves
  // (rearTrack 1.55 + rearWheelW 0.4 = 1.95 wheel-to-wheel outer span) — wheels stuck
  // out past the mudguards, which is the opposite of "nothing wider than the
  // mudguards". Now the widest point on the whole vehicle, with real clearance.
  mudguardOuterW: 2.05,
  mudguardTopY: 1.45,
  toolbox: { w: 0.45, h: 0.25, d: 0.25 },
  hitchY: 0.55,
  hitchZFromNose: 3.4,
};
T.rearAxleZ = 0.9;
T.frontAxleZ = T.rearAxleZ - T.wheelbase;
T.hitchZ = T.noseZ + T.hitchZFromNose;
// Task 3: the seat now sits AT the rear axle's own Z — literally between the two rear
// mudguards — instead of 0.4m forward of them (which read as floating disconnected
// from the wheels, part of why the whole machine looked toy-proportioned). The
// steering column keeps LAYOUT.md's "0.55m ahead of the seat" relationship, just
// carried along with the seat's move.
T.seatZ = T.rearAxleZ;
T.steerZ = T.seatZ - 0.55;

export function buildTractorGroup() {
  const group = new THREE.Group();
  const bodyPivot = new THREE.Group(); // pitch/roll under throttle/brake/turns (item 4)
  group.add(bodyPivot);

  // Chassis rail — a low connecting spine so the bonnet/seat/wheels read as one machine.
  const chassis = pbox(0.5, 0.28, T.length - 0.3, V.chassisSteel, 0.55, 0.6);
  chassis.position.set(0, 0.42, 0.1);
  bodyPivot.add(chassis);

  // Bonnet: main box + a shorter "nose cap" to suggest the 0.12m front slope without
  // true beveling (a placeholder kitbash, not a modelled asset).
  const bonnetBottomY = 0.55;
  const bonnetMainLen = T.bonnetLen - 0.3;
  const bonnetMain = pbox(T.bonnetW, T.bonnetTopY - bonnetBottomY, bonnetMainLen, V.tractorBody, 0.75);
  bonnetMain.position.set(0, (T.bonnetTopY + bonnetBottomY) / 2, T.noseZ + 0.3 + bonnetMainLen / 2);
  bodyPivot.add(bonnetMain);
  const noseCapTopY = T.bonnetTopY - T.bonnetFrontDrop;
  const noseCap = pbox(T.bonnetW, noseCapTopY - bonnetBottomY, 0.3, V.tractorBodyDust, 0.9);
  noseCap.position.set(0, (noseCapTopY + bonnetBottomY) / 2, T.noseZ + 0.15);
  bodyPivot.add(noseCap);
  // Thin dust film strip along the bonnet's top (upward-facing) surface only.
  const dustStrip = pbox(T.bonnetW - 0.02, 0.015, bonnetMainLen, V.tractorBodyDust, 0.9);
  dustStrip.position.set(0, T.bonnetTopY + 0.008, T.noseZ + 0.3 + bonnetMainLen / 2);
  bodyPivot.add(dustStrip);

  // Grille: dark backing + vertical slats, full bonnet width, at the very front.
  const grilleY = (T.bonnetTopY + bonnetBottomY) / 2 - 0.05;
  const grilleBacking = pbox(T.bonnetW - 0.04, T.grilleH, 0.04, 0x14100e, 0.9);
  grilleBacking.position.set(0, grilleY, T.noseZ + 0.01);
  bodyPivot.add(grilleBacking);
  const slatCount = 6;
  for (let i = 0; i < slatCount; i++) {
    const slat = pbox(0.035, T.grilleH - 0.04, 0.05, 0x8f9296, 0.5, 0.4);
    slat.position.set((i / (slatCount - 1) - 0.5) * (T.bonnetW - 0.12), grilleY, T.noseZ - 0.005);
    bodyPivot.add(slat);
  }

  // Headlamps: round, either side of the grille.
  const lampGeo = new THREE.SphereGeometry(T.headlampDia / 2, 10, 8);
  for (const side of [-1, 1]) {
    const lamp = pmesh(lampGeo, 0xf2ecd8, 0.35, 0.1);
    lamp.position.set(side * (T.bonnetW / 2 - T.headlampDia / 2 - 0.02), T.headlampY, T.noseZ - 0.01);
    bodyPivot.add(lamp);
  }

  // Exhaust stack: vertical, right side of the bonnet, small rain cap on top.
  const exhaustX = T.bonnetW / 2 - 0.05;
  const exhaustZ = T.noseZ + 0.9;
  const exhaustH = T.exhaustTopY - T.bonnetTopY;
  const exhaust = pmesh(new THREE.CylinderGeometry(T.exhaustDia / 2, T.exhaustDia / 2, exhaustH, 10), V.exhaust, 0.6, 0.5);
  exhaust.position.set(exhaustX, T.bonnetTopY + exhaustH / 2, exhaustZ);
  bodyPivot.add(exhaust);
  const cap = pmesh(new THREE.CylinderGeometry(T.exhaustDia / 2 + 0.015, T.exhaustDia / 2 + 0.015, 0.04, 10), V.exhaust, 0.5, 0.6);
  cap.position.set(exhaustX, T.exhaustTopY + 0.02, exhaustZ);
  bodyPivot.add(cap);

  // Seat: cushion + low backrest.
  const cushion = pbox(T.seatSize, 0.1, T.seatSize, V.seat, 0.95);
  cushion.position.set(0, T.seatTopY - 0.05, T.seatZ);
  bodyPivot.add(cushion);
  const backrest = pbox(T.seatSize, T.backrestH, 0.08, V.seat, 0.95);
  backrest.position.set(0, T.seatTopY + T.backrestH / 2, T.seatZ + T.seatSize / 2 - 0.04);
  bodyPivot.add(backrest);

  // Steering column (raked 25°) + wheel + a small dash with 2 dials.
  const columnLen = 0.75;
  const column = pmesh(new THREE.CylinderGeometry(0.025, 0.03, columnLen, 8), V.chassisSteel, 0.6, 0.5);
  column.position.set(0, 0.55 + (Math.cos(THREE.MathUtils.degToRad(25)) * columnLen) / 2, T.steerZ - (Math.sin(THREE.MathUtils.degToRad(25)) * columnLen) / 2);
  column.rotation.x = THREE.MathUtils.degToRad(25);
  bodyPivot.add(column);
  const wheelRing = pmesh(new THREE.TorusGeometry(T.wheelDia / 2, 0.028, 8, 16), V.steeringCover, 0.85);
  wheelRing.position.set(0, T.wheelCenterY, T.steerZ);
  wheelRing.rotation.x = Math.PI / 2 - THREE.MathUtils.degToRad(25);
  bodyPivot.add(wheelRing);
  const dash = pbox(0.3, 0.12, 0.06, 0x2a2a2a, 0.7);
  dash.position.set(0, 1.32, T.steerZ - 0.2);
  bodyPivot.add(dash);
  const dialGeo = new THREE.CylinderGeometry(0.035, 0.035, 0.01, 10);
  for (const side of [-1, 1]) {
    const dial = pmesh(dialGeo, 0xd8d8d8, 0.4);
    dial.rotation.x = Math.PI / 2;
    dial.position.set(side * 0.08, 1.34, T.steerZ - 0.23);
    bodyPivot.add(dial);
  }

  // Toolbox, behind the seat.
  const toolbox = pbox(T.toolbox.w, T.toolbox.h, T.toolbox.d, V.chassisSteel, 0.55, 0.6);
  toolbox.position.set(0, 0.75 + T.toolbox.h / 2, T.seatZ + T.seatSize / 2 + 0.25);
  bodyPivot.add(toolbox);

  // Hitch bracket at the rear.
  const hitch = pmesh(new THREE.TorusGeometry(0.06, 0.018, 6, 10), V.chassisSteel, 0.55, 0.6);
  hitch.position.set(0, T.hitchY, T.hitchZ);
  hitch.rotation.y = Math.PI / 2;
  bodyPivot.add(hitch);

  // Mudguards over the rear wheels only — an open half-cylinder arcing over the top.
  // Positioned by axle height + clearance (not "desired top minus radius" — that
  // assumed the half-arc's vertical span matched a full circle's, which it doesn't,
  // and put the whole mesh partly underground; see docs/parked.md). A smaller radius
  // and this centring keeps the bounding box above ground regardless of which half of
  // the arc CylinderGeometry's theta range actually lands on.
  const mudguardRadius = T.rearWheelDia / 2 + 0.1;
  for (const side of [-1, 1]) {
    const mudguard = pmesh(
      new THREE.CylinderGeometry(mudguardRadius, mudguardRadius, T.rearWheelW + 0.08, 16, 1, true, Math.PI, Math.PI),
      V.tractorBody,
      0.7
    );
    mudguard.rotation.z = Math.PI / 2;
    mudguard.position.set(side * (T.mudguardOuterW / 2 - (T.rearWheelW + 0.08) / 2), T.rearAxleY + 0.2, T.rearAxleZ);
    bodyPivot.add(mudguard);
  }

  // Rear axle/differential housing — connects the two rear wheels so the machine
  // reads as one connected body instead of a thin chassis rail between two big wheels.
  const axleHousing = pmesh(new THREE.CylinderGeometry(0.16, 0.16, T.rearTrack - 0.5, 8), V.chassisSteel, 0.55, 0.6);
  axleHousing.rotation.z = Math.PI / 2;
  axleHousing.position.set(0, T.rearAxleY, T.rearAxleZ);
  bodyPivot.add(axleHousing);
  const gearbox = pbox(0.55, 0.5, 0.7, V.tractorBody, 0.75);
  gearbox.position.set(0, T.rearAxleY + 0.1, T.rearAxleZ - 0.45);
  bodyPivot.add(gearbox);

  // Task 2 (draw-call budget) — bodyPivot's ~28 static parts above share only ~11
  // distinct (roughness, metalness) material pairs (see pbox/pmesh, materials.js-
  // style vertex-colour tint baking), so this folds them into ~11 draw calls
  // instead of one per part. Wheels (independently rolling/steering) are added to
  // `group` below, outside bodyPivot, and are never touched by this merge.
  mergeGroupByMaterial(bodyPivot);

  // Wheels — front wheels steer (own pivot below the body), rear wheels don't.
  const rearWheels = [];
  const frontWheels = [];
  for (const side of [-1, 1]) {
    const rw = createRoadWheel({ radius: T.rearWheelDia / 2, width: T.rearWheelW });
    rw.position.set(side * T.rearTrack / 2, T.rearAxleY, T.rearAxleZ);
    group.add(rw);
    rearWheels.push(rw);

    const fw = createRoadWheel({ radius: T.frontWheelDia / 2, width: T.frontWheelW, ribbed: true });
    fw.position.set(side * T.frontTrack / 2, T.frontAxleY, T.frontAxleZ);
    group.add(fw);
    frontWheels.push(fw);
  }

  return { group, bodyPivot, rearWheels, frontWheels };
}

// ---------------------------------------------------------------------------
// TROLLEY — LAYOUT.md "trolley" section. A fully separate object (item 2): attaches/
// detaches at the tractor's hitch rather than being permanently parented.
// ---------------------------------------------------------------------------

const TR = {
  bedLen: 3.5,
  bedW: 2.0,
  floorY: 0.9,
  wallH: 0.6,
  wheelDia: 1.1,
  wheelW: 0.3,
  track: 1.7, // not specified in LAYOUT.md — picked to sit inboard of the side walls (see docs/parked.md)
  drawbarLen: TRAILER_DRAWBAR_M, // 25 Nov: the trailer model's own drawbar (src/vehicleModels.js), eye still meets the tractor hitch
  hitchY: 0.55,
};
TR.frontZ = -TR.bedLen / 2;
TR.rearZ = TR.bedLen / 2;
TR.hitchLocalZ = TR.frontZ - TR.drawbarLen;

function buildTrolleyGroup() {
  const group = new THREE.Group();
  // Task 2 (draw-call budget) — every part except the wheels is rigid relative to
  // the trolley itself (no independent animation), so they all live in one
  // container that gets merged down to a handful of draw calls at the end.
  const staticParts = new THREE.Group();
  group.add(staticParts);

  // Plank floor — notched at each wheel so the deck doesn't pass straight through
  // the tyre (real bug, found in the 25 Nov vehicle-vs-LAYOUT.md check: TR.track
  // puts the wheels INBOARD of the bed, under the floor; at TR.wheelDia 1.1 m they
  // stick up well above TR.floorY 0.9, so a single full-width slab used to clip
  // straight through both tyres — same 3D region, not just close). A real
  // flatbed handles this with a wheel arch cut into the deck: the floor here is a
  // centre strip plus two short outer pieces fore and aft of each wheel, leaving
  // the wheel's own footprint open. Outer strip width == TR.wheelW exactly, so it
  // still reaches the bed edge (no footprint change, no spec change).
  const wellInnerX = TR.track / 2 - TR.wheelW / 2; // 0.70 — wheel's inner face
  const wellHalfZ = TR.wheelDia / 2; // 0.55 — wheel radius, fore-aft at the single axle (z=0)
  const floorY2 = TR.floorY - 0.04;
  const centreW = wellInnerX * 2;
  const floorCentre = pbox(centreW, 0.08, TR.bedLen, V.timber, 0.95);
  floorCentre.position.set(0, floorY2, 0);
  staticParts.add(floorCentre);
  const outerW = TR.bedW / 2 - wellInnerX; // 0.30 — strip outboard of the wheel, wheel to side wall
  const outerSegLen = TR.bedLen / 2 - wellHalfZ; // 1.20 — floor length fore (or aft) of the wheel notch
  for (const side of [-1, 1]) {
    for (const zSign of [-1, 1]) {
      const seg = pbox(outerW, 0.08, outerSegLen, V.timber, 0.95);
      seg.position.set(side * (wellInnerX + outerW / 2), floorY2, zSign * (wellHalfZ + outerSegLen / 2));
      staticParts.add(seg);
    }
  }
  // A few visible plank seams (thin darker strips) so it doesn't read as one slab.
  // The centre seam (i=0) sits right over the axle (z=0, inside both wheel notches),
  // so it's clipped to the centre strip's width; the others fall outside the wheel's
  // z-radius and stay full width.
  for (let i = -2; i <= 2; i++) {
    const seam = pbox(i === 0 ? centreW : TR.bedW, 0.005, 0.02, V.timberDark, 0.95);
    seam.position.set(0, TR.floorY + 0.001, (i / 2) * (TR.bedLen / 2) * 0.85);
    staticParts.add(seam);
  }

  // Side walls: horizontal planks between vertical steel posts.
  const postCount = 6;
  for (const side of [-1, 1]) {
    for (let i = 0; i < postCount; i++) {
      const post = pbox(0.05, TR.wallH, 0.05, V.chassisSteel, 0.55, 0.55);
      post.position.set((side * TR.bedW) / 2, TR.floorY + TR.wallH / 2, (i / (postCount - 1) - 0.5) * (TR.bedLen - 0.3));
      staticParts.add(post);
    }
    const plankRows = 3;
    for (let r = 0; r < plankRows; r++) {
      const plank = pbox(0.03, TR.wallH / plankRows - 0.02, TR.bedLen - 0.1, V.timber, 0.95);
      plank.position.set((side * TR.bedW) / 2, TR.floorY + (r + 0.5) * (TR.wallH / plankRows), 0);
      staticParts.add(plank);
    }
  }

  // Tailgate: hinged at the rear, full width, with two steel latches.
  const tailgate = pbox(TR.bedW - 0.06, TR.wallH, 0.04, V.timber, 0.95);
  tailgate.position.set(0, TR.floorY + TR.wallH / 2, TR.rearZ + 0.03);
  staticParts.add(tailgate);
  for (const side of [-1, 1]) {
    const latch = pbox(0.05, 0.1, 0.03, 0x2a2a2a, 0.5, 0.6);
    latch.position.set((side * TR.bedW) / 2.4, TR.floorY + TR.wallH * 0.6, TR.rearZ + 0.03);
    staticParts.add(latch);
  }

  // Drawbar + hitch eye (front).
  const drawbar = pbox(0.12, 0.1, TR.drawbarLen, V.chassisSteel, 0.55, 0.55);
  drawbar.position.set(0, TR.hitchY, TR.frontZ - TR.drawbarLen / 2);
  staticParts.add(drawbar);
  const hitchEye = pmesh(new THREE.TorusGeometry(0.055, 0.016, 6, 10), V.chassisSteel, 0.55, 0.55);
  hitchEye.position.set(0, TR.hitchY, TR.hitchLocalZ);
  hitchEye.rotation.y = Math.PI / 2;
  staticParts.add(hitchEye);

  // Mudguards — a single axle under the bed centre.
  for (const side of [-1, 1]) {
    const mudguard = pmesh(
      new THREE.CylinderGeometry(TR.wheelDia / 2 + 0.1, TR.wheelDia / 2 + 0.1, TR.wheelW + 0.06, 14, 1, true, Math.PI, Math.PI),
      V.chassisSteel,
      0.6,
      0.5
    );
    mudguard.rotation.z = Math.PI / 2;
    mudguard.position.set((side * TR.track) / 2, TR.wheelDia / 2 + 0.1 + 0.35, 0);
    staticParts.add(mudguard);
  }

  mergeGroupByMaterial(staticParts);

  const wheels = [];
  for (const side of [-1, 1]) {
    const w = createRoadWheel({ radius: TR.wheelDia / 2, width: TR.wheelW });
    w.position.set((side * TR.track) / 2, TR.wheelDia / 2, 0);
    group.add(w);
    wheels.push(w);
  }

  return { group, wheels };
}

const TRACTOR_TOW_OFFSET_REST = T.hitchZ - TR.hitchLocalZ; // trolley->tractor rest distance when attached, hitch-to-hitch
// Bugfix (real playtest regression — trolley buried into a wall): a circle can
// never correctly represent a 3.5 x 2.0 rectangle (its own corners sit at
// hypot(1.75,1.0)=2.02m, outside a 1.75m-radius circle), so main.js now resolves
// the trolley's movement as a true oriented box (src/collision.js's
// resolveOrientedCollisions) using these half-extents directly, at the trolley's
// current yaw — not an approximating circle at all. Half-extents, not a radius:
// `TROLLEY_HALF_WIDTH` along the bed's local X (lateral), `TROLLEY_HALF_LENGTH`
// along local Z (forward/back) — same local-axis convention this file's
// hitchTargetPosition() and src/collision.js's colliderBoxFromTransform() use.
export const TROLLEY_HALF_WIDTH = TR.bedW / 2;
export const TROLLEY_HALF_LENGTH = TR.bedLen / 2;
export const TRACTOR_HITCH_Z = T.hitchZ, TROLLEY_HITCH_LOCAL_Z = TR.hitchLocalZ; // src/vehicleEscape.js trolleyPoseFor (7 Dec)

export class Trolley {
  constructor(position, rotationY = 0) {
    const built = buildTrolleyGroup();
    this.group = built.group;
    this.group.name = 'trolley';
    this.wheels = built.wheels;
    this.group.position.copy(position);
    this.group.rotation.y = rotationY;

    this.attached = false;
    this.yaw = rotationY;
    this.yawVel = 0;
    this.speed = 0; // approximate, for wheel roll while attached
  }

  get hitchWorldPoint() {
    return this.group.localToWorld(new THREE.Vector3(0, TR.hitchY, TR.hitchLocalZ));
  }

  addToScene(scene) {
    scene.add(this.group);
    trackGround(this, scene); // wheels on the surface every frame (GROUND CONTACT, below)
  }

  /** Position is rigid (drawbar eye exactly at the tractor's hitch point every
   * frame); only yaw follows a damped spring, which is what actually produces the
   * "cuts the corner... swings into place" trailing look on its own, without each
   * turn case having to be hand-scripted.
   *
   * Structural fix (playtest, item 2): this used to also write position and
   * resolve its own collision, called from inside Vehicle.update() BEFORE the
   * tractor's own move had been resolved — so the trolley would rigidly target
   * wherever the tractor's still-unresolved position happened to be that frame,
   * and its own collision push-out could leave it stranded (e.g. inside a
   * building the tractor had already been stopped at, one frame earlier) with
   * no mechanism to pull the tractor back to match. Position is now driven
   * externally by main.js, AFTER the tractor's move is resolved, through
   * src/movement.js's resolveTowedMove() — the one movement resolver every
   * moving body in this game goes through — which reports back exactly how far
   * short of the rigid target the trolley was blocked, so the caller can pull
   * the tractor back by the same amount: "when the trolley is blocked, the
   * tractor is blocked too." This method now only updates the yaw hinge. */
  updateYawHinge(dt, tractor) {
    const towPoint = tractor.group.localToWorld(new THREE.Vector3(0, T.hitchY, T.hitchZ));
    const hingeX = towPoint.x - this.group.position.x;
    const hingeZ = towPoint.z - this.group.position.z;
    const targetYaw = Math.atan2(-hingeX, -hingeZ);
    let yawDiff = targetYaw - this.yaw;
    // Shortest angular path, wrapped to [-PI, PI) — JS's `%` returns a negative
    // result for a negative dividend (unlike Python's), so a naive
    // `((d + PI) % (2*PI)) - PI` silently fails to wrap for sufficiently
    // out-of-range input (this is what caused an earlier "trolley doesn't
    // follow" bug — see git history).
    yawDiff = ((yawDiff % (Math.PI * 2)) + Math.PI * 3) % (Math.PI * 2) - Math.PI;
    const kYaw = 11;
    const cYaw = 5.2;
    this.yawVel += (kYaw * yawDiff - cYaw * this.yawVel) * dt;
    this.yaw += this.yawVel * dt;

    // Bugfix (real playtest regression, found by tools/regression-check.js's
    // own real-input driving test, not a teleport/scripted one — see
    // CLAUDE.md's regression-guard rule): a real trolley's drawbar hitch has a
    // mechanical swing limit. Nothing here was clamping this angle before, so
    // a sustained, UNSTEERED reverse (exactly what a jackknifing real trailer
    // does too — this is why reversing a real trailer is hard) could spin
    // this spring's target past 90°+ relative to the tractor's own heading.
    // hitchTargetPosition() below places the trolley rigidly AHEAD of the
    // hitch point along the trolley's OWN yaw — at a large enough swing (up
    // toward 180°, the trolley's front aiming back at the tractor instead of
    // away from it), that rigid placement lands the trolley's body ON TOP OF
    // the tractor's own (confirmed: tmp/trolley_coax_repro.mjs, reproducing a
    // captured failing state, showed the tractor then driving clean through a
    // trolley left in exactly that spot after a detach — not a resolver bug,
    // a missing mechanical limit on an angle nothing had ever constrained).
    // 45° (a realistic real-trailer swing limit before jackknife risk in its
    // own right) was chosen over a more permissive first attempt at 75° after
    // measuring the worst case by hand: hitchTargetPosition()'s own formula
    // puts the trolley's body centre hypot(2.95 sinθ, hitchZ + 2.95 cosθ) from
    // the tractor's origin at relative swing θ — at 75° that's only 3.73m,
    // which the tractor's own ~1.99m and the trolley's own ~2.01m
    // circumscribed half-diagonals can still bridge (confirmed: a real
    // regression run still left a small -0.11m penetration at 75°). At 45° the
    // same arithmetic gives 4.28m — clear of both half-diagonals combined
    // (3.99m + wall-clock slop) with real margin, not just on paper.
    const MAX_HITCH_SWING = Math.PI * (45 / 180);
    let relativeYaw = this.yaw - tractor.group.rotation.y;
    relativeYaw = ((relativeYaw % (Math.PI * 2)) + Math.PI * 3) % (Math.PI * 2) - Math.PI;
    if (relativeYaw > MAX_HITCH_SWING) {
      this.yaw = tractor.group.rotation.y + MAX_HITCH_SWING;
      this.yawVel = Math.min(this.yawVel, 0);
    } else if (relativeYaw < -MAX_HITCH_SWING) {
      this.yaw = tractor.group.rotation.y - MAX_HITCH_SWING;
      this.yawVel = Math.max(this.yawVel, 0);
    }
    this.group.rotation.y = this.yaw;
  }

  /** Where the drawbar eye (local (0, TR.hitchY, TR.hitchLocalZ), same point
   * hitchWorldPoint reads) needs `this.group.position` to be for it to sit
   * exactly on `tractor`'s hitch point, given the trolley's CURRENT yaw
   * (updateYawHinge() should already have run this frame). Matches the
   * localToWorld convention used everywhere else in this file (world offset of
   * local (0,*,z) at yaw θ is (z*sin θ, *, z*cos θ)). */
  hitchTargetPosition(tractor) {
    const towPoint = tractor.group.localToWorld(new THREE.Vector3(0, T.hitchY, T.hitchZ));
    return { x: towPoint.x - TR.hitchLocalZ * Math.sin(this.yaw), z: towPoint.z - TR.hitchLocalZ * Math.cos(this.yaw) };
  }

  /** Bookkeeping after main.js has moved this.group.position for the frame
   * (via resolveTowedMove()): derives an approximate speed from how far it
   * actually got (for the wheel-roll rate) and rolls the wheels. */
  finishMoveStep(dt, prevX, prevZ) {
    this.speed = Math.hypot(this.group.position.x - prevX, this.group.position.z - prevZ) / Math.max(dt, 0.0001);
    for (const w of this.wheels) updateWheel(w, { linearSpeed: this.speed, radius: TR.wheelDia / 2, dt });
  }

  /** Detach — "leaves the trolley standing where it is" (item 2 brief): just stop
   * following, keep current transform and zero out velocities so it doesn't drift. */
  detach() {
    this.attached = false;
    this.yawVel = 0;
  }
}

// ---------------------------------------------------------------------------
// BULLOCK CART — LAYOUT.md "bullock_cart" section.
// ---------------------------------------------------------------------------

const C = {
  platformLen: 3.0,
  platformW: 1.6,
  floorY: 0.9,
  wheelDia: 1.2,
  wheelW: 0.14,
  yokeForward: 2.8,
  bullockShoulderY: 1.35,
};

// Task 3 (proportions pass): body length 1.5->1.6m, leg length 0.62->0.75m (both per
// this task's brief), plus a shoulder hump — a real silhouette feature the "pale
// boxes" placeholder was missing entirely, not an added decoration.

// 5 Dec: the bullocks are the real water buffalo scan (src/realAnimals.js), two instances, standing yoked; the primitive body + swinging cylinder legs were removed.

export function buildCartGroup() {
  const group = new THREE.Group();
  const bodyPivot = new THREE.Group();
  group.add(bodyPivot);

  const platform = pbox(C.platformW, 0.08, C.platformLen, V.timber, 0.9);
  platform.position.set(0, C.floorY - 0.04, 0);
  bodyPivot.add(platform);
  // Step H (vehicle look pass) — raised to a real slatted side rail (was a 0.12m
  // lip that read as a flat plank in-game, not the boxed timber bed every
  // reference photo shows). Same V.timber/timberDark bucket, so the extra boxes
  // fold into the existing merged draw call at zero added cost.
  const RAIL_H = 0.38;
  for (const side of [-1, 1]) {
    const rim = pbox(0.05, RAIL_H, C.platformLen, V.timber, 0.9);
    rim.position.set((side * C.platformW) / 2, C.floorY + RAIL_H / 2 - 0.04, 0);
    bodyPivot.add(rim);
    // Fence-post uprights along the rail, like the reference's vertical slats.
    for (const postZ of [-C.platformLen / 2 + 0.15, 0, C.platformLen / 2 - 0.15]) {
      const post = pbox(0.07, RAIL_H + 0.1, 0.07, V.timberDark, 0.9);
      post.position.set((side * C.platformW) / 2, C.floorY + RAIL_H / 2, postZ);
      bodyPivot.add(post);
    }
  }
  // Front and back end-boards closing the bed into a full box.
  for (const endZ of [-1, 1]) {
    const end = pbox(C.platformW - 0.1, RAIL_H, 0.05, V.timber, 0.9);
    end.position.set(0, C.floorY + RAIL_H / 2 - 0.04, (endZ * C.platformLen) / 2);
    bodyPivot.add(end);
  }

  // Task 3: raised to rest across the bullocks' shoulders (was at 0.8m — well below
  // shoulder height 1.35m, reading as a low drawbar rather than a yoke pole).
  const yoke = pbox(0.07, 0.07, C.yokeForward, V.timberDark, 0.9);
  yoke.position.set(0, C.bullockShoulderY - 0.05, -C.platformLen / 2 - C.yokeForward / 2);
  bodyPivot.add(yoke);

  // Task 2 (draw-call budget) — platform + rims + yoke are the same 'timber'/
  // 'timberDark' family (only tint differs), so they fold into one draw call.
  mergeGroupByMaterial(bodyPivot);

  const wheelZ = -0.15;
  const track = C.platformW + 0.1;
  const wheels = [];
  for (const side of [-1, 1]) {
    const w = createSpokedWheel(C.wheelDia / 2, C.wheelW);
    w.position.set((side * track) / 2, C.wheelDia / 2, wheelZ);
    group.add(w);
    wheels.push(w);
  }

  const bullocksStatic = new THREE.Group();
  group.add(bullocksStatic);
  const bullocks = [{ userData: { legs: [] } }, { userData: { legs: [] } }];
  const bullockBody = realAnimalMesh('buffalo', 2, { name: 'bullock_bodies', tintBlend: 0.85, gait: true }); // row 61: the pair step as the cart moves
  const _bm = new THREE.Matrix4(), _bq = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI), _bc = new THREE.Color();
  [-1, 1].forEach((side, i) => {
    const offsetZ = -C.platformLen / 2 - C.yokeForward + 0.4; // shoulders at the yoke tip, head forward of it
    bullockBody.setMatrixAt(i, _bm.compose(new THREE.Vector3(side * 0.42, 0, offsetZ), _bq, new THREE.Vector3(1, 1, 1))); // faces -z, toward the yoke
    bullockBody.setColorAt(i, _bc.setHex(i ? 0x34322e : 0x2c2a28));
  });
  bullockBody.instanceMatrix.needsUpdate = true; if (bullockBody.instanceColor) bullockBody.instanceColor.needsUpdate = true;
  bullockBody.castShadow = true;
  bullockBody.receiveShadow = true;
  bullocksStatic.add(bullockBody);
  // the legs of the old primitive pair swung; the real scans stand still, so the cart keeps an empty (zero-count) legs mesh for its callers
  const legMesh = new THREE.InstancedMesh(emptyMeshGeometry(), new THREE.MeshBasicMaterial(), 1);
  legMesh.count = 0; legMesh.visible = false;
  legMesh.name = 'bullock_legs';
  group.add(legMesh);
  const syncLegs = () => {};

  return { group, bodyPivot, wheels, bullocks, legMesh, syncLegs, bullockBody };
}

// ---------------------------------------------------------------------------
// BIKE — LAYOUT.md "bike" section.
// ---------------------------------------------------------------------------

const B = {
  length: 2.0,
  width: 0.7,
  height: 1.1,
  wheelDia: 0.6,
};

/** A thin box spanning exactly between two points in the Y-Z plane (the bike is
 * symmetric in X, so every frame tube is centred on x=0) — computes its own length,
 * midpoint and tilt from the two endpoints instead of a hand-picked rotation.x, so
 * adjacent tubes actually meet at their shared joint (bottom bracket, head tube,
 * rear axle) rather than approximating it and leaving a gap. */
function tubeBetween(y1, z1, y2, z2, thickness, color, roughness = 0.6, metalness = 0.3) {
  const dy = y2 - y1;
  const dz = z2 - z1;
  const length = Math.hypot(dy, dz);
  const tube = pbox(thickness, thickness, length, color, roughness, metalness);
  tube.position.set(0, (y1 + y2) / 2, (z1 + z2) / 2);
  tube.rotation.x = Math.atan2(-dy, dz);
  return tube;
}

export function buildBikeGroup() {
  const group = new THREE.Group();

  // Bug fix: this whole assembly below is authored with its front (handlebar, fork,
  // front wheel) at +Z, but every other vehicle — and the `forward` vector
  // Vehicle.update() computes from `group.rotation.y` — assumes front = -Z at
  // rotation.y = 0. That mismatch is why W drove the bike backward. Fixed by baking a
  // static 180° turn onto an inner `orient` group (every part below attaches to
  // `orient`, not `group` directly) rather than re-deriving every part's position/tilt
  // by hand — `group.rotation.y` itself can't carry this fix because the Vehicle
  // constructor and the steering code overwrite/add to it every frame.
  //
  // orient's rotation is set at the very END of this function, AFTER
  // mergeGroupByMaterial(bodyPivot) below — that call bakes each merged mesh's
  // matrixWorld (i.e. including every real ancestor transform that already exists at
  // merge time) into its geometry, then re-parents the merged mesh back under
  // bodyPivot; setting orient's 180° before the merge would get baked into the merged
  // tubes' geometry once AND applied again live via orient's own transform, rotating
  // them back to the original (wrong) direction while the unmerged parts (tank/seat/
  // handlebar/wheels) rotated correctly — a mismatched-frame bug. Setting it after
  // avoids that entirely.
  const orient = new THREE.Group();
  group.add(orient);

  const bodyPivot = new THREE.Group();
  orient.add(bodyPivot);

  const wheelR = B.wheelDia / 2;

  const frontAxleZ = B.length / 2 - 0.25;
  const rearAxleZ = -B.length / 2 + 0.25;

  // Playtest bug 4: the old frame was 3 short, 3-4cm-thin tubes that didn't reach
  // each other OR the rear axle — from 3m away it read as loose parts (two wheels,
  // a floating tank) because there was no continuous silhouette connecting them.
  // Rebuilt as a real diamond-ish frame — every joint below is a shared point two
  // tubes both end at, and every tube reaches an axle or another tube, so the
  // frame reads as one connected shape. Tubes are 6cm thick (real bike tubes are
  // ~3cm) — thin enough to still read as a bike, thick enough that a 3-4cm tube
  // doesn't vanish to a hairline at typical camera distance.
  const bbY = wheelR - 0.02; // bottom bracket (pedal centre) — just below axle height
  const bbZ = -0.15;
  const headY = wheelR + 0.65; // head tube top, below the handlebar (was 0.78: overall height 1.24 m vs LAYOUT.md 1.10 m, +12%)
  const headZ = frontAxleZ - 0.2;
  const seatTopY = wheelR + 0.62; // was 0.72, lowered with headY so overall height meets LAYOUT.md's 1.10 m
  const seatTopZ = -0.6;
  const tubeThickness = 0.06;

  const seatTube = tubeBetween(bbY, bbZ, seatTopY, seatTopZ, tubeThickness, V.bikeFrame);
  bodyPivot.add(seatTube);
  const topTube = tubeBetween(seatTopY, seatTopZ, headY, headZ, tubeThickness, V.bikeFrame);
  bodyPivot.add(topTube);
  const downTube = tubeBetween(bbY, bbZ, headY, headZ, tubeThickness, V.bikeFrame);
  bodyPivot.add(downTube);
  const chainStay = tubeBetween(bbY, bbZ, wheelR, rearAxleZ, tubeThickness, V.bikeFrame);
  bodyPivot.add(chainStay);
  const seatStay = tubeBetween(seatTopY, seatTopZ, wheelR, rearAxleZ, tubeThickness, V.bikeFrame);
  bodyPivot.add(seatStay);
  const forkTube = tubeBetween(headY, headZ, wheelR, frontAxleZ, tubeThickness, V.bikeFrame);
  bodyPivot.add(forkTube);

  const tank = pbox(0.16, 0.14, 0.32, 0x8a1f1f, 0.55, 0.2);
  tank.position.set(0, (bbY + headY) / 2 + 0.1, (bbZ + headZ) / 2 - 0.05);
  bodyPivot.add(tank);

  const seat = pbox(0.16, 0.07, 0.28, V.seat, 0.9);
  seat.position.set(0, seatTopY + 0.05, seatTopZ - 0.04);
  bodyPivot.add(seat);

  // Item 8 (proportions): was 0.4m wide — B.width (0.7m, LAYOUT.md's own overall
  // bike width) was declared but never actually driven into any part's own
  // dimension, so the built bike's real overall width (governed entirely by
  // this, the single widest part) came out 43% narrower than spec.
  const handlebar = pbox(B.width, 0.035, 0.035, 0x1c1c1c, 0.5, 0.4);
  handlebar.position.set(0, headY + 0.14, headZ);
  bodyPivot.add(handlebar);

  // Pedals (acceptance: "pedals at the centre") — a crank bar through the bottom
  // bracket plus a pedal block at each end, opposite sides so it reads as a crank,
  // not a single stray bar.
  const crank = pbox(0.34, 0.035, 0.035, 0x1c1c1c, 0.5, 0.4);
  crank.rotation.z = Math.PI / 2;
  crank.position.set(0, bbY, bbZ);
  bodyPivot.add(crank);
  const pedalGeoOffsets = [0.17, -0.17];
  for (const px of pedalGeoOffsets) {
    const pedal = pbox(0.05, 0.02, 0.1, 0x1c1c1c, 0.6, 0.2);
    pedal.position.set(px, bbY - 0.03, bbZ);
    bodyPivot.add(pedal);
  }

  // Task 2 (draw-call budget) — every bikeFrame-coloured tube merges into one draw
  // call; tank/seat/handlebar/crank/pedals stay their own single meshes (each a
  // distinct colour, so grouping by material still folds the two pedals together).
  mergeGroupByMaterial(bodyPivot);

  const frontWheel = createRoadWheel({ radius: wheelR, width: 0.09, ribbed: true });
  frontWheel.position.set(0, wheelR, frontAxleZ);
  orient.add(frontWheel);
  const rearWheel = createRoadWheel({ radius: wheelR, width: 0.09, ribbed: true });
  rearWheel.position.set(0, wheelR, rearAxleZ);
  orient.add(rearWheel);

  orient.rotation.y = Math.PI; // see the comment where `orient` is created, above

  return { group, bodyPivot, frontWheel, rearWheel };
}

// ---------------------------------------------------------------------------

export const VEHICLE_PRESETS = {
  bike: {
    kind: 'bike',
    label: 'Bicycle',
    body: { w: B.width, h: B.height, d: B.length },
    maxSpeed: 8.5,
    accel: 9,
    brakeDecel: 14,
    turnRate: 2.2,
    cameraDistance: 5.5,
    cameraHeight: 2.0,
    mountRadius: 2.5,
    maxSteerAngle: THREE.MathUtils.degToRad(32),
  },
  tractor: {
    kind: 'tractor',
    label: 'Tractor',
    body: { w: T.width, h: 2.6, d: T.length },
    reverseMax: 2.5, // reversing a trolley stays slow
    maxSpeed: 6, // 7 Dec (art director: far too slow at 3.2): a believable game tractor, ~22 km/h; eases up (accel is the damp rate, 1/s: ~1.7 s to 90%)
    accel: 1.4,
    brakeDecel: 3,
    turnRate: 0.55,
    cameraDistance: 8,
    cameraHeight: 3.2,
    mountRadius: 3.5,
    hasTrolley: true,
    maxSteerAngle: THREE.MathUtils.degToRad(26),
    attachRadius: 1.5, // item 2: how close the trolley's hitch must be, while reversing, to attach
  },
  cart: {
    kind: 'cart',
    label: 'Bullock cart',
    body: { w: C.platformW, h: 1.5, d: C.platformLen },
    // The cart is the platform AND its two bullocks (they stand ~5.5 m ahead of the tail): one oriented rect in local space (measured from the built group: x +-1.45 at the wheels, z -5.54..1.52).
    assembly: { cz: -2.01, hw: 1.25, hd: 3.55 },
    maxSpeed: 1.8,
    accel: 1.1,
    brakeDecel: 2,
    turnRate: 0.7,
    cameraDistance: 7,
    cameraHeight: 2.8,
    mountRadius: 3.5,
    hasBullocks: true,
  },
};

export class Vehicle {
  constructor(presetKey, position, rotationY = 0) {
    this.preset = VEHICLE_PRESETS[presetKey];
    const p = this.preset;

    let built;
    if (p.kind === 'tractor') built = buildTractorGroup();
    else if (p.kind === 'cart') built = buildCartGroup();
    else built = buildBikeGroup();

    this.group = built.group;
    this.group.name = `vehicle_${presetKey}`;
    this.group.position.copy(position);
    this.group.rotation.y = rotationY;
    this.bodyPivot = built.bodyPivot;

    if (p.kind === 'tractor') {
      this.rearWheels = built.rearWheels;
      this.frontWheels = built.frontWheels;
      this.trolley = null; // attached via attachTrolley() (item 2) — starts unattached
    } else if (p.kind === 'bike') {
      this.frontWheel = built.frontWheel;
      this.rearWheel = built.rearWheel;
    } else if (p.kind === 'cart') {
      this.wheels = built.wheels;
      this.bullocks = built.bullocks;
      this.syncLegs = built.syncLegs;
      this.legMesh = built.legMesh;
      this.bullockBody = built.bullockBody; this._bullGait = [{ gp: 0, ga: 0 }, { gp: Math.PI * 0.5, ga: 0 }];
    }

    this.speed = 0;
    this._time = Math.random() * 10;
    this.mounted = false;
  }

  get position() {
    return this.group.position;
  }

  addToScene(scene) {
    scene.add(this.group);
    trackGround(this, scene); // wheels on the surface every frame (GROUND CONTACT, below)
  }

  /** Attaches a (currently unattached) Trolley instance to this tractor — item 2.
   * Snaps its drawbar eye to the hitch point immediately (playtest bug 1: this used
   * to just set the `attached` flag and leave the trolley wherever it already was —
   * up to `attachRadius` away — letting the follow spring slowly drag it in from
   * there instead of a real hitch-up). Same placement formula spawnVehicles() uses
   * for the initial already-attached state, so a fresh attach and a fresh spawn
   * produce an identical, exact (zero-gap) result.
   *
   * Bugfix (real playtest bug — not a driving bug: the trolley spawned inside the
   * general store with zero player input, because this exact placement formula
   * ran unchecked at spawn too). This used to write the computed position
   * unconditionally, then (a later, since-reverted fix) push it clear with the
   * resolver if blocked. Nudging after the fact is wrong here specifically:
   * the whole point of this function is the drawbar eye landing EXACTLY on the
   * hitch point (zero-gap), and silently relocating it elsewhere to dodge a wall
   * would visibly break that connection. So: check first, and if the computed
   * rest position is blocked, don't attach at all — return false, leave the
   * trolley and this.trolley untouched, and let the caller (main.js) keep
   * showing the attach prompt so the player can back up to a clear spot and
   * try again, instead of silently teleporting the trolley somewhere odd. */
  attachTrolley(trolley) {
    const tractorBackward = new THREE.Vector3(Math.sin(this.group.rotation.y), 0, Math.cos(this.group.rotation.y));
    const restX = this.group.position.x + tractorBackward.x * TRACTOR_TOW_OFFSET_REST;
    const restZ = this.group.position.z + tractorBackward.z * TRACTOR_TOW_OFFSET_REST;
    if (orientedBoxOverlapsAnyBox({ x: restX, z: restZ }, this.group.rotation.y, TROLLEY_HALF_WIDTH, TROLLEY_HALF_LENGTH, STATIC_COLLIDERS)) {
      return false;
    }
    trolley.group.position.set(restX, this.group.position.y, restZ);
    trolley.group.rotation.y = this.group.rotation.y;
    trolley.yaw = this.group.rotation.y;
    this.trolley = trolley;
    trolley.attached = true;
    trolley.yawVel = 0;
    return true;
  }

  /** Returns the detached Trolley instance so the caller (main.js) can keep a
   * reference to it — it stays in the scene, just unparented from this tractor. */
  detachTrolley() {
    const t = this.trolley;
    if (t) t.detach();
    this.trolley = null;
    return t;
  }

  update(dt, input) {
    this._lastUpdate = performance.now(); // src/parkedOwners.js: update() runs only while the player is on board
    const p = this.preset;
    this._time += dt;

    const throttle = -input.moveZ;
    const steer = input.moveX;

    const targetSpeed = throttle * (throttle < 0 && p.reverseMax ? p.reverseMax : p.maxSpeed) * (this.surfaceScale ?? 1); // 7 Dec: src/groundFeel.js, slower in mud / field
    const speedingUp = Math.abs(targetSpeed) > Math.abs(this.speed) && Math.sign(targetSpeed || 1) === Math.sign(this.speed || targetSpeed || 1);
    const rate = speedingUp ? p.accel : p.brakeDecel;
    const prevSpeed = this.speed;
    this.speed = THREE.MathUtils.damp(this.speed, targetSpeed, rate, dt);
    if (Math.abs(this.speed) < 0.02 && throttle === 0) this.speed = 0;
    const accelSigned = (this.speed - prevSpeed) / Math.max(dt, 0.0001); // for pitch (item 4)

    const speedFactor = THREE.MathUtils.clamp(Math.abs(this.speed) / (p.maxSpeed * 0.4), 0, 1);
    const yawDelta = -steer * p.turnRate * speedFactor * dt * Math.sign(this.speed || 1);
    this.group.rotation.y += yawDelta;

    // Structural fix (playtest): this no longer writes position directly — it
    // proposes a delta (this.pendingDx/pendingDz) for the caller (main.js) to
    // pass through src/movement.js's resolveMove(), the one swept resolver
    // every moving body in this game goes through. Nothing else may touch
    // this.group.position for the forward-motion component.
    const forward = new THREE.Vector3(-Math.sin(this.group.rotation.y), 0, -Math.cos(this.group.rotation.y));
    this.pendingDx = forward.x * this.speed * dt;
    this.pendingDz = forward.z * this.speed * dt;

    const steerAngle = -steer * p.maxSteerAngle;

    if (p.kind === 'bike') {
      // Lean into the turn, weighted by speed; a slow wobble/bounce at speed.
      const lean = -steer * speedFactor * 0.4;
      this.bodyPivot.rotation.z = THREE.MathUtils.damp(this.bodyPivot.rotation.z, lean, 7, dt);
      const bump = Math.sin(this._time * 14) * 0.008 * speedFactor;
      this.bodyPivot.position.y = bump;
      updateWheel(this.frontWheel, { linearSpeed: this.speed, radius: B.wheelDia / 2, dt, steerAngle });
      updateWheel(this.rearWheel, { linearSpeed: this.speed, radius: B.wheelDia / 2, dt });
    } else if (p.kind === 'tractor') {
      // Body pitches back under throttle, dips forward under braking; rolls outward
      // in turns; rocks slowly on bumps (item 4 — "weight, not wobble": damped, and
      // the rock amplitude itself fades in/out with speed rather than being constant).
      const pitchTarget = THREE.MathUtils.clamp(-accelSigned * 0.05, -0.05, 0.05);
      // 7 Dec: the ground under the wheels (src/groundFeel.js, set by main.js as this.feel) replaces the old time-based rock: smooth on
      // tarmac, pitching and rolling on kharanja, ruts and field, a kick over a speed breaker. Without it (NPC use) the old rock stays.
      // The ground offset is taken out before damping and put back after, so it never drifts into the throttle / turn pose.
      const f = this.feel, gp = f ? f.pitch : Math.sin(this._time * 5.3) * 0.012 * speedFactor, gr = f ? f.roll : Math.sin(this._time * 6.1) * 0.018 * speedFactor;
      this.bodyPivot.rotation.x = THREE.MathUtils.damp(this.bodyPivot.rotation.x - (this._feelP || 0), pitchTarget, 5, dt) + gp;
      const rollTarget = steer * speedFactor * 0.05; // rolls OUTWARD: away from the turn direction
      this.bodyPivot.rotation.z = THREE.MathUtils.damp(this.bodyPivot.rotation.z - (this._feelR || 0), rollTarget, 4.5, dt) + gr;
      this._feelP = gp; this._feelR = gr;
      if (f) this.bodyPivot.position.y = Math.max(0, f.lift); // never drawn below the ground

      for (const w of this.rearWheels) updateWheel(w, { linearSpeed: this.speed, radius: T.rearWheelDia / 2, dt });
      for (const w of this.frontWheels) updateWheel(w, { linearSpeed: this.speed, radius: T.frontWheelDia / 2, dt, steerAngle });

      // Structural fix (playtest): the towed trolley's own update — position,
      // collision, and the "if the trolley's blocked, the tractor is blocked
      // too" coupling — now happens in main.js, AFTER this tractor's own
      // proposed move has been resolved (this.pendingDx/pendingDz, above).
      // Computing it here, before that resolution, was the actual root cause
      // behind an earlier "trolley left inside a building" report: the
      // trolley would rigidly target wherever the tractor's UNRESOLVED
      // position happened to be that frame.
    } else if (p.kind === 'cart') {
      // Slowest, heaviest: a side-to-side sway (not a lean-into-turn like the bike),
      // damped rather than a constant sine so it settles when stationary.
      const swayTarget = Math.sin(this._time * 2.6) * 0.07 * (0.25 + speedFactor);
      this.bodyPivot.rotation.z = THREE.MathUtils.damp(this.bodyPivot.rotation.z, swayTarget, 3, dt);
      const pitchTarget = THREE.MathUtils.clamp(-accelSigned * 0.06, -0.05, 0.05);
      this.bodyPivot.rotation.x = THREE.MathUtils.damp(this.bodyPivot.rotation.x, pitchTarget, 3.5, dt);
      for (const w of this.wheels) updateWheel(w, { linearSpeed: this.speed, radius: C.wheelDia / 2, dt });
      this._updateBullockLegs(dt);
    }
  }

  _updateBullockLegs(dt = 0) {
    // row 61 (8 Dec): the real buffalo scans now swing their legs in step with the cart's own travel (src/livestockGait.js), offset a quarter stride apart
    const bb = this.bullockBody, gt = bb && bb.userData.gait;
    if (gt) {
      const gp = this.group.position, pv = this._bullPrev || (this._bullPrev = gp.clone()), moved = Math.hypot(gp.x - pv.x, gp.z - pv.z); pv.copy(gp);
      const d = moved < 2 ? moved : 0; // real travel (a cart pushing into a wall does not stride); a teleport is not a stride
      for (let i = 0; i < 2; i++) { const g = this._bullGait[i]; stepGait(g, d, d > 1e-5, dt, 1, gt.legLen); gt.attr.array[i * 2] = g.gp; gt.attr.array[i * 2 + 1] = g.ga; }
      gt.attr.needsUpdate = true;
    }
    const strideSpeed = 6 + Math.abs(this.speed) * 4;
    for (let i = 0; i < this.bullocks.length; i++) {
      const legs = this.bullocks[i].userData.legs;
      const phase = i * Math.PI;
      for (let l = 0; l < legs.length; l++) {
        const legPhase = (l % 2 === 0 ? 0 : Math.PI) + phase;
        legs[l].rotation.x = Math.sin(this._time * strideSpeed + legPhase) * 0.4 * Math.min(1, Math.abs(this.speed) * 2 + 0.1);
      }
    }
    this.syncLegs();
  }

  /** World-space hitch point (tractor only) — used by main.js to test attach range. */
  get hitchWorldPoint() {
    return this.group.localToWorld(new THREE.Vector3(0, T.hitchY, T.hitchZ));
  }
}

// ---------------------------------------------------------------------------
// GROUND CONTACT (docs/PARALLEL.md G3, her order 10 Nov: "a cart was sunken, cycle was being run inside the ground").
// Every vehicle and trolley reads the surface height under each wheel (src/moverGround.js: the settle scheduler's cached
// triangle grid, no raycast, re-probed only after 12 cm of travel), fits a plane through the contact points, and is
// pitched / rolled to it and lifted so no wheel is under the surface. Rises are taken at once, drops eased. The group's
// Euler order is YXZ so rotation.y stays the yaw every collision/hitch routine reads.
// ---------------------------------------------------------------------------
const CONTACTS = {
  // local (x, z) of each wheel's (or hoof group's) ground contact
  tractor: [[-T.rearTrack / 2, T.rearAxleZ], [T.rearTrack / 2, T.rearAxleZ], [-T.frontTrack / 2, T.frontAxleZ], [T.frontTrack / 2, T.frontAxleZ]],
  cart: [[-(C.platformW + 0.1) / 2, -0.15], [(C.platformW + 0.1) / 2, -0.15], [-0.42, -3.9], [0.42, -3.9]], // two wheels, two bullocks
  bike: [[0, B.length / 2 - 0.25], [0, -B.length / 2 + 0.25]],
  trolley: [[-TR.track / 2, 0], [TR.track / 2, 0], [0, TR.hitchLocalZ]], // one axle; the drawbar eye rides at the hitch
};
const MAX_TILT = 0.3;
const RISE = 0.25; // a wheel climbs a kerb or a road lip, never a plinth or a charpai (those are colliders anyway)
const GROUNDED = new Set();
let groundHooked = false, lastGroundT = 0;

function groundObject(o, pts, scene, dt) {
  const g = o.group;
  if (!o._gs) { o._gs = pts.map(() => ({})); g.rotation.order = 'YXZ'; o._gy = g.position.y; o._gp = 0; o._gr = 0; }
  const yaw = g.rotation.y, c = Math.cos(yaw), s = Math.sin(yaw), px = g.position.x, pz = g.position.z, fy = o._gy;
  const now = performance.now();
  let n = 0, sx = 0, sz = 0, sg = 0, sxx = 0, szz = 0, sxz = 0, sxg = 0, szg = 0;
  const h = o._gh || (o._gh = new Float32Array(pts.length));
  for (let i = 0; i < pts.length; i++) {
    const [lx, lz] = pts[i], st = o._gs[i];
    if (st._t && now - st._t > 3000) st._gx = undefined; // a road chunk or plinth that streamed in under a parked cart
    if (st._gx === undefined) st._t = now;
    const y = followGround(st, scene, px + lx * c + lz * s, pz - lx * s + lz * c, fy, RISE);
    h[i] = y; n++; sx += lx; sz += lz; sg += y; sxx += lx * lx; szz += lz * lz; sxz += lx * lz; sxg += lx * y; szg += lz * y;
  }
  // Least-squares plane y = a + b x + c z through the contacts (centred), x dropped when every contact is on the centre line (bike).
  const mx = sx / n, mz = sz / n, mg = sg / n;
  const vxx = sxx / n - mx * mx, vzz = szz / n - mz * mz, vxz = sxz / n - mx * mz, vxg = sxg / n - mx * mg, vzg = szg / n - mz * mg;
  let b = 0, cz = 0;
  if (vxx > 1e-4) { const det = vxx * vzz - vxz * vxz; if (Math.abs(det) > 1e-8) { b = (vxg * vzz - vzg * vxz) / det; cz = (vzg * vxx - vxg * vxz) / det; } }
  else if (vzz > 1e-4) cz = vzg / vzz;
  const pitch = THREE.MathUtils.clamp(Math.atan(-cz), -MAX_TILT, MAX_TILT), roll = THREE.MathUtils.clamp(Math.atan(b), -MAX_TILT, MAX_TILT);
  const k = dt > 0 ? 1 - Math.exp(-dt * 14) : 1;
  o._gp += (pitch - o._gp) * k; o._gr += (roll - o._gr) * k;
  // Lift: the lowest contact, at the tilt actually drawn, sits exactly on its surface; every other contact on or above it.
  const sp = Math.sin(o._gp), cp = Math.cos(o._gp), sr = Math.sin(o._gr);
  let want = -Infinity;
  for (let i = 0; i < pts.length; i++) { const [lx, lz] = pts[i]; want = Math.max(want, h[i] - (lx * sr * cp - lz * sp)); }
  o._gy = want > o._gy || dt <= 0 ? want : o._gy + (want - o._gy) * (1 - Math.exp(-dt * 18));
  g.position.y = o._gy; g.rotation.x = o._gp; g.rotation.z = o._gr;
}

/** Called once per frame (scene.onBeforeRender, after main.js has moved everything): every vehicle and trolley in the scene. */
function groundAll(scene) {
  const now = performance.now();
  if (now - lastGroundT < 2) return; // the composer may render the scene more than once a frame
  const dt = lastGroundT ? Math.min(0.1, (now - lastGroundT) / 1000) : 0;
  lastGroundT = now;
  const t0 = now;
  for (const o of GROUNDED) {
    if (sceneOfObj(o.group) !== scene) continue;
    groundObject(o, o instanceof Trolley ? CONTACTS.trolley : CONTACTS[o.preset.kind], scene, dt);
  }
  pAdd('vehicleGround', performance.now() - t0);
}
function trackGround(o, scene) {
  GROUNDED.add(o);
  if (groundHooked || !scene) return;
  groundHooked = true;
  const prev = scene.onBeforeRender;
  scene.onBeforeRender = function (...args) { if (prev) prev.apply(this, args); groundAll(scene); };
}
if (typeof window !== 'undefined') window.__vehicleGround = { list: () => [...GROUNDED].map((o) => ({ name: o.group.name, y: o.group.position.y, pitch: o.group.rotation.x, roll: o.group.rotation.z })) };

/** Spawns the hero-zone vehicle set near the player's house, per
 * WorldData/vehicles.json positions (Tractor_M1, Bicycle_PlayersHouse,
 * BullockCart_PlayersHouse). Scooter isn't one of the four presets — skipped. The
 * trolley spawns separately, already attached, just behind the tractor. */
export function spawnVehicles(scene) {
  const vehicles = [];

  const SP = vehicleSpawns(); // S7 (missions): the approved map's spots under ?layout=new; exactly the old numbers under ?layout=old
  const bike = new Vehicle('bike', new THREE.Vector3(SP.bike.x, 0, SP.bike.z), SP.bike.yaw);
  bike.addToScene(scene);
  vehicles.push(bike);

  // Bugfix (real playtest bug, not a driving bug — found with zero player input:
  // load the game, click Play, touch nothing): the tractor used to spawn at
  // (-51, 25). The general store (src/main.js's STORE_POS {x:-52,z:20}) and this
  // spawn point were placed independently, 4.6m apart along Z — exactly the
  // tractor-to-trolley tow offset — so the rigidly-towed trolley landed inside the
  // store's own collider (clearance -2.02m) every single time, with nothing to
  // ever move it out since nothing drives it there. (-45, 26) is verified clear
  // against the real built scene (tools/spawn-check.js; checked via
  // window.__dopahar.minDistanceToColliders against every real static collider,
  // not eyeballed): tractor clearance 3.9m, trolley clearance 3.48m, 3.6m from
  // the next-nearest other vehicle (the bike). Still on the same lane, still
  // "near the player's house" (HOUSE_CENTER {x:-48,z:39}) as the original intent.
  const tractor = new Vehicle('tractor', new THREE.Vector3(SP.tractor.x, 0, SP.tractor.z), SP.tractor.yaw);
  tractor.addToScene(scene);
  vehicles.push(tractor);

  // Spawn position must go through the tractor's actual transform (localToWorld), not
  // a naive Z offset — the tractor spawns yawed 180°, so "behind" isn't simply
  // +Z/-Z in world space. (A naive +Z offset here once put the trolley in FRONT of
  // the tractor — reversing toward it then drove the tractor away, not closer; see
  // docs/parked.md.)
  const tractorBackward = new THREE.Vector3(Math.sin(tractor.group.rotation.y), 0, Math.cos(tractor.group.rotation.y));
  const trolleySpawnPos = tractor.group.position.clone().addScaledVector(tractorBackward, TRACTOR_TOW_OFFSET_REST);
  const trolley = new Trolley(trolleySpawnPos, tractor.group.rotation.y);
  trolley.addToScene(scene);
  // attachTrolley() now REFUSES (returns false, leaves the trolley where the
  // Trolley constructor above put it) rather than place it somewhere blocked —
  // this should never fire given the verified-clear spawn point above, but if a
  // future change to the spawn coordinates or the store's position breaks that,
  // this is the loud signal (not a silently-broken attach): the startup assertion
  // right after initStaticColliders() (src/main.js) also independently catches an
  // unattached/overlapping trolley at this exact moment.
  if (!tractor.attachTrolley(trolley)) {
    console.error('[spawn guard] trolley spawn position is blocked — tractor spawned without its trolley attached. Check the tractor/trolley spawn coordinates in spawnVehicles() against the current building layout.');
  }

  const cart = new Vehicle('cart', new THREE.Vector3(SP.cart.x, 0, SP.cart.z), SP.cart.yaw);
  cart.addToScene(scene);
  vehicles.push(cart);

  registerPlayerVehicles(vehicles); // src/parkedOwners.js: someone stands beside each while it is parked
  registerVehicleModels({ tractor, trolley, bike, tractorWheelR: { rear: T.rearWheelDia / 2, front: T.frontWheelDia / 2 } }); // real models stream in after Play (src/vehicleModels.js)
  return vehicles;
}
