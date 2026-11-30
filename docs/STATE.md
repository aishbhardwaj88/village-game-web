# State - rewritten every run, max 40 lines
Last updated: 30 Nov (scheduled run 84). No code change (A5 exception: one log line).
LAST_FULL_PASS=3362c4f (Tier 2 browser step crashed, container limit, not a new pass).
## This run
- Run 84: HEAD==origin/main 9795fb5, CI green (Pages run 1550), missions 399/0/3, NEEDS_YOU 66 open, no answers. Temple/sabzi/coords/load all still her-call. Nothing unblocked.
- Run 83: HEAD==origin/main 5dc2529, CI green (Pages run 1549), NEEDS_YOU 66 open,
  no answers. CC0 proxy re-tested: still 403. BACKLOG ACTIVE still 9. Nothing
  unblocked.
- Run 82: HEAD==origin/main a8a9c6d, CI green (Pages run 1548), NEEDS_YOU 66 open,
  no answers. Nothing unblocked.
- Run 81: repo clean on main at 99446c9. CI confirmed green (Pages run 1547).
  NEEDS_YOU still 66 "status: open", last ANSWERED 25 Nov.
- Cadence ~25-32 min/run not hourly. Runs 20-83: same flat result - carry
  forward, don't re-derive. Past run ~85 with zero her-answers, next run can
  skip the re-grep too and just check origin/main + one log line.
## Current state
- Feature-complete against GAME_COMPLETE.md. Nothing newly unblocked this run.
- LOOKS LIST (24 Nov playtest, items 1-7) done/settled/parked - confirmed runs
  3-83; skip unless NEEDS_YOU gets an answer reopening one.
- Every [ACTIVE] BACKLOG item blocked since run 3: real-browser needs (lane
  continuity, M7 draw-calls), CC0 proxy (403, last tested run 83), shopsPlace/
  her-OK (landLayout dedup), GATED-HER (material freeze), no reworked place
  pending.
- missions-check's 3 WARN pre-existing, not actionable w/o her/map. NEEDS_YOU:
  66 items needing her eye, none answered since 25 Nov - real bottleneck, not
  available work. Stuck-loop flagged once (run 61); staying silent per
  notification guidance until something changes.
## Next 5 items
1. Watch NEEDS_YOU for her answers (chauraha blockers, anganwadi wall,
   free-props, material board, variety sheet, and the other open items).
2. If a place gets reworked: apply texture-pipeline verify + architecture rule.
3. Lane continuity/live NPC-path trace - try once if a real browser appears.
4. If CC0 proxy ever returns non-error: resume prop sourcing (matka/charpai).
5. loadLandMap() dup-download fix - shops worker/her OK, out of scope here.
## Known about this container
- node_modules missing fresh - `npm ci` first. Detached HEAD on fresh checkout
  is normal if it matches origin/main - verify before `checkout -B main
  origin/main`. No `gh` CLI - use mcp__github__actions_list/get.
- `npm run build`'s browser steps (world-validator, regression-check,
  screenshot) are flaky/crash here - container limit, not a bug signal unless
  the diff plausibly touches what they check.
- reference-from-unity/ not present; use docs/layout/approved-map-2026-11-25.json.
- CC0 proxy (polyhaven/ambientcg) still blocked as of 30 Nov (403).
- public/assets is 187MB (characters, another worker's scope) vs the 56MB
  code-asset cap; size-budget check needs a real browser, can't gate here.
