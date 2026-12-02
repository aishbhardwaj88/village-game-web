import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createWideSignAtlas, mapFrontFaceToRow } from './signboards.js';

/**
 * Bilingual signboards for every shop / place that has no Blender board of its own (FEEDBACK 24 Oct
 * item 1, signage audit of all 42 places). Same rule as every board (25 Oct FINAL): Hindi top line, bold and larger;
 * English second line, not bold and smaller (cap height 55-70% of the Hindi); one dark paint colour. One shared atlas + one material for
 * all of them (so a site's boards merge into a single mesh), painted as soon as fonts load.
 * Faith buildings carry no commercial board (docs LAYOUT rule); they are named by the milestone and
 * direction signs instead.
 */
const MAROON = '#6e1a12';
const NAVY = '#14306e';
const GREEN = '#173f20';
const INK = '#1b1612';
export const PLACE_BOARDS = [
  { id: 'school', hi: 'प्राथमिक पाठशाला', en: 'Primary School', fg: NAVY },
  { id: 'halwai', hi: 'हलवाई', en: 'Halwai - Sweets', fg: MAROON },
  { id: 'jalebi', hi: 'जलेबी और समोसा', en: 'Jalebi & Samosa', fg: MAROON },
  { id: 'banta', hi: 'गोली सोडा - बंटा', en: 'Banta - Goli Soda', fg: NAVY },
  { id: 'chaat', hi: 'चाट और गोलगप्पे', en: 'Chaat & Golgappa', fg: MAROON },
  { id: 'dairy', hi: 'दूध डेयरी', en: 'Dudh Dairy', fg: NAVY },
  { id: 'anganwadi', hi: 'आँगनवाड़ी केंद्र', en: 'Anganwadi Centre', fg: MAROON },
  { id: 'health', hi: 'स्वास्थ्य उप-केंद्र', en: 'Health Sub-Centre', fg: GREEN },
  { id: 'chemist', hi: 'दवाई की दुकान', en: 'Chemist', fg: GREEN },
  { id: 'manihari', hi: 'मनिहारी - चूड़ियाँ', en: 'Manihari - Bangles', fg: MAROON },
  { id: 'sabzi', hi: 'ताज़ी सब्ज़ी', en: 'Fresh Sabzi', fg: GREEN },
  { id: 'gurudwara', hi: 'गुरुद्वारा साहिब', en: 'Gurudwara Sahib', fg: NAVY },
  { id: 'masjid', hi: 'मस्जिद', en: 'Masjid', fg: GREEN },
  { id: 'gaushala', hi: 'गौशाला', en: 'Gaushala', fg: INK },
  { id: 'gurukul', hi: 'गुरुकुल कॉलेज', en: 'Gurukul College', fg: NAVY },
  { id: 'haveli', hi: 'पुरानी हवेली', en: 'Old Haveli', fg: INK },
  { id: 'dhaba', hi: 'ढाबा', en: 'Highway Dhaba', fg: MAROON },
  { id: 'godown', hi: 'मंडी गोदाम', en: 'Mandi Godown', fg: INK },
  { id: 'mandi', hi: 'मंडी', en: 'Mandi', fg: MAROON },
  { id: 'petrol', hi: 'पेट्रोल पंप', en: 'Petrol Pump', fg: MAROON },
  { id: 'kanta', hi: 'धर्म काँटा', en: 'Dharam Kanta', fg: NAVY },
  { id: 'busadda', hi: 'बस अड्डा', en: 'Bus Adda', fg: NAVY },
  { id: 'station', hi: 'अमराई खेड़ा हॉल्ट', en: 'Amrai Khera Halt', fg: INK },
  { id: 'mela', hi: 'मेला मैदान', en: 'Mela Ground', fg: MAROON },
  { id: 'maidan', hi: 'खेल मैदान', en: 'Khel Maidan', fg: NAVY },
  { id: 'school_v2', hi: 'राजकीय प्राथमिक पाठशाला', en: 'Government Primary School', fg: NAVY },
  { id: 'gurukul_v2', hi: 'गुरुकुल विद्यालय', en: 'Gurukul Vidyalaya', fg: GREEN },
  { id: 'dairy_slogan', hi: 'गाय हमारी माता है', en: 'The cow is our mother', fg: '#b3231c' },
  { id: 'bus_adda', hi: 'बस अड्डा', en: 'Bus Adda', fg: '#ffffff', bg: '#1f6b3a', border: '#f4f4ee' },
  { id: 'puncture', hi: 'पंक्चर की दुकान', en: 'Puncture Shop', fg: NAVY },
  { id: 'ration_v2', hi: 'राशन की दुकान', en: 'Ration Shop', fg: MAROON },
  { id: 'post_v2', hi: 'डाकघर', en: 'Post Office', fg: MAROON },
  { id: 'chakki_v2', hi: 'आटा चक्की', en: 'Atta Chakki', fg: NAVY },
  { id: 'petrol_v2', hi: 'पेट्रोल पंप', en: 'Petrol Pump', fg: NAVY },
  { id: 'panchayat_v2', hi: 'पंचायत भवन', en: 'Panchayat Bhavan', fg: NAVY },
  { id: 'school_donation', hi: 'दानदाता पट्टिका', en: 'Donors Board', fg: MAROON },
];
const ROW = new Map(PLACE_BOARDS.map((b, i) => [b.id, i]));
const CELL_W = 640, CELL_H = 145; // 4.4:1, same ratio as every other board

