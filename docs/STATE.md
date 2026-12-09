# State - rewritten every run, max 40 lines
Latest firing (9 Dec, scheduled): no code change, real re-check (not a repeat audit).
HEAD arrived detached at c0d2cba with a stale local main; `git status` clean, no
local commits, so `git checkout -B main origin/main` (==origin/main, no push
needed). node_modules missing -> npm ci.
Last updated: 9 Dec, scheduled run. Checks all green (licence-audit's pre-existing
21-file FAIL excepted).
LAST_FULL_PASS=dd8024f
## This run
- Fresh read of BUG_BASH.md/BACKLOG.md/NEEDS_YOU.md: nothing newly unblocked.
- Looked hard at row 67 (load time, IN PROGRESS) for real next work: "shop stock
  build" is off-limits (src/kit/shops*.js is the shops worker's scope); "traffic
  bake after Play" (move createVehicleDrivers/roaming-traffic creation in
  makePostPlaySystems, src/main.js, to run after Play instead of as pre-Play
  shader/texture warming) is a real main.js-boot + vehicle-timing change - Tier 2
  per A7, and risks reintroducing the hitch that warming was built to prevent;
  not safely verifiable this firing without a live render, so NOT attempted -
  left as the next real candidate, not parked as gated.
- CC0 sites re-tested (polyhaven, ambientcg): still proxy 403.
- Tier 1 re-verified fresh on HEAD: build:unchecked exit 0 (196.30 MB/90 MB cap,
  same advisories), check-dup-models/check-material-clone/place-visibility-check
  all exit 0, missions-check 401/0/1. licence-audit same pre-existing FAIL (21
  unowned files, vehicles_baked/characters/signage scope, not ours).
## Current state
- LOOKS LIST 1-6 settled/parked (unchanged). Item 7 (load time) IN PROGRESS, see
  BUG_BASH row 67: test-box Play-ready 35.8-36.8s -> 28.3-29.4s, pre-Play bytes
  10.6 -> 6.4 MB already landed; not measured on her Mac yet.
- BUG_BASH: #9 (1 parked railway-post overlap), #10 (no repro), #39 (her answer
  owed), #67 (load time, in progress) still open; everything else FIXED/DONE.
- BACKLOG [ACTIVE]: all still gated (her taste, real-browser/GPU limit, CC0 403,
  PAUSED-MAP, shops-worker scope) - re-checked fresh, nothing newly unblocked.
## Next items
1. If a future firing gets a clean Tier 2 run (npm run build + regression-check
   actually finish - rare but has happened, e.g. 9 Dec sign-visibility-check),
   use that window to try the row-67 "traffic bake after Play" move for real,
   with a proper before/after check, not guess it unverified.
2. Re-check BUG_BASH/BACKLOG/NEEDS_YOU fresh each run - another worker or her
   message may unblock something.
3. Row 66 (wallPosterLayout guarantee-pass fallback) still needs a live/browser
   count confirmation, not yet available in this container.
## Known about this container
- Fresh/not fresh varies by firing (node_modules missing this run -> npm ci).
- HEAD can arrive detached with a stale local main - fix with git checkout -B
  main origin/main after confirming no local commits/changes (git status first).
- tools/check-dup-models + place-visibility-check are .js; check-material-clone
  is .mjs - wrong extension gives a misleading MODULE_NOT_FOUND.
- gh is Bash-denied by auto-mode (static); CC0 sites (polyhaven/ambientcg) still
  proxy 403 as of this run.
