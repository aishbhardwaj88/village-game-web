import { pt, OLD_SHIFT } from './anchors.js';
import { layoutTurnDeg, isNewLayout } from './layout/layout.js'; // S7 layout
import { MAP_SHIFT } from './mapPlan.js';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { texturedWallBox, texturedThickBox, getTiledMaterial, bakeFlatTintColors, ensureUv2 } from './materials.js';
import { PALETTE, darken, WALL_TINT_STRENGTH, WALL_THICKNESS, HOUSE_CENTER } from './village.js';
import { mergeGroupByMaterial, mergeMeshList } from './mergeUtils.js';
import { addToSignHub } from './signAtlasHub.js';
import { drawBilingual } from './signPaint.js';
import { buildStripSegment, buildKerbSegments, buildDrainSegments } from './paths.js';
import { colliderBoxFromTransform } from './collision.js';
import { applyTurn, turnXZ } from './turn.js';
import { buildGoodsMesh, DESIGN as GOODS } from './shopGoods.js';
import { itemTris, itemSize } from './shopItems.js';

/**
 * Bazaar row — Places V1/bazaar_row/LAYOUT.md is the authority for counts, names,
 * colours, sizes (its own reference image undercounts the shutters by one; LAYOUT.md
 * itself flags this and says build eight). ONE continuous terrace, not eight separate
 * buildings — the eight units share party walls; only the shopfronts (item 2) and
 * interiors (item 3) distinguish them.
 */

export const BAZAAR_UNIT_W = 4.5;
export const BAZAAR_UNIT_D = 5;
export const BAZAAR_PARAPET_H = 4;
export const BAZAAR_AWNING_EDGE_H = 3.2; // 4 Nov: was 2.8; matches the baked bazaar_row.glb awning (+0.36) so the runtime shutter bundle no longer hangs in the opening
export const BAZAAR_COUNTER_H = 0.9;
export const BAZAAR_WEST_X = pt('bazaar').x - 18; // unit 1's west (outer) edge (the row is 36 m wide, centred on the bazaar anchor)
export const BAZAAR_ROW_CZ = pt('bazaar').z; // row centreline z; shopfronts open south (-z) toward the lane/chowk
export const BAZAAR_FRONT_Z = BAZAAR_ROW_CZ - BAZAAR_UNIT_D / 2; // open face
// Map turn (4.8 deg): the row is BUILT square to the grid in the coordinates below, then turned about the bazaar anchor as one piece
// (src/turn.js; the bazaar group in src/main.js). Anything placed by row coordinates (shop stands, NPC beats, greenery) goes through bazaarXZ().
export const BAZAAR_TURN_DEG = layoutTurnDeg('bazaar', 4.8); // S7: ?layout=new turns the row to face the bazaar street (4.8 under old)
export const BAZAAR_YAW = -BAZAAR_TURN_DEG * Math.PI / 180; // three.js rotation.y of the turned row
export function bazaarXZ(x, z) { const a = pt('bazaar'); return turnXZ(a.x, a.z, BAZAAR_TURN_DEG, x, z); }
export function turnBazaarGroup(group) { const a = pt('bazaar'); return applyTurn(group, a.x, a.z, BAZAAR_TURN_DEG); }
export const BAZAAR_EAST_X = BAZAAR_WEST_X + BAZAAR_UNIT_W * 8; // = -64, unit 8's east (outer) edge, chowk end

// Eight units, exact spellings/colours from LAYOUT.md's table — never from the
// reference image (it renders garbled English: "Sabri Shop", "Garber Shop", etc).
// Wall tint cycles through 7 of the 8 look-standard.md palette hues (woodTrim is trim,
// not a wall colour) so no two ADJACENT units share one — this session's own item 1
// instruction ("its own palette colour... no two adjacent the same"), layered on top
// of LAYOUT.md's plainer "mostly cream, one or two in soft blue" wall description.
// Shutter colour is LAYOUT.md's own per-unit trade colour, already unique per unit by
// construction (8 units, 8 named colours) — softened/desaturated per "paint softened
// by sun but whole and clean," never a bright/saturated pick (art-direction 7.1b).
export const BAZAAR_UNITS = [
  { n: 1, trade: 'kirana', hi: 'किराना स्टोर', en: 'Kirana Store', shutter: 0x3d7d82, wallTint: PALETTE.cream, wallHeight: 3.9 },
  { n: 2, trade: 'sabzi', hi: 'सब्ज़ी की दुकान', en: 'Sabzi Shop', shutter: 0x3f6b45, wallTint: PALETTE.mustard, wallHeight: 4.15 },
  { n: 3, trade: 'medical', hi: 'दवा की दुकान', en: 'Medical Store', shutter: 0x7a2f35, wallTint: PALETTE.terracotta, wallHeight: 3.95 },
  { n: 4, trade: 'tailor', hi: 'दर्ज़ी की दुकान', en: 'Tailor Shop', shutter: 0xc9a227, wallTint: PALETTE.teal, wallHeight: 4.2 },
  { n: 5, trade: 'barber', hi: 'नाई की दुकान', en: 'Barber Shop', shutter: 0x9fc0d4, wallTint: PALETTE.fadedBlue, wallHeight: 4.0 },
  { n: 6, trade: 'mobile', hi: 'मोबाइल और साइबर', en: 'Mobile and Cyber', shutter: 0x6b6f3a, wallTint: PALETTE.schoolYellow, wallHeight: 3.85 },
  { n: 7, trade: 'bangle', hi: 'मनिहारी की दुकान', en: 'Bangle Shop', shutter: 0x8a8a86, wallTint: PALETTE.greyGreen, wallHeight: 4.1 },
  // Converted from a second sweet shop (docs/NEEDS_YOU.md — "two sweet shops" was
  // one too many for a small village; the lane halwai stays, this one became a
  // puncture/cycle repair shop instead, 2026-10-20) — keeps the same cream wall
  // tint (no new texture asset) with a worn-metal shutter colour instead of the
  // old mithai red.
  { n: 8, trade: 'puncture', hi: 'पंचर और साइकिल मरम्मत', en: 'Puncture and Cycle Repair', shutter: 0x5a5a52, wallTint: PALETTE.cream, wallHeight: 3.95 },
];

/** Unit centre X, index 0-7. */
export function bazaarUnitCx(idx) {
  return BAZAAR_WEST_X + BAZAAR_UNIT_W * idx + BAZAAR_UNIT_W / 2;
}

/** Party-wall boundary X positions, 9 of them (west outer edge, 7 internal, east outer edge). */
export function bazaarBoundaryXs() {
  const xs = [];
  for (let i = 0; i <= 8; i++) xs.push(BAZAAR_WEST_X + BAZAAR_UNIT_W * i);
  return xs;
}

// Structural fix (playtest): bazaarColliders() — a hand-typed box per back-wall
// segment, party wall and counter, matched by eye to the numbers below — is
// gone. Every one of those meshes now tags/collects its own real collider at
// the point it's built (see buildBazaarRow()/buildBazaarCountersAndShutters()
// above), read automatically by src/collision.js's buildCollidersFromScene().

/**
 * The terrace shell: back wall (8 segments, own tint/height per unit — this is what
 * both varies the skyline and carries the palette-colour law), 9 party walls (unit1's
 * west + unit8's east are the two exposed end walls LAYOUT.md calls out, the other 7
 * are shared mid-terrace dividers), a stepped roof/parapet per unit, one continuous
 * sloped corrugated-tin awning on posts, and a continuous front step/plinth. Openings
 * are fully open (no wall to cut a hole into, per LAYOUT.md's "opens at the front
 * only") — a lintel trim bar across each unit's front plus jamb trim on the flanking
 * party walls stands in for the "recessed opening + lintel band" detail rule.
 */
