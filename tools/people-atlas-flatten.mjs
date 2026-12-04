#!/usr/bin/env node
/** 4 Dec: ROOT-CAUSE FIX for the white streaks / speckles on walker and bystander clothes (her complaint, 4 Dec screenshots).
 *  Cause (measured with tools/people-streak-check.mjs): the bys_* atlas is a patchwork of tiny islands (cream cloth, grey shading, skin, black hair/shoe bits side by side).
 *  The walker shaders (men/women/kidsBystanders.js) recolour only the texels that pass a light + low-saturation test, with a soft edge; so every grey / skin / dark / seam texel
 *  inside the cloth keeps its ORIGINAL colour (a white-cream or skin blotch on a blue shirt), and every partly passing texel mixes cream into the new colour (a pale streak).
 *  The 3.5k-triangle lo geometry makes it twice as bad: one triangle spans several islands.
 *  Fix at the texture: rasterise the mesh into uv space (zone = body part from bone weights, height from the mesh), then in every CLOTH texel write one flat neutral cloth colour,
 *  so the shader test passes everywhere in the cloth and the recolour is uniform. Gutter texels beside cloth islands are dilated (6 px) so bilinear / mip bleed at seams is cloth, not cream or skin.
 *  Head, hands, forearms, feet and bare skin stay exactly as authored. node tools/people-atlas-flatten.mjs   (edits public/assets/models/bys_*.glb and bys_*_lo.glb in place; idempotent) */
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import sharp from 'sharp';
import { pathToFileURL } from 'node:url';
export const CLOTH = [226, 222, 212]; // sRGB, luma 0.87: passes the shaders' light test (sat 0.06) and sits under the #dcd6c6 albedo cap's luminance once tinted
/** cloth bands per base: y 0 = feet, 1 = crown. [from, to] of the torso / legs; sleeves = upper arm above ARM_Y (non-skin texels only) */
export const BAND = { m35: [0.05, 0.82], m55: [0.05, 0.82], w35: [0.03, 0.84], w50: [0.03, 0.84], girl8: [0.22, 0.79], boy10: [0.29, 0.79] };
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
/** the cloth mask of a base's atlas (1 = cloth texel) plus its pixels; shared by the fix below and by tools/people-streak-check.mjs */
export async function clothMask(doc, key, dilate = true) {
  const root = doc.getRoot(), prim = root.listMeshes()[0].listPrimitives()[0], tex = prim.getMaterial().getBaseColorTexture(), joints = root.listSkins()[0].listJoints().map((j) => j.getName());
  const meta = await sharp(Buffer.from(tex.getImage())).metadata(), S = Math.min(1024, meta.width);
  const raw = await sharp(Buffer.from(tex.getImage())).resize(S, S).removeAlpha().raw().toBuffer(), px = new Uint8Array(raw);
  const P = prim.getAttribute('POSITION'), U = prim.getAttribute('TEXCOORD_0'), J = prim.getAttribute('JOINTS_0'), W = prim.getAttribute('WEIGHTS_0'), idx = prim.getIndices().getArray(), n = P.getCount(), v = [0, 0, 0];
  const pos = new Float32Array(n), part = []; let mn = 1e9, mx = -1e9;
  for (let i = 0; i < n; i++) { P.getElement(i, v); pos[i] = v[1]; mn = Math.min(mn, v[1]); mx = Math.max(mx, v[1]); }
  const kind = (nm) => /Head|Neck/.test(nm) && !/Shoulder/.test(nm) ? 'h' : /ForeArm|Hand/.test(nm) ? 'f' : /Arm$|Shoulder/.test(nm) ? 'a' : /Foot|Toe/.test(nm) ? 'x' : 'b';
  const uvs = []; for (let i = 0; i < n; i++) { const j = [], w = []; J.getElement(i, j); W.getElement(i, w); const f = { h: 0, f: 0, a: 0, x: 0, b: 0 }; for (let k = 0; k < 4; k++) f[kind(joints[j[k]] || '')] += w[k]; part.push(f); const u = [0, 0]; U.getElement(i, u); uvs.push(u); }
  const Y = new Float32Array(S * S).fill(-1), Z = new Uint8Array(S * S); // zone: 0 none, 1 head, 2 forearm/hand, 3 upper arm, 4 foot, 5 body, 255 shared
  for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t], b = idx[t + 1], c = idx[t + 2], xs = [a, b, c].map((i) => uvs[i][0] * S), ys = [a, b, c].map((i) => uvs[i][1] * S);
    const x0 = Math.max(0, Math.floor(Math.min(...xs)) - 2), x1 = Math.min(S - 1, Math.ceil(Math.max(...xs)) + 2), y0 = Math.max(0, Math.floor(Math.min(...ys)) - 2), y1 = Math.min(S - 1, Math.ceil(Math.max(...ys)) + 2);
    const d = (xs[1] - xs[0]) * (ys[2] - ys[0]) - (xs[2] - xs[0]) * (ys[1] - ys[0]); if (Math.abs(d) < 1e-9) continue;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const qx = x + 0.5, qy = y + 0.5, l1 = ((qx - xs[0]) * (ys[2] - ys[0]) - (xs[2] - xs[0]) * (qy - ys[0])) / d, l2 = ((xs[1] - xs[0]) * (qy - ys[0]) - (qx - xs[0]) * (ys[1] - ys[0])) / d, l0 = 1 - l1 - l2;
      if (l0 < -0.08 || l1 < -0.08 || l2 < -0.08) continue;
      const yy = (l0 * pos[a] + l1 * pos[b] + l2 * pos[c] - mn) / (mx - mn), f = { h: 0, f: 0, a: 0, x: 0, b: 0 };
      for (const k of Object.keys(f)) f[k] = l0 * part[a][k] + l1 * part[b][k] + l2 * part[c][k];
      const z = f.h > 0.3 ? 1 : f.f > 0.3 ? 2 : f.x > 0.3 ? 4 : f.a > 0.3 ? 3 : 5, i = y * S + x;
      if (Z[i] === 0 || Z[i] === z) { Y[i] = yy; Z[i] = z; } else Z[i] = 255;
    }
  }
  const [b0, b1] = BAND[key], isSkin = (i) => { const r = px[i * 3] / 255, g = px[i * 3 + 1] / 255, b = px[i * 3 + 2] / 255, mxv = Math.max(r, g, b), mnv = Math.min(r, g, b); return (mxv - mnv) / Math.max(mxv, 0.001) > 0.2 && 0.299 * r + 0.587 * g + 0.114 * b > 0.2; };
  const cloth = new Uint8Array(S * S); let total = 0;
  for (let i = 0; i < S * S; i++) { if (Z[i] === 5 && Y[i] >= b0 && Y[i] < b1) cloth[i] = 1; else if (Z[i] === 3 && Y[i] >= ARM_Y && Y[i] < b1 && !isSkin(i)) cloth[i] = 1; if (cloth[i]) total++; }
  // gutters: texels no triangle covers (and texels two parts share) next to cloth become cloth, so bilinear / mip bleed at a seam reads cloth. 6 passes = 6 px (a shared texel that is skin-coloured stays skin).
  for (let pass = 0; dilate && pass < 6; pass++) {
    const add = [];
    for (let y = 1; y < S - 1; y++) for (let x = 1; x < S - 1; x++) { const i = y * S + x; if (cloth[i] || !(Z[i] === 0 || Z[i] === 255)) continue; let k = 0, k8 = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { if (!dx && !dy) continue; k8++; if (cloth[(y + dy) * S + x + dx]) k++; } if (k >= (Z[i] === 0 ? 1 : 2) && (Z[i] === 0 || !isSkin(i))) add.push(i); }
    for (const i of add) { cloth[i] = 1; total++; }
  }
  // unused texels (no full-mesh triangle covers them): the 3.5k lo triangles are big and sample straight across these gaps, which is where the skin / cream streaks came from. Everything more than 3 px
  // away from a covered non-cloth texel (head, hands, forearms, feet, bare skin) becomes cloth too.
  if (dilate) {
    let near = new Uint8Array(S * S); for (let i = 0; i < S * S; i++) if (Z[i] !== 0 && !cloth[i]) near[i] = 1;
    for (let pass = 0; pass < 3; pass++) { const nx = near.slice(); for (let y = 1; y < S - 1; y++) for (let x = 1; x < S - 1; x++) { const i = y * S + x; if (near[i]) continue; if (near[i - 1] || near[i + 1] || near[i - S] || near[i + S]) nx[i] = 1; } near = nx; }
    for (let i = 0; i < S * S; i++) if (Z[i] === 0 && !cloth[i] && !near[i]) { cloth[i] = 1; total++; }
  }
  return { cloth, total, px, S, tex };
}
export async function flattenAtlas(doc, key) {
  const { cloth, total, px, S, tex } = await clothMask(doc, key);
  let fixed = 0; for (let i = 0; i < S * S; i++) if (cloth[i]) { if (Math.abs(px[i * 3] - CLOTH[0]) + Math.abs(px[i * 3 + 1] - CLOTH[1]) + Math.abs(px[i * 3 + 2] - CLOTH[2]) > 6) fixed++; px[i * 3] = CLOTH[0]; px[i * 3 + 1] = CLOTH[1]; px[i * 3 + 2] = CLOTH[2]; }
  const out = tex.getMimeType() === 'image/png' ? await sharp(px, { raw: { width: S, height: S, channels: 3 } }).png().toBuffer() : await sharp(px, { raw: { width: S, height: S, channels: 3 } }).webp({ lossless: true }).toBuffer();
  tex.setImage(new Uint8Array(out)); return { cloth: total, fixed, S };
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await MeshoptDecoder.ready; await MeshoptEncoder.ready;
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
  for (const k of Object.keys(BAND)) for (const sfx of ['', '_lo']) {
    const f = `public/assets/models/bys_${k}${sfx}.glb`, d = await io.read(f), r = await flattenAtlas(d, k); await io.write(f, d);
    console.log(`bys_${k}${sfx}`.padEnd(14), 'cloth texels', r.cloth, 'rewritten', r.fixed, 'atlas', r.S);
  }
}
