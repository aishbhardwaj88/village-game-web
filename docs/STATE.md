# State - rewritten every run, max 40 lines
Last updated: 30 Nov (scheduled run 119). No code change.
- Run 118: no code change, missions 399/0/3, build ok, gh denied (CI unreadable).
- Run 119: fresh container, HEAD detached but matched origin/main exactly
  (7b40fa0), repointed main, no lost work. Did not re-test gh/CC0 - unchanged
  for 10+ straight runs (109-118), retest only on evidence of change, not a
  timer (run 117's decision, still followed).
LAST_FULL_PASS=3362c4f (Tier 2 browser step still crashes/hangs, container limit).
## This run
- No diff -> A5 exception, docs-only commit, no build needed.
- All ACTIVE BACKLOG items re-matched to already-known blockers, not
  re-audited: real-browser needs (lane continuity, NPC/wall live trace, M7
  draw-calls, MAP.md look - all need check 4+/playwright, one underlying
  container limit: no headless browser runs here), CC0 proxy (403, assumed
  unchanged), landLayout.js (off-limits file, needs shops worker or her OK),
  GATED-HER material freeze (her verdict pending). NEEDS_YOU.md unchanged
  since 25-27 Nov (checked top ~40 lines, no new answer from her). Nothing
  newly unblocked. No code change, no agents.
## Current state
- Feature-complete against GAME_COMPLETE.md. No regressions found/expected.
- LOOKS LIST (items 1-7) + missions/side-jobs (item 8) done/settled/parked,
  last measured 399/0/3 at run 109; not re-measured (no diff to trigger it).
- Remaining [ACTIVE]: lane continuity/NPC-wall live trace/M7 draw-calls/MAP.md
  look (all blocked on the browser limit above), CC0 proxy (403), landLayout.js
  (5a-MAP + off-limits consumer file), GATED-HER (material freeze).
- handoff.md ~1405 lines, overdue for A3/A4 archive - deferred: run 107 found
  entries aren't reliably newest-on-top, needs a dedicated pass, not a
  heuristic split unsupervised.
## Next 5 items
1. Headless browser working in a future container unblocks the 4 browser-gated
   ACTIVE items.
2. handoff.md archive pass (A3/A4) - needs a dedicated pass, not here.
3. Watch NEEDS_YOU for her answers (~25+ open items, unchanged since 25-27 Nov).
4. CC0/`gh` working, or a NEEDS_YOU answer, triggers a re-test (not a timer) -
   don't re-run/re-notify on gh/CC0 otherwise.
## Known about this container
- node_modules missing fresh - `npm ci` only when a build is actually needed.
- Fresh containers start shallow + detached HEAD - fetch/repoint main, move on.
- `npm run build`'s heavier steps (world-validator check 4+, regression-check,
  screenshot.js, perf-budget-check.js) all need a real headless browser - one
  container limit, not four bugs. `gh`/CC0 proxy: denied/403 as of run 116-118.
- public/assets is 187MB (characters, another worker's scope) vs 56MB cap.