export function buildBazaarRow(kit) {
  const group = new THREE.Group();
  group.name = 'bazaar_row_turned'; // the whole row, turned as one piece by turnBazaarGroup() (src/main.js)
  // Blender bazaar rebuild (2026-10-21, docs/bazaar-row-checklist.md): everything this function builds is the
  // INVISIBLE collision/validator backing ('bazaar_row_old'); tools/blender/build_bazaar_row.py's bazaar_row.glb draws
  // the terrace. (`group` stays the root the chowk, plaza and lane attach to.)
  const old = new THREE.Group();
  old.name = 'bazaar_row_old';

  const backZ = BAZAAR_ROW_CZ + BAZAAR_UNIT_D / 2;
  const frontZ = BAZAAR_FRONT_Z;

  // --- Back wall: 8 segments, each unit's own tint + own (slightly varied) height,
  // merged into one draw call (texturedWallBox always shares the 'plaster' material
  // cache regardless of tint/height — see src/materials.js). ---
  const wallGeos = [];
  const backWallColliders = [];
  let sharedWallMaterial = null;
  BAZAAR_UNITS.forEach((unit, idx) => {
    const cx = bazaarUnitCx(idx);
    const wallMesh = texturedWallBox(BAZAAR_UNIT_W, unit.wallHeight, WALL_THICKNESS, 'plaster', {
      tint: unit.wallTint,
      tileSize: 1.5,
      tintStrength: WALL_TINT_STRENGTH,
      seed: cx * 3.1 + BAZAAR_ROW_CZ * 1.7,
    });
    sharedWallMaterial = wallMesh.material;
    const local = new THREE.Matrix4().makeTranslation(cx, unit.wallHeight / 2, backZ - WALL_THICKNESS / 2);
    wallGeos.push(wallMesh.geometry.clone().applyMatrix4(local));
    // This mesh is about to be merged away by the manual mergeGeometries() below,
    // not src/mergeUtils.js's own merge functions (which do this automatically) —
    // same reasoning as src/materials.js's collider tag, just collected by hand
    // here since this call site builds its own merged mesh directly.
    backWallColliders.push(colliderBoxFromTransform(BAZAAR_UNIT_W, WALL_THICKNESS, local));

    // Ochre/darker base band along this unit's own back wall, per LAYOUT.md — a
    // deeper shade of the SAME hue (law, docs/look-standard.md), not a separate
    // ochre hex; "one or two units in soft blue instead" is the wallTint swap above,
    // not a second band colour.
    const bandH = 0.5 + (idx % 3) * 0.06; // "varying slightly in height... between units"
    const band = texturedWallBox(BAZAAR_UNIT_W + 0.02, bandH, WALL_THICKNESS + 0.02, 'plaster', {
      tint: darken(unit.wallTint),
      tileSize: 1.2,
      tintStrength: WALL_TINT_STRENGTH + 0.15,
      seed: cx * 5.3,
    });
    const bandLocal = new THREE.Matrix4().makeTranslation(cx, bandH / 2, backZ - WALL_THICKNESS / 2);
    wallGeos.push(band.geometry.clone().applyMatrix4(bandLocal));
  });
  const backWallMesh = new THREE.Mesh(mergeGeometries(wallGeos), sharedWallMaterial);
  backWallMesh.name = 'bazaar_back_wall';
  backWallMesh.castShadow = true;
  backWallMesh.receiveShadow = true;
  backWallMesh.userData.colliderBoxes = backWallColliders;
  old.add(backWallMesh);

  // --- Party walls (9): thin dividers running the full unit depth. A uniform height
  // (tallest unit + a hair) reads fine end-on — the back wall above is what actually
  // carries the visible stepped skyline. ---
  const partyH = Math.max(...BAZAAR_UNITS.map((u) => u.wallHeight)) + 0.05;
  const partyGeos = [];
  const partyWallColliders = [];
  let partyMaterial = null;
  for (const x of bazaarBoundaryXs()) {
    const wallMesh = texturedWallBox(WALL_THICKNESS, partyH, BAZAAR_UNIT_D, 'plaster', {
      tint: PALETTE.cream,
      tileSize: 1.5,
      tintStrength: WALL_TINT_STRENGTH,
      seed: x * 2.3,
    });
    partyMaterial = wallMesh.material;
    const local = new THREE.Matrix4().makeTranslation(x, partyH / 2, BAZAAR_ROW_CZ);
    partyGeos.push(wallMesh.geometry.clone().applyMatrix4(local));
    partyWallColliders.push(colliderBoxFromTransform(WALL_THICKNESS, BAZAAR_UNIT_D, local));
  }
  const partyWallMesh = new THREE.Mesh(mergeGeometries(partyGeos), partyMaterial);
  partyWallMesh.name = 'bazaar_party_walls';
  partyWallMesh.castShadow = true;
  partyWallMesh.receiveShadow = true;
  partyWallMesh.userData.colliderBoxes = partyWallColliders;
  old.add(partyWallMesh);

  // --- Roof: 8 slabs, each capping its own unit's wall height (this is the real
  // "steps slightly between units" — a genuine stepped roofline, not just cosmetic),
  // plus a thin proud parapet lip on each, merged into one 'concrete' draw call. ---
  const roofOverhang = 0.3;
  const roofGeos = [];
  const concreteTint = 0xd7d2c4;
  BAZAAR_UNITS.forEach((unit, idx) => {
    const cx = bazaarUnitCx(idx);
    const slabT = 0.12;
    const slab = new THREE.BoxGeometry(BAZAAR_UNIT_W + roofOverhang * 2, slabT, BAZAAR_UNIT_D + roofOverhang * 2);
    const slabLocal = new THREE.Matrix4().makeTranslation(cx, unit.wallHeight + slabT / 2, BAZAAR_ROW_CZ);
    roofGeos.push(slab.applyMatrix4(slabLocal));

    // Parapet lip — set in from the roof edge, low and thin.
    const lipH = 0.28;
    const lip = new THREE.BoxGeometry(BAZAAR_UNIT_W - 0.1, lipH, WALL_THICKNESS + 0.02);
    const lipLocal = new THREE.Matrix4().makeTranslation(cx, unit.wallHeight + slabT + lipH / 2, backZ - WALL_THICKNESS / 2);
    roofGeos.push(lip.applyMatrix4(lipLocal));
  });
  // Headroom pass (docs/parked.md) — tint baked into vertex colour so this shares
  // the one cached 'concrete' Material the rest of the village's concrete already
  // uses, instead of its own separate direct-tint Material/draw call.
  for (const g of roofGeos) {
    ensureUv2(g);
    bakeFlatTintColors(g, concreteTint, 1);
  }
  const roofMaterial = getTiledMaterial('concrete', { repeatX: 1, repeatY: 1, roughness: 1, vertexColors: true });
  const roofMesh = new THREE.Mesh(mergeGeometries(roofGeos), roofMaterial);
  roofMesh.name = 'bazaar_roof';
  roofMesh.castShadow = true;
  roofMesh.receiveShadow = true;
  old.add(roofMesh);

  // --- Continuous sloped corrugated-tin awning on posts, whole frontage, per
  // LAYOUT.md — one metal draw call for both the awning slab and its posts. ---
  const awningBackY = 3.4;
  const awningFrontY = BAZAAR_AWNING_EDGE_H;
  const awningDepth = 1.8;
  const awningLen = BAZAAR_UNIT_W * 8 + 0.6;
  const awningCx = (BAZAAR_WEST_X + BAZAAR_EAST_X) / 2;
  const awningCz = frontZ - awningDepth / 2;
  const awningMidY = (awningBackY + awningFrontY) / 2;
  const awningTilt = Math.atan2(awningBackY - awningFrontY, awningDepth); // slope up toward the wall
  const awningSlab = new THREE.BoxGeometry(awningLen, 0.06, awningDepth);
  awningSlab.rotateX(-awningTilt);
  const awningLocal = new THREE.Matrix4().makeTranslation(awningCx, awningMidY, awningCz);
  const awningGeos = [awningSlab.applyMatrix4(awningLocal)];
  // Posts support the awning's LOW outer edge (2.8m, out over the porch, away from
  // the building) — the high inner edge (3.4m) sits right at the roof's own front
  // overhang and needs no separate post.
  const awningOuterZ = frontZ - awningDepth + 0.06;
  for (const x of bazaarBoundaryXs()) {
    const post = new THREE.BoxGeometry(0.1, awningFrontY, 0.1);
    const postLocal = new THREE.Matrix4().makeTranslation(x, awningFrontY / 2, awningOuterZ);
    awningGeos.push(post.applyMatrix4(postLocal));
  }
  // docs/FINISH_LINE.md Step C — real corrugated tin texture, matching what
  // this whole feature is already named above ("corrugated-tin awning") —
  // it had been built with the generic flat-tinted 'metal' set (shared with
  // the school gate) the whole time. Same one-shared-Material pattern, so
  // this costs nothing extra (still exactly one draw call for the awning).
  for (const g of awningGeos) {
    ensureUv2(g);
    bakeFlatTintColors(g, 0xffffff, 0);
  }
  const awningMaterial = getTiledMaterial('tin', { repeatX: awningLen / 2, repeatY: 1, roughness: 0.85, vertexColors: true });
  const awningMesh = new THREE.Mesh(mergeGeometries(awningGeos), awningMaterial);
  awningMesh.name = 'bazaar_awning';
  awningMesh.castShadow = true;
  awningMesh.receiveShadow = true;
  old.add(awningMesh);

  // --- Continuous front step/plinth, per LAYOUT.md ("a low continuous step runs the
  // length of the front") — reuses BuildingKit's shared plinth instance, same as
  // every other building's plinth ring. Item 2c (shopfronts read flat): a touch
  // taller/deeper than the original so its own shadow actually reads at a normal
  // viewing distance — still "low" per LAYOUT.md, not a full porch step. ---
  const stepH = 0.2;
  // A shallow interior floor slab per unit (concrete), set slightly proud of the step.
  const floorGeos = [];
  BAZAAR_UNITS.forEach((unit, idx) => {
    const cx = bazaarUnitCx(idx);
    const floor = new THREE.BoxGeometry(BAZAAR_UNIT_W - 0.06, 0.06, BAZAAR_UNIT_D - 0.06);
    const local = new THREE.Matrix4().makeTranslation(cx, 0.03, BAZAAR_ROW_CZ);
    floorGeos.push(floor.applyMatrix4(local));
  });
  for (const g of floorGeos) {
    ensureUv2(g);
    bakeFlatTintColors(g, concreteTint, 1);
  }
  const floorMesh = new THREE.Mesh(mergeGeometries(floorGeos), roofMaterial); // shares the concrete material cache
  floorMesh.name = 'bazaar_floor';
  floorMesh.receiveShadow = true;
  old.add(floorMesh);

  // --- Lintel band + jamb trim per unit front (item 1's "recessed openings with a
  // lintel band" rule, adapted: the front has no wall to cut a hole into — see the
  // file doc comment — so this is a header beam across the opening plus trim on the
  // flanking party walls' inner front edge, at BuildingKit's shared trim colour).
  // Item 2c (shopfronts read flat): thickened from the original 0.1x0.1/0.08x0.08 —
  // too thin to cast a visible shadow at normal viewing distance. ---

  // --- Drainpipes/switchboards "here and there" (item 1), not on every unit. ---

  mergeGroupByMaterial(old);
  group.add(old);
  return group;
}

// --- Item 2: shopfronts — counter, open/rolled shutter, bilingual signboard. ---

/** Counters (one per unit) + the rolled-open shutter bundle each unit's own trade
 * colour sits under the lintel — merged per material family (wood counters together,
 * shutter-colour boxes together) so this costs at most 2 extra draw calls for all 8
 * units, not 16. */
export function buildBazaarCountersAndShutters() {
  const group = new THREE.Group();
  group.name = 'bazaar_shopfronts';
  const frontZ = BAZAAR_FRONT_Z;

  const counterGeos = [];
  const counterColliders = [];
  let counterMaterial = null;
  const shutterGeos = [];
  let shutterMaterial = null;

  BAZAAR_UNITS.forEach((unit, idx) => {
    const cx = bazaarUnitCx(idx);
    const counterW = BAZAAR_UNIT_W - 0.7;
    const counterMesh = texturedThickBox(counterW, BAZAAR_COUNTER_H, 0.5, 'wood', { tint: PALETTE.woodTrim, tileSize: 1, roughness: 1 });
    counterMaterial = counterMesh.material;
    const counterLocal = new THREE.Matrix4().makeTranslation(cx, BAZAAR_COUNTER_H / 2, frontZ + 0.6);
    counterGeos.push(counterMesh.geometry.clone().applyMatrix4(counterLocal));
    // The counter blocks walk/drive-through past each unit's open (wall-less)
    // shopfront — same collider-tagging reasoning as the walls, see
    // src/materials.js's texturedWallBox(); texturedThickBox() doesn't tag itself
    // (used for lots of non-blocking trim too), so it's collected by hand here.
    counterColliders.push(colliderBoxFromTransform(counterW, 0.5, counterLocal));

    // Item 2c (shopfronts read flat) — a solid housing box the shutter rolls up
    // into, set back slightly from the opening plane (a real recess, not a flat
    // cutout), dark neutral so it doesn't compete with each unit's own trade
    // colour on the bundle below it. Same 'metal' family/repeat as the shutter
    // bundle (tint is vertex-baked, not a separate Material — see materials.js's
    // doc comment) so this stays inside the shutter mesh's one draw call.
    const openingW = BAZAAR_UNIT_W - WALL_THICKNESS - 0.2;
    const housingMesh = texturedThickBox(openingW, 0.3, 0.2, 'metal', { tint: darken(PALETTE.woodTrim, 0.55), tileSize: 1, roughness: 1 });
    shutterMaterial = housingMesh.material;
    const housingLocal = new THREE.Matrix4().makeTranslation(cx, BAZAAR_AWNING_EDGE_H + 0.05, frontZ + 0.03);
    shutterGeos.push(housingMesh.geometry.clone().applyMatrix4(housingLocal));

    // Rolled-open shutter — a thick horizontal bundle tucked just under the
    // housing, in this unit's own LAYOUT.md trade colour, sitting slightly
    // forward of it (real depth between the two, not coplanar). Reads as "open"
    // (not blocking the opening) since it sits high and doesn't extend down.
    const shutterMesh = texturedThickBox(openingW - 0.06, 0.26, 0.18, 'metal', { tint: unit.shutter, tileSize: 1, roughness: 1 });
    const shutterLocal = new THREE.Matrix4().makeTranslation(cx, BAZAAR_AWNING_EDGE_H - 0.17, frontZ - 0.04);
    shutterGeos.push(shutterMesh.geometry.clone().applyMatrix4(shutterLocal));
  });

  const counterMeshMerged = new THREE.Mesh(mergeGeometries(counterGeos), counterMaterial);
  counterMeshMerged.name = 'bazaar_counters';
  counterMeshMerged.castShadow = true;
  counterMeshMerged.receiveShadow = true;
  counterMeshMerged.userData.colliderBoxes = counterColliders;
  group.add(counterMeshMerged);

  const shutterMeshMerged = new THREE.Mesh(mergeGeometries(shutterGeos), shutterMaterial);
  shutterMeshMerged.name = 'bazaar_shutters';
  shutterMeshMerged.castShadow = true;
  group.add(shutterMeshMerged);

  return group;
}

