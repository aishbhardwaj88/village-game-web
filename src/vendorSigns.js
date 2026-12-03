/**
 * Vendor cart signage (stage 4, 3 Dec 2026): our own hand-painted village boards for the Sketchfab CC BY carts in
 * public/assets/models_vendors/. The author posters, brand names, price tags and phone numbers were cut out of each
 * model (sign faces split into materials named SIGN_wide / SIGN_banner / SIGN_plain / SIGN_strip / SIGN_solid, UVs 0..1 per
 * board); this file paints those boards in code, so no image is downloaded. One small canvas texture per (wording, kind),
 * shared by every cart that uses that wording. Painted-board rule (CLAUDE.md section 7) through src/signPaint.js
 * drawBilingual: Hindi bold on line 1, English smaller (60-70% cap height) on line 2, same dark paint for both.
 */
import * as THREE from 'three';
import { drawBilingual, clearSignLayoutCache } from './signPaint.js';

export const SIGN_THEMES = {
  kulfi: { hi: 'कुल्फी', en: 'Ice Cream', board: '#f3e3b2', fg: '#4a1a10', trim: '#b8452a', flags: ['#c2452d', '#f0b84a', '#3f8f7a'] },
  panipuri: { hi: 'पानी पूरी', en: 'Pani Puri', board: '#f5e8b8', fg: '#2c3512', trim: '#3f7d3a', flags: ['#e0892f', '#3f7d3a', '#f1d268'] },
  bhel: { hi: 'भेल पूरी', en: 'Bhel Puri', board: '#f6e6b0', fg: '#4a1d10', trim: '#a8362a', flags: ['#a8362a', '#f0b84a', '#4a8a4a'] },
  chaat: { hi: 'चाट', en: 'Chaat', board: '#f4dd8e', fg: '#3b1b14', trim: '#7a2b1e', flags: ['#d9552b', '#f0b84a', '#7a2b1e'] },
  phal: { hi: 'फल', en: 'Fruit', board: '#efe4b4', fg: '#2d3a16', trim: '#4f7d33', flags: ['#d9552b', '#e6b73a', '#4f7d33'] },
};
// canvas size per board kind (the GLB UVs were cut to these shapes: wide 4:1, banner 6.4:1, plain 2:1)
const SIZES = { wide: [512, 128], banner: [512, 80], plain: [256, 128], strip: [256, 32], solid: [64, 64], window: [256, 192] };
const cache = new Map(); // `${theme}|${kind}` -> { mat, paint }
let fontsReady = false;

function ink(ctx, th, w, h) {
  ctx.fillStyle = th.board; ctx.fillRect(0, 0, w, h);
  let s = 11; const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  for (let i = 0; i < 40; i++) { ctx.fillStyle = `rgba(110,92,64,${0.03 + r() * 0.04})`; ctx.fillRect(r() * w, r() * h, 12 + r() * w * 0.2, 1 + r() * 2); } // brush streaks, kept faint
  const m = Math.max(3, h * 0.06);
  ctx.strokeStyle = th.trim; ctx.lineWidth = Math.max(3, h * 0.07); ctx.strokeRect(m, m, w - 2 * m, h - 2 * m);
}

function paintKind(kind, th) {
  const [w, h] = SIZES[kind]; const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const ctx = cv.getContext('2d');
  if (kind === 'strip') {
    ctx.fillStyle = th.board; ctx.fillRect(0, 0, w, h); const n = 16, pw = w / n;
    for (let i = 0; i < n; i++) { ctx.fillStyle = th.flags[i % th.flags.length]; ctx.beginPath(); ctx.moveTo(i * pw, 0); ctx.lineTo((i + 1) * pw, 0); ctx.lineTo(i * pw + pw / 2, h * 0.95); ctx.closePath(); ctx.fill(); }
  } else if (kind === 'window') { // painted counter display: wooden frame, a glass front with trays of snacks, no lettering
    ctx.fillStyle = '#6a3a22'; ctx.fillRect(0, 0, w, h); ctx.fillStyle = '#efe3c2'; ctx.fillRect(10, 10, w - 20, h - 20);
    ctx.fillStyle = '#d6c9a4'; ctx.fillRect(10, h / 2 - 3, w - 20, 6);
    let s = 3; const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    for (let row = 0; row < 2; row++) for (let col = 0; col < 3; col++) {
      const x0 = 20 + col * 74, y0 = 22 + row * 80; ctx.fillStyle = '#b9b7ad'; ctx.fillRect(x0, y0 + 46, 66, 14); // steel tray
      for (let k = 0; k < 11; k++) { ctx.fillStyle = th.flags[(row + col + k) % th.flags.length]; ctx.beginPath(); ctx.arc(x0 + 8 + r() * 50, y0 + 38 - r() * 16, 7 + r() * 3, 0, 6.3); ctx.fill(); }
    }
  } else if (kind === 'solid') {
    ink(ctx, th, w, h);
  } else {
    ink(ctx, th, w, h);
    const pad = h * 0.14;
    drawBilingual(ctx, th.hi, th.en, { x: w / 2, y: pad, w: w * (kind === 'plain' ? 0.82 : 0.62), h: h - 2 * pad, fg: th.fg, fillFraction: 0.96, gapFraction: 0.06 });
  }
  return cv;
}

/** Shared material for one SIGN_<kind> slot of one wording theme. Painted at once with fallback fonts, repainted when Noto is loaded. */
export function signMaterial(themeKey, kind) {
  const key = `${themeKey}|${kind}`; let e = cache.get(key); if (e) return e.mat;
  const th = SIGN_THEMES[themeKey]; const cv = paintKind(kind, th);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; tex.flipY = false; // glTF UVs: v = 0 at the top
  const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.92, metalness: 0 }); mat.name = `vendor_sign_${themeKey}_${kind}`;
  e = { mat, tex, th, kind }; cache.set(key, e);
  if (fontsReady) return mat;
  return mat;
}

/** Repaint every sign once the Hindi font has loaded (call once; safe to call early). */
export async function vendorSignsFontsReady() {
  try { await document.fonts.load('700 40px "Noto Sans Devanagari"'); await document.fonts.ready; } catch { /* system font */ }
  fontsReady = true; clearSignLayoutCache();
  for (const e of cache.values()) { const cv = paintKind(e.kind, e.th); const ctx = e.tex.image.getContext('2d'); ctx.clearRect(0, 0, cv.width, cv.height); ctx.drawImage(cv, 0, 0); e.tex.needsUpdate = true; }
}

/** Swap every SIGN_* material under `root` for the shared painted one. Returns the number of meshes swapped. */
export function applyVendorSigns(root, themeKey) {
  let n = 0;
  root.traverse((o) => {
    if (!o.isMesh || !o.material || Array.isArray(o.material) || !o.material.name.startsWith('SIGN_')) return;
    o.material = signMaterial(themeKey, o.material.name.slice(5)); n++;
  });
  return n;
}
