#!/usr/bin/env node
/** 3 Dec (art director: no bright pure white clothing anywhere, off-white only). Scans the character / people source files in src/ for colour literals lighter than #dcd6c6
 *  (hex strings '#rrggbb' and numbers 0xrrggbb) and exits 1 when any is found.
 *  Rule: luma (0.299 R + 0.587 G + 0.114 B on the sRGB bytes) above #dcd6c6's 214.0 + 0.5 AND min channel >= 150 (so saturated yellows / reds are not "white").
 *  Exempt: a line carrying `white-ok` (say why in the comment), a line that names eye / teeth / tooth / sclera / specular / shadow, and a `color: 0xffffff` that sits with `vertexColors`
 *  (the plain multiplier of the per-vertex colours, the colours themselves are what is linted). Runtime also clamps: src/characterLight.js clampCloth + the albedo cap.
 *  node tools/white-lint.mjs [file ...] */
import fs from 'fs';
import path from 'path';
const LIMIT = 0.299 * 0xdc + 0.587 * 0xd6 + 0.114 * 0xc6 + 0.5;
const DEFAULT = /^(characters|charVariants|characterLight|vehicleDrivers|compareVehicles|crowd|menBystanders|womenBystanders|kidsBystanders|staticPeople|npc)\.js$/; // people files only: shop goods, walls and awnings are not cloth on a person (other files: pass them as arguments)
const files = process.argv.slice(2).length ? process.argv.slice(2) : fs.readdirSync('src').filter((f) => DEFAULT.test(f)).map((f) => path.join('src', f));
const re = /(?:#([0-9a-fA-F]{6})\b)|(?:0x([0-9a-fA-F]{6})\b)/g;
let bad = 0, scanned = 0;
// 3 Dec: two cases the first version missed. (1) shop goods that are pale cartons/packs of medicine: only the lines of the medicine packs are linted in shopGoods.js / shopItems.js
// (salt, milk and sugar packs are legitimately lighter printed goods). (2) a people material that skips the shader albedo cap: staticPeople.js must call capClothAlbedo.
const MED = /med\(|PARACET|VITAMIN|TABLET|MINI\.strip/;
const extra = process.argv.slice(2).length ? [] : [['src/shopGoods.js', MED], ['src/shopItems.js', MED]];
const needCap = process.argv.slice(2).length ? [] : [['src/staticPeople.js', /capClothAlbedo\(instMat/], ['src/kidsBystanders.js', /applyCharLight/], ['src/menBystanders.js', /applyCharLight/], ['src/womenBystanders.js', /applyCharLight/]];
for (const [f, rx] of needCap) if (fs.existsSync(f) && !rx.test(fs.readFileSync(f, 'utf8'))) { bad++; console.log(`${f}: people material has no albedo cap (${rx})`); }
const jobs = [...files.map((f) => [f, null]), ...extra];
for (const [f, only] of jobs) {
  if (!fs.existsSync(f)) continue; scanned++;
  fs.readFileSync(f, 'utf8').split('\n').forEach((line, i) => {
    if (only && !only.test(line)) return;
    if (/white-ok/.test(line) || /eye|teeth|tooth|sclera|specular|shadow/i.test(line) || (/0xffffff/i.test(line) && /vertexColors/.test(line))) return;
    const code = line.replace(/\/\/.*$/, (m) => (/[#0]x?[0-9a-fA-F]{6}/.test(m) ? '' : m)); // colours that only appear in a trailing comment are history, not code
    let m; re.lastIndex = 0;
    while ((m = re.exec(code))) {
      const h = m[1] || m[2], r = parseInt(h.slice(0, 2), 16), g = parseInt(h.slice(2, 4), 16), b = parseInt(h.slice(4, 6), 16), l = 0.299 * r + 0.587 * g + 0.114 * b;
      if (l > LIMIT && Math.min(r, g, b) >= 150) { bad++; console.log(`${f}:${i + 1}: ${m[0]} luma ${l.toFixed(0)} > ${LIMIT.toFixed(0)}  ${line.trim().slice(0, 110)}`); }
    }
  });
}
console.log(bad ? `FAIL: ${bad} colour literal(s) lighter than #dcd6c6 in ${scanned} files` : `ok: no colour literal lighter than #dcd6c6 in ${scanned} files`);

// 4 Dec (art director: white INSIDE shops is too bright, off-white only). Shop pass: every shop interior / stock file, colour literals (hex strings, 0x numbers, rgb()/rgba() canvas fills)
// must be no lighter than #d8d2c2 (luma 209.97, same min-channel >= 150 "is it white-ish" test). 0xffffff as a NUMBER is the identity multiplier of a textured / vertex-coloured material
// and is allowed only because those materials carry the shader cap (src/shopAlbedoCap.js, checked below); '#ffffff' strings and rgba(255,...) canvas fills are not allowed.
// A line carrying `white-ok` is exempt (exterior wall tint / signboard, say why). Run alone: node tools/white-lint.mjs --shops
export function shopLint() {
  const SHOP_FILES = ['src/kit/shopsKit.js', 'src/kit/shopsStock.js', 'src/kit/shopsPlace.js', 'src/shopItems.js', 'src/shopGoods.js', 'src/shopModels.js', 'src/bazaar.js', 'src/smallShops.js'];
  const SL = 0.299 * 0xd8 + 0.587 * 0xd2 + 0.114 * 0xc2 + 0.5;
  const NEED_CAP = [['src/shopItems.js', /capShopAlbedo\(realMat/], ['src/shopGoods.js', /capShopAlbedo\(material/], ['src/smallShops.js', /capShopAlbedo\(new THREE\.MeshStandardMaterial/]];
  let n = 0, sc = 0;
  for (const [f, rx] of NEED_CAP) if (fs.existsSync(f) && !rx.test(fs.readFileSync(f, 'utf8'))) { n++; console.log(`${f}: shop atlas material has no shop albedo cap (${rx})`); }
  const rx2 = /(?:#([0-9a-fA-F]{6})\b)|(?:\b0x([0-9a-fA-F]{6})\b)|(?:rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+))/g;
  for (const f of SHOP_FILES) {
    if (!fs.existsSync(f)) continue; sc++;
    fs.readFileSync(f, 'utf8').split('\n').forEach((line, i) => {
      if (/white-ok/.test(line)) return;
      const cm = line.match(/\s\/\/\s/), code = cm ? line.slice(0, cm.index) : line; // trailing comment = history, not code
      let m; rx2.lastIndex = 0;
      while ((m = rx2.exec(code))) {
        let r, g, b;
        if (m[3] !== undefined) { r = +m[3]; g = +m[4]; b = +m[5]; } else { const h = m[1] || m[2]; if (m[2] && h.toLowerCase() === 'ffffff') continue; r = parseInt(h.slice(0, 2), 16); g = parseInt(h.slice(2, 4), 16); b = parseInt(h.slice(4, 6), 16); }
        const l = 0.299 * r + 0.587 * g + 0.114 * b;
        if (l > SL && Math.min(r, g, b) >= 150) { n++; console.log(`${f}:${i + 1}: ${m[0]} luma ${l.toFixed(0)} > ${SL.toFixed(0)} (shop cap #d8d2c2)  ${line.trim().slice(0, 100)}`); }
      }
    });
  }
  console.log(n ? `FAIL: ${n} shop colour(s) lighter than #d8d2c2 in ${sc} files` : `ok: no shop colour literal lighter than #d8d2c2 in ${sc} files`);
  return n;
}
const shopBad = shopLint();
process.exit(bad || shopBad ? 1 : 0);
