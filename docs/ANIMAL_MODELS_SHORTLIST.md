# Animal models shortlist (3 Dec 2026)

Research only. Nothing downloaded, committed or paid for.

## How to read this

- Licence quoted from each model's own page (fetched 3 Dec). "CC Attribution" on Sketchfab = CC BY 4.0, credit needed.
- Pages were read as text only. I could NOT see the pictures, so "realistic or stylised" is a guess from tri count and title unless stated. She must judge the look (CLAUDE.md 5a1).
- Verdict: USE = licence verified and fits. MAYBE = licence verified, look or fit unconfirmed. REJECT = licence or look fails.
- "Download button seen" = the page showed a Download 3D Model button.

## Already in the repo (licence per tools/licence-records.json)

| Animal | File | Creator | Licence | Notes |
|---|---|---|---|---|
| Horse | public/assets/models_nature/horse.glb (63 KB) | pgonarg | CC BY 4.0 | credited |
| Goat | public/assets/models_nature/goat.glb (75 KB) | Tolibjon | CC BY 4.0 | credited |
| Hen | public/assets/models_nature/chicken.glb (166 KB) | pooiloui2 | CC BY 4.0 | credited |
| Water buffalo | public/assets/models_nature/water_buffalo.glb (178 KB) | kenchoo | CC BY 4.0 | credited |
| Zebu bull (bullock) | public/assets/models_props/bull_zebu.glb (375 KB, 2.5k tris), public/assets/vehicles_free/zebu_bull.glb (1.2 MB) | Mily | CC BY 4.0 | yoked pair, animations never played |
| Bullock cart | models_props/bull_cart.glb, vehicles_free/bullock_cart.glb | rakshigames | CC BY 4.0 | cart only |

- Trap: `public/assets/models_props/flying_pigeon.glb` is a BICYCLE (Flying Pigeon brand), not a bird. No bird model exists.
- `src/animals.js` has code-built cow, dog and monkey shapes (no file, no licence issue). `src/roofMonkeys.js` uses the monkey one.
- `docs/asset-slots.md` and `src/animals.js` expect `public/assets/models/cow.glb` and `dog.glb`. Neither file exists.
- `src/animalsExtra.js` says no model exists for peacock, hens on a wall, goats on a wall.
- Nothing in the repo for: cat, calf, sheep, duck, goose, donkey, camel, pigeon (bird), crow, sparrow, parrot, peacock, squirrel, langur, pig.

## Sources checked

- Poly Haven: all assets CC0 ("Our assets are all licensed as CC0"). Its only horse is `horse_statue_01` (statue, 22K tris, 21.36 MB). No live animals found. REJECT for this brief.
- Quaternius LowPoly Animated Animals: CC0 ("Creative Commons Zero v1.0 Universal"), rigged, cow, horse, llama, pig, pug. Stylised low poly. REJECT (she wants realism, Kenney-style sample was already refused).
- Poly Pizza and Khronos samples: Poly Pizza page would not load; Khronos has no suitable village animals. Nothing shortlisted.
- OpenGameArt: page fetch hides licence and author. Everything from there marked UNVERIFIED.
- Sketchfab: the main source. Many animal models are paid or NoAI. Only free CC BY ones listed below.

## Horse (and tonga ghoda)

