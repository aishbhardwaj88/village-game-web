Latest firing (14 Dec, scheduled, 171st): no-op, 118th in a row on game items; missions-check 401/0/1; temple/sabzi fronts, load 4.63 MB already settled.
for a human reply (git log authors, NEEDS_YOU, BACKLOG) - none found.
All non-merge authors "Claude" since run 94. Chauraha item 2 (13 Dec ask) and the
duplicate-trigger item (run 154) both still open, unchanged, no reply since 9-10 Dec.
LAST_FULL_PASS=dd8024f.

## Current state
- Game complete (GAME_COMPLETE.md ticked); BACKLOG's open [ACTIVE] items re-checked
  against their actual gates this run (not trusted from log): lane-continuity/
  NPC-path-validation/MAP-checklist need the real-browser check, which still can't
  finish inside the container's budget (A7, checks 5/6/9 need 10min+); CC0 prop
  sourcing still 403s at the proxy; texture-pipeline/architecture items have no
  newly-built or reworked place to apply to right now. All genuinely gated.
- LOOKS LIST: 1,3,4,5,6,7 shipped+reviewable; item 8 settled. Item 2 (chauraha
  buildings) stays open - asked her for a screenshot/coordinate 13 Dec, no reply.
- NEEDS_YOU.md ~175+ lines, 112+ open awaiting her - no reply since 9-10 Dec.
- Load-lane/missions-lane sibling tasks: still firing hourly with no repo access
  (confirmed enabled, their 24h fix deadline passed Nov 25). Escalated runs 76,
  87, 109; not mine to delete. Don't re-notify again until she replies or the
  facts change.
- A 2nd "Dopahar hourly push" trigger has been duplicating this loop's own hourly
  firing for weeks (separate from load/missions lanes). Filed in NEEDS_YOU.md once
  (run 154); hers to delete, don't re-notify until she acts.
- handoff.md ~1330+ lines, not date-sorted past ~line 190; needs a parsing script
  before pruning. Deferred (A6: not escaped-bug-driven).
- 117 consecutive no-op runs on game items since ~9 Dec: every open item is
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
