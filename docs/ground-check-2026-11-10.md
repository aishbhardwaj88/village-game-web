# Ground check, 2026-11-10

Tool: tools/ground-check.js (docs/PARALLEL.md G1). Run: complete. Rule: fail if lowest point > 2 cm below or > 3 cm above the surface under it.
Raw data: tmp/ground-check.json. Elevated static pieces (shelf, roof, on another prop, or deliberate pit) not counted: 1244. Figures with no surface within 1 m under them: 0. Exempt figures: 7.

## Standing still: 371 objects off the ground

| type | objects measured | samples | sunk > 2 cm | of which into the ground (rest: into a plinth / road / step) | floating > 3 cm |
|---|---:|---:|---:|---:|---:|
| prop | 2239 | 2292 | 175 | 100 | 189 |
| pot | 5 | 5 | 1 | 0 | 1 |
| cart | 5 | 5 | 0 | 0 | 0 |
| vehicle | 10 | 10 | 0 | 0 | 1 |
| animal | 49 | 49 | 0 | 0 | 1 |
| person | 299 | 299 | 0 | 0 | 3 |
| cycle | 0 | 0 | 0 | 0 | 0 |

### 20 worst, standing

| # | cm | verdict | type | name | x, z | on |
|---:|---:|---|---|---|---|---|
| 1 | 32.3 | FLOAT | person | ride_nook_78_dung/ride_nook_78_dung_people/ride_nook_78_dung_people_capsules#0 | 571.22, 47.4 | village_kit_houses/kit_houses_gB/kit_houses_gB_hb_main |
| 2 | -30.0 | SUNK | prop (other) | main_road_life/main_road_life_wood | 604.54, 88.27 | arm_frontage_houses/arm_houses_Sb1/arm_houses_Sb1_hb_brick |
| 3 | -29.7 | SUNK | prop (other) | ride_nook_80_rest/ride_nook_80_rest_built/ride_nook_80_rest_metal | 589.49, 46.08 | village_kit_houses/kit_houses_gB/kit_houses_gB_hb_main |
| 4 | -29.7 | SUNK | prop (other) | ride_nook_82_rest/ride_nook_82_rest_built/ride_nook_82_rest_metal | 574.17, 53.99 | village_kit_houses/kit_houses_gB/kit_houses_gB_hb_main |
| 5 | -29.7 | SUNK | prop (other) | ride_nook_85_rest/ride_nook_85_rest_built/ride_nook_85_rest_metal | 649.44, 4.1 | village_kit_houses/kit_houses_gC/kit_houses_gC_hb_main |
| 6 | -29.7 | SUNK | prop (other) | ride_nook_73_rest/ride_nook_73_rest_built/ride_nook_73_rest_metal | 562.17, -27.11 | village_kit_houses/kit_houses_gA/kit_houses_gA_hb_main |
| 7 | -29.7 | SUNK | prop (haystack) | ride_nook_64_hay/ride_nook_64_hay_built/ride_nook_64_hay_metal | 705, -40.36 | village_kit_houses/kit_houses_e/kit_houses_e_hb_main |
| 8 | -29.7 | SUNK | prop (other) | ride_nook_68_rest/ride_nook_68_rest_built/ride_nook_68_rest_metal | 550.94, -34.99 | village_kit_houses/kit_houses_gA/kit_houses_gA_hb_main |
| 9 | -29.4 | SUNK | prop (other) | main_road_life/main_road_life_tarpaulin | 583.2, 106.71 | arm_frontage_houses/arm_houses_Sa2/arm_houses_Sa2_hb_main |
| 10 | -29.4 | SUNK | prop (other) | main_road_life/main_road_life_tarpaulin | 582.9, 106.83 | arm_frontage_houses/arm_houses_Sa2/arm_houses_Sa2_hb_main |
| 11 | -29.4 | SUNK | prop (other) | main_road_life/main_road_life_tarpaulin | 582.99, 106.41 | arm_frontage_houses/arm_houses_Sa2/arm_houses_Sa2_hb_main |
| 12 | -29.3 | SUNK | prop (haystack) | ride_nook_75_dung/Group/ride_nook_75_dung_gobar_0 | 579, -27.57 | village_kit_houses/kit_houses_gA/kit_houses_gA_hb_cmain |
| 13 | -29.0 | SUNK | prop (other) | ride_nook_71_rest/ride_nook_71_rest_built/ride_nook_71_rest_wood | 575.99, -34.23 | village_kit_houses/kit_houses_gA/kit_houses_gA_hb_main |
| 14 | -28.8 | SUNK | prop (other) | main_road_life/main_road_life_concrete | 583.04, 107.15 | arm_frontage_houses/arm_houses_Sa2/arm_houses_Sa2_hb_main |
| 15 | -28.6 | SUNK | prop (haystack) | long_walk_1_hay/Group/long_walk_1_hay_hay_0 | 487.95, -9.32 | arm_frontage_houses/arm_houses_Wa2/arm_houses_Wa2_hb_main |
| 16 | -27.4 | SUNK | prop (other) | sabzi_rehris/Mesh | 618.2, 28.75 | chaupal_v2/chaupal_v2_model/hb_main |
| 17 | -27.0 | SUNK | prop (other) | sabzi_rehris/Mesh | 619.95, 26.5 | chaupal_v2/chaupal_v2_model/hb_main |
| 18 | -26.0 | SUNK | prop (lamp) | street_lamps/street_lamp_poles | 660.47, 35.33 | blender_house_row_hb_props |
| 19 | -25.1 | SUNK | prop (haystack) | ride_nook_0_hay/Group/ride_nook_0_hay_hay_0 | 561.93, -217.36 | village_static_merged/ground_24 |
| 20 | -25.0 | SUNK | pot | main_road_life/main_road_life_terracotta | 604.51, 88.25 | arm_frontage_houses/arm_houses_Sb1/arm_houses_Sb1_hb_brick |

