# State - rewritten every run, max 40 lines
Latest firing (11 Dec, scheduled, 71st): no-op. Synced to origin/main. 25 Nov list all settled (temple/sabzi 2 Dec, coords packed-driven, load/land her call). missions-check 401/0/1, build:unchecked ok. gh denied, CI unconfirmed.
(detached HEAD at start, matched exactly, re-pointed to tracking main,
nothing lost). Read docs/BACKLOG.md in full (not just grep counts) and
docs/NEEDS_YOU.md tail fresh: all 9 open [ACTIVE]/[!] lines still genuinely
gated (her taste/ID calls, container browser-check budget, CC0 403, M7
draw-call headroom, PAUSED-MAP verdict). No new "done" answer from her
since run 69. Did not re-test gh/CC0 (A6: gh denial is a static auto-mode
permission rule, not network; CC0 403 re-tested live as recently as run 62).
LAST_FULL_PASS=dd8024f (unreachable here - shallow clone depth 1).

## Current state
- Game complete (GAME_COMPLETE.md ticked); BACKLOG is optional polish, all gated
  (her taste, container GPU/browser limit, or CC0 403). Re-checked fresh this run:
  no item newly actionable.
- LOOKS LIST: 1,3,4,5,6,7 shipped+reviewable; item 2 her call (chauraha
  buildings - old map's version no longer exists, needs her to name any
  current blocker by walking the new map); item 8 settled.
- NEEDS_YOU.md has 111 open lines (5 answered) awaiting her decisions
  (greenery/wall margins, hero budget choices, pot quotas, licence sourcing,
  tractor feel-check, scheduling cleanup for the other 2 loops, and this
  loop's own hourly cadence - flagged line 120, still open). None newly
  answered this run.
- Her load-lane/missions-lane tasks still have no repo access - not re-flagged
  (already told her in NEEDS_YOU, status: open).
- handoff.md at 797 lines but NOT in clean newest-first date order past
  ~line 190 (interleaved 7/8/9/10 Dec blocks from different runs' edits) -
  a blind line-range archive split risks mis-cutting an entry. Needs a
  script that parses each entry's own date, not a manual cut. Deferred,
  not attempted this run.

## Next items
1. Write (don't run ad hoc) a small date-parsing script before the next
   handoff.md prune attempt - the file's order can't be trusted as sorted.
2. Re-check NEEDS_YOU/BACKLOG fresh each run - her message may unblock one.
3. No open LOOKS LIST candidate unattempted - needs an unblocked BACKLOG item or
   her NEEDS_YOU answer.

## Known about this container
- `npm run build` stops at licence-audit --check - use build:unchecked instead.
- world-validator checks 1-4 finish; check 5 ("solid geometry") crashes.
- gh Bash-denied (static, permission-layer not network); raw GitHub API calls also
  denied; CC0 sites 403 at proxy (allowlist, not flaky - re-tested multiple runs,
  still confirmed blocked, not worth retrying hourly).
- Headless-Chromium tools (draw-call-audit.mjs, perf-budget-check.js,
  regression-check.js, screenshot.js) all hit the same broken browser path
  here - don't re-run to re-confirm, verify by code reading + Tier 1 instead.
- node_modules absent across container starts - always npm ci; verify presence
  with ls's own exit code, not a downstream pipe stage's.
