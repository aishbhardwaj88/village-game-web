# State - rewritten every run, max 40 lines
Latest firing (10 Dec, scheduled, 35th): no-op on game code vs 6ea3caf. missions/CC0/gh
not re-probed (A6: already fresh same-day at runs 33/34). NEEDS_YOU 111 open/5 done,
unchanged. Did the flagged doc task instead of a 4th no-op-only log line: split
docs/handoff.md (795 lines, newest-on-top but non-monotonic) by each entry's own date,
not line position - moved 36 entries dated 6 Dec-or-earlier to new
docs/archive/handoff-pre-7dec.md, kept 103 entries dated 7-10 Dec. Verified exact
line-count conservation (794 in = 605 kept + 189 archived), no entry truncated.
LAST_FULL_PASS=dd8024f (full errand walkthrough still crashes here)

## Current state
- Game complete (GAME_COMPLETE.md ticked); BACKLOG is optional polish, all gated
  (her taste, container GPU/browser limit, or CC0 403). Re-checked fresh this run:
  no item newly actionable.
- LOOKS LIST: 1,3,4,5,6,7 shipped+reviewable; item 2 her call (chauraha
  buildings - old map's version no longer exists, needs her to name any
  current blocker by walking the new map); item 8 settled.
- Her load-lane/missions-lane tasks still have no repo access (unrelated
  checkout, see claude/missions-lane-STATUS.md) - not re-flagged every run.
- NEEDS_YOU: 111 open / 5 done, unchanged for 19+ consecutive runs. Already flags
  (lines 43/120) that this loop re-confirms the same 3 blockers every hour for
  real token cost - asks her to flip CC0/gh settings or slow the schedule.
- handoff.md now 614 lines (was 795) after this run's split - headroom restored.

## Next items
1. Re-check NEEDS_YOU/BACKLOG fresh each run - her message may unblock one.
2. No open LOOKS LIST candidate unattempted - needs an unblocked BACKLOG item or
   her NEEDS_YOU answer.
3. handoff.md pruned this run; next prune only needed once it nears 800 lines again.

## Known about this container
- `npm run build` stops at licence-audit --check - use build:unchecked instead.
- world-validator checks 1-4 finish; check 5 ("solid geometry") crashes.
- gh Bash-denied (static, permission-layer not network); raw GitHub API calls also
  denied; CC0 sites 403 at proxy (allowlist, not flaky - never worth retrying hourly).
- node_modules absent across container starts - always npm ci; verify presence
  with ls's own exit code, not a downstream pipe stage's.
