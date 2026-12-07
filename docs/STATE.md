# State - rewritten every run, max 40 lines
Last updated: 7 Dec, run 427. gh still Bash-denied, polyhaven/ambientcg still
proxy-403 (reconfirmed this run). LOOKS LIST 1-8 settled ~run 140, not re-audited.
Temple/sabzi decided 2 Dec; moved places packed-driven; load cut is her look call.
deploy.yml is workflow_dispatch only (her 8 Dec order) - no auto-CI to confirm
anymore, don't phrase as pending.
## Current state
- Run 428 (7 Dec): no game work open. missions-check 401 PASS/0 FAIL/1 WARN; temple/sabzi/moved places/load already settled (NEEDS_YOU 121-122, BACKLOG line 3). Tier 0, nothing built.
- Run 427: docs-only. Re-checked BUG_BASH row 21's open residue ("29 live climbs
  near canal bridge ramps, unchecked") against current code: src/playerVehicleGuard.js
  riseBlocked()'s MAX_Y=0.12 invariant (added 5-7 Dec, after the 29-climb number was
  measured) blocks a cycle entering any raised ground past stepLimit outside a
  declared src/noVehicle.js RAMPS rect; the old canal.js pulia (PULIA_X, x~783) is
  not in RAMPS. tmp/pulia-climb-check.mjs (one-off, real riseBlocked/RAMPS calls):
  10/10 approaches stop before the deck. Updated docs/BUG_BASH.md row 21 with this
  evidence. No src/ change, nothing to build/verify (Tier 0).
- Run 426: fixed BUG_BASH #1 for real (banana) - see prior entries/git log for detail.
- NEWEST, UNVERIFIED IN BROWSER (runs ~417-422): loading-screen fix, travel-switch,
  tractor driver+wheel-spin, bazaar cream-cap, vehicleEscape.js+groundFeel.js (0
  frozen starts in sweep). Sim-checked only, SwiftShader crashes on press - GPU-only
  to confirm.
- 14 glancing-dip WARN (bazaar-stuck-sweep): open, non-blocking, needs a faster
  repro (--quick times out >110s here). Don't re-run the sweep inline (A6).
- BACKLOG [ACTIVE] all gated: real-browser/GPU, CC0 network, her taste call, or
  shops-worker scope. GAME_COMPLETE.md says game is done. landLayout.js stays
  [PAUSED-MAP]. public/assets ~195MB vs 90MB cap - pre-existing. "load lane"/
  "missions lane" sessions have NO repo push access - unowned, flagged 5 Dec.
- BUG_BASH: 23/25 rows FIXED-UNSEEN or PASS; row 9 (line through signboards) OPEN,
  cause not found, needs her screenshot, looks shops-worker scope; row 10 (bicycle
  freeze) IN PROGRESS, her exact lane still not reproduced - don't flip to
  FIXED-UNSEEN on generic sweep evidence alone.
## Next items
1. Travel-switch/loading-screen/tractor-driver/ground-feel/cycle-sweep need her
   real-GPU verdict (review-link pattern). Don't rework blind.
2. 14 glancing-dip WARN: needs a faster repro first (above).
3. BUG_BASH #9 (line through signboards) and #7 (gas godown stock) look like
   shops-worker scope - left alone.
4. If "load lane"/"missions lane" get push access or deleted, read their work
   first / stop flagging them.
5. src/canal.js (old-layout pulia/bridge at CANAL_DX=786) is unconditionally built
   in main.js (scene.add(buildCanal()), NOT gated by isNewLayout()) alongside
   kit/landCanal.js's new-layout canal (X~824) - two canals may coexist in the live
   (default new-layout) game. Did not touch: this is map/layout territory
   (CLAUDE.md 5a-MAP), flagging only, not fixing.
## Known about this container
- Fresh/not fresh varies by firing (node_modules missing -> npm ci). Headless
  browser loads fine; post-Play/long-ride, full-build browser steps, and the
  cycle/bazaar-sweep tools all miss a run's time budget on software-GL CPU -
  container limit, not the diff.
