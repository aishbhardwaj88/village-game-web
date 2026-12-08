# State - rewritten every run, max 40 lines
Last updated: 8 Dec 21:45 UTC, scheduled run. HEAD f9697f2, no code change (temple/sabzi fronts decided 2 Dec; moved-place coords in farmSites/furniture are anchor-relative; load already 6.4 MB per BUG_BASH 67).
Checks all green (licence-audit's pre-existing 21-file FAIL excepted, unrelated).
LAST_FULL_PASS=dd8024f
## This run
- Fresh full re-read of BUG_BASH.md, BACKLOG.md: nothing newly unblocked. Only
  genuinely open rows: #9 signboards (needs dist/+browser, container-limited,
  don't re-chase per A7), #10 bicycle freeze (no repro without her lane), #39
  Hindi line (her answer owed). BACKLOG [ACTIVE] all still gated (browser/GPU
  limit, CC0 403, her taste verdict, PAUSED-MAP).
- CC0 sourcing: tested polyhaven.com + ambientcg.com, both still proxy 403.
- missions-check fresh: 401 PASS/0 FAIL/1 WARN (temple_bell ambient, kept by
  design) - M1-M8/jobs/beats all green, confirms LOOKS LIST item 8 still settled.
- Tier 1 re-verified on HEAD: build:unchecked exit 0 (same advisories),
  dup-models/material-clone/place-visibility-check all PASS.
## Last code change (run 466)
- Row 66 residual fixed: wallPosterLayout.js guarantee pass now falls back to a
  loose road-facing wall when no strict one exists (16 houses with posters but
  none road-facing). Code-reasoned, not measured live yet - needs a real browser
  or her live dump to confirm the count drop.
## Current state
- LOOKS LIST 1-8 all settled or correctly parked; NEEDS_YOU.md "Looks fixes
  ready" line already carries the review links.
- BUG_BASH: only #9/#10/#39 open (all gated as above); row 66 fix unconfirmed
  live.
- BACKLOG [ACTIVE]: all gated, see above.
## Next items
1. Once a real browser/her live dump works: confirm row 66's 16-house count
   dropped (expected 9-zero-poster bucket unchanged, a paused map/position item).
2. Re-check BUG_BASH/BACKLOG/NEEDS_YOU fresh each run - another worker or her
   message may unblock something.
3. If a real browser becomes reliable here, rows 9/10 are next.
## Known about this container
- Fresh/not fresh varies by firing (node_modules missing -> npm ci, needed
  this run). Full-build browser steps miss the time budget on software-GL CPU -
  container limit, not the diff. gh is Bash-denied by auto-mode (static).
- HEAD can arrive detached with a stale local main - fix with git checkout -B
  main origin/main after confirming no local commits/changes.
- tools/check-dup-models + place-visibility-check are .js; check-material-clone
  is .mjs - wrong extension gives a misleading MODULE_NOT_FOUND.
