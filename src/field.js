import { cropTuftParts, attachCropWind } from './cropCards.js';
export { cropTuftParts };
import { pt } from './anchors.js';
import * as THREE from 'three';
import { getTiledMaterial, ensureUv2, applyGroundNoiseDetail } from './materials.js';
import { buildStripSegment } from './paths.js';
import { getActiveAtmosphere } from './atmosphere.js';
import { mergeMeshList } from './mergeUtils.js';
import { buildGardenPlants, GARDEN_KIND, inKeepOut } from './vegetation.js';
import { BAAGH_CENTER, BAAGH_CLEARING_RADIUS } from './baagh.js';
import { getPlantFocus } from './realPlants.js';
import { khetSpot, addNatureKhet } from './natureModels.js';

// South-east of the hero zone lane, per item 3. Track is a closed ~400m loop with one
// spur connecting it back to the lane near the house (see docs/parked.md for why a
// single spur, not two).
export const FIELD_CENTER = pt('field');
export const FIELD_SIZE = { x: 110, z: 80 };

// Map move (1 Nov): the track loop rides with the field (same offsets from the field centre as when it was built at (20,-20)).
const TRACK_NW = { x: FIELD_CENTER.x - 60, z: FIELD_CENTER.z + 45 };
const TRACK_NE = { x: FIELD_CENTER.x + 60, z: FIELD_CENTER.z + 45 };
const TRACK_SE = { x: FIELD_CENTER.x + 60, z: FIELD_CENTER.z - 45 };
const TRACK_SW = { x: FIELD_CENTER.x - 60, z: FIELD_CENTER.z - 45 };

// Item 6 (dust motes) reuses the same loop corners, so it drifts along the actual
// track instead of a re-guessed one.
export const TRACK_CORNERS = [TRACK_NW, TRACK_NE, TRACK_SE, TRACK_SW];

// 25 Nov (her order, nothing stands on a road): the map's 26_Wheat field track (docs/layout/approved-map-2026-11-25.json, width 4) runs
// north-south through the middle of this khet, so the khet is split into two halves with the track between them. Ground and every
// crop stop TRACK_CLEAR from the track centre line (half width 2 + drawn wander 0.63 + 0.3 m margin, see TRACK_CLEAR below).
const FIELD_TRACK_PTS = [[608.3, -170.6], [608.4, -173.6], [608.6, -176.6], [608.8, -179.6], [609, -182.7], [609.2, -185.7], [609.4, -188.7], [609.5, -191.7], [609.6, -194.8], [609.6, -197.8], [609.6, -200.8], [609.5, -203.8], [609.5, -206.8], [609.5, -209.9], [609.5, -212.9], [609.4, -215.9], [609.3, -218.9], [609.2, -222], [609.1, -225], [609, -228], [613.08, -301.5]];
export const TRACK_CLEAR = 2.97; // 25 Nov: was 2.15; drawn edge = half 2 + wander 0.45*1.4 = 2.63, + 0.3 m margin = 2.93, +0.04 for the lean
/** x of the wheat field track's centre line at world z (the points run north to south, z falling). */
export function wheatTrackX(z) {
  const P = FIELD_TRACK_PTS;
  if (z >= P[0][1]) return P[0][0];
  for (let i = 0; i + 1 < P.length; i++) if (z <= P[i][1] && z >= P[i + 1][1]) return P[i][0] + (P[i + 1][0] - P[i][0]) * (P[i][1] - z) / (P[i][1] - P[i + 1][1]);
  return P[P.length - 1][0];
}
/** true when a thing of radius r at (x, z) would stand closer to the track than TRACK_CLEAR. */
const onWheatTrack = (x, z, r = 0) => Math.abs(x - wheatTrackX(z)) < TRACK_CLEAR + r;

const TRACK_WIDTH = 5;
const FIELD_GOLD = 0xc9a24f; // golden wheat/sabzi soil, distinct from the main dirt ground and lane

// Sparse verge planting just outside the track loop (tulsi, marigold).
// One garden-plant draw call; no colliders, kept off the NW spur and the baagh clearing.
function buildTrackVerge() {
  const plants = [];
  let seed = 11;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const corners = [TRACK_NW, TRACK_NE, TRACK_SE, TRACK_SW, TRACK_NW];
  for (let i = 0; i < 4; i++) {
    const a = corners[i], b = corners[i + 1];
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    const dx = (b.x - a.x) / len, dz = (b.z - a.z) / len;
    const nx = -dz, nz = dx; // outward side: away from the field centre
    const mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2;
    const out = Math.sign(nx * (mx - (TRACK_NW.x + TRACK_NE.x) / 2) + nz * (mz - (TRACK_NW.z + TRACK_SE.z) / 2)) || 1;
    for (let t = 4; t < len - 4; t += 3 + rnd() * 4) {
      const off = (TRACK_WIDTH / 2 + 1.6 + rnd() * 0.8) * out;
      const x = a.x + dx * t + nx * off, z = a.z + dz * t + nz * off;
      if (Math.hypot(x - BAAGH_CENTER.x, z - BAAGH_CENTER.z) < BAAGH_CLEARING_RADIUS + 3) continue;
      if (onWheatTrack(x, z, 0.5)) continue; // 25 Nov: nothing grows on the wheat field track
      const r = rnd();
      const kind = r < 0.5 ? GARDEN_KIND.TULSI : GARDEN_KIND.MARIGOLD;
      plants.push({ x, z, y: 0, kind, scale: 0.9 + rnd() * 0.3 });
    }
  }
  // Banana clumps and bougainvillea at the loop's corners, where field bunds meet: the farm edge
  // reads as tended, not bare. Same garden-plant call, nothing added to the draw count.
  for (const c of corners.slice(0, 4)) {
    const sx = Math.sign(c.x - FIELD_CENTER.x), sz = Math.sign(c.z - FIELD_CENTER.z);
    for (let k = 0; k < 3; k++) {
      const x = c.x + sx * (TRACK_WIDTH / 2 + 2.5 + rnd() * 2.5), z = c.z + sz * (TRACK_WIDTH / 2 + 1.5 + rnd() * 3);
      if (Math.hypot(x - BAAGH_CENTER.x, z - BAAGH_CENTER.z) < BAAGH_CLEARING_RADIUS + 3) continue;
      plants.push({ x, z, y: 0, kind: k === 2 ? GARDEN_KIND.BOUGAINVILLEA : GARDEN_KIND.BANANA, scale: 1 + rnd() * 0.3 });
    }
  }
  const greens = buildGardenPlants(plants);
  if (greens) greens.name = 'field_track_verge';
  return greens;
}

