# State - rewritten every run, max 40 lines
Last updated: 29 Nov (scheduled run 69). No code change (A5 exception: one log line).
LAST_FULL_PASS=3362c4f (Tier 2 browser step crashed, container limit, not a new pass).
## This run
- Run 69: CI green on 24f1d43 (run 1535), missions 399/0/3, list items unchanged (temple/sabzi AS_DRAWN, no stale coords, 10.7 MB and land layers her call). Run 68: CI green on 47df44f (run 1534), no new commits, nothing unblocked.
  Local main ref was stale (shallow-clone cache) and looked 67 commits
  diverged from origin until a fresh fetch proved HEAD==origin/main all
  along - no real divergence, fixed with checkout -B main origin/main.
  NEEDS_YOU tail re-read, all "status: open" past 25 Nov (now 12+ days back).
- No new notification: run 61 already flagged the stuck loop once: 46+ runs
  since run 20 with zero code change, everything gated on her review. Nothing
  changed since, so staying silent (same substance, no repeat push).
- Cadence is ~25-32 min/run not hourly (logged run 64). Runs 20-68: same flat
  result every time - don't re-derive this, just carry it forward.
## Current state
- Feature-complete against GAME_COMPLETE.md. Nothing newly unblocked this run.
- LOOKS LIST (24 Nov playtest, items 1-7) done/settled/parked - confirmed runs
  3-56, don't re-derive (A6); skip unless NEEDS_YOU gets an answer reopening one.
- Every [ACTIVE] BACKLOG item blocked since run 3: real-browser needs (lane
  continuity, M7 draw-calls), CC0 proxy (403), shopsPlace/her-OK (landLayout
  dedup), GATED-HER (material freeze), no reworked place pending.
- missions-check's 3 WARN pre-existing, not actionable w/o her/map. NEEDS_YOU
  tail: ~15-18 items needing her eye, none answered since 25 Nov - real
  bottleneck, not available work.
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
