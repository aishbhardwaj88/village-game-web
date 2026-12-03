# Missing and unplaced assets (3 Dec 2026)

**How this was made:** file lists read from her Mac (objects, vehicles, textures folders) and from the repo. "Placed" = the file name is used by game code. That proves it is wired, not that it looks right in the village. **Unverified** is marked where I could not check.

## 1. Her downloads: placed or not

### Counts (verified)
- Mac `objects` + `vehicles` + `textures/ground`: **199 model files** (198 unique names, rest are "(1)/(2)" copies)
- Mac also holds: **172** Poly Haven prop zips, **51** ambientCG texture zips, **20** Poly Haven texture zips
- Repo `props_ph` (Poly Haven props): **129** files, **100** wired, **29** not wired
- `docs/unused-3d-inventory.md` (25 Nov) is **out of date**: it says props_ph is unwired, but 100 of 129 are now used

### Placed (name found in game code)
- **Animals:** chicken, goat, horse, water buffalo, zebu bull, pigeon
- **Plants/crops:** all 18 crop files, 5 pond plants, 3 zinnias, 9 plant pots, palms, bamboo, banana, acacia
- **Vendors:** 5 of 7 (bhel, chaat, fruit, icecream, panipuri)
- **Shop stock:** bangles, chappals, shoes, shirts, bags, mats, mannequins, sacks, thali, handi, clotheslines, tyres
- **Farm and home props:** matka, milk can, kettle, pitchfork, sickle, radio, sewing machine, trunk, handpump, hay bale, grind stone, wheelbarrow, charpai x2, wells, water tank, gate
- **Vehicles (14):** rickshaw, bicycle, bullock cart, mini truck, moped, motorbike, old tractor, 2 thelas, trailer, tuk tuk, water tanker, jeep
- **Ground textures:** all 20 Poly Haven ground sets have a CREDITS row
- **Railway:** hand-built station placed (`amrai_khera_station_v1`)

### Not placed, and why

**Poly Haven props, not wired (29, all CC0, no brand issue)**
- **Reason: simply not wired.** `water_manhole_cover`, `seeding_tray_01`, `garden_sprinkler_01`, `garden_gloves_01`, `garden_hose_wall_mounted_01`, `planter_box_02`, `planter_box_03`, `gate_latch_01`, `large_iron_gate`, `lightbulb_01`, `gallinera_table`, `gallinera_chair`, `concrete_road_barrier` (+ `_02`), `industrial_wall_lamp`, `industrial_pipe_lamp`, `mounted_fluorescent_lights`, `ceiling_fan`, `wall_clock`, `vintage_telephone_wall_clock`, `round_spectacles`
- **Reason: simply not wired (plants).** `calathea_orbifolia_01`, `celandine_01`, `anthurium_botany_01` (look tropical, not UP)
- **Reason: not wanted yet.** `rollershutter_door` + 3 windows (rolling shutters are for later shop fronts), `covered_car` (a vehicle, skipped)
- **Also not wired:** `mango_fruit` (props_new)

**Vehicles, never imported (no copy in the repo)**
- **Buses (4):** KSRTC Kerala, KSRTC Karnataka, Ashok Leyland, generic Indian bus. **Brand risk** (KSRTC and Ashok Leyland are real names and liveries). Generic bus is the safe one. The map has a bus adda and a bus shelter but **no bus model exists in game**
- **Trucks:** Tata Ace and Eicher, **brand risk**. Japanese mini truck: **not approved**, mini truck already covers it
- **Trains (4):** LHB coach, passenger coach, WAM-4 engine, Indian train. **Not wired**, no moving train planned yet. WAM-4 is **too heavy** (17.5 MB)
- **Cranes (2):** not wanted in a village. **Not approved**
- **Motorbikes:** Yamaha RX100 (**brand risk**, 21 MB), rusty motorbike (**too heavy**, 21 MB), Vespa (**brand risk**, 100 MB), Vespa scooty, Derbi moped (**brand risk**)
- **Tractor:** David Brown 25D **rejected by her review on 2 Dec**, replaced by the old tractor
- **Carts:** old wooden wagon (10 MB), low poly wooden cart (8 MB), 2 more bullock carts (one is 49 MB). **Too heavy** or duplicates of the bullock cart already placed
- **Removed on purpose (25 Nov, her order, road clutter):** pilot tuk tuk, thela gadi, moped
- **Duplicate copies "(1)/(2)"** of trailer, moped, bicycle, jeep: wasted disk, safe to delete

