Latest firing (13 Dec, scheduled, 109th): no-op, 60th in a row. NEEDS_YOU and
BACKLOG re-checked fresh - nothing newly unblocked, same gates as runs 94-108.
Sent a push notification this run (first since run 87): the no-op streak
itself is now worth her attention, plus the still-open 5 Dec ask to delete or
fix the two no-repo-access scheduled tasks (load-lane, missions-lane), which
have burned an hourly run each for 8+ days with zero work possible.
LAST_FULL_PASS=dd8024f (unreachable here - shallow clone depth 1).

## Current state
- Game complete (GAME_COMPLETE.md ticked); BACKLOG optional polish, same 7
  items, all still individually gated (taste/ID calls, browser-check budget,
  CC0 403, PAUSED-MAP) - re-read this run, no change.
- LOOKS LIST: 1,3,4,5,6,7 shipped+reviewable; item 2 now has stronger negative
  evidence (geometry clear in both data sources), needs her screenshot; item 8
  settled.
- NEEDS_YOU.md 175+ lines, 111+ open awaiting her - no reply since 9-10 Dec.
- Load-lane/missions-lane: no repo access, escalated runs 76 & 87, flagged
  again run 109. Don't re-escalate again until she replies or something
  changes.
- handoff.md ~1000 lines, not date-sorted past ~line 190; needs a parsing
  script before pruning. Deferred (A6: not escaped-bug-driven).

## Next items
1. Re-check NEEDS_YOU/BACKLOG fresh each run - her message may unblock one.
2. If she answers item 2 with a screenshot/description, locate and fix the two
   buildings (not geometric - likely a render/LOD/duplicate-instance glitch
   since footprint data is clean; check for a stray duplicate mesh or a
   mismatched collision-vs-visual transform near x600-620/z25-70 first).

## Known about this container
- `npm run build` stops at licence-audit --check - use build:unchecked.
- world-validator checks 1-4 finish; checks 5/6/9 need 10min+ (SwiftShader) -
  don't run per-cycle, that's an audit re-run.
- Full in-game headless screenshot reliably OOM-crashes before first frame on
  a fresh ?at= load, even single-location (reconfirmed run 107).
- gh Bash-denied; raw GitHub API also denied; CC0 sites 403 at proxy
  (confirmed repeatedly, not worth retrying every run).