function buildTrack() {
  // 3 Nov (her playtest notes 1 and 3): the loop's surface is now part of the one road network (src/roadNetwork.js,
  // src/mapRoads.js lays the same four corners), so it merges with the map's field tracks where they cross. Empty named group.
  const none = new THREE.Group();
  none.name = 'field_track';
  if (none) return none;
  // Task 2 (draw-call budget) — all 5 segments share the same tint, and
  // buildStripSegment now bakes its own repeat/tint into the geometry (see
  // paths.js), so they merge into one mesh instead of 5.
  const corners = [TRACK_NW, TRACK_NE, TRACK_SE, TRACK_SW, TRACK_NW];
  const segments = [];
  for (let i = 0; i < corners.length - 1; i++) {
    segments.push(buildStripSegment(corners[i], corners[i + 1], TRACK_WIDTH, { seed: 3.0 + i, tint: 0xa88a5e, ruts: true }));
  }
  // The old spur from the house courtyard is dropped: the house stands far from the field on the 1 Nov map and the map's roads join the loop.
  return mergeMeshList(segments, 'field_track');
}

// West third (stubble) gets a paler straw-coloured ground; the rest keeps the golden soil.
const STUBBLE_FRAC = 0.33;
const STRAW_GROUND = 0xe3cf94;

