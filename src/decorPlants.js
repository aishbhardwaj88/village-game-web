/**
 * Decorative plant switch (art director order, 8 Dec 2026 9:40 PM): ALL decorative potted and unpotted plants and flowers (scatter, clusters, wall greenery, doorstep and platform pots,
 * slim rows, placed props, gate and yard shrubs) were REMOVED so they can be re-placed by one rule set. Farms/crops, trees, grass tufts, weeds and reeds are NOT decorative plants and stay.
 * Every source filters through `isDecorPlantKey` while DECOR_PLANTS is false; set it true only when the placement plan (docs/plant-placement-plan.md) is implemented.
 */
export const DECOR_PLANTS = false;
export const DECOR_PLANT_KEY = /^pot_|zinnia|shrub|snail_vine|hibisc|gazania|celandine|jasmine|tomato|jalapeno|bougain|cosmos|balsam|oleander|canna|marigold|(^|_)rose(_|$)|tulsi|potted_plant|pot_plant|flower_pot|planter|periwinkle|money_plant|climber|flower_|_flower/i;
export const isDecorPlantKey = (k) => !DECOR_PLANTS && DECOR_PLANT_KEY.test(String(k));
/** 9 Dec 2026: the ONE rule-based planner (src/housePlants.js) is the only source allowed to draw decorative plants and pots; every old source above stays blocked. */
export const HOUSE_PLANTS = true; // 8 Dec late, her order: plants back after the animal legs, by her rule (pots on house platforms; unpotted plants along the front of houses without a raised platform). Planner: src/housePlants.js
