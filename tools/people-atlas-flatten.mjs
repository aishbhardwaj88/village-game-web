#!/usr/bin/env node
/** 5 Dec (v3, per TRIANGLE): fixes the white lines / specks on arms, faces and hair of every walker / bystander / kid.
 *  Cause of the old bug: v1/v2 decided "cloth" per TEXEL colour and painted flat cloth over texels that skin / face / hair triangles also sample (thin arm / face UV strips, island edges, highlights).
 *  Now: every mesh triangle is classed cloth or not (bone weights + height band + the ORIGINAL texels under it: skin / dark / non-light = keep). Then in uv space:
 *   - texels within PROTECT px of any NON-cloth triangle keep the ORIGINAL Tripo texel, untouched (skin always wins a shared texel);
 *   - other texels within 1 px of a cloth triangle get the flat CLOTH colour the tint shaders expect (men/women/kidsBystanders.js tint light low-saturation texels);
 *   - every unused texel takes the value of its NEAREST used texel (full multi-source flood fill), so no gutter colour reaches a triangle at any mip.
 *  Always works from the original texture: ORIG=<dir with orig_<key>.glb> node tools/people-atlas-flatten.mjs  (default tmp/tri; men/kids from tmp/ls/bys_*.glb, women from git 97eded34).
 *  Geometry and clips of public/assets/models/bys_*.glb are not changed, only the base-colour image. Then run tools/make-people-lo.mjs. */
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import sharp from 'sharp';
import { pathToFileURL } from 'node:url';
export const CLOTH = [226, 222, 212]; // sRGB, luma 0.87: passes the shaders' light test (sat 0.06) and sits under the #dcd6c6 albedo cap's luminance once tinted
/** cloth bands per base: y 0 = feet, 1 = crown. [from, to] of the torso / legs; sleeves = upper arm above ARM_Y (non-skin texels only) */
export const BAND = { m35: [0.05, 0.87], m55: [0.05, 0.87], w35: [0.03, 0.86], w50: [0.03, 0.86], girl8: [0.22, 0.86], boy10: [0.29, 0.86] }; // 5 Dec: tops raised to the shaders' new ceilings (collar band); the tint now stops on Head-bone weight, the ceiling only caps the collar
const ARM_Y = 0.60;
/** per-vertex cloth test for a skinned lo mesh (same rule as the texture mask): torso / legs inside the band, upper-arm sleeve above ARM_Y. Returns a Uint8Array, 1 = cloth vertex. */
export function clothVertices(doc, key, joints) {
  const prim = doc.getRoot().listMeshes()[0].listPrimitives()[0], P = prim.getAttribute('POSITION'), J = prim.getAttribute('JOINTS_0'), W = prim.getAttribute('WEIGHTS_0'), n = P.getCount(), band = BAND[key];
  const y = new Float32Array(n), pv = [0, 0, 0], j = [0, 0, 0, 0], w = [0, 0, 0, 0], out = new Uint8Array(n); let mn = 1e9, mx = -1e9;
  for (let i = 0; i < n; i++) { P.getElement(i, pv); y[i] = pv[1]; mn = Math.min(mn, pv[1]); mx = Math.max(mx, pv[1]); }
  for (let i = 0; i < n; i++) {
    J.getElement(i, j); W.getElement(i, w); let b = 0, a = 0;
    for (let k = 0; k < 4; k++) { const nm = joints[j[k]] || ''; if (/Head|Neck|ForeArm|Hand|Foot|Toe/.test(nm) && !/Shoulder/.test(nm)) continue; if (/Arm$|Shoulder/.test(nm)) a += w[k]; else b += w[k]; }
    const yy = (y[i] - mn) / (mx - mn); out[i] = (b > 0.6 && yy >= band[0] && yy < band[1]) || (a > 0.6 && yy >= ARM_Y && yy < band[1]) ? 1 : 0;
  }
  return out;
}
const PROTECT = 2.0, COVER = 1.0, NEAR = 1.0;
const lumOf = (px, i) => (0.299 * px[i * 3] + 0.587 * px[i * 3 + 1] + 0.114 * px[i * 3 + 2]) / 255;
const satOf = (px, i) => { const r = px[i * 3], g = px[i * 3 + 1], b = px[i * 3 + 2], mx = Math.max(r, g, b), mn = Math.min(r, g, b); return (mx - mn) / Math.max(mx, 1); };
const isSkin = (px, i) => satOf(px, i) > 0.2 && lumOf(px, i) > 0.2;
const isDark = (px, i) => lumOf(px, i) < 0.14;
const isLight = (px, i) => satOf(px, i) < 0.25 && lumOf(px, i) > 0.5;
/** rasterise one uv triangle: calls fn(texelIndex, distancePx) for every texel centre within R px of the triangle */
function raster(xs, ys, S, R, fn) {
  const x0 = Math.max(0, Math.floor(Math.min(...xs) - R)), x1 = Math.min(S - 1, Math.ceil(Math.max(...xs) + R)), y0 = Math.max(0, Math.floor(Math.min(...ys) - R)), y1 = Math.min(S - 1, Math.ceil(Math.max(...ys) + R));
  const d = (xs[1] - xs[0]) * (ys[2] - ys[0]) - (xs[2] - xs[0]) * (ys[1] - ys[0]);
  const seg = (px, py, ax, ay, bx, by) => { const vx = bx - ax, vy = by - ay, l = vx * vx + vy * vy; let t = l > 0 ? ((px - ax) * vx + (py - ay) * vy) / l : 0; t = Math.max(0, Math.min(1, t)); const dx = px - ax - t * vx, dy = py - ay - t * vy; return Math.sqrt(dx * dx + dy * dy); };
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const qx = x + 0.5, qy = y + 0.5; let inside = false;
    if (Math.abs(d) > 1e-12) { const l1 = ((qx - xs[0]) * (ys[2] - ys[0]) - (xs[2] - xs[0]) * (qy - ys[0])) / d, l2 = ((xs[1] - xs[0]) * (qy - ys[0]) - (qx - xs[0]) * (ys[1] - ys[0])) / d; inside = l1 >= 0 && l2 >= 0 && l1 + l2 <= 1; }
    const dist = inside ? 0 : Math.min(seg(qx, qy, xs[0], ys[0], xs[1], ys[1]), seg(qx, qy, xs[1], ys[1], xs[2], ys[2]), seg(qx, qy, xs[2], ys[2], xs[0], ys[0]));
    if (dist <= R) fn(y * S + x, dist);
  }
}
/** classify triangles and build texel maps for a base. px = the texel colours to judge triangles by (the ORIGINAL texture when flattening; the shipped one when checking: same answer, flat cloth reads as cloth).
 *  Returns { S, triCloth, own: Uint8Array (0 unused, 1 non-cloth (protected), 2 cloth), uvT: per-triangle uv px coords } */
