#!/usr/bin/env node
/**
 * Shadow audit (Q6, 5 Dec). Static: scans src/**.js per object class and counts where castShadow / receiveShadow are set
 * (true, false, or an expression) and whether a contact-shadow helper is used. Prints one table and the totals of
 * "classes with no cast", "classes with no contact blob". Exit 1 if a REQUIRED class has no cast assignment at all.
 *   node tools/shadow-audit.mjs            (add --json for machine output)
 * Runtime numbers: traverse window.__dbgScene in the live game and count mesh.castShadow per top-level group.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = fileURLToPath(new URL('..', import.meta.url));
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? walk(path.join(d, e.name)) : e.name.endsWith('.js') ? [path.join(d, e.name)] : []);
const files = walk(path.join(ROOT, 'src')).map((f) => path.relative(ROOT, f));
const CLASSES = {
  'buildings/places': /^src\/(village|villageHouses|houseKit|houseExtras|temple|placeBatch|buildingKit|kit\/(houses|housesQuality|housesPlan|shopsPlace|shopsKit)|bazaar|school|mainRoadFrontage)\.js$/,
  'shops': /^src\/(shops|smallShops|newShops|milkCentre|kit\/shopsPlace)\.js$/,
  'compound walls/gates': /^src\/(mapCompoundWalls|mapGates|chaurahaEdges)\.js$/,
  'trees': /^src\/(trees|kit\/landTrees|vegetation)\.js$/,
  'plants': /^src\/(realPlants|cropCards|field|fieldProps)\.js$/,
  'props (placed/free/instanced)': /^src\/(props|freeProps|placedProps\w*|villageProps|villageFurniture2|kit\/(mapObjects|landProps|instancing|landInstancing)|farmSites|handPumps|haystacks|gobar|laundry\w*)\.js$/,
  'poles/lamps/wires': /^src\/(utilityPoles\w*|lanterns|lampPools|zeroMilestone)\.js$/,
  'vehicles (player/parked/roaming)': /^src\/(vehicles|vehicleModels|villageVehicles|roamingTraffic|busTrain|jeep|scooters|rideNooks|pilotVehicles|iceCreamCarts|propModels|vendorModels)\.js$/,
  'people': /^src\/(characters|staticPeople|womenBystanders|menBystanders|kidsBystanders|crowd|vehicleDrivers)\.js$/,
  'animals': /^src\/(animals|animalsExtra|zebuBull|birds)\.js$/,
  'slim assets': /^src\/(slimAssets|assetSlots)\.js$/,
};
const CONTACT = /createVehicleShadowSet|addStaticShadows|buildContactShadows|contactShadows/;
const rows = [], tot = { files: 0, castTrue: 0, castFalse: 0, castExpr: 0, recv: 0, contact: 0 };
for (const [cls, re] of Object.entries(CLASSES)) {
  const r = { cls, files: 0, castTrue: 0, castFalse: 0, castExpr: 0, recv: 0, contact: 0 };
  for (const f of files.filter((x) => re.test(x))) {
    const s = fs.readFileSync(path.join(ROOT, f), 'utf8'); r.files++;
    for (const m of s.matchAll(/\.castShadow\s*=\s*([^;,)}]+)/g)) { const v = m[1].trim(); if (v === 'true') r.castTrue++; else if (v === 'false') r.castFalse++; else r.castExpr++; }
    r.recv += (s.match(/\.receiveShadow\s*=\s*(true|!)/g) || []).length;
    if (CONTACT.test(s)) r.contact++;
  }
  rows.push(r); for (const k of Object.keys(tot)) tot[k] += r[k] || 0;
}
// Distance manager + edition numbers, so the audit says what actually reaches the shadow pass
const ed = fs.readFileSync(path.join(ROOT, 'src/edition.js'), 'utf8').split('web: Object.freeze')[1] || '';
const num = (k) => +((ed.match(new RegExp(k + ':\\s*([0-9.]+)')) || [])[1] || NaN);
const web = { shadowMapSize: num('shadowMapSize'), shadowExtent: num('shadowExtent'), shadowRadius: num('shadowRadius'), shadowMinCasterM: num('shadowMinCasterM') };
if (process.argv.includes('--json')) console.log(JSON.stringify({ rows, tot, web }, null, 1));
else {
  console.log('class'.padEnd(34) + 'files castTrue castFalse castExpr recv contactFiles');
  for (const r of rows) console.log(r.cls.padEnd(34) + [r.files, r.castTrue, r.castFalse, r.castExpr, r.recv, r.contact].map((x) => String(x).padStart(6)).join(' '));
  console.log('TOTAL'.padEnd(34) + [tot.files, tot.castTrue, tot.castFalse, tot.castExpr, tot.recv, tot.contact].map((x) => String(x).padStart(6)).join(' '));
  console.log('web preset:', JSON.stringify(web), '=> texel', (2 * web.shadowExtent / web.shadowMapSize).toFixed(3), 'm');
  const noCast = rows.filter((r) => r.files && !r.castTrue && !r.castExpr).map((r) => r.cls);
  const noBlob = rows.filter((r) => r.files && !r.contact).map((r) => r.cls);
  console.log('classes with no castShadow set in source:', noCast.join(', ') || 'none');
  console.log('classes with no contact blob helper in their files (distance manager blobs still apply):', noBlob.join(', ') || 'none');
}
const required = ['buildings/places', 'shops', 'trees', 'props (placed/free/instanced)', 'vehicles (player/parked/roaming)'];
const bad = rows.filter((r) => required.includes(r.cls) && !r.castTrue && !r.castExpr);
process.exit(bad.length ? 1 : 0);
