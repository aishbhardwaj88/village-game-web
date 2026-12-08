# State - rewritten every run, max 40 lines
Last updated: 8 Dec, run 465. HEAD 0bfda6d, checks all green (missions 0 FAIL). No code change.
exit 0, missions-check not re-run this run - no code touching it since last check).
## This run's real work (code, not just verify)
- No code change. HEAD had advanced past run 463's 09da61e (a live session landed
  row 65: her pick A answer for no-platform-house flowers, src/housePlants.js +
  tools/house-plants-check.mjs) and had not yet been re-verified by an hourly run,
  so did that: build:unchecked exit 0 (195.83 MB/90 MB, same advisories),
  check-dup-models, check-material-clone (real ext .mjs), place-visibility-check
  all PASS, no regression. licence-audit still FAILS, same pre-existing 21 files
  (signage-atlas + vehicles_baked + a few unknown-source models, unowned scope).
- house-plants-check still fails (10 pairs of bare houses, was 19) - confirmed this
  is the expected partial coverage of her row-65 rule (124 no-platform houses sit
  at the road edge; only 48 fronts have room for a legal flower strip), already
  logged in BUG_BASH row 65 by the session that built it - not a new bug, left as is.
## Current state
- LOOKS LIST 1-8 all settled or correctly parked; NEEDS_YOU.md "Looks fixes ready"
  line already carries the review links, unchanged this run.
- BUG_BASH: rows 9 (signboards, needs full dist/ this container can't finish), 10
  (bicycle freeze, not reproducible without her lane), 39 (Hindi line, her answer)
  are the only non-her-gated OPEN rows, unchanged this run.
- BACKLOG [ACTIVE] all still gated (her material-library verdict, real-browser/GPU
  limit, CC0 403 - not re-tried this run, retried last run and still unreachable,
  [PAUSED-MAP]).
## Next items
1. Re-check BUG_BASH/BACKLOG/NEEDS_YOU fresh each run - another worker or her
   message may unblock something this run didn't see.
2. If a real browser becomes reliable here (dist/ build finishes, no crash), rows
   9/10 are the ones to push on first.
3. Future rows landing between firings: re-verify Tier 1 on the new HEAD once,
   same as this run, before assuming them clean.
## Known about this container
- Fresh/not fresh varies by firing (node_modules missing -> npm ci, needed this
  run). Full-build browser steps miss the time budget on software-GL CPU -
  container limit, not the diff. gh is Bash-denied by auto-mode (static).
- HEAD can arrive detached with a stale local main - fix with git checkout -B main
  origin/main after confirming no local commits/changes (confirmed harmless again).
- tools/check-dup-models + place-visibility-check are .js; check-material-clone is
  .mjs - wrong extension gives a misleading MODULE_NOT_FOUND (hit again this run).
