# State - rewritten every run, max 40 lines
Latest firing (8 Dec, head-of-eng list): no code change. Temple/sabzi already decided 2 Dec; load size (10.7 MB) already her call in NEEDS_YOU; mandi/mela/khalihan/paani_tanki/bhatta follow the map via layout.js (default new); railway.js BED_X 392 and the wedding hall have no map coordinate, left alone. GitHub Actions status not readable here (gh is auto-mode denied). No node_modules, so no build run.
Last updated: 9 Dec, scheduled run. HEAD will be the new commit (real code change this
run, see below). Checks all green (licence-audit's pre-existing 21-file FAIL excepted).
LAST_FULL_PASS=dd8024f
## This run (real code change)
- Container ran clean this firing (no page-crash on sign-visibility-check, unlike most
  prior runs) - used the window to clear row 9's remaining unchecked cells.
- Verified clean (0 fail): cell 12,-3 (SH-004 push, previously unverified), 15,1, 16,0,
  11,1, 14,-2.
- Cell 9,-1: found a real new overlap, PB-yard_dairy-dairy sign 8/60 rays covered
  0.12-0.15 m by the dairy yard's own wall (hb_main). Fixed: src/signageReplace.js
  PUSH['PB-yard_dairy-dairy']=0.25 (same mechanism as the existing SH-004/SH-053
  fixes). Re-verified 0 fail.
- Cell 8,-3: found new_sign#115 (railway station post board) 36/60 rays covered
  0.1-0.38 m by the station building's own wall. NOT fixed - this is a map-coordinate
  post sign vs a zone-built wall, i.e. position/overlap work under CLAUDE.md 5a-MAP
  (map is being uprooted). Logged in BUG_BASH row 9 and here, left alone per standing
  order ("note an overlap, never fix it").
- Row 9 is now PARTIAL with exactly one known real overlap left (the parked railway
  one above); every other cell in its list has been checked at least once.
- Tier 1 re-verified on the new HEAD: build:unchecked exit 0 (same advisories),
  dup-models/material-clone/place-visibility-check/missions-check (401/0/1) all pass.
## Current state
- LOOKS LIST 1-8 still all settled or correctly parked (unchanged this run).
- BUG_BASH: #10 bicycle freeze (no repro) and #39 Hindi line (her answer owed) still
  open and gated; #9 now down to the one parked railway overlap above.
- BACKLOG [ACTIVE]: all still gated (her taste, real-browser/GPU limit, CC0 403,
  PAUSED-MAP) - re-checked fresh, nothing newly unblocked.
## Next items
1. If the container stays cooperative next run, do a full sign-visibility-check pass
   across every cell (not just the previously-crashing ones) - this run only had
   budget for the 6 that were unchecked, not a full re-sweep.
2. Re-check BUG_BASH/BACKLOG/NEEDS_YOU fresh each run - another worker or her
   message may unblock something.
3. Row 66 (wallPosterLayout guarantee-pass fallback) still needs a live/browser count
   confirmation, not yet available.
## Known about this container
- Fresh/not fresh varies by firing (node_modules missing -> npm ci, needed this run:
  no, present this run).
- sign-visibility-check.mjs page-crash rate varies a lot by firing - this run had 0
  crashes across 9 cells tried, most prior runs crashed on the same cells. Don't
  assume a crash means "permanently broken" - just retry on a future firing.
- HEAD can arrive detached with a stale local main - fix with git checkout -B
  main origin/main after confirming no local commits/changes.
- tools/check-dup-models + place-visibility-check are .js; check-material-clone
  is .mjs - wrong extension gives a misleading MODULE_NOT_FOUND.
- gh is Bash-denied by auto-mode (static); CC0 sites (polyhaven/ambientcg) still
  proxy 403 as of recent checks.
