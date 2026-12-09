# State - rewritten every run, max 40 lines
Latest firing (9 Dec, scheduled, 24th: no-op, no code diff, HEAD==origin/main at 62a5a0c). npm ci run. missions-check 402: 401/0/1 clean. Tier 0.
origin/main at 2198f1f, no drift). npm ci run (node_modules absent again, same
known container behaviour). missions-check 402: 401/0/1 clean. Tier 0 - no build
re-run needed, nothing changed to check.
LAST_FULL_PASS=dd8024f (full errand walkthrough still crashes here)

## This run
- Fresh container needed npm ci (node_modules absent - consistent across starts).
- No code diff vs run 22 -> nothing to build or commit.
- project_search not due (checked run 21, "nothing newer than 25 Nov"; next due
  in ~5-7 runs - skipped per A6, not re-running an audit same-day).
- BACKLOG [ACTIVE]: all still gated by logged cause (CC0 403, browser-check
  container crash, draw-call budget, or standing rule, no new place pending).
- NEEDS_YOU.md re-read fresh (174 lines): no new answer from her to act on.
- gh Bash-denied by auto-mode (static) - CI unconfirmable; no commit made.

## Current state
- Game complete (GAME_COMPLETE.md ticked); BACKLOG is optional polish, all gated
  (her taste, container GPU/browser limit, or CC0 403).
- LOOKS LIST: 1,3,4,5,6,7 shipped+reviewable; item 2 her call (chauraha
  buildings - old map's version no longer exists, needs her to name any
  current blocker by walking the new map); item 8 settled.
- Her load-lane/missions-lane tasks still have no repo access (unrelated
  checkout, see claude/missions-lane-STATUS.md) - not re-flagged every run.
- NEEDS_YOU: 111 open, unchanged for 14+ consecutive runs.

## Next items
1. Re-check NEEDS_YOU/BACKLOG fresh each run - her message may unblock one.
2. No open LOOKS LIST candidate unattempted - needs an unblocked BACKLOG item or
   her NEEDS_YOU answer. project_search next due in ~5-7 runs.
3. handoff.md at ~735 lines, was pruned at run 20 (825->725) - watch for the
   3-day line again, prune before ~800.

## Known about this container
- `npm run build` stops at licence-audit --check - use build:unchecked instead.
- world-validator checks 1-4 finish; check 5 ("solid geometry") crashes.
- gh Bash-denied (static); CC0 sites connection-refused - confirmed many runs.
- node_modules absent across container starts - always npm ci; verify presence
  with ls's own exit code, not a downstream pipe stage's.
