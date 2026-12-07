# Bug bash tracker (her list, started 8 Dec 2026). Publish deadline: 11 Dec.
Rule: she plays every few hours and sends bugs. Add each as a row, fix, tick only with evidence (check output or her yes). Status: OPEN / FIXED-UNSEEN (code done, not yet checked by her) / DONE (she confirmed).

| # | Bug | Status | Notes |
|---|-----|--------|-------|
| 1 | Disliked dark leafy block tree (banana) removed everywhere | FIXED-UNSEEN | 2a5cc91, 4869e61 |
| 2 | Dogs 2x size | FIXED-UNSEEN | 2a5cc91 |
| 3 | Posters half on wall, half in air | FIXED-UNSEEN | 26c97de, audit 736 to 0 |
| 4 | Water tank far too small | FIXED-UNSEEN | 98ae8fe |
| 5 | Random flower pots on roads/open ground | FIXED-UNSEEN | 98ae8fe |
| 6 | Earthen pots faceted, use real 3D pots | FIXED-UNSEEN | 98ae8fe, potter yard stock still old |
| 7 | Gas cylinders faceted, make realistic | FIXED-UNSEEN | 98ae8fe, gas godown stock still old |
| 8 | Double signboards (old + new) in shops | FIXED-UNSEEN | 98e83ac, cbc70d3, tools/sign-dup-audit.mjs 214 to 0 |
| 9 | Horizontal line cutting through signboards | OPEN | cause not found in code (cbc70d3 only stopped shadows on boards); need her next screenshot of the bazaar row from the side 
| 10 | Bicycle frozen (no fwd/back/side) in lanes | IN PROGRESS | |
| 11 | Petrol pump empty: keep 2-3 vehicles filling | FIXED-UNSEEN | 82c80d6 |
| 12 | Flowers randomly in open: only within 1 ft of buildings, realistic size | FIXED-UNSEEN | bbb04cd |
| 13 | Cabbage/crops on concrete (Dharmkata) | FIXED-UNSEEN | ecb6839, tools/crop-guard-check.mjs |
| 14 | Cabbage only in farm fields | FIXED-UNSEEN | ecb6839, tools/crop-guard-check.mjs |
| 15 | Scarecrow only at proper places (fields) | FIXED-UNSEEN | ecb6839, tools/crop-guard-check.mjs |
| 16 | Wheat far too big, make proportional | FIXED-UNSEEN | ecb6839, tools/crop-guard-check.mjs |
| 17 | Gaushala empty: add cattle inside | FIXED-UNSEEN | b915212, 12 animals, tools/gaushala-cattle-check.mjs |
| 18 | Gobar (dung cakes) floating in air: on ground or stuck on walls | FIXED-UNSEEN | b915212, tools/gobar-guard-check.mjs |
| 19 | No two people share the same clothes (vary colour, texture or print) | FIXED-UNSEEN | 320549b |
| 20 | Flowers and plants growing on concrete (never allowed) | FIXED-UNSEEN | 00688b7: src/plantSurface.js gate (ground-zone floors + paved rings), tools/plant-surface-check.mjs = 0 fails (was 50 + 32 gate samples) |
| 21 | Bicycle can ride up stairs (must not) | OPEN | |
| 22 | Pole/pillar standing inside a water body (pond) | OPEN | |
| 23 | Bike, tractor, gypsy, auto hidden inside crop fields | OPEN | |
| 24 | Tractor stuck in the canal | OPEN | |
| 25 | Banyan trees randomly placed and out of proportion | OPEN | |
