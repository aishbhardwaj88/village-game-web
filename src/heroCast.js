/**
 * 8 Dec (BUG_BASH row 33): the main (hero) characters that are not scripted by src/main.js stand at their story places (src/heroCastData.js), and
 * the first time the player comes within INTRO_M of one, a small name card appears once per save: English name larger, Hindi beneath smaller, one role line.
 *
 * Nothing new is heavy here:
 *  - each hero is an empty Group (named npc_hero_<key>, so the static-prop settler leaves it alone) + one asset slot with its GLB. src/characterLOD.js
 *    (CHARACTER_FILES) downloads the file only when the camera is within its load radius (90 m), nearest first, two at a time, hides it far away and steps
 *    its animation by distance; src/characterAnim.js (called by assetSlots) plays the file's own idle clip. So only nearby heroes cost anything.
 *  - feet on the surface under them (src/standOn.js keepOnGround), registered with the crowd as people so walkers and bystanders keep round them.
 *  - the card is one DOM element, no new UI system; "seen" is kept in quest.discovered ('hero:<key>'), which the save file already stores.
 *  - a hero standing at a shop retires the generic keeper figure of that shop (src/staticPeople.js retireKeeperNear), so there is never a second shopkeeper.
 */
import * as THREE from 'three';
import { keepOnGround, groundAt as surfaceAt } from './standOn.js';
import { retireKeeperNear, retirePeopleNear } from './staticPeople.js';
import { canSwap, notePop } from './canSwap.js';
import { HERO_CAST, heroSpot, HERO_CLEAR_M } from './heroCastData.js';

export const INTRO_M = 6;
const LOAD_M = 50; // a hero's slot is registered (so its ~45k-triangle GLB downloads) only once the player is this close: the bazaar heroes are 10-30 m apart, so 3-4 are loaded at the most
const DROP_M = 100; // beyond this a loaded hero is switched off, but only while nobody can see it (src/canSwap.js: nothing vanishes in view)
const CARD_MS = 4200;

function makeCard() {
  if (typeof document === 'undefined') return null;
  const style = document.createElement('style');
  style.textContent = `#hero-card{position:fixed;left:50%;top:20%;transform:translate(-50%,-10px);z-index:44;background:rgba(247,240,220,0.96);color:#1d2a55;border-radius:12px;padding:10px 22px;text-align:center;
    font-family:'Segoe Print','Bradley Hand','Comic Sans MS',-apple-system,sans-serif;box-shadow:0 6px 20px rgba(0,0,0,0.35);opacity:0;pointer-events:none;transition:opacity .35s,transform .35s;max-width:min(86vw,420px)}
    #hero-card.visible{opacity:1;transform:translate(-50%,0)}#hero-card .hc-en{margin:0;font-size:1.25rem;font-weight:700}
    #hero-card .hc-hi{margin:2px 0 0;font-family:'Noto Sans Devanagari',sans-serif;font-size:0.8rem;opacity:.8}
    #hero-card .hc-role{margin:4px 0 0;font-size:0.8rem;opacity:.75}`;
  document.head.appendChild(style);
  const el = document.createElement('div');
  el.id = 'hero-card'; el.setAttribute('role', 'status');
  el.innerHTML = '<p class="hc-en"></p><p class="hc-hi"></p><p class="hc-role"></p>';
  document.body.appendChild(el);
  return { el, en: el.querySelector('.hc-en'), hi: el.querySelector('.hc-hi'), role: el.querySelector('.hc-role') };
}

/**
 * scene, assetSlots: the game's. quest: has `discovered` (saved). getPlayerPos(): { x, z }. crowd: src/crowd.js (person / register / update / remove).
 * onSeen(): called after a card was shown so the game saves. Returns { update(dt), heroes }.
 */
export function createHeroCast({ scene, assetSlots, quest, getPlayerPos, crowd = null, onSeen = null }) {
  const card = makeCard();
  const heroes = HERO_CAST.map((e) => {
    const s = heroSpot(e), group = new THREE.Group();
    group.name = `npc_hero_${e.key}`;
    group.position.set(s.x, 0, s.z);
    group.rotation.y = s.ry;
    group.userData.hero = e.key;
    scene.add(group);
    keepOnGround(group, (sc) => { const y = surfaceAt(sc, s.x, s.z, 0); if (Number.isFinite(y) && Math.abs(y) < 3) group.position.y = y; });
    return { e, s, group, slotted: false, cw: crowd ? crowd.person(3) : null, retired: false, tries: 0 };
  });

  let cardLeft = 0, acc = 0;
  const seen = (key) => Array.isArray(quest.discovered) && quest.discovered.includes(`hero:${key}`);
  const showCard = (h) => {
    if (!card) return;
    card.en.textContent = h.e.en; card.hi.textContent = h.e.hi; card.role.textContent = `${h.e.role} · ${h.e.roleHi}`;
    card.el.classList.add('visible'); cardLeft = CARD_MS / 1000;
    if (Array.isArray(quest.discovered)) quest.discovered.push(`hero:${h.e.key}`);
    if (onSeen) onSeen();
  };

  function update(dt) {
    if (cardLeft > 0) { cardLeft -= dt; if (cardLeft <= 0 && card) card.el.classList.remove('visible'); }
    acc += dt; if (acc < 0.4) return; // twice a second is plenty: this only compares distances
    acc = 0;
    const p = getPlayerPos(); if (!p) return;
    for (const h of heroes) {
      const d = Math.hypot(p.x - h.s.x, p.z - h.s.z);
      if (!h.slotted && d < LOAD_M) { // first time the player is near: hand the GLB to the character loader (src/characterLOD.js loads it nearest first, animation by distance)
        h.slotted = true;
        assetSlots.register(`hero_${h.e.key}`, { file: h.e.key, dimensions: { w: 2.4, h: h.e.h, d: 2.4 }, /* wide box: height alone sets the scale (the A-pose arms never shrink him) */ placements: [{ container: h.group, position: new THREE.Vector3(0, 0, 0), rotationY: 0 }] });
      }
      if (h.slotted) { if (d > DROP_M && h.group.visible && canSwap(h.group.position, 1.5)) { notePop('hero:' + h.e.key, h.group.position, 1.5); h.group.visible = false; } else if (d < DROP_M - 10 && !h.group.visible) h.group.visible = true; }
      if (h.cw && crowd) { if (d < 70) { if (!h.cw.on) crowd.register(h.cw, h.s.x, h.s.z); else crowd.update(h.cw, h.s.x, h.s.z); } else if (h.cw.on) crowd.remove(h.cw); }
      if (!h.retired && d < 120) { // generic figures exist once their zone has been built (shops, bazaar and street scenes build at different times): retire the shop keeper, then everyone within HERO_CLEAR_M, on every pass until the player has been close for a while
        if (h.s.shop) retireKeeperNear(h.s.shop.x, h.s.shop.z, h.s.shop.r);
        retirePeopleNear(h.s.x, h.s.z, HERO_CLEAR_M);
        if (d < 40 && ++h.tries > 20) h.retired = true;
      }
      if (cardLeft <= 0 && d < INTRO_M && h.group.children.length > 0 && !seen(h.e.key)) { showCard(h); break; } // loaded (its model is in the group) and not met yet in this save
    }
  }
  return { update, heroes };
}
