Latest firing (14 Dec, scheduled, 165th): no-op, 112th in a row on game items; origin/main == local, gh still Bash-denied.
skipped on purpose (repeat of logged 401/0/1, A6).
re-tried (`gh run list`) and still Bash-denied.
temple/sabzi fronts already decided 2 Dec (NEEDS_YOU l.122); load size and moved-place coords gated on her call.
All non-merge authors "Claude". Chauraha item 2 and the duplicate-trigger item
(run 154) both still open, unchanged.
LAST_FULL_PASS=dd8024f.

## Current state
- Game complete (GAME_COMPLETE.md ticked); BACKLOG's 7 optional-polish items all
  still individually gated (taste/ID calls, browser-check 10min+ budget, CC0 403,
  PAUSED-MAP) - re-read this run, no change.
- LOOKS LIST: 1,3,4,5,6,7 shipped+reviewable; item 8 settled. Item 2 (chauraha
  buildings) stays open - asked her for a screenshot/coordinate 13 Dec, no reply.
- NEEDS_YOU.md 175 lines, 112+ open awaiting her - no reply since 9-10 Dec.
- Load-lane/missions-lane sibling tasks: still firing hourly with no repo access
  (confirmed enabled, their 24h fix deadline passed Nov 25). Escalated runs 76,
  87, 109; not mine to delete. Don't re-notify again until she replies or the
  facts change.
- A 2nd "Dopahar hourly push" trigger has been duplicating this loop's own hourly
  firing for weeks (separate from load/missions lanes). Filed in NEEDS_YOU.md once
  (run 154); hers to delete, don't re-notify until she acts.
- handoff.md ~1326 lines, not date-sorted past ~line 190; needs a parsing script
  before pruning. Deferred (A6: not escaped-bug-driven).
- 108 consecutive no-op runs on game items since ~9 Dec: every open item is
  genuinely gated on her reply or a confirmed container/network limit.

## Next items
1. Re-check NEEDS_YOU/BACKLOG fresh each run - her message may unblock one.
2. If she answers item 2 with a screenshot/description: locate the two buildings
   near x600-620/z25-70 - footprint data is clean, so suspect a stray duplicate
   mesh or a mismatched collision-vs-visual transform, not a position bug.

## Known about this container
- `npm run build` stops at licence-audit --check - use build:unchecked.
- world-validator checks 1-4 finish; checks 5/6/9 need 10min+ (SwiftShader) -
  don't run per-cycle, that's an audit re-run.
- Full in-game headless screenshot reliably OOM-crashes before first frame on a
  fresh ?at= load, even single-location (reconfirmed run 107).
- gh Bash-denied; raw GitHub API also denied; CC0 sites 403 at proxy (confirmed
  repeatedly, not worth retrying every run).
- node_modules isn't always cached in a fresh container - check before assuming
  it's there, npm ci is cheap when a real diff needs it.
