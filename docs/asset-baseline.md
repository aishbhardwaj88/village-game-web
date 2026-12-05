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