function buildFieldGround(x0, x1, tint, name, cut) {
  // cut: 'east-edge' = this piece ends at the wheat field track's west edge, 'west-edge' = it starts at the track's east edge.
  // 25 Nov: the rows are warped so the cut follows the track's lean (no triangle ever lies across the road).
  const left = FIELD_CENTER.x - FIELD_SIZE.x / 2;
  const trackMid = wheatTrackX(FIELD_CENTER.z);
  const xa = cut === 'west-edge' ? trackMid + TRACK_CLEAR : left + FIELD_SIZE.x * x0;
  const xb = cut === 'east-edge' ? trackMid - TRACK_CLEAR : left + FIELD_SIZE.x * x1;
  const width = xb - xa;
  const segX = Math.max(1, Math.round(width / 2.2)), segZ = Math.round(FIELD_SIZE.z / 2.2);
  const geometry = ensureUv2(new THREE.PlaneGeometry(width, FIELD_SIZE.z, segX, segZ));
  if (cut) {
    const gpos = geometry.attributes.position;
    for (let i = 0; i < gpos.count; i++) {
      const f = (gpos.getX(i) + width / 2) / width, tx = wheatTrackX(FIELD_CENTER.z - gpos.getY(i));
      gpos.setX(i, (cut === 'east-edge' ? xa + f * (tx - TRACK_CLEAR - xa) : (tx + TRACK_CLEAR) + f * (xb - (tx + TRACK_CLEAR))) - (xa + xb) / 2);
    }
  }
  // Per-vertex canopy tint: the ground under each plot carries the crop colour (flowering mustard yellow, green wheat...) so the field reads as a
  // continuous crop carpet from a distance. Values above 1 are intentional (the dark scanned soil needs overdriving). No extra draw call.
  const gp = geometry.attributes.position, cArr = new Float32Array(gp.count * 3), bund = new Uint8Array(gp.count);
  const cx0 = (xa + xb) / 2;
  for (let i = 0; i < gp.count; i++) {
    const wx = cx0 + gp.getX(i), wz = FIELD_CENTER.z - gp.getY(i);
    const fx = (wx - (FIELD_CENTER.x - FIELD_SIZE.x / 2)) / FIELD_SIZE.x;
    let t = [1, 1, 1];
    const outer = fx < STUBBLE_FRAC || fx > 0.67;
    if (outer) { // the outer thirds are divided by bunds too, and each plot has its own soil tone (stubble ages, sabzi beds)
      const [a0, a1] = plotCell(wx, wz), [b0, b1] = plotCell(wx + 1.2, wz + 1.2), [c0, c1] = plotCell(wx - 1.2, wz - 1.2);
      if (a0 !== b0 || a1 !== b1 || a0 !== c0 || a1 !== c1) { gp.setZ(i, 0.14 + 0.05 * Math.sin(wx * 1.7 + wz * 2.3)); bund[i] = 1; }
      const v = outerVariant(wx, wz);
      t = fx < STUBBLE_FRAC ? [[1, 1, 1], [1.12, 1.06, 0.9], [0.72, 0.62, 0.5], [0.82, 0.76, 0.66]][v] : [[0.85, 1.35, 0.6], [0.7, 1.1, 0.5], [0.8, 0.66, 0.52], [0.95, 1.5, 0.65]][v];
    } else {
      // Bund: where the plot cell changes within ~1.2 m, raise a low earthen ridge in drier, paler soil (khets are divided by bunds, not
      // painted blocks). Rides on the ground vertices, so no extra draw call.
      const [a0, a1] = plotCell(wx, wz), [b0, b1] = plotCell(wx + 1.2, wz + 1.2), [c0, c1] = plotCell(wx - 1.2, wz - 1.2);
      if (a0 !== b0 || a1 !== b1 || a0 !== c0 || a1 !== c1) { gp.setZ(i, 0.14 + 0.05 * Math.sin(wx * 1.7 + wz * 2.3)); bund[i] = 1; }
      const k = plotKind(wx, wz);
      t = k === 'sarson' ? [1.8, 2.95, 0.2] : k === 'wheat_young' ? [0.6, 1.9, 0.5] : k === 'wheat_gold' ? [1.4, 1.75, 0.7] : k === 'ploughed' ? [0.8, 0.62, 0.5] : [0.8, 1.3, 0.6];
    }
    const n = 0.9 + 0.2 * (0.5 + 0.5 * Math.sin(wx * 0.9 + wz * 1.3) * Math.cos(wz * 0.7 - wx * 0.5));
    if (bund[i]) t = [1.25, 1.0, 0.7];
    cArr[i * 3] = t[0] * n; cArr[i * 3 + 1] = t[1] * n; cArr[i * 3 + 2] = t[2] * n;
  }
  geometry.computeVertexNormals();
  geometry.setAttribute('color', new THREE.BufferAttribute(cArr, 3));
  const material = getTiledMaterial('red_dirt_mud_01', {
    repeatX: width / 5,
    repeatY: FIELD_SIZE.z / 5,
    tint,
    roughness: 1,
    vertexColors: true,
  });
  applyGroundNoiseDetail(material, {
    patchContrast: getActiveAtmosphere().groundContrastMultiplier,
    furrows: { spacing: 1.5, originZ: FIELD_CENTER.z - FIELD_SIZE.z / 2 + 2, depth: 0.32 },
  }); // Fix 4/4 (playtest pass) — see materials.js
  if (tint === STRAW_GROUND) material.color.multiplyScalar(1.9); // dark scanned soil needs overdriving to read as dry straw
  const mesh = new THREE.Mesh(geometry, material);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(cx0, 0.02, FIELD_CENTER.z);
  mesh.receiveShadow = true;
  mesh.name = name;
  return mesh;
}

/** Patchwork of plots in the middle third (real khets are never one crop): sarson in yellow flower, young green wheat, ripe golden wheat, bare
 * ploughed earth and a small vegetable patch. Deterministic per ~22 x 20 m plot, with the plot edge wobbled so borders are not ruler-straight. */
const PLOT_KINDS = ['sarson', 'wheat_young', 'wheat_gold', 'sarson', 'ploughed', 'cane', 'sarson', 'wheat_gold', 'veg', 'sarson', 'sarson', 'wheat_young'];

/** Shared procedural leaf atlas for the crop meshes (replaces flat vertex colour): left half = blade (dark edge, pale midrib, fine
 * longitudinal veins, base-to-tip fade), right half = cane stalk (fine fibres + dark nodes every ~0.18 v), plus a speckle strip
 * for mustard flower heads in the top rows. Greyscale-ish so the vertex/instance colour still sets the hue. */
let _bladeTex = null;
function bladeAtlas() {
  if (_bladeTex) return _bladeTex;
  const W = 256, H = 256;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const g = cv.getContext('2d');
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  g.fillStyle = '#d8d8d8'; g.fillRect(0, 0, W, H);
  for (let x = 0; x < W / 2; x++) { // blade half, u = x / 128, v from bottom (y = H - v*H)
    const u = x / (W / 2), mid = 1 - Math.abs(u - 0.5) * 2; // 1 at the midrib, 0 at the edges
    for (let y = 0; y < H; y++) {
      const v = 1 - y / H;
      let b = 0.62 + 0.3 * Math.pow(mid, 0.6) + 0.16 * Math.exp(-Math.pow((u - 0.5) / 0.035, 2));
      b *= 0.78 + 0.22 * v;
      b *= 0.9 + 0.1 * Math.sin(u * 150 + Math.sin(v * 9 + u * 30) * 1.4);
      b *= 0.94 + 0.12 * rnd();
      const k = Math.max(0, Math.min(255, Math.round(b * 255)));
      g.fillStyle = `rgb(${k},${k},${k})`; g.fillRect(x, y, 1, 1);
    }
  }
  for (let x = W / 2; x < W; x++) { // stalk half
    const u = (x - W / 2) / (W / 2);
    for (let y = 0; y < H; y++) {
      const v = 1 - y / H, ring = Math.abs(((v * 5.5) % 1) - 0.02);
      let b = 0.78 + 0.12 * Math.sin(u * 90) + 0.06 * (rnd() - 0.5);
      if (ring < 0.045) b *= 0.5; else if (ring < 0.09) b *= 0.8 + (ring - 0.045) * 4;
      b *= 0.86 + 0.14 * Math.sin(u * Math.PI);
      const k = Math.max(0, Math.min(255, Math.round(b * 255)));
      g.fillStyle = `rgb(${k},${k},${k})`; g.fillRect(x, y, 1, 1);
    }
  }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  t.anisotropy = 4;
  _bladeTex = t;
  return t;
}

