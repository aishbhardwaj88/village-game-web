# State - rewritten every run, max 40 lines
Latest firing (9 Dec, scheduled, 32nd): no-op, no code diff vs 5085c96. Stale 25 Nov list all settled. missions 401/0/1, build ok.
Latest firing (10 Dec, scheduled, 33rd, new day): no-op, no code diff vs cafd3ff. CC0 egress re-tested fresh (new day) - still 403, structural.
Latest firing (10 Dec, scheduled, 34th): no-op, no code diff vs 0a8c663. missions 401/0/1, build ok. Prompt list is the stale 25 Nov list, all settled.
LAST_FULL_PASS=dd8024f (full errand walkthrough still crashes here)

## This run
- Fresh container needed npm ci (node_modules absent - consistent across starts).
- Detached HEAD on clone, reset clean to origin/main (no local drift) per setup step 1.
- No code diff vs run 32 -> nothing to build or commit except this log line.
- Read BACKLOG.md fresh: all open items gated on her taste, container browser crash
  (checks 5/6/9), CC0 403, no M7 draw-call headroom, or PAUSED-MAP. None newly
  actionable.
- New-day re-check (per A6 "worth a fresh check after a new day"): CC0 egress
  re-tested (ambientcg.com, polyhaven.com) - both still 403 at the agent proxy,
  connect_rejected, org Capabilities setting. gh Bash-denied by this session's own
  auto-mode rule (static, listed in the system rules themselves - not worth testing,
  it will always deny).

## Current state
- Game complete (GAME_COMPLETE.md ticked); BACKLOG is optional polish, all gated
  (her taste, container GPU/browser limit, or CC0 403).
- LOOKS LIST: 1,3,4,5,6,7 shipped+reviewable; item 2 her call (chauraha
  buildings - old map's version no longer exists, needs her to name any
  current blocker by walking the new map); item 8 settled.
- Her load-lane/missions-lane tasks still have no repo access (unrelated
  checkout, see claude/missions-lane-STATUS.md) - not re-flagged every run.
- NEEDS_YOU: ~111+ open, unchanged for 18+ consecutive runs. Already flags
  (lines 43/120) that this loop re-confirms the same 3 blockers every hour for
  real token cost - asks her to flip CC0/gh settings or slow the schedule. Not
  re-raised again this run.

## Next items
1. Re-check NEEDS_YOU/BACKLOG fresh each run - her message may unblock one.
2. No open LOOKS LIST candidate unattempted - needs an unblocked BACKLOG item or
   her NEEDS_YOU answer.
3. handoff.md at 785 lines - prune (move 6 Dec and earlier to docs/archive/) once
   it nears 800; 6 Dec entries now 3+ days old, next run's natural point to do it.

## Known about this container
- `npm run build` stops at licence-audit --check - use build:unchecked instead.
- world-validator checks 1-4 finish; check 5 ("solid geometry") crashes.
- gh Bash-denied (static, permission-layer not network); raw GitHub API calls also
  denied; CC0 sites 403 at proxy (allowlist, not flaky - never worth retrying hourly).
- node_modules absent across container starts - always npm ci; verify presence
  with ls's own exit code, not a downstream pipe stage's.
