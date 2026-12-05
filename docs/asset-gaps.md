# Slim asset gap audit (5 Dec 2026)

Checked: all 218 manifest entries against docs/asset-evaluation.md, the placement rows in src/slimZone*.js (by key, same resolver as src/slimAssets.js) and docs/CREDITS.md. Script: tmp/slim-gap-audit.mjs (gitignored).

## Counts
- Before: KEEP 95, FIX 21, SKIP 102. After: **KEEP 93, FIX 18, SKIP 107**
- 116 staged before, 111 still wanted. 109 placed (107 before + 2 pooja thalis today)
- All 116 staged files have a credit line (author, CC BY 4.0, Sketchfab link, read from each GLB's own metadata). INDEX.md on the Mac has only sizes, no authors, so it adds nothing to credits
- Placed but not credited: **none**. Unresolved row keys: **none**

## Verdicts flipped to SKIP (evidence)
- animals/52cffc22 (heron): credit title says Great blue heron, a North American bird
- signage/funny_indian_road_sign_2, _3: flat panel with no pole would float, text already removed so nothing left to show (see src/slimZoneMain.js header)
- railway platform and modular track: src/kit/railway.js already builds platform (z -112..-72), rails, sleepers, ballast; a second set would overlap
- Staged files for these 5 stay on disk in public/assets/slim (about 0.8 MB), not deleted: question in NEEDS_YOU

## KEEP/FIX still not placed (4)
- shop_items pooja thali: **placed today**, 2 on the NW corner of the pooja shop (its west front is the road)
- props kite_festival: not placed. Needs roof heights and the model's upright axis; blind placement would float or clip. Art director call
- vehicles_trains indian_train and wam-4 locomotive (FIX): not placed. The game already parks a coach on the west track (src/busTrain.js); a second consist needs her say on where it stands

## SKIP list re-check (verified in src, no flip)
- pond plants (lotus, lily, cattail): models_nature/lotus.glb, water_lily.glb, cattail_b.glb, src/natureModels.js
- crops banana, corn, maize, cabbage, wheat, tomato, watermelon: all in models_nature and src/natureModels.js
- scarecrow, goat, chicken, horse, buffalo, pigeons: models_nature/scarecrow.glb, goat.glb, chicken.glb, horse.glb, src/animals.js, src/birds.js
- potted plants: pot_flower, pot_med, pot_one, pot_plain, pot_pothos in models_nature plus pots.js
- bags (6 SKIP) are near duplicates, 3 kept; barber old chair is a duplicate; bus_stop_low duplicate; panipuri_cart is the 11 MB drop-tier file
- barber_shop, bus_stops, mats, mannequins, haystacks, handcarts, vendors: already KEEP and placed

## Vendor carts (already done in commit 20c9ba1, re-checked)
- 5 FIX vendors total 2.6 MB (bhelpuri 0.26, ice cream 0.12, fruit cart 0.78, pani puri 0.49, street food 1.08). The 14.3 MB figure includes the 11.2 MB panipuri_cart (SKIP, drop tier) and the Mexican cart (SKIP)
- Posters and text were repainted in the textures (tools/slim-fix.mjs, before/after in docs/slim-fix-shots/) and stripTextures also swaps every map for a shared weathered-paint mottle at load. Not seen in the live game today
