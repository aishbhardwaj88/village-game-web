#!/usr/bin/env node
/**
 * 2 Dec: Tripo painted SKIN colour into the rider's shirt texture on the torso sides / back below both armpits (riderbase.glb: ~90 torso-weighted
 * triangles at |x| 0.11-0.12 m, y 0.55-0.70 m, back half; found by sampling the atlas per triangle). Live it showed as a pink blotch under the right
 * armpit on the cycle rider. This repaints those texels in the texture itself (durable; no shader rule needed):
 * every texel inside a torso-weighted (Hips, Spine, Shoulder > 0.5) triangle on the side or back between waist and armpit (not the front V-neck)
 * that is skin-hued becomes the median shirt colour of the same triangles, keeping the texel's own shading.
 *   node tools/repaint-torso-skin.mjs <in.glb> <out.glb>      (run after fix-head-weights, see tools/rebuild-bases.sh)
 */
import { load } from './tvaunty-rig.mjs';
import sharp from 'sharp';
import { resolve } from 'node:path';
const [inA, outA] = process.argv.slice(2);
const { io, doc } = await load(resolve(inA));
const prim = doc.getRoot().listMeshes()[0].listPrimitives()[0], tex = prim.getMaterial().getBaseColorTexture();
const { data, info } = await sharp(Buffer.from(tex.getImage())).raw().toBuffer({ resolveWithObject: true });
const Wd = info.width, Hd = info.height, ch = info.channels;
const P = prim.getAttribute('POSITION'), UV = prim.getAttribute('TEXCOORD_0'), J = prim.getAttribute('JOINTS_0'), Wt = prim.getAttribute('WEIGHTS_0');
const jn = doc.getRoot().listSkins()[0].listJoints().map((j) => j.getName().replace('mixamorig:', ''));
const idx = prim.getIndices().getArray();
// bounds of the model in metres (the GLB may be quantized: positions are mapped through the raw min/max of the accessor to 0..height)
const mn = P.getMin([]), mx = P.getMax([]), H = mx[1] - mn[1], toM = (e) => [(e[0] - (mn[0] + mx[0]) / 2) / H, (e[1] - mn[1]) / H, (e[2] - (mn[2] + mx[2]) / 2) / H]; // metres for a 1 m-tall base
const V = (i) => { const e = [0, 0, 0]; P.getElement(i, e); return toM(e); }, T = (i) => { const u = [0, 0]; UV.getElement(i, u); return [u[0] * Wd, u[1] * Hd]; };
const jj = [0, 0, 0, 0], ww = [0, 0, 0, 0];
const torso = (i) => { J.getElement(i, jj); Wt.getElement(i, ww); let s = 0; for (let k = 0; k < 4; k++) if (/^(Hips|Spine|Spine1|Spine2|LeftShoulder|RightShoulder)$/.test(jn[jj[k]])) s += ww[k]; return s; };
const isSkin = (o) => { const r = data[o], g = data[o + 1], b = data[o + 2], M = Math.max(r, g, b), m = Math.min(r, g, b); return r - b > 30 && r > g + 15 && (M - m) / Math.max(M, 1) > 0.2 && M > 90; };
const lum = (o) => 0.299 * data[o] + 0.587 * data[o + 1] + 0.114 * data[o + 2];
const tris = [];
for (let t = 0; t < idx.length; t += 3) {
  const v = [idx[t], idx[t + 1], idx[t + 2]], p = v.map(V), c = [0, 1, 2].map((k) => (p[0][k] + p[1][k] + p[2][k]) / 3);
  if (c[1] < 0.42 || c[1] > 0.71) continue; // waist .. armpit
  if (c[2] > 0 && Math.abs(c[0]) < 0.08) continue; // front centre (open collar) is real skin
  // arms are skin-coloured for real: torso-weighted triangles only
  if (v.reduce((s, q) => s + torso(q), 0) / 3 < 0.5) continue;
  tris.push(v.map(T));
}
const mask = new Uint8Array(Wd * Hd), skinPx = [], shirt = [];
const E = 1.5; // px: reach over the triangle edge so the texture seams / mip bleed are covered too
for (const [a, b, c] of tris) {
  const x0 = Math.max(0, Math.floor(Math.min(a[0], b[0], c[0]) - E)), x1 = Math.min(Wd - 1, Math.ceil(Math.max(a[0], b[0], c[0]) + E));
  const y0 = Math.max(0, Math.floor(Math.min(a[1], b[1], c[1]) - E)), y1 = Math.min(Hd - 1, Math.ceil(Math.max(a[1], b[1], c[1]) + E));
  const ed = (p, q, x, y) => { const L = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return ((q[0] - p[0]) * (y - p[1]) - (q[1] - p[1]) * (x - p[0])) / L; };
  const sg = Math.sign(ed(a, b, c[0], c[1])) || 1;
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const X = x + 0.5, Y = y + 0.5; if (sg * ed(a, b, X, Y) < -E || sg * ed(b, c, X, Y) < -E || sg * ed(c, a, X, Y) < -E) continue;
    const i = y * Wd + x; if (mask[i]) continue; mask[i] = 1; const o = i * ch; (isSkin(o) ? skinPx : shirt).push(o);
  }
}
const med = (k) => { const a = shirt.map((o) => data[o + k]).sort((x, y) => x - y); return a[a.length >> 1]; };
const base = [med(0), med(1), med(2)], bl = 0.299 * base[0] + 0.587 * base[1] + 0.114 * base[2];
const sl = skinPx.map(lum).sort((x, y) => x - y)[skinPx.length >> 1] || 1;
for (const o of skinPx) { const k = Math.min(1.12, Math.max(0.8, lum(o) / sl)); for (let q = 0; q < 3; q++) data[o + q] = Math.min(255, Math.round(base[q] * k)); }
console.log(`${inA}: ${tris.length} torso side/back triangles, ${skinPx.length} skin texels repainted to shirt rgb(${base}) (lum ${bl.toFixed(0)}), ${shirt.length} shirt texels left`);
tex.setImage(new Uint8Array(await sharp(data, { raw: { width: Wd, height: Hd, channels: ch } }).webp({ quality: 90 }).toBuffer())).setMimeType('image/webp');
await io.write(resolve(outA), doc);
