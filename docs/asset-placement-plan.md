# Asset placement plan: candidate spots per zone

**Read first: what these numbers are**
- Source used: `src/anchors.js` and `docs/WORLD.md` only.
- **`reference-from-unity/MAP.md` and `WorldData/*.json` are NOT in this checkout.** No map-frame numbers were read from them.
- x, z are in metres (1 unit = 1 m). ry is the turn about Y in degrees. ry 0 = the place's own front, and local +z is the front.
- **+S** means add `MAP_SHIFT`. That value is defined in `src/mapPlan.js`, which was not read here.
- **NO COORDINATE** means no coordinate exists in the sources listed above. Nothing was invented.
- Candidates are anchor points, not cleared ground. Pick the exact offset against the footprint in `Places V1/<place>/LAYOUT.md` before placing.
- No standalone shrines are listed as candidates (her order, 7 Nov).

## Zone 1: Hero zone (house, school, halwai, tea stall, general store)

| Spot | x, z | ry | Facing and footprint note |
|---|---|---|---|
| house | 52.1+S, 40.2+S | -5 | Map turn 5 deg. Courtyard and rooms inside. |
| store (general store) | 22.5+S, 47.4+S | -5 | On the bazaar approach lane. |
| halwai (sweet shop) | 37.4+S, 21.4+S | 0 | Axis-aligned. |
| teastall (hero tea stall) | -36.2+S, 15.5+S | -5.6 | Map turn 5.6 deg. |
| school | -43.5+S, 108.5+S | 0 | Axis-aligned, map turn not applied. |

- Yard for a house well: NO COORDINATE.
- Barber tree: NO COORDINATE.
- Lane edge: NO COORDINATE.

## Zone 2: Bazaar row and chowk

| Spot | x, z | ry | Facing and footprint note |
|---|---|---|---|
| bazaar row centre (8 units) | -34.8+S, -5+S | 0 | Units 1-7 sit on map footprints; west edge at map x -52.8. |
| chemist lane front (unit 3) | -41.55+S, -12+S | 0 | Lane in front of unit 3. Derived: -34.8-6.75, -5-7. |
| manihari lane front (unit 7) | -23.55+S, -12+S | 0 | Lane in front of unit 7. Derived: -34.8+11.25, -5-7. |
| chowk (second tea stall, chabutra) | 1.9+S, 16.5+S | -5 | Map turn 5 deg. |
| chaat cart | -28.3+S, 14.5+S | 174.4 | Front faces north onto the cross road. |
| banta stall | -23.7+S, 24.6+S | 85 | Front faces east onto the cross road. |

- Darzi (tailor) unit: inside the bazaar row, NO COORDINATE per unit.
- Cloth shop: NO COORDINATE.
- Kirana shop: NO COORDINATE.
- Jalebi stall: 35.5+S, 26.4+S, ry -95. Use it if the bazaar needs a sweet cart.
- Lane and chowk road edges: NO COORDINATE.
- Galli labels (label only, no model): east 68.1+S, 51.8+S; west -63.8+S, 77.9+S.

## Zone 3: Main road, highway, canal and mandi

| Spot | x, z | ry | Facing and footprint note |
|---|---|---|---|
| highway edge | 205+S, 40+S | 0 | Anchor on the highway. Old village shift is the same as S. |
| sabzi stall (east arm, south frontage) | 623.1, 27.4 | 180 | Faces north onto the carriageway. **No S shift.** |
| canal bridge | 771, 33.8 | 0 | Feeder channel. **No S shift.** Bridge in `src/canal.js`. |
| mandi yard road end | 147.7+S, -168+S | 179 | Road end meets the highway north kerb. |

- Bus stops: NO COORDINATE.
- Railway line: NO COORDINATE.
- Railway station: NO COORDINATE.

## Zone 4: Temple and faith compound (no tasks at any of these)