// Item 2a (draw-call budget) — 5x2 grid: 8 bazaar-unit cells + 1 for the chowk tea
// stall's own sign (cell index 8), one shared atlas/mesh/draw-call instead of two
// separate ones. Cell 9 is unused (drawn as plain background, never mapped to).
const SIGN_ATLAS_COLS = 2;
const SIGN_ATLAS_ROWS = 5;
// Wide 4:1 cells matching the real boards (a square cell on an 8:1 board squashed the text flat).
const SIGN_CELL_W = 1024;
const SIGN_CELL_H = 256;
const SIGN_ATLAS_W = SIGN_CELL_W * SIGN_ATLAS_COLS;
const SIGN_ATLAS_H = SIGN_CELL_H * SIGN_ATLAS_ROWS;
const CHOWK_SIGN_CELL_INDEX = 8;

function drawBazaarSign(ctx, col, row, hi, en) {
  const x = col * SIGN_CELL_W;
  const y = row * SIGN_CELL_H;
  ctx.fillStyle = '#f1e4c4'; // white-ok: exterior signboard cell, not a shop interior
  ctx.fillRect(x + 4, y + 4, SIGN_CELL_W - 8, SIGN_CELL_H - 8);
  ctx.strokeStyle = '#7a2a1a';
  ctx.lineWidth = 12;
  ctx.strokeRect(x + 10, y + 10, SIGN_CELL_W - 20, SIGN_CELL_H - 20);
  // Hindi bold and larger on top, English not bold and smaller below (src/signPaint.js), one dark paint colour.
  drawBilingual(ctx, hi, en, { x: x + SIGN_CELL_W / 2, y: y + 20, w: SIGN_CELL_W - 120, h: SIGN_CELL_H - 40, fg: '#6e1a12' });
}

async function buildBazaarSignAtlas() {
  await document.fonts.load('700 60px "Noto Sans Devanagari"');
  await document.fonts.ready;
  const canvas = document.createElement('canvas');
  canvas.width = SIGN_ATLAS_W;
  canvas.height = SIGN_ATLAS_H;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#2a2018';
  ctx.fillRect(0, 0, SIGN_ATLAS_W, SIGN_ATLAS_H);
  BAZAAR_UNITS.forEach((unit, idx) => {
    const col = idx % SIGN_ATLAS_COLS;
    const row = Math.floor(idx / SIGN_ATLAS_COLS);
    drawBazaarSign(ctx, col, row, unit.hi, unit.en);
  });
  // Chowk tea stall's own sign — "यादव चाय नाश्ता / Yadav Chai Nashta", spelled
  // exactly as the orthos' own printed signboard reads. A different building from
  // the bazaar row, but sharing this atlas (item 2a) cuts a whole extra draw call.
  drawBazaarSign(ctx, CHOWK_SIGN_CELL_INDEX % SIGN_ATLAS_COLS, Math.floor(CHOWK_SIGN_CELL_INDEX / SIGN_ATLAS_COLS), 'यादव चाय नाश्ता', 'Yadav Chai Nashta');
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  // Bugfix (item 2, real playtest report — signboards illegible at play
  // distance/angle): same fix as src/signboards.js — anisotropy defaulted to 1,
  // which lets three.js's mipmap selection collapse the text into a flat blur
  // at the raking angle a board is actually seen from while walking past (not
  // square-on), confirmed via tools/signboard-legibility-check.mjs. Every tiled
  // ground/wall texture in this codebase already sets this (src/materials.js,
  // src/scene.js); this canvas texture just never had it.
  texture.anisotropy = 8;
  return texture;
}

/** Remaps a unit-cube BoxGeometry's front (-Z, the row's open/south face) UVs into
 * one atlas cell — same technique as src/signboards.js's mapFrontFaceToAtlasHalf,
 * generalised to an N-cell grid. */
function mapFrontFaceToAtlasCell(geometry, col, row) {
  const uv = geometry.attributes.uv;
  const uMin = (col + 0.02) / SIGN_ATLAS_COLS;
  const uMax = (col + 0.98) / SIGN_ATLAS_COLS;
  // Canvas Y grows downward but UV V grows upward — flip the row into V space.
  const vMin = (SIGN_ATLAS_ROWS - row - 0.98) / SIGN_ATLAS_ROWS;
  const vMax = (SIGN_ATLAS_ROWS - row - 0.02) / SIGN_ATLAS_ROWS;
  const groups = geometry.groups; // BoxGeometry: [+X,-X,+Y,-Y,+Z,-Z]
  const frontGroup = groups[5]; // -Z — the row's open/south face
  const touched = new Uint8Array(uv.count);
  for (let i = frontGroup.start; i < frontGroup.start + frontGroup.count; i++) {
    const vi = geometry.index.array[i];
    if (touched[vi]) continue;
    touched[vi] = 1;
    const u = uv.getX(vi);
    const v = uv.getY(vi);
    uv.setXY(vi, uMin + u * (uMax - uMin), vMin + v * (vMax - vMin));
  }
  uv.needsUpdate = true;
}

/** All 8 bazaar-unit bilingual signboards PLUS the chowk tea stall's own sign (item
 * 2a — one shared atlas/mesh/draw call instead of two), spellings taken from
 * LAYOUT.md's table (never the reference image, which renders garbled English).
 * Mounted above each unit's own roof/parapet (its own varied height, so the
 * boards ride the stepped skyline like the reference orthos show), not on the awning
 * fascia — a board at fascia height sits almost exactly where the awning's own
 * high/wall-attached edge reaches (3.4m), which hid the whole board behind the sloped
 * awning panel in an early version of this function; see docs/parked.md. Async
 * (font/canvas), same pattern as src/signboards.js — not awaited inline by the caller. */
export async function buildBazaarSignboards() {
  const texture = await buildBazaarSignAtlas();
  const { material, remap } = addToSignHub('bazaar', texture);
  const geos = [];
  BAZAAR_UNITS.forEach((unit, idx) => {
    const cx = bazaarUnitCx(idx);
    const boardY = unit.wallHeight + 0.12 + 0.28 + 0.12 + (BAZAAR_UNIT_W - 0.5) / 8; // clear of this unit's own roof slab + parapet lip
    const geo = new THREE.BoxGeometry(BAZAAR_UNIT_W - 0.5, (BAZAAR_UNIT_W - 0.5) / 4, 0.04);
    const col = idx % SIGN_ATLAS_COLS;
    const row = Math.floor(idx / SIGN_ATLAS_COLS);
    mapFrontFaceToAtlasCell(geo, col, row);
    const local = new THREE.Matrix4().makeTranslation(cx, boardY, BAZAAR_FRONT_Z - (idx === 4 ? 0.22 : 0.05)); // unit 5: stand proud of the Blender pediment_a (FRONT-0.15) that hid the Barber board
    const turnM = new THREE.Matrix4().makeRotationY(BAZAAR_YAW).setPosition(bazaarXZ(0, 0).x, 0, bazaarXZ(0, 0).z); // boards ride the turned row (this mesh is not under the turned group: it also carries the chowk board)
    geos.push(geo.applyMatrix4(local).applyMatrix4(turnM));
  });
  // Item 2a — the chowk tea stall's board, sharing this same atlas/mesh (was its
  // own separate buildTeaStallChowkSign() mesh/draw call).
  // S7: under ?layout=new there is no chowk tea stall (the approved map puts the TV house on its spot), so no board either.
  if (!isNewLayout()) {
    const chowkGeo = new THREE.BoxGeometry(CHOWK_TEA.w - 1.2, (CHOWK_TEA.w - 1.2) / 4, 0.04);
    mapFrontFaceToAtlasCell(chowkGeo, CHOWK_SIGN_CELL_INDEX % SIGN_ATLAS_COLS, Math.floor(CHOWK_SIGN_CELL_INDEX / SIGN_ATLAS_COLS));
    const chowkWorld = chowkWorldMatrix();
    // Bugfix (docs/FINISH_LINE.md Step B, real-camera check —
    // tools/signboard-8m-check.mjs): +0.55 left the Devanagari line brushing
    // right against the pavilion roof's own sloped near edge at a real 8m
    // viewing distance (same category of issue as the hero-zone tea stall's
    // own sign, just milder here) — the English line read fine, but the
    // primary (larger, per CLAUDE.md's language-order law) line shouldn't be
    // the one left tight to an edge. +0.8 gives it the same real clearance
    // margin the tea stall's own fix uses.
    const chowkLocal = new THREE.Matrix4().makeTranslation(0, CHOWK_TEA.roofEdgeH + 0.5 + (CHOWK_TEA.w - 1.2) / 8, -CHOWK_TEA.d / 2 - 0.05);
    geos.push(chowkGeo.applyMatrix4(chowkLocal).applyMatrix4(chowkWorld));
  }
  const mesh = new THREE.Mesh(mergeGeometries(geos.map(remap)), material);
  mesh.castShadow = true;
  mesh.name = 'bazaar_signboards';
  return mesh;
}

// --- Item 3: shop interiors — shelving, stacked goods, one signature element per
// trade. Geometry and instancing only, no new systems. Draw-call budget is tight
// (110/120 already after items 1-2), so every prop across all 8 shops folds into
// just THREE merged meshes by shape/material family, not one mesh per prop: boxy
// wood-family goods (shelving, crates, cloth bolts, medicine/phone boxes, the
// sewing machine and chair bodies, the sabzi platform), cylindrical goods (sacks,
// tins, pots, chair legs, the balance beam post — one shared 'terracotta' family,
// close enough for small background props at this distance), and the bangle shop's
// rings (torus, its own small batch since no other shop needs one). ---

// --- 2 Dec (empty-shops fix, art director): every unit's main goods now stand at the FRONT threshold (counter top, a two-tier rack at the
// opening, crates on the pavement, strings hanging under the awning), the interior boxes/cylinders are lifted 1.9x so they are not near-black,
// and each unit's stock is capped at STOCK_TRI_CAP triangles (thinned from the tail of `opt` items). Goods are the shared atlas goods
// (src/shopGoods.js, generic, no brands); crates, rack posts/boards and sacks are boxes/cylinders merged into the existing interior meshes.
// No new draw call: goods stay in 'bazaar_kirana_stock', boxes/cylinders in 'bazaar_interior_boxes'/'_cylinders'. ---
export const STOCK_TRI_CAP = 4000;
const LIBK = new Set(['bolt', 'tyre', 'bangleBox', 'bangleSet', 'clothStack', 'kurta', 'shirt', 'saree', 'dupatta', 'tubeRing', 'tyreFlat', 'pump', 'bell', 'phoneStand', 'cableBundle', 'strip', 'tin', 'bottle']);
const KIND_TRI = { chips: 20, namkeen: 20, tea: 20, salt: 12, biscuit: 12, soap: 12, syrup: 72, medbox: 12, phonebox: 12, bolt: 60, tomato: 24, onion: 24, potato: 24, brinjal: 24, greens: 84, laddoo: 24, gulab: 24, barfi: 12, jalebi: 64, samosa: 6, towel: 12, folded: 12, tyre: 320, tube: 192, bangle: 80, milkpouch: 20, tub: 60, bottle: 72, toiletry: 72, jar: 60, sachets: 84 };
const KIND_W = { chips: 0.145, namkeen: 0.145, tea: 0.125, salt: 0.115, biscuit: 0.145, soap: 0.1, syrup: 0.1, medbox: 0.15, phonebox: 0.115, toiletry: 0.09, jar: 0.17, bottle: 0.08, milkpouch: 0.13 };
const lift19 = (() => { const c = new THREE.Color(), cache = new Map(); return (hex) => { let v = cache.get(hex); if (v === undefined) { c.set(hex); c.r = Math.min(1, c.r * 1.9); c.g = Math.min(1, c.g * 1.9); c.b = Math.min(1, c.b * 1.9); v = c.getHex(); cache.set(hex, v); } return v; }; })();
const kindTri = (it) => (it.kind in KIND_TRI && !LIBK.has(it.kind) ? KIND_TRI[it.kind] : itemTris(it.kind, { v: it.v, d: it.design, n: it.n })) || 0;
const kindW = (it) => (it.kind in KIND_W ? KIND_W[it.kind] : itemSize(it.kind, { v: it.v, n: it.n }).w) || 0.13;
const unitOfX = (x) => Math.max(0, Math.min(7, Math.floor((x - BAZAAR_WEST_X) / BAZAAR_UNIT_W)));

