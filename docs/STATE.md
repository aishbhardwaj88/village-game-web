# State - rewritten every run, max 40 lines
Latest firing (10 Dec, scheduled, 68th): no-op. HEAD detached at start but
matched origin/main exactly - re-synced to tracking main, nothing lost.
BACKLOG.md's 9 open [ACTIVE]/[!] lines and NEEDS_YOU.md re-read fresh: all
still genuinely gated (her taste/ID calls, container browser-check budget,
CC0 403, M7 draw-call headroom, PAUSED-MAP verdict). No new "done" answer
from her since run 67. Confirmed draw-call-audit.mjs/perf-budget-check.js
both need the same headless-Chromium path already logged as broken in this
container - didn't re-run them (A6: don't chase a logged container bug).
LAST_FULL_PASS=dd8024f (unreachable here - shallow clone depth 1).

## Current state
- Game complete (GAME_COMPLETE.md ticked); BACKLOG is optional polish, all gated
  (her taste, container GPU/browser limit, or CC0 403). Re-checked fresh this run:
  no item newly actionable.
- LOOKS LIST: 1,3,4,5,6,7 shipped+reviewable; item 2 her call (chauraha
  buildings - old map's version no longer exists, needs her to name any
  current blocker by walking the new map); item 8 settled.
- NEEDS_YOU.md has ~25+ distinct open items awaiting her decisions
  (greenery/wall margins, hero budget choices, pot quotas, licence sourcing,
  tractor feel-check, scheduling cleanup for the other 2 loops). None
  answered yet.
- Her load-lane/missions-lane tasks still have no repo access - not re-flagged
  (already told her in NEEDS_YOU, status: open).
- handoff.md 790 lines - still under the 800 prune trigger, likely crosses it
  next run.

## Next items
1. Re-check NEEDS_YOU/BACKLOG fresh each run - her message may unblock one.
2. No open LOOKS LIST candidate unattempted - needs an unblocked BACKLOG item or
   her NEEDS_YOU answer.
3. Prune handoff.md once it crosses 800 lines (currently 790, next run).

## Known about this container
- `npm run build` stops at licence-audit --check - use build:unchecked instead.
- world-validator checks 1-4 finish; check 5 ("solid geometry") crashes.
- gh Bash-denied (static, permission-layer not network); raw GitHub API calls also
  denied; CC0 sites 403 at proxy (allowlist, not flaky - re-tested live run 54,
  still confirmed blocked, not worth retrying hourly).
- Headless-Chromium tools (draw-call-audit.mjs, perf-budget-check.js,
  regression-check.js, screenshot.js) all hit the same broken browser path
  here - don't re-run to re-confirm, verify by code reading + Tier 1 instead.
- node_modules absent across container starts - always npm ci; verify presence
  with ls's own exit code, not a downstream pipe stage's.
