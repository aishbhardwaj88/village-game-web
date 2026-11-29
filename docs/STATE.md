# State - rewritten every run, max 40 lines
Last updated: 29 Nov (scheduled run 52). No code change (A5 exception: one log line).
LAST_FULL_PASS=3362c4f (Tier 2 browser step crashed, container limit, not a new pass).
## This run
- Run 51: CI green on e894b0c (run 1517). HEAD==origin/main, 0 new commits from
  other workers since run 50. Checked the one BACKLOG item with any live thread
  (landLayout.js dup-download): confirmed (again, from existing code comment +
  BACKLOG text, not a fresh audit) it needs shopsPlace.js (shops worker's file)
  or her OK - nothing left for this loop alone. No other item unblocked.
- No new push notification this run for the Dopahar stall itself (one already
  sent at run 20; situation unchanged in substance). Separately flagged to her
  via push: two OTHER scheduled tasks on this account ("LOAD lane", "missions
  lane") have had zero GitHub repo access since 27 Nov and have produced
  nothing for 2+ days of hourly firing - that's a different, fixable problem
  (project docs claude/load-lane-blocked-29nov.md, missions-lane-blocked-29nov.md).
- Runs 20-51: same flat result each time. Detail in docs/handoff.md per-run.
## Current state
- Feature-complete against GAME_COMPLETE.md. Nothing newly unblocked this run.
- LOOKS LIST (her 24 Nov playtest, items 1-7) is done/settled/parked - confirmed
  repeatedly runs 3-51. Don't re-derive it; skip unless NEEDS_YOU gets a new
  answer that reopens one (A6).
- Every [ACTIVE] BACKLOG item blocked, unchanged since run 3: real-browser needs
  (lane continuity, M7 draw-calls), CC0 proxy (403), shopsPlace/her-OK (landLayout
  dedup), GATED-HER (material library freeze), no reworked place pending.
- missions-check's 3 WARN are pre-existing (2 milk-job lane stops, 1 by-design
  temple_bell), not actionable without her/map.
- NEEDS_YOU.md has ~15-18 open items in its tail needing her eye/decision/laptop-
  play (anganwadi wall, lane overlaps, tea stall identity, wall posters, bus
  shelter review, compound walls), none answered since 25 Nov (4 days). Real
  bottleneck, not available work.
## Next 5 items
1. Watch NEEDS_YOU for her answers (chauraha blockers, anganwadi wall, free-props,
   material board, variety sheet, and the other open items).
2. If a place gets reworked: apply texture-pipeline verify + architecture rule.
3. Lane continuity/live NPC-path trace - try once if a real browser becomes
   available; don't loop on it meanwhile.
4. If CC0 proxy ever returns non-error: resume prop sourcing (matka/charpai/cylinder).
5. loadLandMap() dup-download fix - needs shops worker or her OK (out of scope).
## Known about this container
- node_modules missing fresh - `npm ci` first when a build is needed. Detached
  HEAD on fresh checkout is normal if it matches origin/main - verify with
  `git rev-parse HEAD origin/main` before `checkout -B main origin/main`.
  No `gh` CLI - use mcp__github__actions_list/get.
- `npm run build`'s browser steps (world-validator.js, regression-check.js,
  screenshot.js) are flaky/crash here - container limit, not a bug signal unless
  the diff plausibly touches what they check.
- reference-from-unity/ not present; use docs/layout/approved-map-2026-11-25.json.
- CC0 proxy (polyhaven/ambientcg) still blocked as of 29 Nov (403/connection refused).
- public/assets is 187MB (characters, another worker's scope) vs the 56MB
  code-asset cap; size-budget check needs a real browser, can't gate here.