let _front = null, _stockTri = null;
export function bazaarStockTriangles() { bazaarGoodsItems(); return _stockTri; }
function bazaarFrontLayout() {
  if (_front) return _front;
  const D = GOODS, P = Math.PI, F = BAZAAR_FRONT_Z, CH = BAZAAR_COUNTER_H;
  const items = [], boxes = [], cyls = [];
  let n = 0;
  const rnd = () => { n++; return ((Math.sin(n * 71.7) + 1) * 0.5 * 9973) % 1; };
  const face = () => P + (rnd() - 0.5) * 0.3; // packs face the street (-z)
  const put = (it, opt) => items.push(opt ? { ...it, opt: true } : it);
  /** a run of packs along x at (y, z); kinds/designs picked by index so neighbours differ */
  const run = (c, x0, x1, y, z, kinds, designs, { s = 1, opt = false, lean = 0 } = {}) => {
    let x = c + x0, k = Math.floor(rnd() * 3);
    while (x < c + x1) {
      // 3 Dec (art director: too repetitive): seeded jitter in offset, yaw, lean and scale (+-12%), clustered spacing (tight, loose, a wider gap), ~12% of slots left bare
      const kind = kinds[k % kinds.length], design = designs[(k + Math.floor(k / 2)) % designs.length], vv = Math.floor(rnd() * 3), q = rnd(), q2 = rnd(), sc = s * (0.88 + rnd() * 0.24);
      const w = (KIND_W[kind] ?? itemSize(kind, { v: vv }).w) * sc;
      if (q > 0.12 && Math.floor((x - c) / 0.55) % 9 !== Math.floor(rnd() * 9) % 9) put({ kind, design, v: vv, x: x + (rnd() - 0.5) * 0.02, y, z: z + (rnd() - 0.5) * 0.06, ry: face() + (rnd() - 0.5) * 0.3, rx: lean, rz: q2 < 0.3 ? (rnd() - 0.5) * 0.34 : 0, s: sc }, opt);
      x += q2 < 0.3 ? w * 0.9 : q2 > 0.82 ? w * 1.02 + 0.04 + (q2 - 0.82) * 0.8 : w * 1.02; k++;
    }
  };
  const box = (w, h, d, x, y, z, tint, ry = 0) => boxes.push({ w, h, d, x, y, z, tint, ry });
  const cyl = (rt, rb, h, x, y, z, tint) => cyls.push({ rt, rb, h, x, y, z, tint });
  const crate = (x, z, tint, w = 0.95) => box(w, 0.35, 0.5, x, 0.175, z, tint, (rnd() - 0.5) * 0.08);
  /** two-tier rack at the opening: posts at the counter ends, boards at y 1.3 / 1.72 over the counter */
  const rack = (c, tint) => {
    for (const sx of [-1, 1]) box(0.06, 1.0, 0.06, c + sx * 1.78, 1.4, F + 0.55, tint);
    box(3.6, 0.04, 0.3, c, 1.3, F + 0.55, tint); box(3.6, 0.04, 0.3, c, 1.72, F + 0.5, tint);
  };
  /** strings hanging from the awning underside */
  const hang = (c, designs, cnt = 5, s = 0.9) => { for (let k = 0; k < cnt; k++) put({ kind: 'sachets', design: designs[k % designs.length], x: c - 1.6 + k * (3.2 / (cnt - 1)) + (rnd() - 0.5) * 0.3, y: 3.22 - rnd() * 0.08, z: F - 1.05 + (k % 2) * 0.12 + (rnd() - 0.5) * 0.1, ry: P + (rnd() - 0.5) * 0.4, s: s * (0.88 + rnd() * 0.24) }, true); };
  const woodA = 0xb08a5c, woodB = 0x9a7a50, woodC = 0xc29a68, wood = PALETTE.woodTrim;
  const heap = (c, z, y, w, d, kinds, count, s0 = 1.2) => { for (let i = 0; i < count; i++) { const kind = kinds[Math.floor(rnd() * kinds.length)]; put({ kind, design: D[kind], x: c + (rnd() - 0.5) * (w - 0.1), y: y + (i > count * 0.7 ? 0.06 : 0), z: z + (rnd() - 0.5) * (d - 0.1), ry: rnd() * 6.28, rz: kind === 'brinjal' ? 0 : (rnd() - 0.5) * 0.4, s: s0 * (0.9 + rnd() * 0.25) }, i > count * 0.6); } };
  const pz = F - 0.7; // pavement crates, just past the step, inside the awning's posts

  // 1 kirana (general provisions): packet rack, sacks and soda/biscuit crates on the pavement, snack strings
  { const c = bazaarUnitCx(0); rack(c, wood);
    run(c, -1.7, 1.7, 1.325, F + 0.55, ['chips', 'namkeen', 'tea'], [D.chipsRed, D.chipsGreen, D.chipsBlue, D.namkeen, D.tea]);
    run(c, -1.7, 1.7, 1.745, F + 0.5, ['biscuit', 'salt', 'biscuit'], [D.biscuitBlue, D.biscuitOrange, D.salt, D.biscuitBlue], { opt: true });
    crate(c - 1.4, pz, woodA); crate(c, pz, woodB); crate(c + 1.4, pz, woodC);
    for (let i = 0; i < 5; i++) for (let l = 0; l < 2; l++) put({ kind: 'biscuit', design: i % 2 ? D.biscuitBlue : D.biscuitOrange, x: c - 1.75 + i * 0.18, y: 0.35 + l * 0.2, z: pz + (rnd() - 0.5) * 0.05, ry: face(), s: 1.05 });
    for (let i = 0; i < 6; i++) put({ kind: 'bottle', design: [D.sodaOrange, D.sodaLime, D.sodaCola][i % 3], x: c - 0.35 + (i % 3) * 0.2, y: 0.35, z: pz - 0.1 + Math.floor(i / 3) * 0.2, ry: rnd() * 6, s: 1.0 }, i > 2);
    for (let i = 0; i < 4; i++) put({ kind: 'tea', design: D.tea, x: c + 1.05 + i * 0.13, y: 0.35, z: pz, ry: face(), s: 1.1 });
    for (let i = 0; i < 4; i++) put({ kind: 'salt', design: D.salt, x: c + 1.05 + i * 0.115, y: 0.35, z: pz + 0.2, ry: face(), s: 1.1 }, true);
    for (const [dx, t] of [[-1.9, 0xc9a86a], [-1.62, 0xb99456]]) { cyl(0.2, 0.24, 0.42, c + dx, 0.21, F - 1.2, t); cyl(0.08, 0.16, 0.12, c + dx, 0.48, F - 1.2, t); }
    box(3.6, 0.05, 0.32, c, 2.6, BAZAAR_ROW_CZ + BAZAAR_UNIT_D / 2 - WALL_THICKNESS - 0.18, wood);
    run(c, -1.65, 1.65, 2.625, BAZAAR_ROW_CZ + BAZAAR_UNIT_D / 2 - WALL_THICKNESS - 0.22, ['tea', 'salt', 'biscuit'], [D.tea, D.salt, D.biscuitBlue], { opt: true });
    hang(c, [D.sachet, D.chipsRed, D.namkeen, D.chipsGreen, D.sachet], 5); }

  // 2 sabzi (vegetables): three crate heaps on the pavement, greens and heaps on the counter, two heaps behind
  { const c = bazaarUnitCx(1), cz = F + 0.6;
    crate(c - 1.45, pz, woodA); crate(c, pz, woodB); crate(c + 1.45, pz, woodC);
    heap(c - 1.45, pz, 0.35, 0.95, 0.5, ['tomato'], 26); heap(c, pz, 0.35, 0.95, 0.5, ['onion', 'potato'], 26); heap(c + 1.45, pz, 0.35, 0.95, 0.5, ['brinjal', 'tomato'], 22);
    for (let i = 0; i < 5; i++) put({ kind: 'greens', design: D.greens, x: c - 1.4 + i * 0.4, y: CH + 0.08, z: cz - 0.08 + (i % 2) * 0.1, ry: face(), s: 0.95 + rnd() * 0.15 }, i > 2);
    heap(c + 1.0, cz, CH + 0.08, 0.7, 0.35, ['tomato', 'onion'], 16);
    // behind the counter: heaps on the interior crates (built in buildBazaarInteriors at left / left+0.85 / right-0.35)
    heap(c - 1.75, cz + 1.2, 0.35, 0.7, 0.5, ['potato', 'onion'], 14); heap(c - 0.9, cz + 1.2, 0.35, 0.7, 0.5, ['tomato', 'onion'], 14); heap(c + 1.4, cz + 1.2, 0.35, 0.7, 0.5, ['brinjal', 'tomato'], 14); }

  // 3 medical store (chemist): carton racks at the opening, carton stacks on a pavement crate, strip strings
  { const c = bazaarUnitCx(2); rack(c, wood);
    run(c, -1.7, 1.7, 1.325, F + 0.55, ['medbox', 'medbox', 'syrup'], [D.medWhite, D.medGreen, D.medWhite, D.syrup]);
    run(c, -1.7, 1.7, 1.745, F + 0.5, ['medbox'], [D.medGreen, D.medWhite], { opt: true });
    run(c, -1.7, 1.7, 1.77, F + 0.5, ['medbox'], [D.medWhite, D.medGreen], { opt: true });
    crate(c - 1.2, pz, woodA); crate(c + 1.2, pz, woodC);
    for (let i = 0; i < 5; i++) for (let l = 0; l < 3; l++) put({ kind: 'medbox', design: (i + l) % 2 ? D.medGreen : D.medWhite, x: c - 1.6 + i * 0.16, y: 0.35 + l * 0.075, z: pz, ry: face(), s: 1.1 }, l > 0);
    for (let i = 0; i < 5; i++) for (let l = 0; l < 3; l++) put({ kind: 'medbox', design: (i + l) % 2 ? D.medWhite : D.medGreen, x: c + 0.8 + i * 0.16, y: 0.35 + l * 0.075, z: pz, ry: face(), s: 1.1 }, l > 0);
    hang(c, [D.medGreen, D.sachet, D.medWhite, D.sachet, D.medGreen], 5); }

  // 4 tailor (darzi): hanging cloth lengths on a rail, cloth bolts on pavement, folded stacks on shelf, rack and counter
  { const c = bazaarUnitCx(3); rack(c, wood);
    box(3.6, 0.04, 0.04, c, 2.5, F + 0.45, wood);
    for (let i = 0; i < 7; i++) put({ kind: ['kurta', 'shirt', 'saree', 'kurta', 'dupatta', 'shirt', 'saree'][i % 7], v: i % 3, x: c - 1.5 + i * 0.5, y: 2.45, z: F + 0.45 + (i % 2) * 0.05, ry: P + (rnd() - 0.5) * 0.2, s: 1.0 });
    for (let s = 0; s < 6; s++) for (let l = 0; l < 4; l++) put({ kind: 'clothStack', n: 3, v: (s + l) % 3, x: c - 1.55 + s * 0.6, y: 1.325 + l * 0.037, z: F + 0.55, ry: face() - P, s: 1.2 });
    for (let s = 0; s < 6; s++) for (let l = 0; l < 3; l++) put({ kind: 'clothStack', n: 3, v: (s + l) % 3, x: c - 1.55 + s * 0.6, y: 1.745 + l * 0.037, z: F + 0.5, ry: face() - P, s: 1.2 }, true);
    crate(c - 1.2, pz, woodB); crate(c + 1.2, pz, woodA);
    [D.clothStripe, D.clothPrint, D.clothCheck, D.clothStripe].forEach((d, i) => put({ kind: 'bolt', v: i % 3, x: c - 1.45 + (i % 2) * 0.3, y: 0.35, z: pz + (i > 1 ? 0.0 : 0.0) + (Math.floor(i / 2) - 0.5) * 0.0, ry: i * 1.9, s: 0.7 }));
    [D.clothCheck, D.clothPrint, D.clothStripe].forEach((d, i) => put({ kind: 'bolt', v: i % 3, x: c + 0.95 + i * 0.28, y: 0.35, z: pz, ry: i * 1.3, s: 0.7 }, true));
    for (let l = 0; l < 4; l++) for (let k = 0; k < 3; k++) put({ kind: 'clothStack', n: 3, v: (k + l) % 3, x: c - 0.2 + k * 0.45, y: 0.98 + l * 0.036, z: F + 0.45, ry: face() - P, s: 1.0 }, l > 1);
    hang(c, [D.clothStripe, D.clothCheck, D.clothPrint], 4, 0.9); }

  // 5 barber (nai): oil and shampoo racks, towel rail, bottle crates, sachet strings
  { const c = bazaarUnitCx(4); rack(c, wood);
    run(c, -1.7, 1.7, 1.325, F + 0.55, ['toiletry', 'toiletry', 'bottle'], [D.hairOil, D.shampoo], { s: 1.0 });
    run(c, -1.7, 1.7, 1.745, F + 0.5, ['soap', 'toiletry'], [D.soapGreen, D.soapPink, D.soapBlue, D.shampoo], { opt: true });
    run(c, -1.6, 1.6, CH + 0.08, F + 0.45, ['soap', 'soap', 'jar'], [D.soapPink, D.soapBlue, D.soapGreen, D.toffeeJar], { opt: true });
    box(1.6, 0.04, 0.04, c + 1.3, 2.4, F + 0.6, wood);
    for (let i = 0; i < 6; i++) put({ kind: i % 2 ? 'shirt' : 'dupatta', v: i % 3, x: c + 0.65 + i * 0.26, y: 2.4, z: F + 0.6, ry: P + (rnd() - 0.5) * 0.15, s: 0.9 });
    crate(c - 1.3, pz, woodA, 0.9); crate(c + 1.3, pz, woodB, 0.9);
    for (let i = 0; i < 5; i++) for (let r = 0; r < 2; r++) put({ kind: 'toiletry', design: (i + r) % 2 ? D.hairOil : D.shampoo, x: c - 1.6 + i * 0.16, y: 0.35, z: pz - 0.1 + r * 0.2, ry: rnd() * 6, s: 1.1 }, r > 0);
    for (let i = 0; i < 4; i++) for (let l = 0; l < 3; l++) put({ kind: 'clothStack', n: 3, v: 1, x: c + 1.3 + (i % 2) * 0.4 - 0.2, y: 0.35 + l * 0.036, z: pz + (i > 1 ? 0.15 : -0.15), ry: face() - P, s: 1.1 }, l > 0);
    hang(c, [D.sachet, D.shampoo, D.sachet, D.soapBlue], 5); }

  // 6 mobile and cyber: phone/charger carton racks, strings of covers and chargers, carton stack crates
  { const c = bazaarUnitCx(5); rack(c, wood);
    run(c, -1.7, 1.7, 1.325, F + 0.55, ['phonebox'], [D.phoneBox, D.chargerBox, D.phoneBox]);
    run(c, -1.7, 1.7, 1.745, F + 0.5, ['phonebox'], [D.chargerBox, D.phoneBox, D.phoneBox], { opt: true });
    run(c, -1.6, 1.6, CH + 0.08, F + 0.42, ['phonebox'], [D.chargerBox, D.phoneBox], { opt: true });
    box(3.6, 0.05, 0.32, c, 2.6, BAZAAR_ROW_CZ + BAZAAR_UNIT_D / 2 - WALL_THICKNESS - 0.18, wood);
    run(c, -1.65, 1.65, 2.625, BAZAAR_ROW_CZ + BAZAAR_UNIT_D / 2 - WALL_THICKNESS - 0.22, ['phonebox'], [D.phoneBox, D.chargerBox], { opt: true });
    crate(c - 1.3, pz, woodC, 0.9); crate(c + 1.3, pz, woodA, 0.9);
    for (let i = 0; i < 5; i++) for (let l = 0; l < 3; l++) put({ kind: 'phonebox', design: (i + l) % 3 ? D.phoneBox : D.chargerBox, x: c - 1.7 + i * 0.12, y: 0.35, z: pz + (l - 1) * 0.12, ry: face(), s: 1.0 }, l > 0);
    for (let i = 0; i < 5; i++) for (let l = 0; l < 2; l++) put({ kind: 'phonebox', design: D.chargerBox, x: c + 1.0 + i * 0.12, y: 0.35 + l * 0.17, z: pz, ry: face(), s: 1.0 }, l > 0);
    hang(c, [D.chargerBox, D.phoneBox, D.chargerBox, D.sachet, D.phoneBox], 6); }

  // 7 bangle shop (manihari): fewer, chunkier bangles on the three rods (was 40 thin each = 9.6k triangles), bangle cards on racks and counter
  { const c = bazaarUnitCx(6), backZ = BAZAAR_ROW_CZ + BAZAAR_UNIT_D / 2 - WALL_THICKNESS - 0.18; rack(c, wood);
    const cols = [D.bangleRed, D.bangleBlue, D.bangleGreen];
    for (let rod = 0; rod < 3; rod++) for (let i = 0; i < 12; i++) put({ kind: 'bangleSet', v: (rod + Math.floor(i / 4)) % 3, x: c - 1.3 + rod * 1.3, y: 1.08 + i * 0.058, z: backZ - 0.2, ry: rnd() * 6, s: 1.2 }, i > 6);
    run(c, -1.7, 1.7, 1.325, F + 0.55, ['bangleBox'], [D.bangleRed, D.bangleBlue, D.bangleGreen, D.bangleRed]);
    run(c, -1.7, 1.7, 1.745, F + 0.5, ['bangleBox'], [D.bangleGreen, D.bangleRed, D.bangleBlue], { opt: true });
    run(c, -1.6, 1.6, CH + 0.08, F + 0.42, ['bangleBox', 'bangleBox', 'bangleBox'], [D.bangleBlue, D.bangleRed, D.bangleGreen, D.toffeeJar], { opt: true });
    crate(c - 1.2, pz, woodA, 0.9); crate(c + 1.2, pz, woodB, 0.9);
    for (let i = 0; i < 5; i++) for (let l = 0; l < 3; l++) put({ kind: 'bangleBox', v: (i + l) % 3, x: c - 1.6 + i * 0.16, y: 0.35 + l * 0.05, z: pz, ry: face(), s: 1.1 }, l > 0);
    for (let i = 0; i < 5; i++) for (let l = 0; l < 3; l++) put({ kind: 'bangleBox', v: (i + l + 1) % 3, x: c + 0.8 + i * 0.16, y: 0.35 + l * 0.05, z: pz, ry: face(), s: 1.1 }, l > 0);
    hang(c, [D.bangleRed, D.bangleBlue, D.bangleGreen, D.bangleRed], 4); }

  // 8 puncture and cycle repair: tyres stacked outside, oil cans and patch kits at the opening, tubes hung (the existing hung tyres stay)
  { const c = bazaarUnitCx(7); // no rack here: the existing hung tyres and tubes fill the opening (y 1.15-1.75), so the stock sits on the counter top
    run(c, -1.7, 1.7, CH + 0.08, F + 0.42, ['tin', 'pump', 'bell'], [D.toffeeJar, D.tyre, D.medWhite, D.tyre]);
    run(c, -1.7, 1.7, CH + 0.08, F + 0.62, ['bell', 'tin', 'pump'], [D.tyre, D.medGreen, D.tyre], { opt: true });
    put({ kind: 'tyreFlat', x: c - 1.7, y: 0.0, z: pz, s: 0.95 }); put({ kind: 'tyreFlat', x: c - 1.7, y: 0.14, z: pz, s: 0.95 }, true);
    put({ kind: 'tyre', design: D.tyre, x: c + 1.6, y: 0.31, z: pz, ry: 0.4, rx: 0.1, s: 0.85 }, true);
    for (let i = 0; i < 4; i++) put({ kind: 'tin', v: 0, x: c - 0.7 + i * 0.2, y: 0.0, z: pz, ry: i * 2, s: 1.4 }, i > 1);
    crate(c + 0.5, pz, woodB, 0.8);
    for (let i = 0; i < 4; i++) put({ kind: 'bell', v: 0, x: c + 0.2 + i * 0.16, y: 0.35, z: pz, ry: face(), s: 1.1 }, true);
    for (let i = 0; i < 3; i++) put({ kind: 'pump', v: 0, x: c - 0.5 + i * 0.16, y: CH + 0.08, z: F + 0.45, ry: face(), s: 1.1 }, true); }

  _front = { items, boxes, cyls };
  return _front;
}