**Animals not in game**
- **Dog (Labrador, 19 MB), cat, crow, sparrow, parrot.** **Too heavy** (dog, crow) or **not wired**. Dogs, cows and the monkey exist as **code-built shapes**, not real models
- **Second bull and old zebu copy:** duplicates

**Vendors not in game**
- `panipuri_cart_indian_appetizers` (61 MB), `old_fruit_cart` (26 MB): **too heavy**. `thela_street_food_stall` (13 MB), `mexican_ice_cream_cart` (6 MB, wrong country): **not approved**

**Signage (12 files): none in game**
- Traffic signs, warning signs, road barrier (**68 MB, too heavy**), billboards, signpost, 2 "funny Indian road sign" files. **Not wired.** Signs in the village come from the hand-made signboard atlas (115 map signs)
- **Brand risk:** unchecked, each needs a look for logos. **Unverified**

**Other**
- **Bus stop (3 files):** not used. A hand-built bus shelter was placed 27 Nov instead
- **Railway track and platform (modular track 9 MB, platform 1 MB):** **not wired**; the `psx` station is in `not_used` (31 MB, **too heavy**, wrong style)
- **Farm:** barn, American barn, farm house wooden: **not approved** (not UP architecture). Fence pack: **not wired** (fence_section already placed)
- **Hibiscus, 2 white zinnias:** **not wired** (3 zinnia types are placed)
- **Kites (3), food stand, bucket sprinkler, 2 extra wells, extra hay bales, grind stone copies:** **not wired**. Kites exist in code (**unverified** how they look)
- **Clothing:** `cc0_shirt_on_hanger` (8 MB, **too heavy**), `old_radio`, `kerosene_lamp` copies: **duplicates**

**Textures**
- **ambientCG: 51 zips on Mac, only 12 have a CREDITS row** (Bricks105, Clay004, Clay005, Concrete034, Concrete046, Fabric030, Fabric061, Fabric066, Plaster001, 004, 007). **No credit row = probably not used (unverified)**
- **Unused-looking sets:** all Bricks106A/108A/109A/111A, Candy, Cardboard, Paper, Leather, Wicker, Plastic, Fabric019/036/062/081C-086, Ground108/110, Clay001/002, Concrete031/042A, Plaster002/003/005/006
- **Poly Haven flooring (6 sets, e.g. patterned brick floor, short bricks floor):** credited, so placed. **Lost texture:** no case found

## 2. What the village needs and we do NOT have at all

Compared with `docs/layout/approved-map-2026-11-25.json` (436 places, 240 distinct names, 1627 objects). `reference-from-unity/MAP.md` **is not in this checkout**, so no comparison with it.

### Vehicles
| Missing | Map link | Action |
|---|---|---|
| **Bus** (generic, no brand) | Bus adda, Bus shelter | Find CC0 or **her decision** on the Indian bus file |
| **Tempo / auto stand vehicles** | Tempo and auto stand | **Her decision**: reuse tuk tuk |
| **Truck, loaded** (generic) | Highway strip | Build in Blender |
| **Tractor trolley variants** (loaded with hay, sugarcane, empty) | Mandi, jaggery unit | Build in Blender |
| **Bullock cart variants** (loaded, empty, wheel types) | Tractor and bullock cart parking | Build in Blender |
| **Train** | Railway built, no train | **Her decision**: skip or use the LHB file (1.6 MB) |
| **Cycle rickshaw** | Bazaar | Find CC0 |

### Animals
| Missing | Action |
|---|---|
| **Real cow and calf** (cattle x5, milk carts, gaushala) | Find CC0 (Poly Pizza), else Blender |
| **Street dog, cat** | Find CC0 |
| **Crow, sparrow, parrot, squirrel, peacock** | Find CC0, small ones are cheap |
| **Monkey** (code-built) | Her decision |
| **Goat herd variants, kid goat** | Find CC0 |
| **Ducks, hens with chicks** (ponds, courtyards) | Find CC0 |