| Spot | x, z | ry | Facing and footprint note |
|---|---|---|---|
| temple | 95.7+S, -78.3+S | 0 | Map turn 1.5 deg not applied. Small shrine inside the compound is part of the temple. |
| masjid | -98.6+S, -92.3+S | 0 | Faith building. |
| jain mandir | 117.7+S, 96.3+S | 0 | Faith building. |
| gurudwara | -95.6+S, 101.5+S | 88.8 | Porch faces the Outer lane south. |

- Rule: zero tasks at all four faith buildings.
- Non-task props only, placed outside the building footprints.

## Zone 5: Fields, farm and water

| Spot | x, z | ry | Facing and footprint note |
|---|---|---|---|
| wheat field centre | 3.5+S, -200+S | 0 | Map strip x -94.6 to 101.7. Field is 80 m deep. |
| gaushala (cattle shelter) | -122.6+S, -41+S | 180 | Gate faces the cattle lane (north side). |
| pond | -120.6+S, 60.5+S | 0 | Anchor only. Shoreline: NO COORDINATE. |
| johad | 121.7+S, 43.1+S | 0 | Anchor only. Edge: NO COORDINATE. |
| mango baagh (orchard) | 137.7+S, 132.3+S | 0 | Orchard centre. |
| sugarcane (cane) | -188+S, 7+S | 0 | Map outline x -225.6 to -151.6, z -106 to 120. |

- Field south edge: map z -160 (on the strip's edge, clear of the petrol pump yard).
- Farm patches and field edges inside the outline: NO COORDINATE.
- Well(s): NO COORDINATE.

## Zone 6: Yards (post, ration, chakki, dairy, khalihan, tubewell, tvhouse)

| Spot | Source | Status |
|---|---|---|
| post yard | `onMap('yard_post')` | NO COORDINATE in these sources |
| ration yard | `onMap('yard_ration')` | NO COORDINATE in these sources |
| atta chakki yard | `onMap('yard_chakki')` | NO COORDINATE in these sources |
| dairy / gher yard | `onMap('yard_dairy')` | NO COORDINATE in these sources |
| khalihan | `onMap('yard_khalihan')` | NO COORDINATE in these sources |
| tubewell | `onMap('yard_tubewell')` | NO COORDINATE in these sources |
| tv house | `onMap('yard_tvhouse')` | NO COORDINATE in these sources |

- All seven values live in `src/mapPlan.js`, which is outside these sources.
- The old combined post/ration/chakki model is no longer drawn (`src/anchors.js` comment).
- Well(s): NO COORDINATE.

## Zone 7: Learning and play

| Spot | x, z | ry | Facing and footprint note |
|---|---|---|---|
| gilli-danda spot (open ground) | 69+S, 163+S | -6 | Turned 6 deg in `src/jobs/gilli.js`. |
| anganwadi | -24.1+S, 95.1+S | -168.8 | Map turn 168.8 deg. |
| mela ground | 187.5+S, 146.5+S | -3 | Map turn 3 deg. |
| gurukul | `onMap('yard_gurukul')` | NO COORDINATE in these sources |
| maidan (play field) | `onMap('yard_khel')` | NO COORDINATE in these sources |

## Zone 8: Health, haveli and the lanes

| Spot | x, z | ry | Facing and footprint note |
|---|---|---|---|
| health centre | 111.7+S, -3.3+S | 0 | Axis-aligned. |
| haveli | 44.9+S, -22.2+S | -7.3 | Map turn 7.3 deg. |

- Lanes (general): NO COORDINATE.
- Barber spot (a tree near the chowk): NO COORDINATE.
- Railway line and station: NO COORDINATE (listed in Zone 3).

## Gaps: NO COORDINATE in these sources

- `MAP.md` and `WorldData/*.json` (absent from this checkout).
- Lanes, kerbs and chowk road edges.
- Bus stops, railway line and railway station.
- Barber tree.
- Well(s).
- Darzi, cloth and kirana units as separate spots.
- All `onMap(...)` yards: post, ration, chakki, dairy, khalihan, tubewell, tvhouse, gurukul, maidan.
- Pond shoreline and johad edge.
- Farm patches inside the field outline.
