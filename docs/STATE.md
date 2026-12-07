# State - rewritten every run, max 40 lines
Last updated: 7 Dec, run 424 (no-op on new ground - see handoff.md for what was
actually tried). gh still Bash-denied, polyhaven/ambientcg still proxy-403
(reconfirmed run 422, not re-checked 423/424 - see repeat-audit note below).
LOOKS LIST 1-8 settled ~run 140, not re-audited. Temple/sabzi decided 2 Dec; moved
places packed-driven; load cut is her look call. deploy.yml is workflow_dispatch
only (her 8 Dec order) - no auto-CI to confirm anymore, don't phrase as pending.
## Current state
- Repeat-audit note (run 424): the Project's own instructions say don't start
  monitoring loops or repeat audits, measure first then propose. gh/polyhaven/
  ambientcg/missions-check gave the identical result 30+ straight runs - stop
  re-checking every run on a fixed cadence; only on real reason to think one
  changed, and say in the log it's being skipped.
- NEWEST, UNVERIFIED IN BROWSER: 3rd loading-screen fix, travel-switch, tractor
  driver+wheel-spin, bazaar cream-cap, bazaar-stuck-sweep+vehicleEscape.js+
  groundFeel.js (0 frozen starts). Code-reasoned + sim-checked only, SwiftShader
  crashes on press here - GPU-only to confirm. Don't rework blind (5a1).
- Run 424: bazaar-stuck-sweep.mjs --quick timed out >110s here (worse than run
  421's "full sweep >2min") - 14 glancing-dip WARN trials have no logged coords,
  needs a faster container or cheaper repro (not written, weigh vs A6). Don't
  keep re-running the sweep inline. Vehicle mergeStatic.js avenue (bus/tata_ace/
  eicher/thela/tractor/jeep/mini_truck/thela_b) is exhausted: scooters/
  iceCreamCarts/parkedOwners/cartCargo reuse those same shared models.
- BACKLOG.md [ACTIVE] all still need real-browser work, CC0 network, her taste
  call, or shops-worker cross-scope. GAME_COMPLETE.md says game is done.
  landLayout.js stays [PAUSED-MAP]. licence-audit --check still fails
  (pre-existing, not ours). public/assets ~195MB vs 90MB cap - pre-existing.
  "load lane"/"missions lane" sessions have NO repo push access - unowned,
  flagged 5 Dec, still open.
## Next items
1. Travel-switch/loading-screen/tractor-driver/ground-feel need her real-GPU
   verdict (review-link pattern). Don't rework blind.
2. 14 glancing-dip WARN: open, non-blocking, needs a faster repro first (above).
3. If "load lane"/"missions lane" get push access or deleted, read their work
   first / stop flagging them.
## Known about this container
- Fresh/not fresh varies by firing (node_modules missing -> npm ci, true again
  run 424). Headless browser loads fine; post-Play/long-ride, full-build browser
  steps, and bazaar-stuck-sweep.mjs (quick or full) all miss a run's time budget
  on software-GL CPU (reconfirmed run 424) - container limit, not the diff.