| # | Model | Creator | Licence | Rigged | Tris | Look | Verdict |
|---|---|---|---|---|---|---|---|
| 1 | Horse (free download), already in repo | pgonarg | CC BY 4.0 (repo record) | not recorded | not recorded | unknown | USE (keep) |
| 2 | [HORSE Realistic (DEMO FREE)](https://sketchfab.com/3d-models/horse-realistic-3d-model-demo-free-65d6a70a6721495f938c93e80a5998e4) | WildMesh 3D | "CC Attribution-NonCommercial" | yes, 100+ anims in paid version | 82.4k | realistic | REJECT: NC |
| 3 | [Horse Statue 01](https://polyhaven.com/a/horse_statue_01) | Rico Cilliers | "CC0" | no | 22K, 21.36 MB | realistic statue | REJECT: not a live horse, too big |

## Cow and calf

| # | Model | Creator | Licence | Rigged | Tris | Look | Verdict |
|---|---|---|---|---|---|---|---|
| 1 | [Farm Cow Animated Dairy cattle](https://sketchfab.com/3d-models/farm-cow-animated-dairy-cattle-0e780cb5ab6d457198ded7d4e191a03e) | Rukh3D | "CC Attribution" | animated ("animated by me"), rig not stated | 9.5k | likely realistic, dairy breed not zebu | MAYBE: not an Indian-looking cow, check look |
| 2 | [Cow](https://sketchfab.com/3d-models/cow-430ba6ec463649bd903f3aced3f0ad09) | anderlenolan | "CC Attribution" | not stated | 42.5k | unknown | MAYBE: heavy, would need shrink |
| 3 | [cow](https://sketchfab.com/3d-models/cow-b11b66f233df4818a70f7f30919c94e8) | pixelbutterfly | "CC Attribution" | not stated | 823 | low poly, probably stylised | MAYBE: very light, look doubtful |

- Calf: no licensed option found.
- Better Indian-cow route: re-skin the repo zebu bull (Mily, CC BY) as a cow. Her call.

## Buffalo and bullock/ox

- Already covered by repo files above (kenchoo buffalo, Mily zebu bull). No new search needed.

## Goat

- Already in repo (Tolibjon, CC BY 4.0). Nothing new.

## Sheep

| # | Model | Creator | Licence | Rigged | Tris | Look | Verdict |
|---|---|---|---|---|---|---|---|
| 1 | [Sheep](https://sketchfab.com/3d-models/sheep-bde71adba05e469a96035e69d234500f) | Stephengury | UNVERIFIED (page shows no licence) | not stated | 9.9k | unknown | REJECT: unknown licence |

- No licensed sheep found. OpenGameArt "sheep rigged textured and animated" blocked fetch, UNVERIFIED.

## Street dog

| # | Model | Creator | Licence | Rigged | Tris | Look | Verdict |
|---|---|---|---|---|---|---|---|
| 1 | [Dog](https://sketchfab.com/3d-models/dog-9e7631d6dfd44420bbe4dd87eb487170) | decreater5lol | "CC Attribution" | not stated | 3.6k | unknown | MAYBE: check it looks like a pariah dog |
| 2 | [Dog](https://sketchfab.com/3d-models/dog-e84831a3f7bb4a99b5997e8f2252003c) | nigels | "CC Attribution" | not stated | 1.5k | probably low poly | MAYBE: very light, look doubtful |
| 3 | [dog](https://sketchfab.com/3d-models/dog-e395f26615ca445ab32f01ded17ff3bf) | neighbor (kylekip) | "CC Attribution" | not stated | 52.8k | likely realistic | MAYBE: heavy, 22k downloads, breed unknown |

- None confirmed as an Indian street dog shape. Nothing rigged confirmed.

## Cat

| # | Model | Creator | Licence | Rigged | Tris | Look | Verdict |
|---|---|---|---|---|---|---|---|
| 1 | [Cat](https://sketchfab.com/3d-models/cat-16c3444c8d1440fc97fdf10f60ec58b0) | Muru | "CC Attribution" | not stated | 4.3k | unknown | MAYBE: 9k downloads, check look |
| 2 | [cat](https://sketchfab.com/3d-models/cat-780eade853c94c30860e980dca76b4de) | ninja19884465 | "Creative Commons Attribution" | not stated | 10k | unknown | MAYBE |
| 3 | [Domestic Cat](https://sketchfab.com/3d-models/domestic-cat-9bc6a1c67dff41f8a1f2d1798cb4dc3a) | RISD Nature Lab | "CC Attribution" | not stated | 1M | realistic scan | REJECT: 1M tris, no rig |

- Rejected on the way: Cat Kitty Animated Rigged (Game Props Factory): NoAI notice, paid.

## Hen, rooster, chicks, egg-laying hen

| # | Model | Creator | Licence | Rigged | Tris | Look | Verdict |
|---|---|---|---|---|---|---|---|
| 1 | Chicken, already in repo | pooiloui2 | CC BY 4.0 (repo record) | not recorded | not recorded | unknown | USE (keep for hen) |
| 2 | [Rooster (Animated)](https://opengameart.org/content/rooster-animated) | not shown | UNVERIFIED (page tags say CC0, no licence text) | yes, with normal map | not stated | not stated | MAYBE: needs licence check by a person |
| 3 | [Chicken](https://sketchfab.com/3d-models/chicken-43b259a031cd4ce2aab5017f331c03d5) | andmish | UNVERIFIED (none shown) | not stated | 540 | low poly | REJECT: unknown licence |

- Chicks: none licensed found. Rooster: only the unverified OpenGameArt one.
- Rejected on the way: Animalia Chicken (young) by GamesInMotion: no licence shown, preview of a paid pack.

## Ducks and geese

| # | Model | Creator | Licence | Rigged | Tris | Look | Verdict |
|---|---|---|---|---|---|---|---|
| 1 | [Duck_Walk (Free)](https://www.sketchfab.com/3d-models/duck-walk-free-415584bc3224484fba20a482592e2157) | Nyilonelycompany | "CC Attribution" | walk animation implied, not confirmed | 20.8k | likely realistic | MAYBE: heavy, shrink needed |

- Geese: none licensed. "Goose 19" (deep3dstudio) is paid, no licence shown, 96k tris. REJECT.
- OpenGameArt "Rigged Duck": no author or licence shown. UNVERIFIED.

## Donkey

- No free licensed model found. Results were paid (CGTrader, TurboSquid, Unreal Marketplace). No licensed option.

## Camel

| # | Model | Creator | Licence | Rigged | Tris | Look | Verdict |
|---|---|---|---|---|---|---|---|
| 1 | [camel](https://sketchfab.com/3d-models/camel-44ef2ea4b50a49e395e5e3ebbdc99f98) | omarme37 | "CC Attribution" | not stated | 23.2k | unknown | MAYBE: 11.7k downloads, static, shrink needed |
| 2 | [camel](https://sketchfab.com/3d-models/camel-e6fe6b7310c5460d9f29d7027e69d6e2) | Imad Hamouda | UNVERIFIED (none shown) | no, unrigged | 15.2k | unknown | REJECT: unknown licence |

## Pigeon (the bird)

| # | Model | Creator | Licence | Rigged | Tris | Look | Verdict |
|---|---|---|---|---|---|---|---|
| 1 | [Pigeon](https://sketchfab.com/3d-models/pigeon-ddd5ef4a94eb4159937a9de25c45697c) | kenchoo | "Creative Commons Attribution" | animated ("Simple animation"), rig not stated | 6.9k | unknown | USE: licence clear, 10k downloads, same author as our buffalo (one credit line) |
| 2 | [PIGEON ANIMATIONS](https://sketchfab.com/3d-models/pigeon-animations-6d8b37485212480bbc58dc052d711d8c) | PROTOFACTOR | UNVERIFIED ("Buy Royalty Free") | not stated | 2.4k | unknown | REJECT: paid |

## Crow, sparrow, parrot

- No licensed option verified for any of the three.
- Rejected: "well modeled Parrot" (topchannel1on1, 1.5k tris): store item, no licence shown.
- Rejected: "Birds" (Zacxophone, 810 tris): licence "Free Standard" plus a NoAI notice, species unnamed. Not CC0 or CC BY.
- Searches returned only paid CGTrader and itch.io crow packs. kag3d crow pack on itch.io not opened, UNVERIFIED.

## Peacock

| # | Model | Creator | Licence | Rigged | Tris | Look | Verdict |
|---|---|---|---|---|---|---|---|
| 1 | [Walking](https://sketchfab.com/3d-models/walking-a7976a719e5e40d2b1342b3023a3ee54) | nalindwivedi | "Creative Commons Attribution" | not stated | 7.6k | UNKNOWN subject (came up for a peafowl search, title is only "Walking") | MAYBE: open the preview to confirm it is a peacock |
| 2 | [Peacock](https://sketchfab.com/3d-models/peacock-77ebfe2aa4084e239bebb760bc848363) | Cesar Vonc | UNVERIFIED (only a NoAI notice shown) | not stated | 90.2k | realistic | REJECT: no licence stated, too heavy |

- Other peacock hits (VFX Grace, CGTrader) are paid.

## Squirrel

| # | Model | Creator | Licence | Rigged | Tris | Look | Verdict |
|---|---|---|---|---|---|---|---|
| 1 | [Squirrel](https://sketchfab.com/3d-models/squirrel-8f27d2144e5a477b9446d136ee56784f) | minecrafterpop1 | UNVERIFIED (none shown) | not stated | 8.3k | unknown | REJECT: unknown licence |

## Monkey (langur / macaque)

| # | Model | Creator | Licence | Rigged | Tris | Look | Verdict |
|---|---|---|---|---|---|---|---|
| 1 | [Rhesus monkey (modern)](https://www.sketchfab.com/3d-models/rhesus-monkey-modern-25011rp-99ac158aeee441429b8a1f329159a1af) | RLA Archaeology / Aidan Paul | "CC Attribution-NonCommercial" | not stated | 178k | realistic scan | REJECT: NC, 178k tris |

- No licensed langur found. Keep the code-built monkey in `src/animals.js`.

## Pig

| # | Model | Creator | Licence | Rigged | Tris | Look | Verdict |
|---|---|---|---|---|---|---|---|
| 1 | [[FREE] Java : Pig](https://sketchfab.com/3d-models/free-java-pig-1ce7f6b205d847adb5c441886e83bed3) | iJUNE | "Creative Commons Attribution" | 3 anims (idle, walk, death), rig not stated | 456 | stylised (game-block style) | REJECT: stylised |
| 2 | [Pig](https://sketchfab.com/3d-models/pig-e4dc0263d9034c56a589cd00a309aca0) | nimrayyy98 | UNVERIFIED (none shown) | not stated | 1.9M | unknown | REJECT: no licence, 1.9M tris |

- Quaternius pig (CC0, rigged) exists but is stylised. REJECT.

## Best pick per animal

- Horse, goat, hen, buffalo, bullock: keep repo files.
- Pigeon: kenchoo Pigeon (USE).
- Cow: Rukh3D (MAYBE), or re-skin the zebu.
- Dog, cat, duck, camel, peacock: MAYBE only, she must approve the look.

## No licensed option found

- Calf, sheep, chicks, rooster (verified), geese, donkey, crow, sparrow, parrot, langur, squirrel, realistic pig.
- A confirmed Indian-looking street dog, and a confirmed peacock.

## Not done

- No pictures seen, no files opened, no GLB inspected for rig or clips.
- Every MAYBE needs her look verdict before any download.
- Every CC BY pick needs a credit line in `docs/CREDITS.md` and a `tools/licence-records.json` entry when used.
