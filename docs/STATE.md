# State - rewritten every run, max 40 lines
Last updated: 29 Nov (scheduled run 58). No code change (A5 exception: one log line).
LAST_FULL_PASS=3362c4f (Tier 2 browser step crashed, container limit, not a new pass).
## This run
- Run 58: CI green on 0703ca4 (run 1524), no new commits, nothing unblocked. Run 57: CI green on d8e538f (run 1523). HEAD==origin/main, 0 new commits
  since run 56. Re-tested CC0 proxy (polyhaven.com, ambientcg.com): still 403
  CONNECT tunnel failed, no change. NEEDS_YOU tail still all "status: open",
  unanswered since 25 Nov (5 days). No BACKLOG item newly unblocked.
- No new push sent this run (situation unchanged since run 20's push; silence
  is correct per notification guidance when nothing new has happened).
- Runs 20-57: same flat result each time. Detail in docs/handoff.md per-run.
## Current state
- Feature-complete against GAME_COMPLETE.md. Nothing newly unblocked this run.
- LOOKS LIST (24 Nov playtest, items 1-7) done/settled/parked - confirmed runs
  3-56, don't re-derive (A6); skip unless NEEDS_YOU gets an answer reopening one.
- Every [ACTIVE] BACKLOG item blocked since run 3: real-browser needs (lane
  continuity, M7 draw-calls), CC0 proxy (403), shopsPlace/her-OK (landLayout
  dedup), GATED-HER (material freeze), no reworked place pending.
- missions-check's 3 WARN pre-existing, not actionable w/o her/map. NEEDS_YOU
  tail: ~15-18 items needing her eye, none answered since 25 Nov (5 days) -
  real bottleneck, not available work.
## Next 5 items
1. Watch NEEDS_YOU for her answers (chauraha blockers, anganwadi wall,
   free-props, material board, variety sheet, and the other open items).
2. If a place gets reworked: apply texture-pipeline verify + architecture rule.
3. Lane continuity/live NPC-path trace - try once if a real browser becomes
   available; don't loop on it meanwhile.
4. If CC0 proxy ever returns non-error: resume prop sourcing (matka/charpai).
5. loadLandMap() dup-download fix - needs shops worker or her OK (out of scope).
## Known about this container
- node_modules missing fresh - `npm ci` first. Detached HEAD on fresh checkout
  is normal if it matches origin/main - verify before `checkout -B main
  origin/main`. No `gh` CLI - use mcp__github__actions_list/get.
- `npm run build`'s browser steps (world-validator, regression-check,
  screenshot) are flaky/crash here - container limit, not a bug signal unless
  the diff plausibly touches what they check.
- reference-from-unity/ not present; use docs/layout/approved-map-2026-11-25.json.
- CC0 proxy (polyhaven/ambientcg) still blocked as of 29 Nov (403, CONNECT
  tunnel failed).
- public/assets is 187MB (characters, another worker's scope) vs the 56MB
  code-asset cap; size-budget check needs a real browser, can't gate here.
