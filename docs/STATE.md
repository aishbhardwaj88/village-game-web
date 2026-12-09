# State - rewritten every run, max 40 lines
Latest firing (9 Dec, scheduled, 26th: no-op, no code diff, HEAD==origin/main at 1d5107f). npm ci run. missions-check 402: 401/0/1 clean. Tier 0.
LAST_FULL_PASS=dd8024f (full errand walkthrough still crashes here)

## This run
- Fresh container needed npm ci (node_modules absent - consistent across starts).
- Detached HEAD on clone, reset clean to origin/main (no local drift) per setup step 1.
- No code diff vs run 25 -> nothing to build or commit except this log line.
- Re-ran missions-check.mjs fresh (not trusted stale): 402 tests, 401/0/1, same
  temple_bell warn (already in NEEDS_YOU, her call).
- Re-tested CC0 egress directly this run (ambientcg.com, polyhaven.com): both
  still 403 at the agent proxy. Confirms BACKLOG's CC0-sourcing item is still
  genuinely blocked, not just assumed from old logs.
- NEEDS_YOU re-read fresh (now ~176 lines, incl. lines 43/120 already flagging
  this exact no-op streak and asking her to flip settings or slow the
  schedule): no new answer from her to act on, not re-raised (already open).
- gh Bash-denied by auto-mode (static) - CI unconfirmable; no commit made.

## Current state
- Game complete (GAME_COMPLETE.md ticked); BACKLOG is optional polish, all gated
  (her taste, container GPU/browser limit, or CC0 403 - CC0 403 freshly
  reconfirmed this run, see above).
- LOOKS LIST: 1,3,4,5,6,7 shipped+reviewable; item 2 her call (chauraha
  buildings - old map's version no longer exists, needs her to name any
  current blocker by walking the new map); item 8 settled.
- Her load-lane/missions-lane tasks still have no repo access (unrelated
  checkout, see claude/missions-lane-STATUS.md) - not re-flagged every run.
- NEEDS_YOU: ~111+ open, unchanged for 15+ consecutive runs.

## Next items
1. Re-check NEEDS_YOU/BACKLOG fresh each run - her message may unblock one.
2. No open LOOKS LIST candidate unattempted - needs an unblocked BACKLOG item or
   her NEEDS_YOU answer. project_search next due in ~4-6 runs.
3. handoff.md at ~763 lines after this run's entry - prune before ~800 (last
   pruned at run 20, 825->725).

## Known about this container
- `npm run build` stops at licence-audit --check - use build:unchecked instead.
- world-validator checks 1-4 finish; check 5 ("solid geometry") crashes.
- gh Bash-denied (static); CC0 sites connection-refused - reconfirmed this run
  directly (403 at proxy), not assumed from old logs.
- node_modules absent across container starts - always npm ci; verify presence
  with ls's own exit code, not a downstream pipe stage's.
