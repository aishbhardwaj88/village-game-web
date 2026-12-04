/** 3 Dec: atlas cleanup for the shop-people lo copies. The bys_* atlas is a patchwork of tiny islands (cream cloth, skin, dark hair/shoe bits side by side); the full
 *  15k mesh gives every triangle its own speck so it reads clean, but a 2-3k lo triangle spans several islands and smears skin onto cloth (and cloth onto legs).
 *  Fix at texture level: rasterise the ORIGINAL mesh into uv space to learn what body part each texel belongs to (height, bone weights), then in every texel
 *  that should be cloth (or skin) replace off-class texels with the blurred in-class neighbourhood. Head, hands, feet are left alone. Lightest cloth stays as authored.
 *  cleanAtlas(doc, key) edits the base colour texture in place; returns { fixed, total }. */
import sharp from 'sharp';
const S = 1024;
// zone rules per base: y bands (0 = feet, 1 = crown) for [from, to, class]; class 'c' cloth, 's' skin
const BANDS = {
  m35: [[0.05, 0.50, 'c'], [0.50, 0.82, 'c']], m55: [[0.05, 0.50, 'c'], [0.50, 0.82, 'c']],
  w35: [[0.03, 0.82, 'c']], w50: [[0.03, 0.82, 'c']],
  boy10: [[0.05, 0.29, 's'], [0.29, 0.43, 'c'], [0.43, 0.82, 'c']], 
};
export async function cleanAtlas(doc, key, joints) {
  const root = doc.getRoot(), prim = root.listMeshes()[0].listPrimitives()[0], tex = prim.getMaterial().getBaseColorTexture();
  const raw = await sharp(Buffer.from(tex.getImage())).resize(S, S).ensureAlpha().raw().toBuffer(), px = new Float32Array(S * S * 3);
  for (let i = 0; i < S * S; i++) for (let c = 0; c < 3; c++) px[i * 3 + c] = raw[i * 4 + c] / 255;
  const P = prim.getAttribute('POSITION'), U = prim.getAttribute('TEXCOORD_0'), J = prim.getAttribute('JOINTS_0'), W = prim.getAttribute('WEIGHTS_0'), idx = prim.getIndices().getArray();
  const names = joints, n = P.getCount(), v = [0, 0, 0], pos = [], uvs = [], part = [];
  let mn = 1e9, mx = -1e9; for (let i = 0; i < n; i++) { P.getElement(i, v); pos.push(v[1]); mn = Math.min(mn, v[1]); mx = Math.max(mx, v[1]); }
  const kind = (nm) => /Head|Neck/.test(nm) ? 'h' : /ForeArm|Hand/.test(nm) ? 'f' : /Arm$|Shoulder/.test(nm) ? 'a' : /Foot|Toe/.test(nm) ? 'x' : 'b';
  for (let i = 0; i < n; i++) { const j = [], w = []; J.getElement(i, j); W.getElement(i, w); const f = { h: 0, f: 0, a: 0, x: 0, b: 0 }; for (let k = 0; k < 4; k++) f[kind(names[j[k]] || '')] += w[k]; part.push(f); const u = [0, 0]; U.getElement(i, u); uvs.push(u); }
  const Y = new Float32Array(S * S).fill(-1), Z = new Uint8Array(S * S); // zone: 0 none, 1 head, 2 forearm/hand, 3 upper arm, 4 foot, 5 body
  for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t], b = idx[t + 1], c = idx[t + 2], xs = [a, b, c].map((i) => uvs[i][0] * S), ys = [a, b, c].map((i) => uvs[i][1] * S);
    const x0 = Math.max(0, Math.floor(Math.min(...xs)) - 2), x1 = Math.min(S - 1, Math.ceil(Math.max(...xs)) + 2), y0 = Math.max(0, Math.floor(Math.min(...ys)) - 2), y1 = Math.min(S - 1, Math.ceil(Math.max(...ys)) + 2);
    const d = (xs[1] - xs[0]) * (ys[2] - ys[0]) - (xs[2] - xs[0]) * (ys[1] - ys[0]); if (Math.abs(d) < 1e-9) continue;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const px_ = x + 0.5, py = y + 0.5, l1 = ((px_ - xs[0]) * (ys[2] - ys[0]) - (xs[2] - xs[0]) * (py - ys[0])) / d, l2 = ((xs[1] - xs[0]) * (py - ys[0]) - (px_ - xs[0]) * (ys[1] - ys[0])) / d, l0 = 1 - l1 - l2;
      const e = -0.08; if (l0 < e || l1 < e || l2 < e) continue;
      const yy = (l0 * pos[a] + l1 * pos[b] + l2 * pos[c] - mn) / (mx - mn), f = { h: 0, f: 0, a: 0, x: 0, b: 0 };
      for (const k of Object.keys(f)) f[k] = l0 * part[a][k] + l1 * part[b][k] + l2 * part[c][k];
      const z = f.h > 0.3 ? 1 : f.f > 0.3 ? 2 : f.x > 0.3 ? 4 : f.a > 0.3 ? 3 : 5, i = y * S + x;
      if (Z[i] === 0 || Z[i] === z) { Y[i] = yy; Z[i] = z; } else Z[i] = 255; // texel shared by two parts: leave alone
    }
  }
  const bands = BANDS[key] || []; // girl8: coloured frock, no cleaning (vertex colour only)
  const bandOf = (y, z) => { if (z === 3) return y > 0.66 ? 0 : -1; if (z !== 5) return -1; for (let k = 0; k < bands.length; k++) if (y >= bands[k][0] && y < bands[k][1]) return k; return -1; };
  const lumOf = (i) => { const r = px[i * 3] ** 0.4545, g = px[i * 3 + 1] ** 0.4545, b = px[i * 3 + 2] ** 0.4545; const mxv = Math.max(r, g, b), mnv = Math.min(r, g, b); return [(mxv - mnv) / Math.max(mxv, 0.001), 0.299 * r + 0.587 * g + 0.114 * b]; };
  const cls = (i) => { const [sat, lum] = lumOf(i); return sat > 0.2 && lum > 0.2 ? 's' : lum < 0.3 ? 'd' : 'c'; }; // skin-ish / dark / cloth-ish
  const B = new Int8Array(S * S).fill(-1), ok = new Uint8Array(S * S), want = new Array(S * S);
  let total = 0;
  for (let i = 0; i < S * S; i++) { if (Z[i] === 0 || Z[i] === 255) continue; const k = bandOf(Y[i], Z[i]); if (k < 0) continue; B[i] = k; const w = Z[i] === 3 ? 'c' : bands[k][2]; want[i] = w; const c = cls(i); ok[i] = w === 'c' ? (c === 'c' ? 1 : 0) : (c === 's' ? 1 : 0); total++; }
  // fill: normalised box blur of in-class texels (per wanted class), radius R, a few passes growing until covered
  let fixed = 0;
  for (const wc of ['c', 's']) for (let band = 0; band < bands.length + 1; band++) {
    const sel = (i) => B[i] >= 0 && want[i] === wc && (band === bands.length || B[i] === band) && Z[i] !== 3;
    const num = new Float32Array(S * S * 3), den = new Float32Array(S * S);
    for (let i = 0; i < S * S; i++) if (sel(i) && ok[i]) { den[i] = 1; for (let c = 0; c < 3; c++) num[i * 3 + c] = px[i * 3 + c]; }
    const R = 10, blur = (a, ch) => { const o = new Float32Array(S * S * ch), t = new Float32Array(S * S * ch); for (let y = 0; y < S; y++) for (let c = 0; c < ch; c++) { let s = 0; for (let x = -R; x <= R; x++) if (x >= 0 && x < S) s += a[(y * S + x) * ch + c]; for (let x = 0; x < S; x++) { t[(y * S + x) * ch + c] = s; const xo = x - R, xn = x + R + 1; if (xo >= 0) s -= a[(y * S + xo) * ch + c]; if (xn < S) s += a[(y * S + xn) * ch + c]; } }
      for (let x = 0; x < S; x++) for (let c = 0; c < ch; c++) { let s = 0; for (let y = -R; y <= R; y++) if (y >= 0 && y < S) s += t[(y * S + x) * ch + c]; for (let y = 0; y < S; y++) { o[(y * S + x) * ch + c] = s; const yo = y - R, yn = y + R + 1; if (yo >= 0) s -= t[(yo * S + x) * ch + c]; if (yn < S) s += t[(yn * S + x) * ch + c]; } } return o; };
    let bn = blur(num, 3), bd = blur(den, 1);
    for (let pass = 0; pass < 4; pass++) { // widen where a texel's neighbourhood had no in-class texel
      let miss = 0; for (let i = 0; i < S * S; i++) if (sel(i) && !ok[i] && bd[i] < 0.5) miss++;
      if (!miss) break; num.set(bn); den.set(bd); for (let i = 0; i < S * S; i++) if (den[i] > 0.02) { for (let c = 0; c < 3; c++) num[i * 3 + c] = bn[i * 3 + c] / bd[i]; den[i] = 1; } else { den[i] = 0; } bn = blur(num, 3); bd = blur(den, 1);
    }
    for (let i = 0; i < S * S; i++) if (sel(i) && !ok[i] && bd[i] > 0.02 && band < bands.length) { for (let c = 0; c < 3; c++) px[i * 3 + c] = bn[i * 3 + c] / bd[i]; fixed++; }
  }
  const out = Buffer.alloc(S * S * 4); for (let i = 0; i < S * S; i++) { for (let c = 0; c < 3; c++) out[i * 4 + c] = Math.round(Math.min(1, px[i * 3 + c]) * 255); out[i * 4 + 3] = 255; }
  tex.setImage(new Uint8Array(await sharp(out, { raw: { width: S, height: S, channels: 4 } }).webp({ quality: 90 }).toBuffer())); tex.setMimeType('image/webp');
  return { fixed, total, px, S };
}

