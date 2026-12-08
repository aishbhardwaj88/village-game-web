/**
 * 8 Dec (BUG_BASH row 33): WHERE EACH MAIN (HERO) CHARACTER STANDS. Pure data, node-safe (tools/hero-placement-check.mjs reads it).
 * Every hero here is a real GLB in public/assets/models; src/heroCast.js puts a container at each spot, registers a character slot with
 * the file (src/characterLOD.js loads it only when the player is within ~90 m, nearest first) and shows the one-time name card.
 *
 * A spot is an ANCHOR plus a local offset: { at: anchor id | 'rect:<shopRects key prefix>', lx, lz, dry }.
 *  - anchor: world = localPt(anchor, lx, lz) (src/anchors.js), facing = anchor.ry + dry (local +z = the place's front)
 *  - rect:   a shop / cart / kiosk from src/layout/shopRects.json (centre cx, cz, yaw ry, width w, depth d): world = rect centre + (lx, lz) turned by ry
 *  - point:  an absolute world point from another module's constant (KIRANA_POSITION, the M3 counter), with an optional yaw
 * Heroes that are NOT here and why: see NOT_PLACED below (written to docs/WORLD.md and tools/hero-placement-check.mjs).
 * Heroes already placed by src/main.js (scripted NPC slots: Maa, Dada, Pitaji, Dadi, Postman, Teacher, Sister, Halwai) are listed in EXISTING_HEROES.
 * The Chowkidar (own agent) is never touched here.
 */
import { ANCHORS } from './anchors.js';
import SHOP_RECTS from './layout/shopRects.json' with { type: 'json' };
import { bazaarUnitCx, BAZAAR_FRONT_Z, bazaarXZ } from './bazaar.js';

/** one entry per newly placed hero. role = what he / she does (shown on the name card), guess: true = the docs give no place, written to docs/NEEDS_YOU.md */
export const HERO_CAST = [
  { key: 'sarpanch', en: 'Sarpanch', hi: 'सरपंच', role: 'Village head', roleHi: 'गाँव के मुखिया', h: 1.73, at: 'yard_panchayat', lx: -0.5, lz: 14, dry: 0, why: 'the Panchayat Bhawan (STORY: gathers with the family; village head)', guess: false },
  { key: 'tvuncle_sm', en: 'TV Uncle', hi: 'टीवी अंकल', role: 'Never misses the news', roleHi: 'समाचार कभी नहीं छोड़ते', h: 1.72, at: 'yard_tvhouse', lx: -2.2, lz: 9, dry: 0, why: 'the TV house (map place yard_tvhouse)', guess: true },
  { key: 'tvaunty', en: 'Aunty ji', hi: 'आंटी जी', role: 'Knows everyone\'s news', roleHi: 'सबकी खबर रखती हैं', h: 1.6, at: 'yard_tvhouse', lx: 0.2, lz: 9, dry: 0, why: 'the TV house, gossip aunty (compare scene "Gossip Aunty")', guess: true },
  { key: 'tvdaughter', en: 'Aunty\'s daughter', hi: 'आंटी की बेटी', role: 'Plays outside the TV house', roleHi: 'टीवी वाले घर के बाहर खेलती है', h: 1.33, at: 'yard_tvhouse', lx: 2.2, lz: 9, dry: 0, why: 'the TV house, with her mother', guess: true },
  { key: 'milkman', en: 'Doodhwala', hi: 'दूधवाला', role: 'Brings fresh milk', roleHi: 'ताज़ा दूध लाता है', h: 1.65, at: 'yard_dairy', lx: -0.5, lz: 4.5, dry: 0, why: 'the dairy yard (yard_dairy)', guess: true },
  { key: 'pehelwan', en: 'Pehelwan', hi: 'पहलवान', role: 'Village wrestler', roleHi: 'गाँव के पहलवान', h: 1.88, at: 'yard_akhada', lx: 0, lz: 12.5, dry: 0, why: 'the akhada (wrestling ground, yard_akhada)', guess: false },
  { key: 'kulfiwala', en: 'Kulfiwala', hi: 'कुल्फीवाला', role: 'Sells kulfi', roleHi: 'कुल्फी बेचता है', h: 1.7, at: 'rect:new_cart | Kulfi cart@588.7,26.93', lx: 1.6, lz: -2.1, dry: 0, why: 'the kulfi cart near the chowk (MISSIONS_PLAN side job 3)', guess: false },
  { key: 'sabziwala', en: 'Sabziwala', hi: 'सब्ज़ीवाला', role: 'Sells vegetables', roleHi: 'सब्ज़ी बेचता है', h: 1.7, at: 'rect:new_Vegetable cart | Vegetable cart@674.99,14.17', lx: 2.3, lz: -0.3, dry: 0, why: 'a vegetable cart on the east arm (src/jobs sabzi weighing)', guess: true },
  { key: 'nai', en: 'Nai', hi: 'नाई', role: 'The village barber', roleHi: 'गाँव का नाई', h: 1.72, at: 'rect:new_Barber shop | Barber shop@622.6,-40.1', lx: 3.5, lz: 2.7, dry: 0, why: 'the Barber Shop in the bazaar', guess: false },
  { key: 'darzi', en: 'Darzi', hi: 'दर्ज़ी', role: 'Stitched Dada\'s kurta', roleHi: 'दादा का कुर्ता सिला', h: 1.6, at: 'rect:new_Tailor | Tailor@611.2,-97.9', lx: -3.5, lz: 2.2, dry: 0, why: 'the bazaar tailor (STORY M5: the darzi)', guess: false },
  { key: 'kirana', en: 'Kirana shopkeeper', hi: 'किराना दुकानदार', role: 'Buys the village\'s wheat', roleHi: 'गाँव का गेहूँ खरीदता है', h: 1.65, at: 'point:kirana', lx: 0, lz: 1.5, dry: Math.PI, why: 'the kirana counter (STORY M3: sell wheat at the kirana)', guess: false },
  { key: 'cyberboy', en: 'Cyber boy', hi: 'साइबर बॉय', role: 'Mobile and cyber shop', roleHi: 'मोबाइल और साइबर दुकान', h: 1.7, at: 'rect:new_Mobile shop | Mobile shop@564.9,-46.4', lx: -3.5, lz: 2.4, dry: 0, why: 'the Mobile shop in the bazaar (bazaar unit "mobile and cyber")', guess: false },
  { key: 'parlour_didi', en: 'Parlour Didi', hi: 'पार्लर दीदी', role: 'Runs the beauty parlour', roleHi: 'ब्यूटी पार्लर चलाती हैं', h: 1.7, at: 'rect:new_Beauty parlour | Beauty parlour@603.2,-76.3', lx: 3.5, lz: 2.4, dry: 0, why: 'the Beauty parlour in the bazaar', guess: false },
  { key: 'bystander', en: 'Villager', hi: 'गाँव वाला', role: 'Watches the chowk', roleHi: 'चौक पर नज़र रखता है', h: 1.7, at: 'chowk', lx: -11, lz: 12, dry: 0, why: 'the chowk (STORY M6: a bystander along the chowk / frontage)', guess: true },
];

