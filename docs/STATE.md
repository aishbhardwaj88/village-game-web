# State - rewritten every run, max 40 lines
Latest firing (9 Dec, scheduled, looks-list loop): NO-OP, no code change. node_modules
missing -> npm ci. HEAD arrived detached with its own stale commit history (not just a
stale pointer this time) - fixed via `git fetch origin main && git checkout -B main
origin/main` per the known-quirk recipe; origin was already at 1b2afab (same as the
detached HEAD), so nothing was lost. gh still Bash-denied, CC0 sites not re-tested this
run (no new reason to, A6).
Last updated: 9 Dec, scheduled run.
LAST_FULL_PASS=dd8024f (unchanged - Tier 2 still can't finish here, check 5 crashes)
## This run
- Row 67 (load time): re-ran world-validator.js fresh against a real build:unchecked
  dist (not skipped). Checks 2/3 PASS. Check 1 (wall overlap) FAILs on the same 2
  parked vehicles as last run (tractor/bike vs missionsLayout.js, 5a-MAP position
  issue, not touched). Check 5 ("solid geometry sampling") crashed again ("Target
  crashed") - confirms the container limit is still real this firing, not stale info.
- Learned this run: `npm run build` (the full Tier 2 chain) stops at its FIRST step,
  licence-audit --check, which has failed for weeks on the same 21 pre-existing
  unowned-source files (signage-atlas, vehicles_baked, 2 hero characters, review-
  models.json). So `npm run build` never actually reaches vite build/world-validator/
  regression-check - Tier 2 verification only works by running `npm run build:
  unchecked` first, then the individual check script (e.g. `node tools/world-
  validator.js`) directly against that dist. Noted here so the next run doesn't
  waste a cycle rediscovering it.
- Tier 1 re-verified: build:unchecked exit 0, same advisories/budget (196.30 MB/90 MB
  cap, pre-existing licence-audit FAIL unchanged). missions-check 401/0/1 (temple bell,
  known, her call).
- Did NOT attempt the row-67 main.js-boot change (defer createRoamingTraffic's lane/
  petrol-path build past Play): it's Tier 2 (main.js boot) and check 5 just reconfirmed
  it can't be verified here. Same call as every prior run - not a new finding, so not
  attempted blind.
## Current state
- LOOKS LIST 1-6 settled/parked, item 8 (missions/console/bell/canal) settled 26-27
  Nov. Item 7 (load time) is the only real open thread, blocked on container capability.
- BUG_BASH: #9 (parked overlap, 2 instances, 5a-MAP), #10 (no repro), #39 (her answer
  owed), #67 (load time, in progress, container-blocked) open; rest FIXED/DONE.
  BACKLOG [ACTIVE]: all still gated (her taste, real-browser limit, CC0 403, 5a-MAP).
  GAME_COMPLETE.md is fully ticked - everything left is optional polish, not core work.
- docs/handoff.md is 700+ lines (3-day trim overdue; not done this run, A6/A10).
## Next items
1. Row 67: needs a working check 5/6/9 run (or a real render) to land safely - keep
   re-testing container capability each firing, now via build:unchecked + direct
   script (see "learned this run" above), not via `npm run build`.
2. Re-check BUG_BASH/BACKLOG/NEEDS_YOU fresh each run - her message may unblock.
3. handoff.md archive trim: mechanical but needs careful date-sorted reading; do it
   as its own task, not as filler.
## Known about this container
- Fresh/not fresh varies by firing (node_modules missing this run -> npm ci).
- `npm run build` (not build:unchecked) always stops at licence-audit --check - use
  build:unchecked + a direct tool invocation to reach the browser-based checks.
- world-validator checks 2-4 CAN finish here; check 5 ("solid geometry sampling")
  still reliably crashes ("Target crashed"). Check 1 is a genuine map-position fail
  (2 parked vehicles), not a container issue.
- gh Bash-denied by auto-mode (static, account-level - stop re-testing).
