# State - rewritten every run, max 40 lines
Last updated: 8 Dec, run 457 (verify only: missions 401/0/1, build:unchecked clean, no code change since 456; handPumps/farmSites/mapObjects checked for row 42: no plants there, only produce props, so row 42 residual needs a render, not more code reading).
Prev: run 456. HEAD cd33415 at start (origin/main, clean, detached-HEAD
fixed via checkout -B main origin/main). Since last verify (974bd28/run453) ~20 src
files changed (wall-greenery/flowers/platform-pots/livestock-gait, rows 43-55) by
other work landed between firings - re-verified cold, not trusted: build:unchecked
clean (same 195.8MB/90MB advisory), missions-check 401/0/1, check-dup-models,
check-material-clone, place-visibility-check all PASS. licence-audit still FAILS but
UNKNOWN count improved 32->21 (not a regression, pre-existing category).
## This run's real work (code, not just verify)
- BUG_BASH row 42 (lane-blocking tomato/chilli row, her screenshot): measured bed c39
  and all 12 BEDS with node (drawnRoadClearance on real bedPoints) - no bed is within
  1.5 m of a drawn road (closest 1.89 m); RULES OUT c39/BEDS as the row-42 culprit
  (corrects the old "unidentified, needs a render" note - this didn't need a render).
  Added the same 1.5 m road-clearance gate to placedPropsNew.js buildBed() for
  defence-in-depth (0 points dropped today; crop-guard-check, placed-props-new-check,
  missions-check, build:unchecked all re-confirmed green after the edit).
- Row 42's real culprit is still open: not yet checked are src/handPumps.js
  surroundings and kit/mapObjects near-lane placements. Next run can pick this up.
## Current state
- LOOKS LIST 1-7 (her 24 Nov order) were declared "ready" in NEEDS_YOU.md (run ~140)
  and are awaiting her look; BUT real refinement continued well past that (rows
  43-55, 8-9 Dec: wall greenery, platform pots, flowers, livestock gait) - treat
  "settled" as "shipped, not frozen," her BUG_BASH notes keep reopening specifics.
- Row 55 (two cyclists same shirt) marked OPEN "Agent working" in BUG_BASH.md as of
  this run's start - did not touch outfit/clothing files to avoid collision.
- docs/FINISH_LINE.md unchecked boxes are real-browser/GPU-gated (A7 known limit),
  not broken gameplay.
- BACKLOG [ACTIVE] items are gated: real-browser/GPU, CC0-site 403, her taste call,
  [PAUSED-MAP], or shops-worker scope (re-read 437/443/445/446/456, nothing lifted).
- NEEDS_YOU.md (170 lines) has many open her-calls (margins/quotas/floors for
  greenery, pot placement, licence sources for ~21 files, cycle-zone feel, etc.) -
  awaiting her look only, do not re-decide without new info.
## Next items
1. BUG_BASH row 42 real culprit (handPumps.js, mapObjects near lanes) - unblocked,
   code-only, pick up next run.
2. Otherwise: confirm HEAD/build/missions each run when code changed since last
   verify; don't invent audits; her-gated items wait for her.
## Known about this container
- Fresh/not fresh varies by firing (node_modules missing -> npm ci). Full-build
  browser steps/cycle-sweep tools miss the time budget on software-GL CPU - container
  limit, not the diff. gh is Bash-denied by auto-mode (static, not transient).
- HEAD can arrive detached with a stale local main (fresh clone quirk) - fix with
  git checkout -B main origin/main after confirming no local commits/changes.