/** a hero is the only figure within this many metres of his spot: generic people (any role) inside it are retired (src/staticPeople.js retirePeopleNear); tools/hero-placement-check.mjs fails on any within HERO_CLEAR_CHECK_M */
export const HERO_CLEAR_M = 4, HERO_CLEAR_CHECK_M = 3;

/** heroes that exist as a GLB but are deliberately not placed (reason shown in the report, docs/WORLD.md and the check) */
export const NOT_PLACED = {
  chowkidar: 'owned by the Chowkidar agent (main gate)',
  brother: 'is the player (PLAY_FILES in src/main.js: you play as Bhai); he is never an NPC',
  thief: 'the Rascal carries a stolen mango sack: hard rule "No stealing", parked',
  hero_man: 'review reference only (compare scene), licence UNKNOWN in docs/LICENCES.md, parked',
  hero_woman: 'review reference only (compare scene), licence UNKNOWN in docs/LICENCES.md, parked',
};

/** heroes already placed by src/main.js as scripted NPC slots (name, file, where the scripts stand them); kept so the check lists the whole cast */
export const EXISTING_HEROES = ['maa', 'dada', 'pitaji', 'dadi', 'postman', 'teacher', 'sister', 'halwai'];

const rectByKey = (k) => { const e = Object.entries(SHOP_RECTS.rects).find(([name]) => name === k || name.startsWith(k)); if (!e) throw new Error(`heroCastData: no shop rect "${k}"`); return e[1]; };

/** world { x, z, ry } of one cast entry */
export function heroSpot(e) {
  if (e.at === 'point:kirana') { // the M3 kirana counter (src/wheatErrand.js KIRANA_AT = bazaar unit 1, 1.5 m out from the counter), 1.4 m along the row from where the player stands, facing the counter
    const p = bazaarXZ(bazaarUnitCx(0) + 1.4 + e.lx, BAZAAR_FRONT_Z - 1.5 - e.lz), q = bazaarXZ(bazaarUnitCx(0) + 1.4 + e.lx, BAZAAR_FRONT_Z);
    const k = bazaarXZ(bazaarUnitCx(0), BAZAAR_FRONT_Z + 1.2);
    return { x: p.x, z: p.z, ry: Math.atan2(q.x - p.x, q.z - p.z) + (e.dry || 0), anchor: 'bazaar unit 1 (kirana counter)', shop: { x: k.x, z: k.z, r: 3.2 } };
  }
  if (e.at.startsWith('rect:')) {
    const r = rectByKey(e.at.slice(5)), c = Math.cos(r.ry), s = Math.sin(r.ry);
    return { x: r.cx + e.lx * c + e.lz * s, z: r.cz - e.lx * s + e.lz * c, ry: r.ry + (e.dry || 0), anchor: e.at.slice(5).split('|').pop().trim(), shop: { x: r.cx, z: r.cz, r: 3.4 } };
  }
  const a = ANCHORS[e.at];
  if (!a) throw new Error(`heroCastData: no anchor "${e.at}"`);
  const c = Math.cos(a.ry || 0), s = Math.sin(a.ry || 0);
  return { x: a.x + e.lx * c + e.lz * s, z: a.z - e.lx * s + e.lz * c, ry: (a.ry || 0) + (e.dry || 0), anchor: e.at };
}
