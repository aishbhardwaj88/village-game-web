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
// bounds from the elements themselves: with KHR_mesh_quantization getMin/getMax are the raw integers while getElement is normalised (-1..1);
// 2 Dec fix: mixing the two made every vertex read y ~0.5, x ~0, so the height/side filters did nothing and the median 'shirt' mixed in trousers
const mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9]; { const e = [0, 0, 0]; for (let i = 0; i < P.getCount(); i++) { P.getElement(i, e); for (let k = 0; k < 3; k++) { if (e[k] < mn[k]) mn[k] = e[k]; if (e[k] > mx[k]) mx[k] = e[k]; } } }
const H = mx[1] - mn[1], toM = (e) => [(e[0] - (mn[0] + mx[0]) / 2) / H, (e[1] - mn[1]) / H, (e[2] - (mn[2] + mx[2]) / 2) / H]; // metres for a 1 m-tall base
const V = (i) => { const e = [0, 0, 0]; P.getElement(i, e); return toM(e); }, T = (i) => { const u = [0, 0]; UV.getElement(i, u); return [u[0] * Wd, u[1] * Hd]; };
const jj = [0, 0, 0, 0], ww = [0, 0, 0, 0];
const torso = (i) => { J.getElement(i, jj); Wt.getElement(i, ww); let s = 0; for (let k = 0; k < 4; k++) if (/^(Hips|Spine|Spine1|Spine2|LeftShoulder|RightShoulder)$/.test(jn[jj[k]])) s += ww[k]; return s; };
const isSkin = (o) => { const r = data[o], g = data[o + 1], b = data[o + 2], M = Math.max(r, g, b), m = Math.min(r, g, b); return r - b > 30 && r > g + 15 && (M - m) / Math.max(M, 1) > 0.2 && M > 90; };
const lum = (o) => 0.299 * data[o] + 0.587 * data[o + 1] + 0.114 * data[o + 2];
const tris = [];
for (let t = 0; t < idx.length; t += 3) {
  const v = [idx[t], idx[t + 1], idx[t + 2]], p = v.map(V), c = [0, 1, 2].map((k) => (p[0][k] + p[1][k] + p[2][k]) / 3);
  if (c[1] < 0.42 || c[1] > 0.78) continue; // waist .. shoulder
  if (c[2] > 0 && Math.abs(c[0]) < 0.08) continue; // front centre (open collar) is real skin
  // arms are skin-coloured for real: torso-weighted triangles only, EXCEPT the half-sleeve: above the sleeve hem (y 0.655, measured: below it the
  // arm-weighted texels are all skin, above it skin and cloth texels interleave = Tripo's blotches round the armpit) everything off the neck is shirt
  const sleeve = c[1] >= 0.655 && Math.abs(c[0]) >= 0.06;
  if (!sleeve && (c[1] > 0.71 || v.reduce((s, q) => s + torso(q), 0) / 3 < 0.5)) continue;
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
// 2 Dec fix: the runtime recolour (src/charVariants.js, rider) only tints LIGHT, near-grey texels (sat < 0.085..0.16, lum > 0.50..0.64).
// Reference = shirt texels in the same triangles that the shader fully tints; every texel the shader would NOT tint (skin-hued, or pale-pink / off-grey
// leftovers) is set to that reference colour at a luminance kept inside the reference texels' own range, so every variant tint covers it. Dark folds stay.
const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const satOf = (o) => { const M = Math.max(data[o], data[o + 1], data[o + 2]), m = Math.min(data[o], data[o + 1], data[o + 2]); return (M - m) / Math.max(M, 1); };
const tintW = (o) => (1 - sm(0.085, 0.16, satOf(o))) * sm(0.50 * 255, 0.64 * 255, lum(o));
const all = skinPx.concat(shirt), ref = all.filter((o) => tintW(o) > 0.97);
const med = (k) => { const a = ref.map((o) => data[o + k]).sort((x, y) => x - y); return a[a.length >> 1]; };
const base = [med(0), med(1), med(2)], bl = 0.299 * base[0] + 0.587 * base[1] + 0.114 * base[2];
const rl = ref.map(lum).sort((x, y) => x - y), lo = Math.max(rl[Math.floor(rl.length * 0.1)], 0.66 * 255), hi = rl[Math.floor(rl.length * 0.9)];
const bad = all.filter((o) => tintW(o) < 0.97 && (isSkin(o) || (lum(o) > 0.42 * 255 && satOf(o) > 0.085)) && data[o + 2] - data[o] < 18); // blue = trousers (own tint), left alone // skin-hued, or a pale texel the tint misses; dark seams/folds are left alone
for (const o of bad) { const L = Math.min(hi, Math.max(lo, lum(o) < 0.5 * 255 ? lo : lum(o))), k = L / bl; for (let q = 0; q < 3; q++) data[o + q] = Math.min(255, Math.round(base[q] * k)); }
console.log(`${inA}: ${tris.length} torso side/back triangles, ${bad.length} untinted texels (${skinPx.length} skin-hued) repainted to shirt rgb(${base}) (lum ${bl.toFixed(0)}), ref ${ref.length}, lum ${lo.toFixed(0)}..${hi.toFixed(0)}`);
tex.setImage(new Uint8Array(await sharp(data, { raw: { width: Wd, height: Hd, channels: ch } }).webp({ quality: 90 }).toBuffer())).setMimeType('image/webp');
await io.write(resolve(outA), doc);