export function classify(doc, key, px, S) {
  const root = doc.getRoot(), prim = root.listMeshes()[0].listPrimitives()[0], joints = root.listSkins()[0].listJoints().map((j) => j.getName());
  const P = prim.getAttribute('POSITION'), U = prim.getAttribute('TEXCOORD_0'), J = prim.getAttribute('JOINTS_0'), W = prim.getAttribute('WEIGHTS_0'), idx = prim.getIndices().getArray(), n = P.getCount(), v = [0, 0, 0];
  const pos = new Float32Array(n); let mn = 1e9, mx = -1e9;
  for (let i = 0; i < n; i++) { P.getElement(i, v); pos[i] = v[1]; mn = Math.min(mn, v[1]); mx = Math.max(mx, v[1]); }
  const kind = (nm) => /Head/.test(nm) && !/Shoulder/.test(nm) ? 'h' : /Neck/.test(nm) ? 'n' : /ForeArm|Hand/.test(nm) ? 'f' : /Arm$|Shoulder/.test(nm) ? 'a' : /Foot|Toe/.test(nm) ? 'x' : 'b';
  const part = [], uvs = [];
  for (let i = 0; i < n; i++) { const j = [0, 0, 0, 0], w = [0, 0, 0, 0]; J.getElement(i, j); W.getElement(i, w); const f = { h: 0, n: 0, f: 0, a: 0, x: 0, b: 0 }; for (let k = 0; k < 4; k++) f[kind(joints[j[k]] || '')] += w[k]; part.push(f); const u = [0, 0]; U.getElement(i, u); uvs.push(u); }
  const [b0, b1] = BAND[key], T = idx.length / 3, triCloth = new Uint8Array(T), uvT = [];
  for (let t = 0; t < T; t++) {
    const tv = [idx[t * 3], idx[t * 3 + 1], idx[t * 3 + 2]], xs = tv.map((i) => uvs[i][0] * S), ys = tv.map((i) => uvs[i][1] * S); uvT.push([xs, ys]);
    const f = { h: 0, n: 0, f: 0, a: 0, x: 0, b: 0 }; for (const i of tv) for (const k in f) f[k] += part[i][k] / 3;
    const yy = ((pos[tv[0]] + pos[tv[1]] + pos[tv[2]]) / 3 - mn) / (mx - mn);
    const z = f.h > 0.3 ? 'h' : f.n > 0.3 ? 'n' : f.f > 0.3 ? 'f' : f.x > 0.3 ? 'x' : f.a > 0.3 ? 'a' : 'b';
    let cnt = 0, sk = 0, dk = 0, lt = 0; raster(xs, ys, S, 0, (i) => { cnt++; if (isSkin(px, i)) sk++; if (isDark(px, i)) dk++; if (isLight(px, i)) lt++; });
    if (!cnt) { const i = Math.min(S - 1, Math.max(0, Math.floor((ys[0] + ys[1] + ys[2]) / 3))) * S + Math.min(S - 1, Math.max(0, Math.floor((xs[0] + xs[1] + xs[2]) / 3))); cnt = 1; sk = +isSkin(px, i); dk = +isDark(px, i); lt = +isLight(px, i); }
    const s = sk / cnt, dd = dk / cnt, l = lt / cnt;
    triCloth[t] = z === 'b' ? +(yy >= b0 && yy < b1 && s <= 0.5 && dd <= 0.5) : z === 'a' ? +(yy >= ARM_Y && yy < b1 && s <= 0.4 && dd <= 0.5) : z === 'n' ? +(yy >= b0 && yy < b1 && l > 0.6 && s < 0.2) : 0;
  }
  const own = new Uint8Array(S * S);
  for (let t = 0; t < T; t++) if (!triCloth[t]) raster(uvT[t][0], uvT[t][1], S, PROTECT, (i) => { own[i] = 1; });
  // 5 Dec (white specks on trousers): texels strictly INSIDE a cloth triangle but only in the 2 px protect halo of a neighbouring non-cloth triangle kept their original light texel (uneven tint = white specks). If they are further than NEAR px from every non-cloth triangle and in no non-cloth triangle, they become flat cloth too.
  const near = new Uint8Array(S * S), inNon = new Uint8Array(S * S);
  for (let t = 0; t < T; t++) if (!triCloth[t]) { raster(uvT[t][0], uvT[t][1], S, NEAR, (i, d) => { near[i] = 1; if (d === 0) inNon[i] = 1; }); }
  for (let t = 0; t < T; t++) if (triCloth[t]) raster(uvT[t][0], uvT[t][1], S, COVER, (i, d) => { if (!own[i]) own[i] = 2; else if (own[i] === 1 && d === 0 && !inNon[i] && (!near[i] || (lumOf(px, i) > 0.6 && satOf(px, i) < 0.2))) own[i] = 2; }); // + light, low-sat texels inside a cloth tri even at its edge (shader mask would leave them half-tinted = white)
  return { S, triCloth, own, uvT };
}
async function decode(img, S) { return new Uint8Array(await sharp(Buffer.from(img)).resize(S, S).removeAlpha().raw().toBuffer()); }
/** cloth mask of the SHIPPED atlas (for tools/people-streak-check.mjs): 1 = texel only cloth triangles use (flat cloth expected) */
export async function clothMask(doc, key) {
  const tex = doc.getRoot().listMeshes()[0].listPrimitives()[0].getMaterial().getBaseColorTexture(), meta = await sharp(Buffer.from(tex.getImage())).metadata(), S = Math.min(1024, meta.width), px = await decode(tex.getImage(), S);
  const { own } = classify(doc, key, px, S), cloth = new Uint8Array(S * S); let total = 0; for (let i = 0; i < S * S; i++) if (own[i] === 2) { cloth[i] = 1; total++; }
  return { cloth, total, px, S, tex };
}
/** rebuild doc's atlas from the original image origImg. Returns stats + the protected-texel check (a). */
export async function flattenAtlas(doc, key, origImg) {
  const tex = doc.getRoot().listMeshes()[0].listPrimitives()[0].getMaterial().getBaseColorTexture(), meta = await sharp(Buffer.from(origImg)).metadata(), S = Math.min(1024, meta.width);
  const orig = await decode(origImg, S), { own, triCloth } = classify(doc, key, orig, S), px = new Uint8Array(S * S * 3), src = new Int32Array(S * S).fill(-1);
  let q = [], cloth = 0, prot = 0;
  for (let i = 0; i < S * S; i++) {
    if (own[i] === 1) { px.set(orig.subarray(i * 3, i * 3 + 3), i * 3); prot++; } else if (own[i] === 2) { px.set(CLOTH, i * 3); cloth++; } else continue;
    src[i] = i; q.push(i);
  }
  while (q.length) { const nx = []; for (const i of q) { const x = i % S, y = (i - x) / S; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= S || Y >= S) continue; const j = Y * S + X; if (src[j] >= 0) continue; src[j] = src[i]; nx.push(j); } } q = nx; }
  for (let i = 0; i < S * S; i++) if (!own[i] && src[i] >= 0) px.set(px.subarray(src[i] * 3, src[i] * 3 + 3), i * 3);
  const enc = async (lossless) => sharp(px, { raw: { width: S, height: S, channels: 3 } }).webp(lossless ? { lossless: true, effort: 6 } : { quality: +process.env.WQ || 90, effort: 6, smartSubsample: true }).toBuffer();
  const measure = async (buf) => { const d = await decode(buf, S); let a = 0, off = 0; for (let i = 0; i < S * S; i++) { const o = i * 3; if (own[i] === 1) { if (Math.max(Math.abs(d[o] - orig[o]), Math.abs(d[o + 1] - orig[o + 1]), Math.abs(d[o + 2] - orig[o + 2])) > 30) a++; } else if (own[i] === 2 && Math.abs(d[o] - CLOTH[0]) + Math.abs(d[o + 1] - CLOTH[1]) + Math.abs(d[o + 2] - CLOTH[2]) > 6) off++; } return { a, off }; };
  let out = await enc(false), m = await measure(out), mode = 'lossy';
  if (m.a > 0 || m.off / cloth > 0.005) { out = await enc(true); m = await measure(out); mode = 'lossless'; }
  tex.setImage(new Uint8Array(out)); tex.setMimeType('image/webp');
  return { S, cloth, prot, clothTris: triCloth.reduce((s, x) => s + x, 0), tris: triCloth.length, a: m.a, off: m.off, mode, bytes: out.length, px };
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await MeshoptDecoder.ready; await MeshoptEncoder.ready;
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder }), ORIG = process.env.ORIG || 'tmp/tri';
  for (const k of (process.env.ONLY || Object.keys(BAND).join(',')).split(',')) {
    const f = `public/assets/models/bys_${k}.glb`, d = await io.read(f), o = await io.read(`${ORIG}/orig_${k}.glb`), oimg = o.getRoot().listMeshes()[0].listPrimitives()[0].getMaterial().getBaseColorTexture().getImage();
    const r = await flattenAtlas(d, k, oimg); await io.write(f, d);
    console.log(`bys_${k}`.padEnd(11), `tris cloth ${r.clothTris}/${r.tris}`, `texels cloth ${r.cloth} protected ${r.prot}`, `(a) changed>30: ${r.a}`, `cloth off: ${r.off}`, r.mode, `${(r.bytes / 1024).toFixed(0)} KB`);
  }
}