## During the scripted ride (5400 cycle steps of 1/60 s, 15 live mover passes): 10 objects off the ground

| type | objects measured | samples | sunk > 2 cm | of which into the ground (rest: into a plinth / road / step) | floating > 3 cm |
|---|---:|---:|---:|---:|---:|
| prop | 0 | 0 | 0 | 0 | 0 |
| pot | 0 | 0 | 0 | 0 | 0 |
| cart | 1 | 15 | 0 | 0 | 0 |
| vehicle | 2 | 30 | 0 | 0 | 0 |
| animal | 49 | 735 | 1 | 0 | 1 |
| person | 299 | 4485 | 3 | 0 | 3 |
| cycle | 2 | 981 | 1 | 0 | 1 |

### 20 worst, riding

| # | cm | verdict | type | name | x, z | on |
|---:|---:|---|---|---|---|---|
| 1 | -36.7 | SUNK | animal | main_road_life/main_road_life_buffalo#0 | 601.23, -71.54 | arm_frontage_houses/arm_houses_Na2/arm_houses_Na2_hb_main |
| 2 | -34.7 | SUNK | person | ambient_life_gully_life_people#15 | 656.3, 27.19 | village_kit_houses/kit_houses_gC/kit_houses_gC_hb_main |
| 3 | 33.0 | FLOAT | cycle (front wheel) | player cycle front wheel on 28_Field edge track t=40.2s | 453.47, -125.33 | ground |
| 4 | 32.3 | FLOAT | person | ride_nook_78_dung/ride_nook_78_dung_people/ride_nook_78_dung_people_capsules#0 | 571.22, 47.4 | village_kit_houses/kit_houses_gB/kit_houses_gB_hb_main |
| 5 | -30.0 | SUNK | person | ambient_life_main_road_life_people#6 | 582.47, 107.36 | arm_frontage_houses/arm_houses_Sa2/arm_houses_Sa2_hb_main |
| 6 | -17.9 | SUNK | cycle (rear wheel) | player cycle rear wheel on 22_Farm loop t=38.5s | 578.34, -212.38 | village_static_merged/ground_24 |
| 7 | -13.7 | SUNK | person | bazaar_life#17 | 631.32, 24.19 | village_static_merged/wood_3 |
| 8 | 6.9 | FLOAT | person | ambient_life_arm_frontage_people#19 | 591.15, -92.9 | long_walk_3_pump/Group/long_walk_3_pump_props_1 |
| 9 | 5.9 | FLOAT | person | ambient_life_main_road_life_people#7 | 582.2, 106.02 | arm_frontage_houses/arm_houses_Sa2/arm_houses_Sa2_hb_main |
| 10 | 3.9 | FLOAT | animal | road_events/road_events_dogs#0 | 557.45, 33.36 | village_static_merged/wood_3 |

## Notes

- Surface = dug ground (src/dips.js) or the highest upward-facing triangle of any non-prop mesh at most 30 cm (props) / 40 cm (figures, vehicles, cycle) above the lowest point.
- The cycle is split into front and rear half of the rig along its heading, so each line is one wheel. The rider capsule is excluded.
- Static props are split into connected pieces, so a name can appear once per piece (one sunk pot in a merged pot mesh).