function plotCell(rx, rz) {
  const wob = Math.sin(rz * 0.21) * 2.2 + Math.sin(rx * 0.17) * 1.6;
  return [Math.floor((rx + wob + 40) / 22), Math.floor((rz + wob * 0.6 + 70) / 20)];
}

/** True on an earthen bund (a plot boundary within ~1.2 m): same test the ground mesh uses to raise the ridge. */
function onBund(rx, rz) {
  const [a0, a1] = plotCell(rx, rz), [b0, b1] = plotCell(rx + 1.2, rz + 1.2), [c0, c1] = plotCell(rx - 1.2, rz - 1.2);
  return a0 !== b0 || a1 !== b1 || a0 !== c0 || a1 !== c1;
}

/** 0..3 per plot cell in the stubble and sabzi thirds: stubble = normal / tall pale / ploughed bare / burnt-dark; sabzi = leafy / low / bare bed / lush. */
function outerVariant(rx, rz) {
  const [ix, iz] = plotCell(rx, rz);
  return (((ix * 3 + iz * 5 + ix * iz) % 4) + 4) % 4;
}

function plotKind(rx, rz) {
  const [ix, iz] = plotCell(rx, rz);
  return PLOT_KINDS[(((ix * 5 + iz * 7) % PLOT_KINDS.length) + PLOT_KINDS.length) % PLOT_KINDS.length];
}

/** Density LOD (triangle budget): past 70 m from the player only every other instance is drawn, past 120 m one in four. The full set is kept
 * in master arrays; the drawn subset is repacked whenever the player has moved 6 m. Frustum culling stays on (subset lies inside the full bounds). */
function addDensityLOD(mesh, total) {
  const masterM = mesh.instanceMatrix.array.slice(0, total * 16);
  const masterC = mesh.instanceColor.array.slice(0, total * 3);
  const px = new Float32Array(total * 2);
  for (let i = 0; i < total; i++) { px[i * 2] = masterM[i * 16 + 12]; px[i * 2 + 1] = masterM[i * 16 + 14]; }
  let lastX = 1e9, lastZ = 1e9;
  mesh.onBeforeRender = () => {
    const [fx, fz] = getPlantFocus();
    if (Math.hypot(fx - lastX, fz - lastZ) < 6) return;
    lastX = fx; lastZ = fz;
    const mA = mesh.instanceMatrix.array, cA = mesh.instanceColor.array;
    let n = 0;
    for (let i = 0; i < total; i++) {
      const d2 = (px[i * 2] - fx) ** 2 + (px[i * 2 + 1] - fz) ** 2;
      if (d2 > 4900 && (i % (d2 > 14400 ? 4 : 2)) !== 0) continue;
      mA.set(masterM.subarray(i * 16, i * 16 + 16), n * 16);
      cA.set(masterC.subarray(i * 3, i * 3 + 3), n * 3);
      n++;
    }
    mesh.count = n;
    mesh.instanceMatrix.needsUpdate = true;
    mesh.instanceColor.needsUpdate = true;
  };
}

/** Crop rows as one InstancedMesh of real-looking tufts (ship mode, 2026-10-21: the old 0.18 x 0.55 m boxes on a 3 m grid read as
 * dark fence posts). Each tuft is six thin blades leaning outward, dark at the base and golden-green at the tip; planted in
 * furrows (1 m along the row, 1.5 m between rows) with every third row a greener vegetable (sabzi) row. ~5k instances, 6
 * triangles each, no shadow casting. */