### Shop contents (map has 100+ shop-like places)
| Missing | Action |
|---|---|
| **Sweets: jalebi, laddoo, barfi trays** (mithai, halwai, sweet shop x3) | Build in Blender |
| **Namkeen, biscuits, pickle and papad jars, spices sacks** | Build in Blender, jars repeat |
| **Steel utensils: thali stacks, glasses, lota** | Build in Blender |
| **Medicine shelves, chemist counter** | Build in Blender |
| **Stationery, books, uniforms, school bags** | Build in Blender, plus textures |
| **Hardware: paint tins, pipes, tools** | Find CC0 (Poly Haven has tools), rest Blender |
| **Mobile shop: phones, covers, recharge board** | Build in Blender, no brands |
| **Toys, balloons, kites** | Find CC0 or build |
| **Saree and cloth bolts** | Build in Blender, fabrics are in ambientCG |
| **Jewellery display** | Build in Blender |
| **Photo studio** (backdrop, camera) | Build in Blender |
| **Barber tools, parlour** | Poly Haven barber chair is there but **not wired** |
| **Street food: golgappa, momos, dosa, bhutta, gola, juice, kulfi** (cart count verified in map; 25 cart names) | Build in Blender, one stock set per cart type |

### Interior furniture
- **Beds, almirahs, steel trunks, kitchen shelves, chulha, rolling pin (belan), utensils**: no models. Action: **Blender**
- **School desks and chairs:** Poly Haven `SchoolDesk_01` and `SchoolChair_01` exist on Mac as .blend (**not exported**, **unverified** if wired). Action: **Find CC0** (already downloaded)
- **Sofa, TV, ceiling fan, wall clock:** Poly Haven has them, **not wired** except TV house. Action: wire them

### Plants, flowers, weeds
- **Missing species:** marigold (genda), rose (gulab), tulsi plant, sarson (mustard, rebuilt as code), neem leaf spray, bougainvillea, kaner, parthenium and wild grass weeds, kans grass, aak. Action: **Find CC0** where one exists, else **Blender** (flat crossed-card style was **rejected** by her before)
- **Crops with only code-built look:** wheat field, mustard, sugarcane (real geometry already). Okra, brinjal, onion plant: **unverified**
- **Trees:** mango, neem, peepal, babool are **code-built** with distant impostors. No real scanned models. **Her decision**

### Ground textures
- **Missing, look for CC0:** cow-dung plaster on wall and floor, dry cracked paddy field, wet mud near ponds, harvested stubble, brick lane variants (kharanja), road edge dust, mustard field soil. Poly Haven mud sets and ambientCG Ground108/110 may cover some (**unverified**)

### Signage and street furniture
- **Missing:** road signs (generic, no brands), bus stop board, distance boards, village name stone, hoarding frames, electric poles with wires, streetlight poles (lamps exist), traffic mirrors. Action: **Blender** for poles, **Find CC0** for signs

## 3. Top 15 priority

1. **Real cow and calf** (cattle appears many times, code-built shape is weakest)
2. **Generic Indian bus** (bus adda and bus shelter have nothing to serve)
3. **Sweet trays: jalebi, laddoo, barfi** (halwai, mithai and sweet shops, signature village food)
4. **Wire the 29 unwired Poly Haven props** (free win: lamps, gate, fans, clock, barriers)
5. **Electric poles and wires** (very visible, every lane)
6. **Street dog and cat** (code-built dog only)
7. **Shop stock set per trade** (cloth, stationery, hardware, medicine), shops feel empty
8. **Marigold, rose, tulsi plants** (festival and courtyard identity)
9. **Real trees: mango, neem, peepal** (**her decision**, biggest look jump)
10. **Cow-dung plaster and kharanja brick textures**
11. **Tractor trolley and bullock cart loaded variants** (wheat, hay, cane)
12. **Crow, sparrow, parrot, squirrel** (cheap life for skyline)
13. **School desks, benches, blackboard** (Poly Haven desk and chair already downloaded)
14. **Kitchen: chulha, utensils, belan** (house interiors)
15. **Generic road signs and distance boards** (highway strip)

## 4. Her decisions needed
- **Bus file:** use the generic Indian bus, yes or no
- **Train:** place a static LHB train at the station, yes or no
- **Real trees:** replace code-built trees, yes or no (adds download weight)
- **Brand-risk files** (KSRTC, Tata, Eicher, Yamaha, Vespa, Piaggio): keep them out, or repaint first
- **Duplicate "(1)/(2)" files on the Mac:** she can delete them
