# State - rewritten every run, max 40 lines
Last updated: 30 Nov (scheduled run 92). No code change (A5 exception: one log line).
LAST_FULL_PASS=3362c4f (Tier 2 browser step crashed, container limit, not a new pass).
## This run
- Run 92: HEAD==origin/main 49bf7aa, CI green (Pages run 1558), list items settled (temple/sabzi AS_DRAWN, no stale coords, 10.7 MB and land layers her call), same gates.
- Run 91: HEAD==origin/main 938586c, CI green (Pages run 1557), NEEDS_YOU
  65 open/1 answered/5 done (last her-answer 25 Nov, unchanged). BACKLOG:
  9 ACTIVE + 1 GATED-HER, same gates as runs 61-90. Nothing unblocked.
- Run 90: HEAD==origin/main b34139f, CI green (Pages run 1556), list items all settled, same gates.
- Run 89: HEAD==origin/main e0a5e6b, CI green (Pages run 1555), NEEDS_YOU
  precise count 66 open/1 answered/5 done (unchanged). BACKLOG re-read in
  full: 9 ACTIVE + 1 GATED-HER, same gates as runs 61-88. Nothing unblocked.
- Run 88: HEAD==origin/main 77eb0b5, CI green (Pages run 1554), same result.
- Cadence ~25-32 min/run not hourly. Runs 20-91: same flat result - carry
  forward, don't re-derive. Per efficiency-rules.md (project doc, "no repeat
  audits, measure first"), this run skipped the missions-check/CC0-proxy
  re-tests (A6) and only confirmed HEAD/CI/NEEDS_YOU-count/BACKLOG-count -
  all still cheap grep, not a rebuild. Next run can do the same minimal check.
## Current state
- Feature-complete against GAME_COMPLETE.md. Nothing newly unblocked this run.
- LOOKS LIST (24 Nov playtest, items 1-7) done/settled/parked - confirmed runs
  3-91; skip unless NEEDS_YOU gets an answer reopening one.
- Every [ACTIVE] BACKLOG item blocked since run 3: real-browser needs (lane
  continuity, M7 draw-calls), CC0 proxy (403, last tested run 83), shopsPlace/
  her-OK (landLayout dedup), GATED-HER (material freeze), no reworked place
  pending.
- missions-check's 3 WARN pre-existing, not actionable w/o her/map. NEEDS_YOU:
  65 items needing her eye, none answered since 25 Nov - real bottleneck, not
  available work. Stuck-loop flagged once (run 61); staying silent per
  notification guidance until something changes.
- docs/handoff.md is 1270+ lines again (last archived run 20, 28 Nov) -
  overdue per A3/A4 but not urgent (A1 says it's read by grep/range, not in
  full, so size isn't costing cycles); a future run with spare time can
  archive the pre-28-Nov block to docs/archive/handoff-history.md.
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
