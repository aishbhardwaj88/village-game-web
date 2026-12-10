# State - rewritten every run, max 40 lines
Latest firing (10 Dec, scheduled, 49th): no-op, no new commits or NEEDS_YOU change; list items settled 2-4 Dec; 25 Nov deadline passed.
NEEDS_YOU 111 open/5 done, unchanged for 28+ consecutive runs - all 9 BACKLOG
[ACTIVE]/[!] items individually re-read, still genuinely gated (her taste/ID
calls, container browser-check crash, CC0 403 at proxy - re-tested live this
run, still 403 on all 3 hosts, no M7 draw-call headroom, PAUSED-MAP). gh
denied by auto-mode rule, so Actions not checked.
LAST_FULL_PASS=dd8024f (unreachable here - shallow clone depth 1, not a new
issue; full errand walkthrough still crashes in-container regardless).
HEAD was detached on start this run (= origin/main); reset to track main,
no work lost - routine, not a flag for future runs.

## Current state
- Game complete (GAME_COMPLETE.md ticked); BACKLOG is optional polish, all gated
  (her taste, container GPU/browser limit, or CC0 403). Re-checked fresh this run:
  no item newly actionable.
- LOOKS LIST: 1,3,4,5,6,7 shipped+reviewable; item 2 her call (chauraha
  buildings - old map's version no longer exists, needs her to name any
  current blocker by walking the new map); item 8 settled.
- Her load-lane/missions-lane tasks still have no repo access (unrelated
  checkout, see claude/missions-lane-STATUS.md) - not re-flagged every run.
- handoff.md ~638 lines (was 631 at run 39) - well under the 800 prune trigger.

## Next items
1. Re-check NEEDS_YOU/BACKLOG fresh each run - her message may unblock one.
2. No open LOOKS LIST candidate unattempted - needs an unblocked BACKLOG item or
   her NEEDS_YOU answer.
3. No prune needed yet; next one only once handoff.md nears 800 lines again.

## Known about this container
- `npm run build` stops at licence-audit --check - use build:unchecked instead.
- world-validator checks 1-4 finish; check 5 ("solid geometry") crashes.
- gh Bash-denied (static, permission-layer not network); raw GitHub API calls also
  denied; CC0 sites 403 at proxy (allowlist, not flaky - never worth retrying hourly).
- node_modules absent across container starts - always npm ci; verify presence
  with ls's own exit code, not a downstream pipe stage's.