/** Thin each unit's `opt` items (from the tail) until its stock is at most `cap` triangles (boxes 12 each, cylinders 52). */
function capUnitStock(items, boxes, cyls, cap) {
  const tri = new Array(8).fill(0);
  for (const it of items) tri[unitOfX(it.x)] += kindTri(it);
  for (const b of boxes) tri[unitOfX(b.x)] += 12;
  for (const y of cyls) tri[unitOfX(y.x)] += 52;
  const drop = new Set();
  for (let i = items.length - 1; i >= 0; i--) {
    const it = items[i], u = unitOfX(it.x);
    if (tri[u] > cap && it.opt) { tri[u] -= kindTri(it); drop.add(it); }
  }
  return { items: items.filter((it) => !drop.has(it)), tri };
}

/** Kirana (unit 1) stock: real-shaped printed packets on the two shelf boards and the counter, one merged mesh (src/shopGoods.js atlas). */
export function bazaarGoodsItems() {
  const cx = bazaarUnitCx(0);
  const backZ = BAZAAR_ROW_CZ + BAZAAR_UNIT_D / 2 - WALL_THICKNESS - 0.18;
  const D = GOODS;
  const items = [];
  let n = 0;
  const rnd = () => { n++; return ((Math.sin(n * 53.3) + 1) * 0.5 * 9973) % 1; };
  const half = (BAZAAR_UNIT_W - 0.7) / 2 - 0.1;
  // shelf boards are at y 1.2 / 2.05 (+0.025 board half-thickness), depth 0.32 centred on backZ; shop faces -z, so packs turn by PI
  for (const [y, row] of [[1.225, 0], [2.075, 1]]) {
    let x = -half;
    while (x < half) {
      const roll = rnd();
      const z = backZ - 0.04 + (rnd() - 0.5) * 0.08;
      const ry = Math.PI + (rnd() - 0.5) * 0.35;
      if (row === 0) {
        if (roll < 0.4) { items.push({ kind: 'biscuit', design: rnd() < 0.5 ? D.biscuitBlue : D.biscuitOrange, x: cx + x, y, z, ry, rx: -0.1 }); x += 0.145; }
        else if (roll < 0.7) { items.push({ kind: 'tea', design: D.tea, x: cx + x, y, z, ry }); x += 0.125; }
        else { items.push({ kind: 'jar', design: D.toffeeJar, x: cx + x, y, z, ry: rnd() * 6, s: 0.95 }); x += 0.19; }
      } else {
        items.push({ kind: rnd() < 0.65 ? 'chips' : 'namkeen', design: rnd() < 0.65 ? [D.chipsRed, D.chipsGreen, D.chipsBlue][Math.floor(rnd() * 3)] : D.namkeen, x: cx + x, y, z, ry, s: 0.9 + rnd() * 0.15 });
        x += 0.145;
      }
    }
  }
  // counter top (y 0.9): toffee jars and a row of soap
  const counterZ = BAZAAR_FRONT_Z + 0.6;
  for (const dx of [-1.3, -0.9, 1.3]) items.push({ kind: 'jar', design: D.toffeeJar, x: cx + dx, y: BAZAAR_COUNTER_H + 0.08, z: counterZ, ry: dx * 5, s: 1.05 });
  for (let k = 0; k < 4; k++) items.push({ kind: 'soap', design: [D.soapGreen, D.soapPink, D.soapBlue][k % 3], x: cx + 0.2 + k * 0.11, y: BAZAAR_COUNTER_H + 0.08, z: counterZ, ry: (k - 1.5) * 0.1 });
  // Kirana: two strips of foil snack sachets on each front jamb (were flat-coloured boxes in the Blender row).
  for (const sgn of [-1, 1]) for (let k = 0; k < 2; k++) items.push({ kind: 'sachets', design: [D.sachet, D.chipsRed, D.namkeen, D.chipsGreen][(k + (sgn > 0 ? 1 : 0)) % 4], x: cx + sgn * (1.85 - k * 0.2), y: 2.05 - k * 0.12, z: BAZAAR_FRONT_Z + 0.3 + k * 0.02, ry: Math.PI + (rnd() - 0.5) * 0.2, s: 1.6 });
  // Medical (unit 3): tablet cartons and amber syrup bottles on the three shelf boards (y 1.225 / 2.075 / 2.625), a few on the counter.
  const medCx = bazaarUnitCx(2);
  for (const y of [1.225, 2.075, 2.625]) {
    for (let x = -half; x < half; ) {
      const roll = rnd();
      const z = backZ - 0.03 + (rnd() - 0.5) * 0.06;
      const ry = Math.PI + (rnd() - 0.5) * 0.3;
      if (roll < 0.8) { items.push({ kind: 'medbox', design: rnd() < 0.5 ? D.medWhite : D.medGreen, x: medCx + x, y, z, ry }); if (rnd() < 0.6) items.push({ kind: 'medbox', design: rnd() < 0.5 ? D.medWhite : D.medGreen, x: medCx + x, y: y + 0.07, z, ry: ry + 0.1 }); x += 0.15; }
      else { items.push({ kind: 'syrup', design: D.syrup, x: medCx + x, y, z, ry: rnd() * 6, s: 0.9 + rnd() * 0.2 }); x += 0.1; }
    }
  }
  for (let k = 0; k < 3; k++) items.push({ kind: 'syrup', design: D.syrup, x: medCx - 0.6 + k * 0.14, y: BAZAAR_COUNTER_H + 0.08, z: counterZ, ry: k * 2 });
  // Tailor (unit 4): bolts of printed and woven cloth standing along the upper shelf board.
  const tailCx = bazaarUnitCx(3);
  [D.clothStripe, D.clothCheck, D.clothPrint, D.clothStripe, D.clothCheck].forEach((d, i) => items.push({ kind: 'bolt', v: i % 3, x: tailCx - 1.4 + i * 0.7, y: 2.1, z: backZ, ry: i * 1.7, s: 0.95 + (i % 3) * 0.05 }));
  [D.clothPrint, D.clothCheck, D.clothStripe].forEach((d, i) => items.push({ kind: 'bolt', v: i % 3, x: tailCx - 1.0 + i * 0.9, y: 1.25, z: backZ, ry: i * 2.3, s: 0.8 }));
  // Tailor: folded cloth stacks on the counter beside the machine.
  [[0.85, 0], [1.2, 1]].forEach(([dx, k]) => { for (let l = 0; l < 4; l++) items.push({ kind: 'clothStack', n: 3, v: (k + l) % 3, x: tailCx + dx + (rnd() - 0.5) * 0.02, y: BAZAAR_COUNTER_H + 0.08 + l * 0.036, z: counterZ + 0.05, ry: (rnd() - 0.5) * 0.18, s: 0.85 }); });
  // Barber (unit 5): oil and shampoo bottles on the mirror shelf (top y 1.0, z backZ-0.15) and striped towels on the rail.
  const barCx = bazaarUnitCx(4);
  for (let j = 0; j < 6; j++) items.push({ kind: 'toiletry', design: j % 2 ? D.shampoo : D.hairOil, x: barCx - 0.8 + j * 0.3, y: 1.006, z: backZ - 0.15, ry: rnd() * 6, s: 1.1 + (j % 3) * 0.08 });
  for (let j = 0; j < 4; j++) items.push({ kind: 'dupatta', v: 1, x: barCx + 1.4 + j * 0.15, y: 1.7, z: backZ - 0.12, ry: Math.PI + (rnd() - 0.5) * 0.1, s: 0.9 + rnd() * 0.15 });
  // Puncture (unit 8): the tyre soaking in the tub and tyres and tubes hung from the front beam.
  const punCx = bazaarUnitCx(7);
  items.push({ kind: 'tyre', design: D.tyre, x: punCx - 1.1, y: 0.31, z: counterZ + 1.0 - 0.3, rx: Math.PI / 2, ry: 0.3, s: 0.85 });
  for (let j = 0; j < 5; j++) items.push({ kind: j % 2 ? 'tubeRing' : 'tyre', x: punCx - 1.8 + j * 0.9, y: j % 2 ? 1.53 : 1.45, z: BAZAAR_FRONT_Z + 0.55, ry: (rnd() - 0.5) * 0.3, s: 0.9 + rnd() * 0.12 });
  // Mobile (unit 6): phone and charger cartons on the shelves.
  const mobCx = bazaarUnitCx(5);
  for (const y of [1.225, 2.075]) for (let i = 0; i < 9; i++) items.push({ kind: (i + (y > 2 ? 1 : 0)) % 3 === 0 ? 'cableBundle' : 'phoneStand', x: mobCx - 1.6 + i * 0.4, y, z: backZ - 0.03 + (rnd() - 0.5) * 0.05, ry: Math.PI + (rnd() - 0.5) * 0.25, s: 0.95 + rnd() * 0.1 });
  // sabzi and bangle stock now live in bazaarFrontLayout() (produceAndBangleItems was 4.7k + 9.6k triangles, over the 4k cap)
  const front = bazaarFrontLayout();
  const capped = capUnitStock([...items, ...front.items], front.boxes, front.cyls, STOCK_TRI_CAP);
  _stockTri = capped.tri;
  return capped.items;
}