let shared = null;
function atlas() {
  if (!shared) {
    const a = createWideSignAtlas(PLACE_BOARDS, { cellW: CELL_W, cellH: CELL_H });
    const material = new THREE.MeshStandardMaterial({ map: a.texture, roughness: 0.85 });
    material.name = 'signboard'; // wall/roof-mounted fixture: validator check 2 exempts this name
    shared = { ...a, material };
  }
  return shared;
}

/**
 * Geometry of one board (+Z face carries the text, a thin wooden-looking frame is the box itself).
 * `b`: { id, x, y, z, ry = 0, w = 3 } in the caller's local space.
 */
export function placeBoardGeometry({ id, x, y, z, ry = 0, w = 3 }) {
  const { rows } = atlas();
  const h = (w * CELL_H) / CELL_W;
  const geo = new THREE.BoxGeometry(w, h, 0.06);
  mapFrontFaceToRow(geo, ROW.get(id), rows);
  geo.applyMatrix4(new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z));
  return geo;
}

/**
 * Every place board in the world is an instance of ONE BatchedMesh (one draw call village-wide, was one per place).
 * placeBoardsMesh() returns an empty holder that sits in the place's group exactly as the old mesh did, so the place
 * moves, turns, hides (zone / distance) and tears down with it; syncPlaceBoards() (once a frame) mirrors that into
 * the batch: first sight bakes the holder's world matrix into an instance, hidden ancestors hide the instance,
 * a holder that left the scene frees its instances.
 */
const MAX_BOARDS = 192;
let batch = null;
const holders = new Set();
function getBatch() {
  if (!batch) {
    batch = new THREE.BatchedMesh(MAX_BOARDS, MAX_BOARDS * 24, MAX_BOARDS * 36, atlas().material);
    batch.name = 'place_boards_batch';
    batch.castShadow = false;
    batch.userData.pairs = new Set(); // 'geometryId,instanceId' of every live board (tools/collision-test.js reads it)
    batch.frustumCulled = false; // instances are culled one by one
  }
  return batch;
}

/** The single batched mesh; main.js adds it to the scene once. */
export function placeBoardsBatch() { return getBatch(); }

export function placeBoardsMesh(boards, name = 'place_boards') {
  const holder = new THREE.Object3D();
  holder.name = name;
  holder.userData.boardGeos = boards.map(placeBoardGeometry);
  holder.userData.boardIds = null;
  const oldIds = [...new Set(boards.map((b) => YARD_ROW_IDS[b.id]).flat().filter(Boolean))]; // signage system: lets the new board hide this old one
  if (oldIds.length) holder.userData.oldSignId = oldIds.join(',');
  holders.add(holder);
  return holder;
}
const YARD_ROW_IDS = {
  chakki_v2: 'PB-yard_chakki-chakki_v2', bus_adda: ['PB-yard_bus_adda-bus_adda-A', 'PB-yard_bus_adda-bus_adda-B'], dairy: 'PB-yard_dairy-dairy',
  dairy_slogan: 'PB-yard_dairy-dairy_slogan', gurukul_v2: 'PB-yard_gurukul-gurukul_v2', halwai: 'PB-halwai-hero', panchayat_v2: 'PB-yard_panchayat-panchayat_v2',
  petrol_v2: 'PB-yard_petrol-petrol_v2', chemist: 'PB-N01', manihari: 'PB-N02', maidan: 'PB-N05', school_v2: 'PB-N06', post_v2: 'PB-yard_post-post_v2', school: 'PB-school-hero-gate', puncture: 'PB-yard_puncture-puncture', ration_v2: 'PB-yard_ration-ration_v2',
};

function rooted(o) {
  let visible = true;
  for (let p = o; p; p = p.parent) {
    if (!p.visible) visible = false;
    if (p.isScene) return visible;
  }
  return null; // not in the scene
}

export function syncPlaceBoards() {
  if (!holders.size) return;
  const b = getBatch();
  for (const h of holders) {
    const vis = rooted(h);
    const ids = h.userData.boardIds;
    if (vis === null) {
      if (ids) { for (const [g, i] of ids) { b.deleteInstance(i); b.deleteGeometry(g); b.userData.pairs.delete(g + ',' + i); } h.userData.boardIds = null; holders.delete(h); }
      continue;
    }
    if (!ids) {
      h.updateWorldMatrix(true, false);
      h.userData.boardIds = h.userData.boardGeos.map((geo) => {
        const nv = geo.attributes.position.count, ni = geo.index ? geo.index.count : nv;
        if (b.unusedVertexCount < nv || b.unusedIndexCount < ni) b.setGeometrySize(Math.max(b._maxVertexCount * 2, b._nextVertexStart + nv), Math.max(b._maxIndexCount * 2, b._nextIndexStart + ni)); // all 332 zones built overflowed the fixed 192-board size
        if (b._instanceInfo.filter((x) => x.active).length >= b.maxInstanceCount) b.setInstanceCount(b.maxInstanceCount * 2);
        const g = b.addGeometry(geo);
        const i = b.addInstance(g);
        b.setMatrixAt(i, h.matrixWorld);
        b.userData.pairs.add(g + ',' + i);
        return [g, i];
      });
    }
    for (const [, i] of h.userData.boardIds) b.setVisibleAt(i, vis);
  }
}
