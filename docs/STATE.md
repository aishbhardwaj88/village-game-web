# State - rewritten every run, max 40 lines
Last updated: 30 Nov (scheduled run 101). No code change (A5 exception: one log line).
LAST_FULL_PASS=3362c4f (Tier 2 browser step crashed, container limit, not a new pass).
## This run
- Fixed a real repo-health issue: local `main` branch had diverged 57/50 commits
  from origin/main (a stale ref from before some earlier history rewrite on
  origin). The container's detached HEAD already matched origin/main exactly, so
  this was never visible as lost work - just a branch pointer that would have
  caused a bad merge if a future run had done `git pull` on local `main` instead
  of resetting to origin first. Repointed main to origin/main (detach, force the
  branch ref, checkout) - clean and tracking now.
- Re-matched the same 8 ACTIVE BACKLOG items to run 99/100's blockers (not
  re-audited): 3 need a real browser, 1 needs the CC0 proxy (still 403), 2
  (architecture/texture-pipeline) have no reworked/new place to apply to right
  now, 1 (M7 NPC) has no draw-call headroom signal, 1 (landLayout.js) is an
  off-limits file pending shops worker/her OK. `gh` denied again (Bash
  permission layer, not network) - CI colour unverified, not chased past 1 try
  (A6). NEEDS_YOU 119 lines, BACKLOG unchanged, no new her-answers since 25 Nov.
  No code change.
## Current state
- Feature-complete against GAME_COMPLETE.md. Nothing newly unblocked this run.
- LOOKS LIST (24 Nov playtest, items 1-7) and missions/side-jobs (item 8) done/
  settled/parked - confirmed runs 3-101; skip unless NEEDS_YOU gets an answer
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
- node_modules missing fresh - `npm ci` first. Local `main` branch can go stale
  vs origin/main after an upstream history rewrite even when detached HEAD
  matches origin - always `git branch -f main origin/main` (after detaching)
  rather than trusting a pre-existing local `main`, before trusting `git status`.
- `npm run build`'s browser steps (world-validator, regression-check,
  screenshot) are flaky/crash here - container limit, not a bug signal unless
  the diff plausibly touches what they check.
- `gh` CLI: since run 94, every invocation is denied by the Bash permission
  layer itself, before the network - don't chase it (A6).
- CC0 proxy (polyhaven/ambientcg) still blocked as of 30 Nov (403).
- public/assets is 187MB (characters, another worker's scope) vs the 56MB
  code-asset cap; size-budget check needs a real browser, can't gate here.
