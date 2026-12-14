Latest firing (14 Dec, scheduled, 155th): no-op, list items settled (temple/sabzi 2 Dec, load gated), missions-check 401/0/1. Prior (154th): no-op on game items (all still genuinely
gated), but found a real new issue: a 2nd scheduled task ("Dopahar hourly push")
has been duplicating this loop's hourly firing for weeks (~28 min apart, matches
the ~27-33 min commit cadence all day) - filed in NEEDS_YOU.md, hers to delete.
gh still denied, no human commit since 8-9 Dec.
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
- NEW (run 154): a 2nd "Dopahar hourly push" trigger has been duplicating this
  loop's own hourly firing for weeks (not the load/missions lanes - a 3rd,
  separate one, stale prompt, cron 38 * * * * vs this loop's 10 * * * *).
  Filed in NEEDS_YOU.md once; hers to delete, don't re-notify until she acts.
- handoff.md ~1260 lines, not date-sorted past ~line 190; needs a parsing script
  before pruning. Deferred (A6: not escaped-bug-driven).
- 102 consecutive no-op runs on game items since ~9 Dec: every open item is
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