function buildCropRows() {
  const along = 1.15;
  const between = 1.5;
  const halfX = FIELD_SIZE.x / 2 - 2;
  const halfZ = FIELD_SIZE.z / 2 - 2;
  const cols = Math.floor((halfX * 2) / along);
  const rows = Math.floor((halfZ * 2) / between);

  const { geometry, material } = cropTuftParts();
  const mesh = attachCropWind(new THREE.InstancedMesh(geometry, material, cols * rows));
  mesh.castShadow = false;
  mesh.receiveShadow = true;
  mesh.name = 'crop_rows';
  mesh.userData.groundLevel = true; // every instance sits at ground level — see tools/screenshot.js

  const dummy = new THREE.Object3D();
  const c = new THREE.Color();
  let index = 0;
  const caneSpots = [];
  const sarsonSpots = [];
  const vegSpots = { brinjal: [], okra: [] };
  const natSpots = {};
  for (let r = 0; r < rows; r++) {
    const rz = FIELD_CENTER.z - halfZ + r * between;
    for (let k = 0; k < cols; k++) {
      const rx = FIELD_CENTER.x - halfX + k * along + (r % 2) * 0.35;
      // West third: harvested wheat stubble (MAP.md). East third: sabzi beds in bands of rows with a bare path between.
      const fx = (rx - (FIELD_CENTER.x - halfX)) / (halfX * 2);
      const stubble = fx < 0.33;
      const sabziZone = fx > 0.67;
      if (sabziZone && r % 4 === 3) continue; // walking path between sabzi beds
      if (onWheatTrack(rx, rz, 0.65)) continue; // 25 Nov: the wheat field track splits the khet; no crop within 0.65 m (tuft reach) of its clear edge
      if (onBund(rx, rz)) continue; // earthen bund between plots: bare ridge, no crop growing out of it
      const ov = stubble || sabziZone ? outerVariant(rx, rz) : 0;
      if (ov === 2) continue; // a ploughed, bare plot among the stubble / an unsown sabzi bed (ground tint carries it)
      const kind = stubble || sabziZone ? null : plotKind(rx, rz);
      if (kind === 'ploughed') continue; // bare furrowed earth (ground shader draws the furrows)
      if (kind === 'cane') { if (k % 3 !== 2 && !onWheatTrack(rx, rz, 1.6) && !(Math.hypot(rx - BAAGH_CENTER.x, rz - BAAGH_CENTER.z) < BAAGH_CLEARING_RADIUS) && !inKeepOut(rx, rz)) caneSpots.push([rx + Math.sin(rx * 9.1 + rz) * 0.25, rz + Math.cos(rz * 7.3 + rx) * 0.25]); continue; } // sugarcane block: tall clumps, drawn by buildCaneClumps
      const sabzi = sabziZone || kind === 'veg';
      // Sabzi beds carry real brinjal (aubergine) and okra bushes among the leafy tufts: every other bed band is one crop, one tuft in three.
      if (sabziZone && ov !== 1 && k % 3 === 1 && !(Math.hypot(rx - BAAGH_CENTER.x, rz - BAAGH_CENTER.z) < BAAGH_CLEARING_RADIUS) && !inKeepOut(rx, rz)) vegSpots[Math.floor(r / 4) % 2 ? 'okra' : 'brinjal'].push([rx, rz]);
      if (kind === 'sarson' && !(Math.hypot(rx - BAAGH_CENTER.x, rz - BAAGH_CENTER.z) < BAAGH_CLEARING_RADIUS) && !inKeepOut(rx, rz)) sarsonSpots.push([rx, rz]);
      // A real clearing around the mango baagh (src/baagh.js) — otherwise tufts would clip through trunks/canopies.
      if (Math.hypot(rx - BAAGH_CENTER.x, rz - BAAGH_CENTER.z) < BAAGH_CLEARING_RADIUS) continue;
      if (inKeepOut(rx, rz)) continue; // no crop standing in the tubewell naali / any water footprint
      khetSpot(natSpots, kind, sabzi, stubble, ov, r, k, rx, rz); // stage 2: real crop models in the khet (src/natureModels.js)
      const j = Math.sin(rx * 12.9 + rz * 7.1);
      dummy.position.set(rx + j * 0.12, 0, rz + Math.cos(rx * 5.3 + rz * 3.7) * 0.1);
      dummy.rotation.y = j * 3;
      const sc = 0.85 + 0.35 * (0.5 + 0.5 * Math.sin(rx * 3.1 - rz * 2.3));
      const lush = kind === 'sarson' ? 1.25 : 1;
      dummy.scale.set(sc * lush, sc * (stubble ? (ov === 1 ? 0.4 : ov === 3 ? 0.12 : 0.22) : sabzi ? (ov === 1 ? 0.45 : ov === 3 ? 0.95 : 0.7) : kind === 'wheat_young' ? 0.55 : kind === 'sarson' ? 1.15 : 1), sc * lush);
      dummy.updateMatrix();
      mesh.setMatrixAt(index, dummy.matrix);
      if (stubble) c.setRGB(ov === 3 ? 0.55 : 1.2, ov === 3 ? 0.5 : 1.05, ov === 3 ? 0.4 : 0.62);
      else if (sabzi) c.setRGB(0.5 + 0.15 * (r % 4), 1.25, 0.55);
      else if (kind === 'sarson') c.setRGB(1.1 + 0.08 * j, 1.05 + 0.06 * j, 0.35);          // flowering mustard: saturated yellow tops
      else if (kind === 'wheat_young') c.setRGB(0.55 + 0.08 * j, 1.12, 0.55);               // green knee-high wheat
      else c.setRGB(1.0 + 0.1 * j, 0.9 + 0.08 * j, 0.78);                                    // ripe wheat, pale gold ears
      mesh.setColorAt(index, c);
      index++;
    }
  }
  mesh.count = index;
  mesh.instanceMatrix.needsUpdate = true;
  mesh.instanceColor.needsUpdate = true;
  addDensityLOD(mesh, index);
  mesh.userData.caneSpots = caneSpots;
  mesh.userData.sarsonSpots = sarsonSpots;
  mesh.userData.vegSpots = vegSpots;
  mesh.userData.natureSpots = natSpots;
  return mesh;
}

