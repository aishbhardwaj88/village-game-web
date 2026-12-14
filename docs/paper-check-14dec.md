# Paper round check, 14 Dec 2026 (branch `paper-round`)

## How it was checked
- Local copy of the branch in a headless browser, not the live site (the live site builds from `main`, which has no paper round).
- Each stop: the player was placed at a spot reachable from a road, then the throw (Q key) or the meeting was played.
- Cycle path: a flood fill over the collision data from road points 20 m or more away to each stop.
- Ring cover: a top-down height map around each ring. Ring look: overhead pictures, in `tmp/paper-probe/` on the computer that ran it.

## Result
- All 29 stops could be completed, all 22 throws registered, and all 7 people were present and talked.
- After that run, the separate dak ghar throw was removed (art director's call: the postman meeting happens there). The route is now 28 stops and 21 throws.

## Fixed
- 15 rings (14 after the dak ghar throw was removed) were partly hidden by roofs, walls, crops or raised ground. Moved to clear spots:

| Stop | New spot (x, z) | Moved about |
|---|---|---|
| bazaar | 595.2, -96.1 | 5 m |
| bhatta | 667.5, -147.8 | 5 m |
| fields | 607, -215.5 | 4 m |
| khalihan | 551.1, -147.3 | 5 m |
| mandi | 538, -171.9 | 3 m |
| bus adda | 519.1, -96.3 | 11 m |
| station | 401, -104 | 12 m |
| cane | 410, 8.5 | 3 m |
| gaushala | 469.3, -36.6 | 3 m |
| health centre | 585.5, 52 | 2 m |
| gurukul | 644.4, 132.4 | 1 m |
| tubewell | 711.2, 15.2 | 4 m |
| haveli | 670.4, -36.8 | 2 m |
| chai stall | 596.6, 11.5 | 3 m |

- Rings sank into road surfaces. All rings are now drawn 7 cm higher.
- Postman: during the paper round he now waits at the dak ghar door until met. He stays there until the player is more than 40 m away, then is back on his round. His objective line now reads "the postman at the dak ghar". Tested: waiting, not inside a wall, talks, stays while near, walks again after.
- Licence records added for the 22 files (`docs/CREDITS.md` and `tools/licence-records.json`). `npm run licence:check` passes with warnings.

## Needs the art director
- Bus adda and station rings moved the furthest: please look.
- The dry-fruit photo on the general store boards SH-130, 131 and 132 has no recorded source.
- Tripo plan: paid or free, and which month? Until answered, the Tripo characters count as not cleared for selling.
- The baked vehicle pages still contain the David Brown 25D tractor (rejected 2 Dec). It is credited. Whether it still shows in the game was not checked.

## Not checked
- The live game, a full ride on the cycle, the on-screen Throw button, phones, and how rings look from the riding camera.

## Other checks
- `npm run licence:check`: passes with warnings.
- Missions check: 401 pass, 0 fail, 1 warning.
- `npm run build` stops at the plant placement check, which reads plant data this work did not change. The later steps were run one by one and fail: asset size (239 MB against 56 MB), the child's walking route and two missing carts (world validator), 18 collision failures (child's route, canal), 5 site-slot failures, slot-swap. None were compared with the version before this work.
- Movement regression check, normal software renderer: unreliable on the busy test computer. Untouched story version: walk and bike failed. With these changes: once walk, bike, tractor and trolley-into-wall failed; two repeat runs did not reach the tests.
- Same check on the real graphics card, both versions: walk, bike, tractor and cart pass with the same distances. Both fail the same four "reach a place" checks and both crash at the trolley-into-wall step, so that one step is NOT verified.
