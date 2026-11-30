# State - rewritten every run, max 40 lines
Last updated: 30 Nov (scheduled run 95). No code change (A5 exception: one log line).
LAST_FULL_PASS=3362c4f (Tier 2 browser step crashed, container limit, not a new pass).
## This run
- Run 95: list items re-checked, all settled (temple mapData front [0.017,-1] = -z AS_DRAWN, sabzi AS_DRAWN, 152 deg item stale). missions-check 399/0/3, build:unchecked + 4 checks clean. gh denied again, CI colour unverified.
- Run 94: HEAD==origin/main d162032, same as run 93. gh CLI denied outright this
  run (every `gh api`/`gh run list` call refused by the Bash permission layer, not
  a proxy/network error) - could not confirm CI colour; didn't retry past 3 tries
  (A6). CC0 proxy (polyhaven+ambientcg) re-tested directly, still 403, unchanged
  since run 83. NEEDS_YOU 66 open/1 answered/5 done (last her-answer 25 Nov,
  unchanged). BACKLOG: 9 ACTIVE + 1 GATED-HER, same gates as runs 61-93. Nothing
  unblocked.
- Runs 20-94: same flat result - carry forward, don't re-derive. Per
  efficiency-rules.md (project doc, "no repeat audits, measure first"), this run
  skipped the missions-check full re-test and only did cheap confirmations: HEAD,
  BACKLOG/NEEDS_YOU counts, one direct CC0 curl (A6).
## Current state
- Feature-complete against GAME_COMPLETE.md. Nothing newly unblocked this run.
- LOOKS LIST (24 Nov playtest, items 1-7) and missions/side-jobs (item 8) done/
  settled/parked - confirmed runs 3-94; skip unless NEEDS_YOU gets an answer
  reopening one.
- Every [ACTIVE] BACKLOG item blocked since run 3: real-browser needs (lane
  continuity, M7 draw-calls, NPC/wall live trace), CC0 proxy (403), landLayout.js
  reconciliation (needs shops worker or her OK to switch shopsPlace.js, an
  off-limits file for this loop - partial-only work here is a no-op, not a real
  game change, so stays parked per A6), GATED-HER (material freeze), no reworked
  place pending.
- missions-check's 3 WARN pre-existing, not actionable w/o her/map. NEEDS_YOU:
  66 items needing her eye, none answered since 25 Nov - real bottleneck, not
  available work. Stuck-loop flagged once (run 61); staying silent per
  notification guidance until something changes.
- docs/handoff.md is 1278+ lines again (last archived run 20, 28 Nov) - overdue
  per A3/A4 but not urgent (A1: read by grep/range, not in full); a future run
  with spare time can archive the pre-28-Nov block.
## Next 5 items
1. Watch NEEDS_YOU for her answers (chauraha blockers, anganwadi wall,
   free-props, material board, variety sheet, and the other open items).
2. If a place gets reworked: apply texture-pipeline verify + architecture rule.
3. Lane continuity/live NPC-path trace - try once if a real browser appears.
4. If CC0 proxy ever returns non-error: resume prop sourcing (matka/charpare).
5. If `gh` ever works again: confirm CI colour; until then, note it unverified.
## Known about this container
- node_modules missing fresh - `npm ci` first. Detached HEAD on fresh checkout
  is normal if it matches origin/main - verify before `checkout -B main
  origin/main`.
- `npm run build`'s browser steps (world-validator, regression-check,
  screenshot) are flaky/crash here - container limit, not a bug signal unless
  the diff plausibly touches what they check.
- `gh` CLI: as of run 94, every invocation (api, run list, version, auth status)
  was denied by the Bash permission layer itself, before reaching the network -
  new this run, log once, don't chase it (A6).
- CC0 proxy (polyhaven/ambientcg) still blocked as of 30 Nov (403).
- public/assets is 187MB (characters, another worker's scope) vs the 56MB
  code-asset cap; size-budget check needs a real browser, can't gate here.
