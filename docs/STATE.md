# State - rewritten every run, max 40 lines
Last updated: 8 Dec, run 454 (no-op: HEAD==origin/main 13deb60, 4 real commits since
last verify 974bd28/run453, all wall-greenery/row-43-44 work; re-ran build:unchecked
(clean, same 195.8MB/90MB advisory), missions-check (401/0/1 same), check-dup-models +
place-visibility-check (both pass) - no regression. licence-audit same known 32-file
fail. Spot-checked 2 LOOKS LIST items in code instead of trusting log cold: haystacks.js
roughness=1 present (item 3 genuinely done); chauraha buildings (item 2) reconfirmed
already fully investigated, her building names still awaited. gh Bash-denied
(auto-mode). CC0 sites re-tried live: still proxy 403. No agents.
## Current state
- docs/archive/GAME_COMPLETE.md says core game done. LOOKS LIST 1-8 settled ~run 140 -
  this run's firing re-describes it verbatim, nothing new to act on.
- docs/FINISH_LINE.md still has real unchecked boxes (missions/side-jobs/console-
  errors/final-art/final-gate) - NOT broken gameplay, missions-check passes 401/0/1
  every run since 389, unchecked only because CLAUDE.md 11 needs a real-browser
  screenshot this container's headless GPU can't produce (A7 known limit).
- BACKLOG [ACTIVE] all gated: real-browser/GPU limit, CC0-site 403, her taste call,
  [PAUSED-MAP], or shops-worker scope. Re-read in full runs 437/443/445/446, none
  newly unblocked. Stop re-reading cold every run (A6); only re-check if something
  here says a gate may have lifted.
- "load lane"/"missions lane" scheduled tasks: branches gone from origin (run 444),
  nothing recoverable, flagged in NEEDS_YOU.md already.
- NEEDS_YOU.md has many open her-calls (cycle/tractor feel, plant colours, vendor
  carts, pot-quota/plant-floor relax asks, 8/9-Dec her-list verdicts, slim-model
  deletes/placement, wall-greenery 1.5m-vs-2.5m clearance) - awaiting her look only.
- BUG_BASH: 23/25 rows FIXED-UNSEEN or PASS; row 9 (shops-worker scope) and row 10
  (bicycle freeze, not reproduced) still open.
- public/assets ~195MB vs 90MB cap - pre-existing, known, not a regression.
## Next items
1. Everything actionable by this loop is done; rest needs her verdict or a real
   browser/GPU/CC0-network this container lacks.
2. If a future container gets CC0 network or working headless GPU, that's the moment
   to revisit the gated BACKLOG items above.
3. Otherwise: confirm HEAD/build/missions each run when code changed since last
   verify, log one line, don't re-derive the same gated conclusion at length.
## Known about this container
- Fresh/not fresh varies by firing (node_modules missing -> npm ci). Full-build
  browser steps/cycle-sweep tools miss the time budget on software-GL CPU - container
  limit, not the diff. gh is Bash-denied by auto-mode (static, not transient).
