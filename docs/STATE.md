# State - rewritten every run, max 40 lines
Last updated: 8 Dec, run 458. HEAD 379d84e at start (clean, no fix needed).
## This run's real work (code, not just verify)
- BUG_BASH row 57 follow-up: src/housePlants.js wallClusters() gets a relaxed
  last-resort fallback (drops only the "road can see it" openness test; every
  hard rule - wall gap 0.04-0.15 m, >=0.35 m off a platform, not on paving,
  >=0.6 m drawn-road clearance - unchanged) for a house whose strict pass found
  zero cluster, capped at 3 plants so it can't blow budget.
- house-plants-check: bare-neighbour pairs 16 -> 1, coverage 80.4% -> 98.5%,
  total instances 2080 -> 2478 (budget 2500, not exceeded). The 1 residual pair
  (idx 321/332, design F) sits wall-flush with a neighbour (plantWallDist 0,
  no 0.04-0.15 m gap exists anywhere) and <0.6 m from the road on every side -
  a map-layout spacing problem (5a-MAP: parked, not a planner bug, not her-call).
- Row 42 (lane-blocking tomato/chilli/sapling row) CLOSED by supersession, no
  new patch: handPumps.js has no plant code; farmSites.js boundary greenery and
  mapObjects.js gate plants both route through switches already off (new-layout
  vegetation.js, DECOR_PLANTS false); housePlants.js (the sole live decorative
  source) never draws tomato/chilli. No path in the build can reproduce it.
- Verified: build:unchecked exit 0 (same 195.8 MB/90 MB pre-existing advisory),
  check-dup-models/check-material-clone/place-visibility-check PASS. licence-
  audit still FAILS (vehicles_baked/* unknown source) - pre-existing, unrelated.
## Current state
- LOOKS LIST 1-7 declared "ready" long ago; real refinement continued since via
  numbered BUG_BASH rows (plants/pots/greenery to row 57). "Settled" = "shipped,
  not frozen".
- docs/FINISH_LINE.md unchecked boxes are real-browser/GPU-gated (known limit).
- BACKLOG [ACTIVE] items are gated: real-browser/GPU, CC0-site 403, her taste
  call, [PAUSED-MAP], or shops-worker scope - nothing lifted this run.
- NEEDS_YOU.md (171 lines) has many open her-calls awaiting her look only.
## Next items
1. No unblocked BUG_BASH row open; take next open BACKLOG item (most are
   gated - re-check each gate before picking).
2. Confirm HEAD/build/missions each run when code changed since last verify;
   don't invent audits; her-gated items wait for her.
## Known about this container
- Fresh/not fresh varies by firing (node_modules missing -> npm ci, needed
  this run). Full-build browser steps miss the time budget on software-GL CPU
  - container limit, not the diff. gh is Bash-denied by auto-mode (static).
- HEAD can arrive detached with a stale local main - fix with git checkout -B
  main origin/main after confirming no local commits/changes (not needed today).