/** Step 2: the lo triangles are too big for the atlas (their uv spans cross several islands and sample skin / cloth / hair garbage). Everything below the neck gets
 *  its colour from per-vertex COLOR_0 (sampled from the cleaned atlas, linear) and a vertex attribute _TEXW = 0 so the shader ignores the atlas there; the head
 *  keeps the atlas (face, hair) with _TEXW = 1. Vertices on the head / body border are split so each triangle belongs wholly to one class. */
import { CLOTH, clothVertices } from './people-atlas-flatten.mjs';
export function applyVertexColour(doc, px, S, joints, baseKey) {
  const prim = doc.getRoot().listMeshes()[0].listPrimitives()[0], n0 = prim.getAttribute('POSITION').getCount(), J = prim.getAttribute('JOINTS_0'), W = prim.getAttribute('WEIGHTS_0'), U = prim.getAttribute('TEXCOORD_0');
  const head = new Uint8Array(n0), j = [0, 0, 0, 0], w = [0, 0, 0, 0], u = [0, 0];
  for (let i = 0; i < n0; i++) { J.getElement(i, j); W.getElement(i, w); let h = 0; for (let k = 0; k < 4; k++) if (/Head|Neck/.test(joints[j[k]] || '') && !/Shoulder/.test(joints[j[k]])) h += w[k]; head[i] = h > 0.5 ? 1 : 0; }
  const idx = prim.getIndices().getArray(), key = new Map(), src = [], cls = [], out = new Uint32Array(idx.length);
  for (let t = 0; t < idx.length; t += 3) {
    const tc = head[idx[t]] + head[idx[t + 1]] + head[idx[t + 2]] >= 2 ? 1 : 0;
    for (let k = 0; k < 3; k++) { const i = idx[t + k], kk = i * 2 + tc; let o = key.get(kk); if (o === undefined) { o = src.length; key.set(kk, o); src.push(i); cls.push(tc); } out[t + k] = o; }
  }
  // 4 Dec: cloth vertices (torso / legs inside the base's cloth band, sleeves above the arm line) take the flat cloth colour of tools/people-atlas-flatten.mjs directly: a 7x7 average at a vertex that sits on an
  // island border pulled skin / dark / cream in and showed as an isolated speckle. Skin vertices still sample the atlas.
  const clothV = baseKey ? clothVertices(doc, baseKey, joints) : new Uint8Array(n0), isCloth = (i) => clothV[i] === 1;
  const m = src.length, lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4), col = new Float32Array(m * 3), tw = new Float32Array(m);
  for (let a = 0; a < m; a++) {
    tw[a] = cls[a];
    if (cls[a]) { col.set([1, 1, 1], a * 3); continue; }
    if (isCloth(src[a])) { col.set([lin(CLOTH[0] / 255), lin(CLOTH[1] / 255), lin(CLOTH[2] / 255)], a * 3); continue; }
    U.getElement(src[a], u); const cx = Math.min(S - 1, Math.max(0, Math.round(u[0] * S))), cy = Math.min(S - 1, Math.max(0, Math.round(u[1] * S))); let r = 0, g = 0, b = 0, c = 0;
    for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) { const x = cx + dx, y = cy + dy; if (x < 0 || y < 0 || x >= S || y >= S) continue; const q = (y * S + x) * 3; r += px[q]; g += px[q + 1]; b += px[q + 2]; c++; }
    col.set([lin(r / c), lin(g / c), lin(b / c)], a * 3);
  }
  for (const sem of prim.listSemantics()) {
    const acc = prim.getAttribute(sem), ncomp = acc.getElementSize(), s = acc.getArray(), o = new s.constructor(m * ncomp);
    for (let a = 0; a < m; a++) for (let c = 0; c < ncomp; c++) o[a * ncomp + c] = s[src[a] * ncomp + c];
    acc.setArray(o);
  }
  const buf = doc.getRoot().listBuffers()[0];
  prim.setAttribute('COLOR_0', doc.createAccessor().setType('VEC3').setArray(col).setBuffer(buf));
  prim.setAttribute('_TEXW', doc.createAccessor().setType('SCALAR').setArray(tw).setBuffer(buf));
  prim.getIndices().setArray(m > 65535 ? out : new Uint16Array(out));
  return m;
}