/** Sugarcane blocks inside the khet: ~2.6 m clumps (6 pale-green jointed stalks, arching leaf blades), one InstancedMesh for every cane plot. */
export function buildCaneClumps(spots) {
  const pos = [], col = [], uv = [];
  const stalk = new THREE.Color(0x8a9a44), leaf = new THREE.Color(0x4f7a2a), leafTip = new THREE.Color(0x8aa23a);
  const tri = (a, b, c2, ca, cb, cc, stalkUv) => { pos.push(...a, ...b, ...c2); col.push(ca.r, ca.g, ca.b, cb.r, cb.g, cb.b, cc.r, cc.g, cc.b); uv.push(...(stalkUv ? [0.52, 0, 0.98, 0, 0.75, 1] : [0.02, 0, 0.48, 0, 0.25, 1])); };
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2, r = 0.12 + 0.05 * (i % 2), h = 2.3 + 0.12 * ((i * 5) % 4);
    const x = Math.cos(a) * r, z = Math.sin(a) * r, px = -Math.sin(a) * 0.022, pz = Math.cos(a) * 0.022;
    tri([x - px, 0, z - pz], [x + px, 0, z + pz], [x + px * 0.6, h, z + pz * 0.6], stalk.clone().multiplyScalar(0.7), stalk.clone().multiplyScalar(0.7), stalk, true);
    tri([x - px, 0, z - pz], [x + px * 0.6, h, z + pz * 0.6], [x - px * 0.6, h, z - pz * 0.6], stalk.clone().multiplyScalar(0.7), stalk, stalk, true);
  }
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2 + 0.2 * (i % 3), y0 = 1.0 + 0.1 * ((i * 7) % 12), len = 0.9 + 0.08 * ((i * 3) % 6);
    const ca = Math.cos(a), sa = Math.sin(a), px = -sa * 0.05, pz = ca * 0.05;
    const mx = ca * len * 0.55, mz = sa * len * 0.55, tx = ca * len, tz = sa * len;
    tri([ca * 0.1 - px, y0, sa * 0.1 - pz], [ca * 0.1 + px, y0, sa * 0.1 + pz], [mx + px, y0 + len * 0.28, mz + pz], leaf, leaf, leaf);
    tri([ca * 0.1 - px, y0, sa * 0.1 - pz], [mx + px, y0 + len * 0.28, mz + pz], [mx - px, y0 + len * 0.28, mz - pz], leaf, leaf, leaf);
    tri([mx - px, y0 + len * 0.28, mz - pz], [mx + px, y0 + len * 0.28, mz + pz], [tx, y0 + len * 0.1, tz], leaf, leaf, leafTip);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({ name: 'cane', vertexColors: true, map: bladeAtlas(), roughness: 0.85, side: THREE.DoubleSide });
  const mesh = new THREE.InstancedMesh(g, mat, spots.length);
  mesh.name = 'field_cane';
  mesh.castShadow = false;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  mesh.userData.groundLevel = true;
  const d = new THREE.Object3D(), c = new THREE.Color();
  spots.forEach(([x, z], i) => {
    const j = Math.sin(x * 12.9 + z * 7.1), k = 0.85 + 0.3 * (0.5 + 0.5 * Math.sin(x * 3.1 - z * 2.3));
    d.position.set(x, 0, z); d.rotation.y = j * 3; d.scale.set(k, 0.85 + 0.3 * (0.5 + 0.5 * Math.cos(x * 1.7 + z)), k); d.updateMatrix();
    mesh.setMatrixAt(i, d.matrix);
    const v = 0.85 + 0.2 * (0.5 + 0.5 * j);
    mesh.setColorAt(i, c.setRGB(v, v, v * 0.92));
  });
  mesh.instanceMatrix.needsUpdate = true;
  mesh.instanceColor.needsUpdate = true;
  return mesh;
}

/** Mustard in flower, rebuilt as real 3D geometry 22 Nov (no CC0 mustard/sarson model exists anywhere
 * checked - Poly Haven's full model list has zero crop/flower hits beyond flower_gazania etc already in
 * use, and every web hit for a free mustard plant was a paid CGTrader/TurboSquid listing; logged in
 * docs/NEEDS_YOU.md). The old version was a flat alpha-cut card, the exact 2D-cutout look she rejected
 * for the carrom-side plant and for brinjal/okra (which are off for the same reason, see buildField).
 * This version has NO alpha cards at all: each floret is a small 3D cross of four tilted petal triangles
 * (same idea as the lotus flower geometry in farmSites.js), climbing a real 3-sided stem built the same
 * way buildCaneClumps already builds sugarcane - so the stalk and florets both have real volume and
 * self-shadow, and the plot still reads as a yellow carpet from a distance because there are many of
 * them, not because any one card is painted to look like many. */
