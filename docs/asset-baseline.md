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
