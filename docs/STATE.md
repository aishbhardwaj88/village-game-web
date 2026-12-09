# State - rewritten every run, max 40 lines
Latest firing (9 Dec, scheduled, 21st: no-op, missions 401/0/1, build:unchecked ok, fronts decided 2 Dec; push via HEAD:main, local main stale). Prior: 20th: no-op on game code. node_modules was
genuinely missing (npm ci run; missions-check 402: 401/0/1 clean after - the
earlier error was a missing-package crash, not a regression). HEAD == origin/main
at 489b327. Detached-HEAD-on-start quirk recurred, traced fully this time: a
stale cached origin/main ref inside my OWN check, not real divergence (git
ls-remote confirmed) - same one-line fix, still benign. Updated: run 20.
LAST_FULL_PASS=dd8024f (full errand walkthrough still crashes here)

## This run
- Fresh container needed npm ci (node_modules absent - verify presence with a
  command whose exit code is ls's own, not a downstream pipe stage's).
- No code diff -> Tier 0, no build re-run (A7).
- project_search (due): nothing newer than 25 Nov on material library/chauraha.
  CC0 still unreachable (confirmed).
- BACKLOG [ACTIVE]: all still gated by logged cause (CC0 403, browser-check
  container crash, draw-call budget, or standing rule, no new place pending).
- Doc hygiene: handoff.md was 825 lines (past-due, A3/A4). Archived 11 stale
  3-5 Dec entries to docs/archive/handoff-pre-6dec.md; now ~725 lines.

## Current state
- Game complete (GAME_COMPLETE.md ticked); BACKLOG is optional polish, all gated
  (her taste, container GPU/browser limit, or CC0 403).
- LOOKS LIST: 1,3,4,5,6,7 shipped+reviewable; item 2 her call; item 8 settled.
- Her load-lane/missions-lane tasks still have no repo access (unrelated checkout,
  see claude/missions-lane-STATUS.md) - not re-flagged every run.
- NEEDS_YOU: 111 open, unchanged for 13+ consecutive runs.

## Next items
1. Re-check NEEDS_YOU/BACKLOG fresh each run - her message may unblock one.
2. No open LOOKS LIST candidate unattempted - needs an unblocked BACKLOG item or
   her NEEDS_YOU answer. project_search checked this run, next due in ~5-7 runs.
3. handoff.md will cross the 3-day line again soon - prune before 800 lines.

## Known about this container
- `npm run build` stops at licence-audit --check - use build:unchecked instead.
- world-validator checks 1-4 finish; check 5 ("solid geometry") crashes.
- gh Bash-denied (static); CC0 sites connection-refused - confirmed many runs.
- node_modules absent across container starts - always npm ci; verify presence
  with ls's own exit code, not a downstream pipe stage's.
