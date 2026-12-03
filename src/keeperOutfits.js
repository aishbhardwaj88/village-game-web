/**
 * 3 Dec: KEEPER OUTFITS. The ten 2D villager sheets (Characters V1/people/villagers, reference only, never copied into the repo) give each trade's keeper an outfit and colour
 * scheme. The six baked bodies (src/staticPeople.js) carry their own vertex colours, so an outfit is two colours: TOP (shirt, kurta, vest, tee: the torso and sleeves) and BOT
 * (trousers, lungi, dhoti, pyjama: below the waist). staticPeople.js recolours the cloth vertices in the shader from two per-instance attributes, skin and head stay as they are:
 * no extra meshes, no extra draw calls. Likeness is approximate: collars, aprons, towels, turbans, checks, prints and props on the sheets are not modelled.
 * Every colour is sRGB hex and at most #dcd6c6 (tools/white-lint.mjs, her "no white cloth" rule). Node-safe, pure data.
 */
/** id -> { sheet (2D reference file), hint (staticPeople base hint), top, bot, note } */
export const OUTFITS = {
  halwai: { sheet: 'halwai.png', hint: 'e', top: '#c99a3c', bot: '#6f86a8', note: 'mustard shirt open over a vest, white apron, blue checked lungi' },
  kirana: { sheet: 'kirana_shopkeeper.png', hint: 'e', top: '#7a3a3e', bot: '#d2c8b2', note: 'maroon waistcoat over a cream kurta, cream pyjama' },
  sabziwala: { sheet: 'sabziwala.png', hint: 'm', top: '#8fae8c', bot: '#d6d0bf', note: 'green checked shirt, off-white dhoti' },
  barber: { sheet: 'barber_nai.png', hint: 'm', top: '#8a4fa0', bot: '#46608a', note: 'purple shirt, blue jeans' },
  tailor: { sheet: 'tailor_darzi.jpg', hint: 'e', top: '#7d7f7e', bot: '#d2cdc0', note: 'grey knitted vest over a cream kurta, light pyjama' },
  milkman: { sheet: 'milkman.png', hint: 'm', top: '#d6d0bf', bot: '#d0cab8', note: 'off-white kurta and pyjama, red towel on the shoulder' },
  kulfiwala: { sheet: 'kulfiwala.png', hint: 'm', top: '#d8d2c2', bot: '#d4cebf', note: 'off-white kurta and pyjama, red towel on the shoulder' },
  dhobi: { sheet: 'dhobi.png', hint: 'm', top: '#d2ccbc', bot: '#4f7fc4', note: 'off-white vest, blue checked lungi' },
  cyber: { sheet: 'cyber_shop_boy.png', hint: 'm', top: '#8a4048', bot: '#5f7fa5', note: 'maroon t-shirt, faded blue jeans' },
  parlour: { sheet: 'parlour_didi.png', hint: 'w', top: '#8fcdb0', bot: '#d6d0bf', note: 'mint printed kurta, off-white churidar (purple apron not modelled)' },
};
export const OUTFIT_IDS = Object.keys(OUTFITS);
/** trade id (src/kit/shopsPlace.js tradeOf + src/kit/shopsStock.js stockTradeOf, and the vendor kinds of src/vendors.js) -> outfit id. Trades not listed keep the generic look. */
export const TRADE_OUTFIT = {
  sweets: 'halwai', sweet: 'halwai', sweets2: 'halwai', bakery: 'halwai', dhaba: 'halwai', dhaba2: 'halwai', chai: 'halwai', food: 'halwai',
  kirana: 'kirana', kirana2: 'kirana', ration: 'kirana', spices: 'kirana',
  sabzi: 'sabziwala', veg: 'sabziwala', vegetables: 'sabziwala', fruit: 'sabziwala',
  barber: 'barber', nai: 'barber',
  cloth: 'tailor', tailor: 'tailor',
  dairy: 'milkman', milk: 'milkman',
  icecream: 'kulfiwala', gola: 'kulfiwala', kulfi: 'kulfiwala',
  dhobi: 'dhobi', laundry: 'dhobi',
  cyber: 'cyber', mobile: 'cyber', photo: 'cyber', stationery: 'cyber', stationery2: 'cyber',
  cosmetics: 'parlour', parlour: 'parlour',
};
/** 3 Dec: stall / vendor kind (src/vendors.js, src/vendors2.js, src/smallShops.js) -> trade id above. Kinds with no matching outfit sheet (mochi, kabadi, grinder) are left out and keep the generic look. */
export const VENDOR_KIND_TRADE = { icecream: 'icecream', golgappa: 'food', bangle: 'cosmetics', tailor: 'tailor', paan: 'kirana', cane: 'food', mithai: 'sweets', cd: 'cyber', book: 'stationery' };
/** outfit id for a trade id, or '' */
export const outfitIdOf = (trade) => TRADE_OUTFIT[trade] || '';
/** the outfit record for a trade id, or null */
export const outfitFor = (trade) => OUTFITS[outfitIdOf(trade)] || null;
/** index of an outfit id in OUTFIT_IDS, -1 for none */
export const outfitIndex = (id) => OUTFIT_IDS.indexOf(id);