export function buildBazaarKiranaGoods() {
  return buildGoodsMesh(bazaarGoodsItems(), new THREE.Matrix4(), 'bazaar_kirana_stock');
}

export function buildBazaarInteriors() {
  const group = new THREE.Group();
  group.name = 'bazaar_interiors';
  const backInnerZ = BAZAAR_ROW_CZ + BAZAAR_UNIT_D / 2 - WALL_THICKNESS - 0.18;
  const counterZ = BAZAAR_FRONT_Z + 0.6;
  const wood = PALETTE.woodTrim;

  // Local to this call (not module-level) so a second call — hot reload, or any
  // future caller — never accumulates stale geometry from a previous run.
  const boxGeos = [];
  const cylGeos = [];

  function pushBox(w, h, d, x, y, z, tint, rotY = 0) {
    const mesh = texturedThickBox(w, h, d, 'wood', { tint: lift19(tint), tileSize: Math.max(w, d, 0.4), roughness: 1 }); // 2 Dec: lifted 1.9x, the wood set is dark
    const m = new THREE.Matrix4().makeRotationY(rotY).setPosition(x, y, z);
    boxGeos.push(mesh.geometry.clone().applyMatrix4(m));
  }

  function pushCyl(radiusTop, radiusBottom, h, x, y, z, tint) {
    const geo = new THREE.CylinderGeometry(radiusTop, radiusBottom, h, 10);
    ensureUv2(geo); // raw CylinderGeometry has no uv2 — needed to merge with texturedThickBox's own 'terracotta' geometry
    bakeFlatTintColors(geo, lift19(tint), 1);
    geo.applyMatrix4(new THREE.Matrix4().setPosition(x, y, z));
    cylGeos.push(geo);
  }

  /** Shelving common to most units: 2 boards against the back wall. */
  function addShelving(cx, tint) {
    const w = BAZAAR_UNIT_W - 0.7;
    pushBox(w, 0.05, 0.32, cx, 1.2, backInnerZ, tint);
    pushBox(w, 0.05, 0.32, cx, 2.05, backInnerZ, tint);
  }

  BAZAAR_UNITS.forEach((unit, idx) => {
    const cx = bazaarUnitCx(idx);
    const left = cx - BAZAAR_UNIT_W / 2 + 0.5;
    const right = cx + BAZAAR_UNIT_W / 2 - 0.5;

    if (unit.trade === 'kirana') {
      addShelving(cx, wood);
      // Sacks on the floor, tins on the shelf.
      // Jute sacks: bulging body plus a narrow tied neck, so they read as grain sacks, not drums.
      pushCyl(0.26, 0.3, 0.5, left, 0.25, counterZ + 1.3, 0xc9a86a);
      pushCyl(0.1, 0.2, 0.14, left, 0.57, counterZ + 1.3, 0xb99456);
      pushCyl(0.24, 0.28, 0.46, left + 0.5, 0.23, counterZ + 1.3, 0xb99456);
      pushCyl(0.09, 0.18, 0.14, left + 0.5, 0.53, counterZ + 1.3, 0xa88646);
      for (let i = 0; i < 5; i++) pushCyl(0.09, 0.09, 0.22, cx - 1.2 + i * 0.45, 2.16, backInnerZ + 0.1, 0x8a9aa0 + i * 0x040000);
    } else if (unit.trade === 'sabzi') {
      // Crates instead of shelving — a produce shop's goods sit low, in the open.
      // Bare slatted-wood crates (varied wear), not coloured boxes; the produce itself sits on the counter.
      pushBox(0.7, 0.35, 0.5, left, 0.175, counterZ + 1.2, 0xb08a5c, 0.05);
      pushBox(0.7, 0.35, 0.5, left + 0.85, 0.175, counterZ + 1.2, 0x9a7a50, -0.08);
      pushBox(0.7, 0.35, 0.5, right - 0.35, 0.175, counterZ + 1.2, 0xc29a68, 0.03);
      pushBox(0.66, 0.3, 0.46, left + 0.4, 0.5, counterZ + 1.2, 0xa88458, 0.1);
      // The hanging pan balance is part of the Blender row model (tools/blender/build_bazaar_row.py sabzi()).
    } else if (unit.trade === 'medical') {
      addShelving(cx, wood);
      pushBox(BAZAAR_UNIT_W - 0.7, 0.05, 0.32, cx, 2.6, backInnerZ, wood);
    } else if (unit.trade === 'tailor') {
      addShelving(cx, wood);
      // Sewing machine, dress form and kurta are in the Blender row model (build_bazaar_row.py tailor()).
    } else if (unit.trade === 'barber') {
      // Mirror, shelf and the swivel chair are in the Blender row model (build_bazaar_row.py barber()).
    } else if (unit.trade === 'mobile') {
      addShelving(cx, wood);
      // The desktop computer, card rack and cable rack are in the Blender row model (build_bazaar_row.py mobile()).
    } else if (unit.trade === 'bangle') {
      // Rods with glass bangles, the board and the try-on mirror are in the Blender row model (build_bazaar_row.py bangle()).
    } else if (unit.trade === 'puncture') {
      // Tub, hand pump, flipped cycle and spanner board are in the Blender row model (build_bazaar_row.py puncture()).
    }
  });

  // 2 Dec: front-threshold crates, rack posts/boards, sacks, and a light backing panel behind each unit's shelving (lifts the stock off the dark back wall)
  const front = bazaarFrontLayout();
  for (const b of front.boxes) pushBox(b.w, b.h, b.d, b.x, b.y, b.z, b.tint, b.ry);
  for (const y of front.cyls) pushCyl(y.rt, y.rb, y.h, y.x, y.y, y.z, y.tint);
  BAZAAR_UNITS.forEach((unit, idx) => { if (['kirana', 'medical', 'tailor', 'mobile'].includes(unit.trade)) pushBox(BAZAAR_UNIT_W - 0.75, 1.9, 0.02, bazaarUnitCx(idx), 1.85, backInnerZ + 0.15, 0xddd0b5); });
  if (boxGeos.length) {
    const boxMat = texturedThickBox(1, 1, 1, 'wood', { tint: wood, tileSize: 1, roughness: 1 }).material;
    const boxMesh = new THREE.Mesh(mergeGeometries(boxGeos), boxMat);
    boxMesh.name = 'bazaar_interior_boxes';
    boxMesh.castShadow = true;
    boxMesh.receiveShadow = true;
    group.add(boxMesh);
  }
  if (cylGeos.length) {
    const cylMat = getTiledMaterial('terracotta', { repeatX: 1, repeatY: 1, roughness: 1, vertexColors: true });
    const cylMesh = new THREE.Mesh(mergeGeometries(cylGeos), cylMat);
    cylMesh.name = 'bazaar_interior_cylinders';
    cylMesh.castShadow = true;
    cylMesh.receiveShadow = true;
    group.add(cylMesh);
  }
  return group;
}

