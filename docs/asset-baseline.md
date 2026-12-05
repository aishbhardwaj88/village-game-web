# Slim-assets baseline (HEAD c06883d, 5 Dec)

Production build via `npm run build:unchecked`, copied to tmp/baseline-dist (not committed).

## Load
- Bytes to Play ready (tools/load-time-test.mjs, 4G throttle, 4x CPU): **4.36 MB** (title painted at 0.15 MB, 733 ms)
- Seconds to Play ready: 60.3 s (noisy container, software GL; ignore, trust bytes)
- public/assets: **243 MB** (`du -sm`; build:unchecked budget note lists 26 models with 4096 px textures)
- dist: 180 MB

## Per camera (NOT MEASURED, software GL page crashes after Play)
Two attempts (swiftshader, 960x600, ?dev=1): first run blocked on the "Choose your character" card (frame data invalid, 16.7 ms vsync, calls 0); second run (after picking Boy) "Target crashed". Frame time, draw calls, triangles and shadow calls are therefore missing. Use a real GPU machine, or tools/perf-check-zones.mjs there.

Cameras to use (player verified standing at the spot via d.player.position; camRig pitch -0.15, distance 5):

| View | Player x,z | camRig.yaw | Camera pos (x,y,z) |
|---|---|---|---|
| main road (highway spawn) | 608.0, -121.5 | 2.793 | 609.7, 1.5, -126.1 |
| chowk lane | 601.9, 26.5 (chowk anchor, z+10) | 0 | 601.9, 1.5, 31.4 |
| yard (dairy) | 441.5, -7.8 (dairy anchor, z+10) | 0 | 441.5, 1.7, -4.4 |
| fields | 603.5, -206.0 (field anchor, z+10) | 0 | 603.5, 1.5, -201.1 |
| pond | 493.8, 29.7 (pond anchor, z+10) | 0 | 493.8, 1.5, 34.6 |

Script: tmp/baseline-cams.mjs (needs a click on the "Boy" card after Play). No screenshots committed (all captured the character card).

## Per camera, measured 5 Dec in the real browser pane (debug panel, live build before any slim placement)
The pane renders slowly (fps 2-14 while still streaming), so frame time is NOT comparable; draw calls, triangles and shadow casters are the numbers to compare. Measured 45 s after Continue, ?debug=1&at=x,z.

| View | Draw calls (main) | Triangles | Shadow casters | fps shown |
|---|---|---|---|---|
| main road 608,-121.5 | 413 | 2344k | 152 | 3 |
| chowk lane 601.9,26.5 | 364 | 2095k | 192 | 2 |
| yard (dairy) 441.5,-7.8 | 243 | 1176k | 85 | 14 |
| fields 603.5,-206 | 250 | 1280k | 61 | 7 |
| pond 493.8,29.7 | 261 | 1469k | 98 | 8 |

Note: the live game already exceeds the old CLAUDE.md caps (150 draw calls, 400k tris). Limits for this project: at each camera draw calls at most +100 over this table, frame time at most 10 percent worse.

## 5 Dec gap-audit run (after 2 thali rows)
- slim folder 23.4 MB (116 files, unchanged), public/assets 241 MB (`du`), no file added or shrunk, so bytes to Play unchanged (slim loads after Play)
- Draw calls, triangles, frame time: NOT re-measured. tools/camera-measure.mjs crashed on main road ("Target crashed") and chowk. perf-check-calls and perf-check.js not run (same software GL limit). Added load is 2 instanced thalis (0.06 MB model), no shadows

## 5 Dec load pass (Q2, Sonnet, measured in the built-in pane on the live site, warm service worker)
BEFORE (live 88b4754, 598,70 standing, pane fronted):
- Page JS 2.4 MB (main 0.91, vendor 0.82, data 0.67); first 3 s: 171 requests, 11.8 MB; by 31 s: 269 requests, 20.4 MB (mostly vehicles_free 4.8, props 5.6, models 1.8)
- Marks: mainStart 349 ms, mainSyncEnd 1.48 s, deferred 1.94 s, models released 2.66 s, world built / Play ready 6.8 s (pane, SW cache warm)
- **15 model files fetched 2-3 times in one session = 3.13 MB of the 20.4 MB duplicated** (moped x3, bicycle x2, scooty, pots, pumps, buckets)
- Standing frame time 8.3 ms p50 (120 Hz), logic 0.1 ms and render CPU 0.5 ms per frame; no long tasks. Hitches happen when moving, caused by plant and slim sets all re-sorting in the same frame
- The pane throttles rAF to 1 fps after about 1.5 s of any call, so riding frame time, per-area renderer.info and cold-network timings were NOT measurable. Last good draw call and triangle numbers are the 5 Dec table above (250-413 calls, 1.2-2.3M tris)
- Static: public/assets 241 MB, models 155 MB, slim 23 MB; ten hero GLBs 6.8-9.1 MB in git but char-diet ships them at 4.8-5.5 MB (2048 skin); shadows are off (?shadows=follow only)
CHANGES: src/loaders.js keeps finished model bytes (files up to 1.2 MB, 12 MB total) so a second caller skips fetch + gunzip; src/realPlants.js and src/slimAssets.js refresh at most ~2 ms of sets per frame (skipped sets retry next frame).
AFTER: duplicate fetches expected 0 (not re-measured on the live site before push); hitch reduction not measurable in the pane. Verify with a real GPU machine.
