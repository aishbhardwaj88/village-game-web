# State - rewritten every run, max 40 lines
Latest firing (9 Dec, scheduled): no code change, real re-check (not a repeat audit).
Fresh container this run (node_modules missing -> npm ci). HEAD arrived detached with
a stale local main; `git status` showed clean, no local commits, so reset via
`git checkout -B main origin/main` to b11f346 (==origin/main, no push needed for that).
Last updated: 9 Dec, scheduled run. HEAD after this run's docs commit = new hash.
Checks all green (licence-audit's pre-existing 21-file FAIL excepted).
LAST_FULL_PASS=dd8024f
## This run
- Fresh read of BUG_BASH.md/BACKLOG.md/NEEDS_YOU.md: nothing newly unblocked.
- LOOKS LIST 1-8 (this firing's stored prompt, her 24 Nov notes) spot-checked, not
  just trusted: item 6 cycle physics (CYCLE_TOP_SPEED 25 km/h, CYCLE_SPRINT_SPEED
  32 km/h, push/roll accel ~1.9s to cruise) is well past the stale 24 Nov ask
  (cruise 20, sprint 27) - confirms later real feedback superseded it, "settled" is
  not stale. Row 38/60 (pond wallow buffalo motion) confirmed already fixed and
  live-verified (commit 87f5919, BUG_BASH row 60) - not a live gap.
- BUG_BASH: only #9 (one parked map-position overlap under 5a-MAP), #10 (bicycle
  freeze, no repro), #39 (Hindi line, needs her answer) still open - all unchanged,
  all genuinely gated (not actionable without her or the map landing).
- BACKLOG [ACTIVE]: re-checked fresh, all still gated (her taste call, real-
  browser/GPU container limit, CC0 sites 403, PAUSED-MAP). Nothing newly unblocked.
- Tier 1 re-verified on HEAD: build:unchecked, dup-models, material-clone,
  place-visibility-check, missions-check (401/0/1) all exit 0; licence-audit same
  pre-existing FAIL (21 unowned files, vehicles_baked/characters/signage scope,
  not ours per CLAUDE.md "other workers own these").
## Current state
- LOOKS LIST 1-8 still all settled or correctly parked (unchanged this run).
- BUG_BASH: #9 (1 parked railway-post overlap), #10 (no repro), #39 (her answer
  owed) still open and gated; everything else FIXED/DONE.
- BACKLOG [ACTIVE]: all still gated (her taste, real-browser/GPU limit, CC0 403,
  PAUSED-MAP) - re-checked fresh, nothing newly unblocked.
## Next items
1. Re-check BUG_BASH/BACKLOG/NEEDS_YOU fresh each run - another worker or her
   message may unblock something.
2. Row 66 (wallPosterLayout guarantee-pass fallback) still needs a live/browser
   count confirmation, not yet available in this container.
3. If the container runs a real browser cleanly on a future firing, use the window
   for a live-verify item (row 66, or BUG_BASH rows still marked FIXED-UNSEEN with
   no render), not another static sign-visibility sweep (row 9 is fully covered).
## Known about this container
- Fresh/not fresh varies by firing (node_modules missing this run -> npm ci).
- HEAD can arrive detached with a stale local main - fix with git checkout -B
  main origin/main after confirming no local commits/changes (git status first).
- tools/check-dup-models + place-visibility-check are .js; check-material-clone
  is .mjs - wrong extension gives a misleading MODULE_NOT_FOUND.
- gh is Bash-denied by auto-mode (static); CC0 sites (polyhaven/ambientcg) still
  proxy 403 as of recent checks (not re-tested this run, no reason to per A6).