function buildSarsonBloom(spots) {
  const pos = [], col = [], norm = [];
  const stem = new THREE.Color(0x4a6420), bud = new THREE.Color(0x8a9a24);
  const push = (pts, cols) => {
    const a2 = pts[0], b2 = pts[1], c2 = pts[2];
    const u = [b2[0] - a2[0], b2[1] - a2[1], b2[2] - a2[2]];
    const v = [c2[0] - a2[0], c2[1] - a2[1], c2[2] - a2[2]];
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    pts.forEach((p) => pos.push(...p));
    cols.forEach((q) => col.push(q.r, q.g, q.b));
    for (let i = 0; i < 3; i++) norm.push(...n);
  };
  // 5 branching stem spikes rising from one root, each carrying its own florets - real 3-sided
  // tapering stalks, same construction as buildCaneClumps' sugarcane stalks just thinner/shorter.
  for (let s2 = 0; s2 < 5; s2++) {
    const a = s2 * 1.26, lean = 0.12 * Math.cos(s2 * 2.1), h = 0.55 + 0.14 * ((s2 * 3) % 3);
    const bx = Math.cos(a) * 0.1, bz = Math.sin(a) * 0.1;
    const tx = bx + lean, tz = bz + lean * 0.6;
    for (let side = 0; side < 3; side++) {
      const ang = side * 2.094, px = Math.cos(ang) * 0.018, pz = Math.sin(ang) * 0.018;
      push([[bx - px, 0, bz - pz], [bx + px, 0, bz + pz], [tx, h, tz]], [stem.clone().multiplyScalar(0.65), stem.clone().multiplyScalar(0.65), stem]);
    }
    // 7-9 florets climbing the top two-thirds of this spike, shrinking toward the tip into buds
    const nFlorets = 7 + (s2 % 3);
    for (let i = 0; i < nFlorets; i++) {
      const t = 0.3 + 0.68 * (i / (nFlorets - 1));
      const fx = bx + (tx - bx) * t, fy = h * t, fz = bz + (tz - bz) * t;
      const isBud = t > 0.88;
      const r = isBud ? 0.02 : 0.045 * (1 - 0.3 * t);
      const hue = 46 + ((i * 37) % 10);
      const petal = isBud ? bud : new THREE.Color().setHSL(hue / 360, 0.9, 0.56 + 0.06 * ((i * 13) % 3) / 3);
      const petalDark = petal.clone().multiplyScalar(0.8);
      for (let p = 0; p < 4; p++) { // 4 small petals splayed around the floret's own vertical axis, each its own 3D plane (not a billboard)
        const pa = p * (Math.PI / 2) + t * 3.1;
        const dx = Math.cos(pa) * r, dz = Math.sin(pa) * r;
        push(
          [[fx, fy - r * 0.3, fz], [fx + dx, fy + r * 0.5, fz + dz], [fx - dx * 0.4, fy + r * 0.9, fz - dz * 0.4]],
          [petalDark, petal, petal]
        );
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
  const mat = new THREE.MeshStandardMaterial({ name: 'sarson', vertexColors: true, roughness: 0.75, side: THREE.DoubleSide });
  const mesh = new THREE.InstancedMesh(g, mat, spots.length);
  mesh.name = 'field_sarson';
  mesh.castShadow = false;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  mesh.userData.groundLevel = true;
  const d = new THREE.Object3D(), c = new THREE.Color();
  spots.forEach(([x, z], i) => {
    const j = Math.sin(x * 12.9 + z * 7.1), k = 1.0 + 0.3 * (0.5 + 0.5 * Math.sin(x * 3.1 - z * 2.3));
    d.position.set(x + j * 0.2, 0, z + Math.cos(x * 5.3 + z * 3.7) * 0.2); d.rotation.y = j * 3; d.scale.set(k, 0.9 + 0.25 * (0.5 + 0.5 * Math.cos(x * 1.7 + z)), k); d.updateMatrix();
    mesh.setMatrixAt(i, d.matrix);
    const v = 0.92 + 0.14 * (0.5 + 0.5 * j);
    mesh.setColorAt(i, c.setRGB(v, v, v * 0.9));
  });
  mesh.instanceMatrix.needsUpdate = true;
  mesh.instanceColor.needsUpdate = true;
  addDensityLOD(mesh, spots.length);
  return mesh;
}

/** Procedural vegetable-plant card (alpha-cut): brinjal = broad lobed leaves with glossy purple fruit and a calyx; okra = lobed palmate leaves
 * with upright green ridged pods. One texture per vegetable, cached. */
const vegTex = {};
function vegBushTexture(kind) {
  if (vegTex[kind]) return vegTex[kind];
  const W = 128, H = 128;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const g = cv.getContext('2d');
  let seed = kind === 'okra' ? 5 : 9; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  g.clearRect(0, 0, W, H);
  g.strokeStyle = kind === 'okra' ? '#4f6a24' : '#4a3a3a'; g.lineWidth = 3;
  g.beginPath(); g.moveTo(64, H); g.lineTo(64 + (rnd() - 0.5) * 6, 20); g.stroke();
  const leaf = (x, y, s, a, lobed) => {
    g.save(); g.translate(x, y); g.rotate(a);
    const gr = g.createLinearGradient(0, 0, 0, -s);
    gr.addColorStop(0, '#2f4a1a'); gr.addColorStop(1, kind === 'okra' ? '#6f9a34' : '#5b8a3a');
    g.fillStyle = gr; g.beginPath();
    if (lobed) { for (let i = 0; i < 5; i++) { const t = (i / 4 - 0.5) * 2.2; g.moveTo(0, 0); g.quadraticCurveTo(Math.sin(t) * s * 0.9, -Math.cos(t) * s * 0.4, Math.sin(t) * s * 0.55, -Math.cos(t) * s * 0.95); g.quadraticCurveTo(Math.sin(t) * s * 0.1, -Math.cos(t) * s * 0.5, 0, 0); } }
    else { g.moveTo(0, 0); g.bezierCurveTo(s * 0.55, -s * 0.15, s * 0.5, -s * 0.8, 0, -s); g.bezierCurveTo(-s * 0.5, -s * 0.8, -s * 0.55, -s * 0.15, 0, 0); }
    g.fill(); g.strokeStyle = 'rgba(200,220,150,0.55)'; g.lineWidth = 1; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -s * 0.9); g.stroke();
    g.restore();
  };
  for (let i = 0; i < 9; i++) leaf(64 + (rnd() - 0.5) * 36, 118 - i * 9 - rnd() * 6, 28 + rnd() * 14, (rnd() - 0.5) * 2.2, kind === 'okra');
  for (let i = 0; i < 5; i++) {
    const x = 64 + (rnd() - 0.5) * 56, y = 62 + rnd() * 34;
    if (kind === 'okra') { // upright tapered pod with ridges
      g.fillStyle = '#6aa02e'; g.beginPath(); g.moveTo(x - 4.5, y); g.lineTo(x + 4.5, y); g.lineTo(x + 0.8, y - 32); g.closePath(); g.fill();
      g.strokeStyle = '#3f6a1c'; g.lineWidth = 0.8; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 0.6, y - 30); g.stroke();
    } else { // hanging glossy aubergine with green calyx
      const gr = g.createRadialGradient(x - 3, y + 8, 1, x, y + 12, 16); gr.addColorStop(0, '#8a5aa8'); gr.addColorStop(0.5, '#4a1f66'); gr.addColorStop(1, '#22102e');
      g.fillStyle = gr; g.beginPath(); g.ellipse(x, y + 12, 9, 17, 0.05, 0, 6.3); g.fill();
      g.fillStyle = '#4f7a2a'; g.beginPath(); g.ellipse(x, y - 4, 9, 4, 0, 0, 6.3); g.fill();
    }
  }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return (vegTex[kind] = t);
}

/** Brinjal / okra bushes: two crossed alpha cards per plant, one InstancedMesh per vegetable. */
function buildVegBushes(kind, spots) {
  const hw = kind === 'okra' ? 0.45 : 0.5, hh = kind === 'okra' ? 0.7 : 0.55;
  const pos = [], uv = [];
  for (const a of [0.3, 1.87]) {
    const ux = Math.cos(a) * hw, uz = Math.sin(a) * hw;
    pos.push(-ux, 0, -uz, ux, 0, uz, ux, hh * 2, uz, -ux, 0, -uz, ux, hh * 2, uz, -ux, hh * 2, -uz);
    uv.push(0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({ name: 'veg_' + kind, map: vegBushTexture(kind), alphaTest: 0.5, roughness: 0.85, side: THREE.DoubleSide });
  const mesh = new THREE.InstancedMesh(g, mat, spots.length);
  mesh.name = 'field_' + kind;
  mesh.castShadow = false; mesh.receiveShadow = true;
  mesh.userData.groundLevel = true;
  const d = new THREE.Object3D(), c = new THREE.Color();
  spots.forEach(([x, z], i) => {
    const j = Math.sin(x * 12.9 + z * 7.1), k = 0.8 + 0.4 * (0.5 + 0.5 * Math.sin(x * 3.1 - z * 2.3));
    d.position.set(x + j * 0.2, 0, z + Math.cos(x * 5.3 + z * 3.7) * 0.2); d.rotation.y = j * 3; d.scale.set(k, 0.8 + 0.35 * (0.5 + 0.5 * Math.cos(x * 1.7 + z)), k); d.updateMatrix();
    mesh.setMatrixAt(i, d.matrix);
    const v = 0.85 + 0.2 * (0.5 + 0.5 * j);
    mesh.setColorAt(i, c.setRGB(v, v, v * 0.95));
  });
  mesh.instanceMatrix.needsUpdate = true;
  mesh.instanceColor.needsUpdate = true;
  mesh.computeBoundingSphere();
  return mesh;
}

export function buildField(scene) {
  const group = new THREE.Group();
  group.name = 'field';
  group.add(buildFieldGround(0, STUBBLE_FRAC, STRAW_GROUND, 'field_ground_stubble'));
  group.add(buildFieldGround(STUBBLE_FRAC, 1, FIELD_GOLD, 'field_ground', 'east-edge')); // west half of the khet, ends at the wheat field track
  group.add(buildFieldGround(STUBBLE_FRAC, 1, FIELD_GOLD, 'field_ground_east', 'west-edge')); // east half, starts on the track's far side
  const crops = buildCropRows();
  group.add(crops);
  addNatureKhet(group, crops.userData.natureSpots, { cx: FIELD_CENTER.x, cz: FIELD_CENTER.z, hx: FIELD_SIZE.x / 2, hz: FIELD_SIZE.z / 2, onTrack: (x, z) => onWheatTrack(x, z, 1.6) });
  if (crops.userData.caneSpots.length) group.add(buildCaneClumps(crops.userData.caneSpots));
  if (crops.userData.sarsonSpots.length) group.add(buildSarsonBloom(crops.userData.sarsonSpots));
  // Brinjal/okra were flat alpha cards (organic, code-built, no CC0 model exists): off until a real model is sourced. buildVegBushes kept for reference.
  group.add(buildTrack());
  const verge = buildTrackVerge();
  if (verge) group.add(verge);
  scene.add(group);
  return group;
}
