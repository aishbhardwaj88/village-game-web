# State - rewritten every run, max 40 lines
Latest firing (9 Dec, scheduled, looks-list loop): NO-OP, no code change. Clean tree,
HEAD==origin/main at 779cb55 -> no checkout needed this run. node_modules missing ->
npm ci. gh still Bash-denied, CC0 sites not re-tested this run (no new reason to, A6).
Last updated: 9 Dec, scheduled run.
LAST_FULL_PASS=dd8024f (unchanged - Tier 2 still can't finish here, check 5 crashes)
## This run
- Followed STATE's own "worth re-trying" note: re-ran world-validator.js. Checks
  2/3 PASS, check 5 ("solid geometry sampling") crashed again ("Target crashed") -
  confirms the container limit is still real, not stale info.
- NEW this run: check 1 ("no wall overlap") FAILed on 2 parked vehicles - tractor
  at missionsLayout.js:95 (x637.4,z32.2; already relocated 3x, 22/27/30 Nov, each
  time a DIFFERENT nearby collider had moved) and bike at missionsLayout.js:185
  (house()-relative anchor). Both are position/overlap against the CURRENT map.
  Per CLAUDE.md 5a-MAP ("never spend a cycle on positions/overlaps a layout change
  destroys... note an overlap, never fix it"): logged in handoff.md, not touched.
- Cross-checked tools/vehicle-overlap-check.mjs (node-only, no browser): still 0
  FAIL. It only tests vehicle/vehicle and vehicle/square overlap, not real wall
  mesh geometry, so it structurally can't catch this class of bug - not a tool bug,
  just a different, narrower check. Left as is (A6: no new validator without a
  real escaped bug).
- Tier 1 re-verified on clean tree: build:unchecked exit 0, same advisories/budget
  (196.30 MB/90 MB cap, pre-existing licence-audit FAIL unchanged, 21 unowned files).
- Row 67 (load time): still only one real candidate left, "traffic bake after Play"
  (defer createRoamingTraffic's buildLaneGraph/buildPetrolPath construction, ~32ms
  measured in isolation, off the pre-Play critical path). Still Tier 2 (main.js
  boot) and still can't be verified here (checks 5/6/9 crash) - not attempted blind,
  same call as every prior run on this item.
## Current state
- LOOKS LIST 1-6 settled/parked. Item 7 (load time) IN PROGRESS (BUG_BASH row 67).
- BUG_BASH: #9 (parked overlap, now 2 more of the same class found this run), #10
  (no repro), #39 (her answer owed), #67 (in progress) open; rest FIXED/DONE.
  BACKLOG [ACTIVE]: all still gated as before (her taste, real-browser limit, CC0
  403, or 5a-MAP).
- docs/handoff.md is 700+ lines (3-day trim overdue; not done this run, A6/A10 -
  note tidying is not real game work, only do it when it's the actual task).
## Next items
1. Row 67: traffic-bake-after-Play still needs a working checks 5/6/9 run (or a
   real render) before it can land safely - keep checking container capability
   each firing rather than assuming it.
2. Re-check BUG_BASH/BACKLOG/NEEDS_YOU fresh each run - her message may unblock.
3. handoff.md archive trim: mechanical but needs careful date-sorted reading first;
   do it as its own task, not as filler.
## Known about this container
- Fresh/not fresh varies by firing (node_modules missing this run -> npm ci).
- world-validator checks 2-4 CAN finish here; check 5 ("solid geometry sampling")
  still reliably crashes ("Target crashed"). Check 1 now genuinely fails (map
  overlap, not container) - don't mistake that for a container issue next time.
- gh Bash-denied by auto-mode (static, account-level - stop re-testing).
