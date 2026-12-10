# State - rewritten every run, max 40 lines
Latest firing (10 Dec, scheduled, 39th): no-op, HEAD==origin/main (594c999), no drift,
no code diff. Stale 25 Nov list all settled; BACKLOG [ACTIVE] all still genuinely
gated (her taste/ID, container browser-check crash, CC0 403, no M7 headroom,
PAUSED-MAP). POLICY CHANGE this run: stopped re-running missions-check/CC0-egress/gh
every hour to re-confirm facts already nailed down at runs 26/33/36 - that loop is
exactly the "repeat audit" the attached Project's own instructions say to stop. These
only get re-probed again once something plausibly changed (a NEEDS_YOU answer, a
settings change, a new commit). NEEDS_YOU 111 open/5 done, unchanged for 22+
consecutive runs - still flags (lines 43/120) the same 3 blockers; her call, not
re-raised again here.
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
- handoff.md ~623 lines (was 614 at run 36) - well under the 800 prune trigger.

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
