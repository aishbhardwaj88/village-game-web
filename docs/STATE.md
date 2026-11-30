# State - rewritten every run, max 40 lines
Last updated: 30 Nov (scheduled run 100). No code change (A5 exception: one log line).
LAST_FULL_PASS=3362c4f (Tier 2 browser step crashed, container limit, not a new pass).
## This run
- Run 99: HEAD==origin/main 70d3082, same as run 98. Matched each of the 8
  ACTIVE BACKLOG items to its already-logged blocker (no re-audit): 3 need a
  real browser, 1 needs the CC0 proxy, 2 (architecture/texture-pipeline) have
  no reworked/new place to apply to right now, 1 (M7 NPC) has no draw-call
  headroom signal, 1 (landLayout.js) is an off-limits file pending shops
  worker/her OK. `gh` denied outright again (Bash permission layer, not
  network) - CI colour unverified, not chased past 1 try (A6). NEEDS_YOU 119
  lines, BACKLOG unchanged, no new her-answers since 25 Nov. No code change.
## Current state
- Feature-complete against GAME_COMPLETE.md. Nothing newly unblocked this run.
- LOOKS LIST (24 Nov playtest, items 1-7) and missions/side-jobs (item 8) done/
  settled/parked - confirmed runs 3-97; skip unless NEEDS_YOU gets an answer
  reopening one.
- Every [ACTIVE] BACKLOG item blocked since run 3: real-browser needs (lane
  continuity, M7 draw-calls, NPC/wall live trace), CC0 proxy (403), landLayout.js
  reconciliation (needs shops worker/her OK, off-limits file, stays parked per
  A6), GATED-HER (material freeze), no reworked place pending.
- missions-check's 3 WARN pre-existing, not actionable w/o her/map. NEEDS_YOU:
  119 lines, none answered since 25 Nov - real bottleneck, not available work.
  Stuck-loop flagged once (run 61); staying silent per notification guidance.
- docs/handoff.md is 1300+ lines (last archived run 20, 28 Nov) - overdue per
  A3/A4 but not urgent (A1: read by grep/range); archive when a run has spare time.
## Next 5 items
1. Watch NEEDS_YOU for her answers (chauraha blockers, anganwadi wall,
   free-props, material board, variety sheet, and the other open items).
2. If a place gets reworked: apply texture-pipeline verify + architecture rule.
3. Lane continuity/live NPC-path trace - try once if a real browser appears.
4. If CC0 proxy ever returns non-error: resume prop sourcing (matka/charpare).
   If `gh` ever works again: confirm CI colour; until then, note it unverified.
## Known about this container
- node_modules missing fresh - `npm ci` first. Detached HEAD on fresh checkout
  is normal if it matches origin/main - verify before `checkout -B main origin/main`.
- `npm run build`'s browser steps (world-validator, regression-check,
  screenshot) are flaky/crash here - container limit, not a bug signal unless
  the diff plausibly touches what they check.
- `gh` CLI: since run 94, every invocation is denied by the Bash permission
  layer itself, before the network - don't chase it (A6).
- CC0 proxy (polyhaven/ambientcg) still blocked as of 30 Nov (403).
- public/assets is 187MB (characters, another worker's scope) vs the 56MB
  code-asset cap; size-budget check needs a real browser, can't gate here.
