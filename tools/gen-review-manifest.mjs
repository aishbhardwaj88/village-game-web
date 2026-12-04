#!/usr/bin/env node
// 4 Dec: writes public/assets/review-models.json = every .glb under public/assets with a review group, for the ?models=1 review page (src/modelGallery.js).
// The page fetches this one file only on that URL; the normal game never reads it. Run by `npm run build` / `build:unchecked` through package.json; safe to run alone.
import { readdirSync, writeFileSync, readFileSync, existsSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = fileURLToPath(new URL('..', import.meta.url)), A = join(ROOT, 'public/assets'), OUT = join(A, 'review-models.json');
const CAST = /^(maa|pitaji|dada|dadi|brother|sister|sarpanch|postman|teacher|tvaunty|tvdaughter|tvuncle_sm|milkman|cyberboy|darzi|halwai|pehelwan|kulfiwala|sabziwala|nai|thief|bystander|chowkidar|kirana|parlour_didi|driverbase|riderbase|seatrider|autodriver|tractordriver)(_lo)?$/;
const ANIMAL = /^(cat|cow|dog|chicken|goat|horse|water_buffalo|bull_zebu|zebu_bull|snail_vine)$/;
const VEHICLE = /^(jeep_v2|scooter_.*|player_cycle_v2|icecream_cart.*|bull_cart|cycle_lowpoly|flying_pigeon|bullock_cart|puncture_v2)$/;
const PLANTISH = /^(acacia|bamboo|banana|cabbage|cattail|coconut|corn|date_palm|jalapeno|lotus|maize|radish|scarecrow|tomato|watermelon|water_lily|wheat|zinnia|flower_gazania|grass|shrub|mango|eggplant|jasmine|money_plant|planter|plant_in|pot_plant|potted|flower_pot|pot_flower|pot_med|pot_one|pot_plain|pot_pothos|anthurium|calathea|celandine|dandelion|dry_branches|nettle|tree_stump|stone_01)/;
function group(rel) {
  const parts = rel.split('/'), name = parts[parts.length - 1].replace(/\.glb$/, ''), dir = parts.slice(0, -1).join('/');
  if (/^(bys_|people_)/.test(name) || CAST.test(name) || /^models\/characters$/.test(dir) && /^(hero_|thief)/.test(name)) return 'people';
  if (ANIMAL.test(name) && !/snail/.test(name)) return 'animals';
  if (/^vehicles_/.test(dir) || VEHICLE.test(name)) return 'vehicles';
  if (/^(shop_models|models_vendors)$/.test(dir)) return 'shop';
  if (/^(models_nature|props_new|plants3d)$/.test(dir) || /^props_ph\/nature/.test(dir) || PLANTISH.test(name)) return 'plants';
  if (dir === 'models' && !/^(pot_|lamp_|lantern_|milestone|tap_|pump_|haystack|gobar|laundry|ceramic|painted_|rusted_|terracotta|material|rough|tv_cabinet|volleyball|paani|puncture|field_props|school_props|flower_stall)/.test(name)) return 'places';
  return 'props';
}
const out = [];
(function walk(d) { for (const f of readdirSync(d).sort()) { const p = join(d, f); if (statSync(p).isDirectory()) walk(p); else if (f.endsWith('.glb')) out.push({ p: relative(A, p).split('\\').join('/'), g: group(relative(A, p).split('\\').join('/')), kb: Math.round(statSync(p).size / 1024) }); } })(A);
const json = JSON.stringify({ models: out });
if (!existsSync(OUT) || readFileSync(OUT, 'utf8') !== json) writeFileSync(OUT, json);
const c = {}; for (const m of out) c[m.g] = (c[m.g] || 0) + 1;
console.log(`review-models.json: ${out.length} models`, JSON.stringify(c));
