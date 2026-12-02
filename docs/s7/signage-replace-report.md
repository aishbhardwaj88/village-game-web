# Signage: last 20 boards (2 Dec, NOT pushed)

Files: public/assets/signage-atlas/ atlas.json, manifest.json, rows.json (207 rows), page0-2.webp (resized 4096x2048 to 3072x1536, q80, cells are normalised so the resize is safe).
Code: src/signageReplace.js (KEEP_OLD now empty, MOUNT set for boards with no old board), src/placeBoards.js (old place boards chemist, manihari, maidan, school_v2 tagged to PB-N01/02/05/06), src/farmSites.js (wrapper keeps existing tags).
Sizes: every plane uses plane_width_m / plane_height_m from manifest.json (the code already did).
Extras (PB-N01 projecting cross, PB-N02 side boards, SH-N01 side boards, SH-N04 projecting cross, SH-N10 hanging): same extras code as before, double planes rotated by pi.

## Redone general stores (old boards replaced at their existing spots, KEEP_OLD removed)
SH-130 573.78,-33.42 N | SH-131 709.99,-78.68 W | SH-132 508.39,50.4 E. Plane is 4.44 x 1.553.

## New shop boards SH-N01..N11 (spot = the real old map sign of the same shop, found from the live village's old board faces; the old board is removed by the existing wipe)
| id | spot x,y,z | facing | why |
|---|---|---|---|
| SH-N01 Bangles and cosmetics | 599.05, 2.56, -81.67 | E | old "Bangles and cosmetics" sign on that shop front |
| SH-N02 Beauty parlour | 596.97, 2.56, -75.94 | W | old "Beauty parlour" sign, opposite side of the same lane |
| SH-N03 Kirana | 532.75, 2.56, 0.04 | S | old Kirana sign beside the dairy booth |
| SH-N04 Chemist and health centre | 573.53, 2.56, 61.85 | W | old sign of the health-centre chemist |
| SH-N05 Wedding and community hall | 751.0, 2.43, -115.68 | N | old hall fascia (9.6 m face) |
| SH-N06 Samosa and snacks | 575.7, 2.76, 84.9 | S | old Samosa sign, between the two old boards there |
| SH-N07 Jaggery making unit | 456.1, 2.43, -119.81 | N | old jaggery unit fascia |
| SH-N08 Tailor | 735.67, 2.56, 15.15 | N | old Tailor sign |
| SH-N09 Utensils | 773.75, 2.56, 21.08 | S | old Utensils sign |
| SH-N10 Cycle repair | 660.6, 2.76, 68.2 | S | old Cycle repair sign |
| SH-N11 Amrai Khera railway station | 402.43, 2.43, -92.0 | E | old station sign on the station building |

## New place boards PB-N01..N06
| id | spot | why |
|---|---|---|
| PB-N01 Chemist | 611.9, 3.9, -103.75, W | the old chemist place board (holder chemist_boards, tagged, hidden when this is placed) |
| PB-N02 Manihari | 611.4, 2.1, -52.2, W | old manihari board (holder manihari_boards, tagged) |
| PB-N03 Dharam Kanta | 634.0, 2.8, -110.85, N | NO old board exists. Mounted on the front (road side, -z) of the weighbridge office, 3.5 m in front of the place centre. Estimated from the layout, not seen. Placed once the player is within 70 m. |
| PB-N04 Amrai Khera Halt | 402.43, 2.6, -86.3, E | NO old board. Same station facade as SH-N11, 5.7 m along it so the two never overlap. Estimated, not seen. |
| PB-N05 Khel Maidan | 615.1, 2.3, 151.3, S | old maidan board holder (tagged). Computed from the site's local board position, not seen. |
| PB-N06 Government Primary School | 556.5, 3.52, 92.27, N | old school_v2 board holder (tagged), computed from the staged yard school's local board position. Not seen. |

## Checks
- npm run build:unchecked OK; missions-check 399 PASS, 0 FAIL; atlas/manifest/rows consistent (207 boards, no missing cells).
- check-budget: only old advisories plus the existing "Play ready 7.2 s" note.
- NOT done: screenshots of every new board and draw-call count (the container browser crashes and the built-in browser cannot reach a local build; not pushed per order). Expected extra draw calls: about 8 (merged per material batch), unmeasured.
- Risk: PB-N03, PB-N04, PB-N05, PB-N06 positions are estimates. SH-N and PB-N01/02 positions come from the live village.

## Update: gate boards redesigned (22 boards in this drop)
- MO-gate-A (front, Welcome to Amrai Khera) and MO-gate-B (back, Thank you, visit again): new art, plane 7.44 x 1.64 m from manifest.json, slab and frame sized to the 7.2 x 1.4 m beam.
- Spot: the arch beam faces (beam is 0.6 m thick, faces at +/-0.302 from the arch centre line; pillars 10.8 m apart, 1.2 m wide, so 9.6 m clear; board plus frame is 7.34 m, so 1.1 m clear of each pillar). The yaw comes from the old board's real faces (the arch is turned about 20 degrees from the compass), slab back sits 0.04 m inside the beam, front 0.06 m proud, frame 0.07 m beyond the beam top and bottom.
- Front faces the highway side (the code picks the face by the nearest highway), back faces the village.
- NOT verified in the game: the build is not pushed, so no spawn-view screenshot of the new art. Last live check (old art, same mount) read clearly from the spawn view.
- Atlas: 207 boards, pages resized 4096x2048 to 3072x1536 q80. Other spots unchanged from the previous drop.
