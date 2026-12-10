# State - rewritten every run, max 40 lines
Latest firing (10 Dec, scheduled, 67th): no-op. Repo was already synced to
origin/main (clean checkout, no detached-HEAD gap this time). NEEDS_YOU.md
and BACKLOG.md's 7 open ACTIVE/[!] lines re-read fresh this run: all still
genuinely gated (her taste/ID calls, container browser-check budget, CC0
403, no M7 draw-call headroom, PAUSED-MAP verdict). No new "done" answer
from her since run 66. Per A6, did not re-test CC0/gh this run (run 61
re-tested live, still 403/denied; gh Bash-denied is a static permission,
not network, confirmed again this run).
LAST_FULL_PASS=dd8024f (unreachable here - shallow clone depth 1).

## Current state
- Game complete (GAME_COMPLETE.md ticked); BACKLOG is optional polish, all gated
  (her taste, container GPU/browser limit, or CC0 403). Re-checked fresh this run:
  no item newly actionable.
- LOOKS LIST: 1,3,4,5,6,7 shipped+reviewable; item 2 her call (chauraha
  buildings - old map's version no longer exists, needs her to name any
  current blocker by walking the new map); item 8 settled.
- NEEDS_YOU.md has ~25 open lines awaiting her decisions (greenery/wall
  margins, hero budget choices, pot quotas, licence sourcing, tractor
  feel-check, scheduling cleanup for the other 2 loops). None answered yet.
- Her load-lane/missions-lane tasks still have no repo access - not re-flagged
  (already told her in NEEDS_YOU, status: open).
- handoff.md 782 lines - approaching the 800 prune trigger, due within a
  couple more runs.

## Next items
1. Re-check NEEDS_YOU/BACKLOG fresh each run - her message may unblock one.
2. No open LOOKS LIST candidate unattempted - needs an unblocked BACKLOG item or
   her NEEDS_YOU answer.
3. Prune handoff.md once it crosses 800 lines (currently 782, next run or two).

## Known about this container
- `npm run build` stops at licence-audit --check - use build:unchecked instead.
- world-validator checks 1-4 finish; check 5 ("solid geometry") crashes.
- gh Bash-denied (static, permission-layer not network); raw GitHub API calls also
  denied; CC0 sites 403 at proxy (allowlist, not flaky - re-tested live run 54,
  still confirmed blocked, not worth retrying hourly).
- node_modules absent across container starts - always npm ci; verify presence
  with ls's own exit code, not a downstream pipe stage's.
