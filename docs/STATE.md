# State - rewritten every run, max 40 lines
Last updated: 8 Dec, run 463. HEAD 09da61e == origin/main (rows 64 re-verified: missions 401/0/1, build:unchecked, dup-models, material-clone, place-visibility all exit 0).
== origin/main, no local commits - fixed with checkout -B main origin/main).
## This run's real work (code, not just verify)
- No code change. HEAD had advanced past run 460's 87f5919 (a live session landed
  rows 62-63: livestock walk-cycle gait, house pots/flowers planner) and had not
  yet been re-verified by an hourly run, so did that: build:unchecked exit 0
  (195.83 MB/90 MB, same advisories), missions-check 401/0/1, check-dup-models,
  check-material-clone (real ext .mjs), place-visibility-check, animal-motion-check
  (worst hoof-slide 0.15x, worst turn 2.00=cap), no-decor-plants-check all PASS, no
  regression. licence-audit still FAILS, same pre-existing 4 vehicles_baked/* files
  (unowned scope).
- Confirmed house-plants-check's "19 bare house pairs" is NOT a bug: correct result
  of her still-open NEEDS_YOU 8-Dec-late E/F-flowers call (default B = leave bare
  until she answers A/B/C) - left failing on purpose, src/housePlants.js untouched.
## Current state
- LOOKS LIST 1-8 all settled or correctly parked; NEEDS_YOU.md line 80 "Looks
  fixes ready" already carries the review links.
- BUG_BASH: rows 9 (signboards, needs full dist/ this container can't finish), 10
  (bicycle freeze, not reproducible without her lane), 39 (Hindi line, her answer)
  are the only non-her-gated OPEN rows. Rows 60-63 landed since run 460, verified
  clean above.
- BACKLOG [ACTIVE] all still gated (her material-library verdict, real-browser/GPU
  limit, CC0 403 - re-tried this run, polyhaven/ambientcg still unreachable,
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
