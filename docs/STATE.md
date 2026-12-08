# State - rewritten every run, max 40 lines
Last updated: 8 Dec, run 466. HEAD will be this run's new commit. Checks all green
(licence-audit's pre-existing 21-file FAIL excepted, unrelated).
## This run's real work (code, not just verify)
- Fixed row 66 residual: 16 houses had 2+ posters but none on a road-facing wall.
  Cause (code read): the "every house gets a road-facing cluster" guarantee pass
  (src/kit/wallPosterLayout.js) only looks at `wallsOf`, built from strict `walls`
  only; a back-to-back row's sole road-facing wall can be a `looseWalls` one
  (failed the strict 0.8 m gap test), so those houses - already covered via a side
  wall - were invisible to the check and never tried on their road wall. Fix: the
  guarantee pass now falls back to the loose road-facing wall (one narrow notice,
  same width cap as the existing row-57 loose fallback) when no strict one exists.
- Added stats.roadWallBoxes/roadWallBoxesNoPoster to layoutWallPosters + a print
  line in tools/wallposter-layout-test.mjs (same metric as her live
  window.__wallPosterDump check) so this is machine-checkable without a browser.
  Could NOT get a before/after count here: the test's synthetic boxes keep a
  minimum gap (never truly back-to-back), so the fix is code-reasoned, not
  measured - said so plainly in BUG_BASH row 66 and handoff. Needs a real browser
  or her next live dump to confirm the 16 -> lower count.
- Tier 1 verified (one-file builder change, no movement/collision/materials.js/
  main.js touched): build:unchecked exit 0 (195.83 MB/90 MB, same advisories),
  dup-models/material-clone/place-visibility-check all exit 0. licence-audit still
  fails, same pre-existing 21 files (signage-atlas + vehicles_baked + unknown
  sources), unrelated to this change.
## Current state
- LOOKS LIST 1-8 all settled or correctly parked; NEEDS_YOU.md "Looks fixes ready"
  line already carries the review links, unchanged this run.
- BUG_BASH: rows 9 (signboards, needs full dist/ this container can't finish), 10
  (bicycle freeze, not reproducible without her lane), 39 (Hindi line, her answer)
  are the only non-her-gated OPEN rows. Row 66 now has a code fix for the
  road-facing-wall residual, unconfirmed live (see above).
- BACKLOG [ACTIVE] all still gated (her material-library verdict, real-browser/GPU
  limit, CC0 403 - not re-tried this run, [PAUSED-MAP]).
## Next items
1. Once a real browser/her live dump works: confirm row 66's 16-house count
   dropped and that the 9-zero-poster bucket is unchanged (expected: unfixable
   without moving buildings, a paused map/position item per 5a-MAP).
2. Re-check BUG_BASH/BACKLOG/NEEDS_YOU fresh each run - another worker or her
   message may unblock something this run didn't see.
3. If a real browser becomes reliable here (dist/ build finishes, no crash), rows
   9/10 are the ones to push on first.
## Known about this container
- Fresh/not fresh varies by firing (node_modules missing -> npm ci, needed this
  run). Full-build browser steps miss the time budget on software-GL CPU -
  container limit, not the diff. gh is Bash-denied by auto-mode (static).
- HEAD can arrive detached with a stale local main - fix with git checkout -B main
  origin/main after confirming no local commits/changes (confirmed harmless again).
- tools/check-dup-models + place-visibility-check are .js; check-material-clone is
  .mjs - wrong extension gives a misleading MODULE_NOT_FOUND (hit again this run).