// --- Item 4: the chowk — the second tea stall from
// Places V1/tea_stall_chowk/ (no LAYOUT.md there either, only
// MAIN_tea_stall_chowk_orthos.png/_views.png — dimensions/name/counter-height read
// off the orthos' own printed callouts, same as item 9 of an earlier queue read
// tea_stall/general_store off their orthos). "यादव चाय नाश्ता / Yadav Chai Nashta",
// 6m wide x 3.5m deep, roof edge 2.8m, counter 0.9m, solid back wall only (open on
// the other 3 sides, post-supported), teal counter/posts, cream/ochre walls — the
// same materials/palette law as the rest of the village. ---

export const CHOWK_TURN_DEG = 5; // map turn of the paved square, about CHOWK_CENTER
export const CHOWK_TEA = { w: 6, d: 3.5, roofEdgeH: 2.8, counterH: 0.9, backWallH: 2.8 };
export const CHOWK_CENTER = pt('chowk'); // the open plaza itself — chabutra/seating live here
export const CHOWK_TEA_POS = { x: 37.9 + MAP_SHIFT.x, z: 3.7 + MAP_SHIFT.z }; // map: 'Tea stall at the square', east edge of the paved square
export const CHOWK_TEA_ROT = -95 * Math.PI / 180; // map turn 95 deg: faces west into the square
// The chowk dressing (benches, chairs; baked into chowk_plaza.glb at the plaza) keeps its old offset from the plaza centre, so code and glb agree.
// SPATIAL_SENSE.md s1: the chauraha stays clear for 12 m round the zero milestone, so the chabutra/bench/chair dressing (and its
// glb slot, neems, hens, plants) stands on the north-east corner plot, 17 m east and 7 m north of the old centre.
export const CHOWK_PLAZA = { x: CHOWK_CENTER.x + 17, z: CHOWK_CENTER.z - 7 };
export const CHOWK_FURN_ORIGIN = { x: CHOWK_PLAZA.x - 1, z: CHOWK_PLAZA.z - 3 };

function chowkWorldMatrix() {
  return new THREE.Matrix4().makeRotationY(CHOWK_TEA_ROT).setPosition(CHOWK_TEA_POS.x, 0, CHOWK_TEA_POS.z);
}

/** Walls + roof + counter + posts, merged into 2 draw calls (plaster wall; teal
 * metal-family counter+posts+roof share one, same per-vertex-tint merge trick as
 * everywhere else in this file). */
export function buildTeaStallChowk() {
  const group = new THREE.Group();
  group.name = 'tea_stall_chowk';
  const world = chowkWorldMatrix();
  const { w, d, roofEdgeH, counterH, backWallH } = CHOWK_TEA;

  // Solid back wall only (local +Z) — every other side stays open, post-supported.
  const backWallMesh = texturedWallBox(w, backWallH, WALL_THICKNESS, 'plaster', {
    tint: PALETTE.cream,
    tileSize: 1.5,
    tintStrength: WALL_TINT_STRENGTH,
    seed: CHOWK_TEA_POS.x * 3.1,
  });
  const wallLocal = new THREE.Matrix4().makeTranslation(0, backWallH / 2, d / 2 - WALL_THICKNESS / 2);
  const wallGeo = backWallMesh.geometry.clone().applyMatrix4(wallLocal).applyMatrix4(world);
  const wallWorldMatrix = new THREE.Matrix4().multiplyMatrices(world, wallLocal);
  const band = texturedWallBox(w + 0.02, 0.5, WALL_THICKNESS + 0.02, 'plaster', {
    tint: darken(PALETTE.cream),
    tileSize: 1.2,
    tintStrength: WALL_TINT_STRENGTH + 0.15,
    seed: CHOWK_TEA_POS.x * 5.3,
  });
  const bandLocal = new THREE.Matrix4().makeTranslation(0, 0.25, d / 2 - WALL_THICKNESS / 2);
  const bandGeo = band.geometry.clone().applyMatrix4(bandLocal).applyMatrix4(world);
  const wallMesh = new THREE.Mesh(mergeGeometries([wallGeo, bandGeo]), backWallMesh.material);
  wallMesh.name = 'chowk_tea_wall';
  wallMesh.castShadow = true;
  wallMesh.receiveShadow = true;
  wallMesh.userData.colliderBoxes = [colliderBoxFromTransform(w, WALL_THICKNESS, wallWorldMatrix)];
  group.add(wallMesh);

  // Teal counter + posts + sloped roof, one merged 'metal' draw call. Raw
  // BoxGeometry throughout, each given a baked uv2 + vertex colour below (headroom
  // pass, docs/parked.md) so it shares the village's one cached vertex-coloured
  // 'metal' Material instead of its own direct-tint one — mergeGeometries requires
  // every input to share the same attribute set, which baking uv2 on every piece
  // here guarantees regardless of which helper built it (an earlier direct-tint-only
  // version of this hit that mismatch — found via the actual render throwing, not by
  // inspection).
  const teal = PALETTE.teal;
  const tealGeos = [];
  const counter = new THREE.BoxGeometry(w - 0.6, counterH, 0.5);
  const counterLocal = new THREE.Matrix4().makeTranslation(0, counterH / 2, -d / 2 + 0.3);
  const counterWorldMatrix = new THREE.Matrix4().multiplyMatrices(world, counterLocal);
  tealGeos.push(counter.applyMatrix4(counterLocal).applyMatrix4(world));

  for (const [px, pz, ph] of [
    [-w / 2 + 0.1, -d / 2 + 0.1, roofEdgeH],
    [w / 2 - 0.1, -d / 2 + 0.1, roofEdgeH],
    [-w / 2 + 0.1, d / 2 - 0.1, backWallH + 0.5],
    [w / 2 - 0.1, d / 2 - 0.1, backWallH + 0.5],
  ]) {
    const post = new THREE.BoxGeometry(0.1, ph, 0.1);
    const postLocal = new THREE.Matrix4().makeTranslation(px, ph / 2, pz);
    tealGeos.push(post.applyMatrix4(postLocal).applyMatrix4(world));
  }

  // Single-pitch sloped roof: low at the open front, high at the back wall.
  const roofBackY = backWallH + 0.5;
  const roofMidY = (roofEdgeH + roofBackY) / 2;
  const roofTilt = Math.atan2(roofBackY - roofEdgeH, d);
  const roofSlab = new THREE.BoxGeometry(w + 0.4, 0.06, d + 0.3);
  roofSlab.rotateX(roofTilt);
  const roofLocal = new THREE.Matrix4().makeTranslation(0, roofMidY, 0);
  tealGeos.push(roofSlab.applyMatrix4(roofLocal).applyMatrix4(world));

  for (const g of tealGeos) {
    ensureUv2(g);
    bakeFlatTintColors(g, teal, 1);
  }
  const tealMaterial = getTiledMaterial('metal', { repeatX: 1, repeatY: 1, roughness: 1, vertexColors: true });
  const tealMesh = new THREE.Mesh(mergeGeometries(tealGeos), tealMaterial);
  tealMesh.name = 'chowk_tea_counter_roof';
  tealMesh.castShadow = true;
  tealMesh.receiveShadow = true;
  // Only the counter (blocks walk/drive-through past the open front) — posts and
  // the sloped roof above head height are deliberately not solid.
  tealMesh.userData.colliderBoxes = [colliderBoxFromTransform(w - 0.6, 0.5, counterWorldMatrix)];
  group.add(tealMesh);

  return group;
}


/** The plaza itself: a chabutra (circular brick platform — no tree on it, see
 * docs/parked.md for why this session has no licensed tree model to plant), a
 * couple of benches, a few plastic chairs, with clear open ground left around all
 * of it "for future content" per the brief. One merged draw call (wood family,
 * per-vertex tint — chabutra deck, benches, and chairs all share it). */
