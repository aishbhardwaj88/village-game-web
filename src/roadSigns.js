/**
 * Generic road signs (3 Dec, OVERNIGHT_QUEUE item 10c): a few bilingual warning boards beside the road at the school zone and the
 * chowk. Unbranded, UP-village style: a pale painted plate on a thin pole. Signboard rule (CLAUDE.md 7): Hindi bold and larger on line 1,
 * English smaller on line 2, both in the same dark paint (src/signPaint.js). Plate paper is #d8d2c2 (under the #dcd6c6 white cap) and is
 * weathered with speckle, the pole and plate back carry a noisy metal grain: nothing is a flat colour.
 * Placement is planned by planRoadSigns() (pure, also used by tools/road-sign-bird-check.mjs): every sign stands >= 1.7 m off every
 * carriageway and outside every building, never on a road. Draw cost: one material, one merged mesh, no shadow pass = +1 call.
 * Built lazily after boot (main.js afterReady hook). Colliders: a thin box per pole.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { PLACES } from './freeRoam.js';
import { seatBesideRoad, faceRoadYaw } from './layout/seat.js';
import { drawBilingual } from './signPaint.js';

const PAPER = '#d8d2c2';
const INK = '#2b2118';
const KINDS = {
  school: { hi: 'विद्यालय', en: 'School ahead' },
  slow: { hi: 'धीरे चलें', en: 'Go slow' },
  chowk: { hi: 'आगे चौक', en: 'Chowk ahead' },
};
// where to look for a spot: place id, sign kind, how many, ring radius (m) the search circles at
const SITES = [
  { place: 'school', kind: 'school', n: 3, r: 26 },
  { place: 'anganwadi', kind: 'school', n: 1, r: 18 },
  { place: 'school', kind: 'slow', n: 1, r: 40 },
  { place: 'chowk', kind: 'chowk', n: 2, r: 30 },
  { place: 'chowk', kind: 'slow', n: 1, r: 20 },
];
const SEAT = { kerb: 1.7, reach: 8, near: 6 };
const MIN_APART = 12;

/** Pure: returns [{ x, z, ry, kind, h }] in world coordinates. */
export function planRoadSigns() {
  const out = [];
  let seed = 11;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  for (const s of SITES) {
    const pl = PLACES.find((p) => p.id === s.place);
    if (!pl) continue;
    let got = 0;
    for (let k = 0; k < 24 && got < s.n; k++) {
      const a = (k / 24) * Math.PI * 2 + s.r * 0.1;
      const q = seatBesideRoad(pl.x + Math.cos(a) * s.r, pl.z + Math.sin(a) * s.r, SEAT);
      if (!q) continue;
      if (out.some((o) => Math.hypot(o.x - q.x, o.z - q.z) < MIN_APART)) continue;
      out.push({ x: q.x, z: q.z, ry: faceRoadYaw(q.x, q.z) + (rnd() - 0.5) * 0.12, kind: s.kind, h: 2.2 + rnd() * 0.3 });
      got++;
    }
  }
  return out;
}

const CW = 512, CH = 384;
function paintPlate(ctx, ox, oy, kind) {
  ctx.fillStyle = PAPER;
  ctx.fillRect(ox, oy, CW, CH);
  for (let i = 0; i < 220; i++) {
    ctx.fillStyle = `rgba(95,75,45,${0.02 + Math.random() * 0.04})`;
    ctx.fillRect(ox + Math.random() * CW, oy + Math.random() * CH, 6 + Math.random() * 40, 2 + Math.random() * 5);
  }
  ctx.strokeStyle = INK; ctx.lineWidth = 10; ctx.strokeRect(ox + 10, oy + 10, CW - 20, CH - 20);
  drawBilingual(ctx, KINDS[kind].hi, KINDS[kind].en, { x: ox + CW / 2, y: oy + 28, w: CW - 70, h: CH - 56, fg: INK });
}
function paintMetal(ctx, ox, oy, w, h) {
  ctx.fillStyle = '#6d6a62'; ctx.fillRect(ox, oy, w, h);
  for (let i = 0; i < 900; i++) {
    ctx.fillStyle = Math.random() < 0.5 ? `rgba(30,28,24,${0.05 + Math.random() * 0.15})` : `rgba(150,110,70,${0.04 + Math.random() * 0.1})`;
    ctx.fillRect(ox + Math.random() * w, oy + Math.random() * h, 1 + Math.random() * 3, 10 + Math.random() * 80);
  }
}

export async function createRoadSigns() {
  try { await document.fonts.load('700 40px "Noto Sans Devanagari"'); await document.fonts.ready; } catch { /* system font */ }
  const sites = planRoadSigns();
  const group = new THREE.Group();
  group.name = 'road_signs';
  if (!sites.length) return group;
  const AW = CW * 2, AH = CH * 2;
  const cv = document.createElement('canvas'); cv.width = AW; cv.height = AH;
  const ctx = cv.getContext('2d');
  const kinds = Object.keys(KINDS);
  kinds.forEach((k, i) => paintPlate(ctx, (i % 2) * CW, Math.floor(i / 2) * CH, k));
  paintMetal(ctx, CW, CH, CW, CH);
  const region = (g, x, y, w, h) => { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, (x + uv.getX(i) * w) / AW, 1 - (y + (1 - uv.getY(i)) * h) / AH); return g; };
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.75 });
  mat.name = 'road_signs';
  const geos = [], boxes = [];
  for (const s of sites) {
    const m = new THREE.Matrix4().makeRotationY(s.ry).setPosition(s.x, 0, s.z);
    const add = (g, ...r) => { geos.push(region(g, ...r).applyMatrix4(m).toNonIndexed()); };
    const pole = new THREE.CylinderGeometry(0.04, 0.045, s.h, 8); pole.translate(0, s.h / 2, 0);
    add(pole, CW, CH, CW, CH);
    const pw = 0.8, ph = pw * (CH / CW), py = s.h - 0.1 - ph / 2;
    const back = new THREE.BoxGeometry(pw + 0.04, ph + 0.04, 0.025); back.translate(0, py, 0.04);
    add(back, CW, CH, CW, CH);
    const i = kinds.indexOf(s.kind);
    const face = region(new THREE.PlaneGeometry(pw, ph), (i % 2) * CW, Math.floor(i / 2) * CH, CW, CH);
    face.translate(0, py, 0.056); geos.push(face.applyMatrix4(m).toNonIndexed());
    boxes.push({ minX: s.x - 0.12, maxX: s.x + 0.12, minZ: s.z - 0.12, maxZ: s.z + 0.12 });
  }
  const mesh = new THREE.Mesh(mergeGeometries(geos, false), mat);
  mesh.name = 'road_signs_mesh'; mesh.castShadow = false; mesh.receiveShadow = true;
  mesh.userData.colliderBoxes = boxes;
  group.add(mesh);
  tex.needsUpdate = true;
  return group;
}
