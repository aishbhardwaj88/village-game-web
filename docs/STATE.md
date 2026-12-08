# State - rewritten every run, max 40 lines
Last updated: 8 Dec, run 458. HEAD 379d84e at start (origin/main, clean, attached
cleanly, no detached-HEAD fix needed this time).
## This run's real work (code, not just verify)
- BUG_BASH row 57 follow-up (the known 16-bare-pair gap in the house-plant planner,
  src/housePlants.js): added a relaxed last-resort earth-cluster fallback for a
  house/compound whose strict (road-visibility-gated) pass found zero cluster -
  drops only the "road can see it" openness test, every hard rule (wall gap
  0.04-0.15 m, >=0.35 m off a platform, not on paving, >=0.6 m drawn-road
  clearance) still applies unchanged, capped at 3 plants so it can't blow budget.
- Result (tools/house-plants-check.mjs, real plan data): bare-neighbour pairs 16
  -> 1, coverage 80.4% -> 98.5%, total instances 2080 -> 2478 (budget 2500, was
  not and is not exceeded).
- Residual 1 pair (idx 321/332, both design F): measured directly - their own
  wall sits flush with a neighbour (plantWallDist 0 at every candidate, no 0.04-
  0.15 m gap exists) and is <0.6 m from the drawn road on every side. This is a
  spacing/overlap problem in the CURRENT map layout, not a planner bug; per
  CLAUDE.md 5a-MAP (map is being uprooted - never spend a cycle on positions/
  spacing the layout change will destroy) this is left as is, not a her-call.
- Verified: build:unchecked exit 0 (same 195.8 MB/90 MB pre-existing advisory,
  not a regression), check-dup-models PASS, check-material-clone PASS, place-
  visibility-check PASS. licence-audit still FAILS (vehicles_baked/* unknown
  source) - pre-existing, unrelated to this diff, not touched.
- Docs updated: BUG_BASH.md row 57b (new finding, row 57 itself untouched/
  unreworded), handoff.md (this run), this file.
## Current state
- LOOKS LIST 1-7 (her 24 Nov order) were declared "ready" in NEEDS_YOU.md long
  ago; real refinement continued since via numbered BUG_BASH rows (plants/pots/
  greenery through row 57). Treat "settled" as "shipped, not frozen".
- Row 42 (BUG_BASH, lane-blocking tomato/chilli/sapling row): culprit STILL not
  named. Ruled out so far: natureScatter, plantClusters, stagedGreenery,
  slimAssets, mapObjects, all BEDS, bed c39. Not yet checked: src/handPumps.js
  surroundings, src/farmSites.js shop-stall produce piles. Unblocked, code-only.
- docs/FINISH_LINE.md unchecked boxes are real-browser/GPU-gated (A7 known
  limit), not broken gameplay.
- BACKLOG [ACTIVE] items are gated: real-browser/GPU, CC0-site 403, her taste
  call, [PAUSED-MAP], or shops-worker scope - nothing lifted this run.
- NEEDS_YOU.md (171 lines) has many open her-calls awaiting her look only.
## Next items
1. BUG_BASH row 42 real culprit (handPumps.js, farmSites.js produce piles).
2. Otherwise: confirm HEAD/build/missions each run when code changed since last
   verify; don't invent audits; her-gated items wait for her.
## Known about this container
- Fresh/not fresh varies by firing (node_modules missing -> npm ci, needed this
  run). Full-build browser steps miss the time budget on software-GL CPU -
  container limit, not the diff. gh is Bash-denied by auto-mode (static).
- HEAD can arrive detached with a stale local main - fix with git checkout -B
  main origin/main after confirming no local commits/changes (not needed today).