export function buildChowkPlaza() {
  const group = new THREE.Group();
  group.name = 'chowk_plaza';
  const geos = [];
  let material = null;

  // Chabutra — a round brick kerb + a slightly raised deck, per the orthos' "Tree
  // Platform 0.5m" callout (built as a plain seating platform here, no tree).
  const chabX = CHOWK_PLAZA.x - 3;
  const chabZ = CHOWK_PLAZA.z + 2;
  const kerbSegs = 12;
  const kerbR = 1.15;
  for (let i = 0; i < kerbSegs; i++) {
    const a0 = (i / kerbSegs) * Math.PI * 2;
    // docs/FINISH_LINE.md Step C — real (CC0, intact/"modern"-tagged, never
    // damaged) brick texture instead of tinted terracotta, matching what this
    // function's own doc comment already called this ("a chabutra (circular
    // brick platform)") — this is also the material the WHOLE merged mesh
    // (kerb+deck+benches+chairs) ends up drawn with (`material = material ||
    // ...` below takes whichever texturedThickBox call runs first), so this
    // one swap is the real fix, at no extra draw-call cost.
    const segMesh = texturedThickBox(0.55, 0.5, 0.25, 'brick', { tint: 0xffffff, tileSize: 0.6, tintStrength: 0, roughness: 0.95 });
    material = material || segMesh.material;
    const m = new THREE.Matrix4().makeRotationY(a0).setPosition(chabX + Math.sin(a0) * kerbR, 0.25, chabZ + Math.cos(a0) * kerbR);
    geos.push(segMesh.geometry.clone().applyMatrix4(m));
  }
  const deckMesh = texturedThickBox(2.0, 0.06, 2.0, 'concrete', { tint: 0xd7d2c4, tileSize: 1, roughness: 1 });
  const deckLocal = new THREE.Matrix4().makeTranslation(chabX, 0.53, chabZ);
  geos.push(deckMesh.geometry.clone().applyMatrix4(deckLocal));

  // Furniture is built from real parts (seat, back, legs, stretchers) with per-piece
  // rotation and tint, not single boxes. Pieces are local to (x, z) and turned by rotY.
  function addPart(w, h, d, lx, ly, lz, tint, ox, oz, rotY) {
    const part = texturedThickBox(w, h, d, 'wood', { tint, tileSize: 1, roughness: 1 });
    material = material || part.material;
    const c = Math.cos(rotY), sn = Math.sin(rotY);
    const m = new THREE.Matrix4().makeRotationY(rotY).setPosition(ox + lx * c + lz * sn, ly, oz - lx * sn + lz * c);
    geos.push(part.geometry.clone().applyMatrix4(m));
  }

  // Benches (2): two seat planks on four legs with a stretcher, near the stall's open front.
  [[-1.5, 0.04, 0x6a2a2a], [1.5, -0.05, 0x5c2626]].forEach(([dz, rot, tint]) => {
    const ox = CHOWK_FURN_ORIGIN.x - 2.6, oz = CHOWK_FURN_ORIGIN.z + dz;
    addPart(1.4, 0.05, 0.19, 0, 0.43, -0.1, tint, ox, oz, rot);
    addPart(1.4, 0.05, 0.19, 0, 0.43, 0.1, darken(tint), ox, oz, rot);
    for (const lx of [-0.62, 0.62]) for (const lz of [-0.14, 0.14]) addPart(0.06, 0.41, 0.06, lx, 0.205, lz, 0x3d2a1e, ox, oz, rot);
    addPart(1.3, 0.04, 0.04, 0, 0.16, 0, 0x3d2a1e, ox, oz, rot);
  });

  // Same as addPart but pitched about the part's own X axis (raked backs, splayed legs).
  function addTilted(w, h, d, lx, ly, lz, tint, ox, oz, rotY, pitch, roll = 0) {
    const part = texturedThickBox(w, h, d, 'wood', { tint, tileSize: 1, roughness: 1 });
    material = material || part.material;
    const m = new THREE.Matrix4().makeRotationY(rotY)
      .multiply(new THREE.Matrix4().makeTranslation(lx, ly, lz))
      .multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(pitch, 0, roll)));
    m.premultiply(new THREE.Matrix4().makeTranslation(ox, 0, oz));
    geos.push(part.geometry.clone().applyMatrix4(m));
  }

  // Moulded plastic chairs: dished seat, back raked ~12 degrees with a slat gap, legs splayed
  // outward like a real stacking chair. Each is turned, scaled in height and tinted a little
  // differently so no two read as copies.
  const chairTints = [0xb23a3a, 0x3a9955, 0xa83434, 0x2f8a4d];
  chairTints.forEach((tint, i) => {
    const ox = CHOWK_FURN_ORIGIN.x - 4.5 + (i % 2) * 0.75 + (i === 2 ? 0.08 : 0);
    const oz = CHOWK_FURN_ORIGIN.z - 0.6 + Math.floor(i / 2) * 0.75;
    const rot = [0.25, -0.18, 0.4, -0.35][i];
    const rake = [0.2, 0.26, 0.17, 0.23][i];
    addTilted(0.42, 0.045, 0.4, 0, 0.43, 0, tint, ox, oz, rot, -0.04);
    addTilted(0.42, 0.14, 0.035, 0, 0.7, -0.2, tint, ox, oz, rot, rake);
    addTilted(0.42, 0.14, 0.035, 0, 0.54, -0.19, tint, ox, oz, rot, rake * 0.8);
    for (const lx of [-0.18, 0.18]) addTilted(0.035, 0.46, 0.035, lx, 0.6, -0.2, tint, ox, oz, rot, rake);
    for (const lx of [-0.18, 0.18]) {
      addTilted(0.035, 0.42, 0.035, lx * 1.12, 0.205, 0.18, 0xb8b3a5, ox, oz, rot, -0.07, lx > 0 ? -0.06 : 0.06);
      addTilted(0.035, 0.42, 0.035, lx * 1.12, 0.205, -0.17, 0xb8b3a5, ox, oz, rot, 0.07, lx > 0 ? -0.06 : 0.06);
    }
  });

  const mesh = new THREE.Mesh(mergeGeometries(geos), material);
  // Chabutra kerb — a real (if approximate) collider derived from the same
  // kerbR/chabX/chabZ driving the 12 real kerb-segment meshes above, not a
  // separately hand-typed box (playtest structural fix). Chairs/benches are
  // deliberately not solid (small, low-stakes to walk through — matching how
  // this game never bothered colliding the halwai's own plastic chairs).
  mesh.userData.colliderBoxes = [{ minX: chabX - kerbR, maxX: chabX + kerbR, minZ: chabZ - kerbR, maxZ: chabZ + kerbR }];

  mesh.name = 'chowk_plaza_furniture';
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);
  return group;
}

// --- Item 5: connect the lane from the hero zone to the bazaar. Same treatment as
// every other lane in the village (src/paths.js buildStripSegment — a bumpy, jittered
// strip, never a flat straight ribbon) — a 2-segment bend from the house down to the
// chowk (a single straight shot would cross the "no straight lines" rule) plus one
// long segment running the length of the bazaar's own frontage, so the tractor/cart
// can drive from one end of the row to the other, not just up to the chowk and no
// further. All 3 segments merge into ONE draw call, same as the field track loop. ---

// Bugfix (found via a scripted drive test, not inspection): the lane's own start
// point must be a real, open, vehicle-width point, not just any point the existing
// lane network's geometry happens to touch. HOUSE_CENTER itself sits inside the
// house's z=[32,40] footprint, essentially at the doorway threshold — the 1.3m door
// gap is wide enough for the player on foot but not for a ~2m-wide tractor, so a
// vehicle spawned/driven there gets stuck fighting wall collision every frame (speed
// climbs normally, position barely moves — the tell-tale sign, not a rendering bug).
// `{x: HOUSE_CENTER.x, z: HOUSE_CENTER.z + 7}` is the same courtyard point
// src/field.js's own LANE_JOIN already uses to spur the existing lane to the track —
// proven open, real vehicles already use it.
// Exported (item 3b, real playtest report — vegetation needs real lane geometry
// to cluster along, not invented coordinates) — values unchanged, just visible
// to src/main.js now.
export const BAZAAR_LANE_START = { x: -48 + OLD_SHIFT.x, z: 46 }; // the old bazaar lane keeps its own layout (rides east with the old village)
export const BAZAAR_LANE_BEND = { x: -58 + OLD_SHIFT.x, z: 22 };
export const BAZAAR_LANE_ARRIVE = { x: -58 + OLD_SHIFT.x, z: 8 }; // just north-east of the chowk plaza
export const BAZAAR_LANE_ROW_WIDTH = 6;
export const BAZAAR_ROW_FRONTAGE_START = { x: BAZAAR_WEST_X + 2, z: BAZAAR_FRONT_Z - 4.5 }; // just past unit 1's west end

export function buildBazaarLane() {
  // 3 Nov (her playtest notes 1 and 3): this old-layout lane predated the 1 Nov map; its frontage leg ran ~600 m west
  // into open grass and the rest overlapped the map's roads as straight rectangles. Every road surface is now the one
  // network in src/roadNetwork.js (src/mapRoads.js), whose own lanes serve the bazaar row. Empty named group, callers unchanged.
  const none = new THREE.Group();
  none.name = 'bazaar_lane';
  if (none) return none;
  const rowFrontageStart = BAZAAR_ROW_FRONTAGE_START;
  const segments = [
    // 2026-10-21 (house rebuild): the straight START->BEND diagonal sliced diagonally through the
    // house compound's courtyard; drawn instead as two legs that stay outside the compound walls —
    // west along the lane (z=47.5, just south of the gate wall) then north along x=-58 (the same
    // route tools/world-validator.js's BAZAAR_CHAIN already walks). Constants above are unchanged.
    buildStripSegment({ x: BAZAAR_LANE_START.x, z: BAZAAR_LANE_START.z + 1.5 }, { x: -58 + OLD_SHIFT.x, z: BAZAAR_LANE_START.z + 1.5 }, BAZAAR_LANE_ROW_WIDTH, { seed: 41, ruts: true }),
    buildStripSegment({ x: -58 + OLD_SHIFT.x, z: BAZAAR_LANE_START.z + 1.5 }, BAZAAR_LANE_BEND, BAZAAR_LANE_ROW_WIDTH, { seed: 44, ruts: true }),
    buildStripSegment(BAZAAR_LANE_BEND, BAZAAR_LANE_ARRIVE, BAZAAR_LANE_ROW_WIDTH, { seed: 42, ruts: true }),
    buildStripSegment(BAZAAR_LANE_ARRIVE, rowFrontageStart, BAZAAR_LANE_ROW_WIDTH, { seed: 43, ruts: true }),
    // Cement kerbs on the three approach legs only; the frontage leg stays open to the shop steps.
    ...buildKerbSegments({ x: BAZAAR_LANE_START.x, z: BAZAAR_LANE_START.z + 1.5 }, { x: -58 + OLD_SHIFT.x, z: BAZAAR_LANE_START.z + 1.5 }, BAZAAR_LANE_ROW_WIDTH, 0.1, 0.9, { seed: 41 }),
    ...buildKerbSegments({ x: -58 + OLD_SHIFT.x, z: BAZAAR_LANE_START.z + 1.5 }, BAZAAR_LANE_BEND, BAZAAR_LANE_ROW_WIDTH, 0.1, 0.9, { seed: 44 }),
    ...buildKerbSegments(BAZAAR_LANE_BEND, BAZAAR_LANE_ARRIVE, BAZAAR_LANE_ROW_WIDTH, 0.1, 0.9, { seed: 42 }),
    ...buildDrainSegments({ x: BAZAAR_LANE_START.x, z: BAZAAR_LANE_START.z + 1.5 }, { x: -58 + OLD_SHIFT.x, z: BAZAAR_LANE_START.z + 1.5 }, BAZAAR_LANE_ROW_WIDTH, 0.1, 0.9, { seed: 45, side: -1 }),
    ...buildDrainSegments({ x: -58 + OLD_SHIFT.x, z: BAZAAR_LANE_START.z + 1.5 }, BAZAAR_LANE_BEND, BAZAAR_LANE_ROW_WIDTH, 0.1, 0.9, { seed: 46, side: 1 }),
    ...buildDrainSegments(BAZAAR_LANE_BEND, BAZAAR_LANE_ARRIVE, BAZAAR_LANE_ROW_WIDTH, 0.1, 0.9, { seed: 47, side: -1 }),
  ];
  return mergeMeshList(segments, 'bazaar_lane');
}
