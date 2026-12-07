// Dogs are 2x (her order 7 Dec, BUG_BASH row 2). Static check of every dog spawner's size number; fails if any is back to the old small value.
// Spawners: real dog scan len (realAnimals.js: street dogs animals.js createDogPack, sleeping dogs roadEvents.js, the cyclist-chase dog cyclistEvents.js x DOG.SCALE),
// slim yard dogs (slimAssets.js SIZES 'dog', slimZoneYards.js), the family dog (playerPet.js). Usage: node tools/dog-size-check.mjs
import fs from 'node:fs';
const t = (f) => fs.readFileSync(new URL('../src/' + f, import.meta.url), 'utf8');
const fails = [], need = (ok, m) => { if (!ok) fails.push(m); };
const len = Number(/dog: \{ file: 'animals\/dog', yaw: 0, len: ([\d.]+)/.exec(t('realAnimals.js'))?.[1]);
need(len >= 1.8, `realAnimals.js dog len ${len} < 1.8 (street dogs, sleeping road dogs, cyclist chase dog)`);
const sc = Number(/SCALE: ([\d.]+)/.exec(t('dogFollow.js'))?.[1]);
need(len * sc >= 2.5, `chase dog ${len} x ${sc} = ${(len * sc).toFixed(2)} m < 2.5 m (was 1.26)`);
need(/scale: 2,/.test(t('cyclistEvents.js')), 'cyclistEvents.js follower no longer scale: 2');
const slim = Number(/\['dog', \{ h: ([\d.]+) \}\]/.exec(t('slimAssets.js'))?.[1]);
need(slim >= 1.1, `slimAssets.js dog h ${slim} < 1.1 (yard dogs in slimZoneYards.js)`);
const pet = Number(/DOG_H = ([\d.]+)/.exec(t('playerPet.js'))?.[1]);
need(pet >= 0.72, `playerPet.js DOG_H ${pet} < 0.72`);
need(Number(/DOG_FOOTPRINT_RADIUS = ([\d.]+)/.exec(t('animals.js'))?.[1]) >= 0.8, 'animals.js DOG_FOOTPRINT_RADIUS < 0.8');
need(Number(/dog: ([\d.]+)/.exec(/RE_RADII = \{[^}]*\}/.exec(t('roadEvents.js'))[0])?.[1]) >= 0.9, 'roadEvents.js RE_RADII.dog < 0.9');
if (fails.length) { console.error('dog-size FAIL\n - ' + fails.join('\n - ')); process.exit(1); }
console.log(`dog-size OK: scan ${len} m, chase dog ${(len * sc).toFixed(2)} m, yard dogs ${slim} m tall, family dog ${pet} m`);
