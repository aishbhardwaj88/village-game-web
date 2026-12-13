Latest firing (13 Dec, scheduled, 107th): real diagnostic work, no code change.
First-ever geometric overlap check of housesPlanData.json's 455 background
houses (rotated rects) against real road polylines - prior 58 no-ops only
checked mapData.json `places` (shops/carts), missing these houses entirely.
Result: 0 real overlaps in her chauraha box; one 0.14 m graze at i53 (x618,
z69.7) just outside her z-range, too small to count. Also tried a live headless
screenshot at ?at=607,42 (new angle, never tried for this item): chooser flow
worked, full-scene load then OOM-crashed before any frame rendered (reconfirms
known container limit). Sharper question logged in NEEDS_YOU: geometry is
clean, so need her screenshot/description to find the actual two buildings.
LAST_FULL_PASS=dd8024f (unreachable here - shallow clone depth 1).

## Current state
- Game complete (GAME_COMPLETE.md ticked); BACKLOG optional polish, same 7
  items, all still individually gated (taste/ID calls, browser-check budget,
  CC0 403, PAUSED-MAP) - re-read this run, no change.
- LOOKS LIST: 1,3,4,5,6,7 shipped+reviewable; item 2 now has stronger negative
  evidence (geometry clear in both data sources), needs her screenshot; item 8
  settled.
- NEEDS_YOU.md 175+ lines, 111+ open awaiting her - no reply since 9-10 Dec.
- Load-lane/missions-lane: no repo access, escalated runs 76 & 87. Don't
  re-escalate until she replies or something changes.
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
